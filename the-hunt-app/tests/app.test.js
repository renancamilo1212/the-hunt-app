const test = require('node:test'), assert = require('node:assert/strict');
const A = require('./load')(), fx = n => require('./fixtures/' + n);

test('shotNum fixes the pixel-font OCR mix-ups', () => {
  assert.equal(A.shotNum('1,234'), 1234);
  assert.equal(A.shotNum('6,OO4'), 6004);
  assert.equal(A.shotNum('l2,5OO'), 12500);
  assert.equal(A.shotNum('Z5O'), 250);
  assert.equal(A.shotNum('lt234'), 1234);        // "t" read between digit groups = comma
  assert.equal(A.shotNum('1.5k'), 1500);
  assert.equal(A.shotNum('2kk'), 2e6);
  assert.equal(A.shotNum('Amount'), null);
  assert.equal(A.shotNum('Sell'), null);
  assert.equal(A.shotNum('12,34'), null);          // broken grouping is not a number
});

test('loot split: parses the party hunt analyser', () => {
  const p = A.parseLog(A.SAMPLE);
  assert.equal(p.players.length, 4);
  assert.equal(p.players[0].name, 'Mira Stoneveil');
  assert.ok(p.players[0].leader);
  assert.equal(p.players[0].balance, 4314210);
  assert.equal(p.players[1].supplies, 712400);
  assert.ok(Math.abs(p.hours - (1 + 34 / 60)) < 1e-9);
  assert.equal(p.lootType, 'Leader');
});

test('loot split: settle pays everyone the same share', () => {
  const ps = A.parseLog(A.SAMPLE).players.map(p => ({ name: p.name, adj: p.balance }));
  const s = A.settle(ps);
  assert.equal(s.total, 2707555);
  assert.equal(s.share, Math.floor(2707555 / 4));
  const net = Object.fromEntries(ps.map(p => [p.name, p.adj]));
  s.tx.forEach(t => { net[t.from] -= t.amt; net[t.to] += t.amt; });
  Object.values(net).forEach(v => assert.ok(Math.abs(v - s.share) <= 3, 'everyone ends at the share'));
  assert.ok(s.tx.every(t => t.from === 'Mira Stoneveil'), 'only the leader pays');
  assert.equal(s.tx.length, 3);
});

test('settle: nobody owes anything on an even hunt', () => {
  assert.equal(A.settle([{ name: 'a', adj: 100 }, { name: 'b', adj: 100 }]).tx.length, 0);
});

test('market screenshot (real, Crystal Mace): 6 sell offers and the best buy offer', () => {
  const p = A.shotParse(fx('market-real.json'));
  assert.ok(p.found);
  assert.equal(p.sell.length, 6);
  p.sell.forEach(o => { if (!o.loose) assert.equal(o.amount * o.piece, o.total); });
  assert.ok(p.sell.every((o, i, a) => !i || a[i - 1].piece <= o.piece), 'sell sorted cheapest first');
  assert.equal(p.buy[0].piece, 6003);
  assert.equal(p.buy[0].amount * p.buy[0].piece, p.buy[0].total);
  assert.deepEqual([...p.sell.map(o => o.piece)], [18400, 18500, 19000, 19997, 19998, 19999]);
});

for (const f of ['details-side.json', 'details-stack.json'])
  test('market Details view statistics: ' + f, () => {
    const p = A.shotParse(fx(f));
    assert.ok(p.stats, 'stats read');
    assert.deepEqual({ ...p.stats.sell }, { n: 1234, hi: 5600, avg: 5012, lo: 4500 });
    assert.deepEqual({ ...p.stats.buy }, { n: 987, hi: 5100, avg: 4876, lo: 3900 });
    assert.equal(p.sell.length, 0);
  });

test('exp for level matches the Tibia formula', () => {
  assert.equal(A.expAt(1), 0); assert.equal(A.expAt(2), 100); assert.equal(A.expAt(100), 15694800);
});

/* ---------- hunt prep & bestiary ---------- */
const W = fx('wiki-pages.json');
test('creature page: max damage by element and weaknesses (Dragon Lord)', () => {
  const c = A.crParse(W['Dragon Lord'], 'Dragon Lord');
  assert.equal(c.name, 'Dragon Lord'); assert.equal(c.hp, 1900); assert.equal(c.exp, 2100);
  assert.deepEqual({ ...c.dmg }, { physical: 230, fire: 440 });
  assert.equal(c.weak.fire, 0); assert.equal(c.weak.ice, 110); assert.equal(c.weak.earth, 20);
  assert.equal(c.diff, 'Medium'); assert.equal(c.boss, false);
  assert.deepEqual([...A.bestiNeed(c)], [50, 500, 1000, 25]);
});
test('ability list fallback when a page has no Max Damage line', () => {
  const src = W['Dragon Lord'].replace(/\| maxdmg[^\n]*\n/, '');
  const c = A.crParse(src, 'Dragon Lord');
  assert.equal(c.dmg.physical, 230); assert.equal(c.dmg.fire, 230); // biggest single fire hit (wave)
});
test('gear page: resistances, vocation, level, skill bonus (Fireborn Giant Armor)', () => {
  const g = A.gearParse(W['Fireborn Giant Armor'], 'Fireborn Giant Armor', 'armor');
  assert.equal(g.n, 'Fireborn Giant Armor'); assert.equal(g.l, 100); assert.equal(g.v, 'knight'); assert.equal(g.a, 15);
  assert.deepEqual({ ...g.r }, { fire: 5, ice: -5 }); assert.deepEqual({ ...g.b }, { sword: 2 });
});
test('weapons: melee attack, bow attack modifier, wand damage, mage boots', () => {
  const sw = A.gearParse(W['Falcon Longsword'], 'Falcon Longsword', 'sword');
  assert.equal(sw.at, 56); assert.equal(sw.df, 34); assert.equal(sw.h, 2); assert.equal(sw.b.sword, 4); assert.equal(sw.r.earth, 10); assert.equal(sw.i, 2);
  const bow = A.gearParse(W['Falcon Bow'], 'Falcon Bow', 'dist');
  assert.equal(bow.am, 6); assert.equal(bow.b.dist, 2); assert.equal(bow.v, 'paladin');
  const wand = A.gearParse(W['Wand of Defiance'], 'Wand of Defiance', 'wand');
  assert.equal(wand.dm, 85); assert.equal(wand.dt, 'energy'); assert.equal(wand.v, 'sorcerer');
  const boots = A.gearParse(W['Sanguine Galoshes'], 'Sanguine Galoshes', 'boots');
  assert.equal(boots.b.ml, 2); assert.equal(boots.b.speed, 10); assert.equal(boots.b.hml, undefined, 'healing magic level is not magic level');
});
test('suggested gear: filtered by vocation and level, best first', () => {
  const P = (t, k) => A.gearParse(W[t], t, k);
  A.setGear({ t: 1, items: [P('Falcon Longsword', 'sword'), P('Falcon Bow', 'dist'), P('Wand of Defiance', 'wand'), P('Sanguine Galoshes', 'boots'), P('Fireborn Giant Armor', 'armor'), P('Ring of Blue Plasma', 'ring')] });
  const slots = l => JSON.parse(JSON.stringify(Object.fromEntries(l.map(s => [s.slot, s.top.map(x => x.it.n)]))));
  assert.deepEqual(slots(A.gearSuggest('knight', 400, { skill: 'sword' })), { Weapon: ['Falcon Longsword'], Armor: ['Fireborn Giant Armor'] });
  assert.deepEqual(slots(A.gearSuggest('knight', 250, { skill: 'sword' })), { Armor: ['Fireborn Giant Armor'] }, 'level 300 sword is too high');
  assert.deepEqual(slots(A.gearSuggest('paladin', 400)), { Weapon: ['Falcon Bow'], Ring: ['Ring of Blue Plasma'] });
  assert.deepEqual(slots(A.gearSuggest('druid', 600)), { Boots: ['Sanguine Galoshes'] });
  assert.deepEqual(slots(A.gearSuggest('sorcerer', 100)), { Weapon: ['Wand of Defiance'] });
  assert.ok(A.gearScore(P('Falcon Longsword', 'sword'), 'knight', { skill: 'sword' }) > A.gearScore(P('Falcon Longsword', 'sword'), 'knight', { skill: 'axe' }) - 100);
});
test('prep: fire-heavy dragons → Dragon Hide, hit with ice', () => {
  const c = A.crParse(W['Dragon Lord'], 'Dragon Lord'), mix = A.prepMix([{ c, w: 1 }]);
  assert.equal(mix.take[0][0], 'fire');
  assert.ok(Math.abs(mix.take[0][1] - 440 / 670 * 100) < 1e-6);
  const a = A.prepAdvice(mix, 'knight', 300);
  assert.equal(a.prot[0].imb, 'Dragon Hide');
  assert.equal(a.best[0], 'ice'); assert.equal(a.elemImb.imb, 'Frost');
  assert.ok(a.avoid.some(([e]) => e === 'fire'));
  assert.equal(A.prepAdvice(mix, 'sorcerer', 300).best[0], 'ice');
});
test('prep: mixing creatures weights them', () => {
  const dl = A.crParse(W['Dragon Lord'], 'Dragon Lord'), bb = A.crParse(W['Brimstone Bug'], 'Brimstone Bug');
  const one = A.prepMix([{ c: dl, w: 1 }]), two = A.prepMix([{ c: dl, w: 1 }, { c: bb, w: 3 }]);
  assert.ok(Object.fromEntries(two.take).fire < Object.fromEntries(one.take).fire);
  assert.equal(two.n, 2);
});
test('analyser: Killed Monsters block → kills per creature', () => {
  const t = `Session data: From 2026-12-08, 14:00:00 to 2026-12-08, 15:00:00
Session: 01:00h
Raw XP Gain: 1,000,000
XP Gain: 1,500,000
Loot: 400,000
Supplies: 150,000
Balance: 250,000
Killed Monsters:
  1,204x dragon lord
  37x dragon
  1x demon skeleton
Looted Items:
  12x gold coin`;
  assert.deepEqual({ ...A.parseKills(t) }, { 'dragon lord': 1204, dragon: 37, 'demon skeleton': 1 });
  assert.equal(Object.keys(A.parseKills(A.SAMPLE)).length, 0, 'party analyser has no kills');
});

/* ---------- creature drops ---------- */
const B = require('../tools/build-loot.js');
test('drops: loot table and statistics merge into chances', () => {
  const table = B.lootTable('{{Loot Table\n |{{Loot Item|1-200|Gold Coin|common}}\n |{{Loot Item|Magic Plate Armor|very rare}}\n |{{Loot Item|0-1|New Thing|rare}}\n}}');
  assert.deepEqual(table[0], { n: 'Gold Coin', a: '1-200', r: 'common' });
  const st = B.lootStats('{{Loot2\n|version=8.6\n|kills=90000\n|name=X\n|Gold Coin, times:1\n}}\n{{Loot2\n|version=14.12.5229e4\n|kills=1000\n|name=X\n|Empty, times:5\n|Gold Coin, times:950, amount:1-100, total:9\n|Magic Plate Armor, times:2, amount:1, total:2\n|Old Thing, times:50, amount:1, total:50\n}}', 'X');
  assert.equal(st.kills, 1000, 'the newer version wins over the bigger old sample');
  const d = B.drops(table, st);
  assert.deepEqual(d.map(x => [x.n, x.p]), [['Gold Coin', 95], ['Magic Plate Armor', .2], ['New Thing', null]], 'removed items go, uncounted ones get no invented number');
});
test('drops: a tiny new sample does not beat a big one', () => {
  const st = B.lootStats('{{Loot2\n|version=15.1\n|kills=12\n|name=X\n|Ham, times:12\n}}\n{{Loot2\n|version=13.1\n|kills=5000\n|name=X\n|Ham, times:500\n}}', 'X');
  assert.equal(st.kills, 5000);
});
test('drops: shipped data is sane', () => {
  assert.ok(A.lootAll.length > 2000);
  assert.ok(A.lootAll.filter(c => c.diff).length > 800, 'bestiary creatures');
  A.lootAll.forEach(c => c.drops.forEach(d => { assert.ok(d.item, c.name); assert.ok(d.p === null || (d.p >= 0 && d.p <= 100), c.name + ' ' + d.item); }));
  const mpa = A.lootGet('demon').drops.find(d => d.item === 'Magic Plate Armor'); assert.ok(mpa.p > 0 && mpa.p < 1);
});
test('drops: search by creature and by item; kills needed', () => {
  assert.equal(A.lootFind('dragon lord', { set: 'besti' }).names[0].c.name, 'Dragon Lord');
  const r = A.lootFind('magic plate armor', { set: 'all' }); assert.equal(r.names.length, 0); assert.ok(r.items.some(x => x.c.name === 'Demon'));
  assert.ok(r.items[0].d.p >= r.items[1].d.p);
  assert.equal(A.lootKills(50, .5), 1); assert.equal(A.lootKills(1, .9), 230); assert.equal(A.lootKills(100, .9), 1); assert.equal(A.lootKills(0, .9), Infinity);
});

test('prices: your newer screenshot wins, then your world however old, then other worlds, then the wiki', () => {
  const p = (...a) => { const r = A.sgPick(...a); return r.src + ' ' + r.p; };
  const mk = { avg: 100, so: 90, at: 1000 };
  assert.equal(p({ p: 70, t: 2000 }, mk, { p: 50 }, 10), 'you 70');
  assert.equal(p({ p: 70, t: 500 }, mk, { p: 50 }, 10), 'market 100', 'an older screenshot loses');
  assert.equal(p(null, { avg: -1, so: 90, at: 1000 }, null, 10), 'market 90', '-1 means no data');
  assert.equal(p(null, { avg: -1, so: -1, at: 1000 }, { p: 50 }, 10), 'worlds 50');
  assert.equal(p(null, null, { p: 0 }, 10), 'wiki 10');
  assert.equal(A.sgPick(null, null, null, -1).p, -1, 'negotiable stays negotiable');
  assert.equal(A.sgMed([300, 100, 200]), 200);
});
test('prices: the newest screenshot of an item counts, per world', () => {
  A.setMine({ X: { 5: { t: 10, sell: 40, buy: 1 }, 6: { t: 10, sell: 0, buy: 9 } } }, { X: { 5: { t: 20, sell: { avg: 60 }, buy: {} } } });
  assert.equal(A.myBuy(5, 'X').p, 60); assert.equal(A.myBuy(6, 'X'), null, 'no sell offer read'); assert.equal(A.myBuy(5, 'Y'), null);
  assert.equal(A.mkPay(5, { sell_offer: 80, time: 1 }, 'X'), 80, 'newer market scan wins'); assert.equal(A.mkPay(5, undefined, 'X'), 60);
  const now = 100 * 864e5, d = n => now - n * 864e5;
  assert.ok(!A.sgWants({ src: 'you', t: d(3) }, now)); assert.ok(A.sgWants({ src: 'you', t: d(20) }, now)); assert.ok(A.sgWants({ src: 'market', t: d(90) }, now)); assert.ok(A.sgWants({ src: 'worlds', t: 0 }, now));
  A.setMine({}, {});
});

/* ---------- Bosstiary ---------- */
const plain = x => JSON.parse(JSON.stringify(x)); // objects from the sandbox
test('bosstiary: kill stages and boss points per class', () => {
  assert.deepEqual(plain(A.bosstInfo('Bane', 24)), { need: [25, 100, 300], st: 0, pts: 0, next: 25 });
  assert.deepEqual(plain(A.bosstInfo('Bane', 300)), { need: [25, 100, 300], st: 3, pts: 50, next: 0 });
  assert.equal(A.bosstInfo('Archfoe', 20).pts, 40); assert.equal(A.bosstInfo('Nemesis', 1).pts, 10); assert.equal(A.bosstInfo('', 5), null);
});
test('bosstiary: shipped data has the bosses, their class and cooldown', () => {
  const L = A.lootFind('', { set: 'bosst' }).names.map(x => x.c); assert.ok(L.length > 300, L.length + ' bosses');
  const n = k => L.filter(c => c.bcls === k).length; assert.ok(n('Bane') > 70 && n('Archfoe') > 100 && n('Nemesis') > 90);
  assert.equal(A.lootGet('chagorz').bcls, 'Archfoe'); assert.equal(A.lootGet('chagorz').cd, 20); assert.equal(A.lootGet('demon').bcls, '');
});
test('creature page: "500+" and "3200~4000+" style damage counts', () => {
  const c = A.crParse('{{Infobox Creature\n| name = X\n| isboss = yes\n| abilities = {{Ability List\n |{{Ability|Ring|3200~4000+|energy\n  |scene=x}}\n |{{Ability|Ball|500+|death}}\n |{{Ability|Wave|1,200-2,500?|element=fire}}\n |{{Ability|Burn|up to 70 turns|element=ice}}\n}}\n| energyDmgMod = 65%\n}}', 'X');
  assert.deepEqual(plain(c.dmg), { energy: 4000, death: 500, fire: 2500 }); assert.equal(c.weak.energy, 65);
});

test('market sprites: items TibiaMarket has no wiki name for still get one', () => {
  assert.equal(A.wikiTitle('ring of red plasma'), 'Ring of Red Plasma'); assert.equal(A.wikiTitle('the shield Nevermourn'), 'The Shield Nevermourn');
  assert.equal(A.sprOf({ name: 'ring of red plasma', spr: '' }), 'c/cb/Ring_of_Red_Plasma.gif'); assert.equal(A.sprOf({ name: 'x', spr: 'a/ab/Y.gif' }), 'a/ab/Y.gif');
});
test('market sprites: the two odd ones point at real files', () => {
  assert.equal(A.sprOf({ name: A.itemName('sai', 'Sais'), spr: 'x/xy/Sais.gif' }), 'd/d7/Sai.gif'); assert.match(A.sprOf({ name: 'noble bath tub kit', spr: '' }), /\/Bath_Tub\.gif$/);
  assert.match(A.sprOf({ name: A.itemName("claw of 'The Noxious Spawn'", ''), spr: '' }), /Claw_of_'The_Noxious_Spawn'\.gif$/);
});

test('bosstiary details: location, attacks and strategy from the boss page', () => {
  const src = "{{Infobox Creature\n| name = Faceless Bane\n| isboss = yes\n| abilities = {{Ability List| {{Melee|0-500}}|{{Ability|Death Strike|300-900|element=death}}|{{Ability|Summons a [[Ripper Spectre]] at once|element=summon}} }}\n| maxdmg = 2000 (With summons ~3500)\n| paraimmune = ?\n| notes = Part of {{Spoiler Section|The Dream Courts Quest|Haunted House}}.\n| strategy = Avoid using [[Death Damage]] at all costs.\n* Trap it.\n* Use '''fire'''.\n| location = [[Buried Cathedral]].\n| loot = {{Loot Table\n |{{Loot Item|0-10|Platinum Coin|common}}\n}}\n}}";
  const i = A.crParse(src, 'Faceless Bane').info;
  assert.equal(i.where, 'Buried Cathedral.'); assert.equal(i.strat, 'Avoid using Death Damage at all costs.\n* Trap it.\n* Use fire.'); assert.equal(i.notes, 'Part of The Dream Courts Quest, Haunted House.');
  assert.equal(i.maxdmg, '2000 (With summons ~3500)'); assert.equal(i.para, '');
  assert.deepEqual(JSON.parse(JSON.stringify(i.ab)), [{ n: 'Melee', d: '0-500', e: 'physical' }, { n: 'Death Strike', d: '300-900', e: 'death' }, { n: 'Summons a Ripper Spectre at once', d: '', e: '' }]);
  assert.equal(A.crParse('{{Infobox Creature\n| name = Rat\n| hp = 20\n}}', 'Rat').info, undefined);
});

test('creature sprites: a name whose file is a wiki redirect uses the real file', () => {
  A.wikiNeed(['Arthei', 'Bane Lord'], null);
  assert.match(A.bWiki()['Arthei'], /Arachir_the_Ancient_One\.gif$/);
  assert.match(A.bWiki()['Bane Lord'], /Haunted_Treeling\.gif$/);
});
