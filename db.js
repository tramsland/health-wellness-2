// ── SUPABASE CONFIG ───────────────────────────────────────────
const SUPABASE_URL = 'https://vqckxmpzzyfvqvzxujom.supabase.co';
const SUPABASE_KEY = 'sb_publishable_iLM2Kehiz-xkxX3KmWVNPg_Vn2_NDT2';
const API = `${SUPABASE_URL}/rest/v1`;

// ── DEVICE ID ─────────────────────────────────────────────────
function getDeviceId() {
  let id = localStorage.getItem('device_id');
  if (!id) {
    id = 'dev_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('device_id', id);
  }
  return id;
}
const DEVICE_ID = getDeviceId();

// ── ONLINE DETECTION ──────────────────────────────────────────
function isOnline() { return navigator.onLine; }

// ── BASE HEADERS ──────────────────────────────────────────────
function headers(extra = {}) {
  return {
    'Content-Type': 'application/json',
    'apikey': SUPABASE_KEY,
    'Authorization': `Bearer ${SUPABASE_KEY}`,
    'Prefer': 'resolution=merge-duplicates',
    ...extra
  };
}

// ── CORE REQUEST ──────────────────────────────────────────────
async function req(method, table, body, query = '') {
  if (!isOnline()) return null;
  try {
    const res = await fetch(`${API}/${table}${query}`, {
      method,
      headers: headers(method === 'GET' ? {'Accept': 'application/json'} : {}),
      body: body ? JSON.stringify(body) : undefined
    });
    if (!res.ok) { console.warn('DB error', res.status, await res.text()); return null; }
    return method === 'GET' ? await res.json() : true;
  } catch (e) {
    console.warn('DB offline:', e.message);
    return null;
  }
}

// ── SYNC QUEUE ────────────────────────────────────────────────
const QUEUE_KEY = 'sync_queue';
function getQueue() { try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); } catch(e) { return []; } }
function saveQueue(q) { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch(e) {} }

function queueWrite(table, body) {
  const q = getQueue();
  const idx = q.findIndex(i => i.table === table &&
    i.body.device_id === body.device_id &&
    i.body.check_date === body.check_date &&
    i.body.log_date === body.log_date &&
    i.body.entry_date === body.entry_date &&
    i.body.milestone_key === body.milestone_key &&
    i.body.session === body.session &&
    i.body.pref_key === body.pref_key &&
    i.body.item_key === body.item_key);
  if (idx >= 0) q[idx] = { table, body }; else q.push({ table, body });
  saveQueue(q);
}

async function flushQueue() {
  const q = getQueue();
  if (!q.length || !isOnline()) return;
  const failed = [];
  for (const item of q) {
    const ok = await req('POST', item.table, item.body);
    if (!ok) failed.push(item);
  }
  saveQueue(failed);
}

window.addEventListener('online', flushQueue);
setTimeout(flushQueue, 2000);

// ── UPSERT HELPER ─────────────────────────────────────────────
async function upsert(table, body) {
  const fullBody = { ...body, device_id: DEVICE_ID, updated_at: new Date().toISOString() };
  if (!isOnline()) { queueWrite(table, fullBody); return; }
  const ok = await req('POST', table, fullBody);
  if (!ok) queueWrite(table, fullBody);
}

// ── FETCH HELPER ──────────────────────────────────────────────
async function fetchRows(table, filter = '') {
  return await req('GET', table, null,
    `?device_id=eq.${DEVICE_ID}${filter}&order=updated_at.asc`);
}

// ══════════════════════════════════════════════════════════════
// PUBLIC API
// ══════════════════════════════════════════════════════════════
const DB = {

  // ── DAILY CHECKS ───────────────────────────────────────────
  async saveChecks(date, checks) {
    localStorage.setItem('checks_' + date, JSON.stringify(checks));
    await upsert('daily_checks', { check_date: date, checks });
  },

  async loadChecks(date) {
    if (isOnline()) {
      const rows = await fetchRows('daily_checks', `&check_date=eq.${date}`);
      if (rows && rows.length) {
        const checks = rows[0].checks;
        localStorage.setItem('checks_' + date, JSON.stringify(checks));
        return checks;
      }
    }
    try { return JSON.parse(localStorage.getItem('checks_' + date) || '{}'); } catch(e) { return {}; }
  },

  // ── WEIGHT LOG ─────────────────────────────────────────────
  async saveWeight(date, weight_lbs) {
    let log = this.getWeightLogLocal();
    const idx = log.findIndex(e => e.date === date);
    const entry = { date, weight: weight_lbs };
    if (idx >= 0) log[idx] = entry; else log.push(entry);
    log.sort((a, b) => a.date.localeCompare(b.date));
    localStorage.setItem('weightLog', JSON.stringify(log));
    await upsert('weight_log', { log_date: date, weight_lbs });
  },

  async deleteWeight(date) {
    const log = this.getWeightLogLocal().filter(e => e.date !== date);
    localStorage.setItem('weightLog', JSON.stringify(log));
    if (isOnline()) {
      await req('DELETE', 'weight_log', null,
        `?device_id=eq.${DEVICE_ID}&log_date=eq.${date}`);
    }
  },

  async loadWeightLog() {
    if (isOnline()) {
      const rows = await fetchRows('weight_log');
      if (rows && rows.length) {
        const log = rows.map(r => ({ date: r.log_date, weight: parseFloat(r.weight_lbs) }));
        localStorage.setItem('weightLog', JSON.stringify(log));
        return log;
      }
    }
    return this.getWeightLogLocal();
  },

  getWeightLogLocal() {
    try { return JSON.parse(localStorage.getItem('weightLog') || '[]'); } catch(e) { return []; }
  },

  // ── GRATITUDE ──────────────────────────────────────────────
  async saveGratitude(date, items, intention) {
    let obj = this.getGratitudeLocal();
    obj[date] = { date, items, intention, ts: new Date().toISOString() };
    localStorage.setItem('gratitudeEntries', JSON.stringify(obj));
    await upsert('gratitude_entries', { entry_date: date, items, intention });
  },

  async loadGratitude() {
    if (isOnline()) {
      const rows = await fetchRows('gratitude_entries');
      if (rows && rows.length) {
        const obj = {};
        rows.forEach(r => {
          obj[r.entry_date] = {
            date: r.entry_date,
            items: r.items,
            intention: r.intention,
            ts: r.updated_at
          };
        });
        localStorage.setItem('gratitudeEntries', JSON.stringify(obj));
        return obj;
      }
    }
    return this.getGratitudeLocal();
  },

  getGratitudeLocal() {
    try { return JSON.parse(localStorage.getItem('gratitudeEntries') || '{}'); } catch(e) { return {}; }
  },

  // ── MILESTONES ─────────────────────────────────────────────
  async saveMilestone(key, completed) {
    let state = this.getMilestonesLocal();
    state[key] = completed;
    localStorage.setItem('milestones', JSON.stringify(state));
    await upsert('milestones', { milestone_key: key, completed });
  },

  async loadMilestones() {
    if (isOnline()) {
      const rows = await fetchRows('milestones');
      if (rows && rows.length) {
        const state = {};
        rows.forEach(r => state[r.milestone_key] = r.completed);
        localStorage.setItem('milestones', JSON.stringify(state));
        return state;
      }
    }
    return this.getMilestonesLocal();
  },

  getMilestonesLocal() {
    try { return JSON.parse(localStorage.getItem('milestones') || '{}'); } catch(e) { return {}; }
  },

  // ── PREP CHECKS ────────────────────────────────────────────
  async savePrepChecks(session, checks) {
    let all = this.getPrepChecksLocal();
    all[session] = checks;
    localStorage.setItem('prepChecks', JSON.stringify(all));
    await upsert('prep_checks', { session, checks });
  },

  async loadPrepChecks() {
    if (isOnline()) {
      const rows = await fetchRows('prep_checks');
      if (rows && rows.length) {
        const all = {};
        rows.forEach(r => all[r.session] = r.checks);
        localStorage.setItem('prepChecks', JSON.stringify(all));
        return all;
      }
    }
    return this.getPrepChecksLocal();
  },

  getPrepChecksLocal() {
    try {
      return JSON.parse(localStorage.getItem('prepChecks') || '{"sunday":{},"monday":{}}');
    } catch(e) { return {sunday:{},monday:{}}; }
  },

  // ── PREFERENCES ────────────────────────────────────────────
  async savePref(key, value) {
    localStorage.setItem(key, String(value));
    await upsert('preferences', { pref_key: key, pref_value: String(value) });
  },

  async loadPrefs() {
    if (isOnline()) {
      const rows = await fetchRows('preferences');
      if (rows && rows.length) {
        rows.forEach(r => localStorage.setItem(r.pref_key, r.pref_value));
      }
    }
  },

  // ── SHOP PANTRY ────────────────────────────────────────────
  async savePantryItem(key, stocked) {
    let pantry = this.getPantryLocal();
    pantry[key] = stocked;
    localStorage.setItem('shopPantry', JSON.stringify(pantry));
    await upsert('shop_pantry', { item_key: key, stocked });
  },

  async loadPantry() {
    if (isOnline()) {
      const rows = await fetchRows('shop_pantry');
      if (rows && rows.length) {
        const pantry = {};
        rows.forEach(r => pantry[r.item_key] = r.stocked);
        localStorage.setItem('shopPantry', JSON.stringify(pantry));
        return pantry;
      }
    }
    return this.getPantryLocal();
  },

  getPantryLocal() {
    try { return JSON.parse(localStorage.getItem('shopPantry') || '{}'); } catch(e) { return {}; }
  },

  // ── SYNC STATUS ────────────────────────────────────────────
  getSyncStatus() {
    return {
      online: isOnline(),
      pending: getQueue().length,
      deviceId: DEVICE_ID.slice(0, 12) + '...'
    };
  }
};

window.DB = DB;
window.DEVICE_ID = DEVICE_ID;