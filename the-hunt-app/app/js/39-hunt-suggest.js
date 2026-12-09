/* ---------- Suggested hunts: every TibiaWiki hunting place, picked for a level, solo and duo ---------- */
let hsData = store.get('hsData', null), hsBusy = false, hsErr = '', hsAll = { s: false, d: false };
const HS_TEAM = /\b(duos?|team ?hunts?|in (?:a |small )?teams?|teams of|with a team|a team of|good hunting team|part(?:y|ies)|hunting groups?)\b/i; // the page's own text says it suits a group
async function hsLoad(force) {
  if (hsBusy || (!force && hsData && Date.now() - hsData.t < 7 * 864e5)) return;
  hsBusy = true; hsErr = ''; rerun('hsug');
  try {
    const W = 'https://tibia.fandom.com/api.php?format=json&formatversion=2&action=query', titles = [], spots = [];
    let cont = '';
    for (let k = 0; k < 4; k++) {
      const j = await getJ(`${W}&list=categorymembers&cmtitle=Category:Hunting_Places&cmnamespace=0&cmlimit=500${cont}`);
      (j.query.categorymembers || []).forEach(p => titles.push(p.title));
      if (!j.continue || !j.continue.cmcontinue) break; cont = '&cmcontinue=' + encodeURIComponent(j.continue.cmcontinue);
    }
    for (let i = 0; i < titles.length; i += 50) {
      const j = await getJ(`${W}&prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(titles.slice(i, i + 50).join('|'))}`);
      (j.query.pages || []).forEach(p => {
        if (!p.revisions) return; const src = p.revisions[0].slots.main.content, f = wikiBox(src);
        if (!/Infobox Hunt/i.test(src) || /no vocation/i.test(f.vocation || '') || f.status === 'event') return;
        const body = src.replace(/\{\{Infobox Hunt[\s\S]*?\n\}\}/i, '');
        spots.push({ page: p.title, name: f.name ? wikiClean(f.name) : p.title, city: wikiClean(f.city), where: wikiClean(f.location).replace(/[.,\s]+$/, ''),
          lk: +wikiClean(f.lvlknights) || 0, lp: +wikiClean(f.lvlpaladins) || 0, lm: +wikiClean(f.lvlmages) || 0, exp: +f.expstar || 0, loot: +f.lootstar || 0,
          best: ['bestloot', 'bestloot2', 'bestloot3'].map(k => wikiClean(f[k])).filter(Boolean), team: HS_TEAM.test(body) });
      });
    }
    hsData = { t: Date.now(), spots }; store.set('hsData', hsData);
  } catch (e) { hsErr = errMsg(e); }
  hsBusy = false; rerun('hsug');
}
/* TibiaWiki's levels are bare minimums (often with a team), so solo wants a margin on top: bigger for mages, biggest for druids.
   comfort: safe / normal / push scales that margin. duo = each of you at about the wiki level, or the page says it suits teams. */
const HS_VF = { knight: 1.3, paladin: 1.3, monk: 1.3, sorcerer: 1.4, druid: 1.6 }, HS_C = { safe: [1.2, 1.15], normal: [1, 1], push: [.8, .85] };
const hsSoloLv = (r, V, c = 'normal') => Math.round(r * (HS_VF[V] || 1.3) * (HS_C[c] || HS_C.normal)[0] / 5) * 5;
function hsRank(spots, L, V, P, PL, c = 'normal') {
  const hs = store.get('hunts', []), solo = [], duo = [], dk = (HS_C[c] || HS_C.normal)[1];
  spots.forEach(s => {
    const r = spotRec(s, V), pr = spotRec(s, P); if (!r) return;
    const S = hsSoloLv(r, V, c); if (L > S * 2.2) return; // long outgrown
    const my = huntMine(s.name, hs), base = s.exp * 1.3 + s.loot + (my ? 1.5 : 0);
    if (L >= S) solo.push({ s, r, S, my, why: L > S * 1.6 ? 'easy for you now' : 'comfortable solo at your level', score: base + 4 * S / L });
    if (L >= r * dk && PL >= pr * dk && (L < S || (s.team && L < S * 1.5))) {
      duo.push({ s, r, pr, S, my, why: L < S ? `tough solo for now (comfortable from ~${S}), fine as a duo` + (s.team ? ', and the wiki says it suits teams' : '') : 'the wiki says it suits teams', score: base + (s.team ? 2 : 0) + 4 - 6 * Math.abs(r / L - 1) });
    }
  });
  return { solo: solo.sort((a, b) => b.score - a.score), duo: duo.sort((a, b) => b.score - a.score) };
}
const hsTable = (rows, V, P, duo) => `<table><thead><tr><th>Spot</th><th class="n">Level</th><th>Exp</th><th>Loot</th><th>Your history</th></tr></thead><tbody>${rows.map((x, i) => `<tr${i ? '' : ' class="best"'}>
  <td><b>${esc(x.s.name)}</b>${x.s.city ? ` <small class="note">· ${esc(x.s.city)}</small>` : ''}${x.s.team ? ' <small class="tag">team</small>' : ''}<br><small class="note">${esc(x.why)}</small>${x.s.best.length ? `<br><small class="note">Best loot: ${esc(x.s.best.join(', '))}</small>` : ''}<div class="lnk"><a class="btn sm yt" href="${esc(ytUrl(`tibia ${x.s.name} hunt ${duo ? 'duo' : V}`))}" target="_blank" rel="noopener" title="YouTube videos of ${esc(x.s.name)} (opens your browser)">▶ Watch</a><a class="btn sm" href="${esc(wikiUrl(x.s.page))}" target="_blank" rel="noopener" title="TibiaWiki page: map, creatures, tips">Wiki</a><button class="btn sm pri" data-pp="${esc(x.s.page)}" title="Creatures here, what to wear and hit with">Prep</button></div></td>
  <td class="n">${x.r}+<br><small class="note">solo ~${x.S}</small>${duo && P !== V && x.pr !== x.r ? `<br><small class="note">${esc(P)} ${x.pr}+</small>` : ''}</td>
  <td>${stars(x.s.exp)}</td><td>${stars(x.s.loot)}</td>
  <td>${x.my ? `<b class="${x.my.ph < 0 ? 'neg' : 'pos'}">${gp(x.my.ph)}/h</b><br><small class="note">${x.my.n} hunt${x.my.n > 1 ? 's' : ''}${x.my.xh > 0 ? ` · ${gp(x.my.xh)} exp/h` : ''}</small>` : '<small class="note">–</small>'}</td></tr>`).join('')}</tbody></table>`;
tool('hsug', 'Live', 'Suggested hunts', `
<p class="lead">Hunting places for your level, split into solo and duo. Every hunting place on TibiaWiki, matched to its recommended level for your vocation and ranked by its exp and loot rating, with your own Hunt history where you've been.</p>
<div class="card"><div class="g2">
  <div><label for="hsV">Your vocation</label><select id="hsV" data-keep>${opts(VOCS, 'knight')}</select></div>
  <div><label for="hsL">Your level</label><input id="hsL" type="number" min="1" value="300" data-keep></div>
  <div><label for="hsP">Duo partner</label><select id="hsP" data-keep>${opts(VOCS, 'druid')}</select></div>
  <div><label for="hsPL">Partner level <small class="note">(blank = yours)</small></label><input id="hsPL" type="number" min="1" placeholder="same as yours" data-keep></div>
  <div><label for="hsC">Solo comfort</label><select id="hsC" data-keep><option value="safe">Safe: well past the level</option><option value="normal" selected>Normal</option><option value="push">Pushing it</option></select></div></div>
  <div class="row" id="hsChars" style="margin-top:8px"></div></div>
<div class="card" id="hsSolo"></div>
<div class="card" id="hsDuo"></div>
<p class="note" id="hsFoot"></p>`, () => {
  if (!kept.hsL && me && me.level) { $('hsL').value = me.level; if (me.voc) $('hsV').value = vocKey(me.voc) || $('hsV').value; }
  const known = Object.values(chars).filter(x => x.level).slice(0, 8);
  $('hsChars').innerHTML = known.length ? '<small class="note" style="width:100%">Fill from a character:</small>' + known.map(x => `<button class="btn sm" data-hc="${esc(x.name)}">${esc(x.name)} (${x.level})</button>`).join('') : '';
  $('hsChars').querySelectorAll('[data-hc]').forEach(b => b.onclick = () => { const x = Object.values(chars).find(v => v.name === b.dataset.hc);
    $('hsL').value = kept.hsL = String(x.level); $('hsV').value = kept.hsV = vocKey(x.voc) || $('hsV').value; store.set('inputs', kept); run('hsug'); });
  if (!hsData && !hsBusy && !hsErr) hsLoad(); else if (hsData && Date.now() - hsData.t > 7 * 864e5 && !hsBusy) hsLoad();
  const msg = t => { $('hsSolo').innerHTML = `<h2>Solo</h2>${t}`; $('hsDuo').innerHTML = ''; $('hsFoot').textContent = ''; };
  if (!hsData) { msg(hsErr ? `<p class="err">Could not reach TibiaWiki: ${hsErr}</p><button class="btn sm" id="hsRef">Try again</button>` : '<p class="note">Fetching every hunting place from TibiaWiki (about 10 requests, once a week)…</p>'); if ($('hsRef')) $('hsRef').onclick = () => hsLoad(true); return; }
  const L = Math.max(1, val('hsL')), V = $('hsV').value, P = $('hsP').value, PL = Math.max(1, val('hsPL') || L), C = $('hsC').value, { solo, duo } = hsRank(hsData.spots, L, V, P, PL, C);
  const part = (id, title, rows, d, empty) => { const n = hsAll[d ? 'd' : 's'] ? rows.length : 12;
    $(id).innerHTML = `<h2>${title} <small class="note">${rows.length} spot${rows.length === 1 ? '' : 's'}</small></h2>${rows.length ? hsTable(rows.slice(0, n), V, P, d) : `<p class="note">${empty}</p>`}${rows.length > 12 ? `<button class="btn sm" data-hall="${d ? 'd' : 's'}">${hsAll[d ? 'd' : 's'] ? 'Show the top 12' : `Show all ${rows.length}`}</button>` : ''}`; };
  part('hsSolo', `Solo · level ${L} ${esc(V)}`, solo, false, 'Nothing on TibiaWiki fits your level for solo yet.');
  part('hsDuo', `Duo · ${esc(V)} ${L} + ${esc(P)} ${PL}`, duo, true, 'Nothing on TibiaWiki is above your solo level with a partner in range, so the solo list covers you. Hunting those as a duo is just faster.');
  $('hsFoot').innerHTML = `TibiaWiki gives each spot a recommended level per vocation and 1–5 star ratings, but no solo or duo field, and its levels are bare minimums. Solo = you're past that level by a margin (×1.3 knights, paladins and monks, ×1.4 sorcerers, ×1.6 druids; Solo comfort scales it), shown as “solo ~”. Duo = each of you is about at the wiki level, or the page's text says it suits teams (marked <small class="tag">team</small>). ${hsData.spots.length} hunting places, fetched ${ukT(hsData.t)}. <button class="btn sm" id="hsRef">Refresh from TibiaWiki</button>`;
  $('hsRef').onclick = () => hsLoad(true);
  document.querySelectorAll('#v-hsug [data-hall]').forEach(b => b.onclick = () => { hsAll[b.dataset.hall] = !hsAll[b.dataset.hall]; run('hsug'); });
  document.querySelectorAll('#v-hsug [data-pp]').forEach(b => b.onclick = () => prepSpot(b.dataset.pp));
}, () => {});
