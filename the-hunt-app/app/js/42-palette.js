/* ---------- Ctrl+K: jump to any tool, boss, item, character or action ---------- */
function palette() {
  if ($('pal')) { $('palQ').focus(); return; }
  const m = document.createElement('div'); m.id = 'pal'; m.className = 'modal top'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Search');
  m.innerHTML = `<div class="mbox pbox"><input id="palQ" placeholder="Tools, bosses, items, characters, actions…" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="palL"><div id="palL" role="listbox"></div><p class="note pfoot">↑↓ to move · Enter to open · Esc to close</p></div>`;
  document.body.appendChild(m);
  if (!prepNames) prepNamesLoad().then(() => { if ($('pal')) draw(); }).catch(() => {});
  if (!mkItems) loadItems().then(() => { if ($('pal')) draw(); }).catch(() => {});
  const close = () => m.remove();
  const acts = () => [
    { k: 'Action', t: 'Compact overlay', go: () => setMini(true) },
    { k: 'Action', t: 'Switch character', go: () => setTimeout(mePop) },
    { k: 'Action', t: 'Run setup again', go: setupWizard },
    { k: 'Action', t: 'Keep on top of Tibia (toggle)', go: () => $('pinBtn').click() },
    { k: 'Action', t: 'Open error log', go: () => window.desk && window.desk.logOpen && window.desk.logOpen() },
    { k: 'Action', t: 'Refresh boosted creature', go: () => loadBoosted(true) },
  ];
  const all = () => [
    ...T.map(t => ({ k: 'Tool', t: t.name, ic: ico(t.id), go: () => show(t.id) })),
    ...acts(),
    ...knownChars().map(c => ({ k: 'Character', t: c.name, s: c.level ? 'Level ' + c.level : '', go: () => { meSet(meFrom(c)); toast(`Now playing ${c.name}`); } })),
    ...bossNames().map(n => ({ k: 'Boss', t: n, go: () => { const x = bossGet(n); if (x) return bossOpen(x.name); show('boss'); const i = $('bsB'); if (i) { i.value = n; i.dispatchEvent(new Event('input')); $('bsHits').innerHTML = ''; } } })),
    ...(prepNames ? prepNames.sp.map(n => ({ k: 'Spot', t: n, s: 'hunt prep', go: () => prepSpot(n) })) : []),
    ...(prepNames ? prepNames.cr.map(n => ({ k: 'Creature', t: n, s: 'hunt prep', go: () => prepCreature(n) })) : []),
    ...lootAll.map(c => ({ k: 'Drops', t: c.name, s: 'loot and chances', go: () => c.bcls ? bossOpen(c.name) : lootOpen(c.name) })),
    ...(mkItems || []).map(it => ({ k: 'Item', t: mkCap(it.name), go: () => { show('market'); const q = $('mkQ'); if (q) { q.value = it.name; q.dispatchEvent(new Event('input')); q.focus(); } } })),
  ];
  const score = (q, t) => { // prefix > word start > substring > fuzzy subsequence
    const l = t.toLowerCase(); if (!q) return 1;
    if (l.startsWith(q)) return 100 - l.length * .01; if (l.includes(' ' + q)) return 80 - l.length * .01; if (l.includes(q)) return 60 - l.length * .01;
    let i = 0; for (const ch of l) if (ch === q[i]) i++; return i === q.length ? 30 - l.length * .01 : 0;
  };
  const KW = { Tool: 5, Action: 4, Character: 3, Spot: 2.5, Boss: 2, Creature: 1.5, Drops: 1.2, Item: 1 };
  let hits = [], sel = 0;
  const draw = () => {
    const q = $('palQ').value.trim().toLowerCase();
    hits = all().map(h => ({ ...h, sc: score(q, h.t) + (q ? KW[h.k] * .3 : KW[h.k]) })).filter(h => h.sc > 0).sort((a, b) => b.sc - a.sc || KW[b.k] - KW[a.k]).slice(0, q ? 40 : 30);
    if (!q) hits = hits.filter(h => h.k === 'Tool' || h.k === 'Action');
    sel = Math.min(sel, Math.max(0, hits.length - 1));
    $('palL').innerHTML = hits.length ? hits.map((h, i) => `<button class="pi${i === sel ? ' on' : ''}" role="option" aria-selected="${i === sel}" data-i="${i}">${h.ic || '<span class="ico"></span>'}<span class="pt">${esc(h.t)}${h.s ? ` <small>${esc(h.s)}</small>` : ''}</span><small class="pk">${h.k}</small></button>`).join('') : '<p class="note" style="padding:10px">Nothing matches.</p>';
    $('palL').querySelectorAll('[data-i]').forEach(b => { b.onclick = () => pick(+b.dataset.i); b.onmousemove = () => { if (sel !== +b.dataset.i) { sel = +b.dataset.i; mark(); } }; });
  };
  const mark = () => $('palL').querySelectorAll('.pi').forEach((b, i) => { b.classList.toggle('on', i === sel); b.setAttribute('aria-selected', i === sel); if (i === sel) b.scrollIntoView({ block: 'nearest' }); });
  const pick = i => { const h = hits[i]; if (!h) return; close(); h.go(); };
  $('palQ').oninput = () => { sel = 0; draw(); };
  $('palQ').onkeydown = ev => {
    if (ev.key === 'ArrowDown') { sel = Math.min(hits.length - 1, sel + 1); mark(); ev.preventDefault(); }
    else if (ev.key === 'ArrowUp') { sel = Math.max(0, sel - 1); mark(); ev.preventDefault(); }
    else if (ev.key === 'Enter') { pick(sel); ev.preventDefault(); }
  };
  m.addEventListener('keydown', ev => { if (ev.key === 'Escape') close(); });
  m.addEventListener('mousedown', ev => { if (ev.target === m) close(); });
  draw(); $('palQ').focus();
}
document.addEventListener('keydown', ev => {
  if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && !ev.altKey && ev.key.toLowerCase() === 'k') { ev.preventDefault(); if ($('pal')) $('pal').remove(); else palette(); }
});
if ($('srchBtn')) $('srchBtn').onclick = () => palette(); // the magnifier in the top bar
