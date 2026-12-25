// Simulated data source. Replace Analytics.days() with a Roblox-backed provider later (keys stay in main.js).
const Analytics=(()=>{let s=7;const r=()=>(s=s*16807%2147483647)/2147483647;const all=[];
for(let i=0;i<180;i++){const d=new Date();d.setDate(d.getDate()-179+i);const w=[0,6].includes(d.getDay())?1.25:1;
const dau=Math.round((2400+i*9)*w*(.94+r()*.12)),fresh=Math.round(dau*(.18+r()*.06)),sessions=Math.round(dau*(1.5+r()*.2)),mins=15+r()*5,buyers=Math.round(dau*(.022+r()*.008)),sales=Math.round(buyers*1.3);
const dev=sales*(70+r()*20|0),pass=sales*(35+r()*15|0),prem=Math.round(dau*mins*.12);
all.push({date:d.toISOString().slice(0,10),dau,fresh,returning:dau-fresh,sessions,mins,hours:Math.round(sessions*mins/60),ccu:Math.round(sessions*mins/1440*1.8),buyers,sales,dev,pass,prem,revenue:dev+pass+prem,d1:28+r()*8,d7:11+r()*4,d14:7+r()*3,d30:3+r()*2})}
return{days:()=>all}})();
