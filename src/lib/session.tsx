import { setPlaces } from './labels';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { cached, clearCache, keepFor, onReturnToTab } from './cache';
import { supabase } from './supabase';
import { api } from './api';
import type { AreaLabel, ItemType, Location, Me, Settings, State, Team } from './types';

export interface Ctx {
  session: Session | null;
  me: Me | null;
  loading: boolean;
  /** set when the profile could not be loaded (network etc.); not the same as "no profile" */
  loadError: string | null;
  teams: Team[];
  states: State[];
  itemTypes: ItemType[];
  locations: Location[];
  /** what areas in permanent storage show on photos, unless a place has its own choice */
  areaLabel: AreaLabel;
  /** on a phone, a sideways swipe moves between the tabs */
  swipeTabs: boolean;
  can: (perm: string) => boolean;
  reloadLookups: () => Promise<void>;
  reloadMe: () => void;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

type Lookups = [Team[], State[], ItemType[], Location[], Settings];
const fetchLookups = (): Promise<Lookups> => Promise.all([api.teams(), api.states(), api.itemTypes(), api.locations(), api.settings()]);

const SessionCtx = createContext<Ctx | null>(null);
const RETURN_TO = 'teamlay-return-to';

/** After sign-in: the page the person asked for before logging in, once. */
export function takeReturnTo(): string | null {
  const h = sessionStorage.getItem(RETURN_TO);
  sessionStorage.removeItem(RETURN_TO);
  return h;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [states, setStates] = useState<State[]>([]);
  const [itemTypes, setItemTypes] = useState<ItemType[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [{ areaLabel, swipeTabs }, setSettings] = useState<Settings>({ areaLabel: 'name', swipeTabs: true });
  const [meTick, setMeTick] = useState(0);
  const reloadMe = useCallback(() => setMeTick((t) => t + 1), []);

  const [authReady, setAuthReady] = useState(false);
  const uid = session?.user.id;
  const loadedFor = useRef<string>();   // whose profile is on screen
  const loadedAt = useRef(0);

  const showLookups = useCallback(([t, s, it, l, all]: Lookups) => {
    setTeams(t); setStates(s); setItemTypes(it); setPlaces(l); setLocations(l); setSettings(all);
  }, []);
  const reloadLookups = useCallback(async () => showLookups(await fetchLookups()), [showLookups]);

  useEffect(() => {
    // Supabase reports the same sign-in again every time the tab comes back into
    // view, as a new object. Only a new token is news.
    const take = (s: Session | null) => {
      setSession((p) => (p && p.access_token === s?.access_token ? p : s));
      setAuthReady(true);
    };
    supabase.auth.getSession().then(({ data }) => take(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => take(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Runs per person, not per token: a renewed token must not reload the app.
  useEffect(() => {
    if (!authReady) return;
    let alive = true;
    // Refreshing someone already on screen happens in the background. Showing the
    // loading screen would close open windows and lose what was typed in them.
    const quiet = uid !== undefined && loadedFor.current === uid;
    (async () => {
      if (!quiet) { setLoading(true); clearCache(); loadedFor.current = undefined; }
      setLoadError(null);
      try {
        if (!uid) { setMe(null); return; }
        loadedAt.current = Date.now();
        // together, not one after the other: every round trip to the server is slow
        let [m, lookups] = await Promise.all([api.me(), fetchLookups()]);
        if (!m || m.status !== 'active') {
          // a profile a mentor made ahead of time with my email becomes mine
          if (await api.claimMyProfile().catch(() => false)) [m, lookups] = await Promise.all([api.me(), fetchLookups()]);
        }
        if (!alive) return;
        if (m?.status === 'active') showLookups(lookups);
        setMe(m);
        loadedFor.current = uid;
      } catch (e) {
        // A failed request is not "you have no account": show a retry, never the join form.
        if (alive && !quiet) setLoadError((e as Error).message || 'שגיאת רשת');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [authReady, uid, showLookups, meTick]);

  useEffect(() => onReturnToTab(() => loadedAt.current, reloadMe), [reloadMe]);

  const can = useCallback((perm: string) => Boolean(me?.permissions?.includes(perm)), [me]);
  const signIn = async () => {
    // keep the page they came for (e.g. a scanned label) across the Google round trip
    if (window.location.hash.startsWith('#/')) sessionStorage.setItem(RETURN_TO, window.location.hash);
    await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin + window.location.pathname } });
  };
  const signOut = async () => { await supabase.auth.signOut(); };

  return (
    <SessionCtx.Provider value={{ session, me, loading, loadError, teams, states, itemTypes, locations, areaLabel, swipeTabs, can, reloadLookups, reloadMe, signIn, signOut }}>
      {children}
    </SessionCtx.Provider>
  );
}

export function useSession(): Ctx {
  const c = useContext(SessionCtx);
  if (!c) throw new Error('useSession outside provider');
  return c;
}

// Load data with a reload function; errors are shown by the caller.
// With a cacheKey (unique per query), a page opened before shows its last data
// at once while it reloads. Don't use one where rows copy the data into inputs.
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[], cacheKey?: string): { data: T | undefined; error: string | null; reload: () => void } {
  const [data, setData] = useState<T | undefined>(() => cached<T>(cacheKey));
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const loadedAt = useRef(0);
  const quiet = useRef(false);   // the next load is a background refresh: keep the page if it fails
  useEffect(() => {
    let alive = true;
    const hideError = quiet.current;
    quiet.current = false;
    const before = cached<T>(cacheKey);
    if (before !== undefined) setData(before);
    const keep = keepFor(cacheKey);
    loadedAt.current = Date.now();
    fn().then((d) => { keep(d); if (alive) { setData(d); setError(null); } })
      .catch((e: Error) => { if (alive && !hideError) setError(e.message); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  useEffect(() => onReturnToTab(() => loadedAt.current, () => { quiet.current = true; setTick((t) => t + 1); }), []);
  return { data, error, reload: () => setTick((t) => t + 1) };
}
