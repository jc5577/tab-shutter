const operations = {
  async toBlobUrl(dataUrl) {
    const response = await fetch(dataUrl);
    return URL.createObjectURL(await response.blob());
  },

  // navigator.clipboard needs a focused document; offscreen documents never get focus.
  copyText(text) {
    const buffer = document.getElementById('buffer');
    buffer.value = text;
    buffer.select();
    if (!document.execCommand('copy')) throw new Error('Clipboard copy failed');
  },
};

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.target !== 'offscreen') return false;
  Promise.resolve()
    .then(() => operations[message.op](message.value))
    .then((result) => sendResponse({ result }), (error) => sendResponse({ error: error.message }));
  return true;
});
