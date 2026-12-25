// Sign-in and data access. Tokens stay in memory in the main process only.
const http=require('http'),crypto=require('crypto'),{url,key}=require('./config');
let session,server,saved=()=>{};
// main.js stores the sign-in token (encrypted) whenever it changes, and deletes it when it is no longer valid
exports.onToken=f=>{saved=f};
async function call(path,{method='GET',body,headers={}}={}){
 const r=await fetch(url+path,{method,body:body&&JSON.stringify(body),headers:{apikey:key,'Content-Type':'application/json',...(session&&{Authorization:'Bearer '+session.access_token}),...headers}});
 const t=await r.text(),j=t?JSON.parse(t):null;if(!r.ok)throw Object.assign(Error(j?.msg||j?.message||j?.error_description||'Request failed ('+r.status+')'),{status:r.status});return j}
const keep=s=>{session={...s,expires:Date.now()+(s.expires_in-60)*1000};saved(s.refresh_token)};
const forget=()=>{session=null;saved(null)};
async function fresh(){if(!session)throw Error('Not signed in');if(Date.now()>session.expires){const {refresh_token}=session;session=null;
 try{keep(await call('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token}}))}catch(e){if(e.status==400||e.status==401)forget();else session={refresh_token,expires:0};throw e}}}
const browser=open=>new Promise((resolve,reject)=>{server?.close();
 const verifier=crypto.randomBytes(32).toString('base64url'),redirect='http://127.0.0.1:53134/callback';
 const done=(e,v)=>{clearTimeout(timer);server.close();e?reject(e):resolve(v)};
 server=http.createServer((q,res)=>{const u=new URL(q.url,redirect),code=u.searchParams.get('code');if(u.pathname!=='/callback'){res.writeHead(404);return res.end()}
  res.writeHead(200,{'Content-Type':'text/html'});res.end('<p>Return to Zoomlings Management. You can close this tab.</p><script>window.close()</script>');code?done(null,{auth_code:code,code_verifier:verifier}):done(Error('Sign-in was cancelled or refused.'))});
 const timer=setTimeout(()=>done(Error('Sign-in timed out.')),180000);server.on('error',()=>done(Error('Could not start sign-in.')));
 server.listen(53134,'127.0.0.1',()=>open(url+'/auth/v1/authorize?'+new URLSearchParams({provider:'discord',redirect_to:redirect,code_challenge:crypto.createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'s256'})))});
exports.login=async open=>{if(url.includes('YOUR-PROJECT'))throw Error('Fill in config.js first.');session=null;
 keep(await call('/auth/v1/token?grant_type=pkce',{method:'POST',body:await browser(open)}));
 if(!await call('/rest/v1/rpc/is_allowed',{method:'POST',body:{}})){forget();throw Error('This Discord account does not have access.')}
};
exports.me=async()=>{await fresh();const m=(await call('/auth/v1/user')).user_metadata||{};return m.custom_claims?.global_name||m.full_name||m.name||''};
exports.face=async()=>{await fresh();const m=(await call('/auth/v1/user')).user_metadata||{};return {name:m.custom_claims?.global_name||m.full_name||m.name||'',url:m.avatar_url||''}};
exports.logout=async()=>{try{await call('/auth/v1/logout?scope=local',{method:'POST'})}catch{}forget()};
const file=async(method,path,body,type)=>{await fresh();const r=await fetch(url+'/storage/v1/object/'+path,{method,body,headers:{apikey:key,Authorization:'Bearer '+session.access_token,...(type&&{'Content-Type':type})}});
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).message||'Request failed ('+r.status+')');return r};
const safe=p=>{if(!/^[a-z0-9-]+(\.[a-z0-9]+)?$/i.test(p))throw Error('Bad file path');return p};
exports.upload=async({path,mime,bytes})=>{await file('POST','files/'+safe(path),bytes,mime||'application/octet-stream')};
exports.fetchFile=async path=>Buffer.from(await (await file('GET','authenticated/files/'+safe(path))).arrayBuffer());
exports.removeFile=async path=>{await file('DELETE','files/'+safe(path))};
exports.resume=async t=>{session={refresh_token:t,expires:0};await fresh();if(!await call('/rest/v1/rpc/is_allowed',{method:'POST',body:{}})){forget();throw Object.assign(Error('No access'),{status:403})}};
const PRIVATE=['My Tasks','Notes','My Trash'];
exports.ask=async({messages,today})=>{await fresh();return (await call('/functions/v1/assistant',{method:'POST',body:{messages,today}})).text};
exports.pull=async()=>{await fresh();const all=[];for(let from=0;;from+=1000){const page=await call('/rest/v1/items?select=collection,id,data&deleted=is.false&order=scope,collection,id&limit=1000&offset='+from);all.push(...page);if(page.length<1000)return all}};
exports.push=async rows=>{await fresh();const me=(await call('/auth/v1/user')).id;
 await call('/rest/v1/items?on_conflict=scope,collection,id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:rows.map(r=>({...r,scope:PRIVATE.includes(r.collection)?me:'shared'}))})};
