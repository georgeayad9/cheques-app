import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Me } from "../App";
import { Top } from "../lib/ui";

export default function Team({ me, onBack }: { me: Me; onBack: () => void }) {
  const list = useQuery(api.servants.list, { code: me.code });
  const add = useMutation(api.servants.add);
  const setActive = useMutation(api.servants.setActive);
  const [name, setName] = useState("");
  const [role, setRole] = useState<"servant" | "admin">("servant");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState("");

  return (
    <>
      <Top title="الخدام" sub="كل خادم ليه كود بيدخل بيه" onBack={onBack} />
      <main className="page">
        <section className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <label htmlFor="n" style={{ fontWeight: 500 }}>إضافة خادم</label>
          <input id="n" className="input" placeholder="الاسم" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="chips">
            <button className={`chip ${role === "servant" ? "on" : ""}`} onClick={() => setRole("servant")}>خادم</button>
            <button className={`chip ${role === "admin" ? "on" : ""}`} onClick={() => setRole("admin")}>أدمن</button>
          </div>
          {msg && <div className={msg.ok ? "ok-box" : "err"}>{msg.text}</div>}
          <button className="btn primary" disabled={!name.trim()} onClick={async () => {
            try { const r = await add({ code: me.code, name, role }); setMsg({ ok: true, text: `اتضاف. كوده: ${r.code}` }); setName(""); }
            catch (e: any) { setMsg({ ok: false, text: String(e.message ?? e).split("\n")[0] }); }
          }}>إضافة</button>
        </section>

        {list?.map((s) => (
          <div key={s.id} className="list-row" style={{ opacity: s.active ? 1 : 0.55 }}>
            <span>
              <span style={{ display: "block", fontWeight: 500 }}>{s.name} {s.role === "admin" && <span className="tag">أدمن</span>}</span>
              <button className="code back" style={{ minHeight: 32 }} onClick={() => { navigator.clipboard?.writeText(s.code); setCopied(s.id); }}>
                {s.code} {copied === s.id ? "· اتنسخ" : ""}
              </button>
            </span>
            {s.id !== me.id && (
              <button className="btn small" onClick={() => setActive({ code: me.code, servantId: s.id, active: !s.active })}>{s.active ? "إيقاف" : "تفعيل"}</button>
            )}
          </div>
        ))}
      </main>
    </>
  );
}
