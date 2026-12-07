{
const $ = id => document.getElementById(id);
const D = window.DATA;
const gp = n => isFinite(n) ? Math.round(n).toLocaleString('en-GB') : '–';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('hdm.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('hdm.' + k, JSON.stringify(v)); } catch (e) {} },
};
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1400); }
async function copy(t) {
  try { if (window.desk) await window.desk.writeClip(t); else await navigator.clipboard.writeText(t); toast('Copied'); }
  catch (e) { toast('Could not copy'); }
}
async function readClip() { if (window.desk) return window.desk.readClip(); return navigator.clipboard.readText(); }
const fig = (l, x, c = '') => `<div class="fig"><small>${l}</small><div class="big ${c}">${x}</div></div>`;
const num = s => parseInt(String(s).replace(/[^\d-]/g, ''), 10) || 0;
const val = id => { const e = $(id); return e ? (+e.value || 0) : 0; };
const dur = h => { if (!isFinite(h)) return '–'; const m = Math.round(h * 60), d = Math.floor(m / 1440), hh = Math.floor(m % 1440 / 60), mm = m % 60; return (d ? d + 'd ' : '') + (d || hh ? hh + 'h ' : '') + mm + 'm'; };
const at = h => new Date(Date.now() + h * 3600e3).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
const expAt = L => { const l = L - 1; return (50 * l ** 3 - 150 * l ** 2 + 400 * l) / 3; };
const opts = (list, sel) => list.map(([v, t]) => `<option value="${v}"${v == sel ? ' selected' : ''}>${t}</option>`).join('');
const VOCS = [['knight', 'Knight'], ['paladin', 'Paladin'], ['sorcerer', 'Sorcerer'], ['druid', 'Druid'], ['monk', 'Monk']];
const SKILLS = [['ml', 'Magic level'], ['melee', 'Melee (axe/club/sword)'], ['fist', 'Fist (monk)'], ['dist', 'Distance'], ['shield', 'Shielding']];

/* remembered inputs: any [data-keep] element */
const kept = store.get('inputs', {});
function keep(root, fn) {
  root.querySelectorAll('[data-keep]').forEach(e => {
    const k = e.id;
    if (kept[k] != null) { if (e.type === 'checkbox') e.checked = kept[k]; else e.value = kept[k]; }
    e.addEventListener('input', () => { kept[k] = e.type === 'checkbox' ? e.checked : e.value; store.set('inputs', kept); fn(); });
  });
}

/* ================= TOOLS ================= */
const ico = (id, cls = 'ico') => `<span class="${cls}" aria-hidden="true"><img src="tibia/nav/${id}.png" alt=""></span>`; // Tibia client icons (CipSoft)
const T = [];
const tool = (id, group, name, html, run, extra) => T.push({ id, group, name, html, run, extra });

/* ---------- Loot split ---------- */
const SAMPLE = `Session data: From 2026-12-04, 20:12:41 to 2026-12-04, 21:47:03
Session: 01:34h
Loot Type: Leader
Loot: 4,812,330
Supplies: 2,104,775
Balance: 2,707,555
Mira Stoneveil (Leader)
	Loot: 4,812,330
	Supplies: 498,120
	Balance: 4,314,210
	Damage: 6,120,442
	Healing: 1,204,118
Thorn of Varos
	Loot: 0
	Supplies: 712,400
	Balance: -712,400
	Damage: 2,341,005
	Healing: 3,900,321
Kaelis Dawnrunner
	Loot: 0
	Supplies: 431,955
	Balance: -431,955
	Damage: 7,880,214
	Healing: 512,330
Old Brennick
	Loot: 0
	Supplies: 462,300
	Balance: -462,300
	Damage: 5,402,117
	Healing: 288,004`;
function parseLog(t) {
  const out = { players: [], hours: 0, from: '', lootType: '' }; let cur = null;
  for (const raw of t.replace(/\r/g, '').split('\n')) {
    if (!raw.trim()) continue;
    const ind = /^\s/.test(raw), line = raw.trim(), m = line.match(/^([A-Za-z ]+):\s*(.*)$/), key = m ? m[1].trim().toLowerCase() : '';
    if (key === 'session data') { out.from = m[2]; continue; }
    if (key === 'session') { const h = line.match(/(\d+):(\d+)/); if (h) out.hours = +h[1] + h[2] / 60; continue; }
    if (key === 'loot type') { out.lootType = m[2]; continue; }
    if (['loot', 'supplies', 'balance', 'damage', 'healing'].includes(key)) { if (cur && (ind || cur)) cur[key] = num(m[2]); continue; }
    const leader = /\(Leader\)\s*$/i.test(line);
    cur = { name: line.replace(/\s*\(Leader\)\s*$/i, ''), leader, loot: 0, supplies: 0, balance: 0, damage: 0, healing: 0 };
    out.players.push(cur);
  }
  return out;
}
function settle(ps) {
  const total = ps.reduce((s, p) => s + p.adj, 0), share = Math.floor(total / ps.length);
  const pay = ps.map(p => ({ p, d: p.adj - share })).filter(x => x.d > 0).sort((a, b) => b.d - a.d);
  const get = ps.map(p => ({ p, d: share - p.adj })).filter(x => x.d > 0).sort((a, b) => b.d - a.d);
  const tx = []; let i = 0, j = 0;
  while (i < pay.length && j < get.length) {
    const a = Math.min(pay[i].d, get[j].d); if (a > 0) tx.push({ from: pay[i].p.name, to: get[j].p.name, amt: a });
    pay[i].d -= a; get[j].d -= a; if (pay[i].d <= 0) i++; if (get[j].d <= 0) j++;
  }
  return { total, share, tx };
}
let extra = store.get('extra', {}), off = store.get('off', {}), hist = store.get('hist', []), lastSplit = null;
tool('split', 'Party', 'Loot split', `
<div class="cols">
  <div class="card">
    <h2>Paste the Party Hunt analyser</h2>
    <div class="note">In Tibia: Party Hunt analyser → Copy to Clipboard. Then hit the button below (or Ctrl+V into the box). It splits as you paste.</div>
    <div class="row" style="margin-top:10px"><button class="btn pri" id="pasteBtn">Paste from clipboard</button><button class="btn sm" id="clearBtn">Clear</button></div>
    <div class="row" style="margin-top:8px"><input id="spSpawn" list="spSpawns" placeholder="Spawn (optional, adds it to Hunt history)" aria-label="Spawn name" style="flex:1;min-width:12em"><button class="btn sm" id="saveBtn">Save to history</button></div><datalist id="spSpawns"></datalist>
    <label for="log">Session log</label>
    <textarea id="log" spellcheck="false" placeholder="Session data: From …"></textarea>
    <div id="sampleNote" class="note" style="margin-top:6px">Showing a made-up sample session. Paste yours over it.</div>
    <div class="hist" id="hist"></div>
  </div>
  <div>
    <div class="card" id="result"></div>
    <div class="card"><h2>Transfers</h2><div class="note">Say these to any bank NPC. Each button copies the exact command.</div><div id="txs"></div>
      <div class="row" style="margin-top:12px"><button class="btn pri" id="copyAll">Copy summary for party chat</button></div></div>
  </div>
</div>`, () => {
  const t = $('log').value; $('sampleNote').hidden = t !== SAMPLE; store.set('log', t);
  const s = parseLog(t);
  if (!s.players.length) { $('result').innerHTML = '<h2>Waiting for a session</h2><p class="note">Paste the Party Hunt analyser text. You\'ll see profit per person and who pays whom.</p>'; $('txs').innerHTML = ''; lastSplit = null; return; }
  s.players.forEach(p => { p.extra = +extra[p.name] || 0; p.adj = p.balance - p.extra; p.off = !!off[p.name]; });
  const ps = s.players.filter(p => !p.off), r = ps.length ? settle(ps) : { total: 0, share: 0, tx: [] }; lastSplit = { s, r };
  const vals = [...s.players.map(p => p.adj), r.share, 0], lo = Math.min(...vals), span = Math.max(1, Math.max(...vals) - lo), X = v => (v - lo) / span * 100;
  $('result').innerHTML = `
   <div class="figs">${fig('Profit each', gp(r.share), r.share < 0 ? 'neg' : 'pos')}${fig('Party balance', gp(r.total))}${fig('Each per hour', s.hours ? gp(r.share / s.hours) : '–', 'gold')}</div>
   <div class="note" style="margin-bottom:6px">${esc(s.from)}${s.hours ? ' · ' + s.hours.toFixed(2) + ' h' : ''}${s.lootType ? ' · loot type ' + esc(s.lootType) : ''}. Gold line = fair share. Untick to leave someone out; add extra expenses paid outside the analyser.</div>
   ${s.players.map((p, i) => { const a = X(Math.min(0, p.adj)), b = X(Math.max(0, p.adj)); return `
    <div class="pl" style="${p.off ? 'opacity:.5' : ''}">
      <div class="nm">${esc(p.name)}${p.leader ? ' ★' : ''}<small>dmg ${gp(p.damage)} · heal ${gp(p.healing)}</small></div>
      <div class="track-wrap"><div class="track"><i style="left:${a}%;width:${Math.max(.5, b - a)}%;background:${p.adj < 0 ? 'var(--neg)' : 'var(--pos)'}"></i>${p.off ? '' : `<span class="share" style="left:${X(r.share)}%"></span>`}</div>
        <div class="ctl" style="margin-top:6px"><label class="ctl" style="margin:0"><input type="checkbox" data-on="${i}" ${p.off ? '' : 'checked'}> in split</label>
        <input type="number" data-ex="${i}" value="${p.extra || ''}" placeholder="extra expense" aria-label="Extra expenses for ${esc(p.name)}"></div></div>
      <div class="v ${p.adj < 0 ? 'neg' : ''}">${gp(p.adj)}<small>${p.off ? 'left out' : (p.adj - r.share >= 0 ? 'pays ' : 'gets ') + gp(Math.abs(p.adj - r.share))}</small></div>
    </div>`; }).join('')}`;
  $('result').querySelectorAll('[data-on]').forEach(c => c.onchange = () => { const p = s.players[+c.dataset.on]; if (c.checked) delete off[p.name]; else off[p.name] = 1; store.set('off', off); run('split'); });
  $('result').querySelectorAll('[data-ex]').forEach(c => c.onchange = () => { const p = s.players[+c.dataset.ex], v = num(c.value); if (v) extra[p.name] = v; else delete extra[p.name]; store.set('extra', extra); run('split'); });
  $('txs').innerHTML = r.tx.length ? r.tx.map((t, i) => `<div class="tx"><div><div class="who">${esc(t.from)} pays ${esc(t.to)}</div><code>transfer ${t.amt} to ${esc(t.to)}</code></div><button class="btn sm" data-tx="${i}">Copy</button></div>`).join('') : '<p class="note">Nobody owes anything.</p>';
  $('txs').querySelectorAll('[data-tx]').forEach(b => b.onclick = () => { const t = r.tx[+b.dataset.tx]; copy(`transfer ${t.amt} to ${t.to}`); });
}, () => {
  $('log').value = store.get('log', SAMPLE) || SAMPLE;
  $('log').addEventListener('input', () => run('split'));
  $('pasteBtn').onclick = async () => { try { const t = await readClip(); if (t && t.trim()) { $('log').value = t; extra = {}; off = {}; store.set('extra', extra); store.set('off', off); run('split'); toast('Pasted'); } else toast('Clipboard is empty'); } catch (e) { $('log').focus(); toast('Press Ctrl+V'); } };
  $('clearBtn').onclick = () => { $('log').value = ''; extra = {}; off = {}; store.set('extra', extra); store.set('off', off); run('split'); $('log').focus(); };
  $('copyAll').onclick = () => { if (!lastSplit) return; const { s, r } = lastSplit; copy([`Profit each: ${gp(r.share)} gp${s.hours ? ` (${gp(r.share / s.hours)}/h)` : ''}`, ...r.tx.map(t => `${t.from} → transfer ${t.amt} to ${t.to}`)].join('\n')); };
  const drawHist = () => { $('spSpawns').innerHTML = spawnOpts(); $('hist').innerHTML = hist.length ? '<label>History</label>' + hist.map((h, i) => `<button class="btn sm" data-h="${i}">${esc(h.when)} · ${h.n} players · ${gp(h.share)} each</button>`).join('') : '';
    $('hist').querySelectorAll('[data-h]').forEach(b => b.onclick = () => { $('log').value = hist[+b.dataset.h].text; run('split'); }); };
  $('saveBtn').onclick = () => { if (!lastSplit) return; const d = new Date(); hist.unshift({ when: d.toLocaleDateString('en-GB') + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), n: lastSplit.s.players.filter(p => !p.off).length, share: lastSplit.r.share, text: $('log').value }); hist = hist.slice(0, 30); store.set('hist', hist);
    const sp = $('spSpawn').value.trim(), { s, r } = lastSplit, n = s.players.filter(p => !p.off).length;
    if (sp && s.hours) { const hs = store.get('hunts', []); hs.unshift({ id: uid(), t: logTime(s.from), spawn: sp, char: '', hours: s.hours, profit: r.share, xp: 0, party: n }); store.set('hunts', hs); rerun('hunts'); }
    drawHist(); toast(sp ? 'Saved, and added to Hunt history' : 'Saved'); };
  drawHist();
});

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

/* ---------- placeholders for round 2 ---------- */
const soon = (id, name, what) => tool(id, 'Planners', name, `<div class="soon"><h2>${name} is coming in the next update</h2><p class="note">${what}</p></div>`, () => {}, null);
// damage & prof tools: see ROUND 3
//soon('damage', 'Damage calculator', 'Compare two builds\' damage per turn with your wheel, proficiency, rotation and target creatures. Needs the full item, spell and creature tables, so it ships in the next round.');
//soon('prof', 'Weapon proficiency', 'Plan perks for each weapon\'s proficiency tree. Needs every weapon\'s perk tree, coming next round.');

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
    e.onmouseenter = e.onfocus = () => { hov.setAttribute('d', wSlicePath(id)); info(id); };
  });
  const mark = $('whMark');
  svg.querySelectorAll('[data-r]').forEach(e => { e.onmouseenter = e.onfocus = () => { hov.setAttribute('d', ''); const [cx, cy] = WCORNER[e.dataset.r]; mark.setAttribute('x', cx - 24); mark.setAttribute('y', cy - 24); mark.setAttribute('visibility', 'visible'); info(e.dataset.r); }; });
  svg.querySelectorAll('[data-s]').forEach(e => e.addEventListener('mouseenter', () => mark.setAttribute('visibility', 'hidden')));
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

/* ---------- Exercise weapons ---------- */
function skillPts(voc, k, cur, leftPct, target) {
  const b = D.vocB[voc][k], A = D.skillA[k], C = D.skillC[k], need = lv => A * Math.pow(b, lv - C);
  let pts = need(cur) * leftPct; for (let l = cur + 1; l < target; l++) pts += need(l);
  return { pts, need };
}
tool('exercise', 'Calculators', 'Exercise weapons', `
<div class="calc"><div class="card"><h2>How many weapons?</h2>
  <div class="g2">
    <div><label for="exV">Vocation</label><select id="exV" data-keep>${opts(VOCS, 'druid')}</select></div>
    <div><label for="exS">Skill</label><select id="exS" data-keep>${opts(SKILLS, 'ml')}</select></div>
    <div><label for="exC">Current skill</label><input id="exC" type="number" min="0" value="80" data-keep></div>
    <div><label for="exP">% left to next level</label><input id="exP" type="number" min="0" max="100" step="0.01" value="60" data-keep></div>
    <div><label for="exT">Target skill</label><input id="exT" type="number" min="1" value="90" data-keep></div>
    <div><label for="exW">Weapon</label><select id="exW" data-keep>${opts([['reg', 'Exercise (500 charges)'], ['dur', 'Durable (1,800)'], ['last', 'Lasting (14,400)']], 'last')}</select></div>
  </div>
  <div class="ctl" style="margin-top:12px"><label class="ctl" style="margin:0"><input type="checkbox" id="exD" data-keep> House dummy (+10%)</label><label class="ctl" style="margin:0"><input type="checkbox" id="exE" data-keep> Double skill event</label></div>
  <div class="g2"><div><label for="exPr">Gold price per weapon</label><input id="exPr" type="number" min="0" placeholder="NPC price" data-keep></div>
  <div><label for="exTc">Tibia Coin value in gold</label><input id="exTc" type="number" min="0" value="40000" data-keep></div></div>
  <p class="note">Per charge: melee/fist 7.2 hits, distance 2.16 hits, shielding 14.4 blocks, magic 600 mana. One charge every 2 seconds.</p>
</div><div class="card" id="exOut"></div></div>`, () => {
  const voc = $('exV').value, k = $('exS').value, cur = val('exC'), T2 = Math.max(cur + 1, val('exT')), left = Math.min(100, Math.max(0, val('exP'))) / 100;
  const [wn, ch, npc, tc] = D.exWeapons[$('exW').value], price = val('exPr') || npc, tcGold = tc * val('exTc');
  const { pts, need } = skillPts(voc, k, cur, left, T2);
  const mult = ($('exD').checked ? 1.1 : 1) * ($('exE').checked ? 2 : 1), perW = ch * D.exPerCharge[k] * mult, n = pts / perW, buy = Math.ceil(n);
  const unit = k === 'ml' ? 'mana' : k === 'shield' ? 'blocks' : 'hits';
  $('exOut').innerHTML = `<div class="figs">${fig(wn + ' weapons', n < 10 ? n.toFixed(2) : gp(buy), 'gold')}${fig('Gold cost', gp(buy * price))}${fig('Training time', dur(n * ch * 2 / 3600))}</div>
   <p class="note" style="margin-top:0">${gp(pts)} ${unit} from ${cur} to ${T2}. One weapon gives ${gp(perW)} ${unit}. Buying with Tibia Coins instead: ${gp(buy * tc)} TC ≈ ${gp(buy * tcGold)} gold, so ${tcGold < price ? '<b class="gold">coins are cheaper</b>' : '<b class="gold">gold is cheaper</b>'}.</p>
   <div class="scroll"><table><thead><tr><th>Level</th><th class="n">${unit}</th><th class="n">Weapons</th><th class="n">Gold</th></tr></thead><tbody>${Array.from({ length: Math.min(15, T2 - cur) }, (_, i) => cur + i).map(l => { const p = need(l) * (l === cur ? left : 1); return `<tr><td>${l} → ${l + 1}</td><td class="n">${gp(p)}</td><td class="n">${(p / perW).toFixed(2)}</td><td class="n">${gp(p / perW * price)}</td></tr>`; }).join('')}</tbody></table></div>`;
});

/* ---------- Offline training ---------- */
tool('offline', 'Calculators', 'Offline training', `
<div class="calc"><div class="card"><h2>Training statue / bed</h2>
  <div class="g2">
    <div><label for="ofV">Vocation</label><select id="ofV" data-keep>${opts(VOCS, 'knight')}</select></div>
    <div><label for="ofS">Skill</label><select id="ofS" data-keep>${opts(SKILLS, 'melee')}</select></div>
    <div><label for="ofC">Current skill</label><input id="ofC" type="number" min="0" value="90" data-keep></div>
    <div><label for="ofP">% left to next level</label><input id="ofP" type="number" min="0" max="100" step="0.01" value="50" data-keep></div>
    <div><label for="ofT">Target skill</label><input id="ofT" type="number" min="1" value="95" data-keep></div>
    <div><label for="ofR">Skill points per minute</label><input id="ofR" type="number" min="0.1" step="0.1" data-keep placeholder="wiki rate"></div>
  </div>
  <p class="note">Offline training gives the wiki's measured rates (per minute: melee/fist 15, shielding 15, distance 12, magic 30 mana) and trains shielding alongside. You can train 12 h at a time, and the pool refills 1 second for each second you're online or offline without training. Free accounts cap at 50 (30 magic).</p>
</div><div class="card" id="ofOut"></div></div>`, () => {
  const voc = $('ofV').value, k = $('ofS').value, cur = val('ofC'), T2 = Math.max(cur + 1, val('ofT')), left = Math.min(100, Math.max(0, val('ofP'))) / 100;
  const rate = val('ofR') || D.offlinePerMin[k], { pts } = skillPts(voc, k, cur, left, T2), mins = pts / rate, sessions = Math.ceil(mins / 720);
  $('ofOut').innerHTML = `<div class="figs">${fig('Offline time', dur(mins / 60), 'gold')}${fig('12 h sessions', gp(sessions))}${fig('Calendar time', dur(mins / 60 * 2))}</div>
   <p class="note">${gp(pts)} skill points at ${rate} per minute. Calendar time assumes you train 12 h and then spend 12 h refilling the pool (playing or offline without training).</p>`;
});

/* ---------- Imbuements ---------- */
let prices = store.get('prices', {});
tool('imbue', 'Calculators', 'Imbuements', `
<p class="lead">Fill in market prices for the items (they're remembered). For Vampirism, Void and Strike it compares buying the items with trading Gold Tokens at Yana (2 tokens per tier).</p>
<div class="calc"><div class="card"><h2>Imbuement</h2>
  <div class="g2"><div><label for="imN">Imbuement</label><select id="imN" data-keep>${opts(D.imbues.map((m, i) => [i, `${m[0]} (${m[1]})`]), 0)}</select></div>
  <div><label for="imT">Tier</label><select id="imT" data-keep>${opts([[0, 'Basic'], [1, 'Intricate'], [2, 'Powerful']], 2)}</select></div>
  <div><label for="imTok">Gold Token market price</label><input id="imTok" type="number" min="0" value="45000" data-keep></div>
  <div><label for="imQty">How many imbuements</label><input id="imQty" type="number" min="1" value="1" data-keep></div></div>
  <div id="imItems" style="margin-top:12px"></div>
</div><div class="card" id="imOut"></div></div>`, () => {
  const m = D.imbues[val('imN')], tier = val('imT'), tok = val('imTok'), q = Math.max(1, val('imQty'));
  const groups = [m[3], m[4], m[5]].slice(0, tier + 1);
  $('imItems').innerHTML = `<table><thead><tr><th>Item</th><th class="n">Qty</th><th class="n">Price each</th></tr></thead><tbody>${groups.flat().map(([n, it]) => `<tr><td>${imIt(it)}</td><td class="n">${n}</td><td class="n"><input type="number" min="0" data-price="${esc(it)}" value="${prices[it] ?? ''}" placeholder="0"></td></tr>`).join('')}</tbody></table><div class="row" style="margin-top:8px"><button class="btn sm" id="imMk">Use Market prices</button></div>${imMsg ? `<p class="note">${imMsg}</p>` : ''}`;
  sprFix($('imItems')); $('imMk').onclick = imMarket;
  $('imItems').querySelectorAll('[data-price]').forEach(e => e.onchange = () => { prices[e.dataset.price] = +e.value || 0; store.set('prices', prices); run('imbue'); });
  let total = 0; const lines = groups.map((g, i) => {
    const market = g.reduce((s, [n, it]) => s + n * (prices[it] || 0), 0), token = m[6] ? 2 * tok : Infinity, best = Math.min(market, token);
    total += best; return { i, market, token, best, useTok: token < market };
  });
  const fee = D.imbueFee[tier], each = total + fee;
  $('imOut').innerHTML = `<div class="figs">${fig(`${D.tierNames[tier]} ${esc(m[0])}`, gp(each * q), 'gold')}${fig('Per hour (20 h)', gp(each / 20))}</div>
   <p class="note" style="margin-top:0">${esc(m[1])} ${esc(m[2][tier])}. Shrine fee ${gp(fee)}${q > 1 ? `, ×${q} imbuements` : ''}.</p>
   <table><thead><tr><th>Item set</th><th class="n">Market</th>${m[6] ? '<th class="n">2 Gold Tokens</th>' : ''}<th>Best</th></tr></thead><tbody>${lines.map(l => `<tr class="best"><td>${D.tierNames[l.i]} items</td><td class="n">${gp(l.market)}</td>${m[6] ? `<td class="n">${gp(l.token)}</td>` : ''}<td>${l.useTok ? 'Trade tokens' : 'Buy items'}</td></tr>`).join('')}</tbody></table>
   ${lines.some(l => !l.market) ? '<p class="note">Some item prices are empty, so their cost counts as 0.</p>' : ''}`;
});

/* ---------- Weekly tasks ---------- */
const taskExp = L => L <= 82 ? 25 * L * L - 75 * L + 100 : L < 1000 ? Math.round(1994.008 * L) : 2 * L * L - 6 * L + 8;
tool('weekly', 'Calculators', 'Weekly tasks', `
<div class="calc"><div class="card"><h2>This week's tasks</h2>
  <div class="g2">
    <div><label for="wkL">Level</label><input id="wkL" type="number" min="1" value="500" data-keep></div>
    <div><label for="wkK">Kill task difficulty</label><select id="wkK" data-keep>${opts([['b', 'Beginner'], ['a', 'Adept'], ['e', 'Expert'], ['m', 'Master']], 'e')}</select></div>
    <div><label for="wkD">Delivery tasks done</label><input id="wkD" type="number" min="0" value="6" data-keep></div>
    <div><label for="wkKn">Kill tasks done</label><input id="wkKn" type="number" min="0" value="6" data-keep></div>
  </div>
  <label class="ctl" style="margin-top:12px"><input type="checkbox" id="wkX" data-keep> Weekly task expansion (9 of each instead of 6)</label>
  <p class="note">Each task gives exp right away; points and Soulseals arrive when the week resets on Monday. Points multiply ×2 at 4 tasks, ×3 at 8, ×5 at 12, ×8 at 16.</p>
</div><div class="card" id="wkOut"></div></div>`, () => {
  const L = Math.max(1, val('wkL')), cap = $('wkX').checked ? 9 : 6, d = Math.min(cap, Math.max(0, val('wkD'))), k = Math.min(cap, Math.max(0, val('wkKn'))), diff = $('wkK').value;
  const killCap = { b: 200000, a: 800000, e: 3000000, m: Infinity }[diff], killPts = { b: 25, a: 50, e: 100, m: 110 }[diff];
  const e1 = taskExp(L), ek = Math.min(e1, killCap), n = d + k, mult = n >= 16 ? 8 : n >= 12 ? 5 : n >= 8 ? 3 : n >= 4 ? 2 : 1, pts = (d * 75 + k * killPts) * mult;
  const nextAt = [4, 8, 12, 16].find(x => x > n);
  $('wkOut').innerHTML = `<div class="figs">${fig('Exp this week', gp(d * e1 + k * ek), 'gold')}${fig('Hunting task points', gp(pts))}${fig('Soulseals', gp(n))}</div>
   <table><tbody><tr><td>Exp per delivery task</td><td class="n">${gp(e1)}</td></tr><tr><td>Exp per kill task${ek < e1 ? ' (capped)' : ''}</td><td class="n">${gp(ek)}</td></tr><tr><td>Point multiplier</td><td class="n">×${mult}</td></tr>
   ${nextAt && nextAt <= cap * 2 ? `<tr><td>Next multiplier</td><td class="n gold">${nextAt - n} more task${nextAt - n > 1 ? 's' : ''} for ×${{ 4: 2, 8: 3, 12: 5, 16: 8 }[nextAt]}</td></tr>` : ''}</tbody></table>`;
});

/* ---------- Charm damage ---------- */
const ELEM = [['physical', 'Physical'], ['fire', 'Fire'], ['earth', 'Earth'], ['ice', 'Ice'], ['energy', 'Energy'], ['death', 'Death'], ['holy', 'Holy']];
tool('charmdmg', 'Calculators', 'Charm damage', `
<p class="lead">Which damage charm is best on this creature? Enter its HP and how much of each element it takes (from its Bestiary page), plus your own stats.</p>
<div class="calc"><div class="card"><h2>Creature and you</h2>
  <div class="g2"><div><label for="cdHp">Creature max HP</label><input id="cdHp" type="number" min="1" value="5000" data-keep></div>
  <div><label for="cdSt">Charm stage</label><select id="cdSt" data-keep>${opts([[1, 'Stage 1'], [2, 'Stage 2'], [3, 'Stage 3']], 2)}</select></div></div>
  <label>Damage taken % (100 = neutral)</label>
  <div class="g3">${ELEM.map(([k, n]) => `<div><label for="cd_${k}">${n}</label><input id="cd_${k}" type="number" value="100" data-keep></div>`).join('')}</div>
  <div class="g2"><div><label for="cdMyHp">Your max HP</label><input id="cdMyHp" type="number" min="0" value="4200" data-keep></div>
  <div><label for="cdMyMp">Your max mana</label><input id="cdMyMp" type="number" min="0" value="16000" data-keep></div>
  <div><label for="cdHit">Your average hit (per attack)</label><input id="cdHit" type="number" min="0" value="1800" data-keep></div>
  <div><label for="cdCc">Crit chance %</label><input id="cdCc" type="number" min="0" value="15" data-keep></div>
  <div><label for="cdCd">Crit extra damage %</label><input id="cdCd" type="number" min="0" value="60" data-keep></div></div>
</div><div class="card" id="cdOut"></div></div>`, () => {
  const HP = val('cdHp'), st = val('cdSt') - 1, r = k => val('cd_' + k) / 100, hit = val('cdHit'), cc = val('cdCc') / 100, cd = val('cdCd') / 100;
  const res = D.charms.filter(c => c[5] && c[5] !== 'carnage').map(c => {
    const p = parseFloat(c[3][st]) / 100; let dmg;
    switch (c[5]) {
      case 'overpower': dmg = p * .05 * val('cdMyHp') * r('physical'); break;
      case 'overflux': dmg = p * .025 * val('cdMyMp') * r('physical'); break;
      case 'lowblow': dmg = p * cd * hit; break;
      case 'savage': dmg = cc * p * hit; break;
      default: dmg = p * .05 * HP * r(c[5]);
    }
    return { n: c[0], dmg, how: c[5] };
  }).sort((a, b) => b.dmg - a.dmg);
  const max = Math.max(1, res[0].dmg);
  $('cdOut').innerHTML = `<div class="figs">${fig('Best charm', esc(res[0].n), 'gold')}${fig('Extra dmg per attack', gp(res[0].dmg))}</div>
   <table><thead><tr><th>Charm</th><th style="width:45%"></th><th class="n">Avg extra per attack</th></tr></thead><tbody>${res.map(x => `<tr${x === res[0] ? ' class="best"' : ''}><td>${esc(x.n)}</td><td><div class="bar"><i style="width:${x.dmg / max * 100}%"></i></div></td><td class="n">${gp(x.dmg)}</td></tr>`).join('')}</tbody></table>
   <p class="note">Element charms hit 5% of the creature's max HP × its damage taken %. Overpower uses 5% of your HP, Overflux 2.5% of your mana. Low Blow and Savage Blow need a weapon with critical hit and scale with your average hit. Carnage triggers on kills, so it isn't in this list.</p>`;
});

/* ---------- Exp share ---------- */
tool('share', 'Calculators', 'Exp share', `
<div class="calc"><div class="card"><h2>Who can share with you?</h2>
  <label for="shL">Your level</label><input id="shL" type="number" min="1" value="400" data-keep>
  <label for="shP">Party levels (comma separated)</label><input id="shP" value="312, 455, 380, 520" data-keep>
  <p class="note">Shared exp works when the lowest level is at least two thirds of the highest, and everyone is active and nearby.</p>
</div><div class="card" id="shOut"></div></div>`, () => {
  const L = val('shL'), lo = Math.ceil(L * 2 / 3), hi = Math.floor(L * 3 / 2);
  const ps = $('shP').value.split(/[,\s]+/).map(Number).filter(x => x > 0), all = [L, ...ps], mx = Math.max(...all), need = Math.ceil(mx * 2 / 3), ok = Math.min(...all) >= need;
  $('shOut').innerHTML = `<div class="figs">${fig('Lowest you can share with', gp(lo))}${fig('Highest you can share with', gp(hi))}</div>` + (ps.length ? `<p style="margin:0 0 8px"><b class="${ok ? 'pos' : 'neg'}">${ok ? 'This party can share exp.' : 'This party cannot share exp.'}</b> The highest level (${gp(mx)}) needs everyone at ${gp(need)} or above.</p>
   <table><thead><tr><th>Level</th><th>Status</th></tr></thead><tbody>${all.map(l => `<tr><td>${gp(l)}${l === L ? ' (you)' : ''}</td><td class="${l >= need ? 'pos' : 'neg'}">${l >= need ? 'in range' : 'too low by ' + gp(need - l)}</td></tr>`).join('')}</tbody></table>` : '');
});

/* ---------- Stamina ---------- */
const hm = s => { const m = String(s).match(/(\d+)\s*[:h.]\s*(\d+)?/); return m ? (+m[1]) * 60 + (+(m[2] || 0)) : NaN; };
tool('stamina', 'Calculators', 'Stamina', `
<div class="calc"><div class="card"><h2>Offline time to regenerate</h2>
  <div class="g2"><div><label for="stC">Current stamina (hh:mm)</label><input id="stC" value="36:20" data-keep></div>
  <div><label for="stT">Target stamina (hh:mm)</label><input id="stT" value="42:00" data-keep></div></div>
  <p class="note">Starts after 10 minutes offline. Up to 39:00: 1 minute per 3 minutes offline. 39:00 to 42:00 (bonus hours): 1 per 6.</p>
</div><div class="card" id="stOut"></div></div>`, () => {
  const c = Math.min(2520, hm($('stC').value)), t = Math.min(2520, hm($('stT').value));
  if (!(c >= 0 && t >= 0)) { $('stOut').innerHTML = '<p class="err">Use hh:mm, like 36:20.</p>'; return; }
  if (t <= c) { $('stOut').innerHTML = `<div class="figs">${fig('Offline needed', '0m', 'pos')}</div>`; return; }
  const norm = Math.max(0, Math.min(t, 2340) - c), bonus = Math.max(0, t - Math.max(c, 2340)), mins = 10 + norm * 3 + bonus * 6;
  const full = 10 + Math.max(0, 2340 - c) * 3 + Math.max(0, 2520 - Math.max(c, 2340)) * 6;
  $('stOut').innerHTML = `<div class="figs">${fig('Offline needed', dur(mins / 60), 'gold')}${fig('Ready at', at(mins / 60))}${fig('To full 42:00', dur(full / 60))}</div><p class="note">${gp(norm)} normal minutes × 3 + ${gp(bonus)} bonus minutes × 6 + 10 min delay.</p>`;
});

/* ---------- Blessings ---------- */
tool('bless', 'Calculators', 'Blessings', `
<div class="calc"><div class="card"><h2>Blessing prices</h2>
  <label for="blL">Level</label><input id="blL" type="number" min="1" value="400" data-keep>
  <p class="note">Regular: 2,000 to level 30, 200 × (L − 20) to 119, then 20,000 + 75 × (L − 120). Enhanced: 30% more below 120, then 26,000 + 100 × (L − 120). Twist of Fate caps at 50,000.</p>
</div><div class="card" id="blOut"></div></div>`, () => {
  const L = Math.max(1, val('blL')), R = L <= 30 ? 2000 : L < 120 ? 200 * (L - 20) : 20000 + 75 * (L - 120), E = L <= 30 ? 2600 : L < 120 ? 260 * (L - 20) : 26000 + 100 * (L - 120), F = L <= 30 ? 2000 : L < 270 ? 200 * (L - 20) : 50000;
  const rows = [['Regular blessing (each)', R], ['Enhanced blessing (each)', E], ['Twist of Fate', F], ['5 regular', 5 * R], ['Blessing of the Inquisition (5 at once, +10%)', Math.round(5 * R * 1.1)], ['All 7 (5 regular + 2 enhanced)', 5 * R + 2 * E], ['All 7 + Twist of Fate', 5 * R + 2 * E + F]];
  $('blOut').innerHTML = `<div class="figs">${fig('All 7 + Twist of Fate', gp(5 * R + 2 * E + F), 'gold')}${fig('All 7', gp(5 * R + 2 * E))}</div><table><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td class="n">${gp(r[1])}</td></tr>`).join('')}</tbody></table>`;
});

/* ---------- Levelling ---------- */
tool('level', 'Calculators', 'Levelling', `
<div class="calc"><div class="card"><h2>How long to level?</h2>
  <div class="g2"><div><label for="lvL">Current level</label><input id="lvL" type="number" min="1" value="250" data-keep></div>
  <div><label for="lvP">% of level done</label><input id="lvP" type="number" min="0" max="99.99" step="0.01" value="35" data-keep></div>
  <div><label for="lvT">Target level</label><input id="lvT" type="number" min="2" value="300" data-keep></div>
  <div><label for="lvH">Exp per hour</label><input id="lvH" type="number" min="0" step="100000" value="4500000" data-keep></div></div>
</div><div class="card" id="lvOut"></div></div>`, () => {
  const L = Math.max(1, val('lvL')), P = val('lvP'), T2 = Math.max(L + 1, val('lvT')), H = val('lvH'), cur = expAt(L) + (expAt(L + 1) - expAt(L)) * P / 100, need = expAt(T2) - cur;
  const step = Math.max(1, Math.ceil((T2 - L) / 10)), rows = []; for (let l = L + 1; l <= T2; l += step) rows.push(l); if (rows[rows.length - 1] !== T2) rows.push(T2);
  $('lvOut').innerHTML = `<div class="figs">${fig('Exp needed', gp(need))}${fig('Time', H ? dur(need / H) : '–', 'gold')}${fig('Next level in', gp(expAt(L + 1) - cur))}</div>
   <table><thead><tr><th>Level</th><th class="n">Total exp</th><th class="n">From now</th><th class="n">Time</th></tr></thead><tbody>${rows.map(l => `<tr><td>${l}</td><td class="n">${gp(expAt(l))}</td><td class="n">${gp(expAt(l) - cur)}</td><td class="n">${H ? dur((expAt(l) - cur) / H) : '–'}</td></tr>`).join('')}</tbody></table>`;
});

/* ---------- Leech ---------- */
tool('leech', 'Calculators', 'Leech', `
<div class="calc"><div class="card"><h2>Leech on area hits</h2>
  <div class="g2"><div><label for="leD">Damage per creature</label><input id="leD" type="number" min="0" value="2400" data-keep></div>
  <div><label for="leP">Leech %</label><input id="leP" type="number" min="0" step="0.1" value="8" data-keep></div>
  <div><label for="leN">Creatures hit</label><input id="leN" type="number" min="1" value="5" data-keep></div></div>
  <p class="note">Per creature: ⌈damage × leech × (0.1N + 0.9) / N⌉, rounded up for each creature.</p>
</div><div class="card" id="leOut"></div></div>`, () => {
  const D2 = val('leD'), P = val('leP') / 100, N = Math.max(1, Math.round(val('leN'))), e = n => Math.ceil(D2 * P * (.1 * n + .9) / n);
  $('leOut').innerHTML = `<div class="figs">${fig('Per creature', gp(e(N)))}${fig('Total this hit', gp(e(N) * N), 'gold')}</div>
   <table><thead><tr><th>Creatures</th><th class="n">Per creature</th><th class="n">Total</th></tr></thead><tbody>${[1, 2, 3, 4, 5, 6, 8, 10].map(n => `<tr${n === N ? ' class="best"' : ''}><td>${n}</td><td class="n">${gp(e(n))}</td><td class="n">${gp(e(n) * n)}</td></tr>`).join('')}</tbody></table>`;
});

/* ================= LIVE DATA & TRACKERS ================= */
const getJ = url => window.desk && window.desk.get ? window.desk.get(url) : fetch(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
const TD = 'https://api.tibiadata.com/v4/', MK = 'https://api.tibiamarket.top/';
const ukT = (t, o = { weekday: 'short', hour: '2-digit', minute: '2-digit' }) => new Date(t).toLocaleString('en-GB', { timeZone: 'Europe/London', ...o });
const until = t => { const ms = t - Date.now(); return ms <= 0 ? 'now' : dur(ms / 36e5); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const errMsg = e => esc(String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
const rerun = id => { if (built[id]) run(id); };
const onNow = id => built[id] && !built[id].hidden;
function berlin(t) { const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' }).formatToParts(new Date(t)).forEach(x => p[x.type] = x.value); return p; }
function nextSS(t = Date.now()) { // server save: 10:00 Berlin time, every day
  const p = berlin(t), off = Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(t / 6e4) * 6e4, ss = Date.UTC(+p.year, p.month - 1, +p.day, 10) - off;
  return ss > t ? ss : nextSS(ss + 22 * 36e5);
}
const RASHID = { Sun: 'Carlin', Mon: 'Svargrond', Tue: 'Liberty Bay', Wed: 'Port Hope', Thu: 'Ankrahmun', Fri: 'Darashia', Sat: 'Edron' };
const rashid = t => RASHID[berlin(t - 10 * 36e5).weekday];
function notify(title, body) {
  toast(title);
  if (kept.alertsOff) return;
  try { const n = new Notification(title, { body: body || '' }); n.onclick = () => window.desk && window.desk.focus && window.desk.focus(); } catch (e) {}
}

/* ---------- Boss timers ---------- */
const BOSSES = ['Ahau', 'Bakragore', 'Brokul', 'Drume', 'Dragonking Zyrtarch', 'Faceless Bane', 'Ferumbras Mortal Shell', "Goshnar's Cruelty", "Goshnar's Greed", "Goshnar's Hatred", "Goshnar's Malice", "Goshnar's Megalomania", "Goshnar's Spite", 'Grand Master Oberon', 'Gaffir', 'Guard Captain Quaid', 'King Zelos', 'Kroazur', 'Lady Tenebris', 'Lloyd', 'Magma Bubble', 'Melting Frozen Horror', 'Neferi the Spy', 'Ratmiral Blackwhiskers', 'Scarlett Etzel', 'Sister Hetai', "Tentugly's Head", 'The Brainstealer', 'The Enraged Thorn Knight', 'The Last Lore Keeper', 'The Monster', 'The Nightmare Beast', 'The Primal Menace', 'The Time Guardian', 'Timira the Many-Headed', 'Urmahlullu the Weakened'];
let bosses = store.get('bosses', []);
/* boss pictures: TibiaWiki's animated sprite, tibia.com's library art (via TibiaData's boss list) as fallback */
let bTD = store.get('bossTD', null), bWiki = {}, bImgBusy = false;
async function bossImgs() {
  if (bImgBusy) return; bImgBusy = true;
  try {
    if (!bTD || Date.now() - bTD.t > 7 * 864e5) { const j = await getJ(TD + 'boostablebosses'); bTD = { t: Date.now(), m: Object.fromEntries(j.boostable_bosses.boostable_boss_list.map(b => [b.name, b.image_url])) }; store.set('bossTD', bTD); }
  } catch {}
  const need = [...new Set([...bossNames(), ...bosses.map(b => bKey(b.boss))])].filter(n => !(n in bWiki));
  need.forEach(n => bWiki[n] = ''); // tried once per session, so a failure can't loop
  try { if (need.length && window.desk && window.desk.wikiPaths) Object.assign(bWiki, await window.desk.wikiPaths(need)); } catch {}
  bImgBusy = false; rerun('boss');
}
const bossNames = () => [...new Set([...BOSSES, ...(bTD ? Object.keys(bTD.m) : [])])].sort((a, b) => a.localeCompare(b));
const bKey = n => { const l = n.toLowerCase(); return bossNames().find(x => x.toLowerCase() === l) || n; };
function bossSpr(name, sz = 48) {
  const n = bKey(name), td = bTD && bTD.m[n], wk = bWiki[n] ? `https://static.wikia.nocookie.net/tibia/images/${bWiki[n]}/revision/latest?path-prefix=en` : '';
  const a = wk || td, b = wk ? td : ''; // TibiaWiki's animated sprite first, tibia.com's still art as fallback
  return a ? `<img class="spr boss" src="${esc(a)}"${b ? ` data-fb="${esc(b)}"` : ''} width="${sz}" height="${sz}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="spr boss" style="width:${sz}px;height:${sz}px"></span>`;
}
const bossFix = root => root && root.querySelectorAll('img.boss').forEach(i => i.onerror = () => { if (i.dataset.fb) { i.src = i.dataset.fb; i.removeAttribute('data-fb'); } else i.style.visibility = 'hidden'; });
const bReady = b => b.killed + b.cd * 36e5;
const saveBosses = () => { store.set('bosses', bosses); rerun('boss'); rerun('daily'); };
function checkBosses() {
  let ch = false;
  bosses.forEach(b => { if (!b.notified && bReady(b) <= Date.now()) { b.notified = ch = true; notify(`${b.boss} is ready`, `${b.char ? b.char + ' can' : 'You can'} fight ${b.boss} again.`); } });
  if (ch) saveBosses();
}
tool('boss', 'Trackers', 'Boss timers', `
<p class="lead">Log a kill, get a desktop alert when the cooldown is over. Every character is tracked separately. Most bosses are 20 h; change the hours if yours differs (it remembers per boss).</p>
<div class="cols"><div class="card"><h2>Log a kill</h2>
  <div class="g2"><div><label for="bsC">Character</label><input id="bsC" list="bsChars" data-keep placeholder="Your character"></div>
  <div><label for="bsB">Boss</label><input id="bsB" placeholder="Start typing…" autocomplete="off"></div>
  <div><label for="bsH">Cooldown (hours)</label><input id="bsH" type="number" min="0.1" step="0.5" value="20"></div>
  <div><label for="bsA">Killed at (blank = now)</label><input id="bsA" type="datetime-local"></div></div>
  <div class="row" style="margin-top:10px"><button class="btn pri" id="bsAdd">Log kill</button></div>
  <div id="bsHits" class="hits"></div><datalist id="bsChars"></datalist>
  <p class="note">Alerts need the app running (minimised is fine). Times shown in UK time.</p>
</div><div class="card" id="bsOut"></div></div>`, () => {
  bosses.sort((a, b) => bReady(a) - bReady(b));
  const now = Date.now();
  $('bsChars').innerHTML = [...new Set(bosses.map(b => b.char).filter(Boolean))].map(c => `<option value="${esc(c)}">`).join('');
  $('bsOut').innerHTML = bosses.length ? `<h2>Cooldowns</h2><table><thead><tr><th>Boss</th><th>Character</th><th>Ready</th><th></th></tr></thead><tbody>${bosses.map(b => { const r = bReady(b), ok = r <= now; return `<tr${ok ? ' class="best"' : ''}>
    <td><div class="itm">${bossSpr(b.boss, 56)}<b>${esc(b.boss)}</b></div></td><td>${esc(b.char || '–')}</td><td>${ok ? '<b class="pos">Ready</b>' : `${until(r)}<br><small class="note">${ukT(r)}</small>`}</td>
    <td class="n" style="white-space:nowrap"><button class="btn sm" data-k="${b.id}">Killed now</button> <button class="btn sm" data-x="${b.id}" aria-label="Remove ${esc(b.boss)}">✕</button></td></tr>`; }).join('')}</tbody></table>` : '<h2>No cooldowns yet</h2><p class="note">Log your first kill on the left.</p>';
  bossFix($('bsOut'));
  if (!bImgBusy && bosses.some(b => !(bKey(b.boss) in bWiki))) bossImgs();
  $('bsOut').querySelectorAll('[data-k]').forEach(e => e.onclick = () => { const b = bosses.find(x => x.id === e.dataset.k); b.killed = Date.now(); b.notified = false; saveBosses(); toast('Timer restarted'); });
  $('bsOut').querySelectorAll('[data-x]').forEach(e => e.onclick = () => { bosses = bosses.filter(x => x.id !== e.dataset.x); saveBosses(); });
}, () => {
  const pick = name => { $('bsB').value = name; const o = bosses.find(x => x.boss.toLowerCase() === name.toLowerCase()); $('bsH').value = o ? o.cd : 20; };
  $('bsB').oninput = () => {
    const q = $('bsB').value.trim().toLowerCase(); pick($('bsB').value.trim());
    if (q.length < 2) { $('bsHits').innerHTML = ''; return; }
    const exact = bossNames().some(n => n.toLowerCase() === q), hits = exact ? [] : bossNames().filter(n => n.toLowerCase().includes(q)).sort((a, b) => (b.toLowerCase().startsWith(q) - a.toLowerCase().startsWith(q)) || a.length - b.length).slice(0, 10);
    $('bsHits').innerHTML = hits.map(n => `<button class="btn sm hit" data-b="${esc(n)}">${bossSpr(n, 32)}<span>${esc(n)}</span></button>`).join('');
    bossFix($('bsHits'));
    $('bsHits').querySelectorAll('[data-b]').forEach(b => b.onclick = () => { pick(b.dataset.b); $('bsHits').innerHTML = ''; $('bsC').value ? $('bsAdd').focus() : $('bsC').focus(); });
  };
  bossImgs();
  $('bsAdd').onclick = () => {
    const boss = $('bsB').value.trim(), char = $('bsC').value.trim(), cd = +$('bsH').value || 20, a = $('bsA').value ? new Date($('bsA').value).getTime() : Date.now();
    if (!boss) { $('bsB').focus(); return toast('Pick a boss'); }
    const old = bosses.find(x => x.boss.toLowerCase() === boss.toLowerCase() && (x.char || '').toLowerCase() === char.toLowerCase());
    if (old) Object.assign(old, { cd, killed: a, notified: false }); else bosses.push({ id: uid(), boss, char, cd, killed: a, notified: false });
    bosses.forEach(x => { if (x.boss.toLowerCase() === boss.toLowerCase()) x.cd = cd; });
    $('bsB').value = ''; $('bsA').value = ''; $('bsHits').innerHTML = ''; saveBosses(); toast('Kill logged');
  };
});

/* ---------- Reminders ---------- */
const RTYPES = [['imbue', 'Imbuements run out', 'Time left (h:mm)', '20:00'], ['stamina', 'Stamina full (42:00)', 'Stamina now (h:mm)', '36:00'], ['prey', 'Prey free reroll', 'Time until reroll (h:mm)', '20:00'], ['daily', 'Daily reward (every server save)', '', ''], ['custom', 'Custom', 'In (h:mm)', '1:00']];
const stamFullMin = c => 10 + Math.max(0, 2340 - c) * 3 + Math.max(0, 2520 - Math.max(c, 2340)) * 6;
let rems = store.get('rems', []);
const saveRems = () => { store.set('rems', rems); rerun('timers'); rerun('daily'); };
function checkRems() {
  let ch = false;
  rems.forEach(r => { if (!r.notified && r.due <= Date.now()) { ch = true; notify(r.label, r.char ? `${r.char}: ${r.label.toLowerCase()}.` : ''); if (r.repeat === 'ss') r.due = nextSS(); else r.notified = true; } });
  if (ch) saveRems();
}
tool('timers', 'Trackers', 'Reminders', `
<p class="lead">Desktop alerts for the stuff you always forget: imbuements, stamina, prey rerolls, daily reward, or anything else.</p>
<div class="cols"><div class="card"><h2>New reminder</h2>
  <div class="g2"><div><label for="rmY">What</label><select id="rmY" data-keep>${opts(RTYPES.map(r => [r[0], r[1]]), 'imbue')}</select></div>
  <div><label for="rmC">Character (optional)</label><input id="rmC" list="bsChars2" data-keep></div>
  <div id="rmTw"><label for="rmT" id="rmTl">Time left (h:mm)</label><input id="rmT" value="20:00"></div>
  <div><label for="rmL">Label (optional)</label><input id="rmL" placeholder="Imbuements run out"></div></div>
  <div class="row" style="margin-top:10px"><button class="btn pri" id="rmAdd">Add reminder</button></div><datalist id="bsChars2"></datalist>
  <p class="note" id="rmNote"></p>
</div><div class="card" id="rmOut"></div></div>`, () => {
  const ty = $('rmY').value, def = RTYPES.find(r => r[0] === ty);
  $('rmTw').hidden = ty === 'daily'; $('rmTl').textContent = def[2]; $('rmL').placeholder = def[1];
  $('rmNote').textContent = { imbue: 'Imbuements only tick outside protection zones, so this alerts at the earliest they could run out.', stamina: 'Counts offline regeneration from now (10 min delay, then 1 min per 3, bonus hours 1 per 6).', prey: 'Free reroll comes back 20 h after you used it.', daily: 'Repeats every server save (09:00 UK time).', custom: '' }[ty];
  $('bsChars2').innerHTML = [...new Set([...bosses, ...rems].map(b => b.char).filter(Boolean))].map(c => `<option value="${esc(c)}">`).join('');
  rems.sort((a, b) => a.due - b.due);
  const now = Date.now();
  $('rmOut').innerHTML = rems.length ? `<h2>Reminders</h2><table><thead><tr><th>What</th><th>Character</th><th>When</th><th></th></tr></thead><tbody>${rems.map(r => { const done = r.due <= now; return `<tr${done ? ' class="best"' : ''}>
    <td>${esc(r.label)}${r.repeat === 'ss' ? ' <small class="note">daily</small>' : ''}</td><td>${esc(r.char || '–')}</td><td>${done ? '<b class="pos">Now</b>' : `${until(r.due)}<br><small class="note">${ukT(r.due)}</small>`}</td>
    <td class="n" style="white-space:nowrap">${r.ms ? `<button class="btn sm" data-g="${r.id}">Restart</button> ` : ''}<button class="btn sm" data-x="${r.id}" aria-label="Remove ${esc(r.label)}">✕</button></td></tr>`; }).join('')}</tbody></table>` : '<h2>No reminders</h2><p class="note">Add one on the left.</p>';
  $('rmOut').querySelectorAll('[data-g]').forEach(e => e.onclick = () => { const r = rems.find(x => x.id === e.dataset.g); r.due = Date.now() + r.ms; r.notified = false; saveRems(); });
  $('rmOut').querySelectorAll('[data-x]').forEach(e => e.onclick = () => { rems = rems.filter(x => x.id !== e.dataset.x); saveRems(); });
}, () => {
  $('rmY').addEventListener('change', () => { const def = RTYPES.find(r => r[0] === $('rmY').value); $('rmT').value = def[3]; });
  $('rmAdd').onclick = () => {
    const ty = $('rmY').value, def = RTYPES.find(r => r[0] === ty), m = hm($('rmT').value);
    let due, ms = 0, repeat = 0;
    if (ty === 'daily') { due = nextSS(); repeat = 'ss'; }
    else {
      if (!(m >= 0)) return toast('Use h:mm, like 19:30');
      if (ty === 'stamina' && m >= 2520) return toast('Stamina is already full');
      ms = (ty === 'stamina' ? stamFullMin(m) : m) * 6e4; due = Date.now() + ms; if (ty === 'stamina') ms = 0;
    }
    rems.push({ id: uid(), ty, label: $('rmL').value.trim() || def[1], char: $('rmC').value.trim(), due, ms, repeat, notified: false });
    $('rmL').value = ''; saveRems(); toast('Reminder set for ' + ukT(due));
  };
});

/* ---------- Daily board ---------- */
let boosted = store.get('boosted', null), boostBusy = false, boostErr = '', boostErrT = 0;
async function loadBoosted(force) {
  if (boostBusy || (!force && boosted && boosted.ss === nextSS() && Date.now() - boosted.t < 6 * 36e5)) return;
  boostBusy = true; boostErr = '';
  try {
    const [c, b] = await Promise.all([getJ(TD + 'creatures'), getJ(TD + 'boostablebosses')]);
    boosted = { ss: nextSS(), t: Date.now(), c: c.creatures.boosted, b: b.boostable_bosses.boosted }; store.set('boosted', boosted);
  } catch (e) { boostErr = errMsg(e); boostErrT = Date.now(); }
  boostBusy = false; rerun('daily'); rerun('boosthunt'); boostBar();
}
const boostFig = (l, x) => `<div class="fig boost"><small>${l}</small>${x && x.name ? `${wikiSpr(x.name, x.image_url, 64)}<div class="big">${esc(x.name)}</div>` : '<div class="big">…</div>'}</div>`;
tool('daily', 'Live', 'Daily board', `
<p class="lead">Everything that changes at server save, plus your next timers.</p>
<div class="cols"><div><div class="card" id="dyTop"></div><div class="card" id="dyBoost"></div></div><div class="card" id="dyNext"></div></div>`, () => {
  const ss = nextSS(), now = Date.now();
  $('dyTop').innerHTML = `<div class="figs">${fig('Server save in', until(ss), 'gold')}${fig('Rashid today', esc(rashid(now)))}${fig('Rashid tomorrow', esc(rashid(ss + 36e5)))}</div>
    <p class="note">Server save at ${ukT(ss, { hour: '2-digit', minute: '2-digit' })} UK time (10:00 CET). Resets daily reward, boosted creature & boss, and moves Rashid.</p>`;
  if ((!boosted || boosted.ss !== ss) && Date.now() - boostErrT > 5 * 6e4) loadBoosted();
  $('dyBoost').innerHTML = `<div class="row" style="justify-content:space-between"><h2>Boosted today</h2><button class="btn sm" id="dyRef">Refresh</button></div>
    <div class="figs">${boostFig('Creature', boosted && boosted.c)}${boostFig('Boss', boosted && boosted.b)}</div>
    ${boostErr ? `<p class="err">Could not reach TibiaData: ${boostErr}</p>` : boosted ? `<p class="note">From TibiaData, checked ${ukT(boosted.t)}.</p>` : '<p class="note">Loading…</p>'}`;
  bossFix($('dyBoost')); if (boosted) wikiNeed([boosted.c && boosted.c.name, boosted.b && boosted.b.name], () => rerun('daily'));
  $('dyRef').onclick = () => loadBoosted(true);
  const items = [...bosses.map(b => ({ t: bReady(b), what: b.boss, who: b.char, go: 'boss' })), ...rems.map(r => ({ t: r.due, what: r.label, who: r.char, go: 'timers' }))].sort((a, b) => a.t - b.t).slice(0, 10);
  $('dyNext').innerHTML = `<h2>Coming up</h2>${items.length ? `<table><tbody>${items.map(i => `<tr${i.t <= now ? ' class="best"' : ''}><td>${esc(i.what)}${i.who ? `<br><small class="note">${esc(i.who)}</small>` : ''}</td><td class="n">${i.t <= now ? '<b class="pos">Ready</b>' : until(i.t)}</td></tr>`).join('')}</tbody></table>` : '<p class="note">No boss timers or reminders yet.</p>'}
    <div class="row" style="margin-top:10px"><button class="btn sm" data-go="boss">Boss timers</button><button class="btn sm" data-go="timers">Reminders</button></div>`;
  $('dyNext').querySelectorAll('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go));
});

/* ---------- Friends online ---------- */
let fr = store.get('friends', []), frLast = 0, frAll = 0, frBusy = false, frMsg = '';
async function frChar(name) {
  const j = await getJ(TD + 'character/' + encodeURIComponent(name)), c = j.character && j.character.character;
  if (!c || !c.name) throw new Error('Character not found');
  return { c, d: (j.character.deaths || [])[0] };
}
async function pollFriends() {
  if (frBusy || !fr.length) return; frBusy = true; frLast = Date.now(); rerun('friends');
  const al = k => kept[k] !== false;
  try {
    const online = {};
    for (const w of [...new Set(fr.map(f => f.world))]) { const j = await getJ(TD + 'world/' + encodeURIComponent(w)); ((j.world && j.world.online_players) || []).forEach(p => online[p.name.toLowerCase()] = p); }
    const check = [];
    fr.forEach(f => {
      const p = online[f.name.toLowerCase()], was = f.online;
      f.online = !!p;
      if (p) {
        f.seen = Date.now();
        if (!was && f.known && al('frLogin')) notify(`${f.name} is online`, `Level ${p.level} ${p.vocation}, ${f.world}.`);
        if (f.level && p.level > f.level && al('frLevel')) notify(`${f.name} reached level ${p.level}`, `Up from ${f.level}.`);
        if (f.level && p.level < f.level) check.push(f);
        f.level = p.level; f.voc = p.vocation; f.name = p.name;
      }
      f.known = true;
    });
    const all = Date.now() - frAll > 15 * 6e4; if (all) frAll = Date.now();
    for (const f of all ? fr : check) {
      try { const { c, d } = await frChar(f.name); f.level = c.level; f.voc = c.vocation; f.world = c.world;
        if (d && d.time !== f.death) { if (f.death !== undefined && al('frDeath')) notify(`${f.name} died`, d.reason || ''); f.death = d.time; f.deathTxt = d.reason || ''; }
        else if (!d && f.death === undefined) f.death = null;
      } catch (e) {}
    }
    frMsg = 'Checked ' + ukT(Date.now(), { hour: '2-digit', minute: '2-digit' }) + '. Next check in 3 min.';
  } catch (e) { frMsg = 'Could not reach TibiaData: ' + errMsg(e); }
  frBusy = false; store.set('friends', fr); rerun('friends');
}
tool('friends', 'Live', 'Friends online', `
<p class="lead">Watch characters and get an alert when they log in, level up or die. Checks every 3 minutes while the app is open.</p>
<div class="cols"><div class="card"><h2>Watch a character</h2>
  <div class="row"><input id="frN" placeholder="Character name" style="flex:1;min-width:10em" aria-label="Character name"><select id="frW" aria-label="World (only needed if the lookup fails)" data-keep><option value="">World (auto)</option></select><button class="btn pri" id="frAdd">Add</button></div>
  <label class="ctl"><input type="checkbox" id="frLogin" checked data-keep> Alert on login</label>
  <label class="ctl"><input type="checkbox" id="frLevel" checked data-keep> Alert on level up</label>
  <label class="ctl"><input type="checkbox" id="frDeath" checked data-keep> Alert on death</label>
  <div class="row" style="margin-top:10px"><button class="btn sm" id="frNow">Check now</button></div>
  <p class="note" id="frMsg" aria-live="polite"></p>
</div><div class="card" id="frOut"></div></div>`, () => {
  $('frMsg').textContent = frBusy ? 'Checking…' : frMsg;
  const list = [...fr].sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name));
  $('frOut').innerHTML = fr.length ? `<h2>${fr.filter(f => f.online).length} of ${fr.length} online</h2><table><thead><tr><th>Character</th><th class="n">Level</th><th>Last seen</th><th>Last death</th><th></th></tr></thead><tbody>${list.map(f => `<tr>
    <td><span class="dot${f.online ? ' on' : ''}" aria-label="${f.online ? 'online' : 'offline'}"></span>${esc(f.name)}<br><small class="note">${esc(f.voc || '')} · ${esc(f.world)}</small></td><td class="n">${f.level || '–'}</td>
    <td>${f.online ? '<b class="pos">Online</b>' : f.seen ? ukT(f.seen) : '–'}</td><td>${f.death ? `${ukT(f.death, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}<br><small class="note">${esc((f.deathTxt || '').slice(0, 90))}</small>` : '–'}</td>
    <td class="n"><button class="btn sm" data-x="${esc(f.name)}" aria-label="Stop watching ${esc(f.name)}">✕</button></td></tr>`).join('')}</tbody></table>` : '<h2>Nobody watched yet</h2><p class="note">Add a character name on the left.</p>';
  $('frOut').querySelectorAll('[data-x]').forEach(e => e.onclick = () => { fr = fr.filter(f => f.name !== e.dataset.x); store.set('friends', fr); run('friends'); });
}, () => {
  const add = async () => {
    const n = $('frN').value.trim(); if (!n) return;
    if (fr.some(f => f.name.toLowerCase() === n.toLowerCase())) return toast('Already watching');
    $('frAdd').disabled = true; $('frMsg').textContent = 'Looking up ' + n + '…';
    try { const { c, d } = await frChar(n); fr.push({ name: c.name, world: c.world, level: c.level, voc: c.vocation, known: false, death: d ? d.time : null, deathTxt: d ? d.reason : '' });
      store.set('friends', fr); $('frN').value = ''; frMsg = 'Added ' + c.name + '.'; pollFriends(); }
    catch (e) {
      const w = $('frW').value;
      if (w) { fr.push({ name: n, world: w, level: 0, voc: '', known: false }); store.set('friends', fr); $('frN').value = ''; frMsg = `TibiaData's character lookup failed (${errMsg(e)}), so ${n} is watched through the ${w} online list. Death alerts start once the lookup works again.`; pollFriends(); }
      else frMsg = `Could not look up ${n} (${errMsg(e)}). TibiaData's character lookup is sometimes down: pick the world and add again.`;
    }
    $('frAdd').disabled = false; run('friends');
  };
  $('frAdd').onclick = add; $('frN').onkeydown = e => { if (e.key === 'Enter') add(); };
  $('frNow').onclick = () => { frAll = 0; pollFriends(); };
  loadWorlds().then(ws => { $('frW').innerHTML = '<option value="">World (auto)</option>' + opts(ws.map(w => [w, w]), kept.frW); }).catch(() => {});
});

/* ---------- Hunt history ---------- */
const logTime = s => { const m = String(s).match(/From (\d{4})-(\d{2})-(\d{2}),? (\d{2}):(\d{2})/); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]).getTime() : Date.now(); };
function parseHunt(t) {
  if (!t || !t.trim()) return null;
  if (/Loot Type:/i.test(t)) {
    const s = parseLog(t); if (!s.players.length || !s.hours) return null;
    return { party: s.players.length, hours: s.hours, profit: settle(s.players.map(p => ({ ...p, adj: p.balance }))).share, xp: 0, t: logTime(s.from) };
  }
  const g = k => { const m = t.match(new RegExp('^\\s*' + k + ':\\s*(-?[\\d,.]+)', 'mi')); return m ? num(m[1]) : null; }, h = t.match(/^\s*Session:\s*(\d+):(\d+)/mi);
  if (!h || g('Balance') == null) return null;
  return { party: 1, hours: +h[1] + h[2] / 60, profit: g('Balance'), xp: g('XP Gain') || 0, t: logTime(t) };
}
let hunts = store.get('hunts', []);
const spawnOpts = () => [...new Set(store.get('hunts', []).map(h => h.spawn))].sort().map(s => `<option value="${esc(s)}">`).join('');
tool('hunts', 'Trackers', 'Hunt history', `
<p class="lead">Which spawn actually pays? Paste a Hunting Session (solo) or Party Hunt analyser and name the spawn. Loot splits saved with a spawn name land here too.</p>
<div class="cols"><div class="card"><h2>Add a hunt</h2>
  <div class="row"><button class="btn pri" id="huPaste">Paste from clipboard</button><button class="btn sm" id="huCsv">Copy all as CSV</button></div>
  <label for="huLog">Analyser text</label><textarea id="huLog" spellcheck="false" placeholder="Session data: From …" style="min-height:110px"></textarea>
  <div class="g3"><div><label for="huS">Spawn</label><input id="huS" list="huSpawns" placeholder="e.g. Cobra Bastion"></div>
  <div><label for="huC">Character</label><input id="huC" data-keep></div>
  <div><label for="huX">Exp gained</label><input id="huX" type="number" min="0" placeholder="optional"></div></div>
  <p class="note" id="huPrev"></p>
  <div class="row"><button class="btn pri" id="huAdd">Save hunt</button></div><datalist id="huSpawns"></datalist>
</div><div><div class="card" id="huSum"></div><div class="card" id="huList"></div></div></div>`, () => {
  hunts = store.get('hunts', []);
  const p = parseHunt($('huLog').value);
  $('huPrev').innerHTML = p ? `${p.party > 1 ? `Party of ${p.party}, profit each` : 'Solo, balance'} <b>${gp(p.profit)}</b> in ${p.hours.toFixed(2)} h = <b>${gp(p.profit / p.hours)}/h</b>${p.xp ? ` · ${gp(p.xp / p.hours)} exp/h` : ''}` : $('huLog').value.trim() ? '<span class="err">Can\'t read that. Copy the analyser with its "Copy to Clipboard" button.</span>' : '';
  $('huSpawns').innerHTML = spawnOpts();
  const by = {};
  hunts.forEach(h => { const k = h.spawn.toLowerCase(), g = by[k] = by[k] || { spawn: h.spawn, n: 0, hrs: 0, prof: 0, xh: 0, xp: 0, best: -Infinity }; g.n++; g.hrs += h.hours; g.prof += h.profit; if (h.xp) { g.xh += h.hours; g.xp += h.xp; } g.best = Math.max(g.best, h.profit / h.hours); });
  const groups = Object.values(by).sort((a, b) => b.prof / b.hrs - a.prof / a.hrs);
  $('huSum').innerHTML = groups.length ? `<h2>By spawn</h2><table><thead><tr><th>Spawn</th><th class="n">Hunts</th><th class="n">Profit/h</th><th class="n">Exp/h</th><th class="n">Best/h</th></tr></thead><tbody>${groups.map((g, i) => `<tr${i ? '' : ' class="best"'}><td>${esc(g.spawn)}</td><td class="n">${g.n} <small class="note">${g.hrs.toFixed(1)} h</small></td><td class="n ${g.prof < 0 ? 'neg' : ''}">${gp(g.prof / g.hrs)}</td><td class="n">${g.xh ? gp(g.xp / g.xh) : '–'}</td><td class="n">${gp(g.best)}</td></tr>`).join('')}</tbody></table><p class="note">Party hunts count profit per person. Averages weigh by hours.</p>` : '<h2>No hunts yet</h2><p class="note">Save your first one on the left.</p>';
  $('huList').innerHTML = hunts.length ? `<h2>Recent</h2><table><thead><tr><th>When</th><th>Spawn</th><th class="n">Hours</th><th class="n">Profit/h</th><th></th></tr></thead><tbody>${hunts.slice(0, 40).map(h => `<tr><td>${ukT(h.t, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}${h.char ? `<br><small class="note">${esc(h.char)}</small>` : ''}</td><td><input class="hsp" data-sp="${h.id}" value="${esc(h.spawn)}" list="huSpawns" aria-label="Spawn name">${h.auto ? ' <small class="note">auto</small>' : ''}${h.party > 1 ? ` <small class="note">party ${h.party}</small>` : ''}</td><td class="n">${h.hours.toFixed(2)}</td><td class="n ${h.profit < 0 ? 'neg' : ''}">${gp(h.profit / h.hours)}</td><td class="n"><button class="btn sm" data-x="${h.id}" aria-label="Delete hunt">✕</button></td></tr>`).join('')}</tbody></table>` : '';
  $('huList').hidden = !hunts.length;
  $('huList').querySelectorAll('[data-x]').forEach(e => e.onclick = () => { hunts = hunts.filter(h => h.id !== e.dataset.x); store.set('hunts', hunts); run('hunts'); });
  $('huList').querySelectorAll('[data-sp]').forEach(e => e.onchange = () => { const h = hunts.find(x => x.id === e.dataset.sp), v = e.value.trim(); if (h && v) { h.spawn = v; h.auto = false; store.set('hunts', hunts); run('hunts'); toast('Spawn renamed'); } });
}, () => {
  const fill = () => { const p = parseHunt($('huLog').value); if (p && p.xp && !$('huX').value) $('huX').value = p.xp; run('hunts'); };
  $('huLog').addEventListener('input', fill);
  $('huPaste').onclick = async () => { try { const t = await readClip(); if (!t || !t.trim()) return toast('Clipboard is empty'); $('huLog').value = t; $('huX').value = ''; fill(); } catch (e) { $('huLog').focus(); toast('Press Ctrl+V'); } };
  $('huAdd').onclick = () => {
    const p = parseHunt($('huLog').value), sp = $('huS').value.trim();
    if (!p) return toast('Paste an analyser first');
    if (!sp) { $('huS').focus(); return toast('Name the spawn'); }
    hunts = store.get('hunts', []); hunts.unshift({ id: uid(), t: p.t, spawn: sp, char: $('huC').value.trim(), hours: p.hours, profit: p.profit, xp: +$('huX').value || p.xp || 0, party: p.party });
    store.set('hunts', hunts); $('huLog').value = ''; $('huX').value = ''; run('hunts'); toast('Hunt saved');
  };
  $('huCsv').onclick = () => copy(['date,spawn,character,party,hours,profit,exp', ...store.get('hunts', []).map(h => [new Date(h.t).toISOString(), `"${h.spawn.replace(/"/g, '""')}"`, `"${(h.char || '').replace(/"/g, '""')}"`, h.party, h.hours.toFixed(2), h.profit, h.xp].join(','))].join('\n'));
});

/* ---------- Market prices ---------- */
let mkItems = null, mkLast = 0, mkW = store.get('mkWorld', 'Antica'), mkWatch = store.get('mkWatch', [37110, 22118, 9058, 3366]), mkVals = store.get('mkVals', {}), mkMsg = '', mkBusy = false;
/* display names: TibiaWiki's spelling when it is the same item name, otherwise Title Case with the small words kept small */
const SMALLW = new Set(['of', 'the', 'and', 'a', 'an', 'in', 'on', 'to', 'for', 'with', 'from', 'at', 'by']);
function itemName(n, wiki) {
  const w = String(wiki || '').replace(/\s*\([^)]*\)\s*$/, '');
  if (w && w.toLowerCase() === String(n).toLowerCase()) return w;
  return String(n).replace(/[A-Za-z][\w']*/g, (m, i) => i && SMALLW.has(m.toLowerCase()) ? m.toLowerCase() : m[0].toUpperCase() + m.slice(1));
}
async function loadItems(force) {
  if (mkItems && !force) return mkItems;
  const raw = window.desk && window.desk.marketItems ? await window.desk.marketItems(force) : (await getJ(MK + 'item_metadata')).map(x => [x.id, x.name, x.tier > 0 ? x.tier : 0, 0, '', x.category]);
  return mkItems = raw.map(([id, name, cls, npc, npcAt, cat, spr, buy, sell, wiki]) => ({ id, name: itemName(name, wiki), cls, npc, npcAt, cat, spr, buy: buy || [], sell: sell || [], wiki: wiki || '' }));
}
/* hover card: full detail for an item in the search hits or the watchlist */
const mkOne = {}; let mkTipId = 0, mkTipT = 0;
const ago = t => { const m = Math.max(0, (Date.now() - t) / 6e4); return m < 60 ? Math.round(m) + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; };
const mkCap = n => n.replace(/(^|[\s-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
function mkTipVals(id) { const c = mkVals[mkW], o = mkOne[mkW + ':' + id]; return o && (!c || !c.v[id] || o.t > c.t) ? o.v : c && c.v[id]; }
function mkTipHtml(id) {
  const it = mkItem(id); if (!it) return '';
  const v = mkTipVals(id), row = (k, a, b) => `<tr><th>${k}</th><td class="n">${a}</td><td class="n">${b}</td></tr>`, kk = n => !(n > 0) ? '–' : n >= 1e6 ? +(n / 1e6).toFixed(n >= 1e8 ? 0 : 2) + 'kk' : n >= 1e4 ? +(n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'k' : gp(n), rng = (lo, hi) => lo > 0 || hi > 0 ? `${kk(lo)} – ${kk(hi)}` : '–';
  const npcL = (l, now) => l.filter(([n, , p], i) => l.findIndex(x => x[0] === n && x[2] === p) === i).map(([n, loc, p]) => `<li><span>${esc(n)}<small> · ${esc(n === 'Rashid' ? 'today ' + rashid(now) : loc)}</small></span><b>${gp(p)}</b></li>`).join('');
  const now = Date.now(), flip = v && v.sell_offer > 0 && v.buy_offer > 0 ? v.sell_offer - v.buy_offer : 0;
  let mk; const me = myP(id), ms = myS(id), meRow = (me ? `<p class="note"><b class="gold">Your screenshot</b> ${ago(me.t)}: buy now ${mp(me.sell)} · sell now ${mp(me.buy)}</p>` : '') + (ms ? `<p class="note"><b class="gold">In-game statistics</b> (30 days, read ${ago(ms.t)}):</p>${statTbl(ms)}` : '');
  if (!v) mk = `<p class="note">${mkTipId === id && mkTipT ? 'Fetching ' + esc(mkW) + ' prices…' : 'No ' + esc(mkW) + ' prices yet.'}</p>`;
  else if (!(v.sell_offer > 0 || v.buy_offer > 0 || v.month_sold > 0 || v.month_bought > 0)) mk = `<p class="note">Nobody trades this on ${esc(mkW)} right now.</p>`;
  else mk = `<table class="tipt"><thead><tr><th></th><th class="n">Sell offers</th><th class="n">Buy offers</th></tr></thead><tbody>
    ${row('Now', `${mp(v.sell_offer)}${v.sell_offers ? `<small> (${v.sell_offers})</small>` : ''}`, `${mp(v.buy_offer)}${v.buy_offers ? `<small> (${v.buy_offers})</small>` : ''}`)}
    ${row('Today avg', mp(v.day_average_sell), mp(v.day_average_buy))}
    ${row('Today range', rng(v.day_lowest_sell, v.day_highest_sell), rng(v.day_lowest_buy, v.day_highest_buy))}
    ${row('Month avg', mp(v.month_average_sell), mp(v.month_average_buy))}
    ${row('Month range', rng(v.month_lowest_sell, v.month_highest_sell), rng(v.month_lowest_buy, v.month_highest_buy))}
    ${row('Traded today', gp(v.day_sold) + ' sold', gp(v.day_bought) + ' bought')}
    ${row('Traded month', gp(v.month_sold) + ' sold', gp(v.month_bought) + ' bought')}</tbody></table>
    <p class="note">${flip > 0 ? `Gap between offers: <b class="gold">${gp(flip)}</b> each (before market fee). ` : ''}${v.active_traders ? `${v.active_traders} active trader${v.active_traders > 1 ? 's' : ''}. ` : ''}Data ${v.time ? ago(v.time * 1000) : ''}.</p>`;
  return `<div class="tiph">${spr(it, 64)}<div><b>${esc(mkCap(it.name))}</b><small>${esc(it.cat)}${it.cls ? ` · class ${it.cls}` : ''} · #${it.id}</small></div></div>
    ${!it.wiki ? '' : lookC[it.wiki] ? lookText(it, lookC[it.wiki].f) : '<div class="look note">Loading item details…</div>'}
    <h4>Market · ${esc(mkW)}</h4>${meRow}${mk}${histSvg(id)}${mkAl[id] ? `<p class="note">⚑ Alert: ${mkAl[id].lo ? 'buy now ≤ ' + gp(mkAl[id].lo) : ''}${mkAl[id].lo && mkAl[id].hi ? ' · ' : ''}${mkAl[id].hi ? 'sell now ≥ ' + gp(mkAl[id].hi) : ''}</p>` : ''}
    ${it.buy.length ? `<h4>NPCs who buy it</h4><ul class="tipn">${npcL(it.buy, now)}</ul>` : '<h4>NPCs who buy it</h4><p class="note">None.</p>'}
    ${it.sell.length ? `<h4>NPCs who sell it</h4><ul class="tipn">${npcL(it.sell, now)}</ul>` : ''}`;
}
/* in-game look text ("You see …") built from the item's TibiaWiki infobox */
const lookC = store.get('looks', {}), lookP = {};
function lookGet(it) {
  const k = it.wiki; if (!k) return Promise.resolve(null);
  const c = lookC[k]; if (c && Date.now() - c.t < 30 * 864e5) return Promise.resolve(c.f);
  return lookP[k] || (lookP[k] = getJ(`https://tibia.fandom.com/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&redirects=1&titles=${encodeURIComponent(k)}`).then(j => {
    const pg = j.query.pages[0], src = pg.revisions ? pg.revisions[0].slots.main.content : '', f = {};
    src.replace(/^\|\s*([a-z_]+)\s*=\s*(.*)$/gm, (m, a, b) => { b = b.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\{\{[^}]*\}\}|<[^>]+>|'''?/g, '').trim(); if (b && b !== '?' && b !== '--' && !/^(droppedby|history|notes|sounds|value|sellto|buyfrom|npcvalue|npcprice)$/.test(a)) f[a] = b; });
    lookC[k] = { t: Date.now(), f }; store.set('looks', lookC); return f;
  }).finally(() => { delete lookP[k]; }));
}
function lookText(it, f) {
  const yes = v => /^yes$/i.test(v || ''), stack = yes(f.stackable), n = f.actualname || it.name.toLowerCase();
  const par = [], el = ['physical', 'fire', 'ice', 'energy', 'earth', 'death', 'holy'].filter(e => f[e + '_attack']).map(e => `${f[e + '_attack']} ${e}`);
  if (f.volume) par.push('Vol:' + f.volume);
  if (f.range) par.push('Range:' + f.range);
  if (f.attack) par.push('Atk:' + f.attack + (el.length ? ' physical + ' + el.join(' + ') : ''));
  else if (el.length) par.push('Atk:' + el.join(' + '));
  if (f.atk_mod) par.push('Atk' + (/^[+-]/.test(f.atk_mod) ? '' : '+') + f.atk_mod);
  if (f.hit_mod) par.push('Hit%' + (/^[+-]/.test(f.hit_mod) ? '' : '+') + f.hit_mod);
  if (f.defense) par.push('Def:' + f.defense + (f.defensemod ? ' ' + f.defensemod : ''));
  if (f.armor) par.push('Arm:' + f.armor);
  if (f.attrib) par.push(f.attrib);
  if (f.resist) par.push('protection ' + f.resist);
  const L = [`You see ${(f.article || 'a') + ' '}${n}${par.length ? ` (${par.join(', ')})` : ''}${f.charges ? ` that has ${f.charges} charges left` : ''}${f.duration ? ` that will expire in ${f.duration}` : ''}.`];
  if (f.vocrequired || f.levelrequired) L.push(`It can only be wielded properly by ${f.vocrequired || 'players'}${f.levelrequired ? ` of level ${f.levelrequired} or higher` : ''}.`);
  if (+f.imbueslots > 0) L.push(`Imbuements: (${Array(+f.imbueslots).fill('Empty Slot').join(', ')}).`);
  if (f.upgradeclass) L.push(`Classification: ${f.upgradeclass} Tier: 0.`);
  if (f.weight) L.push(`It weighs ${f.weight} oz.`);
  if (f.flavortext) L.push(f.flavortext);
  const extra = [f.damagerange && `Damage ${f.damagerange}${f.damagetype ? ' ' + f.damagetype.toLowerCase() : ''}`, f.manacost && `${f.manacost} mana per shot`, f.hands && f.weapontype && `${f.hands}-handed ${f.weapontype.toLowerCase()}`, f.slot && `Slot: ${f.slot}`].filter(Boolean);
  return `<div class="look">${L.map(esc).join('<br>')}</div>${extra.length ? `<p class="note">${esc(extra.join(' · '))}</p>` : ''}`;
}
function mkTipShow(el) {
  let tip = $('mkTip'); if (!tip) { tip = document.createElement('div'); tip.id = 'mkTip'; tip.className = 'mktip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
  const id = +el.dataset.mk; mkTipId = id;
  const place = () => { tip.innerHTML = mkTipHtml(id); sprFix(tip); tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, vw = innerWidth, vh = innerHeight;
    let x = r.right + 10; if (x + w > vw - 8) x = Math.max(8, r.left - w - 10);
    tip.style.left = x + 'px'; tip.style.top = Math.max(8, Math.min(r.top, vh - h - 8)) + 'px'; };
  place();
  const itm = mkItem(id); if (itm && itm.wiki && !lookC[itm.wiki]) lookGet(itm).catch(() => { lookC[itm.wiki] = { t: Date.now() - 29 * 864e5, f: {} }; }).finally(() => { if (mkTipId === id && !tip.hidden) place(); });
  if (!mkTipVals(id)) { const k = mkW + ':' + id; mkTipT = 1; place();
    mkValues([id]).then(o => { mkOne[k] = { t: Date.now(), v: o[id] || {} }; }).catch(() => { mkOne[k] = { t: Date.now(), v: null }; }).finally(() => { mkTipT = 0; if (mkTipId === id && !tip.hidden) place(); }); }
}
function mkTipHide() { mkTipId = 0; const t = $('mkTip'); if (t) t.hidden = true; }
let mkHov = null;
document.addEventListener('mouseover', e => { const el = e.target.closest && e.target.closest('[data-mk]'); if (el === mkHov) return; clearTimeout(mkTipShow.t); mkHov = el; if (!el) return mkTipHide(); mkTipShow.t = setTimeout(() => el.isConnected && mkTipShow(el), 250); });
document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-mk]'); if (el) mkTipShow(el); else mkTipHide(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') mkTipHide(); });
document.addEventListener('scroll', mkTipHide, true);
const spr = (it, sz = 32) => it && it.spr ? `<img class="spr" src="https://static.wikia.nocookie.net/tibia/images/${it.spr}/revision/latest?path-prefix=en" width="${sz}" height="${sz}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="spr" style="width:${sz}px;height:${sz}px"></span>`;
const sprFix = root => root.querySelectorAll('img.spr').forEach(i => i.onerror = () => { i.style.visibility = 'hidden'; });
const mkItem = id => mkItems && mkItems.find(i => i.id === id);
async function mkValues(ids, world = mkW) { // TibiaMarket allows 5 requests a minute
  const wait = mkLast + 12500 - Date.now(); if (wait > 0) await new Promise(r => setTimeout(r, wait));
  mkLast = Date.now();
  const out = {}; (await getJ(`${MK}market_values?server=${encodeURIComponent(world)}&item_ids=${ids.join(',')}`)).forEach(v => out[v.id] = v); return out;
}
async function loadWorlds() {
  const c = store.get('worlds', null); if (c && Date.now() - c.t < 3 * 864e5) return c.list;
  const list = (await getJ(TD + 'worlds')).worlds.regular_worlds.map(w => w.name).sort(); store.set('worlds', { t: Date.now(), list }); return list;
}
async function mkRefresh() {
  if (mkBusy || !mkWatch.length) return; mkBusy = true; mkMsg = 'Fetching prices…'; rerun('market');
  try { const v = await mkValues(mkWatch); mkVals[mkW] = { t: Date.now(), v }; store.set('mkVals', mkVals); mkMsg = '';
    Object.entries(v).forEach(([id, x]) => { if (x && x.time) histAdd(mkW, +id, x.time * 1000, x.sell_offer, x.buy_offer, 'm'); }); mkCheckAlerts(); }
  catch (e) { mkMsg = 'Could not reach TibiaMarket: ' + errMsg(e); }
  mkBusy = false; rerun('market');
}
const mp = n => n > 0 ? gp(n) : '–';
/* ---------- Screenshot price reader (Market window → prices) ---------- */
let myStat = store.get('myStat', {}); const myS = id => (myStat[mkW] || {})[id];
let myPx = store.get('myPx', {}), shot = null, shotBusy = '', shotErr = '';
const myP = id => (myPx[mkW] || {})[id];
const agoS = t => { const m = (Date.now() - t) / 6e4; return m < 1 ? 'now' : m < 60 ? Math.round(m) + 'm ago' : m < 2880 ? Math.round(m / 60) + 'h ago' : Math.round(m / 1440) + 'd ago'; };
function shotNum(t) { // OCR token → number, fixing the pixel-font mix-ups (Z→2, O→0, l→1 …)
  const raw = t.replace(/[^\w,.]/g, '');
  if (!raw || raw.replace(/[^0-9OoIlZzSsBgq]/g, '').length < raw.replace(/[,.]/g, '').length * .6 || !/\d/.test(raw)) return null;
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
  mkCheckAlerts();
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
const sprUrl = it => `https://static.wikia.nocookie.net/tibia/images/${it.spr}/revision/latest?path-prefix=en`;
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
<div class="cols"><div><div class="card"><h2>Find an item</h2>
  <div class="g2"><div><label for="mkW">World</label><select id="mkW"><option>${esc(mkW)}</option></select></div>
  <div><label for="mkQ">Item</label><input id="mkQ" placeholder="e.g. gold ingot" autocomplete="off"></div></div>
  <div id="mkHits" class="hits"></div>
  <p class="note">Data: tibiamarket.top, updated a few times a day. Item list is cached for a week.</p>
</div><div class="card"><h2>Screenshot price check</h2><div id="shotOut"></div></div></div><div class="card"><div class="row" style="justify-content:space-between"><h2>Watchlist</h2><button class="btn sm" id="mkRef">Refresh prices</button></div><p class="note" id="mkMsg" aria-live="polite"></p><div id="mkOut"></div></div></div>`, () => {
  const cur = mkVals[mkW], now = Date.now(), nv = cur ? '–' : '…';
  $('mkMsg').innerHTML = mkMsg || (cur ? `Prices for ${esc(mkW)}, fetched ${ukT(cur.t)}.` : 'Hit Refresh to fetch prices.');
  if (!mkItems) { $('mkOut').innerHTML = '<p class="note">Loading item list…</p>'; return; }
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
  $('mkW').onchange = () => { mkW = $('mkW').value; store.set('mkWorld', mkW); mkMsg = ''; run('market'); };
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

/* ---------- Exaltation Forge ---------- */
const FG = { 1: [25e3], 2: [75e4, 5e6], 3: [4e6, 1e7, 2e7], 4: [8e6, 2e7, 4e7, 65e6, 1e8, 25e7, 75e7, 25e8, 8e9, 15e9] }; // fusion gold, tier t -> t+1
const FCF = [55e6, 11e7, 17e7, 3e8, 875e6, 235e7, 695e7, 2125e7, 5e10, 125e9]; // convergence fusion gold, by target tier 1..10
const FCT = [65e6, 165e6, 375e6, 8e8, 2e9, 525e7, 145e8, 425e8, 1e11, 3e11]; // convergence transfer gold, by target tier
const FCORE = [1, 2, 5, 10, 15, 25, 35, 50, 60, 85]; // exalted cores for a transfer, by target tier
const FSTRAT = [['0', 'No cores'], ['s', '1 core: 65% success'], ['p', '1 core: halve tier loss'], ['sp', '2 cores: both']];
function forgePlan(cls, to, P, CP, pick) { // expected resources to build one item of each tier, counting failed fusions
  const z = () => ({ items: 0, gold: 0, dust: 0, cores: 0 }), V = [{ ...z(), items: 1 }], steps = [], value = v => v.items * P + v.gold + v.cores * CP;
  for (let t = 0; t < to && FG[cls][t] != null; t++) {
    const lo = t ? V[t - 1] : z(), g = FG[cls][t];
    const cands = FSTRAT.filter(s => pick === 'best' || s[0] === pick).map(([k, name]) => {
      const sc = k.includes('s'), pc = k.includes('p'), p = sc ? .65 : .5, f = pc ? .5 : 1, v = z();
      for (const key in v) v[key] = 2 * V[t][key] + (1 - p) / p * f * (V[t][key] - lo[key]); // failures cost (1-p)/p tries, each drops one item a tier with chance f
      v.gold += g / p; v.dust += 100 / p; v.cores += (sc + pc) / p;
      return { k, name, p, v };
    }).sort((a, b) => value(a.v) - value(b.v));
    V.push(cands[0].v); steps.push({ t: t + 1, ...cands[0] });
  }
  return { steps, value };
}
let fgItems = [];
tool('forge', 'Calculators', 'Forge', `
<p class="lead">Expected cost to fuse an item up to a tier, counting failed attempts, and what a tier transfer costs. Prices are yours to set, or pull them from the Market.</p>
<div class="cols"><div class="card"><h2>Fusion</h2>
  <div class="g2"><div><label for="fgI">Item (optional)</label><input id="fgI" list="fgList" placeholder="Fills class, enables Market price" data-keep></div>
  <div><label for="fgK">Classification</label><select id="fgK" data-keep>${opts([[4, 'Class 4 (up to tier 10)'], [3, 'Class 3 (tier 3)'], [2, 'Class 2 (tier 2)'], [1, 'Class 1 (tier 1)']], 4)}</select></div>
  <div><label for="fgT">Target tier</label><input id="fgT" type="number" min="1" max="10" value="3" data-keep></div>
  <div><label for="fgS">Exalted cores</label><select id="fgS" data-keep>${opts([['best', 'Cheapest each step'], ...FSTRAT], 'best')}</select></div>
  <div><label for="fgP">Item price (tier 0)</label><input id="fgP" type="number" min="0" step="1000" value="1000000" data-keep></div>
  <div><label for="fgCP">Exalted core price</label><input id="fgCP" type="number" min="0" step="1000" value="150000" data-keep></div></div>
  <div class="row" style="margin-top:10px"><button class="btn sm" id="fgMk">Use Market prices</button></div><p class="note" id="fgMsg"></p><datalist id="fgList"></datalist>
  <p class="note">Each fusion: two identical items + 100 dust + gold. 50% success, 65% with a core. A fail drops one item a tier (destroyed at tier 0); a core halves that chance. Lucky bonus effects are ignored, so real costs end up a little lower. Numbers from TibiaWiki.</p>
</div><div><div class="card" id="fgOut"></div>
  <div class="card"><h2>Transfer</h2><label for="fgTS">Source item tier</label><input id="fgTS" type="number" min="1" max="10" value="3" data-keep><div id="fgTr"></div></div></div></div>`, () => {
  const cls = +$('fgK').value, max = FG[cls].length, to = Math.min(max, Math.max(1, Math.round(val('fgT')))), P = val('fgP'), CP = val('fgCP');
  const { steps, value } = forgePlan(cls, to, P, CP, $('fgS').value), last = steps[steps.length - 1].v;
  let conv = '';
  if (cls === 4) { let c = { items: 1, gold: 0, dust: 0 }; for (let t = 0; t < to; t++) c = { items: 2 * c.items, gold: 2 * c.gold + FCF[t], dust: 2 * c.dust + 130 };
    conv = `<p class="note">Convergence fusion instead (class 4, any two same-slot items, never fails): ${gp(c.items)} items + ${gp(c.gold)} gold + ${gp(c.dust)} dust = <b>${gp(c.items * P + c.gold)}</b>.</p>`; }
  $('fgOut').innerHTML = `<h2>Tier ${to}${to < val('fgT') ? ` <small class="note">(class ${cls} caps at ${max})</small>` : ''}</h2>
    <div class="figs">${fig('Expected total', gp(value(last)), 'gold')}${fig('Items used', last.items.toFixed(1))}${fig('Gold fees', gp(last.gold))}${fig('Dust', gp(last.dust))}${fig('Cores', last.cores.toFixed(1))}</div>
    <table><thead><tr><th>Tier</th><th>Cores</th><th class="n">Tries</th><th class="n">Items</th><th class="n">Gold fees</th><th class="n">Total value</th></tr></thead><tbody>${steps.map(s => `<tr><td>${s.t - 1} → ${s.t}</td><td>${esc(s.name)}</td><td class="n">${(1 / s.p).toFixed(2)}</td><td class="n">${s.v.items.toFixed(1)}</td><td class="n">${gp(s.v.gold)}</td><td class="n">${gp(value(s.v))}</td></tr>`).join('')}</tbody></table>${conv}`;
  const n = Math.min(10, Math.max(1, Math.round(val('fgTS')))), rows = [];
  if (n >= 2 && FG[cls][n - 1] != null) rows.push(['Regular transfer', `tier ${n - 1}`, FG[cls][n - 1], FCORE[n - 2], 100]);
  if (cls === 4) rows.push(['Convergence transfer', `tier ${n}`, FCT[n - 1], FCORE[n - 1], 160]);
  $('fgTr').innerHTML = rows.length ? `<table><thead><tr><th>Method</th><th>New item gets</th><th class="n">Gold</th><th class="n">Cores</th><th class="n">Dust</th><th class="n">Total value</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td class="n">${gp(r[2])}</td><td class="n">${r[3]}</td><td class="n">${r[4]}</td><td class="n">${gp(r[2] + r[3] * CP)}</td></tr>`).join('')}</tbody></table><p class="note">The receiving item must be tier 0 and the same classification; the source item is destroyed. Convergence works across slots (class 4 only).</p>` : `<p class="note">Class ${cls} items can't transfer that tier.</p>`;
}, () => {
  const pickItem = () => { const it = fgItems.find(i => i.name.toLowerCase() === $('fgI').value.trim().toLowerCase()); if (it) { $('fgK').value = it.cls; kept.fgK = String(it.cls); store.set('inputs', kept); run('forge'); } return it; };
  loadItems().then(a => { fgItems = a.filter(i => i.cls > 0); $('fgList').innerHTML = fgItems.map(i => `<option value="${esc(i.name)}">`).join(''); }).catch(() => {});
  $('fgI').addEventListener('change', pickItem);
  $('fgMk').onclick = async () => {
    const it = pickItem(), ids = [37110, ...(it ? [it.id] : [])];
    $('fgMsg').textContent = `Fetching ${mkW} prices…`;
    try { const v = await mkValues(ids), pr = x => x ? (x.sell_offer > 0 ? x.sell_offer : x.month_average_sell) : 0, set = (id, n) => { if (n > 0) { $(id).value = n; kept[id] = String(n); } };
      set('fgCP', pr(v[37110])); if (it) set('fgP', pr(v[it.id])); store.set('inputs', kept);
      $('fgMsg').textContent = `Lowest ${mkW} sell offers${it ? '' : ' (pick an item to price it too)'}. Change world in Market prices.`; run('forge'); }
    catch (e) { $('fgMsg').innerHTML = 'Could not reach TibiaMarket: ' + errMsg(e); }
  };
});

/* ================= ROUND 3: automations, levels, proficiency, damage ================= */
/* any TibiaWiki sprite by page name (animated gif), with a still image as fallback; shares the boss sprite cache */
function wikiSpr(name, fb, sz = 48) {
  const wk = bWiki[name] ? `https://static.wikia.nocookie.net/tibia/images/${bWiki[name]}/revision/latest?path-prefix=en` : '', a = wk || fb, b = wk ? fb : '';
  return a ? `<img class="spr boss" src="${esc(a)}"${b ? ` data-fb="${esc(b)}"` : ''} width="${sz}" height="${sz}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="spr boss" style="width:${sz}px;height:${sz}px"></span>`;
}
function wikiNeed(names, then) {
  const need = [...new Set(names.filter(n => n && !(n in bWiki)))]; if (!need.length || !window.desk || !window.desk.wikiPaths) return;
  need.forEach(n => bWiki[n] = '');
  window.desk.wikiPaths(need).then(o => { Object.assign(bWiki, o); then && then(); }).catch(() => {});
}

/* characters: level and world from TibiaData, cached 6 h */
let chars = store.get('chars', {});
const charP = {};
function charInfo(name, force) {
  const k = String(name).toLowerCase(), c = chars[k];
  if (c && !force && Date.now() - c.t < 6 * 36e5) return Promise.resolve(c);
  return charP[k] || (charP[k] = getJ(TD + 'character/' + encodeURIComponent(name)).then(j => {
    const ch = j && j.character && j.character.character; if (!ch || !ch.name) return null;
    chars[k] = { t: Date.now(), name: ch.name, level: ch.level, world: ch.world, voc: ch.vocation }; store.set('chars', chars); return chars[k];
  }).finally(() => { delete charP[k]; }));
}
const shotChar = f => (String(f).match(/^\d{4}-\d{2}-\d{2}_\d+_(.+)_[A-Za-z]+\.png$/i) || [])[1] || '';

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
    if (a.lo > 0) { const hit = n.so > 0 && n.so <= a.lo; if (hit && !a.fLo) { notify(`${nm}: buy now ${gp(n.so)}`, `At or under your ${gp(a.lo)} alert on ${mkW}.`); a.fLo = ch = true; } else if (!hit && a.fLo) { a.fLo = false; ch = true; } }
    if (a.hi > 0) { const hit = n.bo >= a.hi; if (hit && !a.fHi) { notify(`${nm}: sell now ${gp(n.bo)}`, `At or over your ${gp(a.hi)} alert on ${mkW}.`); a.fHi = ch = true; } else if (!hit && a.fHi) { a.fHi = false; ch = true; } }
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

/* ---------- clipboard: analysers land by themselves ---------- */
function clipGot(t) {
  if (kept.stClip === false) return;
  const p = parseHunt(t); if (!p) return;
  const party = /Loot Type:/i.test(t);
  if (party) { store.set('log', t); if (built.split) { $('log').value = t; run('split'); } }
  hunts = store.get('hunts', []);
  const old = hunts.find(h => h.t === p.t && h.party === p.party && (h.auto || h.src === 'clip'));
  const spawn = (hunts.find(h => !h.auto) || {}).spawn || 'Unnamed spawn';
  if (old) Object.assign(old, { hours: p.hours, profit: p.profit, xp: p.xp || old.xp });
  else hunts.unshift({ id: uid(), t: p.t, spawn, char: kept.huC || '', hours: p.hours, profit: p.profit, xp: p.xp, party: p.party, auto: true, src: 'clip' });
  store.set('hunts', hunts); rerun('hunts');
  const msg = `${party ? 'Party' : 'Solo'} hunt ${old ? 'updated' : 'saved'}: ${gp(p.profit / p.hours)}/h${party ? ', split ready' : ''}`;
  if (document.hidden) notify('Analyser imported', msg); else toast(msg);
}
if (window.desk && window.desk.onClip) window.desk.onClip(clipGot);

/* ---------- screenshots: boss kills log themselves, levels refresh ---------- */
function bossFromShot(r) {
  const txt = ' ' + (r.lines || []).map(l => l.t).join(' ').toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/ +/g, ' ') + ' ';
  return [...bossNames()].sort((a, b) => b.length - a.length).find(n => txt.includes(' ' + n.toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/ +/g, ' ') + ' ')) || '';
}
if (window.desk && window.desk.onShotEvent) window.desk.onShotEvent((k, r) => {
  if (k === 'event') { lvShots = null; rerun('levels'); return; }
  if (k !== 'boss' || kept.stBoss === false) return;
  const boss = bossFromShot(r), char = r.char || '';
  if (!boss) return notify('Boss kill screenshot', `Couldn't read the boss name from ${r.file}. Log it in Boss timers.`);
  const old = bosses.find(x => x.boss.toLowerCase() === boss.toLowerCase() && (x.char || '').toLowerCase() === char.toLowerCase());
  const cd = old ? old.cd : (bosses.find(x => x.boss.toLowerCase() === boss.toLowerCase()) || {}).cd || 20;
  if (old) Object.assign(old, { killed: r.t || Date.now(), notified: false }); else bosses.push({ id: uid(), boss, char, cd, killed: r.t || Date.now(), notified: false });
  saveBosses(); notify(`${boss} kill logged`, `${char || 'Your character'}: ready again ${ukT((r.t || Date.now()) + cd * 36e5)}.`);
});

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

/* ---------- Weapon proficiency planner ---------- */
const PF_SK = { 1: 'Magic Level', 6: 'Shielding', 7: 'Distance Fighting', 8: 'Sword Fighting', 9: 'Club Fighting', 10: 'Axe Fighting', 11: 'Fist Fighting' };
const PF_EL = { 1: 'Physical', 8: 'Fire', 16: 'Earth', 32: 'Energy', 64: 'Ice', 128: 'Holy', 256: 'Death', 1048576: 'Healing' };
const PF_SP = {"1":"Light Healing","2":"Intense Healing","13":"Energy Wave","19":"Fire Wave","21":"Sudden Death","22":"Energy Beam","23":"Great Energy Beam","24":"Hell's Core","43":"Strong Ice Wave","56":"Wrath of Nature","57":"Strong Ethereal Spear","59":"Front Sweep","61":"Brutal Strike","62":"Annihilation","80":"Berserk","84":"Heal Friend","87":"Force Strike","88":"Energy Strike","89":"Flame Strike","105":"Fierce Berserk","106":"Groundshaker","107":"Whirlwind Throw","112":"Ice Strike","113":"Terra Strike","118":"Eternal Winter","119":"Rage of the Skies","120":"Terra Wave","121":"Ice Wave","122":"Divine Missile","123":"Wound Cleansing","124":"Divine Caldera","125":"Divine Healing","141":"Inflict Wound","148":"Physical Strike","150":"Strong Flame Strike","153":"Strong Terra Strike","154":"Ultimate Flame Strike","155":"Ultimate Energy Strike","156":"Ultimate Ice Strike","157":"Ultimate Terra Strike","158":"Intense Wound Cleansing","169":"Apprentice's Strike","173":"Chill Out","177":"Buzz","178":"Scorch","238":"Divine Dazzle","240":"Great Fire Wave","258":"Divine Grenade","260":"Great Death Beam","261":"Executioner's Throw","263":"Ice Burst","264":"Avatar of Steel","265":"Avatar of Light","266":"Avatar of Storm","267":"Avatar of Nature","268":"Divine Empowerment","270":"Lesser Ethereal Spear","271":"Lesser Front Sweep","283":"Avatar of Balance","287":"Flurry of Blows","288":"Chained Penance","289":"Greater Flurry of Blows","290":"Mystic Repulse","292":"Greater Tiger Clash","293":"Devastating Knockout","294":"Sweeping Takedown","301":"Thousand Fist Blows","302":"Divine Barrage","303":"Ethereal Barrage","310":"Death Echo","316":"Shield Slam","318":"Forked Thorns"};
const PF_AUG = { 2: 'base damage', 3: 'healing', 14: 'life leech', 15: 'mana leech', 16: 'critical extra damage', 17: 'critical hit chance' };
const PF_BEST = ['Amphibic', 'Aquatic', 'Bird', 'Construct', 'Demon', 'Dragon', 'Elemental', 'Fey', 'Giant', 'Human', 'Humanoid', 'Lycanthrope', 'Magical', 'Mammal', 'Plant', 'Reptile', 'Slime', 'Undead', 'Vermin', 'Extra Dimensional', 'Inkborn'];
const PF_XP = { std: [1750, 25e3, 1e5, 4e5, 2e6, 8e6, 3e7, 6e7, 9e7], kn: [1250, 2e4, 8e4, 3e5, 15e5, 6e6, 2e7, 4e7, 6e7], xb: [600, 8e3, 3e4, 15e4, 65e4, 25e5, 1e7, 2e7, 3e7] };
const PF_KILL = [['Harmless', 1], ['Trivial', 30], ['Easy', 70], ['Medium', 100], ['Hard', 165], ['Challenging', 240], ['Bosstiary: Bane', 500], ['Bosstiary: Archfoe', 5000], ['Bosstiary: Nemesis', 15000]];
const pfPc = v => { const x = v * 100, r = Math.round(x); return Math.abs(x - r) < 1e-6 ? r : x.toFixed(2); };
const pfSk = p => PF_SK[p.SkillId] || 'skill', pfEl = p => PF_EL[p.ElementId != null ? p.ElementId : p.DamageType] || '';
function pfText(p) {
  const v = p.Value, P = pfPc(v);
  switch (p.Type) {
    case 0: return `+${v} attack`; case 1: return `+${v} defence`; case 2: return `+${v} defence modifier`;
    case 3: return `+${v} ${pfSk(p)}`; case 4: return `+${v} ${pfEl(p)} Magic Level`;
    case 5: return `${p.AugmentType === 6 ? `${v < 0 ? v : '-' + v}s cooldown` : `+${P}% ${PF_AUG[p.AugmentType] || 'bonus'}`} for ${PF_SP[p.SpellId] || 'spell #' + p.SpellId}`;
    case 6: return `+${P}% damage against ${p.BestiaryName || 'a creature class'}`;
    case 7: return `+${P}% damage against bosses and Sinister Embraced`;
    case 8: return `+${P}% critical hit chance`;
    case 9: return `+${P}% critical extra hit chance for ${pfEl(p)} spells and runes`;
    case 10: return `+${P}% critical hit chance for offensive runes`;
    case 11: return `+${P}% critical hit chance for auto-attacks`;
    case 12: return `+${P}% critical extra damage`;
    case 13: return `+${P}% critical extra damage for ${pfEl(p)} spells and runes`;
    case 14: return `+${P}% critical extra damage for offensive runes`;
    case 15: return `+${P}% critical extra damage for auto-attacks`;
    case 16: return `+${P}% mana leech`; case 17: return `+${P}% life leech`;
    case 18: return `+${v} mana on hit`; case 19: return `+${v} hit points on hit`;
    case 20: return `+${v} mana on kill`; case 21: return `+${v} hit points on kill`;
    case 22: return `+${v} damage at range ${p.Range}`; case 23: return `+${P}% hit chance`; case 24: return `+${v} range`;
    case 25: return `+${P}% of your ${pfSk(p)} as extra damage for auto-attacks`;
    case 26: return `+${P}% of your ${pfSk(p)} as extra damage for your spells`;
    case 27: return `+${P}% of your ${pfSk(p)} as extra healing for your spells`;
    case 28: return `+${P}% damage against targets above 95% hit points`;
    case 29: return `+${P}% damage against targets below 30% hit points`;
    case 30: return `+${P}% armor penetration`; case 31: return `+${P}% ${pfEl(p)} pierce`;
    case 32: return `Offensive spells have a ${pfPc(p.Probability || 0)}% chance to fire a homing missile that deals ${pfEl(p)} damage equal to ${pfPc(p.Multiplier || 0)}% of your level`;
    case 33: return `+${P}% of your highest combat skill as extra damage for auto-attacks`;
  }
  return `Perk type ${p.Type}`;
}
/* icon: [sheet, 0-based index] from the client's weapon-mastery sheets (CipSoft art) */
const PF_GEN = { 0: 0, 1: 1, 2: 2, 7: 3, 8: 4, 10: 5, 11: 6, 12: 7, 14: 8, 15: 9, 17: 10, 16: 11, 19: 12, 18: 13, 21: 14, 20: 15, 22: 16, 23: 17, 24: 18, 28: 19, 29: 20, 30: 21 };
const PF_SKI = { 8: 0, 10: 1, 9: 2, 11: 3, 1: 4, 6: 5, 7: 6 }, PF_MLI = { 8: 0, 64: 1, 16: 2, 32: 3, 256: 4, 128: 5, 1048576: 6 }, PF_ELI = { 1: 0, 8: 1, 32: 2, 16: 3, 64: 4, 256: 5, 128: 6 };
function pfIcon(p) {
  const s = (f, i) => i == null || i < 0 ? '' : `<span class="pfi" style="background-image:url('tibia/prof/${f}.png');background-position:-${i * 32}px 0"></span>`, e = PF_ELI[p.ElementId != null ? p.ElementId : p.DamageType];
  if (p.Type in PF_GEN) return s('icons-weaponmastery', PF_GEN[p.Type]);
  switch (p.Type) {
    case 3: return s('icons-weaponmastery-offensiveBonusSkill', PF_SKI[p.SkillId]);
    case 4: return s('icon-weaponsmastery-specializedMagicLevel', PF_MLI[p.DamageType]);
    case 25: return s('icons-weaponmastery-gainExtraDamageAutoAttack', PF_SKI[p.SkillId]);
    case 33: return s('icons-weaponmastery-gainExtraDamageAutoAttack', 8);
    case 26: return s('icons-weaponmastery-gainExtraDamageSpells', PF_SKI[p.SkillId]);
    case 27: return s('icons-weaponmastery-gainExtraHealingSpells', PF_SKI[p.SkillId]);
    case 9: return s('icons-weaponmastery-criticalHitChanceElement', e);
    case 13: return s('icons-weaponmastery-criticalExtraDamageElement', e);
    case 31: return s('icons-weaponmastery-elementalPiercing', e);
    case 32: return s('icons-weaponmastery-homingMissile', e);
    case 6: return s('icons-weaponmastery-damagaAgainstBestiary', PF_BEST.indexOf(p.BestiaryName));
    case 5: { const n = PF_SP[p.SpellId]; return n ? `<span class="pfi">${wikiSpr(n, '', 32)}</span>` : ''; }
  }
  return '';
}
let pfData = null, pfSrc = '', pfErr = '', pfPick = store.get('profPick', {});
const pfName = n => n.replace(/^(Sword|Axe|Club|Caster|Fist|Distance|Rod|Wand) (1H|2H) /, '').replace(/^Throw - /, '');
const pfKind = n => /crossbow/i.test(n) ? 'xb' : /\b(Sword|Axe|Club)\b/.test(n) && !/Caster|Rod|Wand/.test(n) ? 'kn' : 'std';
async function pfLoad() {
  try { const r = window.desk && window.desk.profData ? await window.desk.profData() : { src: 'bundled', data: await (await fetch('prof-data.json')).json() };
    pfData = r.data.filter(x => x.Levels && x.Levels.length).sort((a, b) => a.Name.localeCompare(b.Name)); pfSrc = r.src; }
  catch (e) { pfErr = errMsg(e); }
  run('prof');
}
tool('prof', 'Planners', 'Weapon proficiency', `
<p class="lead">Pick one perk per level for any weapon, see the summary, and work out how many kills the next level takes. Perk trees come straight from your Tibia client.</p>
<div class="cols"><div><div class="card"><h2>Weapon</h2>
  <label for="pfQ">Search proficiency</label><input id="pfQ" placeholder="e.g. sanguine sword, magic sword, spear" autocomplete="off">
  <div id="pfHits" class="hits"></div><p class="note" id="pfSrc"></p></div>
  <div class="card" id="pfSum"></div>
  <div class="card"><h2>Kills to level</h2>
  <div class="g2"><div><label for="pfK">Creature</label><select id="pfK" data-keep>${opts(PF_KILL.map(([n, x], i) => [i, `${n} (${gp(x)} xp)`]), 3)}</select></div>
  <div><label for="pfSt">Influenced stacks / fiendish</label><select id="pfSt" data-keep>${opts([[0, 'Normal'], [1, '1 stack'], [2, '2 stacks'], [3, '3 stacks'], [4, '4 stacks'], [5, '5 stacks'], ['f', 'Fiendish (×2.5)']], 0)}</select></div>
  <div><label for="pfT">Weapon type</label><select id="pfT" data-keep>${opts([['auto', 'Auto from name'], ['std', 'Standard'], ['kn', 'Knight weapon'], ['xb', 'Crossbow']], 'auto')}</select></div>
  <div><label for="pfLv">Proficiency level now</label><select id="pfLv" data-keep>${opts([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => [i, i ? 'Level ' + i : 'None yet']), 0)}</select></div>
  <div><label for="pfX">XP into the next level</label><input id="pfX" type="number" min="0" value="0" data-keep></div></div>
  <div id="pfKills"></div></div></div>
<div class="card" id="pfTree"></div></div>`, () => {
  if (!pfData) { $('pfTree').innerHTML = pfErr ? `<p class="err">Could not load the perk trees: ${pfErr}</p>` : '<p class="note">Loading perk trees…</p>'; if (!pfErr && !pfLoad.on) { pfLoad.on = 1; pfLoad(); } return; }
  $('pfSrc').textContent = `${pfData.length} weapons, ${pfSrc === 'client' ? 'read from your Tibia client' : 'bundled copy (Tibia client not found)'}.`;
  const sel = pfData.find(x => x.Name === kept.pfSel) || pfData[0], pick = pfPick[sel.Name] || [];
  const all = Object.values(Object.fromEntries(sel.Levels.flatMap(l => l.Perks).filter(p => p.Type === 5).map(p => [p.SpellId, PF_SP[p.SpellId]])));
  wikiNeed(all, () => rerun('prof'));
  $('pfTree').innerHTML = `<div class="row" style="justify-content:space-between"><h2>${esc(pfName(sel.Name))}${pfName(sel.Name) !== sel.Name ? ` <small class="note">${esc(sel.Name)}</small>` : ''}</h2><button class="btn sm" id="pfClr">Clear picks</button></div>
    ${sel.Levels.map((l, i) => `<div class="pfl"><div class="pfn"><img src="tibia/prof/icon-masterylevel-${Math.min(i + 1, 7)}${pick[i] != null ? '-gold' : ''}.png" alt="" width="76" height="34"><small>Level ${i + 1}</small></div>
      <div class="pfp">${l.Perks.map((p, j) => `<button class="pfb${pick[i] === j ? ' on' : ''}" data-l="${i}" data-j="${j}" aria-pressed="${pick[i] === j}">${pfIcon(p)}<span>${esc(pfText(p))}</span></button>`).join('')}</div></div>`).join('')}
    <p class="note">One perk per level. Swapping a chosen perk later costs dust: the first from level 3 on (250 dust), the second once mastered (1,000 dust).</p>`;
  sprFix($('pfTree')); bossFix($('pfTree'));
  $('pfTree').querySelectorAll('[data-l]').forEach(b => b.onclick = () => { const a = pfPick[sel.Name] = pfPick[sel.Name] || [], i = +b.dataset.l, j = +b.dataset.j; a[i] = a[i] === j ? null : j; store.set('profPick', pfPick); run('prof'); });
  $('pfClr').onclick = () => { delete pfPick[sel.Name]; store.set('profPick', pfPick); run('prof'); };
  const chosen = sel.Levels.map((l, i) => pick[i] != null && l.Perks[pick[i]]).filter(Boolean);
  $('pfSum').innerHTML = `<h2>Your build</h2>${chosen.length ? `<ul class="pfs">${chosen.map(p => `<li>${pfIcon(p)}<span>${esc(pfText(p))}</span></li>`).join('')}</ul>` : '<p class="note">Click a perk on each level.</p>'}
    ${chosen.length ? '<div class="row"><button class="btn sm" id="pfCopy">Copy build</button></div>' : ''}`;
  bossFix($('pfSum'));
  if ($('pfCopy')) $('pfCopy').onclick = () => copy(`${pfName(sel.Name)} proficiency:\n` + chosen.map((p, i) => `L${i + 1}: ${pfText(p)}`).join('\n'));
  const kind = $('pfT').value === 'auto' ? pfKind(sel.Name) : $('pfT').value, xp = PF_XP[kind], [kn, base] = PF_KILL[+$('pfK').value] || PF_KILL[3], st = $('pfSt').value;
  const per = st === 'f' ? base * 2.5 : base * (1 + .1 * (+st || 0)), have = Math.max(0, val('pfX'));
  const lv = +$('pfLv').value || 0; let cum = 0;
  $('pfKills').innerHTML = `<table><thead><tr><th>Level</th><th class="n">XP for it</th><th class="n">Kills</th><th class="n">Kills from now</th></tr></thead><tbody>${xp.map((x, i) => { const left = i < lv ? 0 : x - (i === lv ? Math.min(have, x) : 0); cum += left; return `<tr${i === lv ? ' class="best"' : ''}${i < lv ? ' style="opacity:.45"' : ''}><td>${i + 1}${i >= 7 ? ' <small class="note">mastery</small>' : ''}</td><td class="n">${gp(x)}</td><td class="n">${i < lv ? 'done' : gp(Math.ceil(left / per))}</td><td class="n">${i < lv ? '' : gp(Math.ceil(cum / per))}</td></tr>`; }).join('')}</tbody></table>
    <p class="note">${{ std: 'Standard', kn: 'Knight weapon', xb: 'Crossbow' }[kind]} table, ${gp(per)} xp a ${esc(kn.toLowerCase())} kill. Levels 8–9 are mastery. Numbers from TibiaWiki.</p>`;
}, () => {
  $('pfQ').oninput = () => {
    const q = $('pfQ').value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
    if (!pfData || q.length < 2) { $('pfHits').innerHTML = ''; return; }
    const hits = pfData.filter(x => words.every(w => x.Name.toLowerCase().includes(w))).slice(0, 14);
    $('pfHits').innerHTML = hits.length ? hits.map(x => `<button class="btn sm hit" data-n="${esc(x.Name)}"><span>${esc(pfName(x.Name))}<small>${esc(x.Name)} · ${x.Levels.length} levels</small></span></button>`).join('') : '<p class="note">No weapon matches.</p>';
    $('pfHits').querySelectorAll('[data-n]').forEach(b => b.onclick = () => { kept.pfSel = b.dataset.n; store.set('inputs', kept); $('pfQ').value = ''; $('pfHits').innerHTML = ''; run('prof'); });
  };
});

/* ---------- Damage calculator (TibiaWiki formulae, approximate) ---------- */
const DM_SP = { // [name, uses, minX, minY, maxX, maxY]  ml spells: lvl/5 + ml*x + y
  sorcerer: [['Strike spells', 'ml', 1.403, 8, 2.203, 13], ['Sudden Death (rune)', 'ml', 4.605, 28, 7.395, 46], ['Great Fireball / Avalanche (rune)', 'ml', 1.2, 7, 2.8, 17], ['Thunderstorm / Stone Shower (rune)', 'ml', 1, 6, 2.6, 16], ['Fireball / Icicle (rune)', 'ml', 1.81, 10, 3, 18], ['Fire Wave', 'ml', 1.25, 4, 2, 12]],
  druid: [['Strike spells', 'ml', 1.403, 8, 2.203, 13], ['Sudden Death (rune)', 'ml', 4.605, 28, 7.395, 46], ['Avalanche (rune)', 'ml', 1.2, 7, 2.8, 17], ['Ice Wave', 'ml', .81, 4, 2, 12], ['Icicle (rune)', 'ml', 1.81, 10, 3, 18], ['Intense Healing', 'ml', 3.184, 20, 5.59, 35], ['Ultimate Healing (rune)', 'ml', 7.22, 44, 12.79, 79]],
  paladin: [['Divine Missile', 'ml', 1.79, 11, 3, 18], ['Holy Missile (rune)', 'ml', 1.79, 11, 3.75, 24], ['Strong Ethereal Spear', 'es', 0, 0, 0, 0], ['Light Healing', 'ml', 1.4, 8, 1.795, 11]],
  knight: [['Fierce Berserk', 'fb', 0, 0, 0, 0], ['Berserk', 'bz', 0, 0, 0, 0], ['Groundshaker', 'gs', 0, 0, 0, 0], ['Whirlwind Throw', 'wt', 0, 0, 0, 0]],
  monk: [['Strike spells (approx.)', 'ml', 1.403, 8, 2.203, 13]],
};
function dmCalc(o) { // o: {lvl, voc, ml, skill, atk, stance, cc, ce}
  const S = Math.floor((Math.sqrt(2 * o.lvl + 2025) + 5) / 10), B = Math.floor((o.lvl + 1000) / S) + 50 * S - 450, L5 = Math.floor(o.lvl / 5);
  const w = o.stance === 'off' ? Math.floor(6 / 5 * o.atk) : o.stance === 'def' ? Math.ceil(3 / 5 * o.atk) : o.atk, melee = B + Math.floor(w * (o.skill + 4) / 28);
  const dist = Math.floor(1.2 * o.atk * (o.skill + 4) / 28) + B, crit = 1 + o.cc / 100 * o.ce / 100;
  const sk = o.skill, at = o.atk, sp = (DM_SP[o.voc] || []).map(([n, k, a, b, c, d]) => {
    let lo, hi;
    if (k === 'ml') { lo = L5 + o.ml * a + b; hi = L5 + o.ml * c + d; }
    else if (k === 'fb') { lo = 1.1 * (sk + 2 * at) + L5; hi = 3 * (sk + 2 * at) + L5; }
    else if (k === 'bz') { lo = .5 * (sk + at) + L5; hi = 1.5 * (sk + at) + L5; }
    else if (k === 'gs') { lo = .5 * (sk + at) + L5; hi = 1.1 * (sk + at) + L5; }
    else if (k === 'wt') { lo = (sk + at) / 3 + L5; hi = (sk + at) + L5; }
    else if (k === 'es') { lo = (sk + 25) / 3 + L5; hi = (sk + 25) + L5; }
    return { n, lo: Math.round(lo), hi: Math.round(hi), avg: (lo + hi) / 2 };
  });
  return { S, B, melee, dist, crit, sp };
}
const dmIn = s => `<div class="g2">
  <div><label for="dm${s}V">Vocation</label><select id="dm${s}V" data-keep>${opts(VOCS, 'knight')}</select></div>
  <div><label for="dm${s}L">Level</label><input id="dm${s}L" type="number" min="1" value="${s === 'A' ? 500 : 550}" data-keep></div>
  <div><label for="dm${s}M">Magic level</label><input id="dm${s}M" type="number" min="0" value="12" data-keep></div>
  <div><label for="dm${s}S">Weapon skill</label><input id="dm${s}S" type="number" min="0" value="120" data-keep></div>
  <div><label for="dm${s}W">Weapon attack</label><input id="dm${s}W" type="number" min="0" value="52" data-keep></div>
  <div><label for="dm${s}F">Stance</label><select id="dm${s}F" data-keep>${opts([['off', 'Offensive'], ['bal', 'Balanced'], ['def', 'Defensive']], 'off')}</select></div>
  <div><label for="dm${s}C">Crit chance %</label><input id="dm${s}C" type="number" min="0" max="100" step="0.5" value="10" data-keep></div>
  <div><label for="dm${s}E">Crit extra damage %</label><input id="dm${s}E" type="number" min="0" step="1" value="10" data-keep></div></div>`;
tool('damage', 'Calculators', 'Damage calculator', `
<p class="lead">Compare two setups side by side: a level-up, a better weapon, more crit. Uses TibiaWiki's formulae; spell numbers are older community formulae, so treat them as a rough guide, not exact.</p>
<div class="cols even"><div class="card"><h2>Setup A</h2>${dmIn('A')}</div><div class="card"><h2>Setup B</h2>${dmIn('B')}<div class="row" style="margin-top:8px"><button class="btn sm" id="dmCp">Copy A into B</button></div></div></div>
<div class="card" id="dmOut"></div>`, () => {
  const get = s => ({ voc: $(`dm${s}V`).value, lvl: Math.max(1, val(`dm${s}L`)), ml: val(`dm${s}M`), skill: val(`dm${s}S`), atk: val(`dm${s}W`), stance: $(`dm${s}F`).value, cc: val(`dm${s}C`), ce: val(`dm${s}E`) });
  const a = get('A'), b = get('B'), A = dmCalc(a), Bc = dmCalc(b);
  const diff = (x, y) => { if (!(x > 0)) return ''; const d = (y / x - 1) * 100; return `<span class="${d > .05 ? 'pos' : d < -.05 ? 'neg' : 'note'}">${d > 0 ? '+' : ''}${d.toFixed(1)}%</span>`; };
  const row = (n, x, y, f = gp) => `<tr><td>${n}</td><td class="n">${f(x)}</td><td class="n">${f(y)}</td><td class="n">${diff(x, y)}</td></tr>`;
  const names = [...new Set([...A.sp.map(s => s.n), ...Bc.sp.map(s => s.n)])];
  $('dmOut').innerHTML = `<h2>Results</h2><table><thead><tr><th></th><th class="n">A</th><th class="n">B</th><th class="n">B vs A</th></tr></thead><tbody>
    ${row('Level/ML damage bonus', A.B, Bc.B)}
    ${row('Melee attack value (≈ max hit)', A.melee, Bc.melee)}
    ${row('Distance average hit', A.dist, Bc.dist)}
    ${row('Crit multiplier (average)', A.crit, Bc.crit, v => '×' + v.toFixed(3))}
    ${row('Melee with crits (average)', A.melee * A.crit, Bc.melee * Bc.crit)}
    ${names.map(n => { const x = A.sp.find(s => s.n === n), y = Bc.sp.find(s => s.n === n); return `<tr><td>${esc(n)}</td><td class="n">${x ? `${gp(x.lo)}–${gp(x.hi)}` : '–'}</td><td class="n">${y ? `${gp(y.lo)}–${gp(y.hi)}` : '–'}</td><td class="n">${x && y ? diff(x.avg * A.crit, y.avg * Bc.crit) : ''}</td></tr>`; }).join('')}</tbody></table>
    <p class="note">Before creature resistances, armour, imbuements, wheel and proficiency bonuses. Spell ranges use the old formulae (level/5 + magic level × factor), which CipSoft has tweaked since, so compare A vs B rather than trusting the raw numbers. "B vs A" for spells includes crits.</p>`;
}, () => {
  $('dmCp').onclick = () => { ['V', 'L', 'M', 'S', 'W', 'F', 'C', 'E'].forEach(k => { const v = $('dmA' + k).value; $('dmB' + k).value = v; kept['dmB' + k] = v; }); store.set('inputs', kept); run('damage'); };
});

/* ---------- Imbuements: sprites + Market prices ---------- */
let imMsg = '', imLoad = 0;
function imIt(name) {
  const it = mkItems && mkItems.find(i => i.name.toLowerCase() === name.toLowerCase());
  if (!it) { if (!mkItems && !imLoad) { imLoad = 1; loadItems().then(() => rerun('imbue')).catch(() => {}); } return esc(name); }
  return `<div class="itm" data-mk="${it.id}" tabindex="0">${spr(it, 24)}<span>${esc(name)}</span></div>`;
}
async function imMarket() {
  try {
    await loadItems();
    const names = [...$('imItems').querySelectorAll('[data-price]')].map(e => e.dataset.price), its = names.map(n => mkItems.find(i => i.name.toLowerCase() === n.toLowerCase())).filter(Boolean), tok = mkItems.find(i => i.name.toLowerCase() === 'gold token');
    const ids = [...new Set([...its.map(i => i.id), ...(tok ? [tok.id] : [])])]; if (!ids.length) return toast('No market items here');
    imMsg = `Fetching ${esc(mkW)} prices…`; run('imbue');
    const v = await mkValues(ids), pr = x => x ? (x.sell_offer > 0 ? x.sell_offer : x.month_average_sell) : 0;
    its.forEach(i => { const p = pr(v[i.id]); if (p > 0) prices[names.find(n => n.toLowerCase() === i.name.toLowerCase())] = p; }); store.set('prices', prices);
    if (tok && pr(v[tok.id]) > 0) { $('imTok').value = pr(v[tok.id]); kept.imTok = String(pr(v[tok.id])); store.set('inputs', kept); }
    imMsg = `Lowest ${esc(mkW)} sell offers, ${ukT(Date.now(), { hour: '2-digit', minute: '2-digit' })}. Change world in Market prices.`;
  } catch (e) { imMsg = 'Could not reach TibiaMarket: ' + errMsg(e); }
  run('imbue');
}

/* ---------- Settings ---------- */
tool('settings', 'App', 'Settings & backup', `
<p class="lead">Automations, alerts and backups. Everything here is saved on this PC only.</p>
<div class="cols"><div class="card"><h2>Automations</h2>
  <label class="ctl"><input type="checkbox" id="stAuto"> Start with Windows (in the tray)</label>
  <label class="ctl"><input type="checkbox" id="stClip" data-keep checked> Auto-import analysers you copy in Tibia</label>
  <p class="note">Party Hunt → Loot split + Hunt history. Hunting Session → Hunt history. The spawn is the last one you named; click it in Hunt history to change it.</p>
  <label class="ctl"><input type="checkbox" id="stBoss" data-keep checked> Log boss kills from Tibia's boss-kill screenshots</label>
  <label class="ctl"><input type="checkbox" id="stNote"> Desktop notifications</label>
  <div id="stShots"></div>
</div><div class="card"><h2>Backup</h2>
  <p class="note">Saves every timer, hunt, split, watchlist, alert, plan and setting to one file. Restore it on a new PC or after a reinstall.</p>
  <div class="row"><button class="btn pri" id="stExp">Save backup…</button><button class="btn" id="stImp">Restore backup…</button></div>
  <p class="note" id="stMsg" aria-live="polite"></p>
</div></div>`, () => {
  $('stNote').checked = !kept.alertsOff;
}, () => {
  const d = window.desk;
  if (d && d.autoStart) { d.autoStart().then(on => { $('stAuto').checked = !!on; }).catch(() => {}); $('stAuto').onchange = async () => { const on = await d.autoStart($('stAuto').checked); $('stAuto').checked = !!on; toast(on ? 'Starts with Windows' : 'Won\'t start with Windows'); }; }
  else $('stAuto').disabled = true;
  $('stNote').onchange = () => { kept.alertsOff = !$('stNote').checked; store.set('inputs', kept); if (!kept.alertsOff && window.Notification && Notification.permission === 'default') Notification.requestPermission(); };
  if (d && d.shotInfo) d.shotInfo().then(i => { $('stShots').innerHTML = `<h4>Screenshots</h4><p class="note">${i.ok ? `Watching <code style="word-break:break-all">${esc(i.dir)}</code>.` : 'Tibia\'s screenshots folder wasn\'t found.'} For boss kills and level history, turn these on in Tibia: Options → Screenshots → automatic screenshots for <b>Boss Kill</b>, <b>Level Up</b>, <b>Skill Up</b> and <b>Death</b>.</p>`; }).catch(() => {});
  $('stExp').onclick = async () => {
    const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('hdm.') && !['hdm.looks', 'hdm.bossTD', 'hdm.worlds'].includes(k)) o[k] = localStorage.getItem(k); }
    const json = JSON.stringify({ app: 'hunt-dos-mininu', v: 1, t: Date.now(), data: o });
    if (!d || !d.exportData) { copy(json); return; }
    try { const p = await d.exportData(json); if (p) { $('stMsg').textContent = 'Saved to ' + p; toast('Backup saved'); } } catch (e) { $('stMsg').innerHTML = errMsg(e); }
  };
  $('stImp').onclick = async () => {
    if (!d || !d.importData) return;
    let j; try { const s = await d.importData(); if (!s) return; j = JSON.parse(s); } catch (e) { $('stMsg').textContent = 'That file isn\'t a backup.'; return; }
    if (!j || j.app !== 'hunt-dos-mininu' || !j.data || typeof j.data !== 'object') { $('stMsg').textContent = 'That file isn\'t a Hunt dos Mininu backup.'; return; }
    if (!confirm(`Replace everything in the app with the backup from ${new Date(j.t).toLocaleString('en-GB')}?`)) return;
    Object.keys(localStorage).filter(k => k.startsWith('hdm.')).forEach(k => localStorage.removeItem(k));
    Object.entries(j.data).forEach(([k, v]) => { if (k.startsWith('hdm.') && typeof v === 'string') localStorage.setItem(k, v); });
    location.reload();
  };
});

/* ---------- boosted creature & boss in the header (like tibia.com), click through ---------- */
function boostBar() {
  const e = $('boostBar'); if (!e) return;
  if ((!boosted || boosted.ss !== nextSS()) && !boostBusy && Date.now() - boostErrT > 6e4) loadBoosted();
  const c = boosted && boosted.c, b = boosted && boosted.b;
  if (!c && !b) { e.innerHTML = ''; return; }
  e.innerHTML = `${c ? `<button class="bb" id="bbC" title="Boosted creature: ${esc(c.name)}. Click for the best places to hunt it."><span class="bbi">${wikiSpr(c.name, c.image_url, 40)}</span><span class="bbt"><small>Boosted creature</small><b>${esc(c.name)}</b></span></button>` : ''}
    ${b ? `<button class="bb" id="bbB" title="Boosted boss: ${esc(b.name)}. Click to log a kill in Boss timers."><span class="bbi">${wikiSpr(b.name, b.image_url, 40)}</span><span class="bbt"><small>Boosted boss</small><b>${esc(b.name)}</b></span></button>` : ''}`;
  bossFix(e);
  wikiNeed([c && c.name, b && b.name], boostBar);
  if ($('bbC')) $('bbC').onclick = () => show('boosthunt');
  if ($('bbB')) $('bbB').onclick = () => { show('boss'); const i = $('bsB'); if (i) { i.value = b.name; i.dispatchEvent(new Event('input')); $('bsHits').innerHTML = ''; } };
}

/* ---------- Boosted hunt: where to hunt today's boosted creature (TibiaWiki hunting places) ---------- */
let bhData = store.get('bhData', {}), bhBusy = '', bhErr = '', bhPick = '';
const wikiClean = v => String(v || '').replace(/\{\{Mapper Coords[^}]*\}\}/gi, '').replace(/\[https?:\/\/\S+\s*([^\]]*)\]/g, '').replace(/https?:\/\/\S+/g, '').replace(/\(\s*(?:enter|here|or|and|\s)*\)/gi, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\{\{[^}]*\}\}|<[^>]+>|'''?/g, '').replace(/\s+/g, ' ').replace(/\s+([,.)])/g, '$1').replace(/[,\s]*\b(?:and|or)[\s.,]*$/i, '').trim();
function wikiBox(src) { const f = {}; String(src).replace(/^[ \t]*\|[ \t]*([a-z_0-9]+)[ \t]*=[ \t]*(.*)$/gm, (m, a, b) => { if (!(a in f)) f[a] = b.trim(); }); return f; }
async function bhLoad(name, force) {
  const c = bhData[name]; if (!force && c && Date.now() - c.t < 20 * 36e5) return c;
  if (bhBusy) return; bhBusy = name; bhErr = ''; rerun('boosthunt');
  try {
    const W = 'https://tibia.fandom.com/api.php?format=json&formatversion=2&action=query', places = [];
    let cont = '';
    for (let k = 0; k < 4; k++) { // every page linking to the creature, kept if it is in Category:Hunting Places
      const j = await getJ(`${W}&generator=backlinks&gbltitle=${encodeURIComponent(name)}&gblnamespace=0&gbllimit=500&prop=categories&cllimit=max&clcategories=Category:Hunting_Places${cont}`);
      ((j.query && j.query.pages) || []).forEach(p => { if (p.categories && p.categories.length) places.push(p.title); });
      if (!j.continue || !j.continue.gblcontinue) break; cont = '&gblcontinue=' + encodeURIComponent(j.continue.gblcontinue);
    }
    const pages = [];
    for (let i = 0; i < places.length && i < 50; i += 25) {
      const j = await getJ(`${W}&prop=revisions&rvprop=content|timestamp&rvslots=main&titles=${encodeURIComponent(places.slice(i, i + 25).join('|'))}`);
      (j.query.pages || []).forEach(p => { if (p.revisions) pages.push({ title: p.title, src: p.revisions[0].slots.main.content, ts: p.revisions[0].timestamp }); });
    }
    const cj = await getJ(`${W}&prop=revisions&rvprop=content&rvslots=main&redirects=1&titles=${encodeURIComponent(name)}`), cp = cj.query.pages[0], cf = wikiBox(cp.revisions ? cp.revisions[0].slots.main.content : '');
    const re = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const spots = pages.map(p => { const f = wikiBox(p.src), n = (p.src.match(re) || []).length;
      return { name: f.name ? wikiClean(f.name) : p.title, page: p.title, city: wikiClean(f.city), where: wikiClean(f.location).replace(/[.,\s]+$/, ''), voc: wikiClean(f.vocation),
        lk: +wikiClean(f.lvlknights) || 0, lp: +wikiClean(f.lvlpaladins) || 0, lm: +wikiClean(f.lvlmages) || 0, exp: +f.expstar || 0, loot: +f.lootstar || 0,
        best: ['bestloot', 'bestloot2', 'bestloot3'].map(k => wikiClean(f[k])).filter(Boolean), n, named: p.title.toLowerCase().includes(name.toLowerCase()), ts: Date.parse(p.ts) || 0 }; });
    bhData[name] = { t: Date.now(), spots, cr: { hp: wikiClean(cf.hp), exp: wikiClean(cf.exp), cls: wikiClean(cf.bestiaryclass), diff: wikiClean(cf.bestiarylevel), occ: wikiClean(cf.occurrence), charm: wikiClean(cf.charmpoints || ''), where: wikiClean(cf.location) } };
    Object.keys(bhData).forEach(k => { if (Date.now() - bhData[k].t > 7 * 864e5) delete bhData[k]; }); store.set('bhData', bhData);
  } catch (e) { bhErr = errMsg(e); }
  bhBusy = ''; rerun('boosthunt');
}
const ytUrl = q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
const wikiUrl = t => 'https://tibia.fandom.com/wiki/' + encodeURIComponent(t.replace(/ /g, '_'));
const stars = n => n > 0 ? `<span class="stars" title="${n} of 5">${'★'.repeat(n)}<i>${'★'.repeat(Math.max(0, 5 - n))}</i></span>` : '<span class="note">–</span>';
tool('boosthunt', 'Live', 'Boosted hunt', `
<p class="lead">Where to hunt today's boosted creature (more exp and loot, faster respawn until server save). Spots come from TibiaWiki's hunting places, ranked for your level and vocation, with your own Hunt history where you've been before.</p>
<div class="cols"><div><div class="card" id="bhTop"></div>
  <div class="card"><h2>You</h2><div class="g2">
  <div><label for="bhV">Vocation</label><select id="bhV" data-keep>${opts(VOCS, 'knight')}</select></div>
  <div><label for="bhL">Level</label><input id="bhL" type="number" min="1" value="300" data-keep></div></div>
  <div class="row" id="bhChars" style="margin-top:8px"></div></div></div>
<div class="card" id="bhOut"></div></div>`, () => {
  const c = boosted && boosted.c, name = bhPick || (c && c.name);
  if (!name) { $('bhTop').innerHTML = '<p class="note">Loading today\'s boosted creature…</p>'; $('bhOut').innerHTML = ''; if (!boostBusy) loadBoosted(); return; }
  const d = bhData[name]; if ((!d || Date.now() - d.t > 20 * 36e5) && !bhBusy && !bhErr) bhLoad(name);
  wikiNeed([name], () => rerun('boosthunt'));
  const cr = d && d.cr;
  $('bhTop').innerHTML = `<div class="tiph">${wikiSpr(name, c && c.name === name ? c.image_url : '', 64)}<div><b style="font-size:16px">${esc(name)}</b><br><small>${c && c.name === name ? 'Boosted until server save, ' + until(nextSS()) : 'Not boosted today'}</small></div></div>
    ${cr ? `<div class="figs">${fig('Hit points', esc(cr.hp || '?'))}${fig('Exp', esc(cr.exp || '?'), 'gold')}${cr.cls ? fig('Bestiary', esc(cr.cls)) : ''}${cr.diff ? fig('Difficulty', esc(cr.diff)) : ''}${cr.charm ? fig('Charm points', esc(cr.charm)) : ''}</div>` : ''}
    <div class="row"><button class="btn sm" id="bhRef">Refresh from TibiaWiki</button><a class="btn sm yt" href="${esc(ytUrl(`tibia ${name} hunt`))}" target="_blank" rel="noopener">▶ Videos of ${esc(name)}</a><a class="btn sm" href="${esc(wikiUrl(name))}" target="_blank" rel="noopener">Wiki</a></div>`;
  $('bhRef').onclick = () => { bhErr = ''; bhLoad(name, true); };
  const known = Object.values(chars).filter(x => x.level).slice(0, 8);
  $('bhChars').innerHTML = known.length ? '<small class="note" style="width:100%">Fill from a character:</small>' + known.map(x => `<button class="btn sm" data-bc="${esc(x.name)}">${esc(x.name)} (${x.level})</button>`).join('') : '';
  $('bhChars').querySelectorAll('[data-bc]').forEach(b => b.onclick = () => { const x = Object.values(chars).find(v => v.name === b.dataset.bc), v = /knight/i.test(x.voc) ? 'knight' : /paladin/i.test(x.voc) ? 'paladin' : /sorc/i.test(x.voc) ? 'sorcerer' : /druid/i.test(x.voc) ? 'druid' : /monk/i.test(x.voc) ? 'monk' : $('bhV').value;
    $('bhL').value = x.level; $('bhV').value = v; kept.bhL = String(x.level); kept.bhV = v; store.set('inputs', kept); run('boosthunt'); });
  if (bhBusy) { $('bhOut').innerHTML = `<h2>Hunting spots</h2><p class="note">Looking up ${esc(name)} on TibiaWiki…</p>`; return; }
  if (bhErr) { $('bhOut').innerHTML = `<h2>Hunting spots</h2><p class="err">Could not reach TibiaWiki: ${bhErr}</p>`; return; }
  if (!d) { $('bhOut').innerHTML = '<h2>Hunting spots</h2><p class="note">Loading…</p>'; return; }
  const L = Math.max(1, val('bhL')), V = $('bhV').value, rec = s => V === 'knight' || V === 'monk' ? s.lk || s.lp || s.lm : V === 'paladin' ? s.lp || s.lk || s.lm : s.lm || s.lp || s.lk;
  const hs = store.get('hunts', []), mine = s => { const k = s.name.toLowerCase(), m = hs.filter(h => h.spawn && (h.spawn.toLowerCase().includes(k) || k.includes(h.spawn.toLowerCase())) && h.hours > 0); if (!m.length) return null; const hrs = m.reduce((a, h) => a + h.hours, 0); return { n: m.length, ph: m.reduce((a, h) => a + h.profit, 0) / hrs, xh: m.filter(h => h.xp).reduce((a, h) => a + h.xp, 0) / Math.max(1e-9, m.filter(h => h.xp).reduce((a, h) => a + h.hours, 0)) }; };
  const rows = d.spots.map(s => { const r = rec(s), fit = !r ? 0 : L >= r ? (L > r * 3 ? -1 : 2) : L >= r * .85 ? 0 : -4, my = mine(s);
    return { s, r, fit, my, score: (s.named ? 10 : 0) + Math.min(s.n, 10) * .8 + (s.exp + s.loot) * .5 + fit * 1.5 + (my ? 2 : 0) }; }).sort((a, b) => b.score - a.score);
  $('bhOut').innerHTML = `<h2>Hunting spots for ${esc(name)} <small class="note">${rows.length} on TibiaWiki</small></h2>
    ${rows.length ? `<table><thead><tr><th>Spot</th><th class="n">Level</th><th>Exp</th><th>Loot</th><th>Your history</th></tr></thead><tbody>${rows.map((x, i) => `<tr${i ? '' : ' class="best"'}${x.fit < 0 && x.fit < -1 ? ' style="opacity:.55"' : ''}>
      <td><b>${esc(x.s.name)}</b>${x.s.city ? ` <small class="note">· ${esc(x.s.city)}</small>` : ''}${x.s.where ? `<br><small class="note">${esc(x.s.where.slice(0, 110))}</small>` : ''}${x.s.best.length ? `<br><small class="note">Best loot: ${esc(x.s.best.join(', '))}</small>` : ''}<div class="lnk"><a class="btn sm yt" href="${esc(ytUrl(`tibia ${x.s.name} hunt ${V}`))}" target="_blank" rel="noopener" title="YouTube videos of ${esc(x.s.name)} (opens your browser)">▶ Watch</a><a class="btn sm" href="${esc(wikiUrl(x.s.page))}" target="_blank" rel="noopener" title="TibiaWiki page: map, creatures, tips">Wiki</a></div></td>
      <td class="n">${x.r ? `<span class="${x.fit > 0 ? 'pos' : x.fit < -1 ? 'neg' : ''}">${x.r}+</span>` : '–'}${x.fit < -1 ? '<br><small class="neg">too high</small>' : x.fit === -1 ? '<br><small class="note">low for you</small>' : ''}</td>
      <td>${stars(x.s.exp)}</td><td>${stars(x.s.loot)}</td>
      <td>${x.my ? `<b class="${x.my.ph < 0 ? 'neg' : 'pos'}">${gp(x.my.ph)}/h</b><br><small class="note">${x.my.n} hunt${x.my.n > 1 ? 's' : ''}${x.my.xh > 0 ? ` · ${gp(x.my.xh)} exp/h` : ''}</small>` : '<small class="note">–</small>'}</td></tr>`).join('')}</tbody></table>` : '<p class="note">TibiaWiki lists no hunting place for it. Check its creature page for where it spawns.</p>'}
    ${cr && cr.where ? `<h4>Where it lives (TibiaWiki)</h4><p class="note">${esc(cr.where.slice(0, 600))}</p>` : ''}
    <p class="note">Ranked by how much the spot is about ${esc(name)} (spots named after it first), its exp and loot rating, and whether your level fits the recommendation for ${esc(V)}s. Ratings are TibiaWiki's (1–5 stars); pages last edited ${d.spots.length ? ukT(Math.max(...d.spots.map(s => s.ts)), { day: '2-digit', month: 'short', year: 'numeric' }) : '–'} at the newest. Fetched ${ukT(d.t)}.</p>`;
}, () => {});

/* background: hourly market refresh while any price alert is set */
setInterval(() => {
  if (!Object.keys(mkAl).length || mkBusy) return;
  const c = mkVals[mkW]; if (!c || Date.now() - c.t > 36e5) { const miss = Object.keys(mkAl).map(Number).filter(id => !mkWatch.includes(id)); if (miss.length) { mkWatch.push(...miss); store.set('mkWatch', mkWatch); } mkRefresh(); }
}, 5 * 6e4);


/* background: alerts and live countdowns */
setInterval(() => {
  checkBosses(); checkRems();
  if (fr.length && Date.now() - frLast > 3 * 6e4) pollFriends();
  ['daily', 'boss', 'timers'].forEach(id => { if (onNow(id)) run(id); });
}, 20000);
setTimeout(() => { checkBosses(); checkRems(); if (fr.length) pollFriends(); }, 3000);


/* ================= SHELL ================= */
const built = {};
function run(id) { const t = T.find(x => x.id === id); try { t.run(); } catch (e) { console.error(e); } }
function show(id) {
  const t = T.find(x => x.id === id) || T[0];
  if (!built[t.id]) {
    const v = document.createElement('section'); v.className = 'view'; v.id = 'v-' + t.id; v.innerHTML = t.html; $('views').appendChild(v); built[t.id] = v;
    if (t.extra) t.extra(); keep(v, () => run(t.id)); run(t.id);
  }
  Object.entries(built).forEach(([k, v]) => v.hidden = k !== t.id);
  $('title').innerHTML = ico(t.id, 'ico big-ico') + esc(t.name);
  $('nav').querySelectorAll('button').forEach(b => b.setAttribute('aria-current', b.dataset.t === t.id));
  $('side').classList.remove('open'); store.set('tool', t.id);
}
$('nav').innerHTML = ['Party', 'Live', 'Trackers', 'Planners', 'Calculators', 'App'].map(g => `<h3>${g}</h3>` + T.filter(t => t.group === g).map(t => `<button data-t="${t.id}"><span class="nm">${ico(t.id)}${t.name}</span>${t.html.includes('class="soon"') ? '<small>soon</small>' : ''}</button>`).join('')).join('');
$('nav').querySelectorAll('button').forEach(b => b.onclick = () => show(b.dataset.t));
$('menuBtn').onclick = () => $('side').classList.toggle('open');
const pin = $('pinBtn');
if (window.desk) { window.desk.getPin().then(p => pin.setAttribute('aria-pressed', p)); pin.onclick = async () => { const p = await window.desk.togglePin(); pin.setAttribute('aria-pressed', p); toast(p ? 'Staying on top of Tibia' : 'Normal window'); }; }
else pin.hidden = true;
setInterval(() => { if (built.stamina && !built.stamina.hidden) run('stamina'); }, 60000);
show(store.get('tool', 'split'));
boostBar(); setInterval(() => { if (!boosted || boosted.ss !== nextSS()) loadBoosted(); }, 5 * 6e4);
}
