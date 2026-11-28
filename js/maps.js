/* ============================================================
   maps.js — 21 arenas with themed backgrounds, moving platforms
   world space: 1600 x 900, y grows downward
   ============================================================ */
(function () {
  'use strict';
  var SD = window.SD, U = SD.U;
  var M = (SD.Maps = { list: [], byId: {} });

  var W = 1600, H = 900;

  /* ---------------- platform factory ---------------- */
  M.makePlatform = function (o) {
    var p = {
      cx: o.x, cy: o.y, w: o.w, h: o.h,
      angle: o.angle || 0,
      baseX: o.x, baseY: o.y, baseAngle: o.angle || 0,
      style: o.style || 'stone',
      color: o.color || null,
      motion: o.motion || null,
      solid: o.solid !== false,
      visible: true,
      dx: 0, dy: 0, dAng: 0,
      hidden: !!o.hidden,
      glow: o.glow || null,
      temp: false
    };
    var m = p.motion;
    if (m) {
      if (m.type === 'float') {
        p.baseX = o.x; p.baseY = o.y;
      } else if (m.type === 'orbit' || m.type === 'swing') {
        p.baseX = o.x; p.baseY = o.y;
      }
      if (m.phase === undefined) m.phase = 0;
    }
    return p;
  };

  function P(x, y, w, h, opt) {
    opt = opt || {};
    opt.x = x; opt.y = y; opt.w = w; opt.h = h;
    return M.makePlatform(opt);
  }

  /* ---------------- background helpers ---------------- */
  function skyGrad(ctx, a, b, c) {
    var g = ctx.createLinearGradient(0, -200, 0, H);
    g.addColorStop(0, a); g.addColorStop(0.55, b); g.addColorStop(1, c);
    ctx.fillStyle = g;
    ctx.fillRect(-400, -300, W + 800, H + 700);
  }
  function vignette(ctx, color, alpha) {
    var g = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.2, W / 2, H * 0.5, H * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, color);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = g;
    ctx.fillRect(-400, -300, W + 800, H + 700);
    ctx.globalAlpha = 1;
  }
  function stars(ctx, t, n, area) {
    area = area || { x: 0, y: 0, w: W, h: 620 };
    ctx.fillStyle = '#fff';
    for (var i = 0; i < n; i++) {
      var sx = area.x + ((i * 137.5) % area.w);
      var sy = area.y + ((i * 89.3) % area.h);
      var a = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.8 + i));
      ctx.globalAlpha = a;
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
  }
  function moon(ctx, x, y, r, color) {
    var g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.6);
    g.addColorStop(0, U.rgba(color, 0.55));
    g.addColorStop(0.4, U.rgba(color, 0.14));
    g.addColorStop(1, U.rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, U.TAU); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, U.TAU); ctx.fill();
  }
  function ridges(ctx, y, color, step, amp, seed) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-400, H + 400);
    for (var x = -400; x <= W + 400; x += step) {
      var h = Math.sin((x + seed) * 0.0037) * amp + Math.sin((x + seed) * 0.011) * amp * 0.4;
      ctx.lineTo(x, y + h);
    }
    ctx.lineTo(W + 400, H + 400);
    ctx.closePath();
    ctx.fill();
  }
  function pillars(ctx, y, color, n, w, h) {
    ctx.fillStyle = color;
    for (var i = 0; i < n; i++) {
      var x = 80 + i * (W - 160) / (n - 1);
      ctx.fillRect(x - w / 2, y - h, w, h);
      ctx.fillRect(x - w * 0.7, y - h - 10, w * 1.4, 12);
    }
  }
  function flames(ctx, t, y, color) {
    // warm haze above the surface
    var band = ctx.createLinearGradient(0, y - 150, 0, y + 6);
    band.addColorStop(0, U.rgba(color, 0));
    band.addColorStop(0.62, U.rgba(color, 0.12));
    band.addColorStop(1, U.rgba(color, 0.4));
    ctx.fillStyle = band;
    ctx.fillRect(-60, y - 150, W + 120, 156);
    // flame tongues
    for (var i = 0; i < 30; i++) {
      var x = (i / 30) * (W + 120) - 60 + Math.sin(t * 1.3 + i * 1.9) * 9;
      var h = 42 + Math.abs(Math.sin(t * 2.1 + i * 1.7)) * 62;
      var w = 16 + (i % 3) * 7;
      var sway = Math.sin(t * 2.6 + i) * 10;
      var g = ctx.createLinearGradient(x, y, x, y - h);
      g.addColorStop(0, U.rgba(color, 0.85));
      g.addColorStop(0.45, U.rgba(color, 0.4));
      g.addColorStop(1, U.rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.quadraticCurveTo(x - w * 0.6, y - h * 0.55, x + sway, y - h);
      ctx.quadraticCurveTo(x + w * 0.7, y - h * 0.5, x + w, y);
      ctx.closePath();
      ctx.fill();
    }
    // bright rim
    ctx.strokeStyle = U.rgba('#ffd08a', 0.7);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (var x2 = -60; x2 <= W + 60; x2 += 14) {
      var yy = y + Math.sin(x2 * 0.03 + t * 3) * 2.4;
      if (x2 === -60) ctx.moveTo(x2, yy); else ctx.lineTo(x2, yy);
    }
    ctx.stroke();
  }
  function lavaSea(ctx, t, y, c1, c2) {
    var g = ctx.createLinearGradient(0, y, 0, H + 200);
    g.addColorStop(0, c1); g.addColorStop(0.4, c2); g.addColorStop(1, '#2a0800');
    ctx.fillStyle = g;
    ctx.fillRect(-400, y, W + 800, H + 400);
    ctx.strokeStyle = 'rgba(255,200,90,.8)';
    ctx.lineWidth = 3;
    ctx.shadowColor = '#ff7a1a'; ctx.shadowBlur = 26;
    ctx.beginPath();
    for (var x = -400; x <= W + 400; x += 20) {
      var wy = y + Math.sin(x * 0.012 + t * 1.6) * 5 + Math.sin(x * 0.004 - t) * 3;
      if (x === -400) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
    }
    ctx.stroke();
    U.noGlow(ctx);
  }
  function water(ctx, t, y, c1, c2) {
    var g = ctx.createLinearGradient(0, y, 0, H + 200);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fillRect(-400, y, W + 800, H + 400);
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 2;
    for (var i = 0; i < 14; i++) {
      var yy = y + 8 + i * 13;
      ctx.beginPath();
      for (var x = -400; x <= W + 400; x += 30) {
        var wy = yy + Math.sin(x * 0.02 + t * 1.2 + i) * 2;
        if (x === -400) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  }
  function treeSil(ctx, x, y, s, color) {
    ctx.strokeStyle = color; ctx.lineWidth = s * 0.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s * 2.2); ctx.stroke();
    ctx.lineWidth = s * 0.4;
    for (var i = 0; i < 5; i++) {
      var a = -1.9 + i * 0.35;
      ctx.beginPath(); ctx.moveTo(x, y - s * 1.2); ctx.lineTo(x + Math.cos(a) * s * 1.3, y - s * 1.2 + Math.sin(a) * s * 1.3); ctx.stroke();
    }
  }

  /* ---------------- map definitions ---------------- */
  var defs = [];

  /* 1 Rebirth */
  defs.push({
    id: 'rebirth', name: 'Rebirth', ko: '리버스', tag: 'CLOSED ARENA',
    theme: {
      bg: ['#2a1c3f', '#7a3d33', '#d9a441'], accent: '#ffcf6b', fog: 'rgba(255,190,90,.10)',
      lava: false
    },
    bounds: { left: 92, right: 1508 },
    deathY: 1010,
    spawns: [{ x: 520, y: 640 }, { x: 1080, y: 640 }],
    platforms: [
      P(800, 742, 1420, 76, { style: 'sand' }),
      P(800, 700, 40, 8, { style: 'sand', hidden: true, solid: false }),
      P(190, 690, 120, 34, { style: 'sand' }),
      P(1410, 690, 120, 34, { style: 'sand' }),
      P(800, 560, 260, 26, { style: 'gold' }),
      P(330, 470, 150, 24, { style: 'sand' }),
      P(1270, 470, 150, 24, { style: 'sand' })
    ],
    walls: [
      P(70, 500, 60, 520, { style: 'sand', hidden: true }),
      P(1530, 500, 60, 520, { style: 'sand', hidden: true })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#241733', '#6d3a2f', '#c68a3c');
      stars(ctx, t, 60, { x: 0, y: 0, w: W, h: 420 });
      moon(ctx, 1230, 170, 58, '#ffe6b0');
      ridges(ctx, 690, 'rgba(120,70,40,.55)', 60, 26, 40);
      // pyramid
      ctx.fillStyle = '#a8763a';
      U.poly(ctx, [[300, 700], [560, 330], [820, 700]]); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,150,.18)';
      U.poly(ctx, [[560, 330], [600, 700], [820, 700]]); ctx.fill();
      ctx.fillStyle = '#8a5c2a';
      U.poly(ctx, [[980, 700], [1160, 430], [1340, 700]]); ctx.fill();
      // columns
      for (var i = 0; i < 4; i++) {
        var x = 140 + i * 440;
        ctx.fillStyle = 'rgba(90,60,35,.7)';
        ctx.fillRect(x - 24, 520, 48, 220);
        ctx.fillRect(x - 34, 508, 68, 16);
        ctx.fillStyle = 'rgba(255,210,130,.1)';
        ctx.fillRect(x - 24, 520, 12, 220);
      }
      // heiroglyph glow line
      ctx.strokeStyle = 'rgba(255,200,100,.25)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(200, 640); ctx.lineTo(1400, 640); ctx.stroke();
      vignette(ctx, 'rgba(20,8,10,.75)');
    },
    post: function (ctx, t) {
      // side wind columns
      for (var s = 0; s < 2; s++) {
        var x = s ? 1440 : 160;
        var g = ctx.createLinearGradient(x, 760, x, 300);
        g.addColorStop(0, 'rgba(255,210,120,.18)');
        g.addColorStop(1, 'rgba(255,210,120,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - 34, 300, 68, 460);
      }
    }
  });

  /* 2 Werewolf */
  defs.push({
    id: 'werewolf', name: 'Werewolf', ko: '웨어울프', tag: 'LONG ARENA',
    theme: { bg: ['#140d24', '#2b1b42', '#4a2a5a'], accent: '#b06bff', fog: 'rgba(150,90,255,.12)', lava: false },
    bounds: { left: 40, right: 1560 },
    deathY: 980,
    spawns: [{ x: 560, y: 600 }, { x: 1040, y: 600 }],
    platforms: [
      P(800, 690, 620, 30, { style: 'wood' }),
      P(420, 690, 300, 30, { style: 'wood' }),
      P(1180, 690, 300, 30, { style: 'wood' }),
      P(800, 520, 300, 24, { style: 'wood' }),
      P(430, 380, 190, 20, { style: 'wood' }),
      P(1170, 380, 190, 20, { style: 'wood' })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#100a1c', '#2a1338', '#4b1f45');
      stars(ctx, t, 90, { x: 0, y: 0, w: W, h: 500 });
      moon(ctx, 800, 180, 90, '#e8d8ff');
      // bats
      ctx.fillStyle = 'rgba(20,10,30,.9)';
      for (var i = 0; i < 5; i++) {
        var bx = 200 + i * 300 + Math.sin(t * 0.8 + i) * 60;
        var by = 160 + Math.cos(t * 1.1 + i * 2) * 40;
        var f = Math.sin(t * 8 + i) * 0.5;
        U.poly(ctx, [[bx - 16, by], [bx - 6, by - 6 - f * 4], [bx, by], [bx + 6, by - 6 + f * 4], [bx + 16, by]], 'rgba(20,10,30,.9)');
        ctx.fill();
      }
      ridges(ctx, 700, 'rgba(30,16,45,.8)', 50, 30, 10);
      treeSil(ctx, 120, 760, 70, 'rgba(15,8,24,.9)');
      treeSil(ctx, 250, 740, 46, 'rgba(15,8,24,.85)');
      treeSil(ctx, 1400, 760, 66, 'rgba(15,8,24,.9)');
      // pumpkins
      for (var k = 0; k < 3; k++) {
        var px = 300 + k * 500, py = 700;
        ctx.fillStyle = '#e8641a';
        ctx.beginPath(); ctx.ellipse(px, py, 20, 16, 0, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#1a0d08';
        U.poly(ctx, [[px - 9, py - 3], [px - 4, py - 9], [px - 1, py - 3]], '#1a0d08'); ctx.fill();
        U.poly(ctx, [[px + 3, py - 3], [px + 8, py - 9], [px + 11, py - 3]], '#1a0d08'); ctx.fill();
        U.poly(ctx, [[px - 8, py + 4], [px + 8, py + 4], [px, py + 11]], '#1a0d08'); ctx.fill();
      }
      vignette(ctx, 'rgba(10,4,18,.8)');
    }
  });

  /* 3 Dojo */
  (function () {
    var plats = [P(800, 760, 260, 28, { style: 'wood' })];
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * Math.PI * 2;
      plats.push(P(800 + Math.cos(a) * 300, 470 + Math.sin(a) * 170, 130, 18, {
        style: 'wood',
        motion: { type: 'orbit', pivotX: 800, pivotY: 470, radius: 300, speed: 0.45, phase: a }
      }));
    }
    defs.push({
      id: 'dojo', name: 'Dojo', ko: '도장', tag: 'ORBIT',
      theme: { bg: ['#0b1a20', '#123038', '#1d4a4a'], accent: '#4fd8ff', fog: 'rgba(80,220,220,.1)', lava: false },
      bounds: { left: 80, right: 1520 },
      deathY: 950,
      spawns: [{ x: 735, y: 690 }, { x: 865, y: 690 }],
      platforms: plats,
      decor: function (ctx, t) {
        skyGrad(ctx, '#07141a', '#0e2a30', '#174042');
        moon(ctx, 800, 150, 46, '#dff8ff');
        // pagoda
        var base = 720;
        for (var i = 0; i < 4; i++) {
          var w = 480 - i * 90, y = base - i * 90;
          ctx.fillStyle = 'rgba(20,40,44,.95)';
          ctx.fillRect(800 - w / 2, y - 60, w, 60);
          ctx.fillStyle = '#12282c';
          U.poly(ctx, [[800 - w / 2 - 50, y - 60], [800, y - 110], [800 + w / 2 + 50, y - 60]], '#123034');
          ctx.fill();
          ctx.strokeStyle = 'rgba(120,240,230,.22)'; ctx.lineWidth = 2;
          ctx.strokeRect(800 - w / 2, y - 60, w, 60);
        }
        // lanterns
        for (var k = 0; k < 6; k++) {
          var lx = 180 + k * 250, ly = 300 + (k % 2) * 40;
          ctx.fillStyle = 'rgba(255,120,80,.8)';
          ctx.shadowColor = '#ff7a4a'; ctx.shadowBlur = 16;
          ctx.beginPath(); ctx.ellipse(lx, ly, 10, 14, 0, 0, 6.3); ctx.fill();
          U.noGlow(ctx);
        }
        // bamboo
        ctx.strokeStyle = 'rgba(20,60,50,.9)'; ctx.lineWidth = 7;
        for (var b = 0; b < 8; b++) {
          var bx = 30 + b * 220;
          ctx.beginPath(); ctx.moveTo(bx, 780); ctx.lineTo(bx + 20, 200); ctx.stroke();
        }
        vignette(ctx, 'rgba(2,12,14,.75)');
      }
    });
  })();

  /* 4 Highway */
  defs.push({
    id: 'highway', name: 'Highway', ko: '하이웨이', tag: 'TRUCKS',
    theme: { bg: ['#0a0d18', '#151c33', '#2a2a44'], accent: '#ffcf4d', fog: 'rgba(255,180,60,.08)', lava: true },
    bounds: { left: 20, right: 1580 },
    deathY: 940,
    spawns: [{ x: 400, y: 600 }, { x: 1250, y: 600 }],
    platforms: [
      P(400, 700, 320, 56, { style: 'truck', motion: { type: 'slide', speed: 34, x0: 400, span: 1500, wrapMax: 1580, phase: 0 } }),
      P(820, 700, 360, 56, { style: 'truck', motion: { type: 'slide', speed: 34, x0: 800, span: 1500, wrapMax: 1580, phase: 0 } }),
      P(1240, 700, 300, 56, { style: 'truck', motion: { type: 'slide', speed: 34, x0: 1250, span: 1500, wrapMax: 1580, phase: 0 } })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#070a12', '#121a2e', '#242c46');
      // city skyline
      ctx.fillStyle = '#0d1424';
      for (var i = 0; i < 24; i++) {
        var bw = 40 + (i * 37) % 70;
        var bh = 120 + (i * 91) % 260;
        var bx = i * 70 - 30;
        ctx.fillRect(bx, 700 - bh, bw, bh);
      }
      // lit windows
      for (var k = 0; k < 140; k++) {
        var wx = 10 + (k * 67) % 1580, wy2 = 300 + (k * 131) % 340;
        ctx.fillStyle = (k % 3 === 0) ? 'rgba(255,210,120,.7)' : 'rgba(120,190,255,.35)';
        ctx.fillRect(wx, wy2, 4, 6);
      }
      // road
      ctx.fillStyle = '#141a28'; ctx.fillRect(-400, 760, W + 800, 240);
      ctx.strokeStyle = 'rgba(255,220,120,.55)'; ctx.lineWidth = 5;
      ctx.setLineDash([50, 40]);
      ctx.beginPath(); ctx.moveTo(-400, 820); ctx.lineTo(W + 400, 860); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-400, 800); ctx.lineTo(W + 400, 840); ctx.stroke();
      // street lamps
      for (var l = 0; l < 8; l++) {
        var lx = 100 + l * 210;
        ctx.strokeStyle = '#2a3348'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(lx, 780); ctx.lineTo(lx, 470); ctx.lineTo(lx + 24, 470); ctx.stroke();
        ctx.fillStyle = 'rgba(255,220,150,.9)';
        ctx.shadowColor = '#ffcf6b'; ctx.shadowBlur = 18;
        ctx.beginPath(); ctx.ellipse(lx + 24, 474, 9, 5, 0, 0, 6.3); ctx.fill();
        U.noGlow(ctx);
      }
      vignette(ctx, 'rgba(0,2,8,.8)');
    }
  });

  /* 5 Inferno */
  defs.push({
    id: 'inferno', name: 'Inferno', ko: '인페르노', tag: 'LAVA LIFT',
    theme: { bg: ['#1a0508', '#3d0a0a', '#6b1408'], accent: '#ff6a2a', fog: 'rgba(255,80,20,.15)', lava: true },
    bounds: { left: 60, right: 1540 },
    deathY: 900,
    spawns: [{ x: 700, y: 580 }, { x: 900, y: 580 }],
    platforms: [
      P(800, 690, 380, 30, { style: 'lava', motion: { type: 'float', amp: 90, speed: 0.9 } }),
      P(330, 620, 200, 24, { style: 'lava' }),
      P(1270, 620, 200, 24, { style: 'lava' }),
      P(800, 420, 220, 22, { style: 'lava' })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#120306', '#3a0808', '#701a08');
      lavaSea(ctx, t, 830, '#ff7a1a', '#c22a00');
      // demon concert
      ctx.fillStyle = 'rgba(12,2,4,.9)';
      for (var i = 0; i < 3; i++) {
        var x = 400 + i * 400;
        ctx.beginPath(); ctx.arc(x, 560, 46, 0, 6.3); ctx.fill();
        U.poly(ctx, [[x - 30, 540], [x - 44, 500], [x - 16, 528]], '#0c0204'); ctx.fill();
        U.poly(ctx, [[x + 30, 540], [x + 44, 500], [x + 16, 528]], '#0c0204'); ctx.fill();
        ctx.fillStyle = 'rgba(255,90,40,.9)';
        ctx.beginPath(); ctx.arc(x - 16, 552, 6, 0, 6.3); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 16, 552, 6, 0, 6.3); ctx.fill();
        ctx.fillStyle = 'rgba(12,2,4,.9)';
      }
      flames(ctx, t, 830, '#ff8a2a');
      // light shafts from the stage
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var b = 0; b < 4; b++) {
        var bx = 300 + b * 340;
        var sway = Math.sin(t * 0.7 + b * 1.3) * 90;
        var g = ctx.createLinearGradient(bx, 200, bx + sway, 800);
        g.addColorStop(0, 'rgba(255,90,26,.16)');
        g.addColorStop(0.5, 'rgba(255,90,26,.07)');
        g.addColorStop(1, 'rgba(255,90,26,0)');
        ctx.fillStyle = g;
        U.poly(ctx, [[bx - 14, 200], [bx + 14, 200], [bx + sway + 90, 810], [bx + sway - 90, 810]]);
        ctx.fill();
      }
      ctx.restore();
      vignette(ctx, 'rgba(15,2,2,.85)');
    }
  });

  /* 6 Valhalla */
  defs.push({
    id: 'valhalla', name: 'Valhalla', ko: '발할라', tag: 'SHIP DECK',
    theme: { bg: ['#0a1220', '#16283f', '#2a4666'], accent: '#ffcf6b', fog: 'rgba(120,190,255,.1)', lava: true },
    bounds: { left: 60, right: 1540 },
    deathY: 930,
    spawns: [{ x: 600, y: 560 }, { x: 1000, y: 560 }],
    platforms: [
      P(800, 700, 700, 26, { style: 'wood' }),
      P(480, 700, 260, 22, { style: 'wood' }),
      P(1120, 700, 260, 22, { style: 'wood' }),
      P(800, 520, 200, 20, { style: 'wood' }),
      P(310, 660, 120, 18, { style: 'wood', motion: { type: 'swing', pivotX: 310, pivotY: 420, len: 240, speed: 1.1, amp: 0.5 } }),
      P(1290, 660, 120, 18, { style: 'wood', motion: { type: 'swing', pivotX: 1290, pivotY: 420, len: 240, speed: 1.1, amp: 0.5 } })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#081020', '#152840', '#2b4a6b');
      clouds(ctx, t);
      water(ctx, t, 790, '#0f3350', '#04121e');
      // viking ship hull
      ctx.fillStyle = '#3d2a1a';
      ctx.beginPath();
      ctx.moveTo(200, 760);
      ctx.quadraticCurveTo(800, 880, 1400, 760);
      ctx.lineTo(1300, 800);
      ctx.quadraticCurveTo(800, 900, 300, 800);
      ctx.closePath(); ctx.fill();
      // dragon prow
      ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 14; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(1400, 760); ctx.quadraticCurveTo(1480, 680, 1450, 600); ctx.stroke();
      ctx.fillStyle = '#5a3d24';
      U.poly(ctx, [[1450, 600], [1490, 570], [1462, 560], [1478, 530], [1430, 570]], '#5a3d24'); ctx.fill();
      // shields on hull
      for (var i = 0; i < 7; i++) {
        var x = 330 + i * 150;
        ctx.beginPath(); ctx.arc(x, 770, 26, 0, 6.3);
        ctx.fillStyle = i % 2 ? '#c23a2a' : '#d8c07a'; ctx.fill();
        ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 3; ctx.stroke();
      }
      // aurora
      for (var a = 0; a < 3; a++) {
        var g = ctx.createLinearGradient(0, 100 + a * 40, W, 220 + a * 30);
        g.addColorStop(0, 'rgba(80,255,180,0)');
        g.addColorStop(0.5, 'rgba(80,255,180,' + (0.09 - a * 0.02) + ')');
        g.addColorStop(1, 'rgba(120,120,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-100, 140 + a * 30);
        ctx.quadraticCurveTo(700, 40 + a * 40 + Math.sin(t + a) * 20, 1700, 180 + a * 20);
        ctx.lineTo(1700, 260 + a * 20);
        ctx.quadraticCurveTo(700, 120 + a * 40, -100, 220 + a * 30);
        ctx.closePath(); ctx.fill();
      }
      vignette(ctx, 'rgba(0,8,18,.75)');
    }
  });

  /* 7 Cold Storage */
  defs.push({
    id: 'cold', name: 'Cold Storage', ko: '콜드 스토리지', tag: 'LAB LIFT',
    theme: { bg: ['#061018', '#0d2330', '#164552'], accent: '#7fe8ff', fog: 'rgba(120,230,255,.12)', lava: true },
    bounds: { left: 100, right: 1500 },
    deathY: 900,
    spawns: [{ x: 300, y: 560 }, { x: 1300, y: 560 }],
    platforms: [
      P(300, 660, 220, 24, { style: 'ice' }),
      P(1300, 660, 220, 24, { style: 'ice' }),
      P(800, 600, 240, 26, { style: 'ice', motion: { type: 'float', amp: 130, speed: 0.8 } }),
      P(800, 380, 200, 20, { style: 'ice' })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#04121a', '#0a2430', '#123a46');
      // lab wall panels
      ctx.strokeStyle = 'rgba(120,220,255,.12)'; ctx.lineWidth = 2;
      for (var x = 0; x < W; x += 100) {
        ctx.beginPath(); ctx.moveTo(x, 60); ctx.lineTo(x, 760); ctx.stroke();
      }
      for (var y = 100; y < 760; y += 90) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      // cryo pods
      for (var i = 0; i < 4; i++) {
        var px = 220 + i * 380;
        U.rr(ctx, px - 46, 300, 92, 250, 46);
        ctx.fillStyle = 'rgba(60,160,190,.18)'; ctx.fill();
        ctx.strokeStyle = 'rgba(140,240,255,.55)'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = 'rgba(10,40,50,.9)';
        // silhouette stickman inside
        ctx.strokeStyle = 'rgba(6,26,32,.9)'; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, 380); ctx.lineTo(px, 460);
        ctx.moveTo(px, 400); ctx.lineTo(px - 22, 440);
        ctx.moveTo(px, 400); ctx.lineTo(px + 22, 430);
        ctx.moveTo(px, 460); ctx.lineTo(px - 18, 510);
        ctx.moveTo(px, 460); ctx.lineTo(px + 18, 510);
        ctx.stroke();
        ctx.beginPath(); ctx.arc(px, 360, 15, 0, 6.3); ctx.fillStyle = 'rgba(6,26,32,.9)'; ctx.fill();
        // frost
        ctx.fillStyle = 'rgba(200,250,255,.35)';
        ctx.fillRect(px - 46, 300 + 200 + Math.sin(t + i) * 4, 92, 8);
      }
      // floor grate
      ctx.fillStyle = '#0a1a22'; ctx.fillRect(-400, 760, W + 800, 200);
      ctx.strokeStyle = 'rgba(120,220,255,.2)'; ctx.lineWidth = 2;
      for (var gx = 0; gx < W; gx += 40) {
        ctx.beginPath(); ctx.moveTo(gx, 760); ctx.lineTo(gx - 30, 900); ctx.stroke();
      }
      vignette(ctx, 'rgba(0,8,14,.8)');
    }
  });

  /* 8 Relic */
  defs.push({
    id: 'relic', name: 'Relic', ko: '렐릭', tag: 'FURNACE',
    theme: { bg: ['#170d08', '#3a1e0e', '#6b3a14'], accent: '#ffae42', fog: 'rgba(255,150,50,.12)', lava: true },
    bounds: { left: 90, right: 1510 },
    deathY: 930,
    spawns: [{ x: 560, y: 590 }, { x: 1040, y: 590 }],
    platforms: [
      P(800, 700, 420, 26, { style: 'metal' }),
      P(560, 700, 200, 24, { style: 'metal' }),
      P(1040, 700, 200, 24, { style: 'metal' }),
      P(320, 560, 180, 22, { style: 'metal' }),
      P(1280, 560, 180, 22, { style: 'metal' }),
      P(800, 520, 220, 20, { style: 'metal', motion: { type: 'rotate', speed: 0.4 } })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#140a06', '#341a0c', '#5e3010');
      // giant furnace
      ctx.fillStyle = '#241005';
      ctx.beginPath();
      ctx.moveTo(300, 780); ctx.lineTo(420, 180); ctx.lineTo(1180, 180); ctx.lineTo(1300, 780);
      ctx.closePath(); ctx.fill();
      // glow mouth
      var g = ctx.createRadialGradient(800, 520, 40, 800, 520, 300);
      g.addColorStop(0, 'rgba(255,180,60,.55)');
      g.addColorStop(1, 'rgba(255,90,10,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(800, 520, 300, 0, 6.3); ctx.fill();
      ctx.strokeStyle = '#5a2a0a'; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.arc(800, 520, 150, 0, 6.3); ctx.stroke();
      // rivets
      ctx.fillStyle = '#3d1c08';
      for (var i = 0; i < 12; i++) {
        var a = i / 12 * Math.PI * 2;
        ctx.beginPath(); ctx.arc(800 + Math.cos(a) * 190, 520 + Math.sin(a) * 190, 8, 0, 6.3); ctx.fill();
      }
      // chains
      for (var c = 0; c < 5; c++) {
        var cx = 200 + c * 320;
        ctx.strokeStyle = 'rgba(60,40,25,.9)'; ctx.lineWidth = 4;
        ctx.beginPath();
        for (var y = 0; y < 220; y += 16) ctx.lineTo(cx + Math.sin(y * 0.1 + t) * 4, y);
        ctx.stroke();
      }
      flames(ctx, t, 860, '#ff9a3a');
      vignette(ctx, 'rgba(12,4,0,.82)');
    }
  });

  /* 9 Desolation */
  defs.push({
    id: 'desolation', name: 'Desolation', ko: '데졸레이션', tag: 'OPEN ARENA',
    theme: { bg: ['#0b0d12', '#1c212c', '#343b4a'], accent: '#9fb0c8', fog: 'rgba(120,140,170,.08)', lava: false },
    bounds: { left: 120, right: 1480 },
    deathY: 1100,
    spawns: [{ x: 520, y: 640 }, { x: 1080, y: 640 }],
    platforms: [
      P(800, 740, 1360, 70, { style: 'metal' })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#080a0e', '#161b24', '#2c333f');
      stars(ctx, t, 26, { x: 0, y: 0, w: W, h: 300 });
      // two fighting robot silhouettes
      function robot(x, y, s, dir) {
        ctx.fillStyle = 'rgba(40,48,60,.95)';
        ctx.fillRect(x - 40 * s, y - 200 * s, 80 * s, 130 * s);
        ctx.fillRect(x - 60 * s, y - 190 * s, 22 * s, 100 * s);
        ctx.fillRect(x + 38 * s, y - 190 * s, 22 * s, 100 * s);
        ctx.fillRect(x - 26 * s, y - 70 * s, 20 * s, 100 * s);
        ctx.fillRect(x + 6 * s, y - 70 * s, 20 * s, 100 * s);
        ctx.beginPath(); ctx.arc(x, y - 228 * s, 30 * s, 0, 6.3); ctx.fill();
        ctx.fillStyle = 'rgba(255,80,60,.9)';
        ctx.beginPath(); ctx.arc(x + dir * 10 * s, y - 232 * s, 6 * s, 0, 6.3); ctx.fill();
      }
      robot(520, 740, 1.15, 1);
      robot(1090, 740, 1.15, -1);
      // sparks between
      ctx.strokeStyle = 'rgba(255,220,140,.7)'; ctx.lineWidth = 3;
      ctx.beginPath();
      var sx = 800 + Math.sin(t * 9) * 20, sy = 560 + Math.cos(t * 7) * 20;
      ctx.moveTo(sx - 30, sy + 20); ctx.lineTo(sx, sy - 10); ctx.lineTo(sx + 26, sy + 14);
      ctx.stroke();
      // cracks
      ctx.strokeStyle = 'rgba(10,12,16,.9)'; ctx.lineWidth = 3;
      for (var i = 0; i < 6; i++) {
        var x = 200 + i * 240;
        ctx.beginPath(); ctx.moveTo(x, 706); ctx.lineTo(x + 40, 730); ctx.lineTo(x + 20, 780); ctx.stroke();
      }
      vignette(ctx, 'rgba(0,0,0,.85)');
    }
  });

  /* 10 Jurassic Spin */
  defs.push({
    id: 'jurassic', name: 'Jurassic Spin', ko: '쥬라식 스핀', tag: 'ROTATING',
    theme: { bg: ['#101a10', '#20351a', '#3f5a22'], accent: '#ffd166', fog: 'rgba(200,220,120,.08)', lava: true },
    bounds: { left: 40, right: 1560 },
    deathY: 930,
    spawns: [{ x: 300, y: 600 }, { x: 1300, y: 600 }],
    platforms: [
      P(800, 600, 260, 26, { style: 'bone', motion: { type: 'rotate', speed: 0.55 } }),
      P(800, 760, 240, 26, { style: 'bone', motion: { type: 'rotate', speed: 0.55 } }),
      P(260, 690, 400, 26, { style: 'stone' }),
      P(1330, 690, 400, 26, { style: 'stone' })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#0c160c', '#1c3018', '#3c5420');
      // volcano glow
      var g = ctx.createRadialGradient(800, 300, 40, 800, 300, 420);
      g.addColorStop(0, 'rgba(255,120,40,.25)');
      g.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 800);
      // ferns
      ctx.strokeStyle = 'rgba(30,60,26,.9)'; ctx.lineWidth = 10;
      for (var i = 0; i < 10; i++) {
        var x = i * 170 - 20;
        ctx.beginPath(); ctx.moveTo(x, 800); ctx.quadraticCurveTo(x + 40, 700, x + 10, 620); ctx.stroke();
      }
      // dino skeleton on center ring
      ctx.save();
      ctx.translate(800, 680);
      ctx.strokeStyle = 'rgba(220,210,180,.65)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-100, 20);
      for (var b = 0; b <= 8; b++) ctx.lineTo(-100 + b * 24, 20 - Math.sin(b / 8 * Math.PI) * 34);
      ctx.stroke();
      for (var r = 1; r < 8; r++) {
        ctx.beginPath();
        ctx.moveTo(-100 + r * 24, 20 - Math.sin(r / 8 * Math.PI) * 30);
        ctx.lineTo(-100 + r * 24, 50);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(120, 4, 18, 0, 6.3); ctx.stroke();
      ctx.restore();
      lavaSea(ctx, t, 820, '#ff8a2a', '#b02a00');
      vignette(ctx, 'rgba(6,12,4,.8)');
    }
  });

  /* 11 Kraken */
  (function () {
    var plats = [P(800, 470, 250, 30, { style: 'bone' })];
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * Math.PI * 2;
      plats.push(P(800 + Math.cos(a) * 280, 470 + Math.sin(a) * 200, 150, 22, {
        style: 'tentacle',
        motion: { type: 'orbit', pivotX: 800, pivotY: 470, radius: 280, speed: -0.35, phase: a, spin: true }
      }));
    }
    defs.push({
      id: 'kraken', name: 'Kraken', ko: '크라켄', tag: 'ORBIT',
      theme: { bg: ['#04121a', '#0a2833', '#155a5a'], accent: '#4fd8ff', fog: 'rgba(60,200,220,.12)', lava: true },
      bounds: { left: 60, right: 1540 },
      deathY: 950,
      spawns: [{ x: 720, y: 420 }, { x: 880, y: 420 }],
      platforms: plats,
      decor: function (ctx, t) {
        skyGrad(ctx, '#020e14', '#082430', '#0f4a4a');
        water(ctx, t, 780, '#0b3b4a', '#021018');
        // giant kraken silhouette
        ctx.strokeStyle = 'rgba(10,40,50,.95)'; ctx.lineWidth = 46; ctx.lineCap = 'round';
        for (var i = 0; i < 6; i++) {
          var a = -2.6 + i * 0.45;
          ctx.beginPath();
          ctx.moveTo(800, 900);
          ctx.quadraticCurveTo(800 + Math.cos(a) * 260, 700 + Math.sin(t * 0.6 + i) * 30, 800 + Math.cos(a) * 480, 560 + Math.sin(a) * 220);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(12,45,55,.95)';
        ctx.beginPath(); ctx.ellipse(800, 760, 240, 130, 0, 0, 6.3); ctx.fill();
        // eye
        ctx.fillStyle = 'rgba(255,220,120,.9)';
        ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 30;
        ctx.beginPath(); ctx.ellipse(800, 730, 46, 26, 0, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#0a1a20';
        ctx.beginPath(); ctx.ellipse(800, 730, 12, 26, 0, 0, 6.3); ctx.fill();
        U.noGlow(ctx);
        // bubbles
        for (var b = 0; b < 22; b++) {
          var bx = (b * 97) % W, by = 800 - ((t * 40 + b * 61) % 500);
          ctx.strokeStyle = 'rgba(150,240,255,.25)';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(bx, by, 3 + (b % 4), 0, 6.3); ctx.stroke();
        }
        vignette(ctx, 'rgba(0,8,12,.8)');
      }
    });
  })();

  /* 12 Colossus */
  defs.push({
    id: 'colossus', name: 'Colossus', ko: '콜로서스', tag: 'TINY GROUND',
    theme: { bg: ['#1a0806', '#3d1410', '#6b2a14'], accent: '#ff6a2a', fog: 'rgba(255,90,30,.14)', lava: true },
    bounds: { left: 60, right: 1540 },
    deathY: 900,
    spawns: [{ x: 690, y: 620 }, { x: 910, y: 620 }],
    platforms: [
      P(800, 690, 360, 26, { style: 'rock' }),
      P(800, 470, 160, 18, { style: 'rock' })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#160604', '#3a120c', '#6e2a10');
      // giant stone titan
      ctx.fillStyle = 'rgba(30,12,8,.95)';
      ctx.fillRect(560, 120, 480, 380);
      ctx.beginPath(); ctx.arc(800, 110, 150, 0, 6.3); ctx.fill();
      ctx.fillStyle = 'rgba(255,110,40,.9)';
      ctx.beginPath(); ctx.arc(750, 110, 20, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.arc(850, 110, 20, 0, 6.3); ctx.fill();
      ctx.strokeStyle = 'rgba(255,90,30,.6)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(740, 200); ctx.lineTo(860, 200); ctx.stroke();
      // volcano
      ctx.fillStyle = '#2a0e08';
      U.poly(ctx, [[-100, 760], [400, 300], [700, 760]], '#2a0e08'); ctx.fill();
      ctx.fillStyle = '#ff6a1a';
      U.poly(ctx, [[330, 400], [400, 300], [470, 400], [430, 420], [380, 405]], '#ff6a1a'); ctx.fill();
      lavaSea(ctx, t, 800, '#ff7a1a', '#b02a00');
      flames(ctx, t, 810, '#ff8a2a');
      vignette(ctx, 'rgba(14,4,2,.8)');
    }
  });

  /* 13 Lockout */
  defs.push({
    id: 'lockout', name: 'Lockout', ko: '락아웃', tag: 'FLOATING',
    theme: { bg: ['#0a1220', '#152a42', '#2c5570'], accent: '#9fe8ff', fog: 'rgba(120,220,255,.1)', lava: false },
    bounds: { left: 70, right: 1530 },
    deathY: 950,
    spawns: [{ x: 700, y: 400 }, { x: 900, y: 400 }],
    platforms: [
      P(420, 640, 240, 24, { style: 'ice', motion: { type: 'float', amp: 60, speed: 0.7, phase: 0 } }),
      P(1180, 640, 240, 24, { style: 'ice', motion: { type: 'float', amp: 60, speed: 0.7, phase: 2.1 } }),
      P(800, 540, 240, 24, { style: 'ice', motion: { type: 'float', amp: 90, speed: 0.55, phase: 1 } }),
      P(560, 380, 180, 20, { style: 'ice', motion: { type: 'orbit', pivotX: 800, pivotY: 400, radius: 250, speed: 0.4, phase: 0 } }),
      P(1040, 380, 180, 20, { style: 'ice', motion: { type: 'orbit', pivotX: 800, pivotY: 400, radius: 250, speed: 0.4, phase: Math.PI } })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#07101c', '#102438', '#1d3d54');
      stars(ctx, t, 60, { x: 0, y: 0, w: W, h: 400 });
      moon(ctx, 1250, 160, 52, '#dff2ff');
      // frozen demon
      ctx.fillStyle = 'rgba(40,70,95,.55)';
      ctx.beginPath(); ctx.arc(700, 300, 90, 0, 6.3); ctx.fill();
      ctx.fillRect(640, 360, 120, 300);
      U.poly(ctx, [[620, 240], [700, 160], [780, 240]], 'rgba(40,70,95,.55)'); ctx.fill();
      ctx.strokeStyle = 'rgba(160,240,255,.35)'; ctx.lineWidth = 2;
      for (var i = 0; i < 18; i++) {
        var x = 580 + (i * 47) % 260, y = 200 + (i * 71) % 420;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 20, y + 40); ctx.stroke();
      }
      // ice spikes
      for (var s = 0; s < 9; s++) {
        var sx = 100 + s * 180;
        U.poly(ctx, [[sx - 32, 780], [sx, 700 - (s % 3) * 30], [sx + 32, 780]], 'rgba(120,200,235,.35)');
        ctx.fill();
      }
      vignette(ctx, 'rgba(0,8,16,.8)');
    }
  });

  /* 14 Fossil Rift */
  defs.push({
    id: 'fossil', name: 'Fossil Rift', ko: '포실 리프트', tag: 'WIDE CAVE',
    theme: { bg: ['#1a1208', '#332415', '#5a4024'], accent: '#ffcf6b', fog: 'rgba(220,180,110,.1)', lava: false },
    bounds: { left: 80, right: 1520 },
    deathY: 1050,
    spawns: [{ x: 500, y: 640 }, { x: 1100, y: 640 }],
    platforms: [
      P(800, 740, 1300, 60, { style: 'rock' }),
      P(400, 520, 220, 22, { style: 'rock' }),
      P(800, 430, 220, 22, { style: 'rock' }),
      P(1200, 520, 220, 22, { style: 'rock' })
    ],
    walls: [
      P(64, 500, 30, 600, { style: 'rock', hidden: true }),
      P(1536, 500, 30, 600, { style: 'rock', hidden: true }),
      P(800, 90, 1600, 40, { style: 'rock', hidden: true })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#150e06', '#2a1d10', '#4a3720');
      // cave ceiling
      ctx.fillStyle = '#0e0904';
      ctx.beginPath();
      ctx.moveTo(-100, -100); ctx.lineTo(W + 100, -100);
      ctx.lineTo(W + 100, 120);
      for (var x = W + 100; x > -100; x -= 60) ctx.lineTo(x, 100 + Math.sin(x * 0.02) * 50 + Math.cos(x * 0.033) * 30);
      ctx.closePath(); ctx.fill();
      // fossil bones
      ctx.strokeStyle = 'rgba(210,190,150,.35)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      for (var i = 0; i < 3; i++) {
        var bx = 300 + i * 500, by = 400 + i * 40;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        for (var s = 1; s < 7; s++) ctx.lineTo(bx + s * 22, by - Math.sin(s / 7 * Math.PI) * 50);
        ctx.stroke();
        for (var r = 1; r < 7; r++) {
          ctx.beginPath();
          ctx.moveTo(bx + r * 22, by - Math.sin(r / 7 * Math.PI) * 45);
          ctx.lineTo(bx + r * 22, by + 20);
          ctx.stroke();
        }
      }
      // dust motes
      for (var d = 0; d < 40; d++) {
        var dx = (d * 131 + t * 12) % W, dy = 200 + (d * 233) % 500;
        ctx.fillStyle = 'rgba(255,220,160,' + (0.15 + 0.2 * Math.sin(t + d)) + ')';
        ctx.fillRect(dx, dy, 2, 2);
      }
      vignette(ctx, 'rgba(10,6,2,.8)');
    }
  });

  /* 15 Legacy */
  defs.push({
    id: 'legacy', name: 'Legacy', ko: '레거시', tag: 'VANISH',
    theme: { bg: ['#070b18', '#101c34', '#1e3558'], accent: '#4fd8ff', fog: 'rgba(80,180,255,.1)', lava: false },
    bounds: { left: 100, right: 1500 },
    deathY: 930,
    spawns: [{ x: 660, y: 520 }, { x: 940, y: 520 }],
    platforms: [
      // solid safety floor: the vanishing slabs above can never drop a player into the void
      P(800, 700, 380, 26, { style: 'neon' }),
      P(800, 610, 200, 18, { style: 'neon', motion: { type: 'pulse', speed: 1.1, phase: 0, threshold: -0.55 } }),
      P(600, 560, 240, 22, { style: 'neon', motion: { type: 'pulse', speed: 1.1, phase: 1.2, threshold: -0.1 } }),
      P(1000, 560, 240, 22, { style: 'neon', motion: { type: 'pulse', speed: 1.1, phase: 1.2, threshold: -0.1 } }),
      P(800, 430, 220, 20, { style: 'neon', motion: { type: 'pulse', speed: 1.1, phase: 2.4, threshold: -0.1 } })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#04070f', '#0b1626', '#16283f');
      // hologram duel
      ctx.save();
      ctx.globalAlpha = 0.55 + Math.sin(t * 1.4) * 0.08;
      ctx.translate(800, 400);
      ctx.scale(1.7, 1.7);
      ctx.strokeStyle = '#4fd8ff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.shadowColor = '#4fd8ff'; ctx.shadowBlur = 20;
      // left stickman
      ctx.beginPath();
      ctx.moveTo(-150, 40); ctx.lineTo(-120, -10);
      ctx.moveTo(-120, -10); ctx.lineTo(-130, -60);
      ctx.moveTo(-120, -10); ctx.lineTo(-90, 20);
      ctx.moveTo(-130, -60); ctx.lineTo(-160, -20);
      ctx.moveTo(-130, -60); ctx.lineTo(-100, -20);
      ctx.moveTo(-120, -10); ctx.lineTo(-160, 60);
      ctx.moveTo(-120, -10); ctx.lineTo(-90, 60);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(-133, -80, 22, 0, 6.3); ctx.stroke();
      // right
      ctx.beginPath();
      ctx.moveTo(150, 40); ctx.lineTo(120, -10);
      ctx.moveTo(120, -10); ctx.lineTo(130, -60);
      ctx.moveTo(120, -10); ctx.lineTo(90, 20);
      ctx.moveTo(130, -60); ctx.lineTo(160, -20);
      ctx.moveTo(130, -60); ctx.lineTo(100, -20);
      ctx.moveTo(120, -10); ctx.lineTo(160, 60);
      ctx.moveTo(120, -10); ctx.lineTo(90, 60);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(133, -80, 22, 0, 6.3); ctx.stroke();
      // swords meeting
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-95, 20); ctx.lineTo(-30, -40); ctx.moveTo(95, 20); ctx.lineTo(30, -40); ctx.stroke();
      ctx.fillStyle = 'rgba(180,240,255,.9)';
      ctx.beginPath(); ctx.arc(0, -40, 8 + Math.sin(t * 8) * 3, 0, 6.3); ctx.fill();
      ctx.restore();
      U.noGlow(ctx);
      // grid floor
      ctx.strokeStyle = 'rgba(80,180,255,.14)'; ctx.lineWidth = 1.5;
      for (var i = 0; i < 12; i++) {
        ctx.beginPath(); ctx.moveTo(800, 640); ctx.lineTo(-200 + i * 180, 900); ctx.stroke();
      }
      vignette(ctx, 'rgba(0,4,12,.85)');
    }
  });

  /* 16 Seaport */
  defs.push({
    id: 'seaport', name: 'Seaport', ko: '씨포트', tag: 'HARBOR',
    theme: { bg: ['#1a1024', '#3d2440', '#8a4a3a'], accent: '#ffb36b', fog: 'rgba(255,160,90,.1)', lava: true },
    bounds: { left: 60, right: 1540 },
    deathY: 940,
    spawns: [{ x: 240, y: 600 }, { x: 1360, y: 600 }],
    platforms: [
      P(800, 720, 340, 26, { style: 'wood', motion: { type: 'float', amp: 80, speed: 0.55 } }),
      P(240, 700, 300, 26, { style: 'wood' }),
      P(1360, 700, 300, 26, { style: 'wood' }),
      P(800, 470, 220, 20, { style: 'wood' })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#160e20', '#3a2038', '#8a4a34');
      moon(ctx, 300, 180, 44, '#ffd9a0');
      water(ctx, t, 780, '#2a2038', '#0a0a14');
      // container stacks on the right dock
      var cols2 = ['#8a3a2a', '#3a5a7a', '#7a6a2a', '#4a7a5a'];
      for (var c = 0; c < 8; c++) {
        var cx3 = 1080 + (c % 4) * 104, cy3 = 640 - Math.floor(c / 4) * 58;
        ctx.fillStyle = cols2[c % 4];
        ctx.fillRect(cx3, cy3, 96, 54);
        ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2;
        ctx.strokeRect(cx3, cy3, 96, 54);
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.fillRect(cx3 + 4, cy3 + 4, 88, 6);
        ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1;
        for (var r = 1; r < 5; r++) {
          ctx.beginPath(); ctx.moveTo(cx3 + r * 19, cy3 + 8); ctx.lineTo(cx3 + r * 19, cy3 + 50); ctx.stroke();
        }
      }
      // harbor cranes
      for (var i2 = 0; i2 < 3; i2++) {
        var x = 280 + i2 * 480;
        var col = '#1b1420';
        ctx.strokeStyle = 'rgba(28,20,32,.95)';
        ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(x, 800); ctx.lineTo(x, 330); ctx.stroke();
        ctx.lineWidth = 8;
        ctx.beginPath(); ctx.moveTo(x - 10, 330); ctx.lineTo(x + 210, 330); ctx.stroke();
        // truss diagonals
        ctx.strokeStyle = 'rgba(40,28,44,.8)'; ctx.lineWidth = 3;
        for (var d = 0; d < 5; d++) {
          ctx.beginPath();
          ctx.moveTo(x + d * 42, 330);
          ctx.lineTo(x + (d + 1) * 42, 362);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x + (d + 1) * 42, 330);
          ctx.lineTo(x + d * 42, 362);
          ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(x, 330); ctx.lineTo(x, 362); ctx.lineTo(x + 210, 362); ctx.lineTo(x + 210, 330); ctx.stroke();
        // cab
        ctx.fillStyle = 'rgba(34,24,36,.95)';
        U.rr(ctx, x + 120, 320, 52, 34, 4); ctx.fill();
        ctx.fillStyle = 'rgba(255,200,120,.5)';
        ctx.fillRect(x + 128, 328, 16, 12);
        // cable + hanging container
        var sway = Math.sin(t * 0.6 + i2) * 6;
        ctx.strokeStyle = 'rgba(20,14,22,.9)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x + 190, 330); ctx.lineTo(x + 190 + sway, 470); ctx.stroke();
        ctx.save();
        ctx.translate(x + 190 + sway, 500);
        ctx.rotate(Math.sin(t * 0.5 + i2) * 0.02);
        ctx.fillStyle = cols2[(i2 + 1) % 4];
        ctx.fillRect(-32, -30, 64, 60);
        ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2; ctx.strokeRect(-32, -30, 64, 60);
        ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(-28, -26, 56, 5);
        ctx.restore();
      }
      // dock edge
      ctx.fillStyle = 'rgba(18,12,20,.95)';
      ctx.fillRect(-40, 742, W + 80, 26);
      ctx.strokeStyle = 'rgba(255,190,120,.18)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-40, 742); ctx.lineTo(W + 40, 742); ctx.stroke();
      for (var b2 = 0; b2 < 12; b2++) {
        var bx2 = 60 + b2 * 140;
        ctx.fillStyle = 'rgba(30,22,32,.95)';
        U.rr(ctx, bx2, 712, 14, 32, 4); ctx.fill();
      }
      // reflections
      ctx.globalAlpha = 0.25;
      for (var r = 0; r < 20; r++) {
        ctx.fillStyle = 'rgba(255,190,120,.5)';
        ctx.fillRect(100 + (r * 71) % 1400, 800 + (r * 13) % 80, 40, 3);
      }
      ctx.globalAlpha = 1;
      vignette(ctx, 'rgba(8,2,10,.78)');
    }
  });

  /* 17 Equilibrium */
  (function () {
    var plats = [];
    for (var i = 0; i < 8; i++) {
      var a = i / 8 * Math.PI * 2;
      var cx = 800 + Math.cos(a) * 330, cy = 460 + Math.sin(a) * 200;
      var staticOne = (i === 2 || i === 6);
      // the two standing stones sit outside the orbit's sweep so an idle
      // fighter is never knocked off by a passing platform
      var px = staticOne ? (i === 2 ? 250 : 1350) : cx;
      var py = staticOne ? 700 : cy;
      plats.push(P(px, py, staticOne ? 210 : 160, 20, {
        style: 'gold',
        motion: staticOne ? null : {
          type: 'orbit', pivotX: 800, pivotY: 460, radius: 330, speed: 0.32,
          phase: a, spin: true
        }
      }));
    }
    defs.push({
      id: 'equilibrium', name: 'Equilibrium', ko: '이퀼리브리엄', tag: 'ORBIT',
      theme: { bg: ['#0d0a1a', '#1c1630', '#3a2a4a'], accent: '#ffcf6b', fog: 'rgba(200,160,255,.1)', lava: false },
      bounds: { left: 100, right: 1500 },
      deathY: 950,
      spawns: [{ x: 250, y: 690 }, { x: 1350, y: 690 }],
      platforms: plats,
      decor: function (ctx, t) {
        skyGrad(ctx, '#090616', '#181228', '#2e2040');
        stars(ctx, t, 70, { x: 0, y: 0, w: W, h: 420 });
        // giant statue
        ctx.fillStyle = 'rgba(40,32,56,.95)';
        ctx.beginPath(); ctx.arc(800, 260, 74, 0, 6.3); ctx.fill();
        ctx.fillRect(740, 330, 120, 300);
        ctx.fillRect(690, 360, 40, 260);
        ctx.fillRect(870, 360, 40, 260);
        ctx.fillStyle = 'rgba(255,210,120,.55)';
        ctx.beginPath(); ctx.arc(776, 250, 8, 0, 6.3); ctx.fill();
        ctx.beginPath(); ctx.arc(824, 250, 8, 0, 6.3); ctx.fill();
        ctx.strokeStyle = 'rgba(255,210,120,.35)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(800, 280, 26, 0.3, Math.PI - 0.3); ctx.stroke();
        // broken ring
        ctx.strokeStyle = 'rgba(255,210,120,.18)'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(800, 460, 330, -0.4, 2.3); ctx.stroke();
        ctx.beginPath(); ctx.arc(800, 460, 330, 3.2, 5.6); ctx.stroke();
        vignette(ctx, 'rgba(4,2,10,.8)');
      }
    });
  })();

  /* 18 Forge */
  defs.push({
    id: 'forge', name: 'Forge', ko: '포지', tag: 'PRESS',
    theme: { bg: ['#140a06', '#33180c', '#6b3014'], accent: '#ffae42', fog: 'rgba(255,140,50,.14)', lava: true },
    bounds: { left: 40, right: 1560 },
    deathY: 900,
    spawns: [{ x: 300, y: 560 }, { x: 1300, y: 560 }],
    platforms: [
      P(800, 700, 300, 26, { style: 'metal', motion: { type: 'rotate', speed: 0.7 } }),
      P(300, 640, 220, 24, { style: 'metal' }),
      P(1300, 640, 220, 24, { style: 'metal' }),
      P(800, 450, 200, 20, { style: 'metal' })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#100804', '#2a1408', '#522a10');
      // brick back wall
      ctx.strokeStyle = 'rgba(255,150,60,.06)';
      ctx.lineWidth = 1;
      for (var by = 120; by < 700; by += 34) {
        ctx.beginPath(); ctx.moveTo(-40, by); ctx.lineTo(W + 40, by); ctx.stroke();
        for (var bx = -20 + (by / 34 % 2) * 22; bx < W; bx += 44) {
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by + 34); ctx.stroke();
        }
      }
      // glowing forge mouth behind
      var fg = ctx.createRadialGradient(800, 470, 30, 800, 470, 330);
      fg.addColorStop(0, 'rgba(255,160,60,.5)');
      fg.addColorStop(0.4, 'rgba(255,100,20,.18)');
      fg.addColorStop(1, 'rgba(255,80,10,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(400, 200, 800, 560);
      ctx.strokeStyle = '#3a1a08'; ctx.lineWidth = 16;
      ctx.beginPath(); ctx.arc(800, 470, 150, Math.PI, Math.PI * 2); ctx.stroke();
      // press machines
      for (var s2 = 0; s2 < 2; s2++) {
        var px = s2 ? 1400 : 200;
        var press = Math.abs(Math.sin(t * 1.6 + s2 * 2)) * 70;
        ctx.fillStyle = '#241208';
        ctx.fillRect(px - 96, 190, 192, 120);
        ctx.fillStyle = '#3a1c0a';
        ctx.fillRect(px - 70, 300, 22, 240);
        ctx.fillRect(px + 48, 300, 22, 240);
        ctx.fillStyle = '#5b6678';
        ctx.fillRect(px - 12, 300, 24, 150);
        // hydraulic head
        ctx.fillStyle = '#6b7688';
        U.rr(ctx, px - 74, 470 + press, 148, 46, 6); ctx.fill();
        ctx.fillStyle = 'rgba(255,150,60,.9)';
        ctx.fillRect(px - 70, 466 + press, 140, 6);
        // warning stripes
        ctx.fillStyle = 'rgba(255,190,60,.5)';
        for (var st = 0; st < 5; st++) ctx.fillRect(px - 80 + st * 34, 210, 16, 8);
        // glow under press
        var pg = ctx.createLinearGradient(px, 470 + press, px, 560 + press);
        pg.addColorStop(0, 'rgba(255,150,50,.35)');
        pg.addColorStop(1, 'rgba(255,150,50,0)');
        ctx.fillStyle = pg;
        ctx.fillRect(px - 76, 470 + press, 152, 90 + press);
      }
      // anvil
      ctx.fillStyle = '#2a1a0c';
      ctx.fillRect(760, 640, 80, 46);
      U.poly(ctx, [[706, 620], [894, 620], [860, 590], [740, 590]], '#4d2e14'); ctx.fill();
      ctx.strokeStyle = 'rgba(255,180,80,.55)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(742, 592); ctx.lineTo(858, 592); ctx.stroke();
      // hanging chains & tools
      ctx.strokeStyle = 'rgba(30,16,8,.9)'; ctx.lineWidth = 3;
      for (var c = 0; c < 6; c++) {
        var cx2 = 330 + c * 190;
        var sway2 = Math.sin(t * 0.9 + c) * 4;
        ctx.beginPath();
        for (var y = 0; y < 130 + (c % 3) * 40; y += 12) {
          ctx.lineTo(cx2 + sway2 * (y / 160) + Math.sin(y * 0.4) * 2, y);
        }
        ctx.stroke();
      }
      // sparks
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (var i2 = 0; i2 < 22; i2++) {
        var ph = (t * 1.1 + i2 * 0.37) % 1;
        var sx2 = 800 + Math.sin(i2 * 2.3) * 120 * ph;
        var sy2 = 640 - ph * 260;
        ctx.fillStyle = 'rgba(255,' + (170 + Math.round(60 * (1 - ph))) + ',80,' + (1 - ph) * 0.8 + ')';
        ctx.fillRect(sx2, sy2, 2.4, 2.4);
      }
      ctx.restore();
      lavaSea(ctx, t, 820, '#ff7a1a', '#b02a00');
      vignette(ctx, 'rgba(10,4,0,.82)');
    }
  });

  /* 19 Ghost Town */
  defs.push({
    id: 'ghost', name: 'Ghost Town', ko: '고스트 타운', tag: 'SWING',
    theme: { bg: ['#0e0818', '#221436', '#3d2850'], accent: '#c9a2ff', fog: 'rgba(170,120,255,.12)', lava: false },
    bounds: { left: 60, right: 1540 },
    deathY: 960,
    // fair start: the old layout dropped both fighters 85px apart on a 200px
    // seesaw, so an idle P1 was shoved into the void in ~1.8s. The centre stage
    // is now 560 wide with a gentler sway and the two start 340px apart
    // (110px inside each rim).
    spawns: [{ x: 630, y: 570 }, { x: 970, y: 570 }],
    platforms: [
      P(800, 660, 560, 22, { style: 'wood', motion: { type: 'swing', pivotX: 800, pivotY: 200, len: 460, speed: 0.7, amp: 0.3 } }),
      P(380, 560, 200, 22, { style: 'wood', motion: { type: 'swing', pivotX: 380, pivotY: 120, len: 440, speed: 0.9, amp: 0.55, tilt: 0 } }),
      P(1220, 560, 200, 22, { style: 'wood', motion: { type: 'swing', pivotX: 1220, pivotY: 120, len: 440, speed: 0.9, amp: 0.55, tilt: 0 } }),
      P(800, 380, 180, 20, { style: 'wood' })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#0a0614', '#1d1230', '#33224a');
      moon(ctx, 1120, 200, 70, '#e8dcff');
      stars(ctx, t, 60, { x: 0, y: 0, w: W, h: 460 });
      // mansion
      ctx.fillStyle = 'rgba(18,12,28,.96)';
      ctx.fillRect(420, 260, 760, 500);
      U.poly(ctx, [[380, 260], [800, 130], [1220, 260]], 'rgba(18,12,28,.96)'); ctx.fill();
      // windows
      for (var i = 0; i < 5; i++) {
        for (var k = 0; k < 2; k++) {
          var wx = 470 + i * 130, wy = 330 + k * 130;
          ctx.fillStyle = i === 2 ? 'rgba(255,200,110,.55)' : 'rgba(120,90,180,.25)';
          U.rr(ctx, wx, wy, 56, 74, 28); ctx.fill();
          ctx.strokeStyle = 'rgba(10,6,16,.9)'; ctx.lineWidth = 4; ctx.stroke();
        }
      }
      // ghost wisps
      for (var g2 = 0; g2 < 5; g2++) {
        var gx = 200 + g2 * 300 + Math.sin(t * 0.7 + g2) * 40;
        var gy = 300 + Math.cos(t * 0.9 + g2 * 2) * 50;
        ctx.fillStyle = 'rgba(220,200,255,.18)';
        ctx.beginPath(); ctx.arc(gx, gy, 26, 0, 6.3); ctx.fill();
        U.poly(ctx, [[gx - 26, gy], [gx + 26, gy], [gx + 14, gy + 40], [gx, gy + 24], [gx - 14, gy + 40]], 'rgba(220,200,255,.18)'); ctx.fill();
      }
      // fence
      ctx.strokeStyle = 'rgba(10,6,16,.9)'; ctx.lineWidth = 6;
      for (var f = 0; f < 24; f++) {
        var fx = f * 70;
        ctx.beginPath(); ctx.moveTo(fx, 780); ctx.lineTo(fx, 700); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(0, 720); ctx.lineTo(W, 720); ctx.stroke();
      vignette(ctx, 'rgba(4,2,10,.82)');
    }
  });

  /* 20 Guardian */
  defs.push({
    id: 'guardian', name: 'Guardian', ko: '가디언', tag: 'LAVA LIFT',
    theme: { bg: ['#150a08', '#33180e', '#5a2a14'], accent: '#ff8a3a', fog: 'rgba(255,120,50,.14)', lava: true },
    bounds: { left: 60, right: 1540 },
    deathY: 900,
    spawns: [{ x: 735, y: 540 }, { x: 865, y: 540 }],
    platforms: [
      P(800, 660, 300, 26, { style: 'stone', motion: { type: 'float', amp: 120, speed: 0.7 } }),
      P(320, 560, 180, 22, { style: 'stone' }),
      P(1280, 560, 180, 22, { style: 'stone' })
    ],
    decor: function (ctx, t) {
      skyGrad(ctx, '#120806', '#301408', '#5a2610');
      // two guardian statues
      function statue(x, dir) {
        ctx.fillStyle = 'rgba(36,18,10,.97)';
        ctx.fillRect(x - 60, 300, 120, 420);
        ctx.beginPath(); ctx.arc(x, 270, 56, 0, 6.3); ctx.fill();
        ctx.fillRect(x + dir * 60, 320, 90, 44);
        ctx.fillStyle = 'rgba(255,150,60,.8)';
        ctx.beginPath(); ctx.arc(x + dir * 18, 264, 9, 0, 6.3); ctx.fill();
        ctx.strokeStyle = 'rgba(255,120,40,.35)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x - 30, 300); ctx.lineTo(x + 30, 340); ctx.stroke();
      }
      statue(300, 1);
      statue(1300, -1);
      // central altar glow
      var g = ctx.createRadialGradient(800, 760, 30, 800, 760, 280);
      g.addColorStop(0, 'rgba(255,180,80,.5)');
      g.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = g; ctx.fillRect(400, 500, 800, 400);
      lavaSea(ctx, t, 820, '#ff7a1a', '#a02000');
      flames(ctx, t, 820, '#ff9a3a');
      vignette(ctx, 'rgba(12,4,2,.8)');
    }
  });

  /* 21 Castle Rock */
  (function () {
    var plats = [];
    for (var i = 0; i < 6; i++) {
      var x = 250 + (i % 3) * 500, y = 420 + Math.floor(i / 3) * 220;
      plats.push(P(x, y, 200, 26, {
        style: 'rock',
        motion: { type: 'float', amp: 55, speed: 0.8, phase: i * 1.4 }
      }));
    }
    defs.push({
      id: 'castle', name: 'Castle Rock', ko: '캐슬 락', tag: 'DUNGEON',
      theme: { bg: ['#0a0a12', '#1c1c2a', '#34344a'], accent: '#ffd166', fog: 'rgba(160,160,200,.08)', lava: false },
      bounds: { left: 90, right: 1510 },
      deathY: 1050,
      spawns: [{ x: 500, y: 600 }, { x: 1100, y: 600 }],
      platforms: plats.concat([P(800, 800, 1200, 50, { style: 'rock' })]),
      walls: [
        P(70, 500, 70, 700, { style: 'rock', hidden: true }),
        P(1530, 500, 70, 700, { style: 'rock', hidden: true }),
        P(800, 60, 1500, 60, { style: 'rock', hidden: true })
      ],
      decor: function (ctx, t) {
        skyGrad(ctx, '#07070d', '#16161f', '#2b2b3c');
        // dungeon arches
        for (var i = 0; i < 4; i++) {
          var x = 160 + i * 430;
          ctx.fillStyle = 'rgba(20,20,30,.95)';
          ctx.fillRect(x - 90, 200, 180, 620);
          ctx.fillStyle = 'rgba(8,8,12,1)';
          ctx.beginPath();
          ctx.moveTo(x - 60, 640);
          ctx.lineTo(x - 60, 420);
          ctx.arc(x, 420, 60, Math.PI, 0);
          ctx.lineTo(x + 60, 640);
          ctx.closePath(); ctx.fill();
        }
        // torches
        for (var k = 0; k < 6; k++) {
          var tx = 130 + k * 270;
          ctx.fillStyle = '#3a2a1a';
          ctx.fillRect(tx - 4, 440, 8, 40);
          var fl = Math.sin(t * 9 + k) * 6;
          ctx.fillStyle = 'rgba(255,170,60,.85)';
          ctx.shadowColor = '#ff9a2a'; ctx.shadowBlur = 22;
          ctx.beginPath(); ctx.ellipse(tx, 430 + fl * 0.2, 9, 18 + fl, 0, 0, 6.3); ctx.fill();
          U.noGlow(ctx);
        }
        // chains
        ctx.strokeStyle = 'rgba(60,60,80,.6)'; ctx.lineWidth = 3;
        for (var c = 0; c < 4; c++) {
          var cx = 300 + c * 340;
          ctx.beginPath();
          for (var y = 100; y < 300; y += 12) ctx.lineTo(cx + Math.sin(y * 0.12 + t) * 3, y);
          ctx.stroke();
        }
        vignette(ctx, 'rgba(0,0,4,.85)');
      }
    });
  })();

  /* ---------------- finalise maps ---------------- */
  function clouds(ctx, t) {
    ctx.fillStyle = 'rgba(200,220,255,.06)';
    for (var i = 0; i < 6; i++) {
      var x = ((i * 320 + t * 6) % (W + 500)) - 200;
      var y = 120 + (i % 3) * 70;
      ctx.beginPath();
      ctx.ellipse(x, y, 160, 40, 0, 0, 6.3); ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x + 70, y - 20, 100, 34, 0, 0, 6.3); ctx.fill();
    }
  }

  defs.forEach(function (d) {
    d.platforms = d.platforms || [];
    d.walls = d.walls || [];
    if (!d.spawns) d.spawns = [{ x: 600, y: 600 }, { x: 1000, y: 600 }];
    if (d.spawns.length < 2) d.spawns = [d.spawns[0], { x: W - d.spawns[0].x, y: d.spawns[0].y }];
    d.killY = d.deathY || 1000;
    d.lava = !!(d.theme && d.theme.lava);
    d.lavaY = d.lavaY || (d.lava ? 852 : 1000);
    M.list.push(d);
    M.byId[d.id] = d;
  });

  M.get = function (id) { return M.byId[id] || M.list[0]; };
  M.random = function () { return M.list[Math.floor(Math.random() * M.list.length)]; };

  /* ---------------- rendering ---------------- */
  M.drawBackground = function (ctx, map, time) {
    ctx.save();
    if (map.decor) map.decor(ctx, time);
    // ambience lift: keeps dark themes readable on small screens
    var acc = (map.theme && map.theme.accent) || '#ffd166';
    ctx.globalCompositeOperation = 'lighter';
    var lg = ctx.createLinearGradient(0, -200, 0, H);
    lg.addColorStop(0, U.rgba(acc, 0.10));
    lg.addColorStop(0.55, U.rgba(acc, 0.055));
    lg.addColorStop(1, U.rgba(acc, 0.02));
    ctx.fillStyle = lg;
    ctx.fillRect(-400, -300, W + 800, H + 700);
    // soft top light
    var rad = ctx.createRadialGradient(W / 2, 120, 40, W / 2, 120, 760);
    rad.addColorStop(0, 'rgba(255,255,255,.09)');
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(-400, -300, W + 800, H + 700);
    ctx.restore();
  };

  M.drawPlatform = function (ctx, p, time) {
    if (p.hidden || p.visible === false) return;
    ctx.save();
    ctx.translate(p.cx, p.cy);
    ctx.rotate(p.angle || 0);
    var w = p.w, h = p.h;
    var style = p.style || 'stone';
    var top = null, body = null, edge = 'rgba(0,0,0,.45)';
    switch (style) {
      case 'sand': top = '#e0b060'; body = '#a8763a'; edge = '#6b4a20'; break;
      case 'gold': top = '#ffd166'; body = '#a8762a'; edge = '#5e3d0e'; break;
      case 'wood': top = '#b07a3f'; body = '#6b4a2a'; edge = '#3d2a16'; break;
      case 'metal': top = '#8d99ae'; body = '#4a5568'; edge = '#232c3a'; break;
      case 'ice': top = '#cdf4ff'; body = 'rgba(90,180,220,.75)'; edge = '#3d7a9c'; break;
      case 'lava': top = '#5a2a1a'; body = '#2a1208'; edge = '#ff7a1a'; break;
      case 'bone': top = '#e8dfc0'; body = '#a89a78'; edge = '#5a5040'; break;
      case 'tentacle': top = '#5a8a7a'; body = '#2a4a42'; edge = '#122a24'; break;
      case 'neon': top = '#4fd8ff'; body = 'rgba(20,50,80,.85)'; edge = '#4fd8ff'; break;
      case 'rock': top = '#6b6676'; body = '#3a3644'; edge = '#1a1820'; break;
      case 'crate': top = '#c9a24a'; body = '#8a5f16'; edge = '#4d3508'; break;
      case 'truck': top = '#2f4a6b'; body = '#1b2c42'; edge = '#0a1420'; break;
      default: top = '#8d99ae'; body = '#4a5568'; edge = '#232c3a';
    }
    if (style === 'neon') {
      ctx.shadowColor = '#4fd8ff'; ctx.shadowBlur = 14;
    }
    U.rr(ctx, -w / 2, -h / 2, w, h, Math.min(8, h / 2));
    if (body) { ctx.fillStyle = body; ctx.fill(); }
    ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke();
    // top highlight strip
    var th = Math.min(6, h * 0.28);
    ctx.fillStyle = top;
    ctx.globalAlpha = 0.95;
    U.rr(ctx, -w / 2 + 2, -h / 2 + 1, w - 4, th, th / 2); ctx.fill();
    ctx.globalAlpha = 1;
    if (style === 'truck') {
      // container ribs and wheels
      ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 1.5;
      for (var i = 1; i < 6; i++) {
        ctx.beginPath(); ctx.moveTo(-w / 2 + i * w / 6, -h / 2 + 8); ctx.lineTo(-w / 2 + i * w / 6, h / 2 - 4); ctx.stroke();
      }
      ctx.fillStyle = '#11161e';
      for (var k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.arc(-w / 2 + 60 + k * (w - 120) / 2, h / 2 + 2, 10, 0, 6.3); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,220,120,.6)';
      ctx.fillRect(w / 2 - 12, -4, 8, 6);
    } else if (style === 'lava') {
      ctx.strokeStyle = 'rgba(255,120,30,.7)'; ctx.lineWidth = 2;
      ctx.shadowColor = '#ff7a1a'; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.moveTo(-w / 2 + 6, 0); ctx.lineTo(w / 2 - 6, 0); ctx.stroke();
    } else if (style === 'neon') {
      ctx.strokeStyle = 'rgba(160,240,255,.8)'; ctx.lineWidth = 1.4;
      ctx.strokeRect(-w / 2 + 6, -h / 2 + 4, w - 12, h - 8);
    } else if (style === 'rock') {
      // rock cracks
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-w * 0.3, 1); ctx.lineTo(-w * 0.1, -3); ctx.lineTo(w * 0.1, 2); ctx.stroke();
    }
    if (p.temp) {
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = p.color || 'rgba(160,240,255,.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    }
    U.noGlow(ctx);
    ctx.restore();
  };

  /* preview for map cards */
  M.drawPreview = function (canvas, map) {
    if (!canvas || !map) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width, h = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var s = Math.max(w / W, h / H) * 1.02;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(s, s);
    ctx.translate(-W / 2, -H / 2);
    try { M.drawBackground(ctx, map, 0.7); } catch (e) { }
    var list = map.platforms.concat(map.walls);
    for (var i = 0; i < list.length; i++) M.drawPlatform(ctx, list[i], 0);
    ctx.restore();
  };
})();
