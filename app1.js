'use strict';
/* ---------- helpers ---------- */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const todayStr=()=>ymd(new Date());
const newId=()=>{let r=''; try{r=crypto.randomUUID().replace(/-/g,'').slice(0,14)}catch(e){r=Math.random().toString(36).slice(2,10)+Date.now().toString(36)} return 'k'+r};
const dObj=s=>new Date(s+'T12:00:00');
const addDays=(s,n)=>{const d=dObj(s); d.setDate(d.getDate()+n); return ymd(d);};
const daysBetween=(a,b)=>Math.round((dObj(b)-dObj(a))/864e5);
const fmtDate=(s,o)=>dObj(s).toLocaleDateString('en-GB',o);
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const finite=a=>a.filter(x=>typeof x==='number'&&isFinite(x));
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const LONGD={day:'numeric',month:'short',year:'numeric'};
const deg=v=>v==null||!isFinite(v)?'–':Math.round(v)+'°';

function parseTime(str){
  const s=String(str==null?'':str).trim().replace(',','.');
  if(!s) return null;
  let m=s.match(/^(\d+)[:.](\d{1,2})\.(\d{1,3})$/);
  if(m){ if(+m[2]>=60) return NaN; return Math.round(((+m[1])*60+(+m[2]))*1000+parseFloat('0.'+m[3])*1000); }
  m=s.match(/^(\d+):(\d{1,2})$/);
  if(m){ if(+m[2]>=60) return NaN; return ((+m[1])*60+(+m[2]))*1000; }
  m=s.match(/^(\d+)(?:\.(\d{1,3}))?$/);
  if(m){ const v=Math.round(parseFloat(m[1]+'.'+(m[2]||'0'))*1000); return (v>=5000&&v<=600000)?v:NaN; }
  return NaN;
}
function fmt(ms){
  if(ms==null||!isFinite(ms)) return '–';
  const s=ms/1000; if(s<60) return s.toFixed(3);
  const m=Math.floor(s/60); return m+':'+(s-m*60).toFixed(3).padStart(6,'0');
}
const fmtN=n=>Number.isInteger(n)?String(n):n.toFixed(1);
function fmtSec(sec,dec){ if(sec>=60){const m=Math.floor(sec/60); const r=(sec-m*60).toFixed(dec); return m+':'+r.padStart(dec?3+dec:2,'0');} return sec.toFixed(dec); }
function niceTicks(min,max,n){
  const raw=(max-min)/n, pow=Math.pow(10,Math.floor(Math.log10(raw)));
  const f=raw/pow, step=(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*pow;
  const a=Math.floor(min/step)*step, b=Math.ceil(max/step)*step, out=[];
  for(let v=a; v<=b+step/2; v+=step) out.push(+v.toFixed(6));
  return {ticks:out,step};
}

/* ---------- weather (Open-Meteo, no key) ---------- */
const WX={place:'Château-Gaillard',lat:45.9667,lon:5.3167};
const WX_FC='https://api.open-meteo.com/v1/forecast?', WX_AR='https://archive-api.open-meteo.com/v1/archive?';
function wxDesc(c){
  if(c==null) return '';
  if(c===0) return 'Clear'; if(c<=2) return 'Partly cloudy'; if(c===3) return 'Overcast';
  if(c===45||c===48) return 'Fog'; if(c>=51&&c<=57) return 'Drizzle'; if(c>=61&&c<=67) return 'Rain';
  if(c>=71&&c<=77) return 'Snow'; if(c>=80&&c<=82) return 'Showers'; if(c>=85&&c<=86) return 'Snow showers'; if(c>=95) return 'Thunderstorm';
  return '';
}
function wxIcon(c){
  const sun='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4.2" fill="currentColor" fill-opacity=".25"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
  const cloud='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 9.1 4.5 4.5 0 0 0 7 18z" fill="currentColor" fill-opacity=".18"/></svg>';
  const part='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 3.5v1.6M3.5 8.5h1.6M5 5l1.1 1.1M12 5l-1.1 1.1"/><path d="M5.6 11.4a3.4 3.4 0 0 1 6-2.6"/><path d="M8 20h9a3.6 3.6 0 0 0 .5-7.15 5 5 0 0 0-9.4 1A3.1 3.1 0 0 0 8 20z" fill="currentColor" fill-opacity=".18"/></svg>';
  const rain='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14.5h10a3.8 3.8 0 0 0 .6-7.5A5.3 5.3 0 0 0 7.2 6 4.2 4.2 0 0 0 7 14.5z" fill="currentColor" fill-opacity=".18"/><path d="M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3"/></svg>';
  const snow='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14.5h10a3.8 3.8 0 0 0 .6-7.5A5.3 5.3 0 0 0 7.2 6 4.2 4.2 0 0 0 7 14.5z" fill="currentColor" fill-opacity=".18"/><path d="M8.5 19h.01M12 18h.01M15.5 19h.01M10 21.5h.01M14 21.5h.01" stroke-width="2.6"/></svg>';
  const fog='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 9h16M6 13h12M4 17h16"/></svg>';
  if(c==null) return cloud;
  if(c===0) return sun; if(c<=2) return part; if(c===3) return cloud; if(c===45||c===48) return fog;
  if((c>=71&&c<=77)||c===85||c===86) return snow; if(c>=51) return rain; return cloud;
}
async function getJSON(url,ms){
  const ctl=('AbortController' in window)?new AbortController():null;
  const t=setTimeout(()=>{ if(ctl) ctl.abort(); },ms||9000);
  try{ const r=await fetch(url,ctl?{signal:ctl.signal}:{}); if(!r.ok) throw new Error('HTTP '+r.status); return await r.json(); }
  finally{ clearTimeout(t); }
}
/* Weather for one date at Château-Gaillard: max/min, rain, sky, mean 10:00–17:00, and current temp when the date is today. */
async function fetchWx(date){
  const today=todayStr();
  if(date>addDays(today,15)) return null;
  const q='latitude='+WX.lat+'&longitude='+WX.lon+'&timezone=Europe%2FParis&start_date='+date+'&end_date='+date
    +'&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&hourly=temperature_2m';
  const age=daysBetween(date,today);
  const fc=WX_FC+q+(date===today?'&current=temperature_2m,weather_code':'');
  const urls=age<=60?[fc,WX_AR+q]:[WX_AR+q,fc];
  let lastErr=null;
  for(const u of urls){
    try{
      const j=await getJSON(u);
      const d=j&&j.daily; if(!d||d.temperature_2m_max==null||d.temperature_2m_max[0]==null) continue;
      const h=finite(((j.hourly&&j.hourly.temperature_2m)||[]).slice(10,18));
      const r1=v=>v==null?null:Math.round(v*10)/10;
      return {place:WX.place,max:r1(d.temperature_2m_max[0]),min:r1(d.temperature_2m_min[0]),rain:r1(d.precipitation_sum[0]),code:d.weather_code[0],
        day:h.length?r1(mean(h)):null, now:(j.current&&date===today)?r1(j.current.temperature_2m):null,
        fc:date>=today, at:Date.now()};
    }catch(e){ lastErr=e; }
  }
  if(lastErr) throw lastErr;
  return null;
}
function condFromWx(w){ if(!w||w.rain==null) return ''; return w.rain>=1?'Wet':w.rain>=0.2?'Damp':'Dry'; }

/* ---------- state + storage ---------- */
const BEST_FROM='2026-01-01', DEFAULT_TRACK='Circuit de Bugey';
const COLS=['days','reminders','tires','tirechanges','setups','checklist'];
const LS='kartlog.v2';
const S={ready:false,year:null,track:'',open:new Set(),enter:false,sub:{tires:'pressures',list:'get'},focus:null,setupTrack:DEFAULT_TRACK,suP:'',today:null,todayErr:false};
COLS.forEach(c=>S[c]=[]);
let ENTER=false, storageOk=true;
function load(){ try{ const j=JSON.parse(localStorage.getItem(LS)||'null'); if(j){ COLS.forEach(c=>{S[c]=Array.isArray(j[c])?j[c]:[];}); return true; } }catch(e){ storageOk=false; } return false; }
function save(){ try{ const o={v:2,savedAt:Date.now()}; COLS.forEach(c=>o[c]=S[c]); localStorage.setItem(LS,JSON.stringify(o)); return true; }catch(e){ storageOk=false; toast('Could not save on this device. Storage may be full or blocked.'); return false; } }
const clean=o=>JSON.parse(JSON.stringify(o));
function put(col,obj){ obj=clean(obj); const a=S[col]; const i=a.findIndex(x=>x.id===obj.id); if(i>=0) a[i]=obj; else a.push(obj); const ok=save(); render(); return ok; }
function del(col,id){ S[col]=S[col].filter(x=>x.id!==id); save(); render(); return true; }

/* ---------- derived ---------- */
const cmpDesc=(a,b)=>(b.date.localeCompare(a.date))||((b.createdAt||0)-(a.createdAt||0));
const nSess=d=>Math.max((d.sessions||[]).length,d.sessionCount||0,1);
function bestList(d){ if(typeof d.best==='number'&&isFinite(d.best)) return [d.best]; return finite((d.sessions||[]).map(s=>s.best)); }
function dayStats(d){ const b=bestList(d); return {best:b.length?Math.min(...b):null,mean:mean(b),n:nSess(d)}; }
function allTimeBest(){ let b=null; S.days.forEach(d=>{ if(d.date<BEST_FROM) return; const x=dayStats(d).best; if(x!=null&&(!b||x<b.ms)) b={ms:x,date:d.date}; }); return b; }
function trackRecords(){ const r={}; S.days.forEach(d=>{ if(d.date<BEST_FROM) return; const b=dayStats(d).best, t=(d.track||'').trim(); if(b!=null&&t) r[t]=Math.min(r[t]==null?Infinity:r[t],b); }); return r; }
function remStatus(r){
  const since=r.lastDate||null;
  const sess=S.days.filter(d=>!since||d.date>since).reduce((n,d)=>n+nSess(d),0);
  const days=since?Math.max(0,daysBetween(since,todayStr())):null;
  const rows=[]; let ratio=0;
  if(r.everySessions){ const q=sess/r.everySessions; ratio=Math.max(ratio,q); rows.push({label:'Sessions since',used:sess,of:r.everySessions,unit:'sessions',q}); }
  if(r.everyDays&&days!=null){ const q=days/r.everyDays; ratio=Math.max(ratio,q); rows.push({label:'Time since',used:days,of:r.everyDays,unit:'days',q}); }
  return {rows,ratio,level:ratio>=1?'over':ratio>=.8?'soon':'ok',sess,days};
}
function knownTracks(){ return [...new Set([DEFAULT_TRACK].concat(S.days.map(d=>(d.track||'').trim()),S.tires.map(d=>(d.track||'').trim())).filter(Boolean))]; }

/* ---------- icons ---------- */
const IC={
  ok:'<svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6" fill="currentColor"/><path d="M4 7.2l2 2 4-4.2" stroke="#fff" stroke-width="1.6" fill="none"/></svg>',
  soon:'<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1l6.2 11.2H.8z" fill="currentColor"/><path d="M7 5.2v3.2M7 10v.1" stroke="#fff" stroke-width="1.4"/></svg>',
  over:'<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M4.2 1h5.6L13 4.2v5.6L9.8 13H4.2L1 9.8V4.2z" fill="currentColor"/><path d="M7 3.8v4M7 9.6v.1" stroke="#fff" stroke-width="1.5"/></svg>'
};
const LV={ok:'On track',soon:'Due soon',over:'Overdue'};
const CHEV='<svg class="chev" viewBox="0 0 14 14" aria-hidden="true"><path d="M5 2l5 5-5 5"/></svg>';
const TIREICO='<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="var(--purple)"/><circle cx="20" cy="20" r="11" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-dasharray="2 1" pathLength="60"/><circle cx="20" cy="20" r="6" fill="#fff"/></svg>';
const CHK='<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.4l2.8 2.8L11 4.4"/></svg>';

let toastT=null;
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('show'),3000); }

/* ---------- routing + render ---------- */
const TABS=['log','tires','service','list','stats'];
function tab(){ const h=(location.hash||'').replace('#',''); return TABS.includes(h)?h:'log'; }
function render(){
  const t=tab();
  TABS.forEach(k=>{ const a=$('#t-'+k); if(k===t) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  const v=$('#view'); if(!S.ready) return;
  const mode=S.enter; S.enter=false; ENTER=(mode==='full');
  const ae=document.activeElement, keep=(ae&&ae.id&&ae.tagName==='INPUT'&&v.contains(ae))?{id:ae.id,val:ae.value}:null;
  const b=allTimeBest();
  $('#pb').innerHTML=b?'<span class="l">All-time best</span><span class="time">'+fmt(b.ms)+'</span><span class="d">'+fmtDate(b.date,LONGD)+'</span>':'';
  $('#tracks').innerHTML=knownTracks().map(x=>'<option value="'+esc(x)+'">').join('');
  v.innerHTML=(t==='log'?renderLog():t==='tires'?renderTires():t==='service'?renderService():t==='list'?renderList():renderStats());
  if(t==='stats') drawStats(!!mode);
  if(mode==='full'){ [...v.querySelectorAll(':scope > *:not(.days):not(.rems), :scope > .days > *, :scope > .rems > *')].slice(0,10).forEach((el,i)=>{ el.style.setProperty('--i',i); el.classList.add('in'); }); }
  if(keep){ const n=document.getElementById(keep.id); if(n){ n.value=keep.val; try{n.focus({preventScroll:true})}catch(e){} } }
  if(S.focus){ const f=S.focus; S.focus=null; const el=v.querySelector('[data-id="'+f+'"]'); if(el) requestAnimationFrame(()=>{ el.scrollIntoView({block:'center'}); el.classList.add('flash'); }); }
}
function seg(name,items,cur){
  const i=Math.max(0,items.findIndex(x=>x[0]===cur));
  return '<div class="seg" role="tablist" style="--n:'+items.length+';--i:'+i+'" data-seg="'+name+'"><span class="ind" aria-hidden="true"></span>'+items.map(x=>'<button type="button" role="tab" data-act="seg" data-seg="'+name+'" data-v="'+x[0]+'" aria-selected="'+(x[0]===cur)+'">'+x[1]+'</button>').join('')+'</div>';
}

/* ---------- LOG ---------- */
function todayCard(){
  const w=S.today;
  if(!w) return '<div class="card wx"><div class="ico">'+wxIcon(null)+'</div><div><div class="place">'+WX.place+' today</div><div class="desc">'+(S.todayErr?'Weather is not available offline. It fills in when you are back online.':'Getting the weather…')+'</div></div><div class="big"></div></div>';
  const now=w.now!=null?'Now '+deg(w.now)+' · ':'';
  return '<div class="card wx"><div class="ico">'+wxIcon(w.code)+'</div><div style="min-width:0"><div class="place">'+WX.place+' today</div><div class="desc">'+now+esc(wxDesc(w.code))+(w.rain?' · '+w.rain+' mm':'')+' · low '+deg(w.min)+'</div></div><div class="big"><b>'+deg(w.max)+'</b><span>max</span></div></div>';
}
function dueBanner(){
  const due=S.reminders.map(r=>({r,s:remStatus(r)})).filter(x=>x.s.level!=='ok').sort((a,b)=>b.s.ratio-a.s.ratio);
  if(!due.length) return '';
  const over=due.some(x=>x.s.level==='over');
  return '<a class="banner'+(over?' over':'')+'" href="#service"><span class="pill '+(over?'over':'soon')+'" style="padding:0;background:none">'+IC[over?'over':'soon']+'</span><span class="grow">'+due.map(x=>esc(x.r.name)+' '+(x.s.level==='over'?'overdue':'due soon')).join(' · ')+'</span></a>';
}
function wxLine(d){
  const w=d.wx;
  if(!w) return d.date<=addDays(todayStr(),15)?'<div class="wxline"><span class="wxi">'+wxIcon(null)+'</span><span>Weather for '+WX.place+' fills in when you are online.</span></div>':'';
  const parts=['Max <b>'+deg(w.max)+'</b>','min <b>'+deg(w.min)+'</b>'];
  if(w.now!=null) parts.push('<b>'+deg(w.now)+'</b> when logged'); else if(w.day!=null) parts.push('<b>'+deg(w.day)+'</b> 10:00–17:00');
  if(w.rain!=null) parts.push('<b>'+w.rain+'</b> mm rain');
  return '<div class="wxline"><span class="wxi">'+wxIcon(w.code)+'</span><span>'+WX.place+(w.fc?' forecast':'')+': '+esc(wxDesc(w.code))+' · '+parts.join(' · ')+'</span></div>';
}
function renderLog(){
  const days=[...S.days].sort(cmpDesc), rec=trackRecords();
  let h='<div class="titlebar"><h1>Track days</h1><button class="btn primary" data-act="new-day">Log a day</button></div>'+todayCard()+dueBanner();
  if(!days.length) return h+'<div class="card empty"><h2>No track days yet</h2><p>Log a day with its best lap and sessions. The weather at '+WX.place+' is added for you.</p><div class="row"><button class="btn" data-act="import">Import backup</button><button class="btn primary" data-act="new-day">Log your first day</button></div></div>';
  let year=null;
  days.forEach(d=>{
    const y=d.date.slice(0,4);
    if(y!==year){ if(year!==null) h+='</div>'; year=y; h+='<div class="yearhead">'+y+'</div><div class="days">'; }
    const st=dayStats(d), t=(d.track||'').trim(), open=S.open.has(d.id);
    const isRec=st.best!=null&&t&&d.date>=BEST_FROM&&rec[t]===st.best&&S.days.filter(x=>(x.track||'').trim()===t).length>1;
    const mx=d.wx&&d.wx.max!=null?'<span class="hot num">'+deg(d.wx.max)+' max</span>':(d.temp!=null?'<span class="num">'+d.temp+'°C</span>':'');
    const meta=[fmtN(st.n)+(st.n===1?' session':' sessions'),mx,esc(d.cond||'')].filter(Boolean).join(' · ');
    const changed=S.tirechanges.some(c=>c.date===d.date);
    h+='<div class="day'+(open?' open':'')+'" data-id="'+d.id+'"><button type="button" class="dhead" data-act="toggle" data-id="'+d.id+'" aria-expanded="'+open+'">'
      +'<div class="dd"><b>'+dObj(d.date).getDate()+'</b><span>'+MONTHS[dObj(d.date).getMonth()]+'</span></div>'
      +'<div class="dmain"><div class="dtrack">'+esc(t||'Unnamed track')+'</div><div class="dmeta">'+meta+(isRec?' <span class="tag rec">Track record</span>':'')+'</div></div>'
      +'<div class="dbest"><span class="label">Best</span><span class="time">'+fmt(st.best)+'</span></div>'+CHEV+'</button>'
      +'<div class="dwrap"><div><div class="detail"><div class="dgrid">'
      +'<div><span class="label">Best lap</span><span class="v time">'+fmt(st.best)+'</span></div>'
      +'<div><span class="label">Sessions</span><span class="v">'+fmtN(st.n)+'</span></div>'
      +'<div><span class="label">Max temp</span><span class="v">'+(d.wx&&d.wx.max!=null?deg(d.wx.max):'–')+'</span></div>'
      +'<div><span class="label">Conditions</span><span class="v">'+esc(d.cond||'–')+'</span></div></div>'
      +wxLine(d)
      +(d.temp!=null?'<p class="sub" style="margin-top:8px">Air you noted: '+d.temp+'°C</p>':'')
      +(changed?'<p style="margin-top:10px"><span class="tag tc">Tires changed this day</span></p>':'')
      +(d.notes?'<p class="notes">'+esc(d.notes)+'</p>':'')
      +'<div class="actions"><button class="btn small danger" data-act="del-day" data-id="'+d.id+'">Delete</button><button class="btn small" data-act="edit-day" data-id="'+d.id+'">Edit</button></div></div></div></div></div>';
  });
  return h+'</div>';
}
