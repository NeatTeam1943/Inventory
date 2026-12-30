import { useEffect, useRef, useState } from 'react';
import { readQr } from '../../lib/scan';

const LOOK_EVERY_MS = 150;

const NO_ACCESS = 'הדפדפן הזה לא נותן גישה למצלמה. אפשר לצלם את התווית:';
const FAILED = 'המצלמה לא נפתחה. אפשר לצלם את התווית:';
const WHY: Record<string, string> = {
  NotFoundError: 'לא מצאנו מצלמה במכשיר הזה. אפשר לפתוח את האתר בטלפון ולסרוק משם, או לבחור כאן תמונה של התווית:',
  NotAllowedError: 'אין הרשאה למצלמה. אפשר לאשר אותה בהגדרות הדפדפן, או לצלם את התווית:',
  NotReadableError: 'המצלמה תפוסה, אולי בתוכנה אחרת כמו Zoom. אפשר לסגור אותה ולנסות שוב, או לצלם את התווית:',
};

const stop = (stream: MediaStream | null) => stream?.getTracks().forEach((t) => t.stop());

/** Shows the camera in `video` and reads codes from it, until `onCode` accepts one. `problem`: why there is no camera. */
export function useCameraScan(onCode: (text: string) => boolean) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const latest = useRef(onCode);
  latest.current = onCode;

  useEffect(() => {
    let alive = true;
    let stream: MediaStream | null = null;
    let timer = 0;
    const canvas = document.createElement('canvas');
    const look = () => {
      const v = video.current;
      const text = v && v.readyState >= 2 ? readQr(v, v.videoWidth, v.videoHeight, canvas) : null;
      if (text && latest.current(text)) return;
      timer = window.setTimeout(look, LOOK_EVERY_MS);
    };
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setProblem(NO_ACCESS); return; }
      try {
        const opened = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (!alive) { stop(opened); return; }
        stream = opened;
        video.current!.srcObject = opened;
        await video.current!.play();
        look();
      } catch (e) {
        if (alive) setProblem(WHY[(e as Error).name] ?? FAILED);
      }
    };
    void start();
    return () => { alive = false; window.clearTimeout(timer); stop(stream); };
  }, []);

  return { video, problem };
}
