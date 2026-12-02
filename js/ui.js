/**
 * UI — 共用畫面元件：跳脫、格式、縮圖、提示條、確認框、選擇器
 */
var ICONS = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  chev: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#c4bbb0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  recipe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
  yarn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M6 8c4 1 8 5 9 11M9 4.5c3 3 6 9 6 9M4.5 13c3-1 9 1 12 6"/></svg>',
  sale: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>'
};

var UI = {
  esc: function (s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },
  n: function (v) {
    var x = Number(String(v === null || v === undefined ? '' : v).replace(/,/g, ''));
    return isFinite(x) ? x : 0;
  },
  /** 金額：$1,234 */
  money: function (v) {
    var n = Math.round(UI.n(v));
    return (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('zh-TW');
  },
  /** 單價、成本：小於 100 顯示到 1–2 位小數 */
  cost: function (v) {
    var n = UI.n(v);
    if (Math.abs(n) >= 100) return UI.money(n);
    var d = Math.abs(n) < 1 ? 2 : 1;
    return '$' + (Math.round(n * Math.pow(10, d)) / Math.pow(10, d));
  },
  qty: function (v) {
    return String(Math.round(UI.n(v) * 100) / 100);
  },
  today: function () {
    return new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  },
  _palette: ['#c98b6b', '#8fa98a', '#b49bc8', '#d1a65a', '#7fa3b8', '#c97b84', '#9c8f7a', '#6fae9f'],
  /**
   * 照片網址：Drive 縮圖網址改成直接讀 Google 圖片伺服器（lh3），
   * 避開 drive.google.com 的轉址（LINE 內建瀏覽器常載入失敗）
   */
  imgUrl: function (url) {
    var m = String(url || '').match(/drive\.google\.com\/(?:thumbnail\?id=|file\/d\/|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
    return m ? 'https://lh3.googleusercontent.com/d/' + m[1] + '=w1000' : String(url || '');
  },
  /** <img>：先試 lh3，失敗改用原網址，再失敗顯示 fallback 文字 */
  img: function (url, fallbackText) {
    var a = UI.imgUrl(url), b = String(url || '');
    return '<img src="' + UI.esc(a) + '" alt="" referrerpolicy="no-referrer" data-alt="' + UI.esc(b !== a ? b : '') + '" data-fb="' + UI.esc(fallbackText || '') + '" onerror="UI.imgError(this)">';
  },
  imgError: function (el) {
    var alt = el.getAttribute('data-alt');
    if (alt) { el.setAttribute('data-alt', ''); el.src = alt; return; }
    var fb = el.getAttribute('data-fb');
    var p = el.parentNode;
    if (p) p.innerHTML = fb ? '<span class="muted" style="font-size:12px;text-align:center">' + UI.esc(fb) + '</span>' : '';
  },
  thumb: function (name, url, cls) {
    var c = cls ? ' ' + cls : '';
    if (url) return '<div class="thumb' + c + '">' + UI.img(url) + '</div>';
    var s = String(name || '?');
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return '<div class="thumb' + c + '" style="background:' + UI._palette[h % UI._palette.length] + '">' + UI.esc(s.charAt(0)) + '</div>';
  },
  skeleton: function (n) {
    var s = '';
    for (var i = 0; i < (n || 5); i++) s += '<div class="skel"></div>';
    return s;
  },
  numInput: function (attrs, value, cls) {
    return '<input class="input' + (cls ? ' ' + cls : '') + '" type="text" inputmode="decimal" autocomplete="off" ' + attrs +
      ' value="' + UI.esc(value === undefined || value === null ? '' : value) + '">';
  },

  toast: function (msg, type) {
    var old = document.querySelector('.toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.className = 'toast' + (type ? ' ' + type : '');
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, type === 'bad' ? 4500 : 3000);
  },

  _busyEl: null,
  busy: function (on) {
    if (on && !UI._busyEl) {
      UI._busyEl = document.createElement('div');
      UI._busyEl.className = 'busy';
      UI._busyEl.innerHTML = '<div class="spinner"></div>';
      document.body.appendChild(UI._busyEl);
    } else if (!on && UI._busyEl) {
      UI._busyEl.remove();
      UI._busyEl = null;
    }
  },

  /** 底部彈出面板；回傳 { el, body, close } */
  sheet: function (opts) {
    var ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = '<div class="sheet' + (opts.full ? ' full' : '') + '">' +
      (opts.title !== undefined ? '<div class="sh-head"><h2>' + UI.esc(opts.title) + '</h2><button class="icon-btn" data-close aria-label="關閉">' + ICONS.close + '</button></div>' : '') +
      '<div class="sh-body">' + (opts.body || '') + '</div>' +
      (opts.foot ? '<div class="sh-foot">' + opts.foot + '</div>' : '') + '</div>';
    document.body.appendChild(ov);
    document.body.style.overflow = 'hidden';
    var closed = false;
    function close(v) {
      if (closed) return;
      closed = true;
      ov.remove();
      if (!document.querySelector('.overlay')) document.body.style.overflow = '';
      if (opts.onClose) opts.onClose(v);
    }
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-close]')) close();
    });
    return { el: ov, body: ov.querySelector('.sh-body'), close: close };
  },

  /** 確認框 → Promise<boolean> */
  confirm: function (opts) {
    return new Promise(function (resolve) {
      var s = UI.sheet({
        body: '<div class="dialog"><h2>' + UI.esc(opts.title || '確認') + '</h2>' +
          '<div class="msg">' + (opts.html || UI.esc(opts.message || '')) + '</div></div>',
        foot: '<button class="btn" data-no>取消</button><button class="btn ' + (opts.danger ? 'danger' : 'primary') + '" data-yes>' + UI.esc(opts.ok || '確定') + '</button>',
        onClose: function (v) { resolve(!!v); }
      });
      s.el.querySelector('[data-no]').onclick = function () { s.close(false); };
      s.el.querySelector('[data-yes]').onclick = function () { s.close(true); };
    });
  },

  /**
   * 打字即搜尋的選擇器 → Promise<item | {create: text} | null>
   * items: [{ id, name, sub, photo, badge, right, search }]
   * opts.create: 文字 → 允許「新增」選項時的標籤函式
   */
  pick: function (opts) {
    return new Promise(function (resolve) {
      var s = UI.sheet({
        title: opts.title || '選擇', full: true,
        body: '<div class="search" style="position:sticky;top:0;background:var(--bg);padding-top:2px;z-index:1">' + ICONS.search +
          '<input class="input" type="search" placeholder="' + UI.esc(opts.placeholder || '輸入名稱搜尋') + '" data-q></div><div data-list></div>',
        onClose: function (v) { resolve(v || null); }
      });
      var input = s.el.querySelector('[data-q]');
      var list = s.el.querySelector('[data-list]');
      function render() {
        var q = input.value.trim().toLowerCase();
        var items = opts.items.filter(function (it) {
          return !q || UI.fuzzy((it.search || it.name + ' ' + (it.sub || '')).toLowerCase(), q);
        });
        var html = '';
        if (opts.create && q && !opts.items.some(function (it) { return it.name.toLowerCase() === q; })) {
          html += '<div class="item" data-create><div class="thumb sm" style="background:var(--primary)">＋</div><div class="body"><div class="name">' +
            UI.esc(opts.create(input.value.trim())) + '</div></div></div>';
        }
        html += items.map(function (it, i) {
          return '<div class="item" data-i="' + opts.items.indexOf(it) + '">' + UI.thumb(it.name, it.photo, 'sm') +
            '<div class="body"><div class="name">' + UI.esc(it.name) + (it.badge || '') + '</div>' +
            (it.sub ? '<div class="sub">' + it.sub + '</div>' : '') + '</div>' +
            (it.right ? '<div class="right">' + it.right + '</div>' : '') + '</div>';
        }).join('');
        if (!html) html = '<div class="empty">' + UI.esc(opts.emptyText || '沒有符合的項目') + '</div>';
        list.innerHTML = html;
      }
      input.addEventListener('input', render);
      list.addEventListener('click', function (e) {
        var c = e.target.closest('[data-create]');
        if (c) return s.close({ create: input.value.trim() });
        var it = e.target.closest('[data-i]');
        if (it) s.close(opts.items[+it.getAttribute('data-i')]);
      });
      render();
      input.focus({ preventScroll: true });
    });
  },

  /** 打字搜尋：每個字依序出現即算符合（「灰羊毛線」可找到「灰色羊毛線」） */
  fuzzy: function (text, q) {
    q = q.replace(/\s+/g, '');
    if (text.indexOf(q) >= 0) return true;
    var j = 0;
    for (var i = 0; i < text.length && j < q.length; i++) if (text[i] === q[j]) j++;
    return j === q.length;
  },

  /**
   * 照片欄位：縮圖＋上傳按鈕（存到 Google Drive）
   * kind: material | product | work；id 為空（尚未儲存）時只提示先儲存
   * 模擬模式沒有 Drive，只保留照片網址欄位
   */
  photoField: function (kind, id, url, name) {
    var preview = '<div class="photo-prev" data-photo-prev>' + (url ? UI.img(url, '暫時無法預覽') : '<span class="muted">尚無照片</span>') + '</div>';
    if (Api.mode === 'mock') {
      return UI.field('照片網址', UI.text(name || 'photo_url', url, 'placeholder="https://…"'));
    }
    if (!id) return UI.field('照片', '<div class="hint" style="margin:0">儲存後就能上傳照片</div>');
    return UI.field('照片', '<div class="photo-row">' + preview +
      '<label class="btn sm"><input type="file" accept="image/*" data-photo-file data-kind="' + kind + '" data-id="' + UI.esc(id) + '" hidden>' +
      (url ? '換一張' : '上傳照片') + '</label></div>');
  },

  /** 綁定容器內的照片上傳；onDone(url) 上傳成功後呼叫 */
  bindPhoto: function (root, onDone) {
    root.querySelectorAll('[data-photo-file]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var file = inp.files && inp.files[0];
        if (!file) return;
        UI.busy(true);
        var local = '';
        UI.shrinkImage(file, 1280, 0.85).then(function (dataUrl) {
          local = dataUrl;
          return Api.call('photo.upload', { kind: inp.getAttribute('data-kind'), id: inp.getAttribute('data-id'), data: dataUrl, mime: 'image/jpeg' });
        }).then(function (r) {
          UI.busy(false);
          // 直接用手機上剛選的照片當預覽，不必等雲端
          var prev = root.querySelector('[data-photo-prev]');
          if (prev) prev.innerHTML = '<img src="' + local + '" alt="">';
          UI.toast('照片已上傳', 'ok');
          if (onDone) onDone(r.url);
        }, function (e) {
          UI.busy(false);
          UI.toast(e.message, 'bad');
        });
        inp.value = '';
      });
    });
  },

  /** 讀取圖片並縮到最長邊 max，輸出 JPEG dataURL */
  shrinkImage: function (file, max, quality) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        var g = c.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('無法讀取這張圖片')); };
      img.src = url;
    });
  },

  /** 讀取容器內所有 [name] 欄位成物件 */
  formData: function (root) {
    var o = {};
    root.querySelectorAll('[name]').forEach(function (el) {
      if (el.type === 'checkbox') o[el.name] = el.checked;
      else o[el.name] = el.value.trim();
    });
    return o;
  },

  field: function (label, inner) {
    return '<div class="field"><label>' + UI.esc(label) + '</label>' + inner + '</div>';
  },
  text: function (name, value, attrs) {
    return '<input class="input" type="text" name="' + name + '" value="' + UI.esc(value) + '" ' + (attrs || '') + '>';
  }
};
