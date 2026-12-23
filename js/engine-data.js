// engine-data.js — data context, counter-vote matrix, matchup edge and strategy text.
(function (root) {
  'use strict';
  const NS = root.MLBBDraft = root.MLBBDraft || {};

  NS.LANE_ORDER = ['exp', 'jungle', 'mid', 'gold', 'roam'];
  NS.LANES = {
    exp: { id: 'exp', name: 'EXP Lane', short: 'EXP' },
    jungle: { id: 'jungle', name: 'Jungle', short: 'JGL' },
    mid: { id: 'mid', name: 'Mid Lane', short: 'MID' },
    gold: { id: 'gold', name: 'Gold Lane', short: 'GOLD' },
    roam: { id: 'roam', name: 'Roam', short: 'ROAM' },
  };
  NS.DMG_LABELS = { physical: 'Physical', magic: 'Magic', mixed: 'Mixed', true: 'True Dmg' };

  NS.ARCHETYPES = [
    {
      id: 'engage', name: 'Teamfight Engage', tagline: 'Inisiasi besar lalu wombo combo AoE.',
      desc: 'Kumpulkan inisiator tank, mage AoE, dan damage dealer. Mulai fight hanya saat ultimate utama siap.',
      tags: { engage: 1.0, cc: 0.5, tank: 0.5, aoe: 0.35 },
      max: 2.35,
      plan: {
        early: 'Main aman dan kumpulkan ultimate. Biarkan tank membuka rotasi pertama setelah level 4.',
        mid: 'Cari fight 5v5 di sekitar turtle/lord. Inisiasi hanya kalau semua ultimate engage dan AoE siap.',
        late: 'Jangan masuk satu per satu. Tunggu musuh berkumpul, lalu satu inisiasi bersih mengunci fight.',
      },
    },
    {
      id: 'dive', name: 'Dive & Burst', tagline: 'Bongkar backline rapuh sebelum mereka sempat damage.',
      desc: 'Hero burst mobile + tank yang ikut masuk. Target selalu carry musuh, bukan tank.',
      tags: { burst: 0.9, mob: 0.6, pick: 0.7, stealth: 0.3, immune: 0.2 },
      max: 2.7,
      plan: {
        early: 'Tekan lane lemah musuh dan cari kill level awal. Jangan biarkan carry musuh farming nyaman.',
        mid: 'Dive carry dari flank setelah tank mengunci. Tukar 1-for-1 selalu menguntungkan kalau yang mati carry.',
        late: 'Jangan buang combo ke tank. Tunggu carry musuh maju sedikit, lalu langsung dive dari dua arah.',
      },
    },
    {
      id: 'poke', name: 'Poke & Siege', tagline: 'Kikis HP dari jauh sebelum fight dimulai.',
      desc: 'Hero poke/zoning jarak jauh dengan frontline tipis. Paksa musuh recall atau bertahan di bawah turret.',
      tags: { poke: 1.0, zone: 0.5, aoe: 0.3, global: 0.2 },
      max: 2.0,
      plan: {
        early: 'Fokus farming aman dan tembak poke tiap kali musuh mendekat. Jangan pernah berdiri paling depan.',
        mid: 'Kuasai area turtle/lord dengan zoning. Paksa musuh masuk ke area poke sebelum mereka siap fight.',
        late: 'Kikis HP musuh dulu, baru dorong turret. Kalau musuh memaksa fight dekat, kite mundur ke arah tim.',
      },
    },
    {
      id: 'protect', name: 'Protect the Carry', tagline: 'Amankan hypercarry lalu menangkan late game.',
      desc: 'Support/heal + peel melindungi satu carry dps. Hindari fight dini hari dan main sabar.',
      tags: { peel: 0.9, heal: 0.8, late: 0.6, dps: 0.8, immune: 0.2, sustain: 0.3 },
      max: 3.6,
      plan: {
        early: 'Beri ruang farming untuk carry. Support tetap dekat, jangan overextend sebelum item pertama jadi.',
        mid: 'Bertahan dan tukar objektif dengan sabar. Peel setiap kali musuh mencoba dive carry.',
        late: 'Bentuk formasi mengelilingi carry. Setelah carry item lengkap, satu fight bersih sudah cukup untuk menang.',
      },
    },
    {
      id: 'pickoff', name: 'Pick-off & Rotasi', tagline: 'Tangkap satu hero lalu main 5v4.',
      desc: 'Hero pick-off dan CC terkunci bekerja sama menangkap target terpisah, lalu ambil objektif.',
      tags: { pick: 1.0, cc: 0.5, mob: 0.5, burst: 0.4, stealth: 0.3 },
      max: 2.7,
      plan: {
        early: 'Rotasi cepat dari mid ke lane untuk menangkap hero yang posisinya terlalu maju.',
        mid: 'Kontrol vision sekitar objektif. Begitu satu musuh terpisah, kunci dan langsung ambil turtle/lord.',
        late: 'Jangan pernah fight 5v5 terbuka. Cari pick-off dari flank, lalu dorong turret setelah menang jumlah.',
      },
    },
    {
      id: 'split', name: 'Split Push & Makro', tagline: 'Hindari fight, menangkan lewat tekanan lane.',
      desc: 'Hero push cepat dengan mobilitas tinggi. Tekan lane seberang sementara tim menahan rotasi musuh.',
      tags: { push: 1.0, early: 0.4, mob: 0.4, dps: 0.3 },
      max: 2.1,
      plan: {
        early: 'Push lane secepat mungkin dan ambil turret pertama sebelum musuh sempat rotasi.',
        mid: 'Selalu tahan lane seberang saat tim menekan objektif. Paksa musuh terpecah antara turret dan lord.',
        late: 'Jangan ikut fight yang tidak perlu. Ciptakan tekanan dua lane sekaligus agar musuh tak bisa berkumpul.',
      },
    },
  ];

  NS.data = null;

  // MLBBHub meta tier -> strength in [-1, 1]; 0 when the hero has no hub data.
  const TIER_POWER = { S: 1.0, A: 0.62, B: 0.3, C: 0.0, D: -0.6 };
  NS.TIER_POWER = TIER_POWER;
  // mlbb.gg tierlist (Mythic) - used as an explicit meta signal for counter recommendations.
  const MLBBGG_TIER_POWER = { SS: 1.2, S: 1.0, A: 0.62, B: 0.3, C: 0.0, D: -0.6 };
  NS.MLBBGG_TIER_POWER = MLBBGG_TIER_POWER;
  NS.hubPower = function hubPower(hub) {
    if (!hub) return 0;
    const tier = TIER_POWER[hub.tier];
    const wr = typeof hub.wr === 'number' ? NS.clamp((hub.wr - 50) / 5, -1.2, 1.2) : 0;
    let p = (tier == null ? 0.3 : tier) * 0.55 + wr * 0.45;
    if (typeof hub.br === 'number' && hub.br > 0) p += NS.clamp(Math.log1p(hub.br / 2) / 12, 0, 0.12);
    return NS.clamp(p, -1, 1);
  };
  NS.mlbbggPower = function mlbbggPower(tier) {
    const v = MLBBGG_TIER_POWER[tier];
    return v == null ? 0 : v;
  };

  NS.init = function init(input) {
    const meta = input.meta || {};
    const hubInput = input.hub || {};
    const hubHeroes = hubInput.heroes || {};
    const tagLabels = input.tagLabels || {};
    const mlbbggInput = input.mlbbggTier || (root.MLBBGG_TIER || {});
    const mlbbggTiers = mlbbggInput.tiers || mlbbggInput || {};
    const mlbbggMeta = { updated: mlbbggInput.updated || null, source: mlbbggInput.source || 'mlbb.gg/tierlist', rank: mlbbggInput.rank || null };
    const heroes = (input.heroes || []).map((h) => {
      const m = meta[h.slug] || {};
      const hub = hubHeroes[h.slug] || null;
      const metaLanes = (m.lanes || ['exp']).slice();
      // MLBBHub tier list is authoritative for lanes when present (primary lane + flex lanes)
      let lanes = metaLanes;
      if (hub && hub.lanes && hub.lanes.length) {
        lanes = hub.lanes.slice();
        for (const l of hub.flex || []) if (!lanes.includes(l)) lanes.push(l);
      }
      const mlbbggTier = (mlbbggTiers && typeof mlbbggTiers[h.slug] === 'string') ? mlbbggTiers[h.slug] : null;
      return Object.assign({}, h, {
        lanes,
        metaLanes,
        dmg: m.dmg || 'physical',
        tags: m.tags || [],
        note: m.note || '',
        hub,
        mlbbggTier,
      });
    });
    const heroBySlug = new Map(heroes.map((h) => [h.slug, h]));
    const raw = new Map();      // "counter>target" -> votes
    const reasons = new Map();  // "counter>target" -> [community reasons]
    const countersByTarget = new Map();
    const victimsByCounter = new Map();
    const votesAgainst = new Map();
    for (const [counter, target, votes, rs] of input.pairs || []) {
      if (!heroBySlug.has(counter) || !heroBySlug.has(target) || counter === target || !votes) continue;
      const key = counter + '>' + target;
      raw.set(key, (raw.get(key) || 0) + votes);
      if (rs && rs.length) reasons.set(key, rs);
      votesAgainst.set(target, (votesAgainst.get(target) || 0) + votes);
      if (!countersByTarget.has(target)) countersByTarget.set(target, []);
      countersByTarget.get(target).push({ slug: counter, votes });
      if (!victimsByCounter.has(counter)) victimsByCounter.set(counter, []);
      victimsByCounter.get(counter).push({ slug: target, votes });
    }
    for (const arr of countersByTarget.values()) arr.sort((a, b) => b.votes - a.votes);
    for (const arr of victimsByCounter.values()) arr.sort((a, b) => b.votes - a.votes);
    // popularity: how often a hero is voted as a counter (normalized 0..1)
    let maxVotes = 1;
    for (const h of heroes) {
      let v = 0;
      for (const x of victimsByCounter.get(h.slug) || []) v += x.votes;
      h.counterVotesGiven = v;
      maxVotes = Math.max(maxVotes, v);
    }
    for (const h of heroes) {
      h.popularity = Math.log1p(h.counterVotesGiven) / Math.log1p(maxVotes);
      const hubP = NS.hubPower(h.hub);
      const ggP = NS.mlbbggPower(h.mlbbggTier);
      h.hubPower = hubP;
      h.mlbbggPower = ggP;
      // Blend: mlbb.gg tierlist is the explicit meta-tier signal requested by the user;
      // MLBBHub WR/ban still contributes nuance. This makes counter recommendations favor
      // heroes that are strong in the current meta tier list.
      h.power = h.mlbbggTier ? NS.clamp(0.45 * hubP + 0.55 * ggP, -1, 1.2) : hubP;
    }

    // ---- MLBBHub indexes: statistical counters, official matchup signals, synergies ----
    const hubPairs = new Map();       // "counter>target" -> { pp, tip, early, mid, late, officialOnly }
    const hubOfficial = new Map();    // "a>b" -> { n, tips[] } official directional signals
    const hubSynergy = new Map();     // "a|b" (sorted slugs) -> { score, reason }
    const hubAllies = new Map();      // "a|b" (sorted slugs) -> official ally tip
    const pairKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
    const addStat = (counter, target, entry) => {
      if (!heroBySlug.has(counter) || !heroBySlug.has(target) || counter === target) return;
      const k = counter + '>' + target;
      const cur = hubPairs.get(k);
      const pp = entry[1] || 0;
      if (!cur || pp > cur.pp) {
        hubPairs.set(k, {
          pp, tip: entry[5] || (cur && cur.tip) || '',
          early: entry[2], mid: entry[3], late: entry[4], officialOnly: false,
        });
      }
    };
    const addOfficial = (a, b, tip) => {
      if (!heroBySlug.has(a) || !heroBySlug.has(b) || a === b) return;
      const k = a + '>' + b;
      let e = hubOfficial.get(k);
      if (!e) { e = { n: 0, tips: [] }; hubOfficial.set(k, e); }
      e.n += 1;
      if (tip && e.tips.length < 2 && e.tips.indexOf(tip) === -1) e.tips.push(tip);
    };
    for (const h of heroes) {
      const hub = h.hub;
      if (!hub) continue;
      for (const e of hub.stats || []) addStat(e[0], h.slug, e);   // e[0] counters h
      for (const e of hub.beats || []) addStat(h.slug, e[0], e);   // h counters e[0]
      for (const s of hub.strong || []) addOfficial(h.slug, s, null);
      for (const s of hub.weak || []) addOfficial(s, h.slug, null);
      const off = hub.off || {};
      for (const pair of off.cnt || []) addOfficial(h.slug, pair[0], pair[1]);
      for (const pair of off.cby || []) addOfficial(pair[0], h.slug, pair[1]);
      for (const pair of off.ally || []) {
        const s = pair[0];
        if (!heroBySlug.has(s) || s === h.slug) continue;
        const k = pairKey(h.slug, s);
        if (!hubAllies.has(k) || (pair[1] && pair[1].length > hubAllies.get(k).length)) hubAllies.set(k, pair[1] || '');
      }
      for (const row of hub.syn || []) {
        const s = row[0];
        if (!heroBySlug.has(s) || s === h.slug) continue;
        const k = pairKey(h.slug, s);
        const cur = hubSynergy.get(k);
        if (!cur || row[1] > cur.score) hubSynergy.set(k, { score: row[1], reason: row[2] || '', from: h.slug });
      }
    }
    // per-target / per-counter lists for merged counter rankings (stats + official-only signals)
    const hubCountersByTarget = new Map();
    const hubVictimsByCounter = new Map();
    const pushHub = (map, key, val) => { if (!map.has(key)) map.set(key, []); map.get(key).push(val); };
    for (const [k, p] of hubPairs) {
      const [c, t] = k.split('>');
      const rec = { slug: c, pp: p.pp, tip: p.tip, early: p.early, mid: p.mid, late: p.late, officialOnly: false };
      pushHub(hubCountersByTarget, t, rec);
      pushHub(hubVictimsByCounter, c, { slug: t, pp: p.pp, tip: p.tip, early: p.early, mid: p.mid, late: p.late, officialOnly: false });
    }
    for (const [k, o] of hubOfficial) {
      if (hubPairs.has(k)) continue; // already represented by statistical pair
      const [c, t] = k.split('>');
      const tip = (o.tips && o.tips[0]) || '';
      pushHub(hubCountersByTarget, t, { slug: c, pp: 0, tip, officialOnly: true });
      pushHub(hubVictimsByCounter, c, { slug: t, pp: 0, tip, officialOnly: true });
    }

    NS.data = {
      heroes, heroBySlug, raw, reasons, countersByTarget, victimsByCounter, votesAgainst,
      tagLabels, totalVotes: input.totalVotes || 0, source: input.source || '',
      fetchedAt: input.fetchedAt || '', tags: Object.keys(tagLabels),
      hubPairs, hubOfficial, hubSynergy, hubAllies, hubCountersByTarget, hubVictimsByCounter, hubMeta: hubInput,
      mlbbggMeta,
    };
    return NS.data;
  };

  NS.hero = function hero(slug) {
    return NS.data.heroBySlug.get(slug) || null;
  };
  NS.allHeroes = function allHeroes() {
    return NS.data.heroes;
  };
  NS.hasTag = (h, t) => !!(h && h.tags && h.tags.indexOf(t) !== -1);
  NS.isSquishy = function isSquishy(h) {
    if (!h) return false;
    if (NS.hasTag(h, 'tank')) return false;
    return h.roles.some((r) => r === 'Marksman' || r === 'Mage' || r === 'Support' || r === 'Assassin');
  };
  NS.isCarry = function isCarry(h) {
    if (!h) return false;
    return NS.hasTag(h, 'dps') || (NS.hasTag(h, 'burst') && h.roles.some((r) => r === 'Assassin' || r === 'Marksman' || r === 'Mage'));
  };
  NS.clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

  // ---- heuristic role / tag matchup (used when community votes are absent or sparse) ----
  const ROLE_EDGE = {
    Assassin: { Marksman: 0.42, Mage: 0.34, Support: 0.3, Tank: -0.14, Fighter: -0.04, Assassin: 0 },
    Marksman: { Tank: 0.24, Fighter: 0.14, Assassin: -0.34, Marksman: 0, Mage: 0.02, Support: 0.1 },
    Mage: { Marksman: 0.24, Support: 0.24, Fighter: 0.06, Assassin: -0.26, Tank: 0.18, Mage: 0 },
    Tank: { Assassin: 0.3, Marksman: -0.04, Mage: 0.06, Fighter: 0.1, Tank: 0, Support: 0.04 },
    Support: { Assassin: 0.22, Marksman: 0.04, Tank: -0.04, Mage: -0.04, Fighter: 0, Support: 0 },
    Fighter: { Assassin: 0.16, Mage: 0.14, Marksman: 0.14, Tank: 0.04, Fighter: 0, Support: 0.1 },
  };

  NS.roleEdge = function roleEdge(a, b) {
    let sum = 0, n = 0;
    for (const ra of a.roles) {
      for (const rb of b.roles) {
        const v = ROLE_EDGE[ra] ? ROLE_EDGE[ra][rb] : undefined;
        sum += v == null ? 0 : v;
        n++;
      }
    }
    return n ? sum / n : 0;
  };

  NS.heurEdge = function heurEdge(a, b) {
    if (!a || !b) return 0;
    const A = (t) => NS.hasTag(a, t);
    const B = (t) => NS.hasTag(b, t);
    let s = NS.roleEdge(a, b);
    const sqB = NS.isSquishy(b);
    if (A('antiheal') && (B('sustain') || B('heal'))) s += 0.16;
    if (A('antiDash') && B('mob')) s += 0.18;
    if (A('cc') && B('mob') && !B('immune')) s += 0.08;
    if (A('immune') && B('cc')) s += 0.08;
    if (A('pick') && sqB) s += 0.12;
    if (A('burst') && sqB) s += 0.1;
    if (A('true') && B('tank')) s += 0.14;
    if (A('dps') && B('tank')) s += 0.1;
    if (A('tank') && (B('burst') || B('pick'))) s += 0.1;
    if (A('early') && B('late')) s += 0.14;
    if (A('late') && B('early')) s -= 0.12;
    if (A('poke') && !B('mob')) s += 0.08;
    if ((A('heal') || A('sustain')) && !B('antiheal') && !B('burst')) s += 0.06;
    if (A('cc') && B('immune')) s -= 0.1;
    if (A('burst') && B('tank')) s -= 0.06;
    return NS.clamp(s, -0.75, 0.75);
  };

  // MLBBHub matchup signal for "a counters b": statistical advantagePp first, official tips as fallback.
  NS.hubMatchupInfo = function hubMatchupInfo(aSlug, bSlug) {
    const D = NS.data;
    if (!D || !D.hubPairs) return { exists: false, edge: 0, kind: null, pp: 0, reversePp: 0, tip: '', ab: null, ba: null, offAB: null, offBA: null };
    const ab = D.hubPairs.get(aSlug + '>' + bSlug) || null;
    const ba = D.hubPairs.get(bSlug + '>' + aSlug) || null;
    const offAB = D.hubOfficial.get(aSlug + '>' + bSlug) || null;
    const offBA = D.hubOfficial.get(bSlug + '>' + aSlug) || null;
    let edge = 0, kind = null;
    const offDiff = (offAB ? offAB.n : 0) - (offBA ? offBA.n : 0);
    if (ab || ba) {
      const ppDiff = (ab ? ab.pp : 0) - (ba ? ba.pp : 0);
      edge = NS.clamp(ppDiff * 0.18, -0.9, 0.9) + NS.clamp(offDiff * 0.06, -0.12, 0.12);
      kind = 'stat';
    } else if (offAB || offBA) {
      edge = NS.clamp(offDiff * 0.22, -0.55, 0.55);
      kind = 'official';
    }
    edge = NS.clamp(edge, -0.9, 0.9);
    const tip = (ab && ab.tip) || (ba && ba.tip) || (offAB && offAB.tips[0]) || (offBA && offBA.tips[0]) || '';
    const abTip = (ab && ab.tip) || (offAB && offAB.tips[0]) || '';
    const baTip = (ba && ba.tip) || (offBA && offBA.tips[0]) || '';
    return {
      exists: !!(ab || ba || offAB || offBA), edge, kind, tip, abTip, baTip,
      pp: ab ? ab.pp : 0, reversePp: ba ? ba.pp : 0, ab, ba, offAB, offBA,
    };
  };

  // Public matchup: edge(a, b) = how strongly hero a counters hero b, in [-1, 1].
  NS.matchup = function matchup(aSlug, bSlug) {
    const D = NS.data;
    if (!aSlug || !bSlug || aSlug === bSlug) {
      return { a: aSlug, b: bSlug, votes: 0, reverse: 0, total: 0, voteEdge: 0, votePart: 0, heurEdge: 0, hubEdge: 0, hubPp: 0, hubReversePp: 0, hubTip: '', hubKind: null, edge: 0, confidence: 0, reasons: [], source: 'none' };
    }
    const a = NS.hero(aSlug), b = NS.hero(bSlug);
    const votes = D.raw.get(aSlug + '>' + bSlug) || 0;
    const reverse = D.raw.get(bSlug + '>' + aSlug) || 0;
    const total = votes + reverse;
    const voteEdge = total ? (votes - reverse) / (total + 2) : 0;
    const confidence = total ? Math.min(1, total / (total + 4)) : 0;
    const votePart = total ? voteEdge * (0.55 + 0.45 * confidence) : 0;
    const heur = a && b ? NS.heurEdge(a, b) : 0;
    const hub = NS.hubMatchupInfo(aSlug, bSlug);
    let edge, source;
    if (total && hub.exists) { edge = 0.48 * votePart + 0.42 * hub.edge + 0.10 * heur; source = 'votes+' + hub.kind; }
    else if (total) { edge = 0.82 * votePart + 0.18 * heur; source = 'votes'; }
    else if (hub.exists) { edge = 0.80 * hub.edge + 0.20 * heur; source = hub.kind; }
    else { edge = 0.6 * heur; source = 'role'; }
    edge = NS.clamp(edge, -0.95, 0.95);
    return {
      a: aSlug, b: bSlug, votes, reverse, total, voteEdge, votePart, heurEdge: heur,
      hubEdge: hub.edge, hubPp: hub.pp, hubReversePp: hub.reversePp, hubTip: hub.tip, hubKind: hub.kind,
      edge, confidence,
      reasons: D.reasons.get(aSlug + '>' + bSlug) || [],
      source,
    };
  };

  function mergeCounterList(dir, slug, limit) {
    const D = NS.data;
    const map = new Map();
    const ensure = (other) => {
      let e = map.get(other);
      if (!e) { e = { slug: other, hero: NS.hero(other), votes: 0, share: 0, hubPp: 0, hubTip: '', hubPhases: null, officialOnly: false, reasons: [], strength: 0 }; map.set(other, e); }
      return e;
    };
    const addHub = (x) => {
      const e = ensure(x.slug);
      if (x.pp > e.hubPp) {
        e.hubPp = x.pp;
        e.hubTip = x.tip || '';
        if (typeof x.early === 'number') e.hubPhases = { early: x.early, mid: x.mid, late: x.late };
      }
      if (x.officialOnly) {
        e.officialOnly = true;
        if (x.tip && !e.hubTip) e.hubTip = x.tip;
      }
    };
    if (dir === 'counters') {
      const total = D.votesAgainst.get(slug) || 0;
      for (const x of D.countersByTarget.get(slug) || []) {
        const e = ensure(x.slug); e.votes = x.votes; e.share = total ? x.votes / total : 0;
        e.reasons = D.reasons.get(x.slug + '>' + slug) || [];
      }
      for (const x of D.hubCountersByTarget.get(slug) || []) addHub(x);
    } else {
      for (const x of D.victimsByCounter.get(slug) || []) {
        const e = ensure(x.slug); e.votes = x.votes;
        const total = D.votesAgainst.get(x.slug) || 0;
        e.share = total ? x.votes / total : 0;
        e.reasons = D.reasons.get(slug + '>' + x.slug) || [];
      }
      for (const x of D.hubVictimsByCounter.get(slug) || []) addHub(x);
    }
    const list = [...map.values()].filter((e) => e.hero && e.slug !== slug);
    for (const e of list) {
      const conf = e.votes ? e.votes / (e.votes + 2) : 0;
      const cSig = NS.clamp(e.share * 2.2, 0, 1) * conf;
      const hSig = e.hubPp ? NS.clamp(e.hubPp / 5, 0, 1) : (e.hubTip ? 0.35 : 0);
      e.strength = NS.clamp(0.5 * cSig + 0.5 * hSig, 0, 1);
    }
    list.sort((a, b) => b.strength - a.strength || b.votes - a.votes || a.hero.name.localeCompare(b.hero.name));
    return list.slice(0, limit || 12);
  }

  NS.countersOf = function countersOf(targetSlug, limit) {
    return mergeCounterList('counters', targetSlug, limit);
  };

  NS.victimsOf = function victimsOf(counterSlug, limit) {
    return mergeCounterList('victims', counterSlug, limit);
  };

  // MLBBHub synergy / official ally tip between two heroes (either data direction).
  NS.hubSynergyBetween = function hubSynergyBetween(aSlug, bSlug) {
    const D = NS.data;
    if (!D || !D.hubSynergy || !aSlug || !bSlug || aSlug === bSlug) return null;
    const k = aSlug < bSlug ? aSlug + '|' + bSlug : bSlug + '|' + aSlug;
    const syn = D.hubSynergy.get(k) || null;
    const allyTip = D.hubAllies.get(k) || '';
    if (!syn && !allyTip) return null;
    return { score: syn ? syn.score : 0, reason: syn ? syn.reason : '', allyTip };
  };

  // ---- strategy generator ----
  const VAGUE_REASON = /^(gg|wp|ok|okay|sip|mantap|nice|ez|wkwk+|wkwkwk+|haha+|lol|lmao|anjir+|anjay+|bang|kocak+|keren+|mantul+|gacor+|sad|no|yes|ya|ga|gak|g+)$/i;
  NS.cleanReasons = function cleanReasons(list) {
    return (list || []).filter((r) => r && r.length >= 4 && !VAGUE_REASON.test(r.trim())).slice(0, 3);
  };

  NS.strategyFor = function strategyFor(counterSlug, targetSlug) {
    const c = NS.hero(counterSlug), t = NS.hero(targetSlug);
    if (!c || !t) return [];
    const out = [];
    const C = (x) => NS.hasTag(c, x), T = (x) => NS.hasTag(t, x);
    const sqT = NS.isSquishy(t);
    if (C('antiheal') && (T('sustain') || T('heal'))) out.push(c.name + ' punya anti-heal bawaan: pasang saat ' + t.name + ' mulai regen atau shield, sustain-nya langsung terpotong.');
    if (C('antiDash') && T('mob')) out.push(c.name + ' mengunci dash/blink — tunggu ' + t.name + ' masuk, lalu kuncilah gerakannya.');
    if (C('cc') && (T('mob') || T('burst') || T('stealth'))) out.push('Simpan CC ' + c.name + ' untuk ' + t.name + ': kunci tepat sebelum dia combo atau kabur.');
    if (C('pick') && sqT) out.push('Cari posisi ' + t.name + ' yang terpisah dari tank, lalu eksekusi pick-off bersama rekan terdekat.');
    if (C('burst') && sqT) out.push('Burst ' + t.name + ' secepat mungkin sebelum dia sempat damage; intip semak dan jangan beri dia free-hit.');
    if (C('tank') && (T('burst') || T('pick'))) out.push('Tahan combo pertama ' + t.name + ' dengan durability ' + c.name + ', lalu balas saat skill-nya sedang cooldown.');
    if (C('true') && T('tank')) out.push('True damage ' + c.name + ' menembus pertahanan ' + t.name + ' — berani duel frontliner.');
    if (C('dps') && T('tank')) out.push('Damage berkelanjutan ' + c.name + ' menggerus ' + t.name + ' dari jarak aman; jangan biarkan tank itu mendikte posisi.');
    if (C('poke') && !T('mob')) out.push('Poke ' + t.name + ' dari jarak aman sebelum fight dimulai sampai dia terpaksa recall.');
    if (C('mob') && T('poke')) out.push('Manfaatkan mobilitas ' + c.name + ' untuk menutup jarak dan menempel ' + t.name + ' yang mengandalkan poke.');
    if (C('early') && T('late')) out.push('Selesaikan cepat: ' + c.name + ' kuat di early, sedangkan ' + t.name + ' baru mengerikan di late.');
    // General weaknesses of the target hero
    if (T('sustain') || T('heal')) out.push('Wajib anti-heal (Sea Halberd / Necklace of Durance / Dominance Ice) karena ' + t.name + ' mengandalkan regen.');
    if (T('burst') || T('pick')) out.push('Main rapat di belakang tank, jaga vision, dan jangan jalan sendirian melawan combo ' + t.name + '.');
    if (T('immune')) out.push('Jangan buang CC saat immune ' + t.name + ' aktif — tunggu durasinya habis baru kunci.');
    if (T('poke') || T('zone')) out.push('Hindari area zonasi ' + t.name + ' dan cari fight cepat di ruang terbuka.');
    if (T('global')) out.push('Pantau minimap tiap rotasi dan jangan overextend saat ' + t.name + ' hilang dari map.');
    if (T('stealth')) out.push('Beli reveal/buka area dengan skill area dan jaga jarak dari semak.');
    if (T('late') && !T('early')) out.push('Tekan ' + t.name + ' sejak early sebelum item scaling-nya selesai.');
    if (T('tank') && (T('sustain') || T('heal'))) out.push('Jangan habiskan combo ke ' + t.name + '; fokus carry di belakangnya.');
    if (!out.length) out.push('Main disiplin: tukar HP menguntungkan, jaga vision, dan paksa fight saat ' + t.name + ' tanpa skill kunci.');
    return [...new Set(out)].slice(0, 5);
  };

  NS.tipsAgainst = function tipsAgainst(targetSlug) {
    const t = NS.hero(targetSlug);
    if (!t) return [];
    const T = (x) => NS.hasTag(t, x);
    const out = [];
    if (T('sustain') || T('heal')) out.push('Beli anti-heal sejak item kedua: Sea Halberd, Necklace of Durance, atau Dominance Ice.');
    if (T('burst')) out.push('Jaga HP di atas 60% saat mendekat dan simpan skill kabur/immune untuk combo pertamanya.');
    if (T('pick') || T('stealth')) out.push('Jangan jalan sendirian di area gelap; main rapat di belakang tank dan jaga vision.');
    if (T('poke') || T('zone')) out.push('Hindari lane sempit dan area zonasi; paksa fight cepat di ruang terbuka.');
    if (T('tank')) out.push('Abaikan tank bila damage tidak cukup; fokus shut down carry di belakangnya.');
    if (T('mob')) out.push('Kunci gerakannya dengan hard CC atau pilih hero anti-dash sebelum dia sempat masuk-keluar.');
    if (T('late')) out.push('Tekan sejak early game dan selesaikan sebelum scaling-nya penuh.');
    if (T('immune')) out.push('Tunggu masa immune-nya habis sebelum membuang CC.');
    if (T('global')) out.push('Pantau minimap dan hindari overextend saat dia tidak terlihat.');
    if (T('early')) out.push('Bermain sabar di early, jangan beri kill gratis, dan kejar di mid-late.');
    if (!out.length) out.push('Tukar HP dengan disiplin dan paksa fight saat skill kuncinya sedang cooldown.');
    return out.slice(0, 5);
  };

  NS.heroAnalysis = function heroAnalysis(slug) {
    const h = NS.hero(slug);
    if (!h) return null;
    const counters = NS.countersOf(slug, 10).map((c) => Object.assign({}, c, { strategy: NS.strategyFor(c.slug, slug) }));
    const victims = NS.victimsOf(slug, 10).map((v) => Object.assign({}, v, { strategy: NS.strategyFor(slug, v.slug) }));
    return { hero: h, counters, victims, tips: NS.tipsAgainst(slug), meta: { lanes: h.lanes.map((l) => NS.LANES[l]), dmg: NS.DMG_LABELS[h.dmg] || h.dmg } };
  };

  // ---------- AI counter recommendation helpers ----------
  // Effectiveness label for a 1–100 recommendation score (thresholds are fixed and documented in the UI).
  NS.effectiveness = function effectiveness(score) {
    const v = Number(score) || 0;
    if (v >= 88) return { key: 'high', label: 'High', desc: 'Counter kuat: edge matchup besar dan/atau didukung meta patch ini.' };
    if (v >= 78) return { key: 'medium', label: 'Medium', desc: 'Counter efektif: unggul, tetapi masih butuh timing dan eksekusi.' };
    return { key: 'low', label: 'Low', desc: 'Situasional: menang di kondisi tertentu, bukan pick utama.' };
  };

  // Situational item advice derived from the target hero's tags.
  NS.itemAdvice = function itemAdvice(counterSlug, targetSlug) {
    const t = NS.hero(targetSlug);
    if (!t) return [];
    const T = (x) => NS.hasTag(t, x);
    const out = [];
    if (T('sustain') || T('heal')) out.push('Anti-heal wajib: Sea Halberd (fisik), Necklace of Durance (magic), atau Dominance Ice (tank) sebelum fight panjang.');
    if (T('burst')) out.push('Tahan burst: Athena\'s Shield vs magic, Antique Cuirass vs fisik; carry bisa pakai Wind of Nature / Winter Truncheon.');
    if (T('tank')) out.push('Buka pertahanan tank: Malefic Roar (fisik) atau Divine Glaive (magic).');
    if (T('mob') || T('pick') || T('stealth')) out.push('Kunci mobilitas: Winter Truncheon atau spell Purify/Flicker, plus slow dari Ice Queen Wand bila role mendukung.');
    if (T('poke') || T('zone')) out.push('Radiant Armor / Athena\'s Shield untuk menahan poke sebelum fight dimulai.');
    if (T('cc') && T('engage')) out.push('Tough Boots + purify effect (bila role mendukung) untuk memotong durasi CC engage.');
    if (!out.length) out.push('Ikuti build standar lane; sisipkan satu item defensif sesuai sumber damage musuh.');
    return out.slice(0, 3);
  };

  // Structured, matchup-specific gameplan for one counter pick vs one enemy hero.
  NS.matchupPlan = function matchupPlan(counterSlug, targetSlug) {
    const c = NS.hero(counterSlug);
    if (!c) return null;
    const t = targetSlug ? NS.hero(targetSlug) : null;
    const C = (x) => NS.hasTag(c, x), T = (x) => (t ? NS.hasTag(t, x) : false);
    const skill = (c.tags || []).map((x) => (NS.data.tagLabels || {})[x] || x).slice(0, 6);
    const strategy = t ? NS.strategyFor(c.slug, t.slug).slice(0, 4) : [];
    const tips = t ? NS.tipsAgainst(t.slug).slice(0, 4) : [];
    const items = t ? NS.itemAdvice(c.slug, t.slug) : ['Ikuti build standar lane; sesuaikan item defensif dengan sumber damage musuh.'];
    const teamfight = C('engage') ? 'Buka fight dengan engage ' + c.name + ' setelah tank musuh terlihat, lalu arahkan CC ke carry.'
      : C('pick') ? 'Main di flank, tunggu carry musuh terpisah, lalu eksekusi pick-off cepat sebelum teamfight melebar.'
      : C('tank') ? 'Jadi frontline: serap combo pertama, jaga jarak carry, dan jangan habiskan HP hanya untuk chase.'
      : C('poke') ? 'Chip HP musuh dari jarak aman sebelum fight; paksa mereka masuk ke area yang sudah disiapkan.'
      : (C('heal') || C('peel')) ? 'Tetap menempel carry, simpan heal/peel untuk combo musuh, dan jangan ikut dive terlalu dalam.'
      : C('burst') ? 'Tunggu CC tank masuk, lalu burst target prioritas dan segera keluar dari fokus.'
      : 'Ikuti timing tank: masuk setelah CC pertama, fokus target prioritas, lalu reset posisi.';
    const timing = C('early') ? 'Timing engage: tekan level 1–4 saat ' + c.name + ' masih paling kuat; jangan biarkan game berjalan terlalu lama.'
      : C('late') ? 'Timing engage: bermain aman sampai 2 item core, lalu paksa fight saat scaling ' + c.name + ' sudah menyala.'
      : 'Timing engage: ikuti inisiasi tank/frontliner; hindari fight tanpa vision dan tanpa ultimate siap.';
    const avoid = [];
    if (t) {
      if (T('burst') && NS.isSquishy(c)) avoid.push('Jangan jadi target pertama combo ' + t.name + ' — jaga jarak sampai skill kuncinya terpakai.');
      if (T('immune')) avoid.push('Jangan buang CC saat immune ' + t.name + ' aktif; tunggu durasinya habis.');
      if (T('tank') && (C('burst') || C('pick'))) avoid.push('Jangan habiskan seluruh combo ke ' + t.name + '; fokus carry di belakangnya.');
      if (T('poke') || T('zone')) avoid.push('Hindari lane sempit/area zonasi ' + t.name + '; cari fight cepat di ruang terbuka.');
      if (T('global')) avoid.push('Jangan overextend saat ' + t.name + ' hilang dari minimap.');
      if (T('sustain') || T('heal')) avoid.push('Jangan fight panjang tanpa anti-heal aktif.');
    } else {
      avoid.push('Jangan pick buta tanpa melihat komposisi musuh; sesuaikan lane dan item.');
    }
    return { skill, strategy, tips, items, teamfight, timing, avoid: avoid.slice(0, 3), note: c.note || '' };
  };
})(typeof window !== 'undefined' ? window : globalThis);
