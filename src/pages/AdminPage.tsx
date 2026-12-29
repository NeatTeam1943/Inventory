import { useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { useLoad } from '../lib/session';
import { areaLabelName, roleLabel } from '../lib/labels';
import type { AreaLabel, ItemType, State, Team } from '../lib/types';
import { ErrorBox, useAction } from '../components/ui';

const ROLES = ['member', 'team_lead', 'captain', 'mentor', 'admin'];

// States, item types, teams and the permission matrix. People are on the people page.
export function AdminPage() {
  const { can } = useSession();
  if (!can('inventory.manage') && !can('users.grant_permissions')) return <div className="pad">אין הרשאה לדף הזה.</div>;
  return (
    <div className="page narrow">
      <h1>ניהול</h1>
      {can('inventory.manage') && <AreaLabelChoice />}
      {can('inventory.manage') && <SwipeChoice />}
      {can('users.grant_permissions') && <PermissionMatrix />}
      {can('users.edit_membership') && <Teams />}
      {can('inventory.manage') && <Lookups />}
    </div>
  );
}

// What areas show on photos, for all permanent storage (issues 95, 97). One place can differ, in its own form.
function AreaLabelChoice() {
  const { areaLabel, reloadLookups } = useSession();
  const a = useAction();
  return (
    <>
      <h2>אזורים בתמונות</h2>
      <div className="area-label-choice">
        <label>מה כתוב על האזורים בתמונות
          <select value={areaLabel} disabled={a.busy} onChange={(e) => { const v = e.target.value as AreaLabel; a.run(() => api.setDefaultAreaLabel(v), reloadLookups); }}>
            {(Object.keys(areaLabelName) as AreaLabel[]).map((v) => <option key={v} value={v}>{areaLabelName[v]}</option>)}
          </select>
        </label>
        <small className="muted">לכולם, בכל האחסון הקבוע. אפשר לשנות למקום או לאזור אחד בעריכה שלו.</small>
        <ErrorBox error={a.error} />
      </div>
    </>
  );
}

// Swiping between the tabs on a phone, for everyone (issue 102).
function SwipeChoice() {
  const { swipeTabs, reloadLookups } = useSession();
  const a = useAction();
  return (
    <>
      <h2>מעבר בין דפים בטלפון</h2>
      <div className="area-label-choice">
        <label className="check">
          <input type="checkbox" checked={swipeTabs} disabled={a.busy} onChange={(e) => { const on = e.target.checked; a.run(async () => { await api.setSwipeTabs(on); await reloadLookups(); }); }} />
          החלקה לצדדים עוברת בין הדפים
        </label>
        <small className="muted">לכולם. גם כשזה כבוי עוברים בין הדפים בסרגל שלמטה.</small>
        <ErrorBox error={a.error} />
      </div>
    </>
  );
}

function PermissionMatrix() {
  const { data, error, reload } = useLoad(() => api.permissions(), []);
  const { reloadMe } = useSession();
  const a = useAction();
  return (
    <>
      <h2>הרשאות לפי תפקיד</h2>
      <p className="muted">"מנהל/ת מערכת" = כל מי שמסומן/ת כמנהל/ת בדף האנשים, בנוסף לתפקיד שלו/ה.</p>
      <ErrorBox error={error ?? a.error} />
      <div className="table-scroll">
      <table className="parts plain matrix">
        <thead><tr><th>הרשאה</th>{ROLES.map((r) => <th key={r}>{roleLabel[r]}</th>)}</tr></thead>
        <tbody>
          {/* the BOM is off the site (issue 77); its tables and permission stay in the database */}
          {(data ?? []).filter((p) => p.key !== 'inventory.bom').map((p) => (
            <tr key={p.key}>
              <td>{p.label} <span className="muted">· {p.grp}</span></td>
              {ROLES.map((r) => (
                <td key={r}>
                  <input type="checkbox" disabled={a.busy} checked={p.roles.includes(r)}
                    onChange={(e) => a.run(() => api.setRolePermission(r, p.key, e.target.checked), () => { reload(); reloadMe(); })} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </>
  );
}

function Teams() {
  const { teams, reloadLookups } = useSession();
  const a = useAction();
  return (
    <>
      <h2>צוותים</h2>
      <ErrorBox error={a.error} />
      <table className="parts plain stack">
        <thead><tr><th>מזהה</th><th>שם</th><th>סוג</th><th>פעיל</th><th>סדר</th><th></th></tr></thead>
        <tbody>
          {teams.map((t) => <TeamRow key={t.id} value={t} onSave={(v) => a.run(() => api.saveTeam(v), reloadLookups)} busy={a.busy} />)}
          <TeamRow value={{ id: '', name: '', kind: 'team', active: true, sort: teams.length + 1 }}
            onSave={(v) => a.run(() => api.saveTeam(v), reloadLookups)} busy={a.busy} isNew />
        </tbody>
      </table>
    </>
  );
}

function TeamRow({ value, onSave, busy, isNew }: { value: Partial<Team>; onSave: (v: Partial<Team>) => void; busy: boolean; isNew?: boolean }) {
  const [v, setV] = useState(value);
  return (
    <tr>
      <td data-label="מזהה">{isNew ? <input dir="ltr" placeholder="english_id" value={v.id} onChange={(e) => setV({ ...v, id: e.target.value })} /> : <code>{v.id}</code>}</td>
      <td data-label="שם"><input value={v.name ?? ''} placeholder={isNew ? 'צוות חדש…' : ''} onChange={(e) => setV({ ...v, name: e.target.value })} /></td>
      <td data-label="סוג">
        <select value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value as Team['kind'] })}>
          <option value="team">צוות</option><option value="subteam">תת-צוות</option>
        </select>
      </td>
      <td data-label="פעיל"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /></td>
      <td data-label="סדר"><input type="number" className="tiny" value={v.sort} onChange={(e) => setV({ ...v, sort: Number(e.target.value) })} /></td>
      <td data-label=""><button disabled={busy || !v.name || !v.id} onClick={() => { onSave(v); if (isNew) setV(value); }}>{isNew ? 'הוספה' : 'שמירה'}</button></td>
    </tr>
  );
}

function Lookups() {
  const { states, itemTypes, reloadLookups } = useSession();
  const a = useAction();
  return (
    <>
      <ErrorBox error={a.error} />
      <h2>מצבים</h2>
      <table className="parts plain stack">
        <thead><tr><th>שם</th><th>נחשב תקין</th><th>ברירת מחדל</th><th>צבע</th><th>פעיל</th><th>סדר</th><th></th></tr></thead>
        <tbody>
          {states.map((s) => <StateRow key={s.id} value={s} onSave={(v) => a.run(() => api.saveState(v), reloadLookups)} busy={a.busy} />)}
          <StateRow value={{ name: '', counts_as_usable: false, is_default: false, color: '#9e9e9e', active: true, sort: states.length + 1 }}
            onSave={(v) => a.run(() => api.saveState(v), reloadLookups)} busy={a.busy} isNew />
        </tbody>
      </table>
      <h2>סוגי חלקים</h2>
      <p className="muted">"רק הזזה": חברי צוות לא משנים כמות ידנית, רק מזיזים. הוספה והורדה רק למי שעורך את החלק.</p>
      <table className="parts plain stack">
        <thead><tr><th>שם</th><th>כמות</th><th>פעיל</th><th>סדר</th><th></th></tr></thead>
        <tbody>
          {itemTypes.map((t) => <TypeRow key={t.id} value={t} onSave={(v) => a.run(() => api.saveItemType(v), reloadLookups)} busy={a.busy} />)}
          <TypeRow value={{ name: '', quantity_mode: 'free_edit', active: true, sort: itemTypes.length + 1 }}
            onSave={(v) => a.run(() => api.saveItemType(v), reloadLookups)} busy={a.busy} isNew />
        </tbody>
      </table>
    </>
  );
}

function StateRow({ value, onSave, busy, isNew }: { value: Partial<State>; onSave: (v: Partial<State>) => void; busy: boolean; isNew?: boolean }) {
  const [v, setV] = useState(value);
  const set = <K extends keyof State>(k: K, x: State[K]) => setV((p) => ({ ...p, [k]: x }));
  return (
    <tr>
      <td data-label="שם"><input value={v.name ?? ''} placeholder={isNew ? 'מצב חדש…' : ''} onChange={(e) => set('name', e.target.value)} /></td>
      <td data-label="נחשב תקין"><input type="checkbox" checked={v.counts_as_usable} onChange={(e) => set('counts_as_usable', e.target.checked)} /></td>
      <td data-label="ברירת מחדל"><input type="radio" checked={v.is_default} onChange={(e) => set('is_default', e.target.checked)} /></td>
      <td data-label="צבע"><input type="color" value={v.color} onChange={(e) => set('color', e.target.value)} /></td>
      <td data-label="פעיל"><input type="checkbox" checked={v.active} onChange={(e) => set('active', e.target.checked)} /></td>
      <td data-label="סדר"><input type="number" className="tiny" value={v.sort} onChange={(e) => set('sort', Number(e.target.value))} /></td>
      <td data-label=""><button disabled={busy || !v.name} onClick={() => { onSave(v); if (isNew) setV(value); }}>{isNew ? 'הוספה' : 'שמירה'}</button></td>
    </tr>
  );
}

function TypeRow({ value, onSave, busy, isNew }: { value: Partial<ItemType>; onSave: (v: Partial<ItemType>) => void; busy: boolean; isNew?: boolean }) {
  const [v, setV] = useState(value);
  const set = <K extends keyof ItemType>(k: K, x: ItemType[K]) => setV((p) => ({ ...p, [k]: x }));
  return (
    <tr>
      <td data-label="שם"><input value={v.name ?? ''} placeholder={isNew ? 'סוג חדש…' : ''} onChange={(e) => set('name', e.target.value)} /></td>
      <td data-label="כמות">
        <select value={v.quantity_mode} onChange={(e) => set('quantity_mode', e.target.value as ItemType['quantity_mode'])}>
          <option value="free_edit">עריכה חופשית</option>
          <option value="move_only">רק הזזה</option>
        </select>
      </td>
      <td data-label="פעיל"><input type="checkbox" checked={v.active} onChange={(e) => set('active', e.target.checked)} /></td>
      <td data-label="סדר"><input type="number" className="tiny" value={v.sort} onChange={(e) => set('sort', Number(e.target.value))} /></td>
      <td data-label=""><button disabled={busy || !v.name} onClick={() => { onSave(v); if (isNew) setV(value); }}>{isNew ? 'הוספה' : 'שמירה'}</button></td>
    </tr>
  );
}
