import { useState } from 'react';
import { unitsOf } from '../../lib/weight';

// Count by weighing: total grams / grams per unit.
export function ByWeight({ unitWeight, onQty }: { unitWeight: number | null | undefined; onQty: (q: number) => void }) {
  const [grams, setGrams] = useState('');
  if (!unitWeight) return null;
  const units = unitsOf(Number(grams), Number(unitWeight));
  return (
    <div className="inline" style={{ marginBottom: '.7rem' }}>
      <span className="muted">או לפי משקל:</span>
      <input type="number" inputMode="decimal" min="0" step="any" placeholder="גרם" value={grams} onChange={(e) => setGrams(e.target.value)} style={{ width: '7rem' }} />
      {units > 0 && Number.isFinite(units) && <button type="button" onClick={() => onQty(units)}>= {units} יח׳ (יחידה {unitWeight} ג׳)</button>}
    </div>
  );
}
