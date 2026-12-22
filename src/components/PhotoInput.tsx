import { useState } from 'react';

// Two ways to give a photo: take one now, or pick an existing one. They are
// separate buttons because Android's photo picker (what a plain image input opens
// in Chrome) has no camera in it, and `capture` alone would leave no way to pick
// (issue 53). The camera button shows only on touch screens.
export function PhotoInput({ pickLabel, disabled = false, onPhoto }: { pickLabel: string; disabled?: boolean; onPhoto: (f: File) => void }) {
  const [touch] = useState(() => window.matchMedia('(any-pointer: coarse)').matches);
  const input = (camera: boolean) => (
    <input type="file" accept="image/*" capture={camera ? 'environment' : undefined} hidden disabled={disabled}
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = '';   // so the same photo can be chosen again
        if (f) onPhoto(f);
      }} />
  );
  return (
    <>
      {touch && <label className="button">צילום תמונה{input(true)}</label>}
      <label className="button">{pickLabel}{input(false)}</label>
    </>
  );
}
