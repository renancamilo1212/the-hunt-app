// Builds app/loot-data.js: every creature on TibiaWiki with its Bestiary info, loot and measured drop chances.
//   node tools/build-loot.js          (about 80 requests, half a minute)
// Chances come from the wiki's "Loot Statistics" pages (players' kill counts): kills that dropped the item / kills.
// Creatures or items nobody has counted only get the wiki's rarity word, never a made-up number.
const fs = require('fs'), path = require('path');
const API = 'https://tibia.fandom.com/api.php?format=json&formatversion=2&action=query', OUT = path.join(__dirname, '..', 'app', 'loot-data.js');
const RAR = ['always', 'common', 'uncommon', 'semi-rare', 'rare', 'very rare'];
const key = s => String(s).toLowerCase().replace(/[_\s]+/g, ' ').trim();
const num = s => +String(s || '').replace(/,/g, '').trim() || 0;
const field = (src, k) => { const m = src.match(new RegExp('^[ \\t]*\\|[ \\t]*' + k + '[ \\t]*=[ \\t]*(.*)$', 'mi')); return m ? m[1].replace(/<!--.*?-->|<[^>]+>/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\{\{[^}]*\}\}/g, '').trim() : ''; };

/* creature page → [{ n: item, a: amount, r: rarity word }] */
function lootTable(src) {
  return [...src.matchAll(/\{\{\s*Loot Item\s*\|([^{}]*)\}\}/gi)].map(m => {
    const o = { n: '', a: '', r: '' };
    m[1].split('|').map(x => x.trim()).filter(x => x && !x.includes('=')).forEach(x => { if (RAR.includes(x.toLowerCase())) o.r = x.toLowerCase(); else if (!o.n && /^[\d\s,\-–?+]+$/.test(x)) o.a = x; else if (!o.n) o.n = x; });
    return o;
  }).filter(o => o.n);
}
/* statistics page → the block to trust: the newest game version with a decent sample, else the biggest sample */
const ver = v => { const [a, b] = String(v).split('.').map(x => parseInt(x, 10) || 0); return a * 100 + (String(v).split('.')[1] || '').padEnd(2, '0').slice(0, 2) * 1 || a * 100 + (b || 0); };
function lootStats(src, name) {
  const all = [...src.matchAll(/\{\{\s*Loot2(_RC)?\s*\|([\s\S]*?)\}\}/gi)].map(m => {
    const parts = m[2].split(/\n\s*\||\|(?=[^\]]*(?:\[\[|$))/).map(x => x.trim().replace(/^\|/, '')), f = {}, it = {};
    parts.forEach(p => {
      const kv = p.match(/^(version|kills|name)\s*=\s*(.*)$/i); if (kv) { f[kv[1].toLowerCase()] = kv[2].trim(); return; }
      const t = p.match(/^(.+?),\s*times:\s*([\d,]+)/i); if (!t) return;
      const a = (p.match(/amount:\s*([\d\s\-–]+)/i) || [])[1];
      it[key(t[1].replace(/\[\[|\]\]/g, ''))] = { n: t[1].replace(/\[\[|\]\]/g, '').trim(), x: num(t[2]), a: a ? a.trim() : '' };
    });
    return { rc: !!m[1], v: f.version || '', kills: num(f.kills), name: f.name || name, it };
  }).filter(b => b.kills > 0 && key(b.name) === key(name));
  return all.filter(b => b.kills >= 300).sort((a, b) => ver(b.v) - ver(a.v))[0] || all.sort((a, b) => b.kills - a.kills)[0] || null;
}
/* both → drops, most likely first. The loot table says what it drops today; old statistics can list items since removed. */
function drops(table, st) {
  const out = {}, pct = i => Math.min(100, i.x / st.kills * 100);
  table.forEach(o => { const k = key(o.n), s = st && st.it[k]; if (!out[k]) out[k] = { n: o.n, a: o.a || (s && s.a) || '', r: o.r, p: s ? pct(s) : null }; });
  if (st && !table.length) Object.entries(st.it).forEach(([k, s]) => { if (k !== 'empty') out[k] = { n: s.n, a: s.a, r: '', p: pct(s) }; });
  return Object.values(out).map(d => ({ ...d, a: d.a === '1' || d.a === '0-1' ? '' : d.a })).sort((a, b) => (b.p ?? -1) - (a.p ?? -1) || RAR.indexOf(a.r || 'very rare') - RAR.indexOf(b.r || 'very rare'));
}
const bossClass = s => (field(s, 'bosstiaryclass').match(/^(Bane|Archfoe|Nemesis)$/i) || [''])[0];
/* pages → the compact form the app reads: items[] once, creatures as arrays */
function pack(out, stats) {
  const items = [], ix = {}, id = n => ix[key(n)] ?? (ix[key(n)] = items.push(n) - 1), c = [];
  Object.keys(out).sort().forEach(t => {
    const s = out[t]; if (!/\{\{\s*Infobox Creature/i.test(s)) return;
    const n = t, st = stats[key(t)] ? lootStats(stats[key(t)], t) : null, d = drops(lootTable(s), st), used = st && d.some(x => x.p != null);
    c.push([n, num((field(s, 'hp').match(/[\d,]+/) || [])[0]), num((field(s, 'exp').match(/[\d,]+/) || [])[0]), field(s, 'bestiaryclass'), field(s, 'bestiarylevel'), field(s, 'occurrence'), /^yes/i.test(field(s, 'isboss')) ? 1 : 0,
      used ? st.kills : 0, used ? st.v.split('.').slice(0, 2).join('.') : '', used && st.rc ? 1 : 0, d.map(x => [id(x.n), x.a, Math.max(0, RAR.indexOf(x.r) + 1), x.p == null ? -1 : +x.p.toPrecision(3)]),
      ...(bossClass(s) ? [[bossClass(s), num((field(s, 'cooldown').match(/[\d.]+/) || [])[0])]] : [])]); // bosses: Bosstiary class, hours between fights (0 = the wiki doesn't say)
  });
  return { t: Date.now(), items, c };
}
/* some sprites are only a redirect to another creature's or item's file (Arthei.gif → Arachir the Ancient One.gif): the app builds image paths from names, so list the real file for those */
async function sprAlias(names, get) {
  const o = {}, miss = [], ns = [...new Set(names.filter(Boolean))];
  for (let i = 0; i < ns.length; i += 50) {
    const b = ns.slice(i, i + 50), j = await get(API + '&redirects=1&titles=' + encodeURIComponent(b.map(n => 'File:' + n + '.gif').join('|')));
    const norm = Object.fromEntries((j.query.normalized || []).map(x => [x.from, x.to]));
    const red = Object.fromEntries((j.query.redirects || []).map(x => [x.from, x.to]));
    const gone = new Set(j.query.pages.filter(p => p.missing).map(p => p.title));
    b.forEach(n => { const a = 'File:' + n + '.gif', t = red[norm[a] || a]; if (t) o[n] = t.replace(/^File:/, ''); else if (gone.has(norm[a] || a)) miss.push(n); });
    await new Promise(z => setTimeout(z, 200));
  }
  /* no file at all: loot tables sometimes capitalise differently ("Almost A Treasure" → Almost a Treasure.gif) */
  const small = n => n.replace(/(?!^)\b(A|An|And|Of|The|To|In|On|For|With|From)\b/g, w => w.toLowerCase()), alt = miss.filter(n => small(n) !== n);
  for (let i = 0; i < alt.length; i += 50) {
    const j = await get(API + '&titles=' + encodeURIComponent(alt.slice(i, i + 50).map(n => 'File:' + small(n) + '.gif').join('|')));
    const ok = new Set(j.query.pages.filter(p => !p.missing).map(p => p.title));
    alt.slice(i, i + 50).forEach(n => { if (ok.has('File:' + small(n) + '.gif')) o[n] = small(n) + '.gif'; });
  }
  return o;
}
async function main() {
  const get = async u => { for (let k = 0; ; k++) { const r = await fetch(u, { headers: { 'User-Agent': 'HuntDosMininu/1.0 (desktop app)' } }); if (r.ok) return r.json(); if (k >= 3) throw new Error('TibiaWiki said HTTP ' + r.status); await new Promise(z => setTimeout(z, 3000 * (k + 1))); } };
  const list = async (q, k) => { const o = []; let c = ''; for (;;) { const j = await get(API + q + c); o.push(...j.query[k].map(x => x.title)); if (!j.continue) return o; c = '&' + new URLSearchParams(j.continue); } };
  const pages = async ts => { const o = {}; for (let i = 0; i < ts.length; i += 50) { const j = await get(API + '&prop=revisions&rvprop=content&rvslots=main&titles=' + encodeURIComponent(ts.slice(i, i + 50).join('|'))); j.query.pages.forEach(p => { if (p.revisions) o[p.title] = p.revisions[0].slots.main.content; }); } return o; };
  const cat = c => list(`&list=categorymembers&cmtitle=Category:${c}&cmlimit=500&cmtype=page&cmnamespace=0`, 'categorymembers');
  const out = await pages([...new Set([...await cat('Creatures'), ...await cat('Bestiary_Creatures')])]);
  const sp = await pages(await list('&list=allpages&apnamespace=112&aplimit=500', 'allpages')), stats = {};
  Object.entries(sp).forEach(([t, s]) => stats[key(t.replace(/^[^:]+:/, ''))] = s);
  const d = pack(out, stats); d.spr = await sprAlias([...d.c.map(x => x[0]), ...d.items], get); const counted = d.c.filter(x => x[7]).length;
  if (d.c.length < 1500 || counted < 1000) throw new Error(`only ${d.c.length} creatures, ${counted} with statistics: the wiki's format changed? Nothing written.`);
  // the monthly job releases this unattended: nothing changed = leave the file alone, a big drop = something broke on the wiki's side
  const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8').replace(/^[\s\S]*?window\.LOOT = /, '').replace(/;\s*$/, '')) : null;
  if (old) {
    const of = x => ({ creatures: x.c.length, 'with statistics': x.c.filter(y => y[7]).length, drops: x.c.reduce((a, y) => a + y[10].length, 0), bestiary: x.c.filter(y => y[4]).length, bosstiary: x.c.filter(y => y[11]).length }), was = of(old), is = of(d);
    Object.keys(was).forEach(k => { if (is[k] < was[k] * .95) throw new Error(`${k} fell from ${was[k]} to ${is[k]}: that looks broken. Nothing written.`); });
    if (JSON.stringify([old.items, old.c, old.spr]) === JSON.stringify([d.items, d.c, d.spr])) return console.log('No changes on TibiaWiki.');
    const m = new Map(old.c.map(x => [x[0], x])), flat = (o, x) => JSON.stringify([...x.slice(0, 10), x[10].map(y => [o.items[y[0]], ...y.slice(1)]), x[11]]); // item numbers shift when one is added
    console.log(`${d.c.filter(x => !m.has(x[0])).length} new creatures, ${d.c.filter(x => m.has(x[0]) && flat(old, m.get(x[0])) !== flat(d, x)).length} updated`);
  }
  fs.writeFileSync(OUT, '/* generated by tools/build-loot.js from TibiaWiki (tibia.fandom.com, CC BY-SA). Do not edit by hand. */\nwindow.LOOT = ' + JSON.stringify(d) + ';\n');
  console.log(`${d.c.length} creatures, ${counted} with drop statistics, ${d.items.length} items, ${Object.keys(d.spr).length} redirected sprites, ${Math.round(fs.statSync(OUT).size / 1024)} KB`);
}
module.exports = { lootTable, lootStats, drops, pack, sprAlias };
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1); });
