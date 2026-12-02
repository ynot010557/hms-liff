/** F10 配方清單 */
App.pages.recipes = {
  tab: 'recipes', title: '配方',
  filter: '全部', q: '',
  render: function () {
    var self = this;
    App.header('配方');
    var m = App.main(
      '<div class="search">' + ICONS.search + '<input class="input" type="search" placeholder="搜尋成品或半成品" value="' + UI.esc(self.q) + '" data-q></div>' +
      '<div class="chips">' + ['全部', '成品', '半成品'].map(function (f) {
        return '<button class="chip' + (f === self.filter ? ' on' : '') + '" data-f="' + f + '">' + f + '</button>';
      }).join('') + '</div><div data-list></div>');
    App.bar('<div class="row"><a class="btn primary" href="#/recipe/new' + (self.filter === '半成品' ? '?type=半成品' : '') + '">＋ 新增配方</a><a class="btn" href="#/produce">生產</a></div>');
    m.querySelector('[data-q]').addEventListener('input', function (e) { self.q = e.target.value; self.list(m); });
    m.querySelectorAll('[data-f]').forEach(function (b) {
      b.onclick = function () { self.filter = b.getAttribute('data-f'); self.render(); };
    });
    self.list(m);
  },
  list: function (m) {
    var self = this;
    var q = self.q.trim().toLowerCase();
    var rows = App.data.products.filter(function (p) {
      return (self.filter === '全部' || p.type === self.filter) &&
        (!q || (p.name + ' ' + p.category).toLowerCase().indexOf(q) >= 0);
    }).sort(function (a, b) { return a.type === b.type ? a.name.localeCompare(b.name, 'zh-Hant') : (a.type === '成品' ? -1 : 1); });
    var el = m.querySelector('[data-list]');
    if (!App.data.products.length) {
      el.innerHTML = '<div class="empty">還沒有配方。<br>先建立常做的作品，之後生產時就能自動扣料、算成本。</div>';
      return;
    }
    el.innerHTML = rows.length ? rows.map(function (p) {
      return '<a class="item" href="#/recipe/' + encodeURIComponent(p.product_id) + '">' + UI.thumb(p.name, p.photo_url) +
        '<div class="body"><div class="name">' + UI.esc(p.name) +
        '<span class="badge' + (p.type === '半成品' ? ' half' : '') + '">' + p.type + '</span></div>' +
        '<div class="sub">' + p.items.length + ' 項用料・庫存 ' + UI.qty(p.stock_qty) + ' ' + UI.esc(p.unit) + '</div></div>' +
        '<div class="right"><div class="big">' + UI.cost(p.recipe_cost) + '</div><div class="sub">配方成本</div></div></a>';
    }).join('') : '<div class="empty">沒有符合的配方</div>';
  }
};

/** F10 配方編輯器 */
App.pages.recipe = {
  tab: 'recipes', sub: true,
  state: null,
  render: function (r) {
    var self = this;
    var isNew = r.arg === 'new' || !r.arg;
    var p = isNew ? null : App.idx.products[r.arg];
    if (!isNew && !p) {
      App.header('配方', { back: '#/recipes' });
      App.main('<div class="empty">找不到這個配方，可能已被刪除。</div>');
      return;
    }
    self.state = p ? JSON.parse(JSON.stringify(p)) : {
      product_id: '', name: '', type: r.q.type === '半成品' ? '半成品' : '成品', category: '', unit: r.q.type === '半成品' ? '片' : '個',
      default_price: '', photo_url: '', note: '', items: []
    };
    App.header(isNew ? '新增配方' : '編輯配方', { back: '#/recipes' });
    self.draw();
  },

  draw: function () {
    var self = this, s = self.state;
    var isNew = !s.product_id;
    var m = App.main(
      '<div class="card">' +
      UI.field('名稱', UI.text('name', s.name, 'placeholder="例如：花朵耳環" data-k="name"')) +
      UI.field('類型', '<div class="seg">' + ['成品', '半成品'].map(function (t) {
        return '<button type="button" data-type="' + t + '" class="' + (s.type === t ? 'on' : '') + '">' + t + '</button>';
      }).join('') + '</div><div class="hint">' + (s.type === '半成品' ? '半成品（例如先勾好的花片）有自己的庫存，可以被其他配方使用。' : '成品是拿來賣的作品。') + '</div>') +
      '<div class="grid2">' +
      UI.field('單位', UI.text('unit', s.unit, 'placeholder="個、對、頂" data-k="unit"')) +
      UI.field('分類', UI.text('category', s.category, 'placeholder="小髮夾、帽子" data-k="category" list="cat-list" autocomplete="off"') +
        '<datalist id="cat-list">' + (App.data.categories || []).map(function (c) { return '<option value="' + UI.esc(c.category) + '">' + UI.esc(c.code); }).join('') + '</datalist>') +
      '</div><div class="hint" data-cathint></div>' +
      (s.type === '成品' ? UI.field('定價（每' + (s.unit || '個') + '）', UI.numInput('data-k="default_price" placeholder="可先空白"', s.default_price || '')) : '') +
      '</div>' +
      '<div class="section-title">用料（做 1 ' + UI.esc(s.unit || '個') + '）</div>' +
      '<div data-items></div>' +
      '<button class="pick-btn" data-add>＋ 加入材料或半成品</button>' +
      '<div class="section-title">其他</div><div class="card">' +
      UI.photoField('product', s.product_id, s.photo_url) +
      UI.field('備註', '<textarea class="input" data-k="note">' + UI.esc(s.note) + '</textarea>') +
      '</div>' +
      (isNew ? '' : '<div class="row" style="display:flex;gap:8px;margin-top:8px">' +
        '<a class="btn" style="flex:1" href="#/produce?p=' + encodeURIComponent(s.product_id) + '">生產這個</a>' +
        '<button class="btn danger" style="flex:1" data-del>刪除配方</button></div>')
    );
    self.drawItems();
    self.catHint();
    UI.bindPhoto(m, function (url) { s.photo_url = url; });
    var purl = m.querySelector('input[name="photo_url"]'); // 模擬模式的照片網址欄位
    if (purl) purl.addEventListener('input', function () { s.photo_url = purl.value; });

    m.querySelectorAll('[data-k]').forEach(function (el) {
      el.addEventListener('input', function () {
        s[el.getAttribute('data-k')] = el.value;
        if (el.getAttribute('data-k') === 'category') self.catHint();
        if (el.getAttribute('data-k') === 'unit') {
          var t = m.querySelector('.section-title');
          if (t) t.textContent = '用料（做 1 ' + (s.unit || '個') + '）';
        }
      });
    });
    m.querySelectorAll('[data-type]').forEach(function (b) {
      b.onclick = function () { s.type = b.getAttribute('data-type'); self.draw(); };
    });
    m.querySelector('[data-add]').onclick = function () {
      App.pickComponent(s.product_id).then(function (it) {
        if (!it) return;
        var ex = s.items.filter(function (x) { return x.component_type === it.type && x.component_id === it.id; })[0];
        if (ex) { UI.toast('這項已在清單中，請直接修改用量'); return; }
        s.items.push({ component_type: it.type, component_id: it.id, qty: 1 });
        self.drawItems();
        var inputs = m.querySelectorAll('[data-items] .qty');
        if (inputs.length) { inputs[inputs.length - 1].focus(); inputs[inputs.length - 1].select(); }
      });
    };
    var del = m.querySelector('[data-del]');
    if (del) del.onclick = function () {
      UI.confirm({ title: '刪除配方', message: '確定刪除「' + s.name + '」？\n已有生產紀錄或被其他配方使用時無法刪除。', ok: '刪除', danger: true })
        .then(function (yes) {
          if (!yes) return;
          App.run('recipe.delete', { product_id: s.product_id }).then(function () {
            UI.toast('已刪除 ' + s.name, 'ok');
            location.replace('#/recipes');
          });
        });
    };
    self.drawBar();
  },

  catHint: function () {
    var el = document.querySelector('[data-cathint]');
    if (!el) return;
    var cat = (this.state.category || '').trim();
    var code = App.codeFor(cat);
    el.innerHTML = !cat ? '設定分類與代號後，生產時會自動編號。' :
      code ? '代號 ' + UI.esc(code) + '，生產時自動編號，例如 ' + UI.esc(App.nextSerial(code, UI.today().slice(0, 4))) :
      '「' + UI.esc(cat) + '」還沒有代號，生產時不會自動編號。<a href="#/settings">到設定新增代號</a>';
  },

  drawItems: function () {
    var self = this, s = self.state;
    var el = document.querySelector('[data-items]');
    if (!s.items.length) {
      el.innerHTML = '<div class="card muted" style="text-align:center">還沒有用料</div>';
    } else {
      el.innerHTML = s.items.map(function (it, i) {
        var info = App.compInfo(it.component_type, it.component_id);
        var unitCost = App.compCost(it.component_type, it.component_id);
        return '<div class="line" data-i="' + i + '"><div class="head">' + UI.thumb(info.name, info.photo, 'sm') +
          '<div class="body"><div class="name">' + UI.esc(info.name) + (info.half ? '<span class="badge half">半成品</span>' : '') + '</div>' +
          '<div class="sub">' + UI.cost(unitCost) + '/' + UI.esc(info.unit) + (info.store ? '・' + UI.esc(info.store) : '') + '</div></div>' +
          '<button class="icon-btn x" data-rm aria-label="移除">' + ICONS.close + '</button></div>' +
          '<div class="calc">' + UI.numInput('data-qty', it.qty, 'qty') +
          '<span class="mul">' + UI.esc(info.unit) + ' × ' + UI.cost(unitCost) + '</span>' +
          '<span class="subtotal" data-sub>' + UI.cost(UI.n(it.qty) * unitCost) + '</span></div></div>';
      }).join('');
    }
    el.querySelectorAll('.line').forEach(function (line) {
      var i = +line.getAttribute('data-i');
      line.querySelector('[data-rm]').onclick = function () { s.items.splice(i, 1); self.drawItems(); };
      line.querySelector('[data-qty]').addEventListener('input', function (e) {
        s.items[i].qty = e.target.value;
        line.querySelector('[data-sub]').textContent = UI.cost(UI.n(e.target.value) * App.compCost(s.items[i].component_type, s.items[i].component_id));
        self.drawBar();
      });
    });
    self.drawBar();
  },

  total: function () {
    return this.state.items.reduce(function (t, it) {
      return t + UI.n(it.qty) * App.compCost(it.component_type, it.component_id);
    }, 0);
  },

  drawBar: function () {
    var self = this, s = self.state;
    var total = self.total();
    var mult = UI.n(App.data.config.price_multiplier) || 2.5;
    App.bar('<div class="sum"><div><div class="k">材料成本／' + UI.esc(s.unit || '個') + '</div><div class="v">' + UI.cost(total) + '</div></div>' +
      (s.type === '成品' ? '<div class="right"><div class="k">建議售價（× ' + mult + '）</div><div class="v2">' + UI.money(total * mult) + '</div></div>' : '') +
      '</div><div class="row"><button class="btn primary" data-save>儲存配方</button></div>');
    document.querySelector('[data-save]').onclick = function () { self.save(); };
  },

  save: function () {
    var s = this.state;
    if (!s.name.trim()) { UI.toast('請輸入名稱', 'bad'); return; }
    var payload = {
      product_id: s.product_id || undefined, name: s.name, type: s.type, category: s.category, unit: s.unit,
      default_price: s.type === '成品' ? s.default_price : 0, photo_url: s.photo_url, note: s.note,
      items: s.items.map(function (it) { return { component_type: it.component_type, component_id: it.component_id, qty: it.qty }; })
    };
    App.run('recipe.save', payload).then(function (p) {
      UI.toast('已儲存「' + p.name + '」，配方成本 ' + UI.cost(p.recipe_cost), 'ok');
      App.replace('#/recipe/' + encodeURIComponent(p.product_id));
    });
  }
};
