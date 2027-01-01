import { fmtWeight } from '../../lib/weight';

/** What an amount weighs, in small letters under it. Nothing when the weight of a unit is not known. */
export function Weight({ quantity, unitWeight }: { quantity: number; unitWeight: number | null | undefined }) {
  if (!unitWeight || !Number(quantity)) return null;
  return <small className="muted weight">{fmtWeight(Number(quantity) * Number(unitWeight))}</small>;
}
