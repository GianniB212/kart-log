'use strict';
/* ---------- settings: install, backup ---------- */
let installEvt=null;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); installEvt=e; });
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function settingsSheet(){
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const inst=standalone()?'<p class="sub">Kart Log is installed on this device.</p>'
    :installEvt?'<button class="btn primary block" data-act="install">Add Kart Log to home screen</button>'
    :ios?'<ol><li>Tap the Share button in Safari.</li><li>Choose <b>Add to Home Screen</b>.</li><li>Open Kart Log from its new icon.</li></ol>'
    :'<ol><li>Open the browser menu (⋮).</li><li>Choose <b>Install app</b> or <b>Add to Home screen</b>.</li></ol>';
  const n=S.days.length, missing=S.days.filter(d=>!d.wx&&d.date<=todayStr()).length;
  openSheet('Kart Log','<div class="setlist">'
    +'<div class="card install" style="background:var(--bg)"><h3>Install on your phone</h3>'+inst+'</div>'
    +'<div class="card" style="background:var(--bg)"><h3>Weather</h3><p class="sub" style="margin-top:4px">Every day you log gets the weather at '+WX.place+' (Circuit de Bugey) from Open-Meteo: max and min temperature, rain, and the temperature when you log it. '+(missing?missing+' day'+(missing===1?' is':'s are')+' still waiting for weather.':'All days have weather.')+'</p><div class="actions"><button class="btn small" data-act="refetch">Refresh all weather</button></div></div>'
    +'<div class="card" style="background:var(--bg)"><h3>Backup</h3><p class="sub" style="margin-top:4px">Your '+n+' track days are saved on this device only. Export a backup now and then, and import it to move to a new phone.</p><div class="actions"><button class="btn small" data-act="import">Import backup</button><button class="btn small primary" data-act="export">Export backup</button></div></div>'
    +'</div>');
}
async function exportData(){
  const o={app:'kartlog',v:2,exportedAt:new Date().toISOString()}; COLS.forEach(c=>o[c]=S[c]);
  const name='kart-log-'+todayStr()+'.json', blob=new Blob([JSON.stringify(o,null,1)],{type:'application/json'});
  try{
    const file=new File([blob],name,{type:'application/json'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){ await navigator.share({files:[file],title:'Kart Log backup'}); return; }
  }catch(e){ if(e&&e.name==='AbortError') return; }
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove();},1000);
  toast('Backup saved as '+name);
}
function importData(file){
  const fr=new FileReader();
  fr.onload=()=>{
    try{
      const j=JSON.parse(fr.result); if(!j||!Array.isArray(j.days)) throw 0;
      let added=0;
      COLS.forEach(c=>{ (Array.isArray(j[c])?j[c]:[]).forEach(x=>{ if(!x||!x.id) return; const i=S[c].findIndex(y=>y.id===x.id); if(i>=0) S[c][i]=x; else { S[c].push(x); added++; } }); });
      save(); closeSheet(); S.enter='full'; render(); toast('Backup imported: '+added+' new entries'); backfill();
    }catch(e){ toast('That file is not a Kart Log backup.'); }
  };
  fr.readAsText(file);
}

/* ---------- weather jobs ---------- */
let backfilling=false;
async function backfill(force){
  if(backfilling||!navigator.onLine) return; backfilling=true;
  const today=todayStr(); let n=0;
  try{
    const need=S.days.filter(d=>d.date<=addDays(today,15)&&(force||!d.wx||(d.wx.fc&&d.date<today))).sort(cmpDesc);
    for(const d of need){
      let w=null; try{ w=await fetchWx(d.date); }catch(e){ break; }
      if(!w) continue;
      const cur=S.days.find(x=>x.id===d.id); if(!cur) continue;
      if(cur.wx&&cur.wx.now!=null&&w.now==null) w.now=cur.wx.now; /* keep the temp from when it was logged */
      cur.wx=w; n++;
      if(n%4===0){ save(); render(); }
    }
  }finally{ backfilling=false; if(n){ save(); render(); } }
  if(force) toast(n?'Weather refreshed for '+n+' days':'Could not reach the weather service');
}
async function loadToday(){
  const key='kartlog.today';
  try{ const c=JSON.parse(localStorage.getItem(key)||'null'); if(c&&c.date===todayStr()&&Date.now()-c.w.at<30*60e3){ S.today=c.w; render(); return; } }catch(e){}
  try{ const w=await fetchWx(todayStr()); S.today=w; S.todayErr=!w; try{localStorage.setItem(key,JSON.stringify({date:todayStr(),w}));}catch(e){} }
  catch(e){ S.todayErr=true; }
  if(tab()==='log') render();
}

/* ---------- events ---------- */
const armed=new Map();
function swapSub(name,v){
  S.sub[name]=v; const sg=$('.seg[data-seg="'+name+'"]'); if(!sg) return;
  const btns=[...sg.querySelectorAll('button')]; sg.style.setProperty('--i',Math.max(0,btns.findIndex(b=>b.dataset.v===v)));
  btns.forEach(b=>b.setAttribute('aria-selected',String(b.dataset.v===v)));
  const sub=$('#sub'); sub.innerHTML=name==='tires'?tiresSub(v):listSub(v);
  [...sub.children].slice(0,8).forEach((el,i)=>{ el.style.setProperty('--i',i); el.classList.add('in'); });
}
function addItem(text){
  text=(text||'').trim(); if(!text) return; const list=S.sub.list;
  if(S.checklist.some(x=>x.list===list&&x.text.trim().toLowerCase()===text.toLowerCase()&&!x.done)){ toast('Already on the list'); return; }
  put('checklist',{id:newId(),text,list,done:false,createdAt:Date.now()});
  const i=$('#ci'); if(i){ i.value=''; i.focus(); }
}
document.addEventListener('click',ev=>{
  if(ev.target===$('#sheet')){ closeSheet(); return; }
  const el=ev.target.closest('[data-act]'); if(!el) return;
  const act=el.dataset.act, id=el.dataset.id;
  if(act==='close') closeSheet();
  else if(act==='seg') swapSub(el.dataset.seg,el.dataset.v);
  else if(act==='toggle'){ const day=el.closest('.day'), o=day.classList.toggle('open'); el.setAttribute('aria-expanded',String(o)); if(o) S.open.add(id); else S.open.delete(id); }
  else if(act==='new-day') dayForm();
  else if(act==='edit-day') dayForm(S.days.find(x=>x.id===id));
  else if(act.startsWith('del-')&&act!=='del-item'){
    const col={'del-day':'days','del-tire':'tires','del-change':'tirechanges','del-rem':'reminders'}[act];
    if(armed.get(id)){ clearTimeout(armed.get(id)); armed.delete(id); del(col,id); toast('Deleted'); }
    else{ el.textContent='Tap again to delete'; el.classList.add('armed'); armed.set(id,setTimeout(()=>{armed.delete(id); el.textContent='Delete'; el.classList.remove('armed');},3500)); }
  }
  else if(act==='new-rem'){ const p=el.dataset.preset?PRESETS.find(x=>x.name===el.dataset.preset):null; remForm(null,p&&Object.assign({lastDate:''},p)); }
  else if(act==='edit-rem') remForm(S.reminders.find(x=>x.id===id));
  else if(act==='preset'){ const p=PRESETS.find(x=>x.name===el.dataset.name); $('#r-name').value=p.name; $('#r-sess').value=p.everySessions||''; $('#r-days').value=p.everyDays||''; }
  else if(act==='log-service') serviceForm(S.reminders.find(x=>x.id===id));
  else if(act==='new-tire') tireForm();
  else if(act==='edit-tire') tireForm(S.tires.find(x=>x.id===id));
  else if(act==='new-change') changeForm();
  else if(act==='edit-change') changeForm(S.tirechanges.find(x=>x.id===id));
  else if(act==='pin'){ S.sub.tires='changes'; S.focus=id; location.hash='tires'; }
  else if(act==='save-setup'){ const st=readSetup(), old=S.setups.find(x=>(x.track||'').trim().toLowerCase()===st.track.trim().toLowerCase()); if(put('setups',{id:old?old.id:newId(),track:st.track,pilot:st.pilot,off:st.off,createdAt:old?old.createdAt:Date.now()})) toast('Setup saved'); }
  else if(act==='log-with'){ const st=readSetup(), p=parseFloat($('#su-p').value.replace(',','.')); if(!isFinite(p)||p<=0){ toast('Enter the pilot cold pressure first'); return; } const cold={}; CORN.forEach(([k])=>{ cold[k]=+(p+(k===st.pilot?0:st.off[k])).toFixed(2); }); tireForm({date:todayStr(),track:st.track,tire:'XH4',cold,hot:{}}); }
  else if(act==='add-item') addItem($('#ci').value);
  else if(act==='quick') addItem(el.dataset.t);
  else if(act==='check'){ const it=S.checklist.find(x=>x.id===id); if(!it) return; const o=clean(it); o.done=!it.done; put('checklist',o); }
  else if(act==='del-item') del('checklist',id);
  else if(act==='clear-done'){ S.checklist=S.checklist.filter(x=>!(x.list===S.sub.list&&x.done)); save(); render(); }
  else if(act==='year'){ S.year=el.dataset.y; S.track=''; S.enter='charts'; render(); }
  else if(act==='track'){ S.track=el.dataset.t; S.enter='charts'; render(); }
  else if(act==='settings') settingsSheet();
  else if(act==='install'&&installEvt){ installEvt.prompt(); installEvt.userChoice.finally(()=>{ installEvt=null; closeSheet(); }); }
  else if(act==='export') exportData();
  else if(act==='import') $('#importFile').click();
  else if(act==='refetch'){ closeSheet(); toast('Refreshing weather…'); backfill(true); }
});
$('#importFile').addEventListener('change',e=>{ const f=e.target.files&&e.target.files[0]; if(f) importData(f); e.target.value=''; });
document.addEventListener('submit',ev=>{
  ev.preventDefault(); const f=ev.target;
  if(f.id==='dayForm') submitDay(f); else if(f.id==='remForm') submitRem(f); else if(f.id==='svcForm') submitSvc(f); else if(f.id==='tireForm') submitTire(f); else if(f.id==='changeForm') submitChange(f);
});
document.addEventListener('input',ev=>{
  const id=ev.target.id||'';
  if(id==='su-p'||id.startsWith('su-o-')){ S.suP=$('#su-p').value; const st=readSetup(); $('#su-prev').innerHTML=previewHtml(st.pilot,S.suP,st.off); }
  else if(id==='f-temp') tempTouched=true;
});
document.addEventListener('change',ev=>{
  const id=ev.target.id||'';
  if(id==='su-track'){ S.setupTrack=ev.target.value; $('#sub').innerHTML=renderSetup(); }
  else if(id==='su-pilot'){ const st=readSetup(); S.setupTrack=st.track; $('#sub').innerHTML=renderSetup(st); }
  else if(id==='f-cond') condTouched=true;
  else if(id==='f-date'&&ev.target.value){
    const form=$('#dayForm'), old=form&&form.dataset.id?S.days.find(x=>x.id===form.dataset.id):null;
    if(!tempTouched) $('#f-temp').value=''; if(!condTouched) $('#f-cond').value='';
    loadFormWx(ev.target.value,old);
  }
});
document.addEventListener('keydown',ev=>{
  if(ev.key==='Escape'&&$('#sheet').classList.contains('open')) closeSheet();
  else if(ev.key==='Enter'&&ev.target.id==='ci'){ ev.preventDefault(); addItem(ev.target.value); }
  else if((ev.key==='Enter'||ev.key===' ')&&ev.target.classList&&ev.target.classList.contains('pin')){ ev.preventDefault(); ev.target.dispatchEvent(new MouseEvent('click',{bubbles:true})); }
});
window.addEventListener('hashchange',()=>{ window.scrollTo(0,0); S.enter='full'; render(); });
let lastW=0, rt=null; window.addEventListener('resize',()=>{ const w=$('#view').clientWidth; if(w!==lastW){ lastW=w; if(tab()==='stats'&&S.ready){ clearTimeout(rt); rt=setTimeout(()=>drawStats(false),120); } } });
window.addEventListener('online',()=>{ loadToday(); backfill(); });
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible'&&S.ready){ loadToday(); } });

/* ---------- boot ---------- */
(async function boot(){
  load();
  S.ready=true; S.enter='full'; render();
  try{ if(navigator.storage&&navigator.storage.persist) navigator.storage.persist(); }catch(e){}
  loadToday(); backfill();
  if('serviceWorker' in navigator&&location.protocol!=='file:'){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }
})();
