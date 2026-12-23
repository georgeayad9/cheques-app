import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import { clearCode, getCode } from "./lib/session";
import Login from "./screens/Login";
import Home from "./screens/Home";
import Scan from "./screens/Scan";
import Cheques from "./screens/Cheques";
import Accounts from "./screens/Accounts";
import ServantDetail from "./screens/ServantDetail";
// شاشة رفع الـPDF تقيلة (مكتبة PDF)، فبنحمّلها لما الأدمن يفتحها بس
const Import = lazy(() => import("./screens/Import"));
import Team from "./screens/Team";

export type Me = { id: Id<"servants">; name: string; role: "admin" | "servant"; code: string };
export type Route =
  | { name: "home" }
  | { name: "scan" }
  | { name: "cheques" }
  | { name: "accounts" }
  | { name: "servant"; id: Id<"servants"> }
  | { name: "import" }
  | { name: "team" };

/** لو الكود اتوقف أو اتغيّر والسيرفر رفض، نرجع لشاشة الدخول بدل ما البرنامج ينهار. */
class Boundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: Error) { return { error: e.message }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page">
        <div className="err">{this.state.error.replace(/^.*Uncaught Error:\s*/s, "").split("\n")[0]}</div>
        <button className="btn primary" onClick={() => { clearCode(); location.reload(); }}>رجوع لشاشة الدخول</button>
      </div>
    );
  }
}

function Authed({ code, onLogout }: { code: string; onLogout: (notice?: string) => void }) {
  const me = useQuery(api.servants.login, { code });
  const [route, go] = useState<Route>({ name: "home" });
  useEffect(() => { if (me === null) onLogout("الكود ده مش مسجّل. راجع كودك مع أمين الخدمة"); }, [me]);
  if (me === undefined) return <div className="page muted">لحظة...</div>;
  if (me === null) return null;
  const user: Me = { ...me, code };
  const home = () => go({ name: "home" });
  switch (route.name) {
    case "scan": return <Scan me={user} onClose={home} onManual={() => go({ name: "cheques" })} />;
    case "cheques": return <Cheques me={user} onBack={home} />;
    case "accounts": return <Accounts me={user} onBack={home} onOpen={(id) => go({ name: "servant", id })} />;
    case "servant": return <ServantDetail me={user} servantId={route.id} onBack={() => go({ name: "accounts" })} />;
    case "import": return <Suspense fallback={<div className="page muted">لحظة...</div>}><Import me={user} onBack={home} /></Suspense>;
    case "team": return <Team me={user} onBack={home} />;
    default: return <Home me={user} go={go} onLogout={onLogout} />;
  }
}

export default function App() {
  const [code, setCodeState] = useState(getCode());
  const [notice, setNotice] = useState("");
  return (
    <div className="app">
      <Boundary>
        {code ? <Authed code={code} onLogout={(n) => { clearCode(); setNotice(n ?? ""); setCodeState(""); }} /> : <Login notice={notice} onDone={(c) => { setNotice(""); setCodeState(c); }} />}
      </Boundary>
    </div>
  );
}
