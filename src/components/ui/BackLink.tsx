import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** The way back to the page above this one. Always first on the page, over the title. */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="button back-link" to={to}>→ {children}</Link>;   // the site is right to left: back is to the right
}
