/* ---------- Wheel of Destiny planner ---------- */
let wb = store.get('wheel', { voc: 'knight', pts: {} }), wSel = null;
const wAvail = () => Math.max(0, val('whL') - 50) + Math.max(0, val('whX'));
function wAdd(id, n) { // n > 0 adds, n < 0 removes; Infinity = max
  const p = wb.pts[id] || 0;
  if (n > 0) { if (!isOpen(wb.pts, id)) return toast('Locked: fill a slice next to it first'); const left = wAvail() - wStats(wb.pts, wb.voc).used; if (left <= 0) return toast('No points left'); wb.pts[id] = Math.min(wCap(id), p + Math.min(n, left)); }
  else { const q = Math.max(0, p + n); if (q) wb.pts[id] = q; else delete wb.pts[id]; wPruneP(wb.pts); }
  store.set('wheel', wb); run('wheel');
}
const wBar = (p, cap, col) => `<div class="wbar"><i style="width:${Math.min(100, p / cap * 100)}%;background:${col}"></i><span>${gp(p)}/${gp(cap)}</span></div>`;
function wDedNow(id, voc, p) { // current dedication totals for a slice, like the in-game panel
  const ded = W.slice[id][0], [hp, mp, cp] = W.ded[voc];
  return { hp: [`+${gp(hp * p)} Hit Points`], mana: [`+${gp(mp * p)} Mana`], cap: [`+${gp(cp * p)} Capacity`], hpmana: [`+${gp(hp * p)} Hit Points`, `+${gp(mp * p)} Mana`], mit: [`${(W.mitPerPt * p).toFixed(2)}% Mitigation Multiplier`] }[ded];
}
const wOff = h => String(h).replace(/#3f3f3f/gi, '#77725f').replace(/#ffffff/gi, '#f2b83b'); // official text colours tuned for the dark theme
function wPanel(id, voc, mode) { // mode 'sel' (with buttons) or 'info' (hover)
  const s = wStats(wb.pts, voc), O = window.WOD || {};
  if (!id) return mode === 'sel' ? '<p class="note wp-empty">Select a slice …</p>' : '<p class="note wp-empty">Move the cursor over a slice or revelation perk …</p>';
  if (id.length === 1) { // revelation corner
    const di = W.domains.findIndex(d => d.k === id), d = W.domains[di], st = s.st[id], e = s.eff[id], next = W.revAt[Math.min(st, 2)], lid = W.icon[voc].rev[di], L = O.LargePerkInfos && O.LargePerkInfos[lid];
    const desc = L ? wOff(L.LongInfoPerLevel[st] || L.LongInfoPerLevel[0]) : esc(di === 0 ? W.revDesc.gift : di === 2 ? W.revDesc.avatar : W.revDesc[voc][di - 1]);
    return `${wBar(e, next, d.col)}<div class="wp-h">Revelation Perk (${st ? 'Stage ' + st : 'Locked'})</div><div class="wp-rev">${wSprEl('big', lid, 34)}<div class="wp-big" style="color:${d.col}">${esc(revName(voc, di))}</div></div><div class="wp-d">${desc}</div>
      <p class="note">${gp(e)} points in this domain${s.revm[id] ? ` (incl. ${s.revm[id] * W.revMastery} Revelation Mastery)` : ''}. Stages at 250 / 500 / 1,000; each gives +${W.revBonus.join(' / +')} damage & healing.</p>`;
  }
  const pk = wPerk(id, voc), d = wDom[id], p = wb.pts[id] || 0, cap = wCap(id), full = p >= cap, open = isOpen(wb.pts, id), M = O.MediumPerkInfos && O.MediumPerkInfos[wConvInfoId(id, voc)];
  const long = M ? (M.Aug1Info ? `Stage I: ${esc(M.Aug1Info)}<br>Stage II: ${esc(M.Aug2Info)}` : esc(M.LongInfo || '').replace(/\n/g, '<br>')) : esc(pk.long || '');
  return `${wBar(p, cap, d.col)}
    <div class="wp-h">Dedication Perk</div><div class="wp-v">${wDedNow(id, voc, p).map((t, i) => `<span class="wp-line">${wSprEl('small', WSMALL[W.slice[id][0]][i], 16)}${esc(t)}</span>`).join('')}</div><div class="note">${esc(pk.dedTxt)}</div>
    <div class="wp-h">Conviction Perk ${full ? '<span class="pos">· active</span>' : ''}</div><div class="wp-rev">${wSprEl('med', wMedId(id, voc), 30)}<div class="wp-v">${esc(pk.c)}</div></div>${long ? `<div class="note">${long}</div>` : ''}
    ${open ? '' : '<p class="neg wp-d">Locked: fill a slice next to it first.</p>'}
    ${mode === 'sel' ? `<div class="wp-btns"><button class="btn sm" data-a="-Infinity">−Max</button><button class="btn sm" data-a="-1">− 1</button><button class="btn sm" data-a="1">+ 1</button><button class="btn sm" data-a="Infinity">+Max</button></div>` : '<p class="note wp-foot">Right-click fills or empties a slice. Click to select it.</p>'}`;
}
tool('wheel', 'Planners', 'Wheel of Destiny', `
<p class="lead">Hover a slice to see what it gives, click to select it and add points, right-click to fill or empty it in one go. Centre slices are always open; a slice opens when a slice next to it is full, and only full slices give their conviction perk. The four corner ornaments are your revelation perks; they grow as you reach each stage.</p>
<div class="cols">
  <div class="card"><div class="g3"><div><label for="whV">Vocation</label><select id="whV">${opts(VOCS, wb.voc)}</select></div>
    <div><label for="whL">Level</label><input id="whL" type="number" min="1" value="600" data-keep></div>
    <div><label for="whX">Extra points</label><input id="whX" type="number" min="0" value="0" data-keep title="Promotion scrolls, Hunting Task Shop, quests, grade IV mods"></div></div>
    <svg id="whSvg" viewBox="0 0 522 522" role="group" aria-label="Wheel of Destiny" style="width:100%;max-width:560px;display:block;margin:14px auto 0;touch-action:manipulation"></svg>
    <div class="wpanels"><section class="wpanel"><h3>Selection</h3><div id="whSel"></div></section><section class="wpanel"><h3>Information</h3><div id="whInfo" aria-live="polite"></div></section></div>
    <div class="row" style="margin-top:10px"><button class="btn sm" id="whCopy">Copy build code</button><button class="btn sm" id="whPaste">Load code from clipboard</button><button class="btn sm" id="whReset">Reset</button></div>
    <p class="note">Extra points: Promotion Scrolls (up to 50), Hunting Task Shop, quests and grade IV gem mods. Slice perks match the official tibia.com planner (Winter Update 2026).</p>
  </div>
  <div><div class="card" id="whSum"></div><div class="card" id="whPerks"></div></div>
</div>`, () => {
  const voc = wb.voc = $('whV').value, svg = $('whSvg'), avail = wAvail(), s = wStats(wb.pts, voc);
  svg.innerHTML = wDraw(wb.pts, voc, avail - s.used, true, wSel);
  const hov = $('whHov'), info = id => { $('whInfo').innerHTML = wPanel(id, voc, 'info'); };
  $('whSel').innerHTML = wPanel(wSel, voc, 'sel'); info(null);
  $('whSel').querySelectorAll('[data-a]').forEach(b => b.onclick = () => wAdd(wSel, +b.dataset.a));
  svg.querySelectorAll('[data-s]').forEach(e => {
    const id = e.dataset.s, toggle = () => { wSel = id; wAdd(id, (wb.pts[id] || 0) > 0 ? -Infinity : Infinity); };
    e.onclick = () => { wSel = id; run('wheel'); };
    e.oncontextmenu = ev => { ev.preventDefault(); toggle(); };
    e.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); toggle(); } else if (ev.key === ' ') { ev.preventDefault(); wSel = id; run('wheel'); } else if (ev.key === '+' || ev.key === '=') { wSel = id; wAdd(id, 1); } else if (ev.key === '-') { wSel = id; wAdd(id, -1); } };
    e.onmouseenter = e.onfocus = () => { hov.setAttribute('d', wSlicePath(id)); info(id); const mk = $('whMark'); if (mk) mk.setAttribute('visibility', 'hidden'); };
  });
  const mark = $('whMark');
  svg.querySelectorAll('[data-r]').forEach(e => { e.onmouseenter = e.onfocus = () => { hov.setAttribute('d', ''); const [cx, cy] = WCORNER[e.dataset.r]; mark.setAttribute('x', cx - 24); mark.setAttribute('y', cy - 24); mark.setAttribute('visibility', 'visible'); info(e.dataset.r); }; });
  svg.onmouseleave = () => { hov.setAttribute('d', ''); mark.setAttribute('visibility', 'hidden'); info(null); };
  $('whSum').innerHTML = wSummary(s, voc, avail);
  $('whPerks').innerHTML = wPerks(s, voc);
}, () => {
  $('whV').onchange = () => { wb.voc = $('whV').value; store.set('wheel', wb); run('wheel'); };
  $('whReset').onclick = () => { wb.pts = {}; wSel = null; store.set('wheel', wb); run('wheel'); };
  $('whCopy').onclick = () => copy('HDMW1:' + btoa(JSON.stringify([wb.voc, val('whL'), val('whX'), WIDS.map(id => wb.pts[id] || 0)])));
  $('whPaste').onclick = async () => {
    try { const t = (window.desk ? await window.desk.readClip() : await navigator.clipboard.readText()).trim(); if (!t.startsWith('HDMW1:')) throw 0;
      const [vc, L, X, ps] = JSON.parse(atob(t.slice(6))); wLoad(vc, L, X, ps); toast('Build loaded'); }
    catch (e) { toast('No wheel code on the clipboard'); } };
});
function wLoad(vc, L, X, ps) { // ps: array in WIDS order or object
  wb = { voc: vc, pts: {} }; wSel = null; WIDS.forEach((id, i) => { const p = Array.isArray(ps) ? ps[i] : ps[id]; if (p) wb.pts[id] = Math.min(wCap(id), p); }); wPruneP(wb.pts); store.set('wheel', wb);
  kept.whL = String(L); kept.whX = String(X); store.set('inputs', kept);
  if (built.wheel) { $('whV').value = vc; $('whL').value = L; $('whX').value = X; run('wheel'); }
}
