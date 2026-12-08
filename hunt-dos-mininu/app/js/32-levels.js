/* ---------- Levels (from Tibia's own LevelUp / SkillUp / Death screenshots) ---------- */
let lvShots = null, lvBusy = false, lvErr = '', lvTried = {}, lvAn = store.get('lvAnch', {}), lvAnBusy = {};
/* exact level without any website: read it off the character's newest screenshots
   ("You advanced from Level 326 to Level 327." in the chat, or "Level 327" in the Skills panel) */
function lvLevelIn(r) {
  const rows = shotRows(r), all = rows.map(q => q.t).join('\n');
  const m = all.match(/advanced from level\s*([\dOoIl,]+)\s*to level\s*([\dOoIl,]+)/i); if (m) { const v = shotNum(m[2]); if (v > 0 && v < 5000) return v; }
  for (const q of rows) { const w = q.ws; for (let i = 0; i < w.length - 1; i++) if (/^level$/i.test(w[i].t)) { const v = shotNum(w[w.length - 1].t); if (v > 0 && v < 5000 && w[w.length - 1].x - w[i].x > 40) return v; } }
  return 0;
}
async function lvAnchor(char, shots) {
  if (lvAnBusy[char] || !window.desk || !window.desk.shotOcr) return; lvAnBusy[char] = 1;
  const lu = shots.filter(s => s.type === 'LevelUp').reverse(), rest = shots.filter(s => s.type !== 'LevelUp').reverse();
  for (const s of [...lu.slice(0, 3), ...rest.slice(0, 2)]) {
    try { const lv = lvLevelIn(await window.desk.shotOcr(s.file)); if (lv) { lvAn[char] = { file: s.file, t: s.t, level: lv }; store.set('lvAnch', lvAn); break; } } catch {}
  }
  if (!lvAn[char]) lvAn[char] = { file: (shots[shots.length - 1] || {}).file, t: 0, level: 0 }; // nothing readable: don't retry until a new screenshot
  lvAnBusy[char] = 0; rerun('levels');
}
async function lvLoad() {
  if (lvBusy) return; lvBusy = true; lvErr = '';
  try { lvShots = await window.desk.shotList(); } catch (e) { lvErr = errMsg(e); lvShots = []; }
  lvBusy = false; rerun('levels');
}
function lvChart(pts, rel) {
  if (pts.length < 2) return '<p class="note">Needs at least two level-ups to draw a line.</p>';
  const W2 = 440, H = 200, L = 40, R = 10, Tp = 10, B = 26, t0 = pts[0][0], t1 = pts[pts.length - 1][0], v0 = pts[0][1], v1 = pts[pts.length - 1][1];
  const X = t => L + (t1 > t0 ? (t - t0) / (t1 - t0) : .5) * (W2 - L - R), Y = v => Tp + (1 - (v - v0) / Math.max(1, v1 - v0)) * (H - Tp - B);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
  const ticks = [...new Set([0, .25, .5, .75, 1].map(f => Math.round(v0 + f * (v1 - v0))))];
  const dt = t => ukT(t, { day: '2-digit', month: 'short', year: '2-digit' });
  return `<svg class="lvc" viewBox="0 0 ${W2} ${H}" width="100%" role="img" aria-label="Level over time">
    ${ticks.map(v => `<line x1="${L}" x2="${W2 - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#ffffff14"/><text x="${L - 6}" y="${Y(v) + 3}" text-anchor="end" font-size="10" fill="#aaa">${rel ? '+' : ''}${v}</text>`).join('')}
    <path d="${d}" fill="none" stroke="#f2b83b" stroke-width="2"/>
    ${pts.length <= 120 ? pts.map(p => `<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="2" fill="#f2b83b"><title>${rel ? '+' : 'Level '}${p[1]} · ${dt(p[0])}</title></circle>`).join('') : ''}
    <text x="${L}" y="${H - 6}" font-size="10" fill="#aaa">${dt(t0)}</text><text x="${W2 - R}" y="${H - 6}" text-anchor="end" font-size="10" fill="#aaa">${dt(t1)}</text></svg>`;
}
function lvEditHtml(all, isHid, extra) {
  const e = $('lvEdit'); if (!e || e.hidden) return;
  e.innerHTML = `<h2>Characters</h2><p class="note">Untick to hide a character (its screenshots stay where they are). Add one by name to track it before it has any screenshots.</p>
    <div class="lvl">${all.map(n => `<label class="ctl"><input type="checkbox" data-hd="${esc(n)}"${isHid(n) ? '' : ' checked'}> ${esc(n)}${extra.some(x => x.toLowerCase() === n.toLowerCase()) ? ` <button class="btn sm" data-rm="${esc(n)}" aria-label="Remove ${esc(n)}">✕</button>` : ''}</label>`).join('')}</div>
    <div class="row" style="margin-top:8px"><input id="lvAddN" placeholder="Character name" aria-label="Character name" style="flex:1;min-width:12em"><button class="btn sm pri" id="lvAdd">Add character</button><button class="btn sm" id="lvDone">Done</button></div>`;
  e.querySelectorAll('[data-hd]').forEach(c => c.onchange = () => { let h = store.get('lvHidden', []).filter(x => x.toLowerCase() !== c.dataset.hd.toLowerCase()); if (!c.checked) h.push(c.dataset.hd); store.set('lvHidden', h); run('levels'); });
  e.querySelectorAll('[data-rm]').forEach(b => b.onclick = ev => { ev.preventDefault(); store.set('lvExtra', store.get('lvExtra', []).filter(x => x.toLowerCase() !== b.dataset.rm.toLowerCase())); run('levels'); });
  const add = () => { const n = $('lvAddN').value.trim().replace(/\s+/g, ' '); if (!n) return $('lvAddN').focus();
    const x = store.get('lvExtra', []); if (!x.some(v => v.toLowerCase() === n.toLowerCase())) x.push(n); store.set('lvExtra', x);
    store.set('lvHidden', store.get('lvHidden', []).filter(v => v.toLowerCase() !== n.toLowerCase())); kept.lvSel = n; store.set('inputs', kept); toast(`${n} added`); run('levels'); };
  $('lvAdd').onclick = add; $('lvAddN').onkeydown = ev => { if (ev.key === 'Enter') add(); };
  $('lvDone').onclick = () => { e.hidden = true; run('levels'); };
}
tool('levels', 'Trackers', 'Level history', `
<p class="lead">Your level and skill progress, read from the screenshots Tibia takes by itself on level-ups, skill-ups and deaths. Nothing to type.</p>
<div class="row" id="lvChars" style="margin-bottom:6px"></div><div id="lvEdit" class="card" hidden></div>
<div class="cols"><div><div class="card" id="lvTop"></div><div class="card" id="lvChart"></div></div><div class="card" id="lvMonths"></div></div>`, () => {
  if (!window.desk || !window.desk.shotList) { $('lvTop').innerHTML = '<p class="note">Only works in the desktop app.</p>'; return; }
  if (!lvShots) { $('lvTop').innerHTML = '<p class="note">Reading your screenshots folder…</p>'; if (!lvBusy) lvLoad(); return; }
  const by = {}, hid = store.get('lvHidden', []), extra = store.get('lvExtra', []), isHid = n => hid.some(h => h.toLowerCase() === n.toLowerCase());
  lvShots.forEach(s => { if (s.char) (by[s.char] = by[s.char] || []).push(s); });
  extra.forEach(n => { if (!Object.keys(by).some(k => k.toLowerCase() === n.toLowerCase())) by[n] = []; });
  const allN = Object.keys(by).sort((a, b) => a.localeCompare(b));
  lvEditHtml(allN, isHid, extra);
  Object.keys(by).forEach(n => { if (isHid(n)) delete by[n]; });
  const names = Object.keys(by).sort((a, b) => by[b].filter(s => s.type === 'LevelUp').length - by[a].filter(s => s.type === 'LevelUp').length);
  if (!names.length) { $('lvChars').innerHTML = '<button class="btn sm" id="lvEd">Edit list</button>'; $('lvEd').onclick = () => { $('lvEdit').hidden = !$('lvEdit').hidden; run('levels'); }; $('lvTop').innerHTML = `<h2>No screenshots yet</h2>${lvErr ? `<p class="err">${lvErr}</p>` : ''}<p class="note">In Tibia: Options → Screenshots, turn on automatic screenshots for Level Up, Skill Up and Death. They show up here by themselves.</p>`; $('lvChart').innerHTML = ''; $('lvMonths').innerHTML = ''; return; }
  let sel = kept.lvSel && by[kept.lvSel] ? kept.lvSel : names[0];
  $('lvChars').innerHTML = names.map(n => `<button class="btn sm${n === sel ? ' pri' : ''}" data-ch="${esc(n)}">${esc(n)}</button>`).join('') + '<button class="btn sm" id="lvRe">Rescan</button><button class="btn sm" id="lvEd" aria-pressed="' + !$('lvEdit').hidden + '">Edit list</button>';
  $('lvEd').onclick = () => { $('lvEdit').hidden = !$('lvEdit').hidden; run('levels'); };
  $('lvChars').querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { kept.lvSel = b.dataset.ch; store.set('inputs', kept); run('levels'); });
  $('lvRe').onclick = () => { lvShots = null; run('levels'); };
  const S = by[sel].sort((a, b) => a.t - b.t), lu = S.filter(s => s.type === 'LevelUp'), su = S.filter(s => s.type === 'SkillUp'), de = S.filter(s => /^Death/i.test(s.type));
  const td = chars[sel.toLowerCase()], newest = S[S.length - 1], an = lvAn[sel];
  if (!td && S.length && (!an || an.file !== newest.file && (an.level === 0 || lu.length && lu[lu.length - 1].t > an.t))) lvAnchor(sel, S);
  const aOk = !td && an && an.level > 0, cT = aOk ? lu.filter(s => s.t <= an.t).length : 0;
  const info = td || (aOk ? { name: sel, level: an.level + lu.length - cT, world: '', t: an.t, shot: true } : null);
  if (!td && !(Date.now() - (lvTried[sel] || 0) < 10 * 6e4)) { lvTried[sel] = Date.now(); delete lvTried['e:' + sel]; charInfo(sel).then(c => { if (!c) lvTried['e:' + sel] = 'character not found'; rerun('levels'); }).catch(e => { lvTried['e:' + sel] = errMsg(e); rerun('levels'); }); }
  const cErr = !td && lvTried['e:' + sel];
  const now = Date.now(), last30 = lu.filter(s => now - s.t < 30 * 864e5).length, span = lu.length > 1 ? (lu[lu.length - 1].t - lu[0].t) / (7 * 864e5) : 0;
  const pts = aOk ? lu.map((s, i) => [s.t, an.level + (i + 1) - cT]) : info ? lu.map((s, i) => [s.t, info.level - (lu.length - 1 - i)]) : lu.map((s, i) => [s.t, i + 1]);
  $('lvTop').innerHTML = `<h2>${esc(info ? info.name : sel)}</h2><div class="figs">${fig('Level now', info ? gp(info.level) : cErr ? '?' : '…', 'gold')}${fig('World', td ? esc(td.world) : cErr || aOk ? '–' : '…')}${fig('Level-ups saved', gp(lu.length))}${fig('Last 30 days', gp(last30))}${fig('Per week', span > .5 ? (lu.length / span).toFixed(1) : '–')}${fig('Skill-ups', gp(su.length))}${fig('Deaths', gp(de.length), de.length ? 'neg' : '')}</div>
    <p class="note">${td ? `${esc(td.voc || '')} · TibiaData, checked ${ukT(td.t)}. ` : aOk ? `Level read from your screenshot of ${ukT(an.t, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}, plus level-ups since${cErr ? ' (TibiaData character lookup is down, so no world)' : ''}. ` : lvAnBusy[sel] ? 'Reading the level off your latest screenshot… ' : cErr ? `<span class="err">TibiaData didn't answer (${cErr}); tries again in 10 min.</span> ` : 'Looking the character up on TibiaData… '}Counts only what Tibia screenshotted, so turn those options on for the full picture.</p>`;
  $('lvChart').innerHTML = `<h2>${info ? 'Level over time' : 'Level-ups over time'}</h2>${lvChart(pts, !info)}<p class="note">${info ? 'Worked back from today\'s level, one level per level-up screenshot. Levels lost to deaths aren\'t counted, so older points can be a bit off.' : 'Shown as level-ups counted, until TibiaData answers.'}</p>`;
  const M = {}; S.forEach(s => { const k = new Date(s.t).toISOString().slice(0, 7), m = M[k] = M[k] || { lu: 0, su: 0, de: 0 }; if (s.type === 'LevelUp') m.lu++; else if (s.type === 'SkillUp') m.su++; else if (/^Death/i.test(s.type)) m.de++; });
  const ks = Object.keys(M).sort().reverse().slice(0, 18), mx = Math.max(1, ...ks.map(k => M[k].lu));
  $('lvMonths').innerHTML = `<h2>By month</h2><table><thead><tr><th>Month</th><th class="n">Level-ups</th><th></th><th class="n">Skill-ups</th><th class="n">Deaths</th></tr></thead><tbody>${ks.map(k => `<tr><td>${new Date(k + '-01T12:00').toLocaleString('en-GB', { month: 'short', year: 'numeric' })}</td><td class="n">${M[k].lu}</td><td style="width:40%"><div class="track"><i style="left:0;width:${M[k].lu / mx * 100}%;background:var(--gold, #f2b83b)"></i></div></td><td class="n">${M[k].su}</td><td class="n ${M[k].de ? 'neg' : ''}">${M[k].de}</td></tr>`).join('')}</tbody></table>`;
});
