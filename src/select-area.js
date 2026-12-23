// Injected into the page. Sends { op: 'capture', area } when the user picks; area is null for the visible tab.
(() => {
  // Triggering again while the overlay is open closes it.
  if (globalThis.tabShutterClose) return globalThis.tabShutterClose();

  const MIN_DRAG = 5;
  // After stepping to a parent, ignore mouse movement up to this distance so the selection is easy to click.
  const STEP_SLACK = 24;
  const PARENT_KEYS = ['ArrowUp', 'KeyW', 'Numpad8'];
  const CHILD_KEYS = ['ArrowDown', 'KeyS', 'Numpad2'];
  const host = document.createElement('div');
  const box = document.createElement('div');
  const hint = document.createElement('div');

  // "all: initial" keeps page CSS (e.g. div { display: none }) from hiding or restyling the overlay.
  const hostStyle = {
    all: 'initial', display: 'block', position: 'fixed', inset: '0', overflow: 'hidden',
    cursor: 'crosshair', 'user-select': 'none', 'touch-action': 'none',
  };
  for (const [name, value] of Object.entries(hostStyle)) host.style.setProperty(name, value, 'important');
  Object.assign(box.style, {
    position: 'absolute', outline: '2px solid #4493f8', boxShadow: '0 0 0 100000px rgb(0 0 0 / 35%)',
  });
  Object.assign(hint.style, {
    position: 'absolute', top: '16px', left: '50%', transform: 'translateX(-50%)',
    padding: '8px 14px', borderRadius: '8px', background: 'rgb(0 0 0 / 80%)', color: '#fff',
    font: '14px/1.4 system-ui, sans-serif', whiteSpace: 'nowrap', pointerEvents: 'none',
  });
  const HINT = 'Drag to capture an area · Hold Shift to pick an element · Click or Enter for visible tab · Esc to cancel';
  const PICK_HINT = 'Click or Enter to capture element · ↑ or W for parent · ↓ or S to go back';

  // A popover sits above everything. A page's open modal makes everything outside it inert, so join it.
  host.popover = 'manual';
  host.tabIndex = -1;
  host.attachShadow({ mode: 'closed' }).append(box, hint);
  ([...document.querySelectorAll('dialog:modal')].at(-1) ?? document.documentElement).append(host);
  host.showPopover();
  host.focus({ preventScroll: true });

  let pointer = null;
  let start = null;
  let picking = false;
  let area = null;
  // Elements stepped through with the parent keys, innermost first; the last one is selected.
  let steps = [];
  let stepPoint = null;

  // Clips to the viewport; only what is on screen can be captured.
  const clip = ({ left, top, right, bottom }) => {
    const x = Math.max(left, 0);
    const y = Math.max(top, 0);
    const width = Math.min(right, host.clientWidth) - x;
    const height = Math.min(bottom, host.clientHeight) - y;
    return width > 0 && height > 0 ? { x, y, width, height, viewportWidth: window.innerWidth } : null;
  };

  const elementArea = (element) => clip(element.getBoundingClientRect());

  const elementAt = ({ x, y }) => {
    let element = document.elementsFromPoint(x, y).find((candidate) => candidate !== host);
    while (element?.shadowRoot) {
      const root = element.shadowRoot;
      // Results can include elements outside this root, such as the overlay.
      const inner = root.elementsFromPoint(x, y).find((candidate) => candidate.getRootNode() === root);
      if (!inner) break;
      element = inner;
    }
    return element;
  };

  const selectedElement = () => steps.at(-1) ?? (pointer && elementAt(pointer));

  const selectArea = () => {
    if (start) {
      return clip({
        left: Math.min(start.x, pointer.x),
        top: Math.min(start.y, pointer.y),
        right: Math.max(start.x, pointer.x),
        bottom: Math.max(start.y, pointer.y),
      });
    }
    const element = picking && selectedElement();
    return element ? elementArea(element) : null;
  };

  const render = () => {
    if (!picking) steps = [];
    area = selectArea();
    const { x, y, width, height } = area ?? { x: 0, y: 0, width: 0, height: 0 };
    Object.assign(box.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
    hint.style.display = start ? 'none' : 'block';
    hint.textContent = picking ? PICK_HINT : HINT;
  };

  const sameArea = (a, b) =>
    ['x', 'y', 'width', 'height'].every((key) => Math.abs(a[key] - b[key]) < 1);

  // Skips parents that look the same on screen, so every key press visibly changes the selection.
  const stepToParent = () => {
    const current = selectedElement();
    if (!current || !area) return;
    let parent = current;
    let parentArea;
    do {
      parent = parent.parentElement ?? parent.getRootNode().host;
      if (!parent) return;
      parentArea = elementArea(parent);
    } while (!parentArea || sameArea(parentArea, area));
    if (!steps.length) steps.push(current);
    steps.push(parent);
    stepPoint = pointer;
  };

  const stepToChild = () => {
    if (steps.length > 1) steps.pop();
    stepPoint = pointer;
  };

  const close = () => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKey, true);
    host.remove();
    delete globalThis.tabShutterClose;
  };
  globalThis.tabShutterClose = close;

  const finish = () => {
    close();
    // Wait until the page has been painted without the overlay.
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        setTimeout(() => chrome.runtime.sendMessage({ op: 'capture', area }), 50)));
  };

  // Esc and Enter close the overlay on key press; keep their release from reaching the page too.
  const swallowRelease = ({ code }) => {
    const onRelease = (event) => {
      if (event.code !== code) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      window.removeEventListener('keyup', onRelease, true);
    };
    window.addEventListener('keyup', onRelease, true);
  };

  function onKey(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.key === 'Shift') {
      picking = event.type === 'keydown';
      render();
    } else if (event.type === 'keydown' && picking && PARENT_KEYS.includes(event.code)) {
      stepToParent();
      render();
    } else if (event.type === 'keydown' && picking && CHILD_KEYS.includes(event.code)) {
      stepToChild();
      render();
    } else if (event.type === 'keydown' && event.key === 'Escape') {
      close();
      swallowRelease(event);
    } else if (event.type === 'keydown' && event.key === 'Enter' && !start) {
      finish();
      swallowRelease(event);
    }
  }

  const track = (event) => {
    pointer = { x: event.clientX, y: event.clientY };
    picking = event.shiftKey;
    if (steps.length && Math.hypot(pointer.x - stepPoint.x, pointer.y - stepPoint.y) > STEP_SLACK) steps = [];
    render();
  };

  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
  host.addEventListener('wheel', (event) => event.preventDefault(), { passive: false });
  host.addEventListener('pointermove', track);
  host.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    host.setPointerCapture(event.pointerId);
    if (!event.shiftKey) start = { x: event.clientX, y: event.clientY };
    track(event);
  });
  host.addEventListener('pointerup', (event) => {
    if (event.button !== 0) return;
    track(event);
    if (start && Math.hypot(pointer.x - start.x, pointer.y - start.y) < MIN_DRAG) area = null;
    finish();
  });

  render();
})();
