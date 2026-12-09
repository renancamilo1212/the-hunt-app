/* ================= SHELL ================= */
const built = {};
function run(id) { const t = T.find(x => x.id === id); try { t.run(); } catch (e) { console.error(e); logE('tool:' + id, e && e.stack || e); } }
function show(id) {
  const t = T.find(x => x.id === id) || T[0];
  if (!built[t.id]) {
    const v = document.createElement('section'); v.className = 'view'; v.id = 'v-' + t.id; v.innerHTML = t.html; $('views').appendChild(v); built[t.id] = v;
    if (t.extra) t.extra(); keep(v, () => run(t.id)); run(t.id);
  }
  Object.entries(built).forEach(([k, v]) => v.hidden = k !== t.id);
  $('title').innerHTML = ico(t.id, 'ico big-ico') + esc(t.name);
  $('nav').querySelectorAll('button').forEach(b => b.setAttribute('aria-current', b.dataset.t === t.id));
  menuOpen(false); store.set('tool', t.id);
}
$('nav').innerHTML = ['Home', 'Party', 'Live', 'Trackers', 'Planners', 'Calculators', 'App'].map(g => `<h3>${g}</h3>` + T.filter(t => t.group === g).map(t => `<button data-t="${t.id}"><span class="nm">${ico(t.id)}${t.name}</span>${t.html.includes('class="soon"') ? '<small>soon</small>' : ''}</button>`).join('')).join('');
$('nav').querySelectorAll('button').forEach(b => b.onclick = () => show(b.dataset.t));
/* phone menu: a dimmed backdrop, Esc and Android's back button close it (it covers the ☰ button) */
function menuOpen(on) {
  const sd = $('side'); if (sd.classList.contains('open') === on) return;
  sd.classList.toggle('open', on); document.body.classList.toggle('menu-open', on);
  if (on) history.pushState({ menu: 1 }, ''); else if (history.state && history.state.menu) history.back();
}
const scrim = document.createElement('div'); scrim.id = 'scrim'; scrim.onclick = () => menuOpen(false); document.body.appendChild(scrim);
addEventListener('popstate', () => { if ($('side').classList.contains('open')) { $('side').classList.remove('open'); document.body.classList.remove('menu-open'); } });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('side').classList.contains('open')) menuOpen(false); });
$('menuBtn').onclick = () => menuOpen(!$('side').classList.contains('open'));
const pin = $('pinBtn');
if (window.desk) { window.desk.getPin().then(p => pin.setAttribute('aria-pressed', p)); pin.onclick = async () => { const p = await window.desk.togglePin(); pin.setAttribute('aria-pressed', p); toast(p ? 'Staying on top of Tibia' : 'Normal window'); }; }
else pin.hidden = true;
setInterval(() => { if (built.stamina && !built.stamina.hidden) run('stamina'); }, 60000);
show(store.get('tool', 'home'));
meBar(); meRefresh(); healthDot(); $('health').onclick = healthPop;
if (!store.get('setup') && !me) setTimeout(setupWizard, 400); else store.set('setup', 1);
boostBar(); trayPush(); setInterval(() => { if (!boosted || boosted.ss !== nextSS()) loadBoosted(); }, 5 * 6e4);
