/** F2 生產：選配方＋數量＋工時 → 預覽扣料與成本 → 確認 */
App.pages.produce = {
  tab: 'recipes', sub: true,
  state: null,
  render: function (r) {
    var self = this;
    self.state = {
      product_id: '', oneoff: false, name: '', category: '', serial: '', qty: '1', hours: '', date: UI.today(),
      price: '', priceTouched: false, status: '待售', note: '', lines: [], custom: false, order: null,
      photo: '', photo_url: ''
    };
    if (r.q.p && App.idx.products[r.q.p]) self.setProduct(r.q.p);
    if (r.q.o) {
      self.state.order = App.data.orders.filter(function (o) { return o.order_id === r.q.o; })[0] || null;
      if (self.state.order) {
        self.state.name = self.state.order.description;
        if (!self.state.product_id) { self.state.oneoff = true; self.state.custom = true; }
        self.state.price = self.state.order.price ? String(self.state.order.price) : '';
      }
    }
    App.header('生產', { back: true });
    self.draw();
  },

  setProduct: function (pid) {
    var s = this.state;
    s.product_id = pid;
    s.oneoff = false;
    s.custom = false;
    s.priceTouched = false;
    var p = App.idx.products[pid];
    s.price = p && p.default_price ? String(p.default_price) : '';
    this.genLines();
  },

  genLines: function () {
    var s = this.state;
    var p = App.idx.products[s.product_id];
    var q = UI.n(s.qty);
    s.lines = p ? p.items.map(function (it) {
      return { component_type: it.component_type, component_id: it.component_id, qty: String(Math.round(it.qty * q * 10000) / 10000) };
    }) : [];
  },

  product: function () {
    return this.state.product_id ? App.idx.products[this.state.product_id] : null;
  },

  draw: function () {
    var self = this, s = self.state;
    var p = self.product();
    var isHalf = p && p.type === '半成品';
    var unit = p ? p.unit : '個';
    var target;
    if (p) {
      target = '<div class="item" data-pick>' + UI.thumb(p.name, p.photo_url) + '<div class="body"><div class="name">' + UI.esc(p.name) +
        '<span class="badge' + (isHalf ? ' half' : '') + '">' + p.type + '</span></div><div class="sub">庫存 ' + UI.qty(p.stock_qty) + ' ' + UI.esc(p.unit) + '・點此更換</div></div>' + ICONS.chev + '</div>';
    } else if (s.oneoff) {
      target = '<div class="card">' + UI.field('一次性作品名稱', '<input class="input" data-k="name" value="' + UI.esc(s.name) + '" placeholder="例如：客製杯墊">') +
        '<button class="btn sm" data-pick>改用配方</button></div>';
    } else {
      target = '<button class="pick-btn" data-pick>選擇配方</button>' +
        '<div class="hint" style="text-align:center">沒有配方？<a href="javascript:void 0" data-oneoff>做一次性作品，自己輸入用料</a></div>';
    }

    var m = App.main(
      (s.order ? '<div class="mock-banner" style="margin-bottom:0">為訂單 <b>' + UI.esc(s.order.order_id) + '</b> ' + UI.esc(s.order.customer_name) + '・' +
        UI.esc(s.order.description) + ' 製作，完成後自動綁定訂單。</div>' : '') +
      '<div class="section-title" style="margin-top:4px">做什麼</div>' + target +
      (p || s.oneoff ? '<div class="card mt"><div class="grid2">' +
        UI.field('數量', '<div class="unit-input">' + UI.numInput('data-k="qty"', s.qty) + '<span class="u">' + UI.esc(unit) + '</span></div>') +
        UI.field('工時', '<div class="unit-input">' + UI.numInput('data-k="hours" placeholder="0"', s.hours) + '<span class="u">小時</span></div>') +
        '</div>' +
        UI.field('完成日期', '<input class="input" type="date" data-k="date" value="' + UI.esc(s.date) + '">') +
        (s.oneoff ? UI.field('分類', '<select class="input" data-k="category"><option value="">（不分類）</option>' +
          (App.data.categories || []).filter(function (c) { return c.code; }).map(function (c) {
            return '<option value="' + UI.esc(c.category) + '"' + (c.category === s.category ? ' selected' : '') + '>' + UI.esc(c.category) + '（' + UI.esc(c.code) + '）</option>';
          }).join('') + '</select>') : '') +
        UI.field('編號', '<input class="input" data-k="serial" value="' + UI.esc(s.serial) + '" autocomplete="off" style="text-transform:uppercase">' +
          '<div class="hint" data-serialhint></div>') +
        '</div>' +
        '<div class="section-title"><span>用料（會從庫存扣除）</span>' +
        (s.custom && p ? '<a href="javascript:void 0" data-reset>依配方重算</a>' : '') + '</div>' +
        '<div data-lines></div><button class="btn ghost block" data-addline>＋ 加入用料</button>' +
        '<div class="section-title">成本</div><div class="card" data-cost></div>' +
        (isHalf ? '<div class="hint">半成品完成後會加入庫存，供其他配方使用。</div>' :
          '<div class="card">' + UI.field('定價（每' + UI.esc(unit) + '）', '<div class="unit-input"><span class="u">$</span>' + UI.numInput('data-k="price" inputmode="numeric"', s.price) + '</div><div class="hint" data-sugg></div>') +
          UI.field('狀態', '<div class="seg">' + ['待售', '製作中'].map(function (t) {
            return '<button type="button" data-status="' + t + '" class="' + (s.status === t ? 'on' : '') + '">' + t + '</button>';
          }).join('') + '</div>') + '</div>') +
        '<div class="card">' + UI.field('備註', '<textarea class="input" data-k="note">' + UI.esc(s.note) + '</textarea>') + self.photoHtml() + '</div>'
        : '')
    );

    m.querySelectorAll('[data-pick]').forEach(function (b) { b.onclick = function () { self.pickProduct(); }; });
    var oo = m.querySelector('[data-oneoff]');
    if (oo) oo.onclick = function () { s.oneoff = true; s.product_id = ''; s.lines = []; s.custom = true; self.draw(); };
    var reset = m.querySelector('[data-reset]');
    if (reset) reset.onclick = function () { s.custom = false; self.genLines(); self.draw(); };
    m.querySelectorAll('[data-status]').forEach(function (b) {
      b.onclick = function () {
        s.status = b.getAttribute('data-status');
        m.querySelectorAll('[data-status]').forEach(function (x) { x.classList.toggle('on', x === b); });
      };
    });
    m.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k');
      el.addEventListener('input', function () {
        s[k] = el.value;
        if (k === 'price') s.priceTouched = true;
        if (k === 'qty' && !s.custom && p) { self.genLines(); self.drawLines(); }
        if (k === 'qty' || k === 'hours') self.drawCost();
        if (k === 'name') self.drawBar();
        if (k === 'date' || k === 'category' || k === 'serial') self.serialHint();
      });
      if (el.tagName === 'SELECT') el.addEventListener('change', function () { s[k] = el.value; self.serialHint(); });
    });
    self.serialHint();
    self.bindPhoto(m);
    var add = m.querySelector('[data-addline]');
    if (add) add.onclick = function () {
      App.pickComponent(s.product_id).then(function (it) {
        if (!it) return;
        var ex = s.lines.filter(function (l) { return l.component_type === it.type && l.component_id === it.id; })[0];
        if (ex) { UI.toast('這項已在清單中，請直接修改用量'); return; }
        s.lines.push({ component_type: it.type, component_id: it.id, qty: '1' });
        s.custom = true;
        self.draw();
      });
    };
    if (p || s.oneoff) self.drawLines();
    self.drawBar();
  },

  /** 自動編號（空白時使用）；沒有代號時回傳空字串 */
  autoSerial: function () {
    var s = this.state, p = this.product();
    var code = App.codeFor(p ? p.category : s.category);
    var year = (s.date || UI.today()).slice(0, 4);
    return code && /^\d{4}$/.test(year) ? App.nextSerial(code, year) : '';
  },

  serialHint: function () {
    var s = this.state, p = this.product();
    var input = document.querySelector('[data-k="serial"]');
    var hint = document.querySelector('[data-serialhint]');
    if (!input || !hint) return;
    var auto = this.autoSerial();
    input.placeholder = auto || '可自行輸入，例如 SHC-2026001';
    if (s.serial.trim()) {
      hint.textContent = '使用自訂編號。清空就改回自動編號' + (auto ? ' ' + auto : '') + '。';
    } else if (auto) {
      hint.textContent = '空白時自動編號 ' + auto + '，也可以自己改。';
    } else {
      var cat = p ? p.category : s.category;
      hint.innerHTML = (cat ? '「' + UI.esc(cat) + '」還沒有代號' : (p ? '這個配方沒有分類' : '沒有選分類')) +
        '，不會自動編號。<a href="#/settings">設定類別代號</a>';
    }
  },

  pickProduct: function () {
    var self = this;
    var items = App.data.products.slice().sort(function (a, b) {
      return a.type === b.type ? 0 : (a.type === '成品' ? -1 : 1);
    }).map(function (p) {
      return {
        id: p.product_id, name: p.name, photo: p.photo_url,
        badge: '<span class="badge' + (p.type === '半成品' ? ' half' : '') + '">' + p.type + '</span>',
        sub: p.items.length + ' 項用料・配方成本 ' + UI.cost(p.recipe_cost),
        search: p.name + ' ' + p.category + ' ' + p.type
      };
    });
    UI.pick({ title: '選擇配方', items: items, emptyText: '找不到配方，請先到「配方」頁建立' }).then(function (it) {
      if (!it) return;
      self.setProduct(it.id);
      self.draw();
    });
  },

  drawLines: function () {
    var self = this, s = self.state;
    var el = document.querySelector('[data-lines]');
    if (!el) return;
    if (!s.lines.length) {
      el.innerHTML = '<div class="card muted" style="text-align:center">沒有用料' + (self.product() ? '（配方是空的）' : '') + '</div>';
    } else {
      el.innerHTML = s.lines.map(function (l, i) {
        var info = App.compInfo(l.component_type, l.component_id);
        var uc = App.compCost(l.component_type, l.component_id, true);
        var after = info.stock - UI.n(l.qty);
        return '<div class="line' + (after < 0 ? ' short' : '') + '" data-i="' + i + '"><div class="head">' + UI.thumb(info.name, info.photo, 'sm') +
          '<div class="body"><div class="name">' + UI.esc(info.name) + (info.half ? '<span class="badge half">半成品</span>' : '') + '</div></div>' +
          '<button class="icon-btn x" data-rm aria-label="移除">' + ICONS.close + '</button></div>' +
          '<div class="calc">' + UI.numInput('data-qty', l.qty, 'qty') +
          '<span class="mul">' + UI.esc(info.unit) + ' × ' + UI.cost(uc) + '</span><span class="subtotal" data-sub>' + UI.cost(UI.n(l.qty) * uc) + '</span></div>' +
          '<div class="stockinfo" data-stock>' + self.stockText(info, l) + '</div></div>';
      }).join('');
    }
    el.querySelectorAll('.line').forEach(function (line) {
      var i = +line.getAttribute('data-i');
      line.querySelector('[data-rm]').onclick = function () { s.lines.splice(i, 1); s.custom = true; self.draw(); };
      line.querySelector('[data-qty]').addEventListener('input', function (e) {
        var l = s.lines[i];
        l.qty = e.target.value;
        var wasCustom = s.custom;
        s.custom = true;
        var info = App.compInfo(l.component_type, l.component_id);
        line.querySelector('[data-sub]').textContent = UI.cost(UI.n(l.qty) * App.compCost(l.component_type, l.component_id, true));
        line.querySelector('[data-stock]').textContent = self.stockText(info, l);
        line.classList.toggle('short', info.stock - UI.n(l.qty) < 0);
        self.drawCost();
        if (!wasCustom && self.product()) {
          var t = document.querySelectorAll('.section-title')[1];
          if (t && !t.querySelector('[data-reset]')) {
            var a = document.createElement('a');
            a.href = 'javascript:void 0';
            a.textContent = '依配方重算';
            a.onclick = function () { s.custom = false; self.genLines(); self.draw(); };
            a.setAttribute('data-reset', '');
            t.appendChild(a);
          }
        }
      });
    });
    self.drawCost();
  },

  stockText: function (info, l) {
    var after = info.stock - UI.n(l.qty);
    return '庫存 ' + UI.qty(info.stock) + ' → ' + UI.qty(after) + ' ' + info.unit + (after < 0 ? '（不足）' : '');
  },

  /** 產品照片：先在手機上縮小、預覽，確認生產後才上傳（模擬模式改填網址） */
  photoHtml: function () {
    var s = this.state;
    if (Api.mode === 'mock') {
      return UI.field('產品照片網址', '<input class="input" data-k="photo_url" value="' + UI.esc(s.photo_url) + '" placeholder="https://…">');
    }
    return UI.field('產品照片', '<div class="photo-row"><div class="photo-prev" data-pphoto-prev>' +
      (s.photo ? '<img src="' + s.photo + '" alt="">' : '<span class="muted">尚無照片</span>') + '</div>' +
      '<label class="btn sm"><input type="file" accept="image/*" data-pphoto hidden><span data-pphoto-label>' + (s.photo ? '換一張' : '選擇照片') + '</span></label>' +
      '<button type="button" class="btn sm ghost" data-pphoto-del' + (s.photo ? '' : ' hidden') + '>移除</button></div>' +
      '<div class="hint">按「確認完成生產」後會一起上傳</div>');
  },

  bindPhoto: function (m) {
    var s = this.state;
    var inp = m.querySelector('[data-pphoto]');
    if (!inp) return;
    var prev = m.querySelector('[data-pphoto-prev]');
    var label = m.querySelector('[data-pphoto-label]');
    var del = m.querySelector('[data-pphoto-del]');
    function show() {
      prev.innerHTML = s.photo ? '<img src="' + s.photo + '" alt="">' : '<span class="muted">尚無照片</span>';
      label.textContent = s.photo ? '換一張' : '選擇照片';
      del.hidden = !s.photo;
    }
    inp.addEventListener('change', function () {
      var file = inp.files && inp.files[0];
      inp.value = '';
      if (!file) return;
      UI.shrinkImage(file, 1280, 0.85).then(function (dataUrl) {
        s.photo = dataUrl;
        show();
      }, function () { UI.toast('這張照片無法讀取，請換一張', 'bad'); });
    });
    del.onclick = function () { s.photo = ''; show(); };
  },

  calc: function () {
    var s = this.state;
    var cfg = App.data.config;
    var mat = Math.round(s.lines.reduce(function (t, l) {
      return t + UI.n(l.qty) * App.compCost(l.component_type, l.component_id, true);
    }, 0));
    var labor = Math.round(UI.n(s.hours) * UI.n(cfg.hourly_wage));
    var total = mat + labor;
    var q = UI.n(s.qty);
    var unit = q > 0 ? total / q : 0;
    return { mat: mat, labor: labor, total: total, unit: unit, sugg: Math.round(unit * (UI.n(cfg.price_multiplier) || 2.5)) };
  },

  drawCost: function () {
    var s = this.state, c = this.calc();
    var p = this.product();
    var unit = p ? p.unit : '個';
    var el = document.querySelector('[data-cost]');
    if (!el) return;
    el.innerHTML =
      '<div class="kv"><span class="k">材料成本</span><span class="v">' + UI.money(c.mat) + '</span></div>' +
      '<div class="kv"><span class="k">工時成本（' + UI.qty(s.hours || 0) + ' 小時 × ' + UI.money(App.data.config.hourly_wage) + '）</span><span class="v">' + UI.money(c.labor) + '</span></div>' +
      '<div class="kv total"><span class="k">總成本</span><span class="v">' + UI.money(c.total) + '</span></div>' +
      '<div class="kv"><span class="k">每' + UI.esc(unit) + '成本</span><span class="v">' + UI.cost(c.unit) + '</span></div>';
    var sugg = document.querySelector('[data-sugg]');
    if (sugg) sugg.innerHTML = '建議售價 ' + UI.money(c.sugg) + '（成本 × ' + (UI.n(App.data.config.price_multiplier) || 2.5) + '）' +
      ' <a href="javascript:void 0" data-usesugg>套用</a>' + (s.price === '' ? '・空白時使用建議售價' : '');
    var use = document.querySelector('[data-usesugg]');
    if (use) use.onclick = function () {
      s.price = String(c.sugg);
      s.priceTouched = true;
      document.querySelector('[data-k="price"]').value = s.price;
    };
    this.drawBar();
  },

  drawBar: function () {
    var self = this, s = self.state;
    var ready = (self.product() || (s.oneoff && s.name.trim()));
    if (!self.product() && !s.oneoff) { App.bar(''); return; }
    var c = self.calc();
    App.bar('<div class="sum"><div><div class="k">總成本</div><div class="v">' + UI.money(c.total) + '</div></div>' +
      '<div class="right"><div class="k">每' + UI.esc(self.product() ? self.product().unit : '個') + '</div><div class="v2">' + UI.cost(c.unit) + '</div></div></div>' +
      '<div class="row"><button class="btn primary" data-save' + (ready ? '' : ' disabled') + '>確認完成生產</button></div>');
    var b = document.querySelector('[data-save]');
    if (b) b.onclick = function () { self.confirm(); };
  },

  confirm: function () {
    var self = this, s = self.state;
    var p = self.product();
    if (!(UI.n(s.qty) > 0)) { UI.toast('請輸入數量', 'bad'); return; }
    var c = self.calc();
    var name = p ? p.name : s.name.trim();
    var unit = p ? p.unit : '個';
    var short = s.lines.filter(function (l) {
      return App.compInfo(l.component_type, l.component_id).stock - UI.n(l.qty) < 0;
    });
    var isHalf = p && p.type === '半成品';
    var price = s.price === '' ? (isHalf ? 0 : c.sugg) : UI.n(s.price);
    var serial = s.serial.trim().toUpperCase() || self.autoSerial();
    var html = '<b>' + (serial ? UI.esc(serial) + ' ' : '') + UI.esc(name) + ' × ' + UI.qty(s.qty) + ' ' + UI.esc(unit) + '</b><br>' +
      '扣料：' + (s.lines.filter(function (l) { return UI.n(l.qty) > 0; }).map(function (l) {
        var info = App.compInfo(l.component_type, l.component_id);
        return UI.esc(info.name) + ' ' + UI.qty(l.qty) + ' ' + UI.esc(info.unit);
      }).join('、') || '無') + '<br>' +
      '總成本 ' + UI.money(c.total) + '，每' + UI.esc(unit) + ' ' + UI.cost(c.unit) +
      (isHalf ? '' : '<br>定價 ' + UI.money(price) + '，狀態：' + s.status) +
      (s.photo || s.photo_url ? '<br>照片：已選擇，會一起上傳' : '') +
      (!isHalf && price < c.unit ? '<div class="warn mt">定價低於每' + UI.esc(unit) + '成本 ' + UI.cost(c.unit) + '，賣出會虧本。</div>' : '') +
      (short.length ? '<div class="err mt">庫存不足：' + short.map(function (l) { return UI.esc(App.compInfo(l.component_type, l.component_id).name); }).join('、') +
        '<br>仍可儲存，庫存會變成負數，請記得補登進貨。</div>' : '');
    UI.confirm({ title: '確認生產', html: html, ok: '確認' }).then(function (yes) {
      if (!yes) return;
      App.run('work.create', {
        product_id: s.product_id || undefined, name: p ? undefined : s.name.trim(),
        serial: s.serial.trim() || undefined, category: p ? undefined : (s.category || undefined),
        qty: s.qty, hours: s.hours || 0, finished_date: s.date, note: s.note,
        price: isHalf ? 0 : price, work_status: s.status, order_id: s.order && !isHalf ? s.order.order_id : undefined,
        photo_url: Api.mode === 'mock' ? (s.photo_url.trim() || undefined) : undefined,
        items: s.lines.filter(function (l) { return UI.n(l.qty) > 0; }).map(function (l) {
          return { component_type: l.component_type, component_id: l.component_id, qty: l.qty };
        })
      }).then(function (w) {
        var msg = (w.serial || w.work_id) + ' ' + w.name + ' × ' + UI.qty(w.qty) + ' 完成，每' + unit + '成本 ' + UI.cost(w.unit_cost);
        var next = s.order && !isHalf ? '#/order/' + encodeURIComponent(s.order.order_id) : (isHalf ? '#/recipes' : '#/sales');
        if (!s.photo || Api.mode === 'mock') {
          UI.toast(msg, 'ok');
          location.replace(next);
          return;
        }
        // 生產已存好，再上傳照片；照片失敗不影響生產紀錄
        UI.busy(true);
        Api.call('photo.upload', { kind: 'work', id: w.work_id, data: s.photo, mime: 'image/jpeg' }).then(function () {
          UI.busy(false);
          UI.toast(msg + '，照片已上傳', 'ok');
          location.replace(next);
        }, function (e) {
          UI.busy(false);
          UI.toast('生產已儲存，但照片上傳失敗：' + e.message + '。請到「紀錄」補傳', 'bad');
          location.replace(next);
        });
      });
    });
  }
};
