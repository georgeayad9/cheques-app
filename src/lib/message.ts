import { money } from "./format";

export type MsgRow = { name: string; count: number; paid: number; owed: number };

/** 1 شيك، 2 شيكين، 3 إلى 10 شيكات، وبعد كده شيك */
export function chequesWord(n: number): string {
  if (n === 1) return "شيك";
  if (n === 2) return "شيكين";
  if (n >= 3 && n <= 10) return `${n} شيكات`;
  return `${n} شيك`;
}

/** 23/12/2026 بأرقام إنجليزي */
export function dateText(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** رسالة واتساب جاهزة لأمين الصندوق، بتتبني من الأرقام الحالية */
export function treasurerMessage(args: {
  rows: MsgRow[];
  spentCount: number;
  count: number;
  spentValue: number;
  date: Date;
}): string {
  const owing = args.rows.filter((r) => r.owed > 0);
  const owedTotal = owing.reduce((t, r) => t + r.owed, 0);
  const paidTotal = args.rows.reduce((t, r) => t + r.paid, 0);
  const lines = [
    "سلام يا استاذي",
    "ملخص حسابات الخدام - شيكات أسرة أبطال الإيمان",
    `التاريخ: ${dateText(args.date)}`,
    "",
    `اتصرف ${args.spentCount} شيك من ${args.count}، بقيمة ${money(args.spentValue)} جنيه.`,
    "",
  ];
  if (owing.length === 0) {
    lines.push("مفيش مبالغ مطلوب سدادها للخدام دلوقتي.");
  } else {
    lines.push("المطلوب سداده للخدام:");
    owing.forEach((r, i) => lines.push(`${i + 1}) ${r.name}: ${money(r.owed)} جنيه (${chequesWord(r.count)})`));
    lines.push("", `إجمالي المطلوب: ${money(owedTotal)} جنيه`);
  }
  lines.push(`تم سداد قبل كده: ${money(paidTotal)} جنيه`, "", "ربنا يبارك خدمتكم");
  return lines.join("\n");
}
