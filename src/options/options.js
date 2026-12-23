import { PLACEHOLDERS, expandPattern, validatePattern } from '../lib/pattern.js';
import { DEFAULTS, EXTENSIONS, loadSettings, saveSettings } from '../lib/settings.js';

const $ = (id) => document.getElementById(id);

function render() {
  const error = validatePattern($('pattern').value);
  $('error').textContent = error ?? '';
  $('save').disabled = Boolean(error);
  $('status').textContent = '';
  $('preview').textContent = error
    ? ''
    : `Downloads/${expandPattern($('pattern').value, {
        date: new Date(),
        num: $('nextNumber').valueAsNumber || 0,
        title: 'Order 42 | Example Store',
        url: 'https://shop.example.com/orders/42',
      })}.${EXTENSIONS[$('format').value]}`;
}

for (const { name, description } of PLACEHOLDERS) {
  const row = $('placeholders').insertRow();
  const button = document.createElement('button');
  const code = document.createElement('code');
  button.type = 'button';
  code.textContent = `\${${name}}`;
  button.append(code);
  button.addEventListener('click', () => {
    const input = $('pattern');
    input.setRangeText(code.textContent, input.selectionStart, input.selectionEnd, 'end');
    input.focus();
    render();
  });
  row.insertCell().append(button);
  row.insertCell().textContent = description;
}

$('form').addEventListener('input', render);

// Captures advance the counter while this page is open; saving a stale value would roll it back.
let counterEdited = false;
$('nextNumber').addEventListener('input', () => {
  counterEdited = true;
});
chrome.storage.local.onChanged.addListener(({ nextNumber }) => {
  if (!nextNumber || counterEdited) return;
  $('nextNumber').value = nextNumber.newValue;
  render();
});

$('reset').addEventListener('click', () => {
  $('pattern').value = DEFAULTS.pattern;
  render();
});

$('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  await saveSettings({
    pattern: $('pattern').value.trim(),
    format: $('format').value,
    ...(counterEdited && { nextNumber: $('nextNumber').valueAsNumber }),
  });
  counterEdited = false;
  $('status').textContent = 'Saved';
});

const settings = await loadSettings();
$('pattern').value = settings.pattern;
$('format').value = settings.format;
$('nextNumber').value = settings.nextNumber;
render();
