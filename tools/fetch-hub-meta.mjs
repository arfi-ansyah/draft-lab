// Fetches MLBBHub meta data (tier list, per-hero matchups/synergies, latest patch notes)
// and stores compact snapshots in tools/raw/hub-*.json for tools/build-meta.mjs.
// Usage: node tools/fetch-hub-meta.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const rawDir = resolve(here, 'raw');
const BASE = 'https://mlbbhub.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getText(url, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'id,en;q=0.8' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.text();
    } catch (e) { lastErr = e; await sleep(600 * (i + 1)); }
  }
  throw lastErr;
}
async function getJson(url) { return JSON.parse(await getText(url)); }

// Extract the concatenated Next.js RSC flight stream embedded in an HTML page.
function flightFromHtml(html) {
  const re = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
  let m, flight = '';
  while ((m = re.exec(html))) { try { flight += JSON.parse('"' + m[1] + '"'); } catch (e) { /* skip chunk */ } }
  return flight;
}
function parseBalanced(str, from) {
  let depth = 0, inStr = false, esc = false;
  for (let i = from; i < str.length; i++) {
    const c = str[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') { inStr = true; continue; }
    if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') { depth--; if (depth === 0) return i + 1; }
  }
  return -1;
}
function cleanRefs(raw) {
  return raw
    .replace(/:\$undefined/g, ':null')
    .replace(/:"\$L[0-9a-f]+"/g, ':null')
    .replace(/:"\$[A-Za-z0-9]+"/g, ':null')
    .replace(/:\$L[0-9a-f]+(?=[,}\]])/g, ':null');
}
function parseObjectAt(flight, key) {
  const k = flight.indexOf(key);
  if (k < 0) return null;
  const start = flight.indexOf('{', k + key.length - 1);
  const end = parseBalanced(flight, start);
  if (start < 0 || end < 0) return null;
  return JSON.parse(cleanRefs(flight.slice(start, end)));
}

// ---------- 1. stats API (Mythic, 7d) ----------
console.log('Fetching MLBBHub stats API...');
const statsMythic = await getJson(BASE + '/api/stats?rank=mythic&period=7');
const statsAll30 = await getJson(BASE + '/api/stats?rank=all&period=30').catch(() => null);
const statsOut = {
  source: 'MLBBHub /api/stats', fetchedAt: new Date().toISOString(),
  mythic7: { rank: statsMythic.rank, period: statsMythic.period, lastUpdated: statsMythic.lastUpdated, heroes: statsMythic.heroes },
  all30: statsAll30 ? { rank: statsAll30.rank, period: statsAll30.period, lastUpdated: statsAll30.lastUpdated, heroes: statsAll30.heroes } : null,
};
writeFileSync(resolve(rawDir, 'hub-stats.json'), JSON.stringify(statsOut));
console.log('  heroes:', statsMythic.heroes.length, 'total:', statsMythic.total);

// ---------- 2. tier list page (lane / flexLanes / role) ----------
console.log('Fetching tier list page...');
const tierHtml = await getText(BASE + '/id/tier-list');
const tierFlight = flightFromHtml(tierHtml);
const tierList = parseObjectAt(tierFlight, '"initialTierList":');
const patchVersion = (tierFlight.match(/"patchVersion":"([0-9.]+)"/) || [])[1] || null;
const lastUpdated = (tierFlight.match(/"lastUpdated":"([^"]+)"/) || [])[1] || null;
const tierHeroes = [];
for (const tier of Object.keys(tierList || {})) {
  for (const h of tierList[tier] || []) {
    tierHeroes.push({
      slug: h.heroSlug, name: h.heroName, role: h.role || [], lane: h.lane || [], flexLanes: h.flexLanes || null,
      tier: h.tier || tier, winRate: h.winRate, pickRate: h.pickRate, banRate: h.banRate,
    });
  }
}
writeFileSync(resolve(rawDir, 'hub-tierlist.json'), JSON.stringify({ source: 'MLBBHub tier list (Mythic)', fetchedAt: new Date().toISOString(), patchVersion, lastUpdated, heroes: tierHeroes }));
console.log('  tier heroes:', tierHeroes.length, 'patch:', patchVersion, 'updated:', lastUpdated);

// ---------- 3. per-hero pages ----------
console.log('Fetching hero pages (' + tierHeroes.length + ')...');
const heroResults = [];
const failures = [];
let cursor = 0;
async function worker() {
  while (cursor < tierHeroes.length) {
    const idx = cursor++;
    const th = tierHeroes[idx];
    try {
      const html = await getText(BASE + '/id/heroes/' + th.slug);
      const flight = flightFromHtml(html);
      const hero = parseObjectAt(flight, '{"hero":') || {};
      const tab = parseObjectAt(flight, '"tabData":');
      const cd = (tab && tab.counterData) || {};
      const slim = (list, keep) => (list || []).map((x) => {
        const o = {};
        for (const k of keep) if (x[k] !== undefined) o[k] = x[k];
        return o;
      });
      heroResults.push({
        slug: th.slug, name: hero.name || th.name,
        role: hero.role || th.role, lane: hero.lane || th.lane, flexLanes: hero.flexLanes === '$undefined' ? null : (hero.flexLanes ?? th.flexLanes ?? null),
        tier: hero.tier || th.tier, winRate: hero.winRate, pickRate: hero.pickRate, banRate: hero.banRate,
        specialty: hero.specialty || [], lede: hero.overviewLede || '',
        counters: {
          strongAgainst: slim(hero.counters && hero.counters.strongAgainst, ['heroSlug', 'tip']),
          weakAgainst: slim(hero.counters && hero.counters.weakAgainst, ['heroSlug', 'tip']),
        },
        officialMatchups: slim(hero.officialMatchups, ['kind', 'heroSlug', 'tip']),
        counterData: {
          countersThisHero: slim(cd.countersThisHero, ['heroSlug', 'advantagePp', 'winRateByDuration', 'tip']),
          thisHeroCounters: slim(cd.thisHeroCounters, ['heroSlug', 'advantagePp', 'winRateByDuration', 'tip']),
          gamePhase: cd.gamePhase || null,
        },
        synergies: slim(tab && tab.synergies, ['heroSlug', 'synergyScore', 'reason']),
      });
    } catch (e) { failures.push({ slug: th.slug, error: String(e && e.message || e) }); }
    if ((idx + 1) % 20 === 0 || idx + 1 === tierHeroes.length) console.log('  progress', idx + 1, '/', tierHeroes.length, 'failures:', failures.length);
  }
}
await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
heroResults.sort((a, b) => a.slug.localeCompare(b.slug));
writeFileSync(resolve(rawDir, 'hub-heroes.json'), JSON.stringify({ source: 'MLBBHub hero pages', fetchedAt: new Date().toISOString(), heroes: heroResults, failures }));
console.log('  hero pages saved:', heroResults.length, 'failures:', failures.length, failures.slice(0, 5));

// ---------- 4. latest patch notes ----------
let patchOut = null;
if (patchVersion) {
  try {
    console.log('Fetching patch notes', patchVersion, '...');
    const pHtml = await getText(BASE + '/patch-notes/original/' + patchVersion);
    const pFlight = flightFromHtml(pHtml);
    const starts = [...pFlight.matchAll(/\{"id":"hero-([a-z0-9-]+)"/g)].filter((m) => !['changes', 'changes-heading'].includes(m[1]));
    const COLOR_KIND = { '#44ff88': 'buff', '#ff4444': 'nerf', '#00aaff': 'adjust', '#c084fc': 'feature' };
    const TYPE_LABEL = { feature: 'Hero Feature', adjust: 'Penyesuaian', buff: 'Buff', nerf: 'Nerf' };
    const heroes = {};
    for (let i = 0; i < starts.length; i++) {
      const slug = starts[i][1];
      const s = starts[i].index;
      const e = i + 1 < starts.length ? starts[i + 1].index : Math.min(pFlight.length, s + 40000);
      const block = pFlight.slice(s, e);
      const color = ((block.match(/boxShadow":"0 0 0 1\.5px (#[0-9a-fA-F]+)/) || block.match(/backgroundColor":"(#[0-9a-fA-F]+)"/) || block.match(/borderColor":"(#[0-9a-fA-F]+)/) || [])[1] || '').toLowerCase();
      const kind = block.includes('Hero Feature') ? 'feature' : (COLOR_KIND[color] || 'adjust');
      const nameM = block.match(/"heroName":"([^"]+)"/);
      let summary = '';
      const sumM = block.match(new RegExp('"openKey":"hero:' + slug + '","children":"((?:[^"\\\\]|\\\\.)*)"'));
      if (sumM) { try { summary = JSON.parse('"' + sumM[1] + '"'); } catch (e) { summary = sumM[1]; } }
      const detailStart = block.indexOf('hero-' + slug + '-details');
      const isFeature = kind === 'feature';
      // detail items: target (alt) -> field -> old value -> new value(s) / plain notes
      const changes = [];
      const itemRe = /"alt":"([^"]+)"/g;
      let im;
      if (!isFeature) {
        while ((im = itemRe.exec(block))) {
          const win = block.slice(im.index, im.index + 2600);
          const fld = win.match(/"font-heading font-bold text-text-primary break-words","children":\[" ","([^"]+)"\]/);
          const oldM = win.match(/"className":"text-text-muted break-words","children":"((?:[^"\\]|\\.)*)"/) || win.match(/"className":"text-text-muted break-words","children":\["([^"]+)"/);
          const newM = win.match(/"className":"font-semibold break-words min-w-0","style":\{"color":"#[0-9a-fA-F]+"\},"children":"((?:[^"\\]|\\.)*)"/);
          const noteM = win.match(/"className":"mt-1 text-\[13px\] text-text-muted leading-relaxed","children":"((?:[^"\\]|\\.)*)"/);
          const unesc = (s) => { try { return JSON.parse('"' + s + '"'); } catch (e) { return s; } };
          if (fld || oldM || newM || noteM) {
            const ch = { target: im[1] };
            if (fld) ch.field = fld[1];
            if (oldM) ch.from = unesc(oldM[1]);
            if (newM) ch.to = unesc(newM[1]);
            if (noteM && !oldM && !newM) ch.note = unesc(noteM[1]);
            if (ch.from === undefined && ch.to === undefined && ch.note === undefined) continue;
            if (!changes.some((c) => c.target === ch.target && c.field === ch.field && c.from === ch.from && c.to === ch.to && c.note === ch.note)) changes.push(ch);
          }
        }
      }
      let summaryOut = summary;
      if (isFeature) summaryOut = 'Hero sorotan (Hero Feature) di patch ini — cek catatan resmi untuk detailnya.';
      if (kind === 'adjust' && !summaryOut) summaryOut = 'Penyesuaian atribut/role hero.';
      heroes[slug] = { name: nameM ? nameM[1] : slug, kind, kindLabel: TYPE_LABEL[kind] || kind, color, summary: summaryOut, changes: changes.slice(0, 10) };
    }
    const dateM = pFlight.match(/"datePublished":"([^"]+)"/);
    patchOut = { source: 'MLBBHub patch notes', fetchedAt: new Date().toISOString(), version: patchVersion, datePublished: dateM ? dateM[1] : null, heroes };
    writeFileSync(resolve(rawDir, 'hub-patch.json'), JSON.stringify(patchOut));
    console.log('  patch heroes:', Object.keys(heroes).length);
  } catch (e) { console.log('  patch notes failed:', e.message); }
}
console.log('Done.');
