/**
 * moves.js — Логика ходов: goToPly, tryMove, playUciMove, превращение пешки.
 * Оптимизировано: при просмотре проанализированной партии навигация только читает кэш
 * и НИКОГДА не вызывает движок. Во время пакетного анализа навигация заблокирована.
 */
(function (global) {
  'use strict';
  const App = (global.ChessApp = global.ChessApp || {});

  const { START_FEN, PIECE_SVG } = App;
  const R = () => App.Renderer;

  // ==================== NAVIGATION ====================
  function goToPly(ply, playAudio = false) {
    const s = App.state;

    // Во время полного анализа партии листать ходы нельзя!
    if (s.isReviewing) return;

    const clamped = Math.max(0, Math.min(s.historyMoves.length, ply));
    const changed = clamped !== s.currentPly;
    s.currentPly = clamped;
    s.selectedSq = null;
    s.legalTargets = [];
    s.customArrow = null;

    if (s.isReviewed) {
      // Режим просмотра готового анализа: никаких спиннеров оценки, только готовые данные
      s.isEvaluating = false;
    } else if (s.currentPly > 0) {
      s.isEvaluating = true;
      s.evaluatingPly = s.currentPly;
    } else {
      s.isEvaluating = false;
    }

    const g = App.getChessAtPly(s.currentPly);
    if (playAudio && changed) {
      if (s.currentPly > 0) App.sound.playForMove(s.historyMoves[s.currentPly - 1], g);
      else App.sound.playMove();
    }

    R().renderBoard();
    R().renderMovesList();
    R().updateCoachCard();
    R().drawEvalChart();

    if (s.plyAnalysis[s.currentPly]) {
      R().updateEvalBar(s.plyAnalysis[s.currentPly].evalWhiteCp, s.plyAnalysis[s.currentPly].mateWhite);
    }

    // СТРОГО: если партия уже проанализирована — НИКОГДА не дергаем движок при листании!
    if (!s.isReviewed) {
      App.Analysis.startLiveAnalysis();
    }
  }

  // ==================== MAKING MOVES ====================
  function tryMove(from, to, promo) {
    const s = App.state;
    const D = App.dom;

    // Во время анализа делать ходы на доске нельзя
    if (s.isReviewing) return false;

    const g = App.getChessAtPly(s.currentPly);
    const moves = g.moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (!moves.length) return false;

    const needsPromo = moves.some(m => m.flags.includes('p'));
    if (needsPromo && !promo) {
      openPromoModal(from, to, g.turn());
      return true;
    }

    const m = g.move({ from, to, promotion: promo || 'q' });
    if (!m) return false;

    // Сброс статуса полного анализа, если пользователь сделал новый ход и партия разветвилась
    s.isReviewed = false;

    if (s.currentPly < s.historyMoves.length) {
      s.historyMoves = s.historyMoves.slice(0, s.currentPly);
      for (const k of Object.keys(s.plyAnalysis)) {
        if (Number(k) > s.currentPly) delete s.plyAnalysis[k];
      }
      for (const k of Object.keys(s.userNotes)) {
        if (Number(k) > s.currentPly) delete s.userNotes[k];
      }
      if (D.reviewSummary) D.reviewSummary.style.display = 'none';
    }

    s.historyMoves.push(m);
    s.isEvaluating = true;
    s.evaluatingPly = s.historyMoves.length;
    goToPly(s.historyMoves.length, true);
    return true;
  }

  function playUciMove(uci) {
    if (!uci || uci.length < 4) return;
    tryMove(uci.slice(0, 2), uci.slice(2, 4), uci[4]);
  }

  // ==================== PROMOTION MODAL ====================
  function openPromoModal(from, to, color) {
    const s = App.state;
    const D = App.dom;
    s.pendingPromo = { from, to };
    D.promoGrid.innerHTML = '';

    ['q', 'r', 'b', 'n'].forEach(p => {
      const btn = document.createElement('button');
      btn.className = 'promo-btn';
      btn.innerHTML = `<div style="width:44px;height:44px;">${PIECE_SVG[color + p.toUpperCase()]}</div>`;
      btn.addEventListener('click', () => {
        App.sound.unlock();
        D.promoModal.classList.remove('open');
        const pp = s.pendingPromo;
        s.pendingPromo = null;
        if (pp) tryMove(pp.from, pp.to, p);
      });
      D.promoGrid.appendChild(btn);
    });
    D.promoModal.classList.add('open');
  }

  // ==================== PUBLIC API ====================
  App.goToPly = goToPly;
  App.tryMove = tryMove;
  App.playUciMove = playUciMove;
})(window);
