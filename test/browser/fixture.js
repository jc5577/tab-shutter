// Solid colors make wrong crops and overlay tint visible in the output.
// "div { display: none }" and the CSP check that page styles and policies cannot break the overlay.
export const PAGE = `<!doctype html>
<meta charset="utf-8">
<meta http-equiv="content-security-policy" content="default-src 'self'; style-src 'nonce-t'; script-src 'nonce-t'">
<title>Order 42 | Té/st</title>
<style nonce="t">
  body { margin: 0; height: 3000px; background: #f00; }
  div { display: none; }
  main, section, x-card { position: absolute; }
  main { left: 100px; top: 100px; width: 200px; height: 150px; background: #00f; }
  x-card { left: 400px; top: 100px; width: 100px; height: 100px; background: #ff0; }
  section { left: 100px; top: 400px; width: 300px; height: 200px; background: #808; }
  article { height: 200px; }
  article p { width: 150px; height: 200px; margin: 0; background: #0ff; }
  dialog p { width: 120px; height: 60px; margin: 0; background: #fff; color: #fff; }
</style>
<main></main>
<x-card></x-card>
<section><article><p></p></article></section>
<dialog><p>modal</p></dialog>
<script nonce="t">
  const card = document.querySelector('x-card').attachShadow({ mode: 'open' });
  const button = card.appendChild(document.createElement('button'));
  Object.assign(button.style, {
    position: 'absolute', left: '20px', top: '20px', width: '50px', height: '40px', border: 0, background: '#0f0',
  });
  window.keys = [];
  for (const type of ['keydown', 'keyup']) addEventListener(type, (event) => keys.push(type + ' ' + event.key));
</script>`;

export const BLUE = '0,0,255';
export const GREEN = '0,255,0';
export const WHITE = '255,255,255';
export const VISIBLE_TAB = '2600x1514';
export const WHOLE_PAGE_ELEMENT = '2570x1514'; // visible tab minus the scrollbar
