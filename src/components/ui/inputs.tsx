import type { ReactNode } from 'react';

/** A tick box with its words beside it. */
export function Check({ checked, onChange, children, className = '' }: {
  checked: boolean; onChange: (on: boolean) => void; children: ReactNode; className?: string;
}) {
  return <label className={`check ${className}`.trim()}><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {children}</label>;
}

/** The options of a <select>, from a list of things that have names. */
export function Options({ of }: { of: { id: number | string; name: string }[] }) {
  return <>{of.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</>;
}

/** The options of a <select>, from the fixed values of the database and their Hebrew names. */
export function LabelOptions<K extends string>({ values, labels }: { values: K[]; labels: Record<K, string> }) {
  return <>{values.map((v) => <option key={v} value={v}>{labels[v]}</option>)}</>;
}

/** An amount: any number from 0 up. */
export function AmountInput({ value, onChange, max, placeholder }: {
  value: string; onChange: (value: string) => void; max?: number; placeholder?: string;
}) {
  return (
    <input type="number" inputMode="decimal" min="0" max={max} step="any" placeholder={placeholder}
      value={value} onChange={(e) => onChange(e.target.value)} />
  );
}
