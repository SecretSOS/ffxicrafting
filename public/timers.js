/* timers.js — the Personal Timers page (/timers). Everything runs in the browser; picks are saved in localStorage
   ('ffxic-timers'). Data: /data/timers-fish.json (tools/build_timers_data.py), /data/guild-hours.json, and today's
   guild turn-ins from /api/guild-patterns (a pass-through of Phoenix's public endpoint).
   The day planner is the player's own blocks on their local clock (S.plan), with optional browser notifications.

   Rules used (phoenix-server):
   - Vana'diel time: 25x real time from 2002-01-01 00:00 JST (earth_time.h vanadiel_epoch); one game hour = 144 s.
   - Fish Tracker (also on /fishing): fishingutils.cpp CalculateHookChance. Each fish's hook chance has its own hour, moon and month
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
  s.shops=s.shops||['Fishing','Cooking'];s.gardens=s.gardens||[];delete s.pots;if(s.open.plan===undefined)s.open.plan=true;return s;}
var S=load();
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
var F=null,GH=null,GP=null,GPERR=null;

// ── Vana'diel time ───────────────────────────────────────────────────────────────────────────
var VE=1009810800,VH=144,N=600; // epoch, real seconds per game hour, game hours shown (25 a real hour: the next 24 real hours)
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
// FishingCheck (fishingutils.cpp): each cast first picks monster / junk / nothing / fish by weight (each with its own moon
// curve), then which fish by hook chance. Spot data: z[key] = [city, zone difficulty, junk items, monsters, NMs].
function M2(x){return Math.max(0,Math.min(1,0.5*Math.cos(1.75*x+3.30)+0.5));}
function M3(x){return Math.max(0,Math.min(1,1.0-x/7));}
function M4(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.90*x+3.14)+0.5));}
function M5(x){return Math.max(0,Math.min(1,0.5*Math.cos(0.90*x+0.00)+0.5));}
function outcome(skill,pool,bid,rod,key,v,mp,opt){
  var z=(F.z&&F.z[key])||[0,0,1,0,[]],city=z[0],b=F.b[bid],F0,I,M,N;
  if(city){F0=Math.floor(15*M4(mp));I=25+Math.floor(20*M2(mp));M=0;N=30+Math.floor(15*M5(mp));}
  else{F0=Math.floor(25*M4(mp));I=10+Math.floor(15*M2(mp));M=15+Math.floor(15*M3(mp));N=15+Math.floor(20*M5(mp));}
  var hc=pool.map(function(id){return hookChance(skill,id,bid,rod,v,mp);}),H=0,mx=0;
  hc.forEach(function(x){H+=x;if(x>mx)mx=x;});
  if(pool.length)F0=Math.max(10,Math.min(120,mx+F0));
  F0=Math.floor(F0*(opt.weather||1));
  if(z[1])N+=z[1]*24.5;                                   // zone difficulty: 20-29 x difficulty, averaged
  if(opt.apron&&I>0){var sub=Math.floor(I*0.25);I-=sub;N+=sub;}
  if(b&&(b[2]&0x08)&&F0>0){F0-=Math.floor(F0*0.25);I=F0+Math.floor(F0*0.10);N+=Math.floor(N*0.25);}
  if(!z[2]){N+=Math.floor(I/2);I=0;}
  var regular=z[3],nms=(z[4]||[]).filter(function(m){return m[3]===0||m[3]==bid||(m[4]>0&&m[4]==bid);}).slice(0,4);
  var states=[{p:1,nmN:0,w50:0}];
  nms.forEach(function(m){var pin,w=50;
    if(m[1]<1000)pin=Math.min(1,(m[1]+Math.floor((1-M2(mp))*100))/1000);else if(m[2]>0)pin=1;else{pin=1;w=0;}
    var nx=[];states.forEach(function(st){nx.push({p:st.p*pin,nmN:st.nmN+1,w50:st.w50+w});nx.push({p:st.p*(1-pin),nmN:st.nmN,w50:st.w50});});states=nx;});
  var out={fish:{},fishTotal:0,item:0,mob:0,nm:0,nothing:0};pool.forEach(function(id){out.fish[id]=0;});
  states.forEach(function(st){if(!st.p)return;
    var m=M+st.w50,poolN=regular+st.nmN,n0=N;if(poolN===0){n0+=Math.floor(m/2);m=0;}
    var picks=pool.length?pool.map(function(id,i){return {id:id,p:H?hc[i]/H:0};}):[{id:null,p:1}];
    picks.forEach(function(fp){var f=F0,n=n0;
      if(!fp.id){n+=Math.floor(f/2);f=0;}
      else if(rod&&(rod[0]===17386||rod[0]===17011)&&skill>F.f[fp.id][1]+7){   // Lu Shang's / Ebisu bonus
        var d=skill-F.f[fp.id][1],lu=rod[0]===17386,mult=1+Math.floor(d/(lu?15:13));
        f+=(lu?10:15)+((Math.floor(d*mult/((F.f[fp.id][2]==='large'?1:0)+1)))&255);}
      var tot=f+I+m+n;if(f===0&&I===0&&m===0){n=1000;tot=1000;}
      var w=st.p*fp.p;
      if(fp.id){out.fish[fp.id]+=w*f/tot;out.fishTotal+=w*f/tot;}
      out.item+=w*I/tot;out.mob+=w*m/tot;out.nothing+=w*n/tot;if(poolN)out.nm+=w*(m/tot)*(st.nmN/poolN);});
  });
  return out;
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
function span(){return '24 hours';}
function frame(c,H,top,bottom,opt){
  opt=opt||{};var t='';
  for(var i=0;i<N;i++){var n=c[i].v.hour>=20||c[i].v.hour<4;if(!n||(i>0&&(c[i-1].v.hour>=20||c[i-1].v.hour<4)))continue;
    var j=i;while(j+1<N&&(c[j+1].v.hour>=20||c[j+1].v.hour<4))j++;
    t+='<rect x="'+(X(i)-CW/2)+'" y="'+top+'" width="'+((j-i+1)*CW)+'" height="'+(H-top-bottom)+'" fill="#6b7a99" opacity=".13"/>';i=j;}
  c.forEach(function(x,i){if(i>0&&x.v.hour===0){var xx=X(i)-CW/2;
    t+='<line x1="'+xx+'" x2="'+xx+'" y1="'+top+'" y2="'+(H-bottom)+'" stroke="'+ECOL[x.v.dow]+'" stroke-opacity=".7" stroke-dasharray="3 3"/>';
    var room=CW*24,nm=DAYN[x.v.dow].replace('sday','').replace('day','');
    if(opt.days&&room>=34)t+='<text x="'+(xx+3)+'" y="'+(top+11)+'" font-size="'+(room<60?9.5:11)+'" font-weight="700" fill="'+ECOL[x.v.dow]+'">'+(room<60?nm.slice(0,4):nm)+(opt.moon&&room>=110?' · moon '+x.v.pct+'%':opt.moon&&room>=60?' '+x.v.pct+'%':'')+'</text>';}});
  var t0=c[0].t,t1=c[N-1].t,step=N<=240?3600:7200,tk=Math.ceil(t0/step)*step;
  for(;tk<=t1;tk+=step){var x=PL+(tk-t0)/(t1-t0)*(W-PL-PR);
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

// ── Fish Tracker ────────────────────────────────────────────────────────────────────────────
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
    var opt=function(v,label,on){return '<option value="'+h(v)+'"'+(on?' selected':'')+'>'+label+'</option>';};
    var byZone={};Object.keys(spots).forEach(function(k){var z=k.split('|')[0];(byZone[z]=byZone[z]||[]).push(k);});
    var spotSel='<select id="tmSpotSel" class="tm-in tm-sel">'+opt('','↺ Auto: best spot for the next '+span(),!S.spot)+Object.keys(byZone).sort().map(function(z){
      var ks=byZone[z].sort();if(ks.length===1)return opt(ks[0],h(spotName(ks[0])),S.spot===ks[0]);
      return '<optgroup label="'+h(z)+'">'+ks.map(function(k){return opt(k,h(k.split('|')[1]),S.spot===k);}).join('')+'</optgroup>';}).join('')+'</select>';
    var baitSel='<select id="tmBaitSel" class="tm-in tm-sel">'+opt('','↺ Auto: best bait',!S.bait)+Object.keys(baits).sort(function(a,b){return baits[b]-baits[a]||F.b[a][0].localeCompare(F.b[b][0]);}).map(function(b){
      return opt(b,h(F.b[b][0])+' '+stars(baits[b]),S.bait==b);}).join('')+'</select>';
    var rods=F.r.filter(function(r){return r[3]>=f[3];});
    var rodSel='<select id="tmRodSel" class="tm-in tm-sel">'+opt('0','↺ Auto: smallest rod that lands it',!S.rod)+rods.map(function(r){
      return opt(r[0],h(r[1].replace(' Fishing Rod',''))+' ('+r[2]+(r[4]?', legendary':'')+')',S.rod==r[0]);}).join('')+'</select>';
    var wx=S.weather||1,wxSel='<select id="tmWxSel" class="tm-in tm-sel" style="min-width:150px" title="Rain x1.1 and squalls x1.2 to the fish weight (GetWeatherModifier). Weather isn\'t forecast, so pick what you see. Indoors there is no weather.">'+
      opt('1','Weather: normal',wx===1)+opt('1.1','Weather: rain',wx===1.1)+opt('1.2','Weather: squall',wx===1.2)+'</select>';
    t+='<div class="tm-chiprow"><span class="lb">Where</span>'+spotSel+wxSel+'</div>';
    t+='<div class="tm-chiprow"><span class="lb">Bait</span>'+baitSel+'</div>';
    t+='<div class="tm-chiprow"><span class="lb">Rod</span>'+rodSel+'</div>';
    t+=chips('Gear',GEAR.map(function(g){return chip(!!S.gear[g.k],h(g.n)+' <span class="st">+'+g.b+'</span>','data-gear="'+g.k+'"','+'+g.b+' fishing skill');})
      .concat([chip(!!S.apron,"Fisherman's Apron / Smock <span class=\"st\">junk → nothing</span>",'data-apron="1"','A quarter of the junk weight becomes "nothing bites"')]));
  }
  el.innerHTML=t;
  var inp=$('tmFishIn');inp.onchange=function(){var v=this.value.trim().toLowerCase(),hit=null;ids.forEach(function(id){if(F.f[id][0].toLowerCase()===v)hit=id;});
    if(hit){S.fish=hit;S.spot='';S.bait='';save();renderFish();}};
  var ss=$('tmSpotSel');if(ss)ss.onchange=function(){S.spot=this.value;save();renderFish();};
  var bs=$('tmBaitSel');if(bs)bs.onchange=function(){S.bait=this.value;save();renderFish();};
  var ws=$('tmWxSel');if(ws)ws.onchange=function(){S.weather=+this.value||1;save();renderFish();};
  var rs=$('tmRodSel');if(rs)rs.onchange=function(){S.rod=+this.value||0;save();renderFish();};
  $('tmSkill').onchange=function(){var v=this.value===''?null:Math.max(0,Math.min(110,+this.value||0));S.skill=v;save();renderFishOut();};
  Array.prototype.forEach.call(el.querySelectorAll('.tm-c'),function(b){b.onclick=function(){var d=this.dataset;
    if(d.clear){S.fish=null;}
    else if(d.apron){S.apron=!S.apron;}
    else if(d.gear){var g=GEAR.filter(function(x){return x.k===d.gear;})[0],on=!S.gear[d.gear];if(on&&g.slot)GEAR.forEach(function(x){if(x.slot===g.slot)S.gear[x.k]=false;});S.gear[d.gear]=on;}
    save();renderFish();};});
}
function renderFish(){renderFishCtl();renderFishOut();}
var OUT_COL={mob:'#e5534b',item:'#a371f7',nothing:'#6e7681'};
function renderFishOut(){
  var el=$('tmFishOut'),sum=$('tmFishSum'),rt=$('tmFishRt');if(!el)return;
  var fid=S.fish&&F.f[S.fish]?S.fish:null;
  if(!fid){el.innerHTML='<p class="tm-dim">Pick a fish to see what a cast brings up over the next '+span()+'.</p>';sum.innerHTML='<span class="tm-dim">pick a fish</span>';rt.textContent='';return;}
  var f=F.f[fid],c=cells(),sk=(S.skill!=null?S.skill:f[1])+gearBonus(),opt={weather:S.weather||1,apron:!!S.apron};
  var rodPick=S.rod?F.r.filter(function(r){return r[0]==S.rod;})[0]:null,rod=rodPick||defaultRod(fid);
  var list=combos(fid).filter(function(x){return (!S.spot||x.key===S.spot)&&(!S.bait||x.bid==S.bait);});
  if(!list.length){el.innerHTML='<p class="tm-dim">No spot takes that bait for this fish.</p>';return;}
  var ph=c.map(function(x){return fishMoon(x.v);});
  // every spot + bait over the window; keep the one with the best average chance per cast of the target
  var runs=list.map(function(cb){var pool=[+fid].concat(cb.rivals),sr=c.map(function(x,i){return outcome(sk,pool,cb.bid,rod,cb.key,x.v,ph[i],opt);});
    return {cb:cb,sr:sr,avg:sr.reduce(function(a,o){return a+o.fish[fid];},0)/N};});
  runs.sort(function(a,b){return b.avg-a.avg;});
  var R=runs[0],sr=R.sr,ts=sr.map(function(o){return o.fish[fid];}),hi=Math.max.apply(null,ts),lo=Math.min.apply(null,ts);
  // Left on Auto, a dropdown shows the pick itself (spot, bait or rod name); it updates with the chart.
  var autoLbl=function(id,on,txt){var e=$(id);if(e&&on&&e.options.length)e.options[0].text=txt;};
  autoLbl('tmSpotSel',!S.spot,spotName(R.cb.key));
  autoLbl('tmBaitSel',!S.bait,F.b[R.cb.bid][0]);
  autoLbl('tmRodSel',!S.rod,rod?rod[1]:'No rod lands it');
  var others=R.cb.rivals.slice().sort(function(a,b){var sa=0,sb=0;sr.forEach(function(o){sa+=o.fish[a];sb+=o.fish[b];});return sb-sa;});
  var layers=[{n:'Monsters',col:OUT_COL.mob,g:function(o){return o.mob;},solid:1},{n:'Junk items',col:OUT_COL.item,g:function(o){return o.item;},solid:1},
    {n:'Nothing bites',col:OUT_COL.nothing,g:function(o){return o.nothing;},solid:1},{n:f[0],col:FISH_COL,g:function(o){return o.fish[fid];},t:1}];
  others.forEach(function(id,k){layers.push({n:F.f[id][0],col:RIVAL_COL[k%RIVAL_COL.length],g:function(o){return o.fish[id];}});});
  // best stretch: within 90% of the window's best, not over yet
  var thr=lo+(hi-lo)*0.9,now=nowS(),bi=-1,bj=-1,flat=hi<=0||(hi-lo)/hi<0.03;
  for(var i=0;i<N;i++){if(ts[i]>=thr-1e-12&&c[i].t+VH>now){bi=i;bj=i;while(bj+1<N&&ts[bj+1]>=thr-1e-12)bj++;break;}}
  var H=250,top=22,bottom=24,y=function(v){return H-bottom-(H-top-bottom)*Math.min(1,v);};
  var g=frame(c,H,top,bottom,{days:true,moon:true,axis:true});
  [0,.25,.5,.75,1].forEach(function(v){g+='<line x1="'+PL+'" x2="'+(W-PR)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="currentColor" opacity=".1"/><text x="'+(PL-6)+'" y="'+(y(v)+4)+'" font-size="11" fill="currentColor" opacity=".55" text-anchor="end">'+Math.round(v*100)+'%</text>';});
  var base=c.map(function(){return 0;});
  layers.forEach(function(L){var tp=base.map(function(b0,i){return b0+L.g(sr[i]);});
    var up=tp.map(function(v,i){return X(i)+','+y(v);}),dn=base.map(function(v,i){return X(i)+','+y(v);}).reverse();
    g+='<polygon points="'+up.concat(dn).join(' ')+'" fill="'+L.col+'" opacity="'+(L.t?0.65:L.solid?0.42:0.25)+'"/>';
    g+='<polyline points="'+up.join(' ')+'" fill="none" stroke="'+L.col+'" stroke-width="'+(L.t?2.2:1)+'"/>';base=tp;});
  if(!flat&&bi>=0)g+='<rect x="'+(X(bi)-CW/2)+'" y="'+top+'" width="'+((bj-bi+1)*CW)+'" height="'+(H-top-bottom)+'" fill="none" stroke="'+FISH_COL+'" stroke-width="2" stroke-dasharray="4 3"><title>Best stretch</title></rect>';
  g+=hover(c,H,top,bottom,function(x,i){var o=sr[i];return vlabel(x)+' · moon '+x.v.pct+'%\n'+layers.slice().reverse().map(function(L){return L.n+': '+(L.g(o)*100).toFixed(1)+'%';}).join('\n')+(o.nm>0.0005?'\n(NM within monsters: '+(o.nm*100).toFixed(2)+'%)':'');});
  var bname=F.b[R.cb.bid][0],where=spotName(R.cb.key),z=(F.z&&F.z[R.cb.key])||null;
  var kv=function(k,v){return '<span style="white-space:nowrap"><span class="tm-dim">'+k+'</span> <b>'+h(v)+'</b></span>';};
  var t='<div style="display:flex;flex-wrap:wrap;gap:4px 18px;font-size:.92rem;margin:10px 0 2px">'+kv(S.spot?'Location':'Best location',where)+kv(S.bait?'Bait':'Best bait',bname)+
    kv(S.rod?'Rod':'Smallest rod',rod?rod[1]:'none lands it')+kv('Skill',sk)+'</div>'+
    '<div class="tm-dim" style="font-size:.82rem;margin:0 0 4px">"Best" is over the next '+span()+'. Each band is a share of all casts; junk, monsters and "nothing" step when the moon changes phase.</div>';
  t+=svg(H,g);
  var mean=function(fn){return sr.reduce(function(a,o){return a+fn(o);},0)/N;};
  t+='<div class="tm-legend">'+layers.slice().reverse().map(function(L){return '<span><i style="display:inline-block;width:10px;height:10px;border-radius:2px;background:'+L.col+';opacity:'+(L.t?1:.75)+';vertical-align:-1px"></i> '+(L.t?'<b>':'')+h(L.n)+(L.t?'</b>':'')+' '+(mean(L.g)*100).toFixed(1)+'%</span>';}).join('')+'</div>';
  var pk=bi>=0?bi:ts.indexOf(hi);for(var q=bi;q>=0&&q<=bj;q++)if(ts[q]>ts[pk])pk=q;
  var o=sr[pk],share=o.fishTotal>0?o.fish[fid]/o.fishTotal:0,cpk=c[pk];
  var tide=f[4]===3?' It bites best at low tide (game hours 05 and 17).':f[4]===2?' It bites best at high tide (any game hour but 05 and 17).':f[4]===4?' It bites best at night (20:00–04:00 game time).':'';
  t+='<p class="tm-note" style="color:var(--ink-soft)">Chance a cast brings up <b>'+h(f[0])+'</b>: <b>'+(lo*100).toFixed(1)+'%</b> to <b>'+(hi*100).toFixed(1)+'%</b>. '+
    (flat?'It barely changes over the next '+span()+'. Per cast':'Best at <b>'+clock(cpk.t)+'</b> ('+DAYN[cpk.v.dow]+' '+pad(cpk.v.hour)+':00 game time'+(cpk.t>now?', in '+dur(cpk.t-now):', now')+')')+': '+
    (o.mob*100).toFixed(0)+'% monsters, '+(o.item*100).toFixed(0)+'% junk, '+(o.nothing*100).toFixed(0)+'% nothing; of the fish that bite, '+(share*100).toFixed(0)+'% are '+h(f[0])+'.'+tide+'</p>';
  var pinned=c.every(function(x,i){return hookChance(sk,fid,R.cb.bid,rod,x.v,ph[i])===20;});
  if(pinned)t+='<p class="tm-note" style="color:var(--ink-soft)"><b>Bait-proof fish.</b> Its hook chance sits at the server\'s minimum (20) whatever the bait, hour or moon, so its odds only move when the other fish at the spot change. '+(R.cb.rivals.length?'':'Here nothing else takes this bait, so the line stays flat: pick a spot with other fish to see it rise and fall.')+'</p>';
  var info=z?((z[0]?'City zone: no monsters, more junk and nothing. ':'')+(z[3]?z[3]+' regular monster'+(z[3]>1?'s':'')+' here. ':(z[0]?'':'No monsters here, so their weight goes half to "nothing". '))+
    (z[4].length?'NMs: '+z[4].map(function(m){return m[0];}).join(', ')+'. ':'')+(z[2]?'':'No junk here. ')+(z[1]?'Zone difficulty '+z[1]+' adds to "nothing". ':'')):'';
  t+='<p class="tm-note">'+h(info)+'From the server\'s fishing code: each cast first picks monster, junk, nothing or fish by weight (each with its own moon curve), then which fish by hook chance. Not modelled: monsters someone else already pulled, NM respawn timers, and the zone difficulty roll (averaged).</p>';
  el.innerHTML=t;
  sum.innerHTML='<span class="tm-it">'+h(f[0])+'</span> <span class="tm-dim">'+(flat?'about '+(hi*100).toFixed(0)+'% of casts all window':bi<0?'past its best for now':(c[bi].t<=now?'best now':'best in '+dur(c[bi].t-now))+', for '+dur((bj-bi+1)*VH-(c[bi].t<=now?now-c[bi].t:0))+' · up to '+(hi*100).toFixed(1)+'% of casts')+'</span>';
  rt.textContent='your pick · saved';
}

// ── Guild turn-ins ─────────────────────────────────────────────────────────────────────────────
var GUILDS=['Fishing','Woodworking','Smithing','Goldsmithing','Clothcraft','Leathercraft','Bonecraft','Alchemy','Cooking'];
var RANKS=['Amateur','Recruit','Initiate','Novice','Apprentice','Journeyman','Craftsman','Artisan','Adept','Veteran'];
// Which of the day's items your rank turns in (phoenix-server guild.cpp): ranks below Novice count as Novice, giving
// 7 slots (Novice = 0 ... Veteran = 6). Slot i takes the pattern's item for rank D mod (i + 4), where D is the number of
// Japan days since 2002-01-01 (set on server start, then +1 at each Japan midnight with the new pattern). The API's
// "rank" is that item rank, not the player's rank. D is taken at fetch time so it always matches the fetched pattern.
function gpItemRank(playerRank){var slot=Math.max(3,Math.min(9,+playerRank))-3,D=Math.floor((((GP&&GP.fetchedAt)||nowS())-VE)/86400);return D%(slot+4);}
function toReset(){var j=nowS()+9*3600;return 86400-(j%86400);}
function renderGuild(){
  var el=$('tmGuildBd'),sum=$('tmGuildSum'),rt=$('tmGuildRt');if(!el)return;
  rt.textContent='new list in '+dur(toReset());
  var by={};if(GP&&GP.guilds)GP.guilds.forEach(function(g){by[g.guildId]=g.ranks||[];});
  var picks=[];
  var t='<div class="tm-wrap"><table class="tm-t"><thead><tr><th>Guild</th><th>Your rank</th><th>Today\'s turn-in</th><th>Points each</th><th>Daily cap</th><th>To hit the cap</th></tr></thead><tbody>';
  GUILDS.forEach(function(gn,gi){
    var r=S.ranks[gi],mine=(r!=null&&r!=='')?(by[gi]||[]).filter(function(x){return x.rank==gpItemRank(r);}):[];
    if(mine.length)picks.push(gn+': '+mine.map(function(x){return x.itemName;}).join(' or '));
    t+='<tr><td><b>'+gn+'</b></td><td><select class="tm-in" data-rank="'+gi+'"><option value="">—</option>'+RANKS.map(function(n,k){return '<option value="'+k+'"'+(r!=null&&r!==''&&+r===k?' selected':'')+'>'+n+'</option>';}).join('')+'</select></td>';
    if(r==null||r===''){t+='<td colspan="4" class="tm-dim">Set your rank</td></tr>';return;}
    if(!GP){t+='<td colspan="4" class="tm-dim">'+(GPERR?'Today\'s list isn\'t available right now':'Loading…')+'</td></tr>';return;}
    if(!mine.length){t+='<td colspan="4" class="tm-dim">Nothing listed for this rank</td></tr>';return;}
    t+='<td>'+mine.map(function(x){return '<a class="tm-it" href="/item/'+x.itemId+'" data-item="'+x.itemId+'">'+h(x.itemName)+'</a>';}).join(' or ')+'</td>'+
      '<td>'+mine.map(function(x){return x.points.toLocaleString('en-US');}).join(' / ')+'</td><td>'+mine[0].maxPoints.toLocaleString('en-US')+'</td>'+
      '<td><b>'+mine.map(function(x){return x.points>0?Math.ceil(x.maxPoints/x.points).toLocaleString('en-US'):'—';}).join(' / ')+'</b></td></tr>';
  });
  t+='</tbody></table></div><p class="tm-note">Each guild takes your own rank\'s item, and points stop at the daily cap. "To hit the cap" is the cap divided by the points for one item, rounded up. The list changes at Japan midnight ('+clock(nowS()+toReset())+' your time) and comes live from Phoenix.</p>';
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
var MAIN_CITY=["Lower Jeuno","Upper Jeuno","Port Jeuno","Ru'Lude Gardens","Northern San d'Oria","Southern San d'Oria","Port San d'Oria",
  "Chateau d'Oraguille","Bastok Markets","Bastok Mines","Port Bastok","Metalworks","Windurst Waters","Windurst Walls","Windurst Woods","Port Windurst","Heavens Tower"];
var LCOL={Fishing:'#6fb8ff',Cooking:'#e3a75e',Alchemy:'#5eb8a0',Woodworking:'#b08a5a',Smithing:'#8d94a3',Goldsmithing:'#e0b64c',Clothcraft:'#c98fb5',Leathercraft:'#b5763f',Bonecraft:'#d8ccb0',Tenshodo:'var(--tensho,#f2f2f2)'};   // white (dark on light themes); red is kept for "closed"
function shopOpen(s,v){return v.hour>=s.open&&v.hour<s.close;}
// Open now? and the real time it next opens or closes (shops change state only on the game hour).
function shopNext(s,now){var v=vt(now),open=shopOpen(s,v),sod=((now-VE)*25)%86400,tgt=open?s.close:(v.hour<s.open?s.open:24+s.open);
  return {open:open,at:now+(tgt*3600-sod)/25};}
// The shops chart covers the next 8 real hours (200 game hours, about 8 opening cycles) instead of 24, so the gaps read.
var SHOP_N=200;
function renderShops(){var N0=N;N=SHOP_N;CW=(W-PL-PR)/(N-1);try{renderShopsIn();}finally{N=N0;CW=(W-PL-PR)/(N-1);}}
function renderShopsIn(){
  var el=$('tmShopsBd'),sum=$('tmShopsSum'),rt=$('tmShopsRt');if(!el||!GH)return;
  var labels=[];GH.shops.forEach(function(s){if(labels.indexOf(s.label)<0)labels.push(s.label);});labels.sort();
  var all=S.shopScope==='all';
  var t=chips('Where',[chip(!all,'Main cities','data-scope="main"',"Jeuno, San d'Oria, Bastok and Windurst"),chip(all,'All locations','data-scope="all"','Every guild shop, ships and outposts included')]);
  t+=chips('Show',labels.map(function(l){return chip(S.shops.indexOf(l)>=0,h(l),'data-shop="'+h(l)+'"','',LCOL[l]);}));
  var shops=GH.shops.filter(function(s){return S.shops.indexOf(s.label)>=0&&(all||s.zones.some(function(z){return MAIN_CITY.indexOf(z)>=0;}));});
  var c=cells(),now=nowS(),v=vt(now);
  if(shops.length){
    var nOpen=0;
    var dupe=function(s){return shops.filter(function(o){return o.label===s.label&&o.zones.join()===s.zones.join();}).length>1;};   // e.g. two Tenshodo counters in Lower Jeuno
    t+='<div class="tm-shopst">'+shops.map(function(s){var n=shopNext(s,now);if(n.open)nOpen++;
      return '<div class="tm-ss'+(n.open?' on':'')+'" title="'+h(s.npcs.join(' / ')+' · open '+pad(s.open)+':00–'+pad(s.close)+':00 game time')+'"><i style="background:'+(LCOL[s.label]||'#74d3a0')+'"></i><b>'+h(s.label)+'</b><span class="tm-dim">'+h(s.zones.join(', ')+(dupe(s)?' · '+s.npcs[0]:''))+'</span>'+
        '<span class="tm-badge">'+(n.open?'OPEN':'CLOSED')+'</span><span class="tm-when">'+(n.open?'closes ':'opens ')+clock(n.at)+' · '+dur(n.at-now)+'</span></div>';}).join('')+'</div>';
    var row=34,top=16,bottom=24,H=top+16+shops.length*row+bottom,g=frame(c,H,top,bottom,{days:true,axis:true});
    shops.forEach(function(s,ri){var y0=top+16+ri*row+16;
      g+='<text x="'+(PL+2)+'" y="'+(y0-4)+'" font-size="10.5" fill="currentColor" opacity=".8" paint-order="stroke" stroke="var(--surface)" stroke-width="3">'+h(s.label+' · '+s.zones.join(', ')+' · '+s.npcs.join(' / ')+' · '+pad(s.open)+':00–'+pad(s.close)+':00')+'</text>';
      g+='<rect x="'+PL+'" y="'+y0+'" width="'+(W-PL-PR)+'" height="12" rx="3" fill="var(--loss)" opacity=".5"><title>Closed</title></rect>';
      for(var i=0;i<N;i++){if(!shopOpen(s,c[i].v))continue;var j=i;while(j+1<N&&shopOpen(s,c[j+1].v))j++;
        g+='<rect x="'+(X(i)-CW/2)+'" y="'+y0+'" width="'+((j-i+1)*CW)+'" height="12" rx="3" fill="'+(LCOL[s.label]||'#74d3a0')+'" opacity=".85"><title>'+h(s.label+' ('+s.zones.join(', ')+') open '+clock(c[i].t)+' – '+clock(c[j].t+VH))+'</title></rect>';i=j;}
      var hd=DAYS.indexOf(s.holiday);
      if(hd>=0)for(var k=0;k<N;k++){if(c[k].v.dow!==hd)continue;var m=k;while(m+1<N&&c[m+1].v.dow===hd)m++;
        g+='<rect x="'+(X(k)-CW/2)+'" y="'+(y0+12)+'" width="'+((m-k+1)*CW)+'" height="3" fill="#e0b64c"><title>'+h(s.holiday)+' is this shop\'s guild holiday. It only closes if the server has holidays on (unknown for Phoenix).</title></rect>';k=m;}
    });
    t+=svg(H,g);
    rt.textContent=nOpen+' open · '+(shops.length-nOpen)+' closed';
  }else{t+='<p class="tm-dim">'+(S.shops.length&&!all?'None of those guilds has a shop in the main cities. Switch to All locations to see the rest.':'Click a guild above to show it.')+'</p>';rt.textContent='';}
  var sw=shops.slice(0,4).map(function(s){return LCOL[s.label]||'#74d3a0';});if(sw.length===1)sw.push(sw[0]);
  t+='<div class="tm-legend"><span><i class="sw" style="background:linear-gradient(90deg,'+(sw.length?sw.join(','):'#6fb8ff,#e3a75e')+')"></i>Open</span><span><i class="sw cl"></i>Closed</span>'+
    '<span title="Guild holiday: the shop only closes that day if the server has guild holidays on. That is off by default, and Phoenix has not said."><i class="sw hol"></i>Guild holiday?</span><span><i class="sw now"></i>Now</span></div>';
  el.innerHTML=t;
  sum.innerHTML='<span class="tm-dim">click a guild to show or hide it</span>';
  Array.prototype.forEach.call(el.querySelectorAll('.tm-c[data-scope]'),function(b){b.onclick=function(){S.shopScope=this.dataset.scope;save();renderShops();};});
  Array.prototype.forEach.call(el.querySelectorAll('.tm-c[data-shop]'),function(b){b.onclick=function(){var l=this.dataset.shop,i=S.shops.indexOf(l);if(i<0)S.shops.push(l);else S.shops.splice(i,1);save();renderShops();};});
}

// ── Garden pots ────────────────────────────────────────────────────────────────────────────────
// Garden pots, the same rules as PowerTool's garden timers (phoenix-server src/map/utils/gardenutils.cpp):
//  * 1 Vana'diel day = 3456 s. Stage lengths are in Vana'diel days (GetStageDuration): [stage, unfed, fed].
//  * A plant only grows when you enter your Mog House, one stage per entry, once that stage's time is up;
//    the next stage starts at that entry.
//  * Examine every stage. A stage not examined wilts when it advances if its unfed length is over 36 days
//    (or length + days late is over 36), and anything over 180 days late wilts.
//  * Crystal windows (FC/SC): feeding ends the window at once and the next stage uses its fed length.
var GVD=3456;
var GSTAGE={I:'Seeded',FS:'First sprouts',FS2:'First sprouts',FC:'Crystal window',SS:'Second sprouts',SS2:'Second sprouts',SC:'Crystal window',SS3:'Second sprouts',T:'Third sprouts',M:'Mature'};
var GSEEDS={
  'Tree Saplings':  [['I',48],['FS',62],['FS2',74],['FC',80],['SS',22,60],['SS2',80],['SC',86],['SS3',26,64],['T',108],['M',187]],
  'Tree Cuttings':  [['I',30],['FS',40],['FS2',74],['FC',72],['SS',8,48],['SS2',52],['SC',72],['SS3',8,54],['T',60],['M',187]],
  'Cactus Stems':   [['I',26],['FS',42],['FS2',74],['FC',72],['SS',4,40],['SS2',48],['SC',72],['SS3',4,52],['T',72],['M',187]],
  'Fruit Seeds':    [['I',8],['FS',10],['FS2',12],['FC',50],['SS',4,18],['SS2',14],['SC',52],['SS3',4,16],['T',20],['M',187]],
  'Wildgrass Seeds':[['I',12],['FS',18],['SS2',28],['SC',62],['SS3',4,36],['T',46],['M',187]],
  'Herb Seeds':     [['I',9],['FS',4],['SS2',12],['SC',50],['SS3',4,24],['T',30],['M',187]],
  'Grain Seeds':    [['I',1],['FS',2],['SS2',6],['SC',62],['SS3',4,24],['T',36],['M',187]],
  'Vegetable Seeds':[['I',18],['FS',4],['SS2',2],['SC',56],['SS3',1,16],['T',30],['M',187]]};
var SEEDS=Object.keys(GSEEDS).sort();
var CRYST=['Fire','Ice','Wind','Earth','Lightning','Water','Light','Dark'];
function gSt(t){return GSEEDS[t.seed][t.i];}
function gLen(t){var x=gSt(t);return t.fed&&x[2]!=null?x[2]:x[1];}
function gDue(t){return t.start+gLen(t)*GVD;}
function gCry(t){var k=gSt(t)[0];return k==='FC'||k==='SC';}
function gEnter(t,now){   // one Mog House entry, like UpdateGardening
  if(t.wilted||now<gDue(t))return '';
  var x=gSt(t),late=Math.floor(Math.max(0,now-gDue(t))/GVD);
  if((!t.ex&&(x[1]>36||x[1]+late>36))||late>180){t.wilted=now;return 'wilted';}
  if(x[0]!=='M'){t.i++;t.fed=false;}t.start=now;t.ex=false;return 'advanced';
}
function gEta(t){   // harvest, if every stage is entered on time and crystals are fed at once
  var st=GSEEDS[t.seed],at=gDue(t);if(st[t.i][0]==='M')return t.start;
  for(var j=t.i+1;j<st.length;j++){var k=st[j][0];if(k==='M')return at;if(k==='FC'||k==='SC')continue;
    var fedNext=st[j-1][0]==='FC'||st[j-1][0]==='SC';at+=(fedNext&&st[j][2]!=null?st[j][2]:st[j][1])*GVD;}
  return at;
}
function gStamp(t){t.due=gDue(t);t.stage=GSTAGE[gSt(t)[0]];t.mature=gSt(t)[0]==='M';t.crystal=gCry(t);}   // read by the Gardening Lookup chip
function gWhen(sec){return new Date(sec*1000).toLocaleString([],{weekday:'short',hour:'numeric',minute:'2-digit'});}
function renderGarden(){
  var el=$('tmGardenBd'),sum=$('tmGardenSum'),rt=$('tmGardenRt');if(!el)return;
  var now=nowS();S.gardens=(S.gardens||[]).filter(function(t){return GSEEDS[t.seed];});
  var t='';
  S.gardens.forEach(function(g){
    var x=gSt(g),due=gDue(g),line,sub,acts='';
    if(g.wilted){line='<b style="color:var(--loss)">Wilted</b> by the rules';sub='A stage ran out without being examined. Check in game; start over if it\'s gone.';}
    else if(x[0]==='M'){line='<b style="color:#74d3a0">Ready to harvest</b>';sub='Harvest it, or keep examining it: a mature plant wilts after 187 game days (about 7½ real days).';}
    else if(now>=due){line='<b style="color:var(--gil)">Check your plants now</b>';sub='The '+GSTAGE[x[0]].toLowerCase()+' stage is done: go into your Mog House and examine the pots.';}
    else if(gCry(g)){line='<b style="color:#c9a0ff">Feed a crystal now</b>, or wait it out';sub='The crystal window closes in '+dur(due-now)+' ('+gWhen(due)+').';}
    else{line='Check your plants in <b>'+dur(due-now)+'</b>';sub=gWhen(due)+' · '+GSTAGE[x[0]]+(g.fed?' (fed)':'')+(!g.ex&&x[1]>36?' · <b style="color:var(--loss)">examine before it ends or it wilts</b>':'');}
    if(!g.wilted){
      acts='<button type="button" class="tm-c" data-gchk="'+g.id+'" title="You went into your Mog House and examined the pots">✓ I checked them</button>';
      if(gCry(g)&&now<due)acts+='<select class="tm-in" data-gfeed="'+g.id+'" style="height:28px"><option value="">Fed a crystal…</option>'+CRYST.map(function(c){return '<option>'+c+'</option>';}).join('')+'</select>';
      if(x[0]==='M')acts+='<button type="button" class="tm-c" data-gdel="'+g.id+'">🧺 Harvested</button>';
    }
    acts+='<button type="button" class="tm-x" data-gdel="'+g.id+'" title="Remove this timer">✕</button>';
    var eta=!g.wilted&&x[0]!=='M'?gEta(g):null;
    t+='<div class="tm-pot"><div class="tm-pothd"><b>'+h(g.seed)+'</b><span class="tm-dim">stage '+(g.i+1)+' of '+GSEEDS[g.seed].length+(eta?' · harvest about '+gWhen(eta):'')+'</span></div>'+
      '<div class="tm-potline">'+line+'</div><div class="tm-dim" style="font-size:.82rem">'+sub+'</div><div class="tm-potacts">'+acts+'</div></div>';
  });
  if(!S.gardens.length)t+='<p class="tm-dim" style="margin:4px 0">No pots planted yet.</p>';
  t+='<div class="tm-potadd"><input id="tmPotSeed" class="tm-in" list="tmSeedList" placeholder="Seed: start typing…" autocomplete="off"><datalist id="tmSeedList">'+
    SEEDS.map(function(x){return '<option value="'+x+'">';}).join('')+'</datalist><button type="button" class="tm-c on" style="--c:#74d3a0" id="tmPotAdd">🌱 Planted now</button></div>';
  t+='<p class="tm-note">Pick the seed and press Planted now: it tells you when to go back in. Press "I checked them" each time you examine the pots, and pick the crystal when you feed one. Same rules as the server: a plant only grows when you enter your Mog House, one stage at a time.</p>';
  el.innerHTML=t;
  var live=S.gardens.filter(function(g){return !g.wilted;}).sort(function(a,b){return gDue(a)-gDue(b);}),n=live[0];
  if(sum)sum.innerHTML='<span class="tm-dim">'+(S.gardens.length?S.gardens.length+' planted':'pick a seed and start a timer')+'</span>';
  if(rt)rt.textContent=n?(gSt(n)[0]==='M'?n.seed+' ready to harvest':now>=gDue(n)?'check your plants now':'check plants in '+dur(gDue(n)-now)):'';
  $('tmPotAdd').onclick=function(){
    var v=$('tmPotSeed').value.trim().toLowerCase(),seed=null;SEEDS.forEach(function(x){if(x.toLowerCase()===v||x.toLowerCase().replace(' seeds','')===v)seed=x;});
    if(!seed){$('tmPotSeed').focus();$('tmPotSeed').style.borderColor='var(--loss)';return;}
    var g={id:Date.now(),seed:seed,i:0,start:nowS(),ex:false,fed:false,planted:nowS()};gStamp(g);S.gardens.push(g);save();renderGarden();};
  var find=function(id){return S.gardens.filter(function(g){return g.id==id;})[0];};
  Array.prototype.forEach.call(el.querySelectorAll('[data-gchk]'),function(b){b.onclick=function(){var g=find(this.dataset.gchk),now2=nowS();if(!g)return;gEnter(g,now2);if(!g.wilted)g.ex=true;gStamp(g);save();renderGarden();};});
  Array.prototype.forEach.call(el.querySelectorAll('[data-gfeed]'),function(sel){sel.onchange=function(){var g=find(this.dataset.gfeed),now2=nowS();if(!g||!this.value)return;gEnter(g,now2);
    if(gCry(g)){g.i++;g.fed=true;g.start=now2;g.ex=true;}gStamp(g);save();renderGarden();};});
  Array.prototype.forEach.call(el.querySelectorAll('[data-gdel]'),function(b){b.onclick=function(){var id=this.dataset.gdel;S.gardens=S.gardens.filter(function(g){return g.id!=id;});save();renderGarden();};});
}

// ── Day planner ────────────────────────────────────────────────────────────────────────────────
// Your own day as time blocks on your local clock, saved with your other picks. "Ping me" sends a browser notification
// at the start of each block while this page is open. The bar marks the guild turn-in reset (Japan midnight).
var PK={relist:['Relist','#74d3a0'],craft:['Craft','#e3a75e'],fish:['Fish','#7fd2ff'],dig:['Dig','#a371f7'],guild:['Guild','#fdd835'],
  xp:['EXP','#f47174'],sleep:['Sleep','#5b6b82'],other:['Other','#c9b8f5']};
var PEX=[['07:00',10,'Check guild turn-ins, buy from the AH','guild','Both'],['07:10',30,'Chocobo digging, sort items','dig',''],
  ['07:40',60,'Relist + craft','relist','Main'],['08:40',15,'Guild point turn-ins','guild',''],['08:55',5,'Fishing buff (Windurst)','fish',''],
  ['09:00',180,'Fish in Nashmau','fish',''],['12:00',60,'Relist + craft, check the garden','relist','Main + Alt'],
  ['15:00',60,'Relist + craft before EXP','relist','Main'],['16:00',360,'EXP','xp',''],['22:00',60,'Relist + craft after EXP','relist','Main + Alt'],
  ['00:00',420,'Sleep','sleep','']];
function planS(){var p=S.plan;if(!p||!p.blocks)p=S.plan={blocks:[],dayStart:420,ping:false};return p;}
function pmin(s){var m=/^(\d{1,2}):(\d{2})/.exec(s||'');return m&&+m[1]<24&&+m[2]<60?(+m[1])*60+(+m[2]):null;}
function phm(m){m=((Math.round(m)%1440)+1440)%1440;return pad(Math.floor(m/60))+':'+pad(m%60);}
function pclk(m){m=((Math.round(m)%1440)+1440)%1440;var hh=Math.floor(m/60);return (hh%12||12)+':'+pad(m%60)+(hh<12?'a':'p');}
function pdur(m){m=Math.round(m);var hh=Math.floor(m/60),mm=m%60;return hh?(hh+'h'+(mm?' '+mm+'m':'')):mm+'m';}
function prel(m){return ((m-planS().dayStart)%1440+1440)%1440;}
function pnow(){var d=new Date();return d.getHours()*60+d.getMinutes()+d.getSeconds()/60;}
function plist(){return planS().blocks.filter(function(b){return pmin(b.start)!=null&&b.min>0;})
  .sort(function(a,b){return prel(pmin(a.start))-prel(pmin(b.start));});}
function pstate(){
  var L=plist(),n=prel(pnow()),cur=null,next=null,wait=0;
  L.forEach(function(b){var s=prel(pmin(b.start));if(s<=n&&n<s+b.min)cur=b;if(next==null&&s>n){next=b;wait=s-n;}});
  if(!next&&L.length){next=L[0];wait=prel(pmin(L[0].start))+1440-n;}
  return {L:L,n:n,cur:cur,next:next,wait:wait};
}
function planFromHash(){
  if(location.hash.indexOf('#plan=')!==0)return;
  try{var p=JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(6).replace(/-/g,'+').replace(/_/g,'/')))));
    if(p&&p.blocks&&(!planS().blocks.length||confirm('Replace your day plan with the one in this link?'))){S.plan={blocks:p.blocks,dayStart:p.dayStart!=null?p.dayStart:420,ping:!!planS().ping};S.open.plan=true;save();}
  }catch(e){}
  try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}
}
function planPing(st){
  var p=planS();if(!p.ping||typeof Notification==='undefined'||Notification.permission!=='granted')return;
  var d=new Date(),day=d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
  st.L.forEach(function(b){var s=prel(pmin(b.start)),k=day+'|'+b.id;
    if(st.n>=s&&st.n-s<1.5&&p.lastPing!==k){p.lastPing=k;save();try{new Notification(pclk(pmin(b.start))+' · '+(b.label||PK[b.kind][0]),{body:pdur(b.min)+(b.who?' · '+b.who:''),tag:'ffxic-plan'});}catch(e){}}});
}
function renderPlan(){
  var el=$('tmPlanBd'),sum=$('tmPlanSum'),rt=$('tmPlanRt');if(!el)return;
  var p=planS(),st=pstate(),L=st.L,ds=p.dayStart;
  planPing(st);
  if(sum)sum.innerHTML=!L.length?'<span class="tm-dim">add the blocks of your day, or load the example</span>':
    (st.cur?'<span class="tm-dim">Now</span> <b>'+h(st.cur.label||PK[st.cur.kind][0])+'</b> <span class="tm-dim">until '+pclk(pmin(st.cur.start)+st.cur.min)+' ·</span> ':'<span class="tm-dim">Free now ·</span> ')+
    (st.next?'<span class="tm-dim">Next</span> <b>'+h(st.next.label||PK[st.next.kind][0])+'</b> <span class="tm-dim">at '+pclk(pmin(st.next.start))+'</span>':'');
  if(rt)rt.textContent=st.next?'next in '+dur(st.wait*60):'';
  // the 24-hour bar, from your day start
  var t='<div class="tm-plan-bar">';
  L.forEach(function(b){var s=prel(pmin(b.start)),w=Math.min(b.min,1440-s),k=PK[b.kind]||PK.other;
    t+='<div class="tm-plan-blk'+(b===st.cur?' cur':'')+'" style="--c:'+k[1]+';left:'+(s/14.4)+'%;width:'+(w/14.4)+'%" title="'+h(pclk(pmin(b.start))+'–'+pclk(pmin(b.start)+b.min)+' '+(b.label||k[0])+(b.who?' ('+b.who+')':''))+'">'+h(b.label||k[0])+'</div>';});
  var rs=new Date((nowS()+toReset())*1000),rm=prel(rs.getHours()*60+rs.getMinutes());
  t+='<div class="tm-plan-rst" style="left:'+(rm/14.4)+'%" title="Guild turn-in reset (Japan midnight), '+pclk(rs.getHours()*60+rs.getMinutes())+' your time"></div>';
  t+='<div class="tm-plan-now" style="left:'+(st.n/14.4)+'%" title="Now"></div></div><div class="tm-plan-ticks">';
  for(var i=0;i<=8;i++)t+='<span'+(i%2?' class="od"':'')+' style="left:'+(i*12.5)+'%">'+pclk(ds+i*180)+'</span>';
  t+='</div>';
  // totals
  var tot={},used=0;L.forEach(function(b){tot[b.kind]=(tot[b.kind]||0)+b.min;used+=b.min;});
  t+='<div class="tm-plan-tot">'+Object.keys(PK).filter(function(k){return tot[k];}).map(function(k){return '<span class="tm-plan-sw" style="--c:'+PK[k][1]+'"></span>'+PK[k][0]+' '+pdur(tot[k]);}).join(' &nbsp; ')+
    (L.length?' &nbsp; <span class="tm-dim">free '+pdur(Math.max(0,1440-used))+'</span>':'')+'</div>';
  // the editable list
  t+='<div class="tm-wrap"><table class="tm-t tm-plan-t"><thead><tr><th>Start</th><th>Length (min)</th><th>Ends</th><th>What</th><th>Kind</th><th>Who</th><th></th></tr></thead><tbody>';
  var prevEnd=null,prevLb='';
  L.forEach(function(b){var s=prel(pmin(b.start)),ov=prevEnd!=null&&s<prevEnd;
    t+='<tr'+(ov?' class="ov" title="Overlaps '+h(prevLb)+'"':'')+' data-pid="'+b.id+'"><td><input class="tm-in" type="time" step="300" data-pf="start" value="'+phm(pmin(b.start))+'"></td>'+
      '<td><input class="tm-in" type="number" min="5" max="1440" step="5" style="width:80px" data-pf="min" value="'+b.min+'"></td>'+
      '<td class="tm-dim">'+pclk(pmin(b.start)+b.min)+(ov?' ⚠':'')+'</td>'+
      '<td><input class="tm-in" style="min-width:220px;width:100%" data-pf="label" value="'+h(b.label)+'" placeholder="'+h(PK[b.kind][0])+'"></td>'+
      '<td><select class="tm-in" data-pf="kind">'+Object.keys(PK).map(function(k){return '<option value="'+k+'"'+(k===b.kind?' selected':'')+'>'+PK[k][0]+'</option>';}).join('')+'</select></td>'+
      '<td><input class="tm-in" style="width:110px" data-pf="who" value="'+h(b.who||'')+'" placeholder="—"></td>'+
      '<td><button type="button" class="tm-x" data-pdel="'+b.id+'" title="Remove">✕</button></td></tr>';
    prevEnd=Math.max(prevEnd||0,s+b.min);prevLb=b.label||PK[b.kind][0];});
  if(!L.length)t+='<tr><td colspan="7" class="tm-dim">No blocks yet.</td></tr>';
  t+='</tbody></table></div><div class="tm-plan-ctl"><button type="button" class="tm-c" id="tmPlanAdd">+ Add block</button>'+
    '<label class="tm-dim">Day starts <input class="tm-in" type="time" step="300" id="tmPlanDs" value="'+phm(ds)+'"></label>'+
    '<label><input type="checkbox" id="tmPlanPing"'+(p.ping?' checked':'')+'> Ping me at each block</label>'+
    '<button type="button" class="tm-c" id="tmPlanEx">Load example day</button><button type="button" class="tm-c" id="tmPlanLink">Copy plan link</button>'+
    '<button type="button" class="tm-c" id="tmPlanClr">Clear</button><span class="tm-dim" id="tmPlanMsg"></span></div>'+
    '<p class="tm-note">Times are your own clock. Pings only fire while this page is open in a tab. "Copy plan link" puts your plan in a link you can open on another device. '+
    'The yellow tick on the bar is the guild turn-in reset (Japan midnight, '+pclk(rs.getHours()*60+rs.getMinutes())+' your time). AH relists: listings stay up for days, so a relist hour is for re-posting what sold.</p>';
  var fo=document.activeElement&&el.contains(document.activeElement)?document.activeElement:null;
  if(fo&&fo.tagName!=='BUTTON')return;   // don't redraw under someone typing
  el.innerHTML=t;
  var byId=function(id){return p.blocks.filter(function(b){return b.id==id;})[0];};
  Array.prototype.forEach.call(el.querySelectorAll('[data-pf]'),function(inp){inp.onchange=function(){
    var b=byId(this.closest('tr').dataset.pid),f=this.dataset.pf;if(!b)return;
    if(f==='start'){if(pmin(this.value)==null)return;b.start=this.value.slice(0,5);}
    else if(f==='min'){var v=Math.round(+this.value);if(!(v>0))return;b.min=Math.min(1440,v);}
    else b[f]=this.value.slice(0,80);
    save();this.blur();renderPlan();};});
  Array.prototype.forEach.call(el.querySelectorAll('[data-pdel]'),function(x){x.onclick=function(){var id=this.dataset.pdel;p.blocks=p.blocks.filter(function(b){return b.id!=id;});save();renderPlan();};});
  $('tmPlanAdd').onclick=function(){var last=L[L.length-1],s=last?pmin(last.start)+last.min:pmin('12:00');
    p.blocks.push({id:Date.now(),start:phm(s),min:60,label:'',kind:'craft',who:''});save();renderPlan();};
  $('tmPlanDs').onchange=function(){var m=pmin(this.value);if(m!=null){p.dayStart=m;save();}this.blur();renderPlan();};
  $('tmPlanPing').onchange=function(){var on=this.checked;this.blur();
    if(on&&typeof Notification!=='undefined'&&Notification.permission!=='granted')Notification.requestPermission().then(function(r){p.ping=r==='granted';save();renderPlan();
      if(r!=='granted')$('tmPlanMsg').textContent='Notifications are blocked for this site in your browser settings.';});
    else{p.ping=on&&typeof Notification!=='undefined';save();renderPlan();}};
  $('tmPlanEx').onclick=function(){if(p.blocks.length&&!confirm('Replace your blocks with the example day?'))return;
    var id=Date.now();p.blocks=PEX.map(function(x,i){return {id:id+i,start:x[0],min:x[1],label:x[2],kind:x[3],who:x[4]};});p.dayStart=420;save();renderPlan();};
  $('tmPlanLink').onclick=function(){var s=btoa(unescape(encodeURIComponent(JSON.stringify({blocks:p.blocks,dayStart:p.dayStart})))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    var u=location.origin+location.pathname+'#plan='+s,m=$('tmPlanMsg');
    if(navigator.clipboard)navigator.clipboard.writeText(u).then(function(){m.textContent='Link copied.';},function(){m.textContent=u;});else m.textContent=u;};
  $('tmPlanClr').onclick=function(){if(!p.blocks.length||!confirm('Remove every block?'))return;p.blocks=[];save();renderPlan();};
}

// ── Bars ───────────────────────────────────────────────────────────────────────────────────────
function bars(){
  if(location.hash==='#garden'){S.open.garden=true;setTimeout(function(){var g=$('garden');if(g)g.scrollIntoView({block:'start'});},50);}
  Array.prototype.forEach.call(document.querySelectorAll('.tm-row'),function(row){
    var k=row.dataset.k,hd=row.querySelector('.hd');
    function set(){row.classList.toggle('open',!!S.open[k]);hd.setAttribute('aria-expanded',S.open[k]?'true':'false');hd.querySelector('.ar').textContent=S.open[k]?'▾':'▸';}
    hd.onclick=function(){S.open[k]=!S.open[k];save();set();};set();
  });
}
function refresh(){renderPlan();renderFishOut();renderGuild();renderDig();renderShops();renderGarden();}
window.TM_SUMMARY=function(){return S;};

planFromHash();
bars();
renderPlan();renderGuild();renderDig();renderGarden();
// The home page shows only the guild shop chart, so each part loads only what its section needs.
var getJ=function(u){return fetch(u).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;});};
Promise.all([$('tmFishCtl')?getJ('/data/timers-fish.json'):null,$('tmShopsBd')?getJ('/data/guild-hours.json'):null]).then(function(a){
  F=a[0];GH=a[1];
  if(F)renderFish();else if($('tmFishOut'))$('tmFishOut').innerHTML='<p class="tm-dim">Fishing data didn\'t load. Try reloading the page.</p>';
  renderShops();
});
if($('tmGuildBd'))fetch('/api/guild-patterns').then(function(r){return r.ok?r.json():Promise.reject(r.status);}).then(function(d){if(d&&d.guilds)GP=d;else GPERR=1;renderGuild();})
  .catch(function(){GPERR=1;renderGuild();});
setInterval(function(){if(F)refresh();else{renderPlan();renderGuild();renderDig();renderShops();renderGarden();}},20000);
})();
