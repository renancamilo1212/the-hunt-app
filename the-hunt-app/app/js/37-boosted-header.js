/* ---------- boosted creature & boss in the header (like tibia.com), click through ---------- */
function boostBar() {
  const e = $('boostBar'); if (!e) return;
  if ((!boosted || boosted.ss !== nextSS()) && !boostBusy && Date.now() - boostErrT > 6e4) loadBoosted();
  const c = boosted && boosted.c, b = boosted && boosted.b;
  if (!c && !b) { e.innerHTML = ''; return; }
  e.innerHTML = `${c ? `<button class="bb" id="bbC" title="Boosted creature: ${esc(c.name)}. Click for the best places to hunt it."><span class="bbi">${wikiSpr(c.name, c.image_url, 40)}</span><span class="bbt"><small>Boosted creature</small><b>${esc(c.name)}</b></span></button>` : ''}
    ${b ? `<button class="bb" id="bbB" title="Boosted boss: ${esc(b.name)}. Click to see it in the Bosstiary."><span class="bbi">${wikiSpr(b.name, b.image_url, 40)}</span><span class="bbt"><small>Boosted boss</small><b>${esc(b.name)}</b></span></button>` : ''}`;
  bossFix(e); if (window.trayPush) trayPush();
  wikiNeed([c && c.name, b && b.name], boostBar);
  if ($('bbC')) $('bbC').onclick = () => show('boosthunt');
  if ($('bbB')) $('bbB').onclick = () => { const x = bossGet(b.name); if (x) return bossOpen(x.name); show('boss'); const i = $('bsB'); if (i) { i.value = b.name; i.dispatchEvent(new Event('input')); $('bsHits').innerHTML = ''; } };
}
