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
  if (!party) bestiAdd(p.t, parseKills(t)); // bestiary kill counts
  const msg = `${party ? 'Party' : 'Solo'} hunt ${old ? 'updated' : 'saved'}: ${gp(p.profit / p.hours)}/h${party ? ', split ready' : ''}`;
  if (document.hidden) notify('Analyser imported', msg); else toast(msg);
}
if (window.desk && window.desk.onClip) window.desk.onClip(clipGot);
