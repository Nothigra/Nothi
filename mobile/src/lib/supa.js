import { createClient } from '@supabase/supabase-js';
import { demoClient } from '../demo/client';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** No keys (e.g. `npm run dev`), or a build made with VITE_DEMO=1 → demo mode with example data. */
export const DEMO = !url || !key || import.meta.env.VITE_DEMO === '1';

export const supabase = DEMO ? demoClient : createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/** Calls an edge function with the signed-in user's token. */
export async function callFn(name, body) {
  if (DEMO) throw new Error('demo'); // no payments / downloads in demo mode
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('auth');
  const res = await fetch(`${url}/functions/v1/${name}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: key,
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(body || {}),
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok || data?.error) throw new Error(data?.error || `HTTP ${res.status}`);
  return data;
}

export const WEBSITE = 'https://nothiapp.noahthirion67.workers.dev';
