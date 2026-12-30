import { fmtQty } from '../../lib/format';
import { AmountInput, Field } from '../ui';
import { ByWeight } from './ByWeight';
import type { Quantity } from './useQuantity';

/** How many: typed, all that is there, or by weight. */
export function QuantityField({ quantity, unitWeight, label = 'כמות', where = 'כאן' }: {
  quantity: Quantity; unitWeight: number | null | undefined; label?: string; where?: string;
}) {
  const limited = Number.isFinite(quantity.max);
  const all = fmtQty(quantity.max);
  return (
    <>
      <Field label={label} hint={limited ? `יש ${where} ${all}` : undefined}>
        <div className="inline qty-row">
          <AmountInput value={quantity.text} onChange={quantity.type} max={limited ? quantity.max : undefined} />
          {limited && <button type="button" onClick={() => quantity.type(all)}>מקסימום ({all})</button>}
        </div>
      </Field>
      <ByWeight unitWeight={unitWeight} onQty={(q) => quantity.type(String(q))} />
    </>
  );
}
