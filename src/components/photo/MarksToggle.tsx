import { setMarksHidden, useMarksHidden } from '../../lib/photoMarks';

/** Hides the squares on a place's photo, or brings them back. Hidden squares can still be pressed. */
export function MarksToggle() {
  const hidden = useMarksHidden();
  return <button onClick={() => setMarksHidden(!hidden)}>{hidden ? 'הצגת הריבועים' : 'הסתרת הריבועים'}</button>;
}
