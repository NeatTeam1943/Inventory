import { useId, useState } from 'react';
import { addOptions } from '../../../lib/itemTemplates';

/** The ready answers of a field. Enter or a comma adds the one that was typed, and a pasted list adds all of it. */
export function OptionsEditor({ options, onChange }: { options: string[]; onChange: (options: string[]) => void }) {
  const [text, setText] = useState('');
  const id = useId();
  const add = (typed: string) => { onChange(addOptions(options, typed)); setText(''); };
  return (
    <div className="field">
      <label htmlFor={id}>תשובות לבחירה *</label>
      <div className="chips option-chips">
        {options.map((o) => (
          <span key={o} className="chip option-chip"><bdi>{o}</bdi>
            <button type="button" className="icon" aria-label={`הסרת ${o}`} onClick={() => onChange(options.filter((x) => x !== o))}>✕</button>
          </span>
        ))}
      </div>
      <div className="option-add">
        <input id={id} value={text} placeholder="למשל: M3" enterKeyHint="enter"
          onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setText(e.target.value))}
          onPaste={(e) => {   // an input drops the line breaks of a pasted column
            const pasted = e.clipboardData.getData('text');
            if (pasted.trim().includes('\n')) { e.preventDefault(); add(pasted); }
          }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add(text); } }}
          onBlur={() => { if (text.trim()) add(text); }} />
        <button type="button" disabled={!text.trim()} onClick={() => add(text)}>הוספה</button>
      </div>
      <small>Enter או פסיק אחרי כל תשובה. אפשר גם להדביק רשימה.</small>
    </div>
  );
}
