/* ---------- Android notifications (Capacitor LocalNotifications). Does nothing on the desktop. ----------
   App open: notify() shows them straight away. App in the background or closed: Android pauses the page, so boss
   timers and reminders are handed to Android ahead of time and pop on schedule. Coming back, whatever Android already
   showed is marked as done so it doesn't fire twice. Price and friend alerts need the app open (they poll online). */
const mobLN = (() => {
  const C = window.Capacitor; if (!C || !C.isNativePlatform || !C.isNativePlatform()) return null;
  try { return C.registerPlugin ? C.registerPlugin('LocalNotifications') : C.Plugins.LocalNotifications; } catch { return null; }
})();
const MOB_AHEAD = 200000; // ids from here on are the pre-scheduled ones
let mobId = 1;
function mobNotify(title, body, tool) {
  mobLN.schedule({ notifications: [{ id: (mobId++ % 100000) + 1, title, body: body || '', channelId: 'alerts', extra: { tool: tool || '' } }] }).catch(() => {});
}
async function mobCancelAhead() {
  const p = await mobLN.getPending().catch(() => ({ notifications: [] }));
  const old = (p.notifications || []).filter(n => n.id >= MOB_AHEAD).map(n => ({ id: n.id }));
  if (old.length) await mobLN.cancel({ notifications: old }).catch(() => {});
}
async function mobPlan() {
  const now = Date.now(), list = [];
  if (!kept.alertsOff) {
    bosses.forEach(b => { const t = bReady(b); if (!b.notified && t > now) list.push({ t, title: `${b.boss} is ready`, body: `${b.char ? b.char + ' can' : 'You can'} fight ${b.boss} again.`, tool: 'boss' }); });
    rems.forEach(r => { if (!r.notified && r.due > now) list.push({ t: r.due, title: r.label, body: r.char ? `${r.char}: ${r.label.toLowerCase()}.` : '', tool: 'timers' }); });
  }
  await mobCancelAhead();
  list.sort((a, b) => a.t - b.t);
  if (list.length) await mobLN.schedule({ notifications: list.slice(0, 60).map((x, i) => ({ id: MOB_AHEAD + i, title: x.title, body: x.body, channelId: 'alerts', extra: { tool: x.tool }, schedule: { at: new Date(x.t), allowWhileIdle: true } })) }).catch(() => {});
}
function mobBack() { // foreground again (or a cold start): Android already showed what came due while we were away
  const since = store.get('mobHid', 0); if (!since) return;
  const now = Date.now(); let b1 = false, r1 = false;
  bosses.forEach(b => { const t = bReady(b); if (!b.notified && t > since && t <= now) b.notified = b1 = true; });
  rems.forEach(r => { if (!r.notified && r.due > since && r.due <= now) { r1 = true; if (r.repeat === 'ss') r.due = nextSS(); else r.notified = true; } });
  if (b1) saveBosses(); if (r1) saveRems();
  store.set('mobHid', 0); mobCancelAhead();
}
/* Android 14+ turns "Alarms & reminders" off for new installs: without it boss timers can pop minutes late. Ask once. */
async function mobExact() {
  if (!mobLN.checkExactNotificationSetting || store.get('mobExactAsked')) return;
  const s = await mobLN.checkExactNotificationSetting().catch(() => null);
  if (!s || s.exact_alarm === 'granted') return;
  store.set('mobExactAsked', 1);
  if (confirm('Boss timers and reminders can show up a few minutes late unless "Alarms & reminders" is allowed for The Hunt App. Open that setting now?')) mobLN.changeExactNotificationSetting().catch(() => {});
}
if (mobLN) {
  mobLN.requestPermissions().then(() => mobExact()).catch(() => {});
  mobLN.createChannel({ id: 'alerts', name: 'Alerts', description: 'Boss timers, reminders, price and friend alerts', importance: 4, visibility: 1 }).catch(() => {});
  mobLN.addListener('localNotificationActionPerformed', a => { const t = a && a.notification && a.notification.extra && a.notification.extra.tool; if (t) show(t); });
  mobBack();
  document.addEventListener('visibilitychange', () => { if (document.hidden) { store.set('mobHid', Date.now()); mobPlan(); } else mobBack(); });
}
