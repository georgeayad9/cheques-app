import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { setCode } from "../lib/session";

export default function Login({ onDone, notice }: { onDone: (code: string) => void; notice?: string }) {
  const needsSetup = useQuery(api.servants.needsSetup, {});
  const setupAdmin = useMutation(api.servants.setupFirstAdmin);
  const [code, setC] = useState("");
  const [name, setName] = useState("");
  const [created, setCreated] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  if (needsSetup === undefined) return <div className="page muted">لحظة...</div>;

  if (needsSetup && !created) {
    return (
      <div className="page">
        <h1>أول مرة؟</h1>
        <div className="info">اكتب اسمك، وهتبقى الأدمن اللي بيرفع الشيكات وبيضيف باقي الخدام.</div>
        <input className="input" placeholder="اسمك" value={name} onChange={(e) => setName(e.target.value)} aria-label="اسمك" />
        {err && <div className="err">{err}</div>}
        <button className="btn primary" disabled={!name.trim() || busy} onClick={async () => {
          setBusy(true); setErr("");
          try { const r = await setupAdmin({ name }); setCreated(r.code); } catch (e: any) { setErr(e.message); }
          setBusy(false);
        }}>إنشاء حساب الأدمن</button>
      </div>
    );
  }

  if (created) {
    return (
      <div className="page">
        <h1>كودك</h1>
        <div className="card gold" style={{ textAlign: "center" }}>
          <div className="code num" style={{ fontSize: 36, lineHeight: "56px" }}>{created}</div>
          <div className="muted">احفظ الكود ده. هتدخل بيه كل مرة.</div>
        </div>
        <button className="btn primary" onClick={() => { setCode(created); onDone(created); }}>ادخل</button>
      </div>
    );
  }

  return (
    <form className="page" onSubmit={(e) => { e.preventDefault(); if (code.trim()) { setCode(code); onDone(code.trim().toUpperCase()); } }}>
      <h1>شيكات أبطال الإيمان</h1>
      {notice && <div className="err">{notice}</div>}
      <label htmlFor="code" style={{ fontWeight: 500 }}>اكتب كودك</label>
      <input id="code" className="input code" autoCapitalize="characters" autoComplete="off" value={code} onChange={(e) => setC(e.target.value)} placeholder="ABC123" />
      <button className="btn primary" type="submit" disabled={!code.trim()}>ادخل</button>
      <div className="muted">الكود ده بتاخده من أمين الخدمة.</div>
    </form>
  );
}
