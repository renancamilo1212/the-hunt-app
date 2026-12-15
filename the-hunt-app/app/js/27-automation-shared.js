/* ================= ROUND 3: automations, levels, proficiency, damage ================= */
/* any TibiaWiki sprite by page name (animated gif), with a still image as fallback; shares the boss sprite cache */
function wikiSpr(name, fb, sz = 48) {
  const wk = bWiki[name] ? `https://static.wikia.nocookie.net/tibia/images/${bWiki[name]}/revision/latest?path-prefix=en` : '', a = wk || fb, b = wk ? fb : '';
  return a ? `<img class="spr boss" src="${esc(a)}"${b ? ` data-fb="${esc(b)}"` : ''} width="${sz}" height="${sz}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="spr boss" style="width:${sz}px;height:${sz}px"></span>`;
}
/* MD5 (for TibiaWiki image paths when there's no desktop backend, i.e. the Android app) */
function md5(str) {
  const b = new TextEncoder().encode(str), n = ((b.length + 8 >> 6) + 1) * 16, w = new Array(n).fill(0);
  b.forEach((c, i) => w[i >> 2] |= c << (i % 4 * 8)); w[b.length >> 2] |= 0x80 << (b.length % 4 * 8); w[n - 2] = b.length * 8;
  const K = [...Array(64)].map((_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) | 0), R = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  let [a0, b0, c0, d0] = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476];
  for (let o = 0; o < n; o += 16) {
    let [a, bb, c, d] = [a0, b0, c0, d0];
    for (let i = 0; i < 64; i++) {
      const r = i >> 4; let f, g;
      if (r === 0) { f = (bb & c) | (~bb & d); g = i; } else if (r === 1) { f = (d & bb) | (~d & c); g = (5 * i + 1) % 16; } else if (r === 2) { f = bb ^ c ^ d; g = (3 * i + 5) % 16; } else { f = c ^ (bb | ~d); g = 7 * i % 16; }
      const t = d; d = c; c = bb; const x = (a + f + K[i] + w[o + g]) | 0, s = R[r * 4 + i % 4]; bb = (bb + ((x << s) | (x >>> (32 - s)))) | 0; a = t;
    }
    a0 = (a0 + a) | 0; b0 = (b0 + bb) | 0; c0 = (c0 + c) | 0; d0 = (d0 + d) | 0;
  }
  return [a0, b0, c0, d0].map(v => [0, 8, 16, 24].map(s => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
}
const wikiFile = f => { f = f.replace(/ /g, '_'); const h = md5(f); return `${h[0]}/${h.slice(0, 2)}/${encodeURIComponent(f)}`; };
const wikiPath = n => n ? wikiFile(n + '.gif') : '';
/* names whose sprite is a redirect to another file on TibiaWiki (from tools/build-loot.js) */
const sprAlias = n => ((window.LOOT && window.LOOT.spr) || {})[n];
function wikiNeed(names, then) {
  let need = [...new Set(names.filter(n => n && !(n in bWiki)))]; if (!need.length) return;
  need = need.filter(n => { const a = sprAlias(n); if (a) bWiki[n] = wikiFile(a); return !a; });
  if (!need.length) { if (then) setTimeout(then); return; }
  if (!window.desk || !window.desk.wikiPaths) { need.forEach(n => bWiki[n] = wikiPath(n)); if (then) setTimeout(then); return; }
  need.forEach(n => bWiki[n] = '');
  window.desk.wikiPaths(need).then(o => { Object.assign(bWiki, o); then && then(); }).catch(() => {});
}

/* characters: level and world from TibiaData, cached 6 h */
let chars = store.get('chars', {});
const charP = {};
function charInfo(name, force) {
  const k = String(name).toLowerCase(), c = chars[k];
  if (c && !force && Date.now() - c.t < 6 * 36e5) return Promise.resolve(c);
  return charP[k] || (charP[k] = getJ(TD + 'character/' + tdName(name)).catch(e => { if (td404(e)) return null; throw e; }).then(j => {
    const ch = j && j.character && j.character.character; if (!ch || !ch.name) return null;
    chars[k] = { t: Date.now(), name: ch.name, level: ch.level, world: ch.world, voc: ch.vocation }; store.set('chars', chars); return chars[k];
  }).finally(() => { delete charP[k]; }));
}
const shotChar = f => (String(f).match(/^\d{4}-\d{2}-\d{2}_\d+_(.+)_[A-Za-z]+\.png$/i) || [])[1] || '';
