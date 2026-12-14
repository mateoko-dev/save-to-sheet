// Shared by popup, options and the service worker.
import { appendProduct } from './google.js';

export const ALL_FIELDS = ['name', 'price', 'currency', 'sku', 'brand', 'image', 'availability', 'url', 'domain', 'saved_at'];

export const DEFAULTS = {
  destination: 'google',          // 'google' | 'sheets' (Apps Script) | 'supabase'
  googleConnected: false,
  googleSheetId: '',              // spreadsheet created by the extension
  googleTabId: 0,
  sheetsUrl: '',                  // Apps Script web app URL (ends with /exec)
  sheetsToken: '',                // shared secret checked by Code.gs
  supabaseUrl: '',                // https://<project>.supabase.co
  supabaseKey: '',                // anon / publishable key (insert-only RLS policy)
  supabaseTable: 'saved_products',
  fields: ['name', 'price', 'currency', 'sku', 'image', 'url', 'saved_at'],
  savedCount: 0
};

export async function getSettings() {
  const stored = await chrome.storage.sync.get(DEFAULTS);
  return { ...DEFAULTS, ...stored };
}

export async function saveSettings(patch) {
  await chrome.storage.sync.set(patch);
}

export function isConfigured(s) {
  if (s.destination === 'google') return s.googleConnected && !!s.googleSheetId;
  if (s.destination === 'sheets') return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/.test(s.sheetsUrl);
  return /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(s.supabaseUrl) && s.supabaseKey.length > 20;
}

export async function extractFromTab(tabId) {
  const [res] = await chrome.scripting.executeScript({ target: { tabId }, files: ['src/extractor.js'] });
  if (!res || !res.result) throw new Error('Could not read this page.');
  return res.result;
}

function pickFields(product, fields) {
  const row = {};
  for (const f of ALL_FIELDS) if (fields.includes(f)) row[f] = product[f] ?? '';
  return row;
}

export async function sendProduct(product, s) {
  if (!isConfigured(s)) throw new Error('Set a destination in Options first.');
  const row = pickFields(product, s.fields);

  let res;
  if (s.destination === 'google') {
    await appendProduct(row, s);
  } else if (s.destination === 'sheets') {
    // text/plain avoids a CORS preflight that Apps Script cannot answer
    res = await fetch(s.sheetsUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token: s.sheetsToken, fields: s.fields, row })
    });
    const body = await res.json().catch(() => ({}));
    if (res.status === 403) throw new Error('Google denied access. Re-authorize your Apps Script and check that the web app is open to Anyone.');
    // Only an explicit ok counts: a Google sign-in page also answers 200.
    if (!res.ok || body.ok !== true) throw new Error(body.error || `Google Sheets did not confirm the save (HTTP ${res.status}). Check the web app URL.`);
  } else {
    const base = s.supabaseUrl.replace(/\/$/, '');
    if (row.price === '') row.price = null;
    res = await fetch(`${base}/rest/v1/${encodeURIComponent(s.supabaseTable)}`, {
      method: 'POST',
      headers: {
        apikey: s.supabaseKey,
        Authorization: `Bearer ${s.supabaseKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(row)
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Supabase ${res.status}: ${txt.slice(0, 160)}`);
    }
  }

  const { savedCount = 0 } = await chrome.storage.sync.get('savedCount');
  await chrome.storage.sync.set({ savedCount: savedCount + 1 });
  return true;
}
