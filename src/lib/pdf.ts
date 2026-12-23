import jsQR from "jsqr";
import { parseQr } from "../../convex/lib";

export type ExtractedCheque = {
  page: number;
  name: string;
  book: string;
  score: number | null;
  value: number | null; // null = ما اتقراش، الأدمن يكتبه بإيده
  qr: string | null; // null = الـQR ما اتقراش
};

type CanvasLike = {
  width: number;
  height: number;
  getContext(type: "2d", opts?: unknown): any;
};
export type MakeCanvas = (w: number, h: number) => CanvasLike;

const VALUES = [50, 100, 150, 200, 250, 300, 350, 400, 450, 500];

/** بيدوّر على الـQR بأكتر من حجم ومنطقة لأن بعض الصفحات بتتقري بصعوبة. */
function decodeQr(canvas: CanvasLike, makeCanvas: MakeCanvas): string | null {
  const W = canvas.width, H = canvas.height;
  const regions: [number, number, number, number][] = [
    [0, 0, W, H],
    [Math.floor(W * 0.7), 0, W - Math.floor(W * 0.7), Math.floor(H * 0.6)],
    [Math.floor(W * 0.6), 0, W - Math.floor(W * 0.6), Math.floor(H * 0.7)],
  ];
  for (const [x, y, w, h] of regions) {
    for (const scale of [1, 0.6, 1.4]) {
      const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
      const c = makeCanvas(cw, ch);
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(canvas as any, x, y, w, h, 0, 0, cw, ch);
      const img = ctx.getImageData(0, 0, cw, ch);
      const r = jsQR(img.data, cw, ch, { inversionAttempts: "attemptBoth" });
      if (r && r.data) return r.data;
    }
  }
  return null;
}

/** القيمة مكتوبة على الشيك كرقم في أول سطر المبلغ، زي "100 مائة جنيه مصري لا غير". */
function readValue(textItems: string[]): number | null {
  const text = textItems.join("\n").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
  const found: number[] = [];
  for (const m of text.matchAll(/(?:^|\n|\s)(\d{2,3})(?=\s|\n|$)/g)) {
    const n = Number(m[1]);
    if (VALUES.includes(n)) found.push(n);
  }
  // آخر رقم من القيم المعروفة هو رقم المبلغ (التاريخ والأرقام التانية مش من مضاعفات 50 غالبًا)
  return found.length ? found[found.length - 1] : null;
}

export async function extractCheques(
  pdfjs: any,
  data: ArrayBuffer | Uint8Array,
  makeCanvas: MakeCanvas,
  onProgress?: (done: number, total: number) => void,
): Promise<ExtractedCheque[]> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  const out: ExtractedCheque[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: 3 });
    const canvas = makeCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, canvas, viewport }).promise;
    const qr = decodeQr(canvas, makeCanvas);
    const parsed = qr ? parseQr(qr) : null;
    const tc = await page.getTextContent();
    const value = readValue(tc.items.map((i: any) => i.str).filter((s: string) => s.trim()));
    out.push({
      page: p,
      name: parsed?.name ?? "",
      book: parsed?.book ?? "",
      score: parsed?.score ?? null,
      value,
      qr,
    });
    page.cleanup?.();
    onProgress?.(p, doc.numPages);
  }
  return out;
}
