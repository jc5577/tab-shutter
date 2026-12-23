import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { BLUE, PAGE, VISIBLE_TAB } from './fixture.js';
import { launch, sleep } from './harness.js';

let browser;
before(async () => { browser = await launch(PAGE); });
after(() => browser?.close());

const capture = async () => browser.inspect(await browser.nextFile());

test('dragging a box captures exactly that area, without the overlay', async () => {
  await browser.trigger();
  await browser.drag(100, 100, 300, 250);
  assert.deepEqual(await capture(), { size: '400x300', colors: [BLUE] });
});

test('dragging up and left works', async () => {
  await browser.trigger();
  await browser.drag(300, 250, 100, 100);
  assert.deepEqual(await capture(), { size: '400x300', colors: [BLUE] });
});

test('clicking captures the visible tab', async () => {
  await browser.trigger();
  await browser.clickAt(50, 50);
  assert.equal((await capture()).size, VISIBLE_TAB);
});

test('Enter captures the visible tab', async () => {
  await browser.trigger();
  await browser.press('Enter');
  assert.equal((await capture()).size, VISIBLE_TAB);
});

test('Esc and a second trigger both cancel', async () => {
  const count = browser.listFiles().length;
  await browser.trigger();
  await browser.press('Escape');
  assert.equal(await browser.overlayOpen(), false);
  await browser.trigger();
  await browser.trigger();
  await sleep(800);
  assert.equal(browser.listFiles().length, count);
});

test('the page never sees overlay key presses', async () => {
  assert.deepEqual(await browser.page('keys'), []);
});

test('works over an open page modal, and Esc leaves the modal open', async () => {
  await browser.page("document.querySelector('dialog').showModal()");
  await browser.trigger();
  await browser.press('Escape');
  assert.equal(await browser.page("document.querySelector('dialog').open"), true);
  await browser.trigger();
  await browser.drag(100, 100, 200, 200);
  assert.equal((await capture()).size, '200x200');
});
