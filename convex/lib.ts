// دوال مشتركة بين السيرفر والواجهة (من غير أي اعتماد على convex)

/** يوحّد شكل الاسم عشان المطابقة تشتغل حتى لو الهمزات أو المسافات اختلفت. */
export function normalizeName(s: string): string {
  return s
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "") // تشكيل وتطويل
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export type QrData = { name: string; book: string; score: number | null };

/**
 * الـQR على الشيك شكله:
 * "اسرة ابطال الايمان ـ الاسم ـ سفر استير ـ 284"
 * بنفصل على الشرطة الطويلة (ـ) ونطلّع الاسم.
 */
export function parseQr(text: string): QrData | null {
  const parts = text
    .split(/\s*\u0640+\s*/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;
  if (!normalizeName(parts[0]).includes("ابطال الايمان")) return null;
  const name = parts[1];
  if (!name) return null;
  const last = parts[parts.length - 1];
  const score = parts.length >= 4 && /^[\d.]+$/.test(last) ? Number(last) : null;
  const book = parts.length >= 4 ? parts[2] : "";
  return { name, book, score };
}

export function newCode(len = 6): string {
  // حروف وأرقام من غير الحروف المتشابهة (0/O و1/I)
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = new Uint32Array(len);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  return out;
}
