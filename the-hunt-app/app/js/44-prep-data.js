/* ---------- Hunt prep data: creatures, hunting spots and protection gear from TibiaWiki (cached) ---------- */
const CR_V = 3; // creature cache version: bump to re-read bosses
const WAPI = 'https://tibia.fandom.com/api.php?format=json&formatversion=2&action=query';
const EL = ['physical', 'fire', 'earth', 'energy', 'ice', 'holy', 'death', 'lifedrain', 'manadrain', 'drown'];
const ELN = { physical: 'Physical', fire: 'Fire', earth: 'Earth', energy: 'Energy', ice: 'Ice', holy: 'Holy', death: 'Death', lifedrain: 'Life drain', manadrain: 'Mana drain', drown: 'Drown' };
const ELC = { physical: '#b9b9b9', fire: '#ff7a2f', earth: '#62c34a', energy: '#b77bff', ice: '#69c8ff', holy: '#ffe27a', death: '#8f6b8f', lifedrain: '#e0483e', manadrain: '#4f74ff', drown: '#4fb7b0' };
/* the client's own 9×9 element icons (as TibiaWiki's Damage Types page shows them) */
const ELI = { physical: 'Physical Damage Icon', fire: 'Fire Damage Icon', earth: 'Poisoned Icon', energy: 'Electrified Icon', ice: 'Freezing Icon', holy: 'Holy Damage Icon', death: 'Cursed Icon', lifedrain: 'Life Drain Icon', manadrain: 'Mana Drain Icon', drown: 'Drowning Icon' };
function elIco(e, cls = 'eli') {
  const p = typeof bWiki !== 'undefined' && bWiki[ELI[e]];
  if (!p && typeof wikiNeed === 'function') wikiNeed(Object.values(ELI), () => { rerun('prep'); rerun('bosstiary'); if (window.miniDraw) miniDraw(); });
  return p ? `<img class="${cls}" src="${esc(wikiImg(p))}" alt="" width="18" height="18">` : `<i class="${cls} sq" style="background:${ELC[e]}"></i>`;
}
const ATK = ['physical', 'fire', 'earth', 'energy', 'ice', 'holy', 'death'];
const PROT = { fire: 'Dragon Hide', earth: 'Snake Skin', death: 'Lich Shroud', ice: 'Quara Scale', energy: 'Cloud Fabric', holy: 'Demon Presence' };
const DMGIMB = { fire: 'Scorch', earth: 'Venom', ice: 'Frost', energy: 'Electrify', death: 'Reap' };
const ECHARM = { physical: 'Wound', fire: 'Enflame', earth: 'Poison', ice: 'Freeze', energy: 'Zap', death: 'Curse', holy: 'Divine Wrath' };
/* Bestiary: kills to unlock stage 1 / 2 / complete, and charm points, per difficulty (TibiaWiki "Bestiary Table") */
const BESTI = { Harmless: [5, 10, 25, 1], Trivial: [10, 100, 250, 5], Easy: [25, 250, 500, 15], Medium: [50, 500, 1000, 25], Hard: [100, 1000, 2500, 50], Challenging: [200, 2000, 5000, 100] };
const BESTI_RARE = { Harmless: 5, Trivial: 10, Easy: 30, Medium: 50, Hard: 100, Challenging: 200 }; // very rare creatures: 2 / 3 / 5 kills
const bestiNeed = c => { const d = c && BESTI[c.diff]; if (!d) return null; return /very rare/i.test(c.occ || '') ? [2, 3, 5, BESTI_RARE[c.diff]] : d; };

/* a whole infobox field, even across lines and nested templates (wikiBox only keeps the first line) */
function wikiField(src, k) {
  const m = new RegExp('^[ \\t]*\\|[ \\t]*' + k + '[ \\t]*=', 'm').exec(src = String(src || '')); if (!m) return '';
  let i = m.index + m[0].length, d = 0;
  for (; i < src.length; i++) {
    const two = src.substr(i, 2);
    if (two === '{{' || two === '[[') { d++; i++; } else if (two === '}}' || two === ']]') { if (!d) break; d--; i++; } else if (!d && src[i] === '\n' && /^\n[ \t]*\|/.test(src.substr(i, 40))) break;
  }
  return src.slice(m.index + m[0].length, i).trim();
}
/* wiki markup → plain text, keeping paragraph and list breaks (escape it before showing) */
function wikiText(v) {
  let s = String(v || '').replace(/<ref[^>]*\/>|<ref[^>]*>[\s\S]*?<\/ref>|<gallery[\s\S]*?<\/gallery>|<!--[\s\S]*?-->/gi, '').replace(/\[\[(?:File|Image):(?:[^\[\]]|\[\[[^\]]*\]\])*\]\]/gi, '').replace(/^\{\|[\s\S]*?^\|\}/gm, '').replace(/^(=+)\s*(.*?)\s*\1\s*$/gm, '$2:').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
  for (let k = 0; k < 4; k++) s = s.replace(/\{\{([^{}]*)\}\}/g, (m, b) => { const a = b.split('|'), n = a.shift().trim().toLowerCase(), v = a.map(x => x.trim()).filter(x => x && !/^[a-z_ ]+=/i.test(x));
    return /^(spoiler section|spoiler|ilink|link|itemlink|loot item)$/.test(n) ? v.join(', ') : /^(mapper coords|clear|sound list|stub|translate|cite)/.test(n) ? '' : v.join(' '); });
  return s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\[https?:\/\/\S+\s*([^\]]*)\]/g, '$1').replace(/'''?/g, '').replace(/&nbsp;/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
/* the top-level {{templates}} in a piece of wikitext, each as [name, ...args] (args split only at their own level) */
function wikiTpls(src) {
  const out = []; src = String(src || '');
  for (let i = 0; i < src.length; i++) {
    if (src.substr(i, 2) !== '{{') continue;
    let d = 0, j = i, parts = [], cur = '';
    for (; j < src.length; j++) {
      const two = src.substr(j, 2);
      if (two === '{{' || two === '[[') { if (d) cur += two; d++; j++; continue; }
      if (two === '}}' || two === ']]') { d--; if (!d) break; cur += two; j++; continue; }
      if (src[j] === '|' && d === 1) { parts.push(cur); cur = ''; } else cur += src[j];
    }
    parts.push(cur); out.push(parts); i = j + 1;
  }
  return out;
}
/* boss page → what the Bosstiary shows beside the numbers */
function bossInfoParse(src) {
  const t = k => wikiText(wikiField(src, k)).replace(/^(\?|--|none|unknown)$/i, ''), ab = [];
  for (const [kind, ...args] of wikiTpls(wikiField(src, 'abilities')).flatMap(t => /^ability list$/i.test(t[0].trim()) ? t.slice(1).flatMap(wikiTpls) : [t])) {
    const named = {}, pos = []; args.forEach(x => { const m = /^\s*([a-z_]+)\s*=([\s\S]*)$/i.exec(x); if (m) named[m[1].toLowerCase()] = m[2].trim(); else pos.push(x.trim()); });
    const k = kind.trim().toLowerCase(), el = String(named.element || (k === 'ability' ? pos[2] || '' : '')).toLowerCase().trim().replace('life drain', 'lifedrain').replace('mana drain', 'manadrain').replace(/ (field|bomb|wave|beam)s?$/, '');
    if (k === 'melee') ab.push({ n: 'Melee', d: wikiText(pos[0]), e: 'physical' });
    else if (k === 'ability') ab.push({ n: wikiText(pos[0] || named.name), d: wikiText(pos[1] || named.damage), e: EL.includes(el) ? el : '' });
    else if (/^(healing|summon|haste|strong haste|invisible|paralyze|drunk|self-heal)/.test(k)) ab.push({ n: wikiText([kind.trim(), pos[0]].filter(Boolean).join(': ')), d: k === 'healing' ? wikiText(pos[1] || named.range || '') : '', e: '' });
  }
  return { where: t('location'), strat: t('strategy'), behave: t('behaviour'), notes: t('notes'), maxdmg: t('maxdmg'), spawn: t('spawntype'), time: t('maxbattlelength'),
    through: t('walksthrough'), around: t('walksaround'), para: t('paraimmune'), invis: t('senseinvis'), push: t('pushable'), speed: t('speed'), armor: t('armor'), mit: t('mitigation'), ver: t('implemented'), ab: ab.filter(x => x.n).slice(0, 30) };
}
/* creature page → what it hits with, what it's weak to */
function crParse(src, title) {
  const f = wikiBox(src), n = v => parseFloat(String(v || '').replace(/[^\d.-]/g, ''));
  const dmg = {}, md = String(src).match(/\{\{Max Damage\|([^}]*)\}\}/i);
  if (md) md[1].split('|').forEach(kv => { const [k, v] = kv.split('=').map(s => s && s.trim().toLowerCase()); const e = k === 'mana drain' ? 'manadrain' : k === 'life drain' ? 'lifedrain' : k; if (EL.includes(e) && n(v) > 0) dmg[e] = n(v); });
  if (!Object.keys(dmg).length) { // no Max Damage line: the biggest hit of each element from the ability list
    const add = (e, v) => { if (EL.includes(e) && v > 0) dmg[e] = Math.max(dmg[e] || 0, v); };
    String(src).replace(/\{\{Melee\|(?:[^|}]*?-)?(\d+)/gi, (m, b) => add('physical', +b));
    String(src).replace(/\{\{Ability\|[^|}]*\|(?:[^|}]*?[-–~])?\s*(\d[\d,]*)\s*[+~?]*\s*\|(?:element=)?([a-z ]+)/gi, (m, b, e) => add(e.trim().toLowerCase().replace(/ (field|bomb|wave)$/, '').replace('mana drain', 'manadrain').replace('life drain', 'lifedrain'), +b.replace(/,/g, '')));
  }
  const weak = {}; [['physical', 'physicalDmgMod'], ['fire', 'fireDmgMod'], ['earth', 'earthDmgMod'], ['energy', 'energyDmgMod'], ['ice', 'iceDmgMod'], ['holy', 'holyDmgMod'], ['death', 'deathDmgMod']].forEach(([e, k]) => { const m = String(src).match(new RegExp('^[ \\t]*\\|[ \\t]*' + k + '[ \\t]*=[ \\t]*([^\\n]*)$', 'mi')), v = m ? n(m[1]) : NaN; if (isFinite(v)) weak[e] = v; });
  const info = /^yes/i.test(f.isboss || '') ? { info: bossInfoParse(src) } : {};
  return { ...info, name: wikiClean(f.name) || title, plural: wikiClean(f.plural), act: wikiClean(f.actualname), hp: n(f.hp) || 0, exp: n(f.exp) || 0, boss: /^yes/i.test(f.isboss || ''), diff: wikiClean(f.bestiarylevel), occ: wikiClean(f.occurrence), cls: wikiClean(f.bestiaryclass), dmg, weak, max: n((String(f.maxdmg).match(/total=(\d+)/) || [])[1]) || 0 };
}
let crData = store.get('crData', {});
const crKey = n => String(n || '').toLowerCase().trim();
const crGet = n => { const c = crData[crKey(n)]; return c && !c.miss ? c : null; };
async function crLoad(names, force) {
  const need = [...new Set(names.map(crKey).filter(Boolean))].filter(k => force || !crData[k] || Date.now() - crData[k].t > 30 * 864e5 || ((crData[k].boss || crData[k].miss) && crData[k].v !== CR_V)); // bosses read better since 1.13.0, with details since 1.14.0
  for (let i = 0; i < need.length; i += 40) {
    const part = need.slice(i, i + 40), titles = part.map(k => (lootGet(k) || {}).name || mkCap(k)); // the wiki is fussy about capitals: The Scourge of Oblivion
    const j = await getJ(`${WAPI}&prop=revisions&rvprop=content&rvslots=main&redirects=1&titles=${encodeURIComponent(titles.join('|'))}`);
    const q = j.query || {}, back = {}; // page title → the names asked for (redirects, normalised casing)
    titles.forEach((t, k) => back[t] = [part[k]]);
    (q.normalized || []).forEach(r => { back[r.to] = [...(back[r.to] || []), ...(back[r.from] || [])]; });
    (q.redirects || []).forEach(r => { back[r.to] = [...(back[r.to] || []), ...(back[r.from] || [])]; });
    (q.pages || []).forEach(p => {
      const asked = [...new Set([...(back[p.title] || []), crKey(p.title)])], src = p.revisions && p.revisions[0].slots.main.content;
      const c = src && /\{\{Infobox Creature/i.test(src) ? { t: Date.now(), v: CR_V, ...crParse(src, p.title) } : { t: Date.now(), v: CR_V, miss: true };
      asked.forEach(k => crData[k] = c); if (!c.miss) { crData[crKey(c.name)] = c; if (c.plural) crData[crKey(c.plural)] = c; if (c.act) crData[crKey(c.act)] = c; }
    });
    part.forEach(k => { if (!crData[k]) crData[k] = { t: Date.now(), v: CR_V, miss: true }; });
  }
  if (need.length) { const ks = Object.keys(crData); if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach(k => delete crData[k]); store.set('crData', crData); }
  return names.map(crGet);
}
/* hunting spot page → its creatures (CreatureList blocks) */
let spotData = store.get('spotData', {});
async function spotLoad(page, force) {
  const k = crKey(page), s = spotData[k]; if (!force && s && Date.now() - s.t < 14 * 864e5) return s;
  const j = await getJ(`${WAPI}&prop=revisions&rvprop=content&rvslots=main&redirects=1&titles=${encodeURIComponent(page)}`), p = j.query.pages[0];
  if (!p.revisions) throw new Error('No TibiaWiki page called ' + page);
  const src = p.revisions[0].slots.main.content, f = wikiBox(src), cs = [];
  src.replace(/\{\{CreatureList([\s\S]*?)\}\}/gi, (m, body) => { body.split('|').map(x => x.trim()).filter(x => x && !x.includes('=')).forEach(x => cs.push(wikiClean(x))); });
  const count = {}; cs.forEach(c => count[c] = (count[c] || 0) + 1);
  spotData[k] = { t: Date.now(), page: p.title, name: wikiClean(f.name) || p.title, city: wikiClean(f.city), lk: +wikiClean(f.lvlknights) || 0, lp: +wikiClean(f.lvlpaladins) || 0, lm: +wikiClean(f.lvlmages) || 0, cs: Object.entries(count).map(([n, w]) => ({ n, w })) };
  store.set('spotData', spotData); return spotData[k];
}
/* name lists for the search box: every bestiary creature and hunting place (one-off, cached 14 days) */
let prepNames = store.get('prepNames', null), prepNamesBusy = false;
if (prepNames) prepNames.sp = prepNames.sp.filter(n => n !== 'Hunting Places'); // the category's own page came along in older caches
async function prepNamesLoad() {
  if (prepNamesBusy || (prepNames && Date.now() - prepNames.t < 14 * 864e5)) return prepNames; prepNamesBusy = true;
  try {
    const cat = async c => { const out = []; let cont = ''; for (let k = 0; k < 10; k++) { const j = await getJ(`${WAPI}&list=categorymembers&cmtitle=Category:${c}&cmlimit=500&cmtype=page&cmnamespace=0${cont}`); (j.query.categorymembers || []).forEach(m => out.push(m.title)); if (!j.continue) break; cont = '&cmcontinue=' + encodeURIComponent(j.continue.cmcontinue); } return out; };
    const [cr, sp] = await Promise.all([cat('Bestiary_Creatures'), cat('Hunting_Places')]);
    prepNames = { t: Date.now(), cr: cr.filter(n => !/\//.test(n)), sp: sp.filter(n => n !== 'Hunting Places') }; store.set('prepNames', prepNames);
  } finally { prepNamesBusy = false; }
  return prepNames;
}
/* equipment: every wearable and weapon on TibiaWiki (about 1,500 pages, read 50 at a time, kept 14 days) */
const GEAR_CATS = { Armors: 'armor', Helmets: 'helmet', Legs: 'legs', Boots: 'boots', Shields: 'shield', Spellbooks: 'book', Quivers: 'quiver', Amulets_and_Necklaces: 'amulet', Rings: 'ring',
  Sword_Weapons: 'sword', Axe_Weapons: 'axe', Club_Weapons: 'club', Fist_Fighting_Weapons: 'fist', Distance_Weapons: 'dist', Wands: 'wand', Rods: 'rod', Ammunition: 'ammo' };
const GSLOT = { helmet: 'Helmet', amulet: 'Amulet', armor: 'Armor', legs: 'Legs', boots: 'Boots', ring: 'Ring', sword: 'Weapon', axe: 'Weapon', club: 'Weapon', fist: 'Weapon', dist: 'Weapon', wand: 'Weapon', rod: 'Weapon', shield: 'Off-hand', book: 'Off-hand', quiver: 'Off-hand', ammo: 'Ammo' };
const GORDER = ['Weapon', 'Off-hand', 'Ammo', 'Helmet', 'Amulet', 'Armor', 'Legs', 'Ring', 'Boots'];
const ATTR = { 'sword fighting': 'sword', 'axe fighting': 'axe', 'club fighting': 'club', 'distance fighting': 'dist', 'fist fighting': 'fist', 'magic level': 'ml', shielding: 'shield', speed: 'speed' };
const SKN = { sword: 'sword', axe: 'axe', club: 'club', dist: 'distance', fist: 'fist', ml: 'magic level', shield: 'shielding', speed: 'speed' };
/* TibiaWiki's trade value estimate: low end of the range; Negotiable/unknown = -1 */
const wikiVal = v => { v = String(v || '').toLowerCase().replace(/,/g, '').replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1'); /* 60.000.000 = 60,000,000 */ if (!v || /negotiable|\?/.test(v)) return v ? -1 : 0; const m = v.match(/(\d+(?:\.\d+)?)\s*(kk|k)?/); return m ? Math.round(+m[1] * (m[2] === 'kk' ? 1e6 : m[2] === 'k' ? 1e3 : 1)) : 0; };
/* collector pieces: NPCs pay peanuts but players pay millions (Thunder Hammer, Great Axe), or the price is far beyond what its level is worth (Solar Axe, Golden Helmet) */
const gearRare = (it, p) => { p = Math.max(p || 0, it.p || 0); return p >= 1e9 || (p >= 3e6 && it.nv > 0 && p >= it.nv * 2000) || p >= Math.max(20e6, (it.l || 0) * 5e5); };
let gear = store.get('gear7', null), gearBusy = false, gearProg = '';
function gearParse(src, title, kind) {
  if (/\((?:un)?(?:equipped|used|active|activated|charged|uncharged|worn)\)/i.test(title)) return null; // item states, not items
  const f = wikiBox(src), n = v => { const m = String(v || '').replace(/,/g, '').match(/-?\d+(?:\.\d+)?/); return m ? +m[0] : 0; }, r = {}, b = {}, ea = {}; // first number: "40 (16)" is 40
  String(f.resist || '').replace(/([a-z ]+?)\s*([+-]\d+(?:\.\d+)?)\s*%/gi, (m, e, v) => { e = e.trim().toLowerCase().replace(/^.*\b(physical|fire|earth|energy|ice|holy|death|life ?drain|mana ?drain|drown)$/, '$1').replace(' ', ''); if (EL.includes(e)) r[e] = +v; });
  String(f.attrib || '').split(',').forEach(x => { const m = x.trim().toLowerCase().match(/^([a-z ]+?)\s*\+\s*(\d+)\s*$/); if (m && ATTR[m[1]]) b[ATTR[m[1]]] = +m[2]; });
  String(f.elementattack || '').replace(/([a-z]+)\s*\+?\s*(\d+)/gi, (m, e, v) => { e = e.toLowerCase(); if (EL.includes(e)) ea[e] = +v; });
  const vr = String(f.vocrequired || '').toLowerCase(), voc = !vr || /none|all|--/.test(vr) ? '' : VOCS.map(v => v[0]).filter(v => vr.includes(v.replace(/er$/, '')) || vr.includes(v)).join(',');
  const dr = String(f.damagerange || '').match(/(\d+)\s*-\s*(\d+)/);
  const it = { n: wikiClean(f.name) || title, k: kind, l: n(f.levelrequired), v: voc, a: n(f.armor), r, i: n(f.imbueslots), b, at: n(f.attack), df: n(f.defense), ea, h: /two|both/i.test(f.hands || f.slot || '') ? 2 : 1, dt: wikiClean(f.damagetype).toLowerCase(), dm: dr ? (+dr[1] + +dr[2]) / 2 : 0, am: n(f.atk_mod), u: n(f.upgradeclass), st: wikiClean(f.secondarytype).toLowerCase(), wt: wikiClean(f.weapontype).toLowerCase(), p: wikiVal(wikiClean(f.value)), nv: n(f.npcvalue),
    q: /^yes/i.test(f.marketable || '') || /Dropped By\|[^}\s]/i.test(f.droppedby || '') || (wikiClean(f.buyfrom) && !/^-+$/.test(wikiClean(f.buyfrom))) ? 0 : 1 }; // q: not on the market, not dropped, not sold = event/oddity
  if (['sword', 'axe', 'club', 'fist'].includes(kind) && it.wt && !it.wt.includes(kind)) return null; // e.g. Throwing Axe is filed under axes but thrown
  if (!it.a && !it.at && !it.dm && !it.am && !Object.keys(r).length && !Object.keys(b).length && !Object.keys(ea).length && !['ring', 'amulet', 'quiver', 'book'].includes(kind)) return null; // decorative / quest junk
  Object.keys(it).forEach(k => { const v = it[k]; if (v === 0 || v === '' || (v && typeof v === 'object' && !Object.keys(v).length)) delete it[k]; });
  it.n = it.n || title; it.k = kind; it.h = it.h || 1; return it;
}
async function gearLoad(force) {
  if (gearBusy || (!force && gear && Date.now() - gear.t < 14 * 864e5)) return gear; gearBusy = true;
  const tick = () => { rerun('prep'); rerun('mygear'); };
  try {
    const kindOf = {};
    for (const [c, k] of Object.entries(GEAR_CATS)) { gearProg = 'Listing ' + c.replace(/_/g, ' ').toLowerCase() + '…'; tick(); let cont = ''; for (let q = 0; q < 5; q++) { const j = await getJ(`${WAPI}&list=categorymembers&cmtitle=Category:${c}&cmlimit=500&cmtype=page&cmnamespace=0${cont}`); (j.query.categorymembers || []).forEach(m => { if (!kindOf[m.title] && !/ Weapons$|^Ammunition$/.test(m.title)) kindOf[m.title] = k; }); if (!j.continue) break; cont = '&cmcontinue=' + encodeURIComponent(j.continue.cmcontinue); } }
    const u = Object.keys(kindOf), items = [];
    for (let i = 0; i < u.length; i += 50) {
      gearProg = `Reading equipment ${Math.min(u.length, i + 50)} / ${u.length}…`; tick();
      const j = await getJ(`${WAPI}&prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(u.slice(i, i + 50).join('|'))}`);
      (j.query.pages || []).forEach(p => { const g = p.revisions && /\{\{Infobox Object/i.test(p.revisions[0].slots.main.content) && gearParse(p.revisions[0].slots.main.content, p.title, kindOf[p.title]); if (g) items.push(g); });
    }
    gear = { t: Date.now(), items }; store.set('gear7', gear); try { ['gear', 'gear2', 'gear3', 'gear4', 'gear5', 'gear6'].forEach(k => localStorage.removeItem('hdm.' + k)); } catch (e) {}
  } finally { gearBusy = false; gearProg = ''; tick(); }
  return gear;
}
/* what suits a vocation: its weapons and off-hand, and the skill its gear should raise */
const VOCG = { knight: { w: ['sword', 'axe', 'club'], off: ['shield'], sk: null }, paladin: { w: ['dist'], off: ['quiver', 'shield'], sk: 'dist', ammo: 1 }, sorcerer: { w: ['wand'], off: ['book'], sk: 'ml' }, druid: { w: ['rod'], off: ['book'], sk: 'ml' }, monk: { w: ['fist'], off: [], sk: 'fist' } };
function gearScore(it, voc, o = {}) { // bigger is better; o.skill = knight weapon skill, o.take = damage mix (%), o.prot = protection only
  const g = VOCG[voc] || VOCG.knight, sk = g.sk || o.skill || 'sword', b = it.b || {}, r = it.r || {};
  const res = o.take ? Object.entries(r).reduce((a, [e, v]) => a + (o.take[e] || 0) * v / 100, 0) : Object.entries(r).reduce((a, [e, v]) => a + (v > 0 ? v * (e === 'physical' ? .8 : .35) : v * .5), 0); // general hunting: physical protection is worth most
  if (o.prot) return res;
  const kind = it.k;
  if (GSLOT[kind] === 'Weapon') {
    if (kind === 'wand' || kind === 'rod') return (it.dm || 0) + 12 * (b.ml || 0) + 4 * (it.i || 0) + (it.u || 0);
    if (kind === 'dist') { const am = o.ammo || {}, base = !/bow/.test(it.st || '') ? .6 * (it.at || 0) : (it.at || 0) + ((/cross/.test(it.st) ? am.bolt : am.arrow) || 40); // bows fire ammo, the rest are thrown
      return (base + 2.5 * (it.am || 0) + 3 * (b.dist || 0) + 2 * (it.i || 0) + (it.u || 0) + res) * (it.q ? .5 : 1); }
    const ea = Object.values(it.ea || {}).reduce((a, v) => a + v, 0);
    return ((it.at || 0) + ea + 3 * (b[kind] || 0) + (it.h === 1 ? .25 * (it.df || 0) : 0) + 2 * (it.i || 0) + (it.u || 0) + res) * (it.q ? .5 : 1);
  }
  if (kind === 'ammo') return ((it.at || 0) + Object.values(it.ea || {}).reduce((a, v) => a + v, 0)) * (it.q ? .5 : 1);
  const core = (it.a || 0) + (kind === 'shield' ? .5 * (it.df || 0) : 0) + 4 * (b[sk] || 0) + (voc === 'knight' ? 1.5 * (b.shield || 0) : 0) + .1 * Math.min(40, b.speed || 0) + res * (o.take ? 3 : 1);
  if (core <= 0) return 0; // no real stats (e.g. Draining Ring of the Gullet): imbue slots, tier and level are only tie-breakers
  return (it.q ? .5 : 1) * (core + (it.i || 0) + (it.u || 0) + (it.l || 0) / 100);
}
function gearSuggest(voc, level, o = {}) { // → [{ slot, top: [{ it, s }] }]
  if (!gear || !gear.items) return [];
  const g = VOCG[voc] || VOCG.knight, kinds = new Set(['helmet', 'amulet', 'armor', 'legs', 'boots', 'ring', ...(o.prot ? [] : [...(voc === 'knight' && o.skill ? [o.skill] : g.w), ...g.off, ...(g.ammo ? ['ammo'] : [])]), ...(o.prot ? g.off : [])]);
  const per = {}, ok = it => (!it.v || it.v.split(',').includes(voc)) && (!level || (it.l || 0) <= level) && !it.q;
  const best = re => Math.max(0, ...gear.items.filter(it => it.k === 'ammo' && re.test(it.n) && ok(it)).map(it => it.at || 0));
  if (voc === 'paladin') o = { ...o, ammo: { arrow: best(/arrow/i), bolt: best(/bolt/i) } };
  // prices: o.price(it) → gp (market or wiki estimate), 0 = no data, -1 = "Negotiable" with no market data.
  // collector items (Golden Helmet, The Epiphany…) never count; o.budget caps the price of each piece.
  const price = it => o.price ? o.price(it) : (it.p || 0);
  gear.items.forEach(it => {
    if (!kinds.has(it.k) || (it.v && !it.v.split(',').includes(voc)) || (level && (it.l || 0) > level)) return;
    const p = price(it); if (gearRare(it, p)) return; // collector pieces only: real end-game gear can cost 100kk+
    if (o.budget && (p > o.budget || (p < 0 && !o.unknownOk))) return;
    const s = gearScore(it, voc, o); if (o.prot ? s <= .2 : s <= 0) return;
    const k = GSLOT[it.k]; (per[k] = per[k] || []).push({ it, s });
  });
  Object.values(per).forEach(l => l.sort((a, b) => b.s - a.s || (b.it.l || 0) - (a.it.l || 0)));
  const w = per.Weapon && per.Weapon[0] && per.Weapon[0].it;
  if (w && !o.prot) { // off-hand and ammo follow the best weapon: two-handed = no shield, bows take arrows, crossbows bolts, thrown weapons nothing
    if (per['Off-hand']) per['Off-hand'] = per['Off-hand'].filter(x => w.h === 2 ? x.it.k === 'quiver' && /bow/.test(w.st || '') : x.it.k !== 'quiver');
    if (per.Ammo) per.Ammo = /bow/.test(w.st || '') ? per.Ammo.filter(x => (/cross/.test(w.st) ? /bolt/i : /arrow/i).test(x.it.n)) : [];
  }
  return Object.entries(per).filter(([, l]) => l.length).map(([slot, l]) => ({ slot, top: l.slice(0, o.n || 3) })).sort((a, b) => GORDER.indexOf(a.slot) - GORDER.indexOf(b.slot));
}
const gearStats = it => { const b = it.b || {}, out = [];
  if (it.dm) out.push(`${ELN[it.dt] ? ELN[it.dt].toLowerCase() + ' ' : ''}${Math.round(it.dm)} avg`);
  if (it.at) out.push('atk ' + it.at + Object.entries(it.ea || {}).map(([e, v]) => ` + ${v} ${e}`).join('')); if (it.am) out.push('atk mod +' + it.am);
  if (it.df && GSLOT[it.k] !== 'Ammo') out.push('def ' + it.df); if (it.a) out.push('arm ' + it.a);
  Object.entries(b).forEach(([k, v]) => out.push(`${SKN[k] || k} +${v}`));
  if (it.h === 2 && GSLOT[it.k] === 'Weapon') out.push('two-handed'); if (it.i) out.push(it.i + ' imbue slot' + (it.i > 1 ? 's' : ''));
  return out; };
const gearRes = it => Object.entries(it.r || {}).map(([e, v]) => `<span style="color:${v > 0 ? ELC[e] : 'var(--neg)'}">${ELN[e].toLowerCase()} ${v > 0 ? '+' : ''}${v}%</span>`).join(', ');

/* the maths: weighted damage mix you take, weighted weaknesses, and what to do about it */
function prepMix(list) { // list: [{ c: creature, w: weight }]
  const L = list.filter(x => x.c), tw = L.reduce((a, x) => a + x.w, 0) || 1, take = {}, weak = {};
  L.forEach(({ c, w }) => {
    const tot = Object.values(c.dmg).reduce((a, v) => a + v, 0);
    if (tot) Object.entries(c.dmg).forEach(([e, v]) => take[e] = (take[e] || 0) + w * v / tot);
    ATK.forEach(e => { weak[e] = (weak[e] || 0) + w * (c.weak[e] != null ? c.weak[e] : 100); });
  });
  const st = Object.values(take).reduce((a, v) => a + v, 0) || 1;
  Object.keys(take).forEach(e => take[e] = take[e] / st * 100); ATK.forEach(e => weak[e] = weak[e] / tw);
  return { take: Object.entries(take).sort((a, b) => b[1] - a[1]), weak: Object.entries(weak).sort((a, b) => b[1] - a[1]), n: L.length };
}
function prepAdvice(mix, voc, level) {
  const take = Object.fromEntries(mix.take), weak = Object.fromEntries(mix.weak), melee = voc === 'knight' || voc === 'paladin' || voc === 'monk';
  const prot = mix.take.filter(([e, v]) => PROT[e] && v >= 8).slice(0, 2).map(([e, v]) => ({ e, v, imb: PROT[e] }));
  const atk = mix.weak.filter(([e]) => e !== 'physical' || melee);
  const best = atk[0], phys = weak.physical || 100;
  const elemImb = melee ? mix.weak.filter(([e, v]) => DMGIMB[e] && v > phys).map(([e, v]) => ({ e, v, imb: DMGIMB[e] }))[0] || null : null;
  const charm = mix.weak.filter(([e]) => ECHARM[e])[0];
  const avoid = mix.weak.filter(([e, v]) => v <= 50 && (e !== 'physical' || melee));
  const g = gearSuggest(voc, level, { take, prot: true });
  const dchar = (take.physical || 0) >= 50 ? 'Parry' : 'Dodge';
  return { prot, best, elemImb, charm, avoid, gear: g, dchar, physHeavy: (take.physical || 0) >= 50, mana: (take.manadrain || 0) >= 8, life: (take.lifedrain || 0) >= 8 };
}

/* Hunting Session analyser → kills per creature ("Killed Monsters:" block) */
function parseKills(t) {
  const out = {}, lines = String(t || '').replace(/\r/g, '').split('\n'); let on = false;
  for (const raw of lines) {
    if (/^\s*Killed Monsters:\s*$/i.test(raw)) { on = true; continue; }
    if (!on) continue;
    const m = raw.match(/^\s*([\d,.]+)\s*x\s+(.+?)\s*$/i);
    if (m) { const n = num(m[1]); if (n > 0) out[m[2].toLowerCase()] = (out[m[2].toLowerCase()] || 0) + n; continue; }
    if (raw.trim()) break; // next block ("Looted Items:")
  }
  return out;
}
