import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/*.ts");
const QR = (n: string, s = 100) => `اسرة ابطال الايمان  ـ ${n} ـ سفر استير ـ ${s}`;

async function setup() {
  const t = convexTest(schema, modules);
  const { code: admin } = await t.mutation(api.servants.setupFirstAdmin, { name: "جورج" });
  const a = await t.mutation(api.servants.add, { code: admin, name: "مينا", role: "servant" });
  const b = await t.mutation(api.servants.add, { code: admin, name: "كيرلس", role: "servant" });
  await t.mutation(api.cheques.importCheques, {
    code: admin,
    cheques: [
      { name: "أحمد سمير أنيس", value: 300 },
      { name: "كيرلس نبيل", value: 150 },
      { name: "مارك ثابت يعقوب", value: 150 },
    ],
  });
  return { t, admin, mina: a.code, kero: b.code, minaId: a.id };
}

describe("الشيكات", () => {
  it("الإعداد الأول مرة واحدة بس", async () => {
    const t = convexTest(schema, modules);
    expect(await t.query(api.servants.needsSetup, {})).toBe(true);
    await t.mutation(api.servants.setupFirstAdmin, { name: "جورج" });
    expect(await t.query(api.servants.needsSetup, {})).toBe(false);
    await expect(t.mutation(api.servants.setupFirstAdmin, { name: "حد تاني" })).rejects.toThrow();
  });

  it("الصرف بيخصم من الرصيد", async () => {
    const { t, mina } = await setup();
    const r = await t.mutation(api.cheques.spend, { code: mina, qr: QR("أحمد سمير أنيس", 284), hold: true });
    expect(r).toMatchObject({ result: "ok", value: 300, remaining: 300 });
    const ov = await t.query(api.cheques.overview, { code: mina });
    expect(ov).toMatchObject({ count: 3, spentCount: 1, total: 600, remaining: 300 });
  });

  it("الشيك يتصرف مرة واحدة، وأي محاولة تانية بتشوف مين صرفه", async () => {
    const { t, mina, kero } = await setup();
    await t.mutation(api.cheques.spend, { code: mina, qr: QR("كيرلس نبيل"), hold: true });
    const again = await t.mutation(api.cheques.spend, { code: kero, qr: QR("كيرلس نبيل"), hold: true });
    expect(again).toMatchObject({ result: "used", byName: "مينا" });
    expect((await t.query(api.cheques.overview, { code: kero })).remaining).toBe(450);
  });

  it("موبايلين يمسحوا نفس الشيك في نفس اللحظة: واحد بس ينجح", async () => {
    const { t, mina, kero } = await setup();
    const rs = await Promise.all([
      t.mutation(api.cheques.spend, { code: mina, qr: QR("مارك ثابت يعقوب"), hold: true }),
      t.mutation(api.cheques.spend, { code: kero, qr: QR("مارك ثابت يعقوب"), hold: true }),
    ]);
    expect(rs.filter((r) => r.result === "ok")).toHaveLength(1);
    expect(rs.filter((r) => r.result === "used")).toHaveLength(1);
  });

  it("المطابقة بتتجاهل اختلاف الهمزات والمسافات", async () => {
    const { t, mina } = await setup();
    const r = await t.mutation(api.cheques.spend, { code: mina, qr: QR("احمد  سمير   انيس"), hold: true });
    expect(r.result).toBe("ok");
  });

  it("QR غريب أو اسم مش موجود", async () => {
    const { t, mina } = await setup();
    expect((await t.mutation(api.cheques.spend, { code: mina, qr: "https://example.com", hold: true })).result).toBe("invalid");
    expect((await t.mutation(api.cheques.spend, { code: mina, qr: QR("حد مش موجود"), hold: true })).result).toBe("unknown");
  });

  it("كود غلط مبيدخلش", async () => {
    const { t } = await setup();
    await expect(t.mutation(api.cheques.spend, { code: "WRONG1", qr: QR("كيرلس نبيل"), hold: true })).rejects.toThrow();
    expect(await t.query(api.servants.login, { code: "WRONG1" })).toBeNull();
  });

  it("الخادم العادي مبيرفعش شيكات ولا بيسوّي حسابات", async () => {
    const { t, mina, minaId } = await setup();
    await expect(t.mutation(api.cheques.importCheques, { code: mina, cheques: [{ name: "س", value: 50 }] })).rejects.toThrow();
    await expect(t.mutation(api.settlements.settle, { code: mina, servantId: minaId, amount: 10 })).rejects.toThrow();
  });

  it("إعادة رفع الـPDF ما بتلمسش الشيكات المصروفة", async () => {
    const { t, admin, mina } = await setup();
    await t.mutation(api.cheques.spend, { code: mina, qr: QR("أحمد سمير أنيس"), hold: true });
    const r = await t.mutation(api.cheques.importCheques, {
      code: admin,
      cheques: [{ name: "أحمد سمير أنيس", value: 999 }, { name: "كيرلس نبيل", value: 200 }, { name: "جديد", value: 50 }],
    });
    expect(r).toEqual({ added: 1, updated: 1, skippedSpent: 1 });
    const list = await t.query(api.cheques.list, { code: admin });
    expect(list.find((c) => c.name === "أحمد سمير أنيس")?.value).toBe(300);
  });

  it("اسم متكرر في الملف بيترفض", async () => {
    const { t, admin } = await setup();
    await expect(t.mutation(api.cheques.importCheques, { code: admin, cheques: [{ name: "أ ب", value: 50 }, { name: "أ  ب", value: 50 }] })).rejects.toThrow();
  });
});

describe("حسابات الخدام", () => {
  it("المستحق = اللي دفعه والأسرة حاسبت عليه ناقص التسويات", async () => {
    const { t, admin, mina, minaId } = await setup();
    await t.mutation(api.cheques.spend, { code: mina, qr: QR("أحمد سمير أنيس"), hold: true }); // 300
    await t.mutation(api.cheques.spend, { code: mina, qr: QR("كيرلس نبيل"), hold: true }); // 150
    let d = await t.query(api.settlements.detail, { code: admin, servantId: minaId });
    expect(d).toMatchObject({ spent: 450, paid: 0, owed: 450, count: 2 });
    await t.mutation(api.settlements.settle, { code: admin, servantId: minaId, amount: 300 });
    d = await t.query(api.settlements.detail, { code: admin, servantId: minaId });
    expect(d).toMatchObject({ paid: 300, owed: 150 });
    await expect(t.mutation(api.settlements.settle, { code: admin, servantId: minaId, amount: 151 })).rejects.toThrow();
  });

  it("لو المفتاح اتقفل الشيك مبيتحسبش على الأسرة", async () => {
    const { t, admin, mina, minaId } = await setup();
    const r = await t.mutation(api.cheques.spend, { code: mina, qr: QR("أحمد سمير أنيس"), hold: true });
    if (r.result !== "ok") throw new Error("expected ok");
    await t.mutation(api.cheques.setHold, { code: mina, chequeId: r.id, hold: false });
    const d = await t.query(api.settlements.detail, { code: admin, servantId: minaId });
    expect(d.owed).toBe(0);
  });

  it("الخادم يشوف حسابه بس", async () => {
    const { t, mina, kero, minaId } = await setup();
    await expect(t.query(api.settlements.detail, { code: kero, servantId: minaId })).rejects.toThrow();
    const ov = await t.query(api.settlements.overview, { code: mina });
    expect(ov.rows).toHaveLength(1);
  });

  it("إلغاء الصرف بيرجّع الشيك للرصيد", async () => {
    const { t, admin, mina } = await setup();
    const r = await t.mutation(api.cheques.spend, { code: mina, qr: QR("كيرلس نبيل"), hold: true });
    if (r.result !== "ok") throw new Error();
    await t.mutation(api.cheques.undoSpend, { code: admin, chequeId: r.id });
    expect((await t.query(api.cheques.overview, { code: admin })).remaining).toBe(600);
    await expect(t.mutation(api.cheques.undoSpend, { code: mina, chequeId: r.id })).rejects.toThrow();
  });
});
