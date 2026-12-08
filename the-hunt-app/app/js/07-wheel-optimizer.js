/* ---------- Wheel optimizer ---------- */
// goal weights: per point in hp / mana / cap / mitigation slices (hp&mana slices count for both), then per perk
const WGOALS = {
  dmg: ['Damage', { hp: .02, mana: .03, cap: 0, mit: .02, skill: 14, ll: 4, ml: 6, sp: 8, pass: 10, ves: 5, rev: 1.6 }],
  tank: ['Survival (HP, mitigation, leech)', { hp: .07, mana: .02, cap: 0, mit: .09, skill: 4, ll: 10, ml: 4, sp: 3, pass: 8, ves: 3, rev: .5 }],
  bal: ['Balanced', { hp: .04, mana: .04, cap: .005, mit: .05, skill: 9, ll: 6, ml: 5, sp: 5, pass: 8, ves: 4, rev: 1 }],
  mana: ['Mana pool & mana leech', { hp: .01, mana: .09, cap: 0, mit: .02, skill: 6, ll: 3, ml: 12, sp: 4, pass: 6, ves: 3, rev: .6 }],
};
function wDist(full) { // cheapest points to fill each slice from the current full set (Dijkstra)
  const d = {}; WIDS.forEach(id => d[id] = full.has(id) ? 0 : Infinity);
  const q = []; WIDS.forEach(id => { if (!full.has(id) && (wRing[id] === 0 || W.adj[id].some(n => full.has(n)))) { d[id] = wCap(id); q.push(id); } });
  while (q.length) { q.sort((a, b) => d[a] - d[b]); const u = q.shift(); for (const v of wOpens[u]) if (!full.has(v) && d[u] + wCap(v) < d[v]) { d[v] = d[u] + wCap(v); q.push(v); } }
  return d;
}
function wReqs(voc, want) { // -> list of { label, need: k, of: [slices] } or { label, dom, pts }
  const r = [], v = W.voc[voc], by = c => WIDS.filter(id => W.slice[id][1] === c);
  W.domains.forEach((d, i) => { if (want.rev[d.k]) r.push({ label: `${revName(voc, i)} stage ${want.rev[d.k]}`, dom: d.k, pts: W.revAt[want.rev[d.k] - 1] });
    if (want.ves[d.k]) r.push({ label: `${want.ves[d.k]} ${d.name.toLowerCase()} vessel${want.ves[d.k] > 1 ? 's' : ''}`, need: want.ves[d.k], of: by('vessel').filter(id => wDom[id].k === d.k) }); });
  SPK.forEach(k => { if (want.sp[k]) r.push({ label: `${v[k][0]} stage ${want.sp[k]}`, need: want.sp[k], of: by(k) }); });
  PSK.forEach(k => { if (want.pass[k]) r.push({ label: v[k][0], need: 1, of: by(k) }); });
  if (want.skill) r.push({ label: `+${want.skill} ${W.skill[voc]}`, need: want.skill, of: by('skill') });
  return r;
}
function wOptimize(voc, budget, reqs, g) {
  const score = full => {
    const pts = {}; full.forEach(id => pts[id] = wCap(id)); const s = wStats(pts, voc), dist = wDist(full); let sc = 0, met = 0;
    for (const q of reqs) {
      if (q.dom) { const have = s.eff[q.dom]; if (have >= q.pts) { sc += 1000; met++; } else sc -= (q.pts - have) * 2; }
      else { const have = q.of.filter(id => full.has(id)).length; if (have >= q.need) { sc += 1000; met++; } else sc -= q.of.filter(id => !full.has(id)).map(id => dist[id]).sort((a, b) => a - b).slice(0, q.need - have).reduce((a, b) => a + b, 0) * 2; }
    }
    sc += (s.dp.hp + s.dp.hpmana) * g.hp + (s.dp.mana + s.dp.hpmana) * g.mana + s.dp.cap * g.cap + s.dp.mit * g.mit + s.sk * g.skill + s.ll / .75 * g.ll + s.ml / .25 * g.ml + s.dmg * g.rev
      + SPK.reduce((a, k) => a + Math.min(2, s.conv[k] || 0), 0) * g.sp + PSK.reduce((a, k) => a + (s.conv[k] || 0), 0) * g.pass + Object.values(s.ves).reduce((a, b) => a + b, 0) * g.ves;
    // tie-breaks after the goal: mitigation, then mana, then capacity
    return { sc, met, used: s.used, tb: [s.dp.mit, s.dp.mana + s.dp.hpmana, s.dp.cap] };
  };
  const key = f => WIDS.map(id => f.has(id) ? 1 : 0).join('');
  let beam = [{ full: new Set(), ...score(new Set()) }], best = beam[0];
  const cmp = (a, b) => a.met !== b.met ? b.met - a.met : Math.abs(a.sc - b.sc) > 1e-9 ? b.sc - a.sc : b.tb[0] - a.tb[0] || b.tb[1] - a.tb[1] || b.tb[2] - a.tb[2];
  const better = (a, b) => cmp(a, b) < 0;
  for (let step = 0; step < 36 && beam.length; step++) {
    const seen = new Set(), next = [];
    for (const st of beam) for (const id of WIDS) {
      if (st.full.has(id) || st.used + wCap(id) > budget || !(wRing[id] === 0 || W.adj[id].some(n => st.full.has(n)))) continue;
      const f = new Set(st.full); f.add(id); const k = key(f); if (seen.has(k)) continue; seen.add(k);
      const c = { full: f, ...score(f) }; next.push(c); if (better(c, best)) best = c;
    }
    next.sort(cmp); beam = next.slice(0, 120);
  }
  // spend leftovers on the open slice worth the most per point
  const pts = {}; best.full.forEach(id => pts[id] = wCap(id)); const left = budget - best.used;
  if (left > 0) { const per = id => { const ded = W.slice[id][0]; return ded === 'hpmana' ? g.hp + g.mana : g[ded] || 0; };
    const TB = { mit: 3, mana: 2, hpmana: 2, cap: 1 }, tb = id => TB[W.slice[id][0]] || 0;
    const cand = WIDS.filter(id => !best.full.has(id) && isOpen(pts, id)).sort((a, b) => per(b) - per(a) || tb(b) - tb(a))[0]; if (cand) pts[cand] = Math.min(left, wCap(cand)); }
  return { pts, met: best.met, unmet: reqs.filter(q => q.dom ? (wStats(pts, voc).eff[q.dom]) < q.pts : q.of.filter(id => isFull(pts, id)).length < q.need) };
}
let wo = store.get('wopt', { voc: 'knight', goal: 'dmg', rev: {}, ves: {}, sp: {}, pass: {}, skill: 0 }), woLast = null;
const st3 = (n, sel, max = 3) => opts(Array.from({ length: max + 1 }, (_, i) => [i, i ? (n || 'Stage ') + i : '–']), sel);
tool('wheelopt', 'Planners', 'Wheel optimizer', `
<p class="lead">Tell it what you must have and what to chase after that; it searches the wheel for the best way to spend your points within the unlock rules. Send the result to the planner to tweak it.</p>
<div class="calc">
  <div><div class="card"><h2>You</h2><div class="g3"><div><label for="woV">Vocation</label><select id="woV">${opts(VOCS, wo.voc)}</select></div>
    <div><label for="woL">Level</label><input id="woL" type="number" min="1" value="600" data-keep></div>
    <div><label for="woX">Extra points</label><input id="woX" type="number" min="0" value="0" data-keep></div></div>
    <label for="woG">After the must-haves, maximise</label><select id="woG">${opts(Object.entries(WGOALS).map(([k, [n]]) => [k, n]), wo.goal)}</select>
    <div class="row" style="margin-top:12px"><button class="btn pri" id="woGo">Find best wheel</button><button class="btn sm" id="woClr">Clear must-haves</button></div></div>
  <div class="card" id="woWant"></div></div>
  <div><div class="card" id="woOut"><p class="note">Pick your must-haves and hit <b>Find best wheel</b>.</p></div></div>
</div>`, () => {
  const voc = wo.voc = $('woV').value, v = W.voc[voc];
  wo.goal = $('woG').value; store.set('wopt', wo);
  $('woWant').innerHTML = `<h2>Must-haves</h2><table><tbody>
    ${W.domains.map((d, i) => `<tr><td><b style="color:${d.col}">${d.name}</b> <span class="note">${esc(revName(voc, i))}</span></td><td><select data-w="rev.${d.k}" aria-label="${d.name} revelation stage">${st3('Stage ', wo.rev[d.k] || 0)}</select></td><td><select data-w="ves.${d.k}" aria-label="${d.name} vessels">${st3('Vessels ', Math.min(wo.ves[d.k] || 0, W.vesselsPerDomain), W.vesselsPerDomain)}</select></td></tr>`).join('')}
    ${SPK.map(k => `<tr><td colspan="2"><b>${esc(v[k][0])}</b></td><td><select data-w="sp.${k}" aria-label="${esc(v[k][0])} stage">${st3('Stage ', wo.sp[k] || 0, 2)}</select></td></tr>`).join('')}
    ${PSK.map(k => `<tr><td colspan="2"><b>${esc(v[k][0])}</b> <span class="note">passive</span></td><td><select data-w="pass.${k}" aria-label="${esc(v[k][0])}">${opts([[0, '–'], [1, 'Wanted']], wo.pass[k] || 0)}</select></td></tr>`).join('')}
    <tr><td colspan="2"><b>+${W.skill[voc]}</b></td><td><select data-w="skill" aria-label="Skill bonus">${opts([0, 1, 2, 3, 4].map(i => [i, i ? '+' + i : '–']), wo.skill || 0)}</select></td></tr></tbody></table>
    <p class="note">Revelation stages need 250 / 500 / 1,000 points in that domain; each full Revelation Mastery slice counts as +125. Each domain has 2 gem vessels. Spell stage 2 needs both of its slices.</p>`;
  $('woWant').querySelectorAll('[data-w]').forEach(s => s.onchange = () => { const [a, b] = s.dataset.w.split('.'); if (b) wo[a][b] = +s.value; else wo[a] = +s.value; store.set('wopt', wo); });
}, () => {
  $('woV').onchange = () => { wo.voc = $('woV').value; woLast = null; $('woOut').innerHTML = '<p class="note">Vocation changed: hit <b>Find best wheel</b>.</p>'; run('wheelopt'); };
  $('woG').onchange = () => run('wheelopt');
  $('woClr').onclick = () => { Object.assign(wo, { rev: {}, ves: {}, sp: {}, pass: {}, skill: 0 }); store.set('wopt', wo); run('wheelopt'); };
  $('woGo').onclick = () => {
    const voc = wo.voc, budget = Math.max(0, val('woL') - 50) + Math.max(0, val('woX')), reqs = wReqs(voc, wo);
    $('woOut').innerHTML = '<p class="note">Searching…</p>';
    setTimeout(() => {
      const t0 = performance.now(), r = wOptimize(voc, budget, reqs, WGOALS[wo.goal][1]), s = wStats(r.pts, voc); woLast = { voc, pts: r.pts };
      $('woOut').innerHTML = `${r.unmet.length ? `<p class="err">Couldn't fit with ${gp(budget)} points: ${r.unmet.map(q => esc(q.label)).join(', ')}. Drop something or add points.</p>` : reqs.length ? `<p class="pos" style="margin-top:0"><b>All ${reqs.length} must-haves fit.</b></p>` : ''}
        <svg viewBox="0 0 522 522" role="img" aria-label="Optimised wheel" style="width:100%;max-width:420px;display:block;margin:0 auto">${wDraw(r.pts, voc, budget - s.used, false)}</svg>
        <div class="row" style="margin:10px 0"><button class="btn pri" id="woOpen">Open in planner</button><span class="note">Found in ${Math.round(performance.now() - t0)} ms</span></div>
        ${wSummary(s, voc, budget)}<div style="margin-top:14px">${wPerks(s, voc)}</div>`;
      $('woOpen').onclick = () => { wLoad(voc, val('woL'), val('woX'), woLast.pts); show('wheel'); };
    }, 30);
  };
});
