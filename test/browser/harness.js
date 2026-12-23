// Runs the built extension in headless Chrome over the DevTools pipe. No npm dependencies.
import { spawn } from 'node:child_process';
import { globSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXTENSION = fileURLToPath(new URL('../../dist/chrome', import.meta.url));
const COMMAND_TIMEOUT = 10_000;
const SHIFT = 8;
// Chrome allows two captures per second.
const CAPTURE_INTERVAL = 600;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function waitFor(check, description, timeout = COMMAND_TIMEOUT) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const result = await check();
    if (result) return result;
    await sleep(100);
  }
  throw new Error(`Timed out waiting for ${description}`);
}

// Regular Google Chrome ignores --load-extension, so this needs Chrome for Testing or Chromium.
function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const [found] = [
    'Library/Caches/ms-playwright/chromium-*/chrome-mac*/*.app/Contents/MacOS/*',
    '.cache/ms-playwright/chromium-*/chrome-linux*/chrome',
  ].flatMap((pattern) => globSync(join(homedir(), pattern)).sort().reverse());
  if (!found) {
    throw new Error('Chrome for Testing not found. Run "npx playwright install chromium" or set CHROME_PATH.');
  }
  return found;
}

function connect(chrome) {
  const [, , , input, output] = chrome.stdio;
  const pending = new Map();
  let nextId = 0;
  let buffer = '';
  output.setEncoding('utf8');
  output.on('data', (chunk) => {
    buffer += chunk;
    const messages = buffer.split('\0');
    buffer = messages.pop();
    for (const { id, error, result } of messages.map((message) => JSON.parse(message))) {
      const request = pending.get(id);
      pending.delete(id);
      if (error) request?.reject(new Error(`${request.method}: ${error.message}`));
      else request?.resolve(result);
    }
  });
  return (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      const timer = setTimeout(() => reject(new Error(`${method} timed out`)), COMMAND_TIMEOUT);
      const settle = (callback) => (value) => {
        clearTimeout(timer);
        callback(value);
      };
      pending.set(id, { method, resolve: settle(resolve), reject: settle(reject) });
      input.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
}

/** Starts Chrome with the extension and opens the given HTML at /orders/42. */
export async function launch(html) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tab-shutter-')));
  const profile = join(root, 'profile');
  const downloads = join(root, 'downloads');
  mkdirSync(join(profile, 'Default'), { recursive: true });
  mkdirSync(downloads);
  writeFileSync(
    join(profile, 'Default/Preferences'),
    JSON.stringify({ download: { default_directory: downloads, prompt_for_download: false } }),
  );

  const server = http.createServer((_request, response) => {
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end(html);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;

  const chrome = spawn(
    findChrome(),
    [
      '--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', '--no-first-run',
      '--force-device-scale-factor=2', '--window-size=1300,900',
      `--user-data-dir=${profile}`, `--load-extension=${EXTENSION}`, 'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] },
  );
  const exited = new Promise((resolve) => chrome.once('exit', resolve));
  const close = async () => {
    server.closeAllConnections();
    server.close();
    chrome.kill();
    await exited;
    rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };

  try {
    return { ...(await openPages(connect(chrome), origin, downloads)), close };
  } catch (error) {
    await close();
    throw error;
  }
}

async function openPages(send, origin, downloads) {
  const targets = async (filter) => (await send('Target.getTargets', filter && { filter })).targetInfos;
  const attach = async (targetId) =>
    (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  const evaluate = async (session, expression) => {
    const { result, exceptionDetails } = await send(
      'Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, session);
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };

  // Chrome has built-in extensions too, so match on name. Detach, or the worker never unloads.
  const findExtension = async () => {
    for (const { targetId, type, url } of await targets()) {
      if (type !== 'service_worker') continue;
      const session = await attach(targetId);
      const name = await evaluate(session, 'globalThis.chrome?.runtime?.getManifest?.().name');
      await send('Target.detachFromTarget', { sessionId: session });
      if (name === 'Tab Shutter') return new URL(url).host;
    }
  };
  const id = await waitFor(findExtension, 'the extension to load');

  const pageTarget = (await send('Target.createTarget', { url: `${origin}/orders/42` })).targetId;
  const pageSession = await attach(pageTarget);
  const page = (expression) => evaluate(pageSession, expression);
  await waitFor(() => page("location.href !== 'about:blank' && document.readyState === 'complete'"), 'the page');

  const optionsTarget = (await send('Target.createTarget', {
    url: `chrome-extension://${id}/options/options.html`,
    background: true,
  })).targetId;
  const optionsSession = await attach(optionsTarget);
  const options = (expression) => evaluate(optionsSession, expression);
  await waitFor(() => options("!!globalThis.chrome?.storage && !!document.getElementById('pattern')?.value"), 'options');

  await send('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
  await send('Target.activateTarget', { targetId: pageTarget });

  const click = async (urlPart = origin) => {
    const tab = (await targets([{ type: 'tab' }])).find(({ url }) => url.includes(urlPart));
    await send('Extensions.triggerAction', { id, targetId: tab.targetId });
  };
  const overlayOpen = () => page("!!document.querySelector(':popover-open')");

  const mouse = (type, x, y, { shift = false, held = false } = {}) =>
    send('Input.dispatchMouseEvent', {
      type, x, y,
      button: type === 'mouseMoved' && !held ? 'none' : 'left',
      buttons: type === 'mousePressed' || held ? 1 : 0,
      clickCount: type === 'mouseMoved' ? 0 : 1,
      modifiers: shift ? SHIFT : 0,
    }, pageSession);
  const key = (type, code, { shift = false } = {}) =>
    send('Input.dispatchKeyEvent', {
      type, code,
      key: code === 'ShiftLeft' ? 'Shift' : code,
      windowsVirtualKeyCode: { Enter: 13, Escape: 27, ShiftLeft: 16 }[code] ?? 0,
      modifiers: shift ? SHIFT : 0,
    }, pageSession);

  const listFiles = () =>
    readdirSync(downloads, { recursive: true })
      .filter((file) => /\.(png|jpg)$/.test(file))
      .map((file) => join(downloads, file));
  const seen = new Set();

  return {
    page,
    options,
    downloads,
    listFiles,
    overlayOpen,
    mouse,
    click,

    /** Clicks the toolbar icon and waits for the overlay to open (or close, if it was open). */
    async trigger() {
      const before = await overlayOpen();
      await click();
      await waitFor(async () => (await overlayOpen()) !== before, 'the overlay');
    },

    async press(code, modifiers) {
      await key('keyDown', code, modifiers);
      await key('keyUp', code, modifiers);
    },
    shiftDown: () => key('keyDown', 'ShiftLeft', { shift: true }),
    shiftUp: () => key('keyUp', 'ShiftLeft'),

    async clickAt(x, y, modifiers) {
      await mouse('mouseMoved', x, y, modifiers);
      await mouse('mousePressed', x, y, modifiers);
      await mouse('mouseReleased', x, y, modifiers);
    },

    async drag(x1, y1, x2, y2) {
      await mouse('mousePressed', x1, y1);
      await mouse('mouseMoved', (x1 + x2) / 2, (y1 + y2) / 2, { held: true });
      await mouse('mouseMoved', x2, y2, { held: true });
      await mouse('mouseReleased', x2, y2);
    },

    /** Waits for the next saved screenshot and returns its path. */
    async nextFile() {
      const file = await waitFor(() => listFiles().find((path) => !seen.has(path)), 'a saved screenshot');
      seen.add(file);
      await sleep(CAPTURE_INTERVAL);
      return file;
    },

    /** Size in device pixels and the distinct colors in an image. */
    async inspect(file) {
      const data = readFileSync(file).toString('base64');
      return options(`(async () => {
        const blob = await (await fetch('data:image/*;base64,${data}')).blob();
        const bitmap = await createImageBitmap(blob);
        const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
        context.drawImage(bitmap, 0, 0);
        const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
        const colors = new Set();
        for (let i = 0; i < data.length; i += 4) colors.add(data.slice(i, i + 3).join());
        return { size: bitmap.width + 'x' + bitmap.height, colors: [...colors].slice(0, 10) };
      })()`);
    },

    async openTab(url) {
      const session = await attach((await send('Target.createTarget', { url })).targetId);
      const loaded = `location.href === '${url}' && document.readyState === 'complete'`;
      await waitFor(() => evaluate(session, loaded), url);
    },
    closeOptions: () => send('Target.closeTarget', { targetId: optionsTarget }),
    workerRunning: async () =>
      (await targets()).some(({ type, url }) => type === 'service_worker' && url.includes(id)),
  };
}
