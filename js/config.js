/**
 * 前端設定 — 部署前填入
 *
 * GAS_URL：GAS 網頁應用程式的 /exec 網址。留空 = 模擬模式（資料只存在瀏覽器，不連 Google）
 * LIFF_ID：LINE Developers 建立的 LIFF ID。留空時無法用 LINE 登入，可改用開發金鑰
 *
 * 網址參數：
 *   ?mock=1          強制模擬模式
 *   ?devkey=XXXX     以開發金鑰登入（金鑰會記在這台裝置，之後不必再帶）
 */
var HMS_CONFIG = {
  GAS_URL: 'https://script.google.com/macros/s/AKfycbxdUapJrimYKwVuHWa77_eaMCGf3IFSPQZ0Y_AxzvzsN6qI6Ly_3XSHTzjKbajKWyuO0A/exec',
  LIFF_ID: '2012935531-pr1Wq4WX',
  // 模擬模式要載入的共用程式（與 GAS 相同的計算邏輯）
  SHARED_PATH: '../gas/'
};
