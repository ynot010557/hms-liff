/** 更多 */
App.pages.more = {
  tab: 'more', title: '更多',
  render: function () {
    App.header('更多');
    function row(href, title, sub, disabled) {
      return '<a class="item"' + (disabled ? ' style="opacity:.55;pointer-events:none"' : '') + ' href="' + href + '"><div class="body"><div class="name">' + title +
        (disabled ? '<span class="badge">第 2 階段</span>' : '') + '</div><div class="sub">' + sub + '</div></div>' + ICONS.chev + '</a>';
    }
    var modeText = { mock: '模擬模式（資料存在這台裝置的瀏覽器）', dev: '開發模式（開發金鑰）', liff: 'LINE 登入' }[Api.mode] || '';
    App.main(
      row('#/produce', '生產', '選配方、扣料、算成本') +
      row('#/records', '紀錄', '最近 50 筆進貨、生產、銷售；修改或刪除') +
      row('#/orders', '訂單', '客製訂單、狀態、到期提醒、結案') +
      row('#/customers', '客人', '客人資料、購買紀錄與偏好') +
      row('#/stats', '成本毛利', '每種作品毛利率、銷售排行、通路占比') +
      row('#/settings', '設定', '時薪、定價倍率、通路手續費、提醒時間') +
      row('#/chat', '聊天測試', '試用 LINE 聊天快速記錄（一句話記帳）') +
      '<div class="hint mt">登入方式：' + UI.esc(modeText) + (App.data.me && App.data.me.alias ? '・' + UI.esc(App.data.me.alias) : '') + '</div>'
    );
  }
};

/** 設定：Config 與 Channels */
App.pages.settings = {
  tab: 'more', sub: true,
  render: function () {
    var self = this;
    var c = App.data.config;
    App.header('設定', { back: '#/more' });
    var m = App.main(
      '<div class="section-title" style="margin-top:4px">成本與定價</div><div class="card" data-cfg>' +
      UI.field('時薪（元，可設 0）', UI.numInput('name="hourly_wage" inputmode="numeric"', c.hourly_wage)) +
      UI.field('建議售價倍率（成本 × 倍率）', UI.numInput('name="price_multiplier"', c.price_multiplier)) +
      UI.field('品牌名稱', UI.text('brand_name', c.brand_name)) +
      UI.field('每日提醒時間（0–23 點）', UI.numInput('name="reminder_hour" inputmode="numeric"', c.reminder_hour === undefined ? 9 : c.reminder_hour)) +
      UI.field('聊天記錄用的 Gemini 模型', UI.text('gemini_model', c.gemini_model || '', 'list="model-list" autocomplete="off"') +
        '<datalist id="model-list"></datalist><div class="hint">目前的模型忙碌或下架時，會自動改用其他 flash 模型。</div>') +
      '<button class="btn primary block" data-savecfg>儲存</button>' +
      '<div class="hint">時薪變更只影響之後的生產；已記錄的作品成本不變。</div></div>' +
      '<div class="section-title">通路與手續費</div><div data-ch></div>' +
      '<button class="btn ghost block" data-addch>＋ 新增通路</button>' +
      '<div class="hint">手續費 = 售價 × 費率 + 每筆固定費用。請依各平台最新公告填寫。</div>' +
      (Api.mode !== 'mock' ? '<div class="section-title">管理者與 LINE</div><div data-members>' + UI.skeleton(2) + '</div>' : '') +
      (Api.mode === 'mock' ? '<div class="section-title">模擬模式工具</div><div class="card">' +
        '<p class="hint" style="margin-top:0">資料只存在這個瀏覽器。正式使用時會改存 Google Sheets。</p>' +
        '<button class="btn block" data-demo>清空並載入示範資料</button>' +
        '<button class="btn danger block mt" data-clear>清空所有資料</button></div>' : '') +
      (Api.mode === 'dev' ? '<div class="section-title">開發模式</div><div class="card">' +
        '<button class="btn danger block" data-logout>移除這台裝置的開發金鑰</button></div>' : '')
    );
    self.drawChannels();
    if (Api.mode !== 'mock') self.loadMembers();
    if (Api.mode !== 'mock') {
      // 填入這把金鑰可用的模型，方便挑選
      Api.call('chat.models', {}).then(function (r) {
        var dl = document.getElementById('model-list');
        if (dl) dl.innerHTML = r.models.filter(function (x) { return /flash|pro/.test(x) && !/tts|image|audio/.test(x); })
          .map(function (x) { return '<option>' + UI.esc(x); }).join('');
      }, function () {});
    }
    m.querySelector('[data-savecfg]').onclick = function () {
      App.run('config.save', UI.formData(m.querySelector('[data-cfg]'))).then(function () {
        UI.toast('設定已儲存', 'ok');
      });
    };
    m.querySelector('[data-addch]').onclick = function () { self.editChannel(null); };
    var demo = m.querySelector('[data-demo]');
    if (demo) demo.onclick = function () {
      UI.confirm({ title: '載入示範資料', message: '會清空目前的模擬資料，再放入幾筆示範的材料、配方、生產與銷售。', ok: '載入' }).then(function (y) {
        if (!y) return;
        Api.mockReset(true);
        Api.call('bootstrap').then(function () { UI.toast('已載入示範資料', 'ok'); location.replace('#/home'); });
      });
    };
    var clear = m.querySelector('[data-clear]');
    if (clear) clear.onclick = function () {
      UI.confirm({ title: '清空資料', message: '模擬模式的所有資料都會刪除，無法復原。', ok: '清空', danger: true }).then(function (y) {
        if (!y) return;
        Api.mockReset(false);
        Api.call('bootstrap').then(function () { UI.toast('已清空', 'ok'); location.replace('#/home'); });
      });
    };
    var lo = m.querySelector('[data-logout]');
    if (lo) lo.onclick = function () { localStorage.removeItem(Api.DEV_KEY); location.reload(); };
  },

  loadMembers: function () {
    var self = this;
    Api.call('members.list', {}).then(function (r) {
      var el = document.querySelector('[data-members]');
      if (!el) return;
      var ok = function (b) { return b ? '<span class="badge green">已設定</span>' : '<span class="badge red">未設定</span>'; };
      el.innerHTML = '<div class="card">' +
        '<div class="kv"><span class="k">LINE 存取權杖</span><span class="v">' + ok(r.line_ready.token) + '</span></div>' +
        '<div class="kv"><span class="k">LINE Webhook 密碼</span><span class="v">' + ok(r.line_ready.webhook) + '</span></div>' +
        '<div class="kv"><span class="k">Gemini 金鑰</span><span class="v">' + ok(r.line_ready.gemini) + '</span></div>' +
        '<div class="kv"><span class="k">LINE 登入（LIFF）</span><span class="v">' + ok(r.line_ready.login && HMS_CONFIG.LIFF_ID) + '</span></div>' +
        '<div class="kv"><span class="k">開發模式（開發金鑰登入）</span><span class="v">' +
          (r.line_ready.dev_mode ? '<span class="badge half">開啟中</span>' : '<span class="badge green">已關閉</span>') + '</span></div>' +
        (r.line_ready.dev_mode && Api.mode === 'liff' ? '<button class="btn danger block mt" data-devoff>關閉開發模式</button>' +
          '<div class="hint">LINE 登入確認可用後就關掉，之後只能從 LINE 開啟管理頁面。</div>' : '') +
        '<div class="field mt"><label>LINE Channel access token' + (r.line_ready.token ? '（已設定，要更換才需要貼）' : '') + '</label>' +
        '<input class="input" type="password" data-token autocomplete="off" placeholder="從 LINE Developers 複製貼上"></div>' +
        '<button class="btn primary block" data-linesetup>' + (r.line_ready.token ? '重新設定並測試 Webhook' : '連線 LINE 並設定 Webhook') + '</button>' +
        '<div data-lineresult></div></div>' +
        (r.members.length ? r.members.map(function (m) {
          return '<div class="item" style="cursor:default">' + UI.thumb(m.alias || '?', '', 'sm') +
            '<div class="body"><div class="name">' + UI.esc(m.alias || '（未命名）') + (m.user_id === r.me ? '<span class="badge">我</span>' : '') + '</div>' +
            '<div class="sub mono">' + UI.esc(m.user_id.slice(0, 12)) + '…</div></div>' +
            (m.user_id === r.me ? '' : '<button class="btn sm danger" data-rm="' + UI.esc(m.user_id) + '">移除</button>') + '</div>';
        }).join('') : '<div class="card muted">還沒有管理者。產生邀請碼，請家人在 LINE 傳給官方帳號。</div>') +
        '<button class="btn primary block" data-invite>產生邀請碼</button>' +
        '<div class="hint">家人加官方帳號好友後，傳「綁定 邀請碼」就會成為管理者。邀請碼 30 分鐘內有效，只能用一次。</div>';
      var devoff = el.querySelector('[data-devoff]');
      if (devoff) devoff.onclick = function () {
        UI.confirm({ title: '關閉開發模式', message: '關閉後，開發金鑰就不能再登入，只能從 LINE 開啟管理頁面。要重新開啟需到 GAS 編輯器執行 enableDevMode。', ok: '關閉', danger: true }).then(function (y) {
          if (!y) return;
          App.run('dev.disable', {}).then(function () { UI.toast('開發模式已關閉', 'ok'); self.loadMembers(); });
        });
      };
      el.querySelector('[data-linesetup]').onclick = function () {
        var token = el.querySelector('[data-token]').value.trim();
        UI.busy(true);
        Api.call('line.setup', { token: token, exec_url: HMS_CONFIG.GAS_URL }).then(function (x) {
          UI.busy(false);
          el.querySelector('[data-token]').value = '';
          el.querySelector('[data-lineresult]').innerHTML = '<div class="' + (x.test.success ? 'mock-banner' : 'warn') + ' mt">' +
            '官方帳號：<b>' + UI.esc(x.bot.name) + '</b>（' + UI.esc(x.bot.basic_id) + '）<br>' +
            'Webhook 測試：' + (x.test.success ? '✅ 成功' : '❌ 失敗 ' + UI.esc(x.test.status + ' ' + x.test.reason + ' ' + x.test.detail)) + '<br>' +
            '「Use webhook」：' + (x.webhook_active ? '✅ 已開啟' : '⚠️ 尚未開啟，請到 LINE Developers → Messaging API 分頁打開') + '</div>';
          UI.toast('LINE 設定完成', 'ok');
        }, function (e) {
          UI.busy(false);
          UI.toast(e.message, 'bad');
        });
      };
      el.querySelector('[data-invite]').onclick = function () {
        Api.call('members.invite', {}).then(function (x) {
          var sh = UI.sheet({
            title: '邀請碼',
            body: '<div class="card" style="text-align:center"><div style="font-size:44px;font-weight:800;letter-spacing:8px">' + UI.esc(x.code) + '</div>' +
              '<p class="hint">請家人在 LINE 官方帳號傳：</p><p class="mono" style="font-size:18px">綁定 ' + UI.esc(x.code) + '</p>' +
              '<p class="hint">' + x.minutes + ' 分鐘內有效，只能用一次。</p></div>',
            foot: '<button class="btn primary" data-close>完成</button>',
            onClose: function () { self.loadMembers(); }
          });
        }, function (e) { UI.toast(e.message, 'bad'); });
      };
      el.querySelectorAll('[data-rm]').forEach(function (b) {
        b.onclick = function () {
          UI.confirm({ title: '移除管理者', message: '移除後對方在 LINE 傳的訊息會被當成客人訊息，也無法開啟管理頁面。', ok: '移除', danger: true }).then(function (y) {
            if (!y) return;
            App.run('members.remove', { user_id: b.getAttribute('data-rm') }).then(function () { UI.toast('已移除', 'ok'); self.loadMembers(); });
          });
        };
      });
    }, function (e) {
      var el = document.querySelector('[data-members]');
      if (el) el.innerHTML = '<div class="err">' + UI.esc(e.message) + '</div>';
    });
  },

  drawChannels: function () {
    var self = this;
    var el = document.querySelector('[data-ch]');
    el.innerHTML = App.data.channels.map(function (c, i) {
      return '<div class="item" data-i="' + i + '"><div class="body"><div class="name">' + UI.esc(c.channel) + '</div>' +
        '<div class="sub">費率 ' + Math.round(c.fee_rate * 1000) / 10 + '%' + (c.fixed_fee ? '・每筆 ' + UI.money(c.fixed_fee) : '') + '</div></div>' + ICONS.chev + '</div>';
    }).join('');
    el.querySelectorAll('[data-i]').forEach(function (it) {
      it.onclick = function () { self.editChannel(App.data.channels[+it.getAttribute('data-i')]); };
    });
  },

  editChannel: function (c) {
    var self = this;
    var isNew = !c;
    c = c || { channel: '', fee_rate: 0, fixed_fee: 0 };
    var sh = UI.sheet({
      title: isNew ? '新增通路' : c.channel,
      body: '<div class="card">' +
        (isNew ? UI.field('通路名稱', UI.text('channel', '')) : '') +
        UI.field('手續費率（%）', '<div class="unit-input">' + UI.numInput('name="rate"', Math.round(c.fee_rate * 1000) / 10) + '<span class="u">%</span></div>') +
        UI.field('每筆固定費用', '<div class="unit-input"><span class="u">$</span>' + UI.numInput('name="fixed_fee" inputmode="numeric"', c.fixed_fee) + '</div>') +
        '</div>',
      foot: (isNew ? '' : '<button class="btn danger" data-del>刪除</button>') + '<button class="btn primary" data-save>儲存</button>'
    });
    sh.el.querySelector('[data-save]').onclick = function () {
      var f = UI.formData(sh.body);
      App.run('channel.save', { channel: isNew ? f.channel : c.channel, fee_rate: UI.n(f.rate) / 100, fixed_fee: f.fixed_fee || 0 }).then(function () {
        sh.close();
        UI.toast('已儲存', 'ok');
        self.drawChannels();
      });
    };
    var del = sh.el.querySelector('[data-del]');
    if (del) del.onclick = function () {
      App.run('channel.save', { channel: c.channel, fee_rate: 0, fixed_fee: 0, delete: true }).then(function () {
        sh.close();
        UI.toast('已刪除通路 ' + c.channel, 'ok');
        self.drawChannels();
      });
    };
  }
};
