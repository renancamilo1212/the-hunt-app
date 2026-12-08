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
