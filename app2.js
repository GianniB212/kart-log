'use strict';
/* ---------- TIRES ---------- */
const CORN=[['fl','FL','Front left'],['fr','FR','Front right'],['rl','RL','Rear left'],['rr','RR','Rear right']];
const DEF_OFF={rl:0,rr:.05,fl:.05,fr:.10};
function renderTires(){ return '<div class="titlebar"><h1>Tires</h1></div>'+seg('tires',[['pressures','Pressures'],['changes','Changes'],['setup','Setup']],S.sub.tires)+'<div id="sub">'+tiresSub(S.sub.tires)+'</div>'; }
function tiresSub(s){ return s==='changes'?renderChanges():s==='setup'?renderSetup():renderPressures(); }
function renderPressures(){
  const list=[...S.tires].sort(cmpDesc);
  const bar='<div class="rowbar"><p class="sub">Pressures in bar</p><button class="btn primary" data-act="new-tire">Log pressures</button></div>';
  if(!list.length) return bar+'<div class="card empty"><h2>No pressures logged yet</h2><p>Write down the cold pressures you start with. Hot pressures are optional.</p></div>';
  const cell=v=>v==null?'–':String(v);
  return bar+'<div class="rems">'+list.map(t=>{
    const day=S.days.find(d=>d.date===t.date), best=day?dayStats(day).best:null;
    const hasC=CORN.some(([k])=>t.cold&&t.cold[k]!=null), hasH=CORN.some(([k])=>t.hot&&t.hot[k]!=null);
    const row=(l,o)=>'<tr><td>'+l+'</td>'+CORN.map(([k])=>'<td><span class="time">'+cell(o&&o[k])+'</span></td>').join('')+'</tr>';
    const chg=(hasC&&hasH)?'<tr><td>Change</td>'+CORN.map(([k])=>{const a=t.cold[k],b=t.hot[k]; return '<td><span class="time chg">'+((a!=null&&b!=null)?((b-a>=0?'+':'−')+Math.abs(b-a).toFixed(2)):'–')+'</span></td>';}).join('')+'</tr>':'';
    const air=day&&day.wx&&day.wx.max!=null?deg(day.wx.max)+' max':(t.temp!=null?t.temp+'°C air':'');
    const meta=[t.track,t.tire,air].filter(Boolean).map(esc).join(' · ');
    return '<section class="card rem"><div class="remtop"><div><h3>'+fmtDate(t.date,LONGD)+'</h3><p class="sub">'+meta+'</p></div>'+(best!=null?'<div class="dbest"><span class="label">Best lap</span><span class="time">'+fmt(best)+'</span></div>':'')+'</div>'
      +'<table class="pt"><thead><tr><th>bar</th>'+CORN.map(([k,s])=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+(hasC?row('Cold',t.cold):'')+(hasH?row('Hot',t.hot):'')+chg+'</tbody></table>'
      +(t.notes?'<p class="notes">'+esc(t.notes)+'</p>':'')
      +'<div class="actions"><button class="btn small danger" data-act="del-tire" data-id="'+t.id+'">Delete</button><button class="btn small" data-act="edit-tire" data-id="'+t.id+'">Edit</button></div></section>';
  }).join('')+'</div>';
}
function sortedChanges(){ return [...S.tirechanges].sort((a,b)=>a.date.localeCompare(b.date)||((a.createdAt||0)-(b.createdAt||0))); }
function renderChanges(){
  const asc=sortedChanges(), list=[...asc].reverse();
  const bar='<div class="rowbar"><p class="sub">Every time you fit new tires</p><button class="btn primary" data-act="new-change">Log tire change</button></div>';
  if(!list.length) return bar+'<div class="card empty"><h2>No tire changes yet</h2><p>A change shows as a pin on the lap chart in Stats and resets your Tires reminder.</p></div>';
  return bar+'<div class="rems">'+list.map(c=>{
    const i=asc.findIndex(x=>x.id===c.id), next=asc[i+1];
    const inSet=S.days.filter(d=>d.date>=c.date&&(!next||d.date<next.date));
    const sessions=inSet.reduce((n,d)=>n+nSess(d),0), bests=finite(inSet.map(d=>dayStats(d).best));
    return '<section class="card tcard" data-id="'+c.id+'"><div class="remtop"><div class="big"><div class="tbadge">'+TIREICO+'</div><div><h3>'+fmtDate(c.date,LONGD)+'</h3><p class="sub">'+esc([c.tire,c.track].filter(Boolean).join(' · ')||'Tire change')+'</p></div></div></div>'
      +'<div class="dgrid" style="grid-template-columns:1fr 1fr"><div><span class="label">Sessions on this set</span><span class="v">'+fmtN(sessions)+'</span></div><div><span class="label">Best on this set</span><span class="v time">'+fmt(bests.length?Math.min(...bests):null)+'</span></div></div>'
      +(c.notes?'<p class="notes">'+esc(c.notes)+'</p>':'')
      +'<div class="actions"><button class="btn small danger" data-act="del-change" data-id="'+c.id+'">Delete</button><button class="btn small" data-act="edit-change" data-id="'+c.id+'">Edit</button></div></section>';
  }).join('')+'</div>';
}
function setupFor(track){
  const t=(track||'').trim().toLowerCase(), d=S.setups.find(x=>(x.track||'').trim().toLowerCase()===t);
  const base=t===DEFAULT_TRACK.toLowerCase()?DEF_OFF:{rl:0,rr:0,fl:0,fr:0};
  return {track,pilot:d?d.pilot:'rl',off:Object.assign({},base,d&&d.off||{})};
}
function renderSetup(draft){
  const st=draft||setupFor(S.setupTrack);
  const tracks=knownTracks(); if(!tracks.includes(st.track)) tracks.push(st.track);
  const off=k=>k===st.pilot?0:(st.off[k]==null?0:st.off[k]);
  return '<div class="card rem"><div class="fm">'
    +'<p class="sub">The pilot tire is the one you set first; the other three are set relative to it. Bugey turns right, so rear left is the pilot.</p>'
    +'<div class="g2"><label for="su-track">Track<select id="su-track">'+tracks.map(t=>'<option'+(t===st.track?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>'
    +'<label for="su-pilot">Pilot tire<select id="su-pilot">'+CORN.map(([k,,f])=>'<option value="'+k+'"'+(k===st.pilot?' selected':'')+'>'+f+'</option>').join('')+'</select></label></div>'
    +'<fieldset><legend>Offset from pilot (bar)</legend><div class="g2">'+CORN.map(([k,,f])=>'<label for="su-o-'+k+'">'+f+(k===st.pilot?' (pilot)':'')+'<input id="su-o-'+k+'" inputmode="decimal" autocomplete="off" value="'+(k===st.pilot?'0':(off(k)>0?'+':'')+off(k))+'"'+(k===st.pilot?' disabled':'')+'></label>').join('')+'</div></fieldset>'
    +'<label for="su-p">Try it: pilot cold pressure (bar)<input id="su-p" inputmode="decimal" autocomplete="off" placeholder="0.80" value="'+esc(S.suP)+'"></label>'
    +'<div class="corners" id="su-prev">'+previewHtml(st.pilot,S.suP,st.off)+'</div>'
    +'<div class="actions" style="margin-top:0"><button class="btn" data-act="log-with">Log with these</button><button class="btn primary" data-act="save-setup">Save setup</button></div></div></div>';
}
function previewHtml(pilot,p,off){
  const pv=parseFloat(String(p).replace(',','.'));
  return CORN.map(([k,,f])=>{ const o=k===pilot?0:(off[k]||0); return '<div class="corner'+(k===pilot?' pilot':'')+'"><span class="label">'+f+'</span><span class="time">'+(isFinite(pv)&&pv>0?(pv+o).toFixed(2):'–')+'</span></div>'; }).join('');
}
function readSetup(){
  const st={track:$('#su-track').value,pilot:$('#su-pilot').value,off:{}};
  CORN.forEach(([k])=>{ const v=parseFloat($('#su-o-'+k).value.replace(',','.').replace('+','')); st.off[k]=(k===st.pilot||!isFinite(v))?0:v; });
  return st;
}

/* ---------- SERVICE ---------- */
const PRESETS=[{name:'Tires',everySessions:12,everyDays:null},{name:'Engine oil',everySessions:10,everyDays:120},{name:'Chain',everySessions:8,everyDays:null},{name:'Brakes',everySessions:15,everyDays:null},{name:'Spark plug',everySessions:20,everyDays:null}];
function renderService(){
  let h='<div class="titlebar"><h1>Service</h1><button class="btn primary" data-act="new-rem">Add reminder</button></div>';
  if(!S.reminders.length) return h+'<div class="card empty"><h2>Nothing to keep track of yet</h2><p>Pick what you want reminders for. It counts the sessions you log after the last service and tells you when it is time.</p><div class="row">'+PRESETS.map(p=>'<button class="chip" data-act="new-rem" data-preset="'+esc(p.name)+'">'+esc(p.name)+'</button>').join('')+'</div></div>';
  const list=S.reminders.map(r=>({r,s:remStatus(r)})).sort((a,b)=>b.s.ratio-a.s.ratio);
  return h+'<div class="rems">'+list.map(({r,s})=>{
    const meters=s.rows.map(m=>{
      const left=m.of-m.used, txt=left>=0?fmtN(left)+' '+m.unit+' left':'over by '+fmtN(-left)+' '+m.unit;
      return '<div class="meter"><div class="mrow"><span>'+m.label+': <b class="num">'+fmtN(m.used)+'</b> of '+m.of+' '+m.unit+'</span><span class="num">'+txt+'</span></div><div class="bar"><i class="'+(m.q>=1?'over':m.q>=.8?'soon':'')+'" style="width:'+Math.min(100,m.q*100).toFixed(1)+'%"></i></div></div>';
    }).join('');
    const hist=(r.history||[]).slice().sort((a,b)=>b.date.localeCompare(a.date));
    const last=r.lastDate?'Last done '+fmtDate(r.lastDate,LONGD)+' ('+s.days+' days ago)':'Never logged. Counting all sessions so far.';
    return '<section class="card rem"><div class="remtop"><h3>'+esc(r.name)+'</h3><span class="pill '+s.level+'">'+IC[s.level]+LV[s.level]+'</span></div><p class="sub" style="margin-top:4px">'+last+'</p>'+meters
      +(hist.length?'<details><summary>History ('+hist.length+')</summary><ul class="hist">'+hist.map(x=>'<li><span class="d">'+fmtDate(x.date,LONGD)+'</span><span>'+esc(x.note||'')+'</span></li>').join('')+'</ul></details>':'')
      +'<div class="actions"><button class="btn small danger" data-act="del-rem" data-id="'+r.id+'">Delete</button><button class="btn small" data-act="edit-rem" data-id="'+r.id+'">Edit</button><button class="btn small primary" data-act="log-service" data-id="'+r.id+'">Log service</button></div></section>';
  }).join('')+'</div>';
}

/* ---------- CHECKLIST ---------- */
const SUGGEST={get:['Tires','Engine oil','Chain lube','Spark plug','Brake pads','Tire gauge'],bring:['Helmet','Gloves','Neck brace','Race suit','Rib vest','Water','Tire gauge','Tools']};
function renderList(){ return '<div class="titlebar"><h1>Checklist</h1></div>'+seg('list',[['get','To get'],['bring','To bring']],S.sub.list)+'<div id="sub">'+listSub(S.sub.list)+'</div>'; }
function listSub(v){
  const items=S.checklist.filter(x=>x.list===v).sort((a,b)=>(!!a.done-!!b.done)||((a.createdAt||0)-(b.createdAt||0)));
  const have=new Set(items.map(x=>x.text.trim().toLowerCase())), sug=SUGGEST[v].filter(x=>!have.has(x.toLowerCase())), nd=items.filter(x=>x.done).length;
  return '<div class="addrow"><input id="ci" autocomplete="off" enterkeyhint="done" placeholder="'+(v==='get'?'Something to buy or get':'Something to bring')+'" aria-label="New item"><button class="btn primary" data-act="add-item">Add</button></div>'
    +(items.length?'<div class="list">'+items.map(x=>'<div class="item'+(x.done?' done':'')+'" data-id="'+x.id+'"><button type="button" class="chk" data-act="check" data-id="'+x.id+'" aria-label="Done" aria-pressed="'+(!!x.done)+'">'+CHK+'</button><span>'+esc(x.text)+'</span><button type="button" class="x" data-act="del-item" data-id="'+x.id+'" aria-label="Remove">&times;</button></div>').join('')+'</div>':'<div class="card empty"><h2>Nothing here yet</h2><p>Add things above, or tap a suggestion.</p></div>')
    +(nd?'<div class="actions"><button class="btn small" data-act="clear-done">Clear done ('+nd+')</button></div>':'')
    +(sug.length?'<div class="suggest"><span class="label">Quick add</span><div class="chips">'+sug.map(x=>'<button class="chip" data-act="quick" data-t="'+esc(x)+'">+ '+esc(x)+'</button>').join('')+'</div></div>':'');
}
