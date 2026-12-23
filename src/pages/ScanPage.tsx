import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { labelTarget, readQr } from '../lib/scan';
import { PhotoInput } from '../components/PhotoInput';
import { ErrorBox } from '../components/ui';

// Scanning a label inside the site: a place opens with "how many, and to which project",
// a part opens its own page. Without a camera (or permission) a photo of the label works too.
export function ScanPage() {
  const nav = useNavigate();
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = (text: string) => {
    const to = labelTarget(text);
    if (!to) { setError('זה לא קוד של TeaMlay.'); return false; }
    nav(to.startsWith('/location/') ? `${to}?take=1` : to, { replace: true });   // "back" skips the camera
    return true;
  };
  const latest = useRef(open);
  latest.current = open;

  useEffect(() => {
    let alive = true;
    let stream: MediaStream | null = null;
    let timer = 0;
    const canvas = document.createElement('canvas');
    const look = () => {
      const v = video.current;
      const text = v && v.readyState >= 2 ? readQr(v, v.videoWidth, v.videoHeight, canvas) : null;
      if (text && latest.current(text)) return;
      timer = window.setTimeout(look, 150);
    };
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setProblem('הדפדפן הזה לא נותן גישה למצלמה. אפשר לצלם את התווית:'); return; }
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (!alive) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        video.current!.srcObject = s;
        await video.current!.play();
        look();
      } catch (e) {
        if (!alive) return;
        const why = (e as Error).name;
        setProblem(why === 'NotFoundError' ? 'לא מצאנו מצלמה במכשיר הזה. אפשר לפתוח את האתר בטלפון ולסרוק משם, או לבחור כאן תמונה של התווית:'
          : why === 'NotAllowedError' ? 'אין הרשאה למצלמה. אפשר לאשר אותה בהגדרות הדפדפן, או לצלם את התווית:'
          : why === 'NotReadableError' ? 'המצלמה תפוסה, אולי בתוכנה אחרת כמו Zoom. אפשר לסגור אותה ולנסות שוב, או לצלם את התווית:'
          : 'המצלמה לא נפתחה. אפשר לצלם את התווית:');
      }
    })();
    return () => { alive = false; window.clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const fromPhoto = async (f: File) => {
    setError(null);
    try {
      const img = await createImageBitmap(f);
      const canvas = document.createElement('canvas');
      const text = readQr(img, img.width, img.height, canvas) ?? readQr(img, img.width, img.height, canvas, 1600);
      img.close();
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
