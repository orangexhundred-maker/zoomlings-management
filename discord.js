// Discord status. Paste the Application ID from discord.com/developers/applications between the quotes.
const APP_ID='1585832784230875239';
const net=require('net'),started=Date.now();
let sock,ready=false;
const send=(op,data)=>{const body=Buffer.from(JSON.stringify(data)),head=Buffer.alloc(8);head.writeInt32LE(op,0);head.writeInt32LE(body.length,4);sock.write(Buffer.concat([head,body]))};
exports.status=page=>{if(!APP_ID||process.platform!='win32')return;
 if(!sock){sock=net.connect('\\\\?\\pipe\\discord-ipc-0',()=>send(0,{v:1,client_id:APP_ID}));
  sock.on('data',()=>{ready=true});sock.on('error',()=>{});sock.on('close',()=>{sock=null;ready=false});return}
 if(ready)send(1,{cmd:'SET_ACTIVITY',nonce:String(Date.now()),args:{pid:process.pid,
  activity:page?{details:'Working in Zoomlings Management',state:String(page).slice(0,100),timestamps:{start:started}}:undefined}})};
