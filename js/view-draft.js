// view-draft.js — Draft Room ringkas: desktop 3 kolom (Aliansi | Hero + Counter + Analisis | Musuh),
// mobile/tablet: strip tim di atas & bawah + slide tengah geser kiri-kanan (Hero | Counter | Analisis).
(function () {
  'use strict';
  const App = window.MLBApp;
  const NS = window.MLBBDraft;
  const esc = App.esc;

  App.renderDraft = function () {
    const tab = App.state.centerTab || 0;
    const tabs = [
      ['grid', 'Hero', 'Hero Selection'],
      ['bolt', 'Counter', 'AI Counter Recommendation'],
      ['users', 'Analisis', 'Analisis Komposisi & Tim Counter'],
    ];
    return '<div class="draft-workspace v4">' +
      '<aside class="draft-col draft-col-ally" aria-label="Tim aliansi">' + App.renderTeamPanel('ally') + '</aside>' +
      '<div class="draft-col draft-col-hero">' +
        '<div class="center-tabs" role="tablist" aria-label="Bagian draft">' +
          tabs.map(([ic, label, title], i) => '<button class="center-tab' + (i === tab ? ' active' : '') + '" role="tab" aria-selected="' + (i === tab) + '" data-act="center-tab" data-tab="' + i + '" title="' + title + '">' + App.icon(ic) + '<span>' + label + '</span></button>').join('') +
          // '<span class="center-hint">' + App.icon('chevs') + 'geser</span>' +
        '</div>' +
        '<div class="center-viewport" id="center-viewport">' +
          '<div class="center-slide center-slide-pool" data-slide="0">' + App.renderPool() + '</div>' +
          '<div class="center-slide center-slide-counter" data-slide="1">' + App.renderAiPanel() + '</div>' +
          '<div class="center-slide center-slide-analysis" data-slide="2"><div class="center-analysis">' + App.renderTeamAnalysis() + '</div></div>' +
        '</div>' +
      '</div>' +
      '<aside class="draft-col draft-col-enemy" aria-label="Tim musuh">' + App.renderTeamPanel('enemy') + '</aside>' +
    '</div>';
  };

  // ---------- panel tim (kiri: aliansi, kanan: musuh) ----------
  App.renderTeamPanel = function (team) {
    const s = App.state;
    const act = App.getActive();
    const isAlly = team === 'ally';
    const rows = NS.LANE_ORDER.map((lane, i) => App.renderTeamSlot(team, i, act)).join('');
    const filled = s.draft[team].filter(Boolean).length;
    const roles = NS.roleSummary(s.draft[team]);
    const dmg = roles.dmg;
    const phys = dmg.phys || 0, mag = dmg.mag || 0;
    const total = phys + mag || 1;
    const physPct = Math.round(100 * phys / total);
    const chips = roles.items.map((it) =>
      '<span class="role-chip role-' + it.role.toLowerCase() + (it.count ? '' : ' is-zero') + '" title="' + it.role + ': ' + it.count + ' hero">' + it.role + '<b>' + it.count + '</b></span>').join('');
    const flags = roles.flags.map((f) =>
      '<span class="comp-flag' + (f.on ? ' on' : ' off') + '">' + App.icon(f.on ? 'check' : 'close') + f.label + '</span>').join('');
    const dmgBar = filled
      ? '<div class="tp-dmg" title="Fisik ' + physPct + '% · Magic ' + (100 - physPct) + '%"><i class="tp-dmg-phys" style="width:' + physPct + '%"></i><i class="tp-dmg-mag" style="width:' + (100 - physPct) + '%"></i></div>' +
        '<div class="tp-dmg-legend"><span>Fisik ' + physPct + '%</span><span>Magic ' + (100 - physPct) + '%</span></div>'
      : '<div class="tp-dmg is-empty"><i class="tp-dmg-phys"></i><i class="tp-dmg-mag"></i></div>' +
        '<div class="tp-dmg-legend"><span>Fisik —</span><span>Magic —</span></div>';
    const actions = isAlly
      ? '<button class="panel-act' + (s.lockAllies ? ' is-on' : '') + '" data-act="toggle-lock" aria-pressed="' + (s.lockAllies ? 'true' : 'false') + '" title="Kunci hero aliansi saat optimizer menyusun sisa slot" aria-label="Kunci hero aliansi">' + App.icon('shield') + '</button>' +
        '<button class="panel-act" data-act="copy-summary" title="Salin ringkasan draft &amp; analisis" aria-label="Salin ringkasan draft">' + App.icon('copy') + '</button>' +
        '<button class="panel-act" data-act="reset-draft" title="Kosongkan draft" aria-label="Reset draft">' + App.icon('reset') + '</button>'
      : '<button class="panel-act" data-act="random-enemy" title="Isi slot musuh kosong dengan hero acak" aria-label="Acak hero musuh">' + App.icon('dice') + '</button>';
    return '<section class="panel team-panel ' + (isAlly ? 'is-ally' : 'is-enemy') + '">' +
      '<div class="tp-head">' +
        '<div class="tp-title"><h2>' + (isAlly ? 'ALIANSI' : 'MUSUH') + '</h2><span class="tp-count" title="Slot terisi">' + filled + '/5</span></div>' +
        '<div class="tp-actions">' + actions + '</div>' +
      '</div>' +
      '<div class="tp-slots">' + rows + '</div>' +
      '<div class="tp-comp">' +
        '<div class="role-chips">' + chips + '</div>' +
        dmgBar +
        (filled ? '<div class="comp-flags">' + flags + '</div>' : '') +
      '</div>' +
      '</section>';
  };

  App.renderTeamSlot = function (team, idx, act) {
    const s = App.state;
    const lane = NS.LANES[NS.LANE_ORDER[idx]];
    const slug = s.draft[team][idx];
    const active = act && act.team === team && act.idx === idx;
    if (!slug) {
      return '<button class="tslot empty' + (active ? ' active' : '') + '" data-act="slot" data-team="' + team + '" data-idx="' + idx + '" aria-label="Pilih hero untuk ' + lane.name + ' (' + (team === 'ally' ? 'aliansi' : 'musuh') + ')">' +
        '<span class="tslot-lane">' + lane.short + '</span>' +
        '<span class="tslot-ph empty-ph">' + App.icon('plus') + '</span>' +
        '<span class="tslot-main"><b>Pilih Hero</b><span>' + lane.name + '</span></span>' +
        '</button>';
    }
    const h = NS.hero(slug);
    let edgeHtml = '';
    if (team === 'ally') {
      const enemy = s.draft.enemy.filter(Boolean);
      if (enemy.length) {
        const ve = NS.vsEnemy(h, enemy, NS.threatWeights(enemy));
        edgeHtml = '<b class="ts-edge-inline ' + App.edgeClass(ve.edge) + '" title="Rata-rata edge vs komposisi musuh">' + App.pct(ve.edge) + '</b>';
      }
    }
    return '<div class="tslot filled' + (active ? ' active' : '') + '" data-act="slot" data-team="' + team + '" data-idx="' + idx + '" role="button" tabindex="0" aria-label="' + esc(h.name) + ' di ' + lane.name + ' — klik untuk ' + (active ? 'tetap aktif' : 'mengaktifkan slot') + '">' +
      '<span class="tslot-lane">' + lane.short + '</span>' +
      App.portrait(h, 'tslot-ph') +
      '<span class="tslot-main"><b>' + App.tierBadge(h, 'in-rec') + '<span class="ts-name">' + esc(h.name) + '</span></b>' +
        '<span class="ts-sub"><span class="ts-role" title="' + esc(h.roles.join(' / ')) + '">' + esc(h.roles[0] || '-') + '</span>' +
          '<span class="ts-dmg">' + esc(NS.DMG_LABELS[h.dmg] || h.dmg) + '</span>' + edgeHtml + '</span></span>' +
      '<button class="slot-x" data-act="clear-slot" data-team="' + team + '" data-idx="' + idx + '" aria-label="Hapus ' + esc(h.name) + '">' + App.icon('close') + '</button>' +
      '</div>';
  };

  // ---------- hero pool (panel tengah) ----------
  App.poolHeroes = function () {
    const s = App.state;
    const act = App.getActive();
    const q = s.pool.search.trim().toLowerCase();
    const role = s.pool.role, lane = s.pool.lane;
    const recMode = !!(act && act.team === 'ally');
    const recs = recMode ? App.ensureSlotRecs() : null;
    const recMap = new Map();
    if (recs) recs.forEach((r, i) => recMap.set(r.hero.slug, { rec: r, rank: i + 1 }));
    let list = NS.allHeroes().filter((h) => {
      if (q && !h.name.toLowerCase().includes(q)) return false;
      if (role !== 'all' && !h.roles.some((r) => r.toLowerCase() === role.toLowerCase())) return false;
      if (lane !== 'all' && !h.lanes.includes(lane)) return false;
      return true;
    });
    if (recMode) {
      if (q) {
        list.sort((a, b) => {
          const ra = recMap.has(a.slug) ? recMap.get(a.slug).rank : 1e9;
          const rb = recMap.has(b.slug) ? recMap.get(b.slug).rank : 1e9;
          return ra - rb || a.name.localeCompare(b.name);
        });
      } else {
        const viable = list.filter((h) => recMap.has(h.slug)).sort((a, b) => recMap.get(a.slug).rank - recMap.get(b.slug).rank);
        const off = list.filter((h) => !recMap.has(h.slug)).sort((a, b) => a.name.localeCompare(b.name));
        list = viable.concat(off);
      }
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    if (act) {
      const T = { SS: 0, S: 1, A: 2, B: 3, C: 4, D: 5 };
      const tv = (h) => (h.hub && h.hub.tier in T ? T[h.hub.tier] : 6);
      if (!recMode && !q) list.sort((a, b) => tv(a) - tv(b) || a.name.localeCompare(b.name));
      const fit = (h) => (h.lanes[0] === act.lane ? 0 : h.lanes.includes(act.lane) ? 1 : 2);
      list.sort((a, b) => fit(a) - fit(b)); // stabil: urutan rekomendasi/meta tetap
    }
    return { list, recMap, recMode, act, total: NS.allHeroes().length, recCount: recMap.size };
  };

        function heroCard(h, recInfo, recMode, simple) {
    const s = App.state;
    const r = recInfo && recInfo.rec;
    const off = recMode && !r;
    const usedTeam = s.draft.ally.includes(h.slug) ? 'ally' : s.draft.enemy.includes(h.slug) ? 'enemy' : null;
    const tip = h.name + ' - ' + h.roles.join(' / ') + ' - ' + h.lanes.map((l) => NS.LANES[l].short).join('/') +
      (r && r.reasons && r.reasons[0] ? ' - ' + r.reasons[0] : '') + (off ? ' - di luar lane utama' : '');
    return '<div class="hero-card' + (recMode ? ' rec' : '') + (off ? ' offlane' : '') + (usedTeam ? ' is-used used-' + usedTeam : '') + (simple ? ' is-simple' : '') + '" data-act="pick" data-slug="' + h.slug + '" role="button" tabindex="0" title="' + esc(tip) + '">' +
      '<div class="hc-ph">' + App.portrait(h) +
        (simple ? '' :
          '<div class="hc-top">' + App.tierBadge(h, 'hc-tier') + '<span class="hc-role">' + esc(h.roles[0] || '') + '</span>' + App.patchBadge(h, false, 'hc-patch') + '</div>' +
          (r ? '<span class="hc-score">' + r.score + '</span>' : '') +
          (r && recInfo.rank <= 3 ? '<span class="hc-rank">#' + recInfo.rank + '</span>' : '') +
          (off && !usedTeam ? '<span class="hc-rank off">OFF</span>' : '')
        ) +
        (usedTeam && !simple ? '<span class="hc-used ' + usedTeam + '">' + (usedTeam === 'ally' ? 'ALIANSI' : 'MUSUH') + '</span>' : '') +
        '<button class="hc-info" data-act="open-hero" data-slug="' + h.slug + '" aria-label="Detail ' + esc(h.name) + '">' + App.icon('info') + '</button>' +
        '<div class="hc-body"><span class="hc-name">' + esc(h.name) + '</span></div>' +
      '</div>' +
      (simple ? '' : '<div class="hc-note"><b>' + esc(h.roles.join(' / ')) + '</b><span>' + h.lanes.map((l) => NS.LANES[l].short).join(' · ') + '</span>' +
        (r && r.reasons && r.reasons[0] ? '<p>' + esc(r.reasons[0]) + '</p>' : '') + '</div>') +
      '</div>';
  }

  // Detail hero yang sedang menempati slot aktif.
  App.renderSelectedHero = function (act) {
    if (!act) return '';
    const s = App.state;
    const lane = NS.LANES[act.lane];
    const teamLabel = act.team === 'ally' ? 'Aliansi' : 'Musuh';
    const slug = s.draft[act.team][act.idx];
    if (!slug) return '';
    const h = NS.hero(slug);
    const hub = h.hub || {};
    const stats = [];
    if (hub.wr != null) stats.push('<span><b>' + hub.wr.toFixed(1) + '%</b>WR</span>');
    if (hub.pr != null) stats.push('<span><b>' + hub.pr.toFixed(1) + '%</b>Pick</span>');
    if (hub.br != null) stats.push('<span><b>' + hub.br.toFixed(1) + '%</b>Ban</span>');
    return '<div class="sel-hero' + (act.team === 'enemy' ? ' is-enemy' : '') + '">' +
      App.portrait(h, 'sel-ph') +
      '<div class="sel-main">' +
        '<div class="sel-top"><b>' + App.tierBadge(h, 'in-rec') + esc(h.name) + '</b>' +
          '<span class="sel-lane">' + lane.short + ' · ' + teamLabel + '</span></div>' +
        '<span class="sel-meta">' + esc(h.roles.join(' / ')) + ' · ' + esc(h.lanes.map((l) => NS.LANES[l].short).join('/')) + ' · ' + esc(NS.DMG_LABELS[h.dmg] || h.dmg) + '</span>' +
      '</div>' +
      (stats.length ? '<div class="sel-stats">' + stats.join('') + '</div>' : '') +
      '<div class="sel-actions"><button class="mini-btn" data-act="open-hero" data-slug="' + h.slug + '" aria-label="Analisis lengkap ' + esc(h.name) + '" title="Analisis lengkap ' + esc(h.name) + '">' + App.icon('info') + '</button></div>' +
      '</div>';
  };

  App.renderPool = function () {
    const s = App.state;
    const { list, recMap, recMode, act, total } = App.poolHeroes();
    const q = s.pool.search.trim();
    const mode = s.pool.filterMode === 'lane' ? 'lane' : 'role';
    const roleOpts = [
      ['all', 'Semua', 'grid'],
      ['Tank', 'Tank', 'shield'],
      ['Fighter', 'Fighter', 'sword'],
      ['Assassin', 'Assassin', 'bolt'],
      ['Mage', 'Mage', 'spark'],
      ['Marksman', 'Marksman', 'target'],
      ['Support', 'Support', 'users'],
    ];
    const laneOpts = [['all', 'Semua', 'ALL']].concat(NS.LANE_ORDER.map((l) => [l, NS.LANES[l].name, NS.LANES[l].short]));
    const activeCount = (q ? 1 : 0) + (s.pool.role !== 'all' ? 1 : 0) + (s.pool.lane !== 'all' ? 1 : 0);
    const filtered = activeCount > 0;
    const enemyPick = !!(act && act.team === 'enemy');
    const simple = App.state.uiMode === 'simple';
    let cards = '';
    if (!list.length) {
      cards = '<div class="pool-empty">Tidak ada hero yang cocok dengan filter ini.</div>';
    } else {
      const grid = (arr) => '<div class="pool-grid' + (simple ? ' is-simple' : '') + '">' + arr.map((h) => heroCard(h, recMap.get(h.slug), recMode, simple)).join('') + '</div>';
      const main = act ? list.filter((h) => h.lanes.includes(act.lane)) : [];
      const rest = act ? list.filter((h) => !h.lanes.includes(act.lane)) : list;
      const head = (t, n) => '<div class="pool-role-head"><span class="pool-role-name">' + esc(t) + '</span><span class="pool-role-count">' + n + '</span></div>';
      cards = (main.length ? head('Cocok untuk ' + NS.LANES[act.lane].name, main.length) + grid(main) : '') +
        (rest.length ? (main.length ? head('Hero lainnya', rest.length) : '') + grid(rest) : '');
    }

    const modeSwitch = '<div class="filter-mode-switch" role="tablist" aria-label="Mode filter">' +
      '<button class="mode-btn' + (mode === 'role' ? ' active' : '') + (s.pool.role !== 'all' ? ' has-filter' : '') + '" data-act="pool-mode" data-mode="role" role="tab" aria-selected="' + (mode === 'role') + '">' + App.icon('users') + '<span>Role</span></button>' +
      '<button class="mode-btn' + (mode === 'lane' ? ' active' : '') + (s.pool.lane !== 'all' ? ' has-filter' : '') + '" data-act="pool-mode" data-mode="lane" role="tab" aria-selected="' + (mode === 'lane') + '">' + App.icon('grid') + '<span>Lane</span></button>' +
    '</div>';

    const roleChips = '<div class="filter-chip-row" aria-label="Filter role">' + roleOpts.map(([val, label, icon]) =>
      '<button class="fchip' + (s.pool.role === val ? ' active' : '') + '" data-act="pool-role" data-role="' + esc(val) + '" aria-pressed="' + (s.pool.role === val) + '" title="' + esc(label) + '">' + App.icon(icon) + '<span>' + esc(label) + '</span></button>'
    ).join('') + '</div>';

    const laneChips = '<div class="filter-chip-row" aria-label="Filter lane">' + laneOpts.map(([val, label, short]) =>
      '<button class="fchip fchip-lane' + (s.pool.lane === val ? ' active' : '') + '" data-act="pool-lane" data-lane="' + esc(val) + '" aria-pressed="' + (s.pool.lane === val) + '" title="' + esc(label) + '"><span class="fchip-lane-code">' + esc(short) + '</span><span class="fchip-label">' + esc(label) + '</span></button>'
    ).join('') + '</div>';

    return '<section class="panel pool-panel">' +
      '<div class="pool-filters pool-toolbar">' +
        '<label class="inp-wrap' + (q ? ' is-active' : '') + '">' + App.icon('search') + '<input id="pool-search" type="search" placeholder="Cari hero..." autocomplete="off" data-input="pool-search" value="' + esc(s.pool.search) + '" aria-label="Cari hero"></label>' +
        modeSwitch +
      '</div>' +
      '<div class="pool-filter-chips">' + (mode === 'role' ? roleChips : laneChips) + '</div>' +
      '<div class="pool-meta">' +
        '<span class="pool-result-count" id="pool-count">Menampilkan <b>' + list.length + '</b>' + (filtered ? ' dari ' + total : '') + ' hero</span>' +
        (filtered ? '<span class="filter-active-count">' + activeCount + ' filter aktif</span><button class="filter-reset" data-act="reset-pool" aria-label="Reset semua filter hero">' + App.icon('reset') + 'Reset</button>' : '') +
        (enemyPick ? '<span class="filter-active-count">Mode pilih musuh ? dikelompokkan per role</span>' : '') +
      '</div>' +
      App.renderSelectedHero(act) +
      cards +
      '</section>';
  };

  // ---------- AI Counter Recommendation (panel tengah) ----------
  // counterFocus null = analisis seluruh komposisi musuh; slug = counter individu hero itu.
  App.counterFocusSlug = function () {
    const s = App.state;
    const enemy = s.draft.enemy.filter(Boolean);
    if (!enemy.length) return null;
    if (s.counterFocus && enemy.includes(s.counterFocus)) return s.counterFocus;
    return null;
  };

  function topSourceLabel(r) {
    const t = r.topInfo;
    if (!t) return 'meta & lane fit';
    if (t.votes) return t.votes + ' vote komunitas' + (t.hubPp ? ' + ' + t.hubPp.toFixed(1) + 'pp WR' : '');
    if (t.hubPp) return 'MLBBHub +' + t.hubPp.toFixed(1) + 'pp WR';
    if (t.hubKind === 'official') return 'counter resmi MLBBHub';
    return 'estimasi peran & kit';
  }

  function aiDetails(r) {
    const p = r.plan || {};
    const sec = (title, icon, items, cls) => items && items.length
      ? '<div class="ai-det' + (cls ? ' ' + cls : '') + '"><h5>' + App.icon(icon) + title + '</h5><ul>' + items.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>'
      : '';
    return '<div class="ai-details">' +
      ((p.skill && p.skill.length) ? '<div class="ai-det"><h5>' + App.icon('bolt') + 'Skill &amp; keunggulan</h5><div class="ai-skill-chips">' + p.skill.map((x) => '<span class="chip chip-tag">' + esc(x) + '</span>').join('') + '</div>' + (p.note ? '<p class="ai-note">' + esc(p.note) + '</p>' : '') + '</div>' : '') +
      sec('Strategi matchup', 'target', p.strategy) +
      (p.teamfight ? '<div class="ai-det"><h5>' + App.icon('users') + 'Teamfight</h5><p>' + esc(p.teamfight) + '</p></div>' : '') +
      (p.timing ? '<div class="ai-det"><h5>' + App.icon('trend') + 'Timing engage &amp; farming</h5><p>' + esc(p.timing) + '</p></div>' : '') +
      sec('Tips gameplay', 'shield', p.tips) +
      sec('Item situasional', 'star', p.items) +
      sec('Hindari', 'info', p.avoid, 'warn') +
      '</div>';
  }

  function aiCard(r, act) {
    const h = r.hero;
    const lvl = r.level;
    const top = r.topEnemy;
    const expanded = App.state.expandedRec === h.slug;
    const why = [];
    for (const x of r.reasons || []) {
      if (why.length >= 2) break;
      if (top && x.indexOf('Counter ' + top.name + ':') === 0) continue;
      if (why.indexOf(x) === -1) why.push(x);
    }
    const strat = r.plan && r.plan.strategy && r.plan.strategy[0];
    const targetLane = act ? act.lane : 'exp';
    return '<article class="ai-card' + (expanded ? ' expanded' : '') + '">' +
      '<div class="ai-top">' +
        '<span class="ai-rank" title="Urutan prioritas">#' + r.rank + '</span>' +
        App.portrait(h, 'ai-ph') +
        '<div class="ai-id"><div class="ai-name">' + App.tierBadge(h, 'in-rec') + '<b>' + esc(h.name) + '</b>' + App.patchBadge(h) + '</div>' +
          '<span class="ai-roles">' + esc(h.roles.join(' / ')) + ' · ' + esc(h.lanes.map((l) => NS.LANES[l].short).join('/')) + '</span></div>' +
        '<div class="ai-score"><span class="ai-eff ' + lvl.key + '" title="' + esc(NS.effectiveness(r.score).desc) + '">' + lvl.label + '</span><b>' + r.score + '<small>/100</small></b></div>' +
      '</div>' +
      (top ? '<div class="ai-match" title="Sumber edge: ' + esc(topSourceLabel(r)) + '"><span class="ai-vs">vs <b>' + esc(top.name) + '</b></span><span class="ai-edge ' + App.edgeClass(r.topEdge) + '">' + App.pct(r.topEdge) + '</span></div>' : '') +
      '<ul class="ai-why">' + why.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      (strat && !expanded ? '<p class="ai-strat"><b>Strategi:</b> ' + esc(strat) + '</p>' : '') +
      '<div class="ai-actions">' +
        '<button class="btn btn-sm btn-gold" data-act="ai-pick" data-slug="' + h.slug + '" data-idx="' + NS.LANE_ORDER.indexOf(targetLane) + '" title="Masukkan ' + esc(h.name) + ' ke slot ' + NS.LANES[targetLane].name + ' aliansi">' + App.icon('plus') + 'Pick ' + NS.LANES[targetLane].short + '</button>' +
        (top ? '<button class="btn btn-sm btn-ghost" data-act="open-matchup" data-a="' + h.slug + '" data-b="' + top.slug + '" title="Detail matchup ' + esc(h.name) + ' vs ' + esc(top.name) + '">' + App.icon('sword') + 'Matchup</button>' : '') +
        '<button class="btn btn-sm btn-ghost ai-toggle" data-act="expand-rec" data-slug="' + h.slug + '" aria-expanded="' + expanded + '">' + App.icon(expanded ? 'up' : 'down') + (expanded ? 'Tutup' : 'Skill &amp; strategi') + '</button>' +
        '<button class="mini-btn" data-act="open-hero" data-slug="' + h.slug + '" aria-label="Analisis lengkap ' + esc(h.name) + '" title="Analisis lengkap ' + esc(h.name) + '">' + App.icon('info') + '</button>' +
      '</div>' +
      (expanded ? aiDetails(r) : '') +
      '</article>';
  }

  App.renderAiPanel = function () {
    const s = App.state;
    const enemy = s.draft.enemy.filter(Boolean);
    const act = App.getActive();
    const focus = App.counterFocusSlug();
    const lane = act ? act.lane : 'exp';
    const laneIdx = NS.LANE_ORDER.indexOf(lane);
    const laneName = NS.LANES[lane].name;
    const head = '<div class="ai-head">' +
      '<h2>Counter <span class="ai-lane-label">' + laneName + '</span></h2>' +
      '<div class="ai-lane-switch" role="tablist" aria-label="Lane rekomendasi">' + NS.LANE_ORDER.map((l, i) =>
        '<button class="ai-lane' + (i === laneIdx ? ' active' : '') + '" role="tab" aria-selected="' + (i === laneIdx) + '" data-act="slot" data-team="ally" data-idx="' + i + '" title="Rekomendasi counter untuk ' + NS.LANES[l].name + '">' + NS.LANES[l].short + '</button>').join('') + '</div>' +
      '</div>';

    if (!act) {
      return '<section class="panel ai-panel" aria-label="AI Counter Recommendation">' + head +
        '<p class="ai-note-line">' + App.icon('info') + '<span>Semua slot terisi — pilih lane di atas untuk melihat rekomendasi counter.</span></p>' +
        '</section>';
    }

    const focusChips = enemy.length
      ? '<div class="ai-focus" role="group" aria-label="Fokus analisis counter">' +
          '<span class="ai-focus-label">' + App.icon('target') + 'Fokus</span>' +
          '<button class="focus-chip all' + (!focus ? ' active' : '') + '" data-act="focus-counter" data-slug="" title="Analisis semua hero musuh sekaligus">' + App.icon('users') + '<span>Semua</span></button>' +
          enemy.map((slug) => { const eh = NS.hero(slug); return '<button class="focus-chip' + (slug === focus ? ' active' : '') + '" data-act="focus-counter" data-slug="' + slug + '" title="Counter individu untuk ' + esc(eh.name) + '">' + App.portrait(eh, 'chip-ph') + '<span>' + esc(eh.name) + '</span></button>'; }).join('') +
        '</div>'
      : '';

    const enemiesForRec = focus ? [focus] : enemy;
    const recs = NS.counterRecommendations(lane, s.draft.ally, enemiesForRec);
    const groups = [
      { key: 'best', label: 'Best Counter', list: recs.best },
      { key: 'alternative', label: 'Alternative Counter', list: recs.alternative },
      { key: 'situational', label: 'Situational Pick', list: recs.situational },
    ];
    const groupsHtml = recs.all.length
      ? groups.map((g) => g.list.length
        ? '<div class="ai-group ai-' + g.key + '">' +
            '<div class="ai-group-head"><span class="ai-group-k">' + g.label + '</span><span class="ai-group-count">' + g.list.length + ' hero</span></div>' +
            '<div class="ai-cards">' + g.list.map((r) => aiCard(r, act)).join('') + '</div>' +
          '</div>'
        : '').join('')
      : '<div class="pool-empty">Tidak ada hero tersisa untuk lane ' + laneName + '. Pilih lane lain atau kosongkan draft.</div>';

    const noEnemy = !enemy.length
      ? '<p class="ai-note-line">' + App.icon('spark') + '<span>Belum ada musuh — skor sementara dari meta, lane, dan sinergi aliansi.</span></p>'
      : '';
    return '<section class="panel ai-panel" aria-label="AI Counter Recommendation">' + head +
      focusChips +
      noEnemy +
      '<div class="ai-groups">' + groupsHtml + '</div>' +
      '<p class="ai-foot">Skor 1–100 rule-based (bukan probabilitas menang) · High ≥88 · Medium 78–87 · Low &lt;78. Detail lengkap ada di tombol <b>Skill &amp; strategi</b>.</p>' +
      '</section>';
  };

  // ---------- center viewport: tab & swipe (mobile/tablet) / scroll (desktop) ----------
  App.isMobileDraft = function () {
    return window.matchMedia('(max-width: 1199px)').matches;
  };
  App.captureCenterScroll = function () {
    const vp = document.getElementById('center-viewport');
    if (!vp) return null;
    return {
      top: vp.scrollTop,
      slides: Array.prototype.map.call(vp.querySelectorAll('.center-slide'), (el) => el.scrollTop),
    };
  };
  App.updateCenterTabs = function () {
    const s = App.state;
    const tabs = document.querySelectorAll('.center-tab');
    for (let i = 0; i < tabs.length; i++) {
      const on = i === (s.centerTab || 0);
      tabs[i].classList.toggle('active', on);
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
  };
  App.restoreCenterScroll = function (prev) {
    const vp = document.getElementById('center-viewport');
    if (!vp) return;
    const s = App.state;
    const reset = !!App._resetDraftScroll;
    App._resetDraftScroll = false;
    const mobile = App.isMobileDraft();
    if (reset) s.centerTab = 0;
    if (!mobile) {
      vp.scrollLeft = 0;
      vp.scrollTop = (!reset && prev) ? prev.top : 0;
    } else {
      const maxTab = 2;
      const tab = Math.max(0, Math.min(maxTab, s.centerTab || 0));
      vp.scrollLeft = tab * vp.clientWidth;
      const slides = vp.querySelectorAll('.center-slide');
      for (let i = 0; i < slides.length; i++) {
        slides[i].scrollTop = (!reset && prev && prev.slides[i]) ? prev.slides[i] : 0;
      }
    }
    App.updateCenterTabs();
  };
  App.onCenterScroll = function (vp) {
    if (!App.isMobileDraft() || App._centerTarget != null) return;
    const w = vp.clientWidth;
    if (!w) return;
    const idx = Math.max(0, Math.min(2, Math.round(vp.scrollLeft / w)));
    if (idx !== App.state.centerTab) {
      App.state.centerTab = idx;
      App.updateCenterTabs();
    }
  };
  App.onCenterResize = function () {
    const vp = document.getElementById('center-viewport');
    if (!vp) return;
    if (App.isMobileDraft()) {
      if (App._centerTarget == null) vp.scrollLeft = (App.state.centerTab || 0) * vp.clientWidth;
    } else {
      vp.scrollLeft = 0;
    }
  };
  App.actions['center-tab'] = function (el) {
    const i = Number(el.getAttribute('data-tab'));
    if (!(i >= 0 && i <= 2)) return;
    App.state.centerTab = i;
    App.updateCenterTabs();
    const vp = document.getElementById('center-viewport');
    if (vp && App.isMobileDraft()) {
      App._centerTarget = i;
      clearTimeout(App._centerTimer);
      const done = () => { App._centerTarget = null; };
      App._centerTimer = setTimeout(done, 480);
      try { vp.scrollTo({ left: i * vp.clientWidth, behavior: 'smooth' }); } catch (e) { vp.scrollLeft = i * vp.clientWidth; done(); }
    }
  };

  // ---------- draft actions ----------
  App.actions['toggle-lock'] = function () {
    const s = App.state;
    s.lockAllies = !s.lockAllies;
    App.save();
    App.render();
  };
  App.actions['focus-counter'] = function (el) {
    App.state.counterFocus = el.getAttribute('data-slug') || null;
    App.render();
  };
  App.actions['expand-rec'] = function (el) {
    const slug = el.getAttribute('data-slug');
    App.state.expandedRec = App.state.expandedRec === slug ? null : slug;
    App.render();
  };
  App.actions['ai-pick'] = function (el) {
    const s = App.state;
    const slug = el.getAttribute('data-slug');
    const idx = Number(el.getAttribute('data-idx'));
    if (!slug || !(idx >= 0 && idx < 5)) return;
    const cur = s.draft.ally[idx];
    if (cur && cur !== slug) {
      App.toast('Slot ' + NS.LANES[NS.LANE_ORDER[idx]].name + ' sudah terisi ' + NS.hero(cur).name + ' — hapus dulu atau pilih kartu di pool untuk mengganti.', 'warn');
      return;
    }
    if (cur === slug) { App.toast(NS.hero(slug).name + ' sudah ada di slot ' + NS.LANES[NS.LANE_ORDER[idx]].name + '.', 'ok'); return; }
    App.assignHero(slug, 'ally', idx);
    App.render();
  };
  App.actions['pick-counter'] = App.actions['ai-pick'];
  App.actions['random-enemy'] = function () {
    const s = App.state;
    const used = new Set([...s.draft.ally, ...s.draft.enemy].filter(Boolean));
    const pool = NS.allHeroes().filter((h) => !used.has(h.slug));
    if (pool.length < 5) { App.toast('Hero tidak cukup untuk mengisi acak.', 'warn'); return; }
    for (let i = 0; i < 5; i++) {
      if (s.draft.enemy[i]) continue;
      const k = Math.floor(Math.random() * pool.length);
      s.draft.enemy[i] = pool[k].slug;
      pool.splice(k, 1);
    }
    if (!s.active || s.active.team === 'enemy') {
      let next = null;
      for (let i = 0; i < 5; i++) if (!s.draft.ally[i]) { next = { team: 'ally', idx: i }; break; }
      s.active = next;
    }
    s.counterFocus = null;
    App.save();
    App.toast('Musuh diisi hero acak — rekomendasi counter & analisis diperbarui.', 'ok');
    App.render();
  };
  App.actions['reset-draft'] = function () {
    const s = App.state;
    s.draft = { ally: [null, null, null, null, null], enemy: [null, null, null, null, null] };
    s.active = null;
    s.counterFocus = null;
    s.proposalTab = 0;
    s.expandedRec = null;
    s.centerTab = 0;
    App._resetDraftScroll = true;
    App.save();
    App.toast('Draft dikosongkan.', 'ok');
    App.render();
  };
  App.actions['pool-mode'] = function (el) {
    App.state.pool.filterMode = el.getAttribute('data-mode') === 'lane' ? 'lane' : 'role';
    App.render();
  };
  App.actions['pool-role'] = function (el) {
    const val = el.getAttribute('data-role') || 'all';
    App.state.pool.role = App.state.pool.role === val ? 'all' : val;
    App.render();
  };
  App.actions['pool-lane'] = function (el) {
    const val = el.getAttribute('data-lane') || 'all';
    App.state.pool.lane = App.state.pool.lane === val ? 'all' : val;
    App.render();
  };
  App.actions['reset-pool'] = function () {
    const s = App.state;
    s.pool = { search: '', role: 'all', lane: 'all', filterMode: s.pool.filterMode || 'role' };
    App.render();
    const el = document.getElementById('pool-search');
    if (el) el.focus({ preventScroll: true });
  };
})();