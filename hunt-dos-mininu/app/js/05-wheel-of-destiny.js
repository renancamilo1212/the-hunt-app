/* ---------- Wheel of Destiny: shared helpers ---------- */
const W = D.wheel, WIDS = W.domains.flatMap(d => d.rings.flat());
const wRing = {}, wDom = {}; W.domains.forEach(d => d.rings.forEach((r, i) => r.forEach(id => { wRing[id] = i; wDom[id] = d; })));
const wCap = id => W.cap[wRing[id]];
const wOpens = {}; WIDS.forEach(id => wOpens[id] = []); WIDS.forEach(v => W.adj[v].forEach(u => wOpens[u].push(v))); // filling u can open v
const isFull = (pts, id) => (pts[id] || 0) >= wCap(id);
const isOpen = (pts, id) => wRing[id] === 0 || W.adj[id].some(n => isFull(pts, n));
function wPruneP(pts) { // drop slices no longer connected to the centre
  const ok = new Set(); let grew = true;
  while (grew) { grew = false; for (const id of WIDS) if (!ok.has(id) && pts[id] > 0 && (wRing[id] === 0 || W.adj[id].some(n => ok.has(n) && isFull(pts, n)))) { ok.add(id); grew = true; } }
  for (const id of WIDS) if (!ok.has(id)) delete pts[id];
}
const SPK = ['spA', 'spB', 'spC', 'spD', 'spE'], PSK = ['pass1', 'pass2'];
const revName = (voc, i) => i === 0 ? 'Gift of Life' : W.voc[voc].rev[i - 1];
function wStats(pts, voc) {
  const [hpP, mpP, cpP] = W.ded[voc], s = { used: 0, hp: 0, mp: 0, cp: 0, mit: 0, ll: 0, ml: 0, sk: 0, conv: {}, ves: {}, revm: {}, dpts: {}, eff: {}, st: {}, dmgRev: 0, dmgVes: 0, dmg: 0, dp: { hp: 0, mana: 0, cap: 0, mit: 0, hpmana: 0 } };
  for (const id of WIDS) { const p = pts[id] || 0; if (!p) continue; const [ded, c] = W.slice[id], k = wDom[id].k;
    s.used += p; s.dpts[k] = (s.dpts[k] || 0) + p; s.dp[ded] += p;
    if (ded === 'hp' || ded === 'hpmana') s.hp += hpP * p; if (ded === 'mana' || ded === 'hpmana') s.mp += mpP * p; if (ded === 'cap') s.cp += cpP * p; if (ded === 'mit') s.mit += W.mitPerPt * p;
    if (p >= wCap(id)) { s.conv[c] = (s.conv[c] || 0) + 1; if (c === 'lleech') s.ll += .75; if (c === 'mleech') s.ml += .25; if (c === 'skill') s.sk++;
      if (c === 'vessel') { s.ves[k] = (s.ves[k] || 0) + 1; s.dmgVes++; } if (c === 'revm') s.revm[k] = (s.revm[k] || 0) + 1; } }
  W.domains.forEach(d => { const e = s.eff[d.k] = (s.dpts[d.k] || 0) + (s.revm[d.k] || 0) * W.revMastery, st = W.revAt.filter(t => e >= t).length; s.st[d.k] = st; if (st) s.dmgRev += W.revBonus[st - 1]; });
  s.dmg = s.dmgRev + s.dmgVes;
  return s;
}
const wPerk = (id, voc) => { const [ded, conv] = W.slice[id], v = W.voc[voc], [hp, mp, cp] = W.ded[voc], di = W.domains.indexOf(wDom[id]);
  const dedTxt = { hp: `+${hp} hit points`, mana: `+${mp} mana`, cap: `+${cp} capacity`, hpmana: `+${hp} hit points & +${mp} mana`, mit: `+${W.mitPerPt}% mitigation` }[ded] + ' per point';
  const sp = conv.startsWith('sp') ? v[conv] : null;
  const c = sp ? `Augmented ${sp[0]}` : conv.startsWith('pass') ? v[conv][0] : { vessel: 'Gem vessel', skill: `+1 ${W.skill[voc]}`, lleech: '+0.75% life leech', mleech: '+0.25% mana leech', revm: `+${W.revMastery} Revelation Mastery: ${revName(voc, di)}` }[conv];
  const long = sp ? `Stage I: ${sp[1]} · Stage II: ${sp[2]} (stage II needs both of its slices)` : conv.startsWith('pass') ? v[conv][1]
    : { vessel: '+1 damage & healing and opens a vessel for a gem in this domain', revm: `Counts as ${W.revMastery} extra points towards this domain's revelation`, skill: '', lleech: '', mleech: '' }[conv];
  const tag = sp ? sp[0].split(' ').map(w => w[0]).join('') : conv.startsWith('pass') ? '★' : { vessel: '◆', skill: '+1', lleech: 'LL', mleech: 'ML', revm: 'R+' }[conv];
  return { dedTxt, c, long, tag }; };
function wArc(a0, a1, r0, r1) {
  const p = (a, r) => [(r * Math.cos(a * Math.PI / 180)).toFixed(1), (r * Math.sin(a * Math.PI / 180)).toFixed(1)];
  const [x0, y0] = p(a0, r1), [x1, y1] = p(a1, r1), [x2, y2] = p(a1, r0), [x3, y3] = p(a0, r0);
  return `M${x0},${y0}A${r1},${r1} 0 0 1 ${x1},${y1}L${x2},${y2}A${r0},${r0} 0 0 0 ${x3},${y3}Z`;
}
/* official art (wheel-art/, CipSoft) on a 522 px canvas, centre 261, rings 52 px */
const WA = 'wheel-art/', WC = 261, WR = [0, 52, 104, 156, 208, 260], wGeo = {};
W.domains.forEach(d => d.rings.forEach((ring, ri) => ring.forEach((id, si) => { const span = 90 / ring.length; wGeo[id] = [d.from + si * span, d.from + (si + 1) * span, Math.max(.5, WR[ri]), WR[ri + 1], ri]; })));
const wSlicePath = id => { const [a0, a1, r0, r1] = wGeo[id]; return wArc(a0, a1, r0, r1); };
const WCORNER = { G: [40, 40, ''], R: [482, 40, 'translate(522 0) scale(-1 1)'], P: [482, 482, 'translate(522 522) scale(-1 -1)'], B: [40, 482, 'translate(0 522) scale(1 -1)'] };
const WSPR = { med: ['icons-skillwheel-mediumperks.png', 30, 1860], big: ['icons-skillwheel-largeperks.png', 34, 544], small: ['icons-skillwheel-smallperks.png', 16, 80] };
const wSpr = (kind, idx, x, y, w) => { const [f, s, tw] = WSPR[kind]; return `<svg x="${x}" y="${y}" width="${w}" height="${w}" viewBox="${idx * s} 0 ${s} ${s}" pointer-events="none"><image href="${WA}${f}" width="${tw}" height="${s}"/></svg>`; };
const wSprEl = (kind, idx, w) => `<svg class="wp-ico" width="${w}" height="${w}" viewBox="0 0 ${w} ${w}" aria-hidden="true">${wSpr(kind, idx, 0, 0, w)}</svg>`;
const wDomIdx = id => W.domains.indexOf(wDom[id]);
function wMedId(id, voc) { const c = W.slice[id][1], I = W.icon; return c in I && typeof I[c] === 'number' && c !== 'revm' ? I[c] : c === 'revm' ? I.revm + I[voc].rev[wDomIdx(id)] : I[voc][c]; }
const wConvInfoId = (id, voc) => W.slice[id][1] === 'revm' ? 46 : wMedId(id, voc);
const WSMALL = { hp: [0], mana: [1], cap: [3], mit: [4], hpmana: [0, 1] };
function wDraw(pts, voc, left, live, sel) { // svg markup on a 0..522 canvas; live = interactive; sel = selected slice
  const s = wStats(pts, voc);
  let fills = '', icons = '', top = '';
  W.domains.forEach(d => d.rings.forEach((ring, ri) => ring.forEach(id => {
    const [a0, a1] = wGeo[id], p = pts[id] || 0, cap = wCap(id), open = isOpen(pts, id), pk = wPerk(id, voc);
    const op = p >= cap ? .62 : p > 0 ? .25 + .3 * p / cap : open && live ? .16 : 0;
    fills += `<path d="${wSlicePath(id)}" fill="${d.col}" fill-opacity="${op.toFixed(2)}" stroke="none" data-s="${id}"${live ? ` tabindex="0" role="button" aria-label="${esc(pk.c)}, ${p} of ${cap}" style="cursor:pointer"` : ''}/>`;
    if (id === sel) top = `<path d="${wSlicePath(id)}" fill="none" stroke="#e3f36d" stroke-width="3" stroke-linejoin="round" pointer-events="none"/>`;
    const am = (a0 + a1) / 2 * Math.PI / 180, rm = (WR[ri] + WR[ri + 1]) / 2 + (ri ? 0 : 4), x = rm * Math.cos(am), y = rm * Math.sin(am);
    icons += `<g opacity="${p >= cap || !live ? 1 : open ? .9 : .55}">${wSpr('med', wMedId(id, voc), x - 15, y - 15, 30)}${WSMALL[W.slice[id][0]].map((k, i) => wSpr('small', k, x - 17 + i * 11, y + 7, 12)).join('')}</g>`;
    if (p > 0 && p < cap) icons += `<text x="${x.toFixed(1)}" y="${(y - 19).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#fff" stroke="#000" stroke-width="2.5" paint-order="stroke" pointer-events="none">${p}/${cap}</text>`;
  })));
  let corners = '';
  W.domains.forEach((d, di) => { const [cx, cy, tf] = WCORNER[d.k], st = s.st[d.k], lid = W.icon[voc].rev[di];
    corners += `<image href="${WA}backdrop_skillwheel_largebonus_front${st}.png" width="178" height="178"${tf ? ` transform="${tf}"` : ''} pointer-events="none"/>`;
    corners += `<g opacity="${st ? 1 : .55}">${wSpr('big', lid, cx - 17, cy - 17, 34)}</g>`;
    if (live) corners += `<circle cx="${cx}" cy="${cy}" r="22" fill="transparent" data-r="${d.k}" tabindex="0" role="button" aria-label="${esc(revName(voc, di))} revelation perk, ${st ? 'stage ' + st : 'locked'}" style="cursor:help"/>`; });
  return `<image href="${WA}backdrop_skillwheel.png" width="522" height="522" pointer-events="none"/>
    <g transform="translate(${WC} ${WC})">${fills}</g>
    <image href="${WA}backdrop_skillwheel_front_${W.frontArt[voc]}.png" width="522" height="522" pointer-events="none"/>
    <g transform="translate(${WC} ${WC})">${icons}${top}<path id="whHov" fill="#fff" fill-opacity=".25" pointer-events="none" d=""/></g>
    ${corners}<image id="whMark" href="${WA}marker_largeperk.png" width="48" height="48" visibility="hidden" pointer-events="none"/>`;
}
const wRow = (a, b, cls = '') => `<tr><td>${a}</td><td class="n ${cls}">${b}</td></tr>`;
function wSummary(s, voc, avail) {
  return `<div class="figs">${fig('Points used', `${gp(s.used)} / ${gp(avail)}`, s.used > avail ? 'neg' : 'gold')}${fig('Damage & healing', '+' + s.dmg, 'gold')}</div>
    ${s.used > avail ? `<p class="err">Over budget by ${gp(s.used - avail)} points: raise level/extra points or empty some slices.</p>` : ''}
    <h2>Dedication perks</h2><table><tbody>${wRow('Hit points', '+' + gp(s.hp))}${wRow('Mana', '+' + gp(s.mp))}${wRow('Capacity', '+' + gp(s.cp))}${wRow('Mitigation multiplier', '+' + s.mit.toFixed(2) + '%')}</tbody></table>`;
}
function wPerks(s, voc) {
  const v = W.voc[voc], conv = [];
  if (s.sk) conv.push(wRow(`${W.skill[voc]} boost`, '+' + s.sk));
  if (s.ll) conv.push(wRow('Life leech', '+' + s.ll + '%')); if (s.ml) conv.push(wRow('Mana leech', '+' + s.ml.toFixed(2) + '%'));
  SPK.forEach(k => { const c = s.conv[k] || 0; if (c) conv.push(wRow(`Augmented ${esc(v[k][0])} <span class="note">${esc(c >= 2 ? v[k][1] + ' + ' + v[k][2] : v[k][1] + ' (other slice: ' + v[k][2] + ')')}</span>`, c >= 2 ? 'II' : 'I', 'gold')); });
  PSK.forEach(k => { if (s.conv[k]) conv.push(wRow(`${esc(v[k][0])} <span class="note">${esc(v[k][1])}</span>`, 'Active', 'pos')); });
  return `<h2>Conviction perks</h2><table><tbody>${conv.join('') || '<tr><td class="note">None yet: fill a slice completely to unlock its perk.</td></tr>'}</tbody></table>
    <h2 style="margin-top:14px">Revelation perks</h2><table><tbody>${wRow('Damage & healing from revelations', '+' + s.dmgRev, 'gold')}${W.domains.map((d, i) => { const e = s.eff[d.k], st = s.st[d.k], m = s.revm[d.k] || 0; return wRow(`<b style="color:${d.col}">${esc(revName(voc, i))}</b> <span class="note">${gp(e)} pts${m ? ` incl. ${m * W.revMastery} mastery` : ''}${st < 3 ? ` · ${gp(W.revAt[st] - e)} to stage ${st + 1}` : ''}</span>`, st ? 'Stage ' + st : 'Locked', st ? 'gold' : 'note'); }).join('')}</tbody></table>
    <h2 style="margin-top:14px">Vessels</h2><table><tbody>${wRow('Damage & healing from vessels', '+' + s.dmgVes, 'gold')}${W.domains.map(d => wRow(`<b style="color:${d.col}">${d.name}</b> <span class="note">a gem here gets one mod per open vessel</span>`, `${s.ves[d.k] || 0} / ${W.vesselsPerDomain}`, s.ves[d.k] ? 'gold' : 'note')).join('')}</tbody></table>
    <p class="note" style="margin-bottom:0">Limits: ${W.limits.map(esc).join(' · ')}.</p>`;
}
