import { ALL_FIELDS, getSettings, saveSettings, sendProduct, isConfigured } from './lib.js';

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

async function init() {
  const s = await getSettings();
  $(`d-${s.destination}`).checked = true;
  toggleBoxes(s.destination);
  for (const k of ['sheetsUrl', 'sheetsToken', 'supabaseUrl', 'supabaseKey', 'supabaseTable']) $(k).value = s[k];

  $('fields').innerHTML = ALL_FIELDS.map((f) =>
    `<label><input type="checkbox" value="${f}" ${s.fields.includes(f) ? 'checked' : ''}>${f}</label>`
  ).join('');

  document.querySelectorAll('input[name="dest"]').forEach((r) =>
    r.addEventListener('change', () => toggleBoxes(r.value))
  );
}

$('save').addEventListener('click', async () => {
  const s = collect();
  if (!s.fields.length) return status('Pick at least one field.', 'err');
  if (!isConfigured(s)) return status('Destination URL or key looks wrong.', 'err');
  await saveSettings(s);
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
