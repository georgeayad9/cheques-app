import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Me, Route } from "../App";
import { money } from "../lib/format";
import { NavRow, QrIcon } from "../lib/ui";

export default function Home({ me, go, onLogout }: { me: Me; go: (r: Route) => void; onLogout: () => void }) {
  const ov = useQuery(api.cheques.overview, { code: me.code });
  const list = useQuery(api.cheques.list, { code: me.code });
  const acc = useQuery(api.settlements.overview, { code: me.code });
  const left = ov ? ov.count - ov.spentCount : 0;
  // اللي اتصرف الأول عشان الشكل يبان كإنه بيتملّي
  const dots = (list ?? []).slice().sort((a, b) => (a.status === b.status ? 0 : a.status === "spent" ? -1 : 1));

  return (
    <>
      <header className="top">
        <div className="muted">أهلًا يا {me.name}</div>
        {ov ? (
          <h1 style={{ fontSize: 48, lineHeight: "64px" }}>
            {left} <span style={{ fontSize: 28 }}>شيك لسه</span>
          </h1>
        ) : <h1>شيكات أبطال الإيمان</h1>}
        {ov && <div className="muted" style={{ fontSize: 16 }}>يعني {money(ov.remaining)} جنيه من {money(ov.total)}</div>}
      </header>
      <main className="page">
        {ov && ov.count === 0 ? (
          <div className="info">لسه مفيش شيكات. {me.role === "admin" ? "ارفع ملف الـPDF من الزرار اللي تحت." : "اطلب من الأدمن يرفع ملف الشيكات."}</div>
        ) : (
          <div className="card" style={{ padding: "16px 8px" }}>
            <div className="dots" role="img" aria-label={`${ov?.spentCount ?? 0} شيك اتصرف و${left} لسه`}>
              {dots.map((c) => <span key={c.id} className={`dot ${c.status === "spent" ? "spent" : ""}`} title={c.name} />)}
            </div>
          </div>
        )}
        <div className="muted" style={{ display: "flex", gap: 16 }}><span>● اتصرف</span><span>○ لسه</span></div>

        {ov && ov.recent.length > 0 && (
          <div className="card" style={{ padding: "8px 16px" }}>
            <div style={{ fontWeight: 500 }}>آخر صرف</div>
            {ov.recent.map((r, i) => (
              <div key={i} className="spread" style={{ borderTop: "1px solid var(--border)", padding: "4px 0" }}>
                <span>{r.name}<span className="muted" style={{ display: "block" }}>{r.by}</span></span>
                <span style={{ fontWeight: 500 }}>{money(r.value)} جنيه</span>
              </div>
            ))}
          </div>
        )}

        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
          <button className="btn primary" onClick={() => go({ name: "scan" })} disabled={!ov || ov.count === 0}><QrIcon /> امسح شيك</button>
          <NavRow title="كل الشيكات" sub="دوّر بالاسم" onClick={() => go({ name: "cheques" })} />
          <NavRow
            title={me.role === "admin" ? "حسابات الخدام" : "حسابي"}
            sub={acc ? (me.role === "admin" ? `مستحق لهم ${money(acc.owedTotal)} جنيه` : `باقي لك ${money(acc.owedTotal)} جنيه`) : undefined}
            onClick={() => (me.role === "admin" ? go({ name: "accounts" }) : go({ name: "servant", id: me.id }))}
          />
          {me.role === "admin" && (
            <div className="row">
              <button className="btn" onClick={() => go({ name: "import" })}>رفع PDF</button>
              <button className="btn" onClick={() => go({ name: "team" })}>الخدام</button>
            </div>
          )}
          <button className="back" style={{ alignSelf: "center" }} onClick={onLogout}>تسجيل خروج</button>
        </div>
      </main>
    </>
  );
}
