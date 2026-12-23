import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { Me } from "../App";
import { money } from "../lib/format";
import { ChevronLeft, Top } from "../lib/ui";

export default function Accounts({ me, onBack, onOpen }: { me: Me; onBack: () => void; onOpen: (id: Id<"servants">) => void }) {
  const ov = useQuery(api.settlements.overview, { code: me.code });
  return (
    <>
      <Top title="حسابات الخدام" onBack={onBack} />
      <main className="page">
        <section className="card gold" style={{ textAlign: "center" }}>
          <div className="muted" style={{ fontSize: 16 }}>مستحق للخدام</div>
          <div className="num big">{money(ov?.owedTotal ?? 0)} جنيه</div>
        </section>
        {ov === undefined && <div className="muted">لحظة...</div>}
        {ov?.rows.map((r) => (
          <button key={r.id} className="list-row" onClick={() => onOpen(r.id)}>
            <span>
              <span style={{ display: "block", fontWeight: 500 }}>{r.name}</span>
              <span className="muted" style={{ display: "block" }}>صرف {r.count} شيكات · اتسدد {money(r.paid)}</span>
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {r.owed <= 0 ? <span className="tag">خلّص</span> : <span style={{ fontWeight: 500 }}>{money(r.owed)} جنيه</span>}
              <ChevronLeft />
            </span>
          </button>
        ))}
        {ov && ov.rows.length === 0 && <div className="muted">مفيش خدام لسه.</div>}
      </main>
    </>
  );
}
