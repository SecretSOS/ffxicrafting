/* chocobo-tracker.js — the Chocobo Tracker page (/chocobo-tracker).
   Needs chocobo-math.js (CHOCO: the raising rules from Phoenix's chocobo_raising scripts).
   Everything runs in the browser; the visitor's bird is saved in localStorage ('ffxic-chocobo-tracker').

   Rules used (phoenix-server scripts/globals/hobbies/chocobo_raising):
   - A raising day is one Earth day from the egg trade (settings.lua dayLength = 86400). Chick 4, adolescent 19,
     adult 29 / 43 / 64, retires 129. A care plan set on day N first runs on day N + 2 (model.lua advanceDay).
   - Food: Vomp/Zegham Carrot ±2 per arrow (constants.lua validFoods). Chicks can eat carrots (event_playout.lua
     onTrade has no chick-only rule). Feeding a Completely Full bird is force-feeding: 10% stomachache, which
     changes nothing on Phoenix (only Sleeping and Running Away are ever read).
   - Walks: meeting chance regular 15% / long 18% + 1% per 16 RCP over 63 (walks.lua meetingChance); a story on the
     3rd meeting; telling it is 25% a try and needs DSC 64 (Burrow) / 160 (Bore).
   - The Bore hunt: from Day 29 Basic Care costs 2 energy, leaving 98: two long walks a day in any weather.
   - The Vomp switch: once Bore and Burrow are learned, Vomp Carrots move DSC and RCP into STR and END. */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
function h(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function gil(n){return Math.round(n).toLocaleString('en-US');}

var KEY='ffxic-chocobo-tracker',DAY=86400,EGG=1040; // shop egg: Dabih Jajalioh (Ru'Lude Gardens)
var ITEMS={zegham:{id:5608,name:'Zegham Carrot',stack:12},vomp:{id:5607,name:'Vomp Carrot',stack:12},greens:{id:4545,name:'Gysahl Greens',stack:99}};
var BORE_DAY=40,BURROW_DAY=26; // simulated medians with the Basic Care hunt (10,000 runs of the walk rules)
var BUDGETS={
  cheap:{name:'Cheap',color:'#74d3a0',carrots:0,feed:'none',vomp:0},
  middle:{name:'Middle of the Road',color:'#7fd2ff',carrots:1,feed:'auto',vomp:1},
  high:{name:'High Roller',color:'#e0b64c',carrots:2,feed:'zegham',vomp:2}
};
var STAGE_COL=['#9e9e9e','#fdd835','#ffb74d','#4fc3f7','#7986cb','#ba68c8','#616161'];
var RANK_COL={F:'#9e9e9e',E:'#8d6e63',D:'#a1887f',C:'#4db6ac',B:'#4fc3f7',A:'#81c784',S:'#ffb74d',SS:'#e0b64c'};
var STAT_COL={str:'#ef5350',end:'#ffa726',dis:'#42a5f5',rec:'#66bb6a'};
var PRICES=null,PLANS={},TIMER=null,RESET_ARMED=false;

function load(){var s=null;try{s=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){}return s||{budget:'high',created:null};}
var S=load();
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
function dayAt(t){return Math.floor((t-S.created)/DAY);}
function cd(sec){sec=Math.max(0,sec);var d=Math.floor(sec/86400),hh=Math.floor(sec%86400/3600),m=Math.floor(sec%3600/60);return (d?d+'d ':'')+(d||hh?hh+'h ':'')+m+'m';}
function when(sec,withDay){var d=new Date(sec*1000);return (withDay?d.toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'})+', ':'')+d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});}
function vompOn(b){return S.vompOn!=null?S.vompOn:BUDGETS[b].vomp>0;}
function vompN(b){return S.vompPerDay||BUDGETS[b].vomp||1;}

// ── The plan (expected values) ───────────────────────────────────────────────────────────────
function plan(budget){
  var B=BUDGETS[budget],sw=vompOn(budget),vd=S.vompDay||BORE_DAY,vn=vompN(budget);
  if(S.inherit==='bore')vd=S.vompDay||BURROW_DAY;
  // Until both are learned, keep the switch past the next schedule you could set (a plan set today runs from day + 2,
  // up to 7 days a slot), so the schedule never offers a DSC-lowering plan while Bore still needs 160.
  if(!S.learned&&S.created){var today=dayAt(Date.now()/1000);if(today+9>vd)vd=Math.min(128,today+9);}
  var key=[budget,sw,vd,vn,S.seed||'',S.inherit||''].join('|');
  if(PLANS[key])return PLANS[key];
  var P=CHOCO.PRESETS.digger;
  var tg=sw?{str:P.targets.str,end:P.targets.end,dis:170,rec:0}:P.targets;
  if(S.inherit==='bore')tg={str:P.targets.str,end:P.targets.end,dis:72,rec:0};
  var st0={aff:255};if(S.seed)st0[S.seed]=8;   // a bred egg: +8 from the honeymoon plan (breeding.lua seedEggStats)
  var hunt=S.inherit!=='bore'?function(d){return d>=29&&d<vd?0:null;}:null;   // Basic Care while hunting for Bore
  var feedAt=(budget==='high'&&sw)?function(d){return d<vd?'zegham':null;}:null;
  var base=CHOCO.plan({targets:tg,priority:P.priority,start:st0,carrots:B.carrots,feed:B.feed,greensAff:8,force:hunt,feedAt:feedAt});
  base.days.forEach(function(d){d.n=d.food?B.carrots:0;});
  var r=base;r.switchDay=null;
  if(sw&&vd<=128){
    var s0=base.days[vd-1].stats;
    // Aim 236 so a real bird (±12 by then) still clears 224, the top rank for speed and ride time.
    var tail=CHOCO.plan({targets:{str:236,end:236,dis:0,rec:0},priority:['str','end','dis','rec'],startDay:vd,
      start:{str:s0.str,end:s0.end,dis:s0.dis,rec:s0.rec,aff:s0.aff},carrots:vn,feed:'auto',greensAff:8});
    tail.days.forEach(function(d){d.n=d.food?vn:0;});
    r={days:base.days.slice(0,vd).concat(tail.days),finalStats:tail.finalStats,switchDay:vd,dsc29:base.days[29].stats.dis};
  }else r.dsc29=base.days[29].stats.dis;
  r.ss=null;r.days.forEach(function(x){if(r.ss==null&&x.stats.str>=224&&x.stats.end>=224)r.ss=x.day;});
  PLANS[key]=r;return r;
}
function feed(p,day){
  var d=p.days[day];if(!d||day<4)return {carrots:0,type:null,greens:0};
  return {carrots:d.food?d.n:0,type:d.food,greens:1};
}
function shop(p,from,to){var t={zegham:0,vomp:0,greens:0};for(var d=Math.max(0,from);d<=Math.min(128,to);d++){var f=feed(p,d);if(f.type)t[f.type]+=f.carrots;t.greens+=f.greens;}return t;}
function unit(k){
  if(!PRICES)return null;var it=ITEMS[k],c=[],s=(PRICES.prices||{})[it.id],st=(PRICES.stackPrices||{})[it.id];
  if(s)c.push(s);if(st)c.push(st/it.stack);return c.length?Math.min.apply(null,c):null;
}
function cost(t){var g=0,known=true;['zegham','vomp','greens'].forEach(function(k){if(!t[k])return;var u=unit(k);if(u==null)known=false;else g+=u*t[k];});return {gil:g,known:known};}
function shopHtml(t){
  var parts=[];['zegham','vomp','greens'].forEach(function(k){if(t[k])parts.push('<b>'+t[k]+'</b> <a class="ck-it" href="/item/'+ITEMS[k].id+'" data-item="'+ITEMS[k].id+'">'+ITEMS[k].name+'</a>');});
  if(!parts.length)return '<span class="ck-dim">nothing</span>';
  var c=cost(t);return parts.join(' · ')+(c.gil?' <span class="ck-dim">≈ '+gil(c.gil)+(c.known?'':' + unpriced')+'</span>':'');
}
function foodText(f,day){
  if(day<4)return 'Nothing yet: it\'s an egg';
  var p=[];if(f.carrots)p.push(f.carrots+'× '+(f.type==='vomp'?'Vomp':'Zegham')+' Carrot');if(f.greens)p.push(f.greens+'× Gysahl Greens');
  return p.join(' + ')||'Nothing';
}
function walk(day){
  var hasB=S.inherit==='burrow',hasO=S.inherit==='bore';
  if(day<4)return {v:'None: it\'s an egg',why:''};
  if(day<19)return {v:'None needed',why:'Chicks only get short walks (Hantileon\'s story is Gallop: skip it). Regular walks open on Day 19.'};
  if(S.learned)return {v:'None needed',why:'Bore and Burrow are both learned.'};
  if(day<29)return hasB?{v:'None needed',why:'Born with Burrow. Long walks for Bore open on Day 29.'}:
    {v:'2 regular walks · La Theine',why:'For Burrow: Zopago gives the story on the 3rd meeting. Your very first walk always meets the rival chocobos. Usually learned around Day '+BURROW_DAY+'.'};
  if(hasO)return hasB?{v:'None needed',why:'Born with Bore and Burrow.'}:{v:'2 regular walks · La Theine',why:'Born with Bore, so only Burrow is left (Zopago, 3rd meeting).'};
  return {v:'2 long walks · Jugner Forest',why:'For Bore: Pulonono gives the story on the 3rd meeting. Usually learned around Day '+BORE_DAY+' (Days 34–51).'+(hasB?'':' Burrow still missing? Regular walks with the energy left.')};
}
function rk(v){var r=CHOCO.rank(v);return '<span class="ck-rk" style="background:'+RANK_COL[r]+'">'+r+'</span><span class="ck-dim">'+v+'</span>';}
function statCells(s){return ['str','end','dis','rec'].map(function(f){return '<td>'+rk(s[f])+'</td>';}).join('');}
function statHead(){return ['STR','END','DSC','RCP'].map(function(n,i){return '<th style="color:'+STAT_COL[['str','end','dis','rec'][i]]+'">'+n+'</th>';}).join('');}
function chip(st){return '<span class="ck-chip" style="background:'+STAGE_COL[st.id]+'">'+h(st.name.replace('Adult 1','Adult I').replace('Adult 2','Adult II').replace('Adult 3','Adult III'))+'</span>';}
function phases(p){
  var sw=p.switchDay,ss=p.ss,cuts=[[0,3,'Egg'],[4,18,'Chick'],[19,28,'Adolescent']];
  if(sw&&sw>29)cuts.push([29,sw-1,'Hunt for Bore']);else cuts.push([29,(sw||129)-1,'Adult']);
  if(sw){cuts.push([sw,ss||128,'Vomp push to SS']);if(ss&&ss<128)cuts.push([ss+1,128,'Coast']);}
  return cuts.filter(function(c){return c[0]<=c[1];}).map(function(c){
    var a=c[0],b=Math.min(c[1],128),names=[],cnt={},fd={};
    for(var d=a;d<=b;d++){var n=p.days[d].plan.name;if(!cnt[n]){cnt[n]=0;names.push(n);}cnt[n]++;var k=foodText(feed(p,d),d).replace(' Carrot','').replace('Gysahl Greens','greens');fd[k]=(fd[k]||0)+1;}
    var fk=Object.keys(fd).sort(function(x,y){return fd[y]-fd[x];})[0];
    return {a:a,b:b,label:c[2],stage:CHOCO.stageAt(a),plans:names.map(function(n){return h(n)+(names.length>1?' <span class="ck-dim">('+cnt[n]+'d)</span>':'');}).join(', '),
      food:h(fk)+(Object.keys(fd).length>1?' <span class="ck-dim">(most days)</span>':''),walk:(sw&&a>=sw)?'None needed':walk(a).v,end:p.days[b].stats};
  });
}

// ── Render ───────────────────────────────────────────────────────────────────────────────────
function renderPlans(){
  var el=$('ckPlans');if(!el)return;
  el.innerHTML=Object.keys(BUDGETS).map(function(k){
    var B=BUDGETS[k],p=plan(k),t=shop(p,0,128),c=cost(t),fs=p.finalStats,on=S.budget===k;
    var lines=[];
    if(k==='cheap')lines.push('Gysahl Greens only');
    else lines.push(B.carrots+' Zegham Carrot'+(B.carrots>1?'s':'')+' a day'+(vompOn(k)?', then '+vompN(k)+' Vomp a day':''));
    lines.push(p.ss?'Speed and ride time maxed around Day '+p.ss:'Ends at STR '+CHOCO.rank(fs.str)+', END '+CHOCO.rank(fs.end));
    lines.push('DSC '+p.dsc29+' on Day 29'+(p.dsc29<160?' (Bore needs 160: expect extra tellings)':''));
    return '<button type="button" class="ck-plan'+(on?' on':'')+'" data-budget="'+k+'" style="--c:'+B.color+'">'+(on?'<span class="pick">SELECTED</span>':'')+
      '<span class="nm">'+B.name+'</span><span class="gil">'+(c.known?'':'~ ')+gil(EGG+c.gil)+' <small>gil</small></span><ul>'+lines.map(function(l){return '<li>'+h(l)+'</li>';}).join('')+'</ul></button>';
  }).join('');
  Array.prototype.forEach.call(el.querySelectorAll('.ck-plan'),function(b){b.onclick=function(){S.budget=this.dataset.budget;S.vompOn=null;S.vompPerDay=null;save();render();};});
}
function renderStart(){
  var el=$('ckStart');if(!el)return;
  var dv='';if(S.created){var dd=new Date(S.created*1000);dd=new Date(dd.getTime()-dd.getTimezoneOffset()*60000);dv=dd.toISOString().slice(0,16);}
  var b=S.budget,sel=function(id,opts,v){return '<select id="'+id+'" class="ck-in">'+opts.map(function(o){return '<option value="'+o[0]+'"'+(String(v||'')===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select>';};
  var t='<div class="ck-startrow"><b>'+(S.created?'Your egg':'Start')+'</b><label>Egg traded at <input id="ckWhen" class="ck-in" type="datetime-local" value="'+dv+'"></label>'+
    '<button type="button" class="ck-btn" id="ckNow">I traded it just now</button>'+
    sel('ckSeed',[['','Shop egg'],['str','Bred: Gourmet (+8 STR)'],['end','Bred: Sports (+8 END)'],['dis','Bred: Hiking (+8 DSC)'],['rec','Bred: Jeuno Tour (+8 RCP)']],S.seed)+
    sel('ckInherit',[['','Born with: no ability'],['burrow','Born with: Burrow'],['bore','Born with: Bore'],['other','Born with: another ability']],S.inherit)+'</div>';
  t+='<details class="ck-more"><summary>More options</summary><div class="ck-startrow">'+
    '<label><input type="checkbox" id="ckVomp"'+(vompOn(b)?' checked':'')+'> Switch to Vomp Carrots once Bore and Burrow are learned</label>'+
    sel('ckVompN',[['1','1 Vomp a day'],['2','2 Vomp a day'],['3','3 Vomp a day'],['4','4 Vomp a day']],String(vompN(b)))+
    '<button type="button" class="ck-btn ghost" id="ckLearned">✓ Learned both today</button>'+
    '<button type="button" class="ck-btn ghost" id="ckReset">'+(RESET_ARMED?'Click again to erase this bird':'Start over')+'</button></div>'+
    '<div class="ck-dim">'+(S.learned?'Both learned on Day '+S.vompDay+'.':'The Vomp switch waits until you press “Learned both today”. Until then the plan keeps it at least 9 days ahead.')+'</div></details>';
  el.innerHTML=t;
  $('ckWhen').onchange=function(){var ms=new Date(this.value).getTime();if(!isNaN(ms)){S.created=Math.floor(ms/1000);save();render();}};
  $('ckNow').onclick=function(){S.created=Math.floor(Date.now()/1000);save();render();};
  $('ckSeed').onchange=function(){S.seed=this.value;save();render();};
  $('ckInherit').onchange=function(){S.inherit=this.value;if(!S.learned)S.vompDay=null;save();render();};
  $('ckVomp').onchange=function(){S.vompOn=this.checked;save();render();};
  $('ckVompN').onchange=function(){S.vompPerDay=+this.value;save();render();};
  $('ckLearned').onclick=function(){if(!S.created)return;S.vompDay=Math.max(5,Math.min(128,dayAt(Date.now()/1000)));S.learned=true;save();render();};
  $('ckReset').onclick=function(){if(!RESET_ARMED){RESET_ARMED=true;renderStart();setTimeout(function(){RESET_ARMED=false;renderStart();},4000);return;}
    RESET_ARMED=false;S={budget:S.budget,created:null};save();render();};
}
function renderBody(){
  var el=$('ckBody');if(!el)return;
  var p=plan(S.budget),now=Date.now()/1000,t='';
  var day=S.created?dayAt(now):0,dc=Math.max(0,Math.min(day,128));
  if(S.created&&day<0){el.innerHTML='<div class="ck-warn">That egg time is in the future.</div>';return;}
  if(S.inherit==='other')t+='<div class="ck-warn">Born with another ability, so only one slot is left. Erase it first with Lethe Consommé or Lethe Potage (25% a feeding), before Burrow is learned: with two abilities learned it erases one of them at random.</div>';
  var stage=CHOCO.stageAt(dc),d=p.days[dc],f=feed(p,dc),w=walk(dc);
  // TODAY
  if(S.created){
    var nextRoll=S.created+(day+1)*DAY,ns=[[4,'Hatches'],[19,'Becomes adolescent'],[29,'Becomes an adult'],[43,'Adult II'],[64,'Adult III'],[129,'Retires']].filter(function(x){return x[0]>day;})[0];
    var segs=[],cur=null;for(var i=day+2;i<=128;i++){var pd=p.days[i];if(!cur||cur.name!==pd.plan.name){cur={name:pd.plan.name,a:i,b:i};segs.push(cur);}else cur.b=i;}
    var waitSw=p.switchDay&&!S.learned&&day>=27,pre=waitSw?segs.filter(function(s){return s.a<p.switchDay;}):segs.slice(0,3);
    var setTxt=pre.map(function(s){return '<b>'+h(s.name)+'</b> Days '+s.a+(s.b>s.a?'–'+s.b:'');}).join(' → ')+(waitSw?' → keep Basic Care until both are learned':'');
    var feedWhy=dc<4?'Feeding starts when it hatches on Day 4.':dc<19?'It will often say “Completely Full”. Feed anyway: the only risk is a harmless stomachache. Chicks can eat whole carrots.':
      ((f.type==='vomp'?'Only once Bore and Burrow are both learned. ':'')+'It wakes up starving, so these never overfill it.'+(dc>=29&&!S.learned&&S.inherit!=='bore'?' Using a Chocolixir? Feed it first: a full bird gets no energy from it.':''));
    t+='<div class="ck-today"><div class="ck-day" style="background:'+STAGE_COL[stage.id]+'"><div class="s">TODAY</div><div class="n">Day '+day+'</div><div class="s">'+h(stage.name.toUpperCase())+'</div>'+
      '<div class="c">Day '+(day+1)+' in <b id="ckRoll">'+cd(nextRoll-now)+'</b></div>'+
      (ns?'<div class="c">'+h(ns[1])+' on Day '+ns[0]+':<br><b id="ckNext">'+cd(S.created+ns[0]*DAY-now)+'</b> · '+when(S.created+ns[0]*DAY,true)+'</div>':'')+
      '<div class="c" style="margin-top:auto;opacity:.75">Days only play out when you visit your own stable.</div></div>';
    t+='<div class="ck-acts">'+
      '<div class="ck-act" style="--c:#4fc3f7"><div class="k">📋 Care plan</div><div class="v">'+h(d.plan.name)+' <span class="ck-dim" style="font-weight:400;font-size:.85rem">'+d.success+'%</span></div><div class="why">Running today. Set at the stable now and it starts in 2 days:<br>'+(setTxt||'—')+'</div></div>'+
      '<div class="ck-act" style="--c:#ffa726"><div class="k">🥕 Feed</div><div class="v">'+foodText(f,dc)+'</div><div class="why">'+feedWhy+'</div></div>'+
      '<div class="ck-act" style="--c:#66bb6a"><div class="k">🚶 Walks</div><div class="v">'+w.v+'</div><div class="why">'+w.why+(dc>=19&&!S.learned?' Tell only the Worrisome (Burrow) and Youthful (Bore) stories, 25% a try.':'')+'</div></div></div></div>';
    t+='<table class="ck-t" style="width:auto;margin-top:12px"><thead><tr><th>Expected after today</th>'+statHead()+'<th>Affection</th></tr></thead><tbody><tr><td class="ck-dim">if every day goes to plan</td>'+statCells(d.stats)+'<td>'+CHOCO.affRankName(d.stats.aff)+'</td></tr></tbody></table>';
  }else{
    t+='<div class="ck-cta">Set when you traded your egg above and this turns into your daily to-do. Below is the whole plan from the egg.</div>';
  }
  // TIMELINE
  t+='<section class="ck-panel"><div class="ck-h2"><h2>Timeline</h2></div><div class="ck-tl">';
  CHOCO.STAGES.slice(0,6).forEach(function(sg){var w2=(Math.min(sg.end,128)-sg.start+1)/129*100;t+='<div style="width:'+w2+'%;background:'+STAGE_COL[sg.id]+'" title="'+h(sg.name)+': Days '+sg.start+'–'+Math.min(sg.end,128)+'">'+(w2>6?h(sg.name.replace(' 1',' I').replace(' 2',' II').replace(' 3',' III')):'')+'</div>';});
  if(S.created)t+='<span class="ck-now" style="left:calc('+(dc+.5)/129*100+'% - 1px)" title="Today: Day '+day+'"></span>';
  t+='</div><div class="ck-tlm">';
  var ms=[[4,'🐣 Hatch'],[19,'🚶 Walks'],[29,'🌲 Long walks']];if(p.switchDay)ms.push([p.switchDay,'🥕 Vomp']);if(p.ss)ms.push([p.ss,'⭐ SS']);ms.push([64,'Stats lock']);
  ms.forEach(function(m,k){t+='<span style="left:'+(m[0]+.5)/129*100+'%;top:'+(k%2?16:0)+'px">'+m[1]+' <b>'+m[0]+'</b></span>';});
  t+='</div></section>';
  // PHASES
  t+='<section class="ck-panel"><div class="ck-h2"><h2>The plan, phase by phase</h2><span class="sub">stats are where each phase should end up</span></div><div class="ck-wrap"><table class="ck-t"><thead><tr><th>Days</th><th>Phase</th><th>Care plan</th><th>Feed each day</th><th>Walks</th>'+statHead()+'</tr></thead><tbody>';
  phases(p).forEach(function(ph){var cls=S.created?(day>ph.b?'done':(day>=ph.a?'on':'')):'';
    t+='<tr class="'+cls+'"><td><b>'+ph.a+(ph.b>ph.a?'–'+ph.b:'')+'</b></td><td>'+chip(ph.stage)+(ph.label!==ph.stage.name?' <b>'+h(ph.label)+'</b>':'')+'</td><td>'+ph.plans+'</td><td>'+ph.food+'</td><td>'+h(ph.walk)+'</td>'+statCells(ph.end)+'</tr>';});
  t+='</tbody></table></div></section>';
  // SHOPPING
  var wkEnd=Math.min(128,dc+6),fd0=Math.max(dc,4);
  t+='<section class="ck-panel"><div class="ck-h2"><h2>Shopping</h2><span class="sub">at the latest AH prices</span></div><div class="ck-shop">'+
    '<div><div class="k">This week</div><p>'+(fd0>wkEnd?'<span class="ck-dim">nothing to feed yet</span>':shopHtml(shop(p,fd0,wkEnd)))+'</p><span class="ck-dim">'+(fd0>wkEnd?'':'for Days '+fd0+'–'+wkEnd+(dc<4?' (after it hatches)':''))+'</span></div>'+
    (wkEnd<128?'<div><div class="k">Next week</div><p>'+shopHtml(shop(p,wkEnd+1,wkEnd+7))+'</p><span class="ck-dim">Days '+(wkEnd+1)+'–'+Math.min(128,wkEnd+7)+'</span></div>':'')+
    '<div><div class="k">'+(S.created?'Rest of the run':'Whole run')+'</div><p>'+shopHtml(shop(p,dc,128))+'</p><span class="ck-dim">Grow your own: Wildgrass Seeds + Ice Crystal → Zegham, + Earth → Vomp</span></div></div></section>';
  // BENCHMARKS
  var rows=[18,28,42,63,128].map(function(m){return {d:m,note:{18:'End of chick',28:'End of adolescent',42:'End of Adult I',63:'End of Adult II',128:'Last day'}[m]};}),d64=null,d160=null;
  p.days.forEach(function(x){if(p.switchDay&&x.day>=p.switchDay)return;if(d64==null&&x.stats.dis>=64)d64=x.day;if(d160==null&&x.stats.dis>=160)d160=x.day;});
  if(d64!=null)rows.push({d:d64,note:'DSC 64: enough for Burrow'});if(d160!=null)rows.push({d:d160,note:'DSC 160: enough for Bore'});
  if(S.inherit!=='burrow')rows.push({d:19,note:'Regular walks open (Burrow)'});if(S.inherit!=='bore')rows.push({d:29,note:'Long walks open (Bore)'});
  if(p.switchDay)rows.push({d:p.switchDay,note:'Vomp from here, once both are learned'});if(p.ss)rows.push({d:p.ss,note:'Top speed and 45-minute rides. Register at the stable after this: the whistle keeps the stats from when you register'});
  rows.sort(function(x,y){return x.d-y.d;});rows=rows.reduce(function(a,r){var l=a[a.length-1];if(l&&l.d===r.d)l.note+=' · '+r.note;else a.push(r);return a;},[]);
  t+='<section class="ck-panel"><div class="ck-h2"><h2>Check your stable report</h2><span class="sub">what the bird should show if every day goes to plan</span></div><div class="ck-wrap"><table class="ck-t"><thead><tr><th>Day</th>'+(S.created?'<th>Date</th>':'')+statHead()+'<th>What it means</th></tr></thead><tbody>';
  rows.forEach(function(r){var x=p.days[r.d];if(!x)return;t+='<tr class="'+(S.created?(r.d<day?'done':r.d===day?'on':''):'')+'"><td><b>'+r.d+'</b></td>'+(S.created?'<td class="ck-dim">'+when(S.created+r.d*DAY,true)+'</td>':'')+statCells(x.stats)+'<td>'+h(r.note)+'</td></tr>';});
  t+='</tbody></table></div>';
  t+='<details class="ck-notes"><summary>Notes and rules (from Phoenix\'s code)</summary>'+
    '<p><b>Feeding.</b> A Zegham Carrot is a sure +2 DSC and +2 RCP, −2 STR and −2 END; a Vomp Carrot is the reverse. While STR and END are still 0 the minuses cost nothing. Pastes: Carrot Paste is a coin flip (±2 to a random stat), Worm Paste always takes 2 off one, and Herb and Vegetable Paste add nothing useful. Sickness, injury and stomachache are just scenes on Phoenix. One trade holds up to 4 items.</p>'+
    '<p><b>Walks.</b> Regular walks need 40 energy (32 in clear weather), long walks 48 (38 when Jugner Forest is clear or sunny). Basic Care leaves 98 energy, enough for 2 long walks in any weather. Meeting chance per walk: regular 15%, long 18%, plus 1% per 16 RCP over 63. A story comes on the 3rd meeting with the same trainer.</p>'+
    '<p><b>Stories.</b> Tell them at the stable: 25% a try, and each try adds 1 DSC first, so a bird a few points short gets there by retelling. Brutus shares the long walk and gives the Curious story (Canter); telling it fills a slot. Retiring or giving up a bird deletes every story key item you hold, so teach a story to this bird or lose it.</p>'+
    '<p><b>Expected values.</b> Real birds roll 2–3 points per arrow and plans can fail, so expect to be within about ±10 of these numbers. The full reasoning is in the <a href="/guides/chocobo-raising">Chocobo Raising guide</a>.</p></details></section>';
  el.innerHTML=t;
}
function tick(){
  if(!S.created)return;var now=Date.now()/1000,day=dayAt(now);
  if(day!==tick.last){tick.last=day;PLANS={};render();return;}
  var r=$('ckRoll');if(r)r.textContent=cd(S.created+(day+1)*DAY-now);
  var n=[4,19,29,43,64,129].filter(function(x){return x>day;})[0],e=$('ckNext');if(e&&n)e.textContent=cd(S.created+n*DAY-now);
}
function render(){renderPlans();renderStart();renderBody();}
window.CK_RENDER=render;

fetch('/data/ah-prices.json').then(function(r){return r.ok?r.json():null;}).then(function(d){PRICES=d;render();}).catch(function(){render();});
render();
TIMER=setInterval(tick,30000);
// Home page card reads the same saved bird
window.CK_SUMMARY=function(){return S.created?{day:dayAt(Date.now()/1000)}:null;};
})();
