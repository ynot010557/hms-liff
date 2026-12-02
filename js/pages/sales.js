/** F3 銷售：待售清單 */
App.pages.sales = {
  tab: 'sales', title: '銷售',
  q: '',
  workItem: function (w) {
    var p = App.idx.products[w.product_id];
    return '<a class="item" href="#/sell?w=' + encodeURIComponent(w.work_id) + '">' + UI.thumb(w.name, w.photo_url || (p && p.photo_url)) +
      '<div class="body"><div class="name">' + (w.serial ? '<b>' + UI.esc(w.serial) + '</b> ' : '') + UI.esc(w.name) + (w.work_status === '製作中' ? '<span class="badge">製作中</span>' : '') + '</div>' +
      '<div class="sub">' + UI.esc(w.work_id) + '・剩 ' + UI.qty(w.remaining) + ' ' + UI.esc(p ? p.unit : '個') + '・成本 ' + UI.cost(w.unit_cost) + '</div></div>' +
      '<div class="right"><div class="big">' + UI.money(w.price) + '</div><div class="sub">定價</div></div></a>';
  },
  render: function () {
    var self = this;
    App.header('銷售');
    var d = App.data;
    var m = App.main(
      '<div class="stats" style="grid-template-columns:1fr 1fr">' +
      '<div class="stat"><div class="k">本月營收</div><div class="v">' + UI.money(d.month.revenue) + '</div></div>' +
      '<div class="stat"><div class="k">本月利潤</div><div class="v green">' + UI.money(d.month.profit) + '</div></div></div>' +
      '<div class="section-title">待售作品</div>' +
      '<div class="search">' + ICONS.search + '<input class="input" type="search" placeholder="搜尋作品名稱或編號" value="' + UI.esc(self.q) + '" data-q></div>' +
      '<div data-list></div>' +
      '<a class="btn block mt" href="#/records?t=sale">查看銷售紀錄</a>');
    App.bar('<div class="row"><a class="btn primary" href="#/sell">＋ 記錄銷售</a><a class="btn" href="#/produce">生產</a></div>');
    m.querySelector('[data-q]').addEventListener('input', function (e) { self.q = e.target.value; self.list(m); });
    self.list(m);
  },
  list: function (m) {
    var q = this.q.trim().toLowerCase();
    var rows = App.data.works.filter(function (w) {
      return (w.work_status === '待售' || w.work_status === '製作中') && w.remaining > 0 &&
        (!q || (w.name + ' ' + w.work_id + ' ' + (w.serial || '')).toLowerCase().indexOf(q) >= 0);
    });
    m.querySelector('[data-list]').innerHTML = rows.length ? rows.map(this.workItem).join('')
      : '<div class="empty">' + (q ? '沒有符合的作品' : '目前沒有待售作品。<br>先到「生產」記錄完成的作品。') + '</div>';
  }
};

/** F3 記錄銷售（一次可多件） */
App.pages.sell = {
  tab: 'sales', sub: true,
  state: null,
  render: function (r) {
    var self = this;
    var chs = App.data.channels;
    self.state = { date: UI.today(), channel: chs.length ? chs[0].channel : '', customer: '', shipping: '', note: '', lines: [] };
    if (r.q.w && App.idx.works[r.q.w]) self.addWork(App.idx.works[r.q.w]);
    App.header('記錄銷售', { back: true });
    self.draw();
    if (!self.state.lines.length) self.pickWork();
  },

  forSale: function () {
    var used = {};
    this.state.lines.forEach(function (l) { used[l.work_id] = (used[l.work_id] || 0) + UI.n(l.qty); });
    return App.data.works.filter(function (w) {
      return w.work_status !== '完成' && w.remaining - (used[w.work_id] || 0) > 0;
    });
  },

  addWork: function (w) {
    this.state.lines.push({ work_id: w.work_id, qty: '1', unitPrice: String(w.price || '') });
  },

  pickWork: function () {
    var self = this;
    UI.pick({
      title: '選擇作品', placeholder: '搜尋作品名稱或編號',
      items: self.forSale().map(function (w) {
        var p = App.idx.products[w.product_id];
        return {
          id: w.work_id, name: (w.serial ? w.serial + ' ' : '') + w.name, photo: w.photo_url || (p && p.photo_url),
          sub: UI.esc(w.work_id) + '・剩 ' + UI.qty(w.remaining) + '・成本 ' + UI.cost(w.unit_cost),
          right: '<div class="big">' + UI.money(w.price) + '</div>', search: w.name + ' ' + w.work_id + ' ' + (w.serial || '')
        };
      }),
      emptyText: '沒有待售作品，請先記錄生產'
    }).then(function (it) {
      if (!it) return;
      self.addWork(App.idx.works[it.id]);
      self.drawLines();
    });
  },

  draw: function () {
    var self = this, s = self.state;
    var m = App.main(
      '<div class="section-title" style="margin-top:4px">作品</div><div data-lines></div>' +
      '<button class="btn ghost block" data-add>＋ 再加一件</button>' +
      '<div class="section-title">通路</div>' +
      '<div class="chips" style="flex-wrap:wrap">' + App.data.channels.map(function (c) {
        return '<button class="chip' + (c.channel === s.channel ? ' on' : '') + '" data-ch="' + UI.esc(c.channel) + '">' + UI.esc(c.channel) + '</button>';
      }).join('') + '</div>' +
      '<div class="card">' +
      '<div class="grid2">' + UI.field('日期', '<input class="input" type="date" data-k="date" value="' + UI.esc(s.date) + '">') +
      UI.field('自付運費', '<div class="unit-input"><span class="u">$</span>' + UI.numInput('data-k="shipping" inputmode="numeric" placeholder="0"', s.shipping) + '</div>') + '</div>' +
      UI.field('客人（可空白）', '<input class="input" data-k="customer" list="cust-list" value="' + UI.esc(s.customer) + '" placeholder="輸入名字，新客人會自動建立">' +
        '<datalist id="cust-list">' + App.data.customers.map(function (c) { return '<option>' + UI.esc(c.name); }).join('') + '</datalist>') +
      UI.field('備註', '<input class="input" data-k="note" value="' + UI.esc(s.note) + '">') +
      '</div>' +
      '<div class="section-title">試算</div><div class="card" data-calc></div>'
    );
    m.querySelector('[data-add]').onclick = function () { self.pickWork(); };
    m.querySelectorAll('[data-ch]').forEach(function (b) {
      b.onclick = function () {
        s.channel = b.getAttribute('data-ch');
        m.querySelectorAll('[data-ch]').forEach(function (x) { x.classList.toggle('on', x === b); });
        self.drawCalc();
      };
    });
    m.querySelectorAll('[data-k]').forEach(function (el) {
      el.addEventListener('input', function () { s[el.getAttribute('data-k')] = el.value; self.drawCalc(); });
    });
    self.drawLines();
  },

  drawLines: function () {
    var self = this, s = self.state;
    var el = document.querySelector('[data-lines]');
    el.innerHTML = s.lines.length ? s.lines.map(function (l, i) {
      var w = App.idx.works[l.work_id];
      var p = App.idx.products[w.product_id];
      return '<div class="line" data-i="' + i + '"><div class="head">' + UI.thumb(w.name, w.photo_url || (p && p.photo_url), 'sm') +
        '<div class="body"><div class="name">' + (w.serial ? '<b>' + UI.esc(w.serial) + '</b> ' : '') + UI.esc(w.name) + '</div><div class="sub">' + UI.esc(w.work_id) + '・剩 ' + UI.qty(w.remaining) + '・成本 ' + UI.cost(w.unit_cost) + '</div></div>' +
        '<button class="icon-btn x" data-rm aria-label="移除">' + ICONS.close + '</button></div>' +
        '<div class="grid2 mt">' +
        UI.field('數量', UI.numInput('data-f="qty"', l.qty)) +
        UI.field('單價', '<div class="unit-input"><span class="u">$</span>' + UI.numInput('data-f="unitPrice" inputmode="numeric"', l.unitPrice) + '</div>') +
        '</div><div class="hint right" data-lt>小計 ' + UI.money(UI.n(l.qty) * UI.n(l.unitPrice)) + '</div></div>';
    }).join('') : '<div class="card muted" style="text-align:center">還沒選作品</div>';
    el.querySelectorAll('.line').forEach(function (line) {
      var i = +line.getAttribute('data-i');
      line.querySelector('[data-rm]').onclick = function () { s.lines.splice(i, 1); self.drawLines(); };
      line.querySelectorAll('[data-f]').forEach(function (inp) {
        inp.addEventListener('input', function () {
          s.lines[i][inp.getAttribute('data-f')] = inp.value;
          line.querySelector('[data-lt]').textContent = '小計 ' + UI.money(UI.n(s.lines[i].qty) * UI.n(s.lines[i].unitPrice));
          self.drawCalc();
        });
      });
    });
    self.drawCalc();
  },

  /** 與 GAS SaleService 相同規則：固定手續費與運費記在第一筆 */
  calc: function () {
    var s = this.state;
    var ch = App.data.channels.filter(function (c) { return c.channel === s.channel; })[0] || { fee_rate: 0, fixed_fee: 0 };
    var revenue = 0, cost = 0, fee = 0;
    s.lines.forEach(function (l, i) {
      var w = App.idx.works[l.work_id];
      var price = Math.round(UI.n(l.qty) * UI.n(l.unitPrice));
      revenue += price;
      cost += w && UI.n(w.qty) > 0 ? Math.round(UI.n(w.total_cost) / UI.n(w.qty) * UI.n(l.qty)) : 0;
      fee += Math.round(price * UI.n(ch.fee_rate)) + (i === 0 ? UI.n(ch.fixed_fee) : 0);
    });
    var ship = s.lines.length ? Math.round(UI.n(s.shipping)) : 0;
    return { revenue: revenue, cost: cost, fee: fee, ship: ship, profit: revenue - cost - fee - ship, ch: ch };
  },

  drawCalc: function () {
    var self = this, c = self.calc();
    var el = document.querySelector('[data-calc]');
    if (el) el.innerHTML =
      '<div class="kv"><span class="k">售價合計</span><span class="v">' + UI.money(c.revenue) + '</span></div>' +
      '<div class="kv"><span class="k">作品成本</span><span class="v">−' + UI.money(c.cost) + '</span></div>' +
      '<div class="kv"><span class="k">手續費（' + Math.round(UI.n(c.ch.fee_rate) * 1000) / 10 + '%' + (c.ch.fixed_fee ? ' + ' + UI.money(c.ch.fixed_fee) : '') + '）</span><span class="v">−' + UI.money(c.fee) + '</span></div>' +
      '<div class="kv"><span class="k">自付運費</span><span class="v">−' + UI.money(c.ship) + '</span></div>' +
      '<div class="kv total"><span class="k">利潤</span><span class="v ' + (c.profit < 0 ? 'red' : 'green') + '">' + UI.money(c.profit) + '</span></div>';
    App.bar('<div class="sum"><div><div class="k">' + self.state.lines.length + ' 件・合計</div><div class="v">' + UI.money(c.revenue) + '</div></div>' +
      '<div class="right"><div class="k">利潤</div><div class="v2' + (c.profit < 0 ? ' red' : '') + '">' + UI.money(c.profit) + '</div></div></div>' +
      '<div class="row"><button class="btn primary" data-save' + (self.state.lines.length ? '' : ' disabled') + '>儲存銷售</button></div>');
    var b = document.querySelector('[data-save]');
    if (b) b.onclick = function () { self.save(); };
  },

  save: function () {
    var s = this.state;
    if (!s.channel) { UI.toast('請選擇通路', 'bad'); return; }
    for (var i = 0; i < s.lines.length; i++) {
      if (!(UI.n(s.lines[i].qty) > 0)) { UI.toast('第 ' + (i + 1) + ' 件：請輸入數量', 'bad'); return; }
      if (s.lines[i].unitPrice === '') { UI.toast('第 ' + (i + 1) + ' 件：請輸入單價', 'bad'); return; }
    }
    var cust = s.customer.trim();
    var found = App.data.customers.filter(function (c) { return c.name === cust; })[0];
    App.run('sale.create', {
      date: s.date, channel: s.channel, shipping_cost: s.shipping || 0, note: s.note,
      customer_id: found ? found.customer_id : undefined, customer_name: found ? undefined : cust,
      items: s.lines.map(function (l) {
        return { work_id: l.work_id, qty: l.qty, price: Math.round(UI.n(l.qty) * UI.n(l.unitPrice)) };
      })
    }).then(function (r) {
      UI.toast('已記錄 ' + r.sales.length + ' 件銷售，合計 ' + UI.money(r.total_price) + '，利潤 ' + UI.money(r.total_profit), 'ok');
      location.replace('#/sales');
    });
  }
};
