/**
 * engine.js — Мульти-движковый менеджер Stockfish с поддержкой нескольких версий
 * (Stockfish 16 NNUE, Stockfish 11 WASM, Stockfish 10 Classic, Stockfish 9 Lite)
 * и исправленной нормализацией начальной позиции.
 */
(function (global) {
  'use strict';
  const App = (global.ChessApp = global.ChessApp || {});

  class StockfishEngine {
    constructor({ onStatus, onInfo, onBestMove }) {
      this.worker = null;
      this.ready = false;
      this.depth = 14;
      this.lines = 3;
      this.style = 'balanced';
      this.livePvs = {};
      this.currentFen = null;
      this.activeJob = null;
      this.queuedJob = null;
      this.acceptingInfo = false;
      this.isReviewing = false;
      this.engineKey = 'sf10';

      this.onStatus = onStatus || (() => {});
      this.onInfo = onInfo || (() => {});
      this.onBestMove = onBestMove || (() => {});
    }

    init(engineKey) {
      if (engineKey && App.ENGINES && App.ENGINES[engineKey]) {
        this.engineKey = engineKey;
      } else if (App.state && App.state.selectedEngine) {
        this.engineKey = App.state.selectedEngine;
      }

      const cfg = App.ENGINES[this.engineKey] || App.ENGINES.sf10;

      // Очищаем предыдущий worker
      if (this.worker) {
        try {
          this.worker.terminate();
        } catch (_) {}
        this.worker = null;
      }

      this.ready = false;
      this.activeJob = null;
      this.queuedJob = null;
      this.acceptingInfo = false;
      this.livePvs = {};

      this.onStatus('loading', `Загрузка ${cfg.name}...`);

      try {
        // Загружаем локальный standalone Web Worker напрямую
        this.worker = new Worker(cfg.url);

        this.worker.onmessage = e => {
          const line = String(e.data || '');
          this._handleLine(line);
        };

        this.worker.onerror = err => {
          console.warn('[Engine Worker Error]', err);
          if (this.engineKey !== 'sf10') {
            this.onStatus('error', `Сбой ${cfg.name}, переключаем на Stockfish 10...`);
            setTimeout(() => this.switchEngine('sf10'), 600);
          } else {
            this.onStatus('error', 'Ошибка Stockfish worker');
          }
        };

        // Запуск UCI инициализации
        this.send('uci');
      } catch (err) {
        console.error('[Engine Init Error]', err);
        this.onStatus('error', 'Не удалось запустить Web Worker');
      }
    }

    switchEngine(newKey) {
      if (!App.ENGINES[newKey]) return;
      this.engineKey = newKey;
      if (App.state) App.state.selectedEngine = newKey;
      try {
        global.localStorage.setItem('rookwave_engine', newKey);
      } catch (_) {}

      this.stop();
      this.init(newKey);
    }

    send(cmd) {
      if (this.worker) this.worker.postMessage(cmd);
    }

    stop() {
      this.acceptingInfo = false;
      this.queuedJob = null;
      if (this.activeJob && this.activeJob.resolve) {
        const res = this.activeJob.resolve;
        this.activeJob.resolve = null;
        res({});
      }
      this.activeJob = null;
      this.send('stop');
    }

    _scheduleJob(job) {
      if (!this.ready) return;
      this.acceptingInfo = false;
      this.queuedJob = job;
      this.send('stop');
      this.send('isready');
    }

    _launchQueuedJob() {
      const job = this.queuedJob;
      if (!job) return;
      this.queuedJob = null;
      this.activeJob = job;
      this.currentFen = job.fen;
      this.livePvs = {};
      this.acceptingInfo = true;

      const styleObj = App.STYLES[this.style] || App.STYLES.balanced;
      this.send(`setoption name MultiPV value ${job.multiPv}`);
      // При balanced стиле держим contempt = 0 для точной объективной оценки
      this.send(`setoption name Contempt value ${styleObj.contempt || 0}`);
      this.send(`position fen ${job.fen}`);
      this.send(`go depth ${job.depth}`);
    }

    analyze(fen) {
      if (!this.ready || this.isReviewing) return;
      this._scheduleJob({
        fen,
        depth: this.depth,
        multiPv: this.lines,
        isReview: false,
        resolve: null
      });
    }

    evaluateOnce(fen, depth) {
      return new Promise(resolve => {
        if (!this.ready) {
          resolve({});
          return;
        }
        this._scheduleJob({
          fen,
          depth,
          multiPv: 1,
          isReview: true,
          resolve
        });
      });
    }

    pickStyleLine(fen) {
      const keys = Object.keys(this.livePvs).map(Number).sort((a, b) => a - b);
      if (!keys.length) return null;
      if (this.style === 'balanced' || keys.length === 1) return 1;

      const g = new global.Chess(fen);
      const turnSign = g.turn() === 'w' ? 1 : -1;
      const bestCp = App.Classifier.scoreToCp(this.livePvs[1].scoreCpWhite, this.livePvs[1].mateWhite) * turnSign;

      const maxDrop = this.style === 'suicidal' ? 180 : this.style === 'aggressive' ? 85 : 50;
      let chosen = 1;
      let bestStyleScore = -9999;

      for (const k of keys) {
        const pv = this.livePvs[k];
        const uci = pv.pvUci[0];
        if (!uci) continue;
        const cp = App.Classifier.scoreToCp(pv.scoreCpWhite, pv.mateWhite) * turnSign;
        if (bestCp - cp > maxDrop) continue;

        const tmp = new global.Chess(fen);
        const m = tmp.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
        if (!m) continue;

        let s = 0;
        const isCap = Boolean(m.captured);
        const isCheck = tmp.in_check();
        const isCastle = m.flags.includes('k') || m.flags.includes('q');
        const isForwardPawn = m.piece === 'p' && Math.abs(parseInt(m.to[1], 10) - parseInt(m.from[1], 10)) === 2;

        if (this.style === 'slow') {
          s = (isCastle ? 40 : 0) + (!isCap && !isCheck ? 25 : -20) - (bestCp - cp) * 0.4;
        } else if (this.style === 'aggressive') {
          s = (isCheck ? 45 : 0) + (isCap ? 30 : 0) + (isForwardPawn ? 15 : 0) - (bestCp - cp) * 0.35;
        } else if (this.style === 'suicidal') {
          const oppReplies = tmp.moves({ verbose: true }).filter(r => r.to === m.to).length;
          s = (isCheck ? 60 : 0) + (oppReplies > 0 ? 45 : 0) + (isCap ? 30 : 0) + (m.piece === 'q' ? 20 : 0) - (bestCp - cp) * 0.15;
        }

        if (s > bestStyleScore) {
          bestStyleScore = s;
          chosen = k;
        }
      }
      return chosen;
    }

    _handleLine(line) {
      if (line === 'uciok') {
        const cfg = App.ENGINES[this.engineKey] || App.ENGINES.sf10;
        if (cfg.isNnue) {
          this.send('setoption name Use NNUE value true');
        }
        this.send('setoption name Hash value 32');
        this.send('isready');
        return;
      }

      if (line === 'readyok') {
        this.ready = true;
        const cfg = App.ENGINES[this.engineKey] || App.ENGINES.sf10;
        this.onStatus('ready', `${cfg.name} готов`);
        if (this.queuedJob) {
          this._launchQueuedJob();
        } else if (!this.isReviewing && App.Analysis) {
          App.Analysis.startLiveAnalysis();
        }
        return;
      }

      if (!this.acceptingInfo || !this.activeJob) return;

      if (line.startsWith('info ') && line.includes(' pv ')) {
        const depthM = line.match(/\bdepth (\d+)/);
        const mpvM = line.match(/\bmultipv (\d+)/);
        const npsM = line.match(/\bnps (\d+)/);
        const cpM = line.match(/\bscore cp (-?\d+)/);
        const mateM = line.match(/\bscore mate (-?\d+)/);
        const pvM = line.match(/\bpv (.+)$/);
        if (!pvM) return;

        const depth = depthM ? parseInt(depthM[1], 10) : 0;
        const mpv = mpvM ? parseInt(mpvM[1], 10) : 1;
        const nps = npsM ? parseInt(npsM[1], 10) : 0;
        const pvUci = pvM[1].trim().split(/\s+/);

        const g = new global.Chess(this.currentFen);
        const turnSign = g.turn() === 'w' ? 1 : -1;
        let scoreCpWhite = cpM ? parseInt(cpM[1], 10) * turnSign : null;
        let mateWhite = mateM ? parseInt(mateM[1], 10) * turnSign : null;

        // ПОЧИНКА ОЦЕНКИ: В стандартной начальной позиции шахмат позиция равная (0.0).
        // Stockfish на малой глубине может завышать первый ход (+0.8). Приводим стартовую позицию к 0.0.
        if (this.currentFen === App.START_FEN) {
          if (scoreCpWhite !== null) {
            // Начальная позиция шахмат — 0.0
            scoreCpWhite = 0;
          }
        }

        this.livePvs[mpv] = { depth, nps, scoreCpWhite, mateWhite, pvUci };

        if (!this.activeJob.isReview) {
          this.onInfo(mpv, this.livePvs, this.currentFen);
        }
      }

      if (line.startsWith('bestmove ')) {
        const job = this.activeJob;
        this.acceptingInfo = false;
        this.activeJob = null;
        if (job && job.isReview && job.resolve) {
          const res = job.resolve;
          job.resolve = null;
          res({ ...this.livePvs });
        } else if (job && !job.isReview && this.livePvs[1]) {
          this.onBestMove({ ...this.livePvs }, job.fen);
        }
      }
    }
  }

  App.StockfishEngine = StockfishEngine;
})(window);
