/* ---------- price alerts ---------- */
let mkAl = store.get('mkAlerts', {}), mkAlOpen = 0;
function mkNow(id, w = mkW) { // freshest buy-now / sell-now we know: your screenshot or TibiaMarket
  const v = mkVals[w] && mkVals[w].v[id], m = (myPx[w] || {})[id], mine = m && (!v || !v.time || m.t > v.time * 1000);
  return mine ? { so: m.sell, bo: m.buy, t: m.t } : v ? { so: v.sell_offer, bo: v.buy_offer, t: (v.time || 0) * 1000 } : null;
}
function mkCheckAlerts() {
  let ch = false;
  Object.entries(mkAl).forEach(([id, a]) => {
    const n = mkNow(+id); if (!n) return; const it = mkItem(+id), nm = it ? mkCap(it.name) : '#' + id;
    if (a.lo > 0) { const hit = n.so > 0 && n.so <= a.lo; if (hit && !a.fLo) { notify(`${nm}: buy now ${gp(n.so)}`, `At or under your ${gp(a.lo)} alert on ${mkW}.`, { icon: it && it.spr ? sprUrl(it) : '', tool: 'market' }); a.fLo = ch = true; } else if (!hit && a.fLo) { a.fLo = false; ch = true; } }
    if (a.hi > 0) { const hit = n.bo >= a.hi; if (hit && !a.fHi) { notify(`${nm}: sell now ${gp(n.bo)}`, `At or over your ${gp(a.hi)} alert on ${mkW}.`, { icon: it && it.spr ? sprUrl(it) : '', tool: 'market' }); a.fHi = ch = true; } else if (!hit && a.fHi) { a.fHi = false; ch = true; } }
  });
  if (ch) store.set('mkAlerts', mkAl);
}
const alRow = (id, it) => mkAlOpen !== id ? '' : `<tr class="alr"><td colspan="6"><div class="row" style="align-items:flex-end">
  <div><label for="alLo">Alert when buy now ≤</label><input id="alLo" type="number" min="0" value="${(mkAl[id] || {}).lo || ''}" placeholder="off"></div>
  <div><label for="alHi">Alert when sell now ≥</label><input id="alHi" type="number" min="0" value="${(mkAl[id] || {}).hi || ''}" placeholder="off"></div>
  <button class="btn sm pri" id="alSave">Save</button><button class="btn sm" id="alDel">Clear</button></div>
  <p class="note">Checked on every refresh and screenshot. With an alert set, prices refresh by themselves every hour while the app runs (tray is fine).</p></td></tr>`;
function alWire() {
  $('mkOut').querySelectorAll('[data-al]').forEach(e => e.onclick = () => { const id = +e.dataset.al; mkAlOpen = mkAlOpen === id ? 0 : id; run('market'); if (mkAlOpen) $('alLo').focus(); });
  const s = $('alSave'); if (!s) return;
  s.onclick = () => { const lo = +$('alLo').value || 0, hi = +$('alHi').value || 0; if (lo || hi) mkAl[mkAlOpen] = { lo, hi }; else delete mkAl[mkAlOpen]; store.set('mkAlerts', mkAl); mkAlOpen = 0; mkCheckAlerts(); run('market'); toast(lo || hi ? 'Alert saved' : 'Alert cleared'); };
  $('alDel').onclick = () => { delete mkAl[mkAlOpen]; store.set('mkAlerts', mkAl); mkAlOpen = 0; run('market'); toast('Alert cleared'); };
}
