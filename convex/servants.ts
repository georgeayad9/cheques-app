import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, requireServant } from "./auth";
import { newCode } from "./lib";

/** هل البرنامج اتجهّز قبل كده؟ (فيه أدمن ولا لأ) */
export const needsSetup = query({
  args: {},
  handler: async (ctx) => {
    const any = await ctx.db.query("servants").first();
    return !any;
  },
});

/** أول مرة بس: بينشئ الأدمن الأول ويرجّع كوده. */
export const setupFirstAdmin = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const any = await ctx.db.query("servants").first();
    if (any) throw new Error("البرنامج متجهّز قبل كده");
    const code = newCode();
    await ctx.db.insert("servants", { name: name.trim(), code, role: "admin", active: true });
    return { code };
  },
});

/** تسجيل الدخول بالكود */
export const login = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    // بيرجّع null لو الكود غلط، عشان الواجهة تعرض رسالة من غير ما تنهار
    const s = await ctx.db
      .query("servants")
      .withIndex("by_code", (q) => q.eq("code", code.trim().toUpperCase()))
      .unique();
    if (!s || !s.active) return null;
    return { id: s._id, name: s.name, role: s.role };
  },
});

/** كل الخدام مع الأكواد (أدمن بس) */
export const list = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    await requireAdmin(ctx, code);
    const all = await ctx.db.query("servants").collect();
    return all.map((s) => ({ id: s._id, name: s.name, code: s.code, role: s.role, active: s.active }));
  },
});

export const add = mutation({
  args: { code: v.string(), name: v.string(), role: v.union(v.literal("admin"), v.literal("servant")) },
  handler: async (ctx, { code, name, role }) => {
    await requireAdmin(ctx, code);
    const n = name.trim();
    if (!n) throw new Error("اكتب اسم الخادم");
    let c = newCode();
    // نتأكد إن الكود مش مكرر
    while (await ctx.db.query("servants").withIndex("by_code", (q) => q.eq("code", c)).unique()) c = newCode();
    const id = await ctx.db.insert("servants", { name: n, code: c, role, active: true });
    return { id, code: c };
  },
});

export const setActive = mutation({
  args: { code: v.string(), servantId: v.id("servants"), active: v.boolean() },
  handler: async (ctx, { code, servantId, active }) => {
    const me = await requireAdmin(ctx, code);
    if (me._id === servantId && !active) throw new Error("مينفعش توقف نفسك");
    await ctx.db.patch(servantId, { active });
  },
});
