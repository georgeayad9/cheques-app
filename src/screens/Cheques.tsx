import { useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Me } from "../App";
import { money, when } from "../lib/format";
import { Modal, Top } from "../lib/ui";
import { normalizeName } from "../../convex/lib";

type Filter = "all" | "unspent" | "spent";

export default function Cheques({ me, onBack }: { me: Me; onBack: () => void }) {
  const list = useQuery(api.cheques.list, { code: me.code });
  const spend = useMutation(api.cheques.spend);
  const undo = useMutation(api.cheques.undoSpend);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [pick, setPick] = useState<NonNullable<typeof list>[number] | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => {
    const key = normalizeName(q);
    return (list ?? []).filter((c) => (filter === "all" || c.status === filter) && (!key || normalizeName(c.name).includes(key)));
  }, [list, q, filter]);

  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    try { setMsg({ ok: true, text: await fn() }); } catch (e: any) { setMsg({ ok: false, text: String(e.message ?? e).split("\n")[0] }); }
    setBusy(false); setPick(null);
  };

  return (
    <>
      <Top title="كل الشيكات" onBack={onBack} />
      <main className="page">
        <input className="input" placeholder="دوّر بالاسم" aria-label="بحث بالاسم" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          {([["all", "الكل"], ["unspent", "لسه"], ["spent", "اتصرف"]] as const).map(([k, t]) => (
            <button key={k} className={`chip ${filter === k ? "on" : ""}`} onClick={() => setFilter(k)}>{t}</button>
          ))}
        </div>
        {msg && <div className={msg.ok ? "ok-box" : "err"}>{msg.text}</div>}
        {list === undefined && <div className="muted">لحظة...</div>}
        {rows.map((c) => (
          <button key={c.id} className="list-row" onClick={() => setPick(c)}>
            <span>
              <span style={{ display: "block" }}>{c.name}</span>
              <span className="muted" style={{ display: "block" }}>
                {money(c.value)} جنيه{c.status === "spent" && c.spentAt ? ` · ${when(c.spentAt)} · ${c.spentByName}` : ""}
              </span>
            </span>
            {c.status === "spent" ? <span className="tag">اتصرف ✓</span> : <span className="tag out">لسه</span>}
          </button>
        ))}
        {list && rows.length === 0 && <div className="muted">مفيش نتايج.</div>}
      </main>

      {pick && (
        <Modal onClose={() => setPick(null)}>
          <h2>{pick.name}</h2>
          <div className="muted">{money(pick.value)} جنيه</div>
          {pick.status === "unspent" ? (
            <>
              <div className="info">استخدم ده لو الـQR مش بيتقري. هيتسجل الصرف على حسابك: {me.name}.</div>
              <button className="btn primary" disabled={busy} onClick={() => run(async () => {
                const r = await spend({ code: me.code, name: pick.name, hold: true });
                if (r.result === "ok") return `اتصرف شيك ${r.name} (${money(r.value)} جنيه)`;
                if (r.result === "used") throw new Error("الشيك ده اتصرف قبل كده");
                throw new Error("الشيك مش موجود");
              })}>اصرف الشيك</button>
            </>
          ) : (
            <>
              <div className="muted">اتصرف يوم {pick.spentAt ? when(pick.spentAt) : ""} على حساب {pick.spentByName}</div>
              {me.role === "admin" && (
                <button className="btn danger" disabled={busy} onClick={() => run(async () => { await undo({ code: me.code, chequeId: pick.id }); return `اتلغى صرف شيك ${pick.name}`; })}>إلغاء الصرف (صُرف بالغلط)</button>
              )}
            </>
          )}
          <button className="btn" onClick={() => setPick(null)}>إغلاق</button>
        </Modal>
      )}
    </>
  );
}
