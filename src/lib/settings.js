export const DEFAULTS = {
  pattern: 'tab-shutter/${YYYY}-${MM}-${DD}/${hh}-${mm}-${ss}_${host}',
  format: 'png',
  nextNumber: 1,
};

export const EXTENSIONS = { png: 'png', jpeg: 'jpg' };

export const loadSettings = () => chrome.storage.local.get(DEFAULTS);

export const saveSettings = (changes) => chrome.storage.local.set(changes);
