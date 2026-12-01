'use strict';
/* ---------- sheets ---------- */
let sheetOpener=null, sheetT=null;
function openSheet(title,body){
  sheetOpener=document.activeElement; clearTimeout(sheetT);
  $('#sheetTitle').textContent=title; $('#sheetBody').innerHTML=body;
  const sh=$('#sheet'); sh.hidden=false; void sh.offsetWidth; sh.classList.add('open');
  const f=$('#sheetBody input,#sheetBody select,#sheetBody textarea'); if(f&&!matchMedia('(pointer:coarse)').matches) f.focus();
}
function closeSheet(){
  const sh=$('#sheet'); sh.classList.remove('open'); clearTimeout(sheetT);
  sheetT=setTimeout(()=>{ sh.hidden=true; $('#sheetBody').innerHTML=''; },260);
  FW={date:null,wx:null,state:''};
  if(sheetOpener&&sheetOpener.focus) try{sheetOpener.focus()}catch(e){}
}
const numOf=id=>{const v=$(id).value.trim().replace(',','.'); return v===''?null:(isFinite(+v)?+v:null);};
const actionsHtml=label=>'<div class="actions" style="margin-top:0"><button type="button" class="btn" data-act="close">Cancel</button><button type="submit" class="btn primary">'+label+'</button></div>';

/* day form + its live weather */
let FW={date:null,wx:null,state:''}, condTouched=false, tempTouched=false;
function fwxHtml(){
  const date=FW.date, w=FW.wx;
  if(FW.state==='loading') return '<div class="ico">'+wxIcon(null)+'</div><div><b>Checking the weather at '+WX.place+'…</b></div>';
  if(FW.state==='future') return '<div class="ico">'+wxIcon(null)+'</div><div><b>Too far ahead for a forecast</b><div class="s">The weather is added once the date is within 16 days.</div></div>';
  if(!w) return '<div class="ico">'+wxIcon(null)+'</div><div><b>Weather not available right now</b><div class="s">The day saves without it. Kart Log adds the '+WX.place+' weather next time you are online.</div></div>';
  const extra=w.now!=null?deg(w.now)+' right now':(w.day!=null?deg(w.day)+' average 10:00–17:00':'');
  return '<div class="ico">'+wxIcon(w.code)+'</div><div><b>Max '+deg(w.max)+'</b> · min '+deg(w.min)+(extra?' · '+extra:'')+'<div class="s">'+WX.place+(w.fc?' forecast':'')+' on '+fmtDate(date,{weekday:'short',day:'numeric',month:'short'})+': '+esc(wxDesc(w.code))+(w.rain!=null?', '+w.rain+' mm rain':'')+'</div></div>';
}
function paintFwx(){ const el=$('#f-wx'); if(el) el.innerHTML=fwxHtml(); }
async function loadFormWx(date,existing){
  FW={date,wx:null,state:'loading'};
  if(existing&&existing.wx&&existing.date===date&&!existing.wx.fc){ FW.wx=existing.wx; FW.state='ok'; paintFwx(); return; }
  if(date>addDays(todayStr(),15)){ FW.state='future'; paintFwx(); return; }
  paintFwx();
  let w=null; try{ w=await fetchWx(date); }catch(e){ w=null; }
  if(FW.date!==date) return;
  FW.wx=w; FW.state=w?'ok':'none'; paintFwx();
  if(w){
    const c=$('#f-cond'); if(c&&!condTouched&&!c.value) c.value=condFromWx(w);
    const t=$('#f-temp'); if(t&&!tempTouched&&!t.value){ const v=w.now!=null?w.now:w.day; if(v!=null) t.value=Math.round(v); }
  }
}
function dayForm(d){
  const edit=!!d; d=d||{date:todayStr(),track:DEFAULT_TRACK,cond:''};
  const best=edit?dayStats(d).best:null; condTouched=edit&&!!d.cond; tempTouched=edit&&d.temp!=null;
  openSheet(edit?'Edit track day':'Log a track day',
   '<form id="dayForm" novalidate data-id="'+(edit?d.id:'')+'">'
   +'<div class="g2"><label for="f-date">Date<input id="f-date" type="date" required value="'+esc(d.date)+'"></label>'
   +'<label for="f-track">Track<input id="f-track" list="tracks" autocomplete="off" placeholder="Where did you drive?" value="'+esc(d.track||'')+'"></label></div>'
   +'<div class="fwx" id="f-wx" aria-live="polite"></div>'
   +'<div class="g2"><label for="f-best">Best lap of the day<input id="f-best" autocomplete="off" inputmode="decimal" placeholder="1:13.200" value="'+(best!=null?fmt(best):'')+'"></label>'
   +'<label for="f-count">Sessions<input id="f-count" type="number" min="0.5" step="0.5" inputmode="decimal" placeholder="4" value="'+(d.sessionCount!=null?d.sessionCount:((d.sessions||[]).length||''))+'"></label></div>'
   +'<div class="g2"><label for="f-cond">Track conditions<select id="f-cond">'+['','Dry','Damp','Wet'].map(c=>'<option value="'+c+'"'+(d.cond===c?' selected':'')+'>'+(c||'Not set')+'</option>').join('')+'</select></label>'
   +'<label for="f-temp">Air °C<input id="f-temp" type="number" step="0.5" inputmode="decimal" placeholder="auto" value="'+(d.temp!=null?d.temp:'')+'"></label></div>'
   +'<label for="f-notes">Notes<textarea id="f-notes" rows="3" placeholder="Setup, what felt good or bad">'+esc(d.notes||'')+'</textarea></label>'
   +'<p class="err" id="f-err" hidden></p>'+actionsHtml('Save day')+'</form>');
  loadFormWx(d.date,edit?d:null);
}
function submitDay(form){
  const err=$('#f-err'), fail=m=>{err.textContent=m; err.hidden=false;};
  const date=$('#f-date').value; if(!date) return fail('Pick the date of the track day.');
  const pb=parseTime($('#f-best').value);
  if(pb==null) return fail('Enter the best lap of the day, like 1:13.200.');
  if(isNaN(pb)) return fail('The best lap needs a time like 1:13.200 or 73.2.');
  if(pb<30000) return fail('That is under 30 seconds. Type the minute too, like 1:13.1.');
  const cnt=parseFloat($('#f-count').value.replace(',','.'));
  const id=form.dataset.id||newId(), old=S.days.find(x=>x.id===id);
  const wx=(FW.date===date&&FW.wx)?FW.wx:(old&&old.date===date?old.wx||null:null);
  const obj=Object.assign({},old||{},{id,date,track:$('#f-track').value.trim(),cond:$('#f-cond').value,temp:numOf('#f-temp'),notes:$('#f-notes').value.trim(),best:pb,sessionCount:(isFinite(cnt)&&cnt>0)?cnt:null,wx,createdAt:old?old.createdAt:Date.now()});
  if(!obj.wx) delete obj.wx;
  if(put('days',obj)){ closeSheet(); toast(wx?'Day saved · max '+deg(wx.max)+' at '+WX.place:'Day saved. Weather will be added when online.'); if(!wx) backfill(); }
}
function pFields(kind,vals,opt){
  return '<div class="g2">'+CORN.map(([k,,full])=>'<label for="p-'+kind+'-'+k+'">'+full+(k==='rl'?' <span>(pilot)</span>':'')+'<input id="p-'+kind+'-'+k+'" inputmode="decimal" autocomplete="off" placeholder="'+(opt?'optional':'0.80')+'" value="'+(vals&&vals[k]!=null?vals[k]:'')+'"></label>').join('')+'</div>';
}
function tireForm(t){
  const edit=!!(t&&t.id); t=t||{date:todayStr(),track:DEFAULT_TRACK,tire:'XH4',cold:{},hot:{}};
  openSheet(edit?'Edit pressures':'Log tire pressures',
   '<form id="tireForm" novalidate data-id="'+(edit?t.id:'')+'">'
   +'<div class="g2"><label for="p-date">Date<input id="p-date" type="date" required value="'+esc(t.date||todayStr())+'"></label>'
   +'<label for="p-track">Track<input id="p-track" list="tracks" autocomplete="off" value="'+esc(t.track||'')+'"></label></div>'
   +'<div class="g2"><label for="p-tire">Tires<input id="p-tire" autocomplete="off" placeholder="XH4" value="'+esc(t.tire||'')+'"></label>'
   +'<label for="p-temp">Air °C<input id="p-temp" type="number" step="0.5" inputmode="decimal" placeholder="optional" value="'+(t.temp!=null?t.temp:'')+'"></label></div>'
   +'<fieldset><legend>Cold, before the session (bar)</legend>'+pFields('c',t.cold,false)+'</fieldset>'
   +'<fieldset><legend>Hot, after the session (optional)</legend>'+pFields('h',t.hot,true)+'</fieldset>'
   +'<label for="p-notes">Notes<textarea id="p-notes" rows="2" placeholder="Grip, how the kart felt">'+esc(t.notes||'')+'</textarea></label>'
   +'<p class="err" id="p-err" hidden></p>'+actionsHtml('Save pressures')+'</form>');
}
function submitTire(form){
  const err=$('#p-err'), fail=m=>{err.textContent=m; err.hidden=false;};
  const date=$('#p-date').value; if(!date) return fail('Pick the date.');
  let bad=false, anyCold=false;
  const read=kind=>{ const o={}; CORN.forEach(([k])=>{ const v=$('#p-'+kind+'-'+k).value.trim().replace(',','.'); if(!v){o[k]=null; return;} const n=parseFloat(v); if(!/^\d*\.?\d+$/.test(v)||!isFinite(n)||n<=0){bad=true; o[k]=null; return;} if(kind==='c') anyCold=true; o[k]=n; }); return o; };
  const cold=read('c'), hot=read('h');
  if(bad) return fail('Pressures are numbers like 0.80.');
  if(!anyCold) return fail('Enter at least one cold pressure. Hot is optional.');
  const id=form.dataset.id||newId(), old=S.tires.find(x=>x.id===id);
  if(put('tires',{id,date,track:$('#p-track').value.trim(),tire:$('#p-tire').value.trim(),temp:numOf('#p-temp'),cold,hot,notes:$('#p-notes').value.trim(),createdAt:old?old.createdAt:Date.now()})){ closeSheet(); toast('Pressures saved'); }
}
function changeForm(c){
  const edit=!!c; c=c||{date:todayStr(),track:DEFAULT_TRACK,tire:'XH4'};
  openSheet(edit?'Edit tire change':'Log a tire change',
   '<form id="changeForm" novalidate data-id="'+(edit?c.id:'')+'">'
   +'<label for="c-date">Date<input id="c-date" type="date" required value="'+esc(c.date)+'"></label>'
   +'<div class="g2"><label for="c-tire">Tires<input id="c-tire" autocomplete="off" placeholder="XH4" value="'+esc(c.tire||'')+'"></label>'
   +'<label for="c-track">Track<input id="c-track" list="tracks" autocomplete="off" value="'+esc(c.track||'')+'"></label></div>'
   +'<label for="c-notes">Notes<textarea id="c-notes" rows="3" placeholder="New set, which set, why">'+esc(c.notes||'')+'</textarea></label>'
   +'<p class="err" id="c-err" hidden></p>'+actionsHtml('Save tire change')+'</form>');
}
function submitChange(form){
  const date=$('#c-date').value; if(!date){ const e=$('#c-err'); e.textContent='Pick the date.'; e.hidden=false; return; }
  const id=form.dataset.id||newId(), old=S.tirechanges.find(x=>x.id===id);
  const obj={id,date,tire:$('#c-tire').value.trim(),track:$('#c-track').value.trim(),notes:$('#c-notes').value.trim(),createdAt:old?old.createdAt:Date.now()};
  if(!put('tirechanges',obj)) return;
  const r=S.reminders.find(x=>/tire/i.test(x.name));
  if(!old&&r&&(!r.lastDate||date>=r.lastDate)){ const ro=clean(r); ro.lastDate=date; ro.history=(ro.history||[]).concat([{date,note:'Tire change'+(obj.notes?': '+obj.notes:'')}]); put('reminders',ro); }
  closeSheet(); toast(!old&&r?'Tire change saved, reminder reset':'Tire change saved');
}
function remForm(r,preset){
  const edit=!!r, p=r||preset||{name:'',everySessions:10,everyDays:null,lastDate:''};
  openSheet(edit?'Edit reminder':'Add reminder',
   '<form id="remForm" novalidate data-id="'+(edit?r.id:'')+'">'
   +(edit?'':'<div class="chips">'+PRESETS.map(x=>'<button type="button" class="chip" data-act="preset" data-name="'+esc(x.name)+'">'+esc(x.name)+'</button>').join('')+'</div>')
   +'<label for="r-name">What to keep track of<input id="r-name" autocomplete="off" placeholder="Tires, engine oil, chain" value="'+esc(p.name)+'"></label>'
   +'<div class="g2"><label for="r-sess">Every (sessions)<input id="r-sess" type="number" min="1" inputmode="numeric" placeholder="10" value="'+(p.everySessions||'')+'"></label>'
   +'<label for="r-days">or every (days)<input id="r-days" type="number" min="1" inputmode="numeric" placeholder="optional" value="'+(p.everyDays||'')+'"></label></div>'
   +'<label for="r-last">Last done<input id="r-last" type="date" value="'+esc(p.lastDate||'')+'"></label>'
   +'<p class="sub">Sessions count from the days after the last service date.</p>'
   +'<p class="err" id="r-err" hidden></p>'+actionsHtml('Save reminder')+'</form>');
}
function submitRem(form){
  const err=$('#r-err'), fail=m=>{err.textContent=m; err.hidden=false;};
  const name=$('#r-name').value.trim(); if(!name) return fail('Give it a name, like Tires.');
  const es=parseInt($('#r-sess').value,10)||null, ed=parseInt($('#r-days').value,10)||null;
  if(!es&&!ed) return fail('Set how often: every number of sessions, every number of days, or both.');
  const id=form.dataset.id||newId(), old=S.reminders.find(x=>x.id===id), last=$('#r-last').value||null;
  const obj=Object.assign({history:[]},old||{},{id,name,everySessions:es,everyDays:ed,lastDate:last});
  if(!old&&last) obj.history=[{date:last,note:''}];
  if(put('reminders',obj)){ closeSheet(); toast('Reminder saved'); }
}
function serviceForm(r){
  openSheet('Log service: '+r.name,'<form id="svcForm" novalidate data-id="'+r.id+'"><label for="v-date">Date<input id="v-date" type="date" value="'+todayStr()+'"></label><label for="v-note">Note<input id="v-note" autocomplete="off" placeholder="New set, brand, oil type"></label><p class="err" id="v-err" hidden></p>'+actionsHtml('Save service')+'</form>');
}
function submitSvc(form){
  const date=$('#v-date').value; if(!date){ const e=$('#v-err'); e.textContent='Pick a date.'; e.hidden=false; return; }
  const r=S.reminders.find(x=>x.id===form.dataset.id); if(!r) return;
  const o=clean(r); o.history=(o.history||[]).concat([{date,note:$('#v-note').value.trim()}]); if(!o.lastDate||date>o.lastDate) o.lastDate=date;
  if(put('reminders',o)){ closeSheet(); toast(r.name+' logged'); }
}
