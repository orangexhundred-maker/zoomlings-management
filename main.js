const {app,BrowserWindow,ipcMain,Menu,shell,dialog,Tray,nativeImage,safeStorage}=require('electron'),path=require('path'),fs=require('fs'),api=require('./auth');
app.on('web-contents-created',(e,w)=>{w.on('will-navigate',ev=>ev.preventDefault());w.setWindowOpenHandler(()=>({action:'deny'}))});
if(!app.requestSingleInstanceLock())app.quit();else app.whenReady().then(()=>{Menu.setApplicationMenu(null);app.setAppUserModelId('local.studiodesk');
const win=new BrowserWindow({width:1320,height:840,minWidth:860,minHeight:560,title:'Zoomlings Management',icon:path.join(__dirname,'icon.png'),backgroundColor:'#14161a',
webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,devTools:!app.isPackaged,backgroundThrottling:false}});
// Stay signed in across an update restart only: an encrypted token, deleted as soon as it is read
const resume=path.join(app.getPath('userData'),'resume');
(async()=>{try{if(fs.existsSync(resume)){const t=safeStorage.decryptString(fs.readFileSync(resume));fs.unlinkSync(resume);await api.resume(t);return await win.loadFile('index.html')}}catch(e){console.log(e.message)}await win.loadFile('login.html')})();
// Closing hides to the tray so reminders keep working
let quitting=false;const show=()=>{if(win.isMinimized())win.restore();win.show();win.focus()};
const tray=new Tray(nativeImage.createFromPath(path.join(__dirname,'icon.png')).resize({width:16}));
tray.setToolTip('Zoomlings Management');tray.setContextMenu(Menu.buildFromTemplate([{label:'Open',click:show},{label:'Quit',click:()=>app.quit()}]));tray.on('click',show);
win.on('close',e=>{if(!quitting){e.preventDefault();win.hide()}});app.on('before-quit',()=>{quitting=true});app.on('second-instance',show);
const handle=(n,f)=>ipcMain.handle(n,async(e,a)=>{if(!e.senderFrame.url.startsWith('file:'))throw Error('Blocked');return f(a)});
handle('login',async()=>{await api.login(u=>shell.openExternal(u));await win.loadFile('index.html');
if(win.isMinimized())win.restore();win.setAlwaysOnTop(true);win.show();win.focus();win.setAlwaysOnTop(false)});
handle('me',api.me);handle('ask',api.ask);handle('logout',async()=>{await api.logout();await win.loadFile('login.html')});
const dir=path.join(app.getPath('userData'),'backups');
// One importable backup per day, newest 14 kept (the free database has none)
const backup=rows=>{const file=path.join(dir,new Date().toISOString().slice(0,10)+'.json');if(!rows.length||fs.existsSync(file))return;
const d={settings:{theme:'dark',accent:'#2383e2'},log:[]};for(const c of ['Assets','Players','Releases','Inbox','Trash','My Trash','Projects','Tasks','Announcements','Changelog','My Tasks','Notes'])d[c]=rows.filter(r=>r.collection===c).map(r=>({...r.data,id:r.id}));
fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file,JSON.stringify(d));for(const old of fs.readdirSync(dir).sort().slice(0,-14))fs.unlinkSync(path.join(dir,old))};
handle('pull',async()=>{const rows=await api.pull();try{backup(rows)}catch(e){console.log(e.message)}return rows});
handle('backups',()=>{fs.mkdirSync(dir,{recursive:true});return shell.openPath(dir)});handle('push',api.push);
let upd={state:'idle'},check=()=>{},install=()=>{};
handle('update',a=>{if(a=='check')check();if(a=='install')install();return {...upd,version:app.getVersion(),packaged:app.isPackaged}});handle('upload',api.upload);
handle('roblox',async id=>{if(!/^\d{1,15}$/.test(id))throw Error('Bad user ID');
const u=await fetch('https://users.roblox.com/v1/users/'+id);if(u.status==404)return {missing:true};if(!u.ok)throw Error('Roblox lookup failed');
const j=await u.json(),out={name:j.displayName,username:j.name};
try{const t=await (await fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${id}&size=150x150&format=Png`)).json(),src=new URL(t.data[0].imageUrl);
if(src.protocol=='https:'&&src.hostname.endsWith('.rbxcdn.com'))out.avatar='data:image/png;base64,'+Buffer.from(await (await fetch(src)).arrayBuffer()).toString('base64')}catch(e){console.log(e.message)}
return out});
handle('image',async p=>{const type={png:'png',jpg:'jpeg',jpeg:'jpeg',gif:'gif',webp:'webp'}[String(p).split('.').pop().toLowerCase()];if(!type)throw Error('Not an image');return `data:image/${type};base64,`+(await api.fetchFile(p)).toString('base64')});handle('removeFile',api.removeFile);
handle('download',async({path:p,name})=>{const r=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('downloads'),path.basename(name))});if(r.canceled)return false;fs.writeFileSync(r.filePath,await api.fetchFile(p));return true});
if(app.isPackaged){const {autoUpdater:u}=require('electron-updater');
const set=(state,extra)=>{upd={state,...extra}};
u.on('checking-for-update',()=>set('checking'));u.on('update-available',i=>set('downloading',{next:i.version,percent:0}));
u.on('download-progress',p=>set('downloading',{next:upd.next,percent:Math.round(p.percent)}));
u.on('update-not-available',()=>set('latest'));u.on('update-downloaded',i=>set('ready',{next:i.version}));
u.on('error',e=>{console.log(e.message);set('error')});
check=()=>{if(!['checking','downloading','ready'].includes(upd.state))u.checkForUpdates().catch(()=>{})};
install=()=>{if(upd.state!='ready')return;try{const t=api.token();if(t&&safeStorage.isEncryptionAvailable())fs.writeFileSync(resume,safeStorage.encryptString(t))}catch(e){console.log(e.message)}quitting=true;u.quitAndInstall(true,true)};
check();setInterval(check,12e4)}});
app.on('window-all-closed',()=>app.quit());
