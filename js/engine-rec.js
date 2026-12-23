// engine-rec.js — slot recommendations, full 5-hero counter-team optimizer, and team evaluation.
(function (root) {
  'use strict';
  const NS = root.MLBBDraft = root.MLBBDraft || {};
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

  NS.threatWeights = function threatWeights(enemySlugs) {
    const threats = NS.enemyThreats(enemySlugs);
    const map = new Map();
    let sum = 0;
    for (const t of threats) { map.set(t.slug, t.weight); sum += t.weight; }
    return { map, sum: sum || 1, threats };
  };

  function vsEnemy(h, enemySlugs, tw) {
    let edgeSum = 0, riskSum = 0, wsum = 0;
    const perEnemy = [];
    for (const e of enemySlugs) {
      const w = tw.map.get(e) || 1;
      const m = NS.matchup(h.slug, e);
      const r = NS.matchup(e, h.slug);
      const risk = Math.max(0, r.edge);
      edgeSum += w * m.edge; riskSum += w * risk; wsum += w;
      perEnemy.push({
        slug: e, edge: m.edge, risk, votes: m.votes, reverse: m.reverse, source: m.source,
        hubPp: m.hubPp, hubReversePp: r.hubPp, hubTip: m.hubTip, hubKind: m.hubKind,
      });
    }
    return { edge: wsum ? edgeSum / wsum : 0, risk: wsum ? riskSum / wsum : 0, perEnemy };
  }
  NS.vsEnemy = vsEnemy;

  // Average meta power sits near 0.22; subtracting it keeps scores on the old scale while
  // rewarding S/A-tier meta picks and punishing D-tier ones.
  const META_BASE = 0.22;

  function singleScore(h, lane, archId, ctx) {
    const ve = vsEnemy(h, ctx.enemySlugs, ctx.tw);
    const archFit = archId ? NS.heroArchFit(h, archId) : NS.bestArchFit(h) * 0.92;
    const lf = NS.laneFit(h, lane);
    const power = (h.power || 0) - META_BASE;
    const raw = 0.56 * ve.edge - 0.26 * ve.risk + 0.27 * archFit + 0.15 * lf + 0.04 * (h.popularity || 0) + 0.24 * power;
    return { raw, ve, archFit, lf, power };
  }

  // Gameplay-specific tag emphasis used by the 5-hero optimizer. The live slot
  // recommender keeps singleScore; the team builder needs a stronger archetype signal so
  // Pick-off (pick + CC), Dive/Burst (burst + mobility), Split/Macro (push + rotation), etc.
  // actually field different heroes instead of the same generic meta/counter core.
  const ARCH_SELECT = {
    engage: { fitW: 0.50, tags: { engage: 0.30, aoe: 0.13, cc: 0.08, tank: 0.08 } },
    dive: { fitW: 0.32, tags: { burst: 0.42, mob: 0.24, stealth: 0.10, immune: 0.06 } },
    poke: { fitW: 0.52, tags: { poke: 0.34, zone: 0.14, aoe: 0.10, global: 0.10 } },
    protect: { fitW: 0.48, tags: { peel: 0.26, heal: 0.22, dps: 0.26, late: 0.13, immune: 0.08, sustain: 0.04 } },
    pickoff: { fitW: 0.35, tags: { pick: 0.46, cc: 0.34, mob: 0.04, stealth: 0.04 } },
    split: { fitW: 0.50, tags: { push: 0.48, mob: 0.10, early: 0.10, dps: 0.06 } },
  };

  function archPickBonus(h, archId) {
    const spec = ARCH_SELECT[archId];
    if (!spec) return 0;
    let b = spec.fitW * NS.heroArchFit(h, archId);
    for (const t of Object.keys(spec.tags)) if ((h.tags || []).indexOf(t) !== -1) b += spec.tags[t];
    return b;
  }

  NS.synergyLabel = function synergyLabel(a, b) {
    const A = (t) => a.tags.indexOf(t) !== -1, B = (t) => b.tags.indexOf(t) !== -1;
    if ((A('engage') && B('aoe')) || (B('engage') && A('aoe'))) return 'engage + AoE';
    if (((A('heal') || A('peel')) && B('dps')) || ((B('heal') || B('peel')) && A('dps'))) return 'peel + hypercarry';
    if ((A('cc') && B('burst')) || (B('cc') && A('burst'))) return 'CC + burst';
    if ((A('tank') && B('poke')) || (B('tank') && A('poke'))) return 'frontline + poke';
    if ((A('mob') && B('engage')) || (B('mob') && A('engage'))) return 'mob + engage';
    if ((A('antiheal') && (B('sustain') || B('heal'))) || (B('antiheal') && (A('sustain') || A('heal')))) return 'anti-heal + sustain';
    if ((A('tank') && B('burst')) || (B('tank') && A('burst'))) return 'tank + burst';
    const hs = NS.hubSynergyBetween ? NS.hubSynergyBetween(a.slug, b.slug) : null;
    if (hs && (hs.score || hs.allyTip)) return 'sinergi MLBBHub';
    return 'saling melengkapi';
  };

  // ---------- per-slot recommendations (live draft assistant) ----------
  NS.recommendForSlot = function recommendForSlot(lane, allySlots, enemySlugs) {
    const slotIdx = NS.LANE_ORDER.indexOf(lane);
    const enemies = (enemySlugs || []).filter(Boolean);
    const allyHeroes = (allySlots || []).map((s, i) => (i === slotIdx || !s ? null : NS.hero(s))).filter(Boolean);
    const picked = new Set([...allyHeroes.map((h) => h.slug), ...enemies]);
    const tw = NS.threatWeights(enemies);
    const enemyProfile = NS.teamProfile(enemies);
    let archId = null;
    if (allyHeroes.length >= 2) {
      const p = NS.teamProfile(allyHeroes.map((h) => h.slug));
      archId = p.archetypes[0] ? p.archetypes[0].id : null;
    }
    const has = (t) => allyHeroes.some((h) => h.tags.indexOf(t) !== -1);
    const tankCount = allyHeroes.filter((h) => h.tags.indexOf('tank') !== -1).length;
    const ccCount = allyHeroes.filter((h) => h.tags.indexOf('cc') !== -1).length;
    const coreCount = allyHeroes.filter((h) => h.tags.indexOf('dps') !== -1 || h.tags.indexOf('burst') !== -1).length;
    const physC = allyHeroes.filter((h) => h.dmg !== 'magic' && h.dmg !== 'mixed').length;
    const magC = allyHeroes.filter((h) => h.dmg === 'magic' || h.dmg === 'mixed').length;
    const enemySustain = (enemyProfile.counts.heal || 0) + (enemyProfile.counts.sustain || 0);
    const ctx = { enemySlugs: enemies, tw, picked };
    const results = [];
    for (const h of NS.data.heroes) {
      if (picked.has(h.slug)) continue;
      if (NS.laneFit(h, lane) < 0.5) continue;
      const s = singleScore(h, lane, archId, ctx);
      let needBonus = 0;
      const needReasons = [];
      if (allyHeroes.length >= 1) {
        if (h.tags.indexOf('tank') !== -1 && tankCount === 0) { needBonus += 0.12; needReasons.push('Mengisi frontline tank yang belum ada'); }
        if (h.tags.indexOf('cc') !== -1 && ccCount < 2) needBonus += 0.05;
        if (coreCount < 2 && (h.tags.indexOf('dps') !== -1 || h.tags.indexOf('burst') !== -1)) needBonus += 0.05;
        if (allyHeroes.length >= 2) {
          if (magC <= physC && (h.dmg === 'magic' || h.dmg === 'mixed')) { needBonus += 0.07; needReasons.push('Menambah damage magic agar tidak mudah di-counter armor'); }
          if (physC < magC && (h.dmg === 'physical' || h.dmg === 'mixed')) { needBonus += 0.05; needReasons.push('Menambah damage fisik'); }
          if (enemySustain >= 2 && h.tags.indexOf('antiheal') !== -1 && !has('antiheal')) { needBonus += 0.08; needReasons.push('Anti-heal bawaan vs tim musuh yang kaya sustain'); }
        }
      }
      let synSum = 0, bestSyn = 0, synMate = null;
      for (const a of allyHeroes) {
        const v = NS.pairSynergy(h, a);
        synSum += v;
        if (v > bestSyn) { bestSyn = v; synMate = a; }
      }
      const synAvg = allyHeroes.length ? synSum / allyHeroes.length : 0;
      const raw = s.raw + needBonus + 0.9 * synAvg;
      const reasons = [];
      const positives = s.ve.perEnemy.filter((e) => e.edge > 0.08).sort((a, b) => b.edge - a.edge).slice(0, 2);
      for (const p of positives) {
        const eh = NS.hero(p.slug);
        const src = p.votes ? p.votes + ' vote komunitas' + (p.hubPp ? ' + ' + p.hubPp.toFixed(1) + 'pp WR' : '')
          : p.hubPp ? '+' + p.hubPp.toFixed(1) + 'pp WR (statistik MLBBHub)'
          : p.hubKind === 'official' ? 'counter resmi' : 'estimasi peran';
        reasons.push('Counter ' + eh.name + ': edge +' + Math.round(p.edge * 100) + '% (' + src + ')');
      }
      const metaTier = h.mlbbggTier || (h.hub && h.hub.tier);
      if (metaTier && s.power >= 0.12) {
        const src = h.mlbbggTier ? 'mlbb.gg' : 'MLBBHub';
        let m = 'Meta ' + metaTier + '-tier (' + src + (h.hub && h.hub.wr != null ? ', WR ' + h.hub.wr.toFixed(1) + '%' : '') + ')';
        const pk = h.hub && h.hub.patch && h.hub.patch.k;
        if (pk === 'buff') m += ' | di-buff patch ' + (NS.data.hubMeta.patchVersion || '');
        else if (pk === 'nerf') m += ' | kena nerf';
        reasons.push(m);
      }
      const topRisk = s.ve.perEnemy.filter((e) => e.risk > 0.15).sort((a, b) => b.risk - a.risk)[0];
      if (topRisk) reasons.push('Waspada ' + NS.hero(topRisk.slug).name + ': hero musuh ini punya edge balik');
      if (needReasons.length) reasons.push(needReasons[0]);
      if (bestSyn > 0 && synMate) reasons.push('Sinergi dengan ' + synMate.name + ' (' + NS.synergyLabel(h, synMate) + ')');
      if (s.lf >= 1) reasons.push('Spesialis ' + NS.LANES[lane].name);
      if (!reasons.length) reasons.push('Pilihan solid untuk melengkapi komposisi');
      results.push({
        hero: h, score: Math.round(clamp(50 + 75 * raw, 1, 99)), raw,
        edge: s.ve.edge, risk: s.ve.risk, reasons: reasons.slice(0, 3), perEnemy: s.ve.perEnemy, laneFit: s.lf, power: h.power || 0,
      });
    }
    results.sort((a, b) => b.raw - a.raw || a.hero.name.localeCompare(b.hero.name));
    return results;
  };

  // ---------- team-level scoring ----------
  function teamRaw(pickObjs, enemy, tw, archId, enemyProfile) {
    let eSum = 0, rSum = 0, wSum = 0;
    let bestPair = null, worstPair = null;
    for (const a of pickObjs) {
      for (const e of enemy) {
        const w = tw.map.get(e) || 1;
        const m = NS.matchup(a.slug, e);
        const r = NS.matchup(e, a.slug);
        const risk = Math.max(0, r.edge);
        eSum += w * m.edge; rSum += w * risk; wSum += w;
        if (!bestPair || m.edge > bestPair.edge) bestPair = { ally: a, enemy: NS.hero(e), edge: m.edge, votes: m.votes };
        if (!worstPair || risk > worstPair.risk) worstPair = { ally: a, enemy: NS.hero(e), risk, reverseVotes: r.votes };
      }
    }
    const matchupAvg = pickObjs.length && enemy.length ? eSum / (pickObjs.length * wSum) : 0;
    const riskAvg = pickObjs.length && enemy.length ? rSum / (pickObjs.length * wSum) : 0;
    const archAvg = pickObjs.length ? pickObjs.reduce((s, h) => s + NS.heroArchFit(h, archId), 0) / pickObjs.length : 0;
    let synSum = 0, synN = 0;
    for (let i = 0; i < pickObjs.length; i++) {
      for (let j = i + 1; j < pickObjs.length; j++) { synSum += NS.pairSynergy(pickObjs[i], pickObjs[j]); synN++; }
    }
    const synAvg = synN ? synSum / synN : 0;
    const metaAvg = pickObjs.length ? pickObjs.reduce((s, h) => s + (h.power || 0), 0) / pickObjs.length : 0;
    const comp = NS.compositionReview(pickObjs, enemyProfile);
    const identity = NS.archetypeIdentity(pickObjs, archId);
    // Blend per-hero archetype fit with the lineup's gameplay identity (tag counts) so
    // team score reflects how well the 5 heroes execute the selected gameplan.
    const styleFit = archId ? 0.58 * archAvg + 0.42 * identity.score : archAvg;
    const raw = 0.54 * matchupAvg - 0.28 * riskAvg + 0.28 * (styleFit - 0.3) + 0.85 * synAvg + comp.bonus + 0.24 * (metaAvg - META_BASE);
    return {
      raw, matchupAvg, riskAvg, archAvg, synAvg, metaAvg, comp, identity, styleFit,
      teamScore: Math.round(clamp(55 + 70 * raw, 1, 99)),
      edgePct: Math.round(matchupAvg * 100), riskPct: Math.round(riskAvg * 100),
      bestPair, worstPair,
    };
  }

  NS.archetypeWhy = function archetypeWhy(archId, p, threats) {
    if (!p || !p.count) return 'Belum ada hero musuh yang dipilih — rekomendasi memakai archetype standar.';
    const n = p.count;
    const share = (t) => Math.round((100 * (p.counts[t] || 0)) / n);
    const squishy = p.heroes.filter((h) => NS.isSquishy(h)).length;
    switch (archId) {
      case 'dive':
        return (threats[0] ? threats[0].hero.name : 'Carry musuh') + ' adalah ancaman utama, tapi tim musuh hanya punya ' + (p.counts.tank || 0) + ' hero tanky dan ' + (p.counts.cc || 0) + ' hard CC — backline rapuh mereka bisa di-dive sebelum fight dimulai.';
      case 'poke':
        return 'Musuh minim mobilitas (' + share('mob') + '% hero mobile) dan sustain (' + Math.round((share('heal') + share('sustain'))) + '%) — poke dan zoning akan memaksa mereka recall terus.';
      case 'engage':
        return 'Formasi musuh tidak punya banyak alat kabur; satu inisiasi AoE yang kena akan mengunci fight dan menghapus carry mereka.';
      case 'protect':
        return 'Musuh mengandalkan ' + (p.counts.burst || 0) + ' hero burst dan ' + (p.counts.pick || 0) + ' pick-off (mis. ' + (threats[0] ? threats[0].hero.name : '-') + '). Amankan carry kita dan balas saat mereka masuk.';
      case 'pickoff':
        return squishy + ' hero rapuh di tim musuh — tangkap satu per satu dari flank lalu main 5v4 sebelum objective.';
      case 'split':
        return 'Musuh punya ' + (p.counts.engage || 0) + ' hero engage — hindari fight terbuka 5v5 dan menangkan lewat tekanan lane serta makro.';
      default:
        return '';
    }
  };

  function heroReasons(h, lane, archId, ve, allies, enemyNames) {
    const out = [];
    const arch = archId ? NS.archById(archId) : null;
    const fitTags = archId ? NS.heroArchTags(h, archId).slice(0, 3) : [];
    if (arch && fitTags.length) {
      const labels = fitTags.map((t) => (NS.data.tagLabels && NS.data.tagLabels[t]) || t);
      const pct = Math.round(NS.heroArchFit(h, archId) * 100);
      out.push('Cocok ' + arch.name + ': ' + labels.join(' + ') + ' · fit ' + pct + '%');
    }
    const metaTier2 = h.mlbbggTier || (h.hub && h.hub.tier);
    if (metaTier2) {
      const src2 = h.mlbbggTier ? 'mlbb.gg' : 'MLBBHub';
      let metaLine = 'Meta ' + metaTier2 + '-tier (' + src2 + ')' + (h.hub && h.hub.wr != null ? ' | WR ' + h.hub.wr.toFixed(1) + '%' : '');
      const pk = h.hub && h.hub.patch && h.hub.patch.k;
      if (pk === 'buff') metaLine += ' | di-buff patch ' + (NS.data.hubMeta.patchVersion || '');
      else if (pk === 'nerf') metaLine += ' | kena nerf';
      out.push(metaLine);
    }
    const positives = ve.perEnemy.filter((e) => e.edge > 0.06).sort((a, b) => b.edge - a.edge).slice(0, fitTags.length ? 1 : 2);
    for (const p of positives) {
      const eh = NS.hero(p.slug);
      if (p.votes) out.push('Counter ' + eh.name + ': ' + p.votes + ' vote komunitas' + (p.hubPp ? ' + ' + p.hubPp.toFixed(1) + 'pp WR' : '') + ' (edge +' + Math.round(p.edge * 100) + '%)');
      else if (p.hubPp) out.push('Counter ' + eh.name + ': +' + p.hubPp.toFixed(1) + 'pp WR (statistik MLBBHub, edge +' + Math.round(p.edge * 100) + '%)');
      else out.push('Unggul vs ' + eh.name + (p.hubKind === 'official' ? ' (counter resmi)' : ' (estimasi peran)') + ' +' + Math.round(p.edge * 100) + '%');
    }
    const topRisk = ve.perEnemy.filter((e) => e.risk > 0.12).sort((a, b) => b.risk - a.risk)[0];
    if (topRisk) {
      const rr = NS.hero(topRisk.slug);
      out.push('Waspada ' + rr.name + ': ' + (topRisk.hubReversePp ? '+' + topRisk.hubReversePp.toFixed(1) + 'pp WR untuk ' + rr.name : 'punya edge balik +' + Math.round(topRisk.risk * 100) + '%'));
    }
    let bestMate = null, bestV = 0;
    for (const a of allies) {
      if (!a || a.slug === h.slug) continue;
      const v = NS.pairSynergy(h, a);
      if (v > bestV) { bestV = v; bestMate = a; }
    }
    if (bestMate) out.push('Sinergi dengan ' + bestMate.name + ' (' + NS.synergyLabel(h, bestMate) + ')');
    const lf = NS.laneFit(h, lane);
    if (lf >= 1 && out.length < 5) out.push('Spesialis ' + NS.LANES[lane].name + ' · peran: ' + NS.archRoleLabel(h, archId));
    return out.slice(0, 5);
  }

  NS.buildProposal = function buildProposal(archId, enemy, enemyProfile, tw, locked) {
    const arch = NS.archById(archId);
    const ctx = { enemySlugs: enemy, tw, picked: new Set([...enemy, ...locked.filter(Boolean)]) };
    const banned = new Set([...enemy, ...locked.filter(Boolean)]);
    const BEAM = 28;
    const expandOrder = ['roam', 'jungle', 'mid', 'gold', 'exp'];
    let beam = [{ picks: [], score: 0, set: new Set(locked.filter(Boolean)) }];
    for (const lane of expandOrder) {
      const idx = NS.LANE_ORDER.indexOf(lane);
      const next = [];
      if (locked[idx]) {
        const h = NS.hero(locked[idx]);
        if (!h) continue;
        const lockedBonus = archPickBonus(h, archId);
        for (const st of beam) {
          const s = singleScore(h, lane, archId, ctx);
          let syn = 0;
          for (const p of st.picks) syn += NS.pairSynergy(h, NS.hero(p.slug));
          next.push({ picks: st.picks.concat([{ lane, slug: h.slug, locked: true }]), score: st.score + s.raw + lockedBonus + syn, set: st.set });
        }
      } else {
        let cands = [];
        for (const h of NS.data.heroes) {
          if (banned.has(h.slug)) continue;
          // Tim 5-hero: hanya hero lane utama agar rekomendasi benar-benar natural di lane itu.
          // Hero flex tetap muncul di opsi rekomendasi slot (atas), bukan di susunan tim inti.
          if (NS.laneFit(h, lane) < 1) continue;
          cands.push({ h, bs: singleScore(h, lane, archId, ctx).raw + archPickBonus(h, archId) });
        }
        // Fallback aman jika semua hero utama lane tidak tersedia.
        if (!cands.length) {
          for (const h of NS.data.heroes) {
            if (banned.has(h.slug)) continue;
            if (NS.laneFit(h, lane) < 0.5) continue;
            cands.push({ h, bs: singleScore(h, lane, archId, ctx).raw + archPickBonus(h, archId) });
          }
        }
        cands.sort((a, b) => b.bs - a.bs || a.h.name.localeCompare(b.h.name));
        const top = cands.slice(0, 22);
        for (const st of beam) {
          for (const c of top) {
            if (st.set.has(c.h.slug)) continue;
            let syn = 0;
            for (const p of st.picks) syn += NS.pairSynergy(c.h, NS.hero(p.slug));
            const set2 = new Set(st.set); set2.add(c.h.slug);
            next.push({ picks: st.picks.concat([{ lane, slug: c.h.slug }]), score: st.score + c.bs + syn, set: set2 });
          }
        }
      }
      next.sort((a, b) => b.score - a.score || (a.picks[a.picks.length - 1].slug < b.picks[b.picks.length - 1].slug ? -1 : 1));
      const seen = new Set();
      const pruned = [];
      for (const st of next) {
        const key = NS.LANE_ORDER.map((l) => { const p = st.picks.find((x) => x.lane === l); return p ? p.slug : '-'; }).join('|');
        if (seen.has(key)) continue;
        seen.add(key); pruned.push(st);
        if (pruned.length >= BEAM) break;
      }
      beam = pruned;
    }
    if (!beam.length) return null;
    const ranked = beam.map((st) => {
      const byLane = NS.LANE_ORDER.map((l) => st.picks.find((p) => p.lane === l)).filter(Boolean);
      const objs = byLane.map((p) => NS.hero(p.slug));
      const stats = teamRaw(objs, enemy, tw, archId, enemyProfile);
      return { st, byLane, objs, stats, final: st.score + 1.5 * stats.comp.bonus + 0.6 * stats.identity.score };
    }).sort((a, b) => b.final - a.final);
    const best = ranked[0];
    const pickObjs = best.objs;
    const slots = best.byLane.map((p) => {
      const h = NS.hero(p.slug);
      const ve = vsEnemy(h, enemy, tw);
      const sc = singleScore(h, p.lane, archId, ctx);
      const counters = ve.perEnemy.filter((e) => e.edge > 0.06).sort((a, b) => b.edge - a.edge).slice(0, 3).map((e) => ({ name: NS.hero(e.slug).name, slug: e.slug, edge: e.edge, votes: e.votes, hubPp: e.hubPp, source: e.source }));
      const risks = ve.perEnemy.filter((e) => e.risk > 0.1).sort((a, b) => b.risk - a.risk).slice(0, 2).map((e) => ({ name: NS.hero(e.slug).name, slug: e.slug, risk: e.risk, reverseVotes: e.reverse, hubPp: e.hubReversePp, source: e.source }));
      return {
        lane: p.lane, locked: !!p.locked, slug: h.slug, hero: h,
        role: NS.archRoleLabel(h, archId),
        score: Math.round(clamp(55 + 80 * sc.raw, 1, 99)),
        reasons: heroReasons(h, p.lane, archId, ve, pickObjs, enemy),
        counters, risks, archFit: Math.round(sc.archFit * 100),
      };
    });
    const matrix = slots.map((s) => enemy.map((e) => {
      const m = NS.matchup(s.slug, e);
      return { edge: m.edge, votes: m.votes, reverse: m.reverse, source: m.source, hubPp: m.hubPp, hubReversePp: m.hubReversePp };
    }));
    return {
      archId, archName: arch.name, tagline: arch.tagline,
      why: NS.archetypeWhy(archId, enemyProfile, tw.threats),
      slots, teamScore: best.stats.teamScore, stats: best.stats,
      compNotes: best.stats.comp.notes, identity: best.stats.identity, matrix,
      gameplan: NS.buildGameplan(pickObjs, arch, enemyProfile, tw.threats),
    };
  };

  NS.recommendTeams = function recommendTeams(enemySlugs, allySlots, opts) {
    opts = opts || {};
    const enemy = (enemySlugs || []).filter(Boolean);
    const enemyProfile = NS.teamProfile(enemy);
    const tw = NS.threatWeights(enemy);
    const locked = opts.lockAllies === false ? [null, null, null, null, null] : (allySlots || []).slice(0, 5).map((s) => s || null);
    const ranked = NS.ARCHETYPES.map((a) => ({ id: a.id, bonus: NS.archetypeAnswerBonus(a.id, enemyProfile) }))
      .sort((x, y) => y.bonus - x.bonus);
    // Return every gameplay identity so Pick-off, Dive/Burst, Split/Macro, etc.
    // can each be inspected; strongest evaluated lineup is shown first.
    const proposals = ranked.map((x) => {
      const pr = NS.buildProposal(x.id, enemy, enemyProfile, tw, locked);
      return pr ? Object.assign(pr, { answerBonus: x.bonus }) : null;
    }).filter(Boolean).sort((a, b) => b.teamScore - a.teamScore || b.answerBonus - a.answerBonus);
    return { enemy: { slugs: enemy, profile: enemyProfile, threats: tw.threats }, proposals };
  };

  // ---------- evaluate the user's current ally draft ----------
  NS.evaluateTeam = function evaluateTeam(allySlots, enemySlugs) {
    const enemy = (enemySlugs || []).filter(Boolean);
    const slots = (allySlots || []).slice(0, 5);
    const filled = [];
    slots.forEach((s, i) => { if (s) filled.push(NS.hero(s)); });
    if (!filled.length) return null;
    const enemyProfile = NS.teamProfile(enemy);
    const tw = NS.threatWeights(enemy);
    const teamProfile = NS.teamProfile(filled.map((h) => h.slug));
    const archId = teamProfile.archetypes[0] ? teamProfile.archetypes[0].id : 'engage';
    const stats = teamRaw(filled, enemy, tw, archId, enemyProfile);
    const picked = new Set([...slots.filter(Boolean), ...enemy]);
    const ctx = { enemySlugs: enemy, tw, picked };
    // swap suggestions per filled slot
    const swaps = [];
    slots.forEach((s, i) => {
      if (!s) return;
      const lane = NS.LANE_ORDER[i];
      const current = NS.hero(s);
      const rest = filled.filter((h) => h.slug !== s);
      const curRaw = singleScore(current, lane, archId, ctx).raw;
      const alts = [];
      for (const h of NS.data.heroes) {
        if (picked.has(h.slug)) continue;
        if (NS.laneFit(h, lane) < 0.5) continue;
        let delta = singleScore(h, lane, archId, ctx).raw - curRaw;
        for (const a of rest) delta += 0.9 * (NS.pairSynergy(h, a) - NS.pairSynergy(current, a));
        alts.push({ hero: h, delta });
      }
      alts.sort((a, b) => b.delta - a.delta);
      if (alts.length && alts[0].delta > 0.03) {
        swaps.push({ lane, current, gain: alts[0].delta, options: alts.slice(0, 3) });
      }
    });
    // Verdict compares the actual matchup part (counter edge vs risk) instead of the whole score,
    // so a meta-strong lineup that does not answer the enemy comp is not called a counter.
    const counterTerm = 0.54 * stats.matchupAvg - 0.28 * stats.riskAvg;
    stats.counterTerm = counterTerm;
    let verdict = 'Seimbang';
    if (enemy.length) {
      if (counterTerm >= 0.01 && stats.matchupAvg > 0.02) verdict = 'Counter unggul';
      else if (counterTerm < -0.008 || stats.raw < 0.05) verdict = 'Kurang cocok — perlu ganti pick';
      else verdict = 'Seimbang';
    }
    const matrix = slots.map((s) => enemy.map((e) => {
      if (!s) return null;
      const m = NS.matchup(s, e);
      return { edge: m.edge, votes: m.votes, reverse: m.reverse, source: m.source, hubPp: m.hubPp, hubReversePp: m.hubReversePp };
    }));
    return {
      profile: teamProfile, archId, archName: archId ? NS.archById(archId).name : '-',
      teamScore: stats.teamScore, stats, verdict, edgePct: stats.edgePct, riskPct: stats.riskPct,
      compNotes: stats.comp.notes, weaknesses: teamProfile.weaknesses, matrix, swaps,
      complete: filled.length === 5,
    };
  };

  // Ringkasan singkat saat draft 5v5 lengkap: kelebihan, kelemahan, dan cara main.
  NS.allyBrief = function allyBrief(allySlots, enemySlugs) {
    const allies = (allySlots || []).map((s) => (s ? NS.hero(s) : null)).filter(Boolean);
    const enemy = (enemySlugs || []).filter(Boolean);
    if (allies.length < 5) return null;
    const p = NS.teamProfile(allies.map((h) => h.slug));
    const ep = enemy.length ? NS.teamProfile(enemy) : null;
    const has = (t) => allies.some((h) => (h.tags || []).indexOf(t) !== -1);
    const count = (t) => allies.filter((h) => (h.tags || []).indexOf(t) !== -1).length;
    const byTag = (t) => allies.filter((h) => (h.tags || []).indexOf(t) !== -1);
    const names = (arr, n) => arr.slice(0, n || 2).map((h) => h.name).join(', ');
    const strengths = [];
    const weak = [];
    const gameplay = [];

    if (p.counts.tank >= 1) strengths.push('Punya frontline (' + names(byTag('tank')) + ') untuk buka fight dan terima damage.');
    if (p.counts.cc >= 2) strengths.push('Kontrol crowd control cukup (' + p.counts.cc + ' hero CC) untuk mengunci target.');
    if (p.counts.burst >= 2) strengths.push('Potensi burst tinggi (' + names(byTag('burst')) + ') untuk menghapus hero penting cepat.');
    if (p.counts.dps >= 2) strengths.push('Damage lanjutan kuat (' + names(byTag('dps')) + ') untuk teamfight panjang.');
    if ((p.counts.sustain || 0) + (p.counts.heal || 0) >= 1) strengths.push('Ada sustain/heal (' + names(byTag('sustain').concat(byTag('heal'))) + ') untuk menahan fight lebih lama.');
    if ((p.counts.pick || 0) >= 1) strengths.push('Punya alat pick-off (' + names(byTag('pick')) + ') untuk menangkap target yang salah posisi.');
    if ((p.counts.engage || 0) >= 1) strengths.push('Ada inisiator engage (' + names(byTag('engage')) + ') untuk memulai war dengan rapi.');
    if (p.phys > 0 && p.mag > 0) strengths.push('Damage campuran fisik/magic, lebih sulit di-counter satu jenis defense.');
    if (!strengths.length) strengths.push('Komposisi cukup fleksibel, tapi butuh eksekusi dan timing yang rapi.');

    // weaknesses: use profile weaknesses first, then add practical ones
    for (const w of (p.weaknesses || []).slice(0, 3)) weak.push(w);
    if (ep) {
      const enemySustain = (ep.counts.heal || 0) + (ep.counts.sustain || 0);
      if (enemySustain >= 2 && !has('antiheal')) weak.push('Musuh punya sustain tinggi; tanpa anti-heal, fight akan panjang dan merugikan.');
      if ((ep.counts.cc || 0) >= 3 && !has('immune')) weak.push('Musuh punya banyak CC; positioning dan timing spell harus disiplin.');
    }
    if (!weak.length) weak.push('Tidak ada kelemahan fatal yang mencolok; tetap jaga posisi dan objektif.');

    // gameplay tips
    const arch = NS.archById(p.archetypes[0] ? p.archetypes[0].id : 'engage');
    const marks = byTag('dps').filter((h) => h.roles && h.roles.indexOf('Marksman') !== -1);
    const carry = marks[0] || byTag('dps')[0] || byTag('burst')[0] || null;
    const tank = byTag('tank')[0] || byTag('engage')[0] || null;
    const supp = allies.find((h) => h.roles && h.roles.indexOf('Support') !== -1 && (!tank || h.slug !== tank.slug)) || byTag('peel')[0] || null;
    const jung = allies.find((h) => (h.tags || []).indexOf('mob') !== -1 && (h.tags || []).indexOf('burst') !== -1) || byTag('pick')[0] || null;

    if (carry && p.counts.late >= 2) gameplay.push('Early game: main aman, jangan dipaksa war. Prioritaskan farm untuk ' + carry.name + ' sampai item inti jadi.');
    else if (p.counts.early >= 2) gameplay.push('Early game: manfaatkan power spike awal. Tekan lane/objective cepat sebelum musuh scaling.');
    else gameplay.push('Early game: ambil farm aman, jangan overextend tanpa visi; tukar objektif hanya saat skill utama siap.');

    if (tank && carry) gameplay.push('Teamfight: ' + tank.name + ' buka/inisiasi dulu, ' + carry.name + ' masuk belakangan dan jaga jarak aman.');
    else if (tank) gameplay.push('Teamfight: biarkan ' + tank.name + ' masuk duluan untuk menyerap skill musuh sebelum core damage masuk.');
    else if (carry) gameplay.push('Teamfight: lindungi ' + carry.name + '; jangan mulai fight tanpa frontline/peel yang jelas.');

    // combo tip from best synergy pair
    let bestPair = null, bestV = 0;
    for (let i = 0; i < allies.length; i++) {
      for (let j = i + 1; j < allies.length; j++) {
        const v = NS.pairSynergy(allies[i], allies[j]);
        if (v > bestV) { bestV = v; bestPair = [allies[i], allies[j]]; }
      }
    }
    if (bestPair && bestV > 0.06) gameplay.push('Combo kunci: ' + bestPair[0].name + ' + ' + bestPair[1].name + ' (' + NS.synergyLabel(bestPair[0], bestPair[1]) + ') — pakai CC/setup dulu, lalu damage lanjutan.');
    if (jung) gameplay.push('Rotasi: ' + jung.name + ' cari pick-off/tempo objektif; jangan war 5v5 buta tanpa info musuh.');
    if (arch) gameplay.push('Pola menang: ' + arch.name + ' — ' + (arch.plan && arch.plan.mid ? arch.plan.mid : arch.tagline));

    return {
      complete: allies.length === 5 && enemy.length === 5,
      archName: arch ? arch.name : (p.playstyle && p.playstyle.name) || '-',
      strengths: strengths.slice(0, 4),
      weaknesses: weak.slice(0, 4),
      gameplay: gameplay.slice(0, 5),
    };
  };

  // Structured counter recommendation for the AI panel: Best / Alternative / Situational tiers,
  // each enriched with an effectiveness level and a matchup-specific gameplan vs the top enemy.
  NS.counterRecommendations = function counterRecommendations(lane, allySlots, enemySlugs) {
    const list = NS.recommendForSlot(lane, allySlots, enemySlugs);
    const enriched = list.map((r, i) => {
      const per = (r.perEnemy || []).slice().sort((a, b) => b.edge - a.edge);
      const top = per[0] || null;
      const topHero = top ? NS.hero(top.slug) : null;
      return Object.assign({}, r, {
        rank: i + 1,
        level: NS.effectiveness(r.score),
        topEnemy: topHero,
        topEdge: top ? top.edge : 0,
        topInfo: top || null,
        plan: NS.matchupPlan(r.hero.slug, topHero ? topHero.slug : null),
      });
    });
    return {
      all: enriched,
      best: enriched.slice(0, 2),
      alternative: enriched.slice(2, 5),
      situational: enriched.slice(5, 8),
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
