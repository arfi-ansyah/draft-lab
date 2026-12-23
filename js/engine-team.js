// engine-team.js — lane fit, archetype fit, synergy, team profile, threat analysis, gameplans.
(function (root) {
  'use strict';
  const NS = root.MLBBDraft = root.MLBBDraft || {};
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  NS.clamp = NS.clamp || clamp;

  // Lane fit: MLBBHub primary lane = 1, flex lane = 0.84, hand-authored secondary lane = 0.66, off-lane = 0.1.
  NS.laneFit = function laneFit(h, lane) {
    if (!h) return 0;
    const idx = h.lanes.indexOf(lane);
    if (idx === 0) return 1;
    if (idx > 0) return 0.84;
    if (h.metaLanes && h.metaLanes.indexOf(lane) !== -1) return 0.66;
    return 0.1;
  };

  NS.archById = function archById(id) {
    return NS.ARCHETYPES.find((a) => a.id === id) || null;
  };

  NS.heroArchFit = function heroArchFit(h, archId) {
    const arch = NS.archById(archId);
    if (!arch || !h) return 0;
    let sum = 0;
    for (const tag of Object.keys(arch.tags)) {
      if (h.tags.indexOf(tag) !== -1) sum += arch.tags[tag];
    }
    return clamp(sum / arch.max, 0, 1);
  };

  NS.bestArchFit = function bestArchFit(h) {
    let best = 0;
    for (const a of NS.ARCHETYPES) best = Math.max(best, NS.heroArchFit(h, a.id));
    return best;
  };

  NS.heroArchTags = function heroArchTags(h, archId) {
    const arch = NS.archById(archId);
    if (!arch || !h) return [];
    return Object.keys(arch.tags)
      .filter((t) => (h.tags || []).indexOf(t) !== -1)
      .sort((a, b) => arch.tags[b] - arch.tags[a]);
  };

  // How well a 5-hero lineup expresses an archetype's gameplay identity (0..1).
  // Used by the team optimizer and shown as the AI's composition reasoning.
  NS.archetypeIdentity = function archetypeIdentity(items, archId) {
    const hs = (items || []).map((x) => (typeof x === 'string' ? NS.hero(x) : x)).filter(Boolean);
    const has = (h, t) => (h.tags || []).indexOf(t) !== -1;
    const count = (fn) => hs.filter(fn).length;
    const c = (t) => count((h) => has(h, t));
    const minCap = (x, n) => Math.min(1, x / n);
    const out = { score: 0, notes: [], missing: [] };
    if (!hs.length) { out.missing.push('Belum ada hero.'); return out; }

    if (archId === 'engage') {
      const eng = c('engage'), aoe = c('aoe'), cc = c('cc'), tank = c('tank');
      let score = 0.45 * minCap(eng, 2) + 0.25 * minCap(aoe, 2) + 0.15 * minCap(cc, 3) + 0.15 * minCap(tank, 1);
      if (!eng) { score *= 0.55; out.missing.push('Belum ada hero engage sebagai pembuka fight.'); }
      if (aoe < 2) out.missing.push('Butuh minimal 2 hero AoE untuk follow-up wombo.');
      if (eng) out.notes.push('Inisiasi: ' + eng + ' hero engage');
      if (aoe) out.notes.push('Damage area: ' + aoe + ' hero AoE');
      if (tank) out.notes.push('Frontline: ' + tank + ' hero tanky');
      out.score = score;
    } else if (archId === 'dive') {
      const burst = c('burst'), mob = c('mob'), pick = c('pick'), extra = count((h) => has(h, 'stealth') || has(h, 'immune'));
      let score = 0.42 * minCap(burst, 3) + 0.33 * minCap(mob, 3) + 0.15 * minCap(pick, 2) + 0.10 * minCap(extra, 2);
      if (burst < 2) { score *= 0.6; out.missing.push('Kurang eksekutor burst untuk dive backline.'); }
      if (mob < 2) out.missing.push('Butuh lebih banyak hero mobile untuk masuk-keluar fight.');
      if (burst) out.notes.push('Eksekutor burst: ' + burst + ' hero burst');
      if (mob) out.notes.push('Mobilitas dive: ' + mob + ' hero mobile');
      out.score = score;
    } else if (archId === 'poke') {
      const poke = c('poke'), zone = c('zone'), aoe = c('aoe'), glob = c('global');
      let score = 0.55 * minCap(poke, 2) + 0.25 * minCap(zone, 2) + 0.20 * minCap(aoe, 2) + 0.05 * minCap(glob, 1);
      if (poke < 2) { score *= 0.6; out.missing.push('Butuh minimal 2 hero poke untuk menekan HP musuh dari jauh.'); }
      if (zone + aoe < 2) out.missing.push('Kurang hero zoning/AoE untuk menguasai area objektif.');
      if (poke) out.notes.push('Sumber poke: ' + poke + ' hero poke');
      if (zone) out.notes.push('Zoning: ' + zone + ' hero area');
      out.score = Math.min(1, score);
    } else if (archId === 'protect') {
      const save = count((h) => has(h, 'peel') || has(h, 'heal'));
      const dps = c('dps'), late = c('late'), immune = c('immune');
      let score = 0.36 * minCap(save, 1) + 0.34 * minCap(dps, 2) + 0.20 * minCap(late, 2) + 0.10 * minCap(immune, 1);
      if (!save) { score *= 0.6; out.missing.push('Belum ada support peel/heal untuk menjaga carry.'); }
      if (dps < 2) out.missing.push('Butuh minimal 2 damage dealer berkelanjutan.');
      if (save) out.notes.push('Pelindung carry: ' + save + ' hero peel/heal');
      if (dps) out.notes.push('Hypercarry: ' + dps + ' hero sustained DPS');
      if (late) out.notes.push('Scaling: ' + late + ' hero late game');
      out.score = Math.min(1, score);
    } else if (archId === 'pickoff') {
      const pick = c('pick'), cc = c('cc'), mob = c('mob');
      let score = 0.50 * minCap(pick, 2) + 0.30 * minCap(cc, 3) + 0.20 * minCap(mob, 2);
      if (pick < 2) { score *= 0.65; out.missing.push('Butuh minimal 2 hero pick-off untuk memulai tangkapan.'); }
      if (cc < 2) out.missing.push('Kurang hard CC untuk mengunci target terpisah.');
      if (pick) out.notes.push('Pengunci pick-off: ' + pick + ' hero pick-off');
      if (cc) out.notes.push('Rantai CC: ' + cc + ' hero hard CC');
      out.score = score;
    } else if (archId === 'split') {
      const push = c('push'), mob = c('mob'), early = c('early');
      let score = 0.58 * minCap(push, 3) + 0.22 * minCap(mob, 3) + 0.20 * minCap(early, 1);
      if (push < 2) { score *= 0.6; out.missing.push('Butuh minimal 2 hero split push untuk menekan lane.'); }
      if (mob < 2) out.missing.push('Kurang mobilitas untuk rotasi antar lane.');
      if (push) out.notes.push('Tekanan lane: ' + push + ' hero split push');
      if (mob) out.notes.push('Rotasi cepat: ' + mob + ' hero mobile');
      if (early) out.notes.push('Tekanan early: ' + early + ' hero early game');
      out.score = score;
    } else {
      out.score = hs.reduce((s, h) => s + NS.heroArchFit(h, archId), 0) / hs.length;
    }
    out.score = Math.max(0, Math.min(1, out.score));
    out.notes = out.notes.slice(0, 3);
    out.missing = out.missing.slice(0, 2);
    return out;
  };

  NS.pairSynergy = function pairSynergy(a, b) {
    if (!a || !b) return 0;
    const A = (t) => a.tags.indexOf(t) !== -1;
    const B = (t) => b.tags.indexOf(t) !== -1;
    let s = 0;
    if ((A('engage') || B('engage')) && (A('aoe') || B('aoe'))) s += 0.06;
    if (((A('heal') || A('peel')) && B('dps')) || ((B('heal') || B('peel')) && A('dps'))) s += 0.05;
    if ((A('cc') || B('cc')) && (A('burst') || B('burst'))) s += 0.05;
    if ((A('tank') || B('tank')) && (A('poke') || B('poke'))) s += 0.03;
    if ((A('mob') && B('engage')) || (B('mob') && A('engage'))) s += 0.03;
    if ((A('early') && B('late')) || (B('early') && A('late'))) s += 0.02;
    if ((A('antiheal') && (B('sustain') || B('heal'))) || (B('antiheal') && (A('sustain') || A('heal')))) s += 0.03;
    if ((A('tank') && B('burst')) || (B('tank') && A('burst'))) s += 0.03;
    const hs = NS.hubSynergyBetween ? NS.hubSynergyBetween(a.slug, b.slug) : null;
    if (hs) {
      if (hs.score) s += 0.035 * Math.min(1, hs.score / 10);
      if (hs.allyTip) s += 0.02;
    }
    return s;
  };

  // ---------- team profile ----------
  NS.teamProfile = function teamProfile(slugs) {
    const hs = (slugs || []).filter(Boolean).map((s) => NS.hero(s)).filter(Boolean);
    const counts = {};
    for (const t of NS.data.tags) counts[t] = 0;
    let phys = 0, mag = 0;
    for (const h of hs) {
      for (const t of h.tags) counts[t] = (counts[t] || 0) + 1;
      if (h.dmg === 'magic') mag++;
      else if (h.dmg === 'mixed') { phys++; mag++; }
      else phys++;
    }
    const n = hs.length;
    const count = hs.length;
    const frac = (t) => (n ? counts[t] / n : 0);
    const totalDmg = phys + mag || 1;
    const magicShare = mag / totalDmg;
    const dominant = magicShare >= 0.62 ? 'magic' : magicShare <= 0.38 ? 'physical' : 'mixed';
    const archetypes = NS.ARCHETYPES.map((a) => {
      const score = n ? Math.round((hs.reduce((s, h) => s + NS.heroArchFit(h, a.id), 0) / n) * 100) : 0;
      return { id: a.id, name: a.name, tagline: a.tagline, score };
    }).sort((x, y) => y.score - x.score);
    const profile = {
      heroes: hs, slugs: hs.map((h) => h.slug), count: n, counts, phys, mag, magicShare, dominant,
      fronts: counts.tank || 0, cc: counts.cc || 0, archetypes,
      playstyle: archetypes[0], frac,
    };
    profile.weaknesses = NS.profileWeaknesses(profile);
    profile.threats = NS.enemyThreats(hs.map((h) => h.slug));
    profile.items = NS.itemNotes(profile);
    profile.winCondition = NS.winCondition(profile);
    return profile;
  };

  NS.profileWeaknesses = function profileWeaknesses(p) {
    if (!p.count) return [];
    const out = [];
    const n = p.count;
    const share = (t) => (p.counts[t] || 0) / n;
    if (p.counts.tank === 0) out.push('Tidak punya frontline tanky — carry rentan di-dive.');
    else if (p.counts.tank === 1) out.push('Frontline hanya satu hero — fokus tembak tank itu untuk membuka formasi.');
    if (p.magicShare <= 0.15 && p.phys >= 3) out.push('Damage fisik dominan — cukup stack Blade Armor / Antique Cuirass.');
    if (p.magicShare >= 0.8) out.push('Damage hampir seluruhnya magic — Athena\'s Shield / Radiant Armor sangat efektif.');
    if (p.counts.cc === 0) out.push('Tidak ada hard CC — sulit menghentikan dive atau combo.');
    if (p.counts.engage === 0 && p.counts.pick === 0) out.push('Tidak punya pembuka fight (engage/pick-off) — mudah didikte.');
    if (p.counts.early === 0) out.push('Lambat panas di early — bisa ditekan sejak level awal.');
    if (p.counts.late === 0 && p.counts.dps === 0 && p.counts.burst === 0) out.push('Kurang scaling di late game.');
    if (p.counts.mob === 0) out.push('Hero tidak mobile — rentan poke dan zoning.');
    if (p.counts.sustain + p.counts.heal === 0) out.push('Minim sustain/heal — kalah war of attrition.');
    if (share('poke') >= 0.6) out.push('Terlalu mengandalkan poke — mudah diserang dengan dive cepat.');
    if (share('burst') >= 0.6 && p.counts.dps === 0) out.push('Terlalu bergantung burst — setelah combo meleset, damage mereka kosong.');
    return out.slice(0, 5);
  };

  NS.enemyThreats = function enemyThreats(slugs) {
    const hs = (slugs || []).filter(Boolean).map((s) => NS.hero(s)).filter(Boolean);
    const list = hs.map((h) => {
      const H = (t) => h.tags.indexOf(t) !== -1;
      let weight = 1;
      const reasons = [];
      if (H('dps') || H('burst')) weight += 0.3;
      if (H('late')) weight += 0.2;
      if (H('heal')) weight += 0.15;
      if (H('poke')) weight += 0.1;
      if (H('pick') || H('stealth')) weight += 0.1;
      if (H('tank') && !H('burst') && !H('dps')) weight -= 0.25;
      if ((H('peel') || H('heal')) && !H('burst') && !H('dps') && !H('heal')) weight -= 0.1;
      if (H('sustain') && !H('dps') && !H('burst') && !H('heal')) weight -= 0.1;
      // MLBBHub meta strength (tier + win rate + ban rate)
      const power = h.power || 0;
      weight += 0.3 * power;
      weight = clamp(weight, 0.55, 1.8);
      if (h.hub && h.hub.tier) reasons.push('meta ' + h.hub.tier + '-tier' + (typeof h.hub.wr === 'number' ? ' (' + h.hub.wr.toFixed(1) + '% WR)' : ''));
      if (h.hub && h.hub.patch && h.hub.patch.k === 'buff') reasons.push('baru di-buff patch ' + (NS.data.hubMeta && NS.data.hubMeta.patchVersion || ''));
      if (H('burst')) reasons.push('sumber burst');
      if (H('dps')) reasons.push(H('late') ? 'hypercarry late game' : 'damage berkelanjutan');
      if (H('heal')) reasons.push('sustain tim');
      if (H('engage')) reasons.push('pembuka fight');
      if (H('cc') && !H('engage')) reasons.push('hard CC');
      if (H('poke')) reasons.push('poke jarak jauh');
      if (H('pick') || H('stealth')) reasons.push('ancaman pick-off');
      if (H('push')) reasons.push('tekanan split push');
      if (H('tank') && !reasons.length) reasons.push('frontliner tebal');
      if (H('sustain') && !H('heal') && !H('tank')) reasons.push('sustain tinggi');
      if (!reasons.length) reasons.push('ancaman utama');
      return {
        slug: h.slug, hero: h, weight: Math.round(weight * 100) / 100,
        reasons: [...new Set(reasons)].slice(0, 3),
      };
    });
    list.sort((a, b) => b.weight - a.weight);
    return list;
  };

  NS.winCondition = function winCondition(p) {
    if (!p.count) return '';
    const top = p.archetypes[0];
    const parts = [];
    if (top) parts.push('Gaya utama: ' + top.name + ' — ' + top.tagline);
    const strongest = p.threats[0];
    if (strongest) parts.push('Kunci kemenangan mereka: ' + strongest.hero.name + ' (' + strongest.reasons.join(', ') + ').');
    if (p.counts.early >= 2) parts.push('Mereka akan menekan sejak early.');
    else if (p.counts.late >= 2) parts.push('Mereka bersabar menuju late game.');
    return parts.join(' ');
  };

  NS.itemNotes = function itemNotes(p) {
    const notes = [];
    if (p.counts.heal + p.counts.sustain >= 2) notes.push('Anti-heal wajib: Sea Halberd / Necklace of Durance / Dominance Ice.');
    else if (p.counts.heal + p.counts.sustain === 1) notes.push('Pertimbangkan anti-heal untuk menahan sustain ' + (p.threats.find((t) => t.hero.tags.indexOf('sustain') !== -1 || t.hero.tags.indexOf('heal') !== -1) || { hero: { name: 'musuh' } }).hero.name + '.');
    if (p.magicShare >= 0.55) notes.push('Stack Athena\'s Shield / Radiant Armor untuk menahan burst magic.');
    if (p.magicShare <= 0.3 && p.phys >= 2) notes.push('Blade Armor / Antique Cuirass efektif menahan damage fisik.');
    if (p.counts.burst >= 2 || p.counts.pick >= 2) notes.push('Wind of Nature (marksman) / Winter Crown untuk selamat dari burst.');
    if (p.counts.tank >= 2 || p.counts.sustain >= 2) notes.push('Demon Hunter Sword / Malefic Roar untuk membuka tank dan sustain.');
    if (p.counts.late >= 2) notes.push('Tutup game lebih cepat sebelum carry musuh selesai scaling.');
    return notes.slice(0, 4);
  };

  // How well an archetype "answers" the enemy profile (0..~0.5 bonus).
  NS.archetypeAnswerBonus = function archetypeAnswerBonus(archId, p) {
    if (!p || !p.count) return 0.1;
    const share = (t) => (p.counts[t] || 0) / p.count;
    const c01 = (x) => clamp(x, 0, 1);
    switch (archId) {
      case 'dive':
        return 0.35 * (1 - c01(share('tank') / 0.45)) + 0.15 * (1 - c01(share('cc') / 0.45));
      case 'poke':
        return 0.3 * (1 - c01(share('mob') / 0.45)) + 0.2 * (1 - c01((share('heal') + share('sustain')) / 0.5));
      case 'engage': {
        const melee = p.heroes.filter((h) => h.roles.some((r) => r === 'Fighter' || r === 'Tank')).length / p.count;
        return 0.25 * (1 - c01(share('mob') / 0.45)) + 0.15 * melee;
      }
      case 'protect':
        return 0.35 * c01((share('pick') + share('burst')) / 0.8);
      case 'pickoff':
        return 0.35 * (1 - c01(share('tank') / 0.5)) + 0.1 * (1 - c01(share('peel') / 0.4));
      case 'split':
        return 0.3 * (1 - c01(share('engage') / 0.4));
      default:
        return 0;
    }
  };

  // Composition-level bonus/penalty and human-readable review notes.
  NS.compositionReview = function compositionReview(hs, enemyProfile) {
    const notes = [];
    let bonus = 0;
    if (!hs || !hs.length) return { bonus: 0, notes };
    const count = (fn) => hs.filter(fn).length;
    const has = (h, t) => h.tags.indexOf(t) !== -1;
    const phys = count((h) => h.dmg === 'physical' || h.dmg === 'true' || h.dmg === 'mixed');
    const mag = count((h) => h.dmg === 'magic' || h.dmg === 'mixed');
    const total = phys + mag || 1;
    const magicShare = mag / total;
    if (hs.length >= 4) {
      if (magicShare >= 0.3 && magicShare <= 0.7) { bonus += 0.08; notes.push('Komposisi damage seimbang (fisik + magic).'); }
      else if (magicShare < 0.15) { bonus -= 0.12; notes.push('Damage hampir seluruhnya fisik — musuh cukup stack armor.'); }
      else if (magicShare > 0.85) { bonus -= 0.08; notes.push('Damage hampir seluruhnya magic — musuh cukup beli Athena/Radiance.'); }
    }
    const tankCount = count((h) => has(h, 'tank'));
    const ccCount = count((h) => has(h, 'cc'));
    const coreCount = count((h) => has(h, 'dps') || has(h, 'burst'));
    if (hs.length >= 4) {
      if (tankCount === 0) { bonus -= 0.16; notes.push('Tidak ada frontline tanky — pertimbangkan minimal satu tank/roamer.'); }
      else if (tankCount >= 1) bonus += 0.06;
      if (ccCount === 0) { bonus -= 0.1; notes.push('Minim hard CC — sulit mengunci target.'); }
      else if (ccCount >= 2) { bonus += 0.04; notes.push('Hard CC cukup untuk mengunci fight.'); }
      if (coreCount < 2) { bonus -= 0.1; notes.push('Kurang sumber damage utama (burst/DPS).'); }
    }
    if (enemyProfile && enemyProfile.count) {
      const enemyHeal = (enemyProfile.counts.heal || 0) + (enemyProfile.counts.sustain || 0);
      if (enemyHeal >= 2) {
        if (count((h) => has(h, 'antiheal'))) { bonus += 0.1; notes.push('Ada anti-heal bawaan untuk memotong sustain musuh.'); }
        else { bonus -= 0.08; notes.push('Musuh kaya sustain — tidak ada anti-heal bawaan, wajib beli item anti-heal.'); }
      }
    }
    return { bonus: clamp(bonus, -0.4, 0.3), notes };
  };

  NS.archRoleLabel = function archRoleLabel(h, archId) {
    const has = (t) => h.tags.indexOf(t) !== -1;
    const map = {
      engage: [[['engage'], 'Inisiator utama'], [['tank'], 'Frontline'], [['aoe', 'poke'], 'Damage area'], [['heal', 'peel'], 'Sustain & peel'], [['burst', 'dps'], 'Damage core']],
      dive: [[['burst', 'mob'], 'Diver utama'], [['pick', 'cc'], 'Pembuka pick-off'], [['tank'], 'Tank yang ikut dive'], [['dps'], 'Damage lanjutan']],
      poke: [[['poke'], 'Poke utama'], [['zone'], 'Zoning area'], [['tank', 'peel', 'heal'], 'Pelindung backline'], [['burst', 'dps'], 'Finisher']],
      protect: [[['heal', 'peel'], 'Pelindung carry'], [['dps'], 'Hypercarry'], [['tank'], 'Frontline'], [['cc'], 'Pengunci']],
      pickoff: [[['pick', 'cc'], 'Pembuka pick-off'], [['burst'], 'Eksekutor'], [['mob'], 'Rotator cepat'], [['tank'], 'Frontline']],
      split: [[['push'], 'Split pusher'], [['mob'], 'Rotator'], [['tank', 'engage'], 'Penahan rotasi'], [['cc'], 'Pengunci']],
    };
    for (const [tags, label] of map[archId] || []) if (tags.some(has)) return label;
    return has('tank') ? 'Frontline' : 'Damage dealer';
  };

  NS.buildGameplan = function buildGameplan(hs, arch, enemyProfile, threats) {
    const plan = Object.assign({}, arch.plan);
    if (enemyProfile && enemyProfile.count) {
      if (enemyProfile.counts.early >= 2) plan.early += ' Musuh kuat di early — jangan overextend sebelum level 4.';
      if (enemyProfile.counts.late >= 2) plan.late += ' Jangan beri musuh waktu: tutup game sebelum carry mereka selesai scaling.';
      if (enemyProfile.counts.heal + enemyProfile.counts.sustain >= 2) plan.mid += ' Bawa anti-heal sejak item kedua untuk memotong sustain mereka.';
      if (enemyProfile.counts.mob >= 3) plan.mid += ' Musuh sangat mobile — kunci dengan CC sebelum mengejar.';
    }
    const focus = threats.slice(0, 3).map((t) => t.hero.name + ' (' + t.reasons.join(', ') + ')');
    return {
      early: plan.early, mid: plan.mid, late: plan.late,
      focus: focus.length ? 'Prioritas fokus: ' + focus.join(' → ') : 'Fokus ke carry musuh.',
      items: enemyProfile ? enemyProfile.items : [],
    };
  };

  // Role composition summary for a 5-slot team panel.
  NS.ROLE_ORDER = ['Tank', 'Fighter', 'Assassin', 'Mage', 'Marksman', 'Support'];
  NS.roleSummary = function roleSummary(slugs) {
    const hs = (slugs || []).filter(Boolean).map((s) => NS.hero(s)).filter(Boolean);
    const counts = {};
    NS.ROLE_ORDER.forEach((r) => { counts[r] = 0; });
    for (const h of hs) for (const r of h.roles || []) if (counts[r] != null) counts[r]++;
    const p = NS.teamProfile(hs.map((h) => h.slug));
    const flags = [];
    if (hs.length) {
      if (p.counts.tank) flags.push({ k: 'frontline', label: 'Frontline', on: true });
      else flags.push({ k: 'frontline', label: 'Tanpa tank', on: false });
      if (p.counts.cc >= 2) flags.push({ k: 'cc', label: 'Hard CC ' + p.counts.cc, on: true });
      else flags.push({ k: 'cc', label: p.counts.cc ? 'CC minim' : 'Tanpa CC', on: false });
      if (p.counts.antiheal) flags.push({ k: 'antiheal', label: 'Anti-heal', on: true });
      if (p.counts.engage) flags.push({ k: 'engage', label: 'Engage', on: true });
      if (p.counts.sustain + p.counts.heal) flags.push({ k: 'sustain', label: 'Sustain', on: true });
      if (p.counts.early) flags.push({ k: 'early', label: 'Early', on: true });
      if (p.counts.late) flags.push({ k: 'late', label: 'Late scaling', on: true });
    }
    return {
      heroes: hs, count: hs.length, counts,
      items: NS.ROLE_ORDER.map((r) => ({ role: r, count: counts[r] })),
      missing: NS.ROLE_ORDER.filter((r) => !counts[r]),
      dmg: { phys: p.phys, mag: p.mag, share: p.magicShare, dominant: p.dominant },
      flags: flags.slice(0, 6),
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
