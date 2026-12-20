/* home.js — the home page's personal panels. Reads what the other pages save in this browser:
   fc-skills (Crafting Recipes / Planner), ffxic-timers (Personal Timers), ffxic-chocobo-tracker (Chocobo Tracker).
   Today's guild turn-ins come from /api/guild-patterns, the same live list the Timers page uses. */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
function h(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ls(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}}
function lss(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function pad(n){return n<10?'0'+n:''+n;}
function dur(sec){sec=Math.max(0,Math.floor(sec));var d=Math.floor(sec/86400),hh=Math.floor(sec%86400/3600),m=Math.floor(sec%3600/60);
  return d?d+'d '+hh+'h':hh?hh+'h '+pad(m)+'m':m+'m';}
function now(){return Date.now()/1000;}

// ── Welcome box: minimize / expand, remembered ──
var wb=$('hmWelcome'),wt=$('hmWelcomeToggle');
if(wb&&wt){
  var setW=function(min){wb.classList.toggle('min',min);wt.textContent=min?'▸':'▾';wt.setAttribute('aria-expanded',min?'false':'true');wt.title=min?'Show the welcome note':'Minimize';};
  setW(ls('ffxic-home-welcome',false)===true);
  wt.onclick=function(){var m=!wb.classList.contains('min');lss('ffxic-home-welcome',m);setW(m);};
}

// ── Your crafts: the same saved levels the Crafting Recipes and Planner pages use ──
var CR=[['wood','Woodworking','--wood'],['smith','Smithing','--smith'],['gold','Goldsmithing','--gold'],['cloth','Clothcraft','--cloth'],
  ['leather','Leathercraft','--leather'],['bone','Bonecraft','--bone'],['alchemy','Alchemy','--alchemy'],['cook','Cooking','--cook']];
var SK=ls('fc-skills',{});
function renderCrafts(){
  var el=$('hmCrafts');if(!el)return;
  el.innerHTML=CR.map(function(c){var v=+SK[c[0]]||0;
    return '<label class="hm-craft" style="--c:var('+c[2]+')"><span class="nm">'+c[1]+'<i class="dot"></i></span>'+
      '<input type="number" min="0" max="110" value="'+v+'" data-sk="'+c[0]+'" aria-label="'+c[1]+' level"><span class="bar"><i style="width:'+Math.min(100,v)+'%"></i></span></label>';}).join('');
  Array.prototype.forEach.call(el.querySelectorAll('input[data-sk]'),function(inp){inp.onchange=function(){
    SK=ls('fc-skills',{});SK[this.dataset.sk]=Math.max(0,Math.min(110,+this.value||0));lss('fc-skills',SK);renderCrafts();};});
}
renderCrafts();

// ── Your timers ──
var GUILDS=['Fishing','Woodworking','Smithing','Goldsmithing','Clothcraft','Leathercraft','Bonecraft','Alchemy','Cooking'];
var GCOL=['--fish','--wood','--smith','--gold','--cloth','--leather','--bone','--alchemy','--cook'];
var GP=null,GPERR=false,FISH=null;
function toReset(){return 86400-((now()+9*3600)%86400);}
function renderTimers(){
  var el=$('hmTimers');if(!el)return;
  var T=ls('ffxic-timers',{})||{},ranks=T.ranks||{},by={};
  if(GP&&GP.guilds)GP.guilds.forEach(function(g){by[g.guildId]=g.ranks||[];});
  var fishName=T.fish&&FISH&&FISH.f[T.fish]?FISH.f[T.fish][0]:null;
  var t='<div class="k">⏱ Your timers · guild turn-ins today</div>'+
    '<div class="big">'+(fishName?'Fish of the day: <span class="hm-it">'+h(fishName)+'</span>':'Fish of the day: <a href="/timers">pick one</a>')+'</div>';
  var anyRank=false;
  GUILDS.forEach(function(g,i){var r=ranks[i];if(r==null||r==='')return;anyRank=true;
    var mine=(by[i]||[]).filter(function(x){return x.rank==r;});
    t+='<div class="row"><span><i class="gdot" style="background:var('+GCOL[i]+')"></i>'+g+'</span><b class="hm-it">'+
      (mine.length?mine.map(function(x){return h(x.itemName);}).join(' or '):GP?'<span class="hm-dim">nothing listed</span>':'<span class="hm-dim">'+(GPERR?'unavailable':'…')+'</span>')+'</b></div>';});
  if(!anyRank)t+='<div class="row"><span class="hm-dim">Set your guild ranks on the Timers page to see your turn-ins here.</span></div>';
  t+='<div class="row"><span>New turn-ins in</span><b>'+dur(toReset())+'</b></div>';
  var pots=(T.pots||[]).slice().sort(function(a,b){return a.at-b.at;});
  if(pots.length){var p=pots[0],left=p.at-now();t+='<div class="row"><span>'+h(p.name)+'</span><b>'+(left<=0?'ready':'ready in '+dur(left))+'</b></div>';}
  t+='<p class="hm-foot"><a href="/timers">All timers →</a></p>';
  el.innerHTML=t;
}
// ── Your chocobo ──
var STAGES=[[0,'Egg','#9e9e9e'],[4,'Chick','#fdd835'],[19,'Adolescent','#ffb74d'],[29,'Adult I','#4fc3f7'],[43,'Adult II','#7986cb'],[64,'Adult III','#ba68c8'],[129,'Retired','#616161']];
var BUD={cheap:'Cheap',middle:'Middle of the Road',high:'High Roller'};
function renderChoco(){
  var el=$('hmChoco');if(!el)return;
  var C=ls('ffxic-chocobo-tracker',null);
  if(!C||!C.created){el.innerHTML='<div class="k">🐣 Your chocobo</div><div class="big">No bird yet</div><p class="hm-dim">Pick a plan and tell the tracker when you traded your egg: it gives you each day\'s care plan, feeding and walks.</p><p><a class="hm-btn" href="/chocobo-tracker">Open the Chocobo Tracker</a></p>';return;}
  var day=Math.floor((now()-C.created)/86400),st=STAGES[0];STAGES.forEach(function(s){if(day>=s[0])st=s;});
  var next=STAGES.filter(function(s){return s[0]>day;})[0];
  el.style.setProperty('--c',st[2]);
  el.innerHTML='<div class="k">🐣 Your chocobo · '+h(BUD[C.budget]||'')+'</div><div class="big">Day '+Math.max(0,day)+' · '+st[1]+'</div>'+
    '<div class="row"><span>Next day in</span><b>'+dur(C.created+(day+1)*86400-now())+'</b></div>'+
    (next?'<div class="row"><span>'+(next[1]==='Retired'?'Retires':'Becomes '+next[1])+' on Day '+next[0]+'</span><b>'+dur(C.created+next[0]*86400-now())+'</b></div>':'')+
    '<p style="margin:12px 0 0"><a class="hm-btn" href="/chocobo-tracker">Open tracker: today\'s care plan, feed and walks</a></p>';
}
renderTimers();renderChoco();
fetch('/data/timers-fish.json').then(function(r){return r.ok?r.json():null;}).then(function(d){FISH=d;renderTimers();}).catch(function(){});
fetch('/api/guild-patterns').then(function(r){return r.ok?r.json():Promise.reject();}).then(function(d){if(d&&d.guilds)GP=d;else GPERR=true;renderTimers();})
  .catch(function(){GPERR=true;renderTimers();});
setInterval(function(){renderTimers();renderChoco();},30000);
})();
