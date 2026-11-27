/**
 * renderer.js — Всё, что рисует интерфейс: доска, стрелки, PV-линии,
 * eval bar, график, список ходов, карточка тренера, точность игроков.
 */
(function (global) {
  'use strict';
  const App = (global.ChessApp = global.ChessApp || {});

  const { PIECE_SVG, CATEGORIES, CAT_ORDER, STYLES } = App;
  const {
    toRuSan, pvUciToSanList, winProb, formatScore, detectOpening, calculateAccuracy
  } = App.Classifier;

  // ==================== EVAL BAR ====================
  function updateEvalBar(cpWhite, mateWhite) {
    const D = App.dom;
    const s = App.state;
    if (!D.evalBar || !D.evalFill) return;

    let pct = 50;
    let label = '0.0';

    // В начальной позиции до первого хода оценка строго 0.0 и 50%
    if (s.currentPly === 0 && s.startFen === App.START_FEN) {
      pct = 50;
      label = '0.0';
    } else if (mateWhite !== null && mateWhite !== undefined) {
      pct = mateWhite > 0 ? 100 : 0;
      label = (mateWhite > 0 ? '+M' : '-M') + Math.abs(mateWhite);
    } else {
      pct = winProb(cpWhite || 0);
      label = formatScore(cpWhite, mateWhite);
    }

    pct = Math.max(3, Math.min(97, pct));
    D.evalBar.classList.toggle('flipped', s.flipped);
    D.evalFill.style.height = `${pct}%`;

    const whiteAdv = (mateWhite !== null && mateWhite !== undefined) ? mateWhite > 0 : (cpWhite || 0) > 4;
    const blackAdv = (mateWhite !== null && mateWhite !== undefined) ? mateWhite < 0 : (cpWhite || 0) < -4;

    if (s.currentPly === 0 && s.startFen === App.START_FEN) {
      if (D.evalBottom) D.evalBottom.textContent = s.flipped ? '' : '0.0';
      if (D.evalTop) D.evalTop.textContent = s.flipped ? '0.0' : '';
    } else if (whiteAdv) {
      if (D.evalBottom) D.evalBottom.textContent = s.flipped ? '' : label;
      if (D.evalTop) D.evalTop.textContent = s.flipped ? label : '';
    } else if (blackAdv) {
      if (D.evalTop) D.evalTop.textContent = s.flipped ? '' : label;
      if (D.evalBottom) D.evalBottom.textContent = s.flipped ? label : '';
    } else {
      if (D.evalBottom) D.evalBottom.textContent = s.flipped ? '' : '0.0';
      if (D.evalTop) D.evalTop.textContent = s.flipped ? '0.0' : '';
    }
  }

  // ==================== SOUND BUTTON ====================
  function updateSoundBtn() {
    const D = App.dom;
    const sound = App.sound;
    if (!D.btnSound) return;
    const onSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
    const offSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
    D.btnSound.innerHTML = sound.enabled ? onSvg : offSvg;
    D.btnSound.classList.toggle('muted-btn', !sound.enabled);
  }

  // ==================== ARROWS ====================
  function sqToCenter(sq) {
    const s = App.state;
    const file = sq.charCodeAt(0) - 97;
    const rank = parseInt(sq[1], 10) - 1;
    const col = s.flipped ? 7 - file : file;
    const row = s.flipped ? rank : 7 - rank;
    return { x: col * 100 + 50, y: row * 100 + 50 };
  }

  function makeArrowSvg(from, to, color, opacity = 0.8) {
    const a = sqToCenter(from);
    const b = sqToCenter(to);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return '';
    const ux = dx / len, uy = dy / len;
    const endX = b.x - ux * 24;
    const endY = b.y - uy * 24;
    const headBaseX = b.x - ux * 32;
    const headBaseY = b.y - uy * 32;
    const px = -uy * 16, py = ux * 16;

    return `
      <g opacity="${opacity}">
        <line x1="${a.x}" y1="${a.y}" x2="${endX}" y2="${endY}" stroke="${color}" stroke-width="14" stroke-linecap="round"/>
        <polygon points="${b.x},${b.y} ${headBaseX + px},${headBaseY + py} ${headBaseX - px},${headBaseY - py}" fill="${color}"/>
      </g>
    `;
  }

  function renderArrows() {
    const D = App.dom;
    const s = App.state;
    const engine = App.engine;
    if (!D.boardSvg) return;
    let svg = '';
    const fen = App.getChessAtPly(s.currentPly).fen();

    if (s.customArrow) {
      svg += makeArrowSvg(s.customArrow.from, s.customArrow.to, s.customArrow.color, 0.9);
    } else if (engine && engine.livePvs && engine.livePvs[1] && engine.livePvs[1].pvUci[0]) {
      const bestUci = engine.livePvs[1].pvUci[0];
      svg += makeArrowSvg(bestUci.slice(0, 2), bestUci.slice(2, 4), '#22c55e', 0.72);

      const sp = engine.pickStyleLine(fen);
      if (engine.style !== 'balanced' && sp && sp !== 1 && engine.livePvs[sp] && engine.livePvs[sp].pvUci[0]) {
        const sUci = engine.livePvs[sp].pvUci[0];
        if (sUci.slice(0, 4) !== bestUci.slice(0, 4)) {
          svg += makeArrowSvg(sUci.slice(0, 2), sUci.slice(2, 4), STYLES[engine.style].color, 0.82);
        }
      }
    }
    D.boardSvg.innerHTML = svg;
  }

  // ==================== PV LIST ====================
  function renderPvList() {
    const D = App.dom;
    const s = App.state;
    const engine = App.engine;
    if (!D.pvList || !engine) return;

    const keys = Object.keys(engine.livePvs).map(Number).sort((a, b) => a - b);
    const fen = App.getChessAtPly(s.currentPly).fen();

    if (!keys.length) {
      D.pvList.innerHTML = `<div class="pv-line"><span class="pv-score">—</span><span class="pv-moves">Расчёт вариантов...</span></div>`;
      return;
    }
    const stylePick = engine.pickStyleLine(fen);
    D.pvList.innerHTML = '';

    for (const k of keys) {
      const pv = engine.livePvs[k];
      if (!pv || !pv.pvUci || !pv.pvUci.length) continue;
      const row = document.createElement('div');
      row.className = 'pv-line' + (engine.style !== 'balanced' && k === stylePick ? ' style-pick' : '');
      row.dataset.uci = pv.pvUci[0];
      const scoreStr = formatScore(pv.scoreCpWhite, pv.mateWhite);
      const isPos = (pv.mateWhite !== null && pv.mateWhite !== undefined) ? pv.mateWhite > 0 : (pv.scoreCpWhite || 0) >= 0;
      const movesStr = pvUciToSanList(fen, pv.pvUci, 7);

      row.innerHTML = `
        <span class="pv-score ${isPos ? 'pos' : 'neg'}">${scoreStr}</span>
        ${engine.style !== 'balanced' && k === stylePick ? `<span class="style-tag" style="background:${STYLES[engine.style].color}">${STYLES[engine.style].label}</span>` : ''}
        <span class="pv-moves">${movesStr}</span>
      `;
      row.addEventListener('click', () => {
        if (pv.pvUci[0]) App.playUciMove(pv.pvUci[0]);
      });
      D.pvList.appendChild(row);
    }
  }

  // ==================== CAPTURED PIECES ====================
  function renderCapturedPieces(g) {
    const D = App.dom;
    const s = App.state;
    if (!D.topCaptured || !D.bottomCaptured) return;

    const starting = {
      w: { p: 8, r: 2, n: 2, b: 2, q: 1 },
      b: { p: 8, r: 2, n: 2, b: 2, q: 1 }
    };
    const current = {
      w: { p: 0, r: 0, n: 0, b: 0, q: 0 },
      b: { p: 0, r: 0, n: 0, b: 0, q: 0 }
    };

    const board = g.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && current[p.color] && current[p.color][p.type] !== undefined) {
          current[p.color][p.type]++;
        }
      }
    }

    const order = ['p', 'n', 'b', 'r', 'q'];
    const capturedByWhite = [];
    const capturedByBlack = [];

    order.forEach(type => {
      const bLost = Math.max(0, starting.b[type] - current.b[type]);
      for (let i = 0; i < bLost; i++) capturedByWhite.push('b' + type.toUpperCase());

      const wLost = Math.max(0, starting.w[type] - current.w[type]);
      for (let i = 0; i < wLost; i++) capturedByBlack.push('w' + type.toUpperCase());
    });

    const pieceSymbols = {
      wP: '♙', wN: '♘', wB: '♗', wR: '♖', wQ: '♕',
      bP: '♟', bN: '♞', bB: '♝', bR: '♜', bQ: '♛'
    };

    const topList = s.flipped ? capturedByBlack : capturedByWhite;
    const bottomList = s.flipped ? capturedByWhite : capturedByBlack;

    D.topCaptured.innerHTML = topList.map(k => `<span class="captured-piece">${pieceSymbols[k] || ''}</span>`).join('');
    D.bottomCaptured.innerHTML = bottomList.map(k => `<span class="captured-piece">${pieceSymbols[k] || ''}</span>`).join('');

    // Расчет разницы по материалу
    const pieceValues = { p: 1, n: 3, b: 3, r: 5, q: 9 };
    let whiteMat = 0;
    let blackMat = 0;
    ['p', 'n', 'b', 'r', 'q'].forEach(t => {
      whiteMat += (current.w[t] || 0) * pieceValues[t];
      blackMat += (current.b[t] || 0) * pieceValues[t];
    });
    const diff = whiteMat - blackMat; // >0 белые ведут, <0 черные
    const topIsWhite = s.flipped;
    const topDiff = topIsWhite ? diff : -diff;
    const bottomDiff = topIsWhite ? -diff : diff;

    if (D.topMaterialDiff) {
      D.topMaterialDiff.textContent = topDiff > 0 ? `+${topDiff}` : '';
      D.topMaterialDiff.style.display = topDiff > 0 ? 'inline-flex' : 'none';
    }
    if (D.bottomMaterialDiff) {
      D.bottomMaterialDiff.textContent = bottomDiff > 0 ? `+${bottomDiff}` : '';
      D.bottomMaterialDiff.style.display = bottomDiff > 0 ? 'inline-flex' : 'none';
    }

    const whiteName = s.pgnHeaders?.White
      ? `${s.pgnHeaders.White}${s.pgnHeaders.WhiteElo ? ` (${s.pgnHeaders.WhiteElo})` : ''}`
      : 'Белые';
    const blackName = s.pgnHeaders?.Black
      ? `${s.pgnHeaders.Black}${s.pgnHeaders.BlackElo ? ` (${s.pgnHeaders.BlackElo})` : ''}`
      : 'Чёрные';

    if (D.topPlayerName) D.topPlayerName.textContent = s.flipped ? whiteName : blackName;
    if (D.bottomPlayerName) D.bottomPlayerName.textContent = s.flipped ? blackName : whiteName;
  }

  // ==================== BOARD ====================
  function getSqCoords(sqName, flipped) {
    if (!sqName || sqName.length < 2) return { col: 0, row: 0 };
    const fileIdx = sqName.charCodeAt(0) - 97;
    const rankIdx = parseInt(sqName[1], 10) - 1;
    const col = flipped ? (7 - fileIdx) : fileIdx;
    const row = flipped ? rankIdx : (7 - rankIdx);
    return { col, row };
  }

  function renderBoard() {
    const D = App.dom;
    const s = App.state;
    if (!D.boardGrid) return;

    const g = App.getChessAtPly(s.currentPly);
    const board = g.board();
    const lastMove = s.currentPly > 0 ? s.historyMoves[s.currentPly - 1] : null;
    const currEval = s.plyAnalysis[s.currentPly];
    const inCheck = g.in_check();
    const turn = g.turn();

    const prevPly = s.lastRenderedPly;
    s.lastRenderedPly = s.currentPly;

    // Detect if we should animate piece move (smooth translation)
    const animatedMoves = [];
    if (
      prevPly !== undefined &&
      Math.abs(s.currentPly - prevPly) === 1 &&
      !s.skipNextAnimation &&
      !s.skipPieceAnimation
    ) {
      if (s.currentPly === prevPly + 1) {
        // Step forward 1 move
        const m = s.historyMoves[s.currentPly - 1];
        if (m) {
          animatedMoves.push({ to: m.to, from: m.from });
          // Castling rook
          if (m.flags && (m.flags.includes('k') || m.flags.includes('q'))) {
            if (m.piece === 'k' && m.from === 'e1' && m.to === 'g1') animatedMoves.push({ to: 'f1', from: 'h1' });
            else if (m.piece === 'k' && m.from === 'e1' && m.to === 'c1') animatedMoves.push({ to: 'd1', from: 'a1' });
            else if (m.piece === 'k' && m.from === 'e8' && m.to === 'g8') animatedMoves.push({ to: 'f8', from: 'h8' });
            else if (m.piece === 'k' && m.from === 'e8' && m.to === 'c8') animatedMoves.push({ to: 'd8', from: 'a8' });
          }
        }
      } else if (s.currentPly === prevPly - 1) {
        // Step backward 1 move (undo)
        const m = s.historyMoves[s.currentPly];
        if (m) {
          animatedMoves.push({ to: m.from, from: m.to });
          // Castling rook undo
          if (m.flags && (m.flags.includes('k') || m.flags.includes('q'))) {
            if (m.piece === 'k' && m.from === 'e1' && m.to === 'g1') animatedMoves.push({ to: 'h1', from: 'f1' });
            else if (m.piece === 'k' && m.from === 'e1' && m.to === 'c1') animatedMoves.push({ to: 'a1', from: 'd1' });
            else if (m.piece === 'k' && m.from === 'e8' && m.to === 'g8') animatedMoves.push({ to: 'h8', from: 'f8' });
            else if (m.piece === 'k' && m.from === 'e8' && m.to === 'c8') animatedMoves.push({ to: 'a8', from: 'd8' });
          }
        }
      }
    }
    s.skipNextAnimation = false;

    D.boardGrid.innerHTML = '';

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const rankIdx = s.flipped ? r : 7 - r;
        const fileIdx = s.flipped ? 7 - c : c;
        const sqName = 'abcdefgh'[fileIdx] + (rankIdx + 1);
        const isLight = (fileIdx + rankIdx) % 2 === 1;

        const sqEl = document.createElement('div');
        sqEl.className = 'sq ' + (isLight ? 'light' : 'dark');
        sqEl.dataset.sq = sqName;

        if (s.selectedSq === sqName) sqEl.classList.add('selected');
        if (lastMove && (lastMove.from === sqName || lastMove.to === sqName)) {
          sqEl.classList.add(lastMove.from === sqName ? 'last-from' : 'last-to');
        }

        const piece = board[7 - rankIdx][fileIdx];
        if (inCheck && piece && piece.type === 'k' && piece.color === turn) {
          sqEl.classList.add('in-check');
        }

        if (c === 0) {
          const cr = document.createElement('span');
          cr.className = 'coord-rank';
          cr.textContent = rankIdx + 1;
          sqEl.appendChild(cr);
        }
        if (r === 7) {
          const cf = document.createElement('span');
          cf.className = 'coord-file';
          cf.textContent = 'abcdefgh'[fileIdx];
          sqEl.appendChild(cf);
        }

        if (s.legalTargets.includes(sqName)) {
          const hint = document.createElement('div');
          hint.className = piece ? 'legal-ring' : 'legal-dot';
          sqEl.appendChild(hint);
        }

        if (piece) {
          const pKey = piece.color + piece.type.toUpperCase();
          const pEl = document.createElement('div');
          pEl.className = 'piece-svg-wrap';
          pEl.innerHTML = PIECE_SVG[pKey];
          pEl.dataset.sq = sqName;
          sqEl.appendChild(pEl);
        }

        if (lastMove && lastMove.to === sqName) {
          // Спиннер оценки хода в левом верхнем углу клетки фигуры
          if (s.isEvaluating && s.evaluatingPly === s.currentPly) {
            const spinner = document.createElement('div');
            spinner.className = 'sq-eval-spinner';
            spinner.title = 'Stockfish анализирует ход...';
            sqEl.appendChild(spinner);
          } else if (currEval && currEval.category) {
            const b = document.createElement('div');
            b.className = 'sq-badge';
            b.style.background = currEval.category.color;
            b.textContent = currEval.category.symbol;
            sqEl.appendChild(b);
          }
        }

        D.boardGrid.appendChild(sqEl);
      }
    }

    // Smooth piece glide animations
    if (animatedMoves.length > 0) {
      animatedMoves.forEach(anim => {
        const sqEl = D.boardGrid.querySelector(`.sq[data-sq="${anim.to}"]`);
        const pieceWrap = sqEl ? sqEl.querySelector('.piece-svg-wrap') : null;
        if (pieceWrap) {
          const fromCoord = getSqCoords(anim.from, s.flipped);
          const toCoord = getSqCoords(anim.to, s.flipped);
          const dx = (fromCoord.col - toCoord.col) * 100;
          const dy = (fromCoord.row - toCoord.row) * 100;

          pieceWrap.style.transform = `translate(${dx}%, ${dy}%)`;
          pieceWrap.style.transition = 'none';
          pieceWrap.style.zIndex = '15';
          pieceWrap.style.pointerEvents = 'none';

          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              pieceWrap.style.transition = 'transform 180ms cubic-bezier(0.2, 0, 0, 1)';
              pieceWrap.style.transform = 'translate(0, 0)';
              const cleanUp = () => {
                pieceWrap.style.transition = '';
                pieceWrap.style.transform = '';
                pieceWrap.style.zIndex = '';
                pieceWrap.style.pointerEvents = '';
              };
              pieceWrap.addEventListener('transitionend', cleanUp, { once: true });
              setTimeout(cleanUp, 260);
            });
          });
        }
      });
    }

    renderArrows();
    renderCapturedPieces(g);

    if (D.openingName) {
      D.openingName.textContent = detectOpening(s.startFen, s.historyMoves, s.currentPly);
    }
    if (D.plyCounter) {
      D.plyCounter.textContent = `${s.currentPly} / ${s.historyMoves.length}`;
    }
    if (D.navMoveSan) {
      if (s.currentPly === 0) {
        D.navMoveSan.textContent = 'Начало';
        if (D.navMoveBadge) D.navMoveBadge.style.display = 'none';
        if (D.navMoveEval) D.navMoveEval.textContent = '0.0';
      } else {
        const m = s.historyMoves[s.currentPly - 1];
        const moveNum = Math.ceil(s.currentPly / 2);
        const prefix = m.color === 'w' ? `${moveNum}. ` : `${moveNum}... `;
        D.navMoveSan.textContent = `${prefix}${toRuSan(m.san)}`;
        const a = s.plyAnalysis[s.currentPly];
        if (a && a.category && D.navMoveBadge) {
          D.navMoveBadge.textContent = a.category.symbol;
          D.navMoveBadge.style.background = a.category.color;
          D.navMoveBadge.style.display = 'inline-flex';
        } else if (D.navMoveBadge) {
          D.navMoveBadge.style.display = 'none';
        }
        if (D.navMoveEval) {
          D.navMoveEval.textContent = a ? formatScore(a.evalWhiteCp, a.mateWhite) : '...';
        }
      }
    }
  }

  // ==================== MOVES LIST ====================
  function renderMovesList() {
    const D = App.dom;
    const s = App.state;
    if (!D.movesList) return;
    D.movesList.innerHTML = '';

    for (let i = 0; i < s.historyMoves.length; i += 2) {
      const numEl = document.createElement('div');
      numEl.className = 'move-num';
      numEl.textContent = (i / 2 + 1) + '.';
      D.movesList.appendChild(numEl);

      for (let j = 0; j < 2; j++) {
        const ply = i + j + 1;
        const m = s.historyMoves[i + j];
        if (!m) {
          D.movesList.appendChild(document.createElement('div'));
          continue;
        }
        const cell = document.createElement('div');
        cell.className = 'move-cell' + (ply === s.currentPly ? ' active' : '');
        cell.dataset.ply = ply;

        const a = s.plyAnalysis[ply];
        const badgeHtml = (a && a.category)
          ? `<span class="move-tag" style="background:${a.category.color}">${a.category.symbol}</span>`
          : '';
        cell.innerHTML = `<span>${toRuSan(m.san)}</span>${badgeHtml}`;
        cell.addEventListener('click', () => {
          App.sound.unlock();
          App.goToPly(ply, true);
        });
        D.movesList.appendChild(cell);
      }
    }

    // Прокручиваем список ходов к текущему
    const activeCell = D.movesList.querySelector('.move-cell.active');
    if (activeCell) {
      const targetTop = activeCell.offsetTop - D.movesList.clientHeight / 2 + activeCell.offsetHeight / 2;
      D.movesList.scrollTop = Math.max(0, targetTop);
    }
  }

  // ==================== COACH CARD ====================
  function updateCoachCard() {
    const D = App.dom;
    const s = App.state;
    if (!D.coachText) return;

    if (D.userNote) {
      D.userNote.value = s.userNotes[s.currentPly] || '';
    }
    s.customArrow = null;

    if (s.currentPly === 0) {
      if (D.coachHead) D.coachHead.style.display = 'none';
      if (D.coachActions) D.coachActions.style.display = 'none';
      if (D.moveEvalInfo) D.moveEvalInfo.textContent = '';
      if (D.btnCoachOpenReport) {
        D.btnCoachOpenReport.style.display = (s.historyMoves && s.historyMoves.length > 0) ? 'inline-flex' : 'none';
      }
      D.coachText.textContent = 'Начальная позиция. Сделайте ход на доске или запустите «Полный анализ партии».';
      return;
    }

    const move = s.historyMoves[s.currentPly - 1];
    const a = s.plyAnalysis[s.currentPly];
    const prev = s.plyAnalysis[s.currentPly - 1];

    if (a && a.category) {
      if (D.coachHead) D.coachHead.style.display = 'flex';
      if (D.coachBadge) {
        D.coachBadge.textContent = `${a.category.symbol} ${a.category.label}`;
        D.coachBadge.style.background = a.category.color;
      }
      if (D.coachMoveSan) {
        D.coachMoveSan.textContent = `${Math.ceil(s.currentPly / 2)}${move.color === 'w' ? '.' : '...'} ${toRuSan(move.san)}`;
      }
      D.coachText.textContent = a.comment || '';
      if (D.moveEvalInfo) {
        D.moveEvalInfo.textContent = formatScore(a.evalWhiteCp, a.mateWhite);
      }

      const showActions = (prev && prev.bestUci) || a.category.key === 'blunder' || a.category.key === 'mistake' || a.category.key === 'inaccuracy' || a.category.key === 'miss';
      if (D.coachActions) D.coachActions.style.display = showActions ? 'flex' : 'none';
      if (D.btnCoachOpenReport) D.btnCoachOpenReport.style.display = 'inline-flex';
    } else {
      if (D.coachHead) D.coachHead.style.display = 'none';
      if (D.coachActions) D.coachActions.style.display = 'none';
      if (D.btnCoachOpenReport) {
        D.btnCoachOpenReport.style.display = (s.historyMoves && s.historyMoves.length > 0) ? 'inline-flex' : 'none';
      }
      if (D.moveEvalInfo) {
        D.moveEvalInfo.textContent = a ? formatScore(a.evalWhiteCp, a.mateWhite) : '';
      }
      D.coachText.textContent = `Ход ${toRuSan(move.san)}. Выполняется расчёт оценки Stockfish...`;
    }
  }

  // ==================== EVAL CHART ====================
  function drawEvalChart() {
    const D = App.dom;
    const s = App.state;
    if (!D.evalChart || !D.evalChart.getBoundingClientRect) return;

    const dpr = global.devicePixelRatio || 1;
    const rect = D.evalChart.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    D.evalChart.width = rect.width * dpr;
    D.evalChart.height = rect.height * dpr;
    const ctx = D.evalChart.getContext('2d');
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    // Центральная линия 0.0
    ctx.strokeStyle = '#323846';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    const total = Math.max(1, s.historyMoves.length);
    const pts = [];
    for (let ply = 0; ply <= s.historyMoves.length; ply++) {
      const a = s.plyAnalysis[ply];
      let pct = 50;
      if (a) {
        if (a.mateWhite !== null && a.mateWhite !== undefined) pct = a.mateWhite > 0 ? 100 : 0;
        else pct = winProb(a.evalWhiteCp || 0);
      }
      pts.push({ x: (ply / total) * w, y: h - (pct / 100) * h, ply });
    }

    // Заливка под графиком
    ctx.beginPath();
    ctx.moveTo(0, h);
    pts.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(pts[pts.length - 1].x, h);
    ctx.closePath();
    ctx.fillStyle = 'rgba(230, 234, 242, 0.18)';
    ctx.fill();

    // Линия графика
    ctx.beginPath();
    pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Маркер текущего хода
    const cur = pts[s.currentPly];
    if (cur) {
      ctx.strokeStyle = '#4f8cff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cur.x, 0);
      ctx.lineTo(cur.x, h);
      ctx.stroke();

      ctx.fillStyle = '#4f8cff';
      ctx.beginPath();
      ctx.arc(cur.x, cur.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ==================== REVIEW SUMMARY ====================
  function renderReviewSummary() {
    const D = App.dom;
    const s = App.state;
    if (!D.reviewSummary) return;

    const counts = { w: {}, b: {} };
    CAT_ORDER.forEach(k => { counts.w[k] = 0; counts.b[k] = 0; });
    const cpLosses = { w: [], b: [] };

    for (let ply = 1; ply <= s.historyMoves.length; ply++) {
      const a = s.plyAnalysis[ply];
      const color = s.historyMoves[ply - 1].color;
      if (a && a.category) {
        counts[color][a.category.key]++;
        cpLosses[color].push(a.cpLoss !== undefined ? a.cpLoss : (a.epLoss || 0) * 100);
      }
    }

    const accW = calculateAccuracy(cpLosses.w);
    const accB = calculateAccuracy(cpLosses.b);

    if (D.accWhite) D.accWhite.textContent = accW;
    if (D.accBlack) D.accBlack.textContent = accB;
    if (D.accBarWhite) D.accBarWhite.style.width = accW !== '—' ? accW : '0%';
    if (D.accBarBlack) D.accBarBlack.style.width = accB !== '—' ? accB : '0%';

    if (D.catTable) {
      D.catTable.innerHTML = '';
      CAT_ORDER.forEach(k => {
        const c = CATEGORIES[k];
        const countW = counts.w[k] || 0;
        const countB = counts.b[k] || 0;

        const tr = document.createElement('tr');
        tr.className = 'cat-row';
        tr.dataset.cat = k;
        tr.innerHTML = `
          <td class="cat-count w">${countW}</td>
          <td class="cat-center">
            <span class="cat-dot" style="background:${c.color}">${c.symbol}</span>
            <span class="cat-name">${c.label}</span>
          </td>
          <td class="cat-count b">${countB}</td>
        `;

        // Клик по строке категории переходит к первому такому ходу
        tr.addEventListener('click', () => {
          for (let p = 1; p <= s.historyMoves.length; p++) {
            if (s.plyAnalysis[p] && s.plyAnalysis[p].category && s.plyAnalysis[p].category.key === k) {
              const boardNav = document.querySelector('.bnav-btn[data-screen="screen-board"]');
              if (boardNav) boardNav.click();
              App.goToPly(p, true);
              break;
            }
          }
        });
        D.catTable.appendChild(tr);
      });
    }

    D.reviewSummary.style.display = 'flex';
    if (D.cardOpenReport) {
      D.cardOpenReport.style.display = 'block';
    }
  }

  // ==================== EXPORT MOVES BREAKDOWN ====================
  function updateExportAnalysisCard() {
    const D = App.dom;
    const s = App.state;
    if (!D.exportAnalysisCard) return;

    const total = s.historyMoves.length;
    let analyzed = 0;
    for (let p = 1; p <= total; p++) {
      if (s.plyAnalysis[p] && (s.plyAnalysis[p].evalWhiteCp !== undefined || s.plyAnalysis[p].mateWhite !== undefined)) {
        analyzed++;
      }
    }

    if (total === 0) {
      if (D.exportAnalysisStatus) {
        D.exportAnalysisStatus.textContent = 'Сделайте ходы для анализа';
        D.exportAnalysisStatus.className = 'analysis-status-text';
      }
      if (D.btnExportAnalyze) D.btnExportAnalyze.style.display = 'none';
      if (D.btnExportOpenReport) D.btnExportOpenReport.style.display = 'none';
      if (D.exportMovesCounter) D.exportMovesCounter.textContent = '0 ходов';
    } else if (analyzed >= total) {
      if (D.exportAnalysisStatus) {
        D.exportAnalysisStatus.textContent = `Анализ выполнен (${analyzed}/${total} ходов)`;
        D.exportAnalysisStatus.className = 'analysis-status-text done';
      }
      if (D.btnExportAnalyze) {
        D.btnExportAnalyze.style.display = 'inline-flex';
        D.btnExportAnalyze.textContent = 'Пересчитать';
      }
      if (D.btnExportOpenReport) D.btnExportOpenReport.style.display = 'inline-flex';
      if (D.exportMovesCounter) D.exportMovesCounter.textContent = `${total} ходов`;
    } else {
      if (D.exportAnalysisStatus) {
        D.exportAnalysisStatus.textContent = `Анализ: ${analyzed} из ${total} ходов`;
        D.exportAnalysisStatus.className = 'analysis-status-text';
      }
      if (D.btnExportAnalyze) {
        D.btnExportAnalyze.style.display = 'inline-flex';
        D.btnExportAnalyze.textContent = 'Анализ партии';
      }
      if (D.btnExportOpenReport) D.btnExportOpenReport.style.display = analyzed > 0 ? 'inline-flex' : 'none';
      if (D.exportMovesCounter) D.exportMovesCounter.textContent = `${analyzed}/${total} ходов`;
    }
  }

  function renderExportMovesBreakdown() {
    const D = App.dom;
    const s = App.state;
    if (!D.exportMovesBreakdown) return;

    updateExportAnalysisCard();

    if (!s.historyMoves || s.historyMoves.length === 0) {
      D.exportMovesBreakdown.innerHTML = '<div class="export-no-moves">Нет ходов в партии. Сделайте ходы на доске или импортируйте PGN.</div>';
      return;
    }

    let html = '';
    for (let ply = 1; ply <= s.historyMoves.length; ply++) {
      const move = s.historyMoves[ply - 1];
      const a = s.plyAnalysis[ply];
      const moveNum = Math.ceil(ply / 2);
      const isWhite = move.color === 'w';
      const moveNotation = `${moveNum}${isWhite ? '.' : '...'} ${toRuSan(move.san)}`;

      let badgeHtml = '';
      let scoreHtml = '—';
      let commentText = 'Ожидает анализа движком...';

      if (a) {
        if (a.category) {
          badgeHtml = `<span class="breakdown-badge" style="background:${a.category.color}">${a.category.symbol} ${a.category.label}</span>`;
        }
        scoreHtml = formatScore(a.evalWhiteCp, a.mateWhite);
        if (a.comment) {
          commentText = a.comment;
        } else if (a.evalWhiteCp !== undefined || a.mateWhite !== null) {
          commentText = `Оценка: ${scoreHtml}`;
        }
      }

      if (s.userNotes && s.userNotes[ply]) {
        commentText += ` <span class="breakdown-user-note">[Заметка: ${s.userNotes[ply]}]</span>`;
      }

      const scoreSign = (a && a.mateWhite)
        ? (a.mateWhite > 0 ? 'pos' : 'neg')
        : ((a && a.evalWhiteCp > 15) ? 'pos' : ((a && a.evalWhiteCp < -15) ? 'neg' : 'neu'));

      html += `
        <div class="breakdown-item" data-ply="${ply}">
          <div class="breakdown-header">
            <span class="breakdown-san">${moveNotation}</span>
            <div class="breakdown-tags">
              ${badgeHtml}
              <span class="breakdown-score ${scoreSign}">${scoreHtml}</span>
            </div>
          </div>
          <div class="breakdown-comment">${commentText}</div>
        </div>
      `;
    }

    D.exportMovesBreakdown.innerHTML = html;

    D.exportMovesBreakdown.querySelectorAll('.breakdown-item').forEach(item => {
      item.addEventListener('click', () => {
        const p = parseInt(item.dataset.ply, 10);
        if (!isNaN(p)) {
          if (D.exportModal) D.exportModal.classList.remove('open');
          const boardNav = document.querySelector('.bnav-btn[data-screen="screen-board"]');
          if (boardNav) boardNav.click();
          App.goToPly(p, true);
        }
      });
    });
  }

  // ==================== GAME REPORT (CHESS.COM STYLE) ====================
  function renderGameReportModal() {
    const D = App.dom;
    const s = App.state;
    if (!D.reportModalContent) return;

    if (!s.historyMoves || s.historyMoves.length === 0) {
      D.reportModalContent.innerHTML = '<div class="report-empty">Сыграйте или загрузите партию для формирования отчёта.</div>';
      return;
    }

    const data = App.Classifier.generateGameReportData();
    const CAT = App.CATEGORIES;

    const phaseNames = {
      opening: 'Дебют',
      middlegame: 'Миттельшпиль',
      endgame: 'Эндшпиль'
    };

    let phasesHtml = '';
    ['opening', 'middlegame', 'endgame'].forEach(ph => {
      const ps = data.phaseScores[ph];
      const hasMoves = ps.movesCount > 0 && ps.whiteScore !== null;
      const scoreW = hasMoves ? `${ps.whiteScore} / 10` : '—';
      const scoreB = hasMoves ? `${ps.blackScore} / 10` : '—';
      const valW = hasMoves ? parseFloat(ps.whiteScore) : 5;
      const valB = hasMoves ? parseFloat(ps.blackScore) : 5;
      const sum = (valW + valB) || 1;
      const pctW = hasMoves ? Math.max(10, Math.min(90, Math.round((valW / sum) * 100))) : 50;

      phasesHtml += `
        <div class="phase-card">
          <div class="phase-head">
            <span class="phase-name">${phaseNames[ph]}</span>
            <div class="phase-scores">
              <strong class="w-score">${scoreW}</strong>
              <span class="phase-vs">vs</span>
              <strong class="b-score">${scoreB}</strong>
            </div>
          </div>
          ${hasMoves ? `
            <div class="phase-bar-track">
              <div class="phase-bar-fill-w" style="width:${pctW}%"></div>
              <div class="phase-bar-fill-b" style="width:${100 - pctW}%"></div>
            </div>
          ` : `
            <div class="phase-skipped">Партия завершилась до эндшпиля</div>
          `}
        </div>
      `;
    });

    let catTableHtml = '';
    App.CAT_ORDER.forEach(k => {
      const c = CAT[k];
      const countW = data.counts.w[k] || 0;
      const countB = data.counts.b[k] || 0;
      if (countW > 0 || countB > 0) {
        catTableHtml += `
          <tr class="report-cat-row" data-cat="${k}">
            <td class="cat-count w">${countW}</td>
            <td class="cat-center">
              <span class="cat-dot" style="background:${c.color}">${c.symbol}</span>
              <span class="cat-name">${c.label}</span>
            </td>
            <td class="cat-count b">${countB}</td>
          </tr>
        `;
      }
    });

    D.reportModalContent.innerHTML = `
      <!-- Карточки рейтинга игроков -->
      <div class="report-elo-row">
        <div class="report-player-card white-player-card">
          <div class="report-player-label">Белые</div>
          <div class="report-player-title">${data.whiteName}</div>
          <div class="report-elo-val">~${data.eloW} ELO</div>
          <div class="report-elo-badge">${data.titleW}</div>
          <div class="report-acc-pill">Точность: <strong>${data.accWStr}</strong></div>
        </div>

        <div class="report-vs-col">
          <div class="report-vs-badge">VS</div>
          <div class="report-result-pill">${data.result}</div>
        </div>

        <div class="report-player-card black-player-card">
          <div class="report-player-label">Чёрные</div>
          <div class="report-player-title">${data.blackName}</div>
          <div class="report-elo-val">~${data.eloB} ELO</div>
          <div class="report-elo-badge">${data.titleB}</div>
          <div class="report-acc-pill">Точность: <strong>${data.accBStr}</strong></div>
        </div>
      </div>

      <!-- Фазы партии по 10-балльной шкале -->
      <div class="report-section">
        <div class="report-section-title">
          <span>Оценка по фазам партии (10-балльная шкала)</span>
        </div>
        <div class="phases-grid">
          ${phasesHtml}
        </div>
      </div>

      <!-- Резюме тренера -->
      <div class="report-verdict-box">
        <div class="verdict-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></div>
        <div class="verdict-text">${data.coachVerdict}</div>
      </div>

      <!-- Таблица ходов -->
      ${catTableHtml ? `
        <div class="report-section">
          <div class="report-section-title"><span>Качество ходов</span></div>
          <table class="cat-table">${catTableHtml}</table>
        </div>
      ` : ''}
    `;

    D.reportModalContent.querySelectorAll('.report-cat-row').forEach(row => {
      row.addEventListener('click', () => {
        const k = row.dataset.cat;
        for (let p = 1; p <= s.historyMoves.length; p++) {
          if (s.plyAnalysis[p] && s.plyAnalysis[p].category && s.plyAnalysis[p].category.key === k) {
            if (D.reportModal) D.reportModal.classList.remove('open');
            const boardNav = document.querySelector('.bnav-btn[data-screen="screen-board"]');
            if (boardNav) boardNav.click();
            App.goToPly(p, true);
            break;
          }
        }
      });
    });
  }

  function openGameReportModal() {
    const D = App.dom;
    const s = App.state;

    if (!s.historyMoves || s.historyMoves.length === 0) {
      alert('Сыграйте или загрузите партию для формирования отчёта.');
      return;
    }

    renderGameReportModal();
    if (D.reportModal) {
      D.reportModal.classList.add('open');
    }
  }

  function copyGameReportText() {
    const s = App.state;
    if (!s.historyMoves || s.historyMoves.length === 0) return;
    const data = App.Classifier.generateGameReportData();

    let text = `Отчёт о партии RookWave\n`;
    text += `Партия: ${data.whiteName} vs ${data.blackName} · Результат: ${data.result}\n`;
    text += `Дебют: ${data.openingName}\n\n`;
    text += `Оценка рейтинга движком:\n`;
    text += `  Белые (${data.whiteName}): ~${data.eloW} ELO (${data.titleW}), Точность: ${data.accWStr}\n`;
    text += `  Чёрные (${data.blackName}): ~${data.eloB} ELO (${data.titleB}), Точность: ${data.accBStr}\n\n`;
    text += `Оценка по фазам партии (по 10-балльной шкале):\n`;
    text += `  Дебют: ${data.phaseScores.opening.whiteScore || '—'}/10 vs ${data.phaseScores.opening.blackScore || '—'}/10\n`;
    text += `  Миттельшпиль: ${data.phaseScores.middlegame.whiteScore || '—'}/10 vs ${data.phaseScores.middlegame.blackScore || '—'}/10\n`;
    text += `  Эндшпиль: ${data.phaseScores.endgame.whiteScore || '—'}/10 vs ${data.phaseScores.endgame.blackScore || '—'}/10\n\n`;
    text += `Резюме тренера: ${data.coachVerdict}\n`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        App.PGN.showToast('Отчёт о партии скопирован');
      });
    } else {
      prompt('Скопируйте текст отчёта:', text);
    }
  }

  // ==================== PUBLIC API ====================
  App.Renderer = {
    updateEvalBar,
    updateSoundBtn,
    sqToCenter,
    makeArrowSvg,
    renderArrows,
    renderPvList,
    renderCapturedPieces,
    renderBoard,
    renderMovesList,
    updateCoachCard,
    drawEvalChart,
    renderReviewSummary,
    updateExportAnalysisCard,
    renderExportMovesBreakdown,
    renderGameReportModal,
    openGameReportModal,
    copyGameReportText
  };
})(window);
