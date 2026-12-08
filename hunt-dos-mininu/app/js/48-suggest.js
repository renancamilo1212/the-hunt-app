/* ---------- Tibia-style suggestion lists ----------
   Windows draws <datalist> popups itself (white, unstylable). Every input with list="…" is taken over:
   the tools keep filling their <datalist>, this reads it and shows its own dropdown instead. */
(() => {
  const box = document.createElement('div'); box.id = 'sug'; box.className = 'sug'; box.setAttribute('role', 'listbox'); box.hidden = true; document.body.appendChild(box);
  let inp = null, hits = [], sel = -1;
  const adopt = root => (root.querySelectorAll ? root.querySelectorAll('input[list]') : []).forEach(i => { i.dataset.sl = i.getAttribute('list'); i.removeAttribute('list'); i.setAttribute('autocomplete', 'off'); i.setAttribute('aria-autocomplete', 'list'); });
  adopt(document);
  new MutationObserver(ms => ms.forEach(m => { if (m.type === 'attributes') { if (m.target.matches && m.target.matches('input[list]')) adopt(m.target.parentNode || document); } else m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches('input[list]')) adopt(n.parentNode); else adopt(n); } }); }))
    .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['list'] });
  const opts = i => { const dl = document.getElementById(i.dataset.sl); return dl ? [...dl.options].map(o => ({ v: o.value, l: o.label && o.label !== o.value ? o.label : (o.textContent || '').trim() !== o.value ? (o.textContent || '').trim() : '' })).filter(o => o.v) : []; };
  const close = () => { box.hidden = true; hits = []; sel = -1; if (inp) inp.setAttribute('aria-expanded', 'false'); };
  function open(i, all) {
    inp = i; const q = i.value.trim().toLowerCase(), seen = new Set();
    const list = opts(i).filter(o => { const k = o.v.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
    hits = (q && !all ? list.map(o => { const v = o.v.toLowerCase(); return { o, s: v === q ? 0 : v.startsWith(q) ? 1 : v.includes(' ' + q) ? 2 : v.includes(q) ? 3 : 9 }; }).filter(x => x.s < 9).sort((a, b) => a.s - b.s || a.o.v.length - b.o.v.length).map(x => x.o) : list).slice(0, 12);
    if (!hits.length || (hits.length === 1 && hits[0].v.toLowerCase() === q)) return close();
    sel = -1;
    box.innerHTML = hits.map((o, k) => `<div class="si" role="option" data-k="${k}"><span>${esc(o.v)}</span>${o.l ? `<small>${esc(o.l)}</small>` : ''}</div>`).join('');
    const r = i.getBoundingClientRect(), below = innerHeight - r.bottom;
    box.style.left = r.left + 'px'; box.style.width = r.width + 'px';
    if (below < 200 && r.top > below) { box.style.top = ''; box.style.bottom = (innerHeight - r.top + 2) + 'px'; } else { box.style.bottom = ''; box.style.top = (r.bottom + 2) + 'px'; }
    box.hidden = false; i.setAttribute('aria-expanded', 'true');
  }
  const mark = () => box.querySelectorAll('.si').forEach((e, k) => { e.classList.toggle('on', k === sel); e.setAttribute('aria-selected', k === sel); if (k === sel) e.scrollIntoView({ block: 'nearest' }); });
  const pick = k => { const o = hits[k]; if (!o || !inp) return; inp.value = o.v; close(); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); inp.dispatchEvent(new CustomEvent('sugpick', { bubbles: true, detail: o.v })); }; // a tool can act on a pick (Hunt prep runs it)
  document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.sl && e.isTrusted) open(e.target); });
  document.addEventListener('mousedown', e => { const si = e.target.closest && e.target.closest('#sug .si'); if (si) { e.preventDefault(); pick(+si.dataset.k); return; } if (e.target.dataset && e.target.dataset.sl) { if (box.hidden || inp !== e.target) setTimeout(() => open(e.target, !e.target.value)); else close(); } else if (!box.contains(e.target)) close(); });
  document.addEventListener('mousemove', e => { const si = e.target.closest && e.target.closest('#sug .si'); if (si && +si.dataset.k !== sel) { sel = +si.dataset.k; mark(); } });
  document.addEventListener('keydown', e => {
    const i = e.target; if (!i.dataset || !i.dataset.sl) return;
    if (e.key === 'ArrowDown') { if (box.hidden) open(i, !i.value); else { sel = Math.min(hits.length - 1, sel + 1); mark(); } e.preventDefault(); }
    else if (e.key === 'ArrowUp' && !box.hidden) { sel = Math.max(0, sel - 1); mark(); e.preventDefault(); }
    else if (e.key === 'Enter' && !box.hidden && sel >= 0) { pick(sel); e.preventDefault(); e.stopImmediatePropagation(); }
    else if (e.key === 'Escape' && !box.hidden) { close(); e.stopPropagation(); }
    else if (e.key === 'Tab') close();
  }, true);
  document.addEventListener('focusout', e => { if (e.target === inp) setTimeout(() => { if (document.activeElement !== inp) close(); }, 120); });
  addEventListener('resize', close); document.addEventListener('scroll', e => { if (!box.contains(e.target)) close(); }, true);
})();
