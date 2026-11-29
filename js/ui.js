/* ============================================================
   ui.js — menus, setup (3-column), weapon pool, skins, settings, HUD
   Battle of Red & Blue Agents layout · standalone, no ads
   ============================================================ */
(function () {
  'use strict';
  var SD = window.SD, U = SD.U;
  var UI = (SD.UI = {});

  var $ = function (id) { return document.getElementById(id); };
  var qsa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var COLORS = ['#0044ff', '#ff1111', '#1f7bff', '#ff2233', '#f4f7ff', '#ffd166',
    '#46e07d', '#a45cff', '#ff8a6b', '#7fe0ff', '#9fb0c8', '#ffe9a8'];

  UI.state = {
    mode: 'pvc',
    difficulty: 'normal',
    rounds: 1,
    mapId: null,
    p1weapon: '',
    p2weapon: '',
    customWho: 0,
    previewPose: false,
    lang: 'en'
  };

  UI.custom = {
    p1: { color: '#0044ff', accessory: 'none', name: 'P1' },
    p2: { color: '#ff1111', accessory: 'none', name: 'P2' }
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
    UI.buildColorStrips();
    UI.bindNav();
    UI.bindSetup();
    UI.bindPool();
    UI.bindCustom();
    UI.bindOverlays();
    UI.bindMenu();
    UI.applySetupUI();
    UI.applyLang(UI.state.lang);
    UI.refreshPoolSummary();
    UI.refreshPoolUI();
    UI.syncMapUI();
    UI.syncSound();
    UI.drawPreview();
    UI.animatePreviews();
    UI.initMenuArt();
    UI.updateHudVisibility();

    // first interaction unlocks audio
    var unlock = function () { SD.Audio.resume(); };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
  };

  /* ---------------- navigation ---------------- */
  UI.show = function (name) {
    qsa('.screen').forEach(function (s) { s.classList.remove('active'); });
    var el = $('scr-' + name);
    if (el) {
      el.classList.add('active');
      el.scrollTop = 0;
      if (name === 'setup') {
        UI.syncMapUI();
        UI.syncWeaponUI();
      }
    }
    UI.current = name;
    if (name) UI.hideReady();
    UI.updateHudVisibility();
  };

  UI.hideScreens = function () {
    qsa('.screen').forEach(function (s) { s.classList.remove('active'); });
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

  UI.openOverlay = function (id) { var el = $(id); if (el) el.classList.add('open'); };
  UI.closeOverlay = function (id) { var el = $(id); if (el) el.classList.remove('open'); };

  UI.bindNav = function () {
    qsa('[data-mode-card]').forEach(function (b) {
      b.addEventListener('click', function () {
        UI.state.mode = b.getAttribute('data-mode-card');
        UI.applySetupUI();
        UI.updateMatchPreview();
      });
    });
    qsa('[data-go]').forEach(function (b) {
      b.addEventListener('click', function () {
        SD.Audio.play('click');
        UI.show(b.getAttribute('data-go'));
      });
    });
    qsa('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () {
        SD.Audio.play('back');
        var target = b.getAttribute('data-back');
        if (target === 'menu' && UI.fromPause && SD.game && SD.game.state === 'paused') {
          UI.fromPause = false;
          UI.hideScreens();
          UI.showPause(true);
          UI.updateHudVisibility();
          return;
        }
        if (target === 'menu') UI.fromPause = false;
        UI.show(target);
      });
    });
    var help = $('btnHelp');
    if (help) help.addEventListener('click', function () { SD.Audio.play('click'); UI.openOverlay('helpOverlay'); });
    var help2 = $('btnHelp2');
    if (help2) help2.addEventListener('click', function () { SD.Audio.play('click'); UI.openOverlay('helpOverlay'); });
    qsa('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { UI.closeOverlay(b.getAttribute('data-close')); });
    });
  };

  /* ---------------- menu ---------------- */
  UI.bindMenu = function () {
    var lang = $('btnLang');
    if (lang) lang.addEventListener('click', function () {
      SD.Audio.play('click');
      UI.state.lang = UI.state.lang === 'en' ? 'ko' : 'en';
      UI.applyLang(UI.state.lang);
    });
    qsa('#btnSoundMenu, #btnSoundSetup, #btnSoundGame').forEach(function (b) {
      b.addEventListener('click', function () { UI.toggleSound(); });
    });
  };

  UI.applyLang = function (lang) {
    lang = lang === 'ko' ? 'ko' : 'en';
    UI.state.lang = lang;
    qsa('[data-lang-en]').forEach(function (el) {
      var span = el.querySelector('span') || el;
      var txt = lang === 'ko' ? el.getAttribute('data-lang-ko') : el.getAttribute('data-lang-en');
      if (txt) span.textContent = txt;
    });
    qsa('[data-lang-en-ph]').forEach(function (el) {
      var ph = el.getAttribute(lang === 'ko' ? 'data-lang-ko-ph' : 'data-lang-en-ph');
      if (ph) el.setAttribute('placeholder', ph);
    });
    var lab = $('langLabel');
    if (lab) lab.textContent = lang === 'ko' ? 'KO' : 'EN';
    // rich-text blocks (HOW TO PLAY) switch through html[lang]
    if (document.documentElement) document.documentElement.setAttribute('lang', lang);
    // text this file generates
    UI.refreshPoolUI();
    UI.buildHatGrid();
    UI.syncCustomUI();
    if (UI.settings) UI.buildSettings();
  };

  UI.isKo = function () { return UI.state.lang === 'ko'; };
  UI.t = function (en, ko) { return UI.state.lang === 'ko' ? ko : en; };

  UI.toggleSound = function () {
    if (!UI.settings) UI.settings = SD.loadSettings();
    UI.settings.muted = !UI.settings.muted;
    SD.saveSettings(UI.settings);
    UI.syncSound();
    UI.buildSettings();
    if (!UI.settings.muted) SD.Audio.play('click');
  };

  UI.syncSound = function () {
    var muted = !!(UI.settings && UI.settings.muted);
    SD.Audio.setMuted(muted);
    qsa('#btnSoundMenu, #btnSoundSetup, #btnSoundGame').forEach(function (b) {
      b.classList.toggle('off', muted);
    });
  };

  /* ---------------- MAP ---------------- */
  UI.mapIds = function () {
    var ids = [null];
    SD.Maps.list.forEach(function (m) { ids.push(m.id); });
    return ids;
  };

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
    g.addColorStop(0, '#241046'); g.addColorStop(0.5, '#3a1a6a'); g.addColorStop(1, '#120726');
    rctx.fillStyle = g; rctx.fillRect(0, 0, 232, 145);
    rctx.fillStyle = 'rgba(255,255,255,.92)';
    rctx.font = '900 62px "Arial Black", sans-serif';
    rctx.textAlign = 'center'; rctx.textBaseline = 'middle';
    rctx.fillText('?', 116, 68);
    rc.appendChild(rcv);
    var nm = document.createElement('span');
    nm.className = 'mc-name'; nm.textContent = 'RANDOM';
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
      UI.syncMapUI();
      SD.Audio.play('click');
      UI.updateMatchPreview();
    });
  };

  UI.syncMapUI = function () {
    var grid = $('mapGrid');
    if (grid) grid.querySelectorAll('.map-card').forEach(function (c) {
      var id = c.getAttribute('data-map');
      c.classList.toggle('on', (id || null) === UI.state.mapId);
    });
    var cv = $('mapPreview');
    var map = UI.state.mapId ? SD.Maps.get(UI.state.mapId) : null;
    if (cv) {
      var ctx = cv.getContext('2d');
      if (map) {
        SD.Maps.drawPreview(cv, map);
      } else {
        var w = cv.width, h = cv.height;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, h);
        var gr = ctx.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, '#241046'); gr.addColorStop(0.5, '#3a1a6a'); gr.addColorStop(1, '#120726');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fff';
        ctx.font = '900 ' + Math.round(h * 0.55) + 'px "Arial Black", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('?', w / 2, h * 0.46);
        ctx.font = '900 ' + Math.round(h * 0.1) + 'px "Arial Black", sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.fillText('RANDOM', w / 2, h * 0.86);
      }
    }
    var nm = $('mapName');
    if (nm) nm.textContent = map ? map.name.toUpperCase() : 'RANDOM MAP';
  };

  UI.cycleMap = function (dir) {
    var ids = UI.mapIds();
    var i = ids.indexOf(UI.state.mapId);
    if (i < 0) i = 0;
    i = (i + dir + ids.length) % ids.length;
    UI.state.mapId = ids[i];
    UI.syncMapUI();
    SD.Audio.play('click');
    UI.updateMatchPreview();
  };

  /* ---------------- WEAPONS ---------------- */
  UI.buildWeaponSelects = function () {
    var sel1 = $('p1weapon'), sel2 = $('p2weapon');
    if (!sel1) return;
    var html = '<option value="">RANDOM</option>';
    SD.Weapons.list.forEach(function (w) {
      html += '<option value="' + w.id + '">' + w.name + '</option>';
    });
    sel1.innerHTML = html;
    if (sel2) sel2.innerHTML = html;
    sel1.value = UI.state.p1weapon || '';
    if (sel2) sel2.value = UI.state.p2weapon || '';
  };

  UI.poolIds = function () {
    var ids = [];
    SD.Weapons.list.forEach(function (w) {
      if (UI.isOn(w.id)) ids.push(w.id);
    });
    return ids;
  };

  UI.isOn = function (id) {
    if (SD.poolEnabled === null || SD.poolEnabled === undefined) return true;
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
    var count = 0;
    if (grid) {
      grid.querySelectorAll('.wchip').forEach(function (b) {
        var on = UI.isOn(b.getAttribute('data-id'));
        b.classList.toggle('off', !on);
        var st = b.querySelector('.wstate');
        if (st) st.textContent = on ? 'ON' : 'OFF';
        if (on) count++;
      });
    } else {
      count = UI.poolIds().length;
    }
    var pc = $('poolCount');
    if (pc) pc.textContent = count;
    var note = $('poolNote');
    if (note) {
      note.textContent = count === 0
        ? UI.t('All weapons are off — the match runs fists only.', '모든 무기가 꺼졌습니다 — 맨손 대전으로 진행됩니다.')
        : UI.t(count + ' weapons in the random pool.', count + '개 무기가 랜덤 풀에 포함되어 있습니다.');
    }
    UI.refreshPoolSummary();
    UI.syncWeaponUI();
  };

  UI.refreshPoolSummary = function () {
    var n = UI.poolIds().length;
    var txt = n === 0 ? 'FISTS' : (n + '/' + SD.Weapons.list.length);
    ['poolSummary', 'poolSummary2'].forEach(function (id) {
      var el = $(id);
      if (el) el.textContent = txt;
    });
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

  /* ---------------- weapon selector (setup) ---------------- */
  UI.weaponIds = function () {
    var ids = [''];
    UI.poolIds().forEach(function (id) { ids.push(id); });
    return ids;
  };

  UI.cycleWeapon = function (which, dir) {
    var ids = UI.weaponIds();
    var cur = which === 0 ? UI.state.p1weapon : UI.state.p2weapon;
    var i = ids.indexOf(cur || '');
    if (i < 0) i = 0;
    i = (i + dir + ids.length) % ids.length;
    UI.setWeapon(which, ids[i]);
  };

  UI.setWeapon = function (which, id) {
    var sel = which === 0 ? $('p1weapon') : $('p2weapon');
    if (sel) sel.value = id || '';
    if (which === 0) UI.state.p1weapon = id || '';
    else UI.state.p2weapon = id || '';
    UI.updateMatchPreview();
    SD.Audio.play('click');
  };

  UI.syncWeaponUI = function () {
    var s1 = $('p1weapon'), s2 = $('p2weapon');
    if (s1 && s1.value !== (UI.state.p1weapon || '')) s1.value = UI.state.p1weapon || '';
    if (s2 && s2.value !== (UI.state.p2weapon || '')) s2.value = UI.state.p2weapon || '';
  };

  /* ---------------- colour strips in the setup panels ---------------- */
  UI.buildColorStrips = function () {
    ['p1', 'p2'].forEach(function (who, idx) {
      var box = $(who + 'swatches');
      if (!box) return;
      box.innerHTML = '';
      COLORS.forEach(function (c) {
        var b = document.createElement('button');
        b.className = 'cswatch';
        b.style.background = c;
        b.setAttribute('data-color', c);
        b.addEventListener('click', function () {
          UI.custom[who].color = c;
          UI.syncColorStrips();
          store('sd_custom', UI.custom);
          SD.Audio.play('click');
        });
        box.appendChild(b);
      });
      var btn = $(who + 'colorBtn');
      if (btn) btn.addEventListener('click', function () {
        box.classList.toggle('hidden');
        SD.Audio.play('click');
      });
    });
    UI.syncColorStrips();
  };

  UI.syncColorStrips = function () {
    ['p1', 'p2'].forEach(function (who) {
      var box = $(who + 'swatches');
      if (!box) return;
      box.querySelectorAll('.cswatch').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-color') === UI.custom[who].color);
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
      SD.Audio.play('click');
      UI.applySetupUI();
      UI.updateMatchPreview();
    });
    var diffSeg = $('diffSeg');
    if (diffSeg) diffSeg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-diff]');
      if (!b) return;
      UI.state.difficulty = b.getAttribute('data-diff');
      SD.Audio.play('click');
      UI.applySetupUI();
      UI.updateMatchPreview();
    });
    var roundSeg = $('roundSeg');
    if (roundSeg) roundSeg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-rounds]');
      if (!b) return;
      UI.state.rounds = parseInt(b.getAttribute('data-rounds'), 10);
      SD.Audio.play('click');
      UI.applySetupUI();
      UI.updateMatchPreview();
    });
    var s1 = $('p1weapon'), s2 = $('p2weapon');
    if (s1) s1.addEventListener('change', function () { UI.state.p1weapon = s1.value; UI.updateMatchPreview(); });
    if (s2) s2.addEventListener('change', function () { UI.state.p2weapon = s2.value; UI.updateMatchPreview(); });

    var wPrev = $('p1wPrev'), wNext = $('p1wNext');
    if (wPrev) wPrev.addEventListener('click', function () { UI.cycleWeapon(0, -1); });
    if (wNext) wNext.addEventListener('click', function () { UI.cycleWeapon(0, 1); });
    var wPrev2 = $('p2wPrev'), wNext2 = $('p2wNext');
    if (wPrev2) wPrev2.addEventListener('click', function () { UI.cycleWeapon(1, -1); });
    if (wNext2) wNext2.addEventListener('click', function () { UI.cycleWeapon(1, 1); });

    // skins
    var accs = SD.Accessories.list;
    function cycleSkin(who, dir) {
      var cur = UI.custom[who].accessory;
      var i = 0;
      for (var k = 0; k < accs.length; k++) if (accs[k].id === cur) i = k;
      i = (i + dir + accs.length) % accs.length;
      UI.custom[who].accessory = accs[i].id;
      store('sd_custom', UI.custom);
      SD.Audio.play('click');
      if (UI.current === 'custom') UI.syncCustomUI();
    }
    var sp1 = $('p1skinPrev'), sn1 = $('p1skinNext');
    if (sp1) sp1.addEventListener('click', function () { cycleSkin('p1', -1); });
    if (sn1) sn1.addEventListener('click', function () { cycleSkin('p1', 1); });
    var sp2 = $('p2skinPrev'), sn2 = $('p2skinNext');
    if (sp2) sp2.addEventListener('click', function () { cycleSkin('p2', -1); });
    if (sn2) sn2.addEventListener('click', function () { cycleSkin('p2', 1); });

    // map
    var mp = $('mapPrev'), mn = $('mapNext');
    if (mp) mp.addEventListener('click', function () { UI.cycleMap(-1); });
    if (mn) mn.addEventListener('click', function () { UI.cycleMap(1); });
    var bigMap = $('mapCardBig');
    if (bigMap) bigMap.addEventListener('click', function () {
      var pop = $('mapPopover');
      if (pop) { pop.classList.toggle('open'); SD.Audio.play('click'); }
    });
    var popClose = $('mapPopoverClose');
    if (popClose) popClose.addEventListener('click', function () { var p = $('mapPopover'); if (p) p.classList.remove('open'); });

    // healthbar toggle
    var hb = $('btnHealthbars');
    if (hb) hb.addEventListener('click', function () {
      UI.settings.healthbars = !UI.settings.healthbars;
      SD.saveSettings(UI.settings);
      UI.applySettingsRuntime();
      UI.syncSetupToggles();
      SD.Audio.play('click');
    });
    // handedness
    var hand = $('btnHand');
    if (hand) hand.addEventListener('click', function () {
      UI.settings.hand = (UI.settings.hand === 'left') ? 'right' : 'left';
      SD.saveSettings(UI.settings);
      UI.syncSetupToggles();
      SD.Audio.play('click');
    });
    // upgrade level tab cycles difficulty
    var up = $('btnUpgrade');
    if (up) up.addEventListener('click', function () {
      var order = ['easy', 'normal', 'hard'];
      var i = order.indexOf(UI.state.difficulty);
      UI.state.difficulty = order[(i + 1) % order.length];
      UI.applySetupUI();
      UI.updateMatchPreview();
      SD.Audio.play('click');
    });

    var qr = $('btnQuickRandom');
    if (qr) qr.addEventListener('click', function () {
      UI.state.p1weapon = ''; UI.state.p2weapon = '';
      UI.syncWeaponUI();
      SD.Audio.play('click');
      UI.updateMatchPreview();
    });
    var mirror = $('btnQuickMirror');
    if (mirror) mirror.addEventListener('click', function () {
      var w = SD.pickWeaponId();
      var id = (w === 'unarmed' ? '' : w);
      UI.state.p1weapon = id; UI.state.p2weapon = id;
      UI.syncWeaponUI();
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
    UI.syncSetupToggles();
  };

  UI.syncSetupToggles = function () {
    var hb = $('btnHealthbars');
    if (hb) hb.classList.toggle('off', !UI.settings.healthbars);
    var hand = $('btnHand');
    var lab = $('handLabel');
    var righty = (UI.settings.hand || 'right') === 'right';
    if (lab) lab.textContent = righty ? 'RIGHTY' : 'LEFTY';
    if (hand) hand.classList.toggle('righty', righty);
  };

  UI.applySetupUI = function () {
    var mode = UI.state.mode;
    var diff = $('diffField');
    // CPU level only matters against the machine
    if (diff) diff.style.display = mode === 'pvc' ? '' : 'none';

    var seg = $('modeSeg');
    if (seg) qsa('button', seg).forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-mode') === mode);
    });
    var dseg = $('diffSeg');
    if (dseg) qsa('button', dseg).forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-diff') === UI.state.difficulty);
    });
    var rseg = $('roundSeg');
    if (rseg) qsa('button', rseg).forEach(function (b) {
      b.classList.toggle('on', parseInt(b.getAttribute('data-rounds'), 10) === UI.state.rounds);
    });

    // machine header
    var head = $('p2head');
    if (head) {
      if (mode === 'pvp') head.textContent = 'PLAYER 2';
      else {
        var lv = UI.state.difficulty === 'easy' ? 1 : UI.state.difficulty === 'hard' ? 9 : 5;
        head.textContent = 'MACHINE LV.' + lv;
      }
    }
    var up = $('btnUpgrade');
    if (up) up.style.display = mode === 'pvp' ? 'none' : '';
    var pf = $('p2weaponField');
    if (pf) pf.style.display = '';
    UI.updateMatchPreview();
  };

  UI.updateMatchPreview = function () {
    var el = $('matchPreview');
    if (!el) return;
    var map = UI.state.mapId ? SD.Maps.get(UI.state.mapId) : null;
    var modeTxt = UI.state.mode === 'pvc' ? ('1P · ' + UI.state.difficulty.toUpperCase())
      : UI.state.mode === 'pvp' ? '2P LOCAL' : 'SURVIVAL';
    var roundsTxt = UI.state.rounds > 0
      ? UI.state.rounds + ' ROUND' + (UI.state.rounds > 1 ? 'S' : '')
      : '∞ ROUNDS';
    el.innerHTML = '<b>' + modeTxt + '</b> · ' + (map ? map.name : 'RANDOM MAP') +
      (UI.state.mode !== 'survival' ? (' · ' + roundsTxt) : '');
  };

  UI.startMatch = function () {
    var cfg = {
      mode: UI.state.mode,
      difficulty: UI.state.difficulty,
      rounds: UI.state.rounds,
      mapId: UI.state.mapId,
      p1: { color: UI.custom.p1.color, accessory: UI.custom.p1.accessory, name: UI.custom.p1.name || 'P1' },
      p2: { color: UI.custom.p2.color, accessory: UI.custom.p2.accessory, name: UI.custom.p2.name || 'P2' },
      p1weapon: UI.state.p1weapon || null,
      p2weapon: UI.state.p2weapon || null,
      hand: UI.settings.hand || 'right',
      ready: true
    };
    store('sd_setup', { mode: UI.state.mode, difficulty: UI.state.difficulty, rounds: UI.state.rounds });
    UI.hideScreens();
    UI.hideResult();
    UI.showPause(false);
    UI.playing = true;
    SD.game.startMatch(cfg);
    UI.showReady(true);
    UI.updateHudVisibility();
  };

  /* ---------------- ARE YOU READY? ---------------- */
  UI.showReady = function (on) {
    var el = $('readyOverlay');
    if (!el) return;
    el.classList.toggle('open', !!on);
    // hide the HUD corner icons / round banner behind the veil (style.css)
    if (document.body) document.body.classList.toggle('ready-open', !!on);
    UI.readyOpen = !!on;
  };

  UI.hideReady = function () {
    UI.showReady(false);
  };

  UI.beginFight = function () {
    var g = SD.game;
    if (!g) return;
    g.readyHold = false;
    UI.showReady(false);
    UI.playing = true;
    SD.Audio.resume();
    g.banner(g.match && g.match.mode === 'survival' ? 'SURVIVAL' : 'FIGHT!', 1.1);
  };

  UI.onMatchStart = function (g) {
    if (!UI.settings) UI.settings = SD.loadSettings();
    UI.playing = true;
    UI.fromPause = false;
    var hint = $('hint');
    if (hint) {
      var touch = g.isTouch || UI.settings.touch === 'on';
      hint.textContent = touch
        ? UI.t('Drag anywhere to walk · push up to jump · hold down for the bubble',
          '아무 곳이나 드래그해 이동 · 위로 밀면 점프 · 아래로 잡으면 보호막')
        : UI.t('A/D walk (arm swings by itself) · W jump · S bubble · F skill · ESC pause',
          'A/D 이동(무기는 자동 휘두름) · W 점프 · S 보호막 · F 스킬 · ESC 일시정지');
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
          cv.width = 64; cv.height = 64;
          SD.Weapons.drawIcon(cv.getContext('2d'), p1.weapon.id, 64, 0.6);
        }
        var n = $('wbName'), k = $('wbKo');
        if (n) n.textContent = (p1.weapon.name || '').toUpperCase();
        if (k) k.textContent = p1.weapon.ko || '';
      } else {
        badge.classList.add('hidden');
      }
    }
    var sv = $('survivalHud');
    if (sv) sv.classList.toggle('hidden', !g.match || g.match.mode !== 'survival');
    UI.updateHUD(g);
  };

  UI.onQuit = function () {
    UI.playing = false;
    UI.fromPause = false;
    UI.showReady(false);
    var hint = $('hint');
    if (hint) hint.classList.remove('show');
    UI.hideResult();
    UI.showPause(false);
    UI.show('menu');
  };

  /* ---------------- customization screen ---------------- */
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
      cv.width = 120; cv.height = 110;
      b.appendChild(cv);
      var s = document.createElement('span');
      s.textContent = UI.isKo() ? h.name : (h.nameEn || h.name);
      b.appendChild(s);
      b.addEventListener('click', function () {
        var who = UI.state.customWho === 0 ? 'p1' : 'p2';
        UI.custom[who].accessory = h.id;
        UI.syncCustomUI();
        SD.Audio.play('click');
      });
      grid.appendChild(b);
      var ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, 120, 110);
      ctx.save();
      ctx.translate(60, 68);
      ctx.fillStyle = '#e9eefb';
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#08090d'; ctx.lineWidth = 3;
      ctx.stroke();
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
      qsa('button', seg).forEach(function (x) { x.classList.remove('on'); });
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
    if (idle) idle.addEventListener('click', function () { UI.state.previewPose = false; SD.Audio.play('click'); });
    if (pose) pose.addEventListener('click', function () { UI.state.previewPose = true; SD.Audio.play('click'); });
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
    UI.syncColorStrips();
    UI.drawPreview();
  };

  /* ---------------- stickman previews ---------------- */
  UI.animatePreviews = function () {
    var t0 = U.now();
    function step() {
      var t = (U.now() - t0) / 1000;
      if (UI.current === 'custom') UI.drawPreview(t);
      if (UI.current === 'setup') UI.drawSkinPreviews(t);
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  };

  function previewPose(cx, cy, s, t, attacking) {
    var swing = attacking ? Math.sin(t * 3) * 0.55 : Math.sin(t * 1.2) * 0.09;
    var tilt = Math.sin(t * 0.9) * 0.03;
    var aim = -0.7 + swing;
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
    var stride = Math.sin(t * 1.4) * 6 * s;
    var fR = { x: hip.x + stride + 9 * s, y: hip.y + 46 * s };
    var fL = { x: hip.x - stride - 9 * s, y: hip.y + 46 * s };
    var kneeR = ik(hip, fR, 23 * s, 23 * s, -1);
    var kneeL = ik(hip, fL, 23 * s, 23 * s, -1);
    return {
      hip: hip, chest: chest, neck: neck, head: head, sh: sh, sh2: sh2,
      hand: hand, elbow: elbow, offHand: oh, elbow2: e2,
      footR: fR, footL: fL, kneeR: kneeR, kneeL: kneeL, scale: s, aim: aim
    };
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

  function drawStick(ctx, cx, cy, s, c, t, attacking, sword) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var p = previewPose(cx, cy, s, t, attacking);
    U.stickWhole(ctx, p, c.color, { facing: 1 });
    // hat
    ctx.save();
    ctx.translate(p.head.x, p.head.y);
    SD.Accessories.draw(ctx, c.accessory, 11 * s * 1.05, { facing: 1, accent: c.color, time: t });
    ctx.restore();
    if (sword) {
      ctx.save();
      ctx.translate(p.hand.x, p.hand.y);
      ctx.rotate(p.aim);
      var L = 74 * s;
      ctx.fillStyle = '#6b4a2a';
      U.poly(ctx, [[-16, -5], [-4, -6], [-4, 6], [-16, 5]]);
      ctx.fill();
      ctx.fillStyle = '#ffcf4d';
      ctx.beginPath(); ctx.arc(0, 0, 5 * s, 0, 6.3); ctx.fill();
      var grd = ctx.createLinearGradient(0, 0, L, 0);
      grd.addColorStop(0, '#ffffff'); grd.addColorStop(1, '#9fb0c8');
      U.poly(ctx, [[0, -7], [L * 0.85, -5.5], [L, 0], [L * 0.85, 5.5], [0, 7]]);
      ctx.fillStyle = grd; ctx.fill();
      ctx.strokeStyle = '#08090d'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  UI.drawSkinPreviews = function (t) {
    [['p1skin', 'p1'], ['p2skin', 'p2']].forEach(function (pair) {
      var cv = $(pair[0]);
      if (!cv) return;
      var ctx = cv.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      var s = cv.width / 120;
      var cy = cv.height * 0.52;
      drawStick(ctx, cv.width / 2, cy, s, UI.custom[pair[1]], t || 0, false, false);
    });
  };

  UI.drawPreview = function (time) {
    var cv = $('previewCanvas');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var w = cv.width, h = cv.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var who = UI.state.customWho === 0 ? 'p1' : 'p2';
    var c = UI.custom[who];
    var t = time || 0;

    var bg = ctx.createRadialGradient(w / 2, h * 0.4, 20, w / 2, h * 0.55, h * 0.8);
    bg.addColorStop(0, '#16234a');
    bg.addColorStop(1, '#070b14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalAlpha = 0.22;
    var rg = ctx.createRadialGradient(w / 2, h * 0.5, 10, w / 2, h * 0.5, 150);
    rg.addColorStop(0, c.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,.07)';
    ctx.beginPath();
    ctx.ellipse(w / 2, h - 52, 108, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    drawStick(ctx, w / 2, h * 0.60, 2.55, c, t, UI.state.previewPose, true);

    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.font = '900 12px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((c.name || 'PLAYER') + '  ·  ' + (UI.state.customWho === 0 ? 'P1' : 'P2'), w / 2, h - 18);
  };

  /* ---------------- MENU ART: red & blue agents ---------------- */
  UI.initMenuArt = function () {
    var cv = $('menuArt');
    if (!cv) return;
    function frame() {
      if (UI.current === 'menu') {
        var w = cv.clientWidth || window.innerWidth || 800;
        var h = cv.clientHeight || window.innerHeight || 600;
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
          cv.width = Math.round(w * dpr);
          cv.height = Math.round(h * dpr);
        }
        var ctx = cv.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        UI.drawMenuArt(ctx, w, h, U.now() / 1000);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };

  function agentJoints(H, mode) {
    // hip-centred local coords, up is negative; feet ~ +0.47H, head ~ -0.47H
    var j = {
      hip: { x: 0, y: 0 },
      chest: { x: -0.04 * H, y: -0.25 * H },
      neck: { x: -0.08 * H, y: -0.35 * H },
      head: { x: -0.11 * H, y: -0.46 * H },
      kneeR: { x: 0.17 * H, y: 0.20 * H },
      footR: { x: 0.27 * H, y: 0.45 * H },
      kneeL: { x: -0.15 * H, y: 0.25 * H },
      footL: { x: -0.30 * H, y: 0.47 * H },
      sh: { x: 0.0 * H, y: -0.29 * H },
      elbow: { x: 0.14 * H, y: -0.17 * H },
      hand: { x: 0.29 * H, y: -0.13 * H },
      sh2: { x: -0.11 * H, y: -0.30 * H },
      elbow2: { x: -0.21 * H, y: -0.40 * H },
      hand2: { x: -0.29 * H, y: -0.53 * H }
    };
    if (mode === 'boxer') {
      j.chest = { x: 0.02 * H, y: -0.25 * H };
      j.neck = { x: 0.03 * H, y: -0.35 * H };
      j.head = { x: 0.04 * H, y: -0.46 * H };
      j.kneeR = { x: 0.13 * H, y: 0.22 * H };
      j.footR = { x: 0.24 * H, y: 0.45 * H };
      j.kneeL = { x: -0.12 * H, y: 0.24 * H };
      j.footL = { x: -0.26 * H, y: 0.47 * H };
      j.sh = { x: 0.07 * H, y: -0.29 * H };
      j.elbow = { x: 0.19 * H, y: -0.35 * H };
      j.hand = { x: 0.24 * H, y: -0.50 * H };
      j.sh2 = { x: -0.03 * H, y: -0.29 * H };
      j.elbow2 = { x: 0.10 * H, y: -0.23 * H };
      j.hand2 = { x: 0.30 * H, y: -0.25 * H };
    }
    return j;
  }

  function agentSegments(j, H) {
    var limb = 0.048 * H;
    var torso = 0.068 * H;
    return [
      [j.hip, j.kneeR, limb], [j.kneeR, j.footR, limb],
      [j.hip, j.kneeL, limb], [j.kneeL, j.footL, limb],
      [j.sh2, j.elbow2, limb * 0.95], [j.elbow2, j.hand2, limb * 0.95],
      [j.hip, j.chest, torso], [j.chest, j.neck, torso * 0.82],
      [j.sh, j.elbow, limb], [j.elbow, j.hand, limb]
    ];
  }

  function strokeSegs(ctx, segs, color, widthMul) {
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (var i = 0; i < segs.length; i++) {
      ctx.lineWidth = Math.max(1, segs[i][2] * widthMul);
      ctx.beginPath();
      ctx.moveTo(segs[i][0].x, segs[i][0].y);
      ctx.lineTo(segs[i][1].x, segs[i][1].y);
      ctx.stroke();
    }
  }

  UI.drawMenuArt = function (ctx, w, h, t) {
    ctx.clearRect(0, 0, w, h);
    var ink = '#04060c';
    var wide = w > 780;
    var H = Math.max(h * 0.78, w * 0.30);
    var leftX = w * (wide ? 0.19 : 0.15);
    var rightX = w * (wide ? 0.825 : 0.85);
    var baseY = h * 0.53;
    var blue = '#2f8bff', red = '#ff2233';

    // floating swords behind the blue agent
    var swords = [
      [-0.26, -0.40, -0.78, 0.24, 0.95],
      [-0.36, -0.06, 0.06, 0.27, 0.9],
      [-0.24, 0.16, -0.30, 0.22, 0.8],
      [-0.22, -0.64, 0.52, 0.19, 0.6]
    ];
    swords.forEach(function (sw, i) {
      var bob = Math.sin(t * 1.1 + i * 1.7) * 0.012 * H;
      drawSword(ctx, leftX + sw[0] * H, baseY + sw[1] * H + bob,
        sw[2] + Math.sin(t * 0.7 + i) * 0.05, sw[3] * H, sw[4], blue);
    });

    agent(ctx, leftX, baseY, H, 1, blue, 'sword', t, 0);
    agent(ctx, rightX, baseY + Math.sin(t * 0.8 + 1) * 0.005 * H, H, -1, red, 'boxer', t, 1.4);
  };

  function drawSword(ctx, sx, sy, ang, len, alpha, col) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    ctx.shadowColor = col;
    ctx.shadowBlur = len * 0.18;
    ctx.globalAlpha = alpha;
    var g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, '#dff0ff');
    g.addColorStop(0.55, col);
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    U.poly(ctx, [[0, -len * 0.05], [len * 0.78, -len * 0.038], [len, 0], [len * 0.78, len * 0.038], [0, len * 0.05]]);
    ctx.fill();
    ctx.globalAlpha = alpha * 0.9;
    ctx.fillStyle = col;
    ctx.fillRect(-len * 0.03, -len * 0.10, len * 0.05, len * 0.20);
    ctx.fillStyle = '#1b2438';
    ctx.fillRect(-len * 0.19, -len * 0.028, len * 0.16, len * 0.056);
    ctx.restore();
  }

  function agent(ctx, x, y, H, face, color, mode, t, phase) {
    var bob = Math.sin(t * 0.9 + phase) * 0.006 * H;
    var rim = 0.0045 * H;
    var ink = '#04060c';
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(face, 1);
    var j = agentJoints(H, mode);
    var segs = agentSegments(j, H);
    var hr = 0.105 * H;

    // glowing colour rim
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = Math.max(8, H * 0.018);
    strokeSegs(ctx, segs, color, 1);
    ctx.beginPath();
    ctx.arc(j.head.x, j.head.y, hr, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();

    // black silhouette inside the rim
    var shrink = 1 - (2 * rim) / (0.048 * H);
    strokeSegs(ctx, segs, ink, Math.max(0.2, shrink));
    ctx.beginPath();
    ctx.arc(j.head.x, j.head.y, Math.max(1, hr - rim), 0, Math.PI * 2);
    ctx.fillStyle = ink;
    ctx.fill();

    // angry eyes
    ctx.fillStyle = '#ffffff';
    ctx.save();
    ctx.translate(j.head.x + hr * 0.30, j.head.y - hr * 0.08);
    ctx.rotate(-0.36);
    U.rr(ctx, -hr * 0.32, -hr * 0.11, hr * 0.62, hr * 0.2, hr * 0.1);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(j.head.x - hr * 0.34, j.head.y - hr * 0.08);
    ctx.rotate(0.36);
    U.rr(ctx, -hr * 0.28, -hr * 0.1, hr * 0.54, hr * 0.18, hr * 0.09);
    ctx.fill();
    ctx.restore();

    if (mode === 'boxer') {
      // boots
      [[j.footR, 1], [j.footL, -1]].forEach(function (f) {
        ctx.save();
        ctx.translate(f[0].x, f[0].y);
        U.rr(ctx, -0.045 * H, -0.045 * H, 0.125 * H, 0.075 * H, 0.032 * H);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = rim * 1.1;
        ctx.stroke();
        ctx.restore();
      });
      // gloves
      [[j.hand, 0.075], [j.hand2, 0.068]].forEach(function (g) {
        ctx.beginPath();
        ctx.ellipse(g[0].x, g[0].y, g[1] * H, g[1] * H * 0.94, 0, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = rim * 1.1;
        ctx.stroke();
      });
    }
    ctx.restore();
  }

  /* ---------------- settings ---------------- */
  UI.settingDefs = [
    {
      key: 'instantKO', type: 'bool',
      name: '즉시 K.O.', nameEn: 'INSTANT K.O.',
      desc: '용암·낙사에 닿으면 즉시 탈락. 끄면 피해를 입고 복귀합니다.',
      descEn: 'Lava or a fall is an instant knockout. Off: you take damage and respawn.'
    },
    {
      key: 'energyShield', type: 'bool',
      name: '에너지 실드', nameEn: 'ENERGY SHIELD',
      desc: '아래로 홀드하면 피해와 넉백을 줄이는 실드를 펼칩니다.',
      descEn: 'Hold down to raise a shield that cuts damage and knockback.'
    },
    {
      key: 'gravity', type: 'seg',
      name: '중력', nameEn: 'GRAVITY',
      desc: '중력 없음 또는 랜덤 중력으로 공중전을 즐길 수 있습니다.',
      descEn: 'Zero-G or random gravity for aerial fights.',
      options: [{ v: 'on', t: '켜기', tEn: 'ON' }, { v: 'off', t: '끄기', tEn: 'OFF' }, { v: 'random', t: '랜덤', tEn: 'RANDOM' }]
    },
    {
      key: 'damage', type: 'range',
      name: '데미지 배율', nameEn: 'DAMAGE SCALE',
      desc: '1.0x ~ 2.0x', descEn: '1.0x ~ 2.0x',
      min: 1, max: 2, step: 0.1, fmt: function (v) { return v.toFixed(1) + 'x'; }
    },
    {
      key: 'giantWeapon', type: 'bool',
      name: '거대 무기', nameEn: 'GIANT WEAPONS',
      desc: '모든 무기의 크기와 리치가 1.55배로 커집니다.',
      descEn: 'Every weapon grows 1.55× in size and reach.'
    },
    {
      key: 'doubleTrouble', type: 'bool',
      name: '더블 트러블', nameEn: 'DOUBLE TROUBLE',
      desc: '무기를 두 개 장착합니다. 스킬은 각각 충전됩니다.',
      descEn: 'Wield two weapons; each skill charges on its own.'
    },
    {
      key: 'superJump', type: 'bool',
      name: '슈퍼 점프', nameEn: 'SUPER JUMP',
      desc: '점프 높이가 크게 증가합니다.',
      descEn: 'Jump much higher.'
    },
    {
      key: 'healthbars', type: 'bool',
      name: '체력바 표시', nameEn: 'HEALTHBARS',
      desc: '머리 위에 떠 있는 체력바를 켜고 끕니다.',
      descEn: 'Show or hide the health bars floating over the fighters.'
    },
    {
      key: 'hand', type: 'seg',
      name: '조이스틱 손', nameEn: 'JOYSTICK HAND',
      desc: '1P에서 한 개의 조이스틱이 놓이는 쪽입니다.',
      descEn: 'Which side P1\'s floating joystick sits on.',
      options: [{ v: 'right', t: 'RIGHTY' }, { v: 'left', t: 'LEFTY' }]
    },
    {
      key: 'touch', type: 'seg',
      name: '터치 조이스틱', nameEn: 'TOUCH JOYSTICK',
      desc: '모바일에서 자동 표시. PC에서도 강제로 켤 수 있습니다.',
      descEn: 'Auto on mobile; can be forced on for PC.',
      options: [{ v: 'auto', t: '자동', tEn: 'AUTO' }, { v: 'on', t: '켜기', tEn: 'ON' }, { v: 'off', t: '끄기', tEn: 'OFF' }]
    },
    {
      key: 'muted', type: 'bool',
      name: '사운드 음소거', nameEn: 'MUTE AUDIO',
      desc: 'Web Audio로 합성된 모든 효과음을 끕니다.',
      descEn: 'Turns off every Web Audio effect.'
    },
    {
      key: 'volume', type: 'range',
      name: '볼륨', nameEn: 'VOLUME',
      desc: '효과음 크기', descEn: 'Effect volume',
      min: 0, max: 1, step: 0.05, fmt: function (v) { return Math.round(v * 100) + '%'; }
    }
  ];

  UI.buildSettings = function () {
    var list = $('settingsList');
    if (!list) return;
    list.innerHTML = '';
    UI.settingDefs.forEach(function (d) {
      var row = document.createElement('div');
      row.className = 'setrow';
      var ko = UI.isKo();
      var info = document.createElement('div');
      info.className = 's-info';
      var rowName = ko ? d.name : (d.nameEn || d.name);
      var rowDesc = ko ? (d.desc || '') : (d.descEn || d.desc || '');
      info.innerHTML = '<div class="s-name">' + rowName + '</div><div class="s-desc">' + rowDesc + '</div>';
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
          b.textContent = ko ? o.t : (o.tEn || o.t);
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
    if (reset) reset.onclick = function () {
      UI.settings = SD.loadSettings();
      for (var k in SD.defaults) UI.settings[k] = SD.defaults[k];
      SD.saveSettings(UI.settings);
      UI.buildSettings();
      UI.syncSetupToggles();
      UI.applySettingsRuntime();
      UI.updateMatchPreview();
      SD.Audio.play('click');
    };
  };

  UI.commitSettings = function () {
    SD.saveSettings(UI.settings);
    UI.applySettingsRuntime();
    UI.syncSound();
    UI.syncSetupToggles();
    UI.updateMatchPreview();
  };

  UI.applySettingsRuntime = function () {
    SD.Audio.setMuted(!!UI.settings.muted);
    SD.Audio.setVolume(UI.settings.volume || 0.5);
    if (SD.game) {
      SD.game.settings = UI.settings;
      SD.game.hand = UI.settings.hand || 'right';
      SD.game.applySettings();
    }
    UI.syncSound();
  };

  /* ---------------- overlays ---------------- */
  UI.bindOverlays = function () {
    var pauseBtn = $('btnPauseGame');
    if (pauseBtn) pauseBtn.addEventListener('click', function () {
      SD.Audio.play('click');
      if (SD.game) {
        if (SD.game.state === 'playing') SD.game.pause();
        else if (SD.game.state === 'paused') SD.game.resume();
      }
    });
    var resume = $('btnResume');
    if (resume) resume.addEventListener('click', function () { UI.gameResume(); });
    var resume2 = $('btnResume2');
    if (resume2) resume2.addEventListener('click', function () { UI.gameResume(); });
    var restart = $('btnRestart');
    if (restart) restart.addEventListener('click', function () {
      UI.showPause(false);
      UI.hideResult();
      SD.game.restart();
    });
    var quit = $('btnQuit');
    if (quit) quit.addEventListener('click', function () {
      UI.showPause(false);
      UI.hideResult();
      UI.playing = false;
      SD.game.quit();
    });
    var pset = $('btnPauseSettings');
    if (pset) pset.addEventListener('click', function () {
      UI.showPause(false);
      UI.fromPause = true;
      UI.show('settings');
    });
    var rematch = $('btnRematch');
    if (rematch) rematch.addEventListener('click', function () {
      SD.Audio.play('click');
      UI.hideResult();
      var g = SD.game;
      if (!g.match) { UI.show('menu'); return; }
      var m = g.match;
      UI.playing = true;
      g.startMatch({
        mode: m.mode, difficulty: m.difficulty, rounds: m.rounds, mapId: m.mapId,
        p1: m.p1, p2: m.p2, p1weapon: m.p1weapon, p2weapon: m.p2weapon,
        hand: m.hand || (UI.settings && UI.settings.hand) || 'right'
      });
    });
    var toMenu = $('btnToMenu');
    if (toMenu) toMenu.addEventListener('click', function () {
      SD.Audio.play('click');
      UI.hideResult();
      UI.playing = false;
      SD.game.quit();
    });

    // ARE YOU READY? — START button or a tap anywhere on the overlay
    var readyStart = $('btnReadyStart');
    if (readyStart) readyStart.addEventListener('click', function (e) {
      e.stopPropagation();
      UI.beginFight();
    });
    var readyBack = $('btnReadyBack');
    if (readyBack) readyBack.addEventListener('click', function (e) {
      e.stopPropagation();
      SD.Audio.play('back');
      UI.playing = false;
      if (SD.game) SD.game.quit();
    });
    var ready = $('readyOverlay');
    if (ready) ready.addEventListener('click', function () { UI.beginFight(); });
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
      sub.textContent = UI.t('The zombies got you. Try again.', '좀비에게 둘러싸였습니다. 다시 도전해 보세요.');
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
        sub.textContent = UI.t('No winner', '무승부');
      }
      var f1 = g.players[0];
      var f2 = g.fighters[1];
      stats.innerHTML = '<div><span>P1 DMG</span><b>' + Math.round(f1 ? f1.dmgDealt || 0 : 0) + '</b></div>' +
        '<div><span>P2 DMG</span><b>' + Math.round(f2 ? f2.dmgDealt || 0 : 0) + '</b></div>' +
        '<div><span>ROUNDS</span><b>' + g.scores[0] + ' : ' + g.scores[1] + '</b></div>';
    }
    el.classList.add('open');
    UI.playing = false;
  };

  /* ---------------- HUD ---------------- */
  UI.updateHUD = function (g) {
    if (!g) return;
    var survival = !!(g.match && g.match.mode === 'survival');
    var sl = $('scoreL'), sr = $('scoreR'), rb = $('roundBadge'), pips = $('roundPips');
    var timer = $('timer'), svHud = $('survivalHud');

    if (sl) sl.textContent = g.scores ? g.scores[0] : 0;
    if (sr) sr.textContent = g.scores ? g.scores[1] : 0;

    if (rb) {
      var inf = !!(g.match && !(g.match.rounds > 0));
      var badge = inf ? '∞' : ('R' + (g.round || 1));
      if (UI._badge !== badge) { UI._badge = badge; rb.textContent = badge; }
    }
    if (pips) {
      var infinite = !!(g.match && !(g.match.rounds > 0));
      var total = g.match ? g.match.rounds : 1;
      var need = infinite ? 0 : Math.ceil(total / 2);
      pips.style.display = infinite ? 'none' : '';
      var key = need + ':' + g.scores[0] + ':' + g.scores[1] + ':' + (infinite ? 1 : 0);
      if (key !== UI._pipKey) {
        UI._pipKey = key;
        var html = '';
        for (var i = 0; i < need; i++) html += '<i class="' + (g.scores[0] > i ? 'win' : '') + '"></i>';
        if (need > 0) html += '<i style="width:6px;background:transparent"></i>';
        for (var j = 0; j < need; j++) html += '<i class="' + (g.scores[1] > j ? 'win' : '') + '"></i>';
        pips.innerHTML = html;
      }
    }
    if (timer) {
      if (survival) { timer.textContent = '∞'; timer.classList.remove('warn'); }
      else {
        var tsec = Math.max(0, Math.ceil(g.roundTime));
        timer.textContent = tsec;
        timer.classList.toggle('warn', tsec <= 10);
      }
    }
    if (survival && g.survival) {
      if (svHud) svHud.classList.remove('hidden');
      var sc = $('svScore'), wv = $('svWave'), kl = $('svKills');
      if (sc) sc.textContent = U.fmtInt(g.survival.score);
      if (wv) wv.textContent = g.survival.wave;
      if (kl) kl.textContent = g.survival.kills;
    } else if (svHud) {
      svHud.classList.add('hidden');
    }
  };

  UI.tick = function (dt) { };

  /* ---------------- boot ---------------- */
  window.addEventListener('DOMContentLoaded', function () {
    if (!SD.game) SD.Game.create();
    UI.init();
    UI.show('menu');
    UI.drawSkinPreviews(0);
  });
})();
