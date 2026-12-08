/* ---------- price history (your screenshots + TibiaMarket snapshots) ---------- */
let myHist = store.get('myHist', {});
function histAdd(w, id, t, sell, buy, src) {
  if (!(sell > 0 || buy > 0)) return;
  const a = ((myHist[w] = myHist[w] || {})[id] = myHist[w][id] || []), i = a.findIndex(x => x[0] === t);
  const row = [t, sell > 0 ? sell : 0, buy > 0 ? buy : 0, src];
  if (i >= 0) a[i] = row; else { a.push(row); a.sort((x, y) => x[0] - y[0]); if (a.length > 300) a.splice(0, a.length - 300); }
  store.set('myHist', myHist);
}
function histDel(w, id, t) { const a = myHist[w] && myHist[w][id]; if (!a) return; const i = a.findIndex(x => x[0] === t); if (i >= 0) { a.splice(i, 1); store.set('myHist', myHist); } }
function histSvg(id) {
  const a = (myHist[mkW] || {})[id]; if (!a || a.length < 2) return a && a.length ? '<p class="note">Price history starts with the next refresh or screenshot.</p>' : '';
  const W2 = 400, H = 70, t0 = a[0][0], t1 = a[a.length - 1][0], vs = a.flatMap(r => [r[1], r[2]]).filter(v => v > 0), lo = Math.min(...vs), hi = Math.max(...vs), sp = Math.max(1, hi - lo);
  const X = t => 4 + (t1 > t0 ? (t - t0) / (t1 - t0) : .5) * (W2 - 8), Y = v => H - 6 - (v - lo) / sp * (H - 14);
  const line = (k, c) => { const p = a.filter(r => r[k] > 0).map(r => `${X(r[0]).toFixed(1)},${Y(r[k]).toFixed(1)}`); return p.length > 1 ? `<polyline points="${p.join(' ')}" fill="none" stroke="${c}" stroke-width="1.6"/>` : ''; };
  const dots = a.filter(r => r[3] === 's').map(r => `<circle cx="${X(r[0]).toFixed(1)}" cy="${Y(r[1] || r[2]).toFixed(1)}" r="2.4" fill="#fff"/>`).join('');
  return `<h4>Price history · ${esc(mkW)}</h4><svg class="spark" viewBox="0 0 ${W2} ${H}" width="100%" height="${H}" role="img" aria-label="Price history">${line(1, '#f2b83b')}${line(2, '#5ec26a')}${dots}
    <text x="${W2 - 2}" y="10" text-anchor="end" font-size="9" fill="#aaa">${gp(hi)}</text><text x="${W2 - 2}" y="${H - 1}" text-anchor="end" font-size="9" fill="#aaa">${gp(lo)}</text></svg>
    <p class="note"><b class="gold">━</b> buy now · <b class="pos">━</b> sell now · white dots = your screenshots · ${a.length} points since ${ukT(t0, { day: '2-digit', month: 'short' })}</p>`;
}
