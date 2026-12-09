(function () {
  'use strict';

  var cfg = window.BOOK_INDEX_CONFIG || {};
  var exts = (cfg.extensions || []).map(function (e) { return String(e).toLowerCase(); });
  var pageSize = Number(cfg.pageSize) || 48;

  // 未填写仓库信息且无法读取 books.json 时显示的示例数据
  var INLINE_SAMPLE = [
    { path: 'books/计算机/深入理解计算机系统.pdf', size: 28431021 },
    { path: 'books/计算机/算法导论.pdf', size: 45219840 },
    { path: 'books/计算机/设计模式.azw3', size: 3670016 },
    { path: 'books/文学/百年孤独.epub', size: 1258291 },
    { path: 'books/文学/活着.txt', size: 342101 },
    { path: 'books/历史/万历十五年.pdf', size: 8912896 },
    { path: 'books/历史/全球通史.pdf', size: 16777216 },
    { path: 'books/数学/几何原本.pdf', size: 6291456 },
    { path: 'books/经济学/国富论.mobi', size: 2097152 }
  ];

  var state = {
    books: [],
    query: '',
    category: '',
    sort: 'name',
    view: 'grid',
    limit: pageSize,
    source: ''
  };

  var els = {
    title: document.getElementById('siteTitle'),
    subtitle: document.getElementById('subtitle'),
    sourceInfo: document.getElementById('sourceInfo'),
    search: document.getElementById('searchInput'),
    clear: document.getElementById('clearBtn'),
    sort: document.getElementById('sortSelect'),
    gridBtn: document.getElementById('gridBtn'),
    listBtn: document.getElementById('listBtn'),
    categoryBar: document.getElementById('categoryBar'),
    status: document.getElementById('status'),
    grid: document.getElementById('grid'),
    list: document.getElementById('list'),
    empty: document.getElementById('empty'),
    emptyText: document.getElementById('emptyText'),
    moreWrap: document.getElementById('moreWrap'),
    moreBtn: document.getElementById('moreBtn'),
    themeBtn: document.getElementById('themeBtn'),
    refreshBtn: document.getElementById('refreshBtn')
  };

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function encodePath(p) {
    return String(p).split('/').map(encodeURIComponent).join('/');
  }

  function extOf(name) {
    var n = String(name || '');
    var i = n.lastIndexOf('.');
    return i > -1 ? n.slice(i + 1).toLowerCase() : '';
  }

  function titleOf(name) {
    var n = String(name || '').replace(/\.[^.]+$/, '');
    n = n.replace(/_+/g, ' ').replace(/\s*-\s*/g, ' - ').replace(/\s+/g, ' ').trim();
    return n || String(name || '未命名');
  }

  function fmtSize(n) {
    n = Number(n) || 0;
    if (n <= 0) return '大小未知';
    var units = ['B', 'KB', 'MB', 'GB'];
    var i = 0;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return n.toFixed(i ? 1 : 0) + ' ' + units[i];
  }

  function normalizeRoot(path) {
    return String(cfg.rootDir || '').replace(/^\/+|\/+$/g, '');
  }

  function inRoot(path) {
    var root = normalizeRoot();
    if (!root) return true;
    return String(path).toLowerCase().indexOf(root.toLowerCase() + '/') === 0;
  }

  function categoryOf(path) {
    var root = normalizeRoot();
    var p = String(path);
    if (root && p.toLowerCase().indexOf(root.toLowerCase() + '/') === 0) {
      p = p.slice(root.length + 1);
    }
    var parts = p.split('/');
    return parts.length > 1 ? parts[0] : '根目录';
  }

  function colorsOf(text) {
    var h = 0;
    var s = String(text || '');
    for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) % 360; }
    return ['hsl(' + h + ', 62%, 56%)', 'hsl(' + ((h + 38) % 360) + ', 58%, 34%)'];
  }

  function linksOf(book) {
    var owner = encodeURIComponent(cfg.owner || '');
    var repo = encodeURIComponent(cfg.repo || '');
    var branch = encodeURIComponent(cfg.branch || 'main');
    var p = encodePath(book.path);
    return {
      open: 'https://raw.githubusercontent.com/' + owner + '/' + repo + '/' + branch + '/' + p,
      down: 'https://github.com/' + owner + '/' + repo + '/raw/' + branch + '/' + p + '?raw=true'
    };
  }

  function isConfigured() {
    return !!(cfg.owner && cfg.repo && !/^YOUR_/.test(cfg.owner) && !/^YOUR_/.test(cfg.repo));
  }

  function setStatus(msg, isError) {
    els.status.textContent = msg || '';
    els.status.hidden = !msg;
    els.status.className = 'status' + (isError ? ' error' : '');
  }

  function normalizeBook(b) {
    if (typeof b === 'string') {
      return { path: b, name: b.split('/').pop() || b, size: 0 };
    }
    var path = String(b.path || '');
    return {
      path: path,
      name: String(b.name || path.split('/').pop() || ''),
      size: Number(b.size) || 0
    };
  }

  function apiBooks(list) {
    var seen = Object.create(null);
    var out = [];
    list.forEach(function (item) {
      if (item.type !== 'blob') return;
      var path = String(item.path || '');
      if (exts.indexOf(extOf(path)) === -1 || !inRoot(path) || seen[path]) return;
      seen[path] = 1;
      out.push({ path: path, name: path.split('/').pop(), size: Number(item.size) || 0 });
    });
    return out;
  }

  async function loadBooks() {
    setStatus('正在读取目录…');
    var apiError = '';
    var usedApi = false;

    if (cfg.useApi !== false && isConfigured()) {
      var url = 'https://api.github.com/repos/' + encodeURIComponent(cfg.owner) + '/' +
        encodeURIComponent(cfg.repo) + '/git/trees/' + encodeURIComponent(cfg.branch || 'main') + '?recursive=1';
      try {
        var res = await fetchJson(url);
        var data = await res.json();
        state.books = apiBooks(data.tree || []);
        state.source = 'GitHub API 实时读取';
        usedApi = true;
        setStatus(data.truncated ? '仓库目录较大，GitHub 仅返回部分结果，建议改用本地索引脚本生成 books.json。' : '');
      } catch (e) {
        apiError = e && e.message ? e.message : String(e);
      }
    }

    if (usedApi) { render(); return; }

    try {
      var res2 = await fetchJson('./books.json?t=' + Date.now());
      var data2 = await res2.json();
      var arr = Array.isArray(data2) ? data2 : (data2.books || []);
      var seen = Object.create(null);
      state.books = arr.map(normalizeBook).filter(function (b) {
        if (!b.path || seen[b.path] || !inRoot(b.path)) return false;
        if (exts.length && exts.indexOf(extOf(b.name)) === -1) return false;
        seen[b.path] = 1;
        return true;
      });
      state.source = data2 && data2.generatedAt ? ('本地索引 · ' + data2.generatedAt) : '本地索引 books.json';
      if (!isConfigured()) {
        setStatus('当前显示的是示例数据。请在 config.js 填写 GitHub 仓库信息后刷新，即可自动读取真实目录。');
      } else {
        setStatus('GitHub API 读取失败（' + apiError + '），已改用本地索引 books.json。可用下方脚本重新生成。', true);
      }
    } catch (e2) {
      if (!isConfigured()) {
        state.books = INLINE_SAMPLE.slice();
        state.source = '内置示例';
        setStatus('本地预览：请在 config.js 填写 GitHub 仓库信息，即可自动读取真实目录。');
      } else {
        state.books = [];
        state.source = '';
        setStatus('目录读取失败：' + (e2 && e2.message ? e2.message : e2) + '。请检查 config.js 与 books.json。', true);
      }
    }
    render();
  }

  async function fetchJson(url) {
    var res = await fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' }
    });
    if (!res.ok) {
      var msg = 'HTTP ' + res.status;
      if (url.indexOf('api.github.com') > -1) {
        try {
          var d = await res.json();
          if (d && d.message) msg = d.message;
        } catch (e) {}
      }
      throw new Error(msg);
    }
    return res;
  }

  function filteredBooks() {
    var tokens = state.query.toLowerCase().split(/\s+/).filter(Boolean);
    var list = state.books.filter(function (b) {
      if (state.category && categoryOf(b.path) !== state.category) return false;
      if (!tokens.length) return true;
      var hay = (titleOf(b.name) + ' ' + b.path + ' ' + extOf(b.name)).toLowerCase();
      return tokens.every(function (t) { return hay.indexOf(t) !== -1; });
    });

    var key = state.sort;
    list.sort(function (a, b) {
      if (key === 'size') return (b.size || 0) - (a.size || 0);
      var av = key === 'path' ? a.path : titleOf(a.name);
      var bv = key === 'path' ? b.path : titleOf(b.name);
      return av.localeCompare(bv, 'zh-CN', { numeric: true, sensitivity: 'base' });
    });
    return list;
  }

  function cardHtml(b) {
    var t = titleOf(b.name);
    var c = colorsOf(t);
    var u = linksOf(b);
    var ext = extOf(b.name).toUpperCase();
    return '<article class="book-card">' +
      '<div class="cover" style="--c1:' + c[0] + ';--c2:' + c[1] + '">' +
        '<span class="format-badge">' + escapeHtml(ext) + '</span>' +
        '<span class="cover-letter">' + escapeHtml(t.charAt(0)) + '</span>' +
      '</div>' +
      '<div class="card-body">' +
        '<h3 class="card-title" title="' + escapeHtml(t) + '">' + escapeHtml(t) + '</h3>' +
        '<div class="card-path" title="' + escapeHtml(b.path) + '">' + escapeHtml(b.path) + '</div>' +
        '<div class="card-meta">' + fmtSize(b.size) + ' · ' + escapeHtml(categoryOf(b.path)) + '</div>' +
        '<div class="card-actions">' +
          '<a class="btn primary" href="' + u.open + '" target="_blank" rel="noopener"><svg class="icon"><use href="#i-external"></use></svg>打开</a>' +
          '<a class="btn" href="' + u.down + '" target="_blank" rel="noopener"><svg class="icon"><use href="#i-download"></use></svg>下载</a>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function rowHtml(b) {
    var t = titleOf(b.name);
    var c = colorsOf(t);
    var u = linksOf(b);
    return '<div class="list-item">' +
      '<div class="list-cover" style="--c1:' + c[0] + ';--c2:' + c[1] + '">' + escapeHtml(t.charAt(0)) + '</div>' +
      '<div class="list-main">' +
        '<div class="list-title" title="' + escapeHtml(t) + '">' + escapeHtml(t) + '</div>' +
        '<div class="list-sub">' + escapeHtml(b.path) + ' · ' + fmtSize(b.size) + '</div>' +
      '</div>' +
      '<div class="list-actions">' +
        '<a class="btn primary" href="' + u.open + '" target="_blank" rel="noopener"><svg class="icon"><use href="#i-external"></use></svg><span>打开</span></a>' +
        '<a class="btn" href="' + u.down + '" target="_blank" rel="noopener"><svg class="icon"><use href="#i-download"></use></svg><span>下载</span></a>' +
      '</div>' +
    '</div>';
  }

  function renderCategories() {
    var counts = Object.create(null);
    state.books.forEach(function (b) {
      var c = categoryOf(b.path);
      counts[c] = (counts[c] || 0) + 1;
    });
    var names = Object.keys(counts).sort(function (a, b) {
      return counts[b] - counts[a] || a.localeCompare(b, 'zh-CN');
    });
    if (names.length < 2) { els.categoryBar.hidden = true; return; }

    var html = '<button class="chip' + (state.category === '' ? ' active' : '') + '" data-cat="">全部 ' + state.books.length + '</button>';
    names.forEach(function (n) {
      html += '<button class="chip' + (state.category === n ? ' active' : '') + '" data-cat="' + escapeHtml(n) + '">' +
        escapeHtml(n) + ' ' + counts[n] + '</button>';
    });
    els.categoryBar.innerHTML = html;
    els.categoryBar.hidden = false;
  }

  function render() {
    var list = filteredBooks();
    var shown = list.slice(0, state.limit);

    els.title.textContent = cfg.title || '我的电子书库';
    document.title = cfg.title || '电子书库';
    els.sourceInfo.textContent = state.source || '';

    var categories = {};
    state.books.forEach(function (b) { categories[categoryOf(b.path)] = 1; });
    var total = state.books.reduce(function (sum, b) { return sum + (b.size || 0); }, 0);
    els.subtitle.textContent = state.books.length
      ? '共 ' + state.books.length + ' 本 · ' + Object.keys(categories).length + ' 个目录 · ' + fmtSize(total)
      : '暂无电子书';

    renderCategories();

    els.grid.innerHTML = shown.map(cardHtml).join('');
    els.list.innerHTML = shown.map(rowHtml).join('');
    els.grid.hidden = state.view !== 'grid';
    els.list.hidden = state.view !== 'list';

    var isEmpty = list.length === 0;
    els.empty.hidden = !isEmpty;
    els.emptyText.textContent = state.query || state.category
      ? '试试换个关键词，或切换到「全部」目录。'
      : '请检查 config.js 中的 rootDir 与 extensions，或运行脚本生成 books.json。';

    els.moreWrap.hidden = shown.length >= list.length;
    if (!els.moreWrap.hidden) els.moreBtn.textContent = '显示更多（剩余 ' + (list.length - shown.length) + ' 本）';
    els.clear.hidden = !state.query;
  }

  els.search.addEventListener('input', function () {
    state.query = els.search.value.trim();
    state.limit = pageSize;
    render();
  });

  els.clear.addEventListener('click', function () {
    els.search.value = '';
    state.query = '';
    state.limit = pageSize;
    render();
    els.search.focus();
  });

  els.sort.addEventListener('change', function () {
    state.sort = els.sort.value;
    render();
  });

  els.categoryBar.addEventListener('click', function (e) {
    var btn = e.target.closest('.chip');
    if (!btn) return;
    state.category = btn.getAttribute('data-cat') || '';
    state.limit = pageSize;
    render();
  });

  function setView(view) {
    state.view = view;
    els.gridBtn.classList.toggle('active', view === 'grid');
    els.listBtn.classList.toggle('active', view === 'list');
    render();
  }
  els.gridBtn.addEventListener('click', function () { setView('grid'); });
  els.listBtn.addEventListener('click', function () { setView('list'); });

  els.moreBtn.addEventListener('click', function () {
    state.limit += pageSize;
    render();
  });

  els.refreshBtn.addEventListener('click', loadBooks);

  function updateThemeIcon() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    els.themeBtn.innerHTML = '<svg class="icon"><use href="#i-' + (dark ? 'sun' : 'moon') + '"></use></svg>';
  }
  els.themeBtn.addEventListener('click', function () {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('book-index-theme', next); } catch (e) {}
    updateThemeIcon();
  });

  updateThemeIcon();
  loadBooks();
})();
