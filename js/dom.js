/**
 * dom.js — Кешированные ссылки на DOM-элементы.
 * Инициализируются один раз при boot().
 */
(function (global) {
  'use strict';
  const App = (global.ChessApp = global.ChessApp || {});

  App.dom = {};

  App.initDom = function () {
    const $ = id => document.getElementById(id);
    const $$ = sel => document.querySelectorAll(sel);

    App.dom = {
      // Board & Pieces
      boardGrid: $('board-grid'),
      boardSvg: $('board-svg'),
      boardWrap: $('board-wrap'),
      evalBar: $('eval-bar'),
      evalFill: $('eval-fill'),
      evalTop: $('eval-top'),
      evalBottom: $('eval-bottom'),

      // Players & Captured pieces
      topPlayerName: $('top-player-name'),
      topCaptured: $('top-captured'),
      topMaterialDiff: $('top-material-diff'),
      bottomPlayerName: $('bottom-player-name'),
      bottomCaptured: $('bottom-captured'),
      bottomMaterialDiff: $('bottom-material-diff'),

      // Engine status
      sfDot: $('sf-dot'),
      sfStatus: $('sf-status'),
      sfSpeed: $('sf-speed'),

      // Sliders & Styles
      depthSlider: $('depth-slider'),
      depthVal: $('depth-val'),
      linesSlider: $('lines-slider'),
      linesVal: $('lines-val'),
      styleBar: $('style-bar'),

      // PV Lines & Moves
      pvList: $('pv-list'),
      movesList: $('moves-list'),
      plyCounter: $('ply-counter'),
      navMoveIndicator: $('nav-move-indicator'),
      navMoveSan: $('nav-move-san'),
      navMoveBadge: $('nav-move-badge'),
      navMoveEval: $('nav-move-eval'),
      userNote: $('user-note'),

      // Tabs — now screens controlled by bottom nav
      tabBtns: $$('.bnav-btn'),
      tabPanels: $$('.screen'),

      // Review & Accuracy
      btnReview: $('btn-review'),
      btnCancelReview: $('btn-cancel-review'),
      reviewProgress: $('review-progress'),
      reviewFill: $('review-fill'),
      reviewSummary: $('review-summary'),
      accWhite: $('acc-white'),
      accBlack: $('acc-black'),
      accBarWhite: $('acc-bar-white'),
      accBarBlack: $('acc-bar-black'),
      catTable: $('cat-table'),

      // Coach
      coachHead: $('coach-head'),
      coachBadge: $('coach-badge'),
      coachMoveSan: $('coach-move-san'),
      coachText: $('coach-text'),
      coachActions: $('coach-actions'),
      btnCoachOpenReport: $('btn-coach-open-report'),
      moveEvalInfo: $('move-eval-info'),
      btnShowBest: $('btn-show-best'),
      btnPlayBest: $('btn-play-best'),

      // Graph & Opening
      openingName: $('opening-name'),
      evalChart: $('eval-chart'),

      // Controls
      btnFirst: $('btn-first'),
      btnPrev: $('btn-prev'),
      btnNext: $('btn-next'),
      btnLast: $('btn-last'),
      btnFlip: $('btn-flip'),
      btnReset: $('btn-reset'),
      btnSound: $('btn-sound'),
      btnInstall: $('btn-install'),
      btnImport: $('btn-import'),
      btnExport: $('btn-export'),

      // Modals
      importModal: $('import-modal'),
      importText: $('import-text'),
      btnCloseImport: $('btn-close-import'),
      btnCancelImport: $('btn-cancel-import'),
      btnDoImport: $('btn-do-import'),
      pgnFile: $('pgn-file'),
      exportModal: $('export-modal'),
      exportText: $('export-text'),
      exportGameInfo: $('export-game-info'),
      exportMoveInfo: $('export-move-info'),
      exportAnalysisCard: $('export-analysis-card'),
      exportAnalysisStatus: $('export-analysis-status'),
      btnExportAnalyze: $('btn-export-analyze'),
      exportReviewProgress: $('export-review-progress'),
      exportReviewFill: $('export-review-fill'),
      exportMovesBreakdown: $('export-moves-breakdown'),
      exportMovesCounter: $('export-moves-counter'),
      btnExportOpenReport: $('btn-export-open-report'),
      btnCloseExport: $('btn-close-export'),
      btnCopyPgn: $('btn-copy-pgn'),
      btnDownloadPgn: $('btn-download-pgn'),
      btnSharePgn: $('btn-share-pgn'),
      exportToast: $('export-toast'),

      // Game Report Modal (Chess.com style)
      cardOpenReport: $('card-open-report'),
      btnOpenReport: $('btn-open-report'),
      reportModal: $('report-modal'),
      reportModalContent: $('report-modal-content'),
      btnCloseReport: $('btn-close-report'),
      btnCopyReport: $('btn-copy-report'),
      btnReportCloseFooter: $('btn-report-close-footer'),
      promoModal: $('promo-modal'),
      promoGrid: $('promo-grid'),

      // Bottom Nav
      bottomNav: $('bottom-nav'),

      // Review HUD Banner
      reviewBanner: $('review-banner'),
      reviewBannerStatus: $('review-banner-status'),
      reviewBannerPly: $('review-banner-ply'),
      reviewBannerPct: $('review-banner-pct'),
      reviewBannerFill: $('review-banner-fill'),
      btnBannerCancel: $('btn-banner-cancel'),

      // Blocking Full-Game Analysis Overlay
      analysisOverlay: $('analysis-overlay'),
      overlayDepth: $('overlay-depth'),
      overlayStatus: $('overlay-status'),
      overlayPly: $('overlay-ply'),
      overlayTotal: $('overlay-total'),
      overlayPct: $('overlay-pct'),
      overlayFill: $('overlay-fill'),
      overlayError: $('overlay-error'),
      overlayErrorText: $('overlay-error-text'),
      btnOverlayCancel: $('btn-overlay-cancel'),
      btnOverlayErrorClose: $('btn-overlay-error-close')
    };
  };
})(window);
