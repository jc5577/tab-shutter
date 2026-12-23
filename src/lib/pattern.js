const pad = (value, length = 2) => String(value).padStart(length, '0');

const RANDOM_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const randomChars = (length) =>
  Array.from({ length }, () => RANDOM_CHARS[Math.floor(Math.random() * RANDOM_CHARS.length)]).join('');

const ILLEGAL = /[<>:"/\\|?*~%\p{Cc}\p{Cf}]/gu;

// Browsers withhold the title and URL of their own pages, so either can be missing.
const urlPart = (url, part) => (url ? new URL(url)[part] : '');

// Page-derived values become path-safe and space-free, so the copied path pastes cleanly into a shell.
const slug = (value = '', fallback) =>
  Array.from(value.replace(ILLEGAL, '-').replace(/\s+/g, '-').replace(/-{2,}/g, '-'))
    .slice(0, 60)
    .join('')
    .replace(/^[-.]+|[-.]+$/g, '') || fallback;

export const PLACEHOLDERS = [
  { name: 'YYYY', description: 'Year, 4 digits', value: ({ date }) => pad(date.getFullYear(), 4) },
  { name: 'MM', description: 'Month, 2 digits', value: ({ date }) => pad(date.getMonth() + 1) },
  { name: 'DD', description: 'Day, 2 digits', value: ({ date }) => pad(date.getDate()) },
  { name: 'hh', description: 'Hour (24h), 2 digits', value: ({ date }) => pad(date.getHours()) },
  { name: 'mm', description: 'Minute, 2 digits', value: ({ date }) => pad(date.getMinutes()) },
  { name: 'ss', description: 'Second, 2 digits', value: ({ date }) => pad(date.getSeconds()) },
  { name: 'NUM', description: 'Incrementing number, 6 digits', value: ({ num }) => pad(num, 6) },
  { name: 'RRRR', description: "Random letters and digits, one per 'R' (any length)" },
  { name: 'title', description: 'Page title', value: ({ title }) => slug(title, 'untitled') },
  { name: 'host', description: 'Site host, e.g. github.com', value: ({ url }) => slug(urlPart(url, 'host'), 'local') },
  { name: 'path', description: 'URL path, e.g. orders-42', value: ({ url }) => slug(urlPart(url, 'pathname'), 'root') },
];

const TOKEN = /\$\{([^}]*)\}/g;
const isRandom = (name) => /^R+$/.test(name);
const findPlaceholder = (name) => PLACEHOLDERS.find((p) => p.name === name && p.value);

export const usesCounter = (pattern) => pattern.includes('${NUM}');

/** Returns an error message, or null when the pattern is usable. */
export function validatePattern(pattern) {
  if (!pattern.trim()) return 'Enter a pattern.';
  if (/^([\\/~]|[A-Za-z]:)/.test(pattern)) return 'Use a path relative to your Downloads folder.';
  if (/[\\/]\s*$/.test(pattern)) return 'End the pattern with a filename, not a folder.';
  if (pattern.split(/[\\/]/).some((segment) => segment.trim() === '..')) return 'Folders cannot be "..".';
  for (const [token, name] of pattern.matchAll(TOKEN)) {
    if (!isRandom(name) && !findPlaceholder(name)) return `Unknown placeholder: ${token}`;
  }
  return null;
}

/** Returns a relative path with "/" separators and no extension. Context: { date, num, title, url }. */
export function expandPattern(pattern, context) {
  const expanded = pattern.replace(TOKEN, (token, name) => {
    if (isRandom(name)) return randomChars(name.length);
    return findPlaceholder(name)?.value(context) ?? token;
  });
  return (
    expanded
      .split(/[\\/]+/)
      .map((segment) => segment.replace(ILLEGAL, '_').replace(/^[\s.]+|[\s.]+$/g, ''))
      .filter(Boolean)
      .join('/') || 'screenshot'
  );
}
