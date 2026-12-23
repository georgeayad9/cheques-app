import { useRef, useState } from "react";
import { useMutation } from "convex/react";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { api } from "../../convex/_generated/api";
import type { Me } from "../App";
import { money } from "../lib/format";
import { extractCheques, type ExtractedCheque } from "../lib/pdf";
import { Top } from "../lib/ui";
import { normalizeName } from "../../convex/lib";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const makeCanvas = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c;
};

type Row = ExtractedCheque & { valueText: string };

export default function Import({ me, onBack }: { me: Me; onBack: () => void }) {
  const importCheques = useMutation(api.cheques.importCheques);
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState("");
  const [progress, setProgress] = useState<[number, number] | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ added: number; updated: number; skippedSpent: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (f: File) => {
    setErr(""); setDone(null); setRows(null); setFile(f.name); setProgress([0, 1]);
    try {
      const data = new Uint8Array(await f.arrayBuffer());
      const res = await extractCheques(pdfjs, data, makeCanvas, (d, t) => setProgress([d, t]));
      setRows(res.map((r) => ({ ...r, valueText: r.value ? String(r.value) : "" })));
    } catch (e: any) {
      setErr("الملف ده مش بيتقري. اتأكد إنه PDF الشيكات. " + String(e.message ?? e));
    }
    setProgress(null);
  };

  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs && rs.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  // مشاكل لازم تتحل قبل الحفظ
  const keys = rows?.map((r) => normalizeName(r.name)) ?? [];
  const problems = (rows ?? []).map((r, i) => {
    if (!r.name.trim()) return "الاسم ناقص";
    if (!(Number(r.valueText) > 0)) return "القيمة ناقصة";
    if (keys.indexOf(keys[i]) !== i) return "الاسم متكرر";
    return "";
  });
  const bad = problems.filter(Boolean).length;
  const total = (rows ?? []).reduce((s, r) => s + (Number(r.valueText) || 0), 0);

  const save = async () => {
    if (!rows) return;
    setBusy(true); setErr("");
    try {
      const r = await importCheques({
        code: me.code,
        cheques: rows.map((x) => ({ name: x.name.trim(), value: Number(x.valueText), score: x.score ?? undefined, book: x.book || undefined })),
      });
      setDone(r); setRows(null);
    } catch (e: any) { setErr(String(e.message ?? e).split("\n")[0]); }
    setBusy(false);
  };

  return (
    <>
      <Top title="رفع ملف الشيكات" sub="ارفع PDF فيه كل الشيكات" onBack={onBack} />
      <main className="page">
        <input ref={inputRef} type="file" accept="application/pdf" hidden onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />
        {!rows && !done && (
          <button className="card" style={{ border: "2px dashed var(--primary)", cursor: "pointer", textAlign: "center", background: "#fff" }} onClick={() => inputRef.current?.click()}>
            {progress ? `بقرا الصفحة ${progress[0]} من ${progress[1] || "..."}` : file || "اختار ملف الـPDF"}
          </button>
        )}
        {err && <div className="err">{err}</div>}

        {rows && (
          <>
            <section className="card gold" style={{ textAlign: "center" }}>
              <div className="muted" style={{ fontSize: 16 }}>إجمالي الشيكات</div>
              <div className="num big">{money(total)} جنيه</div>
              <div className="muted">{rows.length} شيك</div>
            </section>
            {bad > 0 ? <div className="err">فيه {bad} شيك محتاج تصليح (متعلّم تحت). صلّحهم وبعدين احفظ.</div>
              : <div className="ok-box">كل الشيكات اتقرت. راجع الأسماء والقيم وبعدين احفظ.</div>}
            <section className="card" style={{ padding: 8, overflowX: "auto" }}>
              <table className="tbl">
                <thead><tr><th>#</th><th>الاسم</th><th>القيمة</th></tr></thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td>{r.page}</td>
                      <td>
                        <input aria-label={`اسم الشيك ${r.page}`} value={r.name} onChange={(e) => set(i, { name: e.target.value })} />
                        {problems[i] && <div className="muted" style={{ color: "var(--danger)" }}>{problems[i]}</div>}
                      </td>
                      <td style={{ width: 84 }}>
                        <input aria-label={`قيمة الشيك ${r.page}`} inputMode="numeric" value={r.valueText} onChange={(e) => set(i, { valueText: e.target.value.replace(/[^\d.]/g, "") })} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <div className="info">لو الشيك اتصرف قبل كده ما بيتلمسش. والشيكات الجديدة بتتضاف.</div>
            <button className="btn primary" disabled={bad > 0 || busy} onClick={save}>احفظ {rows.length} شيك</button>
            <button className="btn" onClick={() => { setRows(null); setFile(""); }}>اختار ملف تاني</button>
          </>
        )}

        {done && (
          <>
            <div className="ok-box">اتحفظ. اتضاف {done.added} شيك{done.updated ? `، واتحدّث ${done.updated}` : ""}{done.skippedSpent ? `، وتجاهلنا ${done.skippedSpent} اتصرفوا قبل كده` : ""}.</div>
            <button className="btn primary" onClick={onBack}>رجوع للرئيسية</button>
          </>
        )}
      </main>
    </>
  );
}
