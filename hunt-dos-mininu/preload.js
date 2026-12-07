const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desk', {
  readClip: () => ipcRenderer.invoke('clip:read'),
  writeClip: (t) => ipcRenderer.invoke('clip:write', t),
  togglePin: () => ipcRenderer.invoke('pin:toggle'),
  getPin: () => ipcRenderer.invoke('pin:get'),
  get: (url) => ipcRenderer.invoke('net:get', url),
  marketItems: (force) => ipcRenderer.invoke('market:items', !!force),
  focus: () => ipcRenderer.invoke('win:focus'),
  wikiPaths: (names) => ipcRenderer.invoke('wiki:paths', names),
  shotInfo: () => ipcRenderer.invoke('shot:info'),
  shotList: () => ipcRenderer.invoke('shot:list'),
  shotOcr: (name) => ipcRenderer.invoke('shot:ocr', name),
  onShotEvent: (cb) => { ipcRenderer.on('shot:event', (_e, r) => cb('event', r)); ipcRenderer.on('shot:boss', (_e, r) => cb('boss', r)); },
  onClip: (cb) => ipcRenderer.on('clip:analyser', (_e, t) => cb(t)),
  autoStart: (on) => ipcRenderer.invoke('app:autostart', on),
  exportData: (json) => ipcRenderer.invoke('data:export', json),
  importData: () => ipcRenderer.invoke('data:import'),
  profData: () => ipcRenderer.invoke('prof:data'),
  imgData: (url) => ipcRenderer.invoke('net:img', url),
  shotLatest: () => ipcRenderer.invoke('shot:latest'),
  onShot: (cb) => { ipcRenderer.on('shot:start', (_e, n) => cb('start', n)); ipcRenderer.on('shot:read', (_e, r) => cb('read', r)); ipcRenderer.on('shot:error', (_e, r) => cb('error', r)); }
});
