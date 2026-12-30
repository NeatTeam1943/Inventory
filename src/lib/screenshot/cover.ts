// A live camera can't be copied: the screenshot library waits forever for the copy to
// reach the same moment, so the feedback window never opened (issue 81). A plain box takes
// its place while the picture is taken. What the camera sees is left out on purpose: the
// pictures are public, and people may be in the frame.
export function coverVideos(): () => void {
  const undo = Array.from(document.querySelectorAll('video')).map((v) => {
    const box = document.createElement('canvas');
    const { width, height } = v.getBoundingClientRect();
    box.width = Math.max(1, Math.round(width)); box.height = Math.max(1, Math.round(height));
    box.className = v.className;
    const g = box.getContext('2d')!;
    g.fillStyle = '#26303d'; g.fillRect(0, 0, box.width, box.height);
    g.fillStyle = '#ffffff'; g.font = '500 16px Rubik, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.fillText('כאן המצלמה (לא מצולמת)', box.width / 2, box.height / 2);
    const before = v.getAttribute('style');
    Object.assign(v.style, { position: 'absolute', opacity: '0', pointerEvents: 'none' });   // not display:none, which can stop the camera
    v.before(box);
    return () => { box.remove(); if (before === null) v.removeAttribute('style'); else v.setAttribute('style', before); };
  });
  return () => undo.forEach((f) => f());
}
