const $=q=>document.querySelector(q),esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const iso=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
const nice=v=>{if(!/^\d{4}-\d\d-\d\d$/.test(v||''))return v||'';const d=new Date(v+'T12:00:00');return d.toLocaleDateString('en-GB',{day:'numeric',month:'short',...(d.getFullYear()!=new Date().getFullYear()&&{year:'numeric'})})};
const lines=v=>String(v||'').split('\n').filter(l=>l.trim());
const steps=v=>lines(v).map(l=>({done:/^\[x\]/i.test(l),t:l.replace(/^\[[ x]\]\s*/i,'')}));
const prog=p=>{const t=db.Tasks.filter(x=>x.project==p.name);return t.length?Math.round(t.filter(x=>x.status=='Completed').length/t.length*100):Math.min(100,+p.progress||0)};
const STATUS=['Backlog','To Do','In Progress','In Review','Completed'],PRI=['Low','Medium','High'],DEPT=['Development','Building','UI/UX','QA','Media','Management'];
// [key,label,type or options]; the first field is required
const AREAS={'Game assets':['Model','Animation','Audio','Texture','UI','Script','Other'],Media:['TikTok video','Thumbnail','Icon','Trailer','Screenshot','Other'],Documents:['Plan','Design notes','Other']};
const TYPES=[...new Set(Object.values(AREAS).flat())];
const SCHEMA={
Assets:[['name','Name'],['area','Area',Object.keys(AREAS)],['type','Type',TYPES]],
Projects:[['name','Name'],['description','Description','area'],['status','Status',['Planning','Active','On hold','Completed']],['priority','Priority',PRI],['lead','Team members','people'],['due','Deadline','date'],['progress','Completion % (only used if it has no tasks)','number']],
Tasks:[['name','Title'],['description','Description','area'],['status','Status',STATUS],['priority','Priority',PRI],['assignee','Assignee','person'],['project','Project','project'],['release','Release','release'],['due','Deadline','date']],
Releases:[['name','Version or name'],['description','Goal of this update','area'],['due','Target date','date'],['status','Status',['Planned','Released']]],
Announcements:[['name','Title'],['body','Message','area'],['category','Category',['Studio','Release','Event']],['date','Publication date','date'],['pinned','Pinned',['No','Yes']]],
Changelog:[['name','Title'],['version','Version'],['category','Category',['Added','Changed','Fixed']],['description','Description','area'],['date','Publication date','date']],
'My Tasks':[['name','Task'],['due','Reminder date','date'],['priority','Daily priority',['No','Yes']],['done','Done',['No','Yes']]],
Notes:[['name','Title'],['body','Note','area']],
Players:[['name','Display name'],['coins','Coins','number'],['racesWon','Races won','number'],['racesPlayed','Races played','number'],['sessions','Sessions','number'],['level','Level','number'],['xp','XP','number'],['playtime','Playtime (hours)','number'],['bestLap','Best lap time (seconds)','number'],['winStreak','Win streak','number'],['car','Equipped car'],['cars','Owned cars','area'],['passes','Game passes','area'],['joined','First joined','date'],['seen','Last seen','date'],['notes','Team notes','area']]};
const seed=()=>({settings:{theme:'dark',accent:'#2383e2',mini:false},log:[],
Projects:[{id:1,name:'Skyline Tycoon',status:'Active',priority:'High',lead:'Nova',due:iso(30),progress:62},{id:2,name:'Harbour Heist',status:'Planning',priority:'Medium',lead:'Pixel',due:iso(75),progress:12}],
Tasks:['Balance shop prices','Build dock district','Redesign inventory','Test mobile controls','Record trailer'].map((name,i)=>({id:10+i,name,status:STATUS[i],priority:PRI[i%3],assignee:['Nova','Brick','Pixel','Quill','Echo'][i],due:iso(i*3+2)})),
Team:['Nova','Brick','Pixel','Quill','Echo','Atlas'].map((name,i)=>({id:20+i,name,role:['Scripter','Builder','Designer','Tester','Editor','Producer'][i],department:DEPT[i]})),
Announcements:[{id:30,name:'Harbour update playtest',body:'Join the playtest this week.',category:'Event',date:iso(0),pinned:'Yes'}],
Changelog:[{id:40,name:'New delivery missions',version:'1.4.0',category:'Added',date:iso(-6)}],'My Tasks':[],Notes:[]});
// Collections without a normal edit form
const COLLECTIONS=[...Object.keys(SCHEMA),'Inbox','Trash','My Trash'],PRIVATE=['My Tasks','Notes'];
let last=0;const uid=()=>last=Math.max(Date.now(),last+1);
let page='Dashboard',range=30,query='',base=new Map(),chain=Promise.resolve();
const db={settings:{theme:'dark',accent:'#2383e2',mini:false},log:[]};
try{Object.assign(db,JSON.parse(localStorage.getItem('local')))}catch{}
COLLECTIONS.forEach(c=>db[c]=[]);
const LEADS=['hundred','oranges'];db.Team=LEADS.map(name=>({name,role:'Project Lead'}));
const rows=()=>new Map(COLLECTIONS.flatMap(c=>db[c].map(x=>[c+'/'+x.id,{collection:c,id:Number(x.id),data:x}])));
const snap=m=>new Map([...m].map(([k,r])=>[k,JSON.stringify(r.data)]));
// Safer syncing: read the latest copy first, then combine both people's changes field by field
const LISTS=['checklist','comments','images','cars'],lineKey=l=>l.replace(/^\[[ x]\]\s*/i,'');
function mergeLines(was,mine,theirs){const w=lines(was),m=lines(mine),find=(a,l)=>a.find(x=>lineKey(x)==lineKey(l));
const out=lines(theirs).filter(l=>!(find(w,l)&&!find(m,l))).map(l=>{const a=find(m,l),b=find(w,l);return a&&a!==b?a:l});
for(const l of m)if(!find(w,l)&&!find(out,l))out.push(l);return out.join('\n')}
function merge(was,mine,theirs){const out={...theirs};for(const k of new Set([...Object.keys(was),...Object.keys(mine)])){if(mine[k]===was[k])continue;
out[k]=LISTS.includes(k)&&theirs[k]!==was[k]?mergeLines(was[k],mine[k],theirs[k]):mine[k]}return out}
async function push(){const dirty=()=>{const cur=rows();return [...cur].some(([k,r])=>JSON.stringify(r.data)!==base.get(k))||[...base.keys()].some(k=>!cur.has(k))};
if(!dirty())return;
const remote=new Map((await window.store.pull()).map(r=>[r.collection+'/'+r.id,r.data])),out=[];
const cur=rows();
for(const [k,r] of cur){const was=base.get(k);if(JSON.stringify(r.data)===was)continue;
if(was){const theirs=remote.get(k);
// The other person deleted it: keep it deleted (it is in their Trash)
if(!theirs){db[r.collection]=db[r.collection].filter(x=>x.id!=r.id);base.delete(k);continue}
Object.assign(r.data,merge(JSON.parse(was),r.data,{...theirs,id:r.data.id}))}
out.push({...r,deleted:false})}
for(const k of base.keys())if(!cur.has(k)){const [collection,id]=k.split('/');out.push({collection,id:Number(id),data:{},deleted:true})}
const done=snap(rows());if(out.length)await window.store.push(out);base=done}
const fail=e=>{$('#sync').textContent='Not synced: '+e.message};
const save=()=>{for(const p of db.Projects)if(db.Tasks.some(t=>t.project==p.name))p.progress=String(prog(p));try{localStorage.setItem('local',JSON.stringify({settings:db.settings,log:db.log}))}catch{}chain=chain.then(push).catch(fail)};
const pull=()=>chain=chain.then(async()=>{const start=JSON.stringify([...rows()]);await push();const before=JSON.stringify([...rows()]),got=await window.store.pull();
if($('dialog').open||JSON.stringify([...rows()])!==before)return;
COLLECTIONS.forEach(c=>db[c]=got.filter(r=>r.collection==c).map(r=>({...r.data,id:Number(r.id)})));
base=snap(rows());$('#sync').textContent='';housekeep();announce();if(JSON.stringify([...rows()])!==start&&document.activeElement?.id!='q')render()}).catch(fail);
const note=t=>{db.log.unshift({t,at:new Date().toLocaleString()});db.log.length=Math.min(db.log.length,50)};
const NAV={Overview:['Dashboard','Inbox','Assistant'],'Studio management':['Projects','Releases','Tasks','Assets','Team','Announcements','Changelog'],Players:['Player Data'],'Game analytics':['Analytics Overview'],Personal:['My Tasks','Notes','Calendar'],System:['Trash','Settings']};
const ANALYTICS=['Analytics Overview','Player Analytics','Retention','Engagement','Revenue','Acquisition','Live Activity'];
const ORDER=['Dashboard','Assistant','Projects','Tasks','Team','Announcements','Changelog',...ANALYTICS,'My Tasks','Notes','Calendar','Settings','Assets','Inbox','Releases','Trash','Player Data'];
const label=n=>n=='Announcements'?'Game Announcements':n;
const tabs=()=>ANALYTICS.includes(page)?`<div class="toolbar">${ANALYTICS.map(n=>`<button data-page="${n}" class="${n==page?'on':''}">${n=='Analytics Overview'?'Overview':n.replace(' Analytics','s')}</button>`).join('')}</div>`:'';
const sum=(a,k)=>a.reduce((t,x)=>t+x[k],0),avg=(a,k)=>sum(a,k)/a.length,fmt=n=>n.toLocaleString(undefined,{maximumFractionDigits:1});
const COL=['#4a9eda','#5fa88c','#c9975d'];
const pts=(v,max,h)=>v.map((y,i)=>[i*600/(v.length-1),h-y/max*(h-8)]);
const curve=p=>p.reduce((d,[x,y],i)=>{if(!i)return `M${x} ${y}`;const [a,b]=p[i-1],m=(a+x)/2;return d+`C${m} ${b} ${m} ${y} ${x} ${y}`},'');
const chart=(a,k,label)=>{const max=Math.max(...a.map(x=>x[k]))*1.1||1,c=COL[['dau','n','fresh','mins','d1','dev'].includes(k)?0:1],p=pts(a.map(x=>x[k]),max,180),d=curve(p),w=600/a.length;
const bars=k=='dau'&&p.map(([,y],i)=>`<rect x="${i*w+w*.15}" y="${y}" width="${w*.7}" height="${180-y}" fill="${c}"/>`).join('');
return `<div class="panel"><b>${label}</b> <small>top of scale ${fmt(max)}</small><svg class="plot" viewBox="0 0 600 180" preserveAspectRatio="none"><linearGradient id="g-${k}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>${[45,90,135,179].map(y=>`<path d="M0 ${y}H600" stroke="var(--line)" stroke-dasharray="4"/>`).join('')}${bars||`<path d="${d}V180H0Z" fill="url(#g-${k})"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2.5" vector-effect="non-scaling-stroke"/>`}${a.map((x,i)=>`<rect x="${i*w}" width="${w}" height="180" fill="transparent"><title>${x.date||x.name}: ${fmt(x[k])}</title></rect>`).join('')}</svg><small style="display:flex;justify-content:space-between"><span>${a[0].date||'Earlier'}</span><span>${a.at(-1).date||'Now'}</span></small></div>`};
const donut=a=>{const parts=[['Developer products','dev'],['Game passes','pass'],['Premium payouts','prem']].map(([n,k])=>[n,sum(a,k)]),t=parts.reduce((s,x)=>s+x[1],0);let o=25;
return `<div class="panel donut"><svg viewBox="0 0 42 42">${parts.map(([,v],i)=>{const n=v/t*100,c=`<circle cx="21" cy="21" r="15.9" fill="none" stroke="${COL[i]}" stroke-width="5" stroke-dasharray="${n} ${100-n}" stroke-dashoffset="${o}"/>`;o-=n;return c}).join('')}</svg><div><b>Estimated revenue sources</b>${parts.map(([n,v],i)=>`<p><b style="color:${COL[i]}">●</b> ${n}: R$ ${fmt(v)} (${(v/t*100).toFixed(1)}%)</p>`).join('')}</div></div>`};
const table=(head,rows)=>rows.length?`<table><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table>`:'<p><small>Nothing here yet.</small></p>';
function kpis(list){const all=Analytics.days(),cur=all.slice(-range),old=all.slice(-2*range,-range);
return `<div class="kpis">${list.map(([l,f])=>{const v=f(cur),p=(v/f(old)-1)*100;const q=cur.map(x=>f([x]));return `<div><svg viewBox="0 0 600 100" preserveAspectRatio="none"><path d="${curve(pts(q,Math.max(...q)||1,100))}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><small>${l}</small><strong>${fmt(v)}</strong><small class="${p<0?'down':'up'}">${p>0?'+':''}${p.toFixed(1)}%</small></div>`}).join('')}</div>`}
// MAU/WAU are modelled as multiples of average DAU
const M={dau:['Daily active users',a=>Math.round(avg(a,'dau'))],wau:['Weekly active (modelled)',a=>Math.round(avg(a,'dau')*3.1)],mau:['Monthly active (modelled)',a=>Math.round(avg(a,'dau')*7.4)],ccu:['Avg concurrent',a=>Math.round(avg(a,'ccu'))],fresh:['New players',a=>sum(a,'fresh')],ret:['Returning player-days',a=>sum(a,'returning')],visits:['Visits',a=>sum(a,'sessions')],hours:['Playtime (hours)',a=>sum(a,'hours')],mins:['Avg session (min)',a=>avg(a,'mins')],spu:['Sessions per daily user',a=>sum(a,'sessions')/sum(a,'dau')],mpu:['Minutes per daily user',a=>sum(a,'hours')*60/sum(a,'dau')],rev:['Est. revenue (R$)',a=>sum(a,'revenue')],arpu:['R$ per daily user',a=>sum(a,'revenue')/sum(a,'dau')],conv:['Daily conversion %',a=>sum(a,'buyers')/sum(a,'dau')*100],atv:['Avg transaction (R$)',a=>(sum(a,'dev')+sum(a,'pass'))/sum(a,'sales')],dev:['Developer products',a=>sum(a,'dev')],pass:['Game passes',a=>sum(a,'pass')],prem:['Premium payouts',a=>sum(a,'prem')],d1:['Day 1 retention %',a=>avg(a,'d1')],d7:['Day 7 %',a=>avg(a,'d7')],d14:['Day 14 %',a=>avg(a,'d14')],d30:['Day 30 %',a=>avg(a,'d30')]};
const maxOf=(a,k)=>Math.max(...a.map(x=>x[k])),low=(a,k)=>Math.min(...a.map(x=>x[k]));
Object.assign(M,{pdau:['Peak daily users',a=>maxOf(a,'dau')],ldau:['Lowest daily users',a=>low(a,'dau')],pccu:['Best daily concurrent',a=>maxOf(a,'ccu')],anew:['New players per day',a=>Math.round(avg(a,'fresh'))],share:['New player share %',a=>sum(a,'fresh')/sum(a,'dau')*100],buy:['Purchasing player-days',a=>sum(a,'buyers')],sales:['Transactions',a=>sum(a,'sales')],arppu:['R$ per buyer-day',a=>sum(a,'revenue')/sum(a,'buyers')],drev:['Average daily R$',a=>Math.round(avg(a,'revenue'))],brev:['Best day R$',a=>maxOf(a,'revenue')],rpv:['R$ per visit',a=>sum(a,'revenue')/sum(a,'sessions')],rph:['R$ per playtime hour',a=>sum(a,'revenue')/sum(a,'hours')],dhours:['Playtime hours per day',a=>Math.round(avg(a,'hours'))],dvis:['Visits per day',a=>Math.round(avg(a,'sessions'))]});
const week=a=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((name,i)=>{const d=a.filter(x=>new Date(x.date).getUTCDay()==i);return [name,...['dau','fresh','sessions','mins','revenue'].map(k=>fmt(Math.round(avg(d,k)*10)/10))]});
const weekdays=a=>'<h3>Averages by day of week</h3>'+table(['Day','Players','New','Visits','Session min','Est. R$'],week(a));
const VIEWS={'Analytics Overview':[Object.keys(M).join(' '),['dau','revenue','ccu']],'Player Analytics':['dau wau mau pdau ldau ccu pccu fresh anew share ret visits',['dau','fresh','returning']],Retention:['d1 d7 d14 d30',['d1','d7']],Engagement:['mins mpu spu hours dhours visits dvis pccu',['mins','hours','sessions']],Revenue:['rev drev brev dev pass prem arpu arppu atv conv buy sales rpv rph',['revenue','dev','pass','prem']],Acquisition:['fresh anew share dau ret visits',['fresh','dau','returning']]};
const NAMES={dau:'Daily active users',revenue:'Estimated revenue (R$)',ccu:'Concurrent players',fresh:'New players',returning:'Returning players',d1:'Day 1 retention %',d7:'Day 7 retention %',mins:'Session minutes',hours:'Playtime hours',sessions:'Sessions',dev:'Developer products',pass:'Game passes',prem:'Premium payouts'};
const pick=()=>`<select id="range">${[7,30,90].map(n=>`<option value="${n}" ${n==range?'selected':''}>Last ${n} days</option>`).join('')}</select>`;
const pill=v=>v?`<span class="pill" data-v="${esc(v)}">${esc(v)}</span>`:'';
const head=(extra='')=>`<header><div><h1>${label(page)}</h1><small>${new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})}</small></div>${extra}</header>${tabs()}`;
let shown,toasting;const toast=(m,action,ms)=>{const t=$('#toast');t.textContent=m;if(action){const b=document.createElement('button');b.textContent=action[0];b.onclick=e=>{e.stopPropagation();t.classList.remove('show');action[1]()};t.append(b)}
t.classList?.add('show');clearTimeout(toasting);toasting=setTimeout(()=>t.classList?.remove('show'),ms||(action?8000:2000))};
function analytics(){const a=Analytics.days().slice(-range),[keys,charts]=VIEWS[page];let h=head(pick())+'<p><small>Simulated demonstration data, not from Roblox. Revenue is an estimate, not verified earnings.</small></p>'+kpis(keys.split(' ').map(k=>M[k]))+charts.map(k=>chart(a,k,NAMES[k])).join('');
if(page!='Retention')h+=weekdays(a);
if(page=='Revenue')h+=donut(a);
if(page=='Retention'||page=='Acquisition')h+=funnel(a);
if(page=='Acquisition')h+=table(['Source','New players','Share'],[['Home recommendations',.41],['Search',.22],['Friend referrals',.18],['Sponsored ads',.12],['External links',.07]].map(([n,s])=>[n,fmt(Math.round(sum(a,'fresh')*s)),s*100+'%']));
if(page=='Retention')h+=table(['Cohort week','Day 1','Day 7','Day 14','Day 30'],[10,9,8,7,6,5].map(w=>{const i=180-w*7,d=Analytics.days();return [d[i].date,...[[1,'d1'],[7,'d7'],[14,'d14'],[30,'d30']].map(([n,k])=>{const v=avg(d.slice(i,i+7),k);return `<div style="background:color-mix(in srgb,var(--acc) ${v*2|0}%,transparent);padding:2px 6px">${v.toFixed(1)}%</div>`})]}));
if(page=='Player Analytics')h+=table(['Player','First seen','Last seen','Hours','Sessions','Spent (R$)','Status'],Array.from({length:15},(_,i)=>['SIM-'+(1001+i),iso(-90+i*4),iso(-(i%5)*3),(i*7)%31+2,(i*11)%47+3,(i*137)%900,i%5>2?'Lapsed':'Active']));
return h}
function live(){const d=Analytics.days().at(-1),pts=Array.from({length:30},(_,i)=>({name:`${29-i} ticks ago`,n:Math.round(d.ccu*(1+Math.sin((Date.now()/3000|0)+i)/12))}));
return head()+`<p><small>Demonstration data. Events are simulated.</small></p><div class="kpis"><div><small>Concurrent now</small><strong>${pts[29].n}</strong><small>${pts[29].n>d.ccu?'Busy':'Steady'}</small></div></div>`+chart(pts,'n','Live players')+table(['Recent event','Player'],Array.from({length:8},(_,i)=>{const t=(Date.now()/3000|0)-i;return [t%3?'Joined':'Left','SIM-'+(1001+t%500)]}))}
let me='',quick='';
const row=(p,title,sub,end='›',ic=p)=>`<button class="row" data-page="${p}"><i>${icon(ic)}</i><span><b>${title}</b><small>${sub}</small></span><s>${end}</s></button>`;
const group=(title,rows)=>`<h3>${title}</h3><div class="list">${rows}</div>`;
const bar=(title,sub,pct,p)=>`<button class="row" data-page="${p}"><span><b>${title}</b><small>${sub}</small><div class="bar"><u style="display:block;width:${Math.min(100,+pct||0)}%"></u></div></span></button>`;
const empty=(p,t,sub)=>row(p,t,sub);
const workload=()=>LEADS.map(l=>{const t=db.Tasks.filter(x=>x.assignee==l),done=t.filter(x=>x.status=='Completed').length;return bar(l+', Project Lead',`${t.length-done} open, ${done} completed`,t.length?done/t.length*100:0,'Tasks')}).join('');
const dueItems=()=>[...db.Tasks.filter(x=>x.status!='Completed').map(x=>({...x,p:'Tasks'})),...db.Projects.filter(x=>x.status!='Completed').map(x=>({...x,p:'Projects'})),...db['My Tasks'].filter(x=>x.done!='Yes').map(x=>({...x,p:'My Tasks'})),...db.Releases.filter(x=>x.status!='Released').map(x=>({...x,p:'Releases'}))].filter(x=>x.due).sort((a,b)=>a.due.localeCompare(b.due));
function dashboard(){const open=db.Tasks.filter(x=>x.status!='Completed'),today=iso(0),h=new Date().getHours(),all=dueItems(),d=Analytics.days().at(-1),days=Analytics.days().slice(-range);
const when=x=>x<today?'Overdue':x==today?'Today':x==iso(1)?'Tomorrow':esc(nice(x));
const todo=[['Overdue',all.filter(x=>x.due<today)],['Due today or tomorrow',all.filter(x=>x.due>=today&&x.due<=iso(1))],['Waiting for review',open.filter(x=>x.status=='In Review').map(x=>({...x,p:'Tasks'}))],['Needs an owner',open.filter(x=>!x.assignee).map(x=>({...x,p:'Tasks'}))]].filter(x=>x[1].length).map(([t,a])=>row(a[0].p,`${t} (${a.length})`,a.slice(0,3).map(x=>esc(x.name)).join(', '))).join('');
const stat=(p,l,v)=>row(p,l,'',fmt(v));
return `<div class="hi"><header><div><h1>Good ${h<12?'morning':h<18?'afternoon':'evening'}${me?', '+esc(me):''}</h1><small>${new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})}</small></div>${pick()}</header>
${overview()}<input id="quick" value="${esc(quick)}" placeholder="Add a task and press Enter" aria-label="Quick add task">
<div class="three"><div>${group('To do',todo||empty('Tasks','You’re all caught up','Nothing urgent right now'))}${group('Up next',open.slice().sort((a,b)=>String(a.due||'9').localeCompare(b.due||'9')).slice(0,6).map(x=>row('Tasks',esc(x.name),esc(x.assignee||'Unclaimed')+', '+esc(x.status),x.due?when(x.due):'')).join('')||empty('Tasks','No open tasks','Type above to create one'))}</div>
<div>${group('Team workload',workload())}${group('Project progress',db.Projects.slice(0,6).map(x=>bar(esc(x.name),`${esc(x.status)}, ${prog(x)}%`,prog(x),'Projects')).join('')||empty('Projects','No projects yet','Create your first project'))}${group('Coming up',all.filter(x=>x.due>=today).slice(0,5).map(x=>row(x.p,esc(x.name),x.p,when(x.due))).join('')||empty('Calendar','No deadlines','Add dates to see them here'))}</div>
<div>${group('Game today (demo data)',stat('Player Analytics','Daily active users',d.dau)+stat('Live Activity','Concurrent players',d.ccu)+stat('Revenue','Estimated R$',d.revenue)+stat('Player Analytics','New players',d.fresh)+stat('Engagement','Visits',d.sessions))}${group('Game announcements',db.Announcements.slice(0,3).map(x=>row('Announcements',esc(x.name),esc(nice(x.date)))).join('')||empty('Announcements','Nothing posted yet','Share an update'))}${group('Recent activity',db.log.slice(0,4).map(x=>row('Dashboard',esc(x.t),esc(x.at),'')).join('')||empty('Changelog','No activity yet','Your changes show here'))}</div></div></div>`}
function projects(){const items=db.Projects.filter(x=>Object.values(x).join(' ').toLowerCase().includes(query.toLowerCase()));
return head(`<input id="q" placeholder="Search projects" value="${esc(query)}"><button data-edit="new">Add</button>`)+(items.length?'<div class="two">'+items.map(p=>{const t=db.Tasks.filter(x=>x.project==p.name),open=t.filter(x=>x.status!='Completed');
return `<div class="panel" data-ctx="Projects" data-id="${p.id}"><header><div><h3>${esc(p.name)}</h3>${pill(p.status)} ${pill(p.priority)}</div><button data-edit="${p.id}">Edit</button></header><p>${esc(p.description||'No description yet.')}</p><small>Lead: ${esc(p.lead||'Not set')}. Deadline: ${esc(nice(p.due)||'Not set')}. ${t.length-open.length} of ${t.length} tasks done.</small><div class="bar"><u style="display:block;width:${prog(p)}%"></u></div><small>${prog(p)}% complete</small>${open.slice(0,6).map(x=>`<p>${pill(x.status)} ${esc(x.name)}</p>`).join('')}<div class="toolbar actions"><button data-addto="${p.id}">+ Add task</button></div></div>`}).join('')+'</div>':'<div class="panel">No projects found. Press Add to create one.</div>')}
function team(){return head()+'<div class="two">'+LEADS.map(l=>`<div>${group(l+', Project Lead',db.Tasks.filter(x=>x.assignee==l&&x.status!='Completed').map(x=>row('Tasks',esc(x.name),esc(x.status),esc(nice(x.due)))).join('')||empty('Tasks','No open tasks','Assign one from Tasks'))}</div>`).join('')+'</div>'+group('Workload',workload())}
function notify(test){if(db.settings.notify=='off'&&!test)return;const day=iso(0);let sent=[];try{sent=JSON.parse(localStorage.getItem('sent'))||[]}catch{}
if(test)return new Notification('Zoomlings',{body:'Notifications are working.'});
for(const x of dueItems().filter(x=>x.due<=iso(1))){const k=day+x.id+x.due;if(sent.includes(k))continue;sent.push(k);new Notification(x.due<day?'Overdue':x.due==day?'Due today':'Due tomorrow',{body:x.name})}
try{localStorage.setItem('sent',JSON.stringify(sent.slice(-200)))}catch{}}
// Task board: status rings, short IDs, avatars, filters
let view='board',filterOpen=false,filt={assignee:'',priority:'',project:'',due:''};
const ring=s=>`<span class="st s${STATUS.indexOf(s)}" title="${esc(s)}"></span>`;
const tid=x=>'ZL-'+String(x.id).slice(-4);
const avatar=n=>n?`<i class="av ${n==LEADS[1]?'alt':''}" title="${esc(n)}">${esc(n[0].toUpperCase())}</i>`:'<i class="av none" title="Unassigned">?</i>';
const dueChip=x=>x.due?`<span class="pill" ${x.status!='Completed'&&x.due<iso(0)?'data-v="High"':''}>${esc(nice(x.due))}</span>`:'';
const DUE={'Overdue':x=>x.due&&x.due<iso(0)&&x.status!='Completed','Next 7 days':x=>x.due&&x.due>=iso(0)&&x.due<=iso(7),'No date':x=>!x.due};
const matches=x=>(!filt.assignee||(filt.assignee=='Unassigned'?!x.assignee:x.assignee==filt.assignee))&&(!filt.priority||x.priority==filt.priority)&&(!filt.project||x.project==filt.project)&&(!filt.due||DUE[filt.due](x));
function tasks(all){const items=all.filter(matches),groups={assignee:[...LEADS,'Unassigned'],priority:PRI,due:Object.keys(DUE),project:db.Projects.map(p=>p.name)};
const menu=filterOpen?`<div class="menu">${Object.entries(groups).filter(g=>g[1].length).map(([k,v])=>`<small>${k=='due'?'Due date':k[0].toUpperCase()+k.slice(1)}</small>${v.map(o=>`<button data-f="${k}" data-val="${esc(o)}" class="${filt[k]==o?'on':''}">${esc(o)}</button>`).join('')}`).join('')}</div>`:'';
const bar=`<div class="toolbar"><div class="drop"><button id="filter">Filter</button>${menu}</div>${Object.entries(filt).filter(x=>x[1]).map(([k,v])=>`<button class="tag" data-f="${k}" data-val="${esc(v)}" title="Remove filter">${esc(v)} ×</button>`).join('')}<span></span>${['board','list'].map(v=>`<button data-view="${v}" class="${view==v?'on':''}">${v=='board'?'Board':'List'}</button>`).join('')}</div>`;
const card=x=>`<div class="card" draggable="true" tabindex="0" data-edit="${x.id}"><div class="meta"><small>${tid(x)}</small>${avatar(x.assignee)}</div><p>${ring(x.status)} ${esc(x.name)}</p>${pill(x.priority)} ${dueChip(x)} ${x.project?pill(x.project):''}${x.checklist?` <span class="pill">✓ ${steps(x.checklist).filter(c=>c.done).length}/${steps(x.checklist).length}</span>`:''}${x.comments?` <span class="pill">💬 ${lines(x.comments).length}</span>`:''}</div>`;
if(view=='board')return bar+`<div class="board">${STATUS.map(s=>{const a=items.filter(x=>x.status==s);return `<div class="col" data-status="${s}"><div class="colhead">${ring(s)}<b>${s}</b><small>${a.length}</small><button data-new="${s}" aria-label="Add task to ${s}">+</button></div>${a.map(card).join('')}</div>`}).join('')}</div>`;
return bar+STATUS.map(s=>{const a=items.filter(x=>x.status==s);return a.length?`<h3>${ring(s)} ${s} <small>${a.length}</small></h3><div class="list">${a.map(x=>`<button class="row" data-edit="${x.id}"><small>${tid(x)}</small><span><b>${esc(x.name)}</b></span>${pill(x.priority)} ${dueChip(x)} ${avatar(x.assignee)}</button>`).join('')}</div>`:''}).join('')||'<p><small>No tasks match.</small></p>'}

// Command bar (Ctrl K): search, jump, create, ask
let cmds=[];
const recent=()=>{try{return JSON.parse(localStorage.getItem('recent'))||[]}catch{return[]}};
function commands(q){const l=q.trim().toLowerCase(),out=[];
const go=n=>({label:'Go to '+label(n),hint:'Page',run:()=>{page=n;query='';render()}});
const open=(p,x)=>({label:x.name,hint:p=='Tasks'?tid(x):'Project',run:()=>{page=p;query='';render();edit(x.id)}});
if(l){out.push(...ORDER.filter(n=>n.toLowerCase().includes(l)).map(go));
for(const p of ['Tasks','Projects'])out.push(...db[p].filter(x=>(x.name+' '+(p=='Tasks'?tid(x):'')).toLowerCase().includes(l)).slice(0,5).map(x=>open(p,x)));
out.push({label:'Create task: '+q.trim(),hint:'Action',run:()=>{addTask(q.trim())}},{label:'Ask the assistant: '+q.trim(),hint:'Action',run:()=>{page='Assistant';render();ask(q)}})}
else{out.push({label:'New task',hint:'C',run:()=>newTask()},{label:'New project',hint:'Action',run:()=>{page='Projects';render();edit('new')}},go('Tasks'),go('Assistant'),go('Dashboard'),...recent().map(n=>({label:n,hint:'Recent',run:()=>palette(n)})))}
return out}
const results=q=>{cmds=commands(q);$('#results').innerHTML=cmds.map((c,i)=>`<button type="button" data-cmd="${i}" class="${i?'':'on'}"><span>${esc(c.label)}</span><small>${c.hint}</small></button>`).join('')||'<small>No matches</small>'};
function palette(q=''){const p=$('#palette');if(!p.open)p.showModal();p.innerHTML=`<input id="cmd" placeholder="Type a command or search tasks and projects" aria-label="Command bar" autocomplete="off" value="${esc(q)}"><div id="results"></div>`;results(q);$('#cmd').focus();
p.onclick=e=>{const b=e.target.closest('[data-cmd]');if(b)run(+b.dataset.cmd);else if(e.target===p)p.close()}}
function run(i){const c=cmds[i];if(!c)return;const q=$('#cmd').value.trim();if(q){try{localStorage.setItem('recent',JSON.stringify([q,...recent().filter(x=>x!=q)].slice(0,3)))}catch{}}
$('#palette').close();c.run()}
function paletteKey(e){const all=[...$('#results').querySelectorAll('button')],i=all.findIndex(b=>b.classList.contains('on'));
if(e.key=='Enter'){e.preventDefault();run(i)}else if(e.key=='ArrowDown'||e.key=='ArrowUp'){e.preventDefault();if(!all.length)return;const n=(i+(e.key=='ArrowDown'?1:-1)+all.length)%all.length;all[i]?.classList.remove('on');all[n].classList.add('on');all[n].scrollIntoView({block:'nearest'})}}
const addTask=name=>{const x={id:uid(),name,status:'To Do',priority:'Medium',assignee:LEADS.includes(me)?me:''};db.Tasks.push(x);report(null,x);note('Added '+name);save();render();toast('Task added')};
const addWith=extra=>edit(undefined,{status:'To Do',priority:'Medium',assignee:LEADS.includes(me)?me:'',...extra},'Tasks');
const newTask=status=>{page='Tasks';render();edit('new',{status:status||'To Do',priority:'Medium',assignee:LEADS.includes(me)?me:''})};

// Headline numbers and funnel
function overview(){const t=db.Tasks,done=t.filter(x=>x.status=='Completed').length,pct=t.length?Math.round(done/t.length*100):0,late=t.filter(DUE.Overdue).length,all=Analytics.days(),dau=avg(all.slice(-range),'dau'),ch=(dau/avg(all.slice(-2*range,-range),'dau')-1)*100;
return `<div class="stats"><button data-page="Tasks"><small>Open tasks</small><strong>${t.length-done}</strong><small>${t.filter(x=>x.status=='In Progress').length} in progress</small></button><button data-page="Tasks" class="ringcard"><span><small>Completed</small><strong>${pct}%</strong><small>${done} of ${t.length}</small></span><i class="donutring" style="--p:${pct}"></i></button><button data-page="Tasks"><small>Overdue</small><strong>${late}</strong><small class="${late?'down':'up'}">${late?'Needs attention':'On track'}</small></button><button data-page="Player Analytics"><small>Average daily players (demo)</small><strong>${fmt(Math.round(dau))}</strong><small class="${ch<0?'down':'up'}">${ch<0?'Down':'Up'} ${Math.abs(ch).toFixed(1)}% on previous period</small></button></div>`}
function funnel(a){const start=sum(a,'fresh');let before=start;
return '<div class="panel"><b>New player retention</b> <small>demo data</small>'+[['Joined',100],['Came back day 1',avg(a,'d1')],['Came back day 7',avg(a,'d7')],['Came back day 14',avg(a,'d14')],['Came back day 30',avg(a,'d30')]].map(([n,p],i)=>{const v=Math.round(start*p/100),lost=before-v;before=v;return `<div class="step"><b>${i+1}. ${n}</b><div class="track"><u style="width:${p}%"></u></div><small class="up">${fmt(v)} players (${p.toFixed(1)}%)</small>${i?` <small class="down">${fmt(lost)} fewer than the step before</small>`:''}</div>`}).join('')+'</div>'}
function list(){const f=SCHEMA[page];let items=db[page].filter(x=>Object.values(x).join(' ').toLowerCase().includes(query.toLowerCase()));
if(page=='Announcements')items.sort((a,b)=>(b.pinned=='Yes')-(a.pinned=='Yes')||String(b.date).localeCompare(a.date));
const top=head(`<input id="q" placeholder="Search or filter" value="${esc(query)}"><button data-edit="new">Add</button>`);
if(page=='Tasks')return top+tasks(items);
const cols=f.filter(c=>c[2]!='area'),team=page=='Team';
return top+(page=='Announcements'?'<p><small>News about the game: updates, releases and events. Saving one here does not post it to players.</small></p>':'')+table([...cols.map(c=>c[1]),...(team?['Open tasks']:[]),''],items.map(x=>[...cols.map(c=>['status','priority','category','pinned','done'].includes(c[0])?pill(x[c[0]]):esc(nice(x[c[0]]))),...(team?[db.Tasks.filter(t=>t.assignee==x.name&&t.status!='Completed').map(t=>esc(t.name)).join(', ')||'None']:[]),`<button data-edit="${x.id}">Open</button>`]))}
let month=0;
function calendar(){const now=new Date(),first=new Date(now.getFullYear(),now.getMonth()+month,1),y=first.getFullYear(),m=first.getMonth();
const ev=['Releases','Projects','Tasks','My Tasks'].flatMap(c=>db[c].map(x=>({...x,c}))),pad=n=>String(n).padStart(2,'0');
const cells=Array((first.getDay()+6)%7).fill('<div class="day blank"></div>');
for(let i=1;i<=new Date(y,m+1,0).getDate();i++){const k=`${y}-${pad(m+1)}-${pad(i)}`;
cells.push(`<div class="day ${k==iso(0)?'today':''}"><small>${i}</small>${ev.filter(e=>e.due==k).map(e=>`<button data-open="${e.c}" data-id="${e.id}" title="${esc(e.name)}">${esc(e.name)}</button>`).join('')}</div>`)}
return head('<button data-month="-1" aria-label="Previous month">‹</button><button data-month="0">Today</button><button data-month="1" aria-label="Next month">›</button>')+`<h3>${first.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</h3><div class="cal">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<b>${d}</b>`).join('')}${cells.join('')}</div>`}
let area='Game assets',kind='',uploading=false;
const size=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.ceil(n/1024)+' KB';
function assets(){const mine=db.Assets.filter(x=>x.area==area),items=mine.filter(x=>(!kind||x.type==kind)&&x.name.toLowerCase().includes(query.toLowerCase()));
return head(`<input id="q" placeholder="Search files" value="${esc(query)}">`)+`<div class="toolbar">${Object.keys(AREAS).map(a=>`<button data-area="${a}" class="${a==area?'on':''}">${a}</button>`).join('')}<span></span><label class="upload">${uploading?'Uploading…':'Upload to '+(kind||'Other')}<input type="file" id="upload" multiple ${uploading?'disabled':''}></label></div>
<div class="toolbar">${['',...AREAS[area]].map(t=>`<button class="tag ${t==kind?'on':''}" data-kind="${t}">${t||'All'}</button>`).join('')}</div>
<p><small>Pick a type first, then upload. 50 MB per file, about 1 GB in total on the free plan (${size(db.Assets.reduce((t,x)=>t+(+x.size||0),0))} used). Right-click a file for options. Deleted files use space until removed from Trash.</small></p>`+(items.length?`<div class="files">${items.map(x=>`<div class="file" data-ctx="Assets" data-id="${x.id}"><b title="${esc(x.name)}">${esc(x.name)}</b><small>${esc(x.type)} · ${size(+x.size)}</small><small>${esc(x.by||'')} ${esc(nice(x.date))}</small><button data-get="${x.id}">Download</button></div>`).join('')}</div>`:'<div class="panel">Nothing here yet.</div>')}
async function upload(files){uploading=true;render();const to={area,type:kind||'Other'};
for(const f of files){try{if(f.size>52428800)throw Error('over 50 MB');const path=crypto.randomUUID()+(f.name.match(/\.[a-z0-9]{1,8}$/i)?.[0]||'');
await window.store.upload({path,mime:f.type,bytes:new Uint8Array(await f.arrayBuffer())});db.Assets.push({id:uid(),name:f.name,...to,size:String(f.size),path,by:me,date:iso(0)});note('Uploaded '+f.name);save()}
catch(e){warn(f.name+' did not upload: '+e.message.replace(/^.*Error: /,''))}}
uploading=false;render()}
const download=async id=>{const x=db.Assets.find(a=>a.id==id);if(!x)return;try{if(await window.store.download({path:x.path,name:x.name}))toast('Downloaded')}catch(e){warn('Download failed: '+e.message.replace(/^.*Error: /,''))}};
function remove(where,id){const x=db[where].find(i=>i.id==id);if(!x)return;
db[where]=db[where].filter(i=>i.id!=id);db[trashOf(where)].push({id:x.id,from:where,item:x,by:me,at:new Date().toISOString()});
note(`${where}: deleted ${x.name}`);save();render();toast('Moved to Trash',['Undo',()=>restore(x.id)])}

// Inbox: what the other person did. Read position is kept on this PC.
const ping=(text,c,ref)=>db.Inbox.push({id:uid(),name:text,by:me,c,ref,at:new Date().toISOString()});
const incoming=()=>db.Inbox.filter(e=>e.by!==me).sort((a,b)=>b.at.localeCompare(a.at));
const stored=k=>{try{return localStorage.getItem(k)||''}catch{return''}},keepLocal=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const seen=()=>stored('seen');let mark='';
function announce(){const fresh=incoming().filter(e=>e.at>seen()&&e.at>stored('told'));if(!fresh.length)return;keepLocal('told',fresh[0].at);
if(db.settings.notify!='off')for(const e of fresh.slice(0,3))new Notification('Zoomlings',{body:`${e.by||'Someone'} ${e.name}`})}
const ago=at=>new Date(at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function inbox(){const a=incoming();return head()+(a.length?'<div class="list">'+a.map(e=>`<button class="row" data-open="${esc(e.c)}" data-id="${e.ref}">${e.at>mark?'<i class="dot"></i>':''}<span><b>${esc(e.by||'Someone')} ${esc(e.name)}</b><small>${ago(e.at)}</small></span></button>`).join('')+'</div>':'<div class="panel">Nothing yet. When the other person adds, assigns, comments on or finishes a task, it shows up here.</div>')}
// Every task change goes through here so the other person hears about it
function report(before,x){if(!before)ping(`added "${x.name}"${x.assignee?' for '+x.assignee:''}`,'Tasks',x.id);
else{if(x.assignee&&x.assignee!==before.assignee)ping(`assigned "${x.name}" to ${x.assignee}`,'Tasks',x.id);
if(x.status=='Completed'&&before.status!='Completed')ping(`finished "${x.name}"`,'Tasks',x.id);
if(lines(x.comments).length>lines(before.comments).length)ping(`commented on "${x.name}"`,'Tasks',x.id)}}
function change(x,patch,text){const before={...x};Object.assign(x,patch);if(text)note(text);report(before,x);save();render()}

// Release planner
const releaseTasks=r=>db.Tasks.filter(t=>t.release==r.id);
function releases(){const a=db.Releases.slice().sort((a,b)=>(a.status=='Released')-(b.status=='Released')||String(a.due||'9').localeCompare(b.due||'9'));
return head('<button data-edit="new">Add</button>')+(a.length?'<div class="two">'+a.map(r=>{const t=releaseTasks(r),done=t.filter(x=>x.status=='Completed').length,pct=t.length?Math.round(done/t.length*100):0;
return `<div class="panel" data-ctx="Releases" data-id="${r.id}"><header><div><h3>${esc(r.name)}</h3>${pill(r.status||'Planned')} <small>${r.due?'Target: '+esc(nice(r.due)):'No date'}</small></div><button data-edit="${r.id}">Edit</button></header><p>${esc(r.description||'')}</p><small>${done} of ${t.length} tasks done</small><div class="bar"><u style="display:block;width:${pct}%"></u></div>${t.map(x=>`<button class="row" data-open="Tasks" data-id="${x.id}">${ring(x.status)}<span>${esc(x.name)}</span>${avatar(x.assignee)}</button>`).join('')}<div class="toolbar actions">${r.status=='Released'?'':`<button data-inrelease="${r.id}">+ Add task</button>`}${r.status!='Released'&&done?`<button data-ship="${r.id}">Release and add to changelog</button>`:''}</div></div>`}).join('')+'</div>':'<div class="panel">Plan your next update here. Press Add, give it a version and a date, then add tasks to it.</div>')}
async function ship(id){let r=db.Releases.find(x=>x.id==id);if(!r)return;let t=releaseTasks(r),done=t.filter(x=>x.status=='Completed'),left=t.length-done.length;
if(!await sure(`Mark "${r.name}" as released and write a changelog entry from ${done.length} finished task(s)?${left?` The ${left} unfinished one(s) will be taken out of this release.`:''}`))return;
r=db.Releases.find(x=>x.id==id);if(!r||r.status=='Released')return;t=releaseTasks(r);done=t.filter(x=>x.status=='Completed');
for(const x of t)if(x.status!='Completed')x.release='';r.status='Released';
db.Changelog.push({id:uid(),name:r.name,version:r.name,category:'Changed',description:done.map(x=>'- '+x.name).join('\n'),date:iso(0)});
note('Released '+r.name);ping(`released "${r.name}"`,'Releases',r.id);save();render();toast('Added to the changelog')}

// Trash: deleted things stay for 30 days
const trashOf=from=>PRIVATE.includes(from)?'My Trash':'Trash';
const binned=()=>[...db.Trash,...db['My Trash']].sort((a,b)=>b.at.localeCompare(a.at));
const pathsOf=x=>[x.path,...lines(x.images)].filter(Boolean);
const inUse=p=>[...db.Assets,...db.Tasks,...binned().map(e=>e.item)].some(x=>pathsOf(x).includes(p));
const drop=async paths=>{for(const p of paths)if(!inUse(p))try{await window.store.removeFile(p)}catch(e){console.log(e.message)}};
function trash(){const a=binned();return head(a.length?'<button id="empty">Empty trash</button>':'')+'<p><small>Deleted items are kept for 30 days, then removed for good.</small></p>'+table(['Name','From','Deleted by','When',''],a.map(e=>[esc(e.item.name),esc(label(e.from)),esc(e.by),ago(e.at),`<button data-restore="${e.id}">Restore</button> <button data-purge="${e.id}">Delete forever</button>`]))}
function restore(id){const e=binned().find(x=>x.id==id);if(!e)return;const to=trashOf(e.from);db[to]=db[to].filter(x=>x.id!=e.id);
if(!db[e.from].some(x=>x.id==e.item.id))db[e.from].push(e.item);note(`${e.from}: restored ${e.item.name}`);save();render();toast('Restored')}
function purge(entries){const ids=new Set(entries.map(e=>e.id)),paths=entries.flatMap(e=>pathsOf(e.item));for(const c of ['Trash','My Trash'])db[c]=db[c].filter(e=>!ids.has(e.id));save();drop(paths)}
function housekeep(){sample();const limit=new Date(Date.now()-30*864e5).toISOString(),old=binned().filter(e=>e.at<limit);if(old.length)purge(old);
if(db.Inbox.length>100){db.Inbox=db.Inbox.slice().sort((a,b)=>a.id-b.id).slice(-100);save()}}

// Player data: stored in the team database for now, not read from or written to the game
const faces=new Map(),face=id=>faces.get(String(id));
const loadFace=id=>{if(!faces.has(String(id)))faces.set(String(id),{});const f=face(id);f.job??=window.store.roblox?.(String(id)).then(r=>{Object.assign(f,r);const p=db.Players.find(p=>p.id==id);if(p&&r.name&&p.name!==r.name){p.name=r.name;save()}for(const el of document.querySelectorAll(`[data-face="${id}"]`))paint(el)}).catch(()=>{f.job=null;f.failed=Date.now()});return f.job};
const paint=el=>{const f=face(el.dataset.face);if(f?.avatar&&!el.firstElementChild?.src){const i=document.createElement('img');i.src=f.avatar;i.alt='';el.replaceChildren(i)}};
const paintFaces=()=>{for(const el of document.querySelectorAll('[data-face]')){const id=el.dataset.face;paint(el);if(!(Date.now()-face(id)?.failed<60000))loadFace(id)}};
const faceBox=p=>`<span class="face" data-face="${p.id}">${esc(String(p.name||'?')[0].toUpperCase())}</span>`;
const num=v=>v===''||v==null?'Not set':fmt(+v);
const STATS=['coins','racesWon','racesPlayed','level','xp','playtime','sessions','bestLap','winStreak'];
// Roblox or the game records these, so they are shown but cannot be typed over
const LOCKED=['name','playtime','sessions','passes','joined','seen'];
const rank=p=>1+db.Players.filter(o=>+o.racesWon>+p.racesWon).length;
const hours=v=>fmt(+v||0)+' h',session=(h,n)=>+n?Math.round(h*60/n)+' min':'No sessions';
const tiles=a=>`<div class="kpis">${a.map(([l,v])=>`<div><small>${l}</small><strong>${esc(v)}</strong></div>`).join('')}</div>`;
const playerSummary=()=>{const a=db.Players;if(!a.length)return '';const t=k=>a.reduce((n,p)=>n+(+p[k]||0),0);
return tiles([['Players',a.length],['Average playtime',hours(t('playtime')/a.length)],['Average session',session(t('playtime'),t('sessions'))],['Average coins',fmt(Math.round(t('coins')/a.length))]])};
const playerCards=()=>{const q=query.trim().toLowerCase(),a=db.Players.filter(p=>String(p.id).startsWith(q)||String(p.name).toLowerCase().includes(q)).sort((a,b)=>rank(a)-rank(b));
const add=/^\d{1,15}$/.test(q)&&!db.Players.some(p=>p.id==q)?`<button class="row" data-addplayer="${+q}"><span><b>Add user ID ${esc(q)}</b><small>Not in your list yet. This looks up their Roblox name and avatar.</small></span></button>`:'';
return a.length||add?'<div class="list">'+a.map(p=>`<button class="row" data-edit="${p.id}" data-ctx="Player Data">${faceBox(p)}<span><b>${esc(p.name)}</b><small>User ID ${p.id}</small></span><s>${num(p.coins)} coins · ${num(p.racesWon)} wins · #${rank(p)}</s></button>`).join('')+add+'</div>':'<div class="panel">No players match. Type a full Roblox user ID to add one.</div>'};
const playerData=()=>head(`<input id="q" class="find" inputmode="numeric" placeholder="Search user ID" aria-label="Search user ID" value="${esc(query)}">`)+'<p><small>Sample data, not connected to your game yet. Editing or wiping here does not change anyone\'s real save.</small></p>'+playerSummary()+playerCards();
async function addPlayer(id){id=Number(id);if(!id||db.Players.some(p=>p.id==id))return;toast('Looking up that user…');await loadFace(id);const f=face(id);
if(f?.missing){warn('There is no Roblox user with that ID.');return}
if(db.Players.some(p=>p.id==id))return;db.Players.push({id,name:f?.name||'Player '+id,...Object.fromEntries(STATS.map(k=>[k,'0']))});note('Added player '+id);query='';save();render();edit(id,undefined,'Players')}
async function wipe(id){const asked=db.Players.find(x=>x.id==id);if(!asked||!await sure(`Wipe all data for "${asked.name}"? Their saved game data is reset. Roblox details, game passes and play history stay.`))return;
const p=db.Players.find(x=>x.id==id);if(!p)return;const old={...p};Object.assign(p,Object.fromEntries(SCHEMA.Players.filter(([k])=>!LOCKED.includes(k)&&k!='notes').map(([k])=>[k,STATS.includes(k)?'0':''])));note('Wiped '+old.name);save();render();
toast('Data wiped',['Undo',()=>{const now=db.Players.find(x=>x.id==id);if(now){Object.assign(now,old);save();render()}}])}
// Sample car names until the game's real list is connected
const CARS=['Starter Kart','Drift Racer','Muscle Car','Super Sport','Rally Truck'];
const WHOLE=['coins','racesWon','racesPlayed','level','xp','winStreak'];
const catalogue=()=>[...new Set([...CARS,...db.Players.flatMap(p=>lines(p.cars))])];
const garage=()=>'<small>Garage</small><div id="garage"></div>';
const playerTop=x=>`<div class="who">${faceBox(x)}<div><h3>${esc(x.name)}</h3><small>User ID ${x.id}${face(x.id)?.username?' · @'+esc(face(x.id).username):''}</small></div></div>${tiles([['Leaderboard','#'+rank(x)],['Win rate',+x.racesPlayed?Math.round(x.racesWon/x.racesPlayed*100)+'%':'No races'],['Playtime',hours(x.playtime)],['Average session',session(x.playtime,x.sessions)],['Sessions',fmt(+x.sessions||0)]])}
<p class="locked"><small>First joined: ${esc(nice(x.joined)||'Not yet')} · Last seen: ${esc(nice(x.seen)||'Not yet')} · Game passes: ${esc(lines(x.passes).join(', ')||'None')}</small></p><small>Game data you can edit</small>`;
// Your own profile as the first example, added once
function sample(){const old=db.Players.find(p=>p.id==7570433522&&p.sessions===undefined);if(old){old.sessions='52';save()}if(db.Players.length){keepLocal('sampled','1');return}if(stored('sampled')||binned().some(e=>e.from=='Players'))return;keepLocal('sampled','1');
db.Players.push({id:7570433522,name:'hundred',coins:'12500',racesWon:'48',racesPlayed:'91',level:'17',xp:'8450',playtime:'36',sessions:'52',bestLap:'62.4',winStreak:'5',car:'Starter Kart',cars:'Starter Kart\nDrift Racer',passes:'VIP',joined:iso(-60),seen:iso(0),notes:''});save()}

// Updates: restart by itself once downloaded, but never while you are in the middle of something
let upd={},wait=10;
const updText=()=>({checking:'Checking…',downloading:`Downloading ${upd.next} (${upd.percent||0}%)`,ready:`${upd.next} is ready. It restarts when you are not editing anything.`,latest:'You are up to date.',error:'Could not check. It will try again.'})[upd.state]||(upd.packaged===false?'Updates only work in the installed app.':'Checks every 2 minutes.');
const idle=()=>!$('dialog').open&&!$('#palette').open&&!uploading&&!busy&&!quick.trim()&&!draft.trim()&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'');
async function updates(action){if(!window.store.update)return;const before=JSON.stringify(upd);try{upd=await window.store.update(action)}catch{return}
if(page=='Settings'&&JSON.stringify(upd)!==before)render()}
const restart=async()=>{await chain;if($('#sync').textContent)return toast('Waiting to sync before updating');updates('install')};
setInterval(async()=>{await updates();if(upd.state!='ready'||!idle()){wait=10;return}if(wait==10)toast('Update ready, restarting in 10 seconds');if(--wait<=0){wait=10;restart()}},1000);

const sure=text=>new Promise(done=>{const d=document.createElement('dialog');d.innerHTML='<form method="dialog"><p></p><br><button value="yes" id="go">Yes</button> <button value="no" autofocus>Cancel</button></form>';
d.querySelector('p').textContent=text;d.onclose=()=>{d.remove();done(d.returnValue=='yes')};document.body.append(d);d.showModal()});
const warn=text=>toast(text,null,6000);

// Right-click menu
const closeMenu=()=>$('#ctx')?.remove();
document.oncontextmenu=e=>{closeMenu();if(e.target.closest('input,textarea,dialog'))return;
let el=e.target.closest('[data-ctx],[data-edit],[data-open]');if(!el)el=e.target.closest('tr')?.querySelector('[data-edit]');if(!el)return;
const at=el.dataset.ctx||el.dataset.open||page,where=at=='Player Data'?'Players':at,id=el.dataset.id||el.dataset.edit,x=db[where]?.find(i=>i.id==id);if(!x)return;e.preventDefault();
const items=[];const add=(t,f)=>items.push([t,f]);
if(where=='Assets')add('Download',()=>download(id));
add('Edit',()=>{page=at;render();edit(id,undefined,where)});
if(where=='Players')add('Wipe data',()=>wipe(id));
if(where=='Tasks'){for(const s of STATUS)if(s!=x.status)add('Move to '+s,()=>change(x,{status:s},`${x.name} moved to ${s}`));
for(const n of LEADS)if(n!=x.assignee)add('Assign to '+n,()=>change(x,{assignee:n}))}
if(where!='Assets'&&where!='Players')add('Duplicate',()=>{db[where].push({...x,id:uid(),name:x.name+' (copy)'});save();render()});
add('Delete',()=>remove(where,id));
const m=document.createElement('div');m.id='ctx';m.className='menu';
for(const [t,f] of items){const b=document.createElement('button');b.textContent=t;if(t=='Delete')b.className='down';b.onclick=ev=>{ev.stopPropagation();closeMenu();f()};m.append(b)}
document.body.append(m);m.style.left=Math.min(e.clientX,innerWidth-m.offsetWidth-8)+'px';m.style.top=Math.min(e.clientY,innerHeight-m.offsetHeight-8)+'px'};
document.addEventListener('mousedown',e=>{if(!e.target.closest('#ctx'))closeMenu()});
document.addEventListener('keydown',e=>{if(e.key=='Escape')closeMenu()});
document.addEventListener('scroll',closeMenu,true);

// Chat lives in memory only, so it clears when you sign out or quit
let chat=[],draft='',busy=false;
// Escape first, then allow only bold and code blocks
const rich=t=>esc(t).split('```').map((p,i)=>i%2?`<pre><code>${p.replace(/^[a-z]*\n/i,'')}</code></pre>`:p.replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>')).join('');
const IDEAS=['What should I do next?','Give us ideas for our next update','Plan our next project step by step','How can we keep players coming back?'];
function assistant(){return head(chat.length?'<button id="clear">New chat</button>':'')+`<p><small>Your development guide. It reads shared projects, tasks, announcements and changelog, and cannot change anything. Messages and that data are sent to Groq. It can be wrong.</small></p><div class="chat" aria-live="polite">${chat.length?chat.map(m=>`<div class="msg ${m.role}">${m.role=='assistant'?rich(m.content):esc(m.content)}</div>`).join(''):'<div class="ideas">'+IDEAS.map(t=>`<button data-ask="${t}">${t}</button>`).join('')+'</div>'}${busy?'<div class="msg assistant"><small>Thinking…</small></div>':''}</div><div class="ask"><input id="ask" maxlength="2000" placeholder="Ask about your studio" aria-label="Ask the assistant" value="${esc(draft)}"><button id="send" ${busy?'disabled':''}>Send</button></div>`}
const bottom=()=>{const m=$('main');m.scrollTop=m.scrollHeight};
async function ask(text){text=text.trim();if(!text||busy)return;const talk=chat;talk.push({role:'user',content:text});draft='';busy=true;render();bottom();
try{const answer=await window.store.ask({messages:talk.filter(m=>m.role!='error').slice(-8),today:iso(0)});talk.push({role:'assistant',content:answer})}
catch(e){talk.push({role:'error',content:e.message.replace(/^.*Error: /,'')})}
busy=false;if(page=='Assistant'){render();bottom()}}
function settings(){const s=db.settings;return head()+`<div style="max-width:320px"><div class="panel"><b>Updates</b><p><small>Version ${esc(upd.version||'…')}. ${updText()}</small></p>${upd.state=='ready'?'<button id="restart">Restart now</button>':'<button id="check">Check for updates</button>'}</div><label>Theme<select id="theme"><option ${s.theme=='dark'?'selected':''}>dark</option><option ${s.theme=='light'?'selected':''}>light</option></select></label><label>Accent colour<input type="color" id="accent" value="${s.accent}"></label><label>Sidebar<select id="mini"><option value="">Expanded</option><option value="1" ${s.mini?'selected':''}>Collapsed</option></select></label><label>Desktop notifications<select id="notify"><option value="on">On</option><option value="off" ${s.notify=='off'?'selected':''}>Off</option></select></label><button id="test">Send test notification</button> <button id="backups">Open backups folder</button> <button id="export">Export data</button> <label>Import data<input type="file" id="import" accept=".json"></label><p><small>Zoomlings Management. Updates install automatically. Analytics are simulated; no Roblox account is connected.</small></p></div>`}
const ICON=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M4 4h16v12H9l-5 4z','M3 6h6l2 2h10v11H3z','M4 12l5 5L20 6','M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-7 14-7 14 0M17 5a3 3 0 010 6M19 15l3 6','M3 10v4h4l10 5V5L7 10z','M12 7v5l4 2M12 21a9 9 0 110-18 9 9 0 010 18z','M4 20V10M12 20V4M20 20v-7','M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-8 16-8 16 0','M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5','M13 2L4 14h7l-1 8 9-12h-7z','M12 2v20M17 6H9a3 3 0 000 6h6a3 3 0 010 6H6','M12 3v12M7 10l5 5 5-5M4 21h16','M3 12h4l3-8 4 16 3-8h4','M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1','M9 6h12M9 12h12M9 18h12','M5 3h14v18H5zM9 8h6M9 12h6','M4 5h16v16H4zM4 10h16M8 3v4M16 3v4','M4 7h16M4 17h16M9 4v6M15 14v6'];
const icon=n=>`<svg class="i" viewBox="0 0 24 24"><path d="${{Assets:'M4 4h7l2 3h7v13H4zM8 13h8M8 16h5',Inbox:'M3 13l3-8h12l3 8v6H3zM3 13h5l2 3h4l2-3h5',Releases:'M5 21V4M5 4h12l-2 4 2 4H5',Trash:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14','Player Data':'M3 5h18v14H3zM9 11a2 2 0 100-4 2 2 0 000 4zM5.5 16c0-4 7-4 7 0M15 9h4M15 13h4'}[n]||ICON[ORDER.indexOf(n)]||ICON[0]}"/></svg>`;
const badge=n=>{const c=n=='Inbox'?incoming().filter(e=>e.at>seen()).length:n=='Tasks'?db.Tasks.filter(x=>x.status!='Completed').length:n=='My Tasks'?db['My Tasks'].filter(x=>x.done!='Yes').length:0;return c?`<em>${c}</em>`:''};
function render(){if(db.settings.accent=='#6c5cff')db.settings.accent='#2383e2';const s=db.settings,typing=document.activeElement?.id=='ask',quickAt=document.activeElement?.id=='quick'?document.activeElement.selectionStart:null;document.body.className=(s.theme=='light'?'light ':'')+(s.mini?'mini':'');document.body.style.setProperty('--acc',s.accent);
if(page=='Inbox'){if(shown!='Inbox')mark=seen();const top=incoming()[0];if(top&&top.at>seen())keepLocal('seen',top.at)}
$('nav').innerHTML='<button id="toggle" title="Collapse sidebar">≡</button><img class="logo" src="wordmark.png" alt="Zoomlings"><div class="quickbar"><button id="newtask">+ New task</button><button id="search">Search <kbd>Ctrl K</kbd></button></div><small id="sync" class="down"></small>'+Object.entries(NAV).map(([g,p])=>`<b>${g}</b>`+p.map(n=>`<a tabindex="0" title="${n}" class="${n==page||(n=='Analytics Overview'&&ANALYTICS.includes(page))?'on':''}" data-page="${n}">${icon(n)}<span>${n=='Analytics Overview'?'Analytics':label(n)}</span>${badge(n)}</a>`).join('')).join('')+`<div class="me"><i>${esc((me||'Z')[0].toUpperCase())}</i><div><b>${esc(me||'Signed in')}</b><small>Zoomlings team</small></div><button id="logout" title="Sign out">Sign out</button></div><div class="modes">${['dark','light'].map(m=>`<button data-mode="${m}" class="${s.theme==m?'on':''}">${m=='dark'?'Dark':'Light'}</button>`).join('')}</div>`;
$('main').innerHTML=page=='Dashboard'?dashboard():VIEWS[page]?analytics():page=='Live Activity'?live():page=='Assistant'?assistant():page=='Calendar'?calendar():page=='Settings'?settings():page=='Team'?team():page=='Inbox'?inbox():page=='Releases'?releases():page=='Trash'?trash():page=='Player Data'?playerData():page=='Projects'?projects():page=='Assets'?assets():list();
if(page===shown)$('main').classList?.remove('in');if(page!==shown){filterOpen=false;shown=page;const m=$('main');m.classList?.remove('in');void m.offsetWidth;m.classList?.add('in');m.scrollTop=0}
if(quickAt!==null){const i=$('#quick');i?.focus();i?.setSelectionRange(quickAt,quickAt)}
paintFaces();
if(typing){const i=$('#ask');i?.focus();i?.setSelectionRange(draft.length,draft.length)}}
const stepRow=c=>`<div class="step-row"><input type="checkbox" ${c.done?'checked':''} aria-label="Done"><span>${esc(c.t)}</span><button type="button" data-drop aria-label="Remove step">×</button></div>`;
const extras=x=>`<small>Checklist</small><div id="steps">${steps(x.checklist).map(stepRow).join('')}</div><div class="addline"><input id="newstep" maxlength="200" placeholder="Add a step"><button type="button" id="addstep">Add</button></div>
<small>Comments</small><div id="thread">${lines(x.comments).map(l=>`<p>${esc(l)}</p>`).join('')}</div><div class="addline"><input id="newcomment" maxlength="500" placeholder="Write a comment, then press Save"></div>
<small>Screenshots (paste with Ctrl V)</small><div id="shots"></div><label class="attach">Attach an image<input type="file" id="shot" accept="image/png,image/jpeg,image/gif,image/webp" multiple></label>`;
const shots=new Map();
const thumb=async(img,path)=>{try{if(!shots.has(path))shots.set(path,await window.store.image(path));img.src=shots.get(path)}catch{img.alt='Image could not load'}};
function edit(id,preset,where=page){const x={...(db[where].find(i=>i.id==id)||preset||{})},dlg=$('dialog');if(dlg.open)return;
const fields=where=='Players'?SCHEMA.Players.filter(f=>!LOCKED.includes(f[0])&&!['car','cars'].includes(f[0])):SCHEMA[where];
dlg.innerHTML=`<form method="dialog">${where=='Players'?playerTop(x)+'<div class="grid">':''}${fields.map(([k,l,t],i)=>{const v=esc(x[k]),o=t=='project'?['',...db.Projects.map(p=>p.name)]:t=='release'?[['','None'],...db.Releases.filter(r=>r.status!='Released'||r.id==x.release).map(r=>[String(r.id),r.name])]:t=='person'||t=='people'?['',...db.Team.map(m=>m.name)]:Array.isArray(t)?t:null;
return `<label>${l}${o?`<select name="${k}" ${t=='people'?'multiple':''}>${o.map(n=>{const [val,text]=Array.isArray(n)?n:[n,n];return `<option value="${esc(val)}" ${String(x[k]??'').split(', ').includes(val)?'selected':''}>${esc(text)}</option>`}).join('')}</select>`:t=='area'?`<textarea name="${k}">${v}</textarea>`:`<input name="${k}" type="${t||'text'}" value="${v}" ${i||where=='Players'?'':'required pattern=".*\\S.*"'} ${t=='number'?`min="0" step="${WHOLE.includes(k)?1:'any'}"`+(k=='progress'?' max="100"':'')+(where=='Players'?' required':''):''}>`}</label>`}).join('')}${where=='Players'?'</div>'+garage():''}${where=='Tasks'?extras(x):''}<div class="buttons"><button value="save">Save</button> <button value="x" formnovalidate>Cancel</button> ${x.id?'<button value="del" formnovalidate>Delete</button>':''}${where=='Players'?' <button value="wipe" class="down" formnovalidate>Wipe data</button>':''}</div></form>`;
const q=n=>dlg.querySelector(n),addStep=()=>{const i=q('#newstep');if(!i.value.trim())return;q('#steps').insertAdjacentHTML('beforeend',stepRow({t:i.value.trim()}));i.value='';i.focus()};
// Screenshots upload straight away; anything not kept is removed when the box closes
let images=lines(x.images),added=[],sending=0,closed=false;
const drawShots=()=>{const box=q('#shots');if(!box)return;box.innerHTML=images.map(p=>`<figure><img data-shot="${esc(p)}" alt="Screenshot"><button type="button" data-unimg="${esc(p)}" aria-label="Remove screenshot">×</button></figure>`).join('')+(sending?'<small>Uploading…</small>':'');
box.querySelectorAll('img').forEach(i=>thumb(i,i.dataset.shot))};
async function attach(files){for(const f of files){if(!/^image\/(png|jpe?g|gif|webp)$/.test(f.type))continue;if(f.size>10485760){warn('Images must be under 10 MB');continue}
const path=crypto.randomUUID()+'.'+f.type.split('/')[1];sending++;q('button[value=save]').disabled=true;drawShots();
try{await window.store.upload({path,mime:f.type,bytes:new Uint8Array(await f.arrayBuffer())});if(closed)drop([path]);else{images.push(path);added.push(path)}}
catch(e){warn('Image did not upload: '+e.message.replace(/^.*Error: /,''))}
sending--;if(!closed){q('button[value=save]').disabled=sending>0;drawShots()}}}
// Garage: give or take cars. Nothing changes until Save.
let owned=lines(x.cars),equipped=owned.includes(x.car)?x.car:'';
const option=(v,t,on)=>`<option value="${esc(v)}" ${on?'selected':''}>${esc(t)}</option>`;
const drawGarage=()=>{const spare=catalogue().filter(c=>!owned.includes(c));
q('#garage').innerHTML=`<label>Equipped car<select id="equip">${option('','None',!equipped)}${owned.map(c=>option(c,c,c==equipped)).join('')}</select></label>${owned.map(c=>`<div class="step-row"><span>${esc(c)}</span><button type="button" data-takecar="${esc(c)}">Remove</button></div>`).join('')||'<p><small>No cars owned.</small></p>'}${spare.length?`<label>Give a car<select id="give">${option('','Choose a car…',true)}${spare.map(c=>option(c,c)).join('')}</select></label>`:''}`;
q('#equip').onchange=e=>{equipped=e.target.value};const give=q('#give');if(give)give.onchange=()=>{if(give.value){owned.push(give.value);drawGarage()}}};
const sense=()=>{const f=n=>q(`[name=${n}]`),won=+f('racesWon').value;
f('racesWon').setCustomValidity(won>+f('racesPlayed').value?'Races won cannot be more than races played.':'');
f('winStreak').setCustomValidity(+f('winStreak').value>won?'Win streak cannot be more than races won.':'')};
if(where=='Players'){drawGarage();sense()}
q('form').oninput=where=='Players'?sense:null;
if(where=='Tasks'){drawShots();q('#shot').onchange=e=>{e.stopPropagation();attach([...e.target.files]);e.target.value=''}}
dlg.onpaste=where=='Tasks'?e=>{const files=[...e.clipboardData.files].filter(f=>f.type.startsWith('image/'));if(files.length){e.preventDefault();attach(files)}}:null;
const read=()=>{const fd=new FormData(q('form'));return Object.fromEntries(fields.map(([k])=>[k,fd.getAll(k).filter(Boolean).join(', ').trim()]))};
const checks=()=>[...dlg.querySelectorAll('.step-row')].map(d=>`[${d.querySelector('input').checked?'x':' '}] ${d.querySelector('span').textContent}`).join('\n');
let downOut=false;const outside=e=>{const b=dlg.getBoundingClientRect();return e.target===dlg&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)};
dlg.onmousedown=e=>{downOut=outside(e)};
const was=read(),wasChecks=where=='Tasks'?checks():'';
dlg.onclick=e=>{if(downOut&&outside(e)){dlg.close('x');return}if(e.target.id=='addstep')addStep();else if(e.target.dataset.drop!==undefined)e.target.parentNode.remove();else if(e.target.dataset.takecar){const c=e.target.dataset.takecar;owned=owned.filter(o=>o!==c);if(equipped==c)equipped='';drawGarage()}else if(e.target.dataset.unimg){images=images.filter(p=>p!==e.target.dataset.unimg);drawShots()}};
dlg.onkeydown=e=>{if(e.key=='Enter'&&e.target.id=='newstep'){e.preventDefault();addStep()}else if(e.key=='Enter'&&e.target.id=='newcomment'){e.preventDefault();q('button[value=save]').click()}};
dlg.returnValue='';dlg.onclose=async()=>{closed=true;const a=dlg.returnValue;if(a!='save'){drop(added);if(a=='del')remove(where,x.id);if(a=='wipe')wipe(x.id);return}
if(where=='Tasks')addStep();const now=read(),changed={};for(const k in now)if(!x.id||now[k]!==was[k])changed[k]=now[k];
let comment='';if(where=='Tasks'){const c=checks();if(c!==wasChecks)changed.checklist=c;if(images.join('\n')!==lines(x.images).join('\n'))changed.images=images.join('\n');const t=q('#newcomment').value.trim();if(t)comment=`${me||'Someone'} (${nice(iso(0))}): ${t}`}
if(where=='Players'){if(owned.join('\n')!==lines(x.cars).join('\n'))changed.cars=owned.join('\n');if(equipped!==(x.car||''))changed.car=equipped}
const removed=lines(x.images).filter(p=>!images.includes(p));
let latest,checked=false;if(x.id)try{await chain;latest=(await window.store.pull()).find(r=>r.collection==where&&r.id==x.id)?.data;checked=true}catch{}
if(checked&&!latest){drop(added);toast('The other person deleted this. It is in Trash.',null,6000);pull();return}
const at=db[where].findIndex(i=>i.id==x.id),before=latest||db[where][at],n=x.id?merge(x,{...x,...changed},before||x):{...x,...changed,id:uid()};n.id=x.id||n.id;if(where=='Players'&&n.car&&!lines(n.cars).includes(n.car))n.car='';
if(comment)n.comments=[...lines(n.comments),comment].join('\n');
if(where=='Projects'&&x.name&&n.name!==x.name)for(const t of db.Tasks)if(t.project==x.name)t.project=n.name;
at<0?db[where].push(n):db[where][at]=n;if(where=='Tasks')report(x.id?before||x:null,n);note(`${where}: saved ${n.name}`);
save();render();toast('Saved');drop(removed)};dlg.showModal();dlg.scrollTop=0;if(where=='Players')paintFaces()}
document.onclick=e=>{const t=e.target.closest('[data-page],[data-edit],button');if(filterOpen&&!e.target.closest('.drop')){filterOpen=false;if(!t){render();return}}if(!t||t.closest('dialog'))return;
if(t.dataset.area){area=t.dataset.area;kind='';render();return}if(t.dataset.kind!==undefined){kind=t.dataset.kind;render();return}if(t.dataset.get){download(t.dataset.get);return}
if(t.dataset.month){month=+t.dataset.month?month+ +t.dataset.month:0;render();return}if(t.dataset.open){const where=t.dataset.open;if(!db[where]?.some(x=>x.id==t.dataset.id)){toast('That item has been deleted');return}
if(page!='Releases'){page=where;query='';render()}edit(t.dataset.id,undefined,where);return}
if(t.dataset.addplayer){addPlayer(t.dataset.addplayer);return}
if(t.dataset.addto){addWith({project:db.Projects.find(p=>p.id==t.dataset.addto)?.name});return}
if(t.dataset.inrelease){addWith({release:t.dataset.inrelease});return}
if(t.dataset.ship){ship(t.dataset.ship);return}if(t.dataset.restore){restore(t.dataset.restore);return}
if(t.dataset.purge){const x=binned().find(e=>e.id==t.dataset.purge);sure(`Delete "${x.item.name}" forever? This cannot be undone.`).then(ok=>{if(ok){purge([x]);render()}});return}
if(t.id=='empty'){sure('Delete everything in Trash forever? This cannot be undone.').then(ok=>{if(ok){purge(binned());render()}});return}
if(t.id=='check'){updates('check');return}if(t.id=='restart'){restart();return}
if(t.id=='newtask'){newTask();return}if(t.id=='search'){palette();return}if(t.dataset.new){newTask(t.dataset.new);return}
if(t.id=='filter'){filterOpen=!filterOpen;render();return}if(t.dataset.f){filt[t.dataset.f]=filt[t.dataset.f]==t.dataset.val?'':t.dataset.val;filterOpen=false;render();return}if(t.dataset.view){view=t.dataset.view;render();return}
if(t.id=='send'){ask(draft);$('#ask')?.focus()}else if(t.dataset.ask){ask(t.dataset.ask)}else if(t.id=='clear'){chat=[];render()}
else if(t.id=='backups')window.store.backups();else if(t.id=='test')notify(true);else if(t.dataset.mode){db.settings.theme=t.dataset.mode;save();render()}else if(t.id=='tip'){db.settings.tip=true;save();render()}else if(t.id=='logout')window.store.logout();
else if(t.dataset.page){page=t.dataset.page;query='';render()}else if(t.dataset.edit)edit(t.dataset.edit,undefined,page=='Player Data'?'Players':page);
else if(t.id=='toggle'){db.settings.mini=!db.settings.mini;save();render()}
else if(t.id=='export'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db)]));a.download='zoomlings-backup.json';a.click()}};
document.onkeydown=e=>{if(e.ctrlKey&&e.key.toLowerCase()=='k'){e.preventDefault();if(!$('dialog').open)palette();return}
if(e.target.id=='cmd'){paletteKey(e);return}
if(e.key=='Enter'&&e.target.id=='q'&&page=='Player Data'){e.preventDefault();$('main [data-edit],main [data-addplayer]')?.click();return}
if(e.key=='Enter'&&e.target.id=='ask'&&!e.isComposing){ask(draft);return}
if(e.key=='Enter'&&e.target.id=='quick'&&e.target.value.trim()){const v=e.target.value.trim();quick='';e.target.value='';addTask(v);return}
if(e.key=='Escape'&&filterOpen){filterOpen=false;render();return}
if(e.key=='c'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&!$('dialog').open&&!$('#palette').open){e.preventDefault();newTask();return}
if(e.key=='Enter'&&(e.target.dataset.page||e.target.classList.contains('card')))e.target.click()};
document.oninput=e=>{if(e.target.id=='cmd'){results(e.target.value);return}if(e.target.id=='ask')draft=e.target.value;if(e.target.id=='quick')quick=e.target.value;if(e.target.id=='q'){query=e.target.value;render();const q=$('#q');q.focus();q.setSelectionRange(query.length,query.length)}};
document.onchange=async e=>{const {id,value,files}=e.target;if(id=='cmd')return;if(id=='upload'){upload([...files]);return}if(id=='range')range=+value;else if(['theme','accent','mini','notify'].includes(id)){db.settings[id]=id=='mini'?!!value:value;save()}
else if(id=='import'){try{const d=JSON.parse(await files[0].text());if(!d.settings||!Array.isArray(d.log)||!Object.keys(SCHEMA).every(k=>k=='Assets'||k=='Releases'||k=='Players'||Array.isArray(d[k])))throw 0;if(!await sure('Replace ALL shared data with this backup? This affects both of you.'))return;Object.keys(SCHEMA).forEach(k=>{if(k!='Assets'&&Array.isArray(d[k]))db[k]=d[k]});Object.assign(db.settings,d.settings);db.log=d.log;save()}catch{return warn('That file is not a Zoomlings backup.')}}else return;render()};
let drag;document.ondragstart=e=>drag=e.target.dataset.edit;document.ondragover=e=>{if(e.target.closest('.col'))e.preventDefault()};
document.ondrop=e=>{const c=e.target.closest('.col'),x=db.Tasks.find(i=>i.id==drag);if(c&&x&&x.status!=c.dataset.status)change(x,{status:c.dataset.status},`${x.name} moved to ${c.dataset.status}`)};
setInterval(()=>{if(page=='Live Activity')render()},3000);render();pull();window.store.me?.().then(n=>{me=n;render()}).catch(()=>{});setInterval(pull,5000);setTimeout(notify,8000);setInterval(notify,60000);
