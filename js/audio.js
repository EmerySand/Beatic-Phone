// Web Audio synth engine + step scheduler. Every sound is synthesized —
// no samples to download, works offline.
window.BP = window.BP || {};

BP.STEPS = 16;

BP.Audio = (function () {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let master = null;
  let noiseBuf = null;

  function ensure() {
    if (!ctx) {
      ctx = new AC();

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 20;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.25;

      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(comp);
      comp.connect(ctx.destination);

      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function mtof(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // --- Instruments -------------------------------------------------------

  function playKick(t) {
    const c = ensure();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    gain.gain.setValueAtTime(1.0, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  function playSnare(t) {
    const c = ensure();
    const noise = c.createBufferSource();
    noise.buffer = noiseBuf;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.6, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    noise.connect(hp);
    hp.connect(ng);
    ng.connect(master);
    noise.start(t);
    noise.stop(t + 0.2);

    const body = c.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(220, t);
    body.frequency.exponentialRampToValueAtTime(160, t + 0.08);
    const bg = c.createGain();
    bg.gain.setValueAtTime(0.35, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    body.connect(bg);
    bg.connect(master);
    body.start(t);
    body.stop(t + 0.14);
  }

  function playClap(t) {
    const c = ensure();
    const noise = c.createBufferSource();
    noise.buffer = noiseBuf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1600;
    bp.Q.value = 1.2;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, t);
    // Three quick bursts, then a tail — reads as a hand clap.
    [0, 0.02, 0.04].forEach(function (off) {
      gain.gain.setValueAtTime(0.55, t + off);
      gain.gain.exponentialRampToValueAtTime(0.1, t + off + 0.018);
    });
    gain.gain.setValueAtTime(0.55, t + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    noise.connect(bp);
    bp.connect(gain);
    gain.connect(master);
    noise.start(t);
    noise.stop(t + 0.3);
  }

  function playHat(t, dur, level) {
    const c = ensure();
    const noise = c.createBufferSource();
    noise.buffer = noiseBuf;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7200;
    const gain = c.createGain();
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(master);
    noise.start(t);
    noise.stop(t + dur + 0.02);
  }

  function playClosedHat(t) {
    playHat(t, 0.05, 0.32);
  }

  function playOpenHat(t) {
    playHat(t, 0.34, 0.26);
  }

  function playPerc(t) {
    const c = ensure();
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(330, t);
    osc.frequency.exponentialRampToValueAtTime(170, t + 0.09);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  function playBass(t, midi, dur) {
    const c = ensure();
    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = mtof(midi);
    const filt = c.createBiquadFilter();
    filt.type = 'lowpass';
    filt.Q.value = 1;
    filt.frequency.setValueAtTime(900, t);
    filt.frequency.exponentialRampToValueAtTime(350, t + dur);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.42, t + 0.008);
    gain.gain.setValueAtTime(0.42, t + Math.max(0.012, dur - 0.04));
    gain.gain.linearRampToValueAtTime(0, t + dur);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function playChord(t, midis, dur) {
    const c = ensure();
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.02);
    gain.gain.setValueAtTime(0.16, t + Math.max(0.03, dur - 0.08));
    gain.gain.linearRampToValueAtTime(0, t + dur);
    const filt = c.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 2400;
    filt.connect(gain);
    gain.connect(master);
    midis.forEach(function (m) {
      // Two slightly detuned oscillators per note for a soft pad width.
      [-6, 6].forEach(function (cents) {
        const osc = c.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = mtof(m);
        osc.detune.value = cents;
        const og = c.createGain();
        og.gain.value = 0.45;
        osc.connect(og);
        og.connect(filt);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      });
    });
  }

  const DRUM_PLAYERS = {
    kick: playKick,
    snare: playSnare,
    clap: playClap,
    chat: playClosedHat,
    ohat: playOpenHat,
    perc: playPerc,
  };

  // --- Scheduler ("tale of two clocks" lookahead pattern) ----------------

  const player = {
    pattern: null,
    playing: false,
    onStep: null,
    _onStop: null,
    _step: 0,
    _nextTime: 0,
    _timer: null,

    start: function (pattern, callbacks) {
      this.stop();
      const c = ensure();
      callbacks = callbacks || {};
      this.pattern = pattern;
      this.onStep = callbacks.onStep || null;
      this._onStop = callbacks.onStop || null;
      this.playing = true;
      this._step = 0;
      this._nextTime = c.currentTime + 0.06;
      const self = this;
      this._timer = setInterval(function () {
        self._tick();
      }, 25);
      this._tick();
    },

    stop: function () {
      if (!this.playing) return;
      clearInterval(this._timer);
      this._timer = null;
      this.playing = false;
      this.pattern = null;
      if (this.onStep) this.onStep(-1);
      this.onStep = null;
      const cb = this._onStop;
      this._onStop = null;
      if (cb) cb();
    },

    _tick: function () {
      const self = this;
      while (this._nextTime < ctx.currentTime + 0.12) {
        const pattern = this.pattern;
        const step = this._step;
        const spb = 60 / pattern.bpm / 4; // seconds per 16th step
        const swingDelay = step % 2 === 1 ? pattern.swing * spb : 0;
        const t = this._nextTime + swingDelay;
        this._schedule(pattern, step, t, spb);
        if (this.onStep) {
          const delayMs = Math.max(0, (t - ctx.currentTime) * 1000);
          const cb = this.onStep;
          setTimeout(function () {
            if (self.playing && self.pattern === pattern) cb(step);
          }, delayMs);
        }
        this._step = (step + 1) % BP.STEPS;
        this._nextTime += spb;
      }
    },

    _schedule: function (pattern, step, t, spb) {
      BP.DRUMS.forEach(function (d) {
        if (pattern.drums[d.id][step]) DRUM_PLAYERS[d.id](t);
      });
      const bassRow = pattern.bass[step];
      if (bassRow != null) playBass(t, BP.Theory.bassMidi(pattern, bassRow), spb * 0.95);
      if (step % 4 === 0) {
        const chordIdx = pattern.chords[step / 4];
        if (chordIdx != null) {
          playChord(t, BP.Theory.chordMidis(pattern, chordIdx), spb * 4 * 0.98);
        }
      }
    },
  };

  // --- One-shot previews (played when toggling cells on) ------------------

  function previewDrum(id) {
    const c = ensure();
    DRUM_PLAYERS[id](c.currentTime + 0.01);
  }

  function previewBass(pattern, row) {
    const c = ensure();
    playBass(c.currentTime + 0.01, BP.Theory.bassMidi(pattern, row), 0.25);
  }

  function previewChord(pattern, idx) {
    const c = ensure();
    playChord(c.currentTime + 0.01, BP.Theory.chordMidis(pattern, idx), 0.5);
  }

  return {
    unlock: ensure,
    player: player,
    previewDrum: previewDrum,
    previewBass: previewBass,
    previewChord: previewChord,
  };
})();

BP.DRUMS = [
  { id: 'kick', label: 'Kick' },
  { id: 'snare', label: 'Snare' },
  { id: 'clap', label: 'Clap' },
  { id: 'chat', label: 'Hat' },
  { id: 'ohat', label: 'Open hat' },
  { id: 'perc', label: 'Perc' },
];
