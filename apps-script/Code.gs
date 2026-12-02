/**
 * Save to Sheet — receiver for the Chrome extension.
 *
 * Setup:
 * 1. Open the Google Sheet → Extensions → Apps Script → paste this file.
 * 2. Set TOKEN below to a long random string. Put the same string in the extension settings.
 * 3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone.
 * 4. Copy the /exec URL into the extension settings.
 */
const TOKEN = 'CHANGE_ME_TO_A_LONG_RANDOM_STRING';
const SHEET_NAME = 'Products';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    if (body.token !== TOKEN) return json_({ ok: false, error: 'Wrong token' });

    const fields = Array.isArray(body.fields) && body.fields.length ? body.fields : Object.keys(body.row || {});
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);

    // Header: keep existing columns, append any new field at the end.
    let header = sheet.getLastRow() > 0
      ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].filter(String)
      : [];
    const missing = fields.filter((f) => header.indexOf(f) === -1);
    if (missing.length) {
      header = header.concat(missing);
      sheet.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }

    const row = header.map((h) => (body.row && body.row[h] !== undefined ? body.row[h] : ''));
    sheet.appendRow(row);

    // Show the image as a thumbnail if an "image" column exists.
    const imgCol = header.indexOf('image') + 1;
    if (imgCol > 0 && body.row.image) {
      const r = sheet.getLastRow();
      sheet.getRange(r, imgCol).setFormula('=IMAGE("' + String(body.row.image).replace(/"/g, '') + '")');
    }
    return json_({ ok: true, row: sheet.getLastRow() });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return json_({ ok: true, service: 'save-to-sheet' });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
