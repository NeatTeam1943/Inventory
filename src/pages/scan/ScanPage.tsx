import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PhotoInput } from '../../components/photo/PhotoInput';
import { ErrorBox } from '../../components/ui';
import { labelTarget, readQrPhoto } from '../../lib/scan';
import { useCameraScan } from './useCameraScan';

// Scanning a label inside the site: a place opens with "how many, and to which project",
// a part opens its own page. Without a camera (or permission) a photo of the label works too.
export function ScanPage() {
  const nav = useNavigate();
  const [error, setError] = useState<string | null>(null);

  const open = (text: string) => {
    const to = labelTarget(text);
    if (!to) { setError('זה לא קוד של TeaMlay.'); return false; }
    nav(to.startsWith('/location/') ? `${to}?take=1` : to, { replace: true });   // "back" skips the camera
    return true;
  };
  const { video, problem } = useCameraScan(open);

  const fromPhoto = async (photo: File) => {
    setError(null);
    try {
      const text = await readQrPhoto(photo);
      if (text) open(text); else setError('לא מצאנו קוד בתמונה. כדאי לצלם מקרוב, ישר מול התווית.');
    } catch { setError('לא הצלחנו לפתוח את התמונה.'); }
  };

  return (
    <div className="page scan-page">
      <h1>סריקת תווית</h1>
      {problem ? <p>{problem}</p> : (
        <>
          <p className="muted">מכוונים את המצלמה לקוד שעל הארון, המגירה או החלק.</p>
          <video ref={video} className="scan-video" muted playsInline />
        </>
      )}
      <ErrorBox error={error} />
      <div className="actions"><PhotoInput pickLabel="בחירת תמונה" onPhoto={fromPhoto} /></div>
    </div>
  );
}
