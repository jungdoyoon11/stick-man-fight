/* ============================================================
   skills.js — every weapon's signature ability
   run(fighter, game, aimAngle)
   ============================================================ */
(function () {
  'use strict';
  var SD = window.SD, U = SD.U, Fx = SD.Fx;
  var S = (SD.Skills = {});

  var RED = '#ff4d5e', GREEN = '#38e08a', PURPLE = '#b06bff', BLUE = '#49b7ff',
    ORANGE = '#ff9e2c', YELLOW = '#ffe14d', PINK = '#ff6ec7', CYAN = '#4fd8ff';

  function tip(f) { return f.weaponTip ? f.weaponTip() : { x: f.x, y: f.y }; }
  function hand(f) { return f.handPos ? f.handPos() : { x: f.x, y: f.y }; }

  function shot(f, g, o) {
    var t = tip(f);
    o.x = o.x === undefined ? t.x : o.x;
    o.y = o.y === undefined ? t.y : o.y;
    if (o.ang === undefined) o.ang = f.aim;
    if (o.color === undefined) o.color = RED;
    return Fx.proj(g, f, o);
  }

  function ahead(f, d) {
    return { x: f.x + Math.cos(f.aim) * d, y: f.y - 14 + Math.sin(f.aim) * d };
  }

  function nearest(f, g, maxD) {
    var best = null, bd = maxD || 99999;
    var foes = Fx.enemiesOf(g, f);
    for (var i = 0; i < foes.length; i++) {
      var d = Math.hypot(foes[i].x - f.x, foes[i].y - f.y);
      if (d < bd) { bd = d; best = foes[i]; }
    }
    return best;
  }

  function push(f, vx, vy) { f.vx += vx; f.vy += vy; }
  function selfBlast(f, g, r, dmg, kb, color) {
    Fx.blast(g, f, { x: f.x, y: f.y - 8, r: r || 100, dmg: dmg || 6, kb: kb || 300, color: color || '#fff', shake: 4 });
  }

  /* ---------------- 1 Sword ---------------- */
  S.swordDash = function (f, g) {
    f.addBuff({ kind: 'dash', life: 0.5, max: 0.5, speed: 1450, contactDmg: 14, contactKb: 450, color: RED, trail: RED });
    f.aimLock = 0.5;
  };

  /* ---------------- 2 Hammer ---------------- */
  S.hammerSlam = function (f, g) {
    f.addBuff({
      kind: 'dash', life: 0.34, max: 0.34, speed: 780, contactDmg: 8, contactKb: 300, color: RED,
      onEnd: function () {
        Fx.blast(g, f, { x: f.x, y: f.y + 18, r: 150, dmg: 16, kb: 620, color: RED, shake: 10, life: 0.5, width: 6 });
        for (var i = 0; i < 3; i++) {
          Fx.wave(g, f, { x: f.x, y: f.y + 18, r: 120 + i * 50, life: 0.45 + i * 0.08, dmg: 0, kb: 0, color: RED, width: 4 });
        }
      }
    });
    f.addBuff({ kind: 'spin', life: 0.5, max: 0.5, radius: 96, dmg: 9, tick: 0.18, kb: 380, color: RED });
  };

  /* ---------------- 3 Grapple ---------------- */
  S.grappleHook = function (f, g) {
    var e = shot(f, g, {
      speed: 1150, r: 8, dmg: 7, kb: 180, style: 'hook', color: '#9fd8ff', life: 0.9,
      gravity: 0, trail: true
    });
    if (e) {
      e.hook = true;
      e.onHit = function (ev) {
        Fx.teleport(g, f, ev.x, ev.y, '#9fd8ff');
        ev.dead = true;
      };
    }
  };

  /* ---------------- 4 Gun ---------------- */
  S.gunTriple = function (f, g) {
    for (var i = -1; i <= 1; i++) {
      shot(f, g, { ang: f.aim + i * 0.16, speed: 1850, r: 4, dmg: 8, kb: 130, style: 'bullet', color: '#ffe6a0', life: 1.4 });
    }
    SD.Audio.play('shoot', 'gun');
    push(f, -Math.cos(f.aim) * 120, -Math.sin(f.aim) * 120);
  };

  /* ---------------- 5 Scepter ---------------- */
  S.scepterRed = function (f, g) {
    shot(f, g, { speed: 760, r: 13, dmg: 24, kb: 620, style: 'orb', color: RED, life: 1.8, explode: 70, explodeDmg: 8 });
    SD.Audio.play('skill', 'red');
  };
  S.scepterPurple = function (f, g) {
    var e = shot(f, g, { speed: 1500, r: 8, dmg: 6, kb: 200, style: 'orb', color: PURPLE, life: 0.34, pierceWalls: true, trail: true });
    if (e) e.onDie = function () {
      Fx.teleport(g, f, e.x, e.y, PURPLE);
      Fx.blast(g, f, { x: e.x, y: e.y, r: 80, dmg: 10, kb: 420, color: PURPLE });
    };
  };
  S.scepterGreen = function (f, g) {
    var p = ahead(f, 80);
    Fx.wall(g, f, { x: p.x, y: p.y, w: 18, h: 150, angle: f.aim + Math.PI / 2, life: 3, color: GREEN, style: 'crystal' });
  };

  /* ---------------- 6 Flail ---------------- */
  S.flailAnchor = function (f, g) {
    var p = tip(f);
    Fx.zone(g, f, { x: p.x, y: p.y, r: 110, life: 0.55, color: '#9fd8ff', type: 'wind', force: 2600 });
    Fx.blast(g, f, { x: p.x, y: p.y, r: 80, dmg: 8, kb: 420, color: '#9fd8ff' });
    f.vx *= 0.2; f.vy = Math.min(f.vy, -120);
    f.addBuff({ kind: 'invuln', life: 0.3, max: 0.3 });
  };

  /* ---------------- 7 Bow ---------------- */
  S.bowVolley = function (f, g) {
    for (var i = 0; i < 5; i++) {
      (function (i) {
        setTimeout(function () { }, 0);
        shot(f, g, {
          ang: f.aim + U.rand(-0.03, 0.03), speed: 1450 + i * 60, r: 3.4, dmg: 8,
          kb: 140, style: 'arrow', color: CYAN, life: 1.8, gravity: 380
        });
      })(i);
    }
    push(f, -Math.cos(f.aim) * 380, -Math.sin(f.aim) * 380);
  };

  /* ---------------- 8 Boomerang ---------------- */
  S.boomerangThrow = function (f, g) {
    shot(f, g, {
      speed: 1250, r: 16, dmg: 13, kb: 380, style: 'blade', color: '#ffd166', life: 2.6,
      returnTo: f, returnDist: 340, pierce: 99, trail: true
    });
  };

  /* ---------------- 9 Boxing ---------------- */
  S.boxRapid = function (f, g) {
    f.addBuff({ kind: 'rush', life: 0.8, max: 0.8, rate: 0.07, dmg: 4, kb: 150, color: BLUE, range: 96 });
  };
  S.boxDouble = function (f, g) {
    shot(f, g, { speed: 620, r: 13, dmg: 12, kb: 500, style: 'glove', color: RED, life: 1.6, pierce: 2 });
    shot(f, g, { ang: f.aim + 0.12, speed: 620, r: 13, dmg: 10, kb: 460, style: 'glove', color: RED, life: 1.6, pierce: 2 });
  };

  /* ---------------- 10 Ice Cream ---------------- */
  S.iceSnow = function (f, g) {
    var e = shot(f, g, { speed: 880, r: 10, dmg: 6, kb: 120, style: 'ice', color: CYAN, life: 1.6, gravity: 120 });
    if (e) e.onDie = function () {
      Fx.wall(g, f, { x: e.x, y: e.y - 20, w: 62, h: 96, angle: 0, life: 2, color: CYAN, style: 'ice', dmg: 12 });
      Fx.zone(g, f, { x: e.x, y: e.y, r: 76, life: 1.4, color: CYAN, type: 'slow' });
      Fx.spark(g, e.x, e.y, 12, CYAN, 280);
    };
  };

  /* ---------------- 11 Boots ---------------- */
  S.bootsKick = function (f, g) {
    f.addBuff({ kind: 'dash', life: 0.34, max: 0.34, speed: 1900, contactDmg: 22, contactKb: 760, color: RED, trail: RED, kick: true });
  };

  /* ---------------- 12 Dagger ---------------- */
  S.daggerDash = function (f, g) {
    f.addBuff({ kind: 'dash', life: 0.2, max: 0.2, speed: 2100, contactDmg: 12, contactKb: 320, color: CYAN, trail: CYAN, chain: 1 });
  };

  /* ---------------- 13 Guitar ---------------- */
  S.guitarWave = function (f, g) {
    f.addBuff({ kind: 'sonic', life: 1.3, max: 1.3, rate: 0.13, dmg: 5, kb: 300, color: RED });
  };
  S.guitarSlow = function (f, g) {
    var foes = Fx.enemiesOf(g, f);
    for (var i = 0; i < foes.length; i++) foes[i].addBuff({ kind: 'slow', life: 1.6, max: 1.6, factor: 0.35 });
    Fx.ring(g, f.x, f.y - 10, PURPLE, 300, 0.8, 4);
  };
  S.guitarLift = function (f, g) {
    var foes = Fx.enemiesOf(g, f);
    for (var i = 0; i < foes.length; i++) {
      if (Math.hypot(foes[i].x - f.x, foes[i].y - f.y) < 190) {
        g.damage(foes[i], 6, { x: f.x, y: f.y, kbX: (foes[i].x - f.x) * 3, kbY: -820, color: GREEN, source: f });
      }
    }
    f.vy = Math.min(f.vy, -860);
    Fx.ring(g, f.x, f.y, GREEN, 190, 0.5, 5);
  };

  /* ---------------- 14 Katana ---------------- */
  S.katanaDash = function (f, g) {
    f.addBuff({ kind: 'dash', life: 0.3, max: 0.3, speed: 1750, contactDmg: 16, contactKb: 420, color: RED, trail: RED });
    f.aimLock = 0.3;
  };
  S.katanaDragon = function (f, g) {
    var t = tip(f);
    Fx.summon(g, f, { x: t.x, y: t.y, type: 'dragon', hp: 44, life: 4, dmg: 9, kb: 320, speed: 380, color: BLUE, controllable: true, r: 26 });
  };

  /* ---------------- 15 Bomb ---------------- */
  S.bombThrow = function (f, g) {
    shot(f, g, {
      speed: 820, r: 10, dmg: 8, kb: 520, style: 'bomb', color: '#ff6a3a', life: 2.2,
      gravity: 900, explode: 92, explodeDmg: 20, trail: false
    });
  };
  S.bombSuper = function (f, g) {
    var sup = Math.random() < 0.35;
    shot(f, g, {
      speed: 760, r: sup ? 16 : 12, dmg: sup ? 12 : 9, kb: sup ? 900 : 560,
      style: 'bomb', color: sup ? CYAN : '#ff6a3a', life: 2.2,
      gravity: 780, explode: sup ? 150 : 96, explodeDmg: sup ? 34 : 20, trail: sup
    });
    Fx.text(g, f.x, f.y - 100, sup ? 'SUPER!' : '', CYAN, 16);
  };

  /* ---------------- 16 Portal Gun ---------------- */
  S.portalBlue = function (f, g) {
    var origin = hand(f);
    var hx = origin.x + Math.cos(f.aim) * 400, hy = origin.y + Math.sin(f.aim) * 400;
    var hit = SD.Physics.ray(origin.x, origin.y, hx, hy, g.world.platforms);
    var px = hit ? hit.x + hit.nx * 26 : hx, py = hit ? hit.y + hit.ny * 26 : hy;
    Fx.portal(g, f, { x: px, y: py, type: 'attract', r: 54, life: 6 });
  };
  S.portalGreen = function (f, g) {
    var origin = hand(f);
    var hx = origin.x + Math.cos(f.aim) * 400, hy = origin.y + Math.sin(f.aim) * 400;
    var hit = SD.Physics.ray(origin.x, origin.y, hx, hy, g.world.platforms);
    var px = hit ? hit.x + hit.nx * 26 : hx, py = hit ? hit.y + hit.ny * 26 : hy;
    Fx.portal(g, f, { x: px, y: py, type: 'repel', r: 54, life: 6 });
  };

  /* ---------------- 17 Scythe ---------------- */
  S.scytheOrb = function (f, g) {
    shot(f, g, {
      speed: 620, r: 15, dmg: 9, kb: 320, style: 'orb', color: PURPLE, life: 2.6,
      pull: 260, pullR: 210, returnTo: f, returnDist: 320, pierce: 99
    });
  };

  /* ---------------- 18 Circular Saw ---------------- */
  S.sawSpin = function (f, g) {
    f.addBuff({ kind: 'spin', life: 2, max: 2, radius: 78, dmg: 5, tick: 0.12, kb: 180, color: BLUE });
    f.addBuff({ kind: 'speed', life: 2, max: 2, factor: 1.45 });
    f.addBuff({ kind: 'cling', life: 2, max: 2 });
  };

  /* ---------------- 19 Axe ---------------- */
  S.axeLeap = function (f, g) {
    f.vy = Math.min(f.vy, -1250);
    f.onGround = false;
    f.addBuff({
      kind: 'slam', life: 0.55, max: 0.55, color: RED,
      onEnd: function () {
        Fx.blast(g, f, { x: f.x, y: f.y + 20, r: 160, dmg: 18, kb: 640, color: RED, shake: 12, width: 7 });
        push(f, 0, 260);
      }
    });
  };

  /* ---------------- 20 Lance ---------------- */
  S.lanceOrb = function (f, g) {
    shot(f, g, { speed: 1400, r: 11, dmg: 9, kb: 300, style: 'orb', color: RED, life: 1.4, pierceWalls: true, stun: 1.0 });
  };
  S.lanceSpin = function (f, g) {
    f.addBuff({ kind: 'spin', life: 1.6, max: 1.6, radius: 104, dmg: 7, tick: 0.16, kb: 380, color: PURPLE, stun: 0.4 });
  };

  /* ---------------- 21 Sniper ---------------- */
  S.sniperRicochet = function (f, g) {
    shot(f, g, { speed: 2500, r: 3.6, dmg: 20, kb: 380, style: 'tracer', color: CYAN, life: 2.4, bounce: 3, trail: true });
    push(f, -Math.cos(f.aim) * 260, -Math.sin(f.aim) * 260);
  };

  /* ---------------- 22 Shield ---------------- */
  S.shieldWave = function (f, g) {
    shot(f, g, { speed: 1050, r: 18, dmg: 12, kb: 460, style: 'blade', color: RED, life: 1.1, pierce: 2 });
  };
  S.shieldThrow = function (f, g) {
    shot(f, g, { speed: 1150, r: 17, dmg: 12, kb: 380, style: 'shield', color: PURPLE, life: 2.2, returnTo: f, returnDist: 330, pierce: 99 });
  };
  S.shieldCharge = function (f, g) {
    f.addBuff({ kind: 'dash', life: 0.6, max: 0.6, speed: 1050, contactDmg: 9, contactKb: 520, color: GREEN });
    f.addBuff({ kind: 'guard', life: 0.9, max: 0.9, reduce: 0.75 });
  };

  /* ---------------- 23 Gauntlet ---------------- */
  S.gauntRed = function (f, g) {
    f.addBuff({ kind: 'reflect', life: 0.9, max: 0.9 });
    selfBlast(f, g, 105, 9, 400, RED);
  };
  S.gauntBlue = function (f, g) {
    var p = ahead(f, 190);
    Fx.zone(g, f, { x: p.x, y: p.y, r: 130, life: 1.5, color: BLUE, type: 'blackhole', force: 2800, dmg: 4 });
  };
  S.gauntOrange = function (f, g) {
    var o = hand(f);
    var hx = o.x + Math.cos(f.aim) * 950, hy = o.y + Math.sin(f.aim) * 950;
    Fx.beam(g, f, { x1: o.x, y1: o.y, x2: hx, y2: hy, width: 26, color: ORANGE, dmg: 30, kb: 240, life: 0.24, shake: 8 });
  };
  S.gauntPurple = function (f, g) {
    var p = ahead(f, 180);
    Fx.rain(g, f, { x: p.x, y: p.y, r: 200, count: 5, interval: 0.22, life: 1.4, dmg: 14, color: PURPLE, style: 'meteor' });
  };
  S.gauntGreen = function (f, g) {
    Fx.zone(g, f, { x: f.x, y: f.y, r: 170, life: 1.8, color: GREEN, type: 'slow' });
  };

  /* ---------------- 24 Spear ---------------- */
  S.spearThrust = function (f, g) {
    var t = tip(f);
    for (var i = 0; i < 3; i++) {
      Fx.proj(g, f, {
        x: t.x, y: t.y, ang: f.aim, speed: 1500 + i * 200, r: 7,
        dmg: 6, kb: 200, style: 'arrow', color: CYAN, life: 0.16, pierce: 3, trail: true
      });
    }
    f.addBuff({ kind: 'thrust', life: 0.3, max: 0.3, reach: 1.7 });
  };
  S.spearTeleport = function (f, g) {
    var e = shot(f, g, { speed: 1600, r: 9, dmg: 8, kb: 240, style: 'orb', color: PURPLE, life: 1.3, pierceWalls: true });
    if (e) e.onDie = function () {
      Fx.teleport(g, f, e.x, e.y, PURPLE);
      Fx.blast(g, f, { x: e.x, y: e.y, r: 70, dmg: 10, kb: 380, color: PURPLE });
    };
  };

  /* ---------------- 25 Laser Sword ---------------- */
  S.laserOrb = function (f, g) {
    shot(f, g, { speed: 900, r: 17, dmg: 15, kb: 620, style: 'orb', color: BLUE, life: 1.6, explode: 60, explodeDmg: 6 });
  };
  S.laserLightning = function (f, g) {
    var o = hand(f);
    var hx = o.x + Math.cos(f.aim) * 430, hy = o.y + Math.sin(f.aim) * 430;
    Fx.beam(g, f, { x1: o.x, y1: o.y, x2: hx, y2: hy, width: 14, color: YELLOW, dmg: 12, kb: 160, life: 0.26, stun: 1.0, shake: 6 });
    Fx.spark(g, hx, hy, 14, YELLOW, 400);
  };
  S.laserThrow = function (f, g) {
    shot(f, g, { speed: 1350, r: 13, dmg: 15, kb: 420, style: 'blade', color: CYAN, life: 2.4, returnTo: f, returnDist: 330, pierce: 99 });
  };

  /* ---------------- 26 Bazooka ---------------- */
  S.bazookaBanana = function (f, g) {
    shot(f, g, {
      speed: 760, r: 11, dmg: 11, kb: 480, style: 'banana', color: YELLOW, life: 4,
      homing: 1.1, explode: 96, explodeDmg: 16, trail: true
    });
    push(f, -Math.cos(f.aim) * 420, -Math.sin(f.aim) * 420);
  };

  /* ---------------- 27 Pickaxe ---------------- */
  S.pickRock = function (f, g) {
    var p = ahead(f, 130);
    Fx.wall(g, f, { x: p.x, y: p.y + 10, w: 70, h: 90, life: 3, color: '#8d99ae', style: 'rock', dmg: 6 });
  };
  S.pickPiston = function (f, g) {
    var p = ahead(f, 110);
    var e = Fx.proj(g, f, { x: p.x, y: p.y, ang: f.aim, speed: 520, r: 24, dmg: 14, kb: 520, style: 'boulder', color: '#aab6c8', life: 0.9, pierce: 2, pierceWalls: true });
  };
  S.pickTNT = function (f, g) {
    shot(f, g, { speed: 780, r: 12, dmg: 8, kb: 480, style: 'bomb', color: ORANGE, life: 2.4, gravity: 700, explode: 118, explodeDmg: 22 });
  };

  /* ---------------- 28 Shuriken ---------------- */
  S.shurikenTriple = function (f, g) {
    for (var i = 0; i < 3; i++) {
      shot(f, g, {
        ang: f.aim + (i - 1) * 0.17, speed: 1750, r: 5, dmg: 8, kb: 170,
        style: 'shuriken', color: '#dfe8f7', life: 1.5, spin: true
      });
    }
  };
  S.shurikenFire = function (f, g) {
    f.addBuff({ kind: 'dash', life: 1.1, max: 1.1, speed: 1000, contactDmg: 7, contactKb: 340, color: ORANGE, trail: ORANGE, invuln: true, fly: true });
  };

  /* ---------------- 29 Iron Hand ---------------- */
  S.ironFlame = function (f, g) {
    f.addBuff({ kind: 'flame', life: 0.9, max: 0.9, rate: 0.06, dmg: 3, kb: 200, color: RED });
  };
  S.ironRicochet = function (f, g) {
    shot(f, g, { speed: 1250, r: 7, dmg: 10, kb: 220, style: 'plasma', color: PURPLE, life: 2.2, bounce: 4 });
  };
  S.ironThruster = function (f, g) {
    var o = hand(f);
    Fx.beam(g, f, {
      x1: o.x, y1: o.y, x2: o.x + Math.cos(f.aim) * 220, y2: o.y + Math.sin(f.aim) * 220,
      width: 30, color: GREEN, dmg: 10, kb: 560, life: 0.22, shake: 6
    });
    push(f, -Math.cos(f.aim) * 760, -Math.sin(f.aim) * 760);
  };

  /* ---------------- 30 Paint Brush ---------------- */
  S.paintSplash = function (f, g) {
    var e = shot(f, g, { speed: 900, r: 10, dmg: 6, kb: 160, style: 'paint', color: PINK, life: 1.2, gravity: 420 });
    if (e) e.onDie = function () {
      if (e.hitWall) {
        Fx.wall(g, f, { x: e.x, y: e.y - 40, w: 16, h: 100, angle: e.wallAngle || 0, life: 2.4, color: PINK, style: 'paint', dmg: 5 });
      } else {
        Fx.wall(g, f, { x: e.x, y: e.y, w: 62, h: 62, life: 2.4, color: PINK, style: 'paint', dmg: 8 });
      }
      Fx.spark(g, e.x, e.y, 10, PINK, 260);
    };
  };

  /* ---------------- 31 Battle Axe ---------------- */
  S.battleThrow = function (f, g) {
    shot(f, g, { speed: 1300, r: 18, dmg: 16, kb: 440, style: 'blade', color: RED, life: 2.6, returnTo: f, returnDist: 380, pierce: 99, stun: 0.5, trail: true });
  };
  S.battleDash = function (f, g) {
    f.addBuff({
      kind: 'dash', life: 0.4, max: 0.4, speed: 1650, contactDmg: 16, contactKb: 520, color: PURPLE,
      onEnd: function () { selfBlast(f, g, 110, 10, 460, PURPLE); }
    });
  };
  S.battleWind = function (f, g) {
    var p = ahead(f, 150);
    Fx.zone(g, f, { x: p.x, y: p.y, r: 150, life: 2.2, color: GREEN, type: 'wind', force: 1500 });
  };

  /* ---------------- 32 Arm Cannon ---------------- */
  S.cannonCharged = function (f, g) {
    shot(f, g, { speed: 1150, r: 19, dmg: 32, kb: 720, style: 'orb', color: RED, life: 1.6, explode: 90, explodeDmg: 10, trail: true });
    push(f, -Math.cos(f.aim) * 480, -Math.sin(f.aim) * 480);
    f.aimLock = 0.4;
  };
  S.cannonUpdraft = function (f, g) {
    var p = ahead(f, 170);
    Fx.zone(g, f, { x: p.x, y: p.y, r: 120, life: 2.4, color: YELLOW, type: 'updraft' });
    Fx.ring(g, p.x, p.y, YELLOW, 120, 0.6, 3);
  };
  S.cannonSticky = function (f, g) {
    var e = shot(f, g, { speed: 1000, r: 12, dmg: 8, kb: 200, style: 'orb', color: GREEN, life: 1.4 });
    if (e) e.onHit = function (ev, target) {
      if (target) {
        Fx.trap(g, f, { x: target.x, y: target.y, w: 60, h: 80, life: 1.4, color: GREEN, type: 'cage', dmg: 5, follow: target });
      }
    };
  };

  /* ---------------- 33 Cards ---------------- */
  S.cardBoom = function (f, g) {
    shot(f, g, { speed: 950, r: 7, dmg: 10, kb: 300, style: 'card', color: RED, life: 2, gravity: 380, explode: 96, explodeDmg: 14, spin: true });
  };
  S.cardSwap = function (f, g) {
    var e = shot(f, g, { speed: 1550, r: 6, dmg: 6, kb: 120, style: 'card', color: PURPLE, life: 1.6, pierceWalls: true, spin: true });
    if (e) e.onHit = function (ev, target) {
      if (target) {
        var tx = target.x, ty = target.y;
        Fx.teleport(g, target, f.x, f.y, PURPLE);
        Fx.teleport(g, f, tx, ty, PURPLE);
        g.damage(target, 8, { x: tx, y: ty, kbX: 0, kbY: 0, color: PURPLE, source: f });
      }
    };
  };
  S.cardBind = function (f, g) {
    var e = shot(f, g, { speed: 1400, r: 6, dmg: 4, kb: 100, style: 'card', color: GREEN, life: 1.6, pierceWalls: true, spin: true });
    if (e) e.onHit = function (ev, target) {
      if (target) Fx.trap(g, f, { x: target.x, y: target.y, w: 70, h: 90, life: 1.2, color: GREEN, type: 'cage', dmg: 2, follow: target });
    };
  };

  /* ---------------- 34 Staff ---------------- */
  S.staffExtend = function (f, g) {
    f.addBuff({ kind: 'extend', life: 0.5, max: 0.5, factor: 2.3 });
    var t = tip(f);
    Fx.blast(g, f, { x: t.x, y: t.y, r: 70, dmg: 12, kb: 620, color: BLUE });
    push(f, -Math.cos(f.aim) * 420, -Math.sin(f.aim) * 420);
  };

  /* ---------------- 35 Potion ---------------- */
  S.potionGiant = function (f, g) {
    f.addBuff({ kind: 'giant', life: 4, max: 4, scale: 1.5 });
    f.addBuff({ kind: 'dash', life: 0.5, max: 0.5, speed: 1050, contactDmg: 15, contactKb: 620, color: PURPLE });
  };
  S.potionPoison = function (f, g) {
    var p = ahead(f, 150);
    Fx.zone(g, f, { x: p.x, y: p.y, r: 120, life: 3.2, color: GREEN, type: 'poison', dmg: 3, force: 120 });
  };

  /* ---------------- 36 Crossbow ---------------- */
  S.crossBurst = function (f, g) {
    var e = shot(f, g, { speed: 1650, r: 6, dmg: 9, kb: 260, style: 'arrow', color: RED, life: 1.2, gravity: 80 });
    if (e) e.onDie = function () {
      for (var i = 0; i < 6; i++) {
        Fx.proj(g, f, {
          x: e.x, y: e.y, ang: i / 6 * U.TAU, speed: 1150, r: 5, dmg: 7, kb: 200,
          style: 'arrow', color: RED, life: 0.7, gravity: 200
        });
      }
      Fx.spark(g, e.x, e.y, 10, RED, 300);
    };
  };
  S.crossSmoke = function (f, g) {
    var e = shot(f, g, { speed: 1050, r: 15, dmg: 8, kb: 200, style: 'smoke', color: PURPLE, life: 1 });
    if (e) e.onDie = function () {
      Fx.blast(g, f, { x: e.x, y: e.y, r: 100, dmg: 10, kb: 620, color: PURPLE });
      Fx.zone(g, f, { x: e.x, y: e.y, r: 100, life: 0.8, color: PURPLE, type: 'slow' });
    };
  };

  /* ---------------- 37 Harp ---------------- */
  S.harpWave = function (f, g) {
    shot(f, g, { speed: 720, r: 9, dmg: 11, kb: 300, style: 'note', color: RED, life: 2, explode: 66, explodeDmg: 6, homing: 0.1 });
  };
  S.harpStun = function (f, g) {
    shot(f, g, { speed: 1650, r: 7, dmg: 8, kb: 160, style: 'note', color: PURPLE, life: 1.6, stun: 1.3 });
  };
  S.harpOrbit = function (f, g) {
    Fx.orbit(g, f, { r: 70, speed: 5, life: 1.8, dmg: 8, kb: 200, color: GREEN, style: 'note' });
  };

  /* ---------------- 38 Lollipop ---------------- */
  S.lolliGrab = function (f, g) {
    f.addBuff({
      kind: 'dash', life: 0.5, max: 0.5, speed: 1250, contactDmg: 11, contactKb: 980, color: PURPLE, grab: true,
      onEnd: function () {
        shot(f, g, { speed: 900, r: 16, dmg: 22, kb: 800, style: 'orb', color: PINK, life: 1.4, explode: 70, explodeDmg: 8 });
      }
    });
  };

  /* ---------------- 39 Lantern ---------------- */
  S.lanternBeam = function (f, g) {
    var o = hand(f);
    Fx.beam(g, f, {
      x1: o.x, y1: o.y, x2: o.x + Math.cos(f.aim) * 900, y2: o.y + Math.sin(f.aim) * 900,
      width: 20, color: RED, dmg: 15, kb: 520, life: 0.24, shake: 5
    });
  };
  S.lanternCage = function (f, g) {
    var e = shot(f, g, { speed: 1250, r: 9, dmg: 4, kb: 120, style: 'orb', color: PURPLE, life: 1.2 });
    if (e) e.onDie = function () {
      Fx.trap(g, f, { x: e.x, y: e.y - 30, w: 130, h: 160, life: 2.4, color: PURPLE, type: 'cage', dmg: 4 });
    };
  };
  S.lanternRing = function (f, g) {
    Fx.trap(g, f, { x: f.x, y: f.y, w: 150, h: 150, life: 2.2, color: GREEN, type: 'ring', dmg: 4, follow: f });
  };

  /* ---------------- 40 Blades ---------------- */
  S.bladesThrow = function (f, g) {
    for (var i = 0; i < 2; i++) {
      shot(f, g, { ang: f.aim + (i ? 0.2 : -0.2), speed: 1250, r: 14, dmg: 11, kb: 300, style: 'blade', color: CYAN, life: 2, returnTo: f, returnDist: 300, pierce: 99 });
    }
  };
  S.bladesChain = function (f, g) {
    var o = hand(f);
    var hx = o.x + Math.cos(f.aim) * 420, hy = o.y + Math.sin(f.aim) * 420;
    Fx.beam(g, f, { x1: o.x, y1: o.y, x2: hx, y2: hy, width: 12, color: YELLOW, dmg: 16, kb: 420, life: 0.3, stun: 0.7, shake: 6 });
  };

  /* ---------------- 41 Magnet ---------------- */
  S.magnetThrow = function (f, g) {
    var e = shot(f, g, { speed: 1000, r: 13, dmg: 8, kb: 200, style: 'magnet', color: RED, life: 1.4 });
    if (e) e.onDie = function () {
      Fx.zone(g, f, { x: e.x, y: e.y, r: 120, life: 1.2, color: PURPLE, type: 'blackhole', force: 1800, dmg: 3 });
    };
  };
  S.magnetPull = function (f, g) {
    var t = nearest(f, g, 620);
    if (t) {
      var d = Math.hypot(t.x - f.x, t.y - f.y) || 1;
      t.vx += (f.x - t.x) / d * 900;
      t.vy += (f.y - t.y) / d * 900;
      g.damage(t, 4, { x: t.x, y: t.y, kbX: 0, kbY: 0, color: PURPLE, source: f });
      Fx.ring(g, t.x, t.y, PURPLE, 50, 0.4, 3);
    }
  };
  S.magnetHold = function (f, g) {
    var p = ahead(f, 180);
    Fx.zone(g, f, { x: p.x, y: p.y, r: 90, life: 1.8, color: GREEN, type: 'hold' });
    Fx.trap(g, f, { x: p.x, y: p.y, w: 160, h: 160, life: 1.8, color: GREEN, type: 'ring', dmg: 3 });
  };

  /* ---------------- 42 Snowflake ---------------- */
  S.snowIceWall = function (f, g) {
    var p = ahead(f, 110);
    Fx.wall(g, f, { x: p.x, y: p.y, w: 26, h: 150, angle: f.aim + Math.PI / 2, life: 2.2, color: CYAN, style: 'ice', dmg: 8 });
    push(f, -Math.cos(f.aim) * 300, -Math.sin(f.aim) * 300);
    for (var i = 0; i < 6; i++) {
      Fx.proj(g, f, {
        x: p.x, y: p.y, ang: f.aim + U.rand(-0.5, 0.5), speed: 600, r: 6,
        dmg: 4, kb: 120, style: 'ice', color: CYAN, life: 0.5, gravity: 300
      });
    }
  };

  /* ---------------- 43 Dual Saber ---------------- */
  S.dualOrb = function (f, g) {
    shot(f, g, { speed: 950, r: 16, dmg: 15, kb: 640, style: 'orb', color: BLUE, life: 1.5, explode: 60, explodeDmg: 6 });
  };
  S.dualNova = function (f, g) {
    Fx.wave(g, f, { x: f.x, y: f.y - 10, r: 250, life: 0.5, dmg: 12, kb: 480, color: YELLOW, width: 6 });
    Fx.beam(g, f, { x1: f.x, y1: f.y - 10, x2: f.x + 260, y2: f.y - 10, width: 10, color: YELLOW, dmg: 6, kb: 200, life: 0.2, stun: 0.8 });
    Fx.spark(g, f.x, f.y - 10, 22, YELLOW, 480);
    f.addBuff({ kind: 'invuln', life: 0.4, max: 0.4 });
  };

  /* ---------------- 44 Flashlight ---------------- */
  S.flashPush = function (f, g) {
    var o = hand(f);
    Fx.beam(g, f, {
      x1: o.x, y1: o.y, x2: o.x + Math.cos(f.aim) * 840, y2: o.y + Math.sin(f.aim) * 840,
      width: 14, color: RED, dmg: 5, kb: 760, life: 0.2, shake: 4
    });
  };
  S.flashStun = function (f, g) {
    var o = hand(f);
    Fx.beam(g, f, {
      x1: o.x, y1: o.y, x2: o.x + Math.cos(f.aim) * 700, y2: o.y + Math.sin(f.aim) * 700,
      width: 12, color: YELLOW, dmg: 6, kb: 120, life: 0.24, stun: 1.2
    });
  };

  /* ---------------- 45 Hoverboard ---------------- */
  S.hoverRide = function (f, g) {
    f.addBuff({ kind: 'fly', life: 2.4, max: 2.4, speed: 520, lift: 1 });
    if (f.onGround) f.vy = -300;
  };

  /* ---------------- 46 Shell ---------------- */
  S.shellHoming = function (f, g) {
    shot(f, g, { speed: 780, r: 13, dmg: 13, kb: 380, style: 'orb', color: GREEN, life: 3, homing: 1.2, trail: true });
  };
  S.shellControl = function (f, g) {
    var t = tip(f);
    Fx.summon(g, f, { x: t.x, y: t.y, type: 'shell', hp: 30, life: 2.2, dmg: 13, kb: 420, speed: 620, color: BLUE, controllable: true, r: 14 });
  };
  S.shellDash = function (f, g) {
    f.addBuff({ kind: 'dash', life: 0.5, max: 0.5, speed: 1500, contactDmg: 13, contactKb: 560, color: GREEN });
    f.addBuff({ kind: 'guard', life: 0.6, max: 0.6, reduce: 0.5 });
  };

  /* ---------------- 47 Light Wheel ---------------- */
  S.wheelBoost = function (f, g) {
    f.addBuff({ kind: 'spin', life: 2, max: 2, radius: 72, dmg: 5, tick: 0.12, kb: 220, color: CYAN });
    f.addBuff({ kind: 'speed', life: 2, max: 2, factor: 1.7 });
    f.addBuff({ kind: 'dash', life: 0.3, max: 0.3, speed: 900, contactDmg: 6, contactKb: 260, color: CYAN });
  };

  /* ---------------- 48 Wrench ---------------- */
  S.wrenchDrone = function (f, g) {
    var count = 0;
    for (var i = 0; i < g.effects.length; i++) {
      var e = g.effects[i];
      if (e.kind === 'summon' && e.type === 'drone' && e.owner === f) count++;
    }
    var n = count >= 2 ? 0 : 1;
    for (var k = 0; k < n; k++) {
      Fx.summon(g, f, {
        x: f.x + U.rand(-90, 90), y: f.y - 80, type: 'drone', hp: 34, life: 7, dmg: 7, kb: 160,
        speed: 220, color: BLUE, r: 12
      });
    }
  };

  /* ---------------- 49 Spring ---------------- */
  S.springExtend = function (f, g) {
    f.addBuff({ kind: 'extend', life: 0.35, max: 0.35, factor: 2.1 });
    var t = tip(f);
    Fx.blast(g, f, { x: t.x, y: t.y, r: 74, dmg: 14, kb: 700, color: RED });
  };
  S.springPlatform = function (f, g) {
    var p = ahead(f, 60);
    Fx.wall(g, f, { x: p.x, y: p.y - 20, w: 96, h: 16, life: 3.2, color: PURPLE, style: 'crystal' });
  };
  S.springGrenade = function (f, g) {
    shot(f, g, { speed: 900, r: 11, dmg: 10, kb: 380, style: 'spring', color: GREEN, life: 2.6, gravity: 700, bounce: 3 });
  };

  /* ---------------- 50 Soap ---------------- */
  S.soapBubbles = function (f, g) {
    for (var i = 0; i < 3; i++) {
      var e = shot(f, g, {
        ang: f.aim + (i - 1) * 0.22, speed: 780 + i * 60, r: 11, dmg: 6, kb: 240,
        style: 'orb', color: '#bff0ff', life: 1.4, gravity: 80
      });
      if (e) e.onDie = function (ev) {
        Fx.zone(g, f, { x: ev.x, y: ev.y, r: 66, life: 1.4, color: '#bff0ff', type: 'wind', force: 600 });
      };
    }
  };
  S.soapDash = function (f, g) {
    f.addBuff({ kind: 'dash', life: 0.4, max: 0.4, speed: 1500, contactDmg: 8, contactKb: 520, color: PURPLE, invuln: true });
  };
  S.soapShield = function (f, g) {
    f.addBuff({ kind: 'bubble', life: 3, max: 3, hp: 46, color: '#bff0ff' });
  };

  /* ---------------- 51 Plasma Guns ---------------- */
  S.plasmaBarrage = function (f, g) {
    f.addBuff({ kind: 'barrage', life: 0.55, max: 0.55, rate: 0.05, dmg: 5, kb: 120, color: RED, both: false, recoil: 90 });
  };
  S.plasmaBoth = function (f, g) {
    f.addBuff({ kind: 'barrage', life: 0.5, max: 0.5, rate: 0.05, dmg: 5, kb: 110, color: GREEN, both: true, recoil: 40 });
  };

  /* ---------------- 52 Fan ---------------- */
  S.fanGust = function (f, g) {
    var o = hand(f);
    Fx.beam(g, f, {
      x1: o.x, y1: o.y, x2: o.x + Math.cos(f.aim) * 420, y2: o.y + Math.sin(f.aim) * 420,
      width: 70, color: BLUE, dmg: 5, kb: 660, life: 0.2, shake: 3
    });
    Fx.zone(g, f, { x: o.x + Math.cos(f.aim) * 260, y: o.y + Math.sin(f.aim) * 260, r: 120, life: 0.7, color: BLUE, type: 'wind', force: 1600 });
  };
  S.fanTornado = function (f, g) {
    var t = tip(f);
    Fx.summon(g, f, { x: t.x, y: t.y, type: 'tornado', hp: 40, life: 2.4, dmg: 5, kb: 260, speed: 260, color: RED, r: 22 });
  };

  /* ---------------- 53 Yoyo ---------------- */
  S.yoyoPull = function (f, g) {
    var e = shot(f, g, {
      speed: 1500, r: 11, dmg: 12, kb: 260, style: 'orb', color: RED, life: 2,
      returnTo: f, returnDist: 330, pierce: 99, onHit: function (ev, target) {
        if (target) {
          var d = Math.hypot(target.x - f.x, target.y - f.y) || 1;
          Fx.teleport(g, f, target.x - (target.x - f.x) / d * 40, target.y - 30, RED);
          Fx.blast(g, f, { x: target.x, y: target.y, r: 70, dmg: 10, kb: 620, color: RED });
        }
      }
    });
  };
  S.yoyoZone = function (f, g) {
    Fx.orbit(g, f, { r: 76, speed: 9, life: 1.8, dmg: 8, kb: 220, color: BLUE, style: 'yoyo' });
  };

  /* ---------------- 54 Shovel ---------------- */
  S.shovelThrow = function (f, g) {
    for (var i = -1; i <= 1; i++) {
      shot(f, g, {
        ang: f.aim + i * 0.24, speed: 1000, r: 10, dmg: 10, kb: 340,
        style: 'shovel', color: RED, life: 1.8, gravity: 620, spin: true
      });
    }
  };
  S.shovelDrill = function (f, g) {
    f.addBuff({ kind: 'drill', life: 1.5, max: 1.5, speed: 780, dmg: 7, kb: 300, color: PURPLE });
  };

  /* ---------------- 55 Umbrella ---------------- */
  S.umbrellaGlide = function (f, g) {
    f.addBuff({ kind: 'glide', life: 1.9, max: 1.9, speed: 430 });
    f.vy = Math.min(f.vy, -120);
  };
  S.umbrellaWater = function (f, g) {
    var e = shot(f, g, { speed: 850, r: 12, dmg: 5, kb: 160, style: 'water', color: RED, life: 1.6, gravity: 340 });
    if (e) e.onDie = function () {
      Fx.zone(g, f, { x: e.x, y: e.y, r: 70, life: 1.6, color: RED, type: 'wind', force: 900 });
    };
  };
  S.umbrellaSpin = function (f, g) {
    f.addBuff({ kind: 'spin', life: 1.3, max: 1.3, radius: 92, dmg: 8, tick: 0.14, kb: 320, color: PURPLE });
  };

  /* ---------------- 56 Atom ---------------- */
  S.atomGrow = function (f, g) {
    var e = shot(f, g, { speed: 1450, r: 8, dmg: 4, kb: 100, style: 'plasma', color: RED, life: 1.4 });
    if (e) e.onHit = function (ev, t) { if (t) t.addBuff({ kind: 'giant', life: 2.6, max: 2.6, scale: 1.45 }); };
  };
  S.atomShrink = function (f, g) {
    var e = shot(f, g, { speed: 1450, r: 8, dmg: 4, kb: 100, style: 'plasma', color: GREEN, life: 1.4 });
    if (e) e.onHit = function (ev, t) { if (t) t.addBuff({ kind: 'shrink', life: 2.6, max: 2.6, scale: 0.62 }); };
  };
  S.atomOrbit = function (f, g) {
    Fx.orbit(g, f, { r: 66, speed: 8, life: 1.7, dmg: 7, kb: 200, color: PURPLE, style: 'atom' });
    f.vy = Math.min(f.vy, -180);
  };

  /* ---------------- 57 Slingshot ---------------- */
  S.slingBand = function (f, g) {
    var e = shot(f, g, { speed: 1500, r: 9, dmg: 8, kb: 200, style: 'orb', color: GREEN, life: 1.4 });
    if (e) e.onDie = function () {
      Fx.wall(g, f, { x: e.x, y: e.y - 40, w: 16, h: 100, life: 1.4, color: GREEN, style: 'crystal' });
      Fx.trap(g, f, { x: e.x, y: e.y - 40, w: 40, h: 100, life: 1.4, color: GREEN, type: 'cage', dmg: 3 });
    };
  };
  S.slingRocket = function (f, g) {
    var e = shot(f, g, { speed: 820, r: 10, dmg: 11, kb: 400, style: 'rocket', color: RED, life: 2, gravity: 240 });
    if (e) e.onHit = function (ev, t) {
      if (t) {
        var d = Math.hypot(t.x - f.x, t.y - f.y) || 1;
        t.vx += (f.x - t.x) / d * 800;
        t.vy += (f.y - t.y) / d * 800;
      }
    };
  };
  S.slingBoulder = function (f, g) {
    shot(f, g, { speed: 1400, r: 15, dmg: 12, kb: 380, style: 'boulder', color: PURPLE, life: 2.4, gravity: 420, bounce: 3 });
  };

  /* ---------------- 58 Trident ---------------- */
  S.tridentWave = function (f, g) {
    f.addBuff({ kind: 'dash', life: 0.5, max: 0.5, speed: 1550, contactDmg: 14, contactKb: 620, color: BLUE, trail: BLUE, fly: true });
    var t = tip(f);
    Fx.wave(g, f, { x: t.x, y: t.y, r: 160, life: 0.45, dmg: 8, kb: 360, color: BLUE });
  };
  S.tridentFish = function (f, g) {
    var t = tip(f);
    Fx.summon(g, f, { x: t.x, y: t.y, type: 'fish', hp: 30, life: 2.6, dmg: 13, kb: 420, speed: 620, color: PINK, r: 16 });
  };
  S.tridentThrow = function (f, g) {
    var e = shot(f, g, { speed: 1300, r: 14, dmg: 15, kb: 420, style: 'trident', color: RED, life: 1.8, pierce: 2 });
    if (e) e.onHit = function (ev, t) {
      if (t) {
        var d = Math.hypot(t.x - f.x, t.y - f.y) || 1;
        t.vx += (f.x - t.x) / d * 520;
        t.vy += (f.y - t.y) / d * 520;
      }
    };
  };

  /* ---------------- 59 Rapier ---------------- */
  S.rapierLunge = function (f, g) {
    f.addBuff({ kind: 'dash', life: 0.48, max: 0.48, speed: 1850, contactDmg: 14, contactKb: 380, color: RED, trail: RED });
  };
  S.rapierParry = function (f, g) {
    f.addBuff({ kind: 'parry', life: 0.7, max: 0.7 });
    f.addBuff({ kind: 'dash', life: 0.24, max: 0.24, speed: 780, contactDmg: 5, contactKb: 240, color: GREEN });
  };
  S.rapierBlink = function (f, g) {
    var p = ahead(f, 140);
    Fx.teleport(g, f, p.x, p.y, PINK);
    Fx.blast(g, f, { x: p.x, y: p.y, r: 64, dmg: 9, kb: 380, color: PINK });
  };

  /* ---------------- 60 Nunchaku ---------------- */
  S.nunchThrust = function (f, g) {
    f.addBuff({ kind: 'rush', life: 0.7, max: 0.7, rate: 0.06, dmg: 4, kb: 130, color: RED, range: 86 });
  };
  S.nunchOrbit = function (f, g) {
    Fx.orbit(g, f, { r: 62, speed: 11, life: 1.5, dmg: 7, kb: 200, color: GREEN });
    f.addBuff({ kind: 'guard', life: 1.2, max: 1.2, reduce: 0.6 });
  };

  /* ---------------- 61 Snowball ---------------- */
  S.snowballRoll = function (f, g) {
    shot(f, g, {
      speed: 800, r: 11, dmg: 10, kb: 340, style: 'snowball', color: '#ffffff', life: 2.6,
      gravity: 320, grow: 24, pierce: 2, trail: true
    });
  };

  /* ---------------- 62 Thunderbolt ---------------- */
  S.thunderBolt = function (f, g) {
    shot(f, g, { speed: 1900, r: 10, dmg: 15, kb: 420, style: 'lightning', color: YELLOW, life: 1.1, stun: 0.5 });
  };
  S.thunderCloud = function (f, g) {
    f.addBuff({ kind: 'fly', life: 3, max: 3, speed: 380, lift: 0.4 });
    var e = shot(f, g, { speed: 300, r: 26, dmg: 0, kb: 0, style: 'cloud', color: '#8d99ae', life: 2.6, trail: false });
    if (e) {
      e.rainT = 0;
      e.updateHook = true;
    }
    Fx.rain(g, f, { x: f.x, y: f.y + 40, r: 140, count: 8, interval: 0.22, life: 1.8, dmg: 8, color: YELLOW, style: 'lightning' });
  };

  /* ---------------- 63 Basketball ---------------- */
  S.basketThrow = function (f, g) {
    shot(f, g, { speed: 1150, r: 12, dmg: 13, kb: 400, style: 'orb', color: ORANGE, life: 2, gravity: 360, bounce: 2 });
  };
  S.basketDribble = function (f, g) {
    for (var i = 0; i < 3; i++) {
      setTimeout(function () { }, 0);
      Fx.wave(g, f, { x: f.x, y: f.y + 20, r: 120 + i * 30, life: 0.32 + i * 0.1, dmg: 8, kb: 380, color: GREEN, width: 5 });
    }
    f.vy = Math.min(f.vy, -260);
  };
  S.basketDive = function (f, g) {
    f.addBuff({
      kind: 'dive', life: 0.8, max: 0.8, color: PURPLE,
      onEnd: function () {
        Fx.blast(g, f, { x: f.x, y: f.y + 10, r: 120, dmg: 14, kb: 520, color: PURPLE, shake: 7 });
      }
    });
    f.vy = Math.max(f.vy, 900);
  };

  /* ---------------- 64 Football ---------------- */
  S.footGoal = function (f, g) {
    var p = ahead(f, 100);
    Fx.wall(g, f, { x: p.x, y: p.y - 40, w: 18, h: 130, life: 3, color: PURPLE, style: 'crystal' });
    Fx.wall(g, f, { x: p.x + Math.cos(f.aim) * 70, y: p.y - 40, w: 18, h: 130, life: 3, color: PURPLE, style: 'crystal' });
  };
  S.footKick = function (f, g) {
    shot(f, g, { speed: 1650, r: 12, dmg: 13, kb: 460, style: 'orb', color: '#f4f7ff', life: 1.6, pierce: 1 });
    push(f, -Math.cos(f.aim) * 220, -Math.sin(f.aim) * 220);
  };

  /* ---------------- 65 Laptop ---------------- */
  S.laptopCursor = function (f, g) {
    shot(f, g, { speed: 1400, r: 9, dmg: 11, kb: 220, style: 'cursor', color: '#ffffff', life: 1.8, homing: 0.25, explode: 50, explodeDmg: 6 });
  };
  S.laptopGrab = function (f, g) {
    var e = shot(f, g, { speed: 1300, r: 9, dmg: 4, kb: 100, style: 'cursor', color: GREEN, life: 1.6 });
    if (e) e.onHit = function (ev, t) {
      if (t) {
        var d = Math.hypot(t.x - f.x, t.y - f.y) || 1;
        t.vx += (f.x - t.x) / d * 1400;
        t.vy += (f.y - t.y) / d * 1400;
      }
    };
  };
  S.laptopBin = function (f, g) {
    var e = shot(f, g, { speed: 1000, r: 11, dmg: 6, kb: 160, style: 'trash', color: PURPLE, life: 1.4 });
    if (e) e.onDie = function () {
      Fx.trap(g, f, { x: e.x, y: e.y - 20, w: 110, h: 130, life: 2.2, color: PURPLE, type: 'bin', dmg: 4 });
    };
  };

  /* ---------------- 66 Kunai ---------------- */
  S.kunaiThrow = function (f, g) {
    var e = shot(f, g, { speed: 1800, r: 7, dmg: 9, kb: 200, style: 'kunai', color: PURPLE, life: 1.2, pierceWalls: true });
    if (e) e.onDie = function () {
      Fx.teleport(g, f, e.x, e.y, PURPLE);
      Fx.blast(g, f, { x: e.x, y: e.y, r: 56, dmg: 6, kb: 300, color: PURPLE });
    };
  };

  /* resolve skill by id */
  S.get = function (id) { return S[id] || null; };
})();
