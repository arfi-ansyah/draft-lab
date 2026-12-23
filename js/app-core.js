// app-core.js — state, persistence, router, header/footer/modal shell, event delegation.
(function () {
  'use strict';
  const NS = window.MLBBDraft;
  NS.init({
    heroes: window.MLBB_HEROES,
    pairs: window.MLBB_COUNTERS.pairs,
    meta: window.MLBB_HERO_META,
    hub: window.MLBB_HUB || null,
    mlbbggTier: window.MLBBGG_TIER || null,
    tagLabels: window.MLBB_TAG_LABELS,
    totalVotes: window.MLBB_COUNTERS.totalVotes,
    source: window.MLBB_COUNTERS.source,
    fetchedAt: window.MLBB_COUNTERS.fetchedAt,
  });

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  }
  const App = window.MLBApp = {
    state: {
      view: 'draft',
      uiMode: 'serious', // 'simple' | 'serious'
      draft: { ally: [null, null, null, null, null], enemy: [null, null, null, null, null] },
      active: null,
      lockAllies: true,
      pool: { search: '', role: 'all', lane: 'all', filterMode: 'role' },
      counterHero: 'ling',
      counterPool: { search: '', role: 'all', lane: 'all', filterMode: 'role' },
      proposalTab: 0,
      expandedRec: null,
      centerTab: 0,
      modal: null,
    },
    actions: {},
    _teamCache: null, _teamKey: '', _slotCache: null, _slotKey: '', _toastTimer: null,
  };

  // ---------- persistence ----------
  const STORAGE_KEY = 'draftlab-mlbb-v1';
  App.save = function () {
    try {
      const s = App.state;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ draft: s.draft, lockAllies: s.lockAllies, counterHero: s.counterHero }));
    } catch (e) { /* storage blocked */ }
  };
  App.load = function () {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      const s = App.state;
      const valid = (slug) => typeof slug === 'string' && !!NS.hero(slug);
      for (const team of ['ally', 'enemy']) {
        const arr = data && data.draft && Array.isArray(data.draft[team]) ? data.draft[team] : [];
        s.draft[team] = [0, 1, 2, 3, 4].map((i) => (valid(arr[i]) ? arr[i] : null));
      }
      // remove duplicates across teams/slots
      const seen = new Set();
      for (const team of ['ally', 'enemy']) for (let i = 0; i < 5; i++) {
        const sl = s.draft[team][i];
        if (sl && seen.has(sl)) s.draft[team][i] = null; else if (sl) seen.add(sl);
      }
      if (typeof data.lockAllies === 'boolean') s.lockAllies = data.lockAllies;
      if (valid(data.counterHero)) s.counterHero = data.counterHero;
    } catch (e) { /* ignore corrupt state */ }
  };

  // ---------- helpers ----------
  App.esc = esc;
  App.icon = function (name, cls) {
    const paths = {
      search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
      close: '<path d="M6 6l12 12M18 6 6 18"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/><circle cx="15" cy="9" r="1"/><circle cx="9" cy="15" r="1"/>',
      copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
      reset: '<path d="M4 12a8 8 0 1 0 2.3-5.6"/><path d="M4 4v5h5"/>',
      arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
      shield: '<path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6l-7-3Z"/>',
      sword: '<path d="M14 4h6v6l-9 9-3-3 9-9-3-3ZM5 19l2 2"/>',
      users: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 2.5-5 6-5s6 2 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 15c2.8.2 5 2 5 5"/>',
      target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
      check: '<path d="m5 12 4.5 4.5L19 7"/>',
      book: '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 1 2-2h14"/>',
      bolt: '<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/>',
      up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
      down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
      swap: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
      star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z"/>',
      trend: '<path d="M4 18 10 12l4 4 6-8"/><path d="M15 8h5v5"/>',
      grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
      chevs: '<path d="m9 6-6 6 6 6"/><path d="m15 6 6 6-6 6"/>',
      spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8"/>',
    };
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || '') + '</svg>';
  };
  // Tier badge: prefer mlbb.gg meta tierlist (requested source), keep MLBBHub stats in tooltip.
  App.tierBadge = function (hero, cls) {
    return ''; // tier disembunyikan dari tampilan; data tier tetap dipakai AI
    const hub = hero && hero.hub;
    const gg = hero && hero.mlbbggTier;
    const tier = gg || (hub && hub.tier);
    if (!tier) return '';
    const t = String(tier).toLowerCase();
    const parts = ['Tier ' + tier + (gg ? ' (mlbb.gg, Mythic)' : ' (MLBBHub)')];
    if (hub) {
      if (hub.wr != null) parts.push('WR ' + hub.wr.toFixed(2) + '%');
      if (hub.pr != null) parts.push('Pick ' + hub.pr.toFixed(2) + '%');
      if (hub.br != null) parts.push('Ban ' + hub.br.toFixed(2) + '%');
    }
    const tip = parts.join(' | ');
    return '<span class="tier-badge t-' + esc(t) + (cls ? ' ' + cls : '') + '" title="' + esc(tip) + '">' + esc(tier) + '</span>';
  };
  // Patch change badge (buff / nerf / adjust / feature) from MLBBHub patch notes.
  App.patchBadge = function (hero, withLabel, cls) {
    const p = hero && hero.hub && hero.hub.patch;
    if (!p) return '';
    const k = p.k || 'adjust';
    const ic = k === 'buff' ? 'up' : k === 'nerf' ? 'down' : k === 'adjust' ? 'swap' : 'star';
    const label = p.label || (k === 'buff' ? 'Buff' : k === 'nerf' ? 'Nerf' : k === 'feature' ? 'Hero Feature' : 'Penyesuaian');
    const tip = 'Patch ' + (App.hubVer() || '') + ' — ' + label + (p.sum ? ': ' + p.sum : '');
    return '<span class="patch-badge pb-' + esc(k) + (withLabel ? ' with-label' : '') + (cls ? ' ' + cls : '') + '" title="' + esc(tip) + '">' +
      App.icon(ic) + (withLabel ? '<b>' + esc(label) + '</b>' : '') + '</span>';
  };
  App.hubVer = function () { return (NS.data && NS.data.hubMeta && NS.data.hubMeta.patchVersion) || ''; };
  App.portrait = function (hero, cls) {
    const initial = (hero.name || '?').trim().charAt(0).toUpperCase();
    return '<span class="portrait ' + (cls || '') + '"><span class="portrait-fallback">' + esc(initial) + '</span>' +
      '<img src="' + esc(hero.img) + '" alt="' + esc(hero.name) + '" loading="lazy" decoding="async" onerror="this.classList.add(\'img-broken\')"></span>';
  };
  App.roleChips = function (hero, max) {
    return (hero.roles || []).slice(0, max || 2).map((r) => '<span class="chip chip-role role-' + esc(r.toLowerCase()) + '">' + esc(r) + '</span>').join('');
  };
  App.laneChips = function (hero, activeLanes) {
    return (hero.lanes || []).map((l, i) => '<span class="chip chip-lane' + (i === 0 ? ' is-main' : '') + (activeLanes && activeLanes[l] ? ' is-active' : '') + '">' + esc(NS.LANES[l].short) + '</span>').join('');
  };
  App.tagChips = function (hero, max) {
    return (hero.tags || []).slice(0, max || 6).map((t) => '<span class="chip chip-tag">' + esc(NS.data.tagLabels[t] || t) + '</span>').join('');
  };
  App.edgeClass = function (e) {
    if (e > 0.12) return 'pos';
    if (e < -0.12) return 'neg';
    return 'neu';
  };
  App.pct = function (x) { return (x > 0 ? '+' : '') + Math.round(x * 100) + '%'; };

  App.getActive = function () {
    const s = App.state;
    let a = s.active;
    const valid = a && (a.team === 'ally' || a.team === 'enemy') && Number.isInteger(a.idx) && a.idx >= 0 && a.idx < 5;
    if (!valid) a = null;
    if (!a) {
      for (let i = 0; i < 5; i++) if (!s.draft.ally[i]) { a = { team: 'ally', idx: i }; break; }
      if (!a) for (let i = 0; i < 5; i++) if (!s.draft.enemy[i]) { a = { team: 'enemy', idx: i }; break; }
    }
    if (!a) return null;
    return { team: a.team, idx: a.idx, lane: NS.LANE_ORDER[a.idx] };
  };

  App.ensureTeamData = function () {
    const s = App.state;
    const enemy = s.draft.enemy.filter(Boolean);
    const key = JSON.stringify([enemy, s.draft.ally, s.lockAllies]);
    if (!App._teamCache || App._teamKey !== key) {
      App._teamKey = key;
      App._teamCache = {
        enemySlugs: enemy,
        enemyProfile: enemy.length ? NS.teamProfile(enemy) : null,
        result: enemy.length ? NS.recommendTeams(enemy, s.draft.ally, { lockAllies: s.lockAllies }) : null,
        evalResult: enemy.length ? NS.evaluateTeam(s.draft.ally, enemy) : null,
      };
      if (!specIndexValid(App._teamCache)) s.proposalTab = 0;
    }
    return App._teamCache;
  };
  function specIndexValid(cache) {
    const n = cache.result ? cache.result.proposals.length : 0;
    return App.state.proposalTab < n;
  }

  App.ensureSlotRecs = function () {
    const s = App.state;
    const act = App.getActive();
    const enemy = s.draft.enemy.filter(Boolean);
    const key = act && act.team === 'ally' ? JSON.stringify([act.idx, s.draft.ally, enemy]) : 'none';
    if (!App._slotCache || App._slotKey !== key) {
      App._slotKey = key;
      App._slotCache = act && act.team === 'ally' ? NS.recommendForSlot(act.lane, s.draft.ally, enemy) : null;
    }
    return App._slotCache;
  };

  // ---------- draft mutations ----------
  App.advanceFrom = function (team, idx) {
    const s = App.state;
    for (let k = 1; k <= 5; k++) {
      const j = (idx + k) % 5;
      if (!s.draft[team][j]) { s.active = { team, idx: j }; if (App.syncPoolToActive) App.syncPoolToActive(); return; }
    }
    const other = team === 'ally' ? 'enemy' : 'ally';
    for (let j = 0; j < 5; j++) if (!s.draft[other][j]) { s.active = { team: other, idx: j }; if (App.syncPoolToActive) App.syncPoolToActive(); return; }
    s.active = { team, idx };
    if (App.syncPoolToActive) App.syncPoolToActive();
  };
  App.assignHero = function (slug, team, idx) {
    const s = App.state;
    if (!NS.hero(slug)) return;
    for (const tm of ['ally', 'enemy']) for (let i = 0; i < 5; i++) if (s.draft[tm][i] === slug) s.draft[tm][i] = null;
    s.draft[team][idx] = slug;
    App.advanceFrom(team, idx);
    App.save();
    App.toast(NS.hero(slug).name + ' masuk ke ' + (team === 'ally' ? 'Aliansi' : 'Musuh') + ' (' + NS.LANES[NS.LANE_ORDER[idx]].name + ')', 'ok');
  };
  App.placeIntoTeam = function (team, slug, preferActive) {
    const s = App.state;
    const h = NS.hero(slug);
    if (!h) return false;
    if (s.draft[team].includes(slug)) return true;
    const act = App.getActive();
    let slot = -1;
    if (preferActive && act && act.team === team && !s.draft[team][act.idx]) slot = act.idx;
    if (slot < 0) {
      let best = 0;
      for (let i = 0; i < 5; i++) {
        if (s.draft[team][i]) continue;
        const f = NS.laneFit(h, NS.LANE_ORDER[i]);
        if (f > best) { best = f; slot = i; }
      }
    }
    if (slot < 0) return false;
    for (const tm of ['ally', 'enemy']) for (let i = 0; i < 5; i++) if (s.draft[tm][i] === slug) s.draft[tm][i] = null;
    s.draft[team][slot] = slug;
    App.advanceFrom(team, slot);
    App.save();
    App.toast(h.name + ' masuk ke ' + (team === 'ally' ? 'Aliansi' : 'Musuh') + ' (' + NS.LANES[NS.LANE_ORDER[slot]].name + ')', 'ok');
    return true;
  };
  App.clearSlot = function (team, idx) {
    const s = App.state;
    s.draft[team][idx] = null;
    s.active = { team, idx };
    App.save();
  };

  // ---------- toast ----------
  App.toast = function (msg, kind) {
    let el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.appendChild(el); }
    el.className = 'toast show ' + (kind || '');
    el.innerHTML = App.icon(kind === 'warn' ? 'info' : 'check') + '<span>' + esc(msg) + '</span>';
    clearTimeout(App._toastTimer);
    App._toastTimer = setTimeout(() => { el.classList.remove('show'); }, 2600);
  };

  // ---------- modal ----------
  App.openModal = function (modal) { App.state.modal = modal; App.render(); };
  App.closeModal = function () { App.state.modal = null; App.render(); };
  App.renderModal = function () {
    const m = App.state.modal;
    if (!m) return '';
    let body = '';
    if (m.type === 'hero') body = App.renderHeroAnalysis(m.slug, { modal: true });
    else if (m.type === 'matchup') body = App.renderMatchupDetail(m.a, m.b);
    return '<div class="modal-backdrop" data-modal-backdrop="1"><div class="modal" role="dialog" aria-modal="true" data-stop="1">' +
      '<button class="modal-close" data-act="close-modal" aria-label="Tutup">' + App.icon('close') + '</button>' + body + '</div></div>';
  };

  // ---------- shell ----------
  App.renderHeader = function () {
    const s = App.state;
    const nav = [
      ['draft', '#/draft', 'Draft Room', 'sword'],
      ['counter', '#/counter', 'Counter Hero', 'target'],
      ['guide', '#/guide', 'Panduan', 'book'],
    ];
    const ui = s.uiMode === 'simple' ? 'simple' : 'serious';
    const modeToggle = '<div class="ui-mode-switch" role="tablist" aria-label="Mode tampilan">' +
      '<button class="ui-mode-btn' + (ui === 'simple' ? ' active' : '') + '" data-act="ui-mode" data-mode="simple" title="Mode Simpel">Simpel</button>' +
      '<button class="ui-mode-btn' + (ui === 'serious' ? ' active' : '') + '" data-act="ui-mode" data-mode="serious" title="Mode Serius">Serius</button>' +
    '</div>';
    return '<header class="topbar"><div class="topbar-inner">' +
      '<a class="brand" href="#/draft" aria-label="DraftLab MLBB">' +
      '<span class="brand-mark">' + App.icon('bolt') + '</span>' +
      '<span class="brand-text"><span class="brand-name">DRAFT<span>LAB</span></span><span class="brand-sub">MLBB Counter Draft &amp; Analisis 5v5</span></span></a>' +
      '<nav class="nav" aria-label="Navigasi">' + nav.map(([id, href, label, ic]) =>
        '<a class="nav-link' + (s.view === id ? ' active' : '') + '" href="' + href + '"' + (s.view === id ? ' aria-current="page"' : '') + '>' + App.icon(ic) + '<span>' + label + '</span></a>').join('') + modeToggle + '</nav>' +
      '<div class="topbar-meta" title="Status sistem: data lokal aktif · Sumber: MoleBuild (vote komunitas) + MLBBHub (tier list, statistik counter, patch notes)">' +
        '<span class="dot"></span>' +
        '<span class="tm-online">Online</span><span class="tm-sep tm-sep-online">·</span>' +
        '<span class="tm-heroes">' + NS.data.heroes.length + ' hero</span><span class="tm-sep tm-sep-heroes">·</span>' +
        '<span class="tm-votes">' + NS.data.totalVotes.toLocaleString('id-ID') + ' vote</span><span class="tm-sep tm-sep-votes">·</span>' +
        '<span class="tm-patch">Patch ' + esc(App.hubVer() || '-') + '</span>' +
      '</div>' +
      '</div></header>';
  };
  App.renderFooter = function () {
    const hubMeta = (NS.data && NS.data.hubMeta) || {};
    const hubDate = hubMeta.fetchedAt || NS.data.fetchedAt;
    return '<footer class="footer"><div class="footer-inner">' +
      '<p><strong>DraftLab MLBB</strong> — proyek fan independen. Tidak berafiliasi dengan Moonton, Mobile Legends: Bang Bang, MoleBuild, maupun MLBBHub.</p>' +
      '<p class="foot-dim">Identitas hero &amp; vote counter komunitas: API publik MoleBuild (' + esc(NS.data.fetchedAt) + '). Tier list, statistik counter, sinergi &amp; patch notes: MLBBHub (' + esc(hubMeta.rank || 'Mythic') + ', ' + esc(hubMeta.period || '7 hari') + ', patch ' + esc(hubMeta.patchVersion || '-') + ', snapshot ' + esc(hubDate) + '). Analisis peran, tag kit, strategi, dan skor tim dihitung lokal di browser — bukan data resmi pro scene.</p>' +
      '</div></footer>';
  };

  // ---------- router & render ----------
  App.parseHash = function () {
    const h = (location.hash || '').replace(/^#\/?/, '').split('?')[0].toLowerCase();
    if (h === 'counter' || h === 'guide') return h;
    return 'draft';
  };
  App.render = function () {
    const s = App.state;
    const ae = document.activeElement;
    const focusId = ae && ae.id ? ae.id : null;
    let sel = null;
    if (focusId && typeof ae.selectionStart === 'number') { try { sel = [ae.selectionStart, ae.selectionEnd]; } catch (e) { sel = null; } }
    const prevCenter = s.view === 'draft' && App.captureCenterScroll ? App.captureCenterScroll() : null;
    let main = '';
    if (s.view === 'counter') main = App.renderCounter();
    else if (s.view === 'guide') main = App.renderGuide();
    else main = App.renderDraft();
    document.getElementById('app').innerHTML = App.renderHeader() + '<main class="main">' + main + '</main>' + App.renderFooter();
    const mr = document.getElementById('modal-root');
    mr.innerHTML = App.renderModal();
    document.body.classList.toggle('modal-open', !!s.modal);
    document.body.classList.toggle('view-draft', s.view === 'draft');
    document.body.classList.toggle('ui-simple', s.uiMode === 'simple');
    document.body.classList.toggle('ui-serious', s.uiMode !== 'simple');
    if (s.view === 'draft' && App.restoreCenterScroll) App.restoreCenterScroll(prevCenter);
    if (focusId) {
      const el = document.getElementById(focusId);
      if (el) {
        el.focus({ preventScroll: true });
        if (sel && typeof el.setSelectionRange === 'function') { try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* noop */ } }
      }
    }
  };

  // ---------- shared actions ----------
  App.actions['open-hero'] = function (el) { App.openModal({ type: 'hero', slug: el.getAttribute('data-slug') }); };
  App.actions['close-modal'] = function () { App.closeModal(); };
  App.actions['ui-mode'] = function (el) { App.state.uiMode = el.getAttribute('data-mode') === 'simple' ? 'simple' : 'serious'; App.render(); };
  App.actions['open-matchup'] = function (el) { App.openModal({ type: 'matchup', a: el.getAttribute('data-a'), b: el.getAttribute('data-b') }); };
  App.actions['pick'] = function (el) {
    const s = App.state;
    const slug = el.getAttribute('data-slug');
    const act = App.getActive();
    if (!act) { App.openModal({ type: 'hero', slug }); return; }
    App.assignHero(slug, act.team, act.idx);
    App.render();
  };
  App.syncPoolToActive = function () {
    const act = App.getActive();
    if (!act) return;
    // Samakan perilaku ally/musuh: pilihan hero menyesuaikan lane slot yang diklik.
    App.state.pool.lane = 'all'; // lane hanya mengurutkan, tidak menyaring
    App.state.pool.role = 'all';
  };
  App.actions['slot'] = function (el) {
    const s = App.state;
    s.active = { team: el.getAttribute('data-team'), idx: Number(el.getAttribute('data-idx')) };
    App.syncPoolToActive();
    App.render();
  };
  App.actions['clear-slot'] = function (el, e) {
    if (e) e.stopPropagation();
    App.clearSlot(el.getAttribute('data-team'), Number(el.getAttribute('data-idx')));
    if (App.syncPoolToActive) App.syncPoolToActive();
    App.render();
  };

  // ---------- boot ----------
  App.boot = function () {
    App.load();
    App.state.view = App.parseHash();
    document.addEventListener('click', function (e) {
      const el = e.target.closest('[data-act]');
      if (!el) {
        if (e.target.matches && e.target.matches('[data-modal-backdrop]')) App.closeModal();
        return;
      }
      const fn = App.actions[el.getAttribute('data-act')];
      if (fn) { e.preventDefault(); fn(el, e); }
    });
    document.addEventListener('input', function (e) {
      const el = e.target.closest('[data-input]');
      if (!el) return;
      const key = el.getAttribute('data-input');
      if (key === 'pool-search') { App.state.pool.search = el.value; App.render(); }
      else if (key === 'counter-search') { App.state.counterPool.search = el.value; App.render(); }
    });
    document.addEventListener('change', function (e) {
      const el = e.target.closest('[data-change]');
      if (!el) return;
      const key = el.getAttribute('data-change');
      if (key === 'lock-allies') App.state.lockAllies = el.checked;
      App.save();
      App.render();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && App.state.modal) { App.closeModal(); return; }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target && e.target.closest ? e.target.closest('[role="button"][data-act]') : null;
      if (!el || el !== e.target) return;
      e.preventDefault();
      el.click();
    });
    document.addEventListener('scroll', function (e) {
      const t = e.target;
      if (t && t.id === 'center-viewport' && App.onCenterScroll) App.onCenterScroll(t);
    }, true);
    let resizeTimer = null;
    window.addEventListener('resize', function () {
      if (App.state.view !== 'draft') return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { if (App.onCenterResize) App.onCenterResize(); }, 80);
    });
    window.addEventListener('hashchange', function () {
      App.state.view = App.parseHash();
      App.state.modal = null;
      App.state.centerTab = 0;
      App.render();
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
    App.render();
  };
  document.addEventListener('DOMContentLoaded', App.boot);
})();