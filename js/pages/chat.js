/**
 * 聊天測試：在 LIFF 裡模擬 LINE 聊天快速記錄（走同一套 ChatService 與 Gemini）
 * 對話只存在這次開啟的頁面；寫入的資料是真的。
 */
App.pages.chat = {
  tab: 'more', sub: true,
  log: [], quick: [],
  render: function () {
    var self = this;
    App.header('聊天測試', { back: '#/more', action: '<button class="btn sm" data-reset style="margin-right:4px">清除</button>' });
    if (Api.mode === 'mock') {
      App.main('<div class="center-page"><h2>需要連到 Google</h2><p class="muted">聊天記錄要用 Gemini 解析，金鑰放在 GAS 上，模擬模式無法使用。<br>請用開發金鑰或 LINE 登入後再試。</p></div>');
      return;
    }
    if (!self.log.length) {
      self.log.push({ who: 'bot', text: '這裡和 LINE 官方帳號的聊天一樣：直接打一句話記錄，例如\n「今天在小毛線行買了灰色羊毛線 5 球 600」\n打「怎麼用」看更多例句。\n\n⚠️ 這裡寫入的是真實資料。' });
    }
    App.main('<div class="chat" data-log></div>');
    App.bar('<div data-quick class="chips" style="padding-bottom:6px"></div>' +
      '<div class="row"><input class="input" data-input placeholder="輸入訊息…" enterkeyhint="send" style="flex:1">' +
      '<button class="btn primary" data-send style="flex:none">送出</button></div>');
    document.body.classList.add('has-bar');
    self.draw();
    var input = document.querySelector('[data-input]');
    document.querySelector('[data-send]').onclick = function () { self.send(input.value); };
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); self.send(input.value); }
    });
    document.querySelector('[data-reset]').onclick = function () {
      Api.call('chat.reset', {}).catch(function () {});
      self.log = []; self.quick = [];
      self.render();
    };
  },

  draw: function () {
    var el = document.querySelector('[data-log]');
    if (!el) return;
    el.innerHTML = this.log.map(function (m) {
      return '<div class="bubble ' + m.who + '">' + UI.esc(m.text) + '</div>';
    }).join('');
    var q = document.querySelector('[data-quick]');
    var self = this;
    q.innerHTML = this.quick.map(function (l, i) { return '<button class="chip" data-q="' + i + '">' + UI.esc(l) + '</button>'; }).join('');
    q.style.display = this.quick.length ? '' : 'none';
    q.querySelectorAll('[data-q]').forEach(function (b) {
      b.onclick = function () { self.send(self.quick[+b.getAttribute('data-q')]); };
    });
    window.scrollTo(0, document.body.scrollHeight);
  },

  send: function (text) {
    var self = this;
    text = String(text || '').trim();
    if (!text || self.busy) return;
    self.busy = true;
    var input = document.querySelector('[data-input]');
    if (input) input.value = '';
    self.log.push({ who: 'me', text: text });
    self.log.push({ who: 'bot typing', text: '處理中…' });
    self.quick = [];
    self.draw();
    Api.call('chat.simulate', { text: text }).then(function (replies) {
      self.log.pop();
      (replies || []).forEach(function (r) { self.log.push({ who: 'bot', text: r.text }); });
      if (!replies || !replies.length) self.log.push({ who: 'bot', text: '（沒有回覆）' });
      var last = replies && replies[replies.length - 1];
      self.quick = last && last.quick ? last.quick : [];
    }, function (e) {
      self.log.pop();
      self.log.push({ who: 'bot', text: '⚠️ ' + e.message });
    }).then(function () {
      self.busy = false;
      if (App.route.name === 'chat') self.draw();
    });
  }
};
