import { useState } from 'react';
import { api } from '../../lib/api';
import { useSession } from '../../lib/session';
import { useAction } from '../../lib/useAction';
import type { ImportRow } from './readRows';

/** Why a row will not be added, or null when it will. */
export const whyNot = (row: ImportRow): string | null =>
  row.exists ? 'כבר קיים, ידולג' : row.problems.length > 0 ? row.problems.join(' · ') : null;

/** An Excel file of new parts: read, checked, given homes, and saved all at once (issue 148). */
export function useImport() {
  const { itemTypes, teams, me, can, reloadLookups } = useSession();
  const { busy, error, run, setError } = useAction();
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [ticked, setTicked] = useState<Set<number>>(new Set());   // by line of the file
  const [added, setAdded] = useState<number | null>(null);

  const ready = (rows ?? []).filter((r) => whyNot(r) === null);
  const withoutHome = ready.filter((r) => r.part.quantity !== null && r.part.home === null);

  const open = (file: File) => run(async () => {
    setRows(null); setAdded(null); setTicked(new Set()); setFileName(file.name);
    // the code that reads Excel files comes only now
    const [{ readCells }, { readRows }, parts] = await Promise.all([import('./excelFile'), import('./readRows'), api.items()]);
    const found = readRows(await readCells(file), {
      itemTypes, teams, names: parts.map((p) => p.name), onlyTeam: can('inventory.edit_all') ? null : me?.team ?? null,
    });
    if (found.length === 0) throw new Error('אין בקובץ שורות מתחת לכותרות.');
    setRows(found);
  });
  const download = () => run(async () => { await (await import('./excelFile')).downloadTemplate(itemTypes, teams); });

  const setHome = (lines: Set<number>, home: number | null) =>
    setRows((all) => all && all.map((r) => (lines.has(r.line) ? { ...r, part: { ...r.part, home } } : r)));
  const tick = (lines: number[], on: boolean) => setTicked((t) => {
    const next = new Set(t);
    for (const line of lines) if (on) next.add(line); else next.delete(line);
    return next;
  });

  const save = () => run(async () => {
    const count = await api.importItems(ready.map((r) => r.part));
    setRows(null); setAdded(count); window.scrollTo(0, 0);
    reloadLookups().catch(() => {});   // the amounts in the places; the parts are saved either way
  });
  return { rows, ready, withoutHome, ticked, tick, setHome, open, download, save, added, fileName, busy, error, clearError: () => setError(null) };
}
export type Import = ReturnType<typeof useImport>;
