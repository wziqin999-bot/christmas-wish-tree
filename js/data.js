import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

/**
 * Wish storage, picked automatically:
 *   supabase  shared by everyone (when config.js has keys)
 *   local     this browser only (fallback, good for trying things out)
 */
export const COLORS = ['red', 'green', 'gold', 'snow'];
const LKEY = 'xmas-wishes-v1', TKEY = 'xmas-mine-v1';

function clean(id, d) {
  if (!d || typeof d !== 'object') return null;
  const text = String(d.text || '').trim().slice(0, 80); if (!text) return null;
  return {
    id: String(id), text, name: String(d.name || '').trim().slice(0, 16) || 'Anonymous',
    color: COLORS.includes(d.color) ? d.color : 'red', createdAt: Number(d.createdAt) || 0
  };
}
const mine = () => { try { const m = JSON.parse(localStorage.getItem(TKEY) || '{}'); return m && typeof m === 'object' ? m : {}; } catch { return {}; } };
const saveMine = m => { try { localStorage.setItem(TKEY, JSON.stringify(m)); } catch {} };
const randToken = () => { const a = new Uint8Array(24); crypto.getRandomValues(a); return Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); };
async function sha256(t) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, '0')).join(''); }
const fromRow = r => clean(r.id, { ...r, createdAt: Date.parse(r.created_at) });

export function createStore({ onChange, onStatus, onError }) {
  const store = { mode: 'loading', wishes: [], sb: null, loaded: false };
  const set = list => { store.wishes = list.sort((a, b) => a.createdAt - b.createdAt); onChange(store.wishes); store.loaded = true; };
  const saveLocal = () => { try { localStorage.setItem(LKEY, JSON.stringify(store.wishes)); } catch {} };

  function startLocal() {
    store.mode = 'local';
    let arr = []; try { arr = JSON.parse(localStorage.getItem(LKEY) || '[]'); } catch {}
    set((Array.isArray(arr) ? arr : []).map(w => clean(w.id, w)).filter(Boolean));
  }
  async function connectSupabase() {
    const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
    const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
    store.sb = sb; store.mode = 'supabase';
    const load = async () => {
      const { data, error } = await sb.from('wishes').select('id,text,name,color,created_at').order('created_at', { ascending: false }).limit(300);
      if (error) throw error; set(data.map(fromRow).filter(Boolean));
    };
    const slow = setTimeout(() => { if (!store.loaded) onStatus('Can\'t reach the wishes right now. They\'ll update automatically.'); }, 10000);
    let pend = null; const refresh = () => { clearTimeout(pend); pend = setTimeout(() => load().catch(() => {}), 300); };
    try { await load(); } catch (e) { console.error(e); if (!store.loaded) onStatus('Can\'t reach the wishes right now. Refresh to try again.'); }
    clearTimeout(slow);
    sb.channel('wishes-live').on('postgres_changes', { event: '*', schema: 'public', table: 'wishes' }, refresh).subscribe();
    setInterval(() => { if (!document.hidden) refresh(); }, 45000);
    addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  }
  store.connect = async () => {
    if (SUPABASE_URL && SUPABASE_KEY) { try { await connectSupabase(); } catch (e) { console.error(e); onStatus('Can\'t reach the wishes right now. Refresh to try again.'); } return; }
    startLocal();
  };

  store.add = async w => {
    if (store.mode === 'supabase') {
      try {
        const token = randToken(), token_hash = await sha256(token);
        const { data, error } = await store.sb.from('wishes').insert({ text: w.text, name: w.name, color: w.color, token_hash }).select('id,text,name,color,created_at').single();
        if (error) throw error;
        const m = mine(); m[data.id] = token; saveMine(m);
        const row = fromRow(data); if (row) set([...store.wishes.filter(x => x.id !== row.id), row]);
        return true;
      } catch (e) {
        const msg = String(e && e.message || '');
        onError(msg.includes('too_many') ? 'Lots of people are hanging wishes right now. Try again in a minute.' : msg.includes('tree_full') ? 'The tree is full of wishes.' : 'Your wish didn\'t go up. Check your connection and try again.');
        return false;
      }
    }
    set([...store.wishes, { ...w, id: 'l' + Date.now().toString(36) }]); saveLocal(); return true;
  };

  store.remove = async w => {
    if (store.mode === 'supabase') {
      const m = mine();
      try {
        const { data, error } = await store.sb.rpc('delete_wish', { p_id: w.id, p_token: m[w.id] || '' });
        if (error || !data) throw error || new Error('not deleted');
        delete m[w.id]; saveMine(m); set(store.wishes.filter(x => x.id !== w.id)); return true;
      } catch { onError('Couldn\'t delete the card. Please try again later.'); return false; }
    }
    set(store.wishes.filter(x => x.id !== w.id)); saveLocal(); return true;
  };

  store.canDelete = w => store.mode === 'local' || !!mine()[w.id];
  return store;
}
