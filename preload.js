// Safe bridge between the screen and the main process. The screen never sees your API keys.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ivaan', {
  init: () => ipcRenderer.invoke('ivaan:init'),
  pulse: market => ipcRenderer.invoke('ivaan:pulse', market),
  news: () => ipcRenderer.invoke('ivaan:news'),
  events: (market, year, month) => ipcRenderer.invoke('ivaan:events', market, year, month),
  ask: (question, market, ctx) => ipcRenderer.invoke('ivaan:ask', question, market, ctx),
  transcribe: wavArrayBuffer => ipcRenderer.invoke('ivaan:transcribe', wavArrayBuffer),
});
