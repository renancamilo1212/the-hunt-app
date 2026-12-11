/* Monthly: every Market item should have a TibiaWiki picture where the app looks for it.
   Lists the ones that don't (with a guess at the right file when the wiki has one), so they can go into SPR_FIX
   in app/js/24-market-prices.js. Writes sprites-missing.md when something's missing; exit code is always 0. */
const fs = require('fs'), path = require('path');
const A = require('../tests/load.js')();
const UA = { headers: { 'User-Agent': 'HuntDosMininu/1.0 (monthly check)' } };
const API = 'https://tibia.fandom.com/api.php?format=json&formatversion=2&action=query';
const get = async u => { for (let i = 0; ; i++) { try { const r = await fetch(u, UA); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } catch (e) { if (i >= 3) throw e; await new Promise(r => setTimeout(r, 3000 * (i + 1))); } } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const title = it => { const n = A.itemName(it.name, it.wiki_name); return A.SPR_FIX[n.toLowerCase()] || it.wiki_name || A.wikiTitle(n); }; // same as sprOf in the app

async function main() {
  const items = await get('https://api.tibiamarket.top/item_metadata');
  const byFile = new Map(); for (const it of items) if (it && it.name) { const t = title(it); if (!byFile.has(t)) byFile.set(t, []); byFile.get(t).push(it.name); }
  const files = [...byFile.keys()], missing = [];
  for (let i = 0; i < files.length; i += 50) {
    const part = files.slice(i, i + 50), t = part.map(n => 'File:' + n + '.gif');
    const j = await get(API + '&prop=imageinfo&titles=' + encodeURIComponent(t.join('|')));
    const ok = new Set(j.query.pages.filter(p => !p.missing).map(p => p.title)), norm = Object.fromEntries((j.query.normalized || []).map(x => [x.from, x.to]));
    part.forEach((n, k) => { if (!ok.has(norm[t[k]] || t[k])) missing.push(n); });
    await wait(300);
  }
  // a guess: the item's wiki page (after redirects), and the first .gif on it that isn't a generic icon
  const rows = [];
  for (const f of missing) {
    let guess = '';
    try {
      const j = await get(API + '&redirects=1&prop=images&imlimit=50&titles=' + encodeURIComponent(f));
      const p = j.query.pages.find(x => !x.missing), g = p && (p.images || []).map(x => x.title.replace(/^File:/, '')).find(x => /\.gif$/i.test(x) && !/Icon\.gif$/i.test(x));
      if (g) guess = g.replace(/\.gif$/i, '');
    } catch {}
    if (!guess) for (const n of byFile.get(f)) { // the name as TibiaMarket writes it, capitalised differently
      const c = [...new Set([n[0].toUpperCase() + n.slice(1), A.wikiTitle(n)])].filter(x => x !== f);
      if (!c.length) continue;
      try { const j = await get(API + '&prop=imageinfo&titles=' + encodeURIComponent(c.map(x => 'File:' + x + '.gif').join('|'))); const p = j.query.pages.find(x => !x.missing); if (p) { guess = p.title.replace(/^File:|\.gif$/g, ''); break; } } catch {}
    }
    rows.push({ file: f, names: byFile.get(f), guess }); await wait(300);
  }
  console.log(`${items.length} Market items, ${files.length} picture files, ${missing.length} missing on TibiaWiki`);
  rows.forEach(r => console.log(`- ${r.names.join(', ')}: no "${r.file}.gif"${r.guess ? ` (try "${r.guess}")` : ''}`));
  const out = path.join(__dirname, '..', 'sprites-missing.md');
  if (rows.length) fs.writeFileSync(out, `${rows.length} Market item${rows.length > 1 ? 's have' : ' has'} no picture on TibiaWiki where the app looks for it (checked ${new Date().toISOString().slice(0, 10)}).\n\n`
    + `Add each to \`SPR_FIX\` in \`the-hunt-app/app/js/24-market-prices.js\` (item name in lower case → TibiaWiki file name without .gif). If the wiki has no picture yet, use the closest item's.\n\n`
    + '| Item | Looked for | Wiki page has |\n|---|---|---|\n' + rows.map(r => `| ${r.names.join(', ')} | ${r.file}.gif | ${r.guess ? r.guess + '.gif' : 'nothing yet'} |`).join('\n') + '\n');
  else try { fs.unlinkSync(out); } catch {}
}
main().catch(e => { console.log('Sprite check could not finish: ' + e.message); });
