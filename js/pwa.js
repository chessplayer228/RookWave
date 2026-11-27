/**
 * pwa.js — Регистрация Service Worker, кнопка «Установить», обновления.
 */
(function (global) {
  'use strict';
  const App = (global.ChessApp = global.ChessApp || {});

  App.initPWA = function () {
    const s = App.state;
    const D = App.dom;

    // ==================== INSTALL PROMPT ====================
    global.addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      s.deferredInstallPrompt = e;
      D.btnInstall.style.display = 'inline-block';
    });

    D.btnInstall.addEventListener('click', async () => {
      if (!s.deferredInstallPrompt) return;
      s.deferredInstallPrompt.prompt();
      await s.deferredInstallPrompt.userChoice;
      s.deferredInstallPrompt = null;
      D.btnInstall.style.display = 'none';
    });

    global.addEventListener('appinstalled', () => {
      D.btnInstall.style.display = 'none';
    });

    // ==================== SERVICE WORKER ====================
    if ('serviceWorker' in navigator &&
        (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      global.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  };
})(window);
