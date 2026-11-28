/* ============================================================
   audio.js — fully synthesized Web Audio SFX (no external files)
   ============================================================ */
(function () {
  'use strict';
  var SD = (window.SD = window.SD || {});

  var Audio = (SD.Audio = {
    ctx: null,
    master: null,
    muted: false,
    ready: false,
    volume: 0.5,
    _last: {},
    _noiseBuf: null
  });

  Audio.init = function () {
    if (Audio.ready) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      Audio.ctx = new AC();
      Audio.master = Audio.ctx.createGain();
      Audio.master.gain.value = Audio.muted ? 0 : Audio.volume;
      Audio.master.connect(Audio.ctx.destination);
      Audio.ready = true;
      // pre-render a short noise buffer for percussive sounds
      var len = Math.floor(Audio.ctx.sampleRate * 0.5);
      var buf = Audio.ctx.createBuffer(1, len, Audio.ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      Audio._noiseBuf = buf;
    } catch (e) {
      Audio.ready = false;
    }
  };

  Audio.resume = function () {
    if (!Audio.ready) Audio.init();
    if (Audio.ctx && Audio.ctx.state === 'suspended') {
      try { Audio.ctx.resume(); } catch (e) { }
    }
  };

  Audio.setMuted = function (m) {
    Audio.muted = !!m;
    if (Audio.master && Audio.ctx) {
      Audio.master.gain.setTargetAtTime(Audio.muted ? 0 : Audio.volume, Audio.ctx.currentTime, 0.02);
    }
  };

  Audio.setVolume = function (v) {
    Audio.volume = Math.max(0, Math.min(1, v));
    if (Audio.master && !Audio.muted) Audio.master.gain.value = Audio.volume;
  };

  Audio._t = function () {
    if (!Audio.ready) Audio.init();
    if (!Audio.ready || !Audio.ctx) return 0;
    if (Audio.ctx.state === 'suspended') { try { Audio.ctx.resume(); } catch (e) { } }
    return Audio.ctx.currentTime;
  };

  Audio._tone = function (opt) {
    if (Audio.muted) return;
    var t = Audio._t();
    if (!t) return;
    try {
      var o = Audio.ctx.createOscillator();
      var g = Audio.ctx.createGain();
      o.type = opt.type || 'sine';
      o.frequency.setValueAtTime(opt.f0 || 440, t);
      if (opt.f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.f1), t + (opt.dur || 0.15));
      var peak = (opt.gain === undefined ? 0.25 : opt.gain);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + (opt.attack || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0001, t + (opt.dur || 0.15));
      var node = o;
      if (opt.filter) {
        var f = Audio.ctx.createBiquadFilter();
        f.type = opt.filter;
        f.frequency.value = opt.cutoff || 1200;
        node.connect(f); f.connect(g);
      } else node.connect(g);
      g.connect(Audio.master);
      o.start(t); o.stop(t + (opt.dur || 0.15) + 0.02);
    } catch (e) { }
  };

  Audio._noise = function (opt) {
    if (Audio.muted) return;
    var t = Audio._t();
    if (!t || !Audio._noiseBuf) return;
    try {
      var src = Audio.ctx.createBufferSource();
      src.buffer = Audio._noiseBuf;
      var f = Audio.ctx.createBiquadFilter();
      f.type = opt.filter || 'bandpass';
      f.frequency.setValueAtTime(opt.f0 || 1200, t);
      if (opt.f1) f.frequency.exponentialRampToValueAtTime(Math.max(60, opt.f1), t + (opt.dur || 0.12));
      f.Q.value = opt.q === undefined ? 0.9 : opt.q;
      var g = Audio.ctx.createGain();
      var peak = (opt.gain === undefined ? 0.2 : opt.gain);
      g.gain.setValueAtTime(peak, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (opt.dur || 0.12));
      src.connect(f); f.connect(g); g.connect(Audio.master);
      src.start(t); src.stop(t + (opt.dur || 0.12) + 0.02);
    } catch (e) { }
  };

  /* ---------- named sfx ---------- */
  var SFX = {
    click: function () { Audio._tone({ f0: 620, f1: 880, dur: 0.06, type: 'triangle', gain: 0.12 }); },
    back: function () { Audio._tone({ f0: 520, f1: 300, dur: 0.08, type: 'triangle', gain: 0.1 }); },
    hover: function () { Audio._tone({ f0: 400, f1: 520, dur: 0.04, type: 'sine', gain: 0.05 }); },

    swing: function (p) {
      Audio._noise({ f0: 700 + (p || 0) * 500, f1: 2400, dur: 0.1, gain: 0.1, filter: 'bandpass', q: 0.7 });
    },
    hit: function (heavy) {
      Audio._noise({ f0: heavy ? 240 : 620, f1: 90, dur: heavy ? 0.22 : 0.12, gain: heavy ? 0.34 : 0.2, filter: 'lowpass', q: 1 });
      Audio._tone({ f0: 150, f1: 60, dur: 0.14, type: 'square', gain: heavy ? 0.2 : 0.1 });
    },
    clash: function () {
      Audio._tone({ f0: 1800, f1: 900, dur: 0.16, type: 'triangle', gain: 0.12 });
      Audio._noise({ f0: 4200, f1: 1400, dur: 0.14, gain: 0.12, filter: 'highpass' });
    },
    shoot: function (kind) {
      if (kind === 'laser') Audio._tone({ f0: 1500, f1: 340, dur: 0.14, type: 'sawtooth', gain: 0.1 });
      else if (kind === 'rocket') Audio._noise({ f0: 300, f1: 1200, dur: 0.3, gain: 0.16, filter: 'bandpass' });
      else if (kind === 'bow') Audio._tone({ f0: 900, f1: 220, dur: 0.11, type: 'triangle', gain: 0.12 });
      else Audio._noise({ f0: 1500, f1: 400, dur: 0.08, gain: 0.16, filter: 'bandpass' });
    },
    explode: function (big) {
      Audio._noise({ f0: big ? 900 : 600, f1: 60, dur: big ? 0.5 : 0.32, gain: big ? 0.4 : 0.28, filter: 'lowpass', q: 0.6 });
      Audio._tone({ f0: 110, f1: 34, dur: big ? 0.45 : 0.28, type: 'sine', gain: 0.26 });
    },
    skill: function (color) {
      var map = { red: 440, green: 620, purple: 300, blue: 820, orange: 520, yellow: 700 };
      var f = map[color] || 500;
      Audio._tone({ f0: f * 0.6, f1: f * 1.8, dur: 0.26, type: 'sawtooth', gain: 0.09 });
      Audio._tone({ f0: f * 2, f1: f * 3, dur: 0.18, type: 'sine', gain: 0.05 });
    },
    charge: function () { Audio._tone({ f0: 300, f1: 900, dur: 0.14, type: 'sine', gain: 0.06 }); },
    jump: function () { Audio._tone({ f0: 300, f1: 620, dur: 0.1, type: 'triangle', gain: 0.08 }); },
    land: function () { Audio._noise({ f0: 320, f1: 100, dur: 0.09, gain: 0.1, filter: 'lowpass' }); },
    shield: function (on) {
      if (on) Audio._tone({ f0: 220, f1: 420, dur: 0.22, type: 'sine', gain: 0.08 });
      else Audio._tone({ f0: 420, f1: 180, dur: 0.14, type: 'sine', gain: 0.05 });
    },
    ko: function () {
      Audio._tone({ f0: 220, f1: 55, dur: 0.9, type: 'sawtooth', gain: 0.18 });
      Audio._noise({ f0: 900, f1: 80, dur: 0.9, gain: 0.2, filter: 'lowpass' });
    },
    win: function () {
      var notes = [523, 659, 784, 1047];
      for (var i = 0; i < notes.length; i++) {
        (function (n, i) {
          setTimeout(function () { Audio._tone({ f0: n, dur: 0.3, type: 'triangle', gain: 0.12 }); }, i * 95);
        })(notes[i], i);
      }
    },
    zombie: function () { Audio._tone({ f0: 130, f1: 70, dur: 0.35, type: 'sawtooth', gain: 0.08 }); },
    tick: function () { Audio._tone({ f0: 1000, f1: 900, dur: 0.03, type: 'square', gain: 0.05 }); }
  };

  Audio.play = function (name, arg) {
    if (Audio.muted) return;
    var fn = SFX[name];
    if (!fn) return;
    // rate-limit identical sounds
    var now = U_now();
    var last = Audio._last[name] || 0;
    var gap = (name === 'swing' || name === 'hit') ? 45 : 20;
    if (now - last < gap) return;
    Audio._last[name] = now;
    try { fn(arg); } catch (e) { }
  };

  function U_now() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
})();
