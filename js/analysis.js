/**
 * analysis.js — Логика анализа: последовательный анализ всей партии (Chess.com caliber)
 * с блокирующим оверлеем прогресса, кэшированием результатов и запретом ленивого анализа при листании.
 */
(function (global) {
  'use strict';
  const App = (global.ChessApp = global.ChessApp || {});

  const { uciToSan, scoreToCp, classifyMove, winProb, pvUciToSanList, toRuSan } = App.Classifier;
  const R = () => App.Renderer;

  // ==================== OVERLAY HELPERS ====================
  function showOverlay(totalPlies, depth) {
    const D = App.dom;
    if (!D.analysisOverlay) return;
    D.analysisOverlay.style.display = 'flex';
    if (D.overlayDepth) D.overlayDepth.textContent = `Глубина ${depth}`;
    if (D.overlayStatus) D.overlayStatus.textContent = 'Подготовка позиций и запуск движка…';
    if (D.overlayPly) D.overlayPly.textContent = '0';
    if (D.overlayTotal) D.overlayTotal.textContent = String(totalPlies);
    if (D.overlayPct) D.overlayPct.textContent = '0%';
    if (D.overlayFill) D.overlayFill.style.width = '0%';
    if (D.overlayError) D.overlayError.style.display = 'none';
    if (D.btnOverlayCancel) D.btnOverlayCancel.style.display = 'inline-flex';
    if (D.btnOverlayErrorClose) D.btnOverlayErrorClose.style.display = 'none';
  }

  function updateOverlayProgress(ply, totalPlies, depth, statusText) {
    const D = App.dom;
    if (!D.analysisOverlay) return;
    const pct = Math.max(0, Math.min(100, Math.round((ply / Math.max(1, totalPlies)) * 100)));
    if (D.overlayPly) D.overlayPly.textContent = String(ply);
    if (D.overlayPct) D.overlayPct.textContent = `${pct}%`;
    if (D.overlayFill) D.overlayFill.style.width = `${pct}%`;
    if (D.overlayStatus && statusText) D.overlayStatus.textContent = statusText;
  }

  function showOverlayError(msg) {
    const D = App.dom;
    if (!D.analysisOverlay) return;
    D.analysisOverlay.style.display = 'flex';
    if (D.overlayError) {
      D.overlayError.style.display = 'flex';
      if (D.overlayErrorText) D.overlayErrorText.textContent = msg || 'Произошла ошибка при анализе партии.';
    }
    if (D.btnOverlayCancel) D.btnOverlayCancel.style.display = 'none';
    if (D.btnOverlayErrorClose) D.btnOverlayErrorClose.style.display = 'inline-flex';
  }

  function hideOverlay() {
    const D = App.dom;
    if (D.analysisOverlay) {
      D.analysisOverlay.style.display = 'none';
    }
  }

  // ==================== CANCEL REVIEW ====================
  function cancelReview() {
    const s = App.state;
    const engine = App.engine;
    s.reviewAbort = true;
    s.isReviewing = false;
    engine.isReviewing = false;
    engine.stop();
    hideOverlay();
    // Сбрасываем незавершенные результаты анализа
    s.isReviewed = false;
    s.plyAnalysis = {};
    if (App.dom.reviewSummary) App.dom.reviewSummary.style.display = 'none';
    R().renderBoard();
    R().renderMovesList();
    R().updateCoachCard();
  }

  // ==================== LIVE ANALYSIS ====================
  // Используется только для свободной игры/расстановки, НО НИКОГДА при просмотре проанализированной партии!
  function saveLivePlyEval(ply, pvs, allowClassify) {
    const s = App.state;
    // Если партия уже полностью проанализирована — игнорируем любые live-перезаписи
    if (s.isReviewed || s.isReviewing) return;

    const p1 = pvs[1];
    if (!p1) return;
    const fen = App.getChessAtPly(ply).fen();
    const p2 = pvs[2];
    const existing = s.plyAnalysis[ply] || {};

    let scoreCp = p1.scoreCpWhite;
    let mateW = p1.mateWhite;

    if (ply === 0 && s.startFen === App.START_FEN) {
      scoreCp = 0;
      mateW = null;
    }

    const cp = scoreToCp(scoreCp, mateW);
    const winPct = winProb(cp);

    s.plyAnalysis[ply] = {
      ...existing,
      evalWhiteCp: scoreCp,
      mateWhite: mateW,
      winPct,
      bestUci: p1.pvUci[0] || '',
      bestSan: uciToSan(fen, p1.pvUci[0] || ''),
      secondCp: p2 ? scoreToCp(p2.scoreCpWhite, p2.mateWhite) : existing.secondCp
    };

    if (allowClassify && ply > 0) {
      if (!s.plyAnalysis[ply - 1] && ply === 1 && s.startFen === App.START_FEN) {
        s.plyAnalysis[0] = { evalWhiteCp: 0, mateWhite: null, bestUci: '', bestSan: '', winPct: 50 };
      }
      if (s.plyAnalysis[ply - 1]) {
        const cls = classifyMove({
          startFen: s.startFen,
          historyMoves: s.historyMoves,
          ply,
          prevInfo: s.plyAnalysis[ply - 1],
          currInfo: s.plyAnalysis[ply],
          fenAfter: fen
        });
        if (cls) {
          s.plyAnalysis[ply].category = cls.cat;
          s.plyAnalysis[ply].cpLoss = cls.cpLoss;
          s.plyAnalysis[ply].epLoss = cls.epLoss;
          s.plyAnalysis[ply].comment = cls.comment;
        }
        if (s.evaluatingPly === ply) {
          s.isEvaluating = false;
          R().renderBoard();
        }
      }
    }
  }

  function schedulePvRender() {
    const s = App.state;
    if (s.isReviewed || s.isReviewing) return;
    const now = Date.now();
    if (now - s.lastPvRenderTime >= 120) {
      s.lastPvRenderTime = now;
      R().renderPvList();
    } else if (!s.pvRenderTimer) {
      s.pvRenderTimer = setTimeout(() => {
        s.pvRenderTimer = null;
        s.lastPvRenderTime = Date.now();
        R().renderPvList();
      }, 120);
    }
  }

  function startLiveAnalysis() {
    const engine = App.engine;
    const s = App.state;

    // СТРОГО: если партия уже полностью проанализирована или идет пакетный анализ — движок НЕ вызывается!
    if (s.isReviewed || s.isReviewing || !engine.ready) return;

    const g = App.getChessAtPly(s.currentPly);
    if (g.game_over()) {
      engine.stop();
      engine.livePvs = {};
      s.isEvaluating = false;
      R().renderPvList();
      if (g.in_checkmate()) {
        R().updateEvalBar(g.turn() === 'w' ? -10000 : 10000, g.turn() === 'w' ? -1 : 1);
      } else {
        R().updateEvalBar(0, null);
      }
      return;
    }

    if (s.currentPly > 0) {
      s.isEvaluating = true;
      s.evaluatingPly = s.currentPly;
    } else {
      s.isEvaluating = false;
    }

    engine.analyze(g.fen());
  }

  // ==================== FULL GAME REVIEW (CHESS.COM CALIBER) ====================
  /**
   * Полный последовательный прогон всех позиций партии через Web Worker с блокирующим оверлеем.
   * При листании партии после анализа движок больше НИКОГДА не вызывается.
   */
  async function runFullReview(options = {}) {
    const engine = App.engine;
    const s = App.state;
    const D = App.dom;

    if (!engine.ready) {
      showOverlay(s.historyMoves.length, s.analysisDepth || 16);
      showOverlayError('Движок Stockfish ещё инициализируется. Подождите пару секунд и повторите.');
      return;
    }

    if (s.historyMoves.length === 0) {
      return;
    }

    if (s.isReviewing) return;

    s.isReviewing = true;
    s.isReviewed = false;
    s.reviewAbort = false;
    engine.isReviewing = true;
    engine.stop();

    const targetDepth = options.depth || s.analysisDepth || 16;
    const totalPlies = s.historyMoves.length;

    // 1. Показываем блокирующий оверлей с прогресс-баром
    showOverlay(totalPlies, targetDepth);

    // Временный контейнер для позиций всей партии (0 .. totalPlies)
    const batchResults = {};

    try {
      for (let ply = 0; ply <= totalPlies; ply++) {
        if (s.reviewAbort) {
          throw new Error('ABORTED');
        }

        let statusText = '';
        if (ply === 0) {
          statusText = 'Анализ начальной позиции…';
        } else {
          const move = s.historyMoves[ply - 1];
          const moveNum = Math.ceil(ply / 2);
          const prefix = move.color === 'w' ? `${moveNum}.` : `${moveNum}…`;
          statusText = `Ход ${prefix} ${toRuSan(move.san)} (Глубина ${targetDepth})`;
        }

        updateOverlayProgress(ply, totalPlies, targetDepth, statusText);

        const g = App.getChessAtPly(ply);
        const fen = g.fen();

        // 1. Начальная стандартная позиция — объективно 0.0
        if (ply === 0 && s.startFen === App.START_FEN) {
          batchResults[0] = {
            ply: 0,
            fen,
            evalWhiteCp: 0,
            mateWhite: null,
            winPct: 50.0,
            bestUci: 'e2e4',
            bestSan: 'e4',
            pvSan: '',
            depth: targetDepth,
            secondCp: 0
          };
          continue;
        }

        // 2. Конечные позиции (Мат, Пат, Ничьи) — обрабатываем отдельно, НЕ отправляем в движок!
        if (g.game_over()) {
          let evalWhiteCp = 0;
          let mateWhite = null;
          let winPct = 50.0;

          if (g.in_checkmate()) {
            mateWhite = g.turn() === 'w' ? -1 : 1;
            evalWhiteCp = mateWhite * 10000;
            winPct = mateWhite > 0 ? 100.0 : 0.0;
          } else {
            evalWhiteCp = 0;
            mateWhite = null;
            winPct = 50.0;
          }

          batchResults[ply] = {
            ply,
            fen,
            evalWhiteCp,
            mateWhite,
            winPct,
            bestUci: '',
            bestSan: '',
            pvSan: '',
            depth: targetDepth,
            secondCp: evalWhiteCp,
            isTerminal: true
          };
          continue;
        }

        // 3. Активная позиция — расчёт в Web Worker (depth = targetDepth, lines = 1)
        const pvs = await engine.evaluateOnce(fen, targetDepth);
        if (s.reviewAbort) {
          throw new Error('ABORTED');
        }

        const p1 = pvs[1] || {};
        const p2 = pvs[2] || null;

        const scoreCpWhite = (p1.scoreCpWhite !== undefined && p1.scoreCpWhite !== null) ? p1.scoreCpWhite : 0;
        const mateWhite = (p1.mateWhite !== undefined) ? p1.mateWhite : null;
        const bestUci = (p1.pvUci && p1.pvUci[0]) || '';
        const bestSan = uciToSan(fen, bestUci);
        const pvSan = p1.pvUci ? pvUciToSanList(fen, p1.pvUci, 6) : '';
        const cp = scoreToCp(scoreCpWhite, mateWhite);
        const winPct = winProb(cp);

        batchResults[ply] = {
          ply,
          fen,
          evalWhiteCp: scoreCpWhite,
          mateWhite,
          winPct,
          bestUci,
          bestSan,
          pvSan,
          depth: p1.depth || targetDepth,
          secondCp: p2 ? scoreToCp(p2.scoreCpWhite, p2.mateWhite) : null
        };
      }

      // 4. Расчёт всех позиций завершён!
      // Классифицируем каждый ход по разнице win% до и после хода
      for (let ply = 1; ply <= totalPlies; ply++) {
        const prevInfo = batchResults[ply - 1];
        const currInfo = batchResults[ply];
        const fenAfter = currInfo.fen;

        const cls = classifyMove({
          startFen: s.startFen,
          historyMoves: s.historyMoves,
          ply,
          prevInfo,
          currInfo,
          fenAfter
        });

        if (cls) {
          currInfo.category = cls.cat;
          currInfo.cpLoss = cls.cpLoss;
          currInfo.epLoss = cls.epLoss;
          currInfo.comment = cls.comment;
        }
      }

      // Сохраняем готовый кэш в состояние приложения
      s.plyAnalysis = batchResults;
      s.isReviewed = true;
      s.isReviewing = false;
      engine.isReviewing = false;

      // Закрываем блокирующий оверлей
      hideOverlay();

      // Отрисовываем результаты, график и модал отчета
      R().renderReviewSummary();
      R().renderExportMovesBreakdown();
      R().renderGameReportModal();
      R().renderMovesList();
      R().drawEvalChart();
      R().renderBoard();
      R().updateCoachCard();

      // Открываем партию с начала для комфортного разбора
      App.goToPly(0, false);

      if (D.exportText) {
        D.exportText.value = App.PGN.generatePgnString();
      }
    } catch (err) {
      s.isReviewing = false;
      engine.isReviewing = false;

      if (err && err.message === 'ABORTED') {
        hideOverlay();
        s.isReviewed = false;
        s.plyAnalysis = {};
        R().renderBoard();
        R().renderMovesList();
        R().updateCoachCard();
      } else {
        console.error('[Batch Review Error]', err);
        showOverlayError('Сбой движка Stockfish при анализе: ' + (err.message || 'Ошибка выполнения'));
      }
    }
  }

  // ==================== PUBLIC API ====================
  App.Analysis = {
    saveLivePlyEval,
    schedulePvRender,
    startLiveAnalysis,
    runFullReview,
    cancelReview,
    showOverlayError
  };
})(window);
