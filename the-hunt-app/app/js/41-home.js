/* ---------- Home: your day at a glance ---------- */
const dayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return +d; };
tool('home', 'Home', 'Home', `
<div class="hwrap"><div class="home">
  <div class="card hme" id="hoMe"></div>
  <div class="card" id="hoBoost"></div>
  <div class="card" id="hoBoss"></div>
  <div class="card" id="hoToday"></div>
  <div class="card" id="hoAlerts"></div>
  <div class="card" id="hoGo"></div>
</div>
<a class="hcat card" href="https://buymeacoffee.com/firebass" target="_blank" rel="noopener" title="Buy me a coffee (opens your browser)"><b>Help me feed my cat!</b><img src="img/cat.jpg" alt="A black and white cat. Buy me a coffee"><span>Buy me a coffee</span></a></div>`, () => {
  const now = Date.now(), mine = n => me && n && n.toLowerCase() === me.name.toLowerCase();
  /* you */
  let lv7 = 0, lvLast = 0;
  if (me && lvShots) { const ups = lvShots.filter(s => s.type === 'LevelUp' && mine(s.char)); lv7 = ups.filter(s => now - s.t < 7 * 864e5).length; lvLast = ups.reduce((a, s) => Math.max(a, s.t), 0); }
  else if (me && window.desk && window.desk.shotList && !lvBusy && lvShots === null) lvLoad().then(() => rerun('home'));
  $('hoMe').innerHTML = me && me.name ? `<div class="tiph"><div><small class="note">Playing</small><b class="hname">${esc(me.name)}</b><small>${me.level ? 'Level ' + me.level : 'Level unknown'} ${esc((VOCS.find(v => v[0] === me.voc) || [, ''])[1])}${me.world ? ' · ' + esc(me.world) : ''}</small></div></div>
    <div class="figs">${fig('Levels this week', lv7 ? '+' + lv7 : '0', lv7 ? 'pos' : '')}${fig('Last level-up', lvLast ? agoS(lvLast) : '–')}${me.level ? fig('Exp to next', gp(expAt(me.level + 1) - expAt(me.level))) : ''}</div>
    <div class="row"><button class="btn sm" id="hoSw">Switch character</button><button class="btn sm" data-go="levels">Level history</button><button class="btn sm" data-go="mygear">Suggested gear</button></div>`
    : `<h2>Welcome</h2><p class="note">Tell the app who you play and every tool fills itself in.</p><div class="row"><button class="btn pri" id="hoSet">Set up</button></div>`;
  if ($('hoSw')) $('hoSw').onclick = ev => { ev.stopPropagation(); mePop(); };
  if ($('hoSet')) $('hoSet').onclick = setupWizard;
  /* boosted */
  const c = boosted && boosted.c, b = boosted && boosted.b;
  $('hoBoost').innerHTML = `<h2>Today</h2><div class="figs">${boostFig('Boosted creature', c)}${boostFig('Boosted boss', b)}</div>
    <p class="note">Server save ${until(nextSS())} (${ukT(nextSS(), { hour: '2-digit', minute: '2-digit' })} UK) · Rashid: ${rashid(now)}</p>
    <div class="row">${c ? `<button class="btn sm pri" data-go="boosthunt">Where to hunt ${esc(c.name)}</button>` : ''}<button class="btn sm" data-go="daily">Daily board</button></div>`;
  bossFix($('hoBoost'));
  /* boss timers: yours first, soonest first */
  const bs = bosses.slice().sort((x, y) => (mine(y.char) - mine(x.char)) || bReady(x) - bReady(y)).slice(0, 6);
  $('hoBoss').innerHTML = `<h2>Boss timers</h2>${bs.length ? `<table><tbody>${bs.map(x => { const r = bReady(x) <= now; return `<tr${bossAttr(x.boss)}><td style="width:36px">${bossSpr(x.boss, 32)}</td><td>${bossName(x.boss)}<br><small class="note">${esc(x.char || '')}</small></td><td class="n ${r ? 'pos' : ''}">${r ? 'Ready' : until(bReady(x))}</td></tr>`; }).join('')}</tbody></table>` : '<p class="note">No kills logged yet. Boss Kill screenshots log them by themselves.</p>'}
    <div class="row"><button class="btn sm" data-go="boss">All timers</button></div>`;
  bossFix($('hoBoss'));
  /* today: hunts + reminders */
  const hs = hunts.filter(h => h.t >= dayStart()), prof = hs.reduce((a, h) => a + (h.profit || 0), 0), hrs = hs.reduce((a, h) => a + (h.hours || 0), 0);
  const rs = rems.filter(r => !r.notified && r.due - now < 12 * 36e5).sort((x, y) => x.due - y.due).slice(0, 4);
  $('hoToday').innerHTML = `<h2>Today's hunts</h2>${hs.length ? `<div class="figs">${fig('Hunts', hs.length)}${fig('Hours', hrs.toFixed(1))}${fig('Profit', gp(prof), prof >= 0 ? 'pos' : 'neg')}</div>
    <table><tbody>${hs.slice(0, 4).map(h => `<tr><td>${esc(h.spawn || 'Hunt')}</td><td class="n ${h.profit >= 0 ? 'pos' : 'neg'}">${gp(h.profit)}</td></tr>`).join('')}</tbody></table>` : '<p class="note">Nothing yet. Copy an analyser in Tibia and it lands here.</p>'}
    ${rs.length ? `<h4>Coming up</h4><table><tbody>${rs.map(r => `<tr><td>${esc(r.label)}${r.char ? ` <small class="note">${esc(r.char)}</small>` : ''}</td><td class="n">${until(r.due)}</td></tr>`).join('')}</tbody></table>` : ''}
    <div class="row"><button class="btn sm" data-go="hunts">Hunt history</button><button class="btn sm" data-go="timers">Reminders</button></div>`;
  /* price alerts that fired */
  const fired = Object.entries(mkAl).filter(([, a]) => a.fLo || a.fHi).map(([id, a]) => ({ id: +id, a, n: mkNow(+id), it: mkItem(+id) }));
  const set = Object.keys(mkAl).length;
  $('hoAlerts').innerHTML = `<h2>Price alerts</h2>${fired.length ? `<table><tbody>${fired.map(f => `<tr><td>${f.it ? esc(mkCap(f.it.name)) : '#' + f.id}</td><td class="n ${f.a.fLo ? 'gold' : 'pos'}">${f.a.fLo ? 'Buy ' + gp(f.n && f.n.so) : 'Sell ' + gp(f.n && f.n.bo)}</td></tr>`).join('')}</tbody></table>`
    : `<p class="note">${set ? `${set} alert${set > 1 ? 's' : ''} set, none hit right now.` : 'No alerts set. Add one from Market prices (the bell on any item).'}</p>`}
    <div class="row"><button class="btn sm" data-go="market">Market prices</button></div>`;
  /* quick actions */
  $('hoGo').innerHTML = `<h2>Quick</h2><div class="qgo">
    <button class="btn" data-go="split">${ico('split')} Split loot</button><button class="btn" data-go="market">${ico('market')} Read a Market screenshot</button>
    <button class="btn" data-go="boss">${ico('boss')} Log a boss kill</button><button class="btn" data-go="prep">${ico('prep')} Hunt prep</button><button class="btn" data-go="bestiary">${ico('bestiary')} Bestiary</button><button class="btn" id="hoPal">Search everything <kbd>Ctrl K</kbd></button>
    <button class="btn" id="hoMini">▣ Compact overlay</button></div>`;
  $('v-home').querySelectorAll('[data-go]').forEach(x => x.onclick = () => show(x.dataset.go));
  $('hoPal').onclick = () => palette(); $('hoMini').onclick = () => setMini(true);
});
