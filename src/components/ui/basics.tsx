import type { CSSProperties, ReactNode } from 'react';

export function ErrorBox({ error }: { error: string | null | undefined }) {
  if (!error) return null;
  return <div className="error">{error}</div>;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Badge({ color, children }: { color?: string; children: ReactNode }) {
  return <span className={color ? 'badge tinted' : 'badge'} style={color ? ({ '--c': color } as CSSProperties) : undefined}>{children}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Loading({ children = 'טוען…' }: { children?: ReactNode }) {
  return <div className="pad muted" role="status">{children}</div>;
}

export function NoAccess() {
  return <div className="pad">אין הרשאה לדף הזה.</div>;
}
