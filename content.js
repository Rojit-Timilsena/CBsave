(function () {
  const LIST_KEY = 'cb_list_state';
  const QUESTION_KEY = 'cb_last_question';
  console.log('[CB Tracker] Content script loaded on:', window.location.href);

  let listState = { page: 1, totalPages: null, filters: {} };

  function loadListState() {
    try {
      const url = new URL(window.location.href);
      listState.page = parseInt(url.searchParams.get('page')) || 1;
      const exclude = new Set(['question_id', 'external_id', 'id', 'page']);
      listState.filters = {};
      url.searchParams.forEach((v, k) => { if (!exclude.has(k)) listState.filters[k] = v; });
      listState.totalPages = detectTotalPages();
      chrome.storage.local.set({ [LIST_KEY]: listState });
    } catch (e) {
      console.error('[CB Tracker] loadListState error:', e);
    }
  }

  function detectTotalPages() {
    try {
      const body = document.body;
      if (!body) return null;
      const text = body.textContent || '';

      const pageOfMatch = text.match(/(?:page|pg)\s*(\d+)\s*of\s*(\d+)/i);
      if (pageOfMatch) return parseInt(pageOfMatch[2]);

      const showingMatch = text.match(/showing\s+\d+[-–]\d+\s+of\s+(\d+)/i);
      if (showingMatch) return Math.ceil(parseInt(showingMatch[1]) / 10);

      const paginationEl = document.querySelector(
        '[class*="pagination" i], nav[aria-label*="pagin" i], [role="navigation"][aria-label*="page" i]'
      );
      if (paginationEl) {
        const nums = [];
        paginationEl.querySelectorAll('button, a, [role="button"]').forEach(el => {
          const val = parseInt(el.textContent.trim());
          if (!isNaN(val)) nums.push(val);
        });
        if (nums.length > 0) return Math.max(...nums);
      }

      const questionBtns = document.querySelectorAll('.view-question-button, [class*="view-question"]');
      if (questionBtns.length > 0) {
        return Math.ceil(questionBtns.length / 10);
      }
    } catch (e) {
      console.error('[CB Tracker] detectTotalPages error:', e);
    }
    return null;
  }

  function saveQuestion(questionId, source) {
    if (!questionId) return;
    console.log('[CB Tracker] Saving question:', questionId, 'source:', source);
    loadListState();
    const data = {
      questionId: questionId,
      page: listState.page,
      totalPages: listState.totalPages,
      filters: Object.keys(listState.filters).length > 0 ? listState.filters : null,
      url: window.location.href,
      timestamp: Date.now()
    };
    chrome.storage.local.set({ [QUESTION_KEY]: data }, () => {
      console.log('[CB Tracker] Saved to storage:', data);
    });
    chrome.runtime.sendMessage({ type: 'QUESTION_VIEWED' }).catch(() => {});
  }

  function extractQuestionIdFromUrl() {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('question_id')) {
        const qid = url.searchParams.get('question_id');
        if (/^[a-f0-9]{8}$/i.test(qid) || /^\d+$/.test(qid)) return qid;
      }
      if (url.searchParams.has('external_id')) return url.searchParams.get('external_id');
      if (url.searchParams.has('id')) return url.searchParams.get('id');
      if (url.hash) {
        const m = url.hash.match(/[?&]question_id=([a-f0-9]{8})/i);
        if (m) return m[1];
        const m2 = url.hash.match(/\/questions?\/([a-f0-9]{8})/i);
        if (m2) return m2[1];
      }
      const pm = url.pathname.match(/\/questions?\/([a-f0-9]{8})/i);
      if (pm) return pm[1];
    } catch (e) {}
    return null;
  }

  function extractQuestionIdFromDOM() {
    try {
      const text = document.body?.textContent || '';

      // Look for explicit "ID:" or "Question ID:" patterns
      const idLabelMatch = text.match(/(?:question|qbank|qb)\s*(?:id|#|number|no)\s*:?\s*([a-f0-9]{8})/i);
      if (idLabelMatch) return idLabelMatch[1];

      // Look for data attributes on common CB elements
      const dataEl = document.querySelector(
        '[data-question-id], [data-question_id], [data-id][class*="question"]'
      );
      if (dataEl) {
        const id = dataEl.getAttribute('data-question-id') || dataEl.getAttribute('data-question_id') || dataEl.getAttribute('data-id');
        if (id && /^[a-f0-9]{8}$/i.test(id)) return id;
      }

      // Look in the visible modal content for 8-char hex strings near question context
      const modal = document.querySelector('.cb-modal-container, [class*="modal"], [class*="overlay"]');
      if (modal) {
        const modalText = modal.textContent || '';
        const hexMatch = modalText.match(/(?:^|\s)([a-f0-9]{8})(?:\s|$)/i);
        if (hexMatch) return hexMatch[1];
      }

      // Look at view-question buttons for data attrs
      const btn = document.querySelector('.view-question-button, [class*="view-question"]');
      if (btn) {
        const btnId = btn.getAttribute('data-id') || btn.getAttribute('data-question');
        if (btnId && /^[a-f0-9]{8}$/i.test(btnId)) return btnId;
      }
    } catch (e) {
      console.error('[CB Tracker] DOM extraction error:', e);
    }
    return null;
  }

  function modalCheck() {
    const modal = document.querySelector('.cb-modal-container');
    if (modal) {
      const fromDom = extractQuestionIdFromDOM();
      if (fromDom) {
        console.log('[CB Tracker] Found question in modal:', fromDom);
        saveQuestion(fromDom, 'modal');
      }
    }
  }

  // --- URL monitoring ---
  function checkUrl() {
    const fromUrl = extractQuestionIdFromUrl();
    if (fromUrl) {
      saveQuestion(fromUrl, 'url');
    }
    if (!fromUrl) {
      loadListState();
    }
  }

  let lastUrl = window.location.href;
  const urlObserver = new MutationObserver(() => {
    if (window.location.href !== lastUrl) {
      lastUrl = window.location.href;
      console.log('[CB Tracker] URL changed:', lastUrl);
      setTimeout(checkUrl, 600);
    }
  });
  function startObserver() {
    if (document.body) {
      urlObserver.observe(document.body, { subtree: true, childList: true });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startObserver);
  } else {
    startObserver();
  }

  window.addEventListener('popstate', () => setTimeout(checkUrl, 600));

  const origPush = history.pushState.bind(history);
  const origReplace = history.replaceState.bind(history);
  history.pushState = function (...args) {
    origPush(...args);
    setTimeout(checkUrl, 400);
  };
  history.replaceState = function (...args) {
    origReplace(...args);
    setTimeout(checkUrl, 400);
  };

  // --- Modal watcher ---
  const modalObserver = new MutationObserver(() => {
    modalCheck();
  });
  function startModalObserver() {
    if (document.body) {
      modalObserver.observe(document.body, { subtree: true, childList: true });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startModalObserver);
  } else {
    startModalObserver();
  }

  // --- Intercept fetch for CB API calls ---
  const origFetch = window.fetch;
  window.fetch = async function (input, init) {
    try {
      const response = await origFetch.call(window, input, init);
      const url = typeof input === 'string' ? input : (input instanceof Request ? input.url : '');
      if (url.includes('get-question') || url.includes('getQuestion') || url.includes('/questionbank/digital/get-question')) {
        const clone = response.clone();
        clone.json().then(data => {
          const qid = data?.question_id || data?.id || data?.data?.question_id;
          if (qid && /^[a-f0-9]{8}$/i.test(String(qid))) {
            console.log('[CB Tracker] Found question via fetch API:', qid);
            saveQuestion(String(qid), 'fetch');
          }
        }).catch(() => {});
      }
      return response;
    } catch (e) {
      return origFetch.call(window, input, init);
    }
  };

  // --- Intercept XHR for CB API calls ---
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    this._cbUrl = typeof url === 'string' ? url : (url ? url.toString() : '');
    return origOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    if (this._cbUrl && (this._cbUrl.includes('get-question') || this._cbUrl.includes('/questionbank/digital/get-question'))) {
      this.addEventListener('load', () => {
        try {
          const data = JSON.parse(this.responseText);
          const qid = data?.question_id || data?.id || data?.data?.question_id;
          if (qid && /^[a-f0-9]{8}$/i.test(String(qid))) {
            console.log('[CB Tracker] Found question via XHR:', qid);
            saveQuestion(String(qid), 'xhr');
          }
        } catch (e) {}
      });
    }
    return origSend.apply(this, arguments);
  };

  // --- Periodic check as fail-safe ---
  setInterval(() => {
    const fromUrl = extractQuestionIdFromUrl();
    if (fromUrl) {
      chrome.storage.local.get(QUESTION_KEY, (result) => {
        if (!result[QUESTION_KEY] || result[QUESTION_KEY].questionId !== fromUrl) {
          saveQuestion(fromUrl, 'interval');
        }
      });
    }
    modalCheck();
  }, 3000);

  // --- Initial check ---
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      checkUrl();
      modalCheck();
    });
  } else {
    checkUrl();
    modalCheck();
  }

  console.log('[CB Tracker] Extension initialized');
})();
