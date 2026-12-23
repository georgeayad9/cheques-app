import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, requireServant } from "./auth";

/** حساب كل خادم: صرف كام، الأسرة سدّدت كام، الباقي له كام. */
async function accounts(ctx: Parameters<typeof requireServant>[0], onlyServant?: string) {
  const servants = (await ctx.db.query("servants").collect()).filter((s) => !onlyServant || s._id === onlyServant);
  const cheques = await ctx.db.query("cheques").withIndex("by_status", (q) => q.eq("status", "spent")).collect();
  const settlements = await ctx.db.query("settlements").collect();
  return servants.map((s) => {
    const mine = cheques.filter((c) => c.spentBy === s._id && c.hold);
    const spent = mine.reduce((t, c) => t + c.value, 0);
    const paid = settlements.filter((x) => x.servantId === s._id).reduce((t, x) => t + x.amount, 0);
    return { id: s._id, name: s.name, count: mine.length, spent, paid, owed: spent - paid };
  });
}

/** الأدمن بيشوف الكل، والخادم بيشوف حسابه بس */
export const overview = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const me = await requireServant(ctx, code);
    const rows = await accounts(ctx, me.role === "admin" ? undefined : me._id);
    const visible = rows;
    const owedTotal = visible.reduce((t, r) => t + Math.max(r.owed, 0), 0);
    return { isAdmin: me.role === "admin", rows: visible.sort((a, b) => b.owed - a.owed), owedTotal };
  },
});

/** تفاصيل خادم: شيكاته والدفعات */
export const detail = query({
  args: { code: v.string(), servantId: v.id("servants") },
  handler: async (ctx, { code, servantId }) => {
    const me = await requireServant(ctx, code);
    if (me.role !== "admin" && me._id !== servantId) throw new Error("مينفعش تشوف حساب حد تاني");
    const [acc] = await accounts(ctx, servantId);
    const cheques = (await ctx.db.query("cheques").withIndex("by_spentBy", (q) => q.eq("spentBy", servantId)).collect())
      .filter((c) => c.hold)
      .sort((a, b) => (b.spentAt ?? 0) - (a.spentAt ?? 0))
      .map((c) => ({ id: c._id, name: c.name, value: c.value, spentAt: c.spentAt ?? 0 }));
    const payments = (await ctx.db.query("settlements").withIndex("by_servant", (q) => q.eq("servantId", servantId)).collect())
      .sort((a, b) => b._creationTime - a._creationTime)
      .map((p) => ({ id: p._id, amount: p.amount, at: p._creationTime, note: p.note ?? "" }));
    return { ...acc, cheques, payments };
  },
});

/** تسجيل إن الأسرة حاسبت الخادم على مبلغ (أدمن بس) */
export const settle = mutation({
  args: { code: v.string(), servantId: v.id("servants"), amount: v.number(), note: v.optional(v.string()) },
  handler: async (ctx, { code, servantId, amount, note }) => {
    const me = await requireAdmin(ctx, code);
    if (!(amount > 0)) throw new Error("اكتب مبلغ أكبر من صفر");
    const [acc] = await accounts(ctx, servantId);
    if (amount > acc.owed) throw new Error(`المبلغ أكبر من المستحق (${acc.owed} جنيه)`);
    await ctx.db.insert("settlements", { servantId, amount, note, by: me._id });
    return { owed: acc.owed - amount };
  },
});

/** حذف دفعة اتسجلت بالغلط (أدمن بس) */
export const removePayment = mutation({
  args: { code: v.string(), paymentId: v.id("settlements") },
  handler: async (ctx, { code, paymentId }) => {
    await requireAdmin(ctx, code);
    await ctx.db.delete(paymentId);
  },
});
