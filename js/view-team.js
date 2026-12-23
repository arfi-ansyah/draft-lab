// view-team.js — 5v5 team analysis: enemy profile, counter-team proposals, matrix, evaluation.
(function () {
  'use strict';
  const App = window.MLBApp;
  const NS = window.MLBBDraft;
  const esc = App.esc;

  App.renderTeamAnalysis = function () {
    const s = App.state;
    const d = App.ensureTeamData();
    if (!d.enemySlugs.length) {
      return '<section class="panel ta-panel ta-empty">' +
        '<div class="ta-empty-inner">' +
          '<span class="ta-icon">' + App.icon('users') + '</span>' +
          '<h2>Belum ada hero musuh</h2>' +
          '<p>Pilih hero musuh di panel <b>Tim Musuh</b> atau tekan tombol <b>Acak</b> untuk melihat analisis komposisi, counter per hero, dan rekomendasi tim.</p>' +
        '</div>' +
      '</section>';
    }
    const p = d.enemyProfile;
    const allyFull = s.draft.ally.every(Boolean);
    const enemyFull = s.draft.enemy.every(Boolean);
    const brief = (allyFull && enemyFull) ? NS.allyBrief(s.draft.ally, s.draft.enemy) : null;
    return '<section class="ta-section">' +
      '<div class="section-head">' +
        '<h2>Analisis Komposisi &amp; Tim Counter</h2>' +
      '</div>' +
      (brief ? App.draftBriefHTML(brief) : '') +
      '<div class="ta-grid">' +
        App.enemyProfileHTML(p) +
        App.proposalsHTML(d) +
      '</div>' +
      App.evalPanelHTML(d) +
      '</section>';
  };

  App.draftBriefHTML = function (brief) {
    const s = App.state;
    const ally = (s.draft.ally || []).map((x) => NS.hero(x)).filter(Boolean);
    const enemy = (s.draft.enemy || []).map((x) => NS.hero(x)).filter(Boolean);
    return '<section class="panel draft-brief-card">' +
      '<div class="ta-card-head"><span class="kicker">Draft Lengkap 5v5</span><h3>Ringkasan Kekuatan &amp; Cara Main</h3></div>' +
      '<p class="ta-text dim">Singkat untuk komposisi saat ini: <b>' + esc(ally.map((h) => h.name).join(', ')) + '</b> vs <b>' + esc(enemy.map((h) => h.name).join(', ')) + '</b>. Gaya utama: <b>' + esc(brief.archName) + '</b>.</p>' +
      '<div class="draft-brief-grid">' +
        '<div class="draft-brief-col"><h4>Kelebihan</h4><ul class="bullet-list">' + (brief.strengths || []).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
        '<div class="draft-brief-col"><h4>Kelemahan</h4><ul class="bullet-list warn">' + (brief.weaknesses || []).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
      '</div>' +
      '<div class="ta-block"><h4>Cara gameplay terbaik</h4><ul class="bullet-list">' + (brief.gameplay || []).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
      '</section>';
  };

  App.enemyProfileHTML = function (p) {
    const physPct = p.phys + p.mag ? Math.round((p.phys / (p.phys + p.mag)) * 100) : 0;
    const topArch = p.archetypes.slice(0, 4);
    const stats = [
      ['Frontline', p.counts.tank], ['Hard CC', p.counts.cc], ['Engage', p.counts.engage],
      ['Pick-off', p.counts.pick], ['Poke', p.counts.poke], ['Burst', p.counts.burst],
      ['Sustain/Heal', (p.counts.sustain || 0) + (p.counts.heal || 0)], ['Mobile', p.counts.mob],
      ['Early', p.counts.early], ['Late', p.counts.late],
    ].filter((x) => x[1] > 0);
    return '<section class="panel enemy-panel">' +
      '<div class="ta-card-head"><span class="kicker">Profil Tim Musuh</span><h3>Gaya main: ' + esc(p.playstyle.name) + '</h3></div>' +
      '<div class="playstyle-bar"><span class="ps-score">' + p.playstyle.score + '</span><div><b>' + esc(p.playstyle.name) + '</b><span>' + esc(p.playstyle.tagline) + '</span></div></div>' +
      '<p class="ta-text">' + esc(p.winCondition) + '</p>' +
      '<div class="mini-arch">' + topArch.map((a) => '<div class="ma-row"><span>' + esc(a.name) + '</span><i><b style="width:' + Math.max(4, Math.min(100, a.score)) + '%"></b></i><em>' + a.score + '</em></div>').join('') + '</div>' +
      '<div class="ta-block"><h4>Profil damage</h4>' +
        '<div class="dmg-bar" title="Fisik ' + physPct + '% · Magic ' + (100 - physPct) + '%"><b style="width:' + physPct + '%"></b></div>' +
        '<div class="dmg-legend"><span><i class="sw phys"></i>Fisik ' + physPct + '%</span><span><i class="sw mag"></i>Magic ' + (100 - physPct) + '%</span></div>' +
        (stats.length ? '<div class="stat-chips">' + stats.map(([k, v]) => '<span class="stat-chip">' + k + ' <b>' + v + '</b></span>').join('') + '</div>' : '') +
      '</div>' +
      '<div class="ta-block"><h4>Ancaman utama</h4><div class="threat-list">' + p.threats.map((t) => App.threatRowHTML(t)).join('') + '</div></div>' +
      '<div class="ta-block"><h4>Kelemahan yang bisa dieksploitasi</h4>' +
        (p.weaknesses.length ? '<ul class="bullet-list warn">' + p.weaknesses.map((w) => '<li>' + esc(w) + '</li>').join('') + '</ul>'
          : '<p class="ta-text dim">Belum ada kelemahan mencolok dari komposisi ini.</p>') +
      '</div>' +
      (p.items.length ? '<div class="ta-block"><h4>Catatan item melawan mereka</h4><ul class="bullet-list">' + p.items.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '') +
      '</section>';
  };

  App.threatRowHTML = function (t) {
    return '<div class="threat">' + App.portrait(t.hero, 'threat-ph') +
      '<div class="threat-main"><div class="threat-top"><b>' + App.tierBadge(t.hero, 'in-threat') + esc(t.hero.name) + '</b><span>' + esc(t.reasons.join(' · ')) + '</span></div>' +
      '<i class="threat-bar"><b style="width:' + Math.max(4, Math.min(100, Math.round((t.weight / 1.8) * 100))) + '%"></b></i></div>' +
      '<span class="threat-w" title="Bobot prioritas fokus (ancaman + meta)">' + t.weight.toFixed(2) + '</span></div>';
  };

  App.matrixHTML = function (matrix, allySlugs, enemySlugs) {
    if (!enemySlugs.length) return '';
    return '<div class="matrix-wrap"><table class="matrix"><thead><tr><th class="mx-corner">Aliansi \\ Musuh</th>' +
      enemySlugs.map((e) => { const h = NS.hero(e); return '<th title="' + esc(h.name) + '"><span class="mx-hero">' + App.portrait(h, 'mx-ph') + '<em>' + esc(h.name) + '</em></span></th>'; }).join('') +
      '</tr></thead><tbody>' +
      allySlugs.map((a, i) => {
        if (!a) return '';
        const ah = NS.hero(a);
        return '<tr><th><span class="mx-hero self">' + App.portrait(ah, 'mx-ph') + '<em>' + esc(ah.name) + '</em></span></th>' +
          enemySlugs.map((e, j) => {
            const c = matrix[i] && matrix[i][j];
            if (!c) return '<td></td>';
            const cls = App.edgeClass(c.edge);
            return '<td><button class="mx-cell ' + cls + '" data-act="open-matchup" data-a="' + a + '" data-b="' + e + '" title="Klik untuk detail strategi ' + esc(ah.name) + ' vs ' + esc(NS.hero(e).name) + '">' +
              App.pct(c.edge) + '<small>' + (c.votes || c.reverse ? (c.votes + '/' + c.reverse + 'v')
                : c.hubPp ? ('+' + c.hubPp.toFixed(1) + 'pp')
                : c.hubReversePp ? ('−' + c.hubReversePp.toFixed(1) + 'pp')
                : 'estimasi') + '</small></button></td>';
          }).join('') + '</tr>';
      }).join('') +
      '</tbody></table></div>' +
      '<p class="mx-legend"><span class="mx-cell pos">+%</span> hero baris unggul melawan hero kolom <span class="mx-cell neg">−%</span> hero baris kalah <span class="mx-cell neu">0%</span> seimbang · label kecil: vote komunitas (v), selisih win rate statistik MLBBHub (pp), atau estimasi peran · klik sel untuk strategi.</p>';
  };

  App.proposalsHTML = function (d) {
    const s = App.state;
    const res = d.result;
    if (!res || !res.proposals.length) return '<section class="panel proposals-panel"><div class="pool-empty">Tidak ada rekomendasi.</div></section>';
    const idx = Math.min(s.proposalTab, res.proposals.length - 1);
    const pr = res.proposals[idx];
    const allyFull = s.draft.ally.every(Boolean);
    const tabs = res.proposals.map((p, i) =>
      '<button class="prop-tab' + (i === idx ? ' active' : '') + '" data-act="prop-tab" data-idx="' + i + '">' +
        '<span class="pt-name">' + esc(p.archName) + '</span><span class="pt-score">' + p.teamScore + '</span></button>').join('');
    const slotsHTML = pr.slots.map((sl) => {
      const h = sl.hero;
      const counters = sl.counters.slice(0, 2).map((c) => '<span class="mu-chip pos">▲ ' + esc(c.name) + ' +' + Math.round(c.edge * 100) + '%' +
        (c.votes ? ' · ' + c.votes + 'v' : '') + (c.hubPp ? ' · +' + c.hubPp.toFixed(1) + 'pp' : '') + '</span>').join('');
      const risks = sl.risks.slice(0, 1).map((c) => '<span class="mu-chip neg">▼ ' + esc(c.name) + ' −' + Math.round(c.risk * 100) + '%' +
        (c.hubPp ? ' · +' + c.hubPp.toFixed(1) + 'pp' : '') + '</span>').join('');
      return '<article class="lineup-card' + (sl.locked ? ' locked' : '') + '">' +
        '<div class="lc-top"><span class="lane-chip">' + NS.LANES[sl.lane].short + '</span><span class="lc-role">' + esc(sl.role) + '</span>' +
          (sl.locked ? '<span class="lc-lock" title="Pick aliansi yang dikunci">KUNCI</span>' : '') +
          '<span class="score-pill">' + sl.score + '</span></div>' +
        '<div class="lc-hero">' + App.portrait(h, 'lc-ph') + '<div class="lc-id"><b>' + App.tierBadge(h, 'in-lc') + esc(h.name) + ' ' + App.patchBadge(h) + '</b><span>' + esc(h.roles.join(' / ')) + ' · ' + esc(NS.DMG_LABELS[h.dmg] || h.dmg) + '</span></div>' +
          '<button class="mini-btn lc-open" data-act="open-hero" data-slug="' + h.slug + '" aria-label="Detail ' + esc(h.name) + '">' + App.icon('info') + '</button></div>' +
        '<ul class="lc-reasons">' + sl.reasons.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
        '<div class="lc-match">' + counters + risks + '</div>' +
        '</article>';
    }).join('');
    const gp = pr.gameplan;
    const idn = pr.identity || { score: 0, notes: [], missing: [] };
    const idPct = Math.round((idn.score || 0) * 100);
    const idHTML = '<div class="arch-id">' +
      '<div class="arch-id-head"><b>Alasan AI memilih 5 hero ini</b><span>Identitas ' + esc(pr.archName) + ' · ' + idPct + '%</span></div>' +
      (idn.notes.length ? '<div class="arch-id-tags">' + idn.notes.map((n) => '<span>' + esc(n) + '</span>').join('') + '</div>' : '') +
      (idn.missing.length ? '<p class="arch-id-miss">Kekurangan: ' + esc(idn.missing.join(' ')) + '</p>' : '') +
      '</div>';
    return '<section class="panel proposals-panel">' +
      '<div class="ta-card-head"><span class="kicker">Rekomendasi 5 Hero Counter</span><h3>Pilih gameplay yang paling cocok</h3></div>' +
      '<div class="prop-tabs">' + tabs + '</div>' +
      '<div class="prop-top">' +
        '<div class="prop-title"><h4>' + esc(pr.archName) + '</h4><p>' + esc(pr.why) + '</p></div>' +
        '<div class="prop-side"><span class="prop-score" title="Skor tim gabungan">' + pr.teamScore + '<small>skor tim</small></span>' +
          '<button class="btn btn-gold" data-act="apply-proposal">' + App.icon('check') + 'Pakai Tim Ini</button></div>' +
      '</div>' +
      (allyFull && s.lockAllies ? '<p class="prop-note">Semua slot aliansi sudah terisi dan dikunci. Matikan "Kunci hero aliansi" untuk mencari komposisi lain, atau lihat evaluasi tim kamu di bawah.</p>' : '') +
      idHTML +
      '<div class="lineup-grid">' + slotsHTML + '</div>' +
      '<div class="ta-block"><h4>Catatan komposisi</h4>' +
        (pr.compNotes.length ? '<ul class="bullet-list">' + pr.compNotes.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>' : '<p class="ta-text dim">Komposisi seimbang.</p>') +
      '</div>' +
      '<div class="ta-block"><h4>Gameplay &amp; strategi</h4>' +
        '<div class="gameplan">' +
          '<div class="gp-cell"><span class="gp-k">Early game</span><p>' + esc(gp.early) + '</p></div>' +
          '<div class="gp-cell"><span class="gp-k">Mid game</span><p>' + esc(gp.mid) + '</p></div>' +
          '<div class="gp-cell"><span class="gp-k">Late game</span><p>' + esc(gp.late) + '</p></div>' +
        '</div>' +
        '<div class="gp-extra"><p><b>Fokus:</b> ' + esc(gp.focus) + '</p>' + (gp.items.length ? '<p><b>Item:</b> ' + esc(gp.items.join(' ')) + '</p>' : '') + '</div>' +
      '</div>' +
      '<div class="ta-block"><h4>Matriks counter 5 vs ' + d.enemySlugs.length + '</h4>' +
        App.matrixHTML(pr.matrix, pr.slots.map((x) => x.slug), d.enemySlugs) +
      '</div>' +
      '</section>';
  };

  App.evalPanelHTML = function (d) {
    const ev = d.evalResult;
    if (!ev) {
      return '<section class="panel eval-panel"><div class="eval-head"><span class="kicker">Evaluasi Draft Aliansi</span></div>' +
        '<p class="ta-text dim">Pilih hero aliansi di panel Tim Aliansi (kiri) untuk melihat skor tim kamu melawan komposisi musuh, kelemahan, dan saran swap per slot.</p></section>';
    }
    const verdictCls = ev.verdict === 'Counter unggul' ? 'good' : ev.verdict === 'Seimbang' ? 'warn' : 'bad';
    const swaps = ev.swaps.length
      ? ev.swaps.map((sw) => {
          const i = NS.LANE_ORDER.indexOf(sw.lane);
          return '<div class="swap-row">' +
            '<span class="swap-cur">' + App.portrait(sw.current, 'swap-ph') + '<b>' + esc(sw.current.name) + '</b><small>' + NS.LANES[sw.lane].name + '</small></span>' +
            '<span class="swap-arrow">→</span>' +
            sw.options.map((o) => '<button class="swap-opt" data-act="apply-swap" data-idx="' + i + '" data-slug="' + o.hero.slug + '">' +
              App.portrait(o.hero, 'swap-ph') + '<span>' + esc(o.hero.name) + '</span><em>+' + Math.round(o.delta * 100) + '</em></button>').join('') +
            '</div>';
        }).join('')
      : '<p class="ta-text dim">Tidak ada swap yang menaikkan skor secara signifikan — pilihan per slot sudah kuat.</p>';
    return '<section class="panel eval-panel">' +
      '<div class="eval-head">' +
        '<div><span class="kicker">Evaluasi Draft Aliansi' + (ev.complete ? '' : ' (sementara)') + '</span>' +
          '<h3>Gaya tim kamu: ' + esc(ev.archName) + ' <span class="verdict ' + verdictCls + '">' + esc(ev.verdict) + '</span></h3></div>' +
        '<div class="eval-score"><span class="prop-score">' + ev.teamScore + '<small>skor tim</small></span></div>' +
      '</div>' +
      '<div class="eval-bars">' +
        '<div class="eval-bar"><span>Rata-rata edge counter vs musuh</span><i><b style="width:' + Math.max(3, Math.min(100, 50 + ev.edgePct * 2.5)) + '%"></b></i><em>' + App.pct(ev.edgePct / 100) + '</em></div>' +
        '<div class="eval-bar risk"><span>Tekanan balik dari musuh</span><i><b style="width:' + Math.max(3, Math.min(100, ev.riskPct * 5)) + '%"></b></i><em>' + ev.riskPct + '%</em></div>' +
        '<div class="eval-bar meta"><span>Kekuatan meta tim (tier + WR)</span><i><b style="width:' + Math.max(3, Math.min(100, Math.round(((ev.stats.metaAvg + 1) / 2) * 100))) + '%"></b></i><em>' + (ev.stats.metaAvg >= 0 ? '+' : '') + ev.stats.metaAvg.toFixed(2) + '</em></div>' +
      '</div>' +
      '<div class="eval-cols">' +
        '<div class="ta-block"><h4>Catatan komposisi</h4>' + (ev.compNotes.length ? '<ul class="bullet-list">' + ev.compNotes.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>' : '<p class="ta-text dim">Belum ada catatan.</p>') + '</div>' +
        '<div class="ta-block"><h4>Kelemahan tim kamu</h4>' + (ev.weaknesses.length ? '<ul class="bullet-list warn">' + ev.weaknesses.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul>' : '<p class="ta-text dim">Tidak ada kelemahan mencolok dari komposisi saat ini.</p>') + '</div>' +
      '</div>' +
      '<div class="ta-block"><h4>Saran swap per slot</h4><div class="swap-list">' + swaps + '</div></div>' +
      (d.enemySlugs.length ? '<div class="ta-block"><h4>Matriks matchup tim kamu</h4>' + App.matrixHTML(ev.matrix, s_draft_ally(), d.enemySlugs) + '</div>' : '') +
      '</section>';
  };
  function s_draft_ally() { return App.state.draft.ally; }

  // ---------- proposal & evaluation actions ----------
  App.actions['prop-tab'] = function (el) {
    App.state.proposalTab = Number(el.getAttribute('data-idx')) || 0;
    App.render();
  };
  App.actions['apply-proposal'] = function () {
    const s = App.state;
    const d = App.ensureTeamData();
    if (!d.result || !d.result.proposals.length) return;
    const pr = d.result.proposals[Math.min(s.proposalTab, d.result.proposals.length - 1)];
    s.draft.ally = pr.slots.map((x) => x.slug);
    let next = null;
    for (let i = 0; i < 5; i++) if (!s.draft.enemy[i]) { next = { team: 'enemy', idx: i }; break; }
    s.active = next;
    App.save();
    App.toast('Tim "' + pr.archName + '" diterapkan ke Aliansi (5 hero).', 'ok');
    App.render();
  };
  App.actions['apply-swap'] = function (el) {
    const s = App.state;
    const idx = Number(el.getAttribute('data-idx'));
    const slug = el.getAttribute('data-slug');
    if (!NS.hero(slug) || !NS.LANE_ORDER[idx]) return;
    for (const tm of ['ally', 'enemy']) for (let i = 0; i < 5; i++) if (s.draft[tm][i] === slug) s.draft[tm][i] = null;
    s.draft.ally[idx] = slug;
    App.save();
    App.toast(NS.hero(slug).name + ' masuk ke slot ' + NS.LANES[NS.LANE_ORDER[idx]].name + '.', 'ok');
    App.render();
  };

  App.buildSummaryText = function () {
    const s = App.state;
    const d = App.ensureTeamData();
    const lines = [];
    lines.push('DRAFTLAB MLBB — RINGKASAN DRAFT & ANALISIS');
    const teamLine = (team, label) => {
      const parts = s.draft[team].map((slug, i) => slug ? NS.LANES[NS.LANE_ORDER[i]].short + ': ' + NS.hero(slug).name : NS.LANES[NS.LANE_ORDER[i]].short + ': -');
      lines.push(label + ': ' + parts.join(' | '));
    };
    teamLine('ally', 'ALIANSI');
    teamLine('enemy', 'MUSUH');
    if (!d.enemySlugs.length) return lines.join('\n');
    const p = d.enemyProfile;
    lines.push('');
    lines.push('PROFIL MUSUH: ' + p.playstyle.name + ' — ' + p.winCondition);
    if (p.weaknesses.length) lines.push('Kelemahan musuh: ' + p.weaknesses.join(' '));
    const hubMeta = NS.data.hubMeta || {};
    lines.push('');
    lines.push('COUNTER PER HERO MUSUH (vote komunitas + statistik MLBBHub):');
    for (const slug of d.enemySlugs) {
      const h = NS.hero(slug);
      const cs = NS.countersOf(slug, 3);
      lines.push('- ' + h.name + (h.hub ? ' [' + h.hub.tier + '-tier, WR ' + (h.hub.wr != null ? h.hub.wr.toFixed(1) + '%' : '-') + ']' : '') + ' → ' +
        cs.map((c) => c.hero.name + (c.hubPp ? ' (+' + c.hubPp.toFixed(1) + 'pp WR' + (c.votes ? ', ' + c.votes + ' vote' : '') + ')' : c.votes ? ' (' + c.votes + ' vote)' : '')).join(', '));
      if (cs[0]) lines.push('  Strategi: ' + (NS.strategyFor(cs[0].slug, slug)[0] || ''));
    }
    if (d.result && d.result.proposals.length) {
      lines.push('');
      lines.push('REKOMENDASI TIM COUNTER:');
      d.result.proposals.forEach((pr, i) => {
        lines.push((i + 1) + '. ' + pr.archName + ' (skor tim ' + pr.teamScore + ') — ' + pr.why);
        pr.slots.forEach((sl) => lines.push('   ' + NS.LANES[sl.lane].short + ' ' + sl.hero.name + (sl.hero.hub ? ' [' + sl.hero.hub.tier + '-tier]' : '') + ' — ' + sl.role + (sl.reasons[0] ? ' — ' + sl.reasons[0] : '')));
        lines.push('   Early: ' + pr.gameplan.early);
        lines.push('   Mid: ' + pr.gameplan.mid);
        lines.push('   Late: ' + pr.gameplan.late);
      });
    }
    if (d.evalResult) {
      lines.push('');
      lines.push('EVALUASI TIM ALIANSI: skor ' + d.evalResult.teamScore + ' (' + d.evalResult.verdict + ') — gaya ' + d.evalResult.archName);
    }
    lines.push('');
    lines.push('Sumber: vote komunitas MoleBuild API (' + NS.data.totalVotes.toLocaleString('id-ID') + ' vote) + tier list/statistik counter/patch notes MLBBHub (' + (hubMeta.rank || 'Mythic') + ', ' + (hubMeta.period || '7 hari') + ', patch ' + (hubMeta.patchVersion || '-') + '). Analisis & skor: DraftLab MLBB (lokal di browser).');
    return lines.join('\n');
  };

  App.actions['copy-summary'] = function () {
    const text = App.buildSummaryText();
    const done = () => App.toast('Ringkasan draft & analisis disalin ke clipboard.', 'ok');
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) done(); else App.toast('Gagal menyalin — clipboard tidak tersedia.', 'warn');
      } catch (e) { App.toast('Gagal menyalin — clipboard tidak tersedia.', 'warn'); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
    else fallback();
  };
})();
