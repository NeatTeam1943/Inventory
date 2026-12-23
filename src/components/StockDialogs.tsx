import { useState } from 'react';
import { api } from '../lib/api';
import { useLoad, useSession } from '../lib/session';
import { fmtQty, kindLabel, placeName } from '../lib/labels';
import type { Item, ItemHome, ItemSummary, Stock } from '../lib/types';
import { ItemPicker } from './ItemPicker';
import { ErrorBox, Field, Modal, useAction } from './ui';

export type StockDialog =
  | { kind: 'move'; stock: Stock }
  | { kind: 'return'; stock: Stock }
  | { kind: 'remove'; stock: Stock }
  | { kind: 'state'; stock: Stock }
  | { kind: 'count'; stock: Stock }
  | { kind: 'notes'; stock: Stock }
  | { kind: 'home'; stock: Stock; homes: ItemHome[] }
  | { kind: 'add'; itemId: number | null; homes: ItemHome[]; locationId?: number; homeId?: number | null; stateId?: number; unitWeight?: number | null }
  | { kind: 'bring'; locationId: number; locationName: string }
  | { kind: 'countAll'; itemId: number; itemName: string; unitWeight: number | null; rows: Stock[] }
  | { kind: 'moveAll'; locationId: number; locationName: string };

export function StockDialogView({ dialog, onClose, onDone }: { dialog: StockDialog; onClose: () => void; onDone: () => void }) {
  const { locations, states } = useSession();
  const [counts, setCounts] = useState<Record<number, string>>({});   // 'countAll': by stock row
  const { busy, error, run } = useAction();
  const done = () => { onDone(); onClose(); };
  const active = locations.filter((l) => l.active);

  const [qty, setQty] = useState<string>(
    dialog.kind === 'add' ? '1' : dialog.kind === 'count' ? fmtQty(dialog.stock.quantity) : 'stock' in dialog ? fmtQty(dialog.stock.quantity) : '1');
  const [to, setTo] = useState<number | ''>(dialog.kind === 'add' ? (dialog.locationId ?? dialog.homes[0]?.location_id ?? '') : '');
  const [note, setNote] = useState(dialog.kind === 'notes' ? dialog.stock.notes ?? '' : '');
  const [expected, setExpected] = useState('');
  const [reason, setReason] = useState('');
  const [state, setState] = useState<number | ''>(
    dialog.kind === 'add' ? (dialog.stateId ?? states.find((s) => s.is_default)?.id ?? '') : '');
  const [home, setHome] = useState<number | ''>(dialog.kind === 'home' ? (dialog.stock.home_location_id ?? '') : dialog.kind === 'add' ? (dialog.homeId ?? '') : '');
  const [pickedItem, setPickedItem] = useState<number | ''>(dialog.kind === 'add' ? (dialog.itemId ?? '') : '');
  const allItems = useLoad(() => (dialog.kind === 'add' && dialog.itemId == null ? api.items() : Promise.resolve([] as Item[])), []);
  // 'bring': where the picked part is now, outside this place
  const partList = useLoad(() => (dialog.kind === 'bring' ? api.summary() : Promise.resolve([] as ItemSummary[])), []);
  const sources = useLoad(() => (dialog.kind === 'bring' && pickedItem !== '' ? api.stock({ item: pickedItem }) : Promise.resolve([] as Stock[])), [pickedItem]);
  const [source, setSource] = useState<number | null>(null);
  const unitWeight = 'stock' in dialog ? dialog.stock.unit_weight_g
    : dialog.kind === 'add' ? (dialog.unitWeight ?? allItems.data?.find((i) => i.id === pickedItem)?.unit_weight_g ?? null) : null;
  const n = Number(qty);
  const qtyOk = Number.isFinite(n) && n > 0;
  const max = 'stock' in dialog ? Number(dialog.stock.quantity) : Infinity;

  const head = 'stock' in dialog ? `${dialog.stock.item_name} · ${placeName(dialog.stock.location_id, dialog.stock.location_name)} · ${dialog.stock.state_name} (${fmtQty(dialog.stock.quantity)})` : '';
  // Moving / removing / changing state: never more than what is physically there (issue 23).
  const capped = (v: string) => (Number.isFinite(max) && v !== '' && Number(v) > max ? fmtQty(max) : v);
  const qtyField = (label = 'כמות') => (
    <>
      <Field label={label} hint={Number.isFinite(max) ? `יש כאן ${fmtQty(max)}` : undefined}>
        <div className="inline qty-row">
          <input type="number" inputMode="decimal" min="0" max={Number.isFinite(max) ? max : undefined} step="any"
            value={qty} onChange={(e) => setQty(capped(e.target.value))} />
          {Number.isFinite(max) && <button type="button" onClick={() => setQty(fmtQty(max))}>מקסימום ({fmtQty(max)})</button>}
        </div>
      </Field>
      <ByWeight unitWeight={unitWeight} onQty={(q) => setQty(capped(String(q)))} />
    </>
  );

  switch (dialog.kind) {
    case 'move': {
      const s = dialog.stock;
      const toLoc = active.find((l) => l.id === to);
      const leavingHome = toLoc && s.home_location_id !== toLoc.id;
      return (
        <Modal title="הזזה" onClose={onClose}>
          <p className="muted">{head}</p>
          {qtyField()}
          <Field label="לאן">
            <select value={to} onChange={(e) => setTo(e.target.value ? Number(e.target.value) : '')}>
              <option value="">בחירה…</option>
              {(['temporary', 'storage', 'competition'] as const).map((k) => (
                <optgroup key={k} label={kindLabel[k]}>
                  {active.filter((l) => l.kind === k && l.id !== s.location_id).map((l) => (
                    <option key={l.id} value={l.id}>{placeName(l)}{l.id === s.home_location_id ? ' (הבית)' : ''}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          {leavingHome && s.home_location_id && (
            <>
              <Field label="חוזר עד (לא חובה)"><input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} /></Field>
              <Field label="למה (לא חובה)"><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="רובוט 2026, תחרות…" /></Field>
            </>
          )}
          <Field label="הערה ליומן (לא חובה)"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <ErrorBox error={error} />
          <div className="actions">
            <button className="primary" disabled={busy || !qtyOk || n > max || !to}
              onClick={() => run(() => api.moveStock(s.id, n, Number(to), note || null, expected || null, reason || null), done)}>הזזה</button>
          </div>
        </Modal>
      );
    }
    // Back home, all of it or only some (issue 31). The rest stays where it is, with its return date.
    case 'return': {
      const s = dialog.stock;
      return (
        <Modal title={`החזרה ל${placeName(s.home_location_id, s.home_name ?? '')}`} onClose={onClose}>
          <p className="muted">{head}</p>
          {qtyField('כמה להחזיר')}
          {qtyOk && n < max && <p className="muted">השאר ({fmtQty(max - n)}) נשאר ב{placeName(s.location_id, s.location_name)}.</p>}
          <ErrorBox error={error} />
          <div className="actions">
            <button className="primary" disabled={busy || !qtyOk || n > max || !s.home_location_id}
              onClick={() => run(() => api.moveStock(s.id, n, Number(s.home_location_id), null, null, null), done)}>החזרה</button>
          </div>
        </Modal>
      );
    }
    case 'remove':
      return (
        <Modal title="הורדה מהמלאי" onClose={onClose}>
          <p className="muted">{head}</p>
          {qtyField('כמה להוריד')}
          <Field label="למה"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="נגמר, נזרק, נשבר…" /></Field>
          <ErrorBox error={error} />
          <div className="actions">
            <button className="danger" disabled={busy || !qtyOk || n > max}
              onClick={() => run(() => api.removeStock(dialog.stock.id, n, note || null), done)}>הורדה</button>
          </div>
        </Modal>
      );
    case 'state':
      return (
        <Modal title="שינוי מצב" onClose={onClose}>
          <p className="muted">{head}</p>
          {qtyField('כמה יחידות')}
          <Field label="מצב חדש">
            <select value={state} onChange={(e) => setState(e.target.value ? Number(e.target.value) : '')}>
              <option value="">בחירה…</option>
              {states.filter((x) => x.active && x.id !== dialog.stock.state_id).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
          <Field label="הערה (מה קרה?)"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <ErrorBox error={error} />
          <div className="actions">
            <button className="primary" disabled={busy || !qtyOk || n > max || !state}
              onClick={() => run(() => api.changeState(dialog.stock.id, n, Number(state), note || null), done)}>שמירה</button>
          </div>
        </Modal>
      );
    case 'count':
      return (
        <Modal title="ספירה" onClose={onClose}>
          <p className="muted">{head}</p>
          <Field label="כמה ספרת?"><input type="number" inputMode="decimal" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} /></Field>
          <ByWeight unitWeight={unitWeight} onQty={(q) => setQty(String(q))} />
          <ErrorBox error={error} />
          <div className="actions">
            <button className="primary" disabled={busy || !(Number.isFinite(n) && n >= 0)}
              onClick={() => run(() => api.setCount(dialog.stock.id, n), done)}>שמירה</button>
          </div>
        </Modal>
      );
    // The whole part, everywhere it is. Fields start empty, so each number is a real count.
    case 'countAll': {
      const filled = dialog.rows.every((s) => { const v = counts[s.id] ?? ''; return v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0; });
      const put = (id: number, v: string) => setCounts((c) => ({ ...c, [id]: v }));
      return (
        <Modal title={`ספירה: ${dialog.itemName}`} onClose={onClose}>
          <p className="muted">{dialog.rows.length ? 'כמה יש בכל מקום? 0 אם לא נשאר כלום.' : 'לפי המערכת אין מלאי של החלק הזה. אם מצאתם, סוגרים ומוסיפים אותו.'}</p>
          {dialog.rows.map((s) => (
            <div key={s.id}>
              <Field label={`${placeName(s.location_id, s.location_name)} · ${s.state_name}`}>
                <div className="inline qty-row">
                  <input type="number" inputMode="decimal" min="0" step="any" value={counts[s.id] ?? ''} onChange={(e) => put(s.id, e.target.value)} />
                  <button type="button" onClick={() => put(s.id, fmtQty(s.quantity))}>כמו שרשום ({fmtQty(s.quantity)})</button>
                </div>
              </Field>
              <ByWeight unitWeight={dialog.unitWeight} onQty={(q) => put(s.id, String(q))} />
            </div>
          ))}
          <ErrorBox error={error} />
          <div className="actions">
            <button className="primary" disabled={busy || !filled}
              onClick={() => run(() => api.countItem(dialog.itemId, dialog.rows.map((s) => ({ stock: s.id, was: Number(s.quantity), quantity: Number(counts[s.id]) }))), done)}>
              {dialog.rows.length ? 'שמירת הספירה' : 'נכון, אין מלאי'}
            </button>
          </div>
        </Modal>
      );
    }
    case 'notes':
      return (
        <Modal title="הערה על היחידות" onClose={onClose}>
          <p className="muted">{head}</p>
          <Field label="הערה"><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} /></Field>
          <ErrorBox error={error} />
          <div className="actions">
            <button className="primary" disabled={busy} onClick={() => run(() => api.setStockNotes(dialog.stock.id, note), done)}>שמירה</button>
          </div>
        </Modal>
      );
    case 'home':
      return (
        <Modal title="לאן זה שייך?" onClose={onClose}>
          <p className="muted">{head}</p>
          <Field label="בית">
            <select value={home} onChange={(e) => setHome(e.target.value ? Number(e.target.value) : '')}>
              <option value="">בלי בית</option>
              {dialog.homes.map((h) => <option key={h.location_id} value={h.location_id}>{placeName(h.location_id, h.location_name)}</option>)}
            </select>
          </Field>
          <ErrorBox error={error} />
          <div className="actions">
            <button className="primary" disabled={busy} onClick={() => run(() => api.setStockHome(dialog.stock.id, home === '' ? null : home), done)}>שמירה</button>
          </div>
        </Modal>
      );
    case 'add': {
      const atHome = dialog.homes.some((h) => h.location_id === to);
      return (
        <Modal title="הוספה למלאי" onClose={onClose}>
          {dialog.itemId == null && (
            <ItemPicker label="איזה חלק" items={allItems.data} error={allItems.error} value={pickedItem} onChange={setPickedItem} />
          )}
          {qtyField()}
          <Field label="איפה זה עכשיו">
            <select value={to} onChange={(e) => setTo(e.target.value ? Number(e.target.value) : '')}>
              <option value="">בחירה…</option>
              {active.map((l) => <option key={l.id} value={l.id}>{placeName(l)}{dialog.homes.some((h) => h.location_id === l.id) ? ' (בית)' : ''}</option>)}
            </select>
          </Field>
          {!atHome && dialog.homes.length > 0 && to !== '' && (
            <Field label="לאן זה שייך">
              <select value={home} onChange={(e) => setHome(e.target.value ? Number(e.target.value) : '')}>
                <option value="">בלי בית</option>
                {dialog.homes.map((h) => <option key={h.location_id} value={h.location_id}>{placeName(h.location_id, h.location_name)}</option>)}
              </select>
            </Field>
          )}
          <Field label="מצב">
            <select value={state} onChange={(e) => setState(e.target.value ? Number(e.target.value) : '')}>
              {states.filter((x) => x.active).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </Field>
          <Field label="הערה ליומן (לא חובה)"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="הגיע מהזמנה…" /></Field>
          <ErrorBox error={error} />
          <div className="actions">
            <button className="primary" disabled={busy || !qtyOk || to === '' || pickedItem === ''}
              onClick={() => run(() => api.addStock(Number(pickedItem), Number(to), n, state === '' ? null : state, atHome ? null : (home === '' ? null : home), note || null), done)}>הוספה</button>
          </div>
        </Modal>
      );
    }
    // Into a robot or project: units that already exist move here, nothing is created.
    case 'bring': {
      const rows = pickedItem === '' ? [] : (sources.data ?? []).filter((s) => s.item_id === pickedItem && s.location_id !== dialog.locationId)
        .sort((x, y) => Number(y.counts_as_usable) - Number(x.counts_as_usable) || Number(y.location_kind === 'storage') - Number(x.location_kind === 'storage'));
      const s = rows.find((x) => x.id === source) ?? rows[0];
      const here = s ? Number(s.quantity) : 0;
      const loaded = pickedItem !== '' && sources.data !== undefined && (sources.data.length === 0 || sources.data[0].item_id === pickedItem);
      return (
        <Modal title={`העברת חלק ל${dialog.locationName}`} onClose={onClose}>
          <ItemPicker label="איזה חלק" items={partList.data} error={partList.error ?? sources.error} value={pickedItem}
            onChange={(v) => { setPickedItem(v); setSource(null); setQty('1'); }} />
          {loaded && rows.length === 0 && <p className="muted">אין מלאי של החלק הזה במקום אחר.</p>}
          {s && (
            <>
              <Field label="מאיפה">
                <select value={s.id} onChange={(e) => { setSource(Number(e.target.value)); setQty('1'); }}>
                  {rows.map((x) => <option key={x.id} value={x.id}>{placeName(x.location_id, x.location_name)} · {x.state_name} ({fmtQty(x.quantity)})</option>)}
                </select>
              </Field>
              <Field label="כמות" hint={`יש שם ${fmtQty(here)}`}>
                <div className="inline qty-row">
                  <input type="number" inputMode="decimal" min="0" max={here} step="any" value={qty}
                    onChange={(e) => setQty(Number(e.target.value) > here ? fmtQty(here) : e.target.value)} />
                  <button type="button" onClick={() => setQty(fmtQty(here))}>מקסימום ({fmtQty(here)})</button>
                </div>
              </Field>
              <ByWeight key={s.id} unitWeight={s.unit_weight_g} onQty={(q) => setQty(fmtQty(Math.min(q, here)))} />
            </>
          )}
          <ErrorBox error={error} />
          <div className="actions">
            <button className="primary" disabled={busy || !s || !qtyOk || n > here}
              onClick={() => run(() => api.moveStock(s.id, n, dialog.locationId, null, null, null), done)}>העברה לכאן</button>
          </div>
        </Modal>
      );
    }
    case 'moveAll': {
      const toLoc = active.find((l) => l.id === to);
      return (
        <Modal title={`להעביר את כל מה שב${dialog.locationName}`} onClose={onClose}>
          <p className="muted">כל החלקים עוברים, גם מהאזורים שבפנים, וכל אחד זוכר מאיפה הוא בא. אחר כך "החזרה למקום" מחזירה הכל.</p>
          <Field label="לאן">
            <select value={to} onChange={(e) => setTo(e.target.value ? Number(e.target.value) : '')}>
              <option value="">בחירה…</option>
              {(['competition', 'temporary', 'storage'] as const).map((k) => (
                <optgroup key={k} label={kindLabel[k]}>
                  {active.filter((l) => l.kind === k && l.id !== dialog.locationId).map((l) => <option key={l.id} value={l.id}>{placeName(l)}</option>)}
                </optgroup>
              ))}
            </select>
          </Field>
          {toLoc && (
            <>
              <Field label="חוזר עד (לא חובה)"><input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} /></Field>
              <Field label="למה (לא חובה)"><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="תחרות…" /></Field>
            </>
          )}
          <ErrorBox error={error} />
          <div className="actions">
            <button className="primary" disabled={busy || !to}
              onClick={() => run(() => api.moveLocation(dialog.locationId, Number(to), expected || null, reason || null), done)}>להעביר הכל</button>
          </div>
        </Modal>
      );
    }
  }
}

// Count by weighing: total grams / grams per unit.
function ByWeight({ unitWeight, onQty }: { unitWeight: number | null | undefined; onQty: (q: number) => void }) {
  const [grams, setGrams] = useState('');
  if (!unitWeight) return null;
  const q = Math.round(Number(grams) / Number(unitWeight));
  return (
    <div className="inline" style={{ marginBottom: '.7rem' }}>
      <span className="muted">או לפי משקל:</span>
      <input type="number" inputMode="decimal" min="0" step="any" placeholder="גרם" value={grams} onChange={(e) => setGrams(e.target.value)} style={{ width: '7rem' }} />
      {grams && Number.isFinite(q) && <button type="button" onClick={() => onQty(q)}>= {q} יח׳ (יחידה {unitWeight} ג׳)</button>}
    </div>
  );
}
