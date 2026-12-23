import type { ReactNode } from "react";

export const ChevronRight = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 6l6 6-6 6" />
  </svg>
);
export const ChevronLeft = () => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5A6478" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 6l-6 6 6 6" />
  </svg>
);
export const QrIcon = () => (
  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" />
    <path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M20 20h.01M17 20v-3" />
  </svg>
);
export const CheckIcon = ({ size = 24, color = "#2F7A4F" }: { size?: number; color?: string }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12l5 5 9-10" />
  </svg>
);

export function Top({ title, sub, onBack }: { title: string; sub?: string; onBack?: () => void }) {
  return (
    <header className="top">
      {onBack && (
        <button className="back" onClick={onBack}>
          <ChevronRight /> رجوع
        </button>
      )}
      <h1>{title}</h1>
      {sub && <div className="muted">{sub}</div>}
    </header>
  );
}

export function NavRow({ title, sub, onClick }: { title: string; sub?: string; onClick: () => void }) {
  return (
    <button className="list-row" onClick={onClick}>
      <span>
        <span style={{ display: "block", fontWeight: 500 }}>{title}</span>
        {sub && <span className="muted" style={{ display: "block" }}>{sub}</span>}
      </span>
      <ChevronLeft />
    </button>
  );
}

export function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}
