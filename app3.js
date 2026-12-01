'use strict';
/* ---------- STATS ---------- */
function yearsAvailable(){ const ys=new Set(S.days.map(d=>d.date.slice(0,4))); ys.add(String(new Date().getFullYear())); return [...ys].sort().reverse(); }
let STATS=null;
function statsData(){
  const ys=yearsAvailable();
  if(!S.year||!ys.includes(S.year)){ S.year=ys.find(y=>S.days.some(d=>d.date.startsWith(y)))||ys[0]; }
  const yearDays=S.days.filter(d=>d.date.startsWith(S.year));
  const trackNames=[...new Set(yearDays.map(d=>(d.track||'').trim()||'Unnamed'))];
  if(S.track&&!trackNames.includes(S.track)) S.track='';
  const days=yearDays.filter(d=>!S.track||((d.track||'').trim()||'Unnamed')===S.track).sort((a,b)=>a.date.localeCompare(b.date)||((a.createdAt||0)-(b.createdAt||0)));
  const bests=days.flatMap(bestList), sessionTotal=days.reduce((n,d)=>n+nSess(d),0);
  const pts=days.map(d=>{const st=dayStats(d); return {date:d.date,track:d.track,best:st.best,n:st.n,max:d.wx?d.wx.max:null};}).filter(p=>p.best!=null);
  const months=Array(12).fill(0); days.forEach(d=>{months[dObj(d.date).getMonth()]+=nSess(d);});
  const tr={}; yearDays.forEach(d=>{const t=(d.track||'').trim()||'Unnamed', o=tr[t]||(tr[t]={visits:0,sessions:0,bests:[]}); o.visits++; o.sessions+=nSess(d); bestList(d).forEach(b=>o.bests.push(b));});
  const changes=sortedChanges().filter(c=>c.date.startsWith(S.year));
  const maxes=finite(days.map(d=>d.wx&&d.wx.max));
  const scatter=S.days.filter(d=>d.wx&&d.wx.max!=null&&dayStats(d).best!=null&&(!S.track||((d.track||'').trim()||'Unnamed')===S.track)).map(d=>({date:d.date,t:d.wx.max,best:dayStats(d).best,cur:d.date.startsWith(S.year)}));
  return {ys,days,trackNames,sessionTotal,bests,pts,months,tr,changes,maxes,scatter};
}
function renderStats(){
  const d=STATS=statsData();
  let h='<div class="titlebar"><h1>Stats</h1></div><div class="chips" role="group" aria-label="Year">'+d.ys.map(y=>'<button class="chip" data-act="year" data-y="'+y+'" aria-pressed="'+(y===S.year)+'">'+y+'</button>').join('')+'</div>';
  if(d.trackNames.length>1) h+='<div class="chips" role="group" aria-label="Track" style="margin-top:8px"><button class="chip" data-act="track" data-t="" aria-pressed="'+(!S.track)+'">All tracks</button>'+d.trackNames.map(t=>'<button class="chip" data-act="track" data-t="'+esc(t)+'" aria-pressed="'+(S.track===t)+'">'+esc(t)+'</button>').join('')+'</div>';
  if(!d.days.length) return h+'<div class="card empty" style="margin-top:14px"><h2>No days logged in '+S.year+'</h2><p>Log a track day and your totals and lap graph show up here.</p><div class="row"><button class="btn primary" data-act="new-day">Log a day</button></div></div>';
  const tile=(l,v,s,cls,c)=>'<div class="card tile"><div class="label">'+l+'</div><div class="v '+(cls||'')+'"'+(c?' style="--c:'+c+'"':'')+'>'+v+'</div>'+(s?'<div class="s">'+s+'</div>':'')+'</div>';
  h+='<div class="tiles">'+tile('Track days',d.days.length,'in '+S.year,'','var(--accent)')
    +tile('Sessions',fmtN(d.sessionTotal),(d.sessionTotal/d.days.length).toFixed(1)+' per day','','var(--green)')
    +tile('Best lap',fmt(d.bests.length?Math.min(...d.bests):null),'fastest of the year','time','var(--s2)')
    +tile('Average best',fmt(mean(d.bests)),'mean of day bests','time')
    +tile('Avg max temp',d.maxes.length?deg(mean(d.maxes)):'–',d.maxes.length?'range '+deg(Math.min(...d.maxes))+' to '+deg(Math.max(...d.maxes)):'at '+WX.place,'','var(--sky)')
    +tile('Tire changes',d.changes.length,'in '+S.year,'','var(--purple)')+'</div>';
  h+='<section class="card panel"><h2>Lap times by day</h2><p class="sub">Lower is faster.'+(d.changes.length?' Pins mark tire changes.':'')+'</p><div class="legend"><span><i></i>Best of day</span>'+(d.changes.length?'<span><i class="p"></i>Tire change</span>':'')+'</div><div class="chart" id="ch-line"></div>'
    +'<details><summary>Show as table</summary><div class="scroll"><table class="t"><thead><tr><th>Day</th><th>Best</th><th>Sessions</th><th>Max temp</th></tr></thead><tbody>'
    +d.pts.map(p=>'<tr><td>'+fmtDate(p.date,{day:'numeric',month:'short'})+'</td><td><span class="time">'+fmt(p.best)+'</span></td><td class="num">'+fmtN(p.n)+'</td><td class="num">'+deg(p.max)+'</td></tr>').join('')+'</tbody></table></div></details></section>';
  if(d.scatter.length>=2) h+='<section class="card panel"><h2>Temperature vs lap time</h2><p class="sub">Each dot is one day, by the max temperature at '+WX.place+'. All years are shown so the pattern has enough days.</p><div class="legend"><span><i class="d"></i>'+S.year+'</span><span><i class="o"></i>Other years</span></div><div class="chart" id="ch-temp"></div></section>';
  h+='<section class="card panel"><h2>Sessions per month</h2><div class="chart" id="ch-bars"></div></section>';
  const tracks=Object.entries(d.tr).sort((a,b)=>b[1].sessions-a[1].sessions);
  h+='<section class="card panel"><h2>By track</h2><div class="scroll"><table class="t"><thead><tr><th>Track</th><th>Days</th><th>Sessions</th><th>Best</th><th>Average</th></tr></thead><tbody>'
    +tracks.map(([t,o])=>'<tr><td>'+esc(t)+'</td><td class="num">'+o.visits+'</td><td class="num">'+fmtN(o.sessions)+'</td><td><span class="time">'+fmt(o.bests.length?Math.min(...o.bests):null)+'</span></td><td><span class="time">'+fmt(mean(o.bests))+'</span></td></tr>').join('')+'</tbody></table></div></section>';
  return h;
}
function drawStats(anim){
  if(!STATS||!STATS.days.length) return;
  const a=$('#ch-line'), b=$('#ch-bars'), c=$('#ch-temp');
  if(a) drawLine(a,STATS.pts,STATS.changes,anim);
  if(c) drawTemp(c,STATS.scatter,anim);
  if(b) drawBars(b,STATS.months,anim);
}
function lapAxis(vals){
  let min=Math.min(...vals), max=Math.max(...vals);
  if(max-min<1200){const c=(max+min)/2; min=c-600; max=c+600;}
  const p=(max-min)*.1; min-=p; max+=p;
  const nt=niceTicks(min/1000,max/1000,4);
  return {nt,y0:nt.ticks[0]*1000,y1:nt.ticks[nt.ticks.length-1]*1000,dec:nt.step<0.1?2:nt.step<1?1:0};
}
function drawLine(el,pts,changes,anim){
  if(!pts.length){ el.innerHTML=''; return; }
  const W=Math.max(280,Math.floor(el.clientWidth)||600), H=250, L=50, R=16, T=changes.length?34:14, B=28;
  const ax=lapAxis(pts.map(p=>p.best)), n=pts.length, iw=W-L-R, ih=H-T-B;
  const X=i=>n===1?L+iw/2:L+i*iw/(n-1), Y=v=>T+(ax.y1-v)/(ax.y1-ax.y0)*ih;
  const XD=date=>{ if(n===1||date<=pts[0].date) return X(0); if(date>=pts[n-1].date) return X(n-1); for(let i=0;i<n-1;i++){ if(date>=pts[i].date&&date<=pts[i+1].date){ const sp=daysBetween(pts[i].date,pts[i+1].date)||1; return X(i)+(daysBetween(pts[i].date,date)/sp)*(X(i+1)-X(i)); } } return X(n-1); };
  let s='<svg viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" role="img" aria-label="Best lap for each track day">';
  ax.nt.ticks.forEach(t=>{ const y=Y(t*1000); s+='<line class="gl" x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'"/><text class="ax" x="'+(L-8)+'" y="'+(y+4)+'" text-anchor="end">'+fmtSec(t,ax.dec)+'</text>'; });
  if(n>1) s+='<path'+(anim?' class="draw" pathLength="1"':'')+' d="'+pts.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+','+Y(p.best).toFixed(1)).join('')+'" fill="none" stroke="var(--s1)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
  const bi=pts.reduce((k,p,i)=>p.best<pts[k].best?i:k,0);
  pts.forEach((p,i)=>{ s+='<circle'+(anim?' class="fadein"':'')+' cx="'+X(i)+'" cy="'+Y(p.best)+'" r="'+(i===bi?6:4.5)+'" fill="'+(i===bi?'var(--surface)':'var(--s1)')+'" stroke="'+(i===bi?'var(--s1)':'var(--surface)')+'" stroke-width="'+(i===bi?3:2)+'"/>'; });
  const lab=new Set([0,n-1]); if(n>=5) lab.add(Math.floor((n-1)/2));
  [...lab].forEach(i=>{ const an=i===0&&n>1?'start':i===n-1&&n>1?'end':'middle'; s+='<text class="ax" x="'+X(i)+'" y="'+(H-8)+'" text-anchor="'+an+'">'+fmtDate(pts[i].date,{day:'numeric',month:'short'})+'</text>'; });
  s+='<line id="xh" x1="0" x2="0" y1="'+T+'" y2="'+(H-B)+'" stroke="var(--muted)" stroke-width="1" visibility="hidden"/><rect id="hit" x="'+L+'" y="0" width="'+iw+'" height="'+H+'" fill="transparent"/>';
  const placed=[];
  changes.forEach(c=>{
    let x=XD(c.date); placed.forEach(px=>{ if(Math.abs(px-x)<18) x=px+18; }); x=Math.min(x,W-R); placed.push(x);
    const label=fmtDate(c.date,{day:'numeric',month:'short'})+' tire change';
    s+='<g class="pin" data-act="pin" data-id="'+c.id+'" tabindex="0" role="link" aria-label="'+esc(label)+'"><title>'+esc(label)+'</title>'
      +'<line x1="'+x+'" x2="'+x+'" y1="'+(T-6)+'" y2="'+(H-B)+'" stroke="var(--s3)" stroke-opacity=".45" stroke-width="1.5" stroke-dasharray="3 3"/>'
      +'<circle cx="'+x+'" cy="'+(T-16)+'" r="10" fill="var(--s3)" stroke="var(--surface)" stroke-width="2"/><circle cx="'+x+'" cy="'+(T-16)+'" r="3" fill="#fff"/>'
      +'<rect x="'+(x-16)+'" y="'+(T-30)+'" width="32" height="'+(H-B-T+30)+'" fill="transparent"/></g>';
  });
  s+='</svg><div class="tip" hidden></div>';
  el.innerHTML=s;
  const svg=el.querySelector('svg'), tip=el.querySelector('.tip'), xh=el.querySelector('#xh'), hit=el.querySelector('#hit');
  const at=ev=>{
    const r=svg.getBoundingClientRect(), px=(ev.clientX-r.left)*(W/r.width);
    const k=n>1?Math.max(0,Math.min(n-1,Math.round((px-L)/iw*(n-1)))):0, p=pts[k], x=X(k);
    xh.setAttribute('x1',x); xh.setAttribute('x2',x); xh.setAttribute('visibility','visible'); tip.hidden=false;
    tip.innerHTML=fmtDate(p.date,{weekday:'short',day:'numeric',month:'short'})+'<br>Best <b>'+fmt(p.best)+'</b>'+(p.max!=null?' &nbsp; Max '+deg(p.max):'');
    const tw=tip.offsetWidth, left=Math.max(tw/2,Math.min(r.width-tw/2,x*(r.width/W)));
    tip.style.left=left+'px'; tip.style.top=Math.max(0,Y(p.best)*(r.height/H)-tip.offsetHeight-12)+'px';
  };
  hit.addEventListener('pointermove',at); hit.addEventListener('pointerdown',at);
  hit.addEventListener('pointerleave',()=>{ tip.hidden=true; xh.setAttribute('visibility','hidden'); });
}
function drawTemp(el,pts,anim){
  const W=Math.max(280,Math.floor(el.clientWidth)||600), H=230, L=50, R=16, T=12, B=34;
  const ax=lapAxis(pts.map(p=>p.best));
  let tmin=Math.min(...pts.map(p=>p.t)), tmax=Math.max(...pts.map(p=>p.t)); if(tmax-tmin<6){const c=(tmax+tmin)/2; tmin=c-3; tmax=c+3;}
  const xt=niceTicks(tmin-1,tmax+1,5), x0=xt.ticks[0], x1=xt.ticks[xt.ticks.length-1];
  const X=v=>L+(v-x0)/(x1-x0)*(W-L-R), Y=v=>T+(ax.y1-v)/(ax.y1-ax.y0)*(H-T-B);
  let s='<svg viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" role="img" aria-label="Best lap against max temperature">';
  ax.nt.ticks.forEach(t=>{ const y=Y(t*1000); s+='<line class="gl" x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'"/><text class="ax" x="'+(L-8)+'" y="'+(y+4)+'" text-anchor="end">'+fmtSec(t,ax.dec)+'</text>'; });
  xt.ticks.forEach(t=>{ s+='<text class="ax" x="'+X(t)+'" y="'+(H-16)+'" text-anchor="middle">'+t+'°</text>'; });
  s+='<text class="ax" x="'+(L+(W-L-R)/2)+'" y="'+(H-2)+'" text-anchor="middle">Max temperature (°C)</text>';
  [...pts].sort((a,b)=>a.cur-b.cur).forEach((p,i)=>{
    s+='<circle'+(anim?' class="fadein"':'')+' cx="'+X(p.t).toFixed(1)+'" cy="'+Y(p.best).toFixed(1)+'" r="5" fill="'+(p.cur?'var(--sky)':'var(--muted)')+'" fill-opacity="'+(p.cur?1:.55)+'" stroke="var(--surface)" stroke-width="1.5"><title>'+fmtDate(p.date,LONGD)+': '+fmt(p.best)+' at '+deg(p.t)+' max</title></circle>';
  });
  el.innerHTML=s+'</svg>';
}
function drawBars(el,counts,anim){
  const W=Math.max(280,Math.floor(el.clientWidth)||600), H=170, L=28, R=6, T=20, B=24;
  const max=Math.max(1,...counts), nt=niceTicks(0,max,3), top=nt.ticks[nt.ticks.length-1]||1;
  const bw=(W-L-R)/12, w=Math.min(30,bw*.62), ih=H-T-B, Y=v=>T+(top-v)/top*ih;
  let s='<svg viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" role="img" aria-label="Sessions per month">';
  nt.ticks.filter(t=>Number.isInteger(t)).forEach(t=>{ const y=Y(t); s+='<line class="gl" x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'"/><text class="ax" x="'+(L-6)+'" y="'+(y+4)+'" text-anchor="end">'+t+'</text>'; });
  counts.forEach((c,i)=>{
    const x=L+i*bw+(bw-w)/2, y=Y(c), h=H-B-y;
    if(c>0){ const r=Math.min(4,h);
      s+='<path'+(anim?' class="grow" style="--i:'+i+'"':'')+' d="M'+x+','+(y+h)+'V'+(y+r)+'Q'+x+','+y+' '+(x+r)+','+y+'H'+(x+w-r)+'Q'+(x+w)+','+y+' '+(x+w)+','+(y+r)+'V'+(y+h)+'Z" fill="var(--s1)"><title>'+MONTHS[i]+': '+fmtN(c)+' sessions</title></path>';
      s+='<text class="ax" style="fill:var(--ink2)" x="'+(x+w/2)+'" y="'+(y-5)+'" text-anchor="middle">'+fmtN(c)+'</text>'; }
    s+='<text class="ax" x="'+(L+i*bw+bw/2)+'" y="'+(H-7)+'" text-anchor="middle">'+(bw>=30?MONTHS[i]:MONTHS[i][0])+'</text>';
  });
  el.innerHTML=s+'</svg>';
}
