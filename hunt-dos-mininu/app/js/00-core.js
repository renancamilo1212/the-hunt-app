const $ = id => document.getElementById(id);
const D = window.DATA;
const gp = n => isFinite(n) ? Math.round(n).toLocaleString('en-GB') : '–';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('hdm.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('hdm.' + k, JSON.stringify(v)); } catch (e) {} },
};
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 1400); }
async function copy(t) {
  try { if (window.desk) await window.desk.writeClip(t); else await navigator.clipboard.writeText(t); toast('Copied'); }
  catch (e) { toast('Could not copy'); }
}
async function readClip() { if (window.desk) return window.desk.readClip(); return navigator.clipboard.readText(); }
const fig = (l, x, c = '') => `<div class="fig"><small>${l}</small><div class="big ${c}">${x}</div></div>`;
const num = s => parseInt(String(s).replace(/[^\d-]/g, ''), 10) || 0;
const val = id => { const e = $(id); return e ? (+e.value || 0) : 0; };
const dur = h => { if (!isFinite(h)) return '–'; const m = Math.round(h * 60), d = Math.floor(m / 1440), hh = Math.floor(m % 1440 / 60), mm = m % 60; return (d ? d + 'd ' : '') + (d || hh ? hh + 'h ' : '') + mm + 'm'; };
const at = h => new Date(Date.now() + h * 3600e3).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
const expAt = L => { const l = L - 1; return (50 * l ** 3 - 150 * l ** 2 + 400 * l) / 3; };
const opts = (list, sel) => list.map(([v, t]) => `<option value="${v}"${v == sel ? ' selected' : ''}>${t}</option>`).join('');
const VOCS = [['knight', 'Knight'], ['paladin', 'Paladin'], ['sorcerer', 'Sorcerer'], ['druid', 'Druid'], ['monk', 'Monk']];
const SKILLS = [['ml', 'Magic level'], ['melee', 'Melee (axe/club/sword)'], ['fist', 'Fist (monk)'], ['dist', 'Distance'], ['shield', 'Shielding']];

/* errors go to the log file (Settings → Diagnostics) */
const logE = (src, m) => { try { if (window.desk && window.desk.logWrite) window.desk.logWrite(src, m); } catch (e) {} };
window.addEventListener('error', e => logE('renderer', `${e.message} @ ${String(e.filename).split('/').pop()}:${e.lineno}:${e.colno}${e.error && e.error.stack ? '\n' + e.error.stack : ''}`));
window.addEventListener('unhandledrejection', e => logE('renderer', 'unhandled: ' + (e.reason && e.reason.stack || e.reason)));

/* data health: last answer from each online source */
const SRC = { 'api.tibiadata.com': 'TibiaData', 'api.tibiamarket.top': 'TibiaMarket', 'tibia.fandom.com': 'TibiaWiki' };
const health = store.get('health', {});
function hTrack(url, p) {
  let s = ''; try { s = SRC[new URL(url).hostname] || ''; } catch (e) {}
  if (!s) return p;
  const h = health[s] = health[s] || {}, done = ok => e => { if (ok) { h.ok = Date.now(); h.err = ''; } else { h.bad = Date.now(); h.err = String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '').slice(0, 120); } store.set('health', health); if (window.healthDot) healthDot(); };
  p.then(done(true), done(false)); return p;
}

/* remembered inputs: any [data-keep] element */
const kept = store.get('inputs', {});
function keep(root, fn) {
  root.querySelectorAll('[data-keep]').forEach(e => {
    const k = e.id;
    if (kept[k] != null) { if (e.type === 'checkbox') e.checked = kept[k]; else e.value = kept[k]; }
    e.addEventListener('input', () => { kept[k] = e.type === 'checkbox' ? e.checked : e.value; store.set('inputs', kept); fn(); });
  });
}
