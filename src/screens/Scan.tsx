import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation } from "convex/react";
import jsQR from "jsqr";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import type { Me } from "../App";
import { money, when } from "../lib/format";
import { CheckIcon } from "../lib/ui";

type Outcome =
  | { kind: "ok"; id: Id<"cheques">; name: string; value: number; remaining: number }
  | { kind: "used"; name: string; value: number; spentAt: number; byName: string }
  | { kind: "unknown"; name: string }
  | { kind: "invalid" };

export default function Scan({ me, onClose, onManual }: { me: Me; onClose: () => void; onManual: () => void }) {
  const spend = useMutation(api.cheques.spend);
  const setHold = useMutation(api.cheques.setHold);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camErr, setCamErr] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [hold, setHoldState] = useState(true);
  const busy = useRef(false);

  const handleQr = useCallback(async (text: string) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const r = await spend({ code: me.code, qr: text, hold: true });
      setHoldState(true);
      if (r.result === "ok") { navigator.vibrate?.(80); setOutcome({ kind: "ok", id: r.id, name: r.name, value: r.value, remaining: r.remaining }); }
      else if (r.result === "used") { navigator.vibrate?.([80, 60, 80]); setOutcome({ kind: "used", name: r.name, value: r.value, spentAt: r.spentAt, byName: r.byName }); }
      else if (r.result === "unknown") setOutcome({ kind: "unknown", name: r.name });
      else setOutcome({ kind: "invalid" });
    } catch (e: any) {
      busy.current = false;
      setCamErr(String(e.message ?? e).split("\n")[0]);
    }
  }, [me.code, spend]);

  // الكاميرا + قراءة الـQR
  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0, last = 0, stopped = false;
    const canvas = document.createElement("canvas");
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: false });
        if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        const tick = (t: number) => {
          raf = requestAnimationFrame(tick);
          if (busy.current || t - last < 120 || v.videoWidth === 0) return;
          last = t;
          const scale = Math.min(1, 720 / v.videoWidth);
          canvas.width = Math.round(v.videoWidth * scale);
          canvas.height = Math.round(v.videoHeight * scale);
          const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const r = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
          if (r?.data) handleQr(r.data);
        };
        raf = requestAnimationFrame(tick);
      } catch {
        setCamErr("الكاميرا مش شغالة. اسمح للبرنامج بالكاميرا من إعدادات المتصفح، أو دوّر بالاسم.");
      }
    })();
    return () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [handleQr]);

  const next = () => { setOutcome(null); setTimeout(() => { busy.current = false; }, 600); };
  const state = outcome ? (outcome.kind === "ok" ? "good" : "bad") : "";

  return (
    <div className="scan">
      <button className="close" onClick={onClose}>إغلاق</button>
      <video ref={videoRef} muted playsInline />
      <div className={`frame ${state}`}><i style={{ top: 0, right: 0, borderLeft: 0, borderBottom: 0 }} /><i style={{ top: 0, left: 0, borderRight: 0, borderBottom: 0 }} /><i style={{ bottom: 0, right: 0, borderLeft: 0, borderTop: 0 }} /><i style={{ bottom: 0, left: 0, borderRight: 0, borderTop: 0 }} /></div>
      {!outcome && <div className="hint">وجّه الكاميرا على QR الشيك</div>}

      {camErr && !outcome && (
        <div className="sheet">
          <div className="err">{camErr}</div>
          <button className="btn primary" onClick={onManual}>دوّر بالاسم</button>
        </div>
      )}

      {outcome?.kind === "ok" && (
        <div className="sheet">
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--success)", fontWeight: 500 }}><CheckIcon /> اتصرف دلوقتي</div>
          <div className="spread">
            <h1>{outcome.name}</h1>
            <h1>{money(outcome.value)} جنيه</h1>
          </div>
          <div className="muted">المتبقي من كل الشيكات {money(outcome.remaining)} جنيه</div>
          <label className="switch">
            <span>
              <span style={{ display: "block", fontWeight: 500 }}>الأسرة هتحاسب الخادم عليه</span>
              <span className="muted" style={{ display: "block" }}>اتسجل على: {me.name}</span>
            </span>
            <input type="checkbox" checked={hold} onChange={async (e) => {
              const v = e.target.checked; setHoldState(v);
              try { await setHold({ code: me.code, chequeId: outcome.id, hold: v }); } catch { setHoldState(!v); }
            }} />
          </label>
          <button className="btn primary" onClick={next}>الشيك اللي بعده</button>
        </div>
      )}

      {outcome?.kind === "used" && (
        <div className="sheet">
          <div className="used-head"><h2>الشيك ده اتصرف قبل كده</h2></div>
          <div className="spread"><span>{outcome.name}</span><span style={{ fontWeight: 500 }}>{money(outcome.value)} جنيه</span></div>
          <div className="muted">اتصرف يوم {when(outcome.spentAt)} على حساب {outcome.byName}</div>
          <div className="muted">ماتصرفوش تاني. لو فيه غلط، راجع أمين الخدمة.</div>
          <button className="btn primary" onClick={next}>امسح شيك تاني</button>
        </div>
      )}

      {outcome?.kind === "unknown" && (
        <div className="sheet">
          <div className="err">الاسم «{outcome.name}» مش موجود في الشيكات المرفوعة.</div>
          <button className="btn primary" onClick={next}>امسح شيك تاني</button>
        </div>
      )}

      {outcome?.kind === "invalid" && (
        <div className="sheet">
          <div className="err">الـQR ده مش بتاع شيكات أسرة أبطال الإيمان.</div>
          <button className="btn primary" onClick={next}>امسح شيك تاني</button>
        </div>
      )}
    </div>
  );
}
