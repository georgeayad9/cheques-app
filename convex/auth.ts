import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;

/** يرجّع الخادم صاحب الكود، أو يرمي خطأ. */
export async function requireServant(ctx: Ctx, code: string): Promise<Doc<"servants">> {
  const s = await ctx.db
    .query("servants")
    .withIndex("by_code", (q) => q.eq("code", code.trim().toUpperCase()))
    .unique();
  if (!s || !s.active) throw new Error("الكود ده مش مسجّل. راجع كودك مع أمين الخدمة");
  return s;
}

export async function requireAdmin(ctx: Ctx, code: string): Promise<Doc<"servants">> {
  const s = await requireServant(ctx, code);
  if (s.role !== "admin") throw new Error("الصفحة دي للأدمن بس");
  return s;
}
