/**
 * state.js — Глобальное состояние приложения.
 * Единый источник правды для всех модулей.
 */
(function (global) {
  'use strict';
  const App = (global.ChessApp = global.ChessApp || {});

  let savedEngine = 'sf10';
  try {
    const fromStorage = global.localStorage.getItem('rookwave_engine');
    if (fromStorage && App.ENGINES && App.ENGINES[fromStorage]) {
      savedEngine = fromStorage;
    }
  } catch (_) {}

  App.state = {
    startFen: App.START_FEN,
    historyMoves: [],
    currentPly: 0,
    flipped: false,
    selectedSq: null,
    legalTargets: [],
    pendingPromo: null,

    pgnHeaders: {},
    plyClocks: {},

    userNotes: {},
    plyAnalysis: {},
    customArrow: null,
    reviewAbort: false,
    isReviewed: false,
    isReviewing: false,
    analysisDepth: 16,
    deferredInstallPrompt: null,

    // Engine & evaluation status
    selectedEngine: savedEngine,
    isEvaluating: false,
    evaluatingPly: 0,

    // Throttling для PV рендера
    lastPvRenderTime: 0,
    pvRenderTimer: null
  };

  /**
   * Получить экземпляр Chess для данного полу-хода.
   */
  App.getChessAtPly = function (ply) {
    const s = App.state;
    const g = new global.Chess(s.startFen);
    for (let i = 0; i < ply && i < s.historyMoves.length; i++) {
      g.move({
        from: s.historyMoves[i].from,
        to: s.historyMoves[i].to,
        promotion: s.historyMoves[i].promotion || 'q'
      });
    }
    return g;
  };
})(window);
