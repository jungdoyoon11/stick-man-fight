/* ============================================================
   physics.js — capsule bodies vs oriented platforms, motion, rays
   ============================================================ */
(function () {
  'use strict';
  var SD = window.SD, U = SD.U;
  var P = (SD.Physics = {});

  P.GRAV = 2450;
  P.MAXV = 4200;

  /* ---------- platform motion ---------- */
  P.updatePlatforms = function (map, t, dt) {
    var list = map.platforms;
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var px = p.cx, py = p.cy, pa = p.angle;
      if (p.motion) {
        var m = p.motion;
        if (m.type === 'float') {
          var oy = Math.sin(t * m.speed + m.phase) * m.amp;
          var ox = m.ampX ? Math.sin(t * (m.speedX || m.speed) + m.phase) * m.ampX : 0;
          p.cx = p.baseX + ox;
          p.cy = p.baseY + oy;
        } else if (m.type === 'rotate') {
          p.angle = p.baseAngle + t * m.speed;
        } else if (m.type === 'orbit') {
          var a = t * m.speed + m.phase;
          p.cx = m.pivotX + Math.cos(a) * m.radius;
          p.cy = m.pivotY + Math.sin(a) * m.radius;
          p.angle = m.spin ? a + Math.PI / 2 : p.baseAngle;
        } else if (m.type === 'swing') {
          var ang = Math.sin(t * m.speed + m.phase) * m.amp;
          p.cx = m.pivotX + Math.sin(ang) * m.len;
          p.cy = m.pivotY + Math.cos(ang) * m.len;
          p.angle = -ang + (m.tilt || 0);
        } else if (m.type === 'slide') {
          // horizontal loop, wraps around the arena
          var span = m.span || 2200;
          var off = ((t * m.speed + m.phase) % span + span) % span;
          p.cx = m.x0 + off;
          if (p.cx > m.wrapMax) p.cx -= span;
        } else if (m.type === 'pulse') {
          p.visible = Math.sin(t * m.speed + m.phase) > (m.threshold || -0.2);
        }
      }
      p.dx = p.cx - px;
      p.dy = p.cy - py;
      if (p.angle !== pa) p.dAng = U.wrapAngle(p.angle - pa);
      else p.dAng = 0;
      if (p.visible === undefined) p.visible = true;
    }
  };

  /* ---------- circle vs oriented rect ---------- */
  P.circleRect = function (cx, cy, r, p, forceUp) {
    if (p.visible === false || p.solid === false) return null;
    var ca = Math.cos(-p.angle), sa = Math.sin(-p.angle);
    var dx = cx - p.cx, dy = cy - p.cy;
    var lx = dx * ca - dy * sa;
    var ly = dx * sa + dy * ca;
    var hw = p.w * 0.5, hh = p.h * 0.5;
    var nx = U.clamp(lx, -hw, hw), ny = U.clamp(ly, -hh, hh);
    var ddx = lx - nx, ddy = ly - ny;
    var d2 = ddx * ddx + ddy * ddy;
    if (d2 > r * r) return null;
    var d = Math.sqrt(d2), depth, lnx, lny;
    if (d > 0.0001) {
      depth = r - d;
      lnx = ddx / d; lny = ddy / d;
    } else {
      // centre inside the box: prefer surfacing when the body came from above
      if (forceUp) {
        lnx = 0; lny = -1; depth = ly + hh + r;
      } else {
        var ox = hw - Math.abs(lx), oy = hh - Math.abs(ly);
        if (ox < oy) { lnx = lx < 0 ? -1 : 1; lny = 0; depth = ox + r; }
        else { lnx = 0; lny = ly < 0 ? -1 : 1; depth = oy + r; }
      }
    }
    var c2 = Math.cos(p.angle), s2 = Math.sin(p.angle);
    return {
      nx: lnx * c2 - lny * s2,
      ny: lnx * s2 + lny * c2,
      depth: depth,
      px: cx - lnx * c2 * depth + lny * s2 * depth,
      py: cy - lnx * s2 * depth - lny * c2 * depth
    };
  };

  P.pointRect = function (x, y, p) {
    if (p.visible === false || p.solid === false) return false;
    var ca = Math.cos(-p.angle), sa = Math.sin(-p.angle);
    var dx = x - p.cx, dy = y - p.cy;
    var lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
    return Math.abs(lx) <= p.w * 0.5 && Math.abs(ly) <= p.h * 0.5;
  };

  /* Body points: [dx,dy,r] offsets from body origin (hip). */
  var BODY_POINTS = [
    [0, 38, 9],   // feet
    [0, 22, 9],   // shins
    [0, 2, 10],   // hip
    [0, -20, 10], // chest
    [0, -40, 9]   // head
  ];

  P.moveBody = function (b, platforms, dt, opt) {
    opt = opt || {};
    var ground = opt.gravity === undefined ? 1 : opt.gravity;
    if (opt.gravityOn !== false) b.vy += P.GRAV * ground * dt;
    b.vy = U.clamp(b.vy, -P.MAXV * 1.6, P.MAXV);
    b.vx = U.clamp(b.vx, -P.MAXV, P.MAXV);

    // carried by moving platform
    if (b.groundPlat && b.groundPlat.dx !== undefined) {
      b.x += b.groundPlat.dx;
      b.y += b.groundPlat.dy;
    }

    b.px = b.x; b.py = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    b.onGround = false;
    b.groundPlat = null;
    b.wallHit = 0;

    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < platforms.length; i++) {
        var p = platforms[i];
        if (p.visible === false || p.solid === false) continue;
        var ca = Math.cos(-p.angle), sa = Math.sin(-p.angle);
        var pdx = b.px - p.cx, pdy = b.py - p.cy;
        var ply = pdx * sa + pdy * ca;
        var forceUp = ply < -p.h * 0.5 - 2;
        for (var k = 0; k < BODY_POINTS.length; k++) {
          var bp = BODY_POINTS[k];
          var h = P.circleRect(b.x + bp[0], b.y + bp[1], bp[2], p, forceUp);
          if (!h) continue;
          b.x += h.nx * h.depth;
          b.y += h.ny * h.depth;
          var vn = b.vx * h.nx + b.vy * h.ny;
          if (vn < 0) {
            b.vx -= vn * h.nx * (opt.bounce || 0);
            b.vy -= vn * h.ny;
            if (h.ny < -0.55 && b.vy > 0) b.vy = 0;
            if (h.ny > 0.55 && b.vy < 0) b.vy = 0;
            if (Math.abs(h.nx) > 0.6) b.wallHit = h.nx;
          }
          if (h.ny < -0.55) {
            b.onGround = true;
            b.groundPlat = p;
          }
        }
      }
    }

    // arena walls
    if (opt.bounds) {
      var bd = opt.bounds;
      if (b.x < bd.left) { b.x = bd.left; if (b.vx < 0) b.vx = -b.vx * 0.35; b.wallHit = 1; }
      if (b.x > bd.right) { b.x = bd.right; if (b.vx > 0) b.vx = -b.vx * 0.35; b.wallHit = -1; }
      if (bd.top !== undefined && b.y < bd.top) { b.y = bd.top; if (b.vy < 0) b.vy = 0; }
    }
  };

  /* ---------- rays ---------- */
  // returns nearest hit point along segment against platform OBBs
  P.ray = function (x1, y1, x2, y2, platforms, ignore) {
    var best = null, bestT = 2;
    for (var i = 0; i < platforms.length; i++) {
      var p = platforms[i];
      if (p.visible === false || p.solid === false) continue;
      if (ignore && ignore.indexOf(p) >= 0) continue;
      var ca = Math.cos(-p.angle), sa = Math.sin(-p.angle);
      var ax = x1 - p.cx, ay = y1 - p.cy;
      var bx = x2 - p.cx, by = y2 - p.cy;
      var lax = ax * ca - ay * sa, lay = ax * sa + ay * ca;
      var lbx = bx * ca - by * sa, lby = bx * sa + by * ca;
      var hw = p.w * 0.5, hh = p.h * 0.5;
      var dx = lbx - lax, dy = lby - lay;
      var tmin = 0, tmax = 1, hit = true;
      var axes = [[-dx, lax + hw, 0], [dx, hw - lax, 1], [-dy, lay + hh, 2], [dy, hh - lay, 3]];
      for (var a = 0; a < 4; a++) {
        var o = axes[a][0], d = axes[a][1];
        if (Math.abs(o) < 0.00001) { if (d < 0) { hit = false; break; } }
        else {
          var t = d / o;
          if (o < 0) { if (t > tmin) tmin = t; }
          else { if (t < tmax) tmax = t; }
          if (tmin > tmax) { hit = false; break; }
        }
      }
      if (!hit) continue;
      var tt = tmin;
      if (tt >= 0 && tt <= 1 && tt < bestT) {
        bestT = tt;
        var wx = x1 + (x2 - x1) * tt, wy = y1 + (y2 - y1) * tt;
        // normal in local space of the entry face
        var lnx = 0, lny = 0;
        var lx = lax + dx * tt, ly = lay + dy * tt;
        var ex = hw - Math.abs(lx), ey = hh - Math.abs(ly);
        if (ex < ey) lnx = lx < 0 ? -1 : 1;
        else lny = ly < 0 ? -1 : 1;
        var c2 = Math.cos(p.angle), s2 = Math.sin(p.angle);
        best = { x: wx, y: wy, t: tt, nx: lnx * c2 - lny * s2, ny: lnx * s2 + lny * c2, plat: p };
      }
    }
    return best;
  };

  P.isInsideAny = function (x, y, platforms) {
    for (var i = 0; i < platforms.length; i++) {
      if (P.pointRect(x, y, platforms[i])) return platforms[i];
    }
    return null;
  };

  P.closestPointOnRect = function (x, y, p) {
    var ca = Math.cos(-p.angle), sa = Math.sin(-p.angle);
    var dx = x - p.cx, dy = y - p.cy;
    var lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
    var hw = p.w * 0.5, hh = p.h * 0.5;
    var nx = U.clamp(lx, -hw, hw), ny = U.clamp(ly, -hh, hh);
    var c2 = Math.cos(p.angle), s2 = Math.sin(p.angle);
    return { x: p.cx + nx * c2 - ny * s2, y: p.cy + nx * s2 + ny * c2 };
  };
})();
