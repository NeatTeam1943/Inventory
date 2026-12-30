import teapot from '../../assets/teapot-logo.png';
import teapotNeat from '../../assets/teapot-logo-neat.png';

// Teamlay = team + מלאי, which sounds like "tea" + מלאי: a teapot full of rivets.
// Transparent background; Neat mode swaps to a cream teapot so it shows on dark blue.
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="logo-mark" style={{ width: size, height: size }} aria-hidden="true">
      <img src={teapot} alt="" className="logo-light" draggable={false} />
      <img src={teapotNeat} alt="" className="logo-neat" draggable={false} />
    </span>
  );
}

/** The name in its two colors. */
export function LogoText() {
  return <><span className="wm-a">Tea</span><span className="wm-b">Mlay</span></>;
}

export function Wordmark() {
  return (
    <span className="wordmark" aria-label="Teamlay">
      <Logo />
      <span className="wm-text" dir="ltr"><LogoText /></span>
    </span>
  );
}
