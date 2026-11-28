/* ============================================================
   ui.js — menus, weapon pool, customization, settings, HUD
   ============================================================ */
(function () {
  'use strict';
  var SD = window.SD, U = SD.U;
  var UI = (SD.UI = {});

  var $ = function (id) { return document.getElementById(id); };
  var qs = function (sel) { return document.querySelector(sel); };

  var COLORS = ['#f4f7ff', '#ff8a6b', '#7fe0ff', '#ffd166', '#8affa0', '#c9a2ff',
    '#ff9ecb', '#ff6b5a', '#5ad1ff', '#ffe9a8', '#9fb0c8', '#2a3242'];

  UI.state = {
    mode: 'pvc',
    difficulty: 'normal',
    rounds: 1,
    mapId: null,
    p1weapon: '',
    p2weapon: '',
    customWho: 0,
    previewPose: false
  };

  UI.custom = {
    p1: { color: '#f4f7ff', accessory: 'crown', name: 'P1' },
    p2: { color: '#ff8a6b', accessory: 'horns', name: 'P2' }
  };

  UI.settings = null;

  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }

  UI.init = function () {
    UI.settings = SD.loadSettings();
    SD.Audio.setMuted(!!UI.settings.muted);
    SD.Audio.setVolume(UI.settings.volume || 0.5);

    var saved = store('sd_custom');
    if (saved) {
      if (saved.p1) UI.custom.p1 = saved.p1;
      if (saved.p2) UI.custom.p2 = saved.p2;
    }
    var pool = store('sd_pool');
    if (pool && pool.length !== undefined) SD.poolEnabled = pool;
    var setup = store('sd_setup');
    if (setup) {
      UI.state.mode = setup.mode || 'pvc';
      UI.state.difficulty = setup.difficulty || 'normal';
      UI.state.rounds = setup.rounds === undefined ? 1 : setup.rounds;
    }

    UI.buildMapGrid();
    UI.buildWeaponSelects();
    UI.buildWeaponGrid();
    UI.buildSwatches();
    UI.buildHatGrid();
    UI.buildSettings();
    UI.bindNav();
    UI.bindSetup();
    UI.bindPool();
    UI.bindCustom();
    UI.bindOverlays();
    UI.applySetupUI();
    UI.refreshPoolSummary();
    UI.drawPreview();
    UI.animatePreview();
    UI.updateHudVisibility();

    // first interaction unlocks audio
    var unlock = function () { SD.Audio.resume(); };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  };

  /* ---------------- navigation ---------------- */
  UI.show = function (name) {
    var screens = document.querySelectorAll('.screen');
    for (var i = 0; i < screens.length; i++) screens[i].classList.remove('active');
    var el = $('scr-' + name);
    if (el) {
      el.classList.add('active');
      el.scrollTop = 0;
    }
    UI.current = name;
    UI.updateHudVisibility();
  };

  UI.hideScreens = function () {
    var screens = document.querySelectorAll('.screen');
    for (var i = 0; i < screens.length; i++) screens[i].classList.remove('active');
    UI.current = null;
    UI.updateHudVisibility();
  };

  UI.updateHudVisibility = function () {
    var onGame = UI.current === null;
    var hud = $('hud');
    if (hud) hud.classList.toggle('hidden', !onGame);
    var screens = $('screens');
    if (screens) screens.style.pointerEvents = UI.current === null ? 'none' : 'auto';
  };

  UI.bindNav = function () {
    var self = this;
    document.querySelectorAll('[data-mode-card]').forEach(function (b) {
      b.addEventListener('click', function () {
        UI.state.mode = b.getAttribute('data-mode-card');
        UI.applySetupUI();
        UI.updateMatchPreview();
      });
    });
    document.querySelectorAll('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () {
        SD.Audio.play('click');
        self.show(b.getAttribute('data-go'));
      });
    });
    document.querySelectorAll('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () {
        SD.Audio.play('back');
        var target = b.getAttribute('data-back');
        if (target === 'setup' && UI.current === 'weapons') self.show('setup');
        else if (target === 'menu' && UI.fromPause && SD.game && SD.game.state === 'paused') {
          UI.fromPause = false;
          UI.current = null;
          var screens = document.querySelectorAll('.screen');
          for (var i = 0; i < screens.length; i++) screens[i].classList.remove('active');
          self.showPause(true);
          UI.updateHudVisibility();
        } else {
          if (target === 'menu') UI.fromPause = false;
          self.show(target);
        }
      });
    });
    var help = $('btnHelp');
    if (help) help.addEventListener('click', function () { SD.Audio.play('click'); UI.openOverlay('helpOverlay'); });
    document.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { UI.closeOverlay(b.getAttribute('data-close')); });
    });
    UI.closeOverlay = function (id) {
      var el = $(id); if (el) el.classList.remove('open');
    };
    UI.openOverlay = function (id) {
      var el = $(id); if (el) el.classList.add('open');
    };
  };

  /* ---------------- map grid ---------------- */
  UI.buildMapGrid = function () {
    var grid = $('mapGrid');
    if (!grid) return;
    grid.innerHTML = '';
    // random card
    var rc = document.createElement('button');
    rc.className = 'map-card' + (UI.state.mapId === null ? ' on' : '');
    rc.setAttribute('data-map', '');
    var rcv = document.createElement('canvas');
    rcv.width = 232; rcv.height = 145;
    var rctx = rcv.getContext('2d');
    var g = rctx.createLinearGradient(0, 0, 232, 145);
    g.addColorStop(0, '#1a2033'); g.addColorStop(0.5, '#2b3550'); g.addColorStop(1, '#151a28');
    rctx.fillStyle = g; rctx.fillRect(0, 0, 232, 145);
    rctx.fillStyle = 'rgba(255,209,102,.9)';
    rctx.font = '900 56px "Arial Black", sans-serif';
    rctx.textAlign = 'center'; rctx.textBaseline = 'middle';
    rctx.fillText('?', 116, 70);
    rctx.font = '800 11px sans-serif';
    rctx.fillStyle = 'rgba(255,255,255,.55)';
    rctx.fillText('RANDOM', 116, 116);
    rc.appendChild(rcv);
    var nm = document.createElement('span');
    nm.className = 'mc-name'; nm.textContent = '랜덤 아레나';
    rc.appendChild(nm);
    grid.appendChild(rc);

    SD.Maps.list.forEach(function (map) {
      var b = document.createElement('button');
      b.className = 'map-card' + (UI.state.mapId === map.id ? ' on' : '');
      b.setAttribute('data-map', map.id);
      var cv = document.createElement('canvas');
      cv.width = 232; cv.height = 145;
      b.appendChild(cv);
      var tag = document.createElement('span');
      tag.className = 'mc-tag'; tag.textContent = 'SELECTED';
      b.appendChild(tag);
      var n = document.createElement('span');
      n.className = 'mc-name'; n.textContent = map.name;
      b.appendChild(n);
      grid.appendChild(b);
      setTimeout(function () { SD.Maps.drawPreview(cv, map); }, 0);
    });
    grid.addEventListener('click', function (e) {
      var card = e.target.closest('.map-card');
      if (!card) return;
      var id = card.getAttribute('data-map');
      UI.state.mapId = id || null;
      grid.querySelectorAll('.map-card').forEach(function (c) { c.classList.remove('on'); });
      card.classList.add('on');
      SD.Audio.play('click');
      UI.updateMatchPreview();
    });
  };

  UI.buildWeaponSelects = function () {
    var sel1 = $('p1weapon'), sel2 = $('p2weapon');
    if (!sel1) return;
    var html = '<option value="">🎲 랜덤 (필터 적용)</option>';
    SD.Weapons.list.forEach(function (w) {
      html += '<option value="' + w.id + '">' + w.name + ' · ' + w.ko + '</option>';
    });
    sel1.innerHTML = html;
    if (sel2) sel2.innerHTML = html;
    sel1.value = UI.state.p1weapon || '';
    if (sel2) sel2.value = UI.state.p2weapon || '';
  };

  /* ---------------- pool ---------------- */
  UI.poolIds = function () {
    var ids = [];
    SD.Weapons.list.forEach(function (w) {
      if (UI.isOn(w.id)) ids.push(w.id);
    });
    return ids;
  };

  UI.isOn = function (id) {
    if (SD.poolEnabled === null) return true;
    return SD.poolEnabled.indexOf(id) >= 0;
  };

  UI.setPool = function (ids) {
    SD.poolEnabled = ids.length === SD.Weapons.list.length ? null : ids;
    store('sd_pool', SD.poolEnabled);
    UI.refreshPoolUI();
  };

  UI.buildWeaponGrid = function () {
    var grid = $('weaponGrid');
    if (!grid) return;
    grid.innerHTML = '';
    SD.Weapons.list.forEach(function (w) {
      var b = document.createElement('button');
      b.className = 'wchip' + (UI.isOn(w.id) ? '' : ' off');
      b.setAttribute('data-id', w.id);
      b.setAttribute('data-search', (w.name + ' ' + w.ko + ' ' + w.id).toLowerCase());
      var col = w.skills[0] ? w.skills[0].color : '#9fb0c8';
      b.style.setProperty('--c', col);
      b.innerHTML = '<i class="wdot"></i><span class="wn"><b>' + w.name + '</b><small>' + w.ko + '</small></span><span class="wstate">ON</span>';
      b.addEventListener('click', function () {
        var on = !UI.isOn(w.id);
        var ids = UI.poolIds();
        if (on) { if (ids.indexOf(w.id) < 0) ids.push(w.id); }
        else { ids = ids.filter(function (x) { return x !== w.id; }); }
        UI.setPool(ids);
        SD.Audio.play('click');
      });
      grid.appendChild(b);
    });
    UI.refreshPoolUI();
  };

  UI.refreshPoolUI = function () {
    var grid = $('weaponGrid');
    if (!grid) return;
    var count = 0;
    grid.querySelectorAll('.wchip').forEach(function (b) {
      var on = UI.isOn(b.getAttribute('data-id'));
      b.classList.toggle('off', !on);
      var st = b.querySelector('.wstate');
      if (st) st.textContent = on ? 'ON' : 'OFF';
      if (on) count++;
    });
    var pc = $('poolCount');
    if (pc) pc.textContent = count;
    var note = $('poolNote');
    if (note) {
      note.textContent = count === 0
        ? '모든 무기가 꺼졌습니다 — 맨손 대전으로 진행됩니다.'
        : count + '개 무기가 랜덤 풀에 포함되어 있습니다.' + (SD.poolEnabled ? '' : ' (전체)');
    }
    UI.refreshPoolSummary();
  };

  UI.refreshPoolSummary = function () {
    var el = $('poolSummary');
    if (!el) return;
    var n = UI.poolIds().length;
    el.textContent = n === 0 ? '맨손 대전 모드' : (n + ' / ' + SD.Weapons.list.length + ' 무기 활성화');
  };

  UI.bindPool = function () {
    var grid = $('weaponGrid');
    if (!grid) return;
    var allOn = $('btnAllOn'), allOff = $('btnAllOff'), rnd = $('btnRand20');
    if (allOn) allOn.addEventListener('click', function () {
      UI.setPool(SD.Weapons.list.map(function (w) { return w.id; }));
      SD.Audio.play('click');
    });
    if (allOff) allOff.addEventListener('click', function () {
      UI.setPool([]);
      SD.Audio.play('click');
    });
    if (rnd) rnd.addEventListener('click', function () {
      var ids = U.shuffle(SD.Weapons.list.map(function (w) { return w.id; })).slice(0, 20);
      UI.setPool(ids);
      SD.Audio.play('click');
    });
    var search = $('weaponSearch');
    if (search) search.addEventListener('input', function () {
      var q = search.value.toLowerCase().trim();
      grid.querySelectorAll('.wchip').forEach(function (b) {
        b.style.display = (!q || b.getAttribute('data-search').indexOf(q) >= 0) ? '' : 'none';
      });
    });
  };

  /* ---------------- setup ---------------- */
  UI.bindSetup = function () {
    var modeSeg = $('modeSeg');
    if (modeSeg) modeSeg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-mode]');
      if (!b) return;
      UI.state.mode = b.getAttribute('data-mode');
      modeSeg.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      SD.Audio.play('click');
      UI.applySetupUI();
      UI.updateMatchPreview();
    });
    var diffSeg = $('diffSeg');
    if (diffSeg) diffSeg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-diff]');
      if (!b) return;
      UI.state.difficulty = b.getAttribute('data-diff');
      diffSeg.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      SD.Audio.play('click');
      UI.updateMatchPreview();
    });
    var roundSeg = $('roundSeg');
    if (roundSeg) roundSeg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-rounds]');
      if (!b) return;
      UI.state.rounds = parseInt(b.getAttribute('data-rounds'), 10);
      roundSeg.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      SD.Audio.play('click');
      UI.updateMatchPreview();
    });
    var s1 = $('p1weapon'), s2 = $('p2weapon');
    if (s1) s1.addEventListener('change', function () { UI.state.p1weapon = s1.value; UI.updateMatchPreview(); });
    if (s2) s2.addEventListener('change', function () { UI.state.p2weapon = s2.value; UI.updateMatchPreview(); });

    var qr = $('btnQuickRandom');
    if (qr) qr.addEventListener('click', function () {
      s1.value = ''; s2.value = '';
      UI.state.p1weapon = ''; UI.state.p2weapon = '';
      SD.Audio.play('click');
      UI.updateMatchPreview();
    });
    var mirror = $('btnQuickMirror');
    if (mirror) mirror.addEventListener('click', function () {
      var w = SD.pickWeaponId();
      s1.value = (w === 'unarmed' ? '' : w);
      s2.value = s1.value;
      UI.state.p1weapon = s1.value; UI.state.p2weapon = s2.value;
      SD.Audio.play('click');
      UI.updateMatchPreview();
    });

    var start = $('btnStart');
    if (start) start.addEventListener('click', function () {
      SD.Audio.play('click');
      SD.Audio.resume();
      UI.startMatch();
    });
    UI.updateMatchPreview();
  };

  UI.applySetupUI = function () {
    var mode = UI.state.mode;
    var diff = $('diffField'), p2w = $('p2weaponField'), rounds = $('roundSeg');
    if (diff) diff.style.display = mode === 'pvc' ? '' : 'none';
    if (p2w) p2w.style.display = mode === 'pvp' ? '' : 'none';
    if (rounds) rounds.parentElement.style.display = mode === 'survival' ? 'none' : '';
    var seg = $('modeSeg');
    if (seg) seg.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-mode') === mode);
    });
    var dseg = $('diffSeg');
    if (dseg) dseg.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-diff') === UI.state.difficulty);
    });
    var rseg = $('roundSeg');
    if (rseg) rseg.querySelectorAll('button').forEach(function (b) {
      b.classList.toggle('on', parseInt(b.getAttribute('data-rounds'), 10) === UI.state.rounds);
    });
  };

  UI.updateMatchPreview = function () {
    var el = $('matchPreview');
    if (!el) return;
    var map = UI.state.mapId ? SD.Maps.get(UI.state.mapId) : null;
    var modeTxt = UI.state.mode === 'pvc' ? ('1 PLAYER · ' + (UI.state.difficulty === 'easy' ? '쉬움' : UI.state.difficulty === 'hard' ? '어려움' : '보통'))
      : UI.state.mode === 'pvp' ? '2 PLAYERS 로컬 대전' : 'SURVIVAL';
    el.innerHTML = '<b>' + modeTxt + '</b><br>' +
      (map ? map.name + ' · ' + map.ko : '랜덤 아레나') +
      (UI.state.mode !== 'survival' ? (' · ' + (UI.state.rounds > 0 ? UI.state.rounds + '라운드' : '무제한 라운드 ∞')) : '') +
      (UI.settings.doubleTrouble ? ' · 더블 트러블' : '');
  };

  UI.startMatch = function () {
    var rounds = UI.state.mode === 'survival' ? 0 : UI.state.rounds;
    var cfg = {
      mode: UI.state.mode,
      difficulty: UI.state.difficulty,
      rounds: rounds === 0 && UI.state.mode !== 'survival' ? 0 : rounds,
      mapId: UI.state.mapId,
      p1: { color: UI.custom.p1.color, accessory: UI.custom.p1.accessory, name: UI.custom.p1.name || 'P1' },
      p2: { color: UI.custom.p2.color, accessory: UI.custom.p2.accessory, name: UI.custom.p2.name || 'P2' },
      p1weapon: UI.state.p1weapon || null,
      p2weapon: UI.state.p2weapon || null
    };
    store('sd_setup', { mode: UI.state.mode, difficulty: UI.state.difficulty, rounds: UI.state.rounds });
    UI.hideScreens();
    UI.hideResult();
    UI.showPause(false);
    UI.playing = true;
    SD.game.startMatch(cfg);
    UI.updateHudVisibility();
  };

  UI.onMatchStart = function (g) {
    if (!UI.settings) UI.settings = SD.loadSettings();
    UI.playing = true;
    UI.fromPause = false;
    var hint = $('hint');
    if (hint) {
      var touch = g.isTouch || UI.settings.touch === 'on';
      hint.textContent = touch
        ? '위로 밀어 점프 · 아래로 밀어 실드 · 조이스틱을 놓으면 스킬'
        : 'WASD 이동·조준 · W 점프 · S 실드 · F/Space 스킬 · ESC 일시정지';
      hint.classList.add('show');
      if (UI._hintT) clearTimeout(UI._hintT);
      UI._hintT = setTimeout(function () { hint.classList.remove('show'); }, 7000);
    }
    UI.updateHudVisibility();
    var badge = $('weaponBadge');
    var p1 = g.players[0];
    if (badge) {
      if (p1 && p1.weapon) {
        badge.classList.remove('hidden');
        var cv = $('weaponIcon');
        if (cv) {
          cv.width = 96; cv.height = 96;
          SD.Weapons.drawIcon(cv.getContext('2d'), p1.weapon.id, 96, 0.6);
        }
        var n = $('wbName'), k = $('wbKo');
        if (n) n.textContent = p1.weapon.name;
        if (k) k.textContent = p1.weapon.ko;
      } else {
        badge.classList.add('hidden');
      }
    }
    var sv = $('survivalHud');
    if (sv) sv.classList.toggle('hidden', g.match.mode !== 'survival');
    var mapName = $('hudMap');
    if (mapName && g.map) mapName.textContent = g.map.name.toUpperCase();
    UI.updateHUD(g);
  };

  UI.onQuit = function () {
    UI.playing = false;
    UI.fromPause = false;
    var hint = $('hint');
    if (hint) hint.classList.remove('show');
    UI.hideResult();
    UI.showPause(false);
    UI.show('menu');
  };

  /* ---------------- customization ---------------- */
  UI.buildSwatches = function () {
    var wrap = $('swatches');
    if (!wrap) return;
    wrap.innerHTML = '';
    COLORS.forEach(function (c) {
      var b = document.createElement('button');
      b.className = 'swatch';
      b.style.background = c;
      b.setAttribute('data-color', c);
      b.addEventListener('click', function () {
        var who = UI.state.customWho === 0 ? 'p1' : 'p2';
        UI.custom[who].color = c;
        UI.syncCustomUI();
        SD.Audio.play('click');
      });
      wrap.appendChild(b);
    });
  };

  UI.buildHatGrid = function () {
    var grid = $('hatGrid');
    if (!grid) return;
    grid.innerHTML = '';
    SD.Accessories.list.forEach(function (h) {
      var b = document.createElement('button');
      b.className = 'hat';
      b.setAttribute('data-hat', h.id);
      var cv = document.createElement('canvas');
      cv.width = 132; cv.height = 108;
      b.appendChild(cv);
      var s = document.createElement('span');
      s.textContent = h.name;
      b.appendChild(s);
      b.addEventListener('click', function () {
        var who = UI.state.customWho === 0 ? 'p1' : 'p2';
        UI.custom[who].accessory = h.id;
        UI.syncCustomUI();
        SD.Audio.play('click');
      });
      grid.appendChild(b);
      // draw preview
      var ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, 132, 108);
      ctx.save();
      ctx.translate(66, 74);
      ctx.fillStyle = '#e9eefb';
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
      SD.Accessories.draw(ctx, h.id, 24, { facing: 1, accent: '#ff8a6b', time: 0 });
      ctx.restore();
    });
  };

  UI.bindCustom = function () {
    var seg = $('customWho');
    if (seg) seg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-who]');
      if (!b) return;
      UI.state.customWho = parseInt(b.getAttribute('data-who'), 10);
      seg.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      SD.Audio.play('click');
      UI.syncCustomUI();
    });
    var cp = $('colorPick');
    if (cp) cp.addEventListener('input', function () {
      var who = UI.state.customWho === 0 ? 'p1' : 'p2';
      UI.custom[who].color = cp.value;
      UI.syncCustomUI();
    });
    var name = $('playerName');
    if (name) name.addEventListener('input', function () {
      var who = UI.state.customWho === 0 ? 'p1' : 'p2';
      UI.custom[who].name = name.value.slice(0, 12) || (who === 'p1' ? 'P1' : 'P2');
      store('sd_custom', UI.custom);
    });
    var idle = $('btnPreviewIdle');
    var pose = $('btnPreviewPose');
    if (idle) idle.addEventListener('click', function () { UI.state.previewPose = false; });
    if (pose) pose.addEventListener('click', function () { UI.state.previewPose = true; });
    UI.syncCustomUI();
  };

  UI.syncCustomUI = function () {
    var who = UI.state.customWho === 0 ? 'p1' : 'p2';
    var c = UI.custom[who];
    var wrap = $('swatches');
    if (wrap) wrap.querySelectorAll('.swatch').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-color') === c.color);
    });
    var cp = $('colorPick');
    if (cp) cp.value = c.color;
    var grid = $('hatGrid');
    if (grid) grid.querySelectorAll('.hat').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-hat') === c.accessory);
    });
    var nm = $('playerName');
    if (nm) nm.value = c.name;
    store('sd_custom', UI.custom);
    UI.drawPreview();
  };

  /* preview render loop */
  UI.animatePreview = function () {
    var t0 = U.now();
    function step() {
      if (UI.current === 'custom') UI.drawPreview((U.now() - t0) / 1000);
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  };

  UI.drawPreview = function (time) {
    var cv = $('previewCanvas');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var w = cv.width, h = cv.height;
    ctx.clearRect(0, 0, w, h);
    var who = UI.state.customWho === 0 ? 'p1' : 'p2';
    var c = UI.custom[who];
    var t = time || 0;

    // backdrop
    var bg = ctx.createRadialGradient(w / 2, h * 0.35, 20, w / 2, h * 0.5, h * 0.7);
    bg.addColorStop(0, '#1b2338');
    bg.addColorStop(1, '#0a0d16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // glow ring behind
    ctx.save();
    ctx.globalAlpha = 0.25;
    var rg = ctx.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h * 0.5, 140);
    rg.addColorStop(0, c.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // floor
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    ctx.beginPath();
    ctx.ellipse(w / 2, h - 62, 120, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    var swing = UI.state.previewPose ? Math.sin(t * 3) * 0.6 : Math.sin(t * 1.2) * 0.12;
    var s = 1.9;
    var cx = w / 2, cy = h * 0.52;
    var tilt = Math.sin(t * 0.9) * 0.04;
    var aim = -0.55 + swing;
    var pose = buildPreviewPose(cx, cy, s, tilt, aim, t, UI.state.previewPose);

    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var dark = U.shade(c.color, -55);

    function limb(a, b, cc, wdt) {
      U.line(ctx, a.x, a.y, b.x, b.y, dark, wdt + 3);
      U.line(ctx, b.x, b.y, cc.x, cc.y, dark, wdt + 2.4);
      U.line(ctx, a.x, a.y, b.x, b.y, c.color, wdt);
      U.line(ctx, b.x, b.y, cc.x, cc.y, c.color, wdt - 0.5);
    }
    limb(pose.hip, pose.kneeL, pose.footL, 11);
    limb(pose.hip, pose.kneeR, pose.footR, 11);
    limb(pose.sh2, pose.elbow2, pose.offHand, 9.5);

    U.line(ctx, pose.hip.x, pose.hip.y, pose.chest.x, pose.chest.y, dark, 17);
    U.line(ctx, pose.hip.x, pose.hip.y, pose.chest.x, pose.chest.y, c.color, 11);
    U.line(ctx, pose.chest.x, pose.chest.y, pose.neck.x, pose.neck.y, dark, 14);
    U.line(ctx, pose.chest.x, pose.chest.y, pose.neck.x, pose.neck.y, c.color, 8.6);

    // head
    var hr = 11 * s;
    var hg = ctx.createRadialGradient(pose.head.x - hr * 0.35, pose.head.y - hr * 0.4, hr * 0.1, pose.head.x, pose.head.y, hr * 1.2);
    hg.addColorStop(0, U.shade(c.color, 30));
    hg.addColorStop(1, c.color);
    ctx.fillStyle = hg;
    ctx.strokeStyle = dark;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(pose.head.x, pose.head.y, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.save();
    ctx.translate(pose.head.x, pose.head.y);
    ctx.rotate(tilt * 0.8);
    SD.Accessories.draw(ctx, c.accessory, hr * 1.05, { facing: 1, accent: c.color, time: t });
    ctx.restore();

    limb(pose.sh, pose.elbow, pose.hand, 10);

    // sword
    ctx.save();
    ctx.translate(pose.hand.x, pose.hand.y);
    ctx.rotate(aim);
    var L = 74 * s;
    U.poly(ctx, [[-16, -5], [-4, -6], [-4, 6], [-16, 5]], '#6b4a2a');
    ctx.fillStyle = '#6b4a2a'; ctx.fill();
    ctx.fillStyle = '#ffcf4d';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, 6.3); ctx.fill();
    var grd = ctx.createLinearGradient(0, 0, L, 0);
    grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#9fb0c8');
    U.poly(ctx, [[0, -7], [L * 0.85, -5.5], [L, 0], [L * 0.85, 5.5], [0, 7]]);
    ctx.fillStyle = grd; ctx.fill();
    ctx.strokeStyle = '#5b667a'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();

    // name tag
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.font = '800 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((c.name || 'PLAYER') + '  ·  ' + (UI.state.customWho === 0 ? 'P1' : 'P2'), w / 2, h - 26);
  };

  function buildPreviewPose(cx, cy, s, tilt, aim, t, attacking) {
    function off(x, y) { var r = U.rotate(x * s, y * s, tilt); return { x: cx + r.x, y: cy + r.y }; }
    var hip = { x: cx, y: cy };
    var chest = off(0, -26);
    var neck = off(0, -35);
    var head = off(0, -49);
    var sh = off(-4, -31);
    var sh2 = off(4, -31);
    var hand = { x: sh.x + Math.cos(aim) * 34 * s, y: sh.y + Math.sin(aim) * 34 * s };
    var elbow = ik(sh, hand, 20 * s, 20 * s, 1);
    var ohA = tilt + 2.1 + Math.sin(t * 1.6) * 0.1;
    var oh = { x: sh2.x + Math.cos(ohA) * 30 * s, y: sh2.y + Math.sin(ohA) * 30 * s };
    var e2 = ik(sh2, oh, 20 * s, 20 * s, 1);
    var stride = Math.sin(t * 1.4) * 8 * s;
    var fR = { x: hip.x + stride + 4 * s, y: hip.y + 46 * s };
    var fL = { x: hip.x - stride - 4 * s, y: hip.y + 46 * s };
    var kR = ik(hip, fR, 23 * s, 23 * s, -1);
    var kL = ik(hip, fL, 23 * s, 23 * s, -1);
    return { hip: hip, chest: chest, neck: neck, head: head, sh: sh, sh2: sh2, hand: hand, elbow: elbow, offHand: oh, elbow2: e2, footR: fR, footL: fL, kneeR: kR, kneeL: kL };
  }
  function ik(root, target, l1, l2, bend) {
    var dx = target.x - root.x, dy = target.y - root.y;
    var d = Math.hypot(dx, dy) || 0.001;
    var dc = Math.min(d, l1 + l2 - 0.5);
    var a = Math.atan2(dy, dx);
    var cosA = U.clamp((l1 * l1 + dc * dc - l2 * l2) / (2 * l1 * dc), -1, 1);
    var ang = a + bend * Math.acos(cosA);
    return { x: root.x + Math.cos(ang) * l1, y: root.y + Math.sin(ang) * l1 };
  }

  /* ---------------- settings ---------------- */
  UI.settingDefs = [
    { key: 'instantKO', type: 'bool', name: '즉시 K.O.', desc: '용암·낙사에 닿으면 즉시 탈락. 끄면 피해를 입고 복귀합니다.' },
    { key: 'energyShield', type: 'bool', name: '에너지 실드', desc: '조이스틱을 아래로 홀드하면 피해와 넉백을 줄이는 실드를 펼칩니다.' },
    {
      key: 'gravity', type: 'seg', name: '중력', desc: '중력 없음 또는 랜덤 중력으로 공중전을 즐길 수 있습니다.',
      options: [{ v: 'on', t: '켜기' }, { v: 'off', t: '끄기' }, { v: 'random', t: '랜덤' }]
    },
    { key: 'damage', type: 'range', name: '데미지 배율', desc: '1.0x ~ 2.0x', min: 1, max: 2, step: 0.1, fmt: function (v) { return v.toFixed(1) + 'x'; } },
    { key: 'giantWeapon', type: 'bool', name: '거대 무기', desc: '모든 무기의 크기와 리치가 1.55배로 커집니다.' },
    { key: 'doubleTrouble', type: 'bool', name: '더블 트러블', desc: '무기를 두 개 장착합니다. 스킬은 각각 충전됩니다.' },
    { key: 'superJump', type: 'bool', name: '슈퍼 점프', desc: '점프 높이가 크게 증가합니다.' },
    {
      key: 'rounds', type: 'seg', name: '라운드 수', desc: '승리 라운드 수의 과반을 먼저 차지하면 매치 승리.',
      options: [{ v: 1, t: '1' }, { v: 3, t: '3' }, { v: 5, t: '5' }, { v: 0, t: '∞' }]
    },
    {
      key: 'touch', type: 'seg', name: '터치 조이스틱', desc: '모바일에서 자동 표시. PC에서도 강제로 켤 수 있습니다.',
      options: [{ v: 'auto', t: '자동' }, { v: 'on', t: '켜기' }, { v: 'off', t: '끄기' }]
    },
    { key: 'muted', type: 'bool', name: '사운드 음소거', desc: 'Web Audio로 합성된 모든 효과음을 끕니다.' },
    { key: 'volume', type: 'range', name: '볼륨', desc: '효과음 크기', min: 0, max: 1, step: 0.05, fmt: function (v) { return Math.round(v * 100) + '%'; } }
  ];

  UI.buildSettings = function () {
    var list = $('settingsList');
    if (!list) return;
    list.innerHTML = '';
    UI.settingDefs.forEach(function (d) {
      var row = document.createElement('div');
      row.className = 'setrow';
      var info = document.createElement('div');
      info.className = 's-info';
      info.innerHTML = '<div class="s-name">' + d.name + '</div><div class="s-desc">' + (d.desc || '') + '</div>';
      row.appendChild(info);

      if (d.type === 'bool') {
        var sw = document.createElement('button');
        sw.className = 'switch' + (UI.settings[d.key] ? ' on' : '');
        sw.setAttribute('data-key', d.key);
        sw.addEventListener('click', function () {
          UI.settings[d.key] = !UI.settings[d.key];
          sw.classList.toggle('on', !!UI.settings[d.key]);
          UI.commitSettings();
        });
        row.appendChild(sw);
      } else if (d.type === 'seg') {
        var seg = document.createElement('div');
        seg.className = 'mini-seg';
        d.options.forEach(function (o) {
          var b = document.createElement('button');
          b.textContent = o.t;
          b.dataset.v = String(o.v);
          if (String(UI.settings[d.key]) === String(o.v)) b.classList.add('on');
          b.addEventListener('click', function () {
            UI.settings[d.key] = o.v;
            seg.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
            b.classList.add('on');
            UI.commitSettings();
          });
          seg.appendChild(b);
        });
        row.appendChild(seg);
      } else if (d.type === 'range') {
        var wrap = document.createElement('div');
        wrap.className = 'range';
        var inp = document.createElement('input');
        inp.type = 'range';
        inp.min = d.min; inp.max = d.max; inp.step = d.step;
        inp.value = UI.settings[d.key];
        var val = document.createElement('span');
        val.className = 'val';
        val.textContent = d.fmt ? d.fmt(UI.settings[d.key]) : UI.settings[d.key];
        inp.addEventListener('input', function () {
          UI.settings[d.key] = parseFloat(inp.value);
          val.textContent = d.fmt ? d.fmt(UI.settings[d.key]) : UI.settings[d.key];
          UI.commitSettings();
        });
        wrap.appendChild(inp); wrap.appendChild(val);
        row.appendChild(wrap);
      }
      list.appendChild(row);
    });
    var reset = $('btnResetSettings');
    if (reset) reset.addEventListener('click', function () {
      UI.settings = SD.loadSettings();
      for (var k in SD.defaults) UI.settings[k] = SD.defaults[k];
      SD.saveSettings(UI.settings);
      UI.buildSettings();
      UI.applySettingsRuntime();
      UI.updateMatchPreview();
      SD.Audio.play('click');
    });
  };

  UI.commitSettings = function () {
    SD.saveSettings(UI.settings);
    UI.applySettingsRuntime();
    UI.updateMatchPreview();
  };

  UI.applySettingsRuntime = function () {
    SD.Audio.setMuted(!!UI.settings.muted);
    SD.Audio.setVolume(UI.settings.volume || 0.5);
    if (SD.game) {
      SD.game.settings = UI.settings;
      SD.game.applySettings();
    }
    UI.updateMatchPreview();
  };

  /* ---------------- overlays ---------------- */
  UI.bindOverlays = function () {
    var resume = $('btnResume');
    var resume2 = $('btnResume2');
    var restart = $('btnRestart');
    var quit = $('btnQuit');
    var pset = $('btnPauseSettings');
    var rematch = $('btnRematch');
    var toMenu = $('btnToMenu');
    var pauseSettings = $('btnPauseSettings');

    var pauseBtn = $('btnPauseGame');
    if (pauseBtn) pauseBtn.addEventListener('click', function () {
      SD.Audio.play('click');
      if (SD.game) { if (SD.game.state === 'playing') SD.game.pause(); else if (SD.game.state === 'paused') SD.game.resume(); }
    });
    if (resume) resume.addEventListener('click', function () { UI.gameResume(); });
    if (resume2) resume2.addEventListener('click', function () { UI.gameResume(); });
    if (restart) restart.addEventListener('click', function () {
      UI.showPause(false);
      UI.hideResult();
      SD.game.restart();
    });
    if (quit) quit.addEventListener('click', function () {
      UI.showPause(false);
      UI.hideResult();
      UI.playing = false;
      SD.game.quit();
    });
    if (pset) pset.addEventListener('click', function () {
      UI.showPause(false);
      UI.fromPause = true;
      UI.show('settings');
    });
    if (rematch) rematch.addEventListener('click', function () {
      SD.Audio.play('click');
      UI.hideResult();
      var g = SD.game;
      if (!g.match) { UI.show('menu'); return; }
      var m = g.match;
      UI.playing = true;
      g.startMatch({
        mode: m.mode, difficulty: m.difficulty, rounds: m.rounds, mapId: m.mapId,
        p1: m.p1, p2: m.p2, p1weapon: m.p1weapon, p2weapon: m.p2weapon
      });
    });
    if (toMenu) toMenu.addEventListener('click', function () {
      SD.Audio.play('click');
      UI.hideResult();
      UI.playing = false;
      SD.game.quit();
    });
  };

  UI.gameResume = function () {
    if (SD.game) SD.game.resume();
    UI.showPause(false);
  };

  UI.showPause = function (on) {
    var el = $('pauseOverlay');
    if (!el) return;
    el.classList.toggle('open', !!on);
  };

  UI.hideResult = function () {
    var el = $('resultOverlay');
    if (el) el.classList.remove('open');
  };

  UI.showResult = function (g, kind) {
    var el = $('resultOverlay');
    if (!el) return;
    var title = $('resultTitle'), sub = $('resultSub'), kicker = $('resultKicker'), stats = $('resultStats');
    if (kind === 'survival') {
      kicker.textContent = 'SURVIVAL OVER';
      title.textContent = 'GAME OVER';
      sub.textContent = '좀비에게 둘러싸였습니다. 다시 도전해 보세요.';
      stats.innerHTML = '<div><span>SCORE</span><b>' + U.fmtInt(g.survival.score) + '</b></div>' +
        '<div><span>KILLS</span><b>' + g.survival.kills + '</b></div>' +
        '<div><span>WAVE</span><b>' + g.survival.wave + '</b></div>';
    } else {
      var w = g.koWinner;
      var inf = !!(g.match && !(g.match.rounds > 0));
      kicker.textContent = inf ? 'MATCH RESULT · ∞' : 'MATCH RESULT';
      if (w) {
        title.textContent = w.name + ' WINS';
        sub.textContent = g.scores[0] + ' : ' + g.scores[1] + '  ·  ' + (g.map ? g.map.name : '') + (inf ? '  ·  ' + g.round + ' ROUNDS' : '');
      } else {
        title.textContent = 'DRAW';
        sub.textContent = '무승부';
      }
      var p1 = g.players[0];
      var p2 = g.fighters[1];
      stats.innerHTML = '<div><span>P1 DMG</span><b>' + Math.round(p1 ? p1.dmgDealt || 0 : 0) + '</b></div>' +
        '<div><span>P2 DMG</span><b>' + Math.round(p2 ? p2.dmgDealt || 0 : 0) + '</b></div>' +
        '<div><span>ROUNDS</span><b>' + g.scores[0] + ' : ' + g.scores[1] + '</b></div>';
    }
    el.classList.add('open');
    UI.playing = false;
  };

  /* ---------------- HUD ---------------- */
  var hudCache = null;
  UI.hudEls = function () {
    if (hudCache) return hudCache;
    hudCache = {
      p1hp: $('p1hp'), p2hp: $('p2hp'),
      p1hpnum: $('p1hpnum'), p2hpnum: $('p2hpnum'),
      p1charge: $('p1charge'), p2charge: $('p2charge'),
      p1name: $('p1name'), p2name: $('p2name'),
      timer: $('timer'), pips: $('roundPips'),
      scoreL: $('scoreL'), scoreR: $('scoreR'), roundBadge: $('roundBadge'),
      hudMap: $('hudMap'),
      svHud: $('survivalHud'), svScore: $('svScore'), svWave: $('svWave'), svKills: $('svKills'),
      p1hud: qs('.fhud.p1'), p2hud: qs('.fhud.p2'),
      hud: $('hud'), badge: $('weaponBadge')
    };
    return hudCache;
  };

  UI.updateHUD = function (g) {
    var el = UI.hudEls();
    if (!el.hud) return;
    var survival = g.match && g.match.mode === 'survival';
    var p1 = g.players[0];
    var p2 = g.fighters[1] && !g.fighters[1].zombie ? g.fighters[1] : null;
    if (survival && g.players[1]) p2 = g.players[1];
    if (survival) p2 = null;

    function setHp(node, num, f) {
      if (!node) return;
      var pct = f ? U.clamp01(f.hp / f.maxHp) : 0;
      node.style.width = (pct * 100) + '%';
      node.classList.toggle('low', pct <= 0.3);
      node.classList.toggle('mid', pct > 0.3 && pct <= 0.6);
      if (num) num.textContent = Math.max(0, Math.ceil(f ? f.hp : 0));
    }
    setHp(el.p1hp, el.p1hpnum, p1);
    if (p2) {
      if (el.p2hud) el.p2hud.style.display = '';
      setHp(el.p2hp, el.p2hpnum, p2);
    } else {
      if (el.p2hud) el.p2hud.style.display = 'none';
    }
    if (el.p1charge) el.p1charge.style.width = ((p1 ? p1.charge : 0) * 100) + '%';
    if (el.p2charge) {
      el.p2charge.style.width = ((p2 ? p2.charge : 0) * 100) + '%';
      el.p2charge.classList.toggle('full', !!p2 && p2.charge >= 1);
    }
    if (el.p1charge) el.p1charge.classList.toggle('full', !!p1 && p1.charge >= 1);
    if (el.p1name) el.p1name.textContent = p1 ? p1.name : 'PLAYER 1';
    if (el.p2name) el.p2name.textContent = p2 ? p2.name : '';
    if (el.timer) {
      if (survival) { el.timer.textContent = '∞'; el.timer.classList.remove('warn'); }
      else {
        var tsec = Math.max(0, Math.ceil(g.roundTime));
        el.timer.textContent = tsec;
        el.timer.classList.toggle('warn', tsec <= 10);
      }
    }
    if (el.pips) {
      var infinite = !!(g.match && !(g.match.rounds > 0));
      var total = g.match ? g.match.rounds : 1;
      var need = infinite ? 0 : Math.ceil(total / 2);
      el.pips.style.display = infinite ? 'none' : '';
      var key = need + ':' + g.scores[0] + ':' + g.scores[1] + ':' + (infinite ? 1 : 0);
      if (key !== UI._pipKey) {
        UI._pipKey = key;
        var html = '';
        for (var i = 0; i < need; i++) {
          html += '<i class="' + (g.scores[0] > i ? 'win' : '') + '"></i>';
        }
        html += '<i style="width:6px;background:transparent"></i>';
        for (var j = 0; j < need; j++) {
          html += '<i class="' + (g.scores[1] > j ? 'win' : '') + '"></i>';
        }
        el.pips.innerHTML = html;
      }
    }
    if (el.scoreL) el.scoreL.textContent = g.scores ? g.scores[0] : 0;
    if (el.scoreR) el.scoreR.textContent = g.scores ? g.scores[1] : 0;
    if (el.roundBadge) {
      var inf2 = !!(g.match && !(g.match.rounds > 0));
      var badge = inf2 ? '∞' : ('R' + (g.round || 1));
      if (UI._badge !== badge) { UI._badge = badge; el.roundBadge.textContent = badge; }
    }
    if (el.hudMap && g.map) {
      var mn = g.map.name.toUpperCase();
      if (UI._mapName !== mn) { UI._mapName = mn; el.hudMap.textContent = mn; }
    }

    if (survival && g.survival) {
      if (el.svHud) el.svHud.classList.remove('hidden');
      if (el.svScore) el.svScore.textContent = U.fmtInt(g.survival.score);
      if (el.svWave) el.svWave.textContent = g.survival.wave;
      if (el.svKills) el.svKills.textContent = g.survival.kills;
    } else if (el.svHud) {
      el.svHud.classList.add('hidden');
    }
  };

  UI.tick = function (dt) { };

  /* ---------------- boot ---------------- */
  window.addEventListener('DOMContentLoaded', function () {
    if (!SD.game) SD.Game.create();
    UI.init();
    UI.show('menu');
  });
})();
