/** F6 客製訂單 */
var ORDER_FLOW = ['詢價中', '已收訂金', '製作中', '已完成', '已寄出', '已交付'];
var ORDER_DUE_UI = ['詢價中', '已收訂金', '製作中', '已完成'];

App.orderDueBadge = function (o) {
  if (ORDER_DUE_UI.indexOf(o.order_status) < 0 || o.days_left === null || o.days_left === undefined) return '';
  if (o.days_left < 0) return '<span class="badge red">逾期 ' + (-o.days_left) + ' 天</span>';
  if (o.days_left === 0) return '<span class="badge red">今天交件</span>';
  if (o.days_left <= 3) return '<span class="badge half">' + o.days_left + ' 天後交件</span>';
  return '';
};

App.orderItem = function (o) {
  return '<a class="item" href="#/order/' + encodeURIComponent(o.order_id) + '">' +
    '<div class="body"><div class="name">' + UI.esc(o.customer_name || '（未填客人）') + '・' + UI.esc(o.description) + '</div>' +
    '<div class="sub">' + UI.esc(o.order_id) + '・' + UI.esc(o.order_status) +
    (o.due_date ? '・' + UI.esc(o.due_date.slice(5).replace('-', '/')) + ' 交件' : '') + ' ' + App.orderDueBadge(o) + '</div></div>' +
    '<div class="right"><div class="big">' + UI.money(o.price) + '</div>' +
    (UI.n(o.deposit) ? '<div class="sub">訂金 ' + UI.money(o.deposit) + '</div>' : '') + '</div></a>';
};

App.pages.orders = {
  tab: 'more', title: '訂單',
  filter: '進行中',
  render: function () {
    var self = this;
    App.header('訂單', { back: '#/more' });
    var all = App.data.orders;
    var groups = {
      '進行中': function (o) { return ORDER_FLOW.indexOf(o.order_status) >= 0; },
      '已結案': function (o) { return o.order_status === '已結案'; },
      '已取消': function (o) { return o.order_status === '已取消'; }
    };
    var rows = all.filter(groups[self.filter]);
    var html = '<div class="chips">' + Object.keys(groups).map(function (f) {
      var n = all.filter(groups[f]).length;
      return '<button class="chip' + (f === self.filter ? ' on' : '') + '" data-f="' + f + '">' + f + (n ? '（' + n + '）' : '') + '</button>';
    }).join('') + '</div>';
    if (!rows.length) {
      html += '<div class="empty">' + (self.filter === '進行中' ? '目前沒有進行中的訂單' : '沒有訂單') + '</div>';
    } else if (self.filter === '進行中') {
      ORDER_FLOW.forEach(function (st) {
        var g = rows.filter(function (o) { return o.order_status === st; }).sort(App.orderSort);
        if (!g.length) return;
        html += '<div class="section-title">' + st + '（' + g.length + '）</div>' + g.map(App.orderItem).join('');
      });
    } else {
      html += rows.sort(function (a, b) { return String(b.updated_at).localeCompare(String(a.updated_at)); }).map(App.orderItem).join('');
      html += '<div class="hint">已結案、已取消的訂單只顯示最近 60 天。</div>';
    }
    App.main(html);
    App.bar('<div class="row"><a class="btn primary" href="#/order/new">＋ 新增訂單</a></div>');
    document.querySelectorAll('[data-f]').forEach(function (b) {
      b.onclick = function () { self.filter = b.getAttribute('data-f'); self.render(); };
    });
  }
};

/** 交件日近的排前面，沒填交件日的排最後 */
App.orderSort = function (a, b) {
  var x = a.due_date || '9999', y = b.due_date || '9999';
  return x.localeCompare(y) || String(a.order_id).localeCompare(String(b.order_id));
};

/** 訂單明細 / 新增 */
App.pages.order = {
  tab: 'more', sub: true,
  render: function (r) {
    var self = this;
    var isNew = r.arg === 'new' || !r.arg;
    var o = isNew ? null : App.data.orders.filter(function (x) { return x.order_id === r.arg; })[0];
    App.header(isNew ? '新增訂單' : '訂單 ' + r.arg, { back: '#/orders' });
    if (!isNew && !o) { App.main('<div class="empty">找不到這張訂單（可能已刪除，或結案超過 60 天）。</div>'); return; }
    var pre = isNew && r.q.c ? App.idx.customers[r.q.c] : null;
    var f = o || { customer_name: pre ? pre.name : '', description: '', price: '', deposit: '', due_date: '', note: '', order_status: '' };
    var closed = o && (o.order_status === '已結案' || o.order_status === '已取消');

    var html = '';
    if (o) {
      html += '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
        '<div><span class="badge pri" style="margin:0">' + UI.esc(o.order_status) + '</span> ' + App.orderDueBadge(o) + '</div>' +
        (o.customer_id ? '<a href="#/customer/' + encodeURIComponent(o.customer_id) + '">' + UI.esc(o.customer_name) + ' ›</a>' : '') + '</div>' +
        '<div class="stats mt" style="grid-template-columns:repeat(3,1fr)">' +
        '<div class="stat"><div class="k">金額</div><div class="v">' + UI.money(o.price) + '</div></div>' +
        '<div class="stat"><div class="k">已收訂金</div><div class="v">' + UI.money(o.deposit) + '</div></div>' +
        '<div class="stat"><div class="k">尾款</div><div class="v">' + (o.order_status === '已結案' ? '已結清' : UI.money(o.balance)) + '</div></div></div></div>';
      if (!closed) {
        html += '<div class="section-title">狀態（點選切換）</div><div class="chips" style="flex-wrap:wrap">' + ORDER_FLOW.map(function (s) {
          return '<button class="chip' + (s === o.order_status ? ' on' : '') + '" data-st="' + s + '">' + s + '</button>';
        }).join('') + '</div>';
      }
      html += '<div class="section-title">作品</div>' + self.workBlock(o, closed);
    }
    html += '<div class="section-title">' + (o ? '訂單內容' : '') + '</div><div class="card" data-form>' +
      UI.field('客人', '<input class="input" name="customer_name" list="cust-list3" value="' + UI.esc(f.customer_name) + '" placeholder="輸入名字，新客人會自動建立"' + (closed ? ' disabled' : '') + '>' +
        '<datalist id="cust-list3">' + App.data.customers.map(function (c) { return '<option>' + UI.esc(c.name); }).join('') + '</datalist>') +
      UI.field('需求描述', '<textarea class="input" name="description" placeholder="例如：粉色圍巾 1 條，長 150 公分"' + (closed ? ' disabled' : '') + '>' + UI.esc(f.description) + '</textarea>') +
      '<div class="grid2">' +
      UI.field('訂單金額', '<div class="unit-input"><span class="u">$</span>' + UI.numInput('name="price" inputmode="numeric"' + (closed ? ' disabled' : ''), f.price) + '</div>') +
      UI.field('已收訂金', '<div class="unit-input"><span class="u">$</span>' + UI.numInput('name="deposit" inputmode="numeric"' + (closed ? ' disabled' : ''), f.deposit) + '</div>') +
      '</div>' +
      UI.field('交件日', '<input class="input" type="date" name="due_date" value="' + UI.esc(f.due_date) + '"' + (closed ? ' disabled' : '') + '>') +
      UI.field('備註', '<textarea class="input" name="note"' + (closed ? ' disabled' : '') + '>' + UI.esc(f.note) + '</textarea>') +
      '</div>';
    if (o && !closed) {
      html += '<div style="display:flex;gap:8px;margin-top:8px"><button class="btn danger" style="flex:1" data-cancel>取消訂單</button>' +
        '<button class="btn danger" style="flex:1" data-del>刪除</button></div>';
    } else if (o && o.order_status === '已取消') {
      html += '<button class="btn danger block mt" data-del>刪除</button>';
    } else if (o && o.order_status === '已結案') {
      html += '<div class="hint">已結案，已自動產生銷售紀錄。要修改請到「紀錄」刪除該筆銷售，訂單會退回「已交付」。</div>';
    }
    var m = App.main(html);

    if (closed) App.bar('');
    else if (isNew) App.bar('<div class="row"><button class="btn primary" data-save>建立訂單</button></div>');
    else App.bar('<div class="row"><button class="btn" data-save>儲存修改</button>' +
      '<button class="btn primary" data-close' + (o.work_id ? '' : ' disabled') + '>結案</button></div>' +
      (o.work_id ? '' : '<div class="hint" style="text-align:center;margin-bottom:0">綁定作品後才能結案</div>'));

    var save = document.querySelector('[data-save]');
    if (save) save.onclick = function () {
      var d = UI.formData(m.querySelector('[data-form]'));
      if (!d.customer_name) { UI.toast('請輸入客人', 'bad'); return; }
      if (!d.description) { UI.toast('請輸入需求描述', 'bad'); return; }
      var c = App.data.customers.filter(function (x) { return x.name === d.customer_name; })[0];
      var payload = {
        order_id: o ? o.order_id : undefined, customer_id: c ? c.customer_id : undefined, customer_name: c ? undefined : d.customer_name,
        description: d.description, price: d.price || 0, deposit: d.deposit || 0, due_date: d.due_date, note: d.note
      };
      App.run('order.save', payload).then(function (x) {
        UI.toast((o ? '已更新 ' : '已建立 ') + x.order_id + '｜' + x.customer_name + '｜' + x.description + '｜' + UI.money(x.price) +
          (x.deposit ? '（已收 ' + UI.money(x.deposit) + '）' : '') + (x.due_date ? '｜' + x.due_date.slice(5).replace('-', '/') + ' 交件' : ''), 'ok');
        App.replace('#/order/' + encodeURIComponent(x.order_id));
      });
    };
    m.querySelectorAll('[data-st]').forEach(function (b) {
      b.onclick = function () {
        var st = b.getAttribute('data-st');
        if (st === o.order_status) return;
        App.run('order.status', { order_id: o.order_id, status: st }).then(function () {
          UI.toast(o.order_id + ' 改為「' + st + '」', 'ok');
          App.render();
        });
      };
    });
    var closeBtn = document.querySelector('[data-close]');
    if (closeBtn) closeBtn.onclick = function () { self.closeOrder(o); };
    var cancel = m.querySelector('[data-cancel]');
    if (cancel) cancel.onclick = function () {
      UI.confirm({ title: '取消訂單', message: '確定取消 ' + o.order_id + '？已綁定的作品會解除綁定、回到待售。', ok: '取消訂單', danger: true }).then(function (y) {
        if (!y) return;
        App.run('order.cancel', { order_id: o.order_id }).then(function () { UI.toast('已取消 ' + o.order_id, 'ok'); App.render(); });
      });
    };
    var del = m.querySelector('[data-del]');
    if (del) del.onclick = function () {
      UI.confirm({ title: '刪除訂單', message: '確定刪除 ' + o.order_id + '？', ok: '刪除', danger: true }).then(function (y) {
        if (!y) return;
        App.run('order.delete', { order_id: o.order_id }).then(function () { UI.toast('已刪除 ' + o.order_id, 'ok'); location.replace('#/orders'); });
      });
    };
    var pick = m.querySelector('[data-pickwork]');
    if (pick) pick.onclick = function () { self.pickWork(o); };
    var unbind = m.querySelector('[data-unbind]');
    if (unbind) unbind.onclick = function () {
      App.run('order.bind', { order_id: o.order_id, work_id: '' }).then(function () { UI.toast('已解除綁定', 'ok'); App.render(); });
    };
  },

  workBlock: function (o, closed) {
    var w = o.work_id ? App.idx.works[o.work_id] : null;
    if (o.work_id) {
      var name = w ? (w.serial ? w.serial + ' ' : '') + w.name : o.work_id;
      return '<div class="item" style="cursor:default">' + UI.thumb(name, w && w.photo_url) + '<div class="body"><div class="name">' + UI.esc(name) + '</div>' +
        '<div class="sub">' + UI.esc(o.work_id) + (w ? '・成本 ' + UI.cost(w.unit_cost) + '・' + UI.esc(w.work_status) : '') + '</div></div>' +
        (closed ? '' : '<button class="btn sm" data-unbind>解除</button>') + '</div>';
    }
    if (closed) return '<div class="card muted">未綁定作品</div>';
    return '<div class="card"><div class="hint" style="margin-top:0">做好後綁定作品，才能結案並自動產生銷售。</div>' +
      '<div style="display:flex;gap:8px"><a class="btn primary" style="flex:1" href="#/produce?o=' + encodeURIComponent(o.order_id) + '">生產這件</a>' +
      '<button class="btn" style="flex:1" data-pickwork>選現有作品</button></div></div>';
  },

  pickWork: function (o) {
    var bound = {};
    App.data.orders.forEach(function (x) {
      if (x.work_id && ORDER_FLOW.indexOf(x.order_status) >= 0) bound[x.work_id] = x.order_id;
    });
    UI.pick({
      title: '選擇作品',
      items: App.data.works.filter(function (w) { return w.work_status !== '完成' && w.remaining > 0 && !bound[w.work_id]; }).map(function (w) {
        return { id: w.work_id, name: (w.serial ? w.serial + ' ' : '') + w.name, photo: w.photo_url, sub: UI.esc(w.work_id) + '・剩 ' + UI.qty(w.remaining) + '・成本 ' + UI.cost(w.unit_cost), search: w.name + ' ' + w.work_id + ' ' + (w.serial || '') };
      }),
      emptyText: '沒有可綁定的作品'
    }).then(function (it) {
      if (!it) return;
      App.run('order.bind', { order_id: o.order_id, work_id: it.id }).then(function () { UI.toast('已綁定 ' + it.id, 'ok'); App.render(); });
    });
  },

  closeOrder: function (o) {
    var c = App.idx.customers[o.customer_id];
    var ch = c && c.channel && App.data.channels.some(function (x) { return x.channel === c.channel; }) ? c.channel : (App.data.channels[0] || {}).channel;
    var sh = UI.sheet({
      title: '結案 ' + o.order_id,
      body: '<div class="card">將自動產生一筆銷售：<b>' + UI.esc(o.description) + '</b>，售價 <b>' + UI.money(o.price) + '</b>（含已收訂金 ' + UI.money(o.deposit) + '）。</div>' +
        '<div class="card"><label class="hint" style="display:block;margin:0 0 6px">通路</label><div class="chips" style="flex-wrap:wrap" data-chs>' +
        App.data.channels.map(function (x) { return '<button class="chip' + (x.channel === ch ? ' on' : '') + '" data-ch="' + UI.esc(x.channel) + '">' + UI.esc(x.channel) + '</button>'; }).join('') +
        '</div><div class="grid2">' + UI.field('日期', '<input class="input" type="date" name="date" value="' + UI.today() + '">') +
        UI.field('自付運費', UI.numInput('name="shipping_cost" inputmode="numeric" placeholder="0"', '')) + '</div></div>',
      foot: '<button class="btn" data-close>取消</button><button class="btn primary" data-ok>確認結案</button>'
    });
    sh.el.querySelectorAll('[data-ch]').forEach(function (b) {
      b.onclick = function () {
        ch = b.getAttribute('data-ch');
        sh.el.querySelectorAll('[data-ch]').forEach(function (x) { x.classList.toggle('on', x === b); });
      };
    });
    sh.el.querySelector('[data-ok]').onclick = function () {
      var d = UI.formData(sh.body);
      App.run('order.close', { order_id: o.order_id, channel: ch, date: d.date, shipping_cost: d.shipping_cost || 0 }).then(function (r) {
        sh.close();
        UI.toast(o.order_id + ' 已結案，產生銷售 ' + r.sale.sale_id + '，利潤 ' + UI.money(r.sale.profit), 'ok');
        App.render();
      });
    };
  }
};
