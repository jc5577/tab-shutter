import { cleanup, copyText, toDownloadUrl } from './platform.js';
import { crop } from './lib/crop.js';
import { expandPattern, usesCounter } from './lib/pattern.js';
import { EXTENSIONS, loadSettings, saveSettings } from './lib/settings.js';

const JPEG_QUALITY = 90;
const DEFAULT_TITLE = chrome.runtime.getManifest().action.default_title;

function waitForDownload(id) {
  return new Promise((resolve, reject) => {
    const check = async () => {
      const [item] = await chrome.downloads.search({ id });
      if (!item || item.state === 'in_progress') return;
      chrome.downloads.onChanged.removeListener(onChanged);
      if (item.state === 'complete') resolve(item.filename);
      else reject(new Error(`Save failed: ${item.error}`));
    };
    const onChanged = (delta) => {
      if (delta.id === id && delta.state) check().catch(reject);
    };
    chrome.downloads.onChanged.addListener(onChanged);
    check().catch(reject);
  });
}

async function takeScreenshot(tab, area, format) {
  if (!area) return chrome.tabs.captureVisibleTab(tab.windowId, { format, quality: JPEG_QUALITY });
  const image = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
  return crop(image, area, format, JPEG_QUALITY);
}

async function capture(tab, area) {
  const { pattern, format, nextNumber } = await loadSettings();
  const image = await takeScreenshot(tab, area, format);
  const name = expandPattern(pattern, {
    date: new Date(),
    num: nextNumber,
    title: tab.title,
    url: tab.url,
  });

  const id = await chrome.downloads.download({
    url: await toDownloadUrl(image),
    filename: `${name}.${EXTENSIONS[format]}`,
    conflictAction: 'uniquify',
    saveAs: false,
  });
  const path = await waitForDownload(id);
  if (usesCounter(pattern)) await saveSettings({ nextNumber: nextNumber + 1 });
  await copyText(path);
  return path;
}

async function showResult(text, color, title) {
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  await chrome.action.setTitle({ title });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 2000);
}

async function run(tab, area) {
  try {
    const path = await capture(tab, area);
    await showResult('✓', '#1a7f37', `${DEFAULT_TITLE}\nLast: ${path}`);
  } catch (error) {
    console.error(error);
    await showResult('!', '#cf222e', `${DEFAULT_TITLE}\nFailed: ${error.message}`);
  } finally {
    await cleanup();
  }
}

// One at a time: captures share the counter and the platform's helper document.
let queue = Promise.resolve();
const enqueue = (tab, area = null) => {
  queue = queue.then(() => run(tab, area)).catch(console.error);
};

chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['select-area.js'] });
  } catch {
    // Browser pages block injected scripts, so there is no overlay to pick from.
    enqueue(tab);
  }
});

chrome.commands.onCommand.addListener((command, tab) => {
  if (command === 'capture-visible') enqueue(tab);
});

// The overlay reports back by message because the background may be unloaded while the user is choosing.
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.op === 'capture' && sender.tab) enqueue(sender.tab, message.area);
});
