import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { after, before, test } from 'node:test';
import { PAGE } from './fixture.js';
import { launch } from './harness.js';

let browser;
before(async () => { browser = await launch(PAGE); });
after(() => browser?.close());

const captureBox = async () => {
  await browser.trigger();
  await browser.drag(100, 100, 300, 250);
  return browser.nextFile();
};
const captureName = async () => relative(browser.downloads, await captureBox());

const saveOptions = (pattern, format) => browser.options(`(async () => {
  document.getElementById('pattern').value = ${JSON.stringify(pattern)};
  document.getElementById('format').value = '${format}';
  document.getElementById('pattern').dispatchEvent(new Event('input', { bubbles: true }));
  document.getElementById('save').click();
  await new Promise((resolve) => setTimeout(resolve, 200));
  return { error: document.getElementById('error').textContent, status: document.getElementById('status').textContent };
})()`);

test('default pattern saves into a dated folder and copies the full path', async () => {
  const file = await captureBox();
  assert.match(relative(browser.downloads, file), /^tab-shutter\/\d{4}-\d\d-\d\d\/\d\d-\d\d-\d\d_127\.0\.0\.1-\d+\.png$/);
  assert.equal(await browser.page('navigator.clipboard.readText()'), file);
});

test('page values and the counter, as JPEG', async () => {
  assert.deepEqual(await saveOptions('a\\${NUM}_${title}_${path}', 'jpeg'), { error: '', status: 'Saved' });
  const file = await captureBox();
  assert.equal(relative(browser.downloads, file).normalize('NFC'), 'a/000001_Order-42-Té-st_orders-42.jpg');
  assert.deepEqual([...readFileSync(file).subarray(0, 2)], [0xff, 0xd8]);
});

test('saving settings does not roll the counter back', async () => {
  await saveOptions('n/${NUM}', 'png');
  assert.equal(await captureName(), 'n/000002.png');
});

test('an existing file is not overwritten', async () => {
  await saveOptions('same', 'png');
  assert.equal(await captureName(), 'same.png');
  assert.equal(await captureName(), 'same (1).png');
});

test('the options page rejects unknown placeholders', async () => {
  assert.deepEqual(await saveOptions('${user}', 'png'), { error: 'Unknown placeholder: ${user}', status: '' });
});

test('browser pages block the overlay, so the visible tab is captured', async () => {
  await saveOptions('${host}', 'png');
  await browser.openTab('chrome://version/');
  await browser.click('chrome://version');
  assert.equal(relative(browser.downloads, await browser.nextFile()), 'local.png');
});
