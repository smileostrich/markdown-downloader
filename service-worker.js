chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'DOWNLOAD_MD') {
    try {
      const content = msg.content || '';
      const dataUrl = 'data:text/markdown;charset=utf-8,' + encodeURIComponent(content);
      chrome.downloads.download({
        url: dataUrl,
        filename: msg.filename || 'page.md',
        conflictAction: 'uniquify',
        saveAs: true
      });
    } catch (e) {
      console.error('DOWNLOAD_MD failed:', e);
    }
  }
});
