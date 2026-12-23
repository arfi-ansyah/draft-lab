// Builds data/meta.js (window.MLBB_HUB) from the MLBBHub snapshots in tools/raw/hub-*.json.
// Run tools/fetch-hub-meta.mjs first. Usage: node tools/build-meta.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const rawDir = resolve(here, 'raw');

// ---- our hero roster (from data/heroes.js, built by tools/build-data.mjs) ----
const heroesJs = readFileSync(resolve(root, 'data', 'heroes.js'), 'utf8');
const ourHeroes = JSON.parse(heroesJs.slice(heroesJs.indexOf('['), heroesJs.lastIndexOf(']') + 1));
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const bySlug = new Map(ourHeroes.map((h) => [h.slug, h]));
const byNorm = new Map(ourHeroes.map((h) => [norm(h.name), h]));
function ourSlug(hubSlug) {
  if (bySlug.has(hubSlug)) return hubSlug;
  // known slug differences: MLBBHub "change" -> our "chang-e"
  if (bySlug.has(hubSlug + '-e')) return hubSlug + '-e';
  return null;
}
// fallback by hub display name (from tier list)
const tier = JSON.parse(readFileSync(resolve(rawDir, 'hub-tierlist.json'), 'utf8'));
const hubNameBySlug = new Map(tier.heroes.map((h) => [h.slug, h.name]));
function mapSlug(hubSlug) {
  const direct = ourSlug(hubSlug);
  if (direct) return direct;
  const n = norm(hubNameBySlug.get(hubSlug) || hubSlug);
  const h = byNorm.get(n);
  return h ? h.slug : null;
}

const stats = JSON.parse(readFileSync(resolve(rawDir, 'hub-stats.json'), 'utf8'));
const heroesHub = JSON.parse(readFileSync(resolve(rawDir, 'hub-heroes.json'), 'utf8'));
const patchPath = resolve(rawDir, 'hub-patch.json');
const patch = existsSync(patchPath) ? JSON.parse(readFileSync(patchPath, 'utf8')) : null;

const statsBySlug = new Map((stats.mythic7 && stats.mythic7.heroes || []).map((h) => [h.slug, h]));
const tierBySlug = new Map(tier.heroes.map((h) => [h.slug, h]));
const pageBySlug = new Map(heroesHub.heroes.map((h) => [h.slug, h]));

const LANE = { EXP: 'exp', JUNGLE: 'jungle', MID: 'mid', GOLD: 'gold', ROAM: 'roam' };
const toLanes = (arr) => (Array.isArray(arr) ? arr : arr ? [arr] : []).map((x) => LANE[String(x).toUpperCase()]).filter(Boolean);
const round = (x, d = 2) => (typeof x === 'number' && isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);
const clean = (s, max = 420) => {
  if (typeof s !== 'string') return '';
  let t = s.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
  if (t.length > max) t = t.slice(0, max - 1).trimEnd() + '…';
  return t;
};
const oneLine = (s, max = 420) => clean(s, max).replace(/\n+/g, ' ');

function pairRef(p) {
  if (!p || !p.heroSlug) return null;
  const slug = mapSlug(p.heroSlug);
  return slug && slug !== null ? slug : null;
}
function statList(list, selfSlug) {
  const out = [];
  for (const x of list || []) {
    const slug = pairRef(x);
    if (!slug || slug === selfSlug) continue;
    const w = x.winRateByDuration || {};
    out.push([slug, round(x.advantagePp, 2), round(w.early, 3), round(w.mid, 3), round(w.late, 3), oneLine(x.tip, 300)]);
  }
  return out;
}

const heroes = {};
const skippedHub = [];
for (const h of heroesHub.heroes) {
  const slug = mapSlug(h.slug);
  if (!slug) { skippedHub.push(h.slug); continue; }
  const th = tierBySlug.get(h.slug) || {};
  const st = statsBySlug.get(h.slug) || {};
  const lanes = [];
  for (const l of [...toLanes(th.lane), ...toLanes(th.flexLanes), ...toLanes(h.lane), ...toLanes(h.flexLanes)]) if (!lanes.includes(l)) lanes.push(l);
  const primary = toLanes(th.lane).length ? toLanes(th.lane) : toLanes(h.lane);
  const flex = lanes.filter((l) => !primary.includes(l));
  const ph = patch && patch.heroes ? (patch.heroes[h.slug] || null) : null;
  const off = { ally: [], cnt: [], cby: [] };
  for (const m of h.officialMatchups || []) {
    const s = pairRef(m);
    if (!s || s === slug) continue;
    const k = m.kind === 'best_ally' ? 'ally' : m.kind === 'counters' ? 'cnt' : m.kind === 'countered_by' ? 'cby' : null;
    if (k) off[k].push([s, oneLine(m.tip, 300)]);
  }
  const syn = [];
  for (const x of h.synergies || []) {
    const s = pairRef(x);
    if (!s || s === slug) continue;
    syn.push([s, x.synergyScore, oneLine(x.reason, 260)]);
  }
  const entry = {
    tier: st.tier || h.tier || th.tier || null,
    wr: round(st.winRate ?? h.winRate, 2), pr: round(st.pickRate ?? h.pickRate, 2), br: round(st.banRate ?? h.banRate, 2),
    lanes: primary.length ? primary : lanes.slice(0, 1), flex,
    roles: h.role || th.role || [],
    spec: h.specialty || [],
    lede: oneLine(h.lede, 520),
    stats: statList(h.counterData && h.counterData.countersThisHero, slug),
    beats: statList(h.counterData && h.counterData.thisHeroCounters, slug),
    strong: (h.counters && h.counters.strongAgainst || []).map((x) => pairRef(x)).filter((s) => s && s !== slug),
    weak: (h.counters && h.counters.weakAgainst || []).map((x) => pairRef(x)).filter((s) => s && s !== slug),
    off,
    syn,
  };
  if (ph) entry.patch = { k: ph.kind, label: ph.kindLabel, sum: oneLine(ph.summary, 360), ch: (ph.changes || []).map((c) => [c.target || '', c.field || '', c.from || '', c.to || '', c.note || '']) };
  heroes[slug] = entry;
}
// heroes without a hub entry: letter (should not happen for current roster)
const missing = ourHeroes.filter((h) => !heroes[h.slug]).map((h) => h.slug);

const out = {
  source: 'MLBBHub (mlbbhub.com) — Tier List Mythic 7 hari, halaman hero (counter statistik, sinergi, matchup resmi), dan patch notes',
  fetchedAt: new Date().toISOString().slice(0, 10),
  lastUpdated: stats.mythic7 && stats.mythic7.lastUpdated || tier.lastUpdated || null,
  rank: 'Mythic', period: '7 hari',
  patchVersion: patch && patch.version || tier.patchVersion || null,
  skippedHub,
  heroes,
};

const js = `// AUTO-GENERATED by tools/build-meta.mjs — do not edit by hand.
// Source: MLBBHub (mlbbhub.com) snapshot ${out.fetchedAt} — tier list Mythic 7 hari, counter statistik & sinergi per hero, patch notes ${out.patchVersion || ''}.
// Keys: tier, wr (win rate %), pr (pick %), br (ban %), lanes (lane utama), flex (lane fleksibel),
// stats = hero yang meng-counter hero ini [slug, advantagePp, early, mid, late, tip],
// beats = hero yang di-counter hero ini [slug, advantagePp, early, mid, late, tip],
// strong/weak = counter resmi (tanpa pp), off = matchup resmi { ally, cnt, cby }, syn = sinergi [slug, skor, alasan],
// patch = perubahan patch terbaru { k, label, sum, ch:[target, field, from, to, note] }.
window.MLBB_HUB = ${JSON.stringify(out)};
`;
writeFileSync(resolve(root, 'data', 'meta.js'), js);

const all = Object.values(heroes);
const statPairs = all.reduce((n, h) => n + h.stats.length + h.beats.length, 0);
const patchN = all.filter((h) => h.patch).length;
console.log('meta heroes:', all.length, 'missing from roster:', missing.length ? missing.join(',') : '-', '| skipped hub-only:', skippedHub.join(',') || '-');
console.log('stat pairs (raw direction entries):', statPairs, '| with patch notes:', patchN, '| file KB:', Math.round(js.length / 1024));
console.log('tiers:', all.reduce((a, h) => { a[h.tier] = (a[h.tier] || 0) + 1; return a; }, {}));
