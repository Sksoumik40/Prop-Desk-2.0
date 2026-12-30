import {
  db,
  keys,snapshots,
  types,
  demo,
  validate,
  combine as combineDesk,
  total,
  cash,
  loose,
  day,
  count as deskCount,
  fmt,
  save,
  prior,
  blank,
  same,
} from './model.js?v=prop2';
import { modal, btn, icon, notify, fail, e, $, close } from './ui.js';
import { pair } from './views.js?v=prop2';
let candidate = null;
const local = () => {
  if (demo) throw Error('Open My desk to use this feature.');
};
const config = () => {
  try { return JSON.parse(localStorage.getItem('nocturne_connection') || '{}') || {}; }
  catch { return {}; }
};
export function center() {
  const previous = prior();
  modal(
    'Data & sync',
    `<div class="kicker">${demo ? 'Demo mode' : 'My desk'}</div><h3>${count(db)} records</h3>
 <p>${demo ? 'Explore with temporary samples. Open your personal desk before importing your backup.' : 'Saved in this browser. Download a copy before changing devices. Backups contain financial data, including payoff details, in plain text.'}</p>
 <div class="choices">
 ${demo ? btn('personal', 'Open my desk', 'arrow-up-right') : btn('import', 'Import JSON backup', 'upload')}
 ${btn('export', demo ? 'Download sample JSON' : 'Download backup', 'download')}
 ${previous ? btn('prior', 'Review pre-import copy', 'undo-2') : ''}
 ${btn('undo', 'Undo last change', 'undo-2')+btn('redo','Redo','arrow-right')}
 ${!demo?snapshots().map((x,i)=>btn('snapshot:'+i,'Review '+new Date(x.when).toLocaleString(),'database')).join(''):''}
 ${!demo ? btn('sync', client ? 'Manage Supabase sync' : 'Connect Supabase', 'cloud') + btn('demo', 'Explore demo', 'play') : ''}
 </div>
 <h3>Inventory</h3>${inventory(db)}<p>${demo ? 'Sample data stays in this tab. Cloud disabled.' : client ? 'Signed in · ' + e(syncState) : 'Supabase disconnected'}</p>`,
  );
}
function inventory(d) {
  return keys.map((k) => pair(types[k][0], d[k].length)).join('') + pair('Mindset check-ins',labRows(d).length);
}
export function download() {
  const file = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.download = 'prop-desk-' + (demo ? 'demo-' : '') + 'backup-' + day() + '.json';
  a.href = URL.createObjectURL(file);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export function inspect(raw) {
  local();
  if (resuming || client) throw Error('Disconnect sync before importing a backup.');
  const incoming = validate(raw),
    merged = combine(db, incoming);
  candidate = { incoming, merged, base: db };
  const missing = loose(incoming);
  modal(
    'Review backup',
    `<div class="kicker">${count(incoming)} records · settings included</div><h3>${fmt(total(cash(incoming)))} true net</h3>
 ${inventory(incoming)}
 ${missing ? `<p>${missing} entries have missing account links. Their values stay in your totals. You can repair them in the ledger.</p>` : ''}
 ${count(db) ? `<p>Merge adds ${merged.added} new records. ${merged.conflicts} matching IDs differ. Your local versions and settings take priority. Restore replaces this desk with the file. A recovery copy is kept before import. Earlier snapshots depend on browser storage.</p>` : ''}
 <div class="inline">${btn('apply', count(db) ? 'Merge ' + merged.added + ' new records' : 'Import ' + count(incoming) + ' records', 'check', 'gold')}${count(db) ? btn('replace', 'Restore entire file', '', 'outline') : ''}</div>`,
  );
}
export function apply(replace) {
  local();
  if (!candidate || client || resuming || candidate.base !== db)
    throw Error('Review this backup again before applying changes.');
  if (replace && !confirm('Replace this local desk with the file, including settings?')) return false;
  const next = replace ? candidate.incoming : candidate.merged.next;
  save(next, true);
  candidate = null;
  return true;
}
$('#file').onchange = async (ev) => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    inspect(JSON.parse((await file.text()).replace(/^\uFEFF/, '')));
  } catch (err) {
    fail(err instanceof SyntaxError ? 'This file is not valid JSON.' : err);
  }
};
// The browser SDK is loaded only on an explicit sign-in. Cloud changes are
// compared against the revision last seen by this desk before a write.
let resuming = false;
let client = null,
  owner = null,
  base = null,
  remote = null,
  rev = null,
  watcher,
  timer,
  busy = false,
  syncState = '',
  paused = true,
  revision = 0;
const cloudEvent = () => window.dispatchEvent(new Event('cloudchange'));
function sdk() {
  if (window.supabase) return Promise.resolve();
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'art/supabase.js';
    s.onload = ok;
    s.onerror = () => no(Error('Unable to load the Supabase client.'));
    document.head.append(s);
  });
}
export function connection() {
  local();
  if (resuming) throw Error('Restoring your connection. Try again shortly.');
  if (client) {
    modal(
      'Supabase',
      `<p>${e(syncState)}</p><div class="choices">${btn('syncNow', 'Review sync', 'refresh-cw') + btn('disconnect', 'Disconnect', 'cloud-off')}</div>`,
    );
    return;
  }
  const c = config();
  modal(
    'Connect Supabase',
    `<p>Use the same project and email as your old desk. Review the two copies before starting sync. Use a separate browser profile for each person.</p>
 <form id="connect"><label>Project URL<input required type="url" name="url" placeholder="https://project.supabase.co" value="${e(c.url)}"></label>
 <label>Publishable or anon key<input required name="key" type="password" autocomplete="off" value="${e(c.key)}"></label>
 <label>Email<input required name="email" type="email" autocomplete="username" value="${e(c.email)}"></label>
 <label>Password<input required name="password" type="password" autocomplete="current-password"></label>
 <div class="inline"><button class="gold">Sign in</button><button value="signup" class="outline">Create account</button></div></form>`,
  );
  $('#connect').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = ev.target,
      c = Object.fromEntries(new FormData(f)),
      signup = ev.submitter?.value === 'signup';
    try {
      if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(c.url))
        throw Error('Use the HTTPS URL of your Supabase project.');
      const key = c.key.trim();
      let allowed = key.startsWith('sb_publishable_');
      try {
        allowed ||= JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon';
      } catch {}
      if (!allowed) throw Error('Use a publishable or anon browser key only.');
      f.querySelectorAll('button').forEach((b) => (b.disabled = true));
      $('#problem').textContent = 'Connecting…';
      await sdk();
      const api = window.supabase.createClient(c.url, key, {
        auth: { storageKey: 'nocturne_session', persistSession: true, autoRefreshToken: true },
      });
      const { data, error } = await api.auth[signup ? 'signUp' : 'signInWithPassword']({
        email: c.email,
        password: c.password,
      });
      if (error) throw error;
      if (!data.session) throw Error('Confirm your email, then sign in.');
      localStorage.setItem('nocturne_connection', JSON.stringify({ url: c.url, email: c.email, key }));
      client = api;
      owner = data.user.id;
      f.password.value = '';
      await reviewSync();
    } catch (err) {
      fail(err);
      f.querySelectorAll('button').forEach((b) => (b.disabled = false));
    }
  };
}
async function readRow() {
  const { data, error } = await client
    .from('pd_store')
    .select('data,updated_at')
    .eq('user_id', owner)
    .maybeSingle();
  if (error) throw error;
  if (data && !Array.isArray(data.data?.accts)) throw Error('Unrecognized cloud format. No changes made.');
  return data;
}
function parseRow(row) {
  if (!row) return blank();
  const src = row.data;
  return validate({
    ...blank(),
    ...src,
    settings: src.settings ?? { ...db.settings, goal: src.goal ?? db.settings.goal },
  });
}
export async function reviewSync() {
  local();
  paused = true;
  clearInterval(watcher);
  clearTimeout(timer);
  if (busy) throw Error('Sync in progress. Try again shortly.');
  localStorage.removeItem('nocturne_resume');
  syncState = 'Waiting for review';
  const token = ++revision,
    row = await readRow();
  if (token !== revision) return;
  remote = row?.data || {};
  rev = row?.updated_at ?? null;
  const other = parseRow(row),
    merged = combine(db, other),
    snapshot = db;
  modal(
    'Review sync',
    `<p>Compare the backups before enabling automatic sync. Local records and settings win when merging matching IDs.</p>
 ${pair('Local', count(db) + ' records · ' + fmt(total(cash(db)))) + pair('Cloud', count(other) + ' records · ' + fmt(total(cash(other)))) + pair('New from cloud', merged.added) + pair('Conflicts', merged.conflicts)}
 <div class="choices"><button id="mergeCloud">${icon('cloud')} Combine and enable sync</button>${row ? '<button id="useCloud">Use cloud copy on this device</button>' : ''}${btn('disconnect', 'Disconnect', 'cloud-off')}</div>`,
  );
  async function start(preferCloud) {
    try {
      if (busy || token !== revision || snapshot !== db) throw Error('The desk changed. Review sync again.');
      if (
        !confirm(
          preferCloud
            ? 'Replace local records from the cloud and enable automatic sync?'
            : 'Save combined records to Supabase and enable automatic sync?',
        )
      )
        return;
      save(preferCloud ? other : merged.next, true);
      base = other;
      paused = false;
      close();
      cloudEvent();
      await tick();
      if (!paused) startPolling();
    } catch (err) {
      fail(err);
    }
  }
  $('#mergeCloud').onclick = () => start(false);
  if (row) $('#useCloud').onclick = () => start(true);
}
export function changed() {
  if (!client || paused || demo) return;
  clearTimeout(timer);
  timer = setTimeout(tick, 900);
}
function startPolling() {
  clearInterval(watcher);
  watcher = setInterval(() => {
    if (!document.hidden) tick();
  }, 20000);
}
export async function reconnect() {
  if (demo) return;
  const remembered = localStorage.getItem('nocturne_resume');
  if (!remembered) return;
  let saved;
  try { saved = JSON.parse(remembered); }
  catch { localStorage.removeItem('nocturne_resume'); return; }
  if (!saved?.id || !saved.base) { localStorage.removeItem('nocturne_resume'); return; }
  const settings = config();
  if (!settings?.url || !settings.key) return;
  resuming = true;
  try {
    await sdk();
    const api = window.supabase.createClient(settings.url, settings.key, {
      auth: { storageKey: 'nocturne_session', persistSession: true, autoRefreshToken: true },
    });
    const { data, error } = await api.auth.getSession();
    if (error || data.session?.user.id !== saved.id) throw Error('Sign in again to resume sync.');
    client = api;
    owner = saved.id;
    rev = saved.rev;
    base = saved.base;
    remote = saved.base;
    paused = false;
    await tick();
    if (!paused) startPolling();
  } catch (err) {
    notify(err.message);
  } finally {
    resuming = false;
  }
}
async function tick() {
  if (demo || paused || busy || !client) return;
  busy = true;
  try {
    const row = await readRow();
    if (paused) return;
    if ((row?.updated_at ?? null) !== rev) {
      if (!same(base, db) || !row) throw Error('Both copies changed. Review sync to reconcile them.');
      if ($('#editor').open) {
        syncState = 'Remote update waiting until you finish editing';
        return;
      }
      const other = parseRow(row);
      save(other, true);
      base = other;
      remote = row.data;
      rev = row.updated_at;
      cloudEvent();
    } else if (!same(base, db) || !row) {
      const current = db,
        table = client.from('pd_store');
      const payload = {
        data: { ...row?.data, ...current, v: 7, goal: current.settings.goal },
        updated_at: new Date().toISOString(),
      };
      const write = row
        ? table.update(payload).eq('user_id', owner).eq('updated_at', rev)
        : table.insert({ ...payload, user_id: owner });
      const { error, data } = await write.select('updated_at').single();
      if (error) throw error;
      base = current;
      remote = payload.data;
      rev = data.updated_at;
      if (!same(base, db)) changed();
    }
    localStorage.setItem('nocturne_resume', JSON.stringify({ id: owner, rev, base }));
    syncState = 'Auto sync on · ' + new Date().toLocaleTimeString();
  } catch (err) {
    paused = true;
    localStorage.removeItem('nocturne_resume');
    syncState = 'Sync paused · ' + err.message;
    notify(syncState);
  } finally {
    busy = false;
  }
}
export async function disconnect() {
  if (busy) throw Error('Wait for the current save to finish.');
  localStorage.removeItem('nocturne_resume');
  paused = true;
  revision++;
  clearInterval(watcher);
  clearTimeout(timer);
  if (client) {
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) { syncState = 'Sync paused · sign-out failed'; throw error; }
    client = null;
  }
  localStorage.removeItem('nocturne_connection');
  owner = remote = rev = base = null;
  center();
}

// Check-ins live in settings so they never enter the financial ledger.
function labRows(d) {
  return Array.isArray(d.settings.mindset) ? d.settings.mindset : [];
}
function count(d) { return deskCount(d) + labRows(d).length; }
function combine(local, incoming) {
  const result = combineDesk(local, incoming);
  const rows = new Map(labRows(local).map(row => [row.id, row]));
  for (const row of labRows(incoming)) {
    if (!rows.has(row.id)) {
      rows.set(row.id, row);
      result.added++;
    }
  }
  if (rows.size) {
    result.next.settings = {...(count(local) ? local.settings : incoming.settings), mindset:[...rows.values()].sort((a,b)=>b.at-a.at)};
  }
  return result;
}
