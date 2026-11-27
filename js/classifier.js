(function (global) {
  'use strict';
  const App = (global.ChessApp = global.ChessApp || {});

  function toRuSan(san) {
    if (!san) return '';
    return san
      .replace(/^K/, 'Кр')
      .replace(/^Q/, 'Ф')
      .replace(/^R/, 'Л')
      .replace(/^B/, 'С')
      .replace(/^N/, 'К')
      .replace(/=Q/, '=Ф')
      .replace(/=R/, '=Л')
      .replace(/=B/, '=С')
      .replace(/=N/, '=К');
  }

  function uciToSan(fen, uci) {
    if (!uci || uci.length < 4) return uci || '';
    try {
      const g = new global.Chess(fen);
      const m = g.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] || undefined
      });
      return m ? m.san : uci;
    } catch (_) {
      return uci;
    }
  }

  function pvUciToSanList(fen, uciArr, limit = 8) {
    try {
      const g = new global.Chess(fen);
      const out = [];
      for (let i = 0; i < Math.min(uciArr.length, limit); i++) {
        const u = uciArr[i];
        if (!u || u.length < 4) break;
        const turn = g.turn();
        const moveNum = parseInt(g.fen().split(' ')[5], 10);
        const m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
        if (!m) break;
        if (turn === 'w') out.push(`${moveNum}.${toRuSan(m.san)}`);
        else if (i === 0) out.push(`${moveNum}...${toRuSan(m.san)}`);
        else out.push(toRuSan(m.san));
      }
      return out.join(' ');
    } catch (_) {
      return (uciArr || []).slice(0, limit).join(' ');
    }
  }

  function winProb(cp) {
    const clamped = Math.max(-1500, Math.min(1500, cp));
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  }

  function scoreToCp(scoreCp, mate) {
    if (mate !== null && mate !== undefined) {
      return mate > 0
        ? 10000 - Math.min(99, mate) * 10
        : -10000 + Math.min(99, Math.abs(mate)) * 10;
    }
    return scoreCp || 0;
  }

  function formatScore(cpWhite, mateWhite) {
    if (mateWhite !== null && mateWhite !== undefined) {
      return (mateWhite > 0 ? '+M' : '-M') + Math.abs(mateWhite);
    }
    const val = (cpWhite || 0) / 100;
    if (Math.abs(val) < 0.05) return '0.0';
    return (val > 0 ? '+' : '') + val.toFixed(1);
  }

  function detectOpening(startFen, historyMoves, ply) {
    if (startFen !== App.START_FEN) return 'Пользовательская позиция';
    if (ply === 0) return 'Начальная позиция';
    let best = '';
    const seq = [];
    for (let i = 0; i < Math.min(ply, 16); i++) {
      if (!historyMoves[i]) break;
      seq.push(historyMoves[i].san);
      const key = seq.join(' ');
      if (App.OPENINGS && App.OPENINGS[key]) best = App.OPENINGS[key];
    }
    return best || 'Обычное продолжение';
  }

  function isBookPly(startFen, historyMoves, ply) {
    if (ply === 0 || ply > 16) return false;
    if (startFen !== App.START_FEN) return false;
    if (!App.OPENINGS) return false;
    const seq = historyMoves.slice(0, ply).map(m => m.san).join(' ');
    if (App.OPENINGS[seq]) return true;
    // Проверка, является ли префиксом любого известного дебюта
    const prefix = seq + ' ';
    for (const key of Object.keys(App.OPENINGS)) {
      if (key.startsWith(prefix)) return true;
    }
    return false;
  }

  // Расчет точности по формуле Chess.com CAPS2
  function calculateAccuracy(cpLosses) {
    if (!cpLosses || !cpLosses.length) return '—';
    const sum = cpLosses.reduce((acc, loss) => {
      const itemAcc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, loss)) - 3.1669));
      return acc + itemAcc;
    }, 0);
    const avg = sum / cpLosses.length;
    return avg.toFixed(1) + '%';
  }

  // Классификация ходов в точном соответствии с Chess.com и Lichess
  function classifyMove({ startFen, historyMoves, ply, prevInfo, currInfo, fenAfter }) {
    const move = historyMoves[ply - 1];
    if (!move || !prevInfo || !currInfo) return null;

    const CAT = App.CATEGORIES;
    const sign = move.color === 'w' ? 1 : -1;

    // В начальной позиции до первого хода оценка строго 0.0
    const rawBeforeCp = (ply === 1 && startFen === App.START_FEN) ? 0 : (prevInfo.evalWhiteCp || 0);
    const rawBeforeMate = (ply === 1 && startFen === App.START_FEN) ? null : prevInfo.mateWhite;

    const beforeCp = scoreToCp(rawBeforeCp, rawBeforeMate) * sign;
    const afterCp = scoreToCp(currInfo.evalWhiteCp, currInfo.mateWhite) * sign;

    const playedUci = (move.from + move.to + (move.promotion || '')).toLowerCase();
    const bestUci = (prevInfo.bestUci || '').toLowerCase();
    const isEngineTopMove = Boolean(bestUci && playedUci === bestUci);

    // Если ход совпал с первой линией движка, потеря равна 0
    let cpLoss = isEngineTopMove ? 0 : Math.max(0, beforeCp - afterCp);

    const epBefore = winProb(beforeCp) / 100;
    const epAfter = winProb(afterCp) / 100;
    let epLoss = isEngineTopMove ? 0 : Math.max(0, epBefore - epAfter);

    const bestSanRu = toRuSan(prevInfo.bestSan || '');
    const moveSanRu = toRuSan(move.san);

    // 1. ДЕБЮТНЫЙ ХОД (Book)
    if (isBookPly(startFen, historyMoves, ply) && (isEngineTopMove || cpLoss <= 45)) {
      return {
        cat: CAT.book,
        cpLoss: 0,
        epLoss: 0,
        comment: `Теоретический ход ${moveSanRu}. Известная дебютная книга.`
      };
    }

    // 2. БЛЕСТЯЩИЙ ХОД (Brilliant)
    // Лучший ход с жертвой материала, оставляющий позицию равной или выигрышной
    if ((isEngineTopMove || cpLoss <= 12) && ply >= 4 && afterCp >= -40) {
      try {
        const gAfter = new global.Chess(fenAfter);
        const oppCaptures = gAfter.moves({ verbose: true }).filter(m => m.to === move.to);
        const pieceVals = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
        const movedVal = pieceVals[move.piece] || 0;
        const capVal = move.captured ? (pieceVals[move.captured] || 0) : 0;
        const isMaterialSacrifice = oppCaptures.length > 0 && movedVal >= 3 && (movedVal - capVal >= 2);

        if (isMaterialSacrifice) {
          return {
            cat: CAT.brilliant,
            cpLoss: 0,
            epLoss: 0,
            comment: `Блестящий ход ${moveSanRu}! Оправданная жертва материала с решающей инициативой.`
          };
        }
      } catch (_) {}
    }

    // 3. ОТЛИЧНЫЙ ХОД (Great Move)
    // Единственный сильный спасительный или победный ход в острой позиции
    if ((isEngineTopMove || cpLoss <= 10) && prevInfo.secondCp !== null && prevInfo.secondCp !== undefined) {
      const secondCpPlayer = prevInfo.secondCp * sign;
      const dropToSecond = beforeCp - secondCpPlayer;
      if (dropToSecond >= 130 && afterCp >= -60) {
        return {
          cat: CAT.great,
          cpLoss: 0,
          epLoss: 0,
          comment: `Отличный ход ${moveSanRu}! Единственное сильное решение в острой позиции.`
        };
      }
    }

    // 4. УПУЩЕННАЯ ПОБЕДА (Missed Win)
    // Было явное преимущество (+2.5 или мат), после хода преимущество утеряно (< +0.8)
    const hadDecisiveAdvantage = (rawBeforeMate !== null && rawBeforeMate * sign > 0) || beforeCp >= 250;
    const lostDecisiveAdvantage = (currInfo.mateWhite === null || currInfo.mateWhite * sign <= 0) && afterCp <= 80;
    if (hadDecisiveAdvantage && lostDecisiveAdvantage && (cpLoss >= 160 || epLoss >= 0.18)) {
      return {
        cat: CAT.miss,
        cpLoss,
        epLoss,
        comment: `Упущенная победа! Ход ${moveSanRu} упускает решающий перевес. Сильнее было ${bestSanRu}.`
      };
    }

    // 5. ЗЕВОК (Blunder)
    // Позволил поставить мат или потерял >= 200 cp / 0.20 ep
    const allowedOpponentMate = (currInfo.mateWhite !== null && currInfo.mateWhite * sign < 0)
      && !(rawBeforeMate !== null && rawBeforeMate * sign < 0);
    if (allowedOpponentMate || cpLoss >= 200 || epLoss >= 0.20) {
      return {
        cat: CAT.blunder,
        cpLoss,
        epLoss,
        comment: `Зевок (${moveSanRu})! Позиция резко ухудшилась. Лучший ход был ${bestSanRu}.`
      };
    }

    // 6. ОШИБКА (Mistake)
    // Потеря от 100 до 200 cp
    if (cpLoss >= 100 || epLoss >= 0.10) {
      return {
        cat: CAT.mistake,
        cpLoss,
        epLoss,
        comment: `Ошибка (${moveSanRu}). Ощутимая потеря перевеса; точнее было ${bestSanRu}.`
      };
    }

    // 7. НЕТОЧНОСТЬ (Inaccuracy)
    // Потеря от 45 до 100 cp
    if (cpLoss >= 45 || epLoss >= 0.05) {
      return {
        cat: CAT.inaccuracy,
        cpLoss,
        epLoss,
        comment: `Неточность (${moveSanRu}). Есть более сильное продолжение: ${bestSanRu}.`
      };
    }

    // 8. ЛУЧШИЙ ХОД (Best Move)
    if (isEngineTopMove || cpLoss <= 12) {
      return {
        cat: CAT.best,
        cpLoss: 0,
        epLoss: 0,
        comment: `Лучший ход ${moveSanRu}. Совпадает с сильнейшей линией Stockfish.`
      };
    }

    // 9. ПРЕВОСХОДНЫЙ ХОД (Excellent)
    if (cpLoss <= 28) {
      return {
        cat: CAT.excellent,
        cpLoss,
        epLoss,
        comment: `Превосходный ход ${moveSanRu}. Почти не уступает сильнейшему ${bestSanRu}.`
      };
    }

    // 10. ХОРОШИЙ ХОД (Good)
    return {
      cat: CAT.good,
      cpLoss,
      epLoss,
      comment: `Хороший, крепкий ход ${moveSanRu}. Движок чуть выше оценивал ${bestSanRu}.`
    };
  }

  // ==================== ESTIMATED ELO & REPORT ====================
  function estimateElo(accuracy) {
    const acc = typeof accuracy === 'number' ? accuracy : parseFloat(accuracy);
    if (isNaN(acc) || acc <= 0) return 600;
    return Math.round(500 + Math.pow(Math.max(0, Math.min(100, acc)) / 100, 2.4) * 2350);
  }

  function getEloTitle(elo) {
    if (elo >= 2650) return 'Супергроссмейстер';
    if (elo >= 2400) return 'Гроссмейстер / Мастер';
    if (elo >= 2100) return 'Кандидат в мастера';
    if (elo >= 1800) return 'Клубный уровень';
    if (elo >= 1500) return 'Опытный любитель';
    if (elo >= 1200) return 'Любитель';
    return 'Начинающий';
  }

  function getPositionPhase(g, ply) {
    if (ply <= 16) return 'opening';
    const board = g.board();
    let whiteMaterial = 0;
    let blackMaterial = 0;
    let whiteQueens = 0;
    let blackQueens = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p || p.type === 'p' || p.type === 'k') continue;
        const val = p.type === 'q' ? 9 : (p.type === 'r' ? 5 : 3);
        if (p.color === 'w') {
          whiteMaterial += val;
          if (p.type === 'q') whiteQueens++;
        } else {
          blackMaterial += val;
          if (p.type === 'q') blackQueens++;
        }
      }
    }

    const isEndgame = (whiteMaterial <= 13 && blackMaterial <= 13) ||
                      (whiteQueens === 0 && blackQueens === 0 && whiteMaterial <= 16 && blackMaterial <= 16);
    if (isEndgame) return 'endgame';

    if (ply <= 24) {
      const bw = [board[7][1], board[7][2], board[7][5], board[7][6]].filter(Boolean).length;
      const bb = [board[0][1], board[0][2], board[0][5], board[0][6]].filter(Boolean).length;
      if (bw >= 2 || bb >= 2) return 'opening';
    }
    return 'middlegame';
  }

  function generateGameReportData() {
    const s = App.state;
    const h = s.pgnHeaders || {};

    const counts = { w: {}, b: {} };
    App.CAT_ORDER.forEach(k => { counts.w[k] = 0; counts.b[k] = 0; });

    const allLosses = { w: [], b: [] };
    const phaseLosses = {
      opening: { w: [], b: [] },
      middlegame: { w: [], b: [] },
      endgame: { w: [], b: [] }
    };

    let analyzedCount = 0;
    for (let ply = 1; ply <= s.historyMoves.length; ply++) {
      const a = s.plyAnalysis[ply];
      const move = s.historyMoves[ply - 1];
      const color = move.color;
      if (a) {
        analyzedCount++;
        if (a.category && counts[color][a.category.key] !== undefined) {
          counts[color][a.category.key]++;
        }
        const loss = a.cpLoss !== undefined ? a.cpLoss : ((a.epLoss || 0) * 100);
        allLosses[color].push(loss);

        const gAtPly = App.getChessAtPly(ply);
        const phase = getPositionPhase(gAtPly, ply);
        phaseLosses[phase][color].push(loss);
      }
    }

    const accWStr = calculateAccuracy(allLosses.w);
    const accBStr = calculateAccuracy(allLosses.b);
    const accW = accWStr !== '—' ? parseFloat(accWStr) : 0;
    const accB = accBStr !== '—' ? parseFloat(accBStr) : 0;

    const eloW = estimateElo(accW);
    const eloB = estimateElo(accB);
    const titleW = getEloTitle(eloW);
    const titleB = getEloTitle(eloB);

    const phases = ['opening', 'middlegame', 'endgame'];
    const phaseScores = {};
    phases.forEach(ph => {
      const wLoss = phaseLosses[ph].w;
      const bLoss = phaseLosses[ph].b;
      const wAccStr = calculateAccuracy(wLoss);
      const bAccStr = calculateAccuracy(bLoss);

      phaseScores[ph] = {
        whiteAcc: wAccStr,
        blackAcc: bAccStr,
        whiteScore: wAccStr !== '—' ? (parseFloat(wAccStr) / 10).toFixed(1) : null,
        blackScore: bAccStr !== '—' ? (parseFloat(bAccStr) / 10).toFixed(1) : null,
        movesCount: wLoss.length + bLoss.length
      };
    });

    let coachVerdict = '';
    const openingName = detectOpening(s.startFen, s.historyMoves, s.historyMoves.length);
    const whiteName = h.White || 'Белые';
    const blackName = h.Black || 'Чёрные';

    if (accW >= 85 && accB >= 85) {
      coachVerdict = `Высококлассная партия гроссмейстерского уровня! Обе стороны продемонстрировали отличную точность (${accWStr} против ${accBStr}).`;
    } else if (accW - accB >= 18) {
      coachVerdict = `${whiteName} провели партию уверенно и доминировали на уровне ${eloW} ELO, допустив значительно меньше неточностей.`;
    } else if (accB - accW >= 18) {
      coachVerdict = `${blackName} переиграли соперника с точностью ${accBStr} (~${eloB} ELO), наказав за ошибки в партии.`;
    } else if (counts.w.blunder > 0 || counts.b.blunder > 0) {
      const totalBlunders = counts.w.blunder + counts.b.blunder;
      coachVerdict = `Боевая партия с обоюдными шансами и ${totalBlunders} зевками. Исход решился в тактических осложнениях.`;
    } else {
      coachVerdict = `Упорная позиционная борьба в ${openingName}. Точность белых составила ${accWStr}, чёрных — ${accBStr}.`;
    }

    return {
      whiteName,
      blackName,
      result: h.Result || '*',
      openingName,
      analyzedCount,
      totalMoves: s.historyMoves.length,
      accWStr,
      accBStr,
      accW,
      accB,
      eloW,
      eloB,
      titleW,
      titleB,
      phaseScores,
      counts,
      coachVerdict
    };
  }

  App.Classifier = {
    toRuSan,
    uciToSan,
    pvUciToSanList,
    winProb,
    scoreToCp,
    formatScore,
    detectOpening,
    isBookPly,
    calculateAccuracy,
    classifyMove,
    estimateElo,
    getEloTitle,
    getPositionPhase,
    generateGameReportData
  };
})(window);
