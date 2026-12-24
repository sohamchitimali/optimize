import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";

async function resolveSignedInUser(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_workos_id", (q) => q.eq("workosUserId", identity.subject))
    .first();
}

export async function requireActiveViewer(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError("Authentication required.");
  }
  const user = await resolveSignedInUser(ctx);
  if (!user) {
    throw new ConvexError("User profile not found.");
  }
  if (user.status !== "active" || !user.orgId || !user.role) {
    throw new ConvexError("Workspace access pending approval or invite code.");
  }
  const org = await ctx.db.get(user.orgId);
  if (!org) {
    throw new ConvexError("Assigned organization no longer exists.");
  }
  return { user, org };
}

function makeInviteCode(prefix: string): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

export const getWorkspaceContext = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }
    const user = await resolveSignedInUser(ctx);
    if (!user) {
      return null;
    }

    const existingClinics = await ctx.db
      .query("organizations")
      .withIndex("by_type", (q) => q.eq("type", "clinic"))
      .collect();

    const existingLabs = await ctx.db
      .query("organizations")
      .withIndex("by_type", (q) => q.eq("type", "lab"))
      .collect();

    const org = user.orgId ? await ctx.db.get(user.orgId) : null;
    const requestedOrg = user.requestedOrgId
      ? await ctx.db.get(user.requestedOrgId)
      : null;

    let pendingRequests: Array<{
      _id: Id<"users">;
      name?: string;
      email?: string;
      requestedRole?: "doctor" | "lab";
      requestedOrgName?: string;
      requestNote?: string;
      createdAt: number;
    }> = [];

    let inviteCodes: Array<{
      _id: Id<"inviteCodes">;
      code: string;
      orgId: Id<"organizations">;
      orgName: string;
      assignedRole: "doctor" | "lab";
      maxUses: number;
      useCount: number;
      isActive: boolean;
    }> = [];

    if (user.status === "active" && user.role === "admin") {
      const pendingUsers = await ctx.db
        .query("users")
        .withIndex("by_status", (q) => q.eq("status", "pending_approval"))
        .collect();

      const orgMap = new Map<string, string>();
      for (const c of existingClinics) orgMap.set(c._id, c.name);
      for (const l of existingLabs) orgMap.set(l._id, l.name);

      pendingRequests = pendingUsers.map((u) => ({
        _id: u._id,
        name: u.name,
        email: u.email,
        requestedRole: u.requestedRole,
        requestedOrgName: u.requestedOrgId
          ? orgMap.get(u.requestedOrgId)
          : undefined,
        requestNote: u.requestNote,
        createdAt: u.createdAt,
      }));

      const allCodes = await ctx.db.query("inviteCodes").collect();
      inviteCodes = allCodes.map((c) => ({
        _id: c._id,
        code: c.code,
        orgId: c.orgId,
        orgName: orgMap.get(c.orgId) ?? "Organization",
        assignedRole: c.assignedRole,
        maxUses: c.maxUses,
        useCount: c.useCount,
        isActive: c.isActive,
      }));
    }

    return {
      user,
      org,
      requestedOrg,
      needsBootstrap: existingClinics.length === 0,
      availableOrgs: [...existingClinics, ...existingLabs].map((o) => ({
        _id: o._id,
        name: o.name,
        type: o.type,
        city: o.city,
      })),
      labs: existingLabs.map((l) => ({
        _id: l._id,
        name: l.name,
        phone: l.phone,
        city: l.city,
      })),
      pendingRequests,
      inviteCodes,
    };
  },
});

/**
 * First-time setup: only succeeds when ZERO clinic organizations exist yet.
 * Seeds the clinic owner (admin) + an optional first optical lab partner + starter invite code.
 */
export const bootstrapClinic = mutation({
  args: {
    displayName: v.string(),
    clinicName: v.string(),
    clinicCity: v.optional(v.string()),
    initialLabName: v.optional(v.string()),
    initialLabCity: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await resolveSignedInUser(ctx);
    if (!user) throw new ConvexError("Sign in first.");
    const userId = user._id;

    const existingClinics = await ctx.db
      .query("organizations")
      .withIndex("by_type", (q) => q.eq("type", "clinic"))
      .first();

    if (existingClinics) {
      throw new ConvexError(
        "A primary clinic is already initialized. Join with an invite code or request admin approval.",
      );
    }

    const now = Date.now();
    const clinicId = await ctx.db.insert("organizations", {
      name: args.clinicName.trim() || "Opti-mize Eye Clinic",
      type: "clinic",
      ownerUserId: userId,
      city: args.clinicCity?.trim() || undefined,
      createdAt: now,
    });

    await ctx.db.patch(userId, {
      name: args.displayName.trim() || user.name || "Clinic Admin",
      role: "admin",
      status: "active",
      orgId: clinicId,
    });

    let labId: Id<"organizations"> | null = null;
    let starterLabCode: string | null = null;
    const labName = args.initialLabName?.trim();
    if (labName) {
      labId = await ctx.db.insert("organizations", {
        name: labName,
        type: "lab",
        ownerUserId: userId,
        city: args.initialLabCity?.trim() || undefined,
        createdAt: now,
      });

      starterLabCode = makeInviteCode("LAB");
      await ctx.db.insert("inviteCodes", {
        code: starterLabCode,
        orgId: labId,
        assignedRole: "lab",
        createdByUserId: userId,
        maxUses: 10,
        useCount: 0,
        isActive: true,
        createdAt: now,
      });
    }

    return { clinicId, labId, starterLabCode };
  },
});

export const redeemInviteCode = mutation({
  args: {
    code: v.string(),
    displayName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await resolveSignedInUser(ctx);
    if (!user) throw new ConvexError("Sign in first.");
    const userId = user._id;

    const normalizedCode = args.code.trim().toUpperCase();
    const invite = await ctx.db
      .query("inviteCodes")
      .withIndex("by_code", (q) => q.eq("code", normalizedCode))
      .first();

    if (!invite || !invite.isActive) {
      throw new ConvexError("Invite code is invalid or inactive.");
    }
    if (invite.expiresAt && invite.expiresAt < Date.now()) {
      throw new ConvexError("Invite code has expired.");
    }
    if (invite.useCount >= invite.maxUses) {
      throw new ConvexError("Invite code has reached its usage limit.");
    }

    const org = await ctx.db.get(invite.orgId);
    if (!org) throw new ConvexError("Target organization not found.");

    await ctx.db.patch(invite._id, { useCount: invite.useCount + 1 });
    await ctx.db.patch(userId, {
      name: args.displayName?.trim() || user.name || "Member",
      role: invite.assignedRole,
      status: "active",
      orgId: invite.orgId,
      requestedOrgId: undefined,
      requestedRole: undefined,
    });

    return { orgName: org.name, role: invite.assignedRole };
  },
});

export const requestWorkspaceAccess = mutation({
  args: {
    displayName: v.string(),
    orgId: v.id("organizations"),
    requestNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await resolveSignedInUser(ctx);
    if (!user) throw new ConvexError("Sign in first.");
    const userId = user._id;
    const org = await ctx.db.get(args.orgId);
    if (!org) throw new ConvexError("Selected organization was not found.");

    await ctx.db.patch(userId, {
      name: args.displayName.trim(),
      status: "pending_approval",
      requestedOrgId: org._id,
      requestedRole: org.type === "lab" ? "lab" : "doctor",
      requestNote: args.requestNote?.trim() || undefined,
    });

    return { status: "pending_approval" };
  },
});

export const reviewAccessRequest = mutation({
  args: {
    targetUserId: v.id("users"),
    approve: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { user } = await requireActiveViewer(ctx);
    if (user.role !== "admin") {
      throw new ConvexError("Only the clinic admin can approve access requests.");
    }

    const target = await ctx.db.get(args.targetUserId);
    if (!target || target.status !== "pending_approval") {
      throw new ConvexError("Pending access request not found.");
    }

    if (!args.approve) {
      await ctx.db.patch(target._id, { status: "rejected" });
      return { approved: false };
    }

    if (!target.requestedOrgId || !target.requestedRole) {
      throw new ConvexError("Access request is missing target organization.");
    }

    await ctx.db.patch(target._id, {
      status: "active",
      orgId: target.requestedOrgId,
      role: target.requestedRole,
      requestedOrgId: undefined,
      requestedRole: undefined,
    });

    return { approved: true };
  },
});

export const createLabOrganization = mutation({
  args: {
    name: v.string(),
    phone: v.optional(v.string()),
    city: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireActiveViewer(ctx);
    if (user.role !== "admin" && user.role !== "doctor") {
      throw new ConvexError("Only clinic doctors or admin can add partner labs.");
    }
    const cleanName = args.name.trim();
    if (!cleanName) throw new ConvexError("Lab name is required.");

    const now = Date.now();
    const labId = await ctx.db.insert("organizations", {
      name: cleanName,
      type: "lab",
      ownerUserId: user._id,
      phone: args.phone?.trim() || undefined,
      city: args.city?.trim() || undefined,
      createdAt: now,
    });

    const code = makeInviteCode("LAB");
    await ctx.db.insert("inviteCodes", {
      code,
      orgId: labId,
      assignedRole: "lab",
      createdByUserId: user._id,
      maxUses: 10,
      useCount: 0,
      isActive: true,
      createdAt: now,
    });

    return { labId, inviteCode: code };
  },
});

export const generateInviteCode = mutation({
  args: {
    orgId: v.id("organizations"),
    maxUses: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireActiveViewer(ctx);
    if (user.role !== "admin") {
      throw new ConvexError("Only the admin can generate invite codes.");
    }
    const org = await ctx.db.get(args.orgId);
    if (!org) throw new ConvexError("Organization not found.");

    const assignedRole = org.type === "lab" ? "lab" : "doctor";
    const code = makeInviteCode(org.type === "lab" ? "LAB" : "DOC");

    await ctx.db.insert("inviteCodes", {
      code,
      orgId: org._id,
      assignedRole,
      createdByUserId: user._id,
      maxUses: Math.max(1, args.maxUses ?? 10),
      useCount: 0,
      isActive: true,
      createdAt: Date.now(),
    });

    return { code };
  },
});
