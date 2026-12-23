// view-counter.js — per-hero analysis renderer (modal + Counter Hero page), matchup modal, guide page.
(function () {
  'use strict';
  const App = window.MLBApp;
  const NS = window.MLBBDraft;
  const esc = App.esc;

  function fmtPct(x, d) {
    return x == null || !isFinite(x) ? '-' : Number(x).toFixed(d == null ? 1 : d) + '%';
  }
  function fmtPhase(x) {
    return x == null || !isFinite(x) ? '-' : Math.round(x * 100) + '%';
  }
  function sourceLabel(src) {
    const map = {
      'votes+stat': 'vote komunitas + statistik MLBBHub + peran/kit',
      'votes+official': 'vote komunitas + counter resmi MLBBHub + peran/kit',
      'stat': 'statistik counter MLBBHub + peran/kit',
      'official': 'counter resmi MLBBHub + peran/kit',
      'votes': 'vote komunitas + peran/kit',
      'role': 'estimasi peran/kit (belum ada vote/statistik)',
    };
    return map[src] || src || '-';
  }

  // Meta strip: mlbb.gg tierlist (primary) + MLBBHub WR/pick/ban/patch context.
  App.hubMetaBarHTML = function (h) {
    const hub = h && h.hub;
    const ggTier = h && h.mlbbggTier;
    if (!hub && !ggTier) return '';
    const p = hub && hub.patch;
    let patchHtml = '';
    if (p) {
      const changes = (p.ch || []).slice(0, 6).map((c) => {
        const target = [c[0], c[1]].filter(Boolean).join(' - ');
        let line = target ? '<b>' + esc(target) + '</b>' : '';
        if (c[2] || c[3]) line += '<span class="pb-vals">' + (c[2] ? '<s>' + esc(c[2]) + '</s>' : '') + (c[3] ? '<em>' + esc(c[3]) + '</em>' : '') + '</span>';
        if (c[4]) line += '<span class="pb-note">' + esc(c[4]) + '</span>';
        return line ? '<li>' + line + '</li>' : '';
      }).filter(Boolean).join('');
      patchHtml = '<div class="patch-box pb-' + esc(p.k || 'adjust') + '">' +
        '<div class="patch-head">' + App.patchBadge(h, true) + '<span>Patch ' + esc(App.hubVer() || '') + '</span></div>' +
        (p.sum ? '<p>' + esc(p.sum) + '</p>' : '') +
        (changes ? '<ul class="patch-changes">' + changes + '</ul>' : '') +
        '</div>';
    }
    const tierLabel = ggTier || (hub && hub.tier) || '-';
    const tierSrc = ggTier ? 'Meta mlbb.gg (Mythic)' : 'Meta MLBBHub';
    return '<div class="ha-meta">' +
      '<div class="ham-item ham-tier">' + App.tierBadge(h, 'tier-lg') + '<div><b>Tier ' + esc(tierLabel) + '</b><span>' + esc(tierSrc) + '</span></div></div>' +
      (hub ? '<div class="ham-item"><b>' + fmtPct(hub.wr, 2) + '</b><span>Win rate</span></div>' +
      '<div class="ham-item"><b>' + fmtPct(hub.pr, 2) + '</b><span>Pick rate</span></div>' +
      '<div class="ham-item"><b>' + fmtPct(hub.br, 2) + '</b><span>Ban rate</span></div>' : '') +
      '</div>' + patchHtml;
  };

  // ================= per-hero analysis =================
  App.renderHeroAnalysis = function (slug, opts) {
    opts = opts || {};
    const A = NS.heroAnalysis(slug);
    if (!A) return '<div class="pool-empty">Hero tidak ditemukan.</div>';
    const h = A.hero;
    const header = '<div class="ha-head">' +
      '<div class="ha-art">' + App.portrait(h, 'ha-ph') + '<span class="ha-role">' + esc(h.roles.join(' / ')) + '</span></div>' +
      '<div class="ha-info">' +
        '<span class="kicker">Analisis Hero</span>' +
        '<h2>' + esc(h.name) + ' ' + App.tierBadge(h, 'tier-lg') + '</h2>' +
        (h.desc ? '<p class="ha-desc">' + esc(h.desc) + '</p>' : '') +
        '<div class="ha-chips">' + App.roleChips(h, 3) + App.laneChips(h) +
          '<span class="chip chip-dmg">' + esc(NS.DMG_LABELS[h.dmg] || h.dmg) + '</span></div>' +
        (h.note ? '<p class="ha-note">' + esc(h.note) + '</p>' : '') +
        '<div class="ha-tags">' + App.tagChips(h, 8) + '</div>' +
        '<div class="ha-actions">' +
          '<button class="btn btn-sm" data-act="send-hero" data-team="ally" data-slug="' + h.slug + '">' + App.icon('shield') + 'Taruh di Aliansi</button>' +
          '<button class="btn btn-sm btn-enemy" data-act="send-hero" data-team="enemy" data-slug="' + h.slug + '">' + App.icon('sword') + 'Taruh di Musuh</button>' +
        '</div>' +
      '</div>' +
    '</div>';
    const metaBar = App.hubMetaBarHTML(h);
    const lede = h.hub && h.hub.lede ? '<p class="ha-lede"><span class="kicker">Ringkasan MLBBHub</span>' + esc(h.hub.lede) + '</p>' : '';
    const counters = App.counterRowsHTML(A.counters, h, 'counter');
    const victims = App.counterRowsHTML(A.victims, h, 'victim');
    const tips = '<div class="ha-section tips-section"><h3>' + App.icon('shield') + 'Tips melawan ' + esc(h.name) + '</h3>' +
      '<ul class="bullet-list">' + A.tips.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul></div>';
    return '<div class="hero-analysis' + (opts.modal ? ' in-modal' : '') + '">' + header + metaBar + lede +
      '<div class="ha-section">' +
        '<h3>' + App.icon('target') + 'Counter untuk ' + esc(h.name) + ' <small>— hero yang mengalahkannya</small></h3>' +
        (counters || '<p class="ta-text dim">Belum ada data counter untuk hero ini.</p>') +
      '</div>' +
      '<div class="ha-section">' +
        '<h3>' + App.icon('sword') + 'Hero yang dikalahkan ' + esc(h.name) + ' <small>— lawan yang bisa kamu counter</small></h3>' +
        (victims || '<p class="ta-text dim">Belum ada data hero yang dikalahkan.</p>') +
      '</div>' +
      tips +
      '<p class="side-note">Urutan counter menggabungkan vote &amp; alasan komunitas (MoleBuild) dengan statistik win rate per matchup, tren fase, dan catatan counter MLBBHub. Strategi digenerate dari tag kit tiap hero dan dihitung lokal di browser.</p>' +
    '</div>';
  };

  App.counterRowsHTML = function (list, subject, mode) {
    if (!list || !list.length) return '';
    const seenTips = new Set();
    return '<div class="counter-cards">' + list.map((c, i) => {
      const other = c.hero;
      const allySlug = mode === 'counter' ? c.slug : subject.slug;
      const enemySlug = mode === 'counter' ? subject.slug : c.slug;
      const community = NS.cleanReasons(c.reasons);
      const strat = c.strategy || NS.strategyFor(mode === 'counter' ? c.slug : subject.slug, mode === 'counter' ? subject.slug : c.slug);
      const sharePct = Math.round((c.share || 0) * 100);
      const strengthPct = Math.max(4, Math.round((c.strength != null ? c.strength : (c.share || 0)) * 100));
      const primaryNum = c.votes ? c.votes : c.hubPp ? '+' + c.hubPp.toFixed(1) + 'pp' : '•';
      const primaryLbl = c.votes ? 'vote · ' + sharePct + '%' : c.hubPp ? 'win rate' : 'counter resmi';
      const tags = App.tierBadge(other) +
        (c.hubPp ? '<span class="pill pill-stat">+' + c.hubPp.toFixed(1) + 'pp WR</span>' : '') +
        (c.officialOnly ? '<span class="pill pill-off">counter resmi</span>' : '') +
        App.patchBadge(other);
      const phases = c.hubPhases
        ? '<div class="cc-phases"><span>Tren durasi game (MLBBHub)</span><b>Early ' + fmtPhase(c.hubPhases.early) + '</b><b>Mid ' + fmtPhase(c.hubPhases.mid) + '</b><b>Late ' + fmtPhase(c.hubPhases.late) + '</b></div>'
        : '';
      // MLBBHub often repeats one general tip across all counters of a hero — show it once.
      let hubTip = '';
      if (c.hubTip) {
        if (!seenTips.has(c.hubTip)) { seenTips.add(c.hubTip); hubTip = c.hubTip; }
      }
      return '<article class="counter-card">' +
        '<div class="cc-head">' +
          '<span class="rec-rank' + (i < 2 ? ' top' : '') + '">' + (i + 1) + '</span>' +
          App.portrait(other, 'cc-ph') +
          '<div class="cc-id"><b>' + esc(other.name) + ' <span class="cc-tags">' + tags + '</span></b><span>' + esc(other.roles.join(' / ')) + ' · ' + esc(other.lanes.map((l) => NS.LANES[l].short).join('/')) + '</span></div>' +
          '<div class="cc-votes"><b>' + esc(primaryNum) + '</b><span>' + esc(primaryLbl) + '</span></div>' +
        '</div>' +
        '<div class="cc-bar' + (c.votes ? '' : ' is-hub') + '"><i style="width:' + strengthPct + '%"></i></div>' +
        phases +
        '<ul class="cc-strat">' + strat.slice(0, 3).map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>' +
        (hubTip ? '<div class="cc-quotes hub"><span>Catatan MLBBHub:</span><q>' + esc(hubTip) + '</q></div>' : '') +
        (community.length ? '<div class="cc-quotes"><span>Kata komunitas:</span>' + community.slice(0, 2).map((q) => '<q>' + esc(q) + '</q>').join('') + '</div>' : '') +
        '<div class="cc-actions">' +
          '<button class="btn btn-sm btn-gold" data-act="try-draft" data-ally="' + allySlug + '" data-enemy="' + enemySlug + '">' + App.icon('bolt') + 'Coba di Draft</button>' +
          '<button class="btn btn-sm btn-ghost" data-act="open-hero" data-slug="' + other.slug + '">' + App.icon('info') + 'Analisis ' + esc(other.name) + '</button>' +
        '</div>' +
      '</article>';
    }).join('') + '</div>';
  };

  // ================= Counter Hero page =================
  App.renderCounter = function () {
    const s = App.state;
    const slug = NS.hero(s.counterHero) ? s.counterHero : 'ling';
    const cp = s.counterPool;
    const q = cp.search.trim().toLowerCase();
    const list = NS.allHeroes().filter((h) => {
      if (q && !h.name.toLowerCase().includes(q)) return false;
      if (cp.role !== 'all' && !h.roles.some((r) => r.toLowerCase() === cp.role)) return false;
      if (cp.lane !== 'all' && !h.lanes.includes(cp.lane)) return false;
      return true;
    }).sort((a, b) => a.name.localeCompare(b.name));
    const mode = cp.filterMode === 'lane' ? 'lane' : 'role';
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
    const tiles = list.length
      ? list.map((h) => '<button class="hero-tile' + (h.slug === slug ? ' active' : '') + '" data-act="select-counter-hero" data-slug="' + h.slug + '" title="' + esc(h.name) + '">' +
          App.portrait(h, 'tile-ph') + App.tierBadge(h, 'tile-tier') + '<span class="tile-name">' + esc(h.name) + '</span></button>').join('')
      : '<div class="pool-empty">Hero tidak ditemukan.</div>';
    const modeSwitch = '<div class="filter-mode-switch" role="tablist" aria-label="Mode filter">' +
      '<button class="mode-btn' + (mode === 'role' ? ' active' : '') + (cp.role !== 'all' ? ' has-filter' : '') + '" data-act="counter-mode" data-mode="role" role="tab" aria-selected="' + (mode === 'role') + '">' + App.icon('users') + '<span>Role</span></button>' +
      '<button class="mode-btn' + (mode === 'lane' ? ' active' : '') + (cp.lane !== 'all' ? ' has-filter' : '') + '" data-act="counter-mode" data-mode="lane" role="tab" aria-selected="' + (mode === 'lane') + '">' + App.icon('grid') + '<span>Lane</span></button>' +
    '</div>';
    const roleChips = '<div class="filter-chip-row" aria-label="Filter role">' + roleOpts.map(([val, label, icon]) =>
      '<button class="fchip' + (cp.role === val ? ' active' : '') + '" data-act="counter-role" data-role="' + esc(val) + '" aria-pressed="' + (cp.role === val) + '" title="' + esc(label) + '">' + App.icon(icon) + '<span>' + esc(label) + '</span></button>'
    ).join('') + '</div>';
    const laneChips = '<div class="filter-chip-row" aria-label="Filter lane">' + laneOpts.map(([val, label, short]) =>
      '<button class="fchip fchip-lane' + (cp.lane === val ? ' active' : '') + '" data-act="counter-lane" data-lane="' + esc(val) + '" aria-pressed="' + (cp.lane === val) + '" title="' + esc(label) + '"><span class="fchip-lane-code">' + esc(short) + '</span><span class="fchip-label">' + esc(label) + '</span></button>'
    ).join('') + '</div>';
    return '<section class="hero-strip"><div><h1 class="page-title">Counter <span>Hero</span></h1>' +
        '<p class="page-sub">Pilih hero untuk melihat siapa yang mengalahkannya, strategi melawannya, dan hero apa yang bisa dia kalahkan — gabungan vote komunitas MoleBuild, statistik counter + sinergi MLBBHub, dan analisis kit.</p></div></section>' +
      '<div class="counter-layout">' +
        '<section class="panel pick-hero-panel">' +
          '<div class="pool-head"><div class="pool-title"><h2>Pilih Hero</h2><span class="pool-sub">' + list.length + ' hero • badge huruf = tier meta MLBBHub (Mythic 7 hari)</span></div>' +
            '<div class="pool-filters">' +
              '<label class="inp-wrap">' + App.icon('search') + '<input id="counter-search" type="search" placeholder="Cari hero..." autocomplete="off" data-input="counter-search" value="' + esc(cp.search) + '"></label>' +
              modeSwitch +
            '</div></div>' +
          '<div class="pool-filter-chips">' + (mode === 'role' ? roleChips : laneChips) + '</div>' +
          '<div class="hero-tiles">' + tiles + '</div>' +
        '</section>' +
        '<section class="panel analysis-panel">' + App.renderHeroAnalysis(slug, {}) + '</section>' +
      '</div>';
  };

  App.actions['counter-mode'] = function (el) {
    App.state.counterPool.filterMode = el.getAttribute('data-mode') === 'lane' ? 'lane' : 'role';
    App.render();
  };
  App.actions['counter-role'] = function (el) {
    const val = el.getAttribute('data-role') || 'all';
    App.state.counterPool.role = App.state.counterPool.role === val ? 'all' : val;
    App.render();
  };
  App.actions['counter-lane'] = function (el) {
    const val = el.getAttribute('data-lane') || 'all';
    App.state.counterPool.lane = App.state.counterPool.lane === val ? 'all' : val;
    App.render();
  };
  App.actions['select-counter-hero'] = function (el) {
    App.state.counterHero = el.getAttribute('data-slug');
    App.save();
    App.render();
    if (window.innerWidth < 1000) {
      const panel = document.querySelector('.analysis-panel');
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };
  App.actions['send-hero'] = function (el) {
    const team = el.getAttribute('data-team');
    const slug = el.getAttribute('data-slug');
    const ok = App.placeIntoTeam(team, slug, false);
    if (!ok) { App.toast('Semua slot ' + (team === 'ally' ? 'aliansi' : 'musuh') + ' sudah terisi — kosongkan satu slot dulu.', 'warn'); return; }
    App.state.modal = null;
    if (App.state.view !== 'draft') location.hash = '#/draft';
    else App.render();
  };
  App.actions['try-draft'] = function (el) {
    const ally = el.getAttribute('data-ally');
    const enemy = el.getAttribute('data-enemy');
    const okA = App.placeIntoTeam('ally', ally, true);
    if (!okA) { App.toast('Slot aliansi penuh — kosongkan satu slot dulu.', 'warn'); return; }
    const okE = App.placeIntoTeam('enemy', enemy, true);
    if (!okE) { App.toast('Slot musuh penuh — kosongkan satu slot dulu.', 'warn'); return; }
    App.state.modal = null;
    if (App.state.view !== 'draft') location.hash = '#/draft';
    else App.render();
  };

  // ================= matchup modal =================
  App.renderMatchupDetail = function (a, b) {
    const A = NS.hero(a), B = NS.hero(b);
    if (!A || !B) return '';
    const m = NS.matchup(a, b), r = NS.matchup(b, a);
    const hi = NS.hubMatchupInfo(a, b);
    const stratAB = NS.strategyFor(a, b), stratBA = NS.strategyFor(b, a);
    const qAB = NS.cleanReasons(m.reasons), qBA = NS.cleanReasons(r.reasons);
    const col = (hero, other, strat, quotes, hubTip, hubPp, cls) =>
      '<div class="mu-col ' + cls + '">' +
        '<div class="mu-col-head">' + App.portrait(hero, 'mu-ph') + '<div><b>' + esc(hero.name) + ' ' + App.tierBadge(hero) + '</b><span>vs ' + esc(other.name) + '</span></div></div>' +
        (hubPp || hubTip ? '<div class="cc-quotes hub"><span>MLBBHub' + (hubPp ? ' · +' + hubPp.toFixed(1) + 'pp WR' : '') + ':</span>' + (hubTip ? '<q>' + esc(hubTip) + '</q>' : '') + '</div>' : '') +
        '<ul class="cc-strat">' + strat.slice(0, 4).map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>' +
        (quotes.length ? '<div class="cc-quotes"><span>Kata komunitas:</span>' + quotes.map((q) => '<q>' + esc(q) + '</q>').join('') + '</div>' : '') +
      '</div>';
    const statsBits = [];
    if (m.hubPp) statsBits.push('<b>' + esc(A.name) + '</b> → counter <b>' + esc(B.name) + '</b>: <b>+' + m.hubPp.toFixed(1) + 'pp WR</b>');
    if (r.hubPp) statsBits.push('<b>' + esc(B.name) + '</b> → counter <b>' + esc(A.name) + '</b>: <b>+' + r.hubPp.toFixed(1) + 'pp WR</b>');
    if (!m.hubPp && !r.hubPp && m.hubKind === 'official') statsBits.push('counter resmi MLBBHub (tanpa angka pp)');
    return '<div class="matchup-detail">' +
      '<span class="kicker">Detail Matchup</span>' +
      '<div class="mu-title"><span class="c-ally">' + esc(A.name) + '</span>' + App.tierBadge(A) + '<em>vs</em><span class="c-enemy">' + esc(B.name) + '</span>' + App.tierBadge(B) + '</div>' +
      '<div class="mu-edge ' + App.edgeClass(m.edge) + '"><b>' + App.pct(m.edge) + '</b><span>edge ' + esc(A.name) + ' melawan ' + esc(B.name) + '</span></div>' +
      '<div class="mu-meta">' +
        '<span>Vote komunitas: <b>' + m.votes + '</b> ' + esc(A.name) + ' → counter ' + esc(B.name) + '</span>' +
        '<span><b>' + r.votes + '</b> arah sebaliknya (' + esc(B.name) + ' → counter ' + esc(A.name) + ')</span>' +
        (statsBits.length ? '<span>Statistik MLBBHub: ' + statsBits.join(' · ') + '</span>' : '') +
        '<span>Sumber edge: ' + esc(sourceLabel(m.source)) + '</span>' +
      '</div>' +
      '<div class="mu-grid">' + col(A, B, stratAB, qAB, hi.abTip, m.hubPp, 'ally') + col(B, A, stratBA, qBA, hi.baTip, r.hubPp, 'enemy') + '</div>' +
      '<p class="side-note">Edge menggabungkan selisih vote komunitas (dengan bobot keyakinan), statistik matchup MLBBHub (selisih win rate dalam poin persen), counter resmi MLBBHub, dan estimasi peran/kit. Positif = ' + esc(A.name) + ' unggul melawan ' + esc(B.name) + '.</p>' +
      '</div>';
  };

  // ================= Guide page =================
  App.renderGuide = function () {
    const pairs = NS.data.raw.size;
    const hubMeta = NS.data.hubMeta || {};
    const hubPairs = NS.data.hubPairs ? NS.data.hubPairs.size : 0;
    const hubSyn = NS.data.hubSynergy ? NS.data.hubSynergy.size : 0;
    const hubHeroes = NS.data.heroes.filter((h) => h.hub);
    const patchCounts = { buff: 0, nerf: 0, adjust: 0, feature: 0 };
    for (const h of hubHeroes) if (h.hub.patch && patchCounts[h.hub.patch.k] != null) patchCounts[h.hub.patch.k]++;
    const laneMeta = NS.LANE_ORDER.map((lane) => {
      const top = NS.data.heroes.filter((h) => h.hub && h.lanes[0] === lane)
        .sort((a, b) => (b.power - a.power) || ((b.hub.wr || 0) - (a.hub.wr || 0))).slice(0, 4);
      return '<div class="ml-col"><span class="ml-lane">' + esc(NS.LANES[lane].name) + '</span>' +
        top.map((h) => '<div class="ml-row">' + App.portrait(h, 'ml-ph') + App.tierBadge(h) +
          '<b>' + esc(h.name) + '</b><em>' + fmtPct(h.hub.wr, 1) + '</em>' + App.patchBadge(h) + '</div>').join('') +
        '</div>';
    }).join('');
    const skipped = (hubMeta.skippedHub || []).map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(', ');
    return '<section class="hero-strip"><div><h1 class="page-title">Panduan <span>&amp; Metodologi</span></h1>' +
        '<p class="page-sub">Cara membaca analisis, dari mana datanya, dan apa batasannya.</p></div></section>' +
      '<div class="guide-grid">' +
        '<section class="panel guide-panel">' +
          '<h2>1. Draft tanpa timer</h2>' +
          '<p>Draft Room tidak memakai hitungan waktu. Di desktop tampil tiga kolom dengan proporsi sekitar 20% / 60% / 20%: <b>Tim Aliansi</b> (kiri), <b>Hero Selection + AI Counter + Analisis</b> (tengah, bisa digeser ke bawah), dan <b>Tim Musuh</b> (kanan). Di tablet/mobile, Tim Aliansi menjadi strip kompak di atas, Tim Musuh di bawah, dan bagian tengah bergeser kiri-kanan: <b>Hero | Counter | Analisis</b> (bisa juga lewat tab). Kamu bebas mengisi slot aliansi (emerald) dan musuh (merah hangat) dalam urutan apa pun. Klik slot untuk mengaktifkannya, lalu klik kartu hero untuk memilih. Setiap slot mewakili satu lane: <b>EXP, Jungle, Mid, Gold, Roam</b>.</p>' +
          '<p>Tombol ikon di header panel: di <b>Aliansi</b> ada kunci hero aliansi, salin ringkasan draft, dan reset draft; di <b>Musuh</b> ada dadu untuk mengisi slot musuh yang kosong dengan hero acak.</p>' +
          '<h2>2. Hero Selection &amp; AI Counter Recommendation</h2>' +
          '<p>Bagian tengah berisi tiga bagian. <b>Hero</b>: grid 133 hero (cari, lalu filter role/lane lewat mode tombol ikon yang bisa langsung diklik) yang langsung menyusun rekomendasi counter saat slot aliansi aktif. <b>Counter</b>: panel AI untuk slot aliansi aktif — memilih target musuh fokus (atau seluruh komposisi), lalu menampilkan rekomendasi counter terurut berdasarkan skor. <b>Analisis</b>: ringkasan komposisi musuh, kelemahan, rekomendasi 5-hero, dan evaluasi tim aliansi.</p>' +
          '<ul class="bullet-list">' +
            '<li><b>Skor 1–100</b> — edge matchup (vote komunitas + statistik MLBBHub) + meta tierlist mlbb.gg (SS/S/A/B/C/D) + WR/ban MLBBHub + sinergi aliansi + kebutuhan komposisi + kecocokan lane. Label efektivitas: <b>High ≥ 88</b>, <b>Medium 78–87</b>, <b>Low &lt; 78</b>. Skor ini penilaian relatif berbasis aturan, bukan probabilitas menang.</li>' +
            '<li><b>Fokus musuh</b> — pilih <i>Semua</i> untuk analisis komposisi, atau chip satu hero musuh untuk counter individu. Lane rekomendasi mengikuti lane slot yang sedang aktif.</li>' +
            '<li><b>Skill &amp; strategi</b> — buka untuk melihat skill/keunggulan (tag kit + catatan hero), strategi matchup vs hero musuh utama, teamfight, timing engage &amp; farming, tips gameplay, item situasional, dan hal yang harus dihindari.</li>' +
          '</ul>' +
          '<p>Saat slot aliansi aktif, kartu hero di grid menampilkan skor kecocokan dan urutan rekomendasi (mis. #1–#3):</p>' +
          '<ul class="bullet-list">' +
            '<li><b>Counter vs hero musuh</b> — edge head-to-head melawan hero musuh yang sudah dipilih: vote komunitas + statistik matchup MLBBHub (selisih win rate / advantagePp) + counter resmi + estimasi peran/kit.</li>' +
            '<li><b>Meta tierlist mlbb.gg + win rate patch</b> — tier dari <b>mlbb.gg tierlist</b> (Mythic) sebagai sinyal meta utama, dipadukan dengan win/ban rate MLBBHub. Hero SS/S-tier meta naik (lebih diprioritaskan sebagai counter yang aman dipakai), hero D-tier turun.</li>' +
            '<li><b>Sinergi dengan aliansi</b> — pasangan kit yang saling melengkapi (engage + AoE, peel + hypercarry, CC + burst, frontline + poke) ditambah sinergi resmi MLBBHub.</li>' +
            '<li><b>Kebutuhan komposisi</b> — frontline tank, hard CC, keseimbangan damage fisik/magic, anti-heal bila musuh kaya sustain.</li>' +
            '<li><b>Kecocokan lane</b> — lane utama dan flex lane dari tier list MLBBHub; lane sekunder dari ringkasan kit tetap bisa dipakai dengan penalti lebih besar.</li>' +
          '</ul>' +
          '<p>Badge huruf di kartu hero adalah <b>tier meta mlbb.gg</b> (SS/S–D). Badge panah ▲/▼ kecil menandakan hero itu mendapat <b>buff/nerf</b> di patch terbaru.</p>' +
          '<h2>3. Counter per hero &amp; strateginya</h2>' +
          '<p>Halaman <b>Counter Hero</b> (atau ikon info di kartu hero) menampilkan siapa yang mengalahkan hero tertentu, siapa yang dikalahkannya, vote komunitas beserta alasannya, statistik matchup MLBBHub (+pp win rate, tren early/mid/late), catatan counter resmi, dan strategi yang digenerate dari tag kit: anti-heal, anti-dash, CC timing, burst vs carry rapuh, poke, true damage vs tank, dan seterusnya.</p>' +
          '<h2>4. Analisis 5 hero (tim vs tim)</h2>' +
          '<p>Setelah ada hero musuh, mesin membaca profil komposisi musuh: gaya main, profil damage, ancaman utama (dibobot dengan meta strength dari tierlist mlbb.gg + MLBBHub — hero musuh SS/S-tier atau yang baru di-buff dianggap ancaman lebih besar), dan kelemahan. Lalu optimizer menyusun <b>rekomendasi tim 5 hero untuk keenam archetype</b> — Teamfight Engage, Dive &amp; Burst, Poke &amp; Siege, Protect the Carry, Pick-off &amp; Rotasi, dan Split Push &amp; Makro. Semua bisa dipilih lewat tab dan diurutkan dari skor tim tertinggi. Tiap archetype memakai bobot tag gameplay-nya sendiri sehingga daftar hero antar gameplay berbeda, bukan sekadar core meta/counter yang sama. Tiap rekomendasi berisi:</p>' +
          '<ul class="bullet-list">' +
            '<li>5 hero per lane + alasan tiap hero (kecocokan archetype beserta tag-nya, meta tier, counter ke musuh mana, peran dalam tim, sinergi, peringatan hero musuh yang punya edge balik).</li>' +
            '<li>Kotak <b>Alasan AI memilih 5 hero ini</b> — identitas gameplay dan jumlah hero yang memenuhi kebutuhan kunci (mis. jumlah hero burst/mobile untuk Dive, pick-off/CC untuk Pick-off, split push untuk Makro) plus kekurangan bila ada.</li>' +
            '<li>Gameplay early / mid / late, prioritas fokus, dan catatan item.</li>' +
            '<li>Matriks matchup 5 lawan N — tiap sel menggabungkan vote komunitas dan statistik MLBBHub; klik sel untuk melihat strategi detail dua hero.</li>' +
          '</ul>' +
          '<p>Tombol ikon perisai <b>Kunci hero aliansi</b> di header panel Aliansi menentukan apakah hero aliansi yang sudah kamu pilih dipertahankan saat optimizer menyusun sisa slot, atau semua slot disusun ulang. Panel <b>Evaluasi Draft Aliansi</b> menilai tim kamu saat ini (edge counter, tekanan balik, kekuatan meta) dan menyarankan swap per slot.</p>' +
        '</section>' +
        '<section class="panel guide-panel">' +
          '<h2>5. Sumber data</h2>' +
          '<p>Tiga sumber digabung, semuanya di-embed sebagai file JS agar app tetap jalan offline:</p>' +
          '<ul class="bullet-list">' +
            '<li><b>MoleBuild API publik</b> (snapshot ' + esc(NS.data.fetchedAt) + ') — identitas hero, artwork, dan vote counter komunitas.</li>' +
            '<li><b>mlbb.gg tierlist</b> (snapshot ' + esc((NS.data && NS.data.mlbbggMeta && NS.data.mlbbggMeta.updated) || '-') + ', ' + esc((NS.data && NS.data.mlbbggMeta && NS.data.mlbbggMeta.rank) || 'Mythic') + ') — tier meta SS/S/A/B/C/D per hero yang dipakai sebagai sinyal prioritas rekomendasi counter.</li>' +
            '<li><b>MLBBHub</b> (snapshot ' + esc(hubMeta.fetchedAt || '-') + ') — tier list ' + esc(hubMeta.rank || 'Mythic') + ' ' + esc(hubMeta.period || '7 hari') + ' (tier, win/pick/ban rate, lane &amp; flex lane), halaman hero (statistik counter advantagePp + tren fase, counter resmi, sinergi), dan patch notes <b>patch ' + esc(hubMeta.patchVersion || '-') + '</b> (' + patchCounts.buff + ' buff · ' + patchCounts.nerf + ' nerf · ' + patchCounts.adjust + ' penyesuaian · ' + patchCounts.feature + ' hero feature).</li>' +
          '</ul>' +
          '<div class="fact-grid">' +
            '<div class="fact"><b>' + NS.data.heroes.length + '</b><span>hero</span></div>' +
            '<div class="fact"><b>' + NS.data.totalVotes.toLocaleString('id-ID') + '</b><span>vote counter</span></div>' +
            '<div class="fact"><b>' + pairs.toLocaleString('id-ID') + '</b><span>pasangan vote</span></div>' +
            '<div class="fact"><b>' + hubPairs.toLocaleString('id-ID') + '</b><span>pasangan statistik</span></div>' +
            '<div class="fact"><b>' + hubSyn.toLocaleString('id-ID') + '</b><span>pasangan sinergi</span></div>' +
            '<div class="fact"><b>0</b><span>timer</span></div>' +
          '</div>' +
          (skipped ? '<p class="ta-text dim">Catatan roster: MLBBHub mencantumkan ' + (hubHeroes.length + (hubMeta.skippedHub || []).length) + ' hero; ' + esc(skipped) + ' belum ada di data hero MoleBuild sehingga belum bisa di-draft di sini.</p>' : '') +
          '<h2>6. Meta per lane (lane utama MLBBHub)</h2>' +
          '<div class="ml-grid">' + laneMeta + '</div>' +
          '<p class="side-note">Diurutkan dari kekuatan meta (tier + win rate + ban rate), Mythic 7 hari. Badge ▲/▼ = perubahan patch ' + esc(hubMeta.patchVersion || '-') + '.</p>' +
          '<h2>7. Cara skor dihitung</h2>' +
          '<p><b>Edge(a → b)</b> — bila ada vote komunitas dan data MLBBHub: 0,48 × sinyal vote + 0,42 × sinyal MLBBHub + 0,10 × estimasi peran/kit. Vote saja: 0,82 × vote + 0,18 × peran. MLBBHub saja: 0,80 × statistik + 0,20 × peran. Tidak ada keduanya: 0,6 × peran. Sinyal MLBBHub = selisih advantagePp × 0,18 (maks ±0,90); bila hanya ada counter resmi, ±0,22 per sinyal (maks ±0,55).</p>' +
          '<p><b>Meta power</b> = 0,55 x power tier mlbb.gg (SS 1,2 / S 1,0 / A 0,62 / B 0,30 / C 0,00 / D -0,60) + 0,45 x power MLBBHub (tier + win rate + ban rate). Rata-rata hero ~0,22, jadi hero SS/S-tier meta mlbb.gg mendapat dorongan jelas sebagai rekomendasi counter yang lebih aman, tetapi counter yang tepat tetap bisa mengalahkannya.</p>' +
          '<p><b>Skor pick</b> = 0,56 × edge − 0,26 × risiko balik + 0,27 × kecocokan archetype + 0,15 × kecocokan lane + 0,24 × (meta power − 0,22) + popularitas + kebutuhan komposisi + 0,9 × sinergi.</p>' +
          '<p><b>Skor tim</b> = 0,54 × rata-rata edge − 0,28 × rata-rata risiko + 0,28 × (kecocokan gaya − 0,3) + 0,85 × sinergi + 0,24 × (meta rata-rata − 0,22) + bonus komposisi, dengan kecocokan gaya = 58% rata-rata kecocokan archetype hero + 42% identitas komposisi (banyaknya hero yang punya tag inti gameplay). Optimizer juga menambahkan bobot pemilihan khusus archetype (mis. Pick-off: pick + CC; Dive: burst + mobile; Split/Macro: push + rotasi) dan identitas komposisi saat memilih 5 hero. Verdict “Counter unggul” hanya muncul bila edge counter nyata terhadap komposisi musuh, bukan sekadar meta tinggi.</p>' +
          '<h2>8. Batasan &amp; disclaimer</h2>' +
          '<ul class="bullet-list warn">' +
            '<li>Tierlist mlbb.gg dan data MLBBHub adalah snapshot (bisa berubah setelah patch/update berikutnya); win rate dan tier dihitung dari ranked match, bukan pro scene.</li>' +
            '<li>advantagePp adalah keunggulan win rate historis per matchup (bukan jaminan hasil), dan tier mlbb.gg/MLBBHub berlaku umum — bukan per lane. Lane utama/flex mengikuti halaman tier list.</li>' +
            '<li>Vote komunitas adalah opini pemain; jumlah vote bisa timpang antar hero. Tag kit, damage type, dan lane sekunder ditulis manual sebagai ringkasan peran. Tampilan memakai palet Obsidian &amp; Emerald; status online, jumlah hero, vote, dan patch diringkas di header.</li>' +
            '<li>Strategi yang tampil adalah panduan umum berbasis tag, bukan jaminan hasil match — eksekusi, timing, dan skill tetap menentukan.</li>' +
            '<li>Proyek fan independen; tidak berafiliasi dengan Moonton, Mobile Legends: Bang Bang, MoleBuild, maupun MLBBHub.</li>' +
          '</ul>' +
        '</section>' +
      '</div>';
  };
})();
