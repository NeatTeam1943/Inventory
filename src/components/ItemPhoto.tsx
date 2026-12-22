import { useState } from 'react';
import { api } from '../lib/api';
import { useLoad } from '../lib/session';
import { compressImage } from './LocationImage';
import { PhotoInput } from './PhotoInput';
import { ErrorBox, useAction } from './ui';

// The part's own photo (issue 35). Whoever may edit the part can add one right here.
export function ItemPhoto({ itemId, name, canEdit = false, small = false }: { itemId: number; name: string; canEdit?: boolean; small?: boolean }) {
  const photo = useLoad(() => api.itemPhoto(itemId), [itemId], `item-photo:${itemId}`);
  const [big, setBig] = useState(false);
  const a = useAction();
  const upload = (f: File) => a.run(async () => api.setItemPhoto(itemId, await compressImage(f, 1000, 200_000)), photo.reload);
  const src = photo.data;
  if (!src && !canEdit) return null;
  return (
    <div className={'item-photo' + (small ? ' small' : '') + (big ? ' big' : '')}>
      {src && <button type="button" className="item-photo-img" onClick={() => setBig(!big)} title={big ? 'הקטנה' : 'הגדלה'}><img src={src} alt={name} /></button>}
      {canEdit && photo.data !== undefined && (
        <div className="inline">
          <PhotoInput pickLabel={a.busy ? 'שומר…' : src ? 'החלפת תמונה' : 'בחירת תמונה'} disabled={a.busy} onPhoto={upload} />
          {src && <button type="button" className="link" disabled={a.busy}
            onClick={() => window.confirm('להסיר את התמונה?') && a.run(() => api.setItemPhoto(itemId, null), photo.reload)}>הסרה</button>}
        </div>
      )}
      <ErrorBox error={a.error} />
    </div>
  );
}
