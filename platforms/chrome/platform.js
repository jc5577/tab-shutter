// Chrome service workers have no DOM, so blob URLs and clipboard access go through an offscreen document.
async function callOffscreen(op, value) {
  const open = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (!open.length) {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: ['BLOBS', 'CLIPBOARD'],
      justification: 'Create the image file and copy its path to the clipboard.',
    });
  }
  const response = await chrome.runtime.sendMessage({ target: 'offscreen', op, value });
  if (response.error) throw new Error(response.error);
  return response.result;
}

export const toDownloadUrl = (dataUrl) => callOffscreen('toBlobUrl', dataUrl);

export const copyText = (text) => callOffscreen('copyText', text);

// Closing the document also releases its blob URLs.
export async function cleanup() {
  const open = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
  if (open.length) await chrome.offscreen.closeDocument();
}
