import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  organizations: defineTable({
    name: v.string(),
    type: v.union(v.literal("clinic"), v.literal("lab")),
    ownerUserId: v.id("users"),
    phone: v.optional(v.string()),
    city: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_type", ["type"]),

  users: defineTable({
    workosUserId: v.string(),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    picture: v.optional(v.string()),
    role: v.optional(
      v.union(v.literal("admin"), v.literal("doctor"), v.literal("lab")),
    ),
    status: v.union(
      v.literal("pending_onboarding"),
      v.literal("pending_approval"),
      v.literal("active"),
      v.literal("rejected"),
    ),
    orgId: v.optional(v.id("organizations")),
    requestedOrgId: v.optional(v.id("organizations")),
    requestedRole: v.optional(v.union(v.literal("doctor"), v.literal("lab"))),
    requestNote: v.optional(v.string()),
    createdAt: v.number(),
    lastSignInAt: v.number(),
  })
    .index("by_workos_id", ["workosUserId"])
    .index("by_email", ["email"])
    .index("by_status", ["status"])
    .index("by_org", ["orgId"]),

  inviteCodes: defineTable({
    code: v.string(),
    orgId: v.id("organizations"),
    assignedRole: v.union(v.literal("doctor"), v.literal("lab")),
    createdByUserId: v.id("users"),
    expiresAt: v.optional(v.number()),
    maxUses: v.number(),
    useCount: v.number(),
    isActive: v.boolean(),
    createdAt: v.number(),
  })
    .index("by_code", ["code"])
    .index("by_org", ["orgId"]),

  patients: defineTable({
    clinicOrgId: v.id("organizations"),
    name: v.string(),
    nameLower: v.string(),
    phone: v.optional(v.string()),
    notes: v.optional(v.string()),
    createdByUserId: v.id("users"),
    createdAt: v.number(),
  })
    .index("by_clinic", ["clinicOrgId"])
    .index("by_clinic_name", ["clinicOrgId", "nameLower"]),

  orders: defineTable({
    orderNumber: v.string(),
    clinicOrgId: v.id("organizations"),
    clinicName: v.string(),
    labOrgId: v.id("organizations"),
    labName: v.string(),
    patientId: v.id("patients"),
    patientName: v.string(),
    patientPhone: v.optional(v.string()),
    doctorUserId: v.id("users"),
    doctorName: v.string(),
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
    labNote: v.optional(v.string()),
    status: v.union(v.literal("production"), v.literal("dispatched")),
    needsClarification: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
    dispatchedAt: v.optional(v.number()),
  })
    .index("by_clinic_created", ["clinicOrgId", "createdAt"])
    .index("by_lab_created", ["labOrgId", "createdAt"])
    .index("by_patient", ["patientId"]),
});
