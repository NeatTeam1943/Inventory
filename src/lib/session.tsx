import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { api } from './api';
import type { ItemType, Location, Me, State, Team } from './types';

export interface Ctx {
  session: Session | null;
  me: Me | null;
  loading: boolean;
  teams: Team[];
  states: State[];
  itemTypes: ItemType[];
  locations: Location[];
  can: (perm: string) => boolean;
  reloadLookups: () => Promise<void>;
  reloadMe: () => void;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionCtx = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [teams, setTeams] = useState<Team[]>([]);
  const [states, setStates] = useState<State[]>([]);
  const [itemTypes, setItemTypes] = useState<ItemType[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [meTick, setMeTick] = useState(0);
  const reloadMe = useCallback(() => setMeTick((t) => t + 1), []);

  const reloadLookups = useCallback(async () => {
    const [t, s, it, l] = await Promise.all([api.teams(), api.states(), api.itemTypes(), api.locations()]);
    setTeams(t); setStates(s); setItemTypes(it); setLocations(l);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        if (!session) { setMe(null); return; }
        let m = await api.me();
        if (!m || m.status !== 'active') {
          // a profile a mentor made ahead of time with my email becomes mine
          if (await api.claimMyProfile().catch(() => false)) m = await api.me();
        }
        if (!alive) return;
        setMe(m);
        if (m?.status === 'active') await reloadLookups();
      } catch {
        if (alive) setMe(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [session, reloadLookups, meTick]);

  const can = useCallback((perm: string) => Boolean(me?.permissions?.includes(perm)), [me]);
  const signIn = async () => {
    await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin + window.location.pathname } });
  };
  const signOut = async () => { await supabase.auth.signOut(); };

  return (
    <SessionCtx.Provider value={{ session, me, loading, teams, states, itemTypes, locations, can, reloadLookups, reloadMe, signIn, signOut }}>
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
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | undefined; error: string | null; reload: () => void } {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    fn().then((d) => { if (alive) { setData(d); setError(null); } }).catch((e: Error) => { if (alive) setError(e.message); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, error, reload: () => setTick((t) => t + 1) };
}
