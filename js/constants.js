(function (global) {
  'use strict';
  const App = (global.ChessApp = global.ChessApp || {});

  App.START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  // ==================== SVG PIECES (Staunton) ====================
  App.PIECE_SVG = {
    wK: `<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#fff" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#fff"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/></g></svg>`,
    wQ: `<svg viewBox="0 0 45 45"><g fill="#fff" fill-rule="evenodd" stroke="#111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zm16.5-4.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0zM33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0z"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z" stroke-linecap="butt"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" stroke-linecap="butt"/><path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/></g></svg>`,
    wR: `<svg viewBox="0 0 45 45"><g fill="#fff" fill-rule="evenodd" stroke="#111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zm3-3v-4h21v4H12zm-1-22V9h4v2h5V9h5v2h5V9h4v5" stroke-linecap="butt"/><path d="M34 14l-3 3H14l-3-3"/><path d="M31 17v12.5H14V17" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/><path d="M11 14h23" fill="none" stroke-linejoin="miter"/></g></svg>`,
    wB: `<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g fill="#fff" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke-linejoin="miter"/></g></svg>`,
    wN: `<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="#fff"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="#fff"/><path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0zm5.433-9.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill="#111"/></g></svg>`,
    wP: `<svg viewBox="0 0 45 45"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linecap="round"/></svg>`,
    bK: `<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#1b1d22" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#1b1d22"/><path d="M20 8h5" stroke-linejoin="miter"/><path d="M32 29.5s8.5-4 6.03-9.65C34.15 14 25 18 22.5 24.5l.01 2.1-.01-2.1C20 18 9.906 14 6.997 19.85c-2.497 5.65 4.853 9 4.853 9M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" stroke="#e5e7eb"/></g></svg>`,
    bQ: `<svg viewBox="0 0 45 45"><g fill-rule="evenodd" stroke="#111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g fill="#1b1d22" stroke="none"><circle cx="6" cy="12" r="2.75"/><circle cx="14" cy="9" r="2.75"/><circle cx="22.5" cy="8" r="2.75"/><circle cx="31" cy="9" r="2.75"/><circle cx="39" cy="12" r="2.75"/></g><path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z" fill="#1b1d22" stroke-linecap="butt"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" fill="#1b1d22" stroke-linecap="butt"/><path d="M11 38.5a35 35 1 0 0 23 0" fill="none" stroke-linecap="butt"/><path d="M11 29a35 35 1 0 1 23 0m-21.5 2.5h20m-21 3a35 35 1 0 0 22 0m-23 3a35 35 1 0 0 24 0" fill="none" stroke="#e5e7eb"/></g></svg>`,
    bR: `<svg viewBox="0 0 45 45"><g fill-rule="evenodd" stroke="#111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zm3.5-7l1.5-2.5h17l1.5 2.5h-20zm-.5 4v-4h21v4H12z" fill="#1b1d22" stroke-linecap="butt"/><path d="M14 29.5v-13h17v13H14z" fill="#1b1d22" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z" fill="#1b1d22" stroke-linecap="butt"/><path d="M12 35.5h21m-20-4h19m-18-2h17m-17-13h17M11 14h23" fill="none" stroke="#e5e7eb" stroke-width="1" stroke-linejoin="miter"/></g></svg>`,
    bB: `<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><g fill="#1b1d22" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke="#e5e7eb" stroke-linejoin="miter"/></g></svg>`,
    bN: `<svg viewBox="0 0 45 45"><g fill="none" fill-rule="evenodd" stroke="#111" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="#1b1d22"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="#1b1d22"/><path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0zm5.433-9.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z" fill="#e5e7eb" stroke="#e5e7eb"/><path d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34-2.37-4.49-5.79-6.64-9.19-7.16l-.51-.1z" fill="#e5e7eb" stroke="none"/></g></svg>`,
    bP: `<svg viewBox="0 0 45 45"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#1b1d22" stroke="#111" stroke-width="1.5" stroke-linecap="round"/></svg>`
  };

  // ==================== ENGINE LIST ====================
  App.ENGINES = {
    sf16: {
      id: 'sf16',
      name: 'Stockfish 16 (NNUE)',
      badge: 'SF 16 NNUE',
      desc: 'Нейросеть NNUE • Максимальная сила игры (~3500+ ELO)',
      url: './js/engines/stockfish-16.js',
      isLocal: true,
      isNnue: true
    },
    sf11: {
      id: 'sf11',
      name: 'Stockfish 11 (Strong)',
      badge: 'SF 11 ASM',
      desc: 'Мощный движок WebAssembly (~3400 ELO)',
      url: './js/engines/stockfish-11.js',
      isLocal: true,
      isNnue: false
    },
    sf10: {
      id: 'sf10',
      name: 'Stockfish 10 (Master)',
      badge: 'SF 10 Classic',
      desc: 'Классический стабильный анализ (~3200 ELO)',
      url: './js/engines/stockfish-10.js',
      isLocal: true,
      isNnue: false
    },
    sf9: {
      id: 'sf9',
      name: 'Stockfish 9 (Lite)',
      badge: 'SF 9 Lite',
      desc: 'Легковесный движок для быстрой игры (~2800 ELO)',
      url: './js/engines/stockfish-9.js',
      isLocal: true,
      isNnue: false
    }
  };

  // ==================== CHESS.COM CATEGORIES ====================
  App.CATEGORIES = {
    brilliant:  { key: 'brilliant',  label: 'Блестящий',        symbol: '!!', color: '#1baca6' },
    great:      { key: 'great',      label: 'Отличный',         symbol: '!',  color: '#5c8bb0' },
    best:       { key: 'best',       label: 'Лучший',           symbol: '★',  color: '#96bc4b' },
    excellent:  { key: 'excellent',  label: 'Превосходный',     symbol: '✓',  color: '#96bc4b' },
    good:       { key: 'good',       label: 'Хороший',          symbol: '✓',  color: '#96af8b' },
    book:       { key: 'book',       label: 'Дебютный',         symbol: '⩲',  color: '#a88865' },
    inaccuracy: { key: 'inaccuracy', label: 'Неточность',       symbol: '?!', color: '#f7c631' },
    mistake:    { key: 'mistake',    label: 'Ошибка',           symbol: '?',  color: '#e6912c' },
    miss:       { key: 'miss',       label: 'Упущенная победа', symbol: '✕',  color: '#ee6b5b' },
    blunder:    { key: 'blunder',    label: 'Зевок',            symbol: '??', color: '#ca3431' }
  };

  App.CAT_ORDER = [
    'brilliant', 'great', 'best', 'excellent', 'good',
    'book', 'inaccuracy', 'mistake', 'miss', 'blunder'
  ];

  // ==================== PLAYSTYLES ====================
  App.STYLES = {
    slow:       { label: 'Slow',       contempt: -30, color: '#14b8a6' },
    balanced:   { label: 'Balanced',   contempt: 0,   color: '#4f8cff' },
    aggressive: { label: 'Aggressive', contempt: 50,  color: '#f59e0b' },
    suicidal:   { label: 'Suicidal',   contempt: 100, color: '#ef4444' }
  };

  // ==================== ECO OPENING BOOK ====================
  App.OPENINGS = {
    'e4': 'Дебют королевской пешки',
    'd4': 'Дебют ферзевой пешки',
    'c4': 'Английское начало',
    'Nf3': 'Дебют Рети',
    'f4': 'Дебют Бёрда',
    'b3': 'Дебют Ларсена',
    'g3': 'Венгерское начало',
    'e4 e5': 'Открытая партия',
    'e4 e5 Nf3': 'Дебют королевского коня',
    'e4 e5 Nf3 Nc6': 'Открытый дебют коня',
    'e4 e5 Nf3 Nc6 Bb5': 'Испанская партия (Ruy Lopez)',
    'e4 e5 Nf3 Nc6 Bb5 a6': 'Испанская партия: разменная / Морфи',
    'e4 e5 Nf3 Nc6 Bb5 Nf6': 'Испанская партия: Берлинская защита',
    'e4 e5 Nf3 Nc6 Bc4': 'Итальянская партия',
    'e4 e5 Nf3 Nc6 Bc4 Bc5': 'Тишайшая итальянка (Giuoco Piano)',
    'e4 e5 Nf3 Nc6 Bc4 Nf6': 'Защита двух коней',
    'e4 e5 Nf3 Nc6 d4': 'Шотландская партия',
    'e4 e5 Nf3 Nc6 d4 exd4 Nxd4': 'Шотландская партия: разменный',
    'e4 e5 Nf3 Nf6': 'Русская партия (Защита Петрова)',
    'e4 e5 Nf3 d6': 'Защита Филидора',
    'e4 e5 Nc3': 'Венская партия',
    'e4 e5 f4': 'Королевский гамбит',
    'e4 e5 f4 exf4': 'Принятый королевский гамбит',
    'e4 c5': 'Сицилианская защита',
    'e4 c5 Nf3': 'Сицилианская: ход конем',
    'e4 c5 Nf3 d6': 'Сицилианская: 2...d6',
    'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6': 'Сицилианская: вариант Найдорфа',
    'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6': 'Сицилианская: вариант Дракона',
    'e4 c5 Nf3 Nc6': 'Сицилианская: 2...Nc6',
    'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4': 'Открытая Сицилианская',
    'e4 c5 Nf3 e6': 'Сицилианская: вариант Паульсена',
    'e4 c5 c3': 'Сицилианская: вариант Алапина',
    'e4 e6': 'Французская защита',
    'e4 e6 d4 d5': 'Французская защита: классическая',
    'e4 e6 d4 d5 Nc3': 'Французская: система Паульсена',
    'e4 e6 d4 d5 Nd2': 'Французская: вариант Тарраша',
    'e4 e6 d4 d5 e5': 'Французская: система задвижения',
    'e4 c6': 'Защита Каро-Канн',
    'e4 c6 d4 d5': 'Защита Каро-Канн: главное продолжение',
    'e4 c6 d4 d5 Nc3': 'Каро-Канн: классическая система',
    'e4 c6 d4 d5 e5': 'Каро-Канн: система задвижения',
    'e4 d5': 'Скандинавская защита',
    'e4 d5 exd5 Qxd5': 'Скандинавская: 2...Qxd5',
    'e4 Nf6': 'Защита Алехина',
    'e4 d6': 'Защита Пирца-Уфимцева',
    'e4 g6': 'Современная защита',
    'd4 d5': 'Закрытый дебют',
    'd4 d5 c4': 'Ферзевый гамбит',
    'd4 d5 c4 e6': 'Отказанный ферзевый гамбит',
    'd4 d5 c4 c6': 'Славянская защита',
    'd4 d5 c4 dxc4': 'Принятый ферзевый гамбит',
    'd4 d5 Nf3 Nf6 Bf4': 'Лондонская система',
    'd4 d5 Bf4': 'Лондонская система',
    'd4 Nf6': 'Индийская защита',
    'd4 Nf6 Bf4': 'Лондонская система против коня',
    'd4 Nf6 c4': 'Индийский комплекс',
    'd4 Nf6 c4 g6': 'Староиндийский комплекс',
    'd4 Nf6 c4 g6 Nc3 Bg7': 'Староиндийская защита',
    'd4 Nf6 c4 g6 Nc3 d5': 'Защита Грюнфельда',
    'd4 Nf6 c4 e6': 'Новоиндийский комплекс',
    'd4 Nf6 c4 e6 Nc3 Bb4': 'Защита Нимцовича',
    'd4 Nf6 c4 e6 Nf3 b6': 'Новоиндийская защита',
    'd4 Nf6 c4 c5': 'Защита Бенони',
    'd4 f5': 'Голландская защита',
    'c4 e5': 'Английское начало: сицилианский цвет',
    'c4 c5': 'Английское начало: симметричный вариант'
  };

  // ==================== SAMPLE GAMES ====================
  App.SAMPLES = {
    opera: `[Event "Opera Game"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
    kasparov: `[Event "Wijk aan Zee"]
[White "Garry Kasparov"]
[Black "Veselin Topalov"]
[Result "1-0"]

1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0`,
    blunder: `[Event "Blunder Showcase"]
[White "Player A"]
[Black "Player B"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 Nxe4 8. O-O Nxc3 9. bxc3 Bxc3 10. Qb3 Bxa1 11. Bxf7+ Kf8 12. Bg5 Ne7 13. Ne5 Bxd4 14. Bg6 d5 15. Qf3+ Bf5 16. Bxf5 Bxe5 17. Be6+ Bf6 18. Bxf6 gxf6 19. Qxf6+ Ke8 20. Qf7# 1-0`
  };
})(window);
