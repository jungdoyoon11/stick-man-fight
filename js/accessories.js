/* ============================================================
   accessories.js — vector hats drawn on the ragdoll head
   local space: head centre (0,0), head radius r, -y is up
   ============================================================ */
(function () {
  'use strict';
  var SD = window.SD, U = SD.U;

  var A = (SD.Accessories = {});

  A.list = [
    { id: 'none', name: '없음', nameEn: 'NONE' },
    { id: 'crown', name: '왕관', nameEn: 'CROWN' },
    { id: 'headband', name: '닌자 밴드', nameEn: 'HEADBAND' },
    { id: 'wizard', name: '마법사 모자', nameEn: 'WIZARD HAT' },
    { id: 'viking', name: '바이킹 투구', nameEn: 'VIKING HELM' },
    { id: 'halo', name: '천사 링', nameEn: 'HALO' },
    { id: 'horns', name: '악마 뿔', nameEn: 'DEVIL HORNS' },
    { id: 'shades', name: '선글라스', nameEn: 'SHADES' },
    { id: 'kabuto', name: '사무라이 투구', nameEn: 'SAMURAI HELM' },
    { id: 'cat', name: '고양이 귀', nameEn: 'CAT EARS' }
  ];

  A.draw = function (ctx, id, r, opt) {
    if (!id || id === 'none') return;
    opt = opt || {};
    var facing = opt.facing === undefined ? 1 : opt.facing;
    var accent = opt.accent || '#ff4d5e';
    var t = opt.time || 0;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    switch (id) {
      case 'crown': {
        var w = r * 1.15, baseY = -r * 0.78;
        ctx.fillStyle = '#ffcf4d';
        ctx.strokeStyle = '#a8720a';
        ctx.lineWidth = 1.2;
        U.poly(ctx, [[-w, baseY], [-w, baseY - 3], [-w * 0.55, baseY - r * 0.55], [-w * 0.18, baseY - 4],
        [0, baseY - r * 0.85], [w * 0.18, baseY - 4], [w * 0.55, baseY - r * 0.55], [w, baseY - 3], [w, baseY]]);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff6d0';
        ctx.beginPath(); ctx.arc(-w * 0.5, baseY - r * 0.22, 1.5, 0, 6.3); ctx.fill();
        ctx.beginPath(); ctx.arc(0, baseY - r * 0.5, 1.7, 0, 6.3); ctx.fill();
        ctx.beginPath(); ctx.arc(w * 0.5, baseY - r * 0.22, 1.5, 0, 6.3); ctx.fill();
        break;
      }
      case 'headband': {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.28, r * 1.04, r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-r, -r * 0.3); ctx.lineTo(r, -r * 0.3); ctx.stroke();
        // trailing ties, flutter
        var fl = Math.sin(t * 4) * 2;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.moveTo(-r * facing * 0.95, -r * 0.25);
        ctx.quadraticCurveTo(-r * facing * 1.9, -r * 0.1 + fl, -r * facing * 2.4, r * 0.45 + fl);
        ctx.lineTo(-r * facing * 2.1, r * 0.5 + fl);
        ctx.quadraticCurveTo(-r * facing * 1.6, r * 0.05, -r * facing * 0.9, r * 0.1);
        ctx.closePath(); ctx.fill();
        break;
      }
      case 'wizard': {
        ctx.fillStyle = '#6d43c9';
        ctx.strokeStyle = '#3d2277'; ctx.lineWidth = 1.2;
        // brim
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.72, r * 1.5, r * 0.36, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // cone, slightly bent
        ctx.beginPath();
        ctx.moveTo(-r * 0.92, -r * 0.8);
        ctx.quadraticCurveTo(-r * 0.35, -r * 2.1, r * 0.55, -r * 2.55);
        ctx.quadraticCurveTo(r * 0.2, -r * 1.5, r * 0.92, -r * 0.8);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // stars
        ctx.fillStyle = '#ffe38a';
        ctx.beginPath(); ctx.arc(-r * 0.15, -r * 1.45, 1.6, 0, 6.3); ctx.fill();
        ctx.beginPath(); ctx.arc(r * 0.32, -r * 1.95, 1.2, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#b98bff';
        ctx.beginPath(); ctx.ellipse(0, -r * 0.72, r * 1.5, r * 0.34, 0, Math.PI, Math.PI * 2); ctx.fill();
        break;
      }
      case 'viking': {
        ctx.fillStyle = '#b9c3d4';
        ctx.strokeStyle = '#5c6678'; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, -r * 0.25, r * 1.05, Math.PI * 1.03, Math.PI * 1.97);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#e8eef8'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(0, -r * 1.3); ctx.lineTo(0, -r * 0.3); ctx.stroke();
        // horns
        ctx.fillStyle = '#f4ecd8';
        ctx.strokeStyle = '#a8997a'; ctx.lineWidth = 1;
        [-1, 1].forEach(function (s) {
          ctx.beginPath();
          ctx.moveTo(s * r * 0.85, -r * 0.55);
          ctx.quadraticCurveTo(s * r * 1.9, -r * 1.0, s * r * 1.75, -r * 1.85);
          ctx.quadraticCurveTo(s * r * 1.35, -r * 1.2, s * r * 0.68, -r * 0.25);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        });
        break;
      }
      case 'halo': {
        var bob = Math.sin(t * 2.2) * 1.2;
        ctx.strokeStyle = '#ffe27a';
        ctx.lineWidth = Math.max(1.4, r * 0.16);
        ctx.shadowColor = '#ffd24d';
        ctx.shadowBlur = r * 0.9;
        ctx.beginPath();
        ctx.ellipse(0, -r * 1.35 + bob, r * 0.78, r * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
        U.noGlow(ctx);
        break;
      }
      case 'horns': {
        ctx.fillStyle = '#e8354a';
        ctx.strokeStyle = '#8c1020'; ctx.lineWidth = 1;
        [-1, 1].forEach(function (s) {
          ctx.beginPath();
          ctx.moveTo(s * r * 0.55, -r * 0.7);
          ctx.quadraticCurveTo(s * r * 0.95, -r * 1.55, s * r * 0.42, -r * 1.7);
          ctx.quadraticCurveTo(s * r * 0.72, -r * 1.15, s * r * 0.25, -r * 0.62);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        });
        break;
      }
      case 'shades': {
        ctx.fillStyle = '#10141c';
        U.rr(ctx, -r * 0.86, -r * 0.36, r * 1.72, r * 0.42, r * 0.14);
        ctx.fill();
        ctx.fillStyle = 'rgba(90,200,255,.28)';
        U.rr(ctx, -r * 0.78, -r * 0.3, r * 0.66, r * 0.28, r * 0.1); ctx.fill();
        U.rr(ctx, r * 0.12, -r * 0.3, r * 0.66, r * 0.28, r * 0.1); ctx.fill();
        ctx.strokeStyle = '#10141c'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-r * 0.95, -r * 0.2); ctx.lineTo(-r * 1.08, -r * 0.34); ctx.stroke();
        break;
      }
      case 'kabuto': {
        ctx.fillStyle = '#3d4a63';
        ctx.strokeStyle = '#1b2231'; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, -r * 0.28, r * 1.06, Math.PI * 1.0, Math.PI * 2.0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // neck guard
        ctx.fillStyle = '#586a8c';
        U.poly(ctx, [[-r * 1.15, -r * 0.3], [r * 1.15, -r * 0.3], [r * 0.95, r * 0.15], [-r * 0.95, r * 0.15]]);
        ctx.fill(); ctx.stroke();
        // crest
        ctx.strokeStyle = '#ffcf4d'; ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-r * 0.65, -r * 1.2);
        ctx.quadraticCurveTo(0, -r * 2.0, r * 0.65, -r * 1.2);
        ctx.stroke();
        ctx.fillStyle = '#ffcf4d';
        ctx.beginPath(); ctx.arc(0, -r * 1.62, 1.7, 0, 6.3); ctx.fill();
        break;
      }
      case 'cat': {
        ctx.fillStyle = accent;
        ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1;
        [-1, 1].forEach(function (s) {
          ctx.beginPath();
          ctx.moveTo(s * r * 0.95, -r * 0.55);
          ctx.lineTo(s * r * 0.62, -r * 1.55);
          ctx.lineTo(s * r * 0.1, -r * 0.86);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,190,210,.7)';
          ctx.beginPath();
          ctx.moveTo(s * r * 0.74, -r * 0.72);
          ctx.lineTo(s * r * 0.6, -r * 1.2);
          ctx.lineTo(s * r * 0.34, -r * 0.8);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = accent;
        });
        break;
      }
    }
    ctx.restore();
  };
})();
