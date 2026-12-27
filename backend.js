// Connects the planner to the family's own server (Supabase): sign-in, saved and shared designs, photos.
// The planner asks for features through window.claude.use(name); this file answers with our own versions,
// so the same planner code runs in the Windows app and in the web version.
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, PEOPLE, DOWNLOAD_URL } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, storageKey: 'flat-planner-auth', autoRefreshToken: true } });
window.flatSb = sb;
const nameOf = email => (PEOPLE.find(p => p.email === email) || { name: 'Someone' }).name;

const ready = (async () => {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { location.replace('login.html'); throw new Error('signed out'); }
  window.flatUser = { id: session.user.id, name: nameOf(session.user.email), email: session.user.email };
  return session;
})();
ready.catch(() => {});

const parentOf = p => p.split('/').slice(0, -1).join('/');
const snapOf = row => ({ exists: !!row, id: row ? row.path.split('/').pop() : null, data: () => (row ? row.data : undefined) });

const db = {
  doc: path => ({
    async get() { const { data, error } = await sb.from('docs').select('path,data').eq('path', path).maybeSingle(); if (error) throw error; return snapOf(data); },
    async set(obj) { const { error } = await sb.from('docs').upsert({ path, collection: parentOf(path), data: obj, updated_at: new Date().toISOString(), updated_by: window.flatUser.id }); if (error) throw error; },
    async delete() { const { error } = await sb.from('docs').delete().eq('path', path); if (error) throw error; },
  }),
  collection: path => ({
    async get() { const { data, error } = await sb.from('docs').select('path,data').eq('collection', path); if (error) throw error; return { docs: (data || []).map(snapOf) }; },
    onSnapshot(cb, onErr) {
      const load = () => this.get().then(cb).catch(e => onErr && onErr(e));
      load();
      const ch = sb.channel('docs-' + path.replace(/\W/g, '_') + '-' + Math.random().toString(36).slice(2))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: `collection=eq.${path}` }, load).subscribe();
      return () => sb.removeChannel(ch);
    },
  }),
};

const assets = {
  async upload(blob) {
    const ext = (blob.type.split('/')[1] || 'bin').replace('jpeg', 'jpg').replace(/[^\w]/g, '');
    const key = `${window.flatUser.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await sb.storage.from('photos').upload(key, blob, { contentType: blob.type, upsert: false });
    if (error) throw error;
    const { data } = sb.storage.from('photos').getPublicUrl(key);
    return { id: key, url: data.publicUrl, sizeBytes: blob.size, contentType: blob.type };
  },
};

const downloads = {
  async save({ filename, data }) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  },
};

const user = {
  id: async () => (await ready).user.id,
  me: async () => ({ id: window.flatUser.id, name: window.flatUser.name }),
  isOwner: async () => true,          // everyone in the family can share their designs
  canEdit: async () => true,
  can: async () => true,
};

const desktop = window.flatDesktop
  ? { fs: true, version: window.flatDesktop.version }
  : { install: { state: async () => 'web', request: async () => window.open(DOWNLOAD_URL, '_blank') } };

window.claude = {
  async use(name) {
    try { await ready; } catch (e) { return null; }
    return { db, assets, downloads, user, desktop }[name] || null;
  },
};

// "Signed in as …" and sign out, in the ⋯ menu
addEventListener('DOMContentLoaded', async () => {
  try { await ready; } catch (e) { return; }
  const drop = document.getElementById('hDrop'); if (!drop) return;
  const b = document.createElement('button');
  b.textContent = `🚪 Sign out (${window.flatUser.name})`;
  b.onclick = async () => { await sb.auth.signOut(); location.replace('login.html'); };
  drop.appendChild(b);
  const il = document.getElementById('installLink'); if (il) il.href = DOWNLOAD_URL;
  const chip = document.getElementById('hDesign');
  if (chip) chip.title = `Designs · signed in as ${window.flatUser.name}`;
});
