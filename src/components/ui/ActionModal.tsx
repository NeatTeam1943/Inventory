import type { ReactNode } from 'react';
import { useAction, type Action } from '../../lib/useAction';
import { ErrorBox } from './basics';
import { Modal } from './Modal';

/** A window with one main button that saves something. An error keeps it open, with everything that was typed. */
export function ActionModal({ title, button, danger = false, disabled = false, onSave, onSaved, onClose, more, children }: {
  title: string; button: string; danger?: boolean; disabled?: boolean;
  onSave: () => Promise<unknown>; onSaved?: () => void; onClose: () => void;
  more?: (action: Action) => ReactNode;   // buttons beside the main one
  children?: ReactNode;
}) {
  const action = useAction();
  return (
    <Modal title={title} onClose={onClose}>
      {children}
      <ErrorBox error={action.error} />
      <div className="actions">
        <button className={danger ? 'danger' : 'primary'} disabled={action.busy || disabled} onClick={() => action.run(onSave, onSaved)}>{button}</button>
        {more?.(action)}
      </div>
    </Modal>
  );
}
