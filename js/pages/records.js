/** F5 紀錄：最近 50 筆進貨、盤點、生產、銷售，可修改或刪除 */
App.pages.records = {
  tab: 'more', sub: true,
  filter: 'all', rows: null,
  TYPES: { all: '全部', purchase: '進貨', count: '盤點', work: '生產', sale: '銷售' },
  render: function (r) {
    var self = this;
    if (r.q.t && self.TYPES[r.q.t]) self.filter = r.q.t;
    App.header('紀錄', { back: '#/more' });
    App.main('<div class="chips">' + Object.keys(self.TYPES).map(function (k) {
      return '<button class="chip' + (k === self.filter ? ' on' : '') + '" data-f="' + k + '">' + self.TYPES[k] + '</button>';
    }).join('') + '</div><div data-list>' + UI.skeleton(6) + '</div>');
    document.querySelectorAll('[data-f]').forEach(function (b) {
      b.onclick = function () {
        self.filter = b.getAttribute('data-f');
        document.querySelectorAll('[data-f]').forEach(function (x) { x.classList.toggle('on', x === b); });
        self.list();
      };
    });
    if (self.rows) self.list();
    self.load();
  },
  load: function () {
    var self = this;
    return Api.call('records.list', { limit: 50 }).then(function (rows) {
      self.rows = rows;
      if (App.route.name === 'records') self.list();
    }, function (e) {
      var el = document.querySelector('[data-list]');
      if (el) el.innerHTML = '<div class="err">' + UI.esc(e.message) + '</div>';
    });
  },
  list: function () {
    var self = this;
    var el = document.querySelector('[data-list]');
    if (!el || !self.rows) return;
    var rows = self.rows.filter(function (x) { return self.filter === 'all' || x.type === self.filter; });
    var cls = { purchase: 'pri', count: '', work: 'half', sale: 'green' };
    el.innerHTML = rows.length ? rows.map(function (x, i) {
      return '<div class="item" data-i="' + self.rows.indexOf(x) + '"><div class="body">' +
        '<div class="name"><span class="badge ' + cls[x.type] + '" style="margin:0 6px 0 0">' + self.TYPES[x.type] + '</span>' + UI.esc(x.title) + '</div>' +
        '<div class="sub">' + UI.esc(x.date) + '・' + UI.esc(x.id) + '・' + UI.esc(x.detail) + '</div></div>' +
        '<div class="right"><div class="big">' + (x.type === 'count' ? (UI.n(x.raw.diff_qty) > 0 ? '+' : '') + UI.qty(x.raw.diff_qty) : UI.money(x.amount)) + '</div></div></div>';
    }).join('') : '<div class="empty">沒有紀錄</div>';
    el.querySelectorAll('[data-i]').forEach(function (it) {
      it.onclick = function () { self.edit(self.rows[+it.getAttribute('data-i')]); };
    });
  },

  edit: function (x) {
    var self = this;
    var r = x.raw;
    var body;
    if (x.type === 'purchase') {
      var m = App.idx.materials[r.material_id];
      body = '<div class="card"><b>' + UI.esc(x.title) + '</b></div><div class="card">' +
        UI.field('日期', '<input class="input" type="date" name="date" value="' + UI.esc(r.date) + '">') +
        '<div class="grid2">' + UI.field('數量（' + (m ? m.unit : '') + '）', UI.numInput('name="qty"', r.qty)) +
        UI.field('總價', UI.numInput('name="total_cost" inputmode="numeric"', r.total_cost)) + '</div>' +
        UI.field('購買地點', UI.text('store', r.store)) + UI.field('備註', UI.text('note', r.note)) + '</div>';
    } else if (x.type === 'count') {
      var cm = App.idx.materials[r.material_id];
      body = '<div class="card"><b>' + UI.esc(x.title) + '</b><div class="hint">盤點時系統庫存 ' + UI.qty(r.before_qty) + '，實際 ' + UI.qty(r.counted_qty) + ' ' + UI.esc(cm ? cm.unit : '') +
        '。改差額會一起改實際數量。</div></div><div class="card">' +
        '<div class="grid2">' + UI.field('日期', '<input class="input" type="date" name="date" value="' + UI.esc(r.date) + '">') +
        UI.field('差額（' + UI.esc(cm ? cm.unit : '') + '，少了填負數）', UI.text('diff_qty', String(r.diff_qty), 'inputmode="text" autocomplete="off"')) + '</div>' +
        UI.field('備註', UI.text('note', r.note)) + '</div>';
    } else if (x.type === 'work') {
      var half = r.work_status === '完成';
      body = '<div class="card"><b>' + UI.esc(x.title) + '</b><div class="hint">材料 ' + UI.money(r.material_cost) + ' + 工時 ' + UI.money(r.labor_cost) +
        ' = ' + UI.money(r.total_cost) + '。用料要改請刪除後重新生產。</div></div><div class="card">' +
        UI.field('編號', UI.text('serial', r.serial || '', 'placeholder="例如 SHC-2026001" autocomplete="off" style="text-transform:uppercase"')) +
        (half ? '' : '<div class="grid2">' + UI.field('定價', UI.numInput('name="price" inputmode="numeric"', r.price)) +
          UI.field('狀態', '<select class="input" name="work_status">' + ['製作中', '待售', '已售'].map(function (s) {
            return '<option' + (s === r.work_status ? ' selected' : '') + '>' + s + '</option>';
          }).join('') + '</select>') + '</div>') +
        '<div class="grid2">' + UI.field('工時', UI.numInput('name="hours"', r.hours)) +
        UI.field('完成日期', '<input class="input" type="date" name="finished_date" value="' + UI.esc(r.finished_date) + '">') + '</div>' +
        UI.field('備註', UI.text('note', r.note)) + UI.photoField('work', r.work_id, r.photo_url) + '</div>';
    } else {
      body = '<div class="card"><b>' + UI.esc(x.title) + '</b><div class="hint">利潤 ' + UI.money(r.profit) + '</div></div><div class="card">' +
        '<div class="grid2">' + UI.field('日期', '<input class="input" type="date" name="date" value="' + UI.esc(r.date) + '">') +
        UI.field('數量', UI.numInput('name="qty"', r.qty)) + '</div>' +
        '<div class="grid2">' + UI.field('售價（總額）', UI.numInput('name="price" inputmode="numeric"', r.price)) +
        UI.field('通路', '<select class="input" name="channel">' + App.data.channels.map(function (c) {
          return '<option' + (c.channel === r.channel ? ' selected' : '') + '>' + UI.esc(c.channel) + '</option>';
        }).join('') + (App.data.channels.some(function (c) { return c.channel === r.channel; }) ? '' : '<option selected>' + UI.esc(r.channel) + '</option>') + '</select>') + '</div>' +
        '<div class="grid2">' + UI.field('手續費（空白＝自動）', UI.numInput('name="fee" inputmode="numeric"', '')) +
        UI.field('自付運費', UI.numInput('name="shipping_cost" inputmode="numeric"', r.shipping_cost)) + '</div>' +
        '<div class="hint">目前手續費 ' + UI.money(r.fee) + '。改售價或通路時會自動重算。</div>' +
        UI.field('客人', UI.text('customer_name', x.customer_name || '', 'list="cust-list2"') +
          '<datalist id="cust-list2">' + App.data.customers.map(function (c) { return '<option>' + UI.esc(c.name); }).join('') + '</datalist>') +
        UI.field('備註', UI.text('note', r.note)) + '</div>';
    }
    var sh = UI.sheet({
      title: '修改' + self.TYPES[x.type] + '・' + x.id, full: true, body: body,
      foot: '<button class="btn danger" data-del>刪除</button><button class="btn primary" data-save>儲存</button>'
    });
    UI.bindPhoto(sh.body, function (url) { r.photo_url = url; });
    sh.el.querySelector('[data-save]').onclick = function () {
      var f = UI.formData(sh.body);
      var patch = {};
      Object.keys(f).forEach(function (k) {
        if (k === 'fee') { if (f.fee !== '') patch.fee = f.fee; return; }
        if (k === 'customer_name') {
          if (f.customer_name !== (x.customer_name || '')) {
            var c = App.data.customers.filter(function (cc) { return cc.name === f.customer_name; })[0];
            if (c) patch.customer_id = c.customer_id;
            else { patch.customer_id = ''; patch.customer_name = f.customer_name; }
          }
          return;
        }
        if (String(f[k]) !== String(r[k] === undefined ? '' : r[k])) patch[k] = f[k];
      });
      if (!Object.keys(patch).length) { sh.close(); return; }
      App.run('record.update', { type: x.type, id: x.id, patch: patch }).then(function () {
        sh.close();
        UI.toast('已更新 ' + x.id, 'ok');
        self.load();
      });
    };
    sh.el.querySelector('[data-del]').onclick = function () {
      var warn = { purchase: '刪除後庫存與平均單價會重算。', count: '刪除後庫存會回到這次盤點前的算法。', work: '刪除後扣掉的材料會加回庫存。已有銷售的作品不能刪除。', sale: '刪除後作品會回到待售。' }[x.type];
      UI.confirm({ title: '刪除' + self.TYPES[x.type], message: '確定刪除 ' + x.id + '「' + x.title + '」？\n' + warn, ok: '刪除', danger: true })
        .then(function (yes) {
          if (!yes) return;
          App.run('record.delete', { type: x.type, id: x.id }).then(function () {
            sh.close();
            UI.toast('已刪除 ' + x.id, 'ok');
            self.load();
          });
        });
    };
  }
};
