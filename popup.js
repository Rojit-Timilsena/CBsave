function humanTime(ts) {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function friendlyKey(key) {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (s) => s.toUpperCase())
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (s) => s.toUpperCase());
}

function display() {
  chrome.storage.local.get('cb_last_question', (result) => {
    const data = result.cb_last_question;
    const empty = document.getElementById('empty');
    const tracked = document.getElementById('tracked');

    if (!data) {
      empty.style.display = 'block';
      tracked.style.display = 'none';
      return;
    }
    empty.style.display = 'none';
    tracked.style.display = 'block';

    document.getElementById('qid').textContent = data.questionId;
    document.getElementById('page').textContent = data.page ?? '—';
    document.getElementById('totalPages').textContent = data.totalPages ?? '—';

    const filterContainer = document.getElementById('filters');
    filterContainer.innerHTML = '';
    const filterEntries = Object.entries(data.filters || {});
    if (filterEntries.length === 0) {
      const el = document.createElement('span');
      el.style.color = '#5f6368';
      el.style.fontSize = '13px';
      el.textContent = 'None';
      filterContainer.appendChild(el);
    } else {
      for (const [key, value] of filterEntries) {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = `${friendlyKey(key)}: ${value}`;
        filterContainer.appendChild(tag);
      }
    }

    document.getElementById('timestamp').textContent = data.timestamp
      ? `Viewed ${humanTime(data.timestamp)}`
      : '';

    const openBtn = document.getElementById('openBtn');
    openBtn.onclick = () => {
      chrome.tabs.create({ url: data.url });
    };
  });
}

document.getElementById('clearBtn').addEventListener('click', () => {
  chrome.storage.local.remove('cb_last_question', () => {
    chrome.action.setBadgeText({ text: '' });
    display();
  });
});

document.addEventListener('DOMContentLoaded', display);
