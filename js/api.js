/**
 * Api — 呼叫後端
 *   mock：在瀏覽器內載入與 GAS 相同的計算程式，資料存在 localStorage
 *   dev ：呼叫 GAS，以開發金鑰驗證（還沒有 LINE 帳號時用）
 *   liff：呼叫 GAS，以 LIFF ID Token 驗證
 */
var Api = {
  mode: null,
  idToken: null,
  devKey: null,
  MOCK_KEY: 'hms_mock_db',
  DEV_KEY: 'hms_dev_key',

  init: function () {
    var params = new URLSearchParams(location.search);
    var cfg = HMS_CONFIG;
    if (params.get('devkey')) {
      localStorage.setItem(Api.DEV_KEY, params.get('devkey'));
      params.delete('devkey');
      history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash);
    }
    if (params.get('mock') === '1' || !cfg.GAS_URL) {
      Api.mode = 'mock';
      return Api._initMock();
    }
    if (cfg.LIFF_ID && window.liff === undefined) {
      return Api._loadScript('https://static.line-scdn.net/liff/edge/2/sdk.js').then(Api._initLiff, function () {
        return Api._initDev();
      });
    }
    return cfg.LIFF_ID ? Api._initLiff() : Api._initDev();
  },

  _initLiff: function () {
    return liff.init({ liffId: HMS_CONFIG.LIFF_ID }).then(function () {
      if (!liff.isLoggedIn()) {
        // 不在 LINE 裡開啟、又有開發金鑰 → 用開發模式
        if (localStorage.getItem(Api.DEV_KEY)) return Api._initDev();
        liff.login({ redirectUri: location.href });
        return new Promise(function () {}); // 轉址中
      }
      Api.mode = 'liff';
      Api.idToken = liff.getIDToken();
    });
  },

  _initDev: function () {
    Api.mode = 'dev';
    Api.devKey = localStorage.getItem(Api.DEV_KEY);
    if (!Api.devKey) {
      var e = new Error('需要從 LINE 開啟，或輸入開發金鑰');
      e.needKey = true;
      return Promise.reject(e);
    }
    return Promise.resolve();
  },

  _loadScript: function (src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('無法載入 ' + src)); };
      document.head.appendChild(s);
    });
  },

  _initMock: function () {
    var files = ['Util.js', 'Schema.js', 'Db.js', 'InventoryService.js', 'MaterialService.js',
      'RecipeService.js', 'WorkService.js', 'SaleService.js', 'CustomerService.js', 'OrderService.js', 'StatsService.js', 'DateResolver.js', 'LLMParser.js', 'ChatService.js', 'MemberService.js', 'ApiRouter.js'];
    var chain = Promise.resolve();
    files.forEach(function (f) {
      chain = chain.then(function () { return Api._loadScript(HMS_CONFIG.SHARED_PATH + f); });
    });
    return chain
      .then(function () { return Api._loadScript('js/mock/MemoryBackend.js'); })
      .then(function () { return Api._loadScript('js/mock/seed.js'); })
      .then(function () {
        var saved = localStorage.getItem(Api.MOCK_KEY);
        HMS_BACKEND = new MemoryBackend(saved ? JSON.parse(saved) : {}, Api.MOCK_KEY);
        HMS_CTX.user = 'mock';
        HMS_CTX.alias = '模擬使用者';
        if (!ConfigService.channels().length) {
          DEFAULT_CHANNELS.forEach(function (c) { Db.insert('Channels', { channel: c[0], fee_rate: c[1], fixed_fee: c[2] }); });
        }
      });
  },

  mockReset: function (withDemo) {
    localStorage.removeItem(Api.MOCK_KEY);
    HMS_BACKEND = new MemoryBackend({}, Api.MOCK_KEY);
    if (withDemo) seedDemo();
    else DEFAULT_CHANNELS.forEach(function (c) { Db.insert('Channels', { channel: c[0], fee_rate: c[1], fixed_fee: c[2] }); });
    HMS_BACKEND._save();
  },

  /** 呼叫動作 → Promise<result>；有 data 時更新 App.data */
  call: function (action, payload) {
    var p;
    if (Api.mode === 'mock') {
      p = new Promise(function (resolve) {
        setTimeout(function () {
          // 深拷貝，模擬經過網路的資料
          resolve(JSON.parse(JSON.stringify(ApiRouter.handle(action, payload || {}))));
        }, 120);
      });
    } else {
      p = fetch(HMS_CONFIG.GAS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: action, payload: payload || {}, idToken: Api.idToken, devKey: Api.devKey }),
        redirect: 'follow'
      }).then(function (r) {
        if (!r.ok) throw new Error('連線失敗（' + r.status + '）');
        return r.json();
      }, function () {
        throw new Error('網路連線失敗，請稍後再試');
      });
    }
    return p.then(function (res) {
      if (!res.ok) {
        var e = new Error(res.error || '發生錯誤');
        e.auth = !!res.auth;
        e.userId = res.user_id;
        // LINE 登入過期：重新登入一次（會轉址回這一頁）
        if (e.auth && Api.mode === 'liff' && /過期|未登入/.test(e.message) && !sessionStorage.getItem('hms_relogin')) {
          sessionStorage.setItem('hms_relogin', '1');
          liff.login({ redirectUri: location.href });
          return new Promise(function () {});
        }
        // 開發模式已關閉：丟掉舊的開發金鑰，改用 LINE 登入
        if (e.auth && Api.mode === 'dev' && /開發金鑰無效|開發模式已關閉/.test(e.message) && HMS_CONFIG.LIFF_ID) {
          localStorage.removeItem(Api.DEV_KEY);
          location.reload();
          return new Promise(function () {});
        }
        throw e;
      }
      if (Api.mode === 'liff') sessionStorage.removeItem('hms_relogin');
      if (res.data) App.setData(res.data);
      return res.result;
    });
  }
};
