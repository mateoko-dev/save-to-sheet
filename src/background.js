import { getSettings, extractFromTab, sendProduct } from './lib.js';

chrome.runtime.onInstalled.addListener((details) => {
  chrome.contextMenus.create({
    id: 'save-product',
    title: 'Save product to sheet',
    contexts: ['page', 'image', 'link']
  });
  if (details.reason === 'install') chrome.runtime.openOptionsPage();
});

async function quickSave(tab) {
  if (!tab || !tab.id) return;
  const flash = async (text, color) => {
    await chrome.action.setBadgeBackgroundColor({ color, tabId: tab.id });
    await chrome.action.setBadgeText({ text, tabId: tab.id });
    setTimeout(() => chrome.action.setBadgeText({ text: '', tabId: tab.id }), 2500);
  };
  try {
    const settings = await getSettings();
    const product = await extractFromTab(tab.id);
    if (!product.name && product.price === '') throw new Error('No product found on this page.');
    await sendProduct(product, settings);
    await flash('OK', '#4A6B53');
  } catch (e) {
    console.warn('[Save to Sheet]', e.message);
    await flash('ERR', '#D89FA5');
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'save-product') quickSave(tab);
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'save-product') return;
  const target = tab || (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  quickSave(target);
});
