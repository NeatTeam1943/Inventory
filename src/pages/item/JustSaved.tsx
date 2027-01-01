import { Link } from 'react-router-dom';
import type { Previous } from './useItemDraft';

/** Over an empty form, after "save and another one": the part before it was saved. */
export function JustSaved({ part }: { part: Previous }) {
  return <p role="status"><span className="ok">✓ נשמר:</span> <Link to={`/item/${part.id}`}>{part.name}</Link></p>;
}
