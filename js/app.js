/**
 * app.js — Главный файл-бутстрап.
 * Инициализирует все модули и связывает UI-события.
 *
 * Порядок загрузки скриптов (defer):
 *   constants → sound → classifier → engine →
 *   state → dom → renderer → analysis → moves → pgn → input → pwa → app
 */
(function (global) {
  'use strict';

  function boot() {
    const App = global.ChessApp;
    if (!App || !global.Chess) {
      const st = document.getElementById('sf-status');
      if (st) st.textContent = 'Ошибка загрузки chess.js';
      return;
    }

    const { START_FEN, STYLES, SAMPLES } = App;

    // ==================== INIT DOM ====================
    App.initDom();
    const D = App.dom;
    const s = App.state;

    // ==================== SOUND ====================
    App.sound = new App.SoundFX();

    // ==================== ENGINE ====================
    App.engine = new App.StockfishEngine({
      onStatus(state, text) {
        if (D.sfDot) D.sfDot.className = 'status-dot ' + state;
        if (D.sfStatus) D.sfStatus.textContent = text;
        if (state === 'ready') App.Analysis.startLiveAnalysis();
      },
      onInfo(mpv, pvs, fen) {
        if (fen !== App.getChessAtPly(s.currentPly).fen()) return;
        if (mpv === 1 && pvs[1]) {
          const p1 = pvs[1];
          if (D.sfSpeed) D.sfSpeed.textContent = `d${p1.depth} • ${Math.round(p1.nps / 1000)} kN/s`;
          App.Renderer.updateEvalBar(p1.scoreCpWhite, p1.mateWhite);
          App.Analysis.saveLivePlyEval(s.currentPly, pvs, p1.depth >= 8);
          App.Renderer.renderArrows();
        }
        App.Analysis.schedulePvRender();
      },
      onBestMove(pvs, fen) {
        if (fen !== App.getChessAtPly(s.currentPly).fen()) return;
        s.isEvaluating = false;
        App.Analysis.saveLivePlyEval(s.currentPly, pvs, true);
        App.Renderer.renderPvList();
        App.Renderer.updateCoachCard();
        App.Renderer.renderMovesList();
        App.Renderer.renderBoard();
        App.Renderer.drawEvalChart();
      }
    });

    // ==================== BOTTOM NAV SWITCHING ====================
    const bottomNav = D.bottomNav;

    App.switchScreen = function (screenId) {
      if (!bottomNav) return;
      const btn = bottomNav.querySelector(`[data-screen="${screenId}"]`);
      if (btn) btn.click();
    };

    if (bottomNav) {
      bottomNav.addEventListener('click', e => {
        const btn = e.target.closest('.bnav-btn');
        if (!btn) return;
        const screenId = btn.dataset.screen;
        if (!screenId) return;

        // Update active button
        bottomNav.querySelectorAll('.bnav-btn').forEach(b => b.classList.toggle('active', b === btn));
        // Show/hide screens
        document.querySelectorAll('.screen').forEach(sc => sc.classList.toggle('active', sc.id === screenId));

        // Trigger re-renders for specific screens
        if (screenId === 'screen-review') {
          App.Renderer.updateCoachCard();
          if (Object.keys(s.plyAnalysis).length > 1) {
            App.Renderer.renderReviewSummary();
          }
          setTimeout(() => App.Renderer.drawEvalChart(), 40);
        } else if (screenId === 'screen-moves') {
          App.Renderer.renderMovesList();
        }
      });
    }

    // ==================== UI EVENTS ====================
    // Sound toggle
    if (D.btnSound) {
      D.btnSound.addEventListener('click', () => {
        App.sound.toggle();
        App.Renderer.updateSoundBtn();
      });
    }

    // Board Navigation
    if (D.btnFirst) D.btnFirst.addEventListener('click', () => { App.sound.unlock(); App.goToPly(0, true); });
    if (D.btnPrev) D.btnPrev.addEventListener('click', () => { App.sound.unlock(); App.goToPly(s.currentPly - 1, true); });
    if (D.btnNext) D.btnNext.addEventListener('click', () => { App.sound.unlock(); App.goToPly(s.currentPly + 1, true); });
    if (D.btnLast) D.btnLast.addEventListener('click', () => { App.sound.unlock(); App.goToPly(s.historyMoves.length, true); });

    // Keyboard navigation (← / →)
    global.addEventListener('keydown', e => {
      if (s.isReviewing) {
        e.preventDefault();
        return;
      }
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowLeft') {
        App.sound.unlock();
        App.goToPly(s.currentPly - 1, true);
      } else if (e.key === 'ArrowRight') {
        App.sound.unlock();
        App.goToPly(s.currentPly + 1, true);
      } else if (e.key === 'ArrowUp') {
        App.sound.unlock();
        App.goToPly(0, true);
      } else if (e.key === 'ArrowDown') {
        App.sound.unlock();
        App.goToPly(s.historyMoves.length, true);
      }
    });

    // Flip board
    if (D.btnFlip) {
      D.btnFlip.addEventListener('click', () => {
        s.flipped = !s.flipped;
        App.Renderer.renderBoard();
        if (s.plyAnalysis[s.currentPly]) {
          App.Renderer.updateEvalBar(s.plyAnalysis[s.currentPly].evalWhiteCp, s.plyAnalysis[s.currentPly].mateWhite);
        }
      });
    }

    // Reset game
    if (D.btnReset) {
      D.btnReset.addEventListener('click', () => {
        s.startFen = START_FEN;
        s.historyMoves = [];
        s.pgnHeaders = {};
        s.plyClocks = {};
        s.plyAnalysis = {};
        s.userNotes = {};
        if (D.reviewSummary) D.reviewSummary.style.display = 'none';
        App.goToPly(0, false);
      });
    }

    // Depth & Lines sliders
    if (D.depthSlider) {
      D.depthSlider.addEventListener('input', e => {
        App.engine.depth = parseInt(e.target.value, 10);
        s.analysisDepth = App.engine.depth;
        if (D.depthVal) D.depthVal.textContent = App.engine.depth;
      });
      D.depthSlider.addEventListener('change', () => {
        if (!s.isReviewed) {
          App.Analysis.startLiveAnalysis();
        }
      });
    }

    if (D.linesSlider) {
      D.linesSlider.addEventListener('input', e => {
        App.engine.lines = parseInt(e.target.value, 10);
        if (D.linesVal) D.linesVal.textContent = App.engine.lines;
      });
      D.linesSlider.addEventListener('change', () => App.Analysis.startLiveAnalysis());
    }

    // Playstyle bar
    if (D.styleBar) {
      D.styleBar.addEventListener('click', e => {
        const btn = e.target.closest('.style-chip') || e.target.closest('.style-btn');
        if (!btn) return;
        App.engine.style = btn.dataset.style;
        D.styleBar.querySelectorAll('.style-chip, .style-btn').forEach(b => b.classList.toggle('active', b === btn));
        App.Analysis.startLiveAnalysis();
      });
    }

    // User notes
    if (D.userNote) {
      D.userNote.addEventListener('input', () => {
        s.userNotes[s.currentPly] = D.userNote.value;
      });
    }

    // Coach actions
    if (D.btnShowBest) {
      D.btnShowBest.addEventListener('click', () => {
        const prev = s.plyAnalysis[s.currentPly - 1];
        if (prev && prev.bestUci) {
          s.customArrow = { from: prev.bestUci.slice(0, 2), to: prev.bestUci.slice(2, 4), color: '#22c55e' };
          App.Renderer.renderArrows();
        }
      });
    }

    if (D.btnPlayBest) {
      D.btnPlayBest.addEventListener('click', () => {
        App.sound.unlock();
        const prev = s.plyAnalysis[s.currentPly - 1];
        if (prev && prev.bestUci && s.currentPly > 0) {
          App.goToPly(s.currentPly - 1, false);
          App.playUciMove(prev.bestUci);
        }
      });
    }

    // Full Review
    if (D.btnReview) {
      D.btnReview.addEventListener('click', () => {
        App.Analysis.runFullReview();
      });
    }

    if (D.btnCancelReview) {
      D.btnCancelReview.addEventListener('click', () => {
        App.Analysis.cancelReview();
      });
    }

    if (D.btnBannerCancel) {
      D.btnBannerCancel.addEventListener('click', () => {
        App.Analysis.cancelReview();
      });
    }

    if (D.btnOverlayCancel) {
      D.btnOverlayCancel.addEventListener('click', () => {
        App.Analysis.cancelReview();
      });
    }

    if (D.btnOverlayErrorClose) {
      D.btnOverlayErrorClose.addEventListener('click', () => {
        App.Analysis.cancelReview();
      });
    }

    // Eval Chart Click (Seek to ply)
    if (D.evalChart) {
      D.evalChart.addEventListener('click', e => {
        const rect = D.evalChart.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const total = Math.max(1, s.historyMoves.length);
        const ratio = Math.max(0, Math.min(1, x / rect.width));
        const targetPly = Math.round(ratio * total);
        App.sound.unlock();
        App.goToPly(targetPly, true);
      });
    }

    // Import / Export Modals
    if (D.btnImport) D.btnImport.addEventListener('click', () => D.importModal && D.importModal.classList.add('open'));
    if (D.btnCloseImport) D.btnCloseImport.addEventListener('click', () => D.importModal && D.importModal.classList.remove('open'));
    if (D.btnCancelImport) D.btnCancelImport.addEventListener('click', () => D.importModal && D.importModal.classList.remove('open'));
    if (D.btnDoImport) {
      D.btnDoImport.addEventListener('click', () => {
        if (App.PGN.loadPgnOrFen(D.importText.value)) {
          if (D.importModal) D.importModal.classList.remove('open');
        }
      });
    }

    // Export Modal events
    if (D.btnExport) D.btnExport.addEventListener('click', () => App.PGN.openExportModal());
    if (D.btnCloseExport) D.btnCloseExport.addEventListener('click', () => D.exportModal && D.exportModal.classList.remove('open'));
    if (D.btnCopyPgn) D.btnCopyPgn.addEventListener('click', () => App.PGN.copyPgn());
    if (D.btnDownloadPgn) D.btnDownloadPgn.addEventListener('click', () => App.PGN.downloadPgn());
    if (D.btnSharePgn) D.btnSharePgn.addEventListener('click', () => App.PGN.sharePgn());
    if (D.btnExportAnalyze) {
      D.btnExportAnalyze.addEventListener('click', () => {
        App.Analysis.runFullReview();
      });
    }
    if (D.btnExportOpenReport) {
      D.btnExportOpenReport.addEventListener('click', () => {
        if (D.exportModal) D.exportModal.classList.remove('open');
        App.Renderer.openGameReportModal();
      });
    }

    // Game Report Modal events
    if (D.btnOpenReport) {
      D.btnOpenReport.addEventListener('click', () => {
        App.Renderer.openGameReportModal();
      });
    }
    if (D.btnCoachOpenReport) {
      D.btnCoachOpenReport.addEventListener('click', () => {
        App.Renderer.openGameReportModal();
      });
    }
    if (D.navMoveIndicator) {
      D.navMoveIndicator.addEventListener('click', () => {
        const movesNav = document.querySelector('.bnav-btn[data-screen="screen-moves"]');
        if (movesNav) movesNav.click();
      });
    }
    if (D.btnCloseReport) {
      D.btnCloseReport.addEventListener('click', () => D.reportModal && D.reportModal.classList.remove('open'));
    }
    if (D.btnReportCloseFooter) {
      D.btnReportCloseFooter.addEventListener('click', () => D.reportModal && D.reportModal.classList.remove('open'));
    }
    if (D.btnCopyReport) {
      D.btnCopyReport.addEventListener('click', () => App.Renderer.copyGameReportText());
    }

    // Close modals on clicking outside backdrop
    [D.importModal, D.exportModal, D.reportModal, D.promoModal].forEach(modal => {
      if (modal) {
        modal.addEventListener('click', e => {
          if (e.target === modal) modal.classList.remove('open');
        });
      }
    });

    // Sample games buttons
    document.querySelectorAll('.sample-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const pgn = SAMPLES[btn.dataset.sample] || '';
        D.importText.value = pgn;
        if (App.PGN.loadPgnOrFen(pgn)) {
          if (D.importModal) D.importModal.classList.remove('open');
          // Switch to board screen
          const boardBtn = bottomNav ? bottomNav.querySelector('[data-screen="screen-board"]') : null;
          if (boardBtn) boardBtn.click();
        }
      });
    });

    // PGN file upload
    if (D.pgnFile) {
      D.pgnFile.addEventListener('change', e => {
        const f = e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          D.importText.value = String(reader.result || '');
          if (App.PGN.loadPgnOrFen(D.importText.value)) {
            D.importModal.classList.remove('open');
          }
        };
        reader.readAsText(f);
      });
    }

    // Window Resize
    global.addEventListener('resize', () => {
      App.Renderer.drawEvalChart();
    });

    // Telegram Mini App Auto-expand
    if (global.Telegram && global.Telegram.WebApp) {
      try {
        const tg = global.Telegram.WebApp;
        tg.ready();
        tg.expand();
      } catch (_) {}
    }

    // ==================== INIT MODULES ====================
    App.initInput();
    App.initPWA();

    // ==================== BOOT RENDER ====================
    App.Renderer.updateSoundBtn();
    App.Renderer.renderBoard();
    App.Renderer.renderMovesList();
    App.Renderer.updateCoachCard();
    App.Renderer.drawEvalChart();

    // Запускаем движок
    App.engine.init(s.selectedEngine);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
