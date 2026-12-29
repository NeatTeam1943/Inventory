import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { api } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { kindLabel, placeName, placeNameByCode } from '../lib/labels';
import type { Kind } from '../lib/types';
import { Empty, ErrorBox } from '../components/ui';

// Printable QR labels. Scanning one with the phone camera opens that place
// (or part) in Teamlay, so in the workshop nobody has to search for it.
interface Label { key: string; url: string; code: string; title: string; sub: string }

const appUrl = () => window.location.origin + window.location.pathname;

function QR({ text }: { text: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toString(text, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }).then((s) => { if (alive) setSvg(s); });
    return () => { alive = false; };
  }, [text]);
  return <div className="qr" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function LabelsPage() {
  const { locations, teams } = useSession();
  const [params, setParams] = useSearchParams();
  const what = params.get('what') === 'items' ? 'items' : 'locations';
  const items = useLoad(() => (what === 'items' ? api.summary() : Promise.resolve([])), [what]);
  const preset = useMemo(() => new Set((params.get('ids') ?? '').split(',').filter(Boolean).map(Number)), [params]);
  const [picked, setPicked] = useState<Set<number>>(preset);
  const [q, setQ] = useState('');
  useEffect(() => setPicked(preset), [preset]);

  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? '';
  const choices = what === 'locations'
    ? locations.filter((l) => l.active).map((l) => ({ id: l.id, group: kindLabel[l.kind as Kind], label: placeName(l) }))
    : (items.data ?? []).filter((i) => i.active).map((i) => ({ id: i.id, group: 'חלקים', label: i.name + (i.sku ? ` · ${i.sku}` : '') }));
  const shown = choices.filter((c) => !q || c.label.toLowerCase().includes(q.toLowerCase()));
  const groups = [...new Set(shown.map((c) => c.group))];

  const labels: Label[] = what === 'locations'
    ? locations.filter((l) => picked.has(l.id)).map((l) => ({
        key: 'l' + l.id, url: `${appUrl()}#/location/${l.id}`, code: '', title: placeName(l),
        sub: [kindLabel[l.kind as Kind], teamName(l.team_id)].filter(Boolean).join(' · '),
      }))
    : (items.data ?? []).filter((i) => picked.has(i.id)).map((i) => ({
        key: 'i' + i.id, url: `${appUrl()}#/item/${i.id}`, code: i.sku ?? '', title: i.name,
        sub: i.home_codes.length ? 'בית: ' + i.home_codes.map(placeNameByCode).join(', ') : '',
      }));

  const toggle = (id: number, on: boolean) => setPicked((p) => { const n = new Set(p); if (on) n.add(id); else n.delete(id); return n; });
  const setAll = (ids: number[], on: boolean) => setPicked((p) => { const n = new Set(p); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });

  return (
    <div className="page">
      <div className="page-head no-print">
        <div>
          <h1>תוויות QR</h1>
          <p className="muted">מדפיסים, מדביקים על הארון או הארגז, ומי שסורק עם המצלמה של הטלפון מגיע ישר לדף שלו.</p>
        </div>
        <div className="actions">
          <div className="chips">
            <button className={what === 'locations' ? 'chip on' : 'chip'} onClick={() => setParams({ what: 'locations' })}>מקומות</button>
            <button className={what === 'items' ? 'chip on' : 'chip'} onClick={() => setParams({ what: 'items' })}>חלקים וכלים</button>
          </div>
          <button className="primary" data-tour="print" disabled={!labels.length} onClick={() => window.print()}>הדפסה ({labels.length})</button>
        </div>
      </div>
      <ErrorBox error={items.error} />
      <div className="labels-pick no-print">
        <input className="search" placeholder="חיפוש…" value={q} onChange={(e) => setQ(e.target.value)} />
        {groups.map((g) => {
          const ids = shown.filter((c) => c.group === g).map((c) => c.id);
          const allOn = ids.every((id) => picked.has(id));
          return (
            <fieldset key={g}>
              <legend>{g} <button className="link" onClick={() => setAll(ids, !allOn)}>{allOn ? 'בלי אף אחד' : 'הכל'}</button></legend>
              {shown.filter((c) => c.group === g).map((c) => (
                <label key={c.id} className="check"><input type="checkbox" checked={picked.has(c.id)} onChange={(e) => toggle(c.id, e.target.checked)} /> {c.label}</label>
              ))}
            </fieldset>
          );
        })}
        {!shown.length && <Empty>אין מה להציג.</Empty>}
      </div>
      {labels.length > 0 && <h2 className="no-print">תצוגה לפני הדפסה</h2>}
      <div className="labels">
        {labels.map((l) => (
          <div key={l.key} className="label">
            <QR text={l.url} />
            <div className="label-text">
              {l.code && <div className="label-code" dir="ltr">{l.code}</div>}
              <div className="label-title">{l.title}</div>
              {l.sub && <div className="label-sub">{l.sub}</div>}
              <div className="label-brand" dir="ltr">TeaMlay</div>
            </div>
          </div>
        ))}
      </div>
      {!labels.length && <p className="muted no-print">בוחרים למעלה מה להדפיס. <Link to="/locations">חזרה למקומות</Link></p>}
    </div>
  );
}
