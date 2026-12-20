/* timers.js — the Personal Timers page (/timers). Everything runs in the browser; picks are saved in localStorage
   ('ffxic-timers'). Data: /data/timers-fish.json (tools/build_timers_data.py), /data/guild-hours.json, and today's
   guild turn-ins from /api/guild-patterns (a pass-through of Phoenix's public endpoint).

   Rules used (phoenix-server):
   - Vana'diel time: 25x real time from 2002-01-01 00:00 JST (earth_time.h vanadiel_epoch); one game hour = 144 s.
   - Fish of the Day: fishingutils.cpp CalculateHookChance. Each fish's hook chance has its own hour, moon and month
     pattern (fishingutils.h), plus bait power, skill penalties, rod size and rarity. Which fish bites is picked by
     hook chance among the fish at the spot that take that bait, so the graph shows the target's share of fish bites.
     Low tide (game hours 05 and 17) is hour pattern 3. Weather multiplies the fish weight as a whole, so it changes
     how often a fish bites, not which one.
   - Guild turn-ins: a new list each Japan midnight (guildutils.cpp UpdateGuildPointsPattern, random pattern 0-7).
   - Digging (Phoenix module pxi_digging_logic.lua): seed bags 20:00-04:00; elemental ore needs a Lesser Waxing
     Crescent moon (6-21%, waxing: utils/common.lua getVanadielMoonCycle) and active weather in an ore zone.
   - Guild shops (scripts/data/guild_shops.lua + the Phoenix era module): open from the opening hour until the closing
     hour. A holiday only closes a shop if GUILD_SHOP_HOLIDAYS is on (off by default; Phoenix's setting isn't public). */
(function(){
"use strict";
var $=function(id){return document.getElementById(id);};
function h(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function pad(n){return n<10?'0'+n:''+n;}
function dur(sec){sec=Math.max(0,Math.floor(sec));var d=Math.floor(sec/86400),hh=Math.floor(sec%86400/3600),m=Math.floor(sec%3600/60),s=sec%60;
  if(d)return d+'d '+hh+'h';if(hh)return hh+'h '+pad(m)+'m';return m+'m '+pad(s)+'s';}
function clock(sec){var d=new Date(sec*1000),hh=d.getHours(),m=d.getMinutes();return (hh%12||12)+':'+pad(m)+(hh<12?'a':'p');}
function nowS(){return Date.now()/1000;}

var KEY='ffxic-timers';
function load(){var s=null;try{s=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){}s=s||{};
  s.open=s.open||{fish:true,guild:false,dig:true,shops:true,garden:false};s.gear=s.gear||{};s.ranks=s.ranks||{};
  s.shops=s.shops||['Fishing','Cooking'];s.pots=s.pots||[];return s;}
var S=load();
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
var F=null,GH=null,GP=null,GPERR=null;

// ── Vana'diel time ───────────────────────────────────────────────────────────────────────────
var VE=1009810800,VH=144,N=200; // epoch, real seconds per game hour, game hours shown (8 real hours)
var DAYS=['Firesday','Earthsday','Watersday','Windsday','Iceday','Lightningday','Lightsday','Darksday'];
var DAYN=['Firesday','Earthsday','Watersday','Windsday','Iceday','Lightningsday','Lightsday','Darksday'];
var ELEM=['Fire','Earth','Water','Wind','Ice','Lightning','Light','Dark'];
var ECOL=['var(--fire)','var(--earth)','var(--water)','var(--wind)','var(--ice)','var(--lightning)','var(--light)','var(--dark)'];
function vt(sec){
  var vs=(sec-VE)*25,vm=Math.floor(vs/60),vd=Math.floor(vm/1440),mod=vm-vd*1440,md=(vd+38)%84,wax=md>=42;
  return {vd:vd,hour:Math.floor(mod/60),min:mod%60,mod:mod,dow:vd%8,month0:Math.floor(vd%360/30),md:md,wax:wax,
    dir:(md===0||md===42)?0:(md<42?1:2),pct:wax?Math.round(100*(md-42)/42):Math.round(100*(1-md/42))};
}
function hourStart(sec){return VE+Math.floor((sec-VE)/VH)*VH;}

// ── Fishing math (fishingutils.h patterns, fishingutils.cpp CalculateHookChance / GetMoonPhase) ──────────────
var MONTHPAT=[null,
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.40*x-1.60)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.60*x-1.00)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.50*x+3.05)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(1.04*x+0.00)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.40*x+3.50)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.90*x-2.00)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.49*x+1.63)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(1.04*x-2.60)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.49*x-1.25)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.50*x+0.53)+0.5));}];
var HOURPAT=[null,
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.82*x+0.16)+0.5));},
  function(x){return (x!==5&&x!==17)?1.0:0.5;},
  function(x){return (x===5||x===17)?1.0:0.5;},
  function(x){return (x>19||x<4)?1.0:0.5;},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.60*x+3.50)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.53*x+0.00)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.23*x+3.53)+0.5));}];
var MOONPAT=[null,
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(1.75*x+0.10)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(1.75*x+3.30)+0.5));},
  function(x){return Math.max(0,Math.min(1,1.0-x/7));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.90*x+3.14)+0.5));},
  function(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.90*x+0.00)+0.5));}];
function fishMoon(v){ // the server's 0-7 phase, gaps included (they fall through to 0 = New Moon)
  var p=v.pct,wax=v.wax;
  if(p<=5||(p<=10&&!wax))return 0;if(wax&&p>=7&&p<=38)return 1;if(wax&&p>=40&&p<=55)return 2;if(wax&&p>=57&&p<=88)return 3;
  if(p>=95||(p>=90&&wax))return 4;if(!wax&&p>=62&&p<=93)return 5;if(!wax&&p>=45&&p<=60)return 6;if(!wax&&p>=12&&p<43)return 7;return 0;
}
// f: [name, skill, size, ranking, hourPat, moonPat, monthPat, rarity, flags]; rod: [id, name, size, maxRank, legendary]
function hookChance(skill,fid,bid,rod,v,ph){
  var f=F.f[fid],b=F.b[bid];
  var mo=(MONTHPAT[f[6]]?MONTHPAT[f[6]](v.month0):0.5)+0.25,
      ho=((HOURPAT[f[4]]?HOURPAT[f[4]](v.hour):0.5)+0.25)*2,
      mn=((MOONPAT[f[5]]?MOONPAT[f[5]](ph):1.0)+0.25)*3;
  var hc=Math.floor(25*Math.max(0,(mn+ho+mo)/3)),pw=0,lure=b&&b[1]==='lure';
  (F.fb[fid]||[]).forEach(function(x){if(x[0]==bid)pw=x[1];});
  if(pw===1)hc+=lure?30:35;else if(pw===2)hc+=lure?60:65;else if(pw===3)hc+=lure?75:80;
  if(f[1]>skill)hc-=Math.min(Math.floor((f[1]-skill)*0.25),hc);
  if(skill-10>f[1])hc-=Math.min(Math.floor((skill-10-f[1])*0.15),hc);
  if(rod&&!rod[4]){if(f[2]==='small'&&rod[2]==='large')hc-=Math.min(3,hc);else if(f[2]==='large'&&rod[2]==='small')hc-=Math.min(5,hc);}
  if(b&&(b[2]&0x40)&&(f[8]&0x01))hc+=50;                 // shellfish bait on a shellfish
  if(f[7]&&f[7]<1000)hc=Math.floor(hc*f[7]/1000);
  return Math.max(20,Math.min(120,hc));
}
var GEAR=[{k:'torque',n:"Fisher's Torque",b:2},{k:'body',n:"Angler's Tunica / Fsh. Smock",b:1},{k:'hands',n:"Angler's Gloves",b:1},
  {k:'legs',n:"Angler's Hose",b:1},{k:'boots',n:"Angler's Boots",b:1,slot:'feet'},{k:'waders',n:'Waders',b:2,slot:'feet'},
  {k:'mog',n:'Moghancement: Fishing',b:1},{k:'img1',n:'Imagery +1',b:1,slot:'img'},{k:'img2',n:'Imagery +2',b:2,slot:'img'}];
function gearBonus(){var t=0;GEAR.forEach(function(g){if(S.gear[g.k])t+=g.b;});return t;}
function fishHasBait(fid,bid){return (F.fb[fid]||[]).some(function(x){return x[0]==bid;});}
function combos(fid){
  var out=[];
  Object.keys(F.sp).forEach(function(key){
    var pool=F.sp[key];if(pool.indexOf(+fid)<0)return;
    (F.fb[fid]||[]).forEach(function(x){
      out.push({key:key,bid:x[0],pw:x[1],rivals:pool.filter(function(o){return o!=fid&&fishHasBait(o,x[0]);})});
    });
  });
  return out;
}
function defaultRod(fid){
  var f=F.f[fid],best=null,any=null;
  F.r.forEach(function(r){if(r[3]<f[3])return;if(r[2]===f[2]&&(!best||r[3]<best[3]))best=r;if(!any||r[3]<any[3])any=r;});
  return best||any;
}
function spotName(key){var p=key.split('|');return p[1]==='Whole Zone'?p[0]:p[0]+' · '+p[1];}
function stars(n){return n>=3?'★★★':n===2?'★★':'★';}

// ── Layout helpers ─────────────────────────────────────────────────────────────────────────────
function cells(){var st=hourStart(nowS()),c=[];for(var i=0;i<N;i++){var t=st+i*VH;c.push({t:t,v:vt(t+1)});}return c;}
var W=1000,PL=44,PR=12;
function X(i){return PL+i*(W-PL-PR)/(N-1);}
var CW=(W-PL-PR)/(N-1);
function frame(c,H,top,bottom,opt){
  opt=opt||{};var t='';
  for(var i=0;i<N;i++){var n=c[i].v.hour>=20||c[i].v.hour<4;if(!n||(i>0&&(c[i-1].v.hour>=20||c[i-1].v.hour<4)))continue;
    var j=i;while(j+1<N&&(c[j+1].v.hour>=20||c[j+1].v.hour<4))j++;
    t+='<rect x="'+(X(i)-CW/2)+'" y="'+top+'" width="'+((j-i+1)*CW)+'" height="'+(H-top-bottom)+'" fill="#6b7a99" opacity=".13"/>';i=j;}
  c.forEach(function(x,i){if(i>0&&x.v.hour===0){var xx=X(i)-CW/2;
    t+='<line x1="'+xx+'" x2="'+xx+'" y1="'+top+'" y2="'+(H-bottom)+'" stroke="'+ECOL[x.v.dow]+'" stroke-opacity=".7" stroke-dasharray="3 3"/>';
    if(opt.days)t+='<text x="'+(xx+4)+'" y="'+(top+11)+'" font-size="11" font-weight="700" fill="'+ECOL[x.v.dow]+'">'+DAYN[x.v.dow].replace('sday','').replace('day','')+(opt.moon?' · moon '+x.v.pct+'%':'')+'</text>';}});
  var t0=c[0].t,t1=c[N-1].t,tk=Math.ceil(t0/3600)*3600;
  for(;tk<=t1;tk+=3600){var x=PL+(tk-t0)/(t1-t0)*(W-PL-PR);
    t+='<line x1="'+x+'" x2="'+x+'" y1="'+(H-bottom)+'" y2="'+(H-bottom+4)+'" stroke="currentColor" opacity=".4"/>';
    if(opt.axis)t+='<text x="'+x+'" y="'+(H-bottom+16)+'" font-size="11" fill="currentColor" opacity=".6" text-anchor="middle">'+clock(tk)+'</text>';}
  var nx=PL+(nowS()-t0)/(t1-t0)*(W-PL-PR);
  t+='<line x1="'+nx+'" x2="'+nx+'" y1="'+(top-4)+'" y2="'+(H-bottom)+'" stroke="var(--accent)" stroke-width="2"/><text x="'+(nx+4)+'" y="'+(top-6)+'" font-size="10" fill="var(--accent)">now</text>';
  return t;
}
function svg(H,inner){return '<div class="tm-svg"><svg viewBox="0 0 '+W+' '+H+'" width="100%" style="display:block;overflow:visible;color:var(--ink)" role="img">'+inner+'</svg></div>';}
function hover(c,H,top,bottom,fn){var t='';c.forEach(function(x,i){t+='<rect x="'+(X(i)-CW/2)+'" y="'+top+'" width="'+CW+'" height="'+(H-top-bottom)+'" fill="transparent"><title>'+h(fn(x,i))+'</title></rect>';});return t;}
function vlabel(x){return DAYN[x.v.dow]+' '+pad(x.v.hour)+':00 game time · '+clock(x.t)+' your time';}
function chips(lb,items,cls){return '<div class="tm-chiprow"><span class="lb">'+lb+'</span>'+items.join('')+'</div>';}
function chip(on,label,data,title,color){return '<button type="button" class="tm-c'+(on?' on':'')+'" '+data+(title?' title="'+h(title)+'"':'')+(color?' style="--c:'+color+'"':'')+'>'+label+'</button>';}

// ── Fish of the Day ────────────────────────────────────────────────────────────────────────────
var FISH_COL='#e3a75e',RIVAL_COL=['#c98fb5','#7fd2ff','#74d3a0'];
function fishIds(){return Object.keys(F.f).filter(function(id){return Object.keys(F.sp).some(function(k){return F.sp[k].indexOf(+id)>=0;})&&F.fb[id];})
  .sort(function(a,b){return F.f[a][0].localeCompare(F.f[b][0]);});}
function renderFishCtl(){
  var el=$('tmFishCtl');if(!el)return;
  var ids=fishIds(),fid=S.fish&&F.f[S.fish]?S.fish:null;
  var t='<div class="tm-chiprow"><span class="lb">Fish</span>'+(fid?chip(true,h(F.f[fid][0])+' ✕','data-clear="1"','Pick another fish',FISH_COL):'')+
    '<input id="tmFishIn" class="tm-in" list="tmFishList" placeholder="Pick a fish…" autocomplete="off" style="min-width:220px"><datalist id="tmFishList">'+
    ids.map(function(id){return '<option value="'+h(F.f[id][0])+'">';}).join('')+'</datalist>'+
    '<label class="tm-dim" style="margin-left:8px">Your fishing skill <input id="tmSkill" class="tm-in" type="number" min="0" max="110" style="width:70px" value="'+(S.skill!=null?S.skill:'')+'" placeholder="'+(fid?F.f[fid][1]:'')+'"></label></div>';
  if(fid){
    var all=combos(fid),spots={},baits={};
    all.forEach(function(c){spots[c.key]=1;});
    if(S.spot&&!spots[S.spot])S.spot='';
    all.forEach(function(c){if(!S.spot||c.key===S.spot)baits[c.bid]=Math.max(baits[c.bid]||0,c.pw);});
    if(S.bait&&!baits[S.bait])S.bait='';
    var f=F.f[fid];
    t+=chips('Spot',[chip(!S.spot,'Best','data-spot=""','The spot that gives the best average share over the next 8 hours')].concat(Object.keys(spots).sort().map(function(k){return chip(S.spot===k,h(spotName(k)),'data-spot="'+h(k)+'"');})));
    t+=chips('Bait',[chip(!S.bait,'Best','data-bait=""')].concat(Object.keys(baits).sort(function(a,b){return baits[b]-baits[a]||F.b[a][0].localeCompare(F.b[b][0]);}).map(function(b){
      return chip(S.bait==b,h(F.b[b][0])+' <span class="st">'+stars(baits[b])+'</span>','data-bait="'+b+'"');})));
    var rods=F.r.filter(function(r){return r[3]>=f[3];});
    t+=chips('Rod',[chip(!S.rod,'Smallest that lands it','data-rod="0"','Smallest '+f[2]+' rod rated for this fish')].concat(rods.map(function(r){
      return chip(S.rod==r[0],h(r[1].replace(' Fishing Rod','')),'data-rod="'+r[0]+'"',r[2]+' rod'+(r[4]?' (legendary: no size penalty)':''));})));
    t+=chips('Gear',GEAR.map(function(g){return chip(!!S.gear[g.k],h(g.n)+' <span class="st">+'+g.b+'</span>','data-gear="'+g.k+'"','+'+g.b+' fishing skill');}));
    t+='<div class="tm-dim tm-wx">Weather: rain (×1.1) and squalls (×1.2) make fish bite more often than junk or nothing, but don\'t change which fish bites, so they aren\'t on this graph. Indoors, weather doesn\'t matter at all.</div>';
  }
  el.innerHTML=t;
  var inp=$('tmFishIn');inp.onchange=function(){var v=this.value.trim().toLowerCase(),hit=null;ids.forEach(function(id){if(F.f[id][0].toLowerCase()===v)hit=id;});
    if(hit){S.fish=hit;S.spot='';S.bait='';save();renderFish();}};
  $('tmSkill').onchange=function(){var v=this.value===''?null:Math.max(0,Math.min(110,+this.value||0));S.skill=v;save();renderFishOut();};
  Array.prototype.forEach.call(el.querySelectorAll('.tm-c'),function(b){b.onclick=function(){var d=this.dataset;
    if(d.clear){S.fish=null;}else if(d.spot!=null){S.spot=d.spot;}else if(d.bait!=null){S.bait=d.bait;}else if(d.rod!=null){S.rod=+d.rod;}
    else if(d.gear){var g=GEAR.filter(function(x){return x.k===d.gear;})[0],on=!S.gear[d.gear];if(on&&g.slot)GEAR.forEach(function(x){if(x.slot===g.slot)S.gear[x.k]=false;});S.gear[d.gear]=on;}
    save();renderFish();};});
}
function renderFish(){renderFishCtl();renderFishOut();}
function renderFishOut(){
  var el=$('tmFishOut'),sum=$('tmFishSum'),rt=$('tmFishRt');if(!el)return;
  var fid=S.fish&&F.f[S.fish]?S.fish:null;
  if(!fid){el.innerHTML='<p class="tm-dim">Pick a fish to see when it bites best over the next 8 hours.</p>';sum.innerHTML='<span class="tm-dim">pick a fish</span>';rt.textContent='';return;}
  var f=F.f[fid],c=cells(),sk=(S.skill!=null?S.skill:f[1])+gearBonus();
  var rodPick=S.rod?F.r.filter(function(r){return r[0]==S.rod;})[0]:null,rod=rodPick||defaultRod(fid);
  var list=combos(fid).filter(function(x){return (!S.spot||x.key===S.spot)&&(!S.bait||x.bid==S.bait);});
  if(!list.length){el.innerHTML='<p class="tm-dim">No spot takes that bait for this fish.</p>';return;}
  var ph=c.map(function(x){return fishMoon(x.v);});
  var runs=list.map(function(cb){
    var tg=[],tw=[],sc=[],rv={};cb.rivals.forEach(function(o){rv[o]=[];});
    c.forEach(function(x,i){var w=hookChance(sk,fid,cb.bid,rod,x.v,ph[i]),tot=w,ws={};
      cb.rivals.forEach(function(o){ws[o]=hookChance(sk,o,cb.bid,rod,x.v,ph[i]);tot+=ws[o];});
      tg.push(w/tot);tw.push(w);sc.push(w*w/tot);cb.rivals.forEach(function(o){rv[o].push(ws[o]/tot);});});
    // rank spots by bite strength x share: a strong bite that's mostly yours (fish weight follows the best hook chance)
    var avg=sc.reduce(function(a,b){return a+b;},0)/N;return {cb:cb,tg:tg,tw:tw,sc:sc,rv:rv,avg:avg};});
  runs.sort(function(a,b){return b.avg-a.avg;});
  var R=runs[0],tg=R.tg,hi=Math.max.apply(null,tg),lo=Math.min.apply(null,tg),sc=R.sc,shi=Math.max.apply(null,sc),slo=Math.min.apply(null,sc),
      twmax=Math.max.apply(null,R.tw),st=R.tw.map(function(w){return w/twmax;});
  var rivals=Object.keys(R.rv).map(function(o){return {id:o,s:R.rv[o],a:R.rv[o].reduce(function(p,q){return p+q;},0)/N};}).sort(function(a,b){return b.a-a.a;}).slice(0,3);
  // when: first stretch within 90% of the peak that hasn't ended yet
  var thr=slo+(shi-slo)*0.9,now=nowS(),bi=-1,bj=-1;
  for(var i=0;i<N;i++){if(sc[i]>=thr-1e-9&&c[i].t+VH>now){bi=i;bj=i;while(bj+1<N&&sc[bj+1]>=thr-1e-9)bj++;break;}}
  var flat=shi<=0||(shi-slo)/shi<0.03;
  var H=230,top=22,bottom=24,y=function(v){return H-bottom-(H-top-bottom)*v;};
  var g=frame(c,H,top,bottom,{days:true,moon:true,axis:true});
  [0,.25,.5,.75,1].forEach(function(v){g+='<line x1="'+PL+'" x2="'+(W-PR)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="currentColor" opacity=".1"/><text x="'+(PL-6)+'" y="'+(y(v)+4)+'" font-size="11" fill="currentColor" opacity=".55" text-anchor="end">'+Math.round(v*100)+'%</text>';});
  rivals.forEach(function(r,k){g+='<polyline points="'+r.s.map(function(v,i){return X(i)+','+y(v);}).join(' ')+'" fill="none" stroke="'+RIVAL_COL[k]+'" stroke-width="1.4" opacity=".9"/>';});
  g+='<polyline points="'+st.map(function(v,i){return X(i)+','+y(v);}).join(' ')+'" fill="none" stroke="'+FISH_COL+'" stroke-width="1.6" stroke-dasharray="5 4" opacity=".85"/>';
  if(!flat&&bi>=0)g+='<rect x="'+(X(bi)-CW/2)+'" y="'+top+'" width="'+((bj-bi+1)*CW)+'" height="'+(H-top-bottom)+'" fill="'+FISH_COL+'" opacity=".18"><title>Best stretch</title></rect>';
  var pts=tg.map(function(v,i){return X(i)+','+y(v);});
  g+='<polygon points="'+X(0)+','+y(0)+' '+pts.join(' ')+' '+X(N-1)+','+y(0)+'" fill="'+FISH_COL+'" opacity=".12"/>';
  g+='<polyline points="'+pts.join(' ')+'" fill="none" stroke="'+FISH_COL+'" stroke-width="3"/>';
  if(!flat&&bi>=0){var pk=bi;for(var q=bi;q<=bj;q++)if(sc[q]>sc[pk])pk=q;
    g+='<circle cx="'+X(pk)+'" cy="'+y(tg[pk])+'" r="5" fill="'+FISH_COL+'"/><text x="'+Math.min(W-60,Math.max(PL+30,X(pk)))+'" y="'+Math.max(top+24,y(tg[pk])-10)+'" font-size="12" font-weight="700" fill="'+FISH_COL+'" text-anchor="middle">best '+clock(c[pk].t)+'</text>';}
  g+=hover(c,H,top,bottom,function(x,i){return vlabel(x)+' · moon '+x.v.pct+'%\n'+f[0]+': '+(tg[i]*100).toFixed(1)+'% of fish bites · bite strength '+Math.round(st[i]*100)+'% (hook chance '+R.tw[i]+')'+rivals.map(function(r){return '\n'+F.f[r.id][0]+': '+(r.s[i]*100).toFixed(1)+'%';}).join('');});
  var bname=F.b[R.cb.bid][0],where=spotName(R.cb.key);
  var t='<div class="tm-dim" style="font-size:.85rem;margin:8px 0 4px">Showing <b style="color:var(--ink)">'+h(bname)+'</b> at <b style="color:var(--ink)">'+h(where)+'</b> with <b style="color:var(--ink)">'+h(rod?rod[1]:'no rod')+'</b>, skill '+sk+(S.spot&&S.bait?'':' (best '+(!S.spot&&!S.bait?'spot and bait':!S.spot?'spot':'bait')+' for the next 8 hours)')+'.</div>';
  t+=svg(H,g);
  t+='<div class="tm-legend"><span style="color:'+FISH_COL+'">━ '+h(f[0])+': share of fish bites</span><span style="color:'+FISH_COL+'">┅ bite strength (its hook chance; 100% = its best in this window)</span>'+rivals.map(function(r,k){return '<span style="color:'+RIVAL_COL[k]+'">─ '+h(F.f[r.id][0])+'</span>';}).join('')+
    (R.cb.rivals.length>3?'<span class="tm-dim">+ '+(R.cb.rivals.length-3)+' more fish here take this bait</span>':'')+(R.cb.rivals.length?'':'<span class="tm-dim">No other fish here takes this bait: every fish bite is yours.</span>')+'</div>';
  var tide=f[4]===3?' It bites best at low tide (game hours 05 and 17).':f[4]===2?' It bites best at high tide (any game hour but 05 and 17).':f[4]===4?' It bites best at night (20:00–04:00 game time).':'';
  t+='<p class="tm-note">Of the fish that bite here with this bait, <b>'+h(f[0])+'</b> is '+(flat?'a steady <b>'+Math.round(hi*100)+'%</b>':'<b>'+Math.round(lo*100)+'%</b> to <b>'+Math.round(hi*100)+'%</b>')+' over the next 8 hours, and its bite strength runs from '+Math.round(Math.min.apply(null,st)*100)+'% to 100% of its best.'+tide+(flat?' Its timing barely changes in this window.':' The shaded stretch is when it bites hardest and makes up the most of the catch.')+
    ' Junk, monsters and "nothing bites" are rolled before the fish, so the share of all casts is lower. The line moves with each fish\'s own hour, moon and month pattern from the server\'s fishing code.</p>';
  el.innerHTML=t;
  sum.innerHTML='<span class="tm-it">'+h(f[0])+'</span> <span class="tm-dim">'+(flat?'about the same all window · '+Math.round(hi*100)+'% of fish bites':bi<0?'past its best for now':(c[bi].t<=now?'best now':'best in '+dur(c[bi].t-now))+', for '+dur((bj-bi+1)*VH-(c[bi].t<=now?now-c[bi].t:0))+' · up to '+Math.round(hi*100)+'% of fish bites')+'</span>';
  rt.textContent='your pick · saved';
}

// ── Guild turn-ins ─────────────────────────────────────────────────────────────────────────────
var GUILDS=['Fishing','Woodworking','Smithing','Goldsmithing','Clothcraft','Leathercraft','Bonecraft','Alchemy','Cooking'];
var RANKS=['Amateur','Recruit','Initiate','Novice','Apprentice','Journeyman','Craftsman','Artisan','Adept','Veteran'];
function toReset(){var j=nowS()+9*3600;return 86400-(j%86400);}
function renderGuild(){
  var el=$('tmGuildBd'),sum=$('tmGuildSum'),rt=$('tmGuildRt');if(!el)return;
  rt.textContent='new list in '+dur(toReset());
  var by={};if(GP&&GP.guilds)GP.guilds.forEach(function(g){by[g.guildId]=g.ranks||[];});
  var picks=[];
  var t='<div class="tm-wrap"><table class="tm-t"><thead><tr><th>Guild</th><th>Your rank</th><th>Today\'s turn-in</th><th>Points each</th><th>Daily cap</th></tr></thead><tbody>';
  GUILDS.forEach(function(gn,gi){
    var r=S.ranks[gi],mine=(r!=null&&r!=='')?(by[gi]||[]).filter(function(x){return x.rank==r;}):[];
    if(mine.length)picks.push(gn+': '+mine.map(function(x){return x.itemName;}).join(' or '));
    t+='<tr><td><b>'+gn+'</b></td><td><select class="tm-in" data-rank="'+gi+'"><option value="">—</option>'+RANKS.map(function(n,k){return '<option value="'+k+'"'+(r!=null&&r!==''&&+r===k?' selected':'')+'>'+n+'</option>';}).join('')+'</select></td>';
    if(r==null||r===''){t+='<td colspan="3" class="tm-dim">Set your rank</td></tr>';return;}
    if(!GP){t+='<td colspan="3" class="tm-dim">'+(GPERR?'Today\'s list isn\'t available right now':'Loading…')+'</td></tr>';return;}
    if(!mine.length){t+='<td colspan="3" class="tm-dim">Nothing listed for this rank</td></tr>';return;}
    t+='<td>'+mine.map(function(x){return '<a class="tm-it" href="/item/'+x.itemId+'" data-item="'+x.itemId+'">'+h(x.itemName)+'</a>';}).join(' or ')+'</td>'+
      '<td>'+mine.map(function(x){return x.points.toLocaleString('en-US');}).join(' / ')+'</td><td>'+mine[0].maxPoints.toLocaleString('en-US')+'</td></tr>';
  });
  t+='</tbody></table></div><p class="tm-note">Each guild takes one item a day from your own rank, and points stop at the daily cap. The list changes at Japan midnight ('+clock(nowS()+toReset())+' your time) and comes live from Phoenix.</p>';
  el.innerHTML=t;
  sum.innerHTML=picks.length?picks.map(function(p){var i=p.indexOf(': ');return '<span class="tm-dim">'+h(p.slice(0,i))+'</span> <span class="tm-it">'+h(p.slice(i+2))+'</span>';}).join(' <span class="tm-dim">·</span> '):
    '<span class="tm-dim">'+(GPERR&&!GP?'today\'s list isn\'t available right now':'set your guild ranks to see today\'s items')+'</span>';
  Array.prototype.forEach.call(el.querySelectorAll('select[data-rank]'),function(s){s.onchange=function(){S.ranks[this.dataset.rank]=this.value;save();renderGuild();};});
}

// ── Digging windows ────────────────────────────────────────────────────────────────────────────
function oreMoon(v){return v.dir===2&&v.pct>=6&&v.pct<=21;}
function renderDig(){
  var el=$('tmDigBd'),sum=$('tmDigSum'),rt=$('tmDigRt');if(!el)return;
  var c=cells(),now=nowS(),H=104,top=16,bottom=24,lane=26,LY=top+18,g=frame(c,H,top,bottom,{days:true,axis:true});
  g+='<rect x="'+PL+'" y="'+LY+'" width="'+(W-PL-PR)+'" height="'+lane+'" rx="4" fill="currentColor" opacity=".06"/>';
  for(var i=0;i<N;i++){var n=c[i].v.hour>=20||c[i].v.hour<4;if(!n)continue;var j=i;while(j+1<N&&(c[j+1].v.hour>=20||c[j+1].v.hour<4))j++;
    var x=X(i)-CW/2,w=(j-i+1)*CW;g+='<rect x="'+x+'" y="'+LY+'" width="'+w+'" height="'+lane+'" rx="4" fill="#a371f7" opacity=".8"/>';
    if(w>70)g+='<text x="'+(x+6)+'" y="'+(LY+lane/2+4)+'" font-size="11" font-weight="700" fill="#fff">seed bags · '+clock(c[i].t)+'</text>';i=j;}
  for(var k=0;k<N;k++){if(!oreMoon(c[k].v))continue;var m=k;while(m+1<N&&oreMoon(c[m+1].v))m++;
    g+='<rect x="'+(X(k)-CW/2)+'" y="'+(LY+lane-5)+'" width="'+((m-k+1)*CW)+'" height="5" fill="#e0b64c"><title>Ore moon (Lesser Waxing Crescent)</title></rect>';k=m;}
  g+=hover(c,H,top,bottom,function(x){return vlabel(x)+((x.v.hour>=20||x.v.hour<4)?'\nSeed bags can be dug':'')+(oreMoon(x.v)?'\nOre moon: '+ELEM[x.v.dow]+' Ore with active weather':'');});
  var v=vt(now),night=v.hour>=20||v.hour<4,toNight=night?((v.hour<4?4*60:28*60)-v.mod)*60/25:((20*60)-v.mod)*60/25;
  // next ore moon: first game day whose moon is a Lesser Waxing Crescent
  var d=0,v0=vt(now);while(d<90&&!oreMoon(vt(now+(d*1440-v0.mod)*60/25+1)))d++;
  var oreAt=d===0?0:now+(d*1440-v0.mod)*60/25,oreV=vt(oreAt+1);
  var t=svg(H,g);
  t+='<p class="tm-note"><span style="color:#a371f7">■</span> Seed bags can be dug from 20:00 to 04:00 game time. <span style="color:#e0b64c">■</span> Elemental ore needs a Lesser Waxing Crescent moon (6–21%, waxing) <i>and</i> active weather (not clear, sunny or cloudy) in one of the ore zones; the ore is the day\'s element. '+
    (d===0?'<b>The ore moon is up now:</b> '+ELEM[v.dow]+' Ore today.':'Next ore moon: <b>'+dur(oreAt-now)+'</b> from now ('+DAYN[oreV.dow]+', '+ELEM[oreV.dow]+' Ore). Today would be '+ELEM[v.dow]+' Ore.')+' Weather crystals need that weather in the zone. Weather isn\'t forecast here.</p>';
  el.innerHTML=t;
  sum.innerHTML='<span class="tm-dim">Seed bags 20:00–04:00 game time</span>';
  rt.textContent=night?'seed bags now · ends in '+dur(toNight):'seed bags in '+dur(toNight);
}

// ── Guild shops ────────────────────────────────────────────────────────────────────────────────
var LCOL={Fishing:'#6fb8ff',Cooking:'#e3a75e',Alchemy:'#5eb8a0',Woodworking:'#b08a5a',Smithing:'#8d94a3',Goldsmithing:'#e0b64c',Clothcraft:'#c98fb5',Leathercraft:'#b5763f',Bonecraft:'#d8ccb0',Tenshodo:'#e5534b'};
function shopOpen(s,v){return v.hour>=s.open&&v.hour<s.close;}
function renderShops(){
  var el=$('tmShopsBd'),sum=$('tmShopsSum'),rt=$('tmShopsRt');if(!el||!GH)return;
  var labels=[];GH.shops.forEach(function(s){if(labels.indexOf(s.label)<0)labels.push(s.label);});labels.sort();
  var t=chips('Show',labels.map(function(l){return chip(S.shops.indexOf(l)>=0,h(l),'data-shop="'+h(l)+'"','',LCOL[l]);}));
  var shops=GH.shops.filter(function(s){return S.shops.indexOf(s.label)>=0;});
  var c=cells(),now=nowS(),v=vt(now);
  if(shops.length){
    var row=34,top=16,bottom=24,H=top+16+shops.length*row+bottom,g=frame(c,H,top,bottom,{days:true,axis:true});
    shops.forEach(function(s,ri){var y0=top+16+ri*row+16;
      g+='<text x="'+(PL+2)+'" y="'+(y0-4)+'" font-size="10.5" fill="currentColor" opacity=".8" paint-order="stroke" stroke="var(--surface)" stroke-width="3">'+h(s.label+' · '+s.zones.join(', ')+' · '+s.npcs.join(' / ')+' · '+pad(s.open)+':00–'+pad(s.close)+':00')+'</text>';
      g+='<rect x="'+PL+'" y="'+y0+'" width="'+(W-PL-PR)+'" height="12" rx="3" fill="currentColor" opacity=".07"/>';
      for(var i=0;i<N;i++){if(!shopOpen(s,c[i].v))continue;var j=i;while(j+1<N&&shopOpen(s,c[j+1].v))j++;
        g+='<rect x="'+(X(i)-CW/2)+'" y="'+y0+'" width="'+((j-i+1)*CW)+'" height="12" rx="3" fill="'+(LCOL[s.label]||'#74d3a0')+'" opacity=".85"><title>'+h(s.label+' ('+s.zones.join(', ')+') open '+clock(c[i].t)+' – '+clock(c[j].t+VH))+'</title></rect>';i=j;}
      var hd=DAYS.indexOf(s.holiday);
      if(hd>=0)for(var k=0;k<N;k++){if(c[k].v.dow!==hd)continue;var m=k;while(m+1<N&&c[m+1].v.dow===hd)m++;
        g+='<rect x="'+(X(k)-CW/2)+'" y="'+(y0+12)+'" width="'+((m-k+1)*CW)+'" height="3" fill="#e0b64c"><title>'+h(s.holiday)+' is this shop\'s guild holiday. It only closes if the server has holidays on (unknown for Phoenix).</title></rect>';k=m;}
    });
    t+=svg(H,g);
    var s0=shops[0],open=shopOpen(s0,v),nx=open?((s0.close*60-v.mod)*60/25):(((v.hour<s0.open?s0.open:24+s0.open)*60-v.mod)*60/25);
    rt.textContent=s0.label+' ('+s0.zones[0]+') '+(open?'open · closes in '+dur(nx):'closed · opens in '+dur(nx));
  }else{t+='<p class="tm-dim">Click a guild above to show it.</p>';rt.textContent='';}
  t+='<p class="tm-note">Colored = open, in game time. A shop sells from its opening hour until its closing hour. The gold tick marks its guild holiday, which only closes it if the server has holidays turned on: that\'s off by default and Phoenix\'s setting isn\'t public.</p>';
  el.innerHTML=t;
  sum.innerHTML='<span class="tm-dim">click a guild to show or hide it</span>';
  Array.prototype.forEach.call(el.querySelectorAll('.tm-c[data-shop]'),function(b){b.onclick=function(){var l=this.dataset.shop,i=S.shops.indexOf(l);if(i<0)S.shops.push(l);else S.shops.splice(i,1);save();renderShops();};});
}

// ── Garden pots ────────────────────────────────────────────────────────────────────────────────
function renderGarden(){
  var el=$('tmGardenBd'),sum=$('tmGardenSum'),rt=$('tmGardenRt');if(!el)return;
  var now=nowS(),pots=S.pots.slice().sort(function(a,b){return a.at-b.at;});
  var t=pots.length?'<div class="tm-pots">'+pots.map(function(p){var left=p.at-now;
    return '<div class="tm-pot'+(left<=0?' ready':'')+'"><b>'+h(p.name)+'</b><span>'+(left<=0?'Ready':'ready in '+dur(left))+'</span><span class="tm-dim">'+new Date(p.at*1000).toLocaleString([],{weekday:'short',hour:'numeric',minute:'2-digit'})+'</span><button type="button" class="tm-x" data-del="'+p.id+'" title="Remove">✕</button></div>';}).join('')+'</div>':'<p class="tm-dim">No pots yet.</p>';
  t+='<div class="tm-chiprow" style="margin-top:8px"><span class="lb">Add</span><input id="tmPotName" class="tm-in" placeholder="Pot name, e.g. Pot 1: Wildgrass" style="min-width:220px">'+
    '<label class="tm-dim">ready in <input id="tmPotD" class="tm-in" type="number" min="0" max="30" value="0" style="width:56px"> d <input id="tmPotH" class="tm-in" type="number" min="0" max="23" value="0" style="width:56px"> h</label>'+
    '<button type="button" class="tm-c on" style="--c:#fdd835" id="tmPotAdd">Add pot</button></div>';
  t+='<p class="tm-note">Enter how long the pot has left and it counts down here. Saved in this browser only.</p>';
  el.innerHTML=t;
  var growing=pots.filter(function(p){return p.at>now;});
  sum.innerHTML='<span class="tm-dim">'+(pots.length?growing.length+' growing'+(pots.length>growing.length?', '+(pots.length-growing.length)+' ready':''):'no pots yet')+'</span>';
  rt.textContent=growing.length?growing[0].name+' ready in '+dur(growing[0].at-now):(pots.length?'ready to harvest':'');
  $('tmPotAdd').onclick=function(){var n=$('tmPotName').value.trim()||('Pot '+(S.pots.length+1)),d=+$('tmPotD').value||0,hh=+$('tmPotH').value||0;
    if(d<=0&&hh<=0)return;S.pots.push({id:Date.now(),name:n,at:Math.floor(nowS()+d*86400+hh*3600)});save();renderGarden();};
  Array.prototype.forEach.call(el.querySelectorAll('[data-del]'),function(b){b.onclick=function(){var id=+this.dataset.del;S.pots=S.pots.filter(function(p){return p.id!==id;});save();renderGarden();};});
}

// ── Bars ───────────────────────────────────────────────────────────────────────────────────────
function bars(){
  Array.prototype.forEach.call(document.querySelectorAll('.tm-row'),function(row){
    var k=row.dataset.k,hd=row.querySelector('.hd');
    function set(){row.classList.toggle('open',!!S.open[k]);hd.setAttribute('aria-expanded',S.open[k]?'true':'false');hd.querySelector('.ar').textContent=S.open[k]?'▾':'▸';}
    hd.onclick=function(){S.open[k]=!S.open[k];save();set();};set();
  });
}
function refresh(){renderFishOut();renderGuild();renderDig();renderShops();renderGarden();}
window.TM_SUMMARY=function(){return S;};

bars();
renderGuild();renderDig();renderGarden();
Promise.all([
  fetch('/data/timers-fish.json').then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}),
  fetch('/data/guild-hours.json').then(function(r){return r.ok?r.json():null;}).catch(function(){return null;})
]).then(function(a){
  F=a[0];GH=a[1];
  if(F)renderFish();else{$('tmFishOut').innerHTML='<p class="tm-dim">Fishing data didn\'t load. Try reloading the page.</p>';}
  renderShops();
});
fetch('/api/guild-patterns').then(function(r){return r.ok?r.json():Promise.reject(r.status);}).then(function(d){if(d&&d.guilds)GP=d;else GPERR=1;renderGuild();})
  .catch(function(){GPERR=1;renderGuild();});
setInterval(function(){if(F)refresh();else{renderGuild();renderDig();renderGarden();}},20000);
})();
