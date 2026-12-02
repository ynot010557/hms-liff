/**
 * App — 路由、狀態、外框
 */
var App = {
  data: null,
  idx: { materials: {}, products: {}, works: {}, customers: {} },
  pages: {},
  route: null,
  CACHE_KEY: 'hms_cache_v2', // 資料格式變更時遞增

  TABS: [
    { id: 'home', label: '首頁', icon: 'home', href: '#/home' },
    { id: 'recipes', label: '配方', icon: 'recipe', href: '#/recipes' },
    { id: 'materials', label: '材料', icon: 'yarn', href: '#/materials' },
    { id: 'sales', label: '銷售', icon: 'sale', href: '#/sales' },
    { id: 'more', label: '更多', icon: 'more', href: '#/more' }
  ],

  start: function () {
    window.addEventListener('hashchange', App.render);
    App.renderTabs();
    var cached = localStorage.getItem(App.CACHE_KEY);
    if (cached) {
      try { App.setData(JSON.parse(cached), true); } catch (e) { /* 忽略壞掉的快取 */ }
    }
    if (!location.hash) location.replace('#/' + (App.startPage() || 'home'));
    try {
      App.render();
    } catch (e) {
      // 快取資料畫不出來就丟掉，等伺服器的新資料
      console.warn('快取資料無法顯示，已略過', e);
      App.data = null;
      localStorage.removeItem(App.CACHE_KEY);
      App.render();
    }
    Api.init().then(function () {
      return Api.call('bootstrap');
    }).then(function () {
      App.render();
    }).catch(App.fatal);
  },

  /**
   * 從 LINE 選單直接開某一頁：https://liff.line.me/<LIFF_ID>?page=stats
   * LIFF 第一次轉址時參數包在 liff.state 裡（?liff.state=%3Fpage%3Dstats）
   */
  startPage: function () {
    try {
      var sp = new URLSearchParams(location.search);
      var page = sp.get('page');
      if (!page) {
        var st = sp.get('liff.state') || '';
        var qi = st.indexOf('?');
        if (qi >= 0) page = new URLSearchParams(st.slice(qi + 1)).get('page');
      }
      return page && /^[a-z]+$/.test(page) && App.pages[page] ? page : '';
    } catch (e) { return ''; }
  },

  setData: function (d, fromCache) {
    // 舊版快取或舊版後端可能缺少欄位，補上預設值避免畫面壞掉
    ['materials', 'products', 'works', 'customers', 'channels', 'stores', 'orders', 'due_orders', 'low_stock', 'categories'].forEach(function (k) {
      if (!Array.isArray(d[k])) d[k] = [];
    });
    d.config = d.config || {};
    d.serial_max = d.serial_max || {};
    d.month = d.month || { month: '', revenue: 0, profit: 0, count: 0 };
    App.data = d;
    App.idx.materials = App.index(d.materials, 'material_id');
    App.idx.products = App.index(d.products, 'product_id');
    App.idx.works = App.index(d.works, 'work_id');
    App.idx.customers = App.index(d.customers, 'customer_id');
    if (!fromCache && Api.mode !== 'mock') {
      try { localStorage.setItem(App.CACHE_KEY, JSON.stringify(d)); } catch (e) { /* 空間不足時略過 */ }
    }
    document.title = (d.config && d.config.brand_name ? d.config.brand_name : '編織手作') + '管理';
  },

  /** 類別代號（沒設定時回傳空字串） */
  codeFor: function (category) {
    var c = (App.data.categories || []).filter(function (x) { return x.category === category; })[0];
    return c ? c.code : '';
  },

  /** 下一個編號，例如 SHC-2026001（與後端 CategoryService.nextSerial 相同規則） */
  nextSerial: function (code, year) {
    var prefix = code + '-' + year;
    var n = ((App.data.serial_max || {})[prefix] || 0) + 1;
    return prefix + (n < 1000 ? ('00' + n).slice(-3) : String(n));
  },

  index: function (arr, key) {
    var o = {};
    (arr || []).forEach(function (r) { o[r[key]] = r; });
    return o;
  },

  /** 目前路由：#/recipe/G001?x=1 → { name:'recipe', arg:'G001', q:{x:'1'} } */
  parse: function () {
    var h = location.hash.replace(/^#\/?/, '');
    var qi = h.indexOf('?');
    var path = qi >= 0 ? h.slice(0, qi) : h;
    var q = {};
    if (qi >= 0) new URLSearchParams(h.slice(qi + 1)).forEach(function (v, k) { q[k] = v; });
    var parts = path.split('/');
    return { name: parts[0] || 'home', arg: parts[1] ? decodeURIComponent(parts[1]) : '', q: q };
  },

  go: function (hash) {
    if (location.hash === hash) App.render();
    else location.hash = hash;
  },

  /** 取代目前頁面（不留在上一頁紀錄）；同一頁時重畫 */
  replace: function (hash) {
    if (location.hash === hash) App.render();
    else location.replace(hash);
  },

  back: function (fallback) {
    if (history.length > 1 && App._navCount > 1) history.back();
    else location.replace(fallback || '#/home');
  },
  _navCount: 0,

  render: function () {
    App._navCount++;
    var r = App.parse();
    var page = App.pages[r.name] || App.pages.home;
    App.route = r;
    document.body.classList.toggle('sub', !!page.sub);
    document.body.classList.remove('has-bar');
    document.getElementById('bar').innerHTML = '';
    App.markTab(page.tab || r.name);
    window.scrollTo(0, 0);
    // 啟動失敗（未登入、連線錯誤）時，任何換頁都維持顯示錯誤畫面，不要蓋成載入中
    if (!App.data && App.error) {
      App.fatal(App.error);
      return;
    }
    if (!App.data) {
      App.header(page.title || '');
      document.getElementById('main').innerHTML = UI.skeleton(6);
      return;
    }
    page.render(r);
  },

  /** 背景更新資料後，列表頁自動重畫（表單頁不重畫，避免清掉輸入） */
  refresh: function () {
    var page = App.pages[App.route && App.route.name];
    if (page && !page.sub) page.render(App.route);
  },

  renderTabs: function () {
    document.getElementById('tabs').innerHTML = App.TABS.map(function (t) {
      return '<a href="' + t.href + '" data-tab="' + t.id + '">' + ICONS[t.icon] + '<span>' + t.label + '</span></a>';
    }).join('');
  },
  markTab: function (id) {
    document.querySelectorAll('.tabs a').forEach(function (a) {
      a.classList.toggle('on', a.getAttribute('data-tab') === id);
    });
  },

  /** 標題列：opts.back = 返回目的地（或 true），opts.action = 右側按鈕 HTML */
  header: function (title, opts) {
    opts = opts || {};
    var el = document.getElementById('top');
    el.innerHTML = (opts.back ? '<button class="icon-btn" data-back aria-label="返回">' + ICONS.back + '</button>' : '') +
      '<h1>' + UI.esc(title) + '</h1>' + (opts.action || '');
    var b = el.querySelector('[data-back]');
    if (b) b.onclick = function () { App.back(typeof opts.back === 'string' ? opts.back : null); };
  },

  main: function (html) {
    var m = document.getElementById('main');
    m.innerHTML = (Api.mode === 'mock' && App.route.name === 'home'
      ? '<div class="mock-banner">模擬模式：資料只存在這台電腦的瀏覽器，不會寫入 Google Sheets。可到「更多 → 設定」載入示範資料。</div>' : '') + html;
    return m;
  },

  bar: function (html) {
    var el = document.getElementById('bar');
    el.innerHTML = html ? '<div class="bar">' + html + '</div>' : '';
    document.body.classList.toggle('has-bar', !!html);
    return el;
  },

  /** 執行寫入動作：顯示忙碌、錯誤提示 */
  run: function (action, payload) {
    UI.busy(true);
    return Api.call(action, payload).then(function (r) {
      UI.busy(false);
      return r;
    }, function (e) {
      UI.busy(false);
      UI.toast(e.message, 'bad');
      throw e;
    });
  },

  error: null,

  fatal: function (e) {
    App.error = e;
    App.header('編織手作管理');
    document.getElementById('bar').innerHTML = '';
    document.body.classList.add('sub');
    var html;
    if (e.auth && Api.mode === 'liff') {
      html = '<div class="center-page"><h2>' + UI.esc(e.message) + '</h2>' +
        (e.message === '無使用權限' ? '<p class="muted">這個頁面只有管理者能使用。<br>請家人在管理頁面的「更多 → 設定」產生邀請碼，<br>再到 LINE 官方帳號傳「綁定 邀請碼」，然後重新開啟這一頁。</p>' : '') +
        '<button class="btn primary" onclick="location.reload()">重新開啟</button></div>';
    } else if (e.needKey || e.auth) {
      html = '<div class="center-page"><h2>' + UI.esc(e.message) + '</h2>' +
        '<p class="muted">請從 LINE 官方帳號的選單開啟管理頁面。</p>' +
        '<p class="muted" style="font-size:14px">開發測試時，可輸入 GAS 執行 enableDevMode() 產生的開發金鑰。</p>' +
        '<div class="field"><input class="input" id="devkey" placeholder="開發金鑰" autocomplete="off"></div>' +
        '<button class="btn block" id="devkey-ok">使用開發金鑰</button></div>';
    } else {
      html = '<div class="center-page"><h2>無法載入</h2><p class="muted">' + UI.esc(e.message) + '</p>' +
        '<button class="btn primary" onclick="location.reload()">重新整理</button></div>';
    }
    document.getElementById('main').innerHTML = html;
    var ok = document.getElementById('devkey-ok');
    if (ok) ok.onclick = function () {
      var v = document.getElementById('devkey').value.trim();
      if (!v) return;
      localStorage.setItem(Api.DEV_KEY, v);
      location.reload();
    };
  },

  // ---------- 資料輔助 ----------
  matName: function (m) {
    return m ? m.name + (m.color ? '（' + m.color + '）' : '') : '（已刪除）';
  },
  isLow: function (m) {
    return UI.n(m.safety_stock) > 0 && UI.n(m.stock_qty) < UI.n(m.safety_stock);
  },
  /** 用料單價：材料 = 平均單價；半成品 = 配方成本（配方編輯器）或實際成本（生產） */
  compCost: function (type, id, forProduction) {
    if (type === 'material') {
      var m = App.idx.materials[id];
      return m ? UI.n(m.avg_unit_cost) : 0;
    }
    var p = App.idx.products[id];
    if (!p) return 0;
    return forProduction && p.unit_cost_actual !== null && p.unit_cost_actual !== undefined ? UI.n(p.unit_cost_actual) : UI.n(p.recipe_cost);
  },
  compInfo: function (type, id) {
    if (type === 'material') {
      var m = App.idx.materials[id];
      return m ? { name: App.matName(m), unit: m.unit, photo: m.photo_url, stock: UI.n(m.stock_qty), store: m.default_store, exists: true }
        : { name: '（已刪除的材料）', unit: '', stock: 0, exists: false };
    }
    var p = App.idx.products[id];
    return p ? { name: p.name, unit: p.unit, photo: p.photo_url, stock: UI.n(p.stock_qty), half: true, exists: true }
      : { name: '（已刪除的半成品）', unit: '', stock: 0, exists: false };
  },
  /** 選擇器用的材料 + 半成品清單 */
  componentItems: function (excludeProductId) {
    var items = App.data.materials.map(function (m) {
      return {
        type: 'material', id: m.material_id, name: App.matName(m), photo: m.photo_url,
        sub: '庫存 ' + UI.qty(m.stock_qty) + ' ' + UI.esc(m.unit) + '・' + UI.cost(m.avg_unit_cost) + '/' + UI.esc(m.unit) +
          (m.default_store ? '・' + UI.esc(m.default_store) : ''),
        search: [m.name, m.color, m.brand, m.aliases].join(' ')
      };
    });
    App.data.products.filter(function (p) { return p.type === '半成品' && p.product_id !== excludeProductId; }).forEach(function (p) {
      items.push({
        type: 'product', id: p.product_id, name: p.name, photo: p.photo_url, badge: '<span class="badge half">半成品</span>',
        sub: '庫存 ' + UI.qty(p.stock_qty) + ' ' + UI.esc(p.unit) + '・' + UI.cost(p.recipe_cost) + '/' + UI.esc(p.unit),
        search: p.name + ' 半成品'
      });
    });
    return items;
  },
  pickComponent: function (excludeProductId) {
    return UI.pick({
      title: '加入用料', placeholder: '搜尋材料或半成品',
      items: App.componentItems(excludeProductId),
      emptyText: '找不到。請先到「材料」頁新增材料'
    });
  }
};
