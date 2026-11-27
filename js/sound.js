(function (global) {
  'use strict';
  const App = (global.ChessApp = global.ChessApp || {});

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.noiseBuffer = null;
      try {
        this.enabled = global.localStorage.getItem('chess_sound_enabled') !== 'false';
      } catch (_) {
        this.enabled = true;
      }
    }

    _ensureContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer && this.ctx) {
        const sr = this.ctx.sampleRate;
        const len = Math.floor(sr * 0.08);
        const buf = this.ctx.createBuffer(1, len, sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    }

    unlock() {
      if (!this.enabled) return;
      this._ensureContext();
    }

    toggle() {
      this.enabled = !this.enabled;
      try {
        global.localStorage.setItem('chess_sound_enabled', String(this.enabled));
      } catch (_) {}
      if (this.enabled) {
        this.unlock();
        this.playMove();
      }
      return this.enabled;
    }

    _woodThock(offset = 0, pitchStart = 185, pitchEnd = 78, gainLevel = 0.28, noiseFreq = 950) {
      const ctx = this._ensureContext();
      if (!ctx) return;
      const t = ctx.currentTime + offset;

      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitchStart, t);
      osc.frequency.exponentialRampToValueAtTime(pitchEnd, t + 0.045);

      oscGain.gain.setValueAtTime(0.001, t);
      oscGain.gain.linearRampToValueAtTime(gainLevel, t + 0.004);
      oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);

      osc.connect(oscGain);
      oscGain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);

      if (this.noiseBuffer) {
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(noiseFreq, t);
        filter.Q.setValueAtTime(1.8, t);

        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(gainLevel * 0.75, t);
        nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.038);

        noise.connect(filter);
        filter.connect(nGain);
        nGain.connect(ctx.destination);
        noise.start(t);
        noise.stop(t + 0.05);
      }
    }

    _tone(offset, freq, duration, gainLevel = 0.14, type = 'sine') {
      const ctx = this._ensureContext();
      if (!ctx) return;
      const t = ctx.currentTime + offset;

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(gainLevel, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + duration);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.01);
    }

    playMove() {
      if (!this.enabled) return;
      this._woodThock(0, 195, 82, 0.28, 1050);
    }

    playCapture() {
      if (!this.enabled) return;
      this._woodThock(0, 290, 120, 0.22, 1800);
      this._woodThock(0.028, 155, 62, 0.34, 850);
    }

    playCastle() {
      if (!this.enabled) return;
      this._woodThock(0, 190, 82, 0.26, 1000);
      this._woodThock(0.09, 225, 92, 0.25, 1250);
    }

    playCheck() {
      if (!this.enabled) return;
      this._woodThock(0, 210, 85, 0.24, 1200);
      this._tone(0.015, 740, 0.14, 0.13, 'triangle');
      this._tone(0.015, 1110, 0.11, 0.07, 'sine');
    }

    playPromote() {
      if (!this.enabled) return;
      this._woodThock(0, 200, 88, 0.24, 1100);
      this._tone(0.02, 523.25, 0.11, 0.12, 'triangle');
      this._tone(0.09, 783.99, 0.16, 0.13, 'triangle');
    }

    playGameOver() {
      if (!this.enabled) return;
      this._woodThock(0, 180, 72, 0.26, 950);
      this._tone(0.04, 440, 0.22, 0.11, 'triangle');
      this._tone(0.14, 329.63, 0.32, 0.12, 'triangle');
    }

    playForMove(move, chessInstance) {
      if (!this.enabled || !move) return;
      if (chessInstance && chessInstance.game_over()) {
        this.playGameOver();
      } else if (chessInstance && chessInstance.in_check()) {
        this.playCheck();
      } else if (move.flags && move.flags.includes('p')) {
        this.playPromote();
      } else if (move.flags && (move.flags.includes('k') || move.flags.includes('q'))) {
        this.playCastle();
      } else if (move.captured) {
        this.playCapture();
      } else {
        this.playMove();
      }
    }
  }

  App.SoundFX = SoundFX;
})(window);
