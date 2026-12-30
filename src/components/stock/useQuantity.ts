import { useState } from 'react';
import { fmtQty } from '../../lib/format';

/** An amount that is being typed. Never more than what is physically there (issue 23). */
export function useQuantity(initial: string, max = Infinity) {
  const [text, setText] = useState(initial);
  const amount = Number(text);
  return {
    text,
    amount,
    max,
    isValid: Number.isFinite(amount) && amount > 0 && amount <= max,
    type: (value: string) => setText(value !== '' && Number(value) > max ? fmtQty(max) : value),
    startAgain: () => setText(initial),
  };
}

export type Quantity = ReturnType<typeof useQuantity>;
