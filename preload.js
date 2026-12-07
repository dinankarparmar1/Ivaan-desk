// Safe bridge between the screen and the main process. The screen never sees your API keys.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('friday', {
  init: () => ipcRenderer.invoke('friday:init'),
  pulse: market => ipcRenderer.invoke('friday:pulse', market),
  news: () => ipcRenderer.invoke('friday:news'),
  events: (market, year, month) => ipcRenderer.invoke('friday:events', market, year, month),
  ask: (question, market, ctx) => ipcRenderer.invoke('friday:ask', question, market, ctx),
  transcribe: wavArrayBuffer => ipcRenderer.invoke('friday:transcribe', wavArrayBuffer),
});
