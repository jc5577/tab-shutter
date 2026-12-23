import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PAGE, WHOLE_PAGE_ELEMENT } from './fixture.js';
import { launch } from './harness.js';

const shift = { shift: true };
const CHILD = '300x400';
const PARENT = '600x400';
let browser;
before(async () => { browser = await launch(PAGE); });
after(() => browser?.close());

const cases = [
  { name: 'no step selects the child', keys: [], size: CHILD },
  { name: 'Up selects the parent and survives a small mouse move', keys: ['ArrowUp'], move: 12, size: PARENT },
  { name: 'a large mouse move starts over', keys: ['ArrowUp'], move: 40, size: CHILD },
  { name: 'W W skips the same-size wrapper', keys: ['KeyW', 'KeyW'], size: WHOLE_PAGE_ELEMENT },
  { name: 'numpad 8 steps up, numpad 2 steps down', keys: ['Numpad8', 'Numpad8', 'Numpad2'], size: PARENT },
  { name: 'S steps back to the child', keys: ['KeyW', 'KeyS'], size: CHILD },
  { name: 'stepping past the top stays on the page', keys: Array(5).fill('KeyW'), size: WHOLE_PAGE_ELEMENT },
  { name: 'steps out of a web component', at: [430, 130], keys: ['KeyW'], size: '200x200' },
];

for (const { name, at: [x, y] = [150, 450], keys, move = 0, size } of cases) {
  test(name, async () => {
    await browser.trigger();
    await browser.mouse('mouseMoved', x, y, shift);
    for (const key of keys) await browser.press(key, shift);
    await browser.clickAt(x + move, y, shift);
    assert.equal((await browser.inspect(await browser.nextFile())).size, size);
  });
}
