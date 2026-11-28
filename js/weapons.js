/* ============================================================
   weapons.js — 66 weapons: art, stats, skill table
   Local drawing space: grip at (0,0), weapon extends along +x to L
   ============================================================ */
(function () {
  'use strict';
  var SD = window.SD, U = SD.U;
  var W = (SD.Weapons = { list: [], byId: {} });

  var RED = '#ff4d5e', GREEN = '#38e08a', PURPLE = '#b06bff', BLUE = '#49b7ff',
    ORANGE = '#ff9e2c', YELLOW = '#ffe14d', PINK = '#ff6ec7', CYAN = '#4fd8ff';

  function fill(ctx, c) { ctx.fillStyle = c; ctx.fill(); }
  function stroke(ctx, c, w) { ctx.strokeStyle = c; ctx.lineWidth = w || 1; ctx.stroke(); }
  function path(ctx, pts, f, s, lw) {
    U.poly(ctx, pts);
    if (f) fill(ctx, f);
    if (s) stroke(ctx, s, lw);
  }
  function circle(ctx, x, y, r, f, s, lw) {
    U.circle(ctx, x, y, r);
    if (f) fill(ctx, f);
    if (s) stroke(ctx, s, lw);
  }
  function line(ctx, x1, y1, x2, y2, c, w) { U.line(ctx, x1, y1, x2, y2, c, w); }
  function grad(ctx, x0, y0, x1, y1, a, b) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, a); g.addColorStop(1, b);
    return g;
  }

  var STEEL = '#cfd8e8', STEEL_D = '#8d99ae', DARK = '#2a3242', WOOD = '#8b5a2b', WOOD_L = '#b07a3f';

  /* ------------------------------------------------------------
     Weapon table
     ------------------------------------------------------------ */
  var defs = [
    /* 01 */ {
      id: 'sword', name: 'Sword', ko: '검', tier: 'C', cat: 'melee',
      reach: 74, dmg: 11, rate: 0.34, kb: 260, cooldown: 3.2,
      desc: '기본에 충실한 한 자루의 검. 스킬로 적에게 가속 돌진한다.',
      skills: [{ id: 'swordDash', color: RED, label: '돌진' }],
      draw: function (ctx, L) {
        path(ctx, [[-16, -3], [-4, -4], [-4, 4], [-16, 3]], '#6b4a2a', '#3d2a16', 1);
        circle(ctx, 0, 0, 3.4, '#c9a24a', '#7a5c1e', 1);
        path(ctx, [[0, -5], [L * 0.82, -4.2], [L, 0], [L * 0.82, 4.2], [0, 5]], grad(ctx, 0, 0, L, 0, '#f2f7ff', '#9fb0c8'), '#5b667a', 1);
        line(ctx, 3, 0, L * 0.92, 0, 'rgba(255,255,255,.85)', 1.2);
      }
    },
    /* 02 */ {
      id: 'hammer', name: 'Hammer', ko: '망치', tier: 'B', cat: 'melee',
      reach: 82, dmg: 15, rate: 0.62, kb: 470, cooldown: 4,
      desc: '묵직한 전투 망치. 스킬은 회전 내리찍기와 충격파.',
      skills: [{ id: 'hammerSlam', color: RED, label: '내리찍기' }],
      draw: function (ctx, L) {
        line(ctx, -12, 0, L * 0.72, 0, '#7a5230', 6);
        line(ctx, -12, -1.5, L * 0.72, -1.5, WOOD_L, 2);
        var hx = L * 0.72;
        U.rr(ctx, hx - 8, -22, 26, 44, 5); fill(ctx, grad(ctx, hx, -22, hx, 22, '#b9c4d6', '#5c687c'));
        stroke(ctx, '#39424f', 1.5);
        U.rr(ctx, hx + 12, -19, 8, 38, 3); fill(ctx, '#8e9bb0'); stroke(ctx, '#39424f', 1);
        line(ctx, hx - 6, -14, hx + 16, -14, 'rgba(255,255,255,.5)', 2);
      }
    },
    /* 03 */ {
      id: 'grapple', name: 'Grapple', ko: '작살', tier: 'A', cat: 'hybrid',
      reach: 44, dmg: 9, rate: 0.5, kb: 200, cooldown: 2.4,
      desc: '닿는 곳으로 사용자를 끌어당기는 작살. 기동력이 핵심.',
      skills: [{ id: 'grappleHook', color: BLUE, label: '갈고리' }],
      draw: function (ctx, L) {
        U.rr(ctx, -14, -3, L * 0.6, 6, 3); fill(ctx, '#39424f'); stroke(ctx, '#20262f', 1);
        var x = L * 0.58;
        line(ctx, x, 0, L * 0.9, 0, STEEL, 3);
        [[-1, 1], [1, 1], [0, -1]].forEach(function (d) {
          var ex = L * (d[2] ? 0.98 : 0.9), ey = d[2] ? -10 : 8 * d[1];
          line(ctx, x, 0, ex, ey, STEEL, 2.4);
          path(ctx, [[ex, ey], [ex - 5, ey - 3 * (d[2] ? -1 : 1)], [ex - 2, ey + 3 * (d[2] ? -1 : 1)]], '#e8eef8');
        });
      }
    },
    /* 04 */ {
      id: 'gun', name: 'Gun', ko: '권총', tier: 'B', cat: 'ranged',
      reach: 30, dmg: 6, rate: 0.5, kb: 90, cooldown: 3.5,
      ranged: true,
      fire: { speed: 1750, r: 4, dmg: 6, style: 'bullet', life: 1.6, kb: 90 },
      desc: '가볍지만 빠른 권총. 스킬은 3발 산탄.',
      skills: [{ id: 'gunTriple', color: RED, label: '산탄 3발' }],
      draw: function (ctx, L) {
        var s = L / 30;
        path(ctx, [[-8 * s, -3], [L * 0.75, -3], [L * 0.75, -6], [L, -6], [L, 2], [L * 0.4, 4], [L * 0.36, 12], [L * 0.1, 12], [-2, 4], [-8 * s, 3]], '#3a4353', '#1b2029', 1);
        path(ctx, [[L * 0.38, 4], [L * 0.42, 13], [L * 0.24, 13], [L * 0.2, 4]], '#2a3242');
        line(ctx, L * 0.78, -4, L, -4, '#aab6c8', 1.5);
        circle(ctx, L * 0.5, 0, 1.8, '#ffb93d');
      }
    },
    /* 05 */ {
      id: 'scepter', name: 'Scepter', ko: '요술 지팡이', tier: 'B', cat: 'hybrid',
      reach: 56, dmg: 9, rate: 0.5, kb: 200, cooldown: 2.5,
      skills: [
        { id: 'scepterRed', color: RED, label: '파괴 구체' },
        { id: 'scepterPurple', color: PURPLE, label: '워프' },
        { id: 'scepterGreen', color: GREEN, label: '벽 소환' }
      ],
      desc: '세 가지 마법이 무작위로 충전된다. 공격·워프·방벽.',
      draw: function (ctx, L) {
        line(ctx, -10, 0, L * 0.82, 0, '#4a3b6b', 4.5);
        line(ctx, -10, -1, L * 0.82, -1, '#7d68a8', 1.4);
        circle(ctx, -11, 0, 3, '#c9a24a');
        var x = L * 0.86;
        circle(ctx, x, 0, 8, grad(ctx, x - 8, -8, x + 8, 8, '#fff2b0', '#ff9e2c'));
        circle(ctx, x, 0, 11, null, 'rgba(255,200,90,.55)', 1.4);
        circle(ctx, x, 0, 14, null, 'rgba(255,200,90,.25)', 1);
        ctx.save(); ctx.translate(x, 0); ctx.rotate(Math.PI / 4);
        U.rr(ctx, -1.4, -16, 2.8, 9, 1.4); fill(ctx, '#ffd166'); ctx.restore();
      }
    },
    /* 06 */ {
      id: 'flail', name: 'Flail', ko: '철퇴', tier: 'E', cat: 'melee',
      reach: 84, dmg: 13, rate: 0.66, kb: 320, cooldown: 3.5,
      skills: [{ id: 'flailAnchor', color: BLUE, label: '공중 고정' }],
      desc: '사슬 끝의 철구. 스킬로 철구를 공간에 고정해 주변을 밀친다.',
      draw: function (ctx, L) {
        line(ctx, -12, 0, L * 0.42, 0, WOOD, 5);
        var x = L * 0.44;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        for (var i = 1; i <= 6; i++) {
          var t = i / 6, xx = x + t * L * 0.34;
          var yy = Math.sin(t * Math.PI * 2) * 6;
          ctx.lineTo(xx, yy);
        }
        stroke(ctx, '#9aa5b8', 2);
        var bx = L * 0.82;
        circle(ctx, bx, 0, 10, grad(ctx, bx - 10, -10, bx + 10, 10, '#8e99ad', '#343d4d'), '#1a1f28', 1.5);
        for (var k = 0; k < 8; k++) {
          var a = k / 8 * Math.PI * 2;
          path(ctx, [[bx + Math.cos(a) * 8, Math.sin(a) * 8], [bx + Math.cos(a) * 15, Math.sin(a) * 15], [bx + Math.cos(a + 0.3) * 8, Math.sin(a + 0.3) * 8]], '#aab6c8');
        }
        circle(ctx, bx - 3, -3, 2.4, 'rgba(255,255,255,.5)');
      }
    },
    /* 07 */ {
      id: 'bow', name: 'Bow', ko: '활', tier: 'B', cat: 'ranged',
      reach: 40, dmg: 8, rate: 0.55, kb: 130, cooldown: 3,
      ranged: true,
      fire: { speed: 1500, r: 3.4, dmg: 8, style: 'arrow', life: 2, gravity: 620, kb: 130 },
      skills: [{ id: 'bowVolley', color: CYAN, label: '5발 연사' }],
      desc: '중력의 영향을 받는 화살. 스킬은 5발 연사.',
      draw: function (ctx, L) {
        var x = L * 0.55;
        ctx.beginPath();
        ctx.moveTo(x - 6, -26);
        ctx.quadraticCurveTo(x + 16, 0, x - 6, 26);
        stroke(ctx, grad(ctx, x, -26, x, 26, '#e2b06a', '#8b5a2b'), 4);
        line(ctx, x - 6, -26, x - 6, 26, 'rgba(255,255,255,.75)', 1);
        line(ctx, x - 4, 0, x + 20, 0, '#c9d3e2', 1.6);
        path(ctx, [[x + 20, 0], [x + 14, -3], [x + 14, 3]], STEEL);
        line(ctx, x - 6, -26, x - 12, 0, 'rgba(255,255,255,.45)', 1);
        line(ctx, x - 6, 26, x - 12, 0, 'rgba(255,255,255,.45)', 1);
      }
    },
    /* 08 */ {
      id: 'boomerang', name: 'Boomerang', ko: '부메랑', tier: 'B', cat: 'ranged',
      reach: 44, dmg: 10, rate: 0.6, kb: 240, cooldown: 1.2,
      skills: [{ id: 'boomerangThrow', color: RED, label: '대형 부메랑' }],
      desc: '던지면 되돌아오는 날. 스킬은 거대화·충격파 부메랑.',
      draw: function (ctx, L) {
        var x = L * 0.7;
        path(ctx, [[-4, 0], [x * 0.7, -16], [x, -12], [x * 0.65, 0], [x, 12], [x * 0.7, 16]], grad(ctx, 0, -16, x, 16, '#f4d7a3', '#a8763a'), '#5e3d18', 1.2);
        line(ctx, 0, 0, x * 0.7, -14, 'rgba(255,255,255,.5)', 1.4);
        line(ctx, 0, 0, x * 0.7, 14, 'rgba(255,255,255,.35)', 1.2);
        circle(ctx, -2, 0, 4, '#5e3d18');
      }
    },
    /* 09 */ {
      id: 'boxing', name: 'Boxing Gloves', ko: '권투 장갑', tier: 'B', cat: 'melee',
      reach: 42, dmg: 8, rate: 0.22, kb: 220, cooldown: 3.5, hold: 'dual',
      skills: [
        { id: 'boxRapid', color: BLUE, label: '연속 펀치' },
        { id: 'boxDouble', color: RED, label: '글러브 발사' }
      ],
      desc: '초근접 연타. 파란 스킬은 11연타, 빨간 스킬은 글러브 투척.',
      draw: function (ctx, L) {
        var x = L * 0.62;
        U.rr(ctx, x - 12, -13, 24, 26, 10); fill(ctx, grad(ctx, x - 12, -13, x + 12, 13, '#ff6b78', '#c0182c'));
        stroke(ctx, '#7d0d1c', 1.4);
        U.rr(ctx, x - 2, -6, 8, 12, 4); fill(ctx, '#e8455a');
        U.rr(ctx, -10, -6, 14, 12, 3); fill(ctx, '#e9eef8'); stroke(ctx, '#a9b3c4', 1);
        line(ctx, x - 8, -8, x + 6, -8, 'rgba(255,255,255,.55)', 2.4);
      }
    },
    /* 10 */ {
      id: 'icecream', name: 'Ice Cream', ko: '아이스크림', tier: 'A', cat: 'hybrid',
      reach: 46, dmg: 8, rate: 0.55, kb: 180, cooldown: 3.5,
      skills: [{ id: 'iceSnow', color: CYAN, label: '눈꽃·얼음산' }],
      desc: '눈꽃을 발사해 얼음산을 소환한다. 이동 차단과 폭딜.',
      draw: function (ctx, L) {
        var x = L * 0.4;
        path(ctx, [[0, -9], [x, -3], [x, 3], [0, 9]], '#d9a45b', '#8a5b1f', 1);
        line(ctx, 2, -6, x - 2, -1, 'rgba(0,0,0,.2)', 1);
        line(ctx, 2, 0, x - 2, 0, 'rgba(0,0,0,.2)', 1);
        line(ctx, 2, 6, x - 2, 1, 'rgba(0,0,0,.2)', 1);
        var cx = x + 8;
        circle(ctx, cx, 0, 13, grad(ctx, cx - 10, -12, cx + 10, 12, '#ffffff', '#bfe9ff'), '#7cc4e8', 1.4);
        circle(ctx, cx - 5, -5, 5, 'rgba(255,182,220,.9)');
        circle(ctx, cx + 5, 3, 4, 'rgba(160,240,255,.9)');
      }
    },
    /* 11 */ {
      id: 'boots', name: 'Boots', ko: '부츠', tier: 'A', cat: 'melee', hold: 'feet',
      reach: 36, dmg: 17, rate: 0.5, kb: 430, cooldown: 2,
      skills: [{ id: 'bootsKick', color: RED, label: '돌진 킥' }],
      desc: '발에 착용하는 무기. 스킬은 폭발적인 돌진 킥.',
      draw: function (ctx, L) {
        var x = L * 0.55;
        path(ctx, [[-6, -12], [x, -10], [x + 12, 2], [x + 6, 12], [-4, 8], [-8, 0]], grad(ctx, 0, -12, x, 12, '#5a6b8c', '#222c40'), '#131a26', 1.4);
        line(ctx, -4, -8, x - 2, -6, 'rgba(255,255,255,.35)', 2);
        line(ctx, x + 4, 4, x + 10, 8, '#ffd166', 2);
        circle(ctx, 0, 0, 2, '#9fb0c8');
      }
    },
    /* 12 */ {
      id: 'dagger', name: 'Dagger', ko: '단검', tier: 'D', cat: 'melee',
      reach: 36, dmg: 10, rate: 0.26, kb: 180, cooldown: 4,
      skills: [{ id: 'daggerDash', color: CYAN, label: '2연 돌진' }],
      desc: '짧지만 치명적. 스킬은 두 번의 순간 돌진.',
      draw: function (ctx, L) {
        U.rr(ctx, -13, -2.6, 14, 5.2, 2); fill(ctx, '#2b3444'); stroke(ctx, '#141a24', 1);
        circle(ctx, 0, 0, 3, '#c9a24a');
        path(ctx, [[1, -4], [L * 0.8, -3], [L, 0], [L * 0.8, 3], [1, 4]], grad(ctx, 0, 0, L, 0, '#eaf3ff', '#93a6c0'), '#4d5769', 1);
        line(ctx, 3, -1, L * 0.9, -1, 'rgba(255,255,255,.8)', 1);
      }
    },
    /* 13 */ {
      id: 'guitar', name: 'Guitar', ko: '기타', tier: 'A', cat: 'hybrid',
      reach: 52, dmg: 7, rate: 0.45, kb: 220, cooldown: 2,
      skills: [
        { id: 'guitarWave', color: RED, label: '음파' },
        { id: 'guitarSlow', color: PURPLE, label: '시간 둔화' },
        { id: 'guitarLift', color: GREEN, label: '공중 부양' }
      ],
      desc: '음악으로 싸운다. 음파·둔화·부양이 무작위로 충전.',
      draw: function (ctx, L) {
        var x = L * 0.34;
        U.rr(ctx, -6, -13, 26, 26, 12); fill(ctx, grad(ctx, -6, -13, 20, 13, '#e2703a', '#7c2d12')); stroke(ctx, '#4a1a08', 1.4);
        circle(ctx, 6, 0, 6, '#2b1206');
        U.rr(ctx, 18, -4.5, L * 0.7, 9, 2); fill(ctx, '#3b2a1a'); stroke(ctx, '#1e140a', 1);
        line(ctx, 20, -2, L * 0.86, -2, '#d8c6a8', 1);
        for (var i = 0; i < 4; i++) line(ctx, 26 + i * L * 0.14, -3, 26 + i * L * 0.14, 3, '#9fb0c8', 0.7);
        path(ctx, [[L * 0.86, -8], [L * 0.96, -5], [L * 0.96, 5], [L * 0.86, 8]], '#2b1c10');
      }
    },
    /* 14 */ {
      id: 'katana', name: 'Katana', ko: '일본도', tier: 'D', cat: 'melee',
      reach: 82, dmg: 12, rate: 0.34, kb: 260, cooldown: 4,
      skills: [
        { id: 'katanaDash', color: RED, label: '발도 돌진' },
        { id: 'katanaDragon', color: BLUE, label: '용 소환' }
      ],
      desc: '긴 날의 일본도. 발도 돌진과 푸른 용 소환.',
      draw: function (ctx, L) {
        U.rr(ctx, -18, -3, 20, 6, 3); fill(ctx, '#1c1f26'); stroke(ctx, '#0a0c10', 1);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(2, 4);
        ctx.quadraticCurveTo(L * 0.6, -2, L, -12);
        ctx.quadraticCurveTo(L * 0.62, 4, 2, 8);
        ctx.closePath();
        fill(ctx, grad(ctx, 0, 0, L, -10, '#f6faff', '#9fb0c8'));
        stroke(ctx, '#4d5769', 1);
        ctx.restore();
        line(ctx, 6, 4, L * 0.9, -7, 'rgba(255,255,255,.75)', 1.1);
      }
    },
    /* 15 */ {
      id: 'bomb', name: 'Bomb', ko: '폭탄', tier: 'C', cat: 'ranged',
      reach: 30, dmg: 9, rate: 0.7, kb: 340, cooldown: 2,
      skills: [
        { id: 'bombThrow', color: RED, label: '폭탄 투척' },
        { id: 'bombSuper', color: CYAN, label: '슈퍼 폭탄' }
      ],
      desc: '터지는 폭탄. 스킬은 폭탄 또는 강력한 슈퍼 폭탄.',
      draw: function (ctx, L) {
        var x = L * 0.4;
        circle(ctx, x, 0, 12, grad(ctx, x - 10, -10, x + 10, 10, '#4a5568', '#111620'), '#070a10', 1.5);
        circle(ctx, x - 4, -4, 3, 'rgba(255,255,255,.3)');
        U.rr(ctx, x + 6, -12, 7, 7, 2); fill(ctx, '#5b6678');
        ctx.beginPath(); ctx.moveTo(x + 10, -10);
        ctx.quadraticCurveTo(x + 20, -22, x + 14, -26);
        stroke(ctx, '#c9a24a', 2);
        circle(ctx, x + 14, -27, 2.4, '#ff9e2c');
        circle(ctx, x + 14, -27, 5, 'rgba(255,158,44,.35)');
      }
    },
    /* 16 */ {
      id: 'portalgun', name: 'Portal Gun', ko: '포탈건', tier: 'A', cat: 'hybrid',
      reach: 36, dmg: 6, rate: 0.5, kb: 120, cooldown: 0.4,
      skills: [
        { id: 'portalBlue', color: BLUE, label: '끌어당기는 포탈' },
        { id: 'portalGreen', color: GREEN, label: '밀어내는 포탈' }
      ],
      desc: '두 개의 포탈을 설치해 끌어당기거나 밀어낸다.',
      draw: function (ctx, L) {
        path(ctx, [[-10, -8], [L * 0.5, -8], [L * 0.62, -14], [L * 0.9, -10], [L * 0.9, 6], [L * 0.5, 8], [L * 0.3, 12], [-6, 10]], '#e8eef8', '#98a4b8', 1.3);
        circle(ctx, L * 0.66, -2, 5, '#2a3242');
        circle(ctx, L * 0.66, -2, 2.4, '#4fd8ff');
        U.rr(ctx, -6, 8, 12, 10, 3); fill(ctx, '#5b6678');
        line(ctx, -9, -3, 6, -3, '#c9d3e2', 1.2);
      }
    },
    /* 17 */ {
      id: 'scythe', name: 'Scythe', ko: '대낫', tier: 'A', cat: 'melee',
      reach: 102, dmg: 12, rate: 0.42, kb: 300, cooldown: 3.5,
      skills: [{ id: 'scytheOrb', color: PURPLE, label: '영혼 구체' }],
      desc: '거대한 낫. 스킬은 적을 끌어오는 구체 발사.',
      draw: function (ctx, L) {
        line(ctx, -22, 0, L * 0.72, 0, '#4a3b2b', 4.5);
        line(ctx, -22, -1, L * 0.72, -1, '#8a7350', 1.2);
        circle(ctx, -23, 0, 3.4, '#c9a24a');
        var x = L * 0.72;
        ctx.beginPath();
        ctx.moveTo(x, 2);
        ctx.quadraticCurveTo(x + 12, -26, x + L * 0.28, -30);
        ctx.quadraticCurveTo(x + 16, -12, x + 2, -4);
        ctx.closePath();
        fill(ctx, grad(ctx, x, -30, x + 20, 0, '#e8f0ff', '#7c8aa0'));
        stroke(ctx, '#39424f', 1.2);
        line(ctx, x + 4, -6, x + L * 0.24, -28, 'rgba(255,255,255,.65)', 1.2);
      }
    },
    /* 18 */ {
      id: 'saw', name: 'Circular Saw', ko: '원형 톱', tier: 'C', cat: 'melee',
      reach: 50, dmg: 7, rate: 0.18, kb: 160, cooldown: 0.6,
      skills: [{ id: 'sawSpin', color: BLUE, label: '회전 가속' }],
      desc: '빠른 연속 절단. 스킬로 회전력과 데미지가 상승.',
      draw: function (ctx, L, o) {
        var x = L * 0.5, t = (o && o.time) || 0;
        ctx.save(); ctx.translate(x, 0); ctx.rotate(t * 22);
        circle(ctx, 0, 0, 15, grad(ctx, -15, -15, 15, 15, '#c9d3e2', '#6b7688'), '#2a3242', 1.3);
        for (var i = 0; i < 12; i++) {
          var a = i / 12 * Math.PI * 2;
          path(ctx, [[Math.cos(a) * 13, Math.sin(a) * 13], [Math.cos(a + 0.18) * 20, Math.sin(a + 0.18) * 20], [Math.cos(a + 0.26) * 13, Math.sin(a + 0.26) * 13]], '#aab6c8');
        }
        circle(ctx, 0, 0, 4, '#2a3242'); circle(ctx, 0, 0, 2, '#ffb93d');
        ctx.restore();
        U.rr(ctx, -10, -4, 14, 8, 3); fill(ctx, '#39424f'); stroke(ctx, '#20262f', 1);
      }
    },
    /* 19 */ {
      id: 'axe', name: 'Axe', ko: '도끼', tier: 'A', cat: 'melee',
      reach: 74, dmg: 14, rate: 0.5, kb: 380, cooldown: 4,
      skills: [{ id: 'axeLeap', color: RED, label: '도약 내려찍기' }],
      desc: '양날 도끼. 스킬은 높이 뛰어 내려찍는 충격파.',
      draw: function (ctx, L) {
        line(ctx, -14, 2, L * 0.8, 2, '#6b4a2a', 5);
        line(ctx, -14, 0.5, L * 0.8, 0.5, WOOD_L, 1.6);
        var x = L * 0.78;
        ctx.beginPath();
        ctx.moveTo(x - 4, 0);
        ctx.quadraticCurveTo(x + 6, -26, x + 24, -22);
        ctx.quadraticCurveTo(x + 12, -6, x + 10, 2);
        ctx.quadraticCurveTo(x + 16, 18, x + 22, 24);
        ctx.quadraticCurveTo(x + 2, 26, x - 4, 4);
        ctx.closePath();
        fill(ctx, grad(ctx, x, -24, x + 20, 24, '#e8eef8', '#8d99ae'));
        stroke(ctx, '#39424f', 1.3);
        line(ctx, x + 6, -18, x + 16, -12, 'rgba(255,255,255,.6)', 1.6);
      }
    },
    /* 20 */ {
      id: 'lance', name: 'Lance', ko: '창', tier: 'A', cat: 'melee',
      reach: 112, dmg: 9, rate: 0.32, kb: 240, cooldown: 4, hold: 'both',
      skills: [
        { id: 'lanceOrb', color: RED, label: '마비 구체' },
        { id: 'lanceSpin', color: PURPLE, label: '360° 회전' }
      ],
      desc: '긴 리치의 창. 마비 구체 또는 360도 회전 공격.',
      draw: function (ctx, L) {
        line(ctx, -26, 0, L * 0.86, 0, '#5b6b8c', 4);
        line(ctx, -26, -1.2, L * 0.86, -1.2, '#93a6c0', 1.2);
        var x = L * 0.86;
        path(ctx, [[x, 0], [x + 8, -7], [L, 0], [x + 8, 7]], grad(ctx, x, -7, L, 7, '#f2f7ff', '#9fb0c8'), '#4d5769', 1);
        U.rr(ctx, x - 6, -7, 6, 14, 2); fill(ctx, '#c9a24a');
        path(ctx, [[-30, -4], [-20, 0], [-30, 4]], '#c9a24a');
      }
    },
    /* 21 */ {
      id: 'sniper', name: 'Sniper', ko: '저격소총', tier: 'B', cat: 'ranged',
      reach: 34, dmg: 13, rate: 0.85, kb: 300, cooldown: 2.5,
      ranged: true,
      fire: { speed: 2600, r: 3.4, dmg: 13, style: 'tracer', life: 1.4, kb: 300, pierceWalls: false },
      skills: [{ id: 'sniperRicochet', color: CYAN, label: '도탄' }],
      desc: '초장거리 저격. 벽에 튕기는 도탄 스킬.',
      draw: function (ctx, L) {
        var s = L / 34;
        U.rr(ctx, -10 * s, -4, 38 * s, 8, 2); fill(ctx, '#2f3947'); stroke(ctx, '#161c26', 1.2);
        line(ctx, 28 * s, -4, L * 1.35, -4, '#8d99ae', 3);
        line(ctx, 28 * s, 1, L * 1.35, 1, '#4d5769', 2);
        U.rr(ctx, 4 * s, -13, 18 * s, 7, 2); fill(ctx, '#1b2029'); stroke(ctx, '#0a0d12', 1);
        circle(ctx, 8 * s, -9.5, 2.6, '#4fd8ff');
        path(ctx, [[-6 * s, 3], [-2 * s, 14], [8 * s, 13], [10 * s, 3]], '#232c3a');
        line(ctx, L * 1.1, -7, L * 1.24, -7, '#c9d3e2', 1.4);
        U.rr(ctx, L * 1.18, -6, 4, 4, 1); fill(ctx, '#ff9e2c');
      }
    },
    /* 22 */ {
      id: 'shield', name: 'Shield', ko: '방패', tier: 'B', cat: 'melee',
      reach: 46, dmg: 8, rate: 0.32, kb: 300, cooldown: 3,
      skills: [
        { id: 'shieldWave', color: RED, label: '초승달 파동' },
        { id: 'shieldThrow', color: PURPLE, label: '방패 투척' },
        { id: 'shieldCharge', color: GREEN, label: '돌격' }
      ],
      desc: '단단한 방패. 파동·투척·돌격이 무작위로 충전.',
      draw: function (ctx, L) {
        var x = L * 0.5;
        circle(ctx, x, 0, 18, grad(ctx, x - 18, -18, x + 18, 18, '#c7d3e6', '#59667e'), '#232c3a', 2);
        circle(ctx, x, 0, 13, null, '#8d99ae', 1.4);
        circle(ctx, x, 0, 7, grad(ctx, x - 7, -7, x + 7, 7, '#ffe38a', '#ff9e2c'), '#7a5c1e', 1.2);
        for (var i = 0; i < 5; i++) {
          var a = -Math.PI / 2 + i / 5 * Math.PI * 2;
          circle(ctx, x + Math.cos(a) * 10, Math.sin(a) * 10, 1.6, '#dfe8f7');
        }
      }
    },
    /* 23 */ {
      id: 'gauntlet', name: 'Gauntlet', ko: '건틀렛', tier: 'B', cat: 'hybrid',
      reach: 44, dmg: 9, rate: 0.34, kb: 300, cooldown: 3.5,
      skills: [
        { id: 'gauntRed', color: RED, label: '반사 방어막' },
        { id: 'gauntBlue', color: BLUE, label: '블랙홀' },
        { id: 'gauntOrange', color: ORANGE, label: '관통 광선' },
        { id: 'gauntPurple', color: PURPLE, label: '운석 5발' },
        { id: 'gauntGreen', color: GREEN, label: '시간 왜곡' }
      ],
      desc: '다섯 가지 인피니티 스킬이 무작위로 충전되는 건틀렛.',
      draw: function (ctx, L) {
        var x = L * 0.42;
        U.rr(ctx, x - 16, -13, 26, 26, 8); fill(ctx, grad(ctx, x - 16, -13, x + 10, 13, '#d8a54a', '#8a5f16')); stroke(ctx, '#4d3508', 1.4);
        for (var i = 0; i < 4; i++) {
          U.rr(ctx, x + 10, -12 + i * 8, 9, 6, 2); fill(ctx, '#e8c06a'); stroke(ctx, '#4d3508', 1);
        }
        var gems = ['#ff4d5e', '#4fd8ff', '#ff9e2c', '#b06bff', '#38e08a'];
        for (var g = 0; g < 5; g++) {
          circle(ctx, x - 10 + (g % 3) * 6, -6 + Math.floor(g / 3) * 9, 2.4, gems[g]);
        }
        U.rr(ctx, -16, -9, 16, 18, 5); fill(ctx, '#8a5f16'); stroke(ctx, '#4d3508', 1);
      }
    },
    /* 24 */ {
      id: 'spear', name: 'Spear', ko: '투창', tier: 'S', cat: 'hybrid',
      reach: 94, dmg: 10, rate: 0.38, kb: 280, cooldown: 4,
      skills: [
        { id: 'spearThrust', color: CYAN, label: '3연 찌르기' },
        { id: 'spearTeleport', color: PURPLE, label: '투창 워프' }
      ],
      desc: '던질 수도 있는 창. 3연 찌르기와 워프 찌르기.',
      draw: function (ctx, L) {
        line(ctx, -24, 0, L * 0.82, 0, '#6b7f4a', 4);
        line(ctx, -24, -1.2, L * 0.82, -1.2, '#a8bf72', 1.2);
        var x = L * 0.82;
        path(ctx, [[x, 0], [x + 12, -8], [L, 0], [x + 12, 8]], grad(ctx, x, -8, L, 8, '#f2f7ff', '#9fb0c8'), '#4d5769', 1);
        U.rr(ctx, x - 14, -6, 6, 12, 2); fill(ctx, '#c9a24a');
        line(ctx, -24, 0, -34, 0, '#c9a24a', 3);
      }
    },
    /* 25 */ {
      id: 'lasersword', name: 'Laser Sword', ko: '광선검', tier: 'A', cat: 'melee',
      reach: 90, dmg: 11, rate: 0.3, kb: 260, cooldown: 3,
      skills: [
        { id: 'laserOrb', color: BLUE, label: '에너지 구체' },
        { id: 'laserLightning', color: YELLOW, label: '전격 마비' },
        { id: 'laserThrow', color: CYAN, label: '검 투척' }
      ],
      desc: '빛나는 광선검. 구체·전격·투척이 무작위로 충전.',
      draw: function (ctx, L) {
        U.rr(ctx, -20, -4.5, 22, 9, 4); fill(ctx, '#b8c4d8'); stroke(ctx, '#5b6678', 1.3);
        U.rr(ctx, -18, -2, 16, 4, 2); fill(ctx, '#2a3242');
        var x = 2;
        ctx.shadowColor = '#4fd8ff'; ctx.shadowBlur = 14;
        U.rr(ctx, x, -5, L - 4, 10, 5); fill(ctx, grad(ctx, x, 0, L, 0, '#eaffff', '#5bd8ff'));
        U.rr(ctx, x + 4, -2.4, L - 12, 4.8, 2.4); fill(ctx, '#ffffff');
        U.noGlow(ctx);
      }
    },
    /* 26 */ {
      id: 'bazooka', name: 'Bazooka', ko: '바주카포', tier: 'S', cat: 'ranged',
      reach: 46, dmg: 12, rate: 0.85, kb: 340, cooldown: 2.2,
      ranged: true,
      fire: { speed: 2000, r: 6, dmg: 12, style: 'rocket', life: 1.4, kb: 340, explode: 70, explodeDmg: 10 },
      skills: [{ id: 'bazookaBanana', color: RED, label: '추적 바나나' }],
      desc: '강력한 로켓. 스킬은 끝까지 추적하는 바나나 폭탄.',
      draw: function (ctx, L) {
        U.rr(ctx, -18, -11, L * 0.9, 22, 10); fill(ctx, grad(ctx, 0, -11, 0, 11, '#7b8a5a', '#3d4a2a')); stroke(ctx, '#222b16', 1.4);
        circle(ctx, L * 0.62, 0, 11, '#4a5a34'); stroke(ctx, '#222b16', 1);
        U.rr(ctx, L * 0.62, -12, 6, 24, 3); fill(ctx, '#2a3320');
        U.rr(ctx, -22, -6, 10, 12, 4); fill(ctx, '#5b6678');
        path(ctx, [[-18, 8], [-10, 16], [2, 16], [4, 8]], '#333d2a');
        circle(ctx, L * 0.3, -11, 3, '#ff9e2c');
        line(ctx, L * 0.4, -11, L * 0.55, -11, '#c9d3e2', 1.4);
      }
    },
    /* 27 */ {
      id: 'pickaxe', name: 'Pickaxe', ko: '곡괭이', tier: 'B', cat: 'melee',
      reach: 58, dmg: 11, rate: 0.42, kb: 260, cooldown: 2.2,
      skills: [
        { id: 'pickRock', color: RED, label: '돌 소환' },
        { id: 'pickPiston', color: PURPLE, label: '피스톤' },
        { id: 'pickTNT', color: ORANGE, label: 'TNT' }
      ],
      desc: '블록을 설치한다. 돌·피스톤·TNT가 무작위로 충전.',
      draw: function (ctx, L) {
        line(ctx, -12, 0, L * 0.8, 0, '#6b4a2a', 4.5);
        var x = L * 0.78;
        ctx.beginPath();
        ctx.moveTo(x - 6, -4);
        ctx.quadraticCurveTo(x + 12, -30, x + 30, -14);
        ctx.quadraticCurveTo(x + 14, -14, x + 10, 0);
        ctx.quadraticCurveTo(x + 14, 14, x + 30, 14);
        ctx.quadraticCurveTo(x + 12, 30, x - 6, 4);
        ctx.closePath();
        fill(ctx, grad(ctx, x, -24, x + 24, 24, '#d7deea', '#7c879a'));
        stroke(ctx, '#39424f', 1.3);
      }
    },
    /* 28 */ {
      id: 'shuriken', name: 'Shuriken', ko: '수리검', tier: 'A', cat: 'ranged',
      reach: 30, dmg: 7, rate: 0.34, kb: 160, cooldown: 3,
      ranged: true,
      fire: { speed: 1700, r: 5, dmg: 7, style: 'shuriken', life: 1.6, kb: 160, spin: true },
      skills: [
        { id: 'shurikenTriple', color: RED, label: '3연 표창' },
        { id: 'shurikenFire', color: ORANGE, label: '화염 무적 돌진' }
      ],
      desc: '빠른 표창. 스킬은 3연 투척 또는 화염 무적 돌진.',
      draw: function (ctx, L, o) {
        var x = L * 0.55, t = (o && o.time) || 0;
        ctx.save(); ctx.translate(x, 0); ctx.rotate(t * 10);
        var R = 14;
        for (var i = 0; i < 4; i++) {
          var a = i / 4 * Math.PI * 2;
          path(ctx, [[0, 0], [Math.cos(a - 0.22) * R, Math.sin(a - 0.22) * R], [Math.cos(a) * R * 1.25, Math.sin(a) * R * 1.25], [Math.cos(a + 0.35) * R * 0.7, Math.sin(a + 0.35) * R * 0.7]], grad(ctx, -R, -R, R, R, '#e8eef8', '#8d99ae'), '#39424f', 1);
        }
        circle(ctx, 0, 0, 3.2, '#2a3242');
        ctx.restore();
      }
    },
    /* 29 */ {
      id: 'ironhand', name: 'Iron Hand', ko: '강철 장갑', tier: 'A', cat: 'ranged',
      reach: 32, dmg: 8, rate: 0.4, kb: 160, cooldown: 3,
      ranged: true,
      fire: { speed: 1400, r: 5, dmg: 8, style: 'plasma', life: 0.9, kb: 160 },
      skills: [
        { id: 'ironFlame', color: RED, label: '화염 방사' },
        { id: 'ironRicochet', color: PURPLE, label: '도탄 구체' },
        { id: 'ironThruster', color: GREEN, label: '부스터' }
      ],
      desc: '손바닥 리펄서. 화염·도탄·추진이 무작위로 충전.',
      draw: function (ctx, L) {
        var x = L * 0.4;
        U.rr(ctx, -14, -10, 24, 20, 6); fill(ctx, grad(ctx, -14, -10, 10, 10, '#c94b3a', '#6b1a12')); stroke(ctx, '#3d0c07', 1.3);
        circle(ctx, x, 0, 7, grad(ctx, x - 7, -7, x + 7, 7, '#dff6ff', '#4fd8ff'), '#1b6b8c', 1.2);
        circle(ctx, x, 0, 3, 'rgba(255,255,255,.9)');
        for (var i = 0; i < 3; i++) U.rr(ctx, x + 6, -8 + i * 6, 7, 4, 1.5), fill(ctx, '#e8b15a');
        U.rr(ctx, -16, -6, 6, 12, 2); fill(ctx, '#5b6678');
      }
    },
    /* 30 */ {
      id: 'paintbrush', name: 'Paint Brush', ko: '붓', tier: 'A', cat: 'hybrid',
      reach: 54, dmg: 8, rate: 0.45, kb: 200, cooldown: 2.4,
      skills: [{ id: 'paintSplash', color: GREEN, label: '물감·벽' }],
      desc: '물감을 뿌려 벽이나 상자를 만든다. 발판·구속 겸용.',
      draw: function (ctx, L) {
        U.rr(ctx, -14, -3.4, L * 0.62, 6.8, 3); fill(ctx, grad(ctx, 0, -3, L, 3, '#a8763a', '#6b4a2a')); stroke(ctx, '#3d2a16', 1);
        U.rr(ctx, L * 0.6, -5, 8, 10, 2); fill(ctx, '#c9d3e2'); stroke(ctx, '#6b7688', 1);
        var x = L * 0.68;
        path(ctx, [[x, -6], [L, -9], [L, 9], [x, 6]], '#e8508a');
        path(ctx, [[x, -3], [L * 0.95, -5], [L * 0.95, 5], [x, 3]], '#ffd166');
        circle(ctx, L + 2, -2, 2.4, '#4fd8ff');
      }
    },
    /* 31 */ {
      id: 'battleaxe', name: 'Battle Axe', ko: '전투 도끼', tier: 'S', cat: 'melee',
      reach: 84, dmg: 13, rate: 0.45, kb: 340, cooldown: 3,
      skills: [
        { id: 'battleThrow', color: RED, label: '부메랑 투척' },
        { id: 'battleDash', color: PURPLE, label: '충격파 돌진' },
        { id: 'battleWind', color: GREEN, label: '돌풍 장판' }
      ],
      desc: '폭풍의 전투 도끼. 투척·돌진·돌풍이 무작위로 충전.',
      draw: function (ctx, L) {
        line(ctx, -16, 0, L * 0.78, 0, '#4a3b2b', 5);
        var x = L * 0.76;
        [-1, 1].forEach(function (s) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.quadraticCurveTo(x + 8, s * 26, x + 26, s * 20);
          ctx.quadraticCurveTo(x + 16, s * 8, x + 12, 0);
          ctx.closePath();
          fill(ctx, grad(ctx, x, s * 26, x + 24, 0, '#dbe6f5', '#7c8aa0'));
          stroke(ctx, '#39424f', 1.2);
        });
        circle(ctx, x, 0, 4, '#c9a24a');
        ctx.shadowColor = '#49b7ff'; ctx.shadowBlur = 8;
        line(ctx, x + 4, -14, x + 12, -6, '#7fe0ff', 1.6);
        U.noGlow(ctx);
      }
    },
    /* 32 */ {
      id: 'armcannon', name: 'Arm Cannon', ko: '팔 캐논', tier: 'A', cat: 'ranged',
      reach: 36, dmg: 10, rate: 0.55, kb: 220, cooldown: 3,
      ranged: true,
      fire: { speed: 1500, r: 6, dmg: 10, style: 'plasma', life: 1.2, kb: 220 },
      skills: [
        { id: 'cannonCharged', color: RED, label: '차지 블래스터' },
        { id: 'cannonUpdraft', color: YELLOW, label: '상승 장판' },
        { id: 'cannonSticky', color: GREEN, label: '끈적 포탄' }
      ],
      desc: '팔에 달린 대포. 강력한 차지샷과 장판·끈적탄.',
      draw: function (ctx, L) {
        U.rr(ctx, -12, -11, L * 0.85, 22, 9); fill(ctx, grad(ctx, 0, -11, 0, 11, '#6b7a8c', '#2f3947')); stroke(ctx, '#151b24', 1.3);
        circle(ctx, L * 0.78, 0, 10, '#232c3a'); stroke(ctx, '#0f141b', 1.2);
        circle(ctx, L * 0.78, 0, 5, '#ff4d5e');
        U.rr(ctx, -14, -8, 10, 16, 4); fill(ctx, '#39424f');
        line(ctx, 0, -9, L * 0.6, -9, 'rgba(255,255,255,.25)', 2);
        path(ctx, [[L * 0.5, 10], [L * 0.56, 16], [L * 0.66, 16], [L * 0.7, 10]], '#39424f');
      }
    },
    /* 33 */ {
      id: 'cards', name: 'Cards', ko: '카드', tier: 'S', cat: 'ranged',
      reach: 32, dmg: 6, rate: 0.3, kb: 100, cooldown: 1.5,
      ranged: true,
      fire: { speed: 1300, r: 5, dmg: 6, style: 'card', life: 2.2, kb: 100, gravity: 220, spin: true },
      skills: [
        { id: 'cardBoom', color: RED, label: '폭발 카드' },
        { id: 'cardSwap', color: PURPLE, label: '위치 교환' },
        { id: 'cardBind', color: GREEN, label: '구속 카드' }
      ],
      desc: '포물선으로 날아가는 카드. 폭발·교환·구속 스킬.',
      draw: function (ctx, L, o) {
        var t = (o && o.time) || 0;
        for (var i = 0; i < 3; i++) {
          ctx.save();
          ctx.translate(8 + i * 7, 0);
          ctx.rotate(-0.35 + i * 0.35 + Math.sin(t * 2 + i) * 0.05);
          U.rr(ctx, -8, -12, 16, 24, 3); fill(ctx, i === 1 ? '#f4f7ff' : '#dfe6f5'); stroke(ctx, '#8d99ae', 1);
          ctx.fillStyle = i === 1 ? '#ff4d5e' : '#2a3242';
          ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(i === 1 ? '♦' : '♠', 0, 0);
          ctx.restore();
        }
      }
    },
    /* 34 */ {
      id: 'staff', name: 'Staff', ko: '봉', tier: 'B', cat: 'melee',
      reach: 104, dmg: 9, rate: 0.38, kb: 280, cooldown: 3,
      skills: [{ id: 'staffExtend', color: BLUE, label: '여의봉' }],
      desc: '긴 봉. 스킬로 무기가 순간적으로 길게 늘어난다.',
      draw: function (ctx, L) {
        var g = grad(ctx, 0, -4, 0, 4, '#8d99ae', '#3d4657');
        U.rr(ctx, -28, -3.4, L * 0.94, 6.8, 3); fill(ctx, g); stroke(ctx, '#20262f', 1.2);
        for (var i = 0; i < 4; i++) {
          var x = -22 + i * L * 0.26;
          U.rr(ctx, x, -4.6, 5, 9.2, 2); fill(ctx, i % 2 ? '#c9a24a' : '#e8c06a');
        }
        circle(ctx, L * 0.7, 0, 4, '#c9a24a');
      }
    },
    /* 35 */ {
      id: 'potion', name: 'Potion', ko: '물약', tier: 'A', cat: 'hybrid',
      reach: 40, dmg: 9, rate: 0.5, kb: 240, cooldown: 3,
      skills: [
        { id: 'potionGiant', color: PURPLE, label: '거대화 돌진' },
        { id: 'potionPoison', color: GREEN, label: '독 웅덩이' }
      ],
      desc: '거대화 돌진 또는 독 웅덩이. 물약이 몸집을 바꾼다.',
      draw: function (ctx, L) {
        var x = L * 0.36;
        path(ctx, [[x - 9, -16], [x + 9, -16], [x + 9, -8], [x + 14, 4], [x + 10, 16], [x - 10, 16], [x - 14, 4], [x - 9, -8]], 'rgba(200,230,255,.35)', '#8fc4e8', 1.3);
        path(ctx, [[x - 11, 2], [x + 11, 2], [x + 10, 15], [x - 10, 15]], '#8b3ce0');
        U.rr(ctx, x - 6, -22, 12, 8, 2); fill(ctx, '#c9a24a'); stroke(ctx, '#7a5c1e', 1);
        line(ctx, x - 8, -10, x - 8, 10, 'rgba(255,255,255,.5)', 1.6);
        circle(ctx, x - 5, 8, 1.8, 'rgba(255,255,255,.6)');
      }
    },
    /* 36 */ {
      id: 'crossbow', name: 'Crossbow', ko: '석궁', tier: 'C', cat: 'ranged',
      reach: 36, dmg: 9, rate: 0.55, kb: 180, cooldown: 3,
      ranged: true,
      fire: { speed: 1900, r: 3.2, dmg: 9, style: 'arrow', life: 2, gravity: 120, kb: 180 },
      skills: [
        { id: 'crossBurst', color: RED, label: '6방향 폭발' },
        { id: 'crossSmoke', color: PURPLE, label: '연막 넉백' }
      ],
      desc: '직선으로 날아가는 화살. 6방향 폭발과 연막 스킬.',
      draw: function (ctx, L) {
        U.rr(ctx, -12, -4, L * 0.9, 9, 3); fill(ctx, '#5b4025'); stroke(ctx, '#2d1f11', 1.2);
        var x = L * 0.55;
        ctx.beginPath(); ctx.moveTo(x - 4, -22); ctx.quadraticCurveTo(x + 14, 0, x - 4, 22);
        stroke(ctx, '#8d99ae', 4);
        line(ctx, x - 4, -22, x - 4, 22, 'rgba(255,255,255,.6)', 1.2);
        line(ctx, x - 4, 0, L * 1.1, 0, '#c9d3e2', 2);
        path(ctx, [[L * 1.1, 0], [L * 1.0, -1.6], [L * 1.0, 1.6]], '#e8eef8');
        circle(ctx, -4, 8, 3.4, '#c9a24a');
      }
    },
    /* 37 */ {
      id: 'harp', name: 'Harp', ko: '하프', tier: 'A', cat: 'ranged',
      reach: 42, dmg: 7, rate: 0.4, kb: 180, cooldown: 2,
      ranged: true,
      fire: { speed: 1300, r: 6, dmg: 7, style: 'note', life: 1.8, kb: 180, homing: 0.15 },
      skills: [
        { id: 'harpWave', color: RED, label: '음파' },
        { id: 'harpStun', color: PURPLE, label: '기절 음표' },
        { id: 'harpOrbit', color: GREEN, label: '공전 음표' }
      ],
      desc: '음표를 쏘는 하프. 음파·기절·공전 음표 스킬.',
      draw: function (ctx, L) {
        var x = L * 0.5;
        ctx.beginPath();
        ctx.moveTo(-6, 24);
        ctx.quadraticCurveTo(x + 22, 10, x + 8, -28);
        ctx.lineWidth = 6; ctx.strokeStyle = grad(ctx, 0, -28, x + 20, 24, '#e8c06a', '#8a5f16'); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-6, 24); ctx.quadraticCurveTo(x + 6, 0, x + 8, -28); ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 3; ctx.stroke();
        for (var i = 0; i < 6; i++) {
          var t = i / 5;
          line(ctx, -4 + t * (x + 4), 22 - t * 20, x + 6 - t * (x + 4) * 0.15, -26 + t * 46, 'rgba(255,255,255,.75)', 0.9);
        }
        circle(ctx, -8, 24, 5, '#8a5f16');
      }
    },
    /* 38 */ {
      id: 'lollipop', name: 'Lollipop', ko: '막대사탕', tier: 'B', cat: 'melee',
      reach: 46, dmg: 10, rate: 0.4, kb: 380, cooldown: 2,
      skills: [{ id: 'lolliGrab', color: PURPLE, label: '돌진 붙잡기' }],
      desc: '막대사탕. 스킬은 붙잡아 멀리 날려버리는 돌진.',
      draw: function (ctx, L) {
        U.rr(ctx, -18, -3, L * 0.62, 6, 3); fill(ctx, '#f4f7ff'); stroke(ctx, '#c7d3e6', 1);
        var x = L * 0.74;
        circle(ctx, x, 0, 16, grad(ctx, x - 16, -16, x + 16, 16, '#ff9ecb', '#e8185f'), '#8c0a30', 1.6);
        ctx.save(); ctx.translate(x, 0);
        ctx.beginPath();
        for (var i = 0; i < 40; i++) {
          var a = i / 40 * Math.PI * 6, r = 2 + a * 1.1;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
      }
    },
    /* 39 */ {
      id: 'lantern', name: 'Lantern', ko: '랜턴', tier: 'A', cat: 'hybrid',
      reach: 44, dmg: 8, rate: 0.5, kb: 200, cooldown: 2.6,
      skills: [
        { id: 'lanternBeam', color: RED, label: '관통 광선' },
        { id: 'lanternCage', color: PURPLE, label: '감옥' },
        { id: 'lanternRing', color: GREEN, label: '결계' }
      ],
      desc: '빛으로 공격하고 가두는 랜턴. 광선·감옥·결계.',
      draw: function (ctx, L) {
        var x = L * 0.5;
        ctx.beginPath(); ctx.arc(x, 0, 14, -Math.PI / 2, Math.PI / 2); ctx.strokeStyle = '#8a5f16'; ctx.lineWidth = 3; ctx.stroke();
        line(ctx, x, -18, x, -24, '#5b4025', 3);
        U.rr(ctx, x - 12, -13, 24, 26, 5); fill(ctx, 'rgba(255,190,80,.28)'); stroke(ctx, '#c9a24a', 2);
        circle(ctx, x, 0, 8, grad(ctx, x - 8, -8, x + 8, 8, '#fff6c9', '#ff9e2c'));
        ctx.shadowColor = '#ffb93d'; ctx.shadowBlur = 12;
        circle(ctx, x, 0, 4, '#fffbe8');
        U.noGlow(ctx);
        line(ctx, x - 12, -8, x + 12, -8, '#c9a24a', 1.6);
        line(ctx, x - 12, 8, x + 12, 8, '#c9a24a', 1.6);
        U.rr(ctx, -14, -3, 16, 6, 2); fill(ctx, '#5b6678');
      }
    },
    /* 40 */ {
      id: 'blades', name: 'Blades', ko: '블레이드', tier: 'A', cat: 'melee', hold: 'dual',
      reach: 48, dmg: 8, rate: 0.3, kb: 200, cooldown: 3,
      skills: [
        { id: 'bladesThrow', color: CYAN, label: '블레이드 투척' },
        { id: 'bladesChain', color: YELLOW, label: '전격 연결' }
      ],
      desc: '양손의 회전 블레이드. 투척과 전격 연결 스킬.',
      draw: function (ctx, L, o) {
        var x = L * 0.5, t = (o && o.time) || 0;
        ctx.save(); ctx.translate(x, 0); ctx.rotate(t * 8);
        circle(ctx, 0, 0, 13, 'rgba(80,120,160,.25)', null);
        for (var i = 0; i < 6; i++) {
          var a = i / 6 * Math.PI * 2;
          ctx.save(); ctx.rotate(a);
          path(ctx, [[4, -4], [15, -8], [17, 0], [15, 8], [4, 4]], grad(ctx, 4, 0, 17, 0, '#dff6ff', '#4fd8ff'), '#1b6b8c', 0.8);
          ctx.restore();
        }
        circle(ctx, 0, 0, 4, '#2a3242');
        ctx.restore();
        U.rr(ctx, -12, -4, 14, 8, 3); fill(ctx, '#39424f');
      }
    },
    /* 41 */ {
      id: 'magnet', name: 'Magnet', ko: '자석', tier: 'B', cat: 'hybrid',
      reach: 42, dmg: 7, rate: 0.45, kb: 160, cooldown: 2.6,
      skills: [
        { id: 'magnetThrow', color: RED, label: '자석 투척' },
        { id: 'magnetPull', color: PURPLE, label: '끌어오기' },
        { id: 'magnetHold', color: GREEN, label: '속박 영역' }
      ],
      desc: '적과 투사체를 끌어당기는 자석. 세 가지 자력 스킬.',
      draw: function (ctx, L) {
        var x = L * 0.42;
        ctx.lineWidth = 14;
        ctx.strokeStyle = grad(ctx, x - 16, 0, x + 16, 0, '#e8384a', '#8c1020');
        ctx.beginPath(); ctx.arc(x, 0, 16, Math.PI * 0.15, Math.PI * 0.85, true); ctx.stroke();
        ctx.strokeStyle = '#dfe8f7'; ctx.lineWidth = 14;
        line(ctx, x - 15, -8, x - 15, -20, '#dfe8f7', 14);
        line(ctx, x + 15, -8, x + 15, -20, '#dfe8f7', 14);
        circle(ctx, x - 15, -22, 7, '#4fd8ff');
        circle(ctx, x + 15, -22, 7, '#4fd8ff');
        U.rr(ctx, -14, -4, 16, 8, 3); fill(ctx, '#5b6678');
      }
    },
    /* 42 */ {
      id: 'snowflake', name: 'Snowflake', ko: '눈송이', tier: 'A', cat: 'melee',
      reach: 72, dmg: 11, rate: 0.55, kb: 300, cooldown: 3,
      skills: [{ id: 'snowIceWall', color: CYAN, label: '얼음 장벽' }],
      desc: '눈송이 막대. 스킬은 전방으로 뻗는 얼음 장벽.',
      draw: function (ctx, L) {
        line(ctx, -16, 0, L * 0.72, 0, '#6b8aa8', 4.5);
        var x = L * 0.78;
        ctx.save(); ctx.translate(x, 0);
        for (var i = 0; i < 6; i++) {
          ctx.save(); ctx.rotate(i / 6 * Math.PI * 2);
          line(ctx, 0, 0, 16, 0, '#dff6ff', 2.4);
          line(ctx, 9, 0, 13, -5, '#b7e8ff', 1.6);
          line(ctx, 9, 0, 13, 5, '#b7e8ff', 1.6);
          ctx.restore();
        }
        circle(ctx, 0, 0, 4, '#ffffff');
        ctx.restore();
        circle(ctx, -17, 0, 3.4, '#c9a24a');
      }
    },
    /* 43 */ {
      id: 'dualsaber', name: 'Dual Saber', ko: '쌍 광선검', tier: 'A', cat: 'melee', hold: 'dual',
      reach: 86, dmg: 11, rate: 0.3, kb: 260, cooldown: 3,
      skills: [
        { id: 'dualOrb', color: BLUE, label: '에너지 구체' },
        { id: 'dualNova', color: YELLOW, label: '전격 노바' }
      ],
      desc: '양손 광선검. 구체 발사와 전방위 전격 노바.',
      draw: function (ctx, L) {
        U.rr(ctx, -16, -4, 18, 8, 4); fill(ctx, '#b8c4d8'); stroke(ctx, '#5b6678', 1.2);
        ctx.shadowColor = '#a06bff'; ctx.shadowBlur = 12;
        U.rr(ctx, 0, -4.4, L - 6, 8.8, 4.4); fill(ctx, grad(ctx, 0, 0, L, 0, '#f0e6ff', '#a06bff'));
        U.rr(ctx, 3, -1.8, L - 12, 3.6, 1.8); fill(ctx, '#ffffff');
        U.noGlow(ctx);
      }
    },
    /* 44 */ {
      id: 'flashlight', name: 'Flashlight', ko: '손전등', tier: 'A', cat: 'ranged',
      reach: 30, dmg: 4, rate: 0.16, kb: 60, cooldown: 3,
      skills: [
        { id: 'flashPush', color: RED, label: '밀치기 광선' },
        { id: 'flashStun', color: YELLOW, label: '마비 광선' }
      ],
      desc: '연사 레이저. 밀치기 또는 마비 광선 스킬.',
      draw: function (ctx, L) {
        U.rr(ctx, -14, -8, L * 0.8, 16, 5); fill(ctx, grad(ctx, 0, -8, 0, 8, '#5b6678', '#232c3a')); stroke(ctx, '#11161e', 1.3);
        U.rr(ctx, L * 0.62, -11, 8, 22, 3); fill(ctx, '#8d99ae'); stroke(ctx, '#39424f', 1);
        circle(ctx, L * 0.76, 0, 8, grad(ctx, L * 0.7, -8, L * 0.82, 8, '#ffffff', '#ffe9a8'), '#c9a24a', 1.2);
        U.rr(ctx, -8, -7, 8, 14, 2); fill(ctx, '#c94b3a');
        line(ctx, -2, -8, L * 0.4, -8, 'rgba(255,255,255,.2)', 1.6);
      }
    },
    /* 45 */ {
      id: 'hoverboard', name: 'Hoverboard', ko: '호버보드', tier: 'S', cat: 'melee', hold: 'feet',
      reach: 54, dmg: 8, rate: 0.5, kb: 280, cooldown: 2,
      skills: [{ id: 'hoverRide', color: CYAN, label: '비행' }],
      desc: '타고 날아다니는 보드. 스킬로 하늘을 가른다.',
      draw: function (ctx, L) {
        var x = L * 0.4;
        ctx.save(); ctx.translate(x, 0);
        U.rr(ctx, -24, -4, 48, 8, 4); fill(ctx, grad(ctx, -24, -4, 24, 4, '#4fd8ff', '#1b6b8c')); stroke(ctx, '#0d3d52', 1.2);
        U.rr(ctx, -18, -2, 36, 4, 2); fill(ctx, '#eafcff');
        ctx.shadowColor = '#4fd8ff'; ctx.shadowBlur = 14;
        U.rr(ctx, -14, 4, 28, 4, 2); fill(ctx, 'rgba(79,216,255,.8)');
        U.noGlow(ctx);
        ctx.restore();
      }
    },
    /* 46 */ {
      id: 'shell', name: 'Shell', ko: '등껍질', tier: 'A', cat: 'hybrid',
      reach: 36, dmg: 9, rate: 0.5, kb: 260, cooldown: 2,
      skills: [
        { id: 'shellHoming', color: RED, label: '유도 등껍질' },
        { id: 'shellControl', color: BLUE, label: '조종 등껍질' },
        { id: 'shellDash', color: GREEN, label: '돌진 등껍질' }
      ],
      desc: '던져 굴리는 등껍질. 유도·조종·돌진 세 가지 스킬.',
      draw: function (ctx, L) {
        var x = L * 0.52;
        ctx.beginPath(); ctx.ellipse(x, 0, 16, 13, 0, Math.PI, 0); ctx.closePath();
        fill(ctx, grad(ctx, x - 16, -13, x + 16, 6, '#4bd07f', '#137a3c')); stroke(ctx, '#0a4a24', 1.4);
        U.rr(ctx, x - 17, -2, 34, 6, 3); fill(ctx, '#f4f7ff'); stroke(ctx, '#9fb0c8', 1);
        for (var i = 0; i < 4; i++) circle(ctx, x - 9 + i * 6, -5 + (i % 2) * 3, 2, 'rgba(10,74,36,.55)');
        line(ctx, x - 10, -11, x + 2, -11, 'rgba(255,255,255,.4)', 2);
      }
    },
    /* 47 */ {
      id: 'lightwheel', name: 'Light Wheel', ko: '빛 바퀴', tier: 'A', cat: 'melee', hold: 'feet',
      reach: 44, dmg: 7, rate: 0.3, kb: 200, cooldown: 3,
      skills: [{ id: 'wheelBoost', color: CYAN, label: '가속 바퀴' }],
      desc: '발과 손에 빛나는 바퀴. 스킬로 고속 회전 가속.',
      draw: function (ctx, L, o) {
        var x = L * 0.4, t = (o && o.time) || 0;
        ctx.save(); ctx.translate(x, 0); ctx.rotate(t * 9);
        circle(ctx, 0, 0, 14, 'rgba(79,216,255,.18)');
        circle(ctx, 0, 0, 14, null, '#4fd8ff', 2.4);
        for (var i = 0; i < 4; i++) {
          var a = i / 4 * Math.PI * 2;
          line(ctx, 0, 0, Math.cos(a) * 12, Math.sin(a) * 12, '#bff0ff', 2.2);
        }
        circle(ctx, 0, 0, 4, '#eafcff');
        ctx.restore();
      }
    },
    /* 48 */ {
      id: 'wrench', name: 'Wrench', ko: '렌치', tier: 'A', cat: 'melee',
      reach: 46, dmg: 9, rate: 0.5, kb: 220, cooldown: 3,
      skills: [{ id: 'wrenchDrone', color: BLUE, label: '드론 소환' }],
      desc: '드론을 소환해 자동 사격. 최대 2대까지.',
      draw: function (ctx, L) {
        var x = L * 0.6;
        U.rr(ctx, -14, -3, L * 0.7, 6, 3); fill(ctx, grad(ctx, 0, -3, L, 3, '#aab6c8', '#5b6678')); stroke(ctx, '#2a3242', 1);
        ctx.beginPath();
        ctx.moveTo(x, -3);
        ctx.lineTo(x + 14, -14);
        ctx.lineTo(x + 20, -10);
        ctx.lineTo(x + 10, 0);
        ctx.lineTo(x + 20, 10);
        ctx.lineTo(x + 14, 14);
        ctx.lineTo(x, 3);
        ctx.closePath();
        fill(ctx, '#c9d3e2'); stroke(ctx, '#39424f', 1.2);
        circle(ctx, 2, 0, 3.4, '#4fd8ff');
      }
    },
    /* 49 */ {
      id: 'spring', name: 'Spring', ko: '스프링', tier: 'B', cat: 'melee',
      reach: 48, dmg: 9, rate: 0.4, kb: 240, cooldown: 3,
      skills: [
        { id: 'springExtend', color: RED, label: '스프링 사출' },
        { id: 'springPlatform', color: PURPLE, label: '공중 발판' },
        { id: 'springGrenade', color: GREEN, label: '튕기는 유탄' }
      ],
      desc: '스프링 무기. 사출·발판·유탄 세 가지 스킬.',
      draw: function (ctx, L) {
        U.rr(ctx, -12, -6, 12, 12, 3); fill(ctx, '#39424f');
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (var i = 0; i < 8; i++) {
          var x = L * (i + 0.5) / 8;
          ctx.lineTo(x, (i % 2 ? 1 : -1) * 8);
        }
        stroke(ctx, '#c9d3e2', 2.4);
        U.rr(ctx, L - 4, -12, 8, 24, 3); fill(ctx, grad(ctx, L, -12, L + 6, 12, '#d7deea', '#7c879a')); stroke(ctx, '#39424f', 1.2);
      }
    },
    /* 50 */ {
      id: 'soap', name: 'Soap', ko: '비누', tier: 'S', cat: 'hybrid',
      reach: 40, dmg: 7, rate: 0.4, kb: 240, cooldown: 2,
      skills: [
        { id: 'soapBubbles', color: RED, label: '미끄러운 거품' },
        { id: 'soapDash', color: PURPLE, label: '무적 돌진' },
        { id: 'soapShield', color: GREEN, label: '거품 보호막' }
      ],
      desc: '미끄러운 거품과 무적 돌진, 보호막까지 갖춘 생존 무기.',
      draw: function (ctx, L) {
        var x = L * 0.42;
        U.rr(ctx, x - 16, -10, 32, 20, 9); fill(ctx, grad(ctx, x - 16, -10, x + 16, 10, '#fff3c4', '#ffd166')); stroke(ctx, '#c9a24a', 1.2);
        line(ctx, x - 10, -4, x + 8, -4, 'rgba(255,255,255,.6)', 2);
        circle(ctx, x + 16, -14, 5, 'rgba(180,230,255,.5)', 'rgba(255,255,255,.8)', 1);
        circle(ctx, x + 20, 4, 7, 'rgba(255,190,220,.35)', 'rgba(255,255,255,.7)', 1);
        circle(ctx, x - 20, -12, 4, 'rgba(180,255,220,.4)', 'rgba(255,255,255,.6)', 1);
      }
    },
    /* 51 */ {
      id: 'plasmaguns', name: 'Plasma Guns', ko: '플라즈마 건', tier: 'S', cat: 'ranged', hold: 'dual',
      reach: 32, dmg: 8, rate: 0.24, kb: 140, cooldown: 2,
      ranged: true,
      fire: { speed: 1900, r: 4, dmg: 8, style: 'plasma', life: 1.1, kb: 140 },
      skills: [
        { id: 'plasmaBarrage', color: RED, label: '전방 난사' },
        { id: 'plasmaBoth', color: GREEN, label: '양방향 난사' }
      ],
      desc: '양손 플라즈마 건. 반동을 이용한 공중 기동도 가능.',
      draw: function (ctx, L) {
        U.rr(ctx, -10, -9, L * 0.85, 18, 6); fill(ctx, grad(ctx, 0, -9, 0, 9, '#5b7c8c', '#1b2a33')); stroke(ctx, '#0d161c', 1.3);
        circle(ctx, L * 0.7, 0, 8, '#232c3a');
        circle(ctx, L * 0.7, 0, 4.5, '#49b7ff');
        ctx.shadowColor = '#49b7ff'; ctx.shadowBlur = 10;
        circle(ctx, L * 0.7, 0, 2.4, '#eafcff');
        U.noGlow(ctx);
        line(ctx, -4, -7, L * 0.4, -7, 'rgba(255,255,255,.25)', 1.6);
        path(ctx, [[0, 8], [4, 16], [12, 16], [14, 8]], '#2a3242');
      }
    },
    /* 52 */ {
      id: 'fan', name: 'Fan', ko: '부채', tier: 'B', cat: 'hybrid',
      reach: 46, dmg: 7, rate: 0.4, kb: 200, cooldown: 2.5,
      skills: [
        { id: 'fanGust', color: BLUE, label: '돌풍' },
        { id: 'fanTornado', color: RED, label: '토네이도' }
      ],
      desc: '부채로 돌풍과 토네이도를 일으킨다.',
      draw: function (ctx, L) {
        var x = L * 0.55;
        ctx.save(); ctx.translate(-6, 0); ctx.rotate(-0.25);
        for (var i = 0; i < 9; i++) {
          var a = -0.7 + i / 8 * 1.4;
          path(ctx, [[0, 0], [Math.cos(a) * x, Math.sin(a) * x * 0.9], [Math.cos(a + 0.08) * x, Math.sin(a + 0.08) * x * 0.9]], null, 'rgba(255,255,255,.18)', 5);
        }
        path(ctx, [[0, 0], [x * 0.95, -x * 0.5], [x, 0], [x * 0.95, x * 0.5]], grad(ctx, 0, 0, x, 0, '#f4f7ff', '#c7a2e0'), '#8c6aa8', 1.2);
        for (var k = 0; k < 6; k++) line(ctx, 0, 0, x * 0.9, (-x * 0.42) + k * x * 0.17, 'rgba(140,106,168,.5)', 0.8);
        circle(ctx, 0, 0, 4, '#5b4025');
        ctx.restore();
      }
    },
    /* 53 */ {
      id: 'yoyo', name: 'Yoyo', ko: '요요', tier: 'A', cat: 'hybrid',
      reach: 52, dmg: 9, rate: 0.4, kb: 240, cooldown: 2,
      skills: [
        { id: 'yoyoPull', color: RED, label: '끌어차기' },
        { id: 'yoyoZone', color: BLUE, label: '자동 방어 영역' }
      ],
      desc: '던지고 끌어차는 요요. 자동 공격 영역도 펼친다.',
      draw: function (ctx, L, o) {
        var t = (o && o.time) || 0;
        line(ctx, 0, 0, L * 0.7, 0, 'rgba(255,255,255,.7)', 1.2);
        var x = L * 0.78;
        ctx.save(); ctx.translate(x, Math.sin(t * 8) * 2); ctx.rotate(t * 5);
        circle(ctx, 0, 0, 13, grad(ctx, -13, -13, 13, 13, '#ff5e7a', '#a8122c'), '#5c0616', 1.4);
        circle(ctx, 0, 0, 9, '#ffe38a');
        circle(ctx, 0, 0, 5, '#a8122c');
        ctx.restore();
      }
    },
    /* 54 */ {
      id: 'shovel', name: 'Shovel', ko: '삽', tier: 'S', cat: 'melee',
      reach: 62, dmg: 11, rate: 0.5, kb: 300, cooldown: 2,
      skills: [
        { id: 'shovelThrow', color: RED, label: '삽 3개 투척' },
        { id: 'shovelDrill', color: PURPLE, label: '드릴 비행' }
      ],
      desc: '삽. 3연 투척과 지면을 뚫는 드릴 비행 스킬.',
      draw: function (ctx, L) {
        line(ctx, -14, 0, L * 0.68, 0, '#6b4a2a', 4.5);
        var x = L * 0.68;
        path(ctx, [[x, -9], [L, -12], [L + 4, 0], [L, 12], [x, 9]], grad(ctx, x, -12, L, 12, '#d7deea', '#7c879a'), '#39424f', 1.2);
        line(ctx, x + 4, -6, L - 2, -7, 'rgba(255,255,255,.6)', 1.4);
        U.rr(ctx, -16, -4, 6, 8, 2); fill(ctx, '#5b6678');
      }
    },
    /* 55 */ {
      id: 'umbrella', name: 'Umbrella', ko: '우산', tier: 'S', cat: 'melee',
      reach: 68, dmg: 9, rate: 0.4, kb: 240, cooldown: 2.5,
      skills: [
        { id: 'umbrellaGlide', color: GREEN, label: '활공' },
        { id: 'umbrellaWater', color: RED, label: '물줄기' },
        { id: 'umbrellaSpin', color: PURPLE, label: '회전 우산' }
      ],
      desc: '활공과 물줄기, 회전 공격까지 가능한 만능 우산.',
      draw: function (ctx, L) {
        var x = L * 0.5;
        ctx.beginPath();
        ctx.moveTo(x - 28, 2);
        ctx.quadraticCurveTo(x, -30, x + 28, 2);
        ctx.quadraticCurveTo(x + 14, -4, x, 0);
        ctx.quadraticCurveTo(x - 14, -4, x - 28, 2);
        ctx.closePath();
        fill(ctx, grad(ctx, x - 28, -20, x + 28, 2, '#ff6b78', '#a8122c')); stroke(ctx, '#5c0616', 1.2);
        for (var i = 0; i < 5; i++) {
          line(ctx, x - 24 + i * 12, 0, x - 8 + i * 4, -22 + Math.abs(i - 2) * 4, 'rgba(255,255,255,.35)', 1);
        }
        line(ctx, x, 0, x + 2, 28, '#5b6678', 2.4);
        ctx.beginPath(); ctx.arc(x + 4, 28, 5, 0, Math.PI, false); stroke(ctx, '#5b6678', 2.4);
        U.rr(ctx, -12, -2.4, 14, 5, 2); fill(ctx, '#8b5a2b');
      }
    },
    /* 56 */ {
      id: 'atom', name: 'Atom', ko: '원자', tier: 'B', cat: 'hybrid',
      reach: 40, dmg: 7, rate: 0.45, kb: 160, cooldown: 3,
      skills: [
        { id: 'atomGrow', color: RED, label: '거대화 광선' },
        { id: 'atomShrink', color: GREEN, label: '축소 광선' },
        { id: 'atomOrbit', color: PURPLE, label: '원자 궤도' }
      ],
      desc: '크기를 바꾸는 원자 무기. 거대화·축소·궤도 스킬.',
      draw: function (ctx, L, o) {
        var x = L * 0.55, t = (o && o.time) || 0;
        ctx.save(); ctx.translate(x, 0); ctx.rotate(t * 1.5);
        ctx.save(); ctx.rotate(0.5);
        ctx.beginPath(); ctx.ellipse(0, 0, 20, 7, 0, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(79,216,255,.8)'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.restore();
        ctx.save(); ctx.rotate(-0.5);
        ctx.beginPath(); ctx.ellipse(0, 0, 20, 7, 0, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(255,110,199,.8)'; ctx.stroke();
        ctx.restore();
        circle(ctx, 0, 0, 7, grad(ctx, -7, -7, 7, 7, '#fff6c9', '#ff9e2c'), '#a8720a', 1.2);
        circle(ctx, 20, 0, 3, '#4fd8ff');
        ctx.restore();
        U.rr(ctx, -14, -3, 16, 6, 2); fill(ctx, '#5b6678');
      }
    },
    /* 57 */ {
      id: 'slingshot', name: 'Slingshot', ko: '새총', tier: 'A', cat: 'ranged',
      reach: 36, dmg: 8, rate: 0.45, kb: 200, cooldown: 2.5,
      ranged: true,
      fire: { speed: 1600, r: 4, dmg: 8, style: 'pebble', life: 2, gravity: 300, kb: 200 },
      skills: [
        { id: 'slingBand', color: GREEN, label: '고무줄' },
        { id: 'slingRocket', color: RED, label: '끌고 가는 로켓' },
        { id: 'slingBoulder', color: PURPLE, label: '튕기는 바위' }
      ],
      desc: '새총. 고무줄·로켓·바위로 상대 기동을 방해한다.',
      draw: function (ctx, L) {
        var x = L * 0.5;
        line(ctx, -8, 0, x * 0.7, 0, '#6b4a2a', 5);
        line(ctx, x * 0.7, 0, x * 0.85, -16, '#8b5a2b', 4);
        line(ctx, x * 0.7, 0, x * 0.85, 16, '#8b5a2b', 4);
        ctx.beginPath(); ctx.moveTo(x * 0.85, -16); ctx.quadraticCurveTo(x - 6, 0, x * 0.85, 16);
        stroke(ctx, 'rgba(255,255,255,.6)', 1.4);
        path(ctx, [[x - 10, -5], [x - 2, 0], [x - 10, 5]], '#8b5a2b');
      }
    },
    /* 58 */ {
      id: 'trident', name: 'Trident', ko: '삼지창', tier: 'S', cat: 'melee',
      reach: 104, dmg: 12, rate: 0.4, kb: 320, cooldown: 4, hold: 'both',
      skills: [
        { id: 'tridentWave', color: BLUE, label: '파도 돌진' },
        { id: 'tridentFish', color: PINK, label: '물고기 소환' },
        { id: 'tridentThrow', color: RED, label: '삼지창 투척' }
      ],
      desc: '바다의 삼지창. 파도·물고기·투척 세 가지 스킬.',
      draw: function (ctx, L) {
        line(ctx, -26, 0, L * 0.8, 0, '#2f6b8c', 5);
        line(ctx, -26, -1.4, L * 0.8, -1.4, '#7fd4ff', 1.4);
        var x = L * 0.8;
        U.rr(ctx, x - 4, -9, 8, 18, 2); fill(ctx, '#c9a24a');
        [-10, 0, 10].forEach(function (o, i) {
          var ex = L * (i === 1 ? 1 : 0.9);
          line(ctx, x, o * 0.05, ex, o, '#8fe8ff', 3);
          path(ctx, [[ex, o], [ex - 8, o - 3], [ex - 8, o + 3]], '#dffbff');
        });
      }
    },
    /* 59 */ {
      id: 'rapier', name: 'Rapier', ko: '레이피어', tier: 'A', cat: 'melee',
      reach: 88, dmg: 10, rate: 0.28, kb: 240, cooldown: 2.4,
      skills: [
        { id: 'rapierLunge', color: RED, label: '롱 런지' },
        { id: 'rapierParry', color: GREEN, label: '패링 돌진' },
        { id: 'rapierBlink', color: PINK, label: '블링크' }
      ],
      desc: '가느다란 레이피어. 세 가지 돌진 스킬로 기동한다.',
      draw: function (ctx, L) {
        U.rr(ctx, -16, -3, 18, 6, 3); fill(ctx, '#3a2a1a'); stroke(ctx, '#1e140a', 1);
        circle(ctx, 0, 0, 6, null, '#c9a24a', 1.6);
        line(ctx, 2, 0, L, 0, grad(ctx, 0, 0, L, 0, '#f4f9ff', '#9fb0c8'), 2.4);
        path(ctx, [[L, 0], [L - 10, -2], [L - 10, 2]], '#e8eef8');
        circle(ctx, 6, 0, 2, '#c9a24a');
      }
    },
    /* 60 */ {
      id: 'nunchaku', name: 'Nunchaku', ko: '쌍절곤', tier: 'A', cat: 'melee',
      reach: 48, dmg: 8, rate: 0.22, kb: 200, cooldown: 2,
      skills: [
        { id: 'nunchThrust', color: RED, label: '연속 찌르기' },
        { id: 'nunchOrbit', color: GREEN, label: '회전 방어' }
      ],
      desc: '빠른 쌍절곤. 연속 찌르기와 회전 방어 스킬.',
      draw: function (ctx, L, o) {
        var t = (o && o.time) || 0;
        U.rr(ctx, -12, -2.6, 20, 5.2, 2.6); fill(ctx, '#3a2a1a'); stroke(ctx, '#1e140a', 1);
        var x = 10;
        ctx.beginPath(); ctx.moveTo(x, 0);
        ctx.quadraticCurveTo(x + 8, Math.sin(t * 6) * 6, x + 16, 0);
        stroke(ctx, '#c9d3e2', 1.4);
        ctx.save(); ctx.translate(x + 16, 0); ctx.rotate(-0.5 + Math.sin(t * 6) * 0.2);
        U.rr(ctx, 0, -2.6, L * 0.7, 5.2, 2.6); fill(ctx, grad(ctx, 0, -2, L, 2, '#a8763a', '#5b3a1a')); stroke(ctx, '#1e140a', 1);
        ctx.restore();
      }
    },
    /* 61 */ {
      id: 'snowball', name: 'Snowball', ko: '눈덩이', tier: 'S', cat: 'ranged',
      reach: 34, dmg: 9, rate: 0.6, kb: 300, cooldown: 2,
      ranged: true,
      fire: { speed: 1250, r: 7, dmg: 9, style: 'snowball', life: 2.4, gravity: 420, kb: 300, grow: true },
      skills: [{ id: 'snowballRoll', color: CYAN, label: '거대 눈덩이' }],
      desc: '굴릴수록 커지는 눈덩이. 두 개가 합쳐지면 눈사람.',
      draw: function (ctx, L) {
        var x = L * 0.5;
        circle(ctx, x, 0, 12, grad(ctx, x - 12, -12, x + 12, 12, '#ffffff', '#c7e6f7'), '#9fc8dd', 1.2);
        circle(ctx, x - 4, -4, 3, 'rgba(255,255,255,.9)');
        circle(ctx, x + 4, 3, 2, 'rgba(200,235,250,.8)');
        U.rr(ctx, -14, -4, 16, 8, 3); fill(ctx, '#dfe8f7');
      }
    },
    /* 62 */ {
      id: 'thunderbolt', name: 'Thunderbolt', ko: '번개', tier: 'A', cat: 'ranged',
      reach: 40, dmg: 11, rate: 0.7, kb: 320, cooldown: 3,
      skills: [
        { id: 'thunderBolt', color: YELLOW, label: '번개 투척' },
        { id: 'thunderCloud', color: BLUE, label: '먹구름 비행' }
      ],
      desc: '번개를 던진다. 파란 스킬은 먹구름을 타고 날아다닌다.',
      draw: function (ctx, L) {
        var x = L * 0.5;
        U.rr(ctx, -14, -4, 24, 8, 4); fill(ctx, '#5b6678');
        ctx.save(); ctx.translate(x + 6, 0);
        path(ctx, [[0, -26], [10, -8], [2, -6], [12, 8], [-2, 4], [6, 22], [-10, -2], [-2, -4], [-12, -24]], '#ffe14d', '#a8720a', 1.2);
        ctx.shadowColor = '#ffe14d'; ctx.shadowBlur = 14;
        path(ctx, [[-2, -20], [6, -8], [0, -6], [8, 4]], null, '#fffbe0', 2);
        U.noGlow(ctx);
        ctx.restore();
      }
    },
    /* 63 */ {
      id: 'basketball', name: 'Basketball', ko: '농구공', tier: 'S', cat: 'hybrid',
      reach: 36, dmg: 10, rate: 0.5, kb: 280, cooldown: 2,
      skills: [
        { id: 'basketThrow', color: RED, label: '공 투척' },
        { id: 'basketDribble', color: GREEN, label: '드리블 충격파' },
        { id: 'basketDive', color: PURPLE, label: '다이빙' }
      ],
      desc: '던지고 튀기고 내려찍는 농구공. 3가지 스킬.',
      draw: function (ctx, L) {
        var x = L * 0.55;
        circle(ctx, x, 0, 14, grad(ctx, x - 14, -14, x + 14, 14, '#ffb04d', '#c25a0a'), '#7a3403', 1.4);
        line(ctx, x - 14, 0, x + 14, 0, '#5c2603', 1.2);
        line(ctx, x, -14, x, 14, '#5c2603', 1.2);
        ctx.beginPath(); ctx.ellipse(x, 0, 5, 14, 0, 0, Math.PI * 2); stroke(ctx, '#5c2603', 1.2);
        ctx.beginPath(); ctx.ellipse(x, 0, 14, 5, 0, 0, Math.PI * 2); stroke(ctx, '#5c2603', 1.2);
      }
    },
    /* 64 */ {
      id: 'football', name: 'Football', ko: '축구공', tier: 'B', cat: 'hybrid',
      reach: 36, dmg: 9, rate: 0.5, kb: 280, cooldown: 2,
      skills: [
        { id: 'footGoal', color: PURPLE, label: '골대 소환' },
        { id: 'footKick', color: RED, label: '차징 슛' }
      ],
      desc: '차서 날리는 축구공. 골대를 세워 길을 막는다.',
      draw: function (ctx, L) {
        var x = L * 0.55;
        circle(ctx, x, 0, 13, grad(ctx, x - 13, -13, x + 13, 13, '#ffffff', '#c7d3e6'), '#8d99ae', 1.2);
        for (var i = 0; i < 5; i++) {
          var a = i / 5 * Math.PI * 2 - 0.3;
          path(ctx, [[x + Math.cos(a) * 4, Math.sin(a) * 4], [x + Math.cos(a + 0.5) * 8, Math.sin(a + 0.5) * 8], [x + Math.cos(a + 0.9) * 4, Math.sin(a + 0.9) * 4], [x + Math.cos(a + 0.45) * 1.6, Math.sin(a + 0.45) * 1.6]], '#22282f');
        }
      }
    },
    /* 65 */ {
      id: 'laptop', name: 'Laptop', ko: '노트북', tier: 'B', cat: 'ranged',
      reach: 34, dmg: 8, rate: 0.5, kb: 180, cooldown: 3,
      ranged: true,
      fire: { speed: 1500, r: 4, dmg: 8, style: 'cursor', life: 1.6, kb: 180, homing: 0.2 },
      skills: [
        { id: 'laptopCursor', color: RED, label: '커서 폭발' },
        { id: 'laptopGrab', color: GREEN, label: '커서 잡기' },
        { id: 'laptopBin', color: PURPLE, label: '휴지통' }
      ],
      desc: '커서를 날려 공격. 잡기와 휴지통 가두기 스킬.',
      draw: function (ctx, L) {
        var x = L * 0.5;
        path(ctx, [[x - 16, -2], [x + 10, -2], [x + 16, 12], [x - 22, 12]], '#39424f');
        U.rr(ctx, x - 16, -20, 28, 18, 2); fill(ctx, grad(ctx, x - 16, -20, x + 12, -2, '#2f3947', '#161c26')); stroke(ctx, '#0c1016', 1.2);
        ctx.fillStyle = '#4fd8ff'; ctx.fillRect(x - 12, -17, 8, 2);
        ctx.fillStyle = '#7fe0ff'; ctx.fillRect(x - 12, -13, 14, 1.6);
        ctx.fillStyle = '#ff9e2c'; ctx.fillRect(x - 12, -9, 6, 1.6);
        circle(ctx, x + 4, -12, 3, '#39e08b');
        U.rr(ctx, -12, -3, 14, 6, 2); fill(ctx, '#5b6678');
      }
    },
    /* 66 */ {
      id: 'kunai', name: 'Kunai', ko: '쿠나이', tier: 'A', cat: 'melee',
      reach: 38, dmg: 9, rate: 0.26, kb: 180, cooldown: 2.5,
      skills: [
        { id: 'kunaiThrow', color: PURPLE, label: '표창 워프' }
      ],
      desc: '닌자의 쿠나이. 던진 지점으로 순간이동한다.',
      draw: function (ctx, L) {
        U.rr(ctx, -10, -2.4, 14, 4.8, 2); fill(ctx, '#2b3444');
        circle(ctx, -12, 0, 3.4, null, '#8d99ae', 1.6);
        path(ctx, [[0, -5], [L * 0.7, -4], [L, 0], [L * 0.7, 4], [0, 5]], grad(ctx, 0, 0, L, 0, '#e8eef8', '#7c879a'), '#39424f', 1.2);
        line(ctx, 3, 0, L * 0.86, 0, 'rgba(255,255,255,.7)', 1);
      }
    }
  ];

  /* ------------------------------------------------------------
     finalise
     ------------------------------------------------------------ */
  // unarmed is always available outside the 66-weapon pool
  var unarmed = {
    id: 'unarmed', name: 'Unarmed', ko: '\uB9E8\uC190', tier: '-', cat: 'melee',
    reach: 26, dmg: 5, rate: 0.36, kb: 190, cooldown: 3.4, hold: 'dual',
    skills: [],
    desc: '\uB9E8\uC190\uACFC \uBC1C\uCC28\uAE30\uB85C \uC2F8\uC6B0\uB294 \uAE30\uBCF8 \uACA9\uD22C. \uBB34\uAE30\uB97C \uBAA8\uB450 \uAEB8\uBA74 \uC774 \uBAA8\uB4DC\uB85C \uB300\uC804\uD569\uB2C8\uB2E4.',
    draw: function (ctx, L) {
      var x = L * 0.55;
      U.rr(ctx, x - 8, -9, 20, 18, 8);
      fill(ctx, grad(ctx, x - 8, -9, x + 12, 9, '#f4f7ff', '#9fb0c8'));
      stroke(ctx, '#5b6678', 1.4);
      U.rr(ctx, x + 2, -5, 10, 10, 4); fill(ctx, '#e8eef8');
      U.rr(ctx, -10, -5, 12, 10, 4); fill(ctx, '#dfe8f7'); stroke(ctx, '#9fb0c8', 1);
    }
  };
  W.byId.unarmed = unarmed;
  W.unarmed = unarmed;

  defs.forEach(function (d, i) {
    d.index = i;
    if (!d.hold) d.hold = 'hand';
    if (!d.cat) d.cat = 'melee';
    if (!d.skills) d.skills = [];
    d.skills.forEach(function (s) {
      s.colorName = s.color;
    });
    W.list.push(d);
    W.byId[d.id] = d;
  });

  W.randomIds = function (pool) {
    if (!pool || !pool.length) return W.list.map(function (w) { return w.id; });
    return pool;
  };

  /* icon render helper (menu, badges) */
  W.drawIcon = function (ctx, id, size, time) {
    var w = W.byId[id];
    ctx.save();
    ctx.clearRect(0, 0, size, size);
    var L = size * 0.72;
    ctx.translate(size * 0.14, size * 0.58);
    ctx.rotate(-0.5);
    ctx.lineJoin = 'round';
    if (w) w.draw(ctx, L, { time: time || 0 });
    ctx.restore();
  };
})();
