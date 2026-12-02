/** F4 統計：任意日期區間＋關鍵字查詢、銷售排行、通路占比、每月營收、每種成品毛利 */
App.pages.stats = {
  tab: 'more', title: '統計',
  period: '本月', from: null, to: null, q: '', data: null, seq: 0,
  PERIODS: ['今天', '本月', '上月', '今年', '去年', '全部'],

  /** 快速期間 → { from, to }；「全部」= 不限 */
  preset: function (p) {
    var t = UI.today(), y = +t.slice(0, 4), mo = +t.slice(5, 7);
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function lastDay(yy, mm) { return new Date(Date.UTC(yy, mm, 0)).getUTCDate(); }
    if (p === '今天') return { from: t, to: t };
    if (p === '本月') return { from: y + '-' + pad(mo) + '-01', to: y + '-' + pad(mo) + '-' + lastDay(y, mo) };
    if (p === '上月') {
      var py = mo === 1 ? y - 1 : y, pm = mo === 1 ? 12 : mo - 1;
      return { from: py + '-' + pad(pm) + '-01', to: py + '-' + pad(pm) + '-' + lastDay(py, pm) };
    }
    if (p === '今年') return { from: y + '-01-01', to: y + '-12-31' };
    if (p === '去年') return { from: (y - 1) + '-01-01', to: (y - 1) + '-12-31' };
    return { from: '', to: '' };
  },

  params: function () {
    return { from: this.from || '', to: this.to || '', q: this.q.trim() };
  },

  render: function () {
    var self = this;
    App.header('統計', { back: '#/more' });
    if (self.from === null) { var r0 = self.preset(self.period); self.from = r0.from; self.to = r0.to; }
    var m = App.main(
      '<div class="chips">' + self.PERIODS.map(function (p) {
        return '<button class="chip' + (p === self.period ? ' on' : '') + '" data-p="' + p + '">' + p + '</button>';
      }).join('') + '</div>' +
      '<div class="card grid2">' +
        UI.field('從', '<input class="input" type="date" data-d="from" value="' + UI.esc(self.from) + '">') +
        UI.field('到', '<input class="input" type="date" data-d="to" value="' + UI.esc(self.to) + '">') + '</div>' +
      '<form class="search mt" data-search>' + ICONS.search +
        '<input class="input" type="search" enterkeyhint="search" placeholder="關鍵字：作品、客人、通路、編號…" value="' + UI.esc(self.q) + '" data-q></form>' +
      '<div class="hint" data-desc>' + UI.esc(self.describe()) + '</div>' +
      '<div data-report>' + UI.skeleton(4) + '</div>');
    m.querySelectorAll('[data-p]').forEach(function (b) {
      b.onclick = function () {
        self.period = b.getAttribute('data-p');
        var r = self.preset(self.period); self.from = r.from; self.to = r.to;
        self.render();
      };
    });
    m.querySelectorAll('[data-d]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        self[inp.getAttribute('data-d')] = inp.value;
        self.period = '';
        m.querySelectorAll('[data-p]').forEach(function (b) { b.classList.remove('on'); });
        self.load();
      });
    });
    var qi = m.querySelector('[data-q]'), timer = null;
    qi.addEventListener('input', function () {
      self.q = qi.value;
      clearTimeout(timer);
      timer = setTimeout(function () { self.load(); }, 500);
    });
    m.querySelector('[data-search]').addEventListener('submit', function (e) {
      e.preventDefault(); clearTimeout(timer); self.q = qi.value; qi.blur(); self.load();
    });
    if (self.data && self.data.key === JSON.stringify(self.params())) self.draw(); // 先顯示上次結果
    self.load();
  },

  describe: function () {
    var p = this.params();
    var d = p.from || p.to ? (p.from || '最早') + ' ～ ' + (p.to || '今天') : '全部期間';
    return d + (p.q ? '・關鍵字「' + p.q + '」' : '');
  },

  load: function () {
    var self = this;
    var rg = self.params();
    var key = JSON.stringify(rg);
    var seq = ++self.seq;
    var desc = document.querySelector('[data-desc]');
    if (desc) desc.textContent = self.describe();
    var el0 = document.querySelector('[data-report]');
    if (el0 && !(self.data && self.data.key === key)) el0.style.opacity = '0.5';
    Api.call('stats.report', rg).then(function (d) {
      if (seq !== self.seq || App.route.name !== 'stats') return; // 已切換條件
      d.key = key;
      self.data = d;
      self.draw();
    }, function (e) {
      var el = document.querySelector('[data-report]');
      if (el) { el.style.opacity = ''; el.innerHTML = '<div class="err">' + UI.esc(e.message) + '</div>'; }
    });
  },

  draw: function () {
    var d = this.data, s = d.summary;
    var el = document.querySelector('[data-report]');
    if (!el) return;
    el.style.opacity = '';
    var html = '<div class="stats">' +
      '<div class="stat"><div class="k">營收</div><div class="v">' + UI.money(s.revenue) + '</div></div>' +
      '<div class="stat"><div class="k">利潤</div><div class="v' + (s.profit < 0 ? ' red' : ' green') + '">' + UI.money(s.profit) + '</div></div>' +
      '<div class="stat"><div class="k">毛利率</div><div class="v">' + s.margin + '%</div></div></div>' +
      '<div class="card mt">' +
      '<div class="kv"><span class="k">售出件數</span><span class="v">' + UI.qty(s.qty) + ' 件（' + s.count + ' 筆）</span></div>' +
      '<div class="kv"><span class="k">作品成本</span><span class="v">' + UI.money(s.cost) + '</span></div>' +
      '<div class="kv"><span class="k">手續費</span><span class="v">' + UI.money(s.fee) + '</span></div>' +
      '<div class="kv"><span class="k">自付運費</span><span class="v">' + UI.money(s.shipping) + '</span></div></div>';

    if (!s.count) {
      html += '<div class="empty">' + (d.q ? '這段期間沒有符合「' + UI.esc(d.q) + '」的銷售' : '這段期間沒有銷售') + '</div>';
    } else {
      if (d.sales && d.sales.length) {
        html += '<div class="section-title">符合的銷售（' + s.count + ' 筆' + (s.count > d.sales.length ? '，列出最近 ' + d.sales.length + ' 筆' : '') + '）</div>' +
          d.sales.map(function (x) {
            return '<div class="item" style="cursor:default"><div class="body">' +
              '<div class="name">' + UI.esc(x.name) + ' × ' + UI.qty(x.qty) + '</div>' +
              '<div class="sub">' + UI.esc(x.date) + '・' + UI.esc(x.channel || '未填通路') + (x.customer_name ? '・' + UI.esc(x.customer_name) : '') +
                '・' + UI.esc(x.sale_id) + (x.order_id ? '・' + UI.esc(x.order_id) : '') + '</div></div>' +
              '<div class="right"><div class="big">' + UI.money(x.price) + '</div>' +
              '<div class="sub' + (x.profit < 0 ? ' red' : '') + '">利潤 ' + UI.money(x.profit) + '</div></div></div>';
          }).join('');
      }
      if (d.months.length > 1) html += '<div class="section-title">每月營收</div>' + this.monthChart(d.months);
      html += '<div class="section-title">銷售排行（依營收）</div><div class="card">' + this.barList(d.ranking.slice(0, 10), function (r) {
        return { label: r.name, value: r.revenue, text: UI.money(r.revenue), sub: UI.qty(r.qty) + ' 件・利潤 ' + UI.money(r.profit) + '（' + r.margin + '%）' };
      }) + '</div>';
      html += '<div class="section-title">通路占比</div><div class="card">' + this.barList(d.channels, function (c) {
        return { label: c.channel, value: c.share, max: 100, text: c.share + '%', sub: UI.money(c.revenue) + '・' + c.count + ' 筆' };
      }) + '</div>';
    }

    html += '<div class="section-title">每種成品的毛利</div>';
    html += d.products.length ? d.products.map(function (p) {
      var bad = p.margin_rate !== null && p.margin_rate < 0;
      return '<div class="item" style="cursor:default">' + UI.thumb(p.name, p.photo_url, 'sm') +
        '<div class="body"><div class="name">' + UI.esc(p.name) + '</div>' +
        '<div class="sub">成本 ' + UI.cost(p.unit_cost) + '（' + p.cost_basis + '）・售價 ' + UI.money(p.price) + '（' + p.price_basis + '）</div></div>' +
        '<div class="right"><div class="big' + (bad ? ' red' : '') + '">' + (p.margin_rate === null ? '—' : p.margin_rate + '%') + '</div>' +
        '<div class="sub">每' + UI.esc(p.unit) + ' ' + UI.money(p.margin) + '</div></div></div>';
    }).join('') + '<div class="hint">成本：生產過的用實際平均（含工時），沒生產過用配方成本。售價：期間內有賣出用平均實售價，否則用定價。</div>'
      : '<div class="card muted">還沒有成品配方</div>';
    el.innerHTML = html;
    this.bindChart(el);
  },

  /** 橫條：單一數列，一種顏色；數字寫在文字裡，不靠顏色辨識 */
  barList: function (rows, fn) {
    var items = rows.map(fn);
    var max = Math.max.apply(null, items.map(function (x) { return x.max || x.value; }).concat([1]));
    return items.map(function (x) {
      var pct = Math.max(0, x.value) / (x.max || max) * 100;
      return '<div class="hbar"><div class="hbar-top"><span class="hbar-label">' + UI.esc(x.label) + '</span><span class="hbar-val">' + x.text + '</span></div>' +
        '<div class="hbar-track"><div class="hbar-fill" style="width:' + pct.toFixed(1) + '%"></div></div>' +
        '<div class="hbar-sub">' + x.sub + '</div></div>';
    }).join('');
  },

  /** 每月營收直條；點或滑過長條顯示該月數字 */
  monthChart: function (months) {
    var shown = months.slice(-12);
    var max = Math.max.apply(null, shown.map(function (m) { return m.revenue; }).concat([1]));
    var last = shown[shown.length - 1];
    return '<div class="card"><div class="vchart-read" data-read>' + this.readout(last) + '</div><div class="vchart">' +
      shown.map(function (m, i) {
        return '<button class="vcol' + (i === shown.length - 1 ? ' on' : '') + '" data-m="' + i + '" aria-label="' + m.month + ' 營收 ' + UI.money(m.revenue) + '">' +
          '<span class="vbar" style="height:' + Math.max(2, m.revenue / max * 100).toFixed(1) + '%"></span>' +
          '<span class="vlab">' + (+m.month.slice(5)) + '月</span></button>';
      }).join('') + '</div></div>';
  },
  readout: function (m) {
    return '<b>' + m.month.replace('-', ' 年 ') + ' 月</b>　營收 ' + UI.money(m.revenue) + '・利潤 ' + UI.money(m.profit);
  },
  bindChart: function (el) {
    var self = this;
    var months = self.data.months.slice(-12);
    el.querySelectorAll('[data-m]').forEach(function (b) {
      function show() {
        el.querySelectorAll('[data-m]').forEach(function (x) { x.classList.toggle('on', x === b); });
        el.querySelector('[data-read]').innerHTML = self.readout(months[+b.getAttribute('data-m')]);
      }
      b.addEventListener('click', show);
      b.addEventListener('mouseenter', show);
    });
  }
};
