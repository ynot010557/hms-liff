/** 首頁：本月營收與毛利、低庫存、快速新增 */
App.pages.home = {
  tab: 'home', title: '首頁',
  render: function () {
    var d = App.data;
    App.header(d.config.brand_name || '編織手作');
    var low = d.materials.filter(App.isLow);
    var forSale = d.works.filter(function (w) { return w.work_status === '待售' && w.remaining > 0; });
    var margin = d.month.revenue ? Math.round(d.month.profit / d.month.revenue * 100) : 0;
    var html =
      '<div class="section-title" style="margin-top:4px">' + UI.esc(d.month.month.replace('-', ' 年 ')) + ' 月</div>' +
      '<div class="stats">' +
      '<div class="stat"><div class="k">營收</div><div class="v">' + UI.money(d.month.revenue) + '</div></div>' +
      '<div class="stat"><div class="k">毛利</div><div class="v green">' + UI.money(d.month.profit) + '</div></div>' +
      '<div class="stat"><div class="k">毛利率</div><div class="v">' + margin + '%</div></div>' +
      '</div><a class="hint" style="display:block;text-align:right" href="#/stats">看成本毛利 ›</a>' +
      '<div class="section-title">快速新增</div>' +
      '<div class="quick">' +
      '<a class="btn primary" href="#/sell">＋ 銷售</a>' +
      '<a class="btn primary" href="#/produce">＋ 生產</a>' +
      '<a class="btn" href="#/purchase">＋ 進貨</a>' +
      '<a class="btn" href="#/order/new">＋ 訂單</a>' +
      '</div>' +
      '<div class="section-title">待辦</div>';

    var due = (d.due_orders || []).map(function (id) {
      return d.orders.filter(function (o) { return o.order_id === id; })[0];
    }).filter(Boolean);
    html += due.map(App.orderItem).join('');
    if (!low.length && !due.length) {
      html += '<div class="card muted">目前沒有到期訂單或低庫存材料 👍</div>';
    } else {
      html += low.map(function (m) {
        return '<a class="item low" href="#/purchase?m=' + encodeURIComponent(m.material_id) + '">' + UI.thumb(m.name, m.photo_url) +
          '<div class="body"><div class="name">' + UI.esc(App.matName(m)) + '</div>' +
          '<div class="sub">安全庫存 ' + UI.qty(m.safety_stock) + ' ' + UI.esc(m.unit) + '・點此進貨</div></div>' +
          '<div class="right"><div class="big stock">' + UI.qty(m.stock_qty) + '</div><div class="sub">' + UI.esc(m.unit) + '</div></div></a>';
      }).join('');
    }
    var open = d.orders.filter(function (o) { return ORDER_FLOW.indexOf(o.order_status) >= 0; }).length;
    html += '<a class="item" href="#/orders"><div class="body"><div class="name">進行中的訂單</div><div class="sub">共 ' + open + ' 張・3 天內到期與逾期會列在上方</div></div>' + ICONS.chev + '</a>';

    html += '<div class="section-title">待售作品 <a href="#/sales">全部</a></div>';
    html += forSale.length ? forSale.slice(0, 5).map(App.pages.sales.workItem).join('')
      : '<div class="card muted">還沒有待售作品。完成生產後會出現在這裡。</div>';
    App.main(html);
  }
};
