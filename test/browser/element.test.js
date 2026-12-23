import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { BLUE, GREEN, PAGE, WHITE, WHOLE_PAGE_ELEMENT } from './fixture.js';
import { launch } from './harness.js';

const shift = { shift: true };
let browser;
before(async () => { browser = await launch(PAGE); });
after(() => browser?.close());

const capture = async () => browser.inspect(await browser.nextFile());

test('Shift+click captures the element under the cursor', async () => {
  await browser.trigger();
  await browser.clickAt(150, 150, shift);
  assert.deepEqual(await capture(), { size: '400x300', colors: [BLUE] });
});

test('Shift+Enter captures the element under the cursor', async () => {
  await browser.trigger();
  await browser.mouse('mouseMoved', 150, 150);
  await browser.shiftDown();
  await browser.press('Enter', shift);
  assert.deepEqual(await capture(), { size: '400x300', colors: [BLUE] });
});

test('finds elements inside web components', async () => {
  await browser.trigger();
  await browser.clickAt(430, 130, shift);
  assert.deepEqual(await capture(), { size: '100x80', colors: [GREEN] });
});

test('clips elements larger than the viewport', async () => {
  await browser.trigger();
  await browser.clickAt(700, 600, shift);
  assert.equal((await capture()).size, WHOLE_PAGE_ELEMENT);
});

test('releasing Shift returns to drawing a box', async () => {
  await browser.trigger();
  await browser.mouse('mouseMoved', 150, 150, shift);
  await browser.shiftDown();
  await browser.shiftUp();
  await browser.drag(120, 120, 220, 170);
  assert.deepEqual(await capture(), { size: '200x100', colors: [BLUE] });
});

test('finds elements inside an open page modal', async () => {
  const { x, y } = await browser.page(`(() => {
    document.querySelector('dialog').showModal();
    const { x, y } = document.querySelector('dialog p').getBoundingClientRect();
    return { x, y };
  })()`);
  await browser.trigger();
  await browser.clickAt(x + 60, y + 40, shift);
  const { size, colors } = await capture();
  assert.equal(size, '240x120');
  assert.deepEqual(colors, [WHITE]);
});
