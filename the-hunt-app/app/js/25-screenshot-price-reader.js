/* ---------- Screenshot price reader (Market window → prices) ---------- */
let myStat = store.get('myStat', {}); const myS = id => (myStat[mkW] || {})[id];
let myPx = store.get('myPx', {}), shot = null, shotBusy = '', shotErr = '';
const myP = id => (myPx[mkW] || {})[id];
/* what your newest screenshot says an item costs: the cheapest sell offer, or the 30-day average from Details */
function myBuy(id, w = mkW) {
  const m = (myPx[w] || {})[id], s = (myStat[w] || {})[id], a = [];
  if (m && m.sell > 0) a.push({ p: m.sell, t: m.t }); if (s && s.sell && s.sell.avg > 0) a.push({ p: s.sell.avg, t: s.t });
  return a.sort((x, y) => y.t - x.t)[0] || null;
}
/* price to pay right now: your screenshot when it is newer than TibiaMarket's scan, else the cheapest offer, else the month's average */
function mkPay(id, v, w = mkW) { const m = myBuy(id, w), p = !v ? 0 : v.sell_offer > 0 ? v.sell_offer : v.month_average_sell > 0 ? v.month_average_sell : 0; return m && (!p || !v.time || m.t > v.time * 1000) ? m.p : p; }
const agoS = t => { const m = (Date.now() - t) / 6e4; return m < 1 ? 'now' : m < 60 ? Math.round(m) + 'm ago' : m < 2880 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago'; };
function shotNum(t) { // OCR token → number, fixing the pixel-font mix-ups (Z→2, O→0, l→1 …)
  const raw = t.replace(/[^\w,.]/g, ''), core = raw.replace(/k{1,2}$/i, '');
  if (!raw || core.replace(/[^0-9OoIlZzSsBgq]/g, '').length < core.replace(/[,.]/g, '').length * .6 || !/\d/.test(raw)) return null;
  const s = raw.replace(/(?<=[\dOoIl])[trj](?=[\dOoIlZzSsBgq]{3}(?:\D|$))/g, ',').replace(/[Oo]/g, '0').replace(/[Il]/g, '1').replace(/[Zz]/g, '2').replace(/[Ss]/g, '5').replace(/B/g, '8').replace(/[gq]/g, '9');
  let m = s.match(/^(\d+(?:[.,]\d+)?)(k{1,2})$/i); if (m) return parseFloat(m[1].replace(',', '.')) * (m[2].length === 2 ? 1e6 : 1e3);
  if (/^\d{1,3}([,.]\d{3})+$/.test(s) || /^\d+$/.test(s)) return +s.replace(/[,.]/g, '');
  return null;
}
function shotRows(r) { // words → visual rows (same height), fragments of one number glued back together
  const ws = []; r.lines.forEach(l => l.words.forEach(w => ws.push({ ...w, cy: w.y + w.h / 2 })));
  ws.sort((a, b) => a.cy - b.cy); const rows = [];
  ws.forEach(w => { const row = rows.find(q => Math.abs(q.cy - w.cy) < 5); row ? row.ws.push(w) : rows.push({ cy: w.cy, ws: [w] }); });
  rows.forEach(row => {
    row.ws.sort((a, b) => a.x - b.x); const out = [];
    row.ws.forEach(w => { const p = out[out.length - 1]; if (p && w.x - (p.x + p.w) < 6 && /[\d,.OoZ]$/.test(p.t) && /^[\d,.OoZlI]/.test(w.t) && (/,$/.test(p.t) || /^,/.test(w.t) || w.x - (p.x + p.w) < 3)) { p.t += w.t; p.w = w.x + w.w - p.x; } else out.push({ ...w }); });
    row.ws = out; row.t = out.map(w => w.t).join(' ');
  });
  return rows;
}
/* Market → Details view: 30-day statistics per offer side (transactions, highest, average, lowest) */
const ST_K = [['n', /transact/i], ['hi', /highest/i], ['avg', /average/i], ['lo', /lowest/i]];
function shotStats(rows, sH, bH) {
  if (!rows.some(q => /transact/i.test(q.t)) || !rows.some(q => /average/i.test(q.t))) return null;
  const hx = (h, re) => { const w = h && h.ws.find(w => re.test(w.t)); return w ? w.x : null; };
  const H = [sH && { k: 'sell', cy: sH.cy, x: hx(sH, /^s[e3]l/i) }, bH && { k: 'buy', cy: bH.cy, x: hx(bH, /^bu[yv]/i) }].filter(h => h && h.x != null);
  const side = H.length === 2 && Math.abs(H[0].cy - H[1].cy) < 12; // the two blocks next to each other, or one under the other
  const out = { sell: {}, buy: {} }, all = rows.flatMap(q => q.ws.map(o => ({ ...o, cy: q.cy })));
  rows.forEach(q => q.ws.forEach(w => {
    const k = (ST_K.find(([, re]) => re.test(w.t)) || [])[0]; if (!k) return;
    let h;
    if (side) h = H.filter(h => h.x <= w.x + 15).sort((a, b) => b.x - a.x)[0];
    else h = H.filter(h => h.cy < q.cy).sort((a, b) => b.cy - a.cy)[0];
    if (!h) return;
    const lim = side ? (H.find(o => o.x > h.x + 20) || { x: Infinity }).x - 5 : Infinity;
    const v = all.filter(o => Math.abs(o.cy - q.cy) < 9 && o.x > w.x + w.w - 2 && o.x < lim).sort((a, b) => Math.abs(a.cy - q.cy) - Math.abs(b.cy - q.cy) || a.x - b.x).map(o => shotNum(o.t)).find(n => n != null && n >= 0);
    if (v != null && out[h.k][k] == null) out[h.k][k] = v;
  }));
  const ok = o => o.avg > 0 || o.n >= 0 && o.n != null;
  return ok(out.sell) || ok(out.buy) ? out : null;
}
function shotParse(r) {
  const rows = shotRows(r), find = re => rows.find(q => re.test(q.t));
  const sH = find(/s[e3]l{1,2}[\s.]*of+[eo]rs?/i), bH = find(/bu[yv][\s.]*of+[eo]rs?/i);
  const res = { sell: [], buy: [], cands: [], found: !!(sH || bH), stats: shotStats(rows, sH, bH) };
  if (!res.found) return res;
  const hx = (h, re) => { const w = h && h.ws.find(w => re.test(w.t)); return w ? w.x : null; }; // x of the header word itself, not the row's first word
  const x0 = Math.min(...[hx(sH, /^s[e3]l/i), hx(bH, /^bu[yv]/i)].filter(v => v != null)) - 30, x1 = x0 + 820;
  const take = (h, other) => {
    if (!h) return [];
    const lo = h.cy + 4, hi = other && other.cy > h.cy ? other.cy - 4 : h.cy + 420, out = [], loose = [];
    const hd = rows.find(q => q.cy > h.cy && q.cy < h.cy + 40 && /amount/i.test(q.t) && /total/i.test(q.t)), col = re => { const w = hd && hd.ws.find(w => re.test(w.t)); return w ? w.x : null; };
    const cA = col(/amount/i), cT = col(/total/i), cE = col(/ends/i);
    rows.filter(q => q.cy > (hd ? hd.cy : lo) + 4 && q.cy < hi).forEach(q => {
      const nw = q.ws.filter(w => w.x > x0 && w.x < x1).map(w => ({ x: w.x, v: shotNum(w.t) })).filter(o => o.v != null && o.v > 0), n = nw.map(o => o.v);
      if (cA != null && cT != null) { // columns from the header row: amount | piece price | total price
        const inC = (a, b) => (nw.find(o => o.x >= a && o.x < b) || {}).v;
        const am = inC(cA - 20, cA + 60), pc = inC(cA + 60, cT - 8), tt = inC(cT - 8, cE != null ? cE - 8 : cT + 140);
        if (pc && (am && tt ? Math.abs(am * pc - tt) <= Math.max(2, tt * .002) : tt ? tt % pc === 0 && tt / pc <= 1e5 : false)) { out.push({ amount: am || tt / pc, piece: pc, total: tt || am * pc }); return; }
        if (pc) loose.push({ amount: am || 0, piece: pc, total: tt || 0, loose: true });
      }
      for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) for (let k = j + 1; k < n.length; k++)
        if (n[i] <= 1e5 && Math.abs(n[i] * n[j] - n[k]) <= Math.max(2, n[k] * .002)) { out.push({ amount: n[i], piece: n[j], total: n[k] }); return; }
    });
    // a row that failed the check but reads as a better price than the checked ones and close to them is kept, flagged as unchecked
    if (out.length) { const ps = out.map(o => o.piece).sort((a, b) => a - b), mid = ps[ps.length >> 1]; loose.filter(o => Math.abs(o.piece - mid) <= mid * .2).forEach(o => out.push(o)); }
    return out;
  };
  if (!res.stats) { res.sell = take(sH, bH).sort((a, b) => a.piece - b.piece); res.buy = take(bH, sH).sort((a, b) => b.piece - a.piece); }
  // item: any market item name written in the shot, longest first; names inside a longer match are dropped
  if (mkItems) {
    const txt = ' ' + rows.map(q => q.t).join(' \n ').toLowerCase().replace(/[^a-z' \n]/g, ' ').replace(/ +/g, ' ') + ' ';
    const hit = mkItems.filter(i => i.name.length >= 4 && txt.includes(' ' + i.name.toLowerCase() + ' ')).sort((a, b) => b.name.length - a.name.length);
    res.cands = hit.filter((i, k) => !hit.slice(0, k).some(o => o.name.toLowerCase().includes(i.name.toLowerCase()))).map(i => i.id).slice(0, 12);
  }
  return res;
}
function shotSave(id) {
  if (!shot || !shot.p || !id) return;
  const p = shot.p, w = shot.world || mkW, sell = p.sell.length ? p.sell[0].piece : 0, buy = p.buy.length ? p.buy[0].piece : 0;
  if (p.stats) {
    if (shot.saved && shot.saved !== id && myStat[w]) delete myStat[w][shot.saved];
    (myStat[w] = myStat[w] || {})[id] = { t: shot.t, sell: p.stats.sell, buy: p.stats.buy }; store.set('myStat', myStat);
  } else {
    if (shot.saved && shot.saved !== id) { if (myPx[w]) delete myPx[w][shot.saved]; histDel(w, shot.saved, shot.t); }
    (myPx[w] = myPx[w] || {})[id] = { t: shot.t, sell, buy, ns: p.sell.length, nb: p.buy.length };
    store.set('myPx', myPx); histAdd(w, id, shot.t, sell, buy, 's');
  }
  shot.saved = id; shot.id = id;
  if (!mkWatch.includes(id)) { mkWatch.unshift(id); store.set('mkWatch', mkWatch); }
  mkCheckAlerts(); rerun('mygear');
}
/* which item is selected: the highlighted row's name (re-read by the main process) checked against its icon */
const shNorm = t => String(t).toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/ +/g, ' ').trim();
function shSim(a, b) { if (a === b) return 1; const m = a.length, n = b.length; if (!m || !n) return 0; let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return 1 - prev[n] / Math.max(m, n); }
function shPx(src, size) { return new Promise((ok, no) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), w = size || im.naturalWidth, h = size || im.naturalHeight; c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, 0, 0, w, h); ok({ w, h, d: g.getImageData(0, 0, w, h).data }); }; im.onerror = () => no(new Error('image')); im.src = src; }); }
function shIconScore(ic, sp) { // 100 × (1 − correlation) over the sprite's opaque pixels, best alignment: ignores the game drawing it darker. The item count in the corner is skipped
  let best = Infinity;
  for (let dy = 0; dy + 32 <= ic.h; dy++) for (let dx = 0; dx + 32 <= ic.w; dx++) {
    let n = 0, sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { if (x >= 20 && y >= 22) continue; const j = (y * 32 + x) * 4; if (sp.d[j + 3] < 160) continue; const i = ((y + dy) * ic.w + x + dx) * 4;
      for (let c = 0; c < 3; c++) { const a = ic.d[i + c], b = sp.d[j + c]; sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b; n++; } }
    if (n < 120) continue;
    const va = saa - sa * sa / n, vb = sbb - sb * sb / n; if (va <= 0 || vb <= 0) continue;
    best = Math.min(best, 100 * (1 - (sab - sa * sb / n) / Math.sqrt(va * vb)));
  }
  return best;
}
const sprUrl = it => `https://static.wikia.nocookie.net/tibia/images/${sprOf(it)}/revision/latest?path-prefix=en`;
async function shotPick(r, p) {
  const sel = r.sel; if (!sel || !mkItems) return null;
  const t = shNorm(sel.text), byName = t ? mkItems.map(i => [i, shSim(t, shNorm(i.name))]).sort((a, b) => b[1] - a[1]) : [];
  const rows = shotRows(r), iw = rows.flatMap(q => q.ws).find(w => /^items:?$/i.test(w.t)), sw = iw && rows.flatMap(q => q.ws).find(w => /^search:$/i.test(w.t) && w.y > iw.y && Math.abs(w.x - iw.x) < 80), sq = sw && shNorm(rows.filter(q => q.cy > sw.y + sw.h && q.cy < sw.y + sw.h + 30).flatMap(q => q.ws).filter(w => Math.abs(w.x - sw.x) < 80).map(w => w.t).join(' '));
  const cands = [...new Set([...byName.filter(x => x[1] >= .5).slice(0, 6).map(x => x[0]), ...(sq && sq.length >= 3 ? mkItems.filter(i => i.name.toLowerCase().includes(sq)).slice(0, 20) : []), ...p.cands.map(mkItem).filter(Boolean)])].filter(i => i.spr).slice(0, 30);
  const sc = {}; let ic = null;
  if (sel.icon && window.desk && window.desk.imgData) try {
    ic = await shPx(sel.icon);
    await Promise.all(cands.map(async i => { try { sc[i.id] = shIconScore(ic, await shPx(await window.desk.imgData(sprUrl(i)), 32)); } catch {} }));
  } catch {}
  const ranked = Object.entries(sc).sort((a, b) => a[1] - b[1]), [bi, bs] = ranked[0] || [], s2 = ranked[1] ? ranked[1][1] : Infinity, OK = 15;
  const top = byName[0], nameHit = top && top[1] >= .85 ? top[0] : null;
  if (nameHit) { const s = sc[nameHit.id]; if (s == null || s < OK || !(bs < s * .6)) return { id: nameHit.id, how: s < OK ? 'name + icon' : 'name', sc: s }; }
  if (bs < OK && s2 > bs * 1.25) return { id: +bi, how: 'icon', sc: bs };
  return null;
}
async function shotGot(r) {
  shotBusy = ''; shotErr = '';
  if (!mkItems) await loadItems().catch(() => {});
  const p = shotParse(r); shot = { t: Date.now(), file: r.file, p, saved: 0, id: 0 }; shotGot.last = r;
  const ch = shotChar(r.file); if (ch) { shot.char = ch; try { const c = await Promise.race([charInfo(ch), new Promise(z => setTimeout(z, 4000))]); if (c && c.world) shot.world = c.world; } catch {} }
  if (!p.found) shotErr = `No Market window found in ${r.file}. Open the item's offers in the Market, then take the screenshot.`;
  else if (!p.stats && !p.sell.length && !p.buy.length) shotErr = 'Found the Market window but could not read any offer row clearly. Try again with the window bigger or the zoom at 100%.';
  else {
    const watched = p.cands.filter(id => mkWatch.includes(id)), pk = await shotPick(r, p).catch(() => null);
    if (pk) { shot.pick = pk; if (!p.cands.includes(pk.id)) p.cands.unshift(pk.id); }
    shot.id = pk ? pk.id : p.cands.length === 1 ? p.cands[0] : watched.length === 1 ? watched[0] : 0;
    if (shot.id) { shotSave(shot.id); const it = mkItem(shot.id); toast(`Saved in-game price: ${it ? it.name : '#' + shot.id}`); notify(shot.p.stats ? 'Market statistics read' : 'Market price read', shot.p.stats ? `${it ? mkCap(it.name) : 'Item'}: avg ${gp(shot.p.stats.sell.avg)} (sell offers) · ${gp(shot.p.stats.buy.avg)} (buy offers)` : `${it ? mkCap(it.name) : 'Item'}: ${shot.p.sell.length ? 'buy now ' + gp(shot.p.sell[0].piece) : ''}${shot.p.buy.length ? ' · sell now ' + gp(shot.p.buy[0].piece) : ''}`); }
  }
  rerun('market');
}
if (window.desk && window.desk.onShot) window.desk.onShot((k, r) => {
  if (k === 'start') { shotBusy = `Reading ${r}…`; rerun('market'); }
  else if (k === 'read') shotGot(r);
  else { shotBusy = ''; shotErr = `Could not read ${r.file}: ${r.msg}`; rerun('market'); }
});
const statTbl = st => `<table class="tipt"><thead><tr><th></th><th class="n">Sell offers</th><th class="n">Buy offers</th></tr></thead><tbody>${[['Transactions', 'n'], ['Highest', 'hi'], ['Average', 'avg'], ['Lowest', 'lo']].map(([l, k]) => `<tr><th>${l}</th><td class="n${k === 'avg' ? ' gold' : ''}">${st.sell[k] != null ? gp(st.sell[k]) : '–'}</td><td class="n${k === 'avg' ? ' pos' : ''}">${st.buy[k] != null ? gp(st.buy[k]) : '–'}</td></tr>`).join('')}</tbody></table>`;
function shotHtml() {
  if (!window.desk || !window.desk.shotLatest) return '<p class="note">Only works in the desktop app.</p>';
  let h = `<p class="note">In Tibia, open an item in the Market and press your screenshot hotkey: on the <b>offers</b> list for current prices, or on <b>Details</b> for the 30-day statistics (averages, highest, lowest). Saved for <b>${esc(mkW)}</b>. Only hotkey screenshots are read.</p>`;
  if (shotBusy) h += `<p class="gold">${esc(shotBusy)}</p>`;
  if (shotErr) h += `<p class="err">${esc(shotErr)}</p>`;
  if (shot && shot.p && (shot.p.stats || shot.p.sell.length || shot.p.buy.length)) {
    const p = shot.p, ids = [...new Set([...p.cands, ...mkWatch])], it = shot.id && mkItem(shot.id);
    const list = (a, k) => a.length ? `<table class="tipt"><thead><tr><th class="n">Amount</th><th class="n">Piece price</th><th class="n">Total</th></tr></thead><tbody>${a.slice(0, 6).map(o => `<tr${o.loose ? ' title="This row did not pass the amount × price check"' : ''}><td class="n">${o.amount ? gp(o.amount) : '?'}</td><td class="n ${k}">${gp(o.piece)}${o.loose ? ' <small>(unchecked)</small>' : ''}</td><td class="n">${o.total ? gp(o.total) : '?'}</td></tr>`).join('')}</tbody></table>` : '<p class="note">None read.</p>';
    h += `<div class="shot"><div class="itm">${it ? spr(it, 32) : ''}<div><b>${it ? esc(mkCap(it.name)) : 'Which item is this?'}</b><br><small class="note">Screenshot at ${ukT(shot.t, { hour: '2-digit', minute: '2-digit' })}${shot.saved ? ` · <span class="pos">saved for ${esc(shot.world || mkW)}</span>` : ''}${shot.pick && shot.pick.id === shot.id ? ` · <span class="note" title="Read from the highlighted row in the Items list">selected item, matched by ${shot.pick.how}</span>` : ''}${shot.world && shot.world !== mkW ? ` <span class="gold">(${esc(shot.char)} plays on ${esc(shot.world)})</span>` : ''}</small></div></div>
      <label for="shotItem">${shot.saved ? 'Wrong item? Change it' : 'Pick the item to save it'}</label><div class="row"><select id="shotItem" style="flex:1"><option value="">Choose…</option>${ids.map(id => { const i = mkItem(id); return i ? `<option value="${id}"${id === shot.id ? ' selected' : ''}>${esc(i.name)}${p.cands.includes(id) ? ' (in screenshot)' : ''}</option>` : ''; }).join('')}</select><button class="btn sm pri" id="shotOk">Save</button></div>
      ${p.stats ? `<h4 class="shh">Statistics read (last 30 days)</h4>${statTbl(p.stats)}<p class="note">Check a number or two against the game before trusting it. A dash means it couldn't be read.</p></div>` : `<h4 class="shh">Sell offers read (${p.sell.length}): what you'd pay</h4>${list(p.sell, 'gold')}<h4 class="shh">Buy offers read (${p.buy.length}): what you'd get</h4>${list(p.buy, 'pos')}
      <p class="note">Rows are checked: amount × piece price must equal the total, so misread numbers get thrown out. Compare the top row with the game before trusting it${p.sell.concat(p.buy).some(o => o.loose) ? ', especially rows marked unchecked' : ''}.</p></div>`}`;
  }
  return h + `<div class="row" style="margin-top:8px"><button class="btn sm" id="shotLast">Read my latest screenshot</button></div>`;
}
function shotWire() {
  const b = $('shotLast'); if (b) b.onclick = async () => { shotBusy = 'Reading latest screenshot…'; shotErr = ''; rerun('market'); try { shotGot(await window.desk.shotLatest()); } catch (e) { shotBusy = ''; shotErr = errMsg(e); rerun('market'); } };
  const ok = $('shotOk'); if (ok) ok.onclick = () => { const id = +$('shotItem').value; if (!id) return toast('Pick the item first'); shotSave(id); toast('Saved'); run('market'); };
  sprFix($('shotOut'));
}
tool('market', 'Live', 'Market prices', `
<p class="lead">Live Market prices per world (TibiaMarket). Search an item to add it to your watchlist; one click refreshes the lot. Tells you when an NPC pays more than the Market.</p>
<div class="card" id="mkLook" hidden style="margin-bottom:14px"></div>
<div class="cols"><div><div class="card"><h2>Find an item</h2>
  <div class="g2"><div><label for="mkW">World</label><select id="mkW"><option>${esc(mkW)}</option></select></div>
  <div><label for="mkQ">Item</label><input id="mkQ" placeholder="e.g. gold ingot" autocomplete="off"></div></div>
  <div id="mkHits" class="hits"></div>
  <p class="note">Data: tibiamarket.top, updated a few times a day. Item list is cached for a week.</p>
</div><div class="card"><h2>Screenshot price check</h2><div id="shotOut"></div></div></div><div class="card"><div class="row" style="justify-content:space-between"><h2>Watchlist</h2><button class="btn sm" id="mkRef">Refresh prices</button></div><p class="note" id="mkMsg" aria-live="polite"></p><div id="mkOut"></div></div></div>`, () => {
  const cur = mkVals[mkW], now = Date.now(), nv = cur ? '–' : '…';
  $('mkMsg').innerHTML = mkMsg || (cur ? `Prices for ${esc(mkW)}, fetched ${ukT(cur.t)}.` : 'Hit Refresh to fetch prices.');
  if (!mkItems) { $('mkOut').innerHTML = '<p class="note">Loading item list…</p>'; return; }
  mkLookDraw();
  $('mkOut').innerHTML = mkWatch.length ? `<table><thead><tr><th>Item</th><th class="n" title="Lowest sell offer: what you pay to buy right now">Buy now</th><th class="n" title="Highest buy offer: what you get selling right now">Sell now</th><th class="n">Month avg</th><th>Sell to</th><th></th></tr></thead><tbody>${mkWatch.map(id => {
    const it = mkItem(id) || { name: '#' + id, npc: 0 }, v = cur && cur.v[id], m = myP(id), mine = m && (!v || !v.time || m.t > v.time * 1000);
    const so = mine ? m.sell : v ? v.sell_offer : 0, bo = mine ? m.buy : v ? v.buy_offer : 0, npcWins = it.npc > 0 && it.npc >= bo, tag = mine ? `<br><small class="note" title="From your screenshot">in-game, ${agoS(m.t)}</small>` : '';
    return `<tr><td><div class="itm" data-mk="${id}" tabindex="0">${spr(it)}<div>${esc(it.name)}${v && v.month_sold >= 0 ? `<br><small class="note">${gp(v.month_sold)} sold / ${gp(v.month_bought)} bought this month</small>` : ''}</div></div></td><td class="n${mine ? ' gold' : ''}">${v || mine ? mp(so) + tag : nv}</td><td class="n${mine ? ' gold' : ''}">${v || mine ? mp(bo) + tag : nv}</td>${(() => { const ms = myS(id), useMe = ms && ms.sell.avg > 0 && (!v || !v.time || ms.t > v.time * 1000); return useMe ? `<td class="n gold">${mp(ms.sell.avg)}<br><small class="note" title="30-day average from your Details screenshot">in-game, ${agoS(ms.t)}</small></td>` : `<td class="n">${v ? mp(v.month_average_sell) : nv}</td>`; })()}
      <td>${!v && !mine ? '–' : npcWins ? `<b class="gold">NPC ${gp(it.npc)}</b><br><small class="note">${/^Rashid,/.test(it.npcAt) ? `Rashid (today: ${rashid(now)})` : esc(it.npcAt)}</small>` : `<b class="pos">Market</b>${it.npc ? `<br><small class="note">NPC only ${gp(it.npc)}</small>` : ''}`}</td>
      <td class="n" style="white-space:nowrap"><button class="btn sm${mkAl[id] ? ' pri' : ''}" data-al="${id}" title="Price alert" aria-label="Price alert for ${esc(it.name)}" aria-expanded="${mkAlOpen === id}">${mkAl[id] ? '⚑' : '⚐'}</button> <button class="btn sm" data-x="${id}" aria-label="Remove ${esc(it.name)}">✕</button></td></tr>${alRow(id, it)}`; }).join('')}</tbody></table>` : '<p class="note">Empty. Search an item on the left.</p>';
  $('mkOut').querySelectorAll('[data-x]').forEach(e => e.onclick = () => { mkWatch = mkWatch.filter(i => i !== +e.dataset.x); store.set('mkWatch', mkWatch); run('market'); });
  alWire();
  sprFix($('mkOut'));
  $('shotOut').innerHTML = shotHtml(); shotWire();
  if (!cur || now - cur.t > 3 * 36e5) { if (!mkBusy && !mkMsg) mkRefresh(); }
}, () => {
  loadWorlds().then(ws => { $('mkW').innerHTML = opts(ws.map(w => [w, w]), mkW); }).catch(() => {});
  loadItems().then(() => { run('market'); }).catch(e => { $('mkOut').innerHTML = `<p class="err">Could not load the item list: ${errMsg(e)}</p>`; });
  $('mkW').onchange = () => { mkW = $('mkW').value; store.set('mkWorld', mkW); mkMsg = ''; if (mkLookId) mkLookFetch(); run('market'); };
  $('mkRef').onclick = () => { mkMsg = ''; mkRefresh(); };
  $('mkQ').oninput = () => {
    const q = $('mkQ').value.trim().toLowerCase();
    if (!mkItems || q.length < 2) { $('mkHits').innerHTML = ''; return; }
    const hits = mkItems.filter(i => i.name.toLowerCase().includes(q)).sort((a, b) => (b.name.toLowerCase().startsWith(q) - a.name.toLowerCase().startsWith(q)) || a.name.length - b.name.length).slice(0, 12);
    $('mkHits').innerHTML = hits.length ? hits.map(i => `<button class="btn sm hit" data-i="${i.id}" data-mk="${i.id}">${spr(i, 32)}<span>${esc(i.name)}${mkWatch.includes(i.id) ? ' ✓' : ''}<small>${esc(i.cat)}</small></span></button>`).join('') : '<p class="note">No item matches.</p>';
    sprFix($('mkHits'));
    $('mkHits').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const id = +b.dataset.i; if (!mkWatch.includes(id)) { mkWatch.unshift(id); store.set('mkWatch', mkWatch); } $('mkQ').value = ''; $('mkHits').innerHTML = ''; mkMsg = ''; mkRefresh(); });
  };
});
