// Loads every renderer script (app/js/*.js, shell included) into a sandbox with a do-nothing DOM, so a syntax error, a clashing
// declaration or a crash at load fails the tests (and so the release), and pure functions can be tested in Node.
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'app', 'js');
const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : any(), apply: () => any(), construct: () => any(), set: () => true });
module.exports = function load() {
  const mem = {};
  const ctx = {
    console, setTimeout: () => 0, setInterval: () => 0, clearTimeout() {}, clearInterval() {}, fetch: () => new Promise(() => {}),
    localStorage: { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } },
    document: any(), navigator: any(), Image: function () {}, MutationObserver: function () { return any(); }, Element: class { get innerHTML() { return ''; } set innerHTML(v) {} }, history: any(), location: any(), addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
  };
  ctx.window = ctx; ctx.TextEncoder = TextEncoder; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(dir, '..', 'data.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(dir, '..', 'loot-data.js'), 'utf8'), ctx);
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();
  // one script, so the test can reach let/const declarations
  const code = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n') +
    '\n;({ parseLog, settle, shotNum, shotRows, shotParse, shotStats, num, expAt, SAMPLE, crParse, gearParse, prepMix, prepAdvice, parseKills, bestiNeed, gearScore, setGear: g => { gear = g; }, gearSuggest, lootAll, lootGet, lootFind, lootKills, lootPct, sgPick, sgWants, sgMed, myBuy, mkPay, wikiField, wikiText, wikiTpls, bossInfoParse, wikiTitle, sprOf, SPR_FIX, wikiNeed, bWiki: () => bWiki, itemName, bosstInfo, setMine: (px, st) => { myPx = px; myStat = st; } })';
  return vm.runInContext(code, ctx, { filename: 'app-js-bundle.js' });
}
