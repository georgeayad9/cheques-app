import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { Me } from "../App";
import { money, when } from "../lib/format";
import { Top } from "../lib/ui";

export default function ServantDetail({ me, servantId, onBack }: { me: Me; servantId: Id<"servants">; onBack: () => void }) {
  const d = useQuery(api.settlements.detail, { code: me.code, servantId });
  const settle = useMutation(api.settlements.settle);
  const removePayment = useMutation(api.settlements.removePayment);
  const [amount, setAmount] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const isAdmin = me.role === "admin";

  if (!d) return <div className="page muted">لحظة...</div>;
  const n = Number(amount);
  const valid = n > 0 && n <= d.owed;
  const chips = [100, 300, 500, 1000].filter((v) => v < d.owed);

  const save = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await settle({ code: me.code, servantId, amount: n });
      setMsg({ ok: true, text: `اتسجلت التسوية. الباقي له ${money(r.owed)} جنيه` });
      setAmount("");
    } catch (e: any) { setMsg({ ok: false, text: String(e.message ?? e).split("\n")[0] }); }
    setBusy(false);
  };

  return (
    <>
      <Top title={d.name} onBack={isAdmin ? onBack : undefined} />
      <main className="page">
        <div className="stats">
          <div className="stat"><div className="num">{money(d.spent)}</div><div className="muted">دفع</div></div>
          <div className="stat"><div className="num">{money(d.paid)}</div><div className="muted">الأسرة سدّدت</div></div>
          <div className="stat"><div className="num">{money(d.owed)}</div><div className="muted">الباقي له</div></div>
        </div>

        {isAdmin && (
          <section className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <label htmlFor="amt" style={{ fontWeight: 500 }}>الأسرة حاسبته على كام؟</label>
            <div className="field">
              <input id="amt" inputMode="numeric" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} />
              <span>جنيه</span>
            </div>
            <div className="chips">
              {chips.map((v) => <button key={v} className={`chip ${n === v ? "on" : ""}`} onClick={() => setAmount(String(v))}>{money(v)}</button>)}
              {d.owed > 0 && <button className={`chip ${n === d.owed ? "on" : ""}`} onClick={() => setAmount(String(d.owed))}>الكل</button>}
            </div>
            {n > 0 && <div className="muted" style={{ fontSize: 16 }}>{n <= d.owed ? `هيبقى الباقي له ${money(d.owed - n)} جنيه` : `المبلغ أكبر من المستحق (${money(d.owed)})`}</div>}
            {msg && <div className={msg.ok ? "ok-box" : "err"}>{msg.text}</div>}
            <button className="btn primary" disabled={!valid || busy} onClick={save}>سجّل التسوية</button>
          </section>
        )}

        {d.payments.length > 0 && (
          <section className="card" style={{ padding: "8px 16px" }}>
            <div style={{ fontWeight: 500 }}>الدفعات اللي اتسجلت</div>
            {d.payments.map((p) => (
              <div key={p.id} className="spread" style={{ borderTop: "1px solid var(--border)", padding: "4px 0" }}>
                <span>{money(p.amount)} جنيه<span className="muted" style={{ display: "block" }}>{when(p.at)}</span></span>
                {isAdmin && <button className="back" onClick={() => { if (confirm("تحذف الدفعة دي؟")) removePayment({ code: me.code, paymentId: p.id }); }}>حذف</button>}
              </div>
            ))}
          </section>
        )}

        <section className="card" style={{ padding: "8px 16px" }}>
          <div style={{ fontWeight: 500 }}>الشيكات اللي دفعها ({d.cheques.length})</div>
          {d.cheques.length === 0 && <div className="muted">لسه مفيش.</div>}
          {d.cheques.map((c) => (
            <div key={c.id} className="spread" style={{ borderTop: "1px solid var(--border)", padding: "4px 0" }}>
              <span>{c.name}<span className="muted" style={{ display: "block" }}>{when(c.spentAt)}</span></span>
              <span style={{ fontWeight: 500 }}>{money(c.value)}</span>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
