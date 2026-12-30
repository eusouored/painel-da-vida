'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('painel', {
  getConfig: () => ipcRenderer.invoke('cfg:get'),
  setConfig: patch => ipcRenderer.invoke('cfg:set', patch),
  chooseFolder: () => ipcRenderer.invoke('folder:choose'),
  openFolder: () => ipcRenderer.invoke('folder:open'),
  readAll: () => ipcRenderer.invoke('data:readAll'),
  readDoc: key => ipcRenderer.invoke('data:read', key),
  writeGroup: docs => ipcRenderer.invoke('data:writeGroup', docs),
  writeDoc: (key, data) => ipcRenderer.invoke('data:write', key, data),
  deleteDoc: (key, opts) => ipcRenderer.invoke('data:delete', key, opts),
  saveConflictCopy: (key, data) => ipcRenderer.invoke('data:conflict', key, data),
  snapshot: label => ipcRenderer.invoke('data:snapshot', label),
  saveAsset: (buf, type) => ipcRenderer.invoke('asset:save', buf, type),
  deleteAsset: id => ipcRenderer.invoke('asset:delete', id),
  saveFile: (name, buf) => ipcRenderer.invoke('file:save', name, buf),
  searchCovers: (q, kind) => ipcRenderer.invoke('cover:search', q, kind),
  suggestTitles: (q, kind) => ipcRenderer.invoke('cover:suggest', q, kind),
  previewPosters: urls => ipcRenderer.invoke('cover:previews', urls),
  cancelPosterPreviews: () => ipcRenderer.invoke('cover:previews', []),
  bookDetails: id => ipcRenderer.invoke('cover:bookDetails', id),
  fetchCover: (full, fallback) => ipcRenderer.invoke('cover:fetch', full, fallback),
  scanImage: bytes => ipcRenderer.invoke('cover:scan', bytes),
  onChanged: cb => {
    ipcRenderer.removeAllListeners('data:changed');
    ipcRenderer.on('data:changed', (_e, keys) => { if (Array.isArray(keys)) cb(keys.filter(k => typeof k === 'string')); });
  }
});
