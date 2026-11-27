/**
 * input.js — Обработчики ввода: pointer events (клик + drag с плавной анимацией),
 * клавиатура, клик по графику, PV-линии.
 * Исправлена прокрутка интерфейса на мобильных устройствах и ПК.
 */
(function (global) {
  'use strict';
  const App = (global.ChessApp = global.ChessApp || {});

  const { PIECE_SVG } = App;

  App.initInput = function () {
    const D = App.dom;
    const s = App.state;
    let dragState = null;
    let activeHoverSq = null;

    // ==================== PV LIST CLICK ====================
    D.pvList.addEventListener('pointerdown', e => {
      const row = e.target.closest('.pv-line');
      if (row && row.dataset.uci) {
        e.preventDefault();
        App.sound.unlock();
        App.playUciMove(row.dataset.uci);
      }
    });

    // ==================== BOARD POINTER EVENTS ====================
    D.boardGrid.addEventListener('pointerdown', e => {
      const sqEl = e.target.closest('.sq');
      if (!sqEl) return;
      const sq = sqEl.dataset.sq;
      const g = App.getChessAtPly(s.currentPly);

      // Если уже выбрана фигура и кликнули на легальную клетку для хода
      if (s.selectedSq && s.legalTargets.includes(sq)) {
        e.preventDefault();
        App.sound.unlock();
        App.tryMove(s.selectedSq, sq);
        return;
      }

      const piece = g.get(sq);
      // БЛОКИРУЕМ SCROLL ТОЛЬКО ПРИ ЗАХВАТЕ СВОЕЙ ФИГУРЫ!
      // При касании пустых клеток или клеток противника — скролл страницы РАБОТАЕТ СВОБОДНО!
      if (piece && piece.color === g.turn()) {
        e.preventDefault(); // Захватываем жест для перемещения фигуры
        App.sound.unlock();

        const wasSame = s.selectedSq === sq;
        s.selectedSq = sq;
        s.legalTargets = g.moves({ square: sq, verbose: true }).map(m => m.to);
        App.Renderer.renderBoard();

        const sqRect = sqEl.getBoundingClientRect();
        const isTouch = e.pointerType === 'touch';

        dragState = {
          from: sq,
          pieceKey: piece.color + piece.type.toUpperCase(),
          size: sqRect.width,
          startX: e.clientX,
          startY: e.clientY,
          isTouch: isTouch,
          ghost: null,
          moved: false,
          wasSame: wasSame
        };
      } else {
        // Касание пустой клетки — сбрасываем выбор, НЕ вызываем e.preventDefault(),
        // позволяя пользователю прокручивать страницу жестом по доске!
        if (s.selectedSq) {
          s.selectedSq = null;
          s.legalTargets = [];
          App.Renderer.renderBoard();
        }
      }
    });

    // ==================== DRAG WITH SMOOTH ANIMATION ====================
    global.addEventListener('pointermove', e => {
      if (!dragState) return;

      const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);
      // Порог для старта перетаскивания (микро-сдвиг для точности)
      if (!dragState.moved && dist > 4) {
        dragState.moved = true;

        // Помечаем исходную фигуру на доске полупрозрачной
        const pEl = D.boardGrid.querySelector(`.sq[data-sq="${dragState.from}"] .piece-svg-wrap`);
        if (pEl) pEl.classList.add('dragging');

        // Создаем анимированный drag-ghost
        const ghost = document.createElement('div');
        ghost.className = 'drag-ghost pickup-anim';
        ghost.style.width = dragState.size + 'px';
        ghost.style.height = dragState.size + 'px';
        ghost.innerHTML = PIECE_SVG[dragState.pieceKey];
        document.body.appendChild(ghost);
        dragState.ghost = ghost;
      }

      if (dragState.ghost) {
        e.preventDefault(); // Предотвращаем скролл страницы только во время активного drag

        // Для сенсорных экранов смещаем фигуру на 35px выше пальца,
        // чтобы палец не заслонял саму фигуру и целевую клетку!
        const touchOffsetY = dragState.isTouch ? -36 : 0;
        const targetX = e.clientX;
        const targetY = e.clientY + touchOffsetY;

        dragState.ghost.style.left = targetX + 'px';
        dragState.ghost.style.top = targetY + 'px';

        // Подсветка клетки под курсором/пальцем
        const elUnder = document.elementFromPoint(e.clientX, targetY);
        const hoverSqEl = elUnder ? elUnder.closest('.sq') : null;
        const hoverSq = hoverSqEl ? hoverSqEl.dataset.sq : null;

        if (hoverSq !== activeHoverSq) {
          if (activeHoverSq) {
            const prevEl = D.boardGrid.querySelector(`.sq[data-sq="${activeHoverSq}"]`);
            if (prevEl) prevEl.classList.remove('drag-hover');
          }
          activeHoverSq = hoverSq;
          if (hoverSqEl && s.legalTargets.includes(hoverSq)) {
            hoverSqEl.classList.add('drag-hover');
          }
        }
      }
    }, { passive: false });

    function finishDrag(e) {
      if (!dragState) return;
      const { from, ghost, moved, wasSame, isTouch } = dragState;

      // Очищаем подсветку целевой клетки
      if (activeHoverSq) {
        const prevEl = D.boardGrid.querySelector(`.sq[data-sq="${activeHoverSq}"]`);
        if (prevEl) prevEl.classList.remove('drag-hover');
        activeHoverSq = null;
      }

      if (ghost) ghost.remove();
      dragState = null;

      if (moved && e) {
        const touchOffsetY = isTouch ? -36 : 0;
        const el = document.elementFromPoint(e.clientX, e.clientY + touchOffsetY) || document.elementFromPoint(e.clientX, e.clientY);
        const targetSqEl = el ? el.closest('.sq') : null;
        const to = targetSqEl ? targetSqEl.dataset.sq : null;

        if (to && to !== from) {
          s.skipNextAnimation = true;
          if (App.tryMove(from, to)) {
            return;
          }
          s.skipNextAnimation = false;
        }

        // Если сбросили на недопустимую клетку — сбрасываем выбор
        s.selectedSq = null;
        s.legalTargets = [];
        App.Renderer.renderBoard();
      } else if (wasSame) {
        // Повторный клик на ту же фигуру — отмена выбора
        s.selectedSq = null;
        s.legalTargets = [];
        App.Renderer.renderBoard();
      } else {
        App.Renderer.renderBoard();
      }
    }

    global.addEventListener('pointerup', finishDrag);
    global.addEventListener('pointercancel', () => finishDrag(null));

    // ==================== KEYBOARD ====================
    global.addEventListener('keydown', e => {
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;

      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        App.sound.unlock();
      }
      if (e.key === 'ArrowLeft') App.goToPly(s.currentPly - 1, true);
      else if (e.key === 'ArrowRight') App.goToPly(s.currentPly + 1, true);
      else if (e.key === 'Home' || e.key === 'ArrowUp') App.goToPly(0, true);
      else if (e.key === 'End' || e.key === 'ArrowDown') App.goToPly(s.historyMoves.length, true);
    });

    // ==================== EVAL CHART CLICK ====================
    D.evalChart.addEventListener('click', e => {
      if (!s.historyMoves.length) return;
      App.sound.unlock();
      const rect = D.evalChart.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      App.goToPly(Math.round(ratio * s.historyMoves.length), true);
    });
  };
})(window);
