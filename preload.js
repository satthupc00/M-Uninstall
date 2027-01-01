'use strict';
const { contextBridge, webUtils, ipcRenderer: r } = require('electron');
const names = ['apps', 'icons', 'size', 'folder', 'scan', 'running', 'uninstall', 'stopWait', 'leftovers', 'clean', 'finish', 'history', 'restore', 'settings', 'setSetting', 'trackPick', 'trackStart', 'trackWait', 'trackDone', 'trackEnd', 'trackCancel', 'trackUsed', 'trackWipe', 'version', 'updCheck', 'updGet', 'updProgress'];
contextBridge.exposeInMainWorld('mu', { ...Object.fromEntries(names.map(n => [n, (...a) => r.invoke(n, ...a)])), filePath: f => webUtils.getPathForFile(f) });
