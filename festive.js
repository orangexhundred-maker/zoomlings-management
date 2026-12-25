// Christmas decorations (1 Dec to 6 Jan), Discord pictures and status, Copy for Discord
(()=>{
const now=new Date();
if(now.getMonth()==11||(now.getMonth()==0&&now.getDate()<=6)){
 const css=document.createElement('style');
 css.textContent=`.xmas{position:fixed;pointer-events:none;z-index:50}
#lights{top:0;left:0;right:0;height:20px;display:flex;justify-content:space-between;padding:0 8px;border-top:2px solid #355e3b;overflow:hidden}
#lights i{width:8px;height:12px;margin-top:1px;border-radius:50%;color:#ff5a5f;background:currentColor;box-shadow:0 0 9px 2px currentColor;animation:twinkle 1.6s infinite alternate}
#lights i:nth-child(4n+2){color:#ffd166;animation-delay:.4s}#lights i:nth-child(4n+3){color:#4cd97b;animation-delay:.8s}#lights i:nth-child(4n){color:#4dabf7;animation-delay:1.2s}
@keyframes twinkle{to{opacity:.3;box-shadow:none}}
#tree{left:92px;bottom:80px;width:76px;opacity:.95}body.mini #tree{display:none}@media(max-height:740px){#tree{display:none}}#tree circle{animation:twinkle 1.4s infinite alternate}#tree circle:nth-of-type(even){animation-delay:.7s}
@media(prefers-reduced-motion:reduce){.xmas,.xmas *{animation:none!important}}`;
 document.head.append(css);
 const add=(tag,id,html='')=>{const e=document.createElement(tag);e.id=id;e.className='xmas';e.innerHTML=html;document.body.append(e);return e};
 add('div','lights','<i></i>'.repeat(32));
 add('div','tree',`<svg viewBox="0 0 80 100"><rect x="34" y="82" width="12" height="14" fill="#8a5a33"/>
<path d="M40 14 62 44H52L69 66H56L75 86H5L24 66H11L28 44H18Z" fill="#2f8f4e"/>
<path d="m40 2 4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1z" fill="#ffd166"/>
<circle cx="33" cy="40" r="4" fill="#ff5a5f"/><circle cx="49" cy="55" r="4" fill="#ffd166"/><circle cx="28" cy="62" r="4" fill="#4dabf7"/><circle cx="56" cy="76" r="4" fill="#ff5a5f"/><circle cx="24" cy="78" r="4" fill="#ffd166"/></svg>`);
 // Snow for a few seconds each time the app opens
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
  const c=add('canvas','snow'),g=c.getContext('2d'),W=c.width=innerWidth,H=c.height=innerHeight,start=performance.now();
  c.style.cssText='inset:0;transition:opacity 2s';
  const flakes=Array.from({length:160},()=>({x:Math.random()*W,y:Math.random()*-H,r:1+Math.random()*2.5,v:1.5+Math.random()*2}));
  const fall=t=>{g.clearRect(0,0,W,H);g.fillStyle=document.body.classList.contains('light')?'#9cc3ea':'#fff';
   for(const f of flakes){f.y+=f.v;f.x+=Math.sin((f.y+f.r*40)/40)*.6;g.beginPath();g.arc(f.x,f.y,f.r,0,7);g.fill()}
   if(t-start>8000)c.style.opacity=0;if(t-start<10000)requestAnimationFrame(fall);else c.remove()};
  requestAnimationFrame(fall)}
}
// Share my Discord picture with the other person
setTimeout(async()=>{try{const f=await window.store.face?.();if(!f?.url||!f.name)return;
 const name=f.name.toLowerCase(),id=LEADS.indexOf(name)+1;if(!id)return;
 if(db.Faces.find(x=>x.name==name)?.url==f.url)return;
 db.Faces=[...db.Faces.filter(x=>x.name!=name),{id,name,url:f.url}];save();render()}catch(e){console.log(e.message)}},6000);
// Discord status
setInterval(()=>window.store.status?.(TITLES[page]||page),15000);
// Copy for Discord
window.discordText=(c,x)=>c=='Releases'
 ?[`**${x.name}** (${x.status||'Planned'})`,x.due&&`Date: ${x.due}`,...db.Tasks.filter(t=>t.release==x.name||t.release==x.id).map(t=>`${t.status=='Completed'?'✅':'⬜'} ${t.name}`)].filter(Boolean).join('\n')
 :[`**${x.name}**`,[x.status,x.priority&&x.priority+' priority',x.assignee,x.due&&'due '+x.due].filter(Boolean).join(' | '),x.description].filter(Boolean).join('\n');
document.addEventListener('click',async e=>{const b=e.target.closest('[data-copydc]');if(!b)return;
 const [c,id]=b.dataset.copydc.split(':'),x=db[c].find(i=>i.id==id);if(!x)return;
 await navigator.clipboard.writeText(discordText(c,x).slice(0,2000));b.textContent='Copied'});
})();
