import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PlaceSelect } from '../../components/PlaceSelect';
import { Empty, ErrorBox, Loading } from '../../components/ui';
import { api } from '../../lib/api';
import type { PickedId } from '../../lib/forms';
import { roundOf, type Round } from '../../lib/packing';
import { pathTo, withInner } from '../../lib/places';
import { useSession } from '../../lib/session';
import type { Borrowed, Loan, Location, Loss, PackingContainer, PackingItem, PackingList } from '../../lib/types';
import { BorrowDialog } from './BorrowDialog';
import { BoxSection } from './BoxSection';
import { Checklist, type ChecklistProps } from './Checklist';
import { ContainerDialog } from './ContainerDialog';
import { LoanDialog } from './LoanDialog';
import { LostDialog } from './LostDialog';
import { LostParts } from './LostParts';
import { OtherTeams } from './OtherTeams';
import { PackingHead } from './PackingHead';
import { PackingItemDialog } from './PackingItemDialog';
import { RemoveBoxDialog } from './RemoveBoxDialog';
import { usePackingList } from './usePackingList';
import { useWarnedChecks } from './useWarnedChecks';
import { WarningDialog } from './WarningDialog';

type Dialog = { kind: 'box' } | { kind: 'removeBox'; box: PackingContainer } | { kind: 'item'; line: PackingItem | null; box?: number }
  | { kind: 'loan'; line?: PackingItem } | { kind: 'borrow' } | { kind: 'lost'; line?: PackingItem };

export function PackingPage() {
  const id = Number(useParams().id);
  const { can, locations, reloadLookups } = useSession();
  const packing = usePackingList(id);
  const { list, items, action, reload } = packing;
  const [source, setSource] = useState<PickedId>('');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const lines = useMemo(() => linesByBox(items ?? [], locations, source), [items, source, locations]);

  const round = list && roundOf(list);
  const openLoans = packing.loans.filter((l) => !l.returned_at);
  const toGiveBack = packing.borrowed.filter((b) => !b.returned_at);
  const leaving = list && round ? beforeLeaving(list, round, openLoans, toGiveBack) : '';
  const checks = useWarnedChecks(packing, leaving);

  if (packing.listError) return <ErrorBox error={packing.listError} />;
  if (!list || !round) return <Loading />;

  const mayPack = can('inventory.pack'), mayMove = can('inventory.move');
  const editable = mayPack && !round.isLocked && !round.isUnpacking;
  const canLend = round.isEvent && mayPack && !round.isUnpacking && !round.isOver;
  const onReturnLoan = mayMove ? (l: Loan) => action.run(async () => { await api.returnLoan(l.id); await reloadLookups(); }, reload) : undefined;
  const onGiveBack = mayMove ? (b: Borrowed) => action.run(() => api.returnBorrowed(b.id), reload) : undefined;
  const canLose = round.isEvent && !round.isPackingOut && can('inventory.adjust');
  const onFound = canLose ? (l: Loss) => action.run(async () => { await api.markFound(l.id); await reloadLookups(); }, reload) : undefined;
  const checklist: ChecklistProps = {
    round, busy: action.busy, editable, loans: openLoans, borrowed: toGiveBack, firstLine: firstLines(lines),
    onCheck: checks.checkItem,
    onEdit: (line) => setDialog({ kind: 'item', line }),
    onLend: canLend ? (line) => setDialog({ kind: 'loan', line }) : undefined,
    onReturnLoan, onGiveBack,
  };
  const used = new Set((items ?? []).map((i) => i.source_location_id).filter((s) => s != null));
  const around = new Set([...used].flatMap((s) => pathTo(locations, s).map((l) => l.id)));
  const withoutBox = lines.get(null) ?? [];
  const closeDialog = () => setDialog(null);

  return (
    <div className="page">
      <PackingHead list={list} round={round} packing={packing} editable={editable} onClose={checks.closeRound}
        onAddBox={() => setDialog({ kind: 'box' })} onAddItem={() => setDialog({ kind: 'item', line: null })} />
      <RoundHelp list={list} round={round} />
      {leaving && <p className="leaving">לפני שעוזבים: {leaving}</p>}
      <ErrorBox error={packing.error} />
      {used.size > 1 && (
        <div className="filters">
          <PlaceSelect label={round.sendsHome ? 'לאיזה ארון' : 'מאיזה ארון'} empty={round.sendsHome ? 'לכל הארונות' : 'מכל הארונות'}
            options={locations.filter((l) => around.has(l.id))} value={source} onChange={setSource} />
        </div>
      )}
      {(packing.boxes ?? []).filter((c) => !round.isReturn || lines.has(c.location_id)).map((c) => (
        <BoxSection key={c.location_id} box={c} round={round} disabled={round.isLocked || action.busy || !mayMove} onCheck={checks.checkBox}
          onAdd={editable ? () => setDialog({ kind: 'item', line: null, box: c.location_id }) : undefined}
          onRemove={editable && round.isPackingOut ? () => setDialog({ kind: 'removeBox', box: c }) : undefined}>
          <Checklist lines={lines.get(c.location_id) ?? []} {...checklist} />
        </BoxSection>
      ))}
      {withoutBox.length > 0 && (
        <section className="container">
          <h2>בלי ארגז</h2>
          <Checklist lines={withoutBox} {...checklist} />
        </section>
      )}
      {items && items.length === 0 && <Empty>הרשימה ריקה. מוסיפים ארגז ואז פריטים.</Empty>}

      {round.isEvent && (
        <OtherTeams round={round} loans={packing.loans} borrowed={packing.borrowed} busy={action.busy} canLend={canLend}
          onNewLoan={() => setDialog({ kind: 'loan' })} onNewBorrow={() => setDialog({ kind: 'borrow' })}
          onReturnLoan={onReturnLoan} onGiveBack={onGiveBack} />
      )}

      {round.isEvent && !round.isPackingOut && (
        <LostParts losses={packing.losses} busy={action.busy} onNew={canLose ? () => setDialog({ kind: 'lost' }) : undefined} onFound={onFound} />
      )}

      {checks.warning && <WarningDialog {...checks.warning} onClose={checks.dismiss} onDone={reload}
        onLost={canLose ? () => { const [first, ...more] = checks.warning!.items; checks.dismiss(); setDialog({ kind: 'lost', line: more.length ? undefined : first }); } : undefined} />}
      {dialog?.kind === 'removeBox' && (
        <RemoveBoxDialog listId={id} box={dialog.box} lines={(items ?? []).filter((i) => i.container_location_id === dialog.box.location_id)} onClose={closeDialog} onDone={reload} />
      )}
      {dialog?.kind === 'box' && <ContainerDialog listId={id} onClose={closeDialog} onDone={reload} />}
      {dialog?.kind === 'item' && <PackingItemDialog listId={id} value={dialog.line} box={dialog.box} containers={packing.boxes ?? []} onClose={closeDialog} onDone={reload} />}
      {dialog?.kind === 'loan' && <LoanDialog listId={id} line={dialog.line} onClose={closeDialog} onDone={reload} />}
      {dialog?.kind === 'lost' && <LostDialog lines={items ?? []} line={dialog.line} onClose={closeDialog} onDone={reload} />}
      {dialog?.kind === 'borrow' && <BorrowDialog listId={id} onClose={closeDialog} onDone={reload} />}
    </div>
  );
}

function RoundHelp({ list, round }: { list: PackingList; round: Round }) {
  if (round.isPackingOut && !round.isTemplate) return <p className="muted">סימון פריט מעביר אותו מהארון לארגז במערכת. ביטול הסימון מחזיר אותו.</p>;
  if (list.status === 'packed_home') return <p className="muted">בצ׳קליסט מסמנים כל חלק כשמחזירים אותו למקום. אפשר גם להחזיר הכל בבת אחת.</p>;
  if (round.isUnpacking) return <p className="muted">סימון פריט מחזיר אותו במערכת למקום הקבוע שלו. ביטול הסימון מבטל את ההחזרה.</p>;
  return null;
}

/** The lines of each box (null = in no box), by cell. With a source: only what comes from that cabinet, with all its areas. */
function linesByBox(items: PackingItem[], locations: Location[], source: PickedId): Map<number | null, PackingItem[]> {
  const wanted = source === '' ? null : withInner(locations, source);
  const boxes = new Map<number | null, PackingItem[]>();
  for (const i of items) {
    if (wanted && (i.source_location_id == null || !wanted.has(i.source_location_id))) continue;
    boxes.set(i.container_location_id, [...(boxes.get(i.container_location_id) ?? []), i]);
  }
  for (const lines of boxes.values()) lines.sort((x, y) => (x.cell ?? '').localeCompare(y.cell ?? '', 'he', { numeric: true }));
  return boxes;
}

/** A part we also took from another team is marked once, under its first visible line. */
function firstLines(boxes: Map<number | null, PackingItem[]>): Map<number, number> {
  const first = new Map<number, number>();
  for (const lines of boxes.values()) for (const i of lines) if (!first.has(i.item_id)) first.set(i.item_id, i.id);
  return first;
}

/** On the way home: what other teams still hold, and what we have to give back. */
function beforeLeaving(list: PackingList, round: Round, loans: Loan[], borrowed: Borrowed[]): string {
  if (!round.isEvent || !(list.status === 'packing_home' || list.status === 'packed_home')) return '';
  return [
    loans.length > 0 && `השאלות שלא חזרו אלינו: ${loans.length}`,
    borrowed.length > 0 && `דברים להחזיר לקבוצות אחרות: ${borrowed.length}`,
  ].filter(Boolean).join(' · ');
}
