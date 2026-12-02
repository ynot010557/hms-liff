/** F1 材料清單 */
App.pages.materials = {
  tab: 'materials', title: '材料',
  filter: '全部', q: '',
  render: function () {
    var self = this;
    App.header('材料');
    var lowCount = App.data.materials.filter(App.isLow).length;
    var m = App.main(
      '<div class="search">' + ICONS.search + '<input class="input" type="search" placeholder="搜尋材料、顏色、品牌" value="' + UI.esc(self.q) + '" data-q></div>' +
      '<div class="chips">' + ['全部', '低庫存'].map(function (f) {
        return '<button class="chip' + (f === self.filter ? ' on' : '') + '" data-f="' + f + '">' + f + (f === '低庫存' && lowCount ? '（' + lowCount + '）' : '') + '</button>';
      }).join('') + '</div><div data-list></div>');
    App.bar('<div class="row"><a class="btn primary" href="#/purchase">＋ 進貨</a><a class="btn" href="#/material/new">＋ 新材料</a></div>');
    m.querySelector('[data-q]').addEventListener('input', function (e) { self.q = e.target.value; self.list(m); });
    m.querySelectorAll('[data-f]').forEach(function (b) {
      b.onclick = function () { self.filter = b.getAttribute('data-f'); self.render(); };
    });
    self.list(m);
  },
  list: function (m) {
    var self = this;
    var q = self.q.trim().toLowerCase();
    var rows = App.data.materials.filter(function (x) {
      return (self.filter === '全部' || App.isLow(x)) &&
        (!q || [x.name, x.color, x.brand, x.aliases, x.default_store].join(' ').toLowerCase().indexOf(q) >= 0);
    }).sort(function (a, b) {
      var la = App.isLow(a) ? 0 : 1, lb = App.isLow(b) ? 0 : 1;
      return la - lb || a.name.localeCompare(b.name, 'zh-Hant');
    });
    var el = m.querySelector('[data-list]');
    if (!App.data.materials.length) {
      el.innerHTML = '<div class="empty">還沒有材料。<br>按下方「＋ 進貨」記錄第一筆，材料會自動建立。<br><span style="font-size:14px">手上原有的庫存，也可以用進貨記一筆（地點填「期初」）。</span></div>';
      return;
    }
    el.innerHTML = rows.length ? rows.map(function (x) {
      var low = App.isLow(x);
      return '<a class="item' + (low ? ' low' : '') + '" href="#/material/' + encodeURIComponent(x.material_id) + '">' + UI.thumb(x.name, x.photo_url) +
        '<div class="body"><div class="name">' + UI.esc(App.matName(x)) + (low ? '<span class="badge red">低庫存</span>' : '') + '</div>' +
        '<div class="sub">' + UI.cost(x.avg_unit_cost) + '/' + UI.esc(x.unit) + (x.default_store ? '・' + UI.esc(x.default_store) : '') + (x.brand ? '・' + UI.esc(x.brand) : '') + '</div></div>' +
        '<div class="right"><div class="big stock">' + UI.qty(x.stock_qty) + '</div><div class="sub">' + UI.esc(x.unit) + '</div></div></a>';
    }).join('') : '<div class="empty">沒有符合的材料</div>';
  }
};

/** 材料主檔編輯 */
App.pages.material = {
  tab: 'materials', sub: true,
  render: function (r) {
    var isNew = r.arg === 'new' || !r.arg;
    var x = isNew ? { name: '', color: '', brand: '', unit: '', safety_stock: '', default_store: '', photo_url: '', aliases: '', note: '' } : App.idx.materials[r.arg];
    App.header(isNew ? '新增材料' : '材料', { back: '#/materials' });
    if (!x) { App.main('<div class="empty">找不到這個材料，可能已被刪除。</div>'); return; }
    var usedIn = isNew ? [] : App.data.products.filter(function (p) {
      return p.items.some(function (it) { return it.component_type === 'material' && it.component_id === x.material_id; });
    });
    var m = App.main(
      (isNew ? '' : '<div class="stats" style="grid-template-columns:1fr 1fr;margin-bottom:10px">' +
        '<div class="stat"><div class="k">目前庫存</div><div class="v' + (App.isLow(x) ? ' red' : '') + '">' + UI.qty(x.stock_qty) + ' <span style="font-size:15px">' + UI.esc(x.unit) + '</span></div></div>' +
        '<div class="stat"><div class="k">平均單價</div><div class="v">' + UI.cost(x.avg_unit_cost) + '</div></div></div>') +
      '<div class="card" data-form>' +
      UI.field('名稱', UI.text('name', x.name, 'placeholder="例如：羊毛線"')) +
      '<div class="grid2">' + UI.field('顏色／色號', UI.text('color', x.color, 'placeholder="灰色、#05"')) +
      UI.field('單位', UI.text('unit', x.unit, 'placeholder="球、克、個" list="unit-list"')) + '</div>' +
      '<datalist id="unit-list"><option>球<option>克<option>個<option>包<option>顆<option>對<option>公尺<option>片</datalist>' +
      '<div class="grid2">' + UI.field('品牌', UI.text('brand', x.brand)) +
      UI.field('安全庫存', UI.numInput('name="safety_stock" placeholder="低於時提醒"', x.safety_stock || '')) + '</div>' +
      UI.field('常買地點', UI.text('default_store', x.default_store, 'list="store-list"')) +
      '<datalist id="store-list">' + App.data.stores.map(function (s) { return '<option>' + UI.esc(s); }).join('') + '</datalist>' +
      UI.field('別名（用逗號分隔，聊天記錄時比對用）', UI.text('aliases', x.aliases, 'placeholder="灰線, 灰毛線"')) +
      UI.photoField('material', isNew ? '' : x.material_id, x.photo_url) +
      UI.field('備註', '<textarea class="input" name="note">' + UI.esc(x.note) + '</textarea>') +
      '</div>' +
      (usedIn.length ? '<div class="section-title">用在這些配方</div>' + usedIn.map(function (p) {
        return '<a class="item" href="#/recipe/' + encodeURIComponent(p.product_id) + '">' + UI.thumb(p.name, p.photo_url, 'sm') +
          '<div class="body"><div class="name">' + UI.esc(p.name) + '</div></div>' + ICONS.chev + '</a>';
      }).join('') : '') +
      (isNew ? '' : '<button class="btn danger block mt" data-del>刪除材料</button>')
    );
    App.bar('<div class="row">' + (isNew ? '' : '<a class="btn" href="#/purchase?m=' + encodeURIComponent(x.material_id) + '">＋ 進貨</a>') +
      '<button class="btn primary" data-save>儲存</button></div>');

    UI.bindPhoto(m);
    document.querySelector('[data-save]').onclick = function () {
      var f = UI.formData(m.querySelector('[data-form]'));
      if (!isNew) f.material_id = x.material_id;
      if (isNew) {
        var sim = App.similarMaterials(f.name, f.color);
        if (sim.length) {
          UI.confirm({
            title: '可能已經有這個材料',
            message: '找到相似的材料：\n' + sim.map(App.matName).join('\n') + '\n\n仍要新增「' + f.name + (f.color ? '（' + f.color + '）' : '') + '」嗎？',
            ok: '仍要新增'
          }).then(function (yes) { if (yes) save(f); });
          return;
        }
      }
      save(f);
    };
    function save(f) {
      App.run('material.save', f).then(function (saved) {
        UI.toast('已儲存 ' + App.matName(saved), 'ok');
        App.replace('#/material/' + encodeURIComponent(saved.material_id));
      });
    }
    var del = m.querySelector('[data-del]');
    if (del) del.onclick = function () {
      UI.confirm({ title: '刪除材料', message: '確定刪除「' + App.matName(x) + '」？\n已有進貨紀錄或被配方使用時無法刪除。', ok: '刪除', danger: true })
        .then(function (yes) {
          if (!yes) return;
          App.run('material.delete', { material_id: x.material_id }).then(function () {
            UI.toast('已刪除', 'ok');
            location.replace('#/materials');
          });
        });
    };
  }
};

/** 相似名稱比對（與 GAS MaterialService.findSimilar 規則相同） */
App.similarMaterials = function (name, color) {
  function norm(s) {
    return String(s || '').replace(/[！-～]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); })
      .replace(/\s+/g, '').replace(/色/g, '').toLowerCase();
  }
  function dist(a, b) {
    var dp = [], i, j;
    for (i = 0; i <= a.length; i++) dp[i] = [i];
    for (j = 0; j <= b.length; j++) dp[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return dp[a.length][b.length];
  }
  var n = norm(String(name || '') + String(color || ''));
  if (!n) return [];
  return App.data.materials.filter(function (m) {
    var cands = [norm(m.name + m.color), norm(m.name)];
    String(m.aliases || '').split(/[,，、]/).forEach(function (a) { if (a.trim()) cands.push(norm(a)); });
    return cands.some(function (c) {
      if (!c) return false;
      if (c === n) return true;
      if (c.length >= 2 && n.length >= 2 && (c.indexOf(n) >= 0 || n.indexOf(c) >= 0)) return true;
      return Math.max(c.length, n.length) >= 3 && dist(c, n) <= 1;
    });
  });
};

/** F1 進貨表單（一次可多項） */
App.pages.purchase = {
  tab: 'materials', sub: true,
  state: null,
  render: function (r) {
    var self = this;
    self.state = { date: UI.today(), store: '', lines: [] };
    if (r.q.m && App.idx.materials[r.q.m]) {
      var mm = App.idx.materials[r.q.m];
      self.state.lines.push({ material_id: mm.material_id, qty: '', total_cost: '' });
      self.state.store = mm.default_store || '';
    } else {
      self.state.lines.push({ qty: '', total_cost: '' });
    }
    App.header('進貨', { back: '#/materials' });
    self.draw();
  },

  draw: function () {
    var self = this, s = self.state;
    var m = App.main(
      '<div class="card"><div class="grid2">' +
      UI.field('日期', '<input class="input" type="date" data-k="date" value="' + UI.esc(s.date) + '">') +
      UI.field('購買地點', '<input class="input" type="text" data-k="store" list="store-list2" value="' + UI.esc(s.store) + '" placeholder="小毛線行">') +
      '</div><datalist id="store-list2">' + App.data.stores.map(function (x) { return '<option>' + UI.esc(x); }).join('') + '</datalist></div>' +
      '<div class="section-title">品項</div><div data-lines></div>' +
      '<button class="btn ghost block" data-addline>＋ 再加一項</button>'
    );
    m.querySelectorAll('[data-k]').forEach(function (el) {
      el.addEventListener('input', function () { s[el.getAttribute('data-k')] = el.value; });
    });
    m.querySelector('[data-addline]').onclick = function () {
      s.lines.push({ qty: '', total_cost: '' });
      self.drawLines();
      self.pickFor(s.lines.length - 1);
    };
    self.drawLines();
  },

  pickFor: function (i) {
    var self = this, s = self.state;
    UI.pick({
      title: '選擇材料', placeholder: '搜尋或輸入新材料名稱',
      items: App.data.materials.map(function (m) {
        return {
          id: m.material_id, name: App.matName(m), photo: m.photo_url,
          sub: '庫存 ' + UI.qty(m.stock_qty) + ' ' + UI.esc(m.unit) + '・' + UI.cost(m.avg_unit_cost) + '/' + UI.esc(m.unit),
          search: [m.name, m.color, m.brand, m.aliases].join(' ')
        };
      }),
      create: function (t) { return '新增材料「' + t + '」'; }
    }).then(function (it) {
      if (!it) return;
      var line = s.lines[i];
      if (it.create) {
        delete line.material_id;
        line.newMat = { name: it.create, color: '', unit: '' };
      } else {
        delete line.newMat;
        line.material_id = it.id;
        var mm = App.idx.materials[it.id];
        if (!s.store && mm.default_store) {
          s.store = mm.default_store;
          var st = document.querySelector('[data-k="store"]');
          if (st) st.value = s.store;
        }
      }
      self.drawLines();
      var q = document.querySelector('.line[data-i="' + i + '"] [data-f="' + (line.newMat ? 'unit' : 'qty') + '"]');
      if (q) q.focus();
    });
  },

  drawLines: function () {
    var self = this, s = self.state;
    var el = document.querySelector('[data-lines]');
    el.innerHTML = s.lines.map(function (l, i) {
      var head;
      if (l.material_id) {
        var mm = App.idx.materials[l.material_id];
        head = '<div class="head">' + UI.thumb(mm.name, mm.photo_url, 'sm') + '<div class="body"><div class="name">' + UI.esc(App.matName(mm)) + '</div>' +
          '<div class="sub">庫存 ' + UI.qty(mm.stock_qty) + ' ' + UI.esc(mm.unit) + '・平均 ' + UI.cost(mm.avg_unit_cost) + '</div></div>' +
          '<button class="btn sm" data-change>換</button><button class="icon-btn x" data-rm aria-label="移除">' + ICONS.close + '</button></div>';
      } else if (l.newMat) {
        head ='<div class="head"><span class="badge pri" style="margin:0">新材料</span><div class="body"></div><button class="icon-btn x" data-rm aria-label="移除">' + ICONS.close + '</button></div>' +
          '<div class="grid2 mt">' + UI.field('名稱', '<input class="input" data-f="name" value="' + UI.esc(l.newMat.name) + '">') +
          UI.field('顏色／色號', '<input class="input" data-f="color" value="' + UI.esc(l.newMat.color) + '">') + '</div>' +
          UI.field('單位', '<input class="input" data-f="unit" list="unit-list2" placeholder="球、克、個" value="' + UI.esc(l.newMat.unit) + '">') +
          '<div data-sim>' + self.simHtml(l.newMat) + '</div>';
      } else {
        head = '<div class="head" style="gap:8px"><button class="pick-btn" data-change>選擇材料</button>' +
          (s.lines.length > 1 ? '<button class="icon-btn x" data-rm aria-label="移除">' + ICONS.close + '</button>' : '') + '</div>';
      }
      var unit = l.material_id ? App.idx.materials[l.material_id].unit : (l.newMat ? l.newMat.unit : '');
      var unitCost = UI.n(l.qty) > 0 ? UI.n(l.total_cost) / UI.n(l.qty) : 0;
      return '<div class="line" data-i="' + i + '">' + head +
        (l.material_id || l.newMat ? '<div class="grid2 mt">' +
          UI.field('數量', '<div class="unit-input">' + UI.numInput('data-f="qty" placeholder="0"', l.qty) + '<span class="u" data-u>' + UI.esc(unit) + '</span></div>') +
          UI.field('總價', '<div class="unit-input"><span class="u">$</span>' + UI.numInput('data-f="total_cost" inputmode="numeric" placeholder="0"', l.total_cost) + '</div>') +
          '</div><div class="hint" data-uc>' + (unitCost ? '單價 ' + UI.cost(unitCost) + '/' + UI.esc(unit) : '') + '</div>' : '') +
        '</div>';
    }).join('') + '<datalist id="unit-list2"><option>球<option>克<option>個<option>包<option>顆<option>對<option>公尺<option>片</datalist>';

    el.querySelectorAll('.line').forEach(function (line) {
      var i = +line.getAttribute('data-i');
      var l = s.lines[i];
      var rm = line.querySelector('[data-rm]');
      if (rm) rm.onclick = function () {
        s.lines.splice(i, 1);
        if (!s.lines.length) s.lines.push({ qty: '', total_cost: '' });
        self.drawLines();
      };
      var ch = line.querySelector('[data-change]');
      if (ch) ch.onclick = function () { self.pickFor(i); };
      var simBox = line.querySelector('[data-sim]');
      if (simBox) simBox.addEventListener('click', function (e) {
        var b = e.target.closest('[data-same]');
        if (!b) return;
        delete l.newMat;
        l.material_id = b.getAttribute('data-same');
        self.drawLines();
      });
      line.querySelectorAll('[data-f]').forEach(function (inp) {
        var f = inp.getAttribute('data-f');
        inp.addEventListener('input', function () {
          if (f === 'qty' || f === 'total_cost') l[f] = inp.value;
          else l.newMat[f] = inp.value;
          if (f === 'unit') line.querySelector('[data-u]').textContent = inp.value;
          var u = l.material_id ? App.idx.materials[l.material_id].unit : l.newMat.unit;
          var uc = UI.n(l.qty) > 0 ? UI.n(l.total_cost) / UI.n(l.qty) : 0;
          line.querySelector('[data-uc]').textContent = uc ? '單價 ' + UI.cost(uc) + '/' + u : '';
          self.drawBar();
        });
        if (f === 'name' || f === 'color') inp.addEventListener('input', function () { simBox.innerHTML = self.simHtml(l.newMat); });
      });
    });
    self.drawBar();
  },

  simHtml: function (nm) {
    var sim = App.similarMaterials(nm.name, nm.color);
    return sim.length ? '<div class="similar">是不是已經有的材料？點選即改用它：<br>' + sim.map(function (x) {
      return '<button class="btn sm" data-same="' + UI.esc(x.material_id) + '">' + UI.esc(App.matName(x)) + '</button>';
    }).join('') + '</div>' : '';
  },

  drawBar: function () {
    var self = this, s = self.state;
    var total = s.lines.reduce(function (t, l) { return t + UI.n(l.total_cost); }, 0);
    var n = s.lines.filter(function (l) { return l.material_id || l.newMat; }).length;
    App.bar('<div class="sum"><div class="k">' + n + ' 項合計</div><div class="v">' + UI.money(total) + '</div></div>' +
      '<div class="row"><button class="btn primary" data-save>儲存進貨</button></div>');
    document.querySelector('[data-save]').onclick = function () { self.save(); };
  },

  save: function () {
    var s = this.state;
    var lines = s.lines.filter(function (l) { return l.material_id || l.newMat; });
    if (!lines.length) { UI.toast('請選擇材料', 'bad'); return; }
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (l.newMat && !l.newMat.name.trim()) { UI.toast('第 ' + (i + 1) + ' 項：請輸入材料名稱', 'bad'); return; }
      if (l.newMat && !l.newMat.unit.trim()) { UI.toast('第 ' + (i + 1) + ' 項：請輸入單位', 'bad'); return; }
      if (!(UI.n(l.qty) > 0)) { UI.toast('第 ' + (i + 1) + ' 項：請輸入數量', 'bad'); return; }
      if (l.total_cost === '') { UI.toast('第 ' + (i + 1) + ' 項：請輸入總價（贈品可填 0）', 'bad'); return; }
    }
    App.run('purchase.add', {
      date: s.date, store: s.store,
      items: lines.map(function (l) {
        return l.material_id ? { material_id: l.material_id, qty: l.qty, total_cost: l.total_cost }
          : { material: l.newMat, qty: l.qty, total_cost: l.total_cost };
      })
    }).then(function (rows) {
      UI.toast('已記錄 ' + rows.length + ' 筆進貨：' + rows.map(function (r) {
        return r.name + ' ' + UI.qty(r.qty) + ' ' + r.unit + ' ' + UI.money(r.total_cost) + '（庫存 ' + UI.qty(r.stock_qty) + ' ' + r.unit + '）';
      }).join('、'), 'ok');
      location.replace('#/materials');
    });
  }
};
