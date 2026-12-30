import type { ReactNode } from 'react';
import type { Item } from '../../lib/types';

/** What is known about the part itself. Only what was filled in is shown. */
export function ItemFacts({ item }: { item: Item }) {
  return (
    <dl className="facts">
      {item.sku && <Fact name="מק״ט">{item.sku}</Fact>}
      {item.unit_price != null && <Fact name="מחיר יחידה">₪{item.unit_price}</Fact>}
      {item.unit_weight_g != null && <Fact name="משקל יחידה">{item.unit_weight_g} ג׳</Fact>}
      {item.purchase_url && <Fact name="קנייה"><OutLink to={item.purchase_url} /></Fact>}
      {item.cad_url && <Fact name="CAD"><OutLink to={item.cad_url} /></Fact>}
      {item.notes && <Fact name="הערות">{item.notes}</Fact>}
    </dl>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return <><dt>{name}</dt><dd>{children}</dd></>;
}

function OutLink({ to }: { to: string }) {
  return <a href={to} target="_blank" rel="noreferrer">קישור</a>;
}
