import { ConvexError, v } from "convex/values";
import { internalQuery, mutation, query } from "./_generated/server";
import { requireActiveViewer } from "./orgs";

export const searchPatients = query({
  args: { term: v.string() },
  handler: async (ctx, args) => {
    const { user, org } = await requireActiveViewer(ctx);
    if (org.type !== "clinic" || (user.role !== "doctor" && user.role !== "admin")) {
      return [];
    }

    const qLower = args.term.trim().toLowerCase();
    const allPatients = await ctx.db
      .query("patients")
      .withIndex("by_clinic", (q) => q.eq("clinicOrgId", org._id))
      .collect();

    const filtered = qLower
      ? allPatients.filter(
          (p) =>
            p.nameLower.includes(qLower) ||
            (p.phone && p.phone.toLowerCase().includes(qLower)),
        )
      : allPatients;

    return filtered
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 12);
  },
});

export const createOrder = mutation({
  args: {
    patientId: v.optional(v.id("patients")),
    patientName: v.string(),
    patientPhone: v.optional(v.string()),
    labOrgId: v.id("organizations"),
    storageBackend: v.union(v.literal("r2"), v.literal("convex")),
    rxImageKey: v.optional(v.string()),
    rxStorageId: v.optional(v.id("_storage")),
    rxMimeType: v.string(),
    rxByteSize: v.optional(v.number()),
    frameType: v.optional(
      v.union(
        v.literal("full_rim"),
        v.literal("half_rim"),
        v.literal("rimless"),
        v.literal("own_frame"),
      ),
    ),
    lensType: v.optional(
      v.union(
        v.literal("single_vision"),
        v.literal("bifocal"),
        v.literal("progressive"),
        v.literal("reading"),
        v.literal("sunglass_rx"),
      ),
    ),
    lensSizeMm: v.optional(v.string()),
    trayNumber: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user, org } = await requireActiveViewer(ctx);
    if (org.type !== "clinic" || (user.role !== "doctor" && user.role !== "admin")) {
      throw new ConvexError("Only clinic doctors can create prescription orders.");
    }

    const cleanName = args.patientName.trim();
    if (!cleanName) {
      throw new ConvexError("Patient name is required.");
    }
    if (args.storageBackend === "r2" && !args.rxImageKey) {
      throw new ConvexError("Missing R2 image key.");
    }
    if (args.storageBackend === "convex" && !args.rxStorageId) {
      throw new ConvexError("Missing uploaded file reference.");
    }

    const labOrg = await ctx.db.get(args.labOrgId);
    if (!labOrg || labOrg.type !== "lab") {
      throw new ConvexError("Selected optical lab is invalid.");
    }

    const now = Date.now();
    let patientId = args.patientId;
    let finalPhone = args.patientPhone?.trim() || undefined;

    if (patientId) {
      const existing = await ctx.db.get(patientId);
      if (!existing || existing.clinicOrgId !== org._id) {
        throw new ConvexError("Patient does not belong to this clinic.");
      }
      if (!finalPhone && existing.phone) finalPhone = existing.phone;
    } else {
      const nameLower = cleanName.toLowerCase();
      const matched = await ctx.db
        .query("patients")
        .withIndex("by_clinic_name", (q) =>
          q.eq("clinicOrgId", org._id).eq("nameLower", nameLower),
        )
        .first();

      if (matched) {
        patientId = matched._id;
        if (!finalPhone && matched.phone) finalPhone = matched.phone;
      } else {
        patientId = await ctx.db.insert("patients", {
          clinicOrgId: org._id,
          name: cleanName,
          nameLower,
          phone: finalPhone,
          createdByUserId: user._id,
          createdAt: now,
        });
      }
    }

    const shortCode = String(now).slice(-5);
    const orderNumber = `OPT-${shortCode}`;

    const orderId = await ctx.db.insert("orders", {
      orderNumber,
      clinicOrgId: org._id,
      clinicName: org.name,
      labOrgId: labOrg._id,
      labName: labOrg.name,
      patientId,
      patientName: cleanName,
      patientPhone: finalPhone,
      doctorUserId: user._id,
      doctorName: user.name || user.email || "Doctor",
      storageBackend: args.storageBackend,
      rxImageKey: args.rxImageKey,
      rxStorageId: args.rxStorageId,
      rxMimeType: args.rxMimeType,
      rxByteSize: args.rxByteSize,
      frameType: args.frameType,
      lensType: args.lensType,
      lensSizeMm: args.lensSizeMm?.trim() || undefined,
      trayNumber: args.trayNumber?.trim() || undefined,
      notes: args.notes?.trim() || undefined,
      status: "production",
      needsClarification: false,
      createdAt: now,
      updatedAt: now,
    });

    return { orderId, orderNumber };
  },
});

export const listOrders = query({
  args: {
    statusFilter: v.optional(
      v.union(v.literal("all"), v.literal("production"), v.literal("dispatched")),
    ),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { org } = await requireActiveViewer(ctx);

    const rows =
      org.type === "clinic"
        ? await ctx.db
            .query("orders")
            .withIndex("by_clinic_created", (q) => q.eq("clinicOrgId", org._id))
            .order("desc")
            .take(150)
        : await ctx.db
            .query("orders")
            .withIndex("by_lab_created", (q) => q.eq("labOrgId", org._id))
            .order("desc")
            .take(150);

    const term = args.search?.trim().toLowerCase() ?? "";
    const statusFilter = args.statusFilter ?? "all";

    const filtered = rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!term) return true;
      return (
        row.patientName.toLowerCase().includes(term) ||
        row.orderNumber.toLowerCase().includes(term) ||
        (row.patientPhone?.toLowerCase().includes(term) ?? false) ||
        (row.trayNumber?.toLowerCase().includes(term) ?? false) ||
        row.labName.toLowerCase().includes(term)
      );
    });

    return await Promise.all(
      filtered.map(async (order) => {
        const directUrl =
          order.storageBackend === "convex" && order.rxStorageId
            ? await ctx.storage.getUrl(order.rxStorageId)
            : null;
        return {
          ...order,
          directUrl,
        };
      }),
    );
  },
});

export const updateOrderStatus = mutation({
  args: {
    orderId: v.id("orders"),
    status: v.union(v.literal("production"), v.literal("dispatched")),
    labNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { org } = await requireActiveViewer(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new ConvexError("Order not found.");

    if (order.labOrgId !== org._id && order.clinicOrgId !== org._id) {
      throw new ConvexError("You are not authorized to update this order.");
    }

    const now = Date.now();
    await ctx.db.patch(order._id, {
      status: args.status,
      labNote:
        args.labNote !== undefined ? args.labNote.trim() || undefined : order.labNote,
      needsClarification: args.status === "dispatched" ? false : order.needsClarification,
      updatedAt: now,
      dispatchedAt: args.status === "dispatched" ? now : undefined,
    });

    return { ok: true };
  },
});

export const flagPhotoClarification = mutation({
  args: {
    orderId: v.id("orders"),
    needsClarification: v.boolean(),
    labNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { org } = await requireActiveViewer(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new ConvexError("Order not found.");
    if (order.labOrgId !== org._id && order.clinicOrgId !== org._id) {
      throw new ConvexError("Not authorized to update this order.");
    }

    await ctx.db.patch(order._id, {
      needsClarification: args.needsClarification,
      labNote: args.labNote?.trim() || order.labNote,
      updatedAt: Date.now(),
    });
    return { ok: true };
  },
});

export const replaceRxPhoto = mutation({
  args: {
    orderId: v.id("orders"),
    storageBackend: v.union(v.literal("r2"), v.literal("convex")),
    rxImageKey: v.optional(v.string()),
    rxStorageId: v.optional(v.id("_storage")),
    rxMimeType: v.string(),
    rxByteSize: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { org } = await requireActiveViewer(ctx);
    const order = await ctx.db.get(args.orderId);
    if (!order || order.clinicOrgId !== org._id) {
      throw new ConvexError("Only the originating clinic can replace this Rx photo.");
    }

    await ctx.db.patch(order._id, {
      storageBackend: args.storageBackend,
      rxImageKey: args.rxImageKey,
      rxStorageId: args.rxStorageId,
      rxMimeType: args.rxMimeType,
      rxByteSize: args.rxByteSize,
      needsClarification: false,
      updatedAt: Date.now(),
    });
    return { ok: true };
  },
});

export const getOrderForAuthCheck = internalQuery({
  args: {
    orderId: v.id("orders"),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user || user.status !== "active" || !user.orgId) return null;
    const order = await ctx.db.get(args.orderId);
    if (!order) return null;
    if (order.clinicOrgId !== user.orgId && order.labOrgId !== user.orgId) {
      return null;
    }
    return order;
  },
});

export const verifyCallerIsActiveClinic = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user || user.status !== "active" || !user.orgId) return null;
    const org = await ctx.db.get(user.orgId);
    if (!org || org.type !== "clinic") return null;
    return { userId: user._id, clinicOrgId: org._id };
  },
});
