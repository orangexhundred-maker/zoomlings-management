// Discord status. Paste the Application ID from discord.com/developers/applications between the quotes.
const APP_ID='1585832784230875239';
const net=require('net'),started=Date.now();
let sock,ready=false;
const send=(op,data)=>{const body=Buffer.from(JSON.stringify(data)),head=Buffer.alloc(8);head.writeInt32LE(op,0);head.writeInt32LE(body.length,4);sock.write(Buffer.concat([head,body]))};
const art='https://raw.githubusercontent.com/orangexhundred-maker/zoomlings-management/main/';
let current=null;
const show=()=>send(1,{cmd:'SET_ACTIVITY',nonce:String(Date.now()),args:{pid:process.pid,
 activity:current?{details:'🎮 Managing Zoomlings games',state:('🎄 '+current).slice(0,100),timestamps:{start:started},
 assets:{large_image:art+'icon-xmas.png',large_text:'Merry Christmas from Zoomlings',small_image:art+'tree.png',small_text:'Festive mode'}}:undefined}});
exports.status=page=>{if(!APP_ID||process.platform!='win32')return;current=page;
 if(!sock){sock=net.connect('\\\\?\\pipe\\discord-ipc-0',()=>send(0,{v:1,client_id:APP_ID}));
  sock.on('data',()=>{if(!ready){ready=true;show()}});sock.on('error',()=>{});sock.on('close',()=>{sock=null;ready=false});return}
 if(ready)show()};
