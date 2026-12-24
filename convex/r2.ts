"use node";

import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ConvexError, v } from "convex/values";
import type { ActionCtx } from "./_generated/server";
import { action } from "./_generated/server";
import { components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

type PrepareUploadResult =
  | { mode: "r2"; uploadUrl: string; fileKey: string }
  | { mode: "convex"; uploadUrl: string; fileKey: undefined };

function getR2Config() {
  const endpoint = process.env.R2_ENDPOINT?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET?.trim();

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }

  return {
    endpoint,
    accessKeyId,
    secretAccessKey,
    bucket,
    publicBaseUrl: process.env.R2_PUBLIC_URL?.trim(),
  };
}

function createR2Client(cfg: NonNullable<ReturnType<typeof getR2Config>>) {
  return new S3Client({
    region: "auto",
    endpoint: cfg.endpoint,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
}

async function resolveActionUserId(ctx: ActionCtx): Promise<Id<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  const session = await ctx.runQuery(components.auth.public.getSession, {
    sessionId: identity.subject,
  });
  return session === null ? null : (session.userId as Id<"users">);
}

export const getStorageStatus = action({
  args: {},
  handler: async (
    ctx,
  ): Promise<{ mode: "r2" | "convex"; r2Configured: boolean }> => {
    const userId = await resolveActionUserId(ctx);
    if (!userId) throw new ConvexError("Authentication required.");
    const cfg = getR2Config();
    return {
      mode: cfg ? "r2" : "convex",
      r2Configured: Boolean(cfg),
    };
  },
});

export const prepareUpload = action({
  args: {
    fileName: v.string(),
    contentType: v.string(),
  },
  handler: async (ctx, args): Promise<PrepareUploadResult> => {
    const userId = await resolveActionUserId(ctx);
    if (!userId) {
      throw new ConvexError("Sign in before uploading prescription photos.");
    }

    const caller = await ctx.runQuery(
      internal.orders.verifyCallerIsActiveClinic,
      { userId },
    );
    if (!caller) {
      throw new ConvexError(
        "Only active clinic doctors can upload prescriptions.",
      );
    }

    const r2 = getR2Config();
    if (!r2) {
      const uploadUrl = await ctx.storage.generateUploadUrl();
      return {
        mode: "convex",
        uploadUrl,
        fileKey: undefined,
      };
    }

    const safeFileName = args.fileName.replace(/[^a-zA-Z0-9._-]/g, "-");
    const fileKey = `clinics/${caller.clinicOrgId}/${Date.now()}-${safeFileName}`;
    const s3 = createR2Client(r2);

    const command = new PutObjectCommand({
      Bucket: r2.bucket,
      Key: fileKey,
      ContentType: args.contentType,
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
    return {
      mode: "r2",
      uploadUrl,
      fileKey,
    };
  },
});

export const getRxImageUrl = action({
  args: {
    orderId: v.id("orders"),
  },
  handler: async (ctx, args): Promise<{ url: string | null }> => {
    const userId = await resolveActionUserId(ctx);
    if (!userId) {
      throw new ConvexError("Authentication required.");
    }

    const order = await ctx.runQuery(internal.orders.getOrderForAuthCheck, {
      orderId: args.orderId,
      userId,
    });

    if (!order) {
      throw new ConvexError("Order not found or access denied.");
    }

    if (order.storageBackend === "convex") {
      if (!order.rxStorageId) return { url: null };
      return { url: await ctx.storage.getUrl(order.rxStorageId) };
    }

    if (!order.rxImageKey) return { url: null };
    const r2 = getR2Config();
    if (!r2) {
      throw new ConvexError(
        "R2 environment variables are not configured on this Convex deployment.",
      );
    }

    if (r2.publicBaseUrl) {
      return {
        url: `${r2.publicBaseUrl.replace(/\/$/, "")}/${order.rxImageKey}`,
      };
    }

    const s3 = createR2Client(r2);
    const command = new GetObjectCommand({
      Bucket: r2.bucket,
      Key: order.rxImageKey,
    });
    const url = await getSignedUrl(s3, command, { expiresIn: 900 });
    return { url };
  },
});
