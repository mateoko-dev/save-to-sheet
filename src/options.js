import { ALL_FIELDS, getSettings, saveSettings, sendProduct, isConfigured } from './lib.js';
import { connect, createSheet, disconnect, sheetUrl } from './google.js';

const $ = (id) => document.getElementById(id);
const status = (t, k = '') => { $('status').textContent = t; $('status').className = `status ${k}`; };

function toggleBoxes(dest) {
  $('sheetsBox').style.display = dest === 'sheets' ? 'block' : 'none';
  $('supabaseBox').style.display = dest === 'supabase' ? 'block' : 'none';
}

function collect() {
  return {
    destination: document.querySelector('input[name="dest"]:checked').value,
    sheetsUrl: $('sheetsUrl').value.trim(),
    sheetsToken: $('sheetsToken').value.trim(),
    supabaseUrl: $('supabaseUrl').value.trim().replace(/\/$/, ''),
    supabaseKey: $('supabaseKey').value.trim(),
    supabaseTable: $('supabaseTable').value.trim() || 'saved_products',
    fields: [...document.querySelectorAll('#fields input:checked')].map((i) => i.value)
  };
}

function renderGoogle(s) {
  const on = s.googleConnected && !!s.googleSheetId;
  $('connect').style.display = on ? 'none' : '';
  for (const id of ['openSheet', 'newSheet', 'disconnect']) $(id).style.display = on ? '' : 'none';
  if (on) $('openSheet').href = sheetUrl(s.googleSheetId);
  $('googleState').textContent = !on
    ? 'Sign in once. The extension creates a spreadsheet and adds a row for every product you save.'
    : s.destination === 'google'
      ? 'Connected. Products are saved to your spreadsheet.'
      : 'Connected, but products go to the destination chosen in Advanced.';
}

// Runs a Google action, stores what it returns and refreshes the page.
async function googleAction(button, progress, done, action) {
  $(button).disabled = true;
  status(progress);
  try {
    await saveSettings(await action(await getSettings()));
    const s = await getSettings();
    $(`d-${s.destination}`).checked = true;
    toggleBoxes(s.destination);
    renderGoogle(s);
    status(done, 'ok');
  } catch (e) {
    // Sign-in is gone: show Connect again.
    if (e.code === 'AUTH') {
      await saveSettings({ googleConnected: false });
      renderGoogle(await getSettings());
    }
    status(e.message, 'err');
  } finally {
    $(button).disabled = false;
  }
}

$('connect').addEventListener('click', () =>
  googleAction('connect', 'Waiting for Google…', 'Google connected.', async (s) =>
    ({ ...(await connect(s)), googleConnected: true, destination: 'google' })));

$('newSheet').addEventListener('click', () =>
  googleAction('newSheet', 'Creating a spreadsheet…', 'New spreadsheet created. The old one stays in your Drive.', () =>
    createSheet({ interactive: true })));

$('disconnect').addEventListener('click', () =>
  googleAction('disconnect', 'Disconnecting…', 'Disconnected. Connect again to sign in. Your spreadsheet stays in Google Drive.', async () => {
    await disconnect();
    return { googleConnected: false };
  }));

async function init() {
  const s = await getSettings();
  renderGoogle(s);
  $('advanced').open = s.destination !== 'google';
  $(`d-${s.destination}`).checked = true;
  toggleBoxes(s.destination);
  for (const k of ['sheetsUrl', 'sheetsToken', 'supabaseUrl', 'supabaseKey', 'supabaseTable']) $(k).value = s[k];

  $('fields').innerHTML = ALL_FIELDS.map((f) =>
    `<label><input type="checkbox" value="${f}" ${s.fields.includes(f) ? 'checked' : ''}>${f}</label>`
  ).join('');

  // Fields are stored at once, so the next product uses what is ticked here.
  $('fields').addEventListener('change', async () => {
    const { fields } = collect();
    if (!fields.length) return status('Pick at least one field.', 'err');
    await saveSettings({ fields });
    status('Fields saved.', 'ok');
  });

  document.querySelectorAll('input[name="dest"]').forEach((r) =>
    r.addEventListener('change', () => toggleBoxes(r.value))
  );
}

$('save').addEventListener('click', async () => {
  const s = collect();
  if (!s.fields.length) return status('Pick at least one field.', 'err');
  if (!isConfigured({ ...(await getSettings()), ...s })) {
    return status(s.destination === 'google' ? 'Connect Google first.' : 'Destination URL or key looks wrong.', 'err');
  }
  await saveSettings(s);
  renderGoogle(await getSettings());
  status('Saved.', 'ok');
});

$('test').addEventListener('click', async () => {
  const s = { ...(await getSettings()), ...collect() };
  status('Sending test row…');
  try {
    await sendProduct({
      name: 'Test product', price: 9.99, currency: 'USD', sku: 'TEST-001', brand: 'Demo',
      image: '', availability: 'InStock', url: 'https://example.com/test', domain: 'example.com',
      saved_at: new Date().toISOString()
    }, s);
    status('Test row sent. Check your sheet or table.', 'ok');
  } catch (e) {
    status(e.message, 'err');
  }
});

init();
