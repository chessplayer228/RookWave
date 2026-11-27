/**
 * pgn.js — Импорт/экспорт PGN и FEN с полной оптимизацией под Lichess и Chess.com.
 * 
 * Особенности:
 * - Сохранение всех стандартных метаданных (Seven Tag Roster, ELO, TimeControl, ECO, Opening, Termination)
 * - Форматирование оценок Stockfish в стандарте [%eval 0.25] / [%eval #3], нативно распознаваемом Lichess и Chess.com
 * - Сохранение отметок времени [%clk 0:03:00]
 * - Обозначения качеств ходов (NAGs) !!, !, ?!, ?, ??
 * - Сохранение пользовательских заметок к ходам
 * - Корректное завершение партии (1-0, 0-1, 1/2-1/2, *)
 * - Удобный модал экспорта: копирование в 1 клик для вставки в Lichess / Chess.com, скачивание .pgn и Web Share API
 */
(function (global) {
  'use strict';
  const App = (global.ChessApp = global.ChessApp || {});

  const { START_FEN } = App;

  /**
   * Парсинг метаданных и комментариев из PGN-текста (включая [%eval ...] и [%clk ...])
   */
  function parsePgn(text) {
    const raw = String(text || '').trim();
    const headers = {};
    const headerRegex = /^\s*\[([A-Za-z0-9_]+)\s+"([^"]*)"\]/gm;
    let hm;
    while ((hm = headerRegex.exec(raw)) !== null) {
      headers[hm[1]] = hm[2];
    }

    // Убираем строки заголовков [Tag "Value"]
    const movetext = raw.replace(/^\s*\[[^\]]*\]\s*$/gm, ' ').trim();

    // Извлекаем токены: комментарии { ... }, NAGs $1..$255, и токены ходов
    const tokenRegex = /(\{[^}]*\})|(\$\d+)|([^\s{}]+)/g;
    let m;
    const movesData = [];

    while ((m = tokenRegex.exec(movetext)) !== null) {
      const t = m[0];
      if (t.startsWith('{')) {
        if (movesData.length > 0) {
          const rawComment = t.slice(1, -1).trim();
          const curr = movesData[movesData.length - 1];

          // Оценка Stockfish: [%eval 0.25] или [%eval #3] или [%eval #-2]
          const evalMatch = rawComment.match(/%eval\s+([#\-+]?\d*\.?\d+)/);
          if (evalMatch) {
            const str = evalMatch[1];
            if (str.startsWith('#')) {
              curr.mateWhite = parseInt(str.replace('#', ''), 10);
              curr.evalWhiteCp = null;
            } else {
              curr.evalWhiteCp = Math.round(parseFloat(str) * 100);
              curr.mateWhite = null;
            }
          }

          // Время на часах: [%clk 0:03:00]
          const clkMatch = rawComment.match(/%clk\s+([0-9:]+)/);
          if (clkMatch) {
            curr.clock = clkMatch[1];
          }

          // Очищенная заметка / комментарий
          const cleanNote = rawComment
            .replace(/\[%eval\s+[^\]]+\]/g, '')
            .replace(/\[%clk\s+[^\]]+\]/g, '')
            .replace(/\[%emt\s+[^\]]+\]/g, '')
            .trim();
          if (cleanNote) {
            curr.note = cleanNote;
          }
        }
      } else if (t.startsWith('$')) {
        if (movesData.length > 0) {
          movesData[movesData.length - 1].nags.push(t);
        }
      } else if (/^\d+\.*$/.test(t)) {
        // Пропускаем нумерацию ходов (1., 1..., 2 и т.д.)
        continue;
      } else if (['1-0', '0-1', '1/2-1/2', '*'].includes(t)) {
        headers.Result = headers.Result || t;
      } else {
        // Токен хода
        movesData.push({
          rawSan: t,
          san: t.replace(/[!?]+$/, ''),
          nags: []
        });
      }
    }

    return { headers, movesData };
  }

  /**
   * Загрузка PGN или FEN строки
   */
  function loadPgnOrFen(text) {
    const s = App.state;
    const D = App.dom;
    const raw = (text || '').trim();
    if (!raw) return false;

    const g = new global.Chess();

    // 1. Попытка загрузить как FEN
    if (raw.split(' ').length >= 4 && raw.includes('/') && g.load(raw)) {
      s.startFen = g.fen();
      s.historyMoves = [];
      s.pgnHeaders = {
        Event: 'Позиция FEN',
        Site: 'RookWave',
        Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
        Round: '-',
        White: 'Белые',
        Black: 'Чёрные',
        Result: '*',
        SetUp: '1',
        FEN: s.startFen
      };
      s.plyClocks = {};
      s.plyAnalysis = {};
      s.userNotes = {};
      s.isReviewed = false;
      s.isReviewing = false;
      if (D.reviewSummary) D.reviewSummary.style.display = 'none';
      App.goToPly(0, false);
      return true;
    }

    // 2. Попытка загрузить как PGN (поддерживает формат Lichess и Chess.com)
    if (g.load_pgn(raw, { sloppy: true })) {
      const parsed = parsePgn(raw);
      const headers = parsed.headers || {};
      const fenHeader = headers.FEN || g.header().FEN;

      s.startFen = fenHeader || START_FEN;
      s.pgnHeaders = Object.assign({}, g.header(), headers);
      s.historyMoves = g.history({ verbose: true });
      s.plyClocks = {};
      s.userNotes = {};
      s.plyAnalysis = {};
      s.isReviewed = false;
      s.isReviewing = false;
      s.reviewAbort = false;

      // Переносим часы, заметки и оценки из PGN
      let importedEvalCount = 0;
      for (let i = 0; i < s.historyMoves.length; i++) {
        const ply = i + 1;
        const moveData = parsed.movesData[i];
        if (moveData) {
          if (moveData.clock) s.plyClocks[ply] = moveData.clock;
          if (moveData.note) s.userNotes[ply] = moveData.note;

          if (moveData.evalWhiteCp !== undefined || moveData.mateWhite !== undefined) {
            s.plyAnalysis[ply] = {
              evalWhiteCp: moveData.evalWhiteCp !== undefined ? moveData.evalWhiteCp : 0,
              mateWhite: moveData.mateWhite !== undefined ? moveData.mateWhite : null,
              depth: 16
            };
            importedEvalCount++;
          }
        }
      }

      // Если в PGN уже был готовый анализ (например, экспортированный с Lichess/Chess.com),
      // классифицируем ходы сразу
      if (importedEvalCount >= Math.min(4, s.historyMoves.length) && App.Classifier) {
        for (let ply = 1; ply <= s.historyMoves.length; ply++) {
          if (!s.plyAnalysis[ply]) continue;
          const prev = s.plyAnalysis[ply - 1] || { evalWhiteCp: 0, mateWhite: null };
          const curr = s.plyAnalysis[ply];
          const fenAfter = App.getChessAtPly(ply).fen();
          const classified = App.Classifier.classifyMove({
            startFen: s.startFen,
            historyMoves: s.historyMoves,
            ply,
            prevInfo: prev,
            currInfo: curr,
            fenAfter
          });
          if (classified) {
            curr.category = classified.cat;
            curr.cpLoss = classified.cpLoss;
            curr.epLoss = classified.epLoss;
            curr.comment = classified.comment;
          }
        }
      }

      if (D.reviewSummary) {
        if (importedEvalCount > 2) {
          App.Renderer.renderReviewSummary();
        } else {
          D.reviewSummary.style.display = 'none';
        }
      }

      App.goToPly(0, false);
      if (App.switchScreen) App.switchScreen('screen-board');

      // Автоматический запуск полного анализа всей партии без задержек
      if (s.historyMoves.length > 0 && App.Analysis && App.Analysis.runFullReview) {
        if (App.engine && App.engine.ready) {
          App.Analysis.runFullReview();
        } else {
          let retries = 0;
          const waiter = setInterval(() => {
            retries++;
            if ((App.engine && App.engine.ready) || retries > 40) {
              clearInterval(waiter);
              if (App.engine && App.engine.ready) {
                App.Analysis.runFullReview();
              }
            }
          }, 100);
        }
      }

      return true;
    }

    alert('Не удалось распознать шахматную партию в формате PGN или FEN. Пожалуйста, убедитесь в корректности нотации ходов (например: 1. e4 e5 2. Nf3 Nc6...).');
    return false;
  }

  /**
   * Генерация стандартизированной PGN-строки, оптимизированной для Lichess и Chess.com
   */
  function generatePgnString() {
    const s = App.state;
    const h = s.pgnHeaders || {};

    // 1. Определение корректного результата партии
    let result = h.Result;
    if (!result || !['1-0', '0-1', '1/2-1/2', '*'].includes(result)) {
      if (s.historyMoves.length > 0) {
        const lastG = App.getChessAtPly(s.historyMoves.length);
        if (lastG.in_checkmate()) {
          result = lastG.turn() === 'b' ? '1-0' : '0-1';
        } else if (lastG.in_draw()) {
          result = '1/2-1/2';
        } else {
          result = '*';
        }
      } else {
        result = '*';
      }
    }

    // 2. Сборка метаданных (Seven Tag Roster + доп. теги)
    const headerMap = {
      Event: h.Event || 'RookWave Analysis',
      Site: h.Site || 'RookWave',
      Date: h.Date || new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
      Round: h.Round || '-',
      White: h.White || 'Белые',
      Black: h.Black || 'Чёрные',
      Result: result
    };

    if (h.WhiteElo) headerMap.WhiteElo = h.WhiteElo;
    if (h.BlackElo) headerMap.BlackElo = h.BlackElo;
    if (h.TimeControl) headerMap.TimeControl = h.TimeControl;

    // Авто-определение дебюта при отсутствии
    if (h.ECO) headerMap.ECO = h.ECO;
    if (h.Opening) {
      headerMap.Opening = h.Opening;
    } else if (s.historyMoves.length > 0 && App.Classifier) {
      const detected = App.Classifier.detectOpening(s.startFen, s.historyMoves, s.historyMoves.length);
      if (detected && detected !== 'Начальная позиция' && detected !== 'Обычное продолжение') {
        headerMap.Opening = detected;
      }
    }

    if (h.Termination) headerMap.Termination = h.Termination;
    if (h.Variant) headerMap.Variant = h.Variant;
    headerMap.Annotator = 'RookWave (Stockfish)';

    if (s.startFen && s.startFen !== START_FEN) {
      headerMap.SetUp = '1';
      headerMap.FEN = s.startFen;
    }

    let pgn = '';
    for (const key of Object.keys(headerMap)) {
      pgn += `[${key} "${headerMap[key]}"]\n`;
    }
    pgn += '\n';

    // 3. Формирование списка ходов с оценками [%eval ...], временем [%clk ...] и символами
    const tokens = [];
    for (let i = 0; i < s.historyMoves.length; i++) {
      const ply = i + 1;
      const m = s.historyMoves[i];

      let prefix = '';
      if (i % 2 === 0) {
        prefix = `${Math.floor(i / 2) + 1}. `;
      } else if (i === 0) {
        prefix = '1... ';
      }

      let tok = m.san;
      const a = s.plyAnalysis[ply];
      if (a && a.category && ['!!', '!', '?!', '?', '??'].includes(a.category.symbol)) {
        tok += a.category.symbol;
      }

      const commentParts = [];

      // Оценка в формате [%eval ...] (Lichess & Chess.com standard)
      if (a) {
        if (a.mateWhite !== null && a.mateWhite !== undefined) {
          commentParts.push(`[%eval #${a.mateWhite}]`);
        } else if (a.evalWhiteCp !== null && a.evalWhiteCp !== undefined) {
          const evalScore = (a.evalWhiteCp / 100).toFixed(2);
          commentParts.push(`[%eval ${evalScore}]`);
        }
      }

      // Часы [%clk ...]
      if (s.plyClocks && s.plyClocks[ply]) {
        commentParts.push(`[%clk ${s.plyClocks[ply]}]`);
      }

      // Заметка пользователя или комментарий к ходу
      const note = s.userNotes[ply] || (a && a.comment ? a.comment : '');
      if (note) {
        commentParts.push(note.replace(/[{}]/g, '').trim());
      }

      if (commentParts.length > 0) {
        tok += ` { ${commentParts.join(' ')} }`;
      }

      tokens.push(prefix + tok);
    }

    // Завершающий маркер результата партии
    tokens.push(result);

    // 4. Перенос строк по стандарту PGN (до 80 символов на строку)
    let currentLine = '';
    const lines = [];
    for (const t of tokens) {
      if (currentLine && currentLine.length + t.length + 1 > 80) {
        lines.push(currentLine.trim());
        currentLine = t + ' ';
      } else {
        currentLine += t + ' ';
      }
    }
    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }

    pgn += lines.join('\n') + '\n';
    return pgn;
  }

  /**
   * Всплывающее уведомление
   */
  function showToast(text) {
    const D = App.dom;
    if (!D.exportToast) return;
    D.exportToast.textContent = text || 'PGN скопирован';
    D.exportToast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => {
      D.exportToast.classList.remove('show');
    }, 2200);
  }

  /**
   * Имя файла для скачивания .pgn
   */
  function getExportFilename() {
    const s = App.state;
    const h = s.pgnHeaders || {};
    const w = (h.White || 'White').replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_');
    const b = (h.Black || 'Black').replace(/[^a-zA-Zа-яА-Я0-9_-]/g, '_');
    const date = (h.Date || new Date().toISOString().slice(0, 10)).replace(/\./g, '-');
    return `${w}_vs_${b}_${date}.pgn`.toLowerCase();
  }

  /**
   * Открытие модального окна экспорта
   */
  function openExportModal() {
    const D = App.dom;
    const s = App.state;
    const pgn = generatePgnString();

    if (D.exportText) {
      D.exportText.value = pgn;
    }

    if (D.exportGameInfo) {
      const h = s.pgnHeaders || {};
      const w = h.White || 'Белые';
      const b = h.Black || 'Чёрные';
      const res = h.Result || '*';
      D.exportGameInfo.textContent = `${w} vs ${b} • ${res}`;
    }

    if (D.exportMoveInfo) {
      D.exportMoveInfo.textContent = `${s.historyMoves.length} полуходов (${Math.ceil(s.historyMoves.length / 2)} ходов)`;
    }

    if (D.btnSharePgn) {
      D.btnSharePgn.style.display = (navigator.share) ? 'inline-flex' : 'none';
    }

    if (D.exportModal) {
      D.exportModal.classList.add('open');
      if (App.Renderer && App.Renderer.renderExportMovesBreakdown) {
        App.Renderer.renderExportMovesBreakdown();
      }
      if (D.exportText) {
        setTimeout(() => {
          D.exportText.focus();
          D.exportText.select();
        }, 80);
      }
    }
  }

  /**
   * Копирование PGN в буфер обмена (для вставки в Lichess / Chess.com)
   */
  function copyPgn() {
    const D = App.dom;
    const pgn = (D.exportText && D.exportText.value) ? D.exportText.value : generatePgnString();

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(pgn).then(() => {
        showToast('PGN скопирован в буфер обмена');
        if (D.btnCopyPgn) {
          const old = D.btnCopyPgn.innerHTML;
          D.btnCopyPgn.innerHTML = '<span>Скопировано</span>';
          setTimeout(() => { D.btnCopyPgn.innerHTML = old; }, 2000);
        }
      }).catch(() => fallbackCopy(pgn));
    } else {
      fallbackCopy(pgn);
    }
  }

  function fallbackCopy(pgn) {
    const D = App.dom;
    if (D.exportText) {
      D.exportText.focus();
      D.exportText.select();
      try {
        document.execCommand('copy');
        showToast('PGN скопирован в буфер обмена');
      } catch (_) {
        alert('Выделите текст и нажмите «Скопировать».');
      }
    }
  }

  /**
   * Скачивание файла .pgn
   */
  function downloadPgn() {
    const pgn = generatePgnString();
    const filename = getExportFilename();
    const blob = new Blob([pgn], { type: 'application/x-chess-pgn;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
    showToast(`Файл ${filename} сохранён`);
  }

  /**
   * Нативный шеринг (на телефонах)
   */
  function sharePgn() {
    const pgn = generatePgnString();
    if (navigator.share) {
      navigator.share({
        title: 'RookWave — PGN партии',
        text: pgn
      }).catch(() => {});
    } else {
      copyPgn();
    }
  }

  App.PGN = {
    loadPgnOrFen,
    exportPgn: openExportModal,
    openExportModal,
    generatePgnString,
    copyPgn,
    downloadPgn,
    sharePgn,
    showToast
  };
})(window);
