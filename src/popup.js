import { getSettings, isConfigured, extractFromTab, sendProduct } from './lib.js';
import { sheetUrl } from './google.js';

const $ = (id) => document.getElementById(id);
let product = null;
let tab = null;

function setStatus(text, kind = '') {
  const el = $('status');
  el.textContent = text;
  el.className = `status ${kind}`;
}

function render(p) {
  $('name').value = p.name || '';
  $('price').value = p.price === '' ? '' : p.price;
  $('currency').value = p.currency || '';
  $('sku').value = p.sku || '';
  $('thumb').style.backgroundImage = p.image ? `url("${p.image.replace(/"/g, '%22')}")` : '';
  $('source').textContent = p.source && p.source !== 'none' ? `Read from: ${p.source}` : 'No product data found';
}

async function scan() {
  setStatus('');
  try {
    product = await extractFromTab(tab.id);
    render(product);
  } catch {
    $('main').style.display = 'none';
    $('empty').style.display = 'block';
  }
}

async function init() {
  const settings = await getSettings();
  $('count').textContent = `${settings.savedCount} saved`;
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!isConfigured(settings)) {
    $('setup').style.display = 'block';
    $('main').style.display = 'none';
    return;
  }
  if (settings.destination === 'google') {
    $('openSheet').href = sheetUrl(settings.googleSheetId);
    $('openSheet').style.display = 'inline';
  }
  await scan();
}

$('save').addEventListener('click', async () => {
  if (!product) return;
  const btn = $('save');
  btn.disabled = true;
  setStatus('Saving…');
  const edited = {
    ...product,
    name: $('name').value.trim(),
    price: $('price').value === '' ? '' : Number(String($('price').value).replace(',', '.')),
    currency: $('currency').value.trim().toUpperCase(),
    sku: $('sku').value.trim(),
    saved_at: new Date().toISOString()
  };
  try {
    const settings = await getSettings();
    await sendProduct(edited, settings);
    const { savedCount } = await chrome.storage.sync.get('savedCount');
    $('count').textContent = `${savedCount} saved`;
    setStatus(settings.destination === 'supabase' ? 'Saved to Supabase' : 'Saved to Google Sheets', 'ok');
  } catch (e) {
    setStatus(e.message, 'err');
  } finally {
    btn.disabled = false;
  }
});

$('reload').addEventListener('click', scan);
const openOptions = (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); };
$('openOptions').addEventListener('click', openOptions);
$('setupBtn').addEventListener('click', openOptions);

init();
