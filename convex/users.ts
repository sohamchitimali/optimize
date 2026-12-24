import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

export const createUserGoogle = internalMutation({
  args: {
    method: v.object({
      name: v.literal("google"),
      profile: v.object({
        id: v.string(),
        email: v.optional(v.string()),
        emailVerified: v.boolean(),
        hostedDomain: v.optional(v.string()),
        name: v.optional(v.string()),
        picture: v.optional(v.string()),
      }),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx, args) => {
    const profile = args.method.profile;
    const email =
      profile.email && profile.emailVerified
        ? profile.email.trim().toLowerCase()
        : undefined;
    const now = Date.now();

    return await ctx.db.insert("users", {
      name: profile.name?.trim() || email || "Clinic User",
      email,
      picture: profile.picture,
      status: "pending_onboarding",
      createdAt: now,
      lastSignInAt: now,
    });
  },
});

export const onSignInGoogle = internalMutation({
  args: {
    method: v.object({
      name: v.literal("google"),
      profile: v.object({
        id: v.string(),
        email: v.optional(v.string()),
        emailVerified: v.boolean(),
        hostedDomain: v.optional(v.string()),
        name: v.optional(v.string()),
        picture: v.optional(v.string()),
      }),
    }),
    userId: v.id("users"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const profile = args.method.profile;
    const patch: {
      lastSignInAt: number;
      name?: string;
      picture?: string;
      email?: string;
    } = { lastSignInAt: Date.now() };
    if (profile.name) patch.name = profile.name.trim();
    if (profile.picture) patch.picture = profile.picture;
    if (profile.email && profile.emailVerified) {
      patch.email = profile.email.trim().toLowerCase();
    }
    await ctx.db.patch(args.userId, patch);
    return null;
  },
});

export const createUserPassword = internalMutation({
  args: {
    method: v.object({
      name: v.literal("usernamePassword"),
      profile: v.object({}),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx) => {
    const now = Date.now();
    return await ctx.db.insert("users", {
      name: "Opti-mize Member",
      status: "pending_onboarding",
      createdAt: now,
      lastSignInAt: now,
    });
  },
});

export const onSignInPassword = internalMutation({
  args: {
    method: v.object({
      name: v.literal("usernamePassword"),
      profile: v.object({}),
    }),
    userId: v.id("users"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.patch(args.userId, { lastSignInAt: Date.now() });
    return null;
  },
});
