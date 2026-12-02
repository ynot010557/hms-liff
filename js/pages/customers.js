/** F7 客人 */
App.pages.customers = {
  tab: 'more', title: '客人',
  q: '',
  render: function () {
    var self = this;
    App.header('客人', { back: '#/more' });
    var m = App.main('<div class="search">' + ICONS.search + '<input class="input" type="search" placeholder="搜尋名字、聯絡方式、偏好" value="' + UI.esc(self.q) + '" data-q></div><div data-list></div>');
    App.bar('<div class="row"><a class="btn primary" href="#/customer/new">＋ 新增客人</a></div>');
    m.querySelector('[data-q]').addEventListener('input', function (e) { self.q = e.target.value; self.list(m); });
    self.list(m);
  },
  list: function (m) {
    var q = this.q.trim().toLowerCase();
    var rows = App.data.customers.filter(function (c) {
      return !q || UI.fuzzy([c.name, c.contact, c.preferences, c.channel].join(' ').toLowerCase(), q);
    }).sort(function (a, b) { return UI.n(b.total_spent) - UI.n(a.total_spent) || a.name.localeCompare(b.name, 'zh-Hant'); });
    m.querySelector('[data-list]').innerHTML = !App.data.customers.length
      ? '<div class="empty">還沒有客人。<br>記錄銷售或訂單時輸入名字，會自動建立。</div>'
      : rows.length ? rows.map(function (c) {
        return '<a class="item" href="#/customer/' + encodeURIComponent(c.customer_id) + '">' + UI.thumb(c.name) +
          '<div class="body"><div class="name">' + UI.esc(c.name) + (c.channel ? '<span class="badge">' + UI.esc(c.channel) + '</span>' : '') + '</div>' +
          '<div class="sub">' + UI.esc(c.preferences || c.contact || '—') + '</div></div>' +
          '<div class="right"><div class="big">' + UI.money(c.total_spent) + '</div><div class="sub">' + UI.n(c.total_orders) + ' 次</div></div></a>';
      }).join('') : '<div class="empty">沒有符合的客人</div>';
  }
};

App.pages.customer = {
  tab: 'more', sub: true,
  render: function (r) {
    var isNew = r.arg === 'new' || !r.arg;
    var c = isNew ? { name: '', contact: '', channel: '', preferences: '', line_user_id: '' } : App.idx.customers[r.arg];
    App.header(isNew ? '新增客人' : '客人', { back: '#/customers' });
    if (!c) { App.main('<div class="empty">找不到這位客人，可能已被刪除。</div>'); return; }
    var chOpts = App.data.channels.map(function (x) { return x.channel; });
    if (c.channel && chOpts.indexOf(c.channel) < 0) chOpts.push(c.channel);
    var orders = isNew ? [] : App.data.orders.filter(function (o) { return o.customer_id === c.customer_id; });
    var m = App.main(
      (isNew ? '' : '<div class="stats" style="grid-template-columns:1fr 1fr;margin-bottom:10px">' +
        '<div class="stat"><div class="k">累計消費</div><div class="v">' + UI.money(c.total_spent) + '</div></div>' +
        '<div class="stat"><div class="k">購買次數</div><div class="v">' + UI.n(c.total_orders) + '</div></div></div>') +
      '<div class="card" data-form>' +
      UI.field('名字', UI.text('name', c.name, 'placeholder="林小姐"')) +
      UI.field('聯絡方式', UI.text('contact', c.contact, 'placeholder="電話、IG 帳號、地址…"')) +
      UI.field('來源通路', '<select class="input" name="channel"><option value="">（未填）</option>' + chOpts.map(function (x) {
        return '<option' + (x === c.channel ? ' selected' : '') + '>' + UI.esc(x) + '</option>';
      }).join('') + '</select>') +
      UI.field('偏好備註', '<textarea class="input" name="preferences" placeholder="喜歡大地色、頭圍 56…">' + UI.esc(c.preferences) + '</textarea>') +
      UI.field('LINE user ID（客人用 LINE 詢問時綁定）', UI.text('line_user_id', c.line_user_id, 'placeholder="U 開頭的一串字，可空白"')) +
      '</div>' +
      (isNew ? '' :
        '<div class="section-title">訂單 <a href="#/order/new?c=' + encodeURIComponent(c.customer_id) + '">＋ 新訂單</a></div>' +
        (orders.length ? orders.sort(App.orderSort).map(App.orderItem).join('') : '<div class="card muted">沒有訂單</div>') +
        '<div class="section-title">購買紀錄</div><div data-sales>' + UI.skeleton(2) + '</div>' +
        '<button class="btn danger block mt" data-del>刪除客人</button>')
    );
    App.bar('<div class="row"><button class="btn primary" data-save>儲存</button></div>');

    document.querySelector('[data-save]').onclick = function () {
      var d = UI.formData(m.querySelector('[data-form]'));
      if (!isNew) d.customer_id = c.customer_id;
      App.run('customer.save', d).then(function (x) {
        UI.toast('已儲存 ' + x.name, 'ok');
        App.replace('#/customer/' + encodeURIComponent(x.customer_id));
      });
    };
    if (isNew) return;
    m.querySelector('[data-del]').onclick = function () {
      UI.confirm({ title: '刪除客人', message: '確定刪除「' + c.name + '」？有購買紀錄或訂單的客人不能刪除。', ok: '刪除', danger: true }).then(function (y) {
        if (!y) return;
        App.run('customer.delete', { customer_id: c.customer_id }).then(function () { UI.toast('已刪除', 'ok'); location.replace('#/customers'); });
      });
    };
    Api.call('customer.detail', { customer_id: c.customer_id }).then(function (d) {
      var el = document.querySelector('[data-sales]');
      if (!el) return;
      el.innerHTML = d.sales.length ? d.sales.map(function (s) {
        return '<div class="item" style="cursor:default"><div class="body"><div class="name">' + UI.esc(s.name) + ' × ' + UI.qty(s.qty) + '</div>' +
          '<div class="sub">' + UI.esc(s.date) + '・' + UI.esc(s.channel) + (s.order_id ? '・訂單 ' + UI.esc(s.order_id) : '') + '</div></div>' +
          '<div class="right"><div class="big">' + UI.money(s.price) + '</div></div></div>';
      }).join('') : '<div class="card muted">還沒有購買紀錄</div>';
    }, function (e) {
      var el = document.querySelector('[data-sales]');
      if (el) el.innerHTML = '<div class="err">' + UI.esc(e.message) + '</div>';
    });
  }
};
