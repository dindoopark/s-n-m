(function () {
  const data = window.MANUAL_DATA || [];

  const $ = (sel) => document.querySelector(sel);
  const homeView = $('#home');
  const sectionView = $('#section');
  const sectionContent = $('#sectionContent');
  const cardGrid = $('#cardGrid');
  const searchInput = $('#searchInput');
  const searchResults = $('#searchResults');
  const clearBtn = $('#clearBtn');
  const backBtn = $('#backBtn');
  const brandLink = $('#brandLink');
  const lightbox = $('#lightbox');
  const lightboxImg = $('#lightboxImg');
  const lightboxClose = lightbox.querySelector('.lightbox-close');

  // ===== Render card grid =====
  function renderCards() {
    cardGrid.innerHTML = data.map((s) => `
      <a class="card" href="#sec-${s.id}">
        <div class="card-head">
          <span class="card-roman">${escapeHtml(s.roman)}</span>
          <span class="card-title">${escapeHtml(s.title)}</span>
        </div>
        ${s.subtopics && s.subtopics.length ? `
          <ul class="card-subs">
            ${s.subtopics.map(t => `<li>${escapeHtml(t)}</li>`).join('')}
          </ul>
        ` : ''}
      </a>
    `).join('');
  }

  // ===== Routing =====
  function showHome() {
    homeView.hidden = false;
    sectionView.hidden = true;
    document.title = '선임간호사 업무매뉴얼';
    window.scrollTo({ top: 0 });
  }

  function showSection(id, highlightTerm) {
    const sec = data.find(s => s.id === id);
    if (!sec) { showHome(); return; }
    sectionContent.innerHTML = `
      <h1>${escapeHtml(sec.roman)}. ${escapeHtml(sec.title)}</h1>
      ${sec.html}
    `;
    homeView.hidden = true;
    sectionView.hidden = false;
    document.title = `${sec.roman}. ${sec.title} – 선임간호사 매뉴얼`;
    window.scrollTo({ top: 0 });

    if (highlightTerm) {
      highlightInElement(sectionContent, highlightTerm);
      // scroll to first highlight
      const first = sectionContent.querySelector('mark.search-hl');
      if (first) {
        setTimeout(() => first.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
      }
    }
    bindImagesForLightbox();
  }

  function handleHash() {
    const hash = location.hash.replace(/^#/, '');
    if (!hash) { showHome(); return; }
    // Format: sec-<id> or sec-<id>?q=<term>
    const m = hash.match(/^sec-([\w-]+)(?:\?q=(.+))?$/);
    if (m) {
      const id = m[1];
      const q = m[2] ? decodeURIComponent(m[2]) : null;
      showSection(id, q);
    } else {
      showHome();
    }
  }

  window.addEventListener('hashchange', handleHash);
  brandLink.addEventListener('click', (e) => {
    e.preventDefault();
    if (location.hash) location.hash = ''; else showHome();
  });
  backBtn.addEventListener('click', () => {
    if (history.length > 1) history.back();
    else { location.hash = ''; }
  });

  // ===== MiniSearch =====
  let miniSearch = null;
  function initSearch() {
    if (!window.MiniSearch) return;
    miniSearch = new MiniSearch({
      fields: ['title', 'plain', 'subtopics'],
      storeFields: ['id', 'roman', 'title', 'plain'],
      searchOptions: {
        boost: { title: 3, subtopics: 2 },
        prefix: true,
        fuzzy: 0.2,
        combineWith: 'AND',
      },
      // Korean-friendly tokenizer: split on whitespace + punctuation,
      // but keep Korean chars together
      tokenize: (text) => text.toLowerCase().split(/[\s,.;:!?·•/()<>\[\]{}\-–—"'`~@#$%^&*+=|\\]+/).filter(Boolean),
    });
    const docs = data.map(s => ({
      id: s.id,
      roman: s.roman,
      title: s.title,
      plain: s.plain,
      subtopics: (s.subtopics || []).join(' '),
    }));
    miniSearch.addAll(docs);
  }

  function search(query) {
    if (!miniSearch || !query.trim()) return [];
    return miniSearch.search(query, { prefix: true, fuzzy: 0.2 });
  }

  function makeSnippet(plain, query) {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const lower = plain.toLowerCase();
    let pos = -1;
    for (const t of terms) {
      const p = lower.indexOf(t);
      if (p !== -1 && (pos === -1 || p < pos)) pos = p;
    }
    if (pos === -1) pos = 0;
    const start = Math.max(0, pos - 30);
    const end = Math.min(plain.length, pos + 100);
    let snippet = (start > 0 ? '… ' : '') + plain.slice(start, end) + (end < plain.length ? ' …' : '');
    // highlight
    terms.forEach(t => {
      const re = new RegExp(escapeRegExp(t), 'gi');
      snippet = snippet.replace(re, (m) => `<mark>${escapeHtml(m)}</mark>`);
    });
    return snippet;
  }

  function renderSearchResults(query) {
    const results = search(query);
    if (!query.trim()) {
      searchResults.hidden = true;
      searchResults.innerHTML = '';
      return;
    }
    if (results.length === 0) {
      searchResults.hidden = false;
      searchResults.innerHTML = `<li class="no-result">"${escapeHtml(query)}"에 대한 결과가 없습니다.</li>`;
      return;
    }
    searchResults.hidden = false;
    searchResults.innerHTML = results.slice(0, 12).map(r => `
      <li data-id="${r.id}" data-q="${escapeHtml(query)}">
        <div class="res-title">${escapeHtml(r.roman)}. ${escapeHtml(r.title)}</div>
        <div class="res-snippet">${makeSnippet(r.plain, query)}</div>
      </li>
    `).join('');
  }

  searchInput.addEventListener('input', () => {
    const v = searchInput.value;
    clearBtn.hidden = !v;
    renderSearchResults(v);
  });
  searchInput.addEventListener('focus', () => {
    if (searchInput.value) renderSearchResults(searchInput.value);
  });
  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    clearBtn.hidden = true;
    searchResults.hidden = true;
    searchInput.focus();
  });

  searchResults.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-id]');
    if (!li) return;
    const id = li.dataset.id;
    const q = li.dataset.q;
    location.hash = `sec-${id}?q=${encodeURIComponent(q)}`;
    searchResults.hidden = true;
    searchInput.blur();
  });

  // Close results when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap') && !e.target.closest('.search-results')) {
      searchResults.hidden = true;
    }
  });

  // Enter key: jump to first result
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = searchResults.querySelector('li[data-id]');
      if (first) first.click();
    } else if (e.key === 'Escape') {
      searchResults.hidden = true;
      searchInput.blur();
    }
  });

  // ===== Lightbox =====
  function bindImagesForLightbox() {
    sectionContent.querySelectorAll('img').forEach(img => {
      img.addEventListener('click', () => {
        lightboxImg.src = img.src;
        lightbox.hidden = false;
      });
    });
  }
  lightboxClose.addEventListener('click', () => { lightbox.hidden = true; lightboxImg.src = ''; });
  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) { lightbox.hidden = true; lightboxImg.src = ''; }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !lightbox.hidden) { lightbox.hidden = true; lightboxImg.src = ''; }
  });

  // ===== Helpers =====
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
  function escapeRegExp(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function highlightInElement(root, term) {
    const terms = term.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => {
        if (!n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (n.parentNode && /SCRIPT|STYLE|MARK/.test(n.parentNode.nodeName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const re = new RegExp('(' + terms.map(escapeRegExp).join('|') + ')', 'gi');
    const nodes = [];
    let n; while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(node => {
      const text = node.nodeValue;
      if (!re.test(text)) return;
      re.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let last = 0, m;
      while ((m = re.exec(text))) {
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        const mark = document.createElement('mark');
        mark.className = 'search-hl';
        mark.textContent = m[0];
        frag.appendChild(mark);
        last = re.lastIndex;
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }

  // ===== Init =====
  renderCards();
  initSearch();
  handleHash();
})();
