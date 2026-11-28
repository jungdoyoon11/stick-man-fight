/* ============================================================
   fighter.js — stickman body, posing, combat, buffs, AI
   ============================================================ */
(function () {
  'use strict';
  var SD = window.SD, U = SD.U;
  var GRAV = 2450;

  var F = (SD.Fighter = function (game, opts) {
    this.game = game;
    this.index = opts.index || 0;
    this.team = opts.team === undefined ? 0 : opts.team;
    this.name = opts.name || ('P' + (this.index + 1));
    this.color = opts.color || '#f4f7ff';
    this.accessory = opts.accessory || 'none';
    this.isCPU = !!opts.isCPU;
    this.aiMode = opts.aiMode || 'duel';
    this.difficulty = opts.difficulty || 'normal';
    this.weaponId = opts.weaponId || 'sword';
    this.weapon2Id = opts.weapon2Id || null;
    this.scaleBase = opts.scaleBase || 1;
    this.zombie = !!opts.zombie;
    this.zombieSize = opts.zombieSize || 1;
    this.input = { jx: 0, jy: 0, mx: 0, ax: 0, ay: 0, mag: 0, shield: false, skill: false, jump: false };
    this.aiInput = { jx: 0, jy: 0, mx: 0, ax: 0, ay: 0, mag: 0, shield: false, skill: false, jump: false };
    this.buffs = [];
    this.particles = [];
    this.hitCd = {};
    this.spawn();
    this.reset(opts.x || 500, opts.y || 600, this.weaponId, this.weapon2Id);
  });

  var proto = F.prototype;

  proto.spawn = function () {
    this.x = 500; this.y = 600;
    this.vx = 0; this.vy = 0;
    this.onGround = false; this.groundPlat = null;
    this.facing = 1; this.aim = -0.3;
    this.hp = 100; this.maxHp = 100;
    this.alive = true;
    this.tilt = 0; this.spin = 0;
    this.walkPhase = 0;
    this.tumble = 0;
    this.stun = 0;
    this.slowT = 0;
    this.invuln = 0;
    this.hitstop = 0;
    this.charge = 0;
    this.charge2 = 0;
    this.fireTimer = 0;
    this.jumpCd = 0;
    this.jumpFuel = 1;
    this.skillFlash = 0;
    this.aimLock = 0;
    this.shielding = false;
    this.trail = [];
    this.swingT = 0;
    this.dmgDealt = 0;
    this.kills = 0;
    this.pose = null;
    this.trailPts = [];
    this.buffs.length = 0;
    this.effects = this.effects || [];
    this.deadTimer = 0;
  };

  proto.reset = function (x, y, weaponId, weapon2Id) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.hp = this.maxHp;
    this.alive = true;
    this.deadTimer = 0;
    this.charge = 0; this.charge2 = 0;
    this.buffs.length = 0;
    this.hitCd = {};
    this.trail = [];
    this.trailPts = [];
    this.tumble = 0; this.stun = 0; this.slowT = 0; this.invuln = 0;
    this.aim = -0.3; this.facing = 1;
    this.weaponId = weaponId || this.weaponId;
    this.weapon2Id = weapon2Id || null;
    this.weapon = this.weaponId === 'unarmed' ? SD.Weapons.unarmed : (SD.Weapons.byId[this.weaponId] || SD.Weapons.list[0]);
    this.weapon2 = this.weapon2Id ? (SD.Weapons.byId[this.weapon2Id] || null) : null;
    this.skillPick = 0;
    this.computePose(0);
  };

  proto.addBuff = function (o) {
    if (!o || !o.kind) return;
    var life = o.life === undefined ? 1 : o.life;
    var b = {
      kind: o.kind, life: life, max: o.max || life,
      dirX: o.dirX, dirY: o.dirY, speed: o.speed || 0,
      contactDmg: o.contactDmg || 0, color: o.color || '#fff',
      t: 0, tick: 0, onEnd: o.onEnd || null
    };
    for (var k in o) if (k !== 'kind' && k !== 'life' && !(k in b)) b[k] = o[k];
    if (o.kind === 'dash' && b.dirX === undefined) {
      b.dirX = Math.cos(this.aim); b.dirY = Math.sin(this.aim);
    }
    // refresh same kind
    for (var i = 0; i < this.buffs.length; i++) {
      if (this.buffs[i].kind === o.kind) { this.buffs.splice(i, 1); break; }
    }
    this.buffs.push(b);
    return b;
  };

  proto.getBuff = function (kind) {
    for (var i = 0; i < this.buffs.length; i++) if (this.buffs[i].kind === kind) return this.buffs[i];
    return null;
  };
  proto.hasBuff = function (kind) { return !!this.getBuff(kind); };

  proto.uiScale = function () {
    var s = this.scaleBase * this.zombieSize;
    var g = this.getBuff('giant');
    if (g) s *= (g.scale || 1.4);
    var sh = this.getBuff('shrink');
    if (sh) s *= (sh.scale || 0.65);
    return s;
  };

  proto.weaponReach = function () {
    var w = this.weapon;
    if (!w) return 0;
    var ext = this.getBuff('extend');
    var s = this.uiScale();
    if (this.game && this.game.settings && this.game.settings.giantWeapon) s *= 1.55;
    return w.reach * s * (ext ? (ext.factor || 2) : 1);
  };

  /* ------------------------------------------------------------
     input
     ------------------------------------------------------------ */
  proto.setInput = function (inp) {
    var i = this.input;
    i.jx = inp.jx || 0;
    i.jy = inp.jy || 0;
    i.mx = inp.mx === undefined ? i.jx : inp.mx;
    i.ax = inp.ax === undefined ? i.jx : inp.ax;
    i.ay = inp.ay === undefined ? i.jy : inp.ay;
    i.mag = inp.mag === undefined ? Math.hypot(i.jx, i.jy) : inp.mag;
    i.shield = !!inp.shield;
    i.skill = !!inp.skill;
    i.jump = !!inp.jump;
    i.jumpHold = !!inp.jumpHold;
  };

  /* ------------------------------------------------------------
     update
     ------------------------------------------------------------ */
  proto.update = function (dt) {
    if (!this.alive) { this.deadTimer += dt; return; }
    var g = this.game, st = g.settings;

    // timers
    this.hitstop = Math.max(0, this.hitstop - dt);
    this.stun = Math.max(0, this.stun - dt);
    this.slowT = Math.max(0, this.slowT - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.aimLock = Math.max(0, this.aimLock - dt);
    this.fireTimer -= dt;
    this.jumpCd = Math.max(0, this.jumpCd - dt);
    this.skillFlash = Math.max(0, this.skillFlash - dt);
    for (var k in this.hitCd) { if (this.hitCd[k] > 0) this.hitCd[k] -= dt; }

    if (this.isCPU) this.think(dt);
    var inp = this.input;
    if (inp.skill) {
      inp.skill = false;
      if (this.canSkill()) this.useSkill();
    }

    // stun skips control
    var controlled = this.stun <= 0;

    // aim
    if (controlled && this.aimLock <= 0) {
      var mag = Math.hypot(inp.ax, inp.ay);
      if (mag > 0.2) {
        var na = Math.atan2(inp.ay, inp.ax);
        this.aim = U.angLerp(this.aim, na, 1 - Math.exp(-22 * dt));
      }
      // keep aim finite
      if (!isFinite(this.aim)) this.aim = 0;
    }
    this.facing = Math.cos(this.aim) >= 0 ? 1 : -1;

    // shield
    var wantsShield = controlled && inp.shield && st.energyShield !== false && !this.hasBuff('dash');
    if (wantsShield !== this.shielding) {
      this.shielding = wantsShield;
      if (wantsShield) SD.Audio.play('shield', true);
    }

    // movement
    var spd = 340;
    var bSpeed = this.getBuff('speed');
    if (bSpeed) spd *= bSpeed.factor || 1.3;
    if (this.slowT > 0) spd *= 0.45;
    var slowB = this.getBuff('slow');
    if (slowB) spd *= 0.45;
    if (this.shielding) spd *= 0.45;
    if (this.zombie) spd = 150 + 40 * (this.zombieSize - 1);
    if (this.stun > 0) spd = 0;

    var dash = this.getBuff('dash');
    var drill = this.getBuff('drill');
    var dive = this.getBuff('dive');
    var fly = this.getBuff('fly');
    var glide = this.getBuff('glide');

    if (dash) {
      this.vx = dash.dirX * dash.speed;
      this.vy = dash.dirY * dash.speed;
      this.onGround = false;
      this.facing = dash.dirX >= 0 ? 1 : -1;
      this.aim = Math.atan2(dash.dirY, dash.dirX);
      if (dash.invuln) this.invuln = Math.max(this.invuln, 0.06);
    } else if (drill) {
      this.vx = Math.cos(this.aim) * drill.speed;
      this.vy = Math.sin(this.aim) * drill.speed;
    } else if (dive) {
      this.vx = U.damp(this.vx, inp.mx * spd, 4, dt);
      this.vy += GRAV * 0.8 * dt;
    } else {
      var gsc = st.gravity === 'off' ? 0 : (st.gravity === 'random' ? (g.gravityScale === undefined ? 1 : g.gravityScale) : 1);
      if (glide) {
        this.vy = U.damp(this.vy, 165, 5, dt);
        this.onGround = false;
        this.vx = U.damp(this.vx, inp.mx * (spd * 1.15), 5, dt);
      } else if (fly) {
        this.vy = U.damp(this.vy, -120 + inp.jy * 260, 4, dt);
        this.vx = U.damp(this.vx, inp.mx * (spd * 1.35), 5, dt);
      } else {
        if (gsc > 0) this.vy += GRAV * gsc * dt;
        else this.vy = U.damp(this.vy, inp.jy * 330, 6, dt);
        // jump
        if (controlled && (inp.jump || inp.jy < -0.62)) {
          if (this.onGround && this.jumpCd <= 0) {
            this.vy = -760 * (st.superJump ? 1.45 : 1) * (this.zombie ? 0.6 : 1);
            this.onGround = false;
            this.jumpCd = 0.12;
            SD.Audio.play('jump');
          } else if (!this.onGround && this.jumpFuel > 0 && !this.zombie) {
            this.vy -= 2050 * dt;
            this.jumpFuel -= dt * 0.85;
            if (Math.random() < 0.2) {
              g.particles.push({
                type: 'spark', x: this.x + U.rand(-6, 6), y: this.y + 30,
                vx: U.rand(-40, 40), vy: U.rand(30, 90), life: 0.3, max: 0.3,
                size: 2, color: this.color, drag: 2
              });
            }
          }
        }
        this.vx = U.damp(this.vx, inp.mx * spd, this.onGround ? 16 : 6.5, dt);
      }
    }

    // gravity off -> soft cap
    this.vx = U.clamp(this.vx, -2600, 2600);
    this.vy = U.clamp(this.vy, -3000, 3000);

    // integrate
    var body = this._body || (this._body = { x: this.x, y: this.y, vx: this.vx, vy: this.vy, r: 10, onGround: false });
    body.x = this.x; body.y = this.y; body.vx = this.vx; body.vy = this.vy;
    body.groundPlat = this.groundPlat;
    var wasGround = this.onGround;
    SD.Physics.moveBody(body, g.world.platforms.slice().concat(g.world.tempPlatforms), dt, {
      gravity: 0, bounds: g.world.bounds, bounce: 0
    });
    this.x = body.x; this.y = body.y; this.vx = body.vx; this.vy = body.vy;
    this.onGround = body.onGround;
    this.groundPlat = body.groundPlat;

    if (this.onGround) {
      this.jumpFuel = 1;
      if (!wasGround && this.vy > 200) {
        SD.Audio.play('land');
        g.particles.push({
          type: 'ring', x: this.x, y: this.y + 44, r: 2, maxR: 26, life: 0.25, max: 0.25,
          color: 'rgba(255,255,255,.3)', width: 2
        });
      }
    }

    // world bounds / fall
    if (this.x < -160 || this.x > 1760 || this.y > 1500) {
      if (this.y > g.world.killY || this.x < -150 || this.x > 1750) g.onFall(this);
    }
    if (this.y > g.world.killY) g.onFall(this);

    // buffs
    this.updateBuffs(dt);
    this.updateScale(dt);

    // attacks
    this.updateAttack(dt);

    // charge
    var rate = 1 / (this.weapon && this.weapon.skills.length ? this.weapon.cooldown : 999);
    if (this.charge < 1) this.charge = Math.min(1, this.charge + rate * dt * (this.zombie ? 1.4 : 1));
    if (this.weapon2) {
      var rate2 = 1 / (this.weapon2.cooldown || 3);
      if (this.charge2 < 1) this.charge2 = Math.min(1, this.charge2 + rate2 * dt);
    }
    if (this.charge >= 1 && this._chargeNotified !== 1) {
      this._chargeNotified = 1;
      SD.Audio.play('charge');
    }
    if (this.charge < 1) this._chargeNotified = 0;

    // tilt / ragdoll
    var leanTarget = U.clamp(this.vx * 0.00035, -0.35, 0.35) * this.facing;
    if (this.shielding) leanTarget *= 0.4;
    if (this.tumble > 0) {
      this.tumble -= dt;
      this.tilt += this.spin * dt;
      this.spin *= 1 - 2.2 * dt;
    } else {
      this.tilt = U.damp(this.tilt, leanTarget, 8, dt);
      this.spin = 0;
    }
    this.walkPhase += (Math.min(Math.abs(this.vx), 500) * 0.05 + (this.onGround ? 2.4 : 0)) * dt;

    // swing trail — only while actively swinging
    this.swingT += dt;
    var wdef = this.weapon;
    var swinging = wdef && !wdef.ranged && (
      (this.input.mag > 0.3 && !this.shielding && this.stun <= 0) ||
      this.hasBuff('spin') || this.hasBuff('dash')
    );
    if (swinging) {
      var tip = this.weaponTip();
      if (this.trailPts.length === 0 || U.dist(tip.x, tip.y, this.trailPts[this.trailPts.length - 1].x, this.trailPts[this.trailPts.length - 1].y) > 5) {
        this.trailPts.push({ x: tip.x, y: tip.y, t: g.time });
      }
    }
    while (this.trailPts.length > 9) this.trailPts.shift();
    for (var i2 = this.trailPts.length - 1; i2 >= 0; i2--) {
      if (g.time - this.trailPts[i2].t > 0.12) this.trailPts.splice(i2, 1);
    }

    this.computePose(dt);

    // clamp all numerics
    if (!isFinite(this.x)) this.x = 800;
    if (!isFinite(this.y)) this.y = 600;
    if (!isFinite(this.vx)) this.vx = 0;
    if (!isFinite(this.vy)) this.vy = 0;
    if (!isFinite(this.aim)) this.aim = 0;
    if (!isFinite(this.tilt)) this.tilt = 0;
  };

  proto.updateBuffs = function (dt) {
    var g = this.game;
    for (var i = this.buffs.length - 1; i >= 0; i--) {
      var b = this.buffs[i];
      b.life -= dt;
      b.t += dt;
      if (b.kind === 'dash') {
        // contact damage
        if (b.contactDmg) {
          var foes = Fx_enemies(this, g);
          for (var k = 0; k < foes.length; k++) {
            var t = foes[k];
            var d = Math.hypot(t.x - this.x, t.y - this.y);
            if (d < 42 * (this.uiScale() + t.uiScale()) * 0.5 + 14 && !this.hitCd['dash' + t.index]) {
              g.damage(t, b.contactDmg, {
                x: t.x, y: t.y - 10,
                kbX: Math.cos(this.aim) * b.contactKb, kbY: Math.sin(this.aim) * b.contactKb - 80,
                color: b.color, source: this, type: 'dash'
              });
              this.hitCd['dash' + t.index] = 0.4;
            }
          }
        }
        if (b.trail && Math.random() < 0.6) {
          g.particles.push({
            type: 'trail', x: this.x + U.rand(-8, 8), y: this.y + U.rand(-30, 20),
            vx: 0, vy: 0, life: 0.25, max: 0.25, size: 3 + U.rand(0, 4), color: b.trail
          });
        }
      } else if (b.kind === 'rush' || b.kind === 'flame' || b.kind === 'sonic') {
        b.tick -= dt;
        if (b.tick <= 0) {
          b.tick = b.rate || 0.08;
          var tip2 = this.weaponTip();
          if (b.kind === 'flame') {
            var fx = tip2.x, fy = tip2.y;
            Fx_proj(g, this, {
              x: fx, y: fy, ang: this.aim + U.rand(-0.25, 0.25), speed: U.rand(500, 800),
              r: 7, dmg: b.dmg, kb: b.kb, style: 'orb', color: b.color, life: 0.4, trail: true
            });
          } else if (b.kind === 'sonic') {
            Fx_wave(g, this, {
              x: tip2.x, y: tip2.y, r: 70, life: 0.3, dmg: b.dmg, kb: b.kb, color: b.color, width: 4
            });
          } else {
            Fx_blast(g, this, {
              x: tip2.x, y: tip2.y, r: b.range || 80, dmg: b.dmg, kb: b.kb,
              color: b.color, life: 0.2, width: 2, sparks: 4
            });
          }
        }
      } else if (b.kind === 'barrage') {
        b.tick -= dt;
        if (b.tick <= 0) {
          b.tick = b.rate || 0.05;
          var h = this.handPos();
          Fx_proj(g, this, {
            x: h.x + Math.cos(this.aim) * 20, y: h.y + Math.sin(this.aim) * 20,
            ang: this.aim + U.rand(-0.05, 0.05), speed: 1900, r: 4, dmg: b.dmg, kb: b.kb,
            style: 'plasma', color: b.color, life: 0.9
          });
          if (b.both) {
            Fx_proj(g, this, {
              x: h.x + Math.cos(this.aim + Math.PI) * 20, y: h.y + Math.sin(this.aim + Math.PI) * 20,
              ang: this.aim + Math.PI, speed: 1600, r: 4, dmg: b.dmg, kb: b.kb,
              style: 'plasma', color: b.color, life: 0.8
            });
          }
          this.vx -= Math.cos(this.aim) * (b.recoil || 0) * dt * 60;
          this.vy -= Math.sin(this.aim) * (b.recoil || 0) * dt * 60;
          SD.Audio.play('shoot', 'laser');
        }
      } else if (b.kind === 'reflect' || b.kind === 'parry') {
        var es = g.effects;
        for (var e = 0; e < es.length; e++) {
          var pr = es[e];
          if (pr.kind !== 'proj') continue;
          if (pr.team === this.team) continue;
          var dd = Math.hypot(pr.x - this.x, pr.y - (this.y - 20));
          if (dd < 76) {
            pr.vx = -pr.vx * 1.4; pr.vy = -pr.vy * 1.4;
            pr.team = this.team; pr.owner = this; pr.color = '#ffd166';
            pr.hitSet.length = 0;
            if (b.kind === 'parry') {
              this.addBuff({ kind: 'invuln', life: 0.2, max: 0.2 });
            }
            Fx_spark(g, pr.x, pr.y, 6, '#ffd166', 260);
          }
        }
      } else if (b.kind === 'spin') {
        // damage ring around body
        b.tick -= dt;
        if (b.tick <= 0 && b.dmg) {
          b.tick = b.tickReset || b.tickReset || 0.16;
          var fs = Fx_enemies(this, g);
          for (var z = 0; z < fs.length; z++) {
            var tf = fs[z];
            var dist = Math.hypot(tf.x - this.x, tf.y - 10 - this.y);
            if (dist < (b.radius || 80) + 16) {
              g.damage(tf, b.dmg, {
                x: this.x, y: this.y - 10,
                kbX: (tf.x - this.x) * 2.2, kbY: (tf.y - this.y) * 2.2 - 120,
                color: b.color, source: this, type: 'spin', stun: b.stun || 0
              });
            }
          }
        }
      }
      if (b.life <= 0) {
        if (b.onEnd) { try { b.onEnd(); } catch (err) { } }
        this.buffs.splice(i, 1);
      }
    }
  };

  proto.updateScale = function (dt) {
    var s = this.uiScale();
    if (!this._scale) this._scale = s;
    this._scale = U.damp(this._scale, s, 10, dt);
  };

  /* ------------------------------------------------------------
     attacks
     ------------------------------------------------------------ */
  proto.updateAttack = function (dt) {
    if (this.stun > 0) return;
    var w = this.weapon;
    if (!w) return;
    var engaged = this.input.mag > 0.22 || this.isCPU || this.getBuff('rush');
    if (this.shielding) engaged = false;

    if (w.ranged && w.fire) {
      if (engaged && this.fireTimer <= 0) {
        this.firePrimary(w, w.fire);
        this.fireTimer = w.rate * (this.getBuff('rapid') ? 0.5 : 1);
      }
    } else {
      this.meleeCheck(w, dt);
    }
    if (this.weapon2) {
      var w2 = this.weapon2;
      if (w2.ranged && w2.fire) {
        if (engaged && this.fireTimer <= 0) {
          this.firePrimary(w2, w2.fire);
          this.fireTimer = Math.max(w2.rate, 0.18);
        }
      }
    }
  };

  proto.firePrimary = function (w, fire) {
    var g = this.game;
    var tip = this.weaponTip();
    var ang = this.aim;
    var count = fire.count || 1;
    for (var i = 0; i < count; i++) {
      var a = ang + (count > 1 ? (i - (count - 1) / 2) * (fire.spread || 0.1) : 0);
      SD.Fx.proj(g, this, {
        x: tip.x, y: tip.y, ang: a,
        speed: fire.speed || 1500, r: fire.r || 4, dmg: fire.dmg || w.dmg,
        kb: fire.kb || w.kb, style: fire.style || 'bullet',
        color: fire.color || (w.skills[0] ? w.skills[0].color : '#ffd166'),
        life: fire.life || 1.5, gravity: fire.gravity || 0,
        pierce: fire.pierce || 0, bounce: fire.bounce || 0,
        explode: fire.explode || 0, explodeDmg: fire.explodeDmg || 0,
        homing: fire.homing || 0, spin: fire.spin, grow: fire.grow || 0,
        trail: fire.trail !== false
      });
    }
    SD.Audio.play('shoot', fire.style === 'rocket' ? 'rocket' : (fire.style === 'arrow' ? 'bow' : 'gun'));
    this.charge = Math.min(1, this.charge + 0.02);
  };

  proto.meleeCheck = function (w, dt) {
    var g = this.game;
    var engaged = this.input.mag > 0.22 || this.isCPU;
    if (!engaged && !this.getBuff('spin')) return;
    var hand = this.weaponBase();
    var tip = this.weaponTip();
    var reach = this.weaponReach();
    var radius = Math.max(4, reach * 0.075);
    var foes = Fx_enemies(this, g);
    if (!foes.length) return;

    for (var i = 0; i < foes.length; i++) {
      var t = foes[i];
      if (!t.alive) continue;
      var key = 'm' + t.index;
      if (this.hitCd[key] > 0) continue;
      var circles = t.hitCircles();
      var hit = false, hx = 0, hy = 0;
      for (var k = 0; k < circles.length; k++) {
        var c = circles[k];
        var q = U.pointSeg(c.x, c.y, hand.x, hand.y, tip.x, tip.y);
        if (q.d < c.r + radius) {
          hit = true; hx = q.x; hy = q.y;
          break;
        }
      }
      if (hit) {
        var dmg = w.dmg * (0.8 + Math.random() * 0.4);
        var kb = w.kb;
        var dx = t.x - this.x, dy = (t.y - 10) - this.y;
        var dl = Math.hypot(dx, dy) || 1;
        var dirX = Math.cos(this.aim) * 0.75 + (dx / dl) * 0.25;
        var dirY = Math.sin(this.aim) * 0.75 + (dy / dl) * 0.25;
        g.damage(t, dmg, {
          x: hx, y: hy, kbX: dirX * kb, kbY: dirY * kb - 70,
          color: w.skills[0] ? w.skills[0].color : '#fff', source: this, type: 'melee'
        });
        this.hitCd[key] = Math.max(0.16, w.rate);
        this.charge = Math.min(1, this.charge + 0.055);
        SD.Audio.play('swing', 0.2);
      }
    }
  };

  /* ------------------------------------------------------------
     skill
     ------------------------------------------------------------ */
  proto.canSkill = function () {
    if (!this.alive || this.stun > 0) return false;
    var a = this.weapon && this.weapon.skills.length > 0 && this.charge >= 1;
    var b = this.weapon2 && this.weapon2.skills && this.weapon2.skills.length > 0 && this.charge2 >= 1;
    return !!(a || b);
  };

  proto.useSkill = function () {
    if (!this.canSkill()) return false;
    var w = this.weapon;
    var useSecond = false;
    if (!(w && this.charge >= 1 && w.skills.length)) { w = this.weapon2; useSecond = true; }
    if (!w || !w.skills.length) return false;
    var sk = w.skills.length === 1 ? w.skills[0] : U.pick(w.skills);
    var fn = SD.Skills[sk.id];
    if (!fn) return false;
    if (useSecond) { this.charge2 = 0; } else { this.charge = 0; }
    this._chargeNotified = 0;
    this.skillFlash = 0.4;
    this.skillLast = sk;
    try {
      fn(this, this.game, this.aim);
    } catch (err) {
      if (window.console) console.warn('skill error', sk.id, err);
    }
    this.game.onSkillUsed(this, sk);
    return true;
  };

  /* ------------------------------------------------------------
     pose / hit geometry
     ------------------------------------------------------------ */
  proto.computePose = function (dt) {
    var tilt = this.tilt, s = this._scale || this.uiScale();
    var hip = { x: this.x, y: this.y };
    function off(x, y) { var r = U.rotate(x * s, y * s, tilt); return { x: hip.x + r.x, y: hip.y + r.y }; }
    var chest = off(0, -26);
    var neck = off(0, -35);
    var head = off(0, -49);
    var sh = off(-4 * this.facing, -31);
    var sh2 = off(4 * this.facing, -31);

    var mag = Math.hypot(this.input.ax, this.input.ay);
    var armA = this.aim;
    // idle weapon droop when not aiming
    if (mag < 0.2 && !this.isCPU) armA = this.aim + 0.25;
    var armLen = 34 * s;
    var handT = { x: sh.x + Math.cos(armA) * armLen, y: sh.y + Math.sin(armA) * armLen };
    if (this.getBuff('dash')) {
      handT.x = sh.x + Math.cos(this.aim) * armLen * 1.15;
      handT.y = sh.y + Math.sin(this.aim) * armLen * 1.15;
    }
    var elbow = ik(sh, handT, 20 * s, 20 * s, this.facing > 0 ? 1 : -1);
    var hand = { x: handT.x, y: handT.y };

    // off hand
    var ohA = tilt + (this.aim * 0.25) + Math.PI * 0.62 * this.facing + Math.sin(this.walkPhase) * 0.25;
    var ohT = { x: sh2.x + Math.cos(ohA) * 30 * s, y: sh2.y + Math.sin(ohA) * 30 * s };
    var elbow2 = ik(sh2, ohT, 20 * s, 20 * s, this.facing > 0 ? 1 : -1);

    // legs
    var ground = this.onGround;
    var stride = Math.sin(this.walkPhase) * 13 * s;
    var lift = Math.max(0, Math.sin(this.walkPhase)) * 9 * s;
    var lift2 = Math.max(0, Math.sin(this.walkPhase + Math.PI)) * 9 * s;
    var fR = { x: hip.x + stride * this.facing + (this.facing * 3), y: hip.y + (46 * s) - (ground ? lift : 4 * s) };
    var fL = { x: hip.x - stride * this.facing - (this.facing * 3), y: hip.y + (46 * s) - (ground ? lift2 : 4 * s) };
    if (!ground) {
      fR = { x: hip.x + 12 * s + this.vx * 0.012, y: hip.y + 42 * s - Math.min(10, this.vy * 0.01) };
      fL = { x: hip.x - 12 * s + this.vx * 0.012, y: hip.y + 44 * s + Math.min(10, Math.abs(this.vy) * 0.008) };
    }
    var kneeBend = -this.facing;
    var kneeR = ik(hip, fR, 23 * s, 23 * s, kneeBend);
    var kneeL = ik(hip, fL, 23 * s, 23 * s, kneeBend);

    this.pose = {
      hip: hip, chest: chest, neck: neck, head: head,
      sh: sh, sh2: sh2, elbow: elbow, elbow2: elbow2,
      hand: hand, offHand: ohT,
      footR: fR, footL: fL, kneeR: kneeR, kneeL: kneeL,
      scale: s
    };
  };

  function ik(root, target, l1, l2, bend) {
    var dx = target.x - root.x, dy = target.y - root.y;
    var d = Math.hypot(dx, dy);
    if (d < 0.001) d = 0.001;
    var maxD = l1 + l2 - 0.5;
    var dc = Math.min(d, maxD);
    var a = Math.atan2(dy, dx);
    var cosA = (l1 * l1 + dc * dc - l2 * l2) / (2 * l1 * dc);
    cosA = U.clamp(cosA, -1, 1);
    var ang = a + bend * Math.acos(cosA);
    return { x: root.x + Math.cos(ang) * l1, y: root.y + Math.sin(ang) * l1, end: { x: root.x + Math.cos(a) * dc, y: root.y + Math.sin(a) * dc } };
  }

  proto.weaponBase = function () {
    if (!this.pose) this.computePose(0);
    var w = this.weapon;
    if (w && w.hold === 'feet') return this.pose.footR;
    return this.pose.hand;
  };

  proto.handPos = function () {
    if (!this.pose) this.computePose(0);
    return this.pose.hand;
  };
  proto.weaponTip = function () {
    if (!this.pose) this.computePose(0);
    var w = this.weapon;
    var s = this.pose.scale || 1;
    if (w && w.hold === 'feet') {
      var f = this.pose.footR;
      var reach = this.weaponReach();
      return { x: f.x + Math.cos(this.aim) * reach * 0.7, y: f.y + Math.sin(this.aim) * reach * 0.7 };
    }
    var h = this.pose.hand;
    var r = this.weaponReach();
    return { x: h.x + Math.cos(this.aim) * r, y: h.y + Math.sin(this.aim) * r };
  };

  proto.hitCircles = function () {
    var p = this.pose || (this.computePose(0), this.pose);
    var s = p.scale || 1;
    return [
      { x: p.head.x, y: p.head.y, r: 12 * s },
      { x: p.chest.x, y: p.chest.y, r: 11 * s },
      { x: p.hip.x, y: p.hip.y, r: 11 * s },
      { x: p.hand.x, y: p.hand.y, r: 7 * s },
      { x: p.footR.x, y: p.footR.y, r: 8 * s },
      { x: p.footL.x, y: p.footL.y, r: 8 * s }
    ];
  };

  /* ------------------------------------------------------------
     damage
     ------------------------------------------------------------ */
  proto.takeHit = function (dmg, o) {
    o = o || {};
    if (!this.alive) return 0;
    if (this.invuln > 0 && o.type !== 'hazard') return 0;
    var d = dmg;
    if (this.shielding && o.type !== 'hazard') {
      var incoming = Math.atan2((o.y || this.y) - this.y, (o.x || this.x) - this.x);
      var diff = Math.abs(U.angDiff(this.aim, incoming));
      if (diff < 1.5) {
        d *= 0.16;
        o.kbX = (o.kbX || 0) * 0.15; o.kbY = (o.kbY || 0) * 0.15;
        SD.Audio.play('clash');
        this.game.particles.push({ type: 'ring', x: this.x + Math.cos(this.aim) * 26, y: this.y - 20 + Math.sin(this.aim) * 26, r: 4, maxR: 34, life: 0.28, max: 0.28, color: '#7fe0ff', width: 3 });
      }
    }
    var guard = this.getBuff('guard');
    if (guard) d *= (1 - (guard.reduce || 0.5));
    var bubble = this.getBuff('bubble');
    if (bubble && bubble.hp > 0) {
      var absorbed = Math.min(bubble.hp, d);
      bubble.hp -= absorbed; d -= absorbed;
      if (bubble.hp <= 0) { this.buffs.splice(this.buffs.indexOf(bubble), 1); }
      this.game.particles.push({ type: 'ring', x: this.x, y: this.y - 20, r: 20, maxR: 60, life: 0.3, max: 0.3, color: bubble.color, width: 3 });
    }
    if (this.zombie) d *= 0.9;
    if (d <= 0) return 0;

    this.hp = Math.max(0, this.hp - d);
    this.dmgTaken = (this.dmgTaken || 0) + d;
    if (o.source && o.source !== this) o.source.dmgDealt = (o.source.dmgDealt || 0) + d;

    this.vx += (o.kbX || 0) * (this.zombie ? 0.5 : 1);
    this.vy += (o.kbY || 0) * (this.zombie ? 0.5 : 1);
    if (o.stun) this.stun = Math.max(this.stun, o.stun);
    if (d > 7 && !this.zombie) {
      this.tumble = Math.max(this.tumble, Math.min(0.55, d * 0.03));
      this.spin = (Math.random() < 0.5 ? -1 : 1) * Math.min(14, d * 0.9);
      this.jumpFuel = Math.min(1, this.jumpFuel + 0.15);
    }
    this.hitstop = Math.max(this.hitstop, Math.min(0.05, d * 0.003));

    this.game.onDamage(this, d, o);
    if (this.hp <= 0) {
      this.alive = false;
      this.deadTimer = 0;
      this.game.onKO(this, o);
    }
    return d;
  };

  /* ------------------------------------------------------------
     CPU
     ------------------------------------------------------------ */
  proto.think = function (dt) {
    var g = this.game;
    var inp = this.aiInput;
    inp.skill = false; inp.jump = false; inp.shield = false;
    var t = this.target;
    if (!t || !t.alive) {
      t = g.nearestEnemy(this);
      this.target = t;
    }
    if (!t) {
      // survival: chase nearest living player
      var ps = g.players.filter(function (p) { return p.alive; });
      t = ps[0] || null;
    }
    if (!t) { this.setInput({ mag: 0 }); return; }

    var d = Math.hypot(t.x - this.x, t.y - this.y);
    var diff = this.difficulty;
    var errAmt = diff === 'hard' ? 0.03 : diff === 'easy' ? 0.16 : 0.075;
    var react = diff === 'hard' ? 0.05 : diff === 'easy' ? 0.24 : 0.12;

    this.aiTimer = (this.aiTimer || 0) - dt;
    if (this.aiTimer <= 0) {
      this.aiTimer = react;
      var lead = d / (this.weapon && this.weapon.ranged ? 1700 : 2400);
      var tx = t.x + (t.vx || 0) * lead * 0.7;
      var ty = t.y - 16 + (t.vy || 0) * lead * 0.45;
      var aim = Math.atan2(ty - (this.y - 26), tx - this.x);
      aim += U.rand(-errAmt, errAmt);
      this.aiAimX = Math.cos(aim);
      this.aiAimY = Math.sin(aim);
      // preferred range
      var w = this.weapon || { cat: 'melee' };
      var pref = this.zombie ? 34 : (w.ranged ? 300 : (w.cat === 'hybrid' ? 175 : 78));
      if (this.zombie) pref = 40;
      var toward = t.x > this.x ? 1 : -1;
      var move = 0;
      if (d > pref + 40) move = toward;
      else if (d < pref - 50) move = -toward * 0.9;
      else move = Math.sin(g.time * 1.7 + this.index) * 0.5;
      // don't walk off ledges when low ground
      if (this.onGround && move !== 0) {
        var aheadX = this.x + move * 34;
        var foot = { x: aheadX, y: this.y + 46 };
        var support = false;
        var plats = g.world.platforms.concat(g.world.tempPlatforms);
        for (var i = 0; i < plats.length; i++) {
          if (SD.Physics.circleRect(foot.x, foot.y, 8, plats[i])) { support = true; break; }
        }
        if (!support && Math.abs(this.vx) < 100) move = 0;
      }
      this.aiMove = move;
      this.aiShieldWish = (diff === 'hard' ? 0.5 : diff === 'normal' ? 0.35 : 0.15) * (d < 150 ? 1 : 0.2);
      this.aiShieldOn = Math.random() < this.aiShieldWish * 0.5;
      this.aiSkillWish = this.charge >= 1 && d < 420 && Math.random() < (diff === 'hard' ? 0.9 : 0.6);
      if (g.time - (this.aiJumpTime || 0) > 1.2) {
        if ((t.y < this.y - 70 && Math.random() < 0.5) || (this.onGround && Math.random() < 0.04)) {
          this.aiJump = true;
          this.aiJumpTime = g.time;
        }
      }
    }

    inp.ax = this.aiAimX || 0; inp.ay = this.aiAimY || 0;
    inp.mag = 1;
    inp.mx = this.aiMove || 0;
    inp.jx = inp.mx;
    inp.jy = inp.ay;
    inp.shield = !!this.aiShieldOn;
    inp.skill = !!this.aiSkillWish;
    inp.jump = !!this.aiJump;
    if (inp.jump) this.aiJump = false;
    if (inp.skill) this.aiSkillWish = false;
    // zombies keep swinging
    this.setInput(inp);
    if (this.zombie) {
      this.input.ax = this.aiAimX || 0;
      this.input.ay = this.aiAimY || 0;
      this.input.mag = 1;
      this.input.mx = this.aiMove || 0;
    }
  };

  /* ------------------------------------------------------------
     rendering
     ------------------------------------------------------------ */
  proto.render = function (ctx, g) {
    var p = this.pose || (this.computePose(0), this.pose);
    var s = p.scale || 1;
    var col = this.color;
    var dark = U.shade(col, -55);
    var glow = this.skillFlash > 0 ? (this.skillLast ? this.skillLast.color : '#fff') : null;

    // shadow
    if (this.y < 1400) {
      var groundY = this.groundShadowY ? this.groundShadowY : this.y + 46;
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(this.x, groundY, 26 * s, 7 * s, 0, 0, U.TAU);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (this.invuln > 0 && Math.floor(g.time * 20) % 2 === 0) ctx.globalAlpha = 0.55;

    // glow
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 22;
    }

    // legs (behind)
    drawLimb(ctx, p.hip, p.kneeL, p.footL, col, dark, 5.6 * s);
    drawLimb(ctx, p.hip, p.kneeR, p.footR, col, dark, 5.6 * s);

    // off arm
    drawLimb(ctx, p.sh2, p.elbow2, p.offHand, col, dark, 4.8 * s);

    // torso
    U.line(ctx, p.hip.x, p.hip.y, p.chest.x, p.chest.y, dark, 8.4 * s);
    U.line(ctx, p.hip.x, p.hip.y, p.chest.x, p.chest.y, col, 5.4 * s);
    U.line(ctx, p.chest.x, p.chest.y, p.neck.x, p.neck.y, dark, 7 * s);
    U.line(ctx, p.chest.x, p.chest.y, p.neck.x, p.neck.y, col, 4.2 * s);

    // head
    var hr = 11 * s;
    var hg = ctx.createRadialGradient(p.head.x - hr * 0.35, p.head.y - hr * 0.4, hr * 0.1, p.head.x, p.head.y, hr * 1.25);
    hg.addColorStop(0, U.shade(col, 25));
    hg.addColorStop(1, col);
    ctx.fillStyle = hg;
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.2 * s;
    if (this.zombie) {
      var hh = hr * (this.zombieSize > 1.4 ? 1.35 : 1.1);
      U.rr(ctx, p.head.x - hh, p.head.y - hh, hh * 2, hh * 2, 3 * s);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(20,8,14,.85)';
      ctx.beginPath(); ctx.arc(p.head.x + this.facing * hh * 0.35, p.head.y - hh * 0.2, hh * 0.18, 0, U.TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(p.head.x - this.facing * hh * 0.35, p.head.y - hh * 0.2, hh * 0.18, 0, U.TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(20,8,14,.7)'; ctx.lineWidth = 2 * s;
      ctx.beginPath(); ctx.moveTo(p.head.x - hh * 0.35, p.head.y + hh * 0.35);
      ctx.lineTo(p.head.x - hh * 0.12, p.head.y + hh * 0.22);
      ctx.lineTo(p.head.x + hh * 0.12, p.head.y + hh * 0.38);
      ctx.lineTo(p.head.x + hh * 0.35, p.head.y + hh * 0.2);
      ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(p.head.x, p.head.y, hr, 0, U.TAU); ctx.fill(); ctx.stroke();
    }
    // eye glint
    ctx.fillStyle = 'rgba(10,14,22,.55)';
    ctx.beginPath();
    ctx.ellipse(p.head.x + this.facing * hr * 0.38, p.head.y - hr * 0.08, hr * 0.14, hr * 0.2, 0, 0, U.TAU);
    ctx.fill();

    // accessory
    ctx.save();
    ctx.translate(p.head.x, p.head.y);
    ctx.rotate(this.tilt * 0.8);
    SD.Accessories.draw(ctx, this.accessory, hr * 1.05, {
      facing: this.facing, accent: col, time: g.time
    });
    ctx.restore();

    // weapon arm + weapon
    drawLimb(ctx, p.sh, p.elbow, p.hand, col, dark, 5 * s);

    this.drawWeapon(ctx, g);

    // shield
    if (this.shielding) {
      var a = this.aim;
      ctx.save();
      ctx.translate(this.x + Math.cos(a) * 24 * s, this.y - 18 + Math.sin(a) * 18 * s);
      ctx.rotate(a);
      var pulse = 0.75 + Math.sin(g.time * 10) * 0.12;
      ctx.strokeStyle = 'rgba(120,220,255,' + pulse + ')';
      ctx.lineWidth = 5 * s;
      ctx.shadowColor = '#4fd8ff'; ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(0, 0, 34 * s, -1.05, 1.05);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(200,245,255,.7)';
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath(); ctx.arc(0, 0, 30 * s, -0.95, 0.95); ctx.stroke();
      U.noGlow(ctx);
      ctx.restore();
    }

    // charge gem
    if (this.charge >= 1) {
      var sc = this.weapon && this.weapon.skills[0] ? this.weapon.skills[0].color : '#ffd166';
      ctx.save();
      ctx.translate(p.hand.x, p.hand.y);
      var rr = (4 + Math.sin(g.time * 8) * 1.2) * s;
      ctx.shadowColor = sc; ctx.shadowBlur = 16;
      ctx.fillStyle = sc;
      ctx.beginPath(); ctx.arc(0, 0, rr, 0, U.TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, rr * 0.4, 0, U.TAU); ctx.fill();
      U.noGlow(ctx);
      ctx.restore();
    }

    if (this.stun > 0) {
      ctx.fillStyle = '#ffe14d';
      ctx.font = 'bold ' + (16 * s) + 'px sans-serif';
      ctx.textAlign = 'center';
      for (var i = 0; i < 3; i++) {
        var ang = g.time * 5 + i * 2.1;
        ctx.fillText('✦', p.head.x + Math.cos(ang) * 22 * s, p.head.y - 24 * s + Math.sin(ang) * 7 * s);
      }
    }

    ctx.restore();
  };

  function drawLimb(ctx, a, b, c, col, dark, w) {
    U.line(ctx, a.x, a.y, b.x, b.y, dark, w + 2.4);
    U.line(ctx, b.x, b.y, c.x, c.y, dark, w + 2.0);
    U.line(ctx, a.x, a.y, b.x, b.y, col, w);
    U.line(ctx, b.x, b.y, c.x, c.y, col, w - 0.4);
  }

  proto.drawWeapon = function (ctx, g) {
    var w = this.weapon;
    if (!w) return;
    var self = this;
    var p = this.pose;
    var s = p.scale || 1;
    var reach = this.weaponReach();
    var flip = this.facing >= 0 ? 1 : -1;
    var swing = 0;
    if (this.input.mag > 0.22 && !w.ranged && this.stun <= 0 && !this.shielding) {
      swing = Math.sin(this.swingT * 16) * 0.07;
    }
    var ang = this.aim + swing;

    // swing trail
    if (this.trailPts.length > 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      var pts = this.trailPts;
      var col = w.skills[0] ? w.skills[0].color : '#fff';
      for (var i = 1; i < pts.length; i++) {
        var a = i / pts.length;
        ctx.strokeStyle = U.rgba(col, a * 0.26);
        ctx.lineWidth = 12 * a * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
        ctx.lineTo(pts[i].x, pts[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    var drawAt = function (hx, hy, mirror) {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(ang + (mirror ? 0 : 0));
      ctx.scale(1, mirror ? -flip : flip);
      if (!mirror) {
        // recoil offset
        var rk = self.fireTimer > 0 ? Math.min(0.25, self.fireTimer / (w.rate || 0.3)) : 0;
        ctx.translate(-reach * 0.04 * rk, 0);
      }
      try { w.draw(ctx, reach, { time: g.time, charge: self.charge, giant: reach > w.reach * 1.2 }); } catch (e) { }
      ctx.restore();
    };

    if (w.hold === 'feet') {
      var f1 = p.footR, f2 = p.footL;
      drawAt(f1.x, f1.y, false);
      drawAt(f2.x, f2.y, true);
    } else if (w.hold === 'dual') {
      drawAt(p.hand.x, p.hand.y, false);
      drawAt(p.offHand.x, p.offHand.y, true);
    } else {
      drawAt(p.hand.x, p.hand.y, false);
      if (w.hold === 'both') {
        // off-hand grip hint
        var gx = p.hand.x - Math.cos(ang) * reach * 0.22;
        var gy = p.hand.y - Math.sin(ang) * reach * 0.22;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.fillStyle = this.color;
        ctx.beginPath(); ctx.arc(0, 0, 3.4 * s, 0, U.TAU); ctx.fill();
        ctx.restore();
      }
    }

    // second weapon (double trouble)
    if (this.weapon2) {
      var w2 = this.weapon2;
      ctx.save();
      ctx.translate(p.offHand.x, p.offHand.y);
      ctx.rotate(ang + 0.5);
      ctx.scale(1, flip);
      try { w2.draw(ctx, w2.reach * s * 0.85, { time: g.time, charge: this.charge2 }); } catch (e) { }
      ctx.restore();
    }
  };

  /* aliases to avoid tight coupling in buff code */
  function Fx_enemies(f, g) { return g.enemiesOf(f); }
  function Fx_proj(g, f, o) { return SD.Fx.proj(g, f, o); }
  function Fx_wave(g, f, o) { return SD.Fx.wave(g, f, o); }
  function Fx_blast(g, f, o) { return SD.Fx.blast(g, f, o); }
  function Fx_spark(g, x, y, n, c, p) { return SD.Fx.spark(g, x, y, n, c, p); }
})();
