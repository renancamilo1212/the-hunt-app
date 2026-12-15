/* ================= LIVE DATA & TRACKERS ================= */
const getJ = url => hTrack(url, window.desk && window.desk.get ? window.desk.get(url) : fetch(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }));
const TD = 'https://api.tibiadata.com/v5/', td404 = e => /HTTP 404/.test(String(e && e.message || e)), tdName = n => encodeURIComponent(String(n).trim()).replace(/%20/g, '+'), MK = 'https://api.tibiamarket.top/';  // v4 shuts down 31 Dec 2026; v5 has the same JSON but answers a missing character/world with 404 (v4: 200 with no name)
const ukT = (t, o = { weekday: 'short', hour: '2-digit', minute: '2-digit' }) => new Date(t).toLocaleString('en-GB', { timeZone: 'Europe/London', ...o });
const until = t => { const ms = t - Date.now(); return ms <= 0 ? 'now' : dur(ms / 36e5); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const errMsg = e => esc(String(e && e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''));
const rerun = id => { if (built[id]) run(id); };
const onNow = id => built[id] && !built[id].hidden;
function berlin(t) { const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' }).formatToParts(new Date(t)).forEach(x => p[x.type] = x.value); return p; }
function nextSS(t = Date.now()) { // server save: 10:00 Berlin time, every day
  const p = berlin(t), off = Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(t / 6e4) * 6e4, ss = Date.UTC(+p.year, p.month - 1, +p.day, 10) - off;
  return ss > t ? ss : nextSS(ss + 22 * 36e5);
}
const RASHID = { Sun: 'Carlin', Mon: 'Svargrond', Tue: 'Liberty Bay', Wed: 'Port Hope', Thu: 'Ankrahmun', Fri: 'Darashia', Sat: 'Edron' };
const rashid = t => RASHID[berlin(t - 10 * 36e5).weekday];
/* desktop alerts: the creature/item sprite as the icon, click opens the right tool; sound = Windows default, a short chime, or none */
const wikiImg = p => p ? `https://static.wikia.nocookie.net/tibia/images/${p}/revision/latest?path-prefix=en` : '';
async function pngIcon(url) { // GIF sprite → 64 px PNG (what Windows notifications take), pixels kept sharp
  if (!url || !window.desk || !window.desk.imgData) return '';
  const src = await window.desk.imgData(url);
  return new Promise(ok => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    const k = Math.min(64 / im.naturalWidth, 64 / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; g.drawImage(im, (64 - w) / 2, (64 - h) / 2, w, h); ok(c.toDataURL('image/png')); }; im.onerror = () => ok(''); im.src = src; });
}
function chime() {
  try { const a = chime.a || (chime.a = new AudioContext()), t = a.currentTime;
    [[880, 0], [1320, .12]].forEach(([f, d]) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(.18, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .35); o.connect(g).connect(a.destination); o.start(t + d); o.stop(t + d + .4); });
  } catch (e) {}
}
function notify(title, body, o = {}) {
  toast(title);
  if (kept.alertsOff) return;
  const snd = kept.stSound || 'win'; if (snd === 'chime') chime();
  if (typeof mobLN !== 'undefined' && mobLN) return mobNotify(title, body, o.tool); // Android app
  const d = window.desk;
  if (d && d.notify) { pngIcon(o.icon).catch(() => '').then(icon => d.notify({ title, body: body || '', icon, tool: o.tool || '', silent: snd !== 'win' })).catch(() => {}); return; }
  try { const n = new Notification(title, { body: body || '', silent: snd !== 'win' }); n.onclick = () => window.desk && window.desk.focus && window.desk.focus(); } catch (e) {}
}
