/* ---------- Charm planner ---------- */
let charmPlan = store.get('charmPlan', {});
tool('charms', 'Planners', 'Charm planner', `
<p class="lead">Pick the stage you have and the stage you want for each charm. Major charms cost charm points, minor charms cost minor charm echoes; each stage costs on top of the one before.</p>
<div class="calc">
  <div class="card"><h2>Your points</h2>
    <div class="g2"><div><label for="cpPts">Charm points you have</label><input id="cpPts" type="number" min="0" value="5000" data-keep></div>
    <div><label for="cpEcho">Minor charm echoes you have</label><input id="cpEcho" type="number" min="0" value="900" data-keep></div>
    <div><label for="cpLvl">Your level (for fees)</label><input id="cpLvl" type="number" min="1" value="400" data-keep></div>
    <div><label class="ctl" style="margin-top:34px"><input type="checkbox" id="cpExp" data-keep> Charm expansion (Store)</label></div></div>
    <div class="row" style="margin-top:12px"><button class="btn sm" id="cpAll2">All majors to stage 2</button><button class="btn sm" id="cpReset">Reset plan</button></div>
    <div id="cpFees" style="margin-top:12px"></div>
  </div>
  <div class="card" id="cpSum"></div>
</div>
<div class="card scroll"><table><thead><tr><th>Charm</th><th>Type</th><th>Have</th><th>Want</th><th class="n">Cost</th><th>Effect at target</th></tr></thead><tbody id="cpRows"></tbody></table></div>`, () => {
  let major = 0, minor = 0;
  const rows = D.charms.map(([n, type, eff, vals, cost], i) => {
    const p = charmPlan[n] || { have: 0, want: 0 }, want = Math.max(p.have, p.want);
    let c = 0; for (let s = p.have; s < want; s++) c += cost[s];
    if (type === 'Major') major += c; else minor += c;
    const st = k => opts([[0, '–'], [1, 'Stage 1'], [2, 'Stage 2'], [3, 'Stage 3']], k);
    return `<tr><td><b>${esc(n)}</b></td><td><span class="pill">${type}</span></td><td><select data-c="${i}" data-k="have">${st(p.have)}</select></td><td><select data-c="${i}" data-k="want">${st(want)}</select></td><td class="n ${c ? 'gold' : ''}">${c ? gp(c) : '–'}</td><td class="note">${want ? esc(eff.replace('{v}', vals[want - 1])) : esc(eff.replace('{v}', vals.join(' / ')))}</td></tr>`;
  }).join('');
  $('cpRows').innerHTML = rows;
  $('cpRows').querySelectorAll('select').forEach(s => s.onchange = () => { const n = D.charms[+s.dataset.c][0]; charmPlan[n] = charmPlan[n] || { have: 0, want: 0 }; charmPlan[n][s.dataset.k] = +s.value; store.set('charmPlan', charmPlan); run('charms'); });
  const pts = val('cpPts'), ech = val('cpEcho'), L = Math.max(1, val('cpLvl'));
  $('cpSum').innerHTML = `<div class="figs">${fig('Charm points needed', gp(major), major > pts ? 'neg' : 'gold')}${fig('Echoes needed', gp(minor), minor > ech ? 'neg' : 'gold')}</div>
   <p style="margin:0">${major > pts ? `<b class="neg">${gp(major - pts)} charm points short.</b>` : `<b class="pos">Enough charm points</b>, ${gp(pts - major)} left over.`}<br>
   ${minor > ech ? `<b class="neg">${gp(minor - ech)} echoes short.</b>` : `<b class="pos">Enough echoes</b>, ${gp(ech - minor)} left over.`}</p>
   <p class="note">All majors to stage 2 costs 16,300 points, all to stage 3 costs 48,900. All minors to stage 2 is 2,750 echoes, stage 3 is 5,225.</p>`;
  const detach = L * 100 * ($('cpExp').checked ? .75 : 1), reset = L <= 100 ? 100000 : 100000 + 11000 * (L - 100);
  $('cpFees').innerHTML = `<table><tbody><tr><td>Remove a charm from a creature</td><td class="n">${gp(detach)}</td></tr><tr><td>Reset all charms</td><td class="n">${gp(reset)}</td></tr></tbody></table>`;
}, () => {
  $('cpAll2').onclick = () => { D.charms.forEach(([n, t]) => { if (t === 'Major') { charmPlan[n] = charmPlan[n] || { have: 0, want: 0 }; charmPlan[n].want = Math.max(2, charmPlan[n].have); } }); store.set('charmPlan', charmPlan); run('charms'); };
  $('cpReset').onclick = () => { charmPlan = {}; store.set('charmPlan', charmPlan); run('charms'); };
});
