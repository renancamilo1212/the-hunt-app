/* ---------- Daily board ---------- */
let boosted = store.get('boosted', null), boostBusy = false, boostErr = '', boostErrT = 0;
async function loadBoosted(force) {
  if (boostBusy || (!force && boosted && boosted.ss === nextSS() && Date.now() - boosted.t < 6 * 36e5)) return;
  boostBusy = true; boostErr = '';
  try {
    const [c, b] = await Promise.all([getJ(TD + 'creatures'), getJ(TD + 'boostablebosses')]);
    boosted = { ss: nextSS(), t: Date.now(), c: c.creatures.boosted, b: b.boostable_bosses.boosted }; store.set('boosted', boosted);
  } catch (e) { boostErr = errMsg(e); boostErrT = Date.now(); }
  boostBusy = false; rerun('daily'); rerun('boosthunt'); rerun('home'); boostBar();
}
const boostFig = (l, x) => `<div class="fig boost"${x && x.name && /boss/i.test(l) ? bossAttr(x.name) : ''}><small>${l}</small>${x && x.name ? `${wikiSpr(x.name, x.image_url, 64)}<div class="big">${/boss/i.test(l) ? bossName(x.name) : esc(x.name)}</div>` : '<div class="big">…</div>'}</div>`;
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
  $('dyNext').innerHTML = `<h2>Coming up</h2>${items.length ? `<table><tbody>${items.map(i => `<tr${i.t <= now ? ' class="best"' : ''}${i.go === 'boss' ? bossAttr(i.what) : ''}><td>${i.go === 'boss' ? bossName(i.what) : esc(i.what)}${i.who ? `<br><small class="note">${esc(i.who)}</small>` : ''}</td><td class="n">${i.t <= now ? '<b class="pos">Ready</b>' : until(i.t)}</td></tr>`).join('')}</tbody></table>` : '<p class="note">No boss timers or reminders yet.</p>'}
    <div class="row" style="margin-top:10px"><button class="btn sm" data-go="boss">Boss timers</button><button class="btn sm" data-go="timers">Reminders</button></div>`;
  $('dyNext').querySelectorAll('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go));
});
