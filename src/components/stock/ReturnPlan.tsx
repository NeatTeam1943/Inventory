import { useState } from 'react';
import { today } from '../../lib/format';
import { Field } from '../ui';

/** Until when parts are away from their home, and why. */
export function useReturnPlan() {
  const [until, setUntil] = useState('');
  const [reason, setReason] = useState('');
  const isPast = until !== '' && until < today();   // would be late the moment it is saved (issue 113)
  return { until, setUntil, reason, setReason, isPast };
}

export function ReturnPlanFields({ plan, example }: { plan: ReturnType<typeof useReturnPlan>; example: string }) {
  return (
    <>
      <Field label="חוזר עד (לא חובה)" hint={plan.isPast ? 'התאריך כבר עבר' : undefined}>
        <input type="date" min={today()} value={plan.until} onChange={(e) => plan.setUntil(e.target.value)} />
      </Field>
      <Field label="למה (לא חובה)"><input value={plan.reason} onChange={(e) => plan.setReason(e.target.value)} placeholder={example} /></Field>
    </>
  );
}
