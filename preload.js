const {contextBridge,ipcRenderer}=require('electron');
const call=n=>a=>ipcRenderer.invoke(n,a);
contextBridge.exposeInMainWorld('store',{login:call('login'),ask:call('ask'),pull:call('pull'),backups:call('backups'),me:call('me'),face:call('face'),status:call('status'),logout:call('logout'),push:call('push'),update:call('update'),upload:call('upload'),image:call('image'),roblox:call('roblox'),download:call('download'),removeFile:call('removeFile')});
