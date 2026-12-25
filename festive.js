// Christmas decorations (1 Dec to 6 Jan), Discord pictures and status, Copy for Discord
(()=>{
const now=new Date();
if(now.getMonth()==11||(now.getMonth()==0&&now.getDate()<=6)){
 const css=document.createElement('style');
 css.textContent=`.xmas{position:fixed;pointer-events:none;z-index:50}
#lights{top:0;right:0;height:34px}
#lights .glow{animation:glow 3s ease-in-out infinite}@keyframes glow{50%{opacity:.25}}
#scene{left:20px;bottom:74px;width:220px;height:170px}#scene img{position:absolute;filter:drop-shadow(0 7px 9px #0007)}
#scene .t{left:42px;bottom:12px;width:140px}#scene .m{left:6px;bottom:8px;width:68px;transform-origin:bottom;animation:sway 4s ease-in-out infinite}
#scene .g1{right:30px;bottom:4px;width:52px}#scene .g2{right:6px;bottom:6px;width:36px;filter:hue-rotate(200deg) drop-shadow(0 6px 8px #0007)}
#scene .halo{position:absolute;left:30px;top:0;width:164px;height:164px;background:radial-gradient(closest-side,#ffd16640,transparent);animation:glow 4s ease-in-out infinite}
#scene .mound{position:absolute;left:0;bottom:0;width:100%;height:22px;border-radius:50% 50% 12px 12px/80% 80% 12px 12px;background:linear-gradient(#fff,#b9d4f2)}
#scene i{position:absolute;color:#ffe29a;font-style:normal;text-shadow:0 0 8px #ffd166;animation:spark 2.8s ease-in-out infinite}
@keyframes sway{50%{transform:rotate(4deg)}}@keyframes spark{0%,100%{opacity:0;transform:scale(.4)}50%{opacity:1;transform:scale(1.1) rotate(45deg)}}
nav{background-image:linear-gradient(170deg,#c6283822,transparent 35%,#1f8f4e1f)!important}
#frost{inset:0;box-shadow:inset 0 0 90px #9fd0ff1c;z-index:49}
.brand{position:relative}.hat{width:38px;height:38px;flex:none;pointer-events:none}.brand .logo{min-width:0;max-width:118px!important}
body.mini #scene,body.mini .hat{display:none}@media(max-height:780px){#scene{display:none}}
@media(prefers-reduced-motion:reduce){.xmas,.xmas *{animation:none!important}}`;
 document.head.append(css);
 const add=(tag,id)=>{const e=document.createElement(tag);e.id=id;e.className='xmas';document.body.append(e);return e};
 // Lights: a sagging wire with glass bulbs and soft halos
 const lights=add('div','lights'),colours=['#ff4d4d','#ffc940','#35d07f','#4aa8ff'];
 const string=()=>{const left=document.querySelector("nav").getBoundingClientRect().right,W=innerWidth-left,span=160;let wire='M0 2',bulbs='',n=0;
  for(let x=0;x<W;x+=span){wire+=` Q${x+span/2} 22 ${x+span} 2`;
   for(const t of [.2,.5,.8]){const c=colours[n%4],bx=x+span*t,by=2+40*t*(1-t),tilt=(t-.5)*-30;
    bulbs+=`<g transform="translate(${bx} ${by}) rotate(${tilt})"><circle class="glow" style="animation-delay:-${(n%4)*.75}s" cy="10" r="13" fill="url(#h${n%4})"/><rect x="-2.5" width="5" height="5" rx="1" fill="#56605a"/><path d="M-3 5C-6 9-4 15 0 18C4 15 6 9 3 5Z" fill="${c}"/><ellipse cx="-1.6" cy="9" rx="1" ry="2.6" fill="#fff" opacity=".65"/></g>`;n++}}
  lights.innerHTML=`<svg width="${W}" height="34"><defs>${colours.map((c,i)=>`<radialGradient id="h${i}"><stop stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs><path d="${wire}" fill="none" stroke="#3d5245" stroke-width="1.5"/>${bulbs}</svg>`};
 string();addEventListener('resize',string);
 const scene=add('div','scene');
 scene.innerHTML='<div class="halo"></div><div class="mound"></div><img class="t" src="tree.png" alt=""><img class="m" src="snowman.png" alt=""><img class="g1" src="gift.png" alt=""><img class="g2" src="gift.png" alt="">'+Array.from({length:7},(_,i)=>`<i style="left:${62+(i*37)%90}px;top:${18+(i*53)%96}px;animation-delay:-${i*.45}s">✦</i>`).join('');
 // Santa hat on the sidebar logo, put back whenever the sidebar is redrawn
 const hat=()=>{const b=document.querySelector('.brand');if(b&&!b.querySelector('.hat'))b.insertAdjacentHTML('afterbegin','<img class="hat" src="icon-xmas.png" alt="">')};
 new MutationObserver(hat).observe(document.querySelector('nav'),{childList:true});hat();
 add('div','frost');
 const greet=()=>{const h=document.querySelector('main h1');if(h&&/^Good /.test(h.textContent))h.textContent=h.textContent.replace(/^Good \w+/,'Merry Christmas')};
 new MutationObserver(greet).observe(document.querySelector('main'),{childList:true});greet();
 // Snow: three depths of soft flakes with a slow gusting wind
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
  const c=add('canvas','snow'),g=c.getContext('2d'),W=innerWidth,H=innerHeight,d=devicePixelRatio||1;
  c.width=W*d;c.height=H*d;c.style.cssText=`left:0;top:0;width:${W}px;height:${H}px;transition:opacity 3s`;g.scale(d,d);
  const dot=document.createElement('canvas');dot.width=dot.height=32;const q=dot.getContext('2d'),fade=q.createRadialGradient(16,16,0,16,16,16);
  const tint=document.body.classList.contains('light')?'130,170,215':'255,255,255';
  fade.addColorStop(0,`rgba(${tint},1)`);fade.addColorStop(.4,`rgba(${tint},.8)`);fade.addColorStop(1,`rgba(${tint},0)`);q.fillStyle=fade;q.fillRect(0,0,32,32);
  const flakes=Array.from({length:300},(_,i)=>{const z=i<190?.35:i<275?.65:1;return {z,big:i>=286,keep:i%7==0,x:Math.random()*W,y:Math.random()*H*1.6-H*1.3,s:3+z*z*9*(.7+Math.random()*.6),p:Math.random()*7}});
  const crystal=new Image();crystal.src='flake.png';let last=performance.now();const start=last;
  const fall=t=>{const k=Math.min(t-last,50)/1000;last=t;g.clearRect(0,0,W,H);const wind=14+Math.sin(t/2300)*22;
   for(const f of flakes){f.y+=(40+f.z*110)*k;f.x=(f.x+(wind*f.z+Math.sin(t/700+f.p)*14*f.z)*k+W)%W;if(f.y>H){if(t-start>9000&&!f.keep)continue;f.y=-30}
    g.globalAlpha=(.25+f.z*.6)*(t-start>9000?.6:1);
    if(f.big){g.save();g.translate(f.x,f.y);g.rotate(t/1500+f.p);const s=f.s*2;g.drawImage(crystal,-s/2,-s/2,s,s);g.restore()}else g.drawImage(dot,f.x,f.y,f.s,f.s)}
   requestAnimationFrame(fall)};
  requestAnimationFrame(fall)}
}
// Share my Discord picture with the other person
const shareFace=async()=>{try{const f=await window.store.face?.();if(!f?.url)return;
 if(f.url.startsWith('https://cdn.discordapp.com/')){myFace=f.url;render()}
 const name=LEADS.find(l=>f.name.toLowerCase().includes(l)),id=LEADS.indexOf(name)+1;if(!id||db.Faces.find(x=>x.name==name)?.url==f.url)return;
 db.Faces=[...db.Faces.filter(x=>x.name!=name),{id,name,url:f.url}];save();render()}catch(e){console.log(e.message)}};
setTimeout(shareFace,1500);setTimeout(shareFace,12000);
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
