import { api } from '../../lib/api';
import { fmtQty } from '../../lib/format';
import { placeName } from '../../lib/placeNames';
import { ActionModal } from '../ui';
import { QuantityField } from './QuantityField';
import { StockTitle } from './StockTitle';
import type { DialogProps } from './types';
import { useQuantity } from './useQuantity';

// Back home, all of it or only some (issue 31). The rest stays where it is, with its return date.
export function ReturnDialog({ stock, onClose, onSaved }: DialogProps<'return'>) {
  const all = Number(stock.quantity);
  const quantity = useQuantity(fmtQty(all), all);
  return (
    <ActionModal title={`החזרה ל${placeName(stock.home_location_id, stock.home_name ?? '')}`} button="החזרה" onClose={onClose} onSaved={onSaved}
      disabled={!quantity.isValid || !stock.home_location_id}
      onSave={() => api.moveStock(stock.id, quantity.amount, Number(stock.home_location_id))}>
      <StockTitle stock={stock} />
      <QuantityField label="כמה להחזיר" quantity={quantity} unitWeight={stock.unit_weight_g} />
      {quantity.isValid && quantity.amount < all && (
        <p className="muted">השאר ({fmtQty(all - quantity.amount)}) נשאר ב{placeName(stock.location_id, stock.location_name)}.</p>
      )}
    </ActionModal>
  );
}
