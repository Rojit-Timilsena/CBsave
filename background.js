chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type === 'QUESTION_VIEWED') {
    chrome.action.setBadgeText({ text: '1', tabId: sender.tab?.id });
    chrome.action.setBadgeBackgroundColor({ color: '#1a73e8', tabId: sender.tab?.id });
  }
});

chrome.tabs.onRemoved.addListener(() => {
  chrome.storage.local.get('cb_last_question', (result) => {
    if (result.cb_last_question) {
      chrome.action.setBadgeText({ text: '1' });
    }
  });
});
