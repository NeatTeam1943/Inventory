import { Field } from '../../components/ui';

export const HowMany = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
  <Field label="כמה"><input type="number" min="0" step="any" value={value} onChange={(e) => onChange(e.target.value)} /></Field>
);
