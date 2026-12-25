const {app,BrowserWindow,ipcMain,Menu,shell,dialog,Tray,nativeImage}=require('electron'),path=require('path'),api=require('./auth');
app.on('web-contents-created',(e,w)=>{w.on('will-navigate',ev=>ev.preventDefault());w.setWindowOpenHandler(()=>({action:'deny'}))});
if(!app.requestSingleInstanceLock())app.quit();else app.whenReady().then(()=>{Menu.setApplicationMenu(null);app.setAppUserModelId('local.studiodesk');
const win=new BrowserWindow({width:1320,height:840,minWidth:860,minHeight:560,title:'Zoomlings Management',icon:path.join(__dirname,'icon.png'),backgroundColor:'#14161a',
webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,devTools:!app.isPackaged,backgroundThrottling:false}});
win.loadFile('login.html');
// Closing hides to the tray so reminders keep working
let quitting=false;const show=()=>{if(win.isMinimized())win.restore();win.show();win.focus()};
const tray=new Tray(nativeImage.createFromPath(path.join(__dirname,'icon.png')).resize({width:16}));
tray.setToolTip('Zoomlings Management');tray.setContextMenu(Menu.buildFromTemplate([{label:'Open',click:show},{label:'Quit',click:()=>app.quit()}]));tray.on('click',show);
win.on('close',e=>{if(!quitting){e.preventDefault();win.hide()}});app.on('before-quit',()=>{quitting=true});app.on('second-instance',show);
const handle=(n,f)=>ipcMain.handle(n,async(e,a)=>{if(!e.senderFrame.url.startsWith('file:'))throw Error('Blocked');return f(a)});
handle('login',async()=>{await api.login(u=>shell.openExternal(u));await win.loadFile('index.html');
if(win.isMinimized())win.restore();win.setAlwaysOnTop(true);win.show();win.focus();win.setAlwaysOnTop(false)});
handle('me',api.me);handle('ask',api.ask);handle('logout',async()=>{await api.logout();await win.loadFile('login.html')});
const fs=require('fs'),dir=path.join(app.getPath('userData'),'backups');
// One importable backup per day, newest 14 kept (the free database has none)
const backup=rows=>{const file=path.join(dir,new Date().toISOString().slice(0,10)+'.json');if(!rows.length||fs.existsSync(file))return;
const d={settings:{theme:'dark',accent:'#2383e2'},log:[]};for(const c of ['Projects','Tasks','Announcements','Changelog','My Tasks','Notes'])d[c]=rows.filter(r=>r.collection===c).map(r=>({...r.data,id:r.id}));
fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file,JSON.stringify(d));for(const old of fs.readdirSync(dir).sort().slice(0,-14))fs.unlinkSync(path.join(dir,old))};
handle('pull',async()=>{const rows=await api.pull();try{backup(rows)}catch(e){console.log(e.message)}return rows});
handle('backups',()=>{fs.mkdirSync(dir,{recursive:true});return shell.openPath(dir)});handle('push',api.push);
if(app.isPackaged){const {autoUpdater:u}=require('electron-updater');
u.on('update-downloaded',async()=>{const r=await dialog.showMessageBox(win,{message:'An update is ready.',buttons:['Restart now','Later']});if(r.response===0){quitting=true;u.quitAndInstall()}});
u.on('error',e=>console.log(e.message));const check=()=>u.checkForUpdates().catch(()=>{});check();setInterval(check,36e5)}});
app.on('window-all-closed',()=>app.quit());
