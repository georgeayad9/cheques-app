import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import App from "./App";
import "./styles.css";

const url = import.meta.env.VITE_CONVEX_URL as string | undefined;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {url ? (
      <ConvexProvider client={new ConvexReactClient(url)}>
        <App />
      </ConvexProvider>
    ) : (
      <div style={{ padding: 24 }}>
        <h1>الإعداد ناقص</h1>
        <p>شغّل <code>npx convex dev</code> الأول عشان يكتب VITE_CONVEX_URL في ملف .env.local، وبعدين أعد تشغيل البرنامج.</p>
      </div>
    )}
  </StrictMode>,
);
