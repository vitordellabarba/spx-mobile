// ==UserScript==
// @name         SPX Gestor (Cloud Run)
// @namespace    spx-gestor
// @version      2.1
// @match        *://spx.shopee.com.br/*
// @run-at       document-idle
// @inject-into  content
// @grant        none
// ==/UserScript==

(function () {
  if (window.top !== window.self) return;

  function showMsg(txt, bg) {
    var old = document.getElementById('spx-loader-msg');
    if (old) old.remove();
    if (!document.body) return;
    var el = document.createElement('div');
    el.id = 'spx-loader-msg';
    el.textContent = txt;
    el.style.cssText = 'position:fixed;bottom:24px;left:16px;right:16px;z-index:2147483647;background:' + (bg || '#111827') + ';color:#fff;padding:10px 14px;border-radius:8px;font:600 13px/1.3 -apple-system,sans-serif;text-align:center;box-shadow:0 4px 12px rgba(0,0,0,.25);';
    document.body.appendChild(el);
    return el;
  }

  var tries = 0;
  function inject() {
    if (document.getElementById('spx-suite-v6')) return;
    if (!document.body) {
      if (tries++ < 20) setTimeout(inject, 300);
      return;
    }
    if (document.getElementById('spx-gestor-cloud-js')) return;

    var msg = showMsg('SPX Loader v2.1: carregando Cloud Run...', '#111827');
    var s = document.createElement('script');
    s.id = 'spx-gestor-cloud-js';
    s.async = true;
    s.src = 'https://spx-gestor-3235795376.southamerica-east1.run.app/spx_mobile_suite_v6.js?t=' + Date.now();
    s.onload = function () {
      setTimeout(function () {
        if (document.getElementById('spx-suite-v6')) {
          if (msg) msg.remove();
        } else {
          showMsg('SPX Loader: script baixou, mas não abriu o app', '#B45309');
        }
      }, 800);
    };
    s.onerror = function () {
      showMsg('SPX Loader: bloqueado ao baixar do Cloud Run', '#D92D20');
    };
    document.body.appendChild(s);
  }

  inject();
})();
