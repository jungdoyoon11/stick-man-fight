/* ============================================================
   game.js — world, loop, input, rounds, survival, rendering
   ============================================================ */
(function () {
  'use strict';
  var SD = window.SD, U = SD.U, Fx = SD.Fx;

  var W = 1600, H = 900;

  var defaults = {
    instantKO: true,
    energyShield: true,
    gravity: 'on',          // on | off | random
    damage: 1,              // 1..2
    giantWeapon: false,
    doubleTrouble: false,
    superJump: false,
    rounds: 1,
    muted: false,
    volume: 0.5,
    touch: 'auto',          // auto | on | off
    quality: 'high',
    healthbars: true,       // floating HP bar above each stickman
    hand: 'right'           // righty | lefty — joystick side in single player
  };

  SD.defaults = defaults;
  SD.poolEnabled = null;   // null = all weapons allowed

  function loadSettings() {
    var s = {};
    for (var k in defaults) s[k] = defaults[k];
    try {
      var raw = window.localStorage.getItem('sd_settings');
      if (raw) {
        var o = JSON.parse(raw);
        for (var k2 in o) if (k2 in s) s[k2] = o[k2];
      }
    } catch (e) { }
    return s;
  }
  SD.loadSettings = loadSettings;
  SD.saveSettings = function (s) {
    try { window.localStorage.setItem('sd_settings', JSON.stringify(s)); } catch (e) { }
  };

  /* ---------------- weapon pool ---------------- */
  SD.poolList = function () {
    var ids = SD.poolEnabled;
    if (!ids) return SD.Weapons.list.map(function (w) { return w.id; });
    return ids.slice();
  };
  SD.pickWeaponId = function () {
    var pool = SD.poolList();
    if (!pool.length) return 'unarmed';
    return pool[Math.floor(Math.random() * pool.length)];
  };

  /* ============================================================
     Game
     ============================================================ */
  function Game(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.dpr = 1;
    this.w = 1; this.h = 1;
    this.settings = loadSettings();
    this.time = 0;
    this.state = 'menu';
    this.effects = [];
    this.particles = [];
    this.fighters = [];
    this.zombies = [];
    this.players = [];
    this.world = { platforms: [], tempPlatforms: [], bounds: { left: 0, right: W }, killY: 1000, map: SD.Maps.list[0] };
    this.shake = 0;
    this.flash = 0;
    this.slowmo = 0;
    this.hitstop = 0;
    this.camera = { x: W / 2, y: H / 2, kick: 0 };
    this.gravityScale = 1;
    this.gravityTimer = 0;
    this.match = null;
    this.round = 1;
    this.scores = [0, 0];
    this.roundTime = 60;
    this.bannerT = 0;
    this.keys = {};
    this.sticks = [
      { active: false, id: null, bx: 0, by: 0, x: 0, y: 0, dx: 0, dy: 0, mag: 0, moved: false },
      { active: false, id: null, bx: 0, by: 0, x: 0, y: 0, dx: 0, dy: 0, mag: 0, moved: false }
    ];
    this.skillHeld = [false, false];
    this.isTouch = false;
    this.touchOverride = false;
    this.attract = { map: SD.Maps.byId.rebirth || SD.Maps.list[0], t: 0, f1: null, f2: null };
    this.lastFrame = 0;
    this.acc = 0;
    this.hud = {};
    this.zombieSeq = 0;
    this.survival = null;
    this._bind();
    this.initAttract();
    this.resize();
    this.applySettings();
  }

  var G = Game.prototype;

  Game.create = function () {
    var canvas = document.getElementById('game');
    var g = new Game(canvas);
    SD.game = g;
    g.loop();
    return g;
  };

  /* ---------------- setup ---------------- */
  G._bind = function () {
    var self = this;
    window.addEventListener('resize', function () { self.resize(); });
    window.addEventListener('orientationchange', function () { setTimeout(function () { self.resize(); }, 120); });

    window.addEventListener('keydown', function (e) {
      if (e.repeat) {
        self.keys[e.code] = true;
        return;
      }
      self.keys[e.code] = true;
      SD.Audio.resume();
      if (e.code === 'Escape') {
        if (self.state === 'playing') self.pause();
        else if (self.state === 'paused') self.resume();
      }
      if (e.code === 'KeyR' && (self.state === 'playing' || self.state === 'paused')) self.restart();
      // prevent page scroll on arrows/space
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Slash'].indexOf(e.code) >= 0) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', function (e) { self.keys[e.code] = false; });

    var c = this.canvas;
    if (!c) return;
    c.addEventListener('pointerdown', function (e) { self.onPointerDown(e); }, { passive: false });
    c.addEventListener('pointermove', function (e) { self.onPointerMove(e); }, { passive: false });
    c.addEventListener('pointerup', function (e) { self.onPointerUp(e); }, { passive: false });
    c.addEventListener('pointercancel', function (e) { self.onPointerUp(e); }, { passive: false });
    c.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    c.addEventListener('touchstart', function (e) { SD.Audio.resume(); }, { passive: true });
  };

  G.resize = function () {
    var c = this.canvas;
    if (!c) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    var w = window.innerWidth, h = window.innerHeight;
    this.w = w; this.h = h;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    c.style.width = w + 'px';
    c.style.height = h + 'px';
  };

  G.applySettings = function () {
    var s = this.settings;
    SD.Audio.setMuted(!!s.muted);
    SD.Audio.setVolume(s.volume === undefined ? 0.5 : s.volume);
    if (this.state === 'menu' || this.state === 'paused') this.gravityScale = 1;
  };

  G.initAttract = function () {
    var map = this.attract.map;
    this.attract.f1 = new SD.Fighter(this, {
      index: 0, team: 0, color: '#0044ff', accessory: 'none', weaponId: 'sword', name: 'P1',
      x: 620, y: 600, scaleBase: 1
    });
    this.attract.f2 = new SD.Fighter(this, {
      index: 1, team: 1, color: '#ff1111', accessory: 'none', weaponId: 'katana', name: 'P2',
      x: 980, y: 600, scaleBase: 1
    });
    this.attract.map = SD.Maps.byId.rebirth || SD.Maps.list[0];
    this.loadMapPlatforms(this.attract.map);
  };
  G.loadMapPlatforms = function (map) {
    var plats = [];
    var all = map.platforms.concat(map.walls || []);
    for (var i = 0; i < all.length; i++) {
      var p = all[i];
      var copy = {};
      for (var k in p) copy[k] = p[k];
      if (p.motion) {
        copy.motion = {};
        for (var m in p.motion) copy.motion[m] = p.motion[m];
      }
      copy.dx = 0; copy.dy = 0; copy.dAng = 0;
      plats.push(copy);
    }
    this.world.platforms = plats;
    this.world.tempPlatforms = [];
    this.world.bounds = map.bounds || { left: 0, right: W };
    this.world.killY = map.killY || 1000;
    this.world.map = map;
    this.platTime = 0;
    SD.Physics.updatePlatforms(this.world, 0, 0);
  };

  /* ---------------- spawns ---------------- */
  /**
   * Drop a spawn point onto the nearest walkable surface so an idle fighter
   * never starts inside geometry or in the void. Returns the hip position.
   */
  G.snapSpawn = function (x, y, scale) {
    var plats = this.world.platforms;
    var sc = scale || SD.SCALE || 1;
    var foot = 46 * sc;
    var surf = SD.Physics.surfaceAt(x, y - 80, y + 360, plats);
    if (!surf) surf = SD.Physics.surfaceAt(x, y - 60, y + 900, plats);
    if (!surf) return { x: x, y: y, snapped: false };
    var p = surf.plat;
    var c = Math.cos(p.angle), s = Math.sin(p.angle), hw = p.w * 0.5, hh = p.h * 0.5;
    var ax = p.cx - hw * c + hh * s, ay = p.cy - hw * s - hh * c;
    var bx = p.cx + hw * c + hh * s, by = p.cy + hw * s - hh * c;
    var lo = Math.min(ax, bx), hi = Math.max(ax, bx);
    var margin = Math.min(80, 26 * sc);
    var nx = x;
    if (hi - lo > margin * 2 + 20) nx = U.clamp(x, lo + margin, hi - margin);
    var t = (bx - ax) !== 0 ? (nx - ax) / (bx - ax) : 0;
    var sy = ay + (by - ay) * t;
    return { x: nx, y: sy - foot - 1, snapped: true };
  };

  G.buildSpawns = function (map) {
    var out = [];
    var src = map.spawns || [{ x: 600, y: 600 }, { x: 1000, y: 600 }];
    for (var i = 0; i < src.length; i++) {
      out.push(this.snapSpawn(src[i].x, src[i].y));
    }
    this.world.spawns = out;
    return out;
  };

  /* ---------------- match ---------------- */
  G.startMatch = function (cfg) {
    cfg = cfg || {};
    var s = this.settings;
    var map = cfg.mapId ? SD.Maps.get(cfg.mapId) : SD.Maps.random();
    this.match = {
      mode: cfg.mode || 'pvc',
      difficulty: cfg.difficulty || 'normal',
      rounds: cfg.rounds === undefined ? (s.rounds === undefined ? 1 : s.rounds) : cfg.rounds,
      mapId: map.id,
      p1: cfg.p1 || {},
      p2: cfg.p2 || {},
      p1weapon: cfg.p1weapon || null,
      p2weapon: cfg.p2weapon || null
    };
    this.map = map;
    this.loadMapPlatforms(map);
    this.buildSpawns(map);
    this.effects.length = 0;
    this.particles.length = 0;
    this.fighters.length = 0;
    this.players.length = 0;
    this.zombies.length = 0;
    this.scores = [0, 0];
    this.round = 1;
    this.time = 0;
    this.slowmo = 0;
    this.flash = 0;
    this.shake = 0;

    var mode = this.match.mode;
    var p1cfg = this.match.p1 || {};
    var p2cfg = this.match.p2 || {};

    var p1w = this.match.p1weapon || SD.pickWeaponId();
    var sp1 = this.world.spawns[0];
    var p1 = new SD.Fighter(this, {
      index: 0, team: 0, isCPU: false, name: p1cfg.name || 'P1',
      color: p1cfg.color || '#0044ff', accessory: p1cfg.accessory || 'none',
      weaponId: p1w, x: sp1.x, y: sp1.y
    });
    p1.spawnPoint = { x: sp1.x, y: sp1.y };
    this.fighters.push(p1);
    this.players.push(p1);

    if (mode === 'pvp') {
      var p2w = this.match.p2weapon || SD.pickWeaponId();
      var sp2 = this.world.spawns[1];
      var p2 = new SD.Fighter(this, {
        index: 1, team: 1, isCPU: false, name: p2cfg.name || 'P2',
        color: p2cfg.color || '#ff1111', accessory: p2cfg.accessory || 'none',
        weaponId: p2w, x: sp2.x, y: sp2.y
      });
      p2.spawnPoint = { x: sp2.x, y: sp2.y };
      this.fighters.push(p2);
      this.players.push(p2);
    } else if (mode === 'pvc') {
      var p2w2 = this.match.p2weapon || SD.pickWeaponId();
      var sp3 = this.world.spawns[1];
      var cpu = new SD.Fighter(this, {
        index: 1, team: 1, isCPU: true, difficulty: this.match.difficulty, name: 'CPU',
        color: '#ff1111', accessory: 'none', weaponId: p2w2,
        x: sp3.x, y: sp3.y
      });
      cpu.spawnPoint = { x: sp3.x, y: sp3.y };
      cpu.target = p1;
      this.fighters.push(cpu);
    } else if (mode === 'survival') {
      this.survival = { score: 0, kills: 0, wave: 1, spawnTimer: 0, waveTimer: 0, nextWaveKills: 8 };
    }

    // double trouble second weapon
    if (s.doubleTrouble) {
      for (var i = 0; i < this.fighters.length; i++) {
        var f = this.fighters[i];
        if (!f.weapon) continue;
        var w2 = SD.pickWeaponId();
        if (w2 === 'unarmed') continue;
        f.weapon2Id = w2;
        f.weapon2 = SD.Weapons.byId[w2] || null;
      }
    }

    this.state = 'playing';
    this.readyHold = !!cfg.ready;
    this.hand = cfg.hand || this.settings.hand || 'right';
    this.startRound(true);
    if (SD.UI) SD.UI.onMatchStart(this);
  };

  G.startRound = function (first) {
    var map = this.map;
    this.effects.length = 0;
    this.particles.length = 0;
    for (var pi = this.world.platforms.length - 1; pi >= 0; pi--) {
      if (this.world.platforms[pi].temp) this.world.platforms.splice(pi, 1);
    }
    this.roundTime = this.match.mode === 'survival' ? 0 : 60;
    this.roundEndTimer = 0;
    this.koTimer = 0;
    this.slowmo = 0;

    for (var i = 0; i < this.fighters.length; i++) {
      var f = this.fighters[i];
      if (f.zombie) continue;
      var sp = f.spawnPoint || (this.world.spawns && this.world.spawns[i]) || (map.spawns[i] || map.spawns[0]);
      f.reset(sp.x, sp.y, f.weaponId, f.weapon2Id);
      f.invuln = 0.8;
      f.aim = f.index === 0 ? -0.25 : Math.PI + 0.25;
      f.facing = f.index === 0 ? 1 : -1;
      // easy bots give the newcomer a beat before they close in
      f.spawnGuard = f.isCPU ? (f.difficulty === 'easy' ? 1.6 : 0.9) : 0;
      if (f.isCPU) f.target = this.players[0];
    }
    // zombies cleared each round in survival
    if (this.match.mode === 'survival') {
      this.zombies.length = 0;
      this.zombies.length = 0;
      for (var k = this.fighters.length - 1; k >= 0; k--) {
        if (this.fighters[k].zombie) this.fighters.splice(k, 1);
      }
      this.survival.spawnTimer = 1.2;
      this.survival.waveTimer = 0;
    }
    this.banner(first ? (this.match.mode === 'survival' ? 'SURVIVAL' : ('ROUND ' + this.round)) : ('ROUND ' + this.round), 1.6);
    if (SD.UI) SD.UI.updateHUD(this);
  };

  G.restart = function () {
    if (!this.match) return;
    this.startMatch(this.match);
  };

  G.pause = function () {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    if (SD.UI) SD.UI.showPause(true);
  };

  G.resume = function () {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    if (SD.UI) SD.UI.showPause(false);
    SD.Audio.resume();
  };

  G.quit = function () {
    this.state = 'menu';
    this.match = null;
    this.fighters.length = 0;
    this.players.length = 0;
    this.effects.length = 0;
    this.particles.length = 0;
    this.survival = null;
    this.loadMapPlatforms(SD.Maps.byId.rebirth || SD.Maps.list[0]);
    this.initAttractPositions();
    if (SD.UI) SD.UI.onQuit();
  };

  G.initAttractPositions = function () {
    if (this.attract.f1) { this.attract.f1.reset(600, 628, 'sword'); }
    if (this.attract.f2) { this.attract.f2.reset(1000, 628, 'katana'); }
  };

  /* ---------------- input ---------------- */
  G.updateInput = function (dt) {
    var s = this.settings;
    // touch, an explicit touch setting, or a mouse dragging on the canvas
    var touchOn = this.isTouch || s.touch === 'on' ||
      !!(this.sticks[0] && this.sticks[0].active) || !!(this.sticks[1] && this.sticks[1].active);

    for (var i = 0; i < this.players.length; i++) {
      var f = this.players[i];
      if (!f.alive) { f.setInput({ mag: 0 }); continue; }
      if (i === 1 && this.match && this.match.mode === 'pvc') continue;

      var inp = { jx: 0, jy: 0, mx: 0, ax: 0, ay: 0, mag: 0, shield: false, skill: false, jump: false };
      if (i === 0) {
        if (this.keys['KeyA']) inp.jx -= 1;
        if (this.keys['KeyD']) inp.jx += 1;
        if (this.keys['KeyW']) inp.jy -= 1;
        if (this.keys['KeyS']) inp.jy += 1;
        if (this.keys['KeyS']) { /* shield hold */ }
        if (this.keys['KeyF'] || this.keys['Space']) inp.skill = true;
      } else {
        if (this.keys['ArrowLeft']) inp.jx -= 1;
        if (this.keys['ArrowRight']) inp.jx += 1;
        if (this.keys['ArrowUp']) inp.jy -= 1;
        if (this.keys['ArrowDown']) inp.jy += 1;
        if (this.keys['Enter'] || this.keys['Slash'] || this.keys['NumpadEnter']) inp.skill = true;
      }

      // touch stick overrides
      if (touchOn) {
        var st = this.sticks[i];
        if (st.active) {
          inp.jx = st.dx; inp.jy = st.dy;
          inp.mag = st.mag;
          inp.ax = st.dx; inp.ay = st.dy;
          if (st.mag < 0.18) { inp.ax = Math.cos(f.aim); inp.ay = Math.sin(f.aim); inp.mag = 0; }
        }
      }

      var m = Math.hypot(inp.jx, inp.jy);
      if (m > 1) { inp.jx /= m; inp.jy /= m; m = 1; }
      inp.mag = Math.max(inp.mag || 0, m);
      if (!inp.ax && !inp.ay) { inp.ax = inp.jx; inp.ay = inp.jy; }
      inp.mx = inp.jx;
      inp.shield = inp.jy > 0.66 && Math.abs(inp.jx) < 0.62 && m > 0.5;
      if (i === 0 && this.keys['KeyS']) inp.shield = true;
      if (i === 1 && this.keys['ArrowDown'] && this.match && this.match.mode === 'pvp') inp.shield = true;
      if (inp.shield) { inp.ax = Math.cos(f.aim); inp.ay = Math.sin(f.aim); }
      // keyboard feels instant, the joystick fills its charge ring first
      if ((i === 0 && this.keys['KeyS']) || (i === 1 && this.keys['ArrowDown'])) inp.shieldInstant = true;
      if ((i === 0 && this.keys['KeyW']) || (i === 1 && this.keys['ArrowUp'])) inp.jumpInstant = true;
      inp.jump = inp.jy < -0.62;
      inp.jumpHold = inp.jump;

      f.setInput(inp);
      // skill edge for keyboard
      if (inp.skill) {
        if (!this._skillLatch) this._skillLatch = [false, false];
        if (!this._skillLatch[i]) {
          f.useSkill();
          this._skillLatch[i] = true;
        }
      } else if (this._skillLatch) {
        this._skillLatch[i] = false;
      }
    }
  };

  /* ---------------- loop ---------------- */
  G.loop = function () {
    var self = this;
    function frame(ts) {
      var dt = (ts - (self.lastFrame || ts)) / 1000;
      self.lastFrame = ts;
      dt = Math.min(0.05, Math.max(0, dt));
      self.tick(dt);
      self.render();
      if (SD.UI) SD.UI.tick(dt);
      window.requestAnimationFrame(frame);
    }
    window.requestAnimationFrame(frame);
  };

  G.tick = function (dt) {
    if (this.state === 'playing' && this.readyHold) {
      // ARE YOU READY? — arena is loaded and lit, the world waits for START
      this.time += dt * 0.25;
      this.updateParticlesOnly(dt);
      this.syncHUD();
      return;
    }
    if (this.state === 'paused' || this.state === 'menu') {
      this.time += dt;
      this.updateAttract(dt);
      this.updateParticlesOnly(dt);
      return;
    }
    if (this.state === 'playing' || this.state === 'roundEnd' || this.state === 'matchEnd') {
      var scale = this.slowmo > 0 ? 0.35 : 1;
      if (this.hitstop > 0) { this.hitstop -= dt; scale *= 0.16; }
      this.slowmo = Math.max(0, this.slowmo - dt);
      this.update(dt * scale);
      this.time += dt;
    }
  };

  G.updateAttract = function (dt) {
    var a = this.attract;
    a.t += dt;
    // ease the battle camera back home behind the menu
    this.camera.z = U.damp(this.camera.z || 1, 1, 3, dt);
    this.camera.px = U.damp(this.camera.px || 0, 0, 3, dt);
    this.camera.py = U.damp(this.camera.py || 0, 0, 3, dt);
    if (!a.f1) return;
    this.time = a.t;
    SD.Physics.updatePlatforms(this.world, a.t * 0.6, dt);
    // idle sparring pose
    var f1 = a.f1, f2 = a.f2;
    f1.x = 600 + Math.sin(a.t * 0.7) * 18;
    f1.y = 628;
    f2.x = 1000 + Math.cos(a.t * 0.6) * 18;
    f2.y = 628;
    f1.aim = Math.sin(a.t * 1.2) * 0.5 - 0.3;
    f2.aim = Math.PI + Math.cos(a.t * 1.1) * 0.5 + 0.2;
    f1.facing = 1; f2.facing = -1;
    f1.tilt = Math.sin(a.t) * 0.05;
    f2.tilt = -Math.sin(a.t) * 0.05;
    f1.computePose(dt); f2.computePose(dt);
    if (Math.random() < dt * 1.2) {
      var tip = f1.weaponTip();
      this.particles.push({ type: 'spark', x: tip.x, y: tip.y, vx: U.rand(-30, 30), vy: U.rand(-40, 0), life: 0.6, max: 0.6, size: 2, color: '#ffd166', drag: 2 });
    }
    this.updateParticlesOnly(dt);
  };

  G.updateParticlesOnly = function (dt) {
    Fx.updateParticles(this, dt);
    this.shake = Math.max(0, this.shake - dt * 40);
  };

  G.update = function (dt) {
    var s = this.settings;

    // random gravity
    if (s.gravity === 'random') {
      this.gravityTimer -= dt;
      if (this.gravityTimer <= 0) {
        this.gravityTimer = U.rand(3, 7);
        this.gravityScale = U.pick([0, 0.35, 1, 1.6, 2.2]);
        if (this.gravityScale === 0) this.banner('ZERO G', 1.0);
      }
    } else {
      this.gravityScale = 1;
    }

    // platforms
    this.platTime += dt;
    SD.Physics.updatePlatforms(this.world, this.platTime, dt);
    // temp wall expiry
    for (var p = this.world.platforms.length - 1; p >= 0; p--) {
      var pl = this.world.platforms[p];
      if (pl.temp) {
        pl.life -= dt;
        if (pl.life <= 0) {
          this.particles.push({ type: 'ring', x: pl.cx, y: pl.cy, r: 4, maxR: 40, life: 0.3, max: 0.3, color: pl.color || '#9fe8ff', width: 2 });
          this.world.platforms.splice(p, 1);
        }
      }
    }

    // players input
    this.updateInput(dt);
    if (this._skillLatch) { /* handled in updateInput */ }

    // fighters
    for (var i = 0; i < this.fighters.length; i++) {
      var f = this.fighters[i];
      f.update(dt);
      // hazards
      if (f.alive && f.y > this.world.killY) this.onFall(f);
      if (f.alive) this.hazardCheck(f);
    }

    // bodies and weapons never pass through each other
    if (SD.Physics.separateFighters(this.fighters)) {
      for (var si = 0; si < this.fighters.length; si++) {
        if (this.fighters[si].alive) this.fighters[si].computePose(0);
      }
    }

    this.updateCamera(dt);

    // ambient motes
    this.ambientT = (this.ambientT || 0) - dt;
    if (this.ambientT <= 0) {
      this.ambientT = 0.06;
      var acc = (this.map && this.map.theme && this.map.theme.accent) || '#ffd166';
      this.particles.push({
        type: 'trail', x: U.rand(0, W), y: U.rand(120, H - 120),
        vx: U.rand(-14, 14), vy: U.rand(-26, -6), life: U.rand(1.6, 3.2), max: 3.2,
        size: U.rand(0.8, 2.0), color: U.rgba(acc, 0.35)
      });
    }

    // effects & particles
    Fx.update(this, dt);
    Fx.updateParticles(this, dt);

    // camera
    this.shake = Math.max(0, this.shake - dt * 42);
    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.camera.kick = Math.max(0, this.camera.kick - dt * 20);

    // survival
    if (this.match && this.match.mode === 'survival') this.updateSurvival(dt);

    // round timer
    if (this.state === 'playing' && this.roundTime > 0) {
      this.roundTime -= dt;
      if (this.roundTime <= 0) this.onTimeUp();
    }
    if (this.state === 'roundEnd' && this.koTimer > 0) {
      this.koTimer -= dt;
      if (this.koTimer <= 0) this.finishRound();
    }

    this.syncHUD();
  };

  G.updateCamera = function (dt) {
    var cam = this.camera;
    var z = 1, px = 0, py = 0;
    if (this.state !== 'menu' && this.fighters.length) {
      var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, n = 0;
      for (var i = 0; i < this.fighters.length; i++) {
        var f = this.fighters[i];
        if (!f.alive || f.zombie) continue;
        if (f.x < minX) minX = f.x;
        if (f.x > maxX) maxX = f.x;
        if (f.y < minY) minY = f.y;
        if (f.y > maxY) maxY = f.y;
        n++;
      }
      if (n > 1) {
        var span = maxX - minX, vspan = maxY - minY;
        z = U.clamp(1300 / (span + vspan * 0.55 + 660), 1, 1.2);
        var panX = Math.max(0, (W - W / (ZOOM * z)) / 2);
        var panY = Math.max(0, (H - H / (ZOOM * z)) / 2);
        px = U.clamp((minX + maxX) * 0.5 - W / 2, -panX, panX);
        py = U.clamp((minY + maxY) * 0.5 - H / 2, -panY, panY);
      }
    }
    cam.z = U.damp(cam.z || 1, z, 2.6, dt);
    cam.px = U.damp(cam.px || 0, px, 2.6, dt);
    cam.py = U.damp(cam.py || 0, py, 2.6, dt);
  };

  G.hazardCheck = function (f) {
    var map = this.map;
    if (!map || !map.lava) return;
    // lava surface sits around y=820 in most maps
    var lavaY = map.lavaY || 872;
    if (f.y > lavaY && f.y < this.world.killY + 20) {
      this.onFall(f);
    }
  };

  G.updateSurvival = function (dt) {
    var sv = this.survival;
    if (!sv) return;
    if (this.state !== 'playing') return;
    sv.waveTimer += dt;
    if (sv.waveTimer > 18) {
      sv.waveTimer = 0;
      sv.wave++;
      this.banner('WAVE ' + sv.wave, 1.2);
    }
    sv.spawnTimer -= dt;
    var maxZ = Math.min(9, 3 + Math.floor(sv.wave * 0.9));
    var live = 0;
    for (var i = 0; i < this.fighters.length; i++) if (this.fighters[i].zombie && this.fighters[i].alive) live++;
    if (sv.spawnTimer <= 0 && live < maxZ) {
      sv.spawnTimer = Math.max(0.35, 1.25 - sv.wave * 0.08);
      this.spawnZombie();
    } else if (sv.spawnTimer <= 0) {
      sv.spawnTimer = 0.6;
    }
    // cleanup dead zombies
    for (var k = this.fighters.length - 1; k >= 0; k--) {
      var z = this.fighters[k];
      if (z.zombie && !z.alive && z.deadTimer > 2.2) this.fighters.splice(k, 1);
    }
    // game over
    var anyAlive = false;
    for (var j = 0; j < this.players.length; j++) if (this.players[j].alive) anyAlive = true;
    if (!anyAlive && this.state === 'playing') {
      this.state = 'matchEnd';
      this.flash = 1;
      SD.Audio.play('ko');
      if (SD.UI) SD.UI.showResult(this, 'survival');
    }
  };

  G.spawnZombie = function () {
    var sv = this.survival;
    var big = Math.random() < Math.min(0.45, 0.16 + sv.wave * 0.03);
    var x = U.rand(180, 1420);
    var idx = 100 + (this.zombieSeq++);
    var z = new SD.Fighter(this, {
      index: idx, team: 1, isCPU: true, aiMode: 'zombie', zombie: true,
      zombieSize: big ? 1.55 + sv.wave * 0.02 : 0.95 + sv.wave * 0.012,
      weaponId: big ? 'hammer' : 'dagger',
      color: big ? '#8d6bff' : (U.pick(['#7fd8a0', '#e0a050', '#ff7a8a', '#8fa8ff'])),
      accessory: big ? 'none' : U.pick(['none', 'headband', 'cat']),
      x: x, y: 80,
      scaleBase: 0.62
    });
    z.zombieSize = big ? 1.05 + sv.wave * 0.012 : 0.66 + sv.wave * 0.008;
    z.maxHp = Math.round((big ? 46 : 16) * (1 + sv.wave * 0.22));
    z.hp = z.maxHp;
    z.weapon = SD.Weapons.byId[big ? 'hammer' : 'dagger'];
    z.target = this.players.find(function (p) { return p.alive; }) || this.players[0];
    z.invuln = 0.2;
    this.fighters.push(z);
    this.zombies.push(z);
  };

  /* ---------------- damage / ko ---------------- */
  G.enemiesOf = function (f) {
    var out = [];
    for (var i = 0; i < this.fighters.length; i++) {
      var o = this.fighters[i];
      if (o !== f && o.alive && o.team !== f.team) out.push(o);
    }
    return out;
  };

  G.nearestEnemy = function (f) {
    var list = this.enemiesOf(f);
    return this.nearestTo(f.x, f.y, list);
  };

  G.nearestTo = function (x, y, list) {
    var best = null, bd = 1e9;
    for (var i = 0; i < list.length; i++) {
      var d = U.dist2(x, y, list[i].x, list[i].y);
      if (d < bd) { bd = d; best = list[i]; }
    }
    return best;
  };

  G.damage = function (target, amount, o) {
    if (!target || !target.alive) return 0;
    o = o || {};
    var mult = this.settings.damage || 1;
    var dmg = amount * mult;
    if (this.settings.instantKO === false && o.type === 'hazard') dmg = amount;
    var dealt = target.takeHit(dmg, o);
    if (dealt > 0) {
      Fx.hit(this, o.x === undefined ? target.x : o.x, o.y === undefined ? target.y - 20 : o.y, o.color || '#fff', Math.min(2, dealt / 10));
      if (dealt >= 4) {
        Fx.text(this, target.x + U.rand(-8, 8), target.y - 50, String(Math.round(dealt)), o.color || '#fff', 12);
      }
      this.shake = Math.min(18, this.shake + Math.min(6, dealt * 0.25));
      this.hitstop = Math.max(this.hitstop, Math.min(0.045, dealt * 0.0028));
      this.camera.kick = Math.max(this.camera.kick, Math.min(8, dealt * 0.3));
      SD.Audio.play('hit', dealt > 14);
      if (target.hp <= 0) { /* handled in takeHit -> onKO */ }
    }
    return dealt;
  };

  G.onDamage = function (f, dmg, o) { };

  G.onSkillUsed = function (f, sk) {
    var col = sk && sk.color ? sk.color : '#fff';
    this.particles.push({ type: 'ring', x: f.x, y: f.y - 18, r: 6, maxR: 70, life: 0.4, max: 0.4, color: col, width: 4 });
    Fx.spark(this, f.x, f.y - 18, 12, col, 300);
    this.shake = Math.min(10, this.shake + 2);
    SD.Audio.play('skill', colorKey(col));
    this.bannerSkill(f, sk);
  };

  function colorKey(hex) {
    var m = { '#ff4d5e': 'red', '#38e08a': 'green', '#b06bff': 'purple', '#49b7ff': 'blue', '#ff9e2c': 'orange', '#ffe14d': 'yellow' };
    return m[hex] || 'blue';
  }

  G.bannerSkill = function (f, sk) {
    if (!sk) return;
    var el = document.getElementById('killFeed');
    if (el) {
      var d = document.createElement('div');
      d.textContent = (f.name || '') + ' · ' + (sk.label || 'SKILL');
      d.style.color = sk.color || '#fff';
      el.appendChild(d);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1400);
      while (el.children.length > 4) el.removeChild(el.firstChild);
    }
  };

  G.onFall = function (f) {
    if (!f.alive) return;
    if (!this.settings.instantKO) {
      f.hp = Math.max(0, f.hp - 34);
      this.flash = 0.35;
      this.shake = 10;
      SD.Audio.play('hit', true);
      Fx.text(this, f.x, f.y - 30, '-34', '#ff8a6b', 14);
      if (f.hp <= 0) { this.killFighter(f, 'HAZARD'); return; }
      var sp = f.spawnPoint || { x: 800, y: 400 };
      f.x = sp.x; f.y = sp.y - 40;
      f.vx = 0; f.vy = 0;
      f.invuln = 1.1;
      f.tumble = 0;
      Fx.ring(this, f.x, f.y, '#fff', 60, 0.5, 4);
      return;
    }
    this.killFighter(f, 'FALL');
  };

  G.killFighter = function (f, cause) {
    if (!f.alive) return;
    f.alive = false;
    f.hp = 0;
    f.deadTimer = 0;
    this.flash = Math.max(this.flash, 0.7);
    this.shake = 16;
    this.slowmo = 0.55;
    SD.Audio.play('ko');
    Fx.spark(this, f.x, f.y - 20, 24, f.color, 520);
    Fx.ring(this, f.x, f.y - 20, '#fff', 130, 0.6, 6);
    if (f.zombie) { this.awardZombie(f); return; }
    this.onKO(f, { cause: cause });
  };

  G.awardZombie = function (f) {
    if (!this.survival) return;
    var pts = Math.round(f.maxHp * 0.8 + 10);
    this.survival.score += pts;
    this.survival.kills++;
    Fx.text(this, f.x, f.y - 40, '+' + pts, '#ffd166', 14);
    if (f.maxHp > 30) SD.Audio.play('explode', true);
    if (this.survival.kills >= this.survival.nextWaveKills) {
      this.survival.nextWaveKills += 8 + this.survival.wave * 2;
      this.survival.wave++;
      this.survival.waveTimer = 0;
      this.banner('WAVE ' + this.survival.wave, 1.2);
    }
  };

  G.onKO = function (f, o) {
    if (f.zombie) { this.awardZombie(f); return; }
    if (this.match && this.match.mode === 'survival') {
      this.flash = 0.9;
      this.slowmo = 1.2;
      this.shake = 18;
      this.koLoser = f;
      return;
    }
    if (this.state !== 'playing') return;
    this.state = 'roundEnd';
    this.koTimer = 1.2;
    this.koLoser = f;
    this.flash = 0.85;
    this.slowmo = 0.9;
    this.shake = 20;
    var other = null;
    for (var i = 0; i < this.fighters.length; i++) {
      if (this.fighters[i] !== f && !this.fighters[i].zombie && this.fighters[i].alive) other = this.fighters[i];
    }
    this.koWinner = other;
    this.banner('K.O.', 1.4);
    SD.Audio.play('ko');
  };

  G.onTimeUp = function () {
    if (this.state !== 'playing') return;
    this.roundTime = 0;
    var p1 = this.fighters[0];
    var p2 = null;
    for (var i = 1; i < this.fighters.length; i++) if (!this.fighters[i].zombie) p2 = this.fighters[i];
    if (this.match.mode === 'survival') return;
    this.state = 'roundEnd';
    this.koTimer = 1.0;
    this.roundEndTimer = 1.0;
    if (p2 && Math.abs(p1.hp - p2.hp) < 0.5) {
      this.koWinner = null; this.koLoser = null;
      this.banner('DRAW', 1.4);
    } else if (!p2 || p1.hp > p2.hp) {
      this.koWinner = p1; this.koLoser = p2;
      this.banner('TIME UP', 1.4);
    } else {
      this.koWinner = p2; this.koLoser = p1;
      this.banner('TIME UP', 1.4);
    }
  };

  G.finishRound = function () {
    var w = this.koWinner;
    if (w) this.scores[w.index === 0 ? 0 : 1]++;
    // ∞ rounds: keep the win counters and go again until the player quits
    if (!(this.match.rounds > 0)) {
      this.round++;
      this.state = 'playing';
      this.startRound(false);
      return;
    }
    var need = Math.ceil((this.match.rounds || 1) / 2);
    var done = this.scores[0] >= need || this.scores[1] >= need;
    if (done) {
      this.state = 'matchEnd';
      this.roundEndTimer = 0;
      if (w) SD.Audio.play('win');
      if (SD.UI) SD.UI.showResult(this, 'match');
    } else {
      this.round++;
      this.state = 'playing';
      this.startRound(false);
    }
  };

  /* ---------------- banner ---------------- */
  G.banner = function (text, dur) {
    this.bannerText = text;
    this.bannerT = dur || 1.4;
    var el = document.getElementById('banner');
    var tx = document.getElementById('bannerText');
    if (el && tx) {
      tx.textContent = text;
      el.classList.remove('show');
      void el.offsetWidth;
      el.classList.add('show');
    }
  };

  /* ---------------- HUD ---------------- */
  G.syncHUD = function () {
    if (SD.UI) SD.UI.updateHUD(this);
  };

  /* ---------------- touch ---------------- */
  G.stickLayout = function () {
    var h = this.h, w = this.w;
    var twoP = this.match && this.match.mode === 'pvp';
    var s = Math.min(h * 0.105, 60);
    var pad = Math.max(74, Math.min(126, w * 0.12));
    var by = h - pad - 16;
    // single player: one floating joystick, righty or lefty
    var righty = (this.hand || 'right') === 'right';
    var mainX = (twoP || !righty) ? pad : w - pad;
    // single player: skill button sits on the free hand, opposite the stick
    var skillX = twoP ? pad + s * 2.7 : (righty ? pad + s * 1.35 : w - pad - s * 1.35);
    return {
      r: s,
      p1: { x: mainX, y: by },
      p2: { x: w - pad, y: by },
      s1: { x: skillX, y: by - s * 0.2, r: s * 0.6 },
      s2: { x: w - pad - s * 2.7, y: by - s * 0.2, r: s * 0.6 },
      twoP: twoP
    };
  };

  G.onPointerDown = function (e) {
    SD.Audio.resume();
    if (this.state !== 'playing') return;
    this.isTouch = e.pointerType === 'touch' || this.isTouch;
    var rect = this.canvas.getBoundingClientRect();
    var x = e.clientX - rect.left, y = e.clientY - rect.top;
    var L = this.stickLayout();
    var n = this.players.length;
    var idx = -1;
    // skill button?
    for (var i = 0; i < n; i++) {
      var sb = i === 0 ? L.s1 : L.s2;
      if (i === 1 && this.match.mode !== 'pvp') continue;
      if (U.dist(x, y, sb.x, sb.y) < sb.r * 1.5) {
        var f = this.players[i];
        if (f && f.alive) f.useSkill();
        this.skillHeld[i] = true;
        this.canvas.setPointerCapture && this.canvas.setPointerCapture(e.pointerId);
        return;
      }
    }
    if (this.match && this.match.mode === 'pvp') {
      idx = x < this.w / 2 ? 0 : 1;
    } else {
      idx = x < this.w * 0.62 ? 0 : 0;
    }
    var st = this.sticks[idx];
    if (st.active) return;
    var base = idx === 0 ? L.p1 : L.p2;
    // single player: one floating joystick that appears where the thumb lands
    if (!(this.match && this.match.mode === 'pvp')) {
      st.floating = true;
      base = { x: x, y: Math.min(y, this.h - 70) };
    } else {
      st.floating = false;
    }
    st.active = true;
    st.id = e.pointerId;
    st.bx = base.x; st.by = base.y;
    st.x = x; st.y = y;
    st.dx = 0; st.dy = 0; st.mag = 0; st.moved = false;
    st.t0 = U.now();
    this.canvas.setPointerCapture && this.canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  G.onPointerMove = function (e) {
    var idx = -1;
    for (var i = 0; i < 2; i++) if (this.sticks[i].active && this.sticks[i].id === e.pointerId) idx = i;
    if (idx < 0) return;
    var rect = this.canvas.getBoundingClientRect();
    var x = e.clientX - rect.left, y = e.clientY - rect.top;
    var st = this.sticks[idx];
    var L = this.stickLayout();
    var r = L.r * 1.35;
    var dx = (x - st.bx) / r, dy = (y - st.by) / r;
    var m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; m = 1; }
    if (m > 0.15) st.moved = true;
    st.dx = dx; st.dy = dy; st.mag = Math.min(1, m * 1.35);
    st.x = x; st.y = y;
    e.preventDefault();
  };

  G.onPointerUp = function (e) {
    for (var i = 0; i < 2; i++) {
      var st = this.sticks[i];
      if (st.active && st.id === e.pointerId) {
        st.active = false;
        st.id = null;
        st.dx = 0; st.dy = 0; st.mag = 0;
        var f = this.players[i];
        if (f && f.alive && this.state === 'playing') {
          if (f.canSkill()) f.useSkill();
        }
      }
    }
    this.skillHeld[0] = this.skillHeld[1] = false;
  };

  /* ---------------- render ---------------- */
  /**
   * Presentation zoom: the arena is framed tighter so the agents fill the
   * screen like the reference game. Purely visual — world units are untouched.
   */
  var ZOOM = 1.26;

  G.view = function () {
    var s = Math.min(this.w / (W / ZOOM), this.h / (H / ZOOM));
    var vw = W * s, vh = H * s;
    return { s: s, ox: (this.w - vw) / 2, oy: (this.h - vh) / 2, vw: vw, vh: vh };
  };

  G.render = function () {
    var ctx = this.ctx;
    if (!ctx) return;
    var v = this.view();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);

    // letterbox background
    ctx.fillStyle = '#05070c';
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.save();
    ctx.translate(v.ox, v.oy);
    ctx.beginPath();
    ctx.rect(0, 0, v.vw, v.vh);
    ctx.clip();
    ctx.scale(v.s, v.s);

    var cam = this.camera;
    var sh = this.shake;
    var sx = sh ? U.rand(-sh, sh) : 0, sy = sh ? U.rand(-sh, sh) : 0;
    ctx.translate(sx, sy);
    // dynamic framing: zoom in as the duel gets close
    var cz = cam.z || 1;
    if (cz > 1.001 || cam.px || cam.py) {
      ctx.translate(W / 2, H / 2);
      ctx.scale(cz, cz);
      ctx.translate(-W / 2 - (cam.px || 0), -H / 2 - (cam.py || 0));
    }
    // subtle camera punch
    if (cam.kick > 0.2) {
      var k = cam.kick * 0.0015;
      ctx.translate(W / 2, H / 2); ctx.scale(1 + k, 1 + k); ctx.translate(-W / 2, -H / 2);
    }

    if (this.state === 'menu' && this.attract.f1) {
      this.renderAttract(ctx);
    } else {
      this.renderWorld(ctx);
    }
    ctx.restore();

    if (this.state !== 'menu') this.renderTouch(ctx, v);
    this.renderScreenFx(ctx);
  };

  G.renderAttract = function (ctx) {
    var map = this.attract.map;
    SD.Maps.drawBackground(ctx, map, this.attract.t * 0.5);
    var plats = this.world.platforms;
    for (var i = 0; i < plats.length; i++) SD.Maps.drawPlatform(ctx, plats[i], this.attract.t);
    // haze
    var grd = ctx.createLinearGradient(0, 300, 0, 900);
    grd.addColorStop(0, 'rgba(4,6,12,0)');
    grd.addColorStop(1, 'rgba(4,6,12,.55)');
    ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
    if (this.attract.f1) { this.attract.f1.render(ctx, this); }
    if (this.attract.f2) { this.attract.f2.render(ctx, this); }
    Fx.drawParticles(this, ctx);
  };

  G.renderWorld = function (ctx) {
    var map = this.map;
    if (map) SD.Maps.drawBackground(ctx, map, this.time);
    // ground haze / atmosphere
    if (map) {
      var haze = ctx.createLinearGradient(0, 560, 0, H);
      var fog = (map.theme && map.theme.fog) || 'rgba(255,255,255,.05)';
      haze.addColorStop(0, 'rgba(0,0,0,0)');
      haze.addColorStop(0.55, fog);
      haze.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, 560, W, H - 560);
    }
    var plats = this.world.platforms;
    for (var i = 0; i < plats.length; i++) SD.Maps.drawPlatform(ctx, plats[i], this.time);

    // draw zones behind fighters
    Fx.render(this, ctx, 'back');

    // fighters sorted by y
    var list = this.fighters.slice().sort(function (a, b) { return a.y - b.y; });
    for (var k = 0; k < list.length; k++) list[k].render(ctx, this);

    if (this.settings.healthbars !== false) this.drawHealthbars(ctx);

    Fx.render(this, ctx, 'front');
    Fx.drawParticles(this, ctx);

    // backdrop haze at edges
    var grd = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.28, W / 2, H * 0.5, H * 0.95);
    grd.addColorStop(0, 'rgba(0,0,0,0)');
    grd.addColorStop(1, 'rgba(2,3,8,.62)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    // offscreen indicators
    for (var n = 0; n < this.fighters.length; n++) {
      var f = this.fighters[n];
      if (!f.alive) continue;
      if (f.x < 40 || f.x > W - 40 || f.y < 10) {
        var ix = U.clamp(f.x, 50, W - 50), iy = U.clamp(f.y, 50, H - 60);
        ctx.save();
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = f.color;
        U.poly(ctx, [[ix, iy], [ix - 10, iy + 16], [ix + 10, iy + 16]]);
        ctx.fill();
        ctx.restore();
      }
    }
  };

  /** floating health bar above each stickman's head (green on a dark red track) */
  G.drawHealthbars = function (ctx) {
    for (var i = 0; i < this.fighters.length; i++) {
      var f = this.fighters[i];
      if (!f.alive || !f.pose || !f.pose.head) continue;
      if (f.zombie) continue;
      var s = f.pose.scale || 1;
      var w = 46 * s, h = 5.4 * s;
      var x = f.pose.head.x - w / 2;
      var y = f.pose.head.y - 11 * s - 13 * s - h;
      var pct = U.clamp01(f.hp / (f.maxHp || 100));
      ctx.save();
      // track
      ctx.fillStyle = 'rgba(8,10,14,.82)';
      U.rr(ctx, x - 2 * s, y - 2 * s, w + 4 * s, h + 4 * s, (h + 4 * s) / 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,16,26,.95)';
      U.rr(ctx, x, y, w, h, h / 2);
      ctx.fill();
      // fill
      if (pct > 0.002) {
        var g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, '#a6ff9d');
        g.addColorStop(0.5, '#3fdc57');
        g.addColorStop(1, '#18a83a');
        ctx.fillStyle = g;
        U.rr(ctx, x, y, Math.max(h, w * pct), h, h / 2);
        ctx.fill();
      }
      // gloss
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#fff';
      U.rr(ctx, x + h * 0.3, y + h * 0.14, w - h * 0.6, h * 0.34, h * 0.2);
      ctx.fill();
      ctx.restore();
    }
  };

  G.renderTouch = function (ctx, v) {
    var dragging = !!(this.sticks[0] && this.sticks[0].active) || !!(this.sticks[1] && this.sticks[1].active);
    if (!(this.isTouch || this.settings.touch === 'on' || dragging)) return;
    if (this.state !== 'playing') return;
    var L = this.stickLayout();
    var n = this.match && this.match.mode === 'pvp' ? 2 : 1;
    for (var i = 0; i < n; i++) {
      var base = i === 0 ? L.p1 : L.p2;
      var st = this.sticks[i];
      var f = this.players[i];
      var col = f ? f.color : '#fff';
      var on = st.active;
      if (on && st.floating && st.bx !== undefined) base = { x: st.bx, y: st.by };
      var jc = f ? (f.jumpCharge || 0) : 0;
      var sc = f ? (f.shieldCharge || 0) : 0;
      ctx.save();
      ctx.lineCap = 'round';

      // frosted base ring — light when idle, solid while held
      ctx.globalAlpha = on ? 0.55 : 0.22;
      ctx.fillStyle = 'rgba(6,10,20,.5)';
      ctx.beginPath(); ctx.arc(base.x, base.y, L.r, 0, U.TAU); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,255,255,' + (on ? '0.55' : '0.2') + ')';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(base.x, base.y, L.r, 0, U.TAU); ctx.stroke();

      // hold-up = jump ring, hold-down = shield ring
      var R = L.r + 5;
      ctx.lineWidth = 4;
      if (jc > 0.01 || sc > 0.01) {
        ctx.strokeStyle = 'rgba(255,255,255,.12)';
        ctx.beginPath(); ctx.arc(base.x, base.y, R, -Math.PI * 0.82, -Math.PI * 0.18); ctx.stroke();
        ctx.beginPath(); ctx.arc(base.x, base.y, R, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
      }
      if (jc > 0.01) {
        ctx.strokeStyle = jc >= 1 ? '#ffe14d' : '#ffcf4d';
        ctx.beginPath(); ctx.arc(base.x, base.y, R, -Math.PI * 0.82, -Math.PI * 0.82 + Math.PI * 0.64 * jc); ctx.stroke();
      }
      if (sc > 0.01) {
        ctx.strokeStyle = sc >= 1 ? '#9ff3ff' : '#4fd8ff';
        ctx.beginPath(); ctx.arc(base.x, base.y, R, Math.PI * 0.18, Math.PI * 0.18 + Math.PI * 0.64 * sc); ctx.stroke();
      }
      // tiny up / down hints
      ctx.globalAlpha = on ? 0.7 : 0.32;
      ctx.fillStyle = '#ffd166';
      U.poly(ctx, [[base.x, base.y - L.r - 12], [base.x - 6, base.y - L.r - 3], [base.x + 6, base.y - L.r - 3]]);
      ctx.fill();
      ctx.fillStyle = '#5fd6ff';
      U.poly(ctx, [[base.x, base.y + L.r + 12], [base.x - 6, base.y + L.r + 3], [base.x + 6, base.y + L.r + 3]]);
      ctx.fill();

      // knob
      ctx.globalAlpha = 1;
      var kx = base.x + (on ? st.dx : 0) * L.r * 0.7;
      var ky = base.y + (on ? st.dy : 0) * L.r * 0.7;
      var kg = ctx.createRadialGradient(kx - 5, ky - 7, 2, kx, ky, L.r * 0.44);
      kg.addColorStop(0, 'rgba(255,255,255,.98)');
      kg.addColorStop(1, U.rgba(col, 0.5));
      ctx.fillStyle = kg;
      ctx.beginPath(); ctx.arc(kx, ky, L.r * 0.42, 0, U.TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(kx, ky, L.r * 0.42, 0, U.TAU); ctx.stroke();

      // skill button (release the joystick when it is full)
      var sb = i === 0 ? L.s1 : L.s2;
      var ch = f ? f.charge : 0;
      ctx.beginPath(); ctx.arc(sb.x, sb.y, sb.r, 0, U.TAU);
      ctx.fillStyle = ch >= 1 ? 'rgba(255,190,70,.26)' : 'rgba(255,255,255,.06)';
      ctx.fill();
      ctx.strokeStyle = ch >= 1 ? 'rgba(255,214,110,.9)' : 'rgba(255,255,255,.2)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (ch > 0.01) {
        ctx.beginPath();
        ctx.arc(sb.x, sb.y, sb.r + 2, -Math.PI / 2, -Math.PI / 2 + U.TAU * ch);
        ctx.strokeStyle = ch >= 1 ? '#ffe08a' : '#7fd8ff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.fillStyle = ch >= 1 ? '#fff4cf' : 'rgba(255,255,255,.5)';
      U.poly(ctx, [[sb.x + 1, sb.y - 9], [sb.x - 6, sb.y + 1], [sb.x, sb.y + 1], [sb.x - 2, sb.y + 10], [sb.x + 6, sb.y - 1], [sb.x + 1, sb.y - 1]]);
      ctx.fill();
      ctx.restore();
    }
  };

  G.renderScreenFx = function (ctx) {
    // low-health pulse
    var p1 = this.players && this.players[0];
    if (p1 && p1.alive && p1.hp / p1.maxHp < 0.3 && this.state === 'playing') {
      var pulse = 0.28 + Math.sin(this.time * 6) * 0.1;
      var rg = ctx.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.3, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.66);
      rg.addColorStop(0, 'rgba(255,40,60,0)');
      rg.addColorStop(1, 'rgba(255,40,60,' + pulse.toFixed(3) + ')');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, this.w, this.h);
    }
    // flash
    if (this.flash > 0.01) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.75, this.flash * 0.7);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.restore();
    }
    // vignette
    var g = ctx.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.32, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.72);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);

    if (this.state === 'paused') {
      ctx.fillStyle = 'rgba(3,5,10,.45)';
      ctx.fillRect(0, 0, this.w, this.h);
    }
  };

  /* keep time-based particles for menu */
  var origTick = G.tick;

  G.getHud = function () {
    var ids = ['p1hp', 'p2hp', 'p1charge', 'p2charge', 'p1name', 'p2name', 'p1hpnum', 'p2hpnum',
      'timer', 'roundPips', 'hudMap', 'survivalHud', 'svScore', 'svWave', 'svKills', 'p1hud', 'p2hud', 'weaponBadge'];
    for (var i = 0; i < ids.length; i++) {
      if (!this.hud[ids[i]]) this.hud[ids[i]] = document.getElementById(ids[i]);
    }
    return this.hud;
  };

  SD.Game = Game;
})();
