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
