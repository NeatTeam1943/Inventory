import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { practice } from './practice';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const configured = Boolean(practice || (url && key));

const connect = () => createClient(url ?? 'http://localhost', key ?? 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
/** The practice frame of the guide has no connection at all: it brings its own made-up data. */
export let supabase = (practice ? null : connect()) as SupabaseClient;
export function connectPractice(client: unknown) {
  if (!practice) throw new Error('only in the practice frame');
  supabase = client as SupabaseClient;
}
export const inv = () => supabase.schema('inventory_api');
