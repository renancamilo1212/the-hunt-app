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
  saveBosses(); notify(`${boss} kill logged`, `${char || 'Your character'}: ready again ${ukT((r.t || Date.now()) + cd * 36e5)}.`, { icon: wikiImg(bWiki[bKey(boss)]), tool: 'boss' });
});
