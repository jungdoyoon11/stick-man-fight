/* ============================================================
   utils.js — math, color, drawing helpers
   ============================================================ */
(function () {
  'use strict';
  var SD = (window.SD = window.SD || {});
  var U = (SD.U = {});

  U.TAU = Math.PI * 2;
  U.PI = Math.PI;
  U.D2R = Math.PI / 180;

  U.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  U.clamp01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  U.lerp = function (a, b, t) { return a + (b - a) * t; };
  U.damp = function (a, b, lambda, dt) { return U.lerp(a, b, 1 - Math.exp(-lambda * dt)); };
  U.sign = function (v) { return v < 0 ? -1 : 1; };
  U.rand = function (a, b) {
    if (a === undefined) return Math.random();
    if (b === undefined) return Math.random() * a;
    return a + Math.random() * (b - a);
  };
  U.randInt = function (a, b) { return Math.floor(U.rand(a, b + 1)); };
  U.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  U.chance = function (p) { return Math.random() < p; };
  U.shuffle = function (arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  U.dist = function (x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); };
  U.dist2 = function (x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; };
  U.len = function (x, y) { return Math.hypot(x, y); };
  U.norm = function (x, y) {
    var l = Math.hypot(x, y);
    if (l < 0.00001) return { x: 0, y: 0 };
    return { x: x / l, y: y / l };
  };
  U.wrapAngle = function (a) {
    while (a > Math.PI) a -= U.TAU;
    while (a < -Math.PI) a += U.TAU;
    return a;
  };
  U.angDiff = function (a, b) { return U.wrapAngle(b - a); };
  U.angLerp = function (a, b, t) { return a + U.angDiff(a, b) * t; };
  U.angDamp = function (a, b, lambda, dt) { return U.angLerp(a, b, 1 - Math.exp(-lambda * dt)); };
  U.rotate = function (x, y, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return { x: x * c - y * s, y: x * s + y * c };
  };
  U.pointSeg = function (px, py, ax, ay, bx, by) {
    var abx = bx - ax, aby = by - ay;
    var l2 = abx * abx + aby * aby;
    var t = l2 > 0.000001 ? ((px - ax) * abx + (py - ay) * aby) / l2 : 0;
    t = U.clamp01(t);
    var cx = ax + abx * t, cy = ay + aby * t;
    return { x: cx, y: cy, t: t, d: Math.hypot(px - cx, py - cy) };
  };
  U.segSeg = function (ax, ay, bx, by, cx, cy, dx, dy) {
    // returns t along AB of closest approach, or null when not intersecting
    var r1x = bx - ax, r1y = by - ay, r2x = dx - cx, r2y = dy - cy;
    var den = r1x * r2y - r1y * r2x;
    if (Math.abs(den) < 0.00001) return null;
    var t = ((cx - ax) * r2y - (cy - ay) * r2x) / den;
    var u = ((cx - ax) * r1y - (cy - ay) * r1x) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { t: t, u: u, x: ax + r1x * t, y: ay + r1y * t };
  };

  /* ---------- colour ---------- */
  U.hexToRgb = function (h) {
    if (!h) return { r: 255, g: 255, b: 255 };
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    if (isNaN(n)) return { r: 255, g: 255, b: 255 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  };
  U.rgb = function (c, a) {
    var o = U.hexToRgb(c);
    return a === undefined ? 'rgb(' + o.r + ',' + o.g + ',' + o.b + ')' : 'rgba(' + o.r + ',' + o.g + ',' + o.b + ',' + a + ')';
  };
  U.rgba = U.rgb;
  U.shade = function (hex, pct) {
    var c = U.hexToRgb(hex);
    var f = pct / 100;
    var t = f < 0 ? 0 : 255, p = Math.abs(f);
    return 'rgb(' + Math.round((t - c.r) * p + c.r) + ',' + Math.round((t - c.g) * p + c.g) + ',' + Math.round((t - c.b) * p + c.b) + ')';
  };
  U.mix = function (a, b, t) {
    var x = U.hexToRgb(a), y = U.hexToRgb(b);
    return 'rgb(' + Math.round(x.r + (y.r - x.r) * t) + ',' + Math.round(x.g + (y.g - x.g) * t) + ',' + Math.round(x.b + (y.b - x.b) * t) + ')';
  };
  U.hsl = function (h, s, l, a) {
    return 'hsla(' + h + ',' + s + '%,' + l + '%,' + (a === undefined ? 1 : a) + ')';
  };
  U.lum = function (hex) {
    var c = U.hexToRgb(hex);
    return (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) / 255;
  };

  /* ---------- drawing ---------- */
  U.rr = function (ctx, x, y, w, h, r) {
    var rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  };
  U.circle = function (ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.01, r), 0, U.TAU);
  };
  U.poly = function (ctx, pts, close) {
    if (!pts || !pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (close !== false) ctx.closePath();
  };
  U.glow = function (ctx, color, blur) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
  };
  U.noGlow = function (ctx) { ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; };

  U.line = function (ctx, x1, y1, x2, y2, color, w, cap) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = cap || 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  U.lerpPt = function (a, b, t) { return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; }

  /* ---------- misc ---------- */
  U.uid = (function () { var n = 0; return function () { return 'e' + (++n); }; })();
  U.now = function () { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); };
  U.fmtInt = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  U.clampAll = function (obj, keys) {
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (typeof obj[k] === 'number' && !isFinite(obj[k])) obj[k] = 0;
    }
  };

  /* ------------------------------------------------------------
     stickman bodies — thick black outline + flat colour fill
     (Battle of the Red & Blue Agents look)
     ------------------------------------------------------------ */
  U.STICK = { leg: 5.8, arm: 5.2, torso: 6.6, neck: 4.8, head: 13.4, out: 3.4, ink: '#08090d' };

  function stickSegments(p, kind) {
    var LEG = U.STICK.leg, ARM = U.STICK.arm, TORSO = U.STICK.torso, NECK = U.STICK.neck;
    if (kind === 'legs') {
      return [[p.hip, p.kneeL, LEG], [p.kneeL, p.footL, LEG],
        [p.hip, p.kneeR, LEG], [p.kneeR, p.footR, LEG]];
    }
    if (kind === 'offarm') return [[p.sh2, p.elbow2, ARM], [p.elbow2, p.offHand, ARM]];
    if (kind === 'arm') return [[p.sh, p.elbow, ARM], [p.elbow, p.hand, ARM]];
    return [[p.hip, p.chest, TORSO], [p.chest, p.neck, NECK]];
  }

  U.stickPart = function (ctx, p, col, kind, opt) {
    opt = opt || {};
    var s = p.scale || 1;
    var o = (opt.out === undefined ? U.STICK.out : opt.out) * s;
    var ink = opt.ink || U.STICK.ink;
    var segs = stickSegments(p, kind);
    var i, sg;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // silhouette pass
    for (i = 0; i < segs.length; i++) {
      sg = segs[i];
      U.line(ctx, sg[0].x, sg[0].y, sg[1].x, sg[1].y, ink, sg[2] * s + o * 2);
    }
    // fill pass
    for (i = 0; i < segs.length; i++) {
      sg = segs[i];
      U.line(ctx, sg[0].x, sg[0].y, sg[1].x, sg[1].y, col, sg[2] * s);
    }
  };

  U.stickHead = function (ctx, p, col, opt) {
    opt = opt || {};
    var s = p.scale || 1;
    var o = (opt.out === undefined ? U.STICK.out : opt.out) * s;
    var ink = opt.ink || U.STICK.ink;
    var hr = (opt.r || U.STICK.head) * s;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (opt.square) {
      var hh = hr * 1.02;
      U.rr(ctx, p.head.x - hh, p.head.y - hh, hh * 2, hh * 2, 3 * s);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = o * 2;
      ctx.stroke();
      return;
    }
    ctx.beginPath();
    ctx.arc(p.head.x, p.head.y, hr, 0, U.TAU);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = o * 2;
    ctx.stroke();
  };

  /** angry eye slit — the signature look of the agents */
  U.stickEye = function (ctx, p, opt) {
    opt = opt || {};
    var s = p.scale || 1;
    var hr = (opt.r || U.STICK.head) * s;
    var f = (opt.facing || 1) >= 0 ? 1 : -1;
    var ex = p.head.x + f * hr * 0.36;
    var ey = p.head.y - hr * 0.06;
    var ew = hr * 0.46, eh = hr * 0.19;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(f * -0.34);
    ctx.fillStyle = opt.eyeColor || '#0a0b10';
    U.rr(ctx, -ew / 2, -eh / 2, ew, eh, eh * 0.45);
    ctx.fill();
    ctx.restore();
  };

  /**
   * One clean silhouette: every limb is inked first, then filled, so the
   * body reads as a single black-outlined coloured figure (no inner seams).
   */
  U.stickWhole = function (ctx, p, col, opt) {
    opt = opt || {};
    var s = p.scale || 1;
    var o = (opt.out === undefined ? U.STICK.out : opt.out) * s;
    var ink = opt.ink || U.STICK.ink;
    var parts = ['legs', 'offarm', 'torso', 'arm'];
    var hr = (opt.r || U.STICK.head) * s;
    var i, j, segs, sg;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // ink pass
    for (i = 0; i < parts.length; i++) {
      segs = stickSegments(p, parts[i]);
      for (j = 0; j < segs.length; j++) {
        sg = segs[j];
        U.line(ctx, sg[0].x, sg[0].y, sg[1].x, sg[1].y, ink, sg[2] * s + o * 2);
      }
    }
    if (!opt.noHead) {
      ctx.beginPath();
      ctx.arc(p.head.x, p.head.y, hr + o, 0, U.TAU);
      ctx.fillStyle = ink;
      ctx.fill();
    }
    // fill pass
    for (i = 0; i < parts.length; i++) {
      segs = stickSegments(p, parts[i]);
      for (j = 0; j < segs.length; j++) {
        sg = segs[j];
        U.line(ctx, sg[0].x, sg[0].y, sg[1].x, sg[1].y, col, sg[2] * s);
      }
    }
    if (!opt.noHead) {
      ctx.beginPath();
      ctx.arc(p.head.x, p.head.y, hr, 0, U.TAU);
      ctx.fillStyle = col;
      ctx.fill();
      if (opt.eye !== false) U.stickEye(ctx, p, opt);
    }
  };

  /** whole body (legs + torso + off arm + head) in the outline/fill style */
  U.stickFigure = function (ctx, p, col, opt) {
    opt = opt || {};
    U.stickPart(ctx, p, col, 'legs', opt);
    U.stickPart(ctx, p, col, 'offarm', opt);
    U.stickPart(ctx, p, col, 'torso', opt);
    U.stickHead(ctx, p, col, opt);
    if (opt.eye !== false) U.stickEye(ctx, p, opt);
    U.stickPart(ctx, p, col, 'arm', opt);
  };
})();
