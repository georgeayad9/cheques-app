import { describe, expect, it } from "vitest";
import { chequesWord, dateText, treasurerMessage } from "../src/lib/message";

describe("رسالة أمين الصندوق", () => {
  it("بتبدأ بالسلام المطلوب وفيها المطلوب والإجمالي", () => {
    const msg = treasurerMessage({
      rows: [
        { name: "مينا سمير", count: 3, paid: 0, owed: 450 },
        { name: "كيرلس نبيل", count: 2, paid: 100, owed: 300 },
        { name: "خلّص", count: 1, paid: 150, owed: 0 },
      ],
      spentCount: 14, count: 26, spentValue: 2150, date: new Date(2026, 11, 23),
    });
    expect(msg.startsWith("سلام يا استاذي\n")).toBe(true);
    expect(msg).toContain("التاريخ: 23/12/2026");
    expect(msg).toContain("اتصرف 14 شيك من 26، بقيمة 2,150 جنيه.");
    expect(msg).toContain("1) مينا سمير: 450 جنيه (3 شيكات)");
    expect(msg).toContain("2) كيرلس نبيل: 300 جنيه (شيكين)");
    expect(msg).not.toContain("خلّص:");
    expect(msg).toContain("إجمالي المطلوب: 750 جنيه");
    expect(msg).toContain("تم سداد قبل كده: 250 جنيه");
  });
  it("لو مفيش مستحقات", () => {
    const msg = treasurerMessage({ rows: [], spentCount: 0, count: 26, spentValue: 0, date: new Date(2026, 0, 5) });
    expect(msg).toContain("مفيش مبالغ مطلوب سدادها");
    expect(msg).toContain("05/01/2026");
  });
  it("كلمة شيك", () => {
    expect([1, 2, 3, 10, 11].map(chequesWord)).toEqual(["شيك", "شيكين", "3 شيكات", "10 شيكات", "11 شيك"]);
    expect(dateText(new Date(2026, 11, 3))).toBe("03/12/2026");
  });
});
