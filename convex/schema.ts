import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // الخدام اللي بيدخلوا البرنامج. كل واحد له كود.
  servants: defineTable({
    name: v.string(),
    code: v.string(),
    role: v.union(v.literal("admin"), v.literal("servant")),
    active: v.boolean(),
  }).index("by_code", ["code"]),

  // الشيكات (واحد لكل صفحة في الـPDF)
  cheques: defineTable({
    name: v.string(),
    nameKey: v.string(), // الاسم بعد التوحيد، للمطابقة
    value: v.number(),
    score: v.optional(v.number()),
    book: v.optional(v.string()),
    status: v.union(v.literal("unspent"), v.literal("spent")),
    spentAt: v.optional(v.number()),
    spentBy: v.optional(v.id("servants")),
    // true = الأسرة لسه هتحاسب الخادم على قيمته
    hold: v.optional(v.boolean()),
  })
    .index("by_nameKey", ["nameKey"])
    .index("by_status", ["status"])
    .index("by_spentBy", ["spentBy"]),

  // الدفعات اللي الأسرة سدّدتها للخدام
  settlements: defineTable({
    servantId: v.id("servants"),
    amount: v.number(),
    note: v.optional(v.string()),
    by: v.id("servants"),
  }).index("by_servant", ["servantId"]),
});
