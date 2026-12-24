import { ConvexError, v } from "convex/values";
import { internalQuery, mutation } from "./_generated/server";

export const storeCurrentUser = mutation({
  args: {
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    picture: v.optional(v.string()),
  },
  returns: v.id("users"),
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new ConvexError("Authentication required.");
    }

    const workosUserId = identity.subject;
    const rawEmail = identity.email ?? args.email;
    const email = rawEmail ? rawEmail.trim().toLowerCase() : undefined;
    const rawName = identity.name ?? args.name;
    const name = rawName?.trim() || email || "Clinic User";
    const picture = identity.pictureUrl ?? args.picture;
    const now = Date.now();

    const existing = await ctx.db
      .query("users")
      .withIndex("by_workos_id", (q) => q.eq("workosUserId", workosUserId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        lastSignInAt: now,
        ...(name && existing.name === "Clinic User" ? { name } : {}),
        ...(email && !existing.email ? { email } : {}),
        ...(picture && !existing.picture ? { picture } : {}),
      });
      return existing._id;
    }

    return await ctx.db.insert("users", {
      workosUserId,
      name,
      email,
      picture,
      status: "pending_onboarding",
      createdAt: now,
      lastSignInAt: now,
    });
  },
});

export const getUserByWorkosId = internalQuery({
  args: { workosUserId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("users")
      .withIndex("by_workos_id", (q) => q.eq("workosUserId", args.workosUserId))
      .first();
  },
});
