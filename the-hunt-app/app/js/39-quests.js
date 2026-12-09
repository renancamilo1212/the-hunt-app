/* ---------- Suggested quests: every TibiaWiki quest with an infobox, picked for your level, with a done list per character ---------- */
let qsData = store.get('qsData', null), qsBusy = false, qsErr = '', qsAll = { r: false, u: false, d: store.get('qsDDopen', false) }, qsDone = store.get('qsDone', {});
const qsDec = v => String(v || '').replace(/&#0*39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&'); // wiki text carries HTML entities
const qsNum = v => { const m = String(v || '').match(/\d+/); return m ? +m[0] : 0; };
const qsKey = () => ((me && me.name) || 'you').toLowerCase();
async function qsLoad(force) {
  if (qsBusy || (!force && qsData && qsData.v === 2 && Date.now() - qsData.t < 14 * 864e5)) return;
  qsBusy = true; qsErr = ''; rerun('quests');
  try {
    const W = 'https://tibia.fandom.com/api.php?format=json&formatversion=2&action=query', titles = [], qs = [];
    let cont = '';
    for (let k = 0; k < 6; k++) { // every page using the quest infobox
      const j = await getJ(`${W}&list=embeddedin&eititle=Template:Infobox_Quest&einamespace=0&eilimit=500${cont}`);
      (j.query.embeddedin || []).forEach(p => titles.push(p.title));
      if (!j.continue || !j.continue.eicontinue) break; cont = '&eicontinue=' + encodeURIComponent(j.continue.eicontinue);
    }
    for (let i = 0; i < titles.length; i += 50) {
      const j = await getJ(`${W}&prop=revisions&rvprop=content&rvslots=main&titles=${encodeURIComponent(titles.slice(i, i + 50).join('|'))}`);
      (j.query.pages || []).forEach(p => {
        if (!p.revisions) return; const src = p.revisions[0].slots.main.content, ib = src.match(/\{\{Infobox Quest[\s\S]*?\n\}\}/i); if (!ib) return;
        const f = Object.fromEntries(Object.entries(wikiBox(ib[0])).map(([k, v]) => [k, qsDec(v)])), type = String(f.type || '').toLowerCase(); if (type === 'event' || /^(yes)$/i.test(f.rookgaardquest || '')) return;
        const noImg = v => String(v || '').replace(/\[\[(?:Image|File):[^\]]*\]\]/gi, '');
        const rec = String(f.lvlrec || ''), solo = (rec.match(/(\d+)\+?\s*solo/i) || [])[1];
        qs.push({ page: p.title, name: wikiClean(f.name) || p.title, aka: wikiClean(f.aka).slice(0, 80), where: wikiClean(noImg(f.location)).slice(0, 110),
          lvl: qsNum(f.lvl), rec: qsNum(rec), solo: solo ? +solo : 0, prem: /partial/i.test(f.premium) ? 'partial' : /yes/i.test(f.premium) ? 'yes' : 'no',
          reward: wikiClean(noImg(f.reward)).slice(0, 260), danger: wikiClean(noImg(f.dangers)).slice(0, 170), time: wikiClean(f.timealloc), type,
          team: /\bteam\b|party/i.test(rec + ' ' + (f.lvlnote || '')) || HS_TEAM.test(src.replace(ib[0], '')) });
      });
    }
    qsData = { v: 2, t: Date.now(), qs }; store.set('qsData', qsData);
  } catch (e) { qsErr = errMsg(e); }
  qsBusy = false; rerun('quests');
}
/* ready: you meet the minimum and the recommended level. coming up: recommended is above you but within reach (or you can start it now). */
function qsRank(qs, L, V, c, o = {}) {
  const done = qsDone[o.key || qsKey()] || {}, q0 = String(o.q || '').toLowerCase(), ready = [], up = [];
  qs.forEach(q => {
    if (o.hideDone && done[q.page]) return; if (o.free && q.prem === 'yes') return;
    if (q0 && !(q.name + ' ' + q.aka + ' ' + q.reward + ' ' + q.where).toLowerCase().includes(q0)) return;
    const rec = q.rec || q.lvl, S = q.solo || (rec ? hsSoloLv(rec, V, c) : 0), x = { q, rec, S, done: !!done[q.page] };
    if (q.lvl <= L && rec <= L) { x.why = !rec || L >= S ? 'fine solo at your level' : `bring a team (solo ~${S})`; ready.push(x); }
    else if (q.lvl <= L + 60 || rec <= L + 60) { x.why = q.lvl <= L ? `you can start it now, recommended ${rec}+` : `opens at level ${q.lvl}`; up.push(x); }
  });
  return { ready: ready.sort((a, b) => a.done - b.done || b.rec - a.rec), up: up.sort((a, b) => a.rec - b.rec) };
}
const qsTable = rows => `<table><thead><tr><th>Quest</th><th class="n">Level</th><th>Reward</th><th>Done</th></tr></thead><tbody>${rows.map(x => `<tr${x.done ? ' style="opacity:.5"' : ''}>
  <td><b>${esc(x.q.name)}</b>${x.q.prem === 'yes' ? ' <small class="tag">premium</small>' : ''}${x.q.team ? ' <small class="tag">team</small>' : ''}${x.q.type && x.q.type !== 'quest' ? ` <small class="note">· ${esc(x.q.type === 'mwc' ? 'mini world change' : x.q.type)}</small>` : ''}${x.q.aka ? `<br><small class="note">aka ${esc(x.q.aka)}</small>` : ''}<br><small class="note">${esc(x.why)}</small>${x.q.where ? `<br><small class="note">Where: ${esc(x.q.where)}</small>` : ''}${x.q.danger ? `<br><small class="note">Dangers: ${esc(x.q.danger)}</small>` : ''}
    <div class="lnk"><a class="btn sm yt" href="${esc(ytUrl(`tibia ${x.q.name} guide`))}" target="_blank" rel="noopener" title="YouTube guides (opens your browser)">▶ Watch</a><a class="btn sm" href="${esc(wikiUrl(x.q.page))}" target="_blank" rel="noopener" title="TibiaWiki walkthrough">Wiki</a></div></td>
  <td class="n">${x.q.lvl ? x.q.lvl + '+' : '–'}${x.rec && x.rec !== x.q.lvl ? `<br><small class="note">rec ${x.rec}+</small>` : ''}${x.S ? `<br><small class="note">solo ~${x.S}</small>` : ''}</td>
  <td><small>${esc(x.q.reward || '–')}</small>${x.q.time ? `<br><small class="note">Takes ${esc(x.q.time)}</small>` : ''}</td>
  <td><label class="ctl"><input type="checkbox" data-qd="${esc(x.q.page)}"${x.done ? ' checked' : ''} aria-label="Done: ${esc(x.q.name)}"></label></td></tr>`).join('')}</tbody></table>`;
tool('quests', 'Live', 'Suggested quests', `
<p class="lead">Quests you can do at your level, from every quest on TibiaWiki: rewards, where it starts, what's dangerous, and whether to bring a team. Tick the ones you've done and they move to the Done list on the right (one list per character).</p>
<div class="card"><div class="g2">
  <div><label for="qsV">Your vocation</label><select id="qsV" data-keep>${opts(VOCS, 'knight')}</select></div>
  <div><label for="qsL">Your level</label><input id="qsL" type="number" min="1" value="300" data-keep></div>
  <div><label for="qsQ">Search</label><input id="qsQ" placeholder="Name, reward or place (e.g. outfit, Thais)" data-keep></div>
  <div><label for="qsC">Solo comfort</label><select id="qsC" data-keep><option value="safe">Safe: well past the level</option><option value="normal" selected>Normal</option><option value="push">Pushing it</option></select></div></div>
  <div class="row" style="margin-top:8px"><label class="ctl"><input type="checkbox" id="qsHD" data-keep checked> Hide done</label><label class="ctl"><input type="checkbox" id="qsF" data-keep> Free account (hide premium-only)</label></div>
  <div class="row" id="qsChars" style="margin-top:8px"></div></div>
<div class="qwrap"><aside class="qside"><div class="card" id="qsDoneC"></div></aside>
<div class="qmain"><div class="card" id="qsReady"></div>
<div class="card" id="qsUp"></div></div></div>
<p class="note" id="qsFoot"></p>`, () => {
  if (!kept.qsL && me && me.level) { $('qsL').value = me.level; if (me.voc) $('qsV').value = vocKey(me.voc) || $('qsV').value; }
  const known = Object.values(chars).filter(x => x.level).slice(0, 8);
  $('qsChars').innerHTML = known.length ? '<small class="note" style="width:100%">Fill from a character:</small>' + known.map(x => `<button class="btn sm" data-qc="${esc(x.name)}">${esc(x.name)} (${x.level})</button>`).join('') : '';
  $('qsChars').querySelectorAll('[data-qc]').forEach(b => b.onclick = () => { const x = Object.values(chars).find(v => v.name === b.dataset.qc);
    $('qsL').value = kept.qsL = String(x.level); $('qsV').value = kept.qsV = vocKey(x.voc) || $('qsV').value; store.set('inputs', kept); run('quests'); });
  if (!qsData && !qsBusy && !qsErr) qsLoad(); else if (qsData && (qsData.v !== 2 || Date.now() - qsData.t > 14 * 864e5) && !qsBusy) qsLoad();
  if (!qsData) { $('qsReady').innerHTML = `<h2>Ready for you</h2>${qsErr ? `<p class="err">Could not reach TibiaWiki: ${qsErr}</p><button class="btn sm" id="qsRef">Try again</button>` : '<p class="note">Fetching every quest from TibiaWiki (about 20 requests, every two weeks)…</p>'}`; $('qsUp').innerHTML = ''; $('qsFoot').textContent = ''; if ($('qsRef')) $('qsRef').onclick = () => qsLoad(true); return; }
  const L = Math.max(1, val('qsL')), V = $('qsV').value, who = (me && me.name) || 'you',
    { ready, up } = qsRank(qsData.qs, L, V, $('qsC').value, { hideDone: $('qsHD').checked, free: $('qsF').checked, q: $('qsQ').value.trim() });
  const nDone = Object.keys(qsDone[qsKey()] || {}).length;
  const part = (id, k, title, rows, empty) => { const n = qsAll[k] ? rows.length : 15;
    $(id).innerHTML = `<h2>${title} <small class="note">${rows.length} quest${rows.length === 1 ? '' : 's'}</small></h2>${rows.length ? qsTable(rows.slice(0, n)) : `<p class="note">${empty}</p>`}${rows.length > 15 ? `<button class="btn sm" data-qall="${k}">${qsAll[k] ? 'Show the first 15' : `Show all ${rows.length}`}</button>` : ''}`; };
  part('qsReady', 'r', `Ready for you · level ${L} ${esc(V)}`, ready, 'Nothing matches. Try clearing the search or unticking Hide done.');
  part('qsUp', 'u', 'Coming up', up, 'Nothing in the next 60 levels.');
  const dm = qsDone[qsKey()] || {}, doneRows = qsData.qs.filter(q => dm[q.page]).sort((a, b) => dm[b.page] - dm[a.page]).map(q => ({ q, rec: q.rec || q.lvl, S: 0, done: true, why: 'Ticked done ' + ukT(dm[q.page], { day: '2-digit', month: 'short', year: 'numeric' }) }));
  $('qsDoneC').innerHTML = `<h2>Done <small class="note">${doneRows.length} · ${esc(who)}</small></h2>${doneRows.length ? `<details id="qsDD"${qsAll.d ? ' open' : ''}><summary>Show them</summary><ul class="qdl">${doneRows.map(x => `<li><label class="ctl"><input type="checkbox" checked data-qd="${esc(x.q.page)}" aria-label="Done: ${esc(x.q.name)}. Untick to put it back"> <span>${esc(x.q.name)}</span></label><small class="note">${esc(x.why.replace('Ticked done ', ''))}</small></li>`).join('')}</ul><p class="note">Untick one to put it back in the lists.</p></details>` : '<p class="note">Quests you tick land here. Each character has its own list.</p>'}`;
  $('qsFoot').innerHTML = `${nDone ? `${nDone} quest${nDone === 1 ? '' : 's'} ticked done for ${esc(who)}. ` : ''}Levels are TibiaWiki's minimum and recommended levels. TibiaWiki has no solo/team field, so “solo ~” uses the same margin as Suggested hunts (×1.3 knights, paladins and monks, ×1.4 sorcerers, ×1.6 druids) unless the page gives its own solo level; <small class="tag">team</small> means the page's text mentions a team. Bosses at the end of a quest often need one regardless. ${qsData.qs.length} quests, fetched ${ukT(qsData.t)}. <button class="btn sm" id="qsRef">Refresh from TibiaWiki</button>`;
  $('qsRef').onclick = () => qsLoad(true);
  if ($('qsDD')) $('qsDD').ontoggle = () => { qsAll.d = $('qsDD').open; store.set('qsDDopen', qsAll.d); };
  document.querySelectorAll('#v-quests [data-qall]').forEach(b => b.onclick = () => { qsAll[b.dataset.qall] = !qsAll[b.dataset.qall]; run('quests'); });
  document.querySelectorAll('#v-quests [data-qd]').forEach(b => b.onchange = () => { const k = qsKey(), d = qsDone[k] || (qsDone[k] = {}); if (b.checked) d[b.dataset.qd] = Date.now(); else delete d[b.dataset.qd]; store.set('qsDone', qsDone); run('quests'); });
}, () => {});
