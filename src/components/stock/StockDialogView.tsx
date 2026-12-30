import type { ComponentType } from 'react';
import { AddDialog } from './AddDialog';
import { BringDialog } from './BringDialog';
import { CountAllDialog } from './CountAllDialog';
import { CountDialog } from './CountDialog';
import { HomeDialog } from './HomeDialog';
import { MoveAllDialog } from './MoveAllDialog';
import { MoveDialog } from './MoveDialog';
import { NotesDialog } from './NotesDialog';
import { RemoveDialog } from './RemoveDialog';
import { ReturnDialog } from './ReturnDialog';
import { StateDialog } from './StateDialog';
import type { DialogProps, StockDialog, StockDialogKind } from './types';

const windows: { [K in StockDialogKind]: ComponentType<DialogProps<K>> } = {
  move: MoveDialog,
  return: ReturnDialog,
  remove: RemoveDialog,
  state: StateDialog,
  count: CountDialog,
  countAll: CountAllDialog,
  notes: NotesDialog,
  home: HomeDialog,
  add: AddDialog,
  bring: BringDialog,
  moveAll: MoveAllDialog,
};

/** Opens the window that fits what is being done to the stock. */
export function StockDialogView({ dialog, onClose, onDone }: { dialog: StockDialog; onClose: () => void; onDone: () => void }) {
  // `windows` ties each kind to its own props, which TypeScript can't follow through a lookup
  const Window = windows[dialog.kind] as ComponentType<StockDialog & { onClose: () => void; onSaved: () => void }>;
  return <Window key={dialog.kind} {...dialog} onClose={onClose} onSaved={() => { onDone(); onClose(); }} />;
}
