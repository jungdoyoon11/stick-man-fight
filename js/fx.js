/* ============================================================
   fx.js — skills' effect engine: projectiles, blasts, zones,
   beams, walls, summons, portals, traps, buffs, particles
   ============================================================ */
(function () {
  'use strict';
  var SD = window.SD, U = SD.U;
  var Fx = (SD.Fx = {});

  var GRAV = 2450;

  /* ---------------- helpers ---------------- */
  Fx.enemiesOf = function (g, owner) {
    return g.fighters.filter(function (f) { return f.alive && f.team !== (owner ? owner.team : -1); });
  };
  Fx.ownerTeam = function (owner) { return owner ? owner.team : -1; };

  Fx.shake = function (g, amt) { if (g) g.shake = Math.max(g.shake || 0, amt); };

  Fx.spark = function (g, x, y, n, color, power, dir) {
    if (!g) return;
    n = n || 8;
    color = color || '#ffd166';
    power = power || 260;
    for (var i = 0; i < n; i++) {
      var a = dir === undefined ? U.rand(0, U.TAU) : dir + U.rand(-0.9, 0.9);
      var sp = U.rand(0.35, 1) * power / 60;
      g.particles.push({
        type: 'spark', x: x, y: y,
        vx: Math.cos(a) * sp * 60, vy: Math.sin(a) * sp * 60,
        life: U.rand(0.18, 0.45), max: 0.45,
        size: U.rand(1.4, 3.4), color: color, drag: 3.5
      });
    }
  };

  Fx.ring = function (g, x, y, color, maxR, life, width) {
    if (!g) return;
    g.particles.push({
      type: 'ring', x: x, y: y, r: 2, maxR: maxR || 40, life: life || 0.35, max: life || 0.35,
      color: color || '#fff', width: width || 3
    });
  };

  Fx.text = function (g, x, y, str, color, size) {
    if (!g) return;
    g.particles.push({
      type: 'text', x: x, y: y, vy: -55, text: str, color: color || '#fff',
      life: 0.8, max: 0.8, size: size || 13, vx: U.rand(-12, 12)
    });
  };

  Fx.hit = function (g, x, y, color, power) {
    Fx.spark(g, x, y, 7 + Math.round((power || 1) * 6), color || '#ffe6a0', 240 * (power || 1));
    Fx.ring(g, x, y, color || '#fff', 26 * (power || 1), 0.26, 2.4);
  };

  /* ---------------- projectile ---------------- */
  Fx.proj = function (g, owner, o) {
    if (!g) return null;
    o = o || {};
    var ang = o.ang === undefined ? 0 : o.ang;
    var speed = o.speed === undefined ? 1200 : o.speed;
    var e = {
      kind: 'proj', owner: owner || null, team: Fx.ownerTeam(owner),
      x: o.x || 0, y: o.y || 0,
      vx: o.vx === undefined ? Math.cos(ang) * speed : o.vx,
      vy: o.vy === undefined ? Math.sin(ang) * speed : o.vy,
      r: o.r || 5, dmg: o.dmg === undefined ? 8 : o.dmg,
      kb: o.kb === undefined ? 200 : o.kb,
      color: o.color || '#ffd166', style: o.style || 'bullet',
      life: o.life === undefined ? 1.6 : o.life,
      max: o.life === undefined ? 1.6 : o.life,
      gravity: o.gravity || 0,
      homing: o.homing || 0,
      pierce: o.pierce || 0, pierceWalls: !!o.pierceWalls,
      explode: o.explode || 0, explodeDmg: o.explodeDmg || 0,
      trail: o.trail !== false, spin: o.spin ? U.rand(0, 6) : 0,
      grow: o.grow || 0, drag: o.drag || 0, bounce: o.bounce || 0,
      pull: o.pull || 0, pullR: o.pullR || 140,
      target: o.target || null, curve: o.curve || 0,
      onHit: o.onHit || null, onDie: o.onDie || null,
      returning: null, hitSet: [], dead: false,
      scale: o.scale || 1, noGravityWalls: !!o.noGravityWalls,
      stuck: null, angle: Math.atan2(o.vy === undefined ? Math.sin(ang) * speed : o.vy, o.vx === undefined ? Math.cos(ang) * speed : o.vx)
    };
    if (o.returnTo) {
      e.returning = { to: o.returnTo, phase: 'out', maxDist: o.returnDist || 320, timer: 0 };
    }
    g.effects.push(e);
    return e;
  };

  /* ---------------- instant blast ---------------- */
  Fx.blast = function (g, owner, o) {
    if (!g) return;
    o = o || {};
    var x = o.x || 0, y = o.y || 0, r = o.r || 90;
    var dmg = o.dmg || 0, kb = o.kb || 0;
    var targets = Fx.enemiesOf(g, owner);
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      var d = Math.hypot(t.x - x, t.y - y);
      if (d < r + 26) {
        var nx = d > 0.01 ? (t.x - x) / d : 0, ny = d > 0.01 ? (t.y - y) / d : -1;
        var falloff = U.clamp01(1 - d / (r + 26));
        g.damage(t, dmg * (0.55 + 0.45 * falloff), {
          x: x, y: y, kbX: nx * kb * falloff, kbY: ny * kb * falloff - 60,
          color: o.color, source: owner, type: 'blast'
        });
      }
    }
    Fx.ring(g, x, y, o.color || '#ffd166', r * 1.05, o.life || 0.42, o.width || 5);
    Fx.spark(g, x, y, o.sparks || 12, o.color, 420);
    if (o.shake) Fx.shake(g, o.shake);
    if (o.sound !== false) SD.Audio.play('explode', r > 120);
  };

  /* ---------------- expanding wave ---------------- */
  Fx.wave = function (g, owner, o) {
    if (!g) return;
    o = o || {};
    g.effects.push({
      kind: 'wave', owner: owner, team: Fx.ownerTeam(owner),
      x: o.x, y: o.y, r: o.r0 || 10, maxR: o.r || 100,
      life: o.life || 0.4, max: o.life || 0.4,
      dmg: o.dmg || 0, kb: o.kb || 0, color: o.color || '#fff',
      hitSet: [], follow: o.follow || null, width: o.width || 4
    });
  };

  /* ---------------- beam ---------------- */
  Fx.beam = function (g, owner, o) {
    if (!g) return;
    o = o || {};
    var x1 = o.x1, y1 = o.y1, x2 = o.x2, y2 = o.y2;
    var dmg = o.dmg || 0;
    var targets = Fx.enemiesOf(g, owner);
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      var pts = t.hitCircles ? t.hitCircles() : [{ x: t.x, y: t.y, r: 20 }];
      for (var k = 0; k < pts.length; k++) {
        var q = U.pointSeg(pts[k].x, pts[k].y, x1, y1, x2, y2);
        if (q.d < pts[k].r + (o.width || 8) * 0.5) {
          var a = Math.atan2(y2 - y1, x2 - x1);
          g.damage(t, dmg, {
            x: q.x, y: q.y, kbX: Math.cos(a) * (o.kb || 0), kbY: Math.sin(a) * (o.kb || 0),
            color: o.color, source: owner, type: 'beam', stun: o.stun || 0
          });
          break;
        }
      }
    }
    g.effects.push({
      kind: 'beam', x1: x1, y1: y1, x2: x2, y2: y2,
      color: o.color || '#4fd8ff', width: o.width || 8,
      life: o.life || 0.18, max: o.life || 0.18
    });
    Fx.spark(g, x1, y1, 6, o.color, 260);
    Fx.shake(g, o.shake || 3);
    SD.Audio.play('shoot', 'laser');
  };

  /* ---------------- zone ---------------- */
  Fx.zone = function (g, owner, o) {
    if (!g) return;
    o = o || {};
    g.effects.push({
      kind: 'zone', owner: owner, team: Fx.ownerTeam(owner),
      x: o.x, y: o.y, r: o.r || 90,
      life: o.life === undefined ? 2 : o.life,
      max: o.life === undefined ? 2 : o.life,
      color: o.color || '#b06bff', type: o.type || 'slow',
      dmg: o.dmg || 0, tick: 0, force: o.force || 0,
      vx: o.vx || 0, vy: o.vy || 0, style: o.style || 'field'
    });
  };

  /* ---------------- wall / platform ---------------- */
  Fx.wall = function (g, owner, o) {
    if (!g) return null;
    o = o || {};
    var plat = SD.Maps.makePlatform({
      x: o.x, y: o.y, w: o.w || 18, h: o.h || 110, angle: o.angle || 0,
      style: o.style || 'ice', color: o.color
    });
    plat.temp = true;
    plat.life = o.life === undefined ? 3 : o.life;
    plat.ownerTeam = Fx.ownerTeam(owner);
    plat.dmg = o.dmg || 0;
    plat.fxWall = true;
    g.world.platforms.push(plat);
    Fx.ring(g, o.x, o.y, o.color || '#9fe8ff', Math.max(30, (o.w || 18) * 1.5), 0.4, 3);
    return plat;
  };

  /* ---------------- summon ---------------- */
  Fx.summon = function (g, owner, o) {
    if (!g) return null;
    o = o || {};
    var e = {
      kind: 'summon', owner: owner, team: Fx.ownerTeam(owner),
      x: o.x, y: o.y, vx: o.vx || 0, vy: o.vy || 0,
      r: o.r || 14, hp: o.hp || 40, maxHp: o.hp || 40,
      life: o.life || 4, max: o.life || 4,
      dmg: o.dmg || 8, kb: o.kb || 220,
      type: o.type || 'dragon', color: o.color || '#4fd8ff',
      speed: o.speed || 320, target: o.target || null,
      attackTimer: 0, dead: false, angle: o.angle || 0,
      controllable: !!o.controllable, phase: 0
    };
    g.effects.push(e);
    return e;
  };

  /* ---------------- buff ---------------- */
  Fx.buff = function (g, f, o) {
    if (!f || !f.addBuff) return;
    f.addBuff(o);
  };

  /* ---------------- teleport ---------------- */
  Fx.teleport = function (g, f, x, y, color) {
    if (!g || !f) return;
    Fx.ring(g, f.x, f.y, color || '#b06bff', 46, 0.34, 3);
    Fx.spark(g, f.x, f.y, 12, color || '#b06bff', 320);
    f.x = x; f.y = y;
    f.vx *= 0.2; f.vy *= 0.2;
    Fx.ring(g, x, y, color || '#b06bff', 60, 0.4, 3);
    g.camera.kick = Math.max(g.camera.kick, 5);
  };

  /* ---------------- portal ---------------- */
  Fx.portal = function (g, owner, o) {
    if (!g) return;
    o = o || {};
    g.effects.push({
      kind: 'portal', owner: owner, team: Fx.ownerTeam(owner),
      x: o.x, y: o.y, r: o.r || 46, type: o.type || 'attract',
      life: o.life === undefined ? 6 : o.life, max: o.life === undefined ? 6 : o.life,
      color: o.type === 'repel' ? '#38e08a' : '#49b7ff', angle: Math.atan2(o.ny || 0, o.nx || 1)
    });
  };

  /* ---------------- trap ---------------- */
  Fx.trap = function (g, owner, o) {
    if (!g) return;
    o = o || {};
    g.effects.push({
      kind: 'trap', owner: owner, team: Fx.ownerTeam(owner),
      x: o.x, y: o.y, w: o.w || 90, h: o.h || 110,
      life: o.life === undefined ? 2.5 : o.life, max: o.life === undefined ? 2.5 : o.life,
      type: o.type || 'cage', color: o.color || '#b06bff',
      dmg: o.dmg || 4, tick: 0, vx: o.vx || 0, vy: o.vy || 0,
      angle: o.angle || 0, follow: o.follow || null, hitSet: []
    });
  };

  /* ---------------- rain ---------------- */
  Fx.rain = function (g, owner, o) {
    if (!g) return;
    o = o || {};
    g.effects.push({
      kind: 'rain', owner: owner, team: Fx.ownerTeam(owner),
      x: o.x, y: o.y, r: o.r || 220, count: o.count || 5,
      interval: o.interval || 0.28, timer: 0, spawned: 0,
      life: o.life === undefined ? 1.6 : o.life, max: o.life === undefined ? 1.6 : o.life,
      dmg: o.dmg || 10, color: o.color || '#b06bff', style: o.style || 'meteor'
    });
  };

  /* ---------------- orbit ---------------- */
  Fx.orbit = function (g, owner, o) {
    if (!g) return;
    o = o || {};
    g.effects.push({
      kind: 'orbit', owner: owner, team: Fx.ownerTeam(owner),
      r: o.r || 52, speed: o.speed || 7, life: o.life || 2.4, max: o.life || 2.4,
      a: o.a || 0, dmg: o.dmg || 8, kb: o.kb || 180,
      color: o.color || '#b06bff', style: o.style || 'atom',
      hitSet: [], tick: 0
    });
  };

  /* ============================================================
     update
     ============================================================ */
  Fx.update = function (g, dt) {
    var list = g.effects;
    for (var i = list.length - 1; i >= 0; i--) {
      var e = list[i];
      switch (e.kind) {
        case 'proj': Fx.updateProj(g, e, dt); break;
        case 'wave': Fx.updateWave(g, e, dt); break;
        case 'beam': e.life -= dt; break;
        case 'zone': Fx.updateZone(g, e, dt); break;
        case 'summon': Fx.updateSummon(g, e, dt); break;
        case 'portal': Fx.updatePortal(g, e, dt); break;
        case 'trap': Fx.updateTrap(g, e, dt); break;
        case 'rain': Fx.updateRain(g, e, dt); break;
        case 'orbit': Fx.updateOrbit(g, e, dt); break;
      }
      if (e.life <= 0 || e.dead) {
        if (e.kind === 'proj' && e.explode) {
          Fx.blast(g, e.owner, { x: e.x, y: e.y, r: e.explode, dmg: e.explodeDmg || e.dmg, kb: e.kb * 0.8, color: e.color, shake: 5 });
        }
        if (e.kind === 'proj' && e.onDie) { try { e.onDie(e); } catch (err) { } }
        list.splice(i, 1);
      }
    }
  };

  Fx.updateProj = function (g, e, dt) {
    e.life -= dt;
    if (e.gravity) e.vy += e.gravity * dt;
    if (e.drag) { e.vx *= 1 - e.drag * dt; e.vy *= 1 - e.drag * dt; }
    if (e.homing) {
      var tgt = e.target;
      if (!tgt || !tgt.alive) {
        var cands = Fx.enemiesOf(g, e.owner);
        tgt = g.nearestTo(e.x, e.y, cands);
        e.target = tgt;
      }
      if (tgt) {
        var sp = Math.hypot(e.vx, e.vy) || 1;
        var ta = Math.atan2(tgt.y - 6 - e.y, tgt.x - e.x);
        var ca = Math.atan2(e.vy, e.vx);
        var na = U.angLerp(ca, ta, U.clamp01(e.homing * dt * 10));
        var hs = sp + 900 * dt;
        e.vx = Math.cos(na) * hs; e.vy = Math.sin(na) * hs;
      }
    }
    if (e.returning) Fx.updateReturn(g, e, dt);
    if (e.grow) {
      e.r += e.grow * dt;
      e.dmg += e.grow * 0.12 * dt;
    }
    if (e.pull) {
      var foes = Fx.enemiesOf(g, e.owner);
      for (var p = 0; p < foes.length; p++) {
        var fo = foes[p];
        var dd = Math.hypot(fo.x - e.x, fo.y - e.y);
        if (dd < e.pullR) {
          var f2 = (1 - dd / e.pullR) * e.pull * 60;
          fo.vx += (e.x - fo.x) / (dd + 1) * f2 * dt * 8;
          fo.vy += (e.y - fo.y) / (dd + 1) * f2 * dt * 8;
        }
      }
    }
    if (e.curve) {
      var a2 = Math.atan2(e.vy, e.vx) + e.curve * dt;
      var s2 = Math.hypot(e.vx, e.vy);
      e.vx = Math.cos(a2) * s2; e.vy = Math.sin(a2) * s2;
    }
    if (e.spin) e.angle += dt * 14;

    // sub-stepped movement
    var dist = Math.hypot(e.vx, e.vy) * dt;
    var steps = Math.max(1, Math.min(6, Math.ceil(dist / 14)));
    var sdt = dt / steps;
    for (var s = 0; s < steps; s++) {
      e.x += e.vx * sdt;
      e.y += e.vy * sdt;

      // platform collision
      if (!e.pierceWalls) {
        var hitP = Fx.projPlatform(g, e);
        if (hitP) {
          if (e.bounce) {
            var dot = e.vx * hitP.nx + e.vy * hitP.ny;
            e.vx = (e.vx - 2 * dot * hitP.nx) * 0.82;
            e.vy = (e.vy - 2 * dot * hitP.ny) * 0.82;
            e.x += hitP.nx * 2; e.y += hitP.ny * 2;
            Fx.spark(g, e.x, e.y, 4, e.color, 160);
          } else {
            e.hitWall = true;
            e.wallAngle = Math.atan2(hitP.ny, hitP.nx) + Math.PI / 2;
            if (e.onHit) { try { e.onHit(e, null); } catch (err) { } }
            e.dead = true;
          }
          break;
        }
      }

      // fighters
      var foes = Fx.enemiesOf(g, e.owner);
      var didHit = false;
      for (var i = 0; i < foes.length; i++) {
        var f = foes[i];
        if (e.hitSet.indexOf(f) >= 0) continue;
        var pts = f.hitCircles();
        for (var k = 0; k < pts.length; k++) {
          if (Math.hypot(pts[k].x - e.x, pts[k].y - e.y) < pts[k].r + e.r) {
            var dir = Math.atan2(e.vy, e.vx);
            g.damage(f, e.dmg, {
              x: e.x, y: e.y,
              kbX: Math.cos(dir) * e.kb, kbY: Math.sin(dir) * e.kb - 40,
              color: e.color, source: e.owner, type: 'proj', stun: e.stun || 0
            });
            if (e.onHit) { try { e.onHit(e, f); } catch (err) { } }
            e.hitSet.push(f);
            didHit = true;
            if (!e.pierce) { e.dead = true; break; }
            e.pierce--;
          }
        }
        if (didHit && e.dead) break;
      }
      if (e.dead) break;
    }

    if (e.trail && !e.dead) {
      if (Math.random() < 0.85) {
        g.particles.push({
          type: 'trail', x: e.x + U.rand(-2, 2), y: e.y + U.rand(-2, 2),
          vx: -e.vx * 0.05, vy: -e.vy * 0.05, life: 0.22, max: 0.22,
          size: e.r * U.rand(0.35, 0.7), color: e.color
        });
      }
    }
    if (Math.abs(e.x) > 4000 || Math.abs(e.y) > 3000) e.dead = true;
  };

  Fx.projPlatform = function (g, e) {
    var plats = g.world.platforms;
    for (var i = 0; i < plats.length; i++) {
      var p = plats[i];
      if (p.visible === false) continue;
      var ca = Math.cos(-p.angle), sa = Math.sin(-p.angle);
      var dx = e.x - p.cx, dy = e.y - p.cy;
      var lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
      var hw = p.w * 0.5 + e.r, hh = p.h * 0.5 + e.r;
      if (Math.abs(lx) < hw && Math.abs(ly) < hh) {
        var ox = hw - Math.abs(lx), oy = hh - Math.abs(ly);
        var lnx = 0, lny = 0;
        if (ox < oy) lnx = lx < 0 ? -1 : 1; else lny = ly < 0 ? -1 : 1;
        var c2 = Math.cos(p.angle), s2 = Math.sin(p.angle);
        return { nx: lnx * c2 - lny * s2, ny: lnx * s2 + lny * c2, plat: p };
      }
    }
    return null;
  };

  Fx.updateReturn = function (g, e, dt) {
    var r = e.returning;
    var owner = r.to;
    if (!owner || !owner.alive) { e.returning = null; return; }
    r.timer += dt;
    if (r.phase === 'out') {
      if (Math.hypot(e.x - owner.x, e.y - owner.y) > r.maxDist) r.phase = 'back';
    } else {
      var a = Math.atan2(owner.y - e.y, owner.x - e.x);
      var sp = Math.max(900, Math.hypot(e.vx, e.vy));
      var na = U.angLerp(Math.atan2(e.vy, e.vx), a, U.clamp01(dt * 14));
      e.vx = Math.cos(na) * sp; e.vy = Math.sin(na) * sp;
      if (Math.hypot(e.x - owner.x, e.y - owner.y) < 34) e.life = 0;
    }
    if (r.timer > 3.5) e.life = 0;
  };

  Fx.updateWave = function (g, e, dt) {
    e.life -= dt;
    var t = 1 - Math.max(0, e.life) / e.max;
    e.r = U.lerp(8, e.maxR, Math.sqrt(t));
    if (e.follow && e.follow.alive) { e.x = e.follow.x; e.y = e.follow.y - 6; }
    var foes = Fx.enemiesOf(g, e.owner);
    for (var i = 0; i < foes.length; i++) {
      var f = foes[i];
      if (e.hitSet.indexOf(f) >= 0) continue;
      var pts = f.hitCircles();
      for (var k = 0; k < pts.length; k++) {
        var d = Math.hypot(pts[k].x - e.x, pts[k].y - e.y);
        if (d < e.r + pts[k].r && d > e.r - 34) {
          var a = Math.atan2(pts[k].y - e.y, pts[k].x - e.x);
          g.damage(f, e.dmg, {
            x: pts[k].x, y: pts[k].y,
            kbX: Math.cos(a) * e.kb, kbY: Math.sin(a) * e.kb - 40,
            color: e.color, source: e.owner, type: 'wave'
          });
          e.hitSet.push(f);
          break;
        }
      }
    }
  };

  Fx.updateZone = function (g, e, dt) {
    e.life -= dt;
    e.x += e.vx * dt; e.y += e.vy * dt;
    var foes = Fx.enemiesOf(g, e.owner);
    e.tick -= dt;
    for (var i = 0; i < foes.length; i++) {
      var f = foes[i];
      var d = Math.hypot(f.x - e.x, f.y - e.y);
      if (d > e.r) continue;
      var nx = (f.x - e.x) / (d || 1), ny = (f.y - e.y) / (d || 1);
      if (e.type === 'slow') f.slowT = Math.max(f.slowT || 0, 0.16);
      else if (e.type === 'updraft') { f.vy -= 1900 * dt; f.onGround = false; }
      else if (e.type === 'wind') { f.vx += (e.force || 1200) * dt * nx; f.vy += (e.force || 1200) * dt * ny; }
      else if (e.type === 'blackhole') {
        var pull = (e.force || 1600);
        f.vx += nx * pull * dt; f.vy += ny * pull * dt;
      } else if (e.type === 'hold') {
        f.vx *= 0.82; f.vy *= 0.82;
      } else if (e.type === 'poison') {
        f.vx += nx * 120 * dt; f.vy += ny * 120 * dt;
      }
      if (e.dmg && e.tick <= 0 && (e.type === 'poison' || e.type === 'blackhole' || e.type === 'field')) {
        g.damage(f, e.dmg, { x: f.x, y: f.y - 10, color: e.color, source: e.owner, type: 'zone', kbX: 0, kbY: 0 });
      }
    }
    if (e.tick <= 0) e.tick = 0.45;
  };

  Fx.updateSummon = function (g, e, dt) {
    e.life -= dt;
    if (e.controllable && e.owner && e.owner.alive) {
      var oa = e.owner.aim;
      var sp = e.speed * 0.75;
      e.vx = U.damp(e.vx, Math.cos(oa) * sp, 6, dt);
      e.vy = U.damp(e.vy, Math.sin(oa) * sp, 6, dt);
    } else {
      var tgt = e.target;
      if (!tgt || !tgt.alive) {
        var cands = Fx.enemiesOf(g, e.owner);
        tgt = g.nearestTo(e.x, e.y, cands);
        e.target = tgt;
      }
      if (tgt) {
        var a = Math.atan2(tgt.y - e.y, tgt.x - e.x);
        e.vx = U.damp(e.vx, Math.cos(a) * e.speed, 4, dt);
        e.vy = U.damp(e.vy, Math.sin(a) * e.speed, 4, dt);
      }
    }
    e.x += e.vx * dt; e.y += e.vy * dt;
    e.angle = Math.atan2(e.vy, e.vx);
    e.phase += dt * 8;
    e.attackTimer -= dt;
    var foes = Fx.enemiesOf(g, e.owner);
    for (var i = 0; i < foes.length; i++) {
      var f = foes[i];
      var pts = f.hitCircles();
      for (var k = 0; k < pts.length; k++) {
        if (Math.hypot(pts[k].x - e.x, pts[k].y - e.y) < pts[k].r + e.r) {
          if (e.attackTimer <= 0) {
            g.damage(f, e.dmg, {
              x: e.x, y: e.y, kbX: e.vx * 0.45, kbY: e.vy * 0.45 - 80,
              color: e.color, source: e.owner, type: 'summon'
            });
            e.attackTimer = 0.4;
          }
          break;
        }
      }
    }
    if (Math.random() < 0.3) {
      g.particles.push({
        type: 'trail', x: e.x + U.rand(-6, 6), y: e.y + U.rand(-6, 6),
        vx: 0, vy: 0, life: 0.3, max: 0.3, size: e.r * 0.5, color: e.color
      });
    }
  };

  Fx.updatePortal = function (g, e, dt) {
    e.life -= dt;
    var entities = Fx.enemiesOf(g, e.owner);
    for (var i = 0; i < entities.length; i++) {
      var f = entities[i];
      var d = Math.hypot(f.x - e.x, f.y - e.y);
      if (d < e.r) {
        var nx = (f.x - e.x) / (d || 1), ny = (f.y - e.y) / (d || 1);
        var sgn = e.type === 'attract' ? -1 : 1;
        f.vx += sgn * nx * 2400 * dt;
        f.vy += sgn * ny * 2400 * dt;
      }
    }
    // also push projectiles
    for (var j = 0; j < g.effects.length; j++) {
      var p = g.effects[j];
      if (p.kind !== 'proj' || p === e) continue;
      var d2 = Math.hypot(p.x - e.x, p.y - e.y);
      if (d2 < e.r) {
        var nx2 = (p.x - e.x) / (d2 || 1), ny2 = (p.y - e.y) / (d2 || 1);
        var sgn2 = e.type === 'attract' ? -1 : 1;
        p.vx += sgn2 * nx2 * 3000 * dt;
        p.vy += sgn2 * ny2 * 3000 * dt;
      }
    }
  };

  Fx.updateTrap = function (g, e, dt) {
    e.life -= dt;
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.follow && e.follow.alive) { e.x = e.follow.x; e.y = e.follow.y; }
    var foes = Fx.enemiesOf(g, e.owner);
    e.tick -= dt;
    for (var i = 0; i < foes.length; i++) {
      var f = foes[i];
      var dx = f.x - e.x, dy = f.y - e.y;
      if (e.type === 'cage' || e.type === 'bin') {
        if (Math.abs(dx) < e.w * 0.5 && Math.abs(dy) < e.h * 0.5) {
          f.vx *= 0.7; f.vy *= 0.7;
          if (e.tick <= 0) {
            g.damage(f, e.dmg, { x: f.x, y: f.y, kbX: 0, kbY: -40, color: e.color, source: e.owner, type: 'trap' });
          }
        }
      } else if (e.type === 'ring') {
        var d = Math.hypot(dx, dy);
        if (d > e.w * 0.5) {
          var nx = dx / (d || 1), ny = dy / (d || 1);
          var over = d - e.w * 0.5;
          f.x -= nx * over;
          f.y -= ny * over;
        }
        if (d > e.w * 0.5 - 10 && e.tick <= 0 && Math.hypot(dx, dy) < e.w * 0.5) {
          g.damage(f, e.dmg, { x: f.x, y: f.y, kbX: 0, kbY: 0, color: e.color, source: e.owner, type: 'trap' });
        }
      } else if (e.type === 'goal') {
        if (Math.abs(dx) < e.w * 0.5 && Math.abs(dy) < e.h * 0.5) {
          f.vx *= 0.6;
        }
      }
    }
    if (e.tick <= 0) e.tick = 0.35;
  };

  Fx.updateRain = function (g, e, dt) {
    e.life -= dt;
    e.timer -= dt;
    if (e.spawned >= e.count) return;
    if (e.timer <= 0) {
      e.timer = e.interval;
      e.spawned++;
      var ang = U.rand(0, U.TAU), rad = U.rand(0, e.r);
      var sx = e.x + Math.cos(ang) * rad;
      var sy = e.y - 260 - U.rand(0, 80);
      Fx.proj(g, e.owner, {
        x: sx, y: sy, vx: U.rand(-60, 60), vy: 900, r: 11,
        dmg: e.dmg, kb: 260, color: e.color, style: e.style, life: 2,
        gravity: 1200, explode: 54, explodeDmg: e.dmg * 0.6
      });
    }
  };

  Fx.updateOrbit = function (g, e, dt) {
    e.life -= dt;
    var o = e.owner;
    if (!o || !o.alive) { e.life = 0; return; }
    e.a += e.speed * dt;
    e.x = o.x + Math.cos(e.a) * e.r;
    e.y = o.y - 12 + Math.sin(e.a) * e.r * 0.7;
    e.tick -= dt;
    var foes = Fx.enemiesOf(g, e.owner);
    for (var i = 0; i < foes.length; i++) {
      var f = foes[i];
      if (e.hitSet.indexOf(f) >= 0) continue;
      var pts = f.hitCircles();
      for (var k = 0; k < pts.length; k++) {
        if (Math.hypot(pts[k].x - e.x, pts[k].y - e.y) < pts[k].r + 12) {
          g.damage(f, e.dmg, { x: e.x, y: e.y, kbX: Math.cos(e.a + 1.57) * e.kb, kbY: Math.sin(e.a + 1.57) * e.kb - 80, color: e.color, source: e.owner, type: 'orbit' });
          e.hitSet.push(f);
          break;
        }
      }
    }
    if (e.hitSet.length && e.tick <= 0) { e.hitSet.length = 0; e.tick = 0.3; }
  };

  /* ============================================================
     render
     ============================================================ */
  Fx.render = function (g, ctx, layer) {
    for (var i = 0; i < g.effects.length; i++) {
      var e = g.effects[i];
      var back = (e.kind === 'zone' || e.kind === 'portal' || e.kind === 'rain' || e.kind === 'trap');
      if (layer === 'back' && !back) continue;
      if (layer === 'front' && back) continue;
      ctx.save();
      switch (e.kind) {
        case 'proj': Fx.drawProj(g, ctx, e); break;
        case 'wave': Fx.drawWave(g, ctx, e); break;
        case 'beam': Fx.drawBeam(g, ctx, e); break;
        case 'zone': Fx.drawZone(g, ctx, e); break;
        case 'summon': Fx.drawSummon(g, ctx, e); break;
        case 'portal': Fx.drawPortal(g, ctx, e); break;
        case 'trap': Fx.drawTrap(g, ctx, e); break;
        case 'rain': Fx.drawRain(g, ctx, e); break;
        case 'orbit': Fx.drawOrbit(g, ctx, e); break;
      }
      ctx.restore();
    }
  };

  Fx.drawProj = function (g, ctx, e) {
    var t = 1 - e.life / e.max;
    ctx.translate(e.x, e.y);
    ctx.shadowColor = e.color;
    ctx.shadowBlur = e.r * 2.2;
    switch (e.style) {
      case 'bullet':
      case 'tracer':
        ctx.rotate(Math.atan2(e.vy, e.vx));
        ctx.fillStyle = e.color;
        U.rr(ctx, -e.r * 3.4, -e.r * 0.55, e.r * 3.4, e.r * 1.1, e.r * 0.5); ctx.fill();
        ctx.fillStyle = '#fff';
        U.circle(ctx, e.r * 0.6, 0, e.r * 0.5); ctx.fill();
        break;
      case 'arrow':
        ctx.rotate(Math.atan2(e.vy, e.vx));
        ctx.strokeStyle = '#e8d8b0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(6, 0); ctx.stroke();
        ctx.fillStyle = '#dfe8f7';
        U.poly(ctx, [[10, 0], [0, -4], [0, 4]]); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-22, -4); ctx.moveTo(-16, 0); ctx.lineTo(-22, 4); ctx.stroke();
        break;
      case 'rocket':
      case 'banana':
        ctx.rotate(Math.atan2(e.vy, e.vx));
        if (e.style === 'banana') {
          ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = e.r * 1.6; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(0, 0, e.r * 1.2, -0.9, 0.9); ctx.stroke();
          ctx.strokeStyle = '#b58a00'; ctx.lineWidth = 1.4; ctx.stroke();
        } else {
          ctx.fillStyle = '#c9d3e2';
          U.poly(ctx, [[e.r * 1.6, 0], [0, -e.r], [-e.r * 1.6, -e.r * 0.6], [-e.r * 1.6, e.r * 0.6], [0, e.r]]); ctx.fill();
          ctx.fillStyle = e.color;
          ctx.beginPath(); ctx.arc(-e.r * 1.6, 0, e.r * 0.55, 0, 6.3); ctx.fill();
          ctx.fillStyle = 'rgba(255,190,90,.8)';
          ctx.beginPath(); ctx.moveTo(-e.r * 1.8, -e.r * 0.5); ctx.lineTo(-e.r * 3.4 - Math.random() * 10, 0); ctx.lineTo(-e.r * 1.8, e.r * 0.5); ctx.fill();
        }
        break;
      case 'shuriken':
        ctx.rotate(e.angle);
        ctx.fillStyle = '#dfe8f7';
        for (var i = 0; i < 4; i++) {
          ctx.save(); ctx.rotate(i * Math.PI / 2);
          U.poly(ctx, [[0, 0], [e.r, -e.r * 0.35], [e.r * 1.3, 0], [e.r * 0.3, e.r * 0.3]]); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#2a3242'; U.circle(ctx, 0, 0, e.r * 0.35); ctx.fill();
        break;
      case 'card':
        ctx.rotate(e.angle + Math.sin(t * 9) * 0.4);
        ctx.fillStyle = '#f4f7ff'; U.rr(ctx, -e.r, -e.r * 1.5, e.r * 2, e.r * 3, 2); ctx.fill();
        ctx.fillStyle = e.color; ctx.font = 'bold ' + (e.r * 1.8) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('♦', 0, 0);
        break;
      case 'note':
        ctx.rotate(Math.sin(t * 6) * 0.3);
        ctx.fillStyle = e.color;
        ctx.beginPath(); ctx.ellipse(0, 0, e.r * 0.9, e.r * 0.65, -0.4, 0, 6.3); ctx.fill();
        ctx.fillRect(e.r * 0.6, -e.r * 2.2, e.r * 0.3, e.r * 2.2);
        ctx.beginPath(); ctx.moveTo(e.r * 0.9, -e.r * 2.2); ctx.quadraticCurveTo(e.r * 2, -e.r * 1.6, e.r * 0.9, -e.r * 1.1); ctx.fill();
        break;
      case 'plasma':
        U.circle(ctx, 0, 0, e.r * 1.5); ctx.fillStyle = U.rgba(e.color, 0.35); ctx.fill();
        U.circle(ctx, 0, 0, e.r); ctx.fillStyle = e.color; ctx.fill();
        U.circle(ctx, 0, 0, e.r * 0.5); ctx.fillStyle = '#fff'; ctx.fill();
        break;
      case 'snowball':
        U.circle(ctx, 0, 0, e.r); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.strokeStyle = '#b7e8ff'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = 'rgba(180,230,255,.6)'; U.circle(ctx, -e.r * 0.3, -e.r * 0.3, e.r * 0.3); ctx.fill();
        break;
      case 'snowman':
        U.circle(ctx, 0, 0, e.r); ctx.fillStyle = '#fff'; ctx.fill();
        U.circle(ctx, 0, -e.r * 1.3, e.r * 0.7); ctx.fillStyle = '#f4fbff'; ctx.fill();
        ctx.fillStyle = '#ff9e2c'; U.poly(ctx, [[0, -e.r * 1.3], [e.r * 1.0, -e.r * 1.2], [0, -e.r * 1.05]]); ctx.fill();
        break;
      case 'ice':
        ctx.rotate(e.angle);
        ctx.fillStyle = 'rgba(180,240,255,.85)';
        U.poly(ctx, [[0, -e.r * 1.6], [e.r, 0], [0, e.r * 1.6], [-e.r, 0]]); ctx.fill();
        ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 1.4; ctx.stroke();
        break;
      case 'meteor':
        U.circle(ctx, 0, 0, e.r); ctx.fillStyle = e.color; ctx.fill();
        ctx.fillStyle = 'rgba(255,220,120,.8)'; U.circle(ctx, -e.r * 0.3, -e.r * 0.3, e.r * 0.5); ctx.fill();
        ctx.strokeStyle = U.rgba(e.color, 0.5); ctx.lineWidth = e.r * 0.8;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(U.rand(-4, 4), -e.r * 2.6); ctx.stroke();
        break;
      case 'fish':
        ctx.rotate(Math.atan2(e.vy, e.vx));
        ctx.fillStyle = '#ff6ec7';
        U.poly(ctx, [[e.r * 1.6, 0], [0, -e.r], [-e.r, -e.r * 0.7], [-e.r, e.r * 0.7], [0, e.r]]); ctx.fill();
        ctx.fillStyle = '#ffd1ea'; U.circle(ctx, e.r * 0.6, -e.r * 0.2, e.r * 0.18); ctx.fill();
        break;
      case 'drill':
        ctx.rotate(Math.atan2(e.vy, e.vx));
        ctx.fillStyle = '#c9a24a';
        U.poly(ctx, [[e.r * 1.8, 0], [0, -e.r], [-e.r, 0], [0, e.r]]); ctx.fill();
        ctx.strokeStyle = '#7a5c1e'; ctx.lineWidth = 1.5; ctx.stroke();
        break;
      case 'glove':
        U.rr(ctx, -e.r * 1.2, -e.r, e.r * 2.4, e.r * 2, e.r * 0.7); ctx.fillStyle = e.color; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.5)'; U.rr(ctx, -e.r * 0.8, -e.r * 0.7, e.r * 1.0, e.r * 0.5, e.r * 0.2); ctx.fill();
        break;
      case 'shovel':
        ctx.rotate(e.angle);
        ctx.fillStyle = '#8b5a2b'; U.rr(ctx, -e.r * 2, -e.r * 0.3, e.r * 2.4, e.r * 0.6, e.r * 0.2); ctx.fill();
        ctx.fillStyle = '#c9d3e2'; U.poly(ctx, [[0, -e.r], [e.r * 1.4, -e.r * 0.7], [e.r * 1.7, 0], [e.r * 1.4, e.r * 0.7], [0, e.r]]); ctx.fill();
        break;
      case 'boulder':
        U.circle(ctx, 0, 0, e.r); ctx.fillStyle = '#7c879a'; ctx.fill();
        ctx.strokeStyle = '#4d5769'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#5b6678'; U.circle(ctx, -e.r * 0.3, -e.r * 0.2, e.r * 0.3); ctx.fill();
        break;
      case 'cursor':
        ctx.fillStyle = '#fff';
        U.poly(ctx, [[0, 0], [0, e.r * 2.2], [e.r * 0.55, e.r * 1.65], [e.r * 1.0, e.r * 2.5], [e.r * 1.45, e.r * 2.3], [e.r * 1.0, e.r * 1.5], [e.r * 1.75, e.r * 1.4]]); ctx.fill();
        ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke();
        break;
      case 'trash':
        ctx.fillStyle = '#5b6678'; U.poly(ctx, [[-e.r, -e.r], [e.r, -e.r], [e.r * 0.8, e.r], [-e.r * 0.8, e.r]]); ctx.fill();
        ctx.strokeStyle = '#39424f'; ctx.lineWidth = 1.4; ctx.stroke();
        break;
      case 'magnet':
        ctx.strokeStyle = '#e8384a'; ctx.lineWidth = e.r * 1.1;
        ctx.beginPath(); ctx.arc(0, 0, e.r, 0.2, Math.PI - 0.2, true); ctx.stroke();
        ctx.strokeStyle = '#dfe8f7'; ctx.lineWidth = e.r * 1.1;
        ctx.beginPath(); ctx.moveTo(-e.r, 0); ctx.lineTo(-e.r, -e.r * 0.4); ctx.moveTo(e.r, 0); ctx.lineTo(e.r, -e.r * 0.4); ctx.stroke();
        break;
      case 'spring':
        ctx.strokeStyle = '#c9d3e2'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (var s = 0; s <= 8; s++) ctx.lineTo(-e.r + s * e.r / 4, (s % 2 ? 1 : -1) * e.r * 0.6);
        ctx.stroke();
        break;
      case 'lightning':
        ctx.fillStyle = '#ffe14d';
        U.poly(ctx, [[0, -e.r * 2], [e.r * 0.8, -e.r * 0.4], [e.r * 0.2, -e.r * 0.4], [e.r * 0.9, e.r * 2], [-e.r * 0.6, 0], [0, 0], [-e.r * 0.8, -e.r * 2]]); ctx.fill();
        break;
      case 'blade':
        ctx.rotate(e.angle);
        ctx.strokeStyle = e.color; ctx.lineWidth = e.r * 1.4;
        ctx.beginPath(); ctx.arc(0, 0, e.r, -0.7, 0.7); ctx.stroke();
        break;
      case 'cloud':
        ctx.fillStyle = 'rgba(70,80,110,.85)';
        U.circle(ctx, -e.r * 0.7, 0, e.r * 0.8); ctx.fill();
        U.circle(ctx, e.r * 0.6, 0, e.r * 0.9); ctx.fill();
        U.circle(ctx, 0, -e.r * 0.3, e.r); ctx.fill();
        break;
      case 'orb':
        ctx.fillStyle = U.rgba(e.color, 0.28); U.circle(ctx, 0, 0, e.r * 1.8); ctx.fill();
        U.circle(ctx, 0, 0, e.r); ctx.fillStyle = e.color; ctx.fill();
        U.circle(ctx, 0, 0, e.r * 0.55); ctx.fillStyle = '#fff'; ctx.fill();
        break;
      default:
        U.circle(ctx, 0, 0, e.r); ctx.fillStyle = e.color; ctx.fill();
        U.circle(ctx, 0, 0, e.r * 0.5); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill();
    }
    U.noGlow(ctx);
  };

  Fx.drawWave = function (g, ctx, e) {
    var a = U.clamp01(e.life / e.max);
    ctx.globalAlpha = a * 0.9;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = e.width * a;
    ctx.shadowColor = e.color; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, U.TAU); ctx.stroke();
    U.noGlow(ctx);
    ctx.strokeStyle = U.rgba('#ffffff', a * 0.6);
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.94, 0, U.TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  };

  Fx.drawBeam = function (g, ctx, e) {
    var a = U.clamp01(e.life / e.max);
    ctx.globalAlpha = a;
    ctx.strokeStyle = e.color; ctx.lineWidth = e.width * 2.4; ctx.globalAlpha = a * 0.28;
    ctx.beginPath(); ctx.moveTo(e.x1, e.y1); ctx.lineTo(e.x2, e.y2); ctx.stroke();
    ctx.globalAlpha = a;
    ctx.lineWidth = e.width; ctx.shadowColor = e.color; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.moveTo(e.x1, e.y1); ctx.lineTo(e.x2, e.y2); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = e.width * 0.4;
    ctx.beginPath(); ctx.moveTo(e.x1, e.y1); ctx.lineTo(e.x2, e.y2); ctx.stroke();
    U.noGlow(ctx);
    ctx.globalAlpha = 1;
  };

  Fx.drawZone = function (g, ctx, e) {
    var a = U.clamp01(e.life / e.max);
    var grd = ctx.createRadialGradient(e.x, e.y, e.r * 0.1, e.x, e.y, e.r);
    var col = e.color;
    grd.addColorStop(0, U.rgba(col, 0.22 * a));
    grd.addColorStop(0.7, U.rgba(col, 0.12 * a));
    grd.addColorStop(1, U.rgba(col, 0));
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, U.TAU); ctx.fill();
    ctx.strokeStyle = U.rgba(col, 0.5 * a);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, U.TAU); ctx.stroke();
    ctx.setLineDash([]);
    if (e.type === 'blackhole') {
      ctx.fillStyle = 'rgba(10,8,20,.75)';
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.45, 0, U.TAU); ctx.fill();
    }
    if (e.type === 'poison') {
      for (var i = 0; i < 4; i++) {
        var ang = (g.time * 1.4 + i * 1.6) % 6.28;
        ctx.fillStyle = U.rgba(col, 0.4 * a);
        U.circle(ctx, e.x + Math.cos(ang) * e.r * 0.5, e.y + Math.sin(ang) * e.r * 0.3, 6 + Math.sin(g.time * 3 + i) * 3);
        ctx.fill();
      }
    }
  };

  Fx.drawSummon = function (g, ctx, e) {
    ctx.translate(e.x, e.y);
    var hpA = U.clamp01(e.hp / e.maxHp);
    if (e.type === 'dragon') {
      ctx.rotate(e.angle);
      ctx.shadowColor = e.color; ctx.shadowBlur = 20;
      ctx.strokeStyle = e.color; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath();
      for (var i = 0; i <= 10; i++) {
        var t = i / 10;
        ctx.lineTo(-t * 70, Math.sin(t * 7 + e.phase) * 16 * t);
      }
      ctx.stroke();
      ctx.strokeStyle = '#eaffff'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (var j = 0; j <= 10; j++) {
        var t2 = j / 10;
        ctx.lineTo(-t2 * 70, Math.sin(t2 * 7 + e.phase) * 16 * t2);
      }
      ctx.stroke();
      ctx.fillStyle = e.color;
      U.poly(ctx, [[8, 0], [-6, -13], [-2, 0], [-6, 13]]); ctx.fill();
      ctx.fillStyle = '#fff'; U.circle(ctx, 2, -4, 3); ctx.fill();
      U.noGlow(ctx);
    } else if (e.type === 'drone') {
      ctx.rotate(Math.sin(e.phase) * 0.1);
      U.rr(ctx, -14, -8, 28, 16, 5); ctx.fillStyle = '#5b6678'; ctx.fill();
      ctx.strokeStyle = e.color; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#c9d3e2'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-18, -8); ctx.lineTo(-10, -8); ctx.moveTo(10, -8); ctx.lineTo(18, -8); ctx.stroke();
      ctx.fillStyle = e.color; U.circle(ctx, 0, 0, 4); ctx.fill();
      U.rr(ctx, -16, 10, 32, 4, 2); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fill();
      U.rr(ctx, -16, 10, 32 * hpA, 4, 2); ctx.fillStyle = e.color; ctx.fill();
    } else if (e.type === 'snowman') {
      U.circle(ctx, 0, 6, 18); ctx.fillStyle = '#f4fbff'; ctx.fill();
      U.circle(ctx, 0, -18, 13); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.fillStyle = '#ff9e2c'; U.poly(ctx, [[0, -18], [16, -15], [0, -12]]); ctx.fill();
      ctx.fillStyle = '#222'; U.circle(ctx, -5, -20, 2); ctx.fill(); U.circle(ctx, 5, -20, 2); ctx.fill();
      ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-28, -8); ctx.moveTo(16, 0); ctx.lineTo(28, -8); ctx.stroke();
    } else {
      U.circle(ctx, 0, 0, e.r); ctx.fillStyle = e.color; ctx.fill();
      U.circle(ctx, 0, 0, e.r * 0.6); ctx.fillStyle = '#fff'; ctx.fill();
    }
  };

  Fx.drawPortal = function (g, ctx, e) {
    var a = U.clamp01(e.life / e.max);
    ctx.globalAlpha = a * 0.9;
    ctx.translate(e.x, e.y);
    ctx.strokeStyle = e.color; ctx.lineWidth = 4;
    ctx.shadowColor = e.color; ctx.shadowBlur = 20;
    ctx.beginPath(); ctx.ellipse(0, 0, e.r * 0.55, e.r, 0, 0, U.TAU); ctx.stroke();
    ctx.globalAlpha = a * 0.3;
    ctx.fillStyle = e.color;
    ctx.beginPath(); ctx.ellipse(0, 0, e.r * 0.5, e.r * 0.94, 0, 0, U.TAU); ctx.fill();
    ctx.globalAlpha = a;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 0, e.r * 0.32, e.r * 0.75, 0, 0, U.TAU); ctx.stroke();
    U.noGlow(ctx);
    ctx.globalAlpha = 1;
  };

  Fx.drawTrap = function (g, ctx, e) {
    var a = U.clamp01(e.life / e.max);
    ctx.globalAlpha = Math.min(1, a * 1.4);
    ctx.strokeStyle = e.color; ctx.fillStyle = U.rgba(e.color, 0.1);
    ctx.lineWidth = 2.4;
    ctx.shadowColor = e.color; ctx.shadowBlur = 14;
    if (e.type === 'cage') {
      var hw = e.w * 0.5, hh = e.h * 0.5;
      U.rr(ctx, e.x - hw, e.y - hh, e.w, e.h, 6); ctx.fill(); ctx.stroke();
      for (var i = 1; i < 5; i++) {
        ctx.beginPath(); ctx.moveTo(e.x - hw + i * e.w / 5, e.y - hh); ctx.lineTo(e.x - hw + i * e.w / 5, e.y + hh); ctx.stroke();
      }
    } else if (e.type === 'bin') {
      var w = e.w * 0.5, h = e.h * 0.5;
      U.poly(ctx, [[e.x - w, e.y - h], [e.x + w, e.y - h], [e.x + w * 0.8, e.y + h], [e.x - w * 0.8, e.y + h]]);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(e.x - w * 1.15, e.y - h); ctx.lineTo(e.x + w * 1.15, e.y - h); ctx.stroke();
    } else if (e.type === 'ring') {
      ctx.ellipse(e.x, e.y, e.w * 0.5, e.w * 0.34, 0, 0, U.TAU); ctx.stroke();
    } else if (e.type === 'goal') {
      ctx.lineWidth = 4;
      ctx.strokeRect(e.x - e.w * 0.5, e.y - e.h * 0.5, e.w, e.h);
      for (var k = 1; k < 4; k++) {
        ctx.beginPath(); ctx.moveTo(e.x - e.w * 0.5 + k * e.w / 4, e.y - e.h * 0.5); ctx.lineTo(e.x - e.w * 0.5 + k * e.w / 4, e.y + e.h * 0.5); ctx.stroke();
      }
    }
    U.noGlow(ctx);
    ctx.globalAlpha = 1;
  };

  Fx.drawRain = function (g, ctx, e) {
    // warning circle before meteors land
    var a = U.clamp01(e.life / e.max);
    ctx.strokeStyle = U.rgba(e.color, 0.35 * a);
    ctx.setLineDash([6, 10]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, U.TAU); ctx.stroke();
    ctx.setLineDash([]);
  };

  Fx.drawOrbit = function (g, ctx, e) {
    ctx.translate(e.x, e.y);
    ctx.shadowColor = e.color; ctx.shadowBlur = 16;
    ctx.strokeStyle = e.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.stroke();
    ctx.fillStyle = e.color; U.circle(ctx, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; U.circle(ctx, 0, 0, 3); ctx.fill();
    U.noGlow(ctx);
  };

  /* ---------------- particles ---------------- */
  Fx.updateParticles = function (g, dt) {
    var ps = g.particles;
    for (var i = ps.length - 1; i >= 0; i--) {
      var p = ps[i];
      p.life -= dt;
      if (p.life <= 0) { ps.splice(i, 1); continue; }
      if (p.vx !== undefined) p.x += p.vx * dt;
      if (p.vy !== undefined) p.y += p.vy * dt;
      if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
      if (p.gravity) p.vy += p.gravity * dt;
    }
  };

  Fx.drawParticles = function (g, ctx) {
    var ps = g.particles;
    var cheap = ps.length > 110;
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i];
      var a = U.clamp01(p.life / p.max);
      ctx.globalAlpha = a;
      if (p.type === 'spark') {
        ctx.fillStyle = p.color;
        if (!cheap) { ctx.shadowColor = p.color; ctx.shadowBlur = 8; }
        U.circle(ctx, p.x, p.y, p.size * a); ctx.fill();
        U.noGlow(ctx);
      } else if (p.type === 'trail') {
        ctx.fillStyle = p.color;
        U.circle(ctx, p.x, p.y, p.size * a); ctx.fill();
      } else if (p.type === 'ring') {
        var t = 1 - a;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.width * a;
        if (!cheap) { ctx.shadowColor = p.color; ctx.shadowBlur = 12; }
        ctx.beginPath(); ctx.arc(p.x, p.y, U.lerp(4, p.maxR, Math.sqrt(t)), 0, U.TAU); ctx.stroke();
        U.noGlow(ctx);
      } else if (p.type === 'text') {
        ctx.fillStyle = p.color;
        ctx.font = '900 ' + p.size + 'px "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 6;
        ctx.fillText(p.text, p.x, p.y);
        U.noGlow(ctx);
      } else if (p.type === 'smoke') {
        ctx.fillStyle = p.color;
        U.circle(ctx, p.x, p.y, p.size * (1.6 - a)); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  };
})();
