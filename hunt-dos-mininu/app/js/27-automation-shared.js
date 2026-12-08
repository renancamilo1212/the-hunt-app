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
