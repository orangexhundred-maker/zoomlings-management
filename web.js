// Browser version of the desktop bridge. In the app, preload.js has already set window.store, so this does nothing.
(()=>{if(window.store)return;
const KEY='zl-session',VERIFIER='zl-verifier',PRIVATE=['My Tasks','Notes','My Trash'];
const here=f=>new URL(f,location.href).href.split(/[?#]/)[0],onLogin=/login\.html$/.test(location.pathname);
// The address and publishable key stay in config.js, shared with the app
const config=fetch('config.js').then(r=>r.text()).then(t=>({url:t.match(/url:\s*'([^']+)'/)[1],key:t.match(/key:\s*'([^']+)'/)[1]}));
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))}catch{return null}};
const keep=s=>localStorage.setItem(KEY,JSON.stringify({access_token:s.access_token,refresh_token:s.refresh_token,expires:Date.now()+(s.expires_in-60)*1000}));
const signOut=()=>{localStorage.removeItem(KEY);location.replace(here('login.html'))};
const never=()=>new Promise(()=>{});
async function request(path,{method='GET',body,headers={},token}={}){const {url,key}=await config;
 const r=await fetch(url+path,{method,body,headers:{apikey:key,...(token&&{Authorization:'Bearer '+token}),...headers}});
 if(!r.ok){const j=await r.json().catch(()=>({}));const e=Error(j.msg||j.message||j.error_description||j.error||'Request failed ('+r.status+')');e.status=r.status;throw e}return r}
const json=async(path,o={})=>{const t=await (await request(path,{...o,body:o.body&&JSON.stringify(o.body),headers:{'Content-Type':'application/json',...o.headers}})).text();return t?JSON.parse(t):null};
// One refresh at a time, even with several tabs open
const renew=()=>{const run=async()=>{const s=read();if(!s)return null;if(Date.now()<s.expires)return s;
  try{keep(await json('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:s.refresh_token}}))}catch(e){if(e.status==400||e.status==401)return null;throw e}return read()};
 return navigator.locks?navigator.locks.request(KEY,run):run()};
async function token(){const s=await renew();if(!s){signOut();return never()}return s.access_token}
const api=async(path,o={})=>json(path,{...o,token:await token()});
const safe=p=>{if(!/^[a-z0-9-]+(\.[a-z0-9]+)?$/i.test(p))throw Error('Bad file path');return p};
const file=async(method,path,body,type)=>request('/storage/v1/object/'+path,{method,body,token:await token(),headers:type?{'Content-Type':type}:{}});
const blob=async p=>(await file('GET','authenticated/files/'+safe(p))).blob();
const saveAs=(b,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
async function pull(){const all=[];for(let from=0;;from+=1000){const page=await api('/rest/v1/items?select=collection,id,data&deleted=is.false&order=scope,collection,id&limit=1000&offset='+from);all.push(...page);if(page.length<1000)return all}}
window.store={pull,
 async login(){const verifier=b64(crypto.getRandomValues(new Uint8Array(32)));sessionStorage.setItem(VERIFIER,verifier);
  const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
  location.assign((await config).url+'/auth/v1/authorize?'+new URLSearchParams({provider:'discord',redirect_to:here('login.html'),code_challenge:challenge,code_challenge_method:'s256'}));return never()},
 async me(){const m=(await api('/auth/v1/user')).user_metadata||{};return m.custom_claims?.global_name||m.full_name||m.name||''},
 async logout(){try{await api('/auth/v1/logout?scope=local',{method:'POST'})}catch{}signOut()},
 async push(rows){const me=(await api('/auth/v1/user')).id;
  await api('/rest/v1/items?on_conflict=scope,collection,id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:rows.map(r=>({...r,scope:PRIVATE.includes(r.collection)?me:'shared'}))})},
 async ask(){throw Error('The assistant only works in the desktop app for now.')},
 async upload({path,mime,bytes}){await file('POST','files/'+safe(path),bytes,mime||'application/octet-stream')},
 async image(p){const b=await blob(p);return new Promise((done,fail)=>{const f=new FileReader();f.onload=()=>done(f.result);f.onerror=fail;f.readAsDataURL(b)})},
 async removeFile(p){await file('DELETE','files/'+safe(p))},
 async download({path,name}){saveAs(await blob(path),name);return true},
 async backups(){saveAs(new Blob([JSON.stringify(await pull())],{type:'application/json'}),'zoomlings-backup-'+new Date().toISOString().slice(0,10)+'.json')},
 // Roblox does not let web pages call it directly
 async roblox(){throw Error('Roblox lookups only work in the desktop app.')},
 async update(){return {state:'latest',version:'(website)'}}};
// Some phone browsers throw on new Notification, which must not stop syncing
const Native=window.Notification;
window.Notification=function(title,o){try{if(Native?.permission=='granted')new Native(title,o)}catch(e){console.log(e.message)}};
if(Native?.permission=='default')addEventListener('click',()=>Native.requestPermission(),{once:true});
// Finish signing in, or send signed-out visitors to the sign-in page
const say=t=>{const show=()=>{const m=document.getElementById('msg');if(m)m.textContent=t};document.readyState=='loading'?addEventListener('DOMContentLoaded',show):show()};
async function start(){const q=new URLSearchParams(location.search),code=q.get('code');
 if(!onLogin){if(!read())location.replace(here('login.html'));return}
 if(q.get('error'))return say(q.get('error_description')||'Sign-in was cancelled or refused.');
 if(!code){if(read())location.replace(here('index.html'));return}
 history.replaceState(null,'',here('login.html'));
 try{const s=await json('/auth/v1/token?grant_type=pkce',{method:'POST',body:{auth_code:code,code_verifier:sessionStorage.getItem(VERIFIER)}});
  if(!await json('/rest/v1/rpc/is_allowed',{method:'POST',body:{},token:s.access_token}))return say('This Discord account does not have access.');
  keep(s);location.replace(here('index.html'))}catch(e){say(e.message)}}
start();
})();
