// Google Sheets destination: sign-in with chrome.identity, scope drive.file.
// The extension can only open the spreadsheet it created itself.

const API = 'https://sheets.googleapis.com/v4/spreadsheets';
const TITLE = 'Save to Sheet — Products';
const TAB = 'Products';

// code: 'AUTH' = sign in again, 'MISSING' = the spreadsheet is gone or belongs to another account
export class GoogleError extends Error {
  constructor(message, code = '') {
    super(message);
    this.code = code;
  }
}

async function getToken(interactive) {
  try {
    const { token } = await chrome.identity.getAuthToken({ interactive });
    if (token) return token;
  } catch (e) {
    console.warn('[Save to Sheet] Google sign-in:', e.message);
  }
  throw new GoogleError(
    interactive ? 'Google sign-in was not completed.' : 'Google sign-in is needed. Open Settings and press Connect Google.',
    'AUTH'
  );
}

async function api(path, { method = 'GET', body, interactive = false } = {}) {
  for (let attempt = 0; ; attempt++) {
    const token = await getToken(interactive);
    const res = await fetch(API + path, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body)
    });
    if (res.ok) return res.json();

    if (res.status === 401) {
      // Expired or revoked token: drop it from Chrome's cache and try once more.
      await chrome.identity.removeCachedAuthToken({ token });
      if (attempt === 0) continue;
      throw new GoogleError('Google sign-in expired. Open Settings and press Connect Google.', 'AUTH');
    }
    if (res.status === 404) {
      throw new GoogleError('The spreadsheet was not found. Open Settings and press Create new sheet.', 'MISSING');
    }
    const data = await res.json().catch(() => ({}));
    const reason = (data.error && data.error.message) || 'no details';
    throw new GoogleError(`Google Sheets ${res.status}: ${reason.slice(0, 160)}`, res.status === 403 ? 'DENIED' : '');
  }
}

export const sheetUrl = (id) => `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/edit`;

// Creates the spreadsheet and returns the settings to store.
export async function createSheet({ interactive = false } = {}) {
  const file = await api('', {
    method: 'POST',
    interactive,
    body: {
      properties: { title: TITLE },
      sheets: [{ properties: { title: TAB, gridProperties: { frozenRowCount: 1 } } }]
    }
  });
  return { googleSheetId: file.spreadsheetId, googleTabId: file.sheets[0].properties.sheetId };
}

// Signs in. Keeps the previous spreadsheet when this account can still open it.
export async function connect(s) {
  if (s.googleSheetId) {
    try {
      await api(`/${encodeURIComponent(s.googleSheetId)}?fields=spreadsheetId`, { interactive: true });
      return { googleSheetId: s.googleSheetId, googleTabId: s.googleTabId };
    } catch (e) {
      if (e.code !== 'MISSING' && e.code !== 'DENIED') throw e;
    }
  }
  return createSheet({ interactive: true });
}

// Withdraws the permission at Google, not only in Chrome: while the grant exists,
// the next Connect silently signs in to the same account.
export async function disconnect() {
  const token = await getToken(false).catch(() => null);
  if (token) {
    const res = await fetch('https://oauth2.googleapis.com/revoke', {
      method: 'POST',
      body: new URLSearchParams({ token })
    }).catch(() => null);
    // 400 = the token is no longer valid, so there is nothing left to revoke.
    if (!res || (!res.ok && res.status !== 400)) {
      throw new GoogleError('Could not reach Google to disconnect. Try again.');
    }
  }
  await chrome.identity.clearAllCachedAuthTokens();
}

// Typed cells: page text is stored as text, so a name like "=1+1" never runs as a formula.
function toCell(field, value) {
  if (value === '' || value === null || value === undefined) return {};
  if (field === 'image') {
    if (!/^https?:\/\//i.test(value)) return {};
    return { userEnteredValue: { formulaValue: `=IMAGE("${String(value).replace(/"/g, '%22')}")` } };
  }
  if (typeof value === 'number' && Number.isFinite(value)) return { userEnteredValue: { numberValue: value } };
  return { userEnteredValue: { stringValue: String(value).slice(0, 50000) } };
}

async function findTab(file, s) {
  const meta = await api(`${file}?fields=sheets.properties(sheetId,title,gridProperties.columnCount)`);
  const tabs = meta.sheets.map((x) => x.properties);
  const tab = tabs.find((t) => t.sheetId === s.googleTabId) || tabs.find((t) => t.title === TAB);
  if (tab) return tab;
  const added = await api(`${file}:batchUpdate`, {
    method: 'POST',
    body: { requests: [{ addSheet: { properties: { title: TAB, gridProperties: { frozenRowCount: 1 } } } }] }
  });
  return added.replies[0].addSheet.properties;
}

export async function appendProduct(row, s) {
  const file = `/${encodeURIComponent(s.googleSheetId)}`;
  const tab = await findTab(file, s);
  const range = encodeURIComponent(`'${tab.title.replace(/'/g, "''")}'!1:1`);
  const { values = [] } = await api(`${file}/values/${range}`);

  // Existing columns stay where they are, new fields go to the end.
  const header = (values[0] || []).map(String);
  const missing = Object.keys(row).filter((f) => !header.includes(f));
  const columns = [...header, ...missing];
  const requests = [];

  const extra = columns.length - ((tab.gridProperties && tab.gridProperties.columnCount) || 26);
  if (extra > 0) requests.push({ appendDimension: { sheetId: tab.sheetId, dimension: 'COLUMNS', length: extra } });
  if (missing.length) {
    requests.push({
      updateCells: {
        start: { sheetId: tab.sheetId, rowIndex: 0, columnIndex: header.length },
        rows: [{
          values: missing.map((f) => ({
            userEnteredValue: { stringValue: f },
            userEnteredFormat: { textFormat: { bold: true } }
          }))
        }],
        fields: 'userEnteredValue,userEnteredFormat.textFormat.bold'
      }
    });
  }
  requests.push({
    appendCells: {
      sheetId: tab.sheetId,
      rows: [{ values: columns.map((c) => toCell(c, row[c])) }],
      fields: 'userEnteredValue'
    }
  });
  // One batch: the header and the row are written together or not at all.
  await api(`${file}:batchUpdate`, { method: 'POST', body: { requests } });
}
