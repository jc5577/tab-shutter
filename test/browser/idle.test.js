import { after, before, test } from 'node:test';
import { PAGE } from './fixture.js';
import { launch, waitFor } from './harness.js';

let browser;
before(async () => { browser = await launch(PAGE); });
after(() => browser?.close());

// Slow by nature: Chrome unloads the background after about 30 idle seconds.
test('capture works after the background unloads while the overlay is open', async () => {
  await browser.closeOptions();
  await browser.trigger();
  await waitFor(async () => !(await browser.workerRunning()), 'the background to unload', 50_000);
  await browser.drag(100, 100, 300, 250);
  await browser.nextFile();
});
