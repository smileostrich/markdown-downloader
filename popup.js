document.getElementById('convert').addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  if (!tab?.id) return;
  const md = await chrome.tabs.sendMessage(tab.id, { type: 'CONVERT_PAGE_TO_MD' });
  const suggested = (tab.title || 'page').replace(/[\\\/:*?"<>|]+/g, '_').slice(0, 80) + '.md';
  await chrome.runtime.sendMessage({ type: 'DOWNLOAD_MD', filename: suggested, content: md });
});
