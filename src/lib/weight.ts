// Amounts by weight, for parts whose unit has a known weight (a roll of filament, a bag of screws).

const DIVISIBLE_FROM_G = 100;   // a unit this heavy (a roll, a bottle) can be partly used; a screw can't
const NEAR_WHOLE = 0.01;        // weighing is never exact: 1.99 motors are 2

/** How many units weigh this much. The database keeps 3 digits after the point. */
export function unitsOf(grams: number, unitWeight: number): number {
  const units = grams / unitWeight;
  const whole = Math.round(units);
  if (unitWeight < DIVISIBLE_FROM_G || (whole > 0 && Math.abs(units - whole) <= NEAR_WHOLE)) return whole;
  return Math.round(units * 1000) / 1000;
}

const upTo = (digits: number, n: number) => String(Number(n.toFixed(digits)));
/** 250 ג׳, 1.25 ק״ג */
export const fmtWeight = (grams: number) => (Math.round(grams) >= 1000 ? `${upTo(2, grams / 1000)} ק״ג` : `${upTo(grams < 10 ? 1 : 0, grams)} ג׳`);
