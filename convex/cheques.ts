import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin, requireServant } from "./auth";
import { normalizeName, parseQr } from "./lib";

/** كل الشيكات (للنقط والبحث) */
export const list = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    await requireServant(ctx, code);
    const all = await ctx.db.query("cheques").collect();
    const servants = new Map((await ctx.db.query("servants").collect()).map((s) => [s._id, s.name]));
    return all
      .map((c) => ({
        id: c._id,
        name: c.name,
        value: c.value,
        status: c.status,
        spentAt: c.spentAt ?? null,
        spentByName: c.spentBy ? servants.get(c.spentBy) ?? "" : "",
        hold: c.hold ?? false,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "ar"));
  },
});

/** أرقام الصفحة الرئيسية */
export const overview = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    await requireServant(ctx, code);
    const all = await ctx.db.query("cheques").collect();
    let total = 0, remaining = 0, spentCount = 0;
    for (const c of all) {
      total += c.value;
      if (c.status === "spent") spentCount++;
      else remaining += c.value;
    }
    const servants = new Map((await ctx.db.query("servants").collect()).map((s) => [s._id, s.name]));
    const recent = all
      .filter((c) => c.status === "spent")
      .sort((a, b) => (b.spentAt ?? 0) - (a.spentAt ?? 0))
      .slice(0, 3)
      .map((c) => ({ name: c.name, value: c.value, by: c.spentBy ? servants.get(c.spentBy) ?? "" : "" }));
    return { count: all.length, spentCount, total, remaining, recent };
  },
});

/**
 * الصرف. المعاملة دي بتتنفذ ذرّيًا في Convex، يعني لو موبايلين مسحوا
 * نفس الشيك في نفس اللحظة واحد بس هيتصرف والتاني هيشوف "اتصرف قبل كده".
 */
export const spend = mutation({
  args: {
    code: v.string(),
    qr: v.optional(v.string()),
    name: v.optional(v.string()),
    hold: v.boolean(),
  },
  handler: async (ctx, { code, qr, name, hold }) => {
    const me = await requireServant(ctx, code);
    let wanted = name ?? "";
    if (qr !== undefined) {
      const parsed = parseQr(qr);
      if (!parsed) return { result: "invalid" as const };
      wanted = parsed.name;
    }
    const cheque = await ctx.db
      .query("cheques")
      .withIndex("by_nameKey", (q) => q.eq("nameKey", normalizeName(wanted)))
      .unique();
    if (!cheque) return { result: "unknown" as const, name: wanted };
    if (cheque.status === "spent") {
      const by = cheque.spentBy ? await ctx.db.get(cheque.spentBy) : null;
      return {
        result: "used" as const,
        name: cheque.name,
        value: cheque.value,
        spentAt: cheque.spentAt ?? 0,
        byName: by?.name ?? "",
      };
    }
    await ctx.db.patch(cheque._id, { status: "spent", spentAt: Date.now(), spentBy: me._id, hold });
    const all = await ctx.db.query("cheques").withIndex("by_status", (q) => q.eq("status", "unspent")).collect();
    const remaining = all.reduce((s, c) => s + c.value, 0);
    return {
      result: "ok" as const,
      id: cheque._id,
      name: cheque.name,
      value: cheque.value,
      remaining,
      servantName: me.name,
    };
  },
});

/** تغيير مفتاح "الأسرة هتحاسب الخادم" بعد الصرف (الخادم نفسه أو الأدمن) */
export const setHold = mutation({
  args: { code: v.string(), chequeId: v.id("cheques"), hold: v.boolean() },
  handler: async (ctx, { code, chequeId, hold }) => {
    const me = await requireServant(ctx, code);
    const c = await ctx.db.get(chequeId);
    if (!c || c.status !== "spent") throw new Error("الشيك ده مش مصروف");
    if (me.role !== "admin" && c.spentBy !== me._id) throw new Error("ده مش شيكك");
    await ctx.db.patch(chequeId, { hold });
  },
});

/** إلغاء صرف بالغلط (أدمن بس) */
export const undoSpend = mutation({
  args: { code: v.string(), chequeId: v.id("cheques") },
  handler: async (ctx, { code, chequeId }) => {
    await requireAdmin(ctx, code);
    const c = await ctx.db.get(chequeId);
    if (!c) throw new Error("الشيك مش موجود");
    await ctx.db.patch(chequeId, { status: "unspent", spentAt: undefined, spentBy: undefined, hold: undefined });
  },
});

/**
 * رفع شيكات من الـPDF (أدمن بس).
 * - الشيك الجديد بيتضاف.
 * - الشيك الموجود ولسه ماتصرفش بتتحدّث قيمته.
 * - الشيك اللي اتصرف قبل كده ما بيتلمسش أبدًا.
 */
export const importCheques = mutation({
  args: {
    code: v.string(),
    cheques: v.array(v.object({ name: v.string(), value: v.number(), score: v.optional(v.number()), book: v.optional(v.string()) })),
  },
  handler: async (ctx, { code, cheques }) => {
    await requireAdmin(ctx, code);
    const seen = new Set<string>();
    let added = 0, updated = 0, skippedSpent = 0;
    for (const c of cheques) {
      const key = normalizeName(c.name);
      if (!key) throw new Error("فيه شيك من غير اسم");
      if (seen.has(key)) throw new Error(`الاسم ده متكرر في الملف: ${c.name}`);
      seen.add(key);
      if (!(c.value > 0)) throw new Error(`قيمة الشيك غلط: ${c.name}`);
      const existing = await ctx.db.query("cheques").withIndex("by_nameKey", (q) => q.eq("nameKey", key)).unique();
      if (!existing) {
        await ctx.db.insert("cheques", { name: c.name, nameKey: key, value: c.value, score: c.score, book: c.book, status: "unspent" });
        added++;
      } else if (existing.status === "spent") {
        skippedSpent++;
      } else {
        await ctx.db.patch(existing._id, { value: c.value, score: c.score, book: c.book });
        updated++;
      }
    }
    return { added, updated, skippedSpent };
  },
});
