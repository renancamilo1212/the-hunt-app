/* ---------- Hunt prep data: creatures, hunting spots and protection gear from TibiaWiki (cached) ---------- */
const WAPI = 'https://tibia.fandom.com/api.php?format=json&formatversion=2&action=query';
const EL = ['physical', 'fire', 'earth', 'energy', 'ice', 'holy', 'death', 'lifedrain', 'manadrain', 'drown'];
const ELN = { physical: 'Physical', fire: 'Fire', earth: 'Earth', energy: 'Energy', ice: 'Ice', holy: 'Holy', death: 'Death', lifedrain: 'Life drain', manadrain: 'Mana drain', drown: 'Drown' };
const ELC = { physical: '#b9b9b9', fire: '#ff7a2f', earth: '#62c34a', energy: '#b77bff', ice: '#69c8ff', holy: '#ffe27a', death: '#8f6b8f', lifedrain: '#e0483e', manadrain: '#4f74ff', drown: '#4fb7b0' };
/* the client's own 9×9 element icons (as TibiaWiki's Damage Types page shows them) */
const ELI = { physical: 'Physical Damage Icon', fire: 'Fire Damage Icon', earth: 'Poisoned Icon', energy: 'Electrified Icon', ice: 'Freezing Icon', holy: 'Holy Damage Icon', death: 'Cursed Icon', lifedrain: 'Life Drain Icon', manadrain: 'Mana Drain Icon', drown: 'Drowning Icon' };
function elIco(e, cls = 'eli') {
  const p = typeof bWiki !== 'undefined' && bWiki[ELI[e]];
  if (!p && typeof wikiNeed === 'function') wikiNeed(Object.values(ELI), () => { rerun('prep'); if (window.miniDraw) miniDraw(); });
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

/* creature page → what it hits with, what it's weak to */
function crParse(src, title) {
  const f = wikiBox(src), n = v => parseFloat(String(v || '').replace(/[^\d.-]/g, ''));
  const dmg = {}, md = String(src).match(/\{\{Max Damage\|([^}]*)\}\}/i);
  if (md) md[1].split('|').forEach(kv => { const [k, v] = kv.split('=').map(s => s && s.trim().toLowerCase()); const e = k === 'mana drain' ? 'manadrain' : k === 'life drain' ? 'lifedrain' : k; if (EL.includes(e) && n(v) > 0) dmg[e] = n(v); });
  if (!Object.keys(dmg).length) { // no Max Damage line: the biggest hit of each element from the ability list
    const add = (e, v) => { if (EL.includes(e) && v > 0) dmg[e] = Math.max(dmg[e] || 0, v); };
    String(src).replace(/\{\{Melee\|(?:[^|}]*?-)?(\d+)/gi, (m, b) => add('physical', +b));
    String(src).replace(/\{\{Ability\|[^|}]*\|(?:[^|}]*?-)?(\d+)\|(?:element=)?([a-z ]+)/gi, (m, b, e) => add(e.trim().toLowerCase().replace(/ (field|bomb|wave)$/, '').replace('mana drain', 'manadrain').replace('life drain', 'lifedrain'), +b));
  }
  const weak = {}; [['physical', 'physicalDmgMod'], ['fire', 'fireDmgMod'], ['earth', 'earthDmgMod'], ['energy', 'energyDmgMod'], ['ice', 'iceDmgMod'], ['holy', 'holyDmgMod'], ['death', 'deathDmgMod']].forEach(([e, k]) => { const m = String(src).match(new RegExp('^[ \\t]*\\|[ \\t]*' + k + '[ \\t]*=[ \\t]*([^\\n]*)$', 'mi')), v = m ? n(m[1]) : NaN; if (isFinite(v)) weak[e] = v; });
  return { name: wikiClean(f.name) || title, plural: wikiClean(f.plural), act: wikiClean(f.actualname), hp: n(f.hp) || 0, exp: n(f.exp) || 0, boss: /^yes/i.test(f.isboss || ''), diff: wikiClean(f.bestiarylevel), occ: wikiClean(f.occurrence), cls: wikiClean(f.bestiaryclass), dmg, weak, max: n((String(f.maxdmg).match(/total=(\d+)/) || [])[1]) || 0 };
}
let crData = store.get('crData', {});
const crKey = n => String(n || '').toLowerCase().trim();
const crGet = n => { const c = crData[crKey(n)]; return c && !c.miss ? c : null; };
async function crLoad(names, force) {
  const need = [...new Set(names.map(crKey).filter(Boolean))].filter(k => force || !crData[k] || Date.now() - crData[k].t > 30 * 864e5);
  for (let i = 0; i < need.length; i += 40) {
    const part = need.slice(i, i + 40), titles = part.map(k => mkCap(k));
    const j = await getJ(`${WAPI}&prop=revisions&rvprop=content&rvslots=main&redirects=1&titles=${encodeURIComponent(titles.join('|'))}`);
    const q = j.query || {}, back = {}; // page title → the names asked for (redirects, normalised casing)
    titles.forEach((t, k) => back[t] = [part[k]]);
    (q.normalized || []).forEach(r => { back[r.to] = [...(back[r.to] || []), ...(back[r.from] || [])]; });
    (q.redirects || []).forEach(r => { back[r.to] = [...(back[r.to] || []), ...(back[r.from] || [])]; });
    (q.pages || []).forEach(p => {
      const asked = [...new Set([...(back[p.title] || []), crKey(p.title)])], src = p.revisions && p.revisions[0].slots.main.content;
      const c = src && /\{\{Infobox Creature/i.test(src) ? { t: Date.now(), ...crParse(src, p.title) } : { t: Date.now(), miss: true };
      asked.forEach(k => crData[k] = c); if (!c.miss) { crData[crKey(c.name)] = c; if (c.plural) crData[crKey(c.plural)] = c; if (c.act) crData[crKey(c.act)] = c; }
    });
    part.forEach(k => { if (!crData[k]) crData[k] = { t: Date.now(), miss: true }; });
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
async function prepNamesLoad() {
  if (prepNamesBusy || (prepNames && Date.now() - prepNames.t < 14 * 864e5)) return prepNames; prepNamesBusy = true;
  try {
    const cat = async c => { const out = []; let cont = ''; for (let k = 0; k < 10; k++) { const j = await getJ(`${WAPI}&list=categorymembers&cmtitle=Category:${c}&cmlimit=500&cmtype=page&cmnamespace=0${cont}`); (j.query.categorymembers || []).forEach(m => out.push(m.title)); if (!j.continue) break; cont = '&cmcontinue=' + encodeURIComponent(j.continue.cmcontinue); } return out; };
    const [cr, sp] = await Promise.all([cat('Bestiary_Creatures'), cat('Hunting_Places')]);
    prepNames = { t: Date.now(), cr: cr.filter(n => !/\//.test(n)), sp }; store.set('prepNames', prepNames);
  } finally { prepNamesBusy = false; }
  return prepNames;
}
/* protection gear: every wearable with a "resist" line (about 800 pages, read 50 at a time, kept 14 days) */
const GEAR_CATS = ['Armors', 'Helmets', 'Legs', 'Boots', 'Shields', 'Spellbooks', 'Quivers', 'Amulets_and_Necklaces', 'Rings'];
let gear = store.get('gear', null), gearBusy = false, gearProg = '';
function gearParse(src, title) {
  const f = wikiBox(src), r = {}; String(f.resist || '').replace(/([a-z ]+?)\s*([+-]\d+(?:\.\d+)?)\s*%/gi, (m, e, v) => { e = e.trim().toLowerCase().replace(/^.*\b(physical|fire|earth|energy|ice|holy|death|life ?drain|mana ?drain|drown)$/, '$1').replace(' ', ''); if (EL.includes(e)) r[e] = +v; });
  if (!Object.keys(r).length) return null;
  const vr = String(f.vocrequired || '').toLowerCase(), voc = !vr || /none|all|--/.test(vr) ? '' : VOCS.map(v => v[0]).filter(v => vr.includes(v.replace(/er$/, '')) || vr.includes(v)).join(',');
  return [wikiClean(f.name) || title, wikiClean(f.slot) || wikiClean(f.primarytype), +wikiClean(f.levelrequired) || 0, voc, +wikiClean(f.armor) || 0, r, +wikiClean(f.imbueslots) || 0];
}
async function gearLoad(force) {
  if (gearBusy || (!force && gear && Date.now() - gear.t < 14 * 864e5)) return gear; gearBusy = true;
  try {
    const titles = [];
    for (const c of GEAR_CATS) { gearProg = 'Listing ' + c.replace(/_/g, ' ').toLowerCase() + '…'; rerun('prep'); let cont = ''; for (let k = 0; k < 5; k++) { const j = await getJ(`${WAPI}&list=categorymembers&cmtitle=Category:${c}&cmlimit=500&cmtype=page&cmnamespace=0${cont}`); (j.query.categorymembers || []).forEach(m => titles.push(m.title)); if (!j.continue) break; cont = '&cmcontinue=' + encodeURIComponent(j.continue.cmcontinue); } }
    const u = [...new Set(titles)], items = [];
    for (let i = 0; i < u.length; i += 50) {
      gearProg = `Reading gear ${Math.min(u.length, i + 50)} / ${u.length}…`; rerun('prep');
      const j = await getJ(`${WAPI}&prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(u.slice(i, i + 50).join('|'))}`);
      (j.query.pages || []).forEach(p => { const g = p.revisions && gearParse(p.revisions[0].slots.main.content, p.title); if (g) items.push(g); });
    }
    gear = { t: Date.now(), items }; store.set('gear', gear);
  } finally { gearBusy = false; gearProg = ''; }
  return gear;
}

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
  let g = [];
  if (gear && gear.items) {
    const slotOf = s => /body|armor/i.test(s) ? 'Armor' : /head|helmet/i.test(s) ? 'Helmet' : /leg/i.test(s) ? 'Legs' : /feet|boot/i.test(s) ? 'Boots' : /shield|spellbook|quiver|hand/i.test(s) ? 'Shield / book' : /neck|amulet/i.test(s) ? 'Amulet' : /ring|finger/i.test(s) ? 'Ring' : 'Other';
    const sc = it => Object.entries(it[5]).reduce((a, [e, v]) => a + (take[e] || 0) * v / 100, 0);
    const per = {};
    gear.items.filter(it => (!it[3] || it[3].split(',').includes(voc)) && (!level || it[2] <= level)).forEach(it => { const s = sc(it); if (s <= 0.2) return; const k = slotOf(it[1]); (per[k] = per[k] || []).push({ it, s }); });
    g = Object.entries(per).map(([k, l]) => ({ slot: k, top: l.sort((a, b) => b.s - a.s || b.it[2] - a.it[2]).slice(0, 3) })).filter(x => x.slot !== 'Other');
    const order = ['Helmet', 'Amulet', 'Armor', 'Shield / book', 'Legs', 'Ring', 'Boots']; g.sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot));
  }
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
