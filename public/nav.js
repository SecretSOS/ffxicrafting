/* nav.js — site chrome: SVG icons, top-bar, guild-bar, sidebar, footer, clock.
   Loaded synchronously in <head>. Call initChrome() after placeholder elements exist. */

/* Vercel Web Analytics on every page (restored 2026-12-02). bundle_assets.py strips the old per-page
   <script src="/_vercel/insights/script.js"> tag, so it is loaded from here instead. Only runs on the live
   site: the script path exists only on Vercel. */
(function(){try{if(!/(^|\.)ffxicrafting\.com$/.test(location.hostname))return;if(document.querySelector('script[src*="/_vercel/insights/"]'))return;window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments);};var s=document.createElement('script');s.defer=true;s.src='/_vercel/insights/script.js';(document.head||document.documentElement).appendChild(s);}catch(e){}})();

(function(){try{var t=localStorage.getItem('phoenix-theme');if(t==='harvest'){t='dark';localStorage.setItem('phoenix-theme',t)}if(t)document.documentElement.setAttribute('data-theme',t)}catch(e){}})();

var _SVG='<svg style="display:none" aria-hidden="true">'
+' <symbol id="i-wood" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 17l7-7 3 3-7 7z"/><path d="M11 10l3-3 3 3-3 3z"/><path d="M14 7l2-3 4 4-3 2"/></symbol>'
+' <symbol id="i-smith" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 20h10"/><path d="M6 20V9"/><path d="M4 9h11l5-4v6l-5-2z"/></symbol>'
+' <symbol id="i-gold" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3l4 5-4 13-4-13z"/><path d="M8 8h8"/></symbol>'
+' <symbol id="i-cloth" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 4c4 3 10 3 14 0"/><path d="M5 4v16c4-3 10-3 14 0V4"/><path d="M9 8c2 2 4 4 6 8"/></symbol>'
+' <symbol id="i-leather" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 4c6-1 12 1 13 6-1 6-7 10-13 10-2-5-2-11 0-16z"/><path d="M9 9c3 1 5 3 6 6"/></symbol>'
+' <symbol id="i-bone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 15l10-6"/><circle cx="5" cy="17" r="2.2"/><circle cx="7.5" cy="19" r="2"/><circle cx="19" cy="7" r="2.2"/><circle cx="16.5" cy="5" r="2"/></symbol>'
+' <symbol id="i-alchemy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M10 3h4"/><path d="M11 3v6l-5 8a3 3 0 002 5h8a3 3 0 002-5l-5-8V3"/><path d="M8 15h8"/></symbol>'
+' <symbol id="i-cook" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 13h16a8 8 0 01-16 0z"/><path d="M12 5v3"/><path d="M8 21h8"/></symbol>'
+' <symbol id="i-fish" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2v14a4 4 0 01-8 0"/><path d="M9 2h6"/></symbol>'
+' <symbol id="i-gil" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7" fill="currentColor" opacity=".9"/><circle cx="8" cy="8" r="4.6" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="1"/></symbol>'
+' <symbol id="i-calc" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18"/><path d="M9 3v18"/><path d="M13 13l4 4m0-4l-4 4"/></symbol>'
+' <symbol id="i-profit" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 20V10l4-6h8l4 6v10"/><path d="M4 20h16"/><circle cx="12" cy="14" r="3"/></symbol>'
+' <symbol id="i-shop" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 01-8 0"/></symbol>'
+' <symbol id="i-bcnm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></symbol>'
+' <symbol id="i-desynth" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2v8"/><path d="M8 6l4 4 4-4"/><path d="M5 12h14"/><path d="M8 18l4-4 4 4"/><path d="M12 14v8"/></symbol>'
+' <symbol id="i-gp" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2l3 7h7l-5.5 4 2 7L12 16l-6.5 4 2-7L2 9h7z"/></symbol>'
+' <symbol id="i-tree" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="8" y="2" width="8" height="5" rx="1"/><rect x="2" y="17" width="7" height="5" rx="1"/><rect x="15" y="17" width="7" height="5" rx="1"/><path d="M12 7v5m0 0l-6.5 5m6.5-5l6.5 5"/></symbol>'
+' <symbol id="i-garden" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 22V12"/><path d="M12 12c-3-4-7-3-8 0s2 5 8 0"/><path d="M12 12c3-4 7-3 8 0s-2 5-8 0"/><path d="M7 22h10"/></symbol>'
+' <symbol id="i-regional" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 21V8l9-6 9 6v13"/><path d="M9 21v-6h6v6"/><path d="M3 8h18"/></symbol>'
+' <symbol id="i-guide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 19V5a2 2 0 012-2h12a2 2 0 012 2v14"/><path d="M4 19a2 2 0 012-2h14v2a1 1 0 01-1 1H6a2 2 0 01-2-2z"/><path d="M8 7h8M8 11h5"/></symbol>'
+' <symbol id="i-conquest" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 21V4"/><path d="M4 4h13l-2.5 4L17 12H4"/><path d="M14 21l3-3 3 3"/><path d="M17 18v-4"/></symbol>'
+' <symbol id="i-flag" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 3v18"/><path d="M5 3h12l-3 4 3 4H5"/></symbol>'
+' <symbol id="i-updates" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="5" cy="6" r="1.5" fill="currentColor"/><circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="5" cy="18" r="1.5" fill="currentColor"/></symbol>'
+'</svg>';

var _LSB='c2826b6a0b9a2c9bd374a7344181a7e53f680b1c';

var _VE=1009810800,
_VDN=["Firesday","Earthsday","Watersday","Windsday","Iceday","Lightningsday","Lightsday","Darksday"],
_VA=["Fire","Earth","Water","Wind","Ice","Lightning","Light","Dark"],
_VC=["var(--fire)","var(--earth)","var(--water)","var(--wind)","var(--ice)","var(--lightning)","var(--light)","var(--dark)"],
_GD={wood:[6,21,0],smith:[8,23,2],gold:[8,23,4],cloth:[6,21,0],leather:[3,18,4],bone:[8,23,3],alchemy:[8,23,4],cook:[5,20,7],fish:[3,18,5]},
_MN=["New Moon","Waxing Crescent","First Quarter","Waxing Gibbous","Full Moon","Waning Gibbous","Last Quarter","Waning Crescent"];

function _pad(n){return n<10?"0"+n:""+n}

function _moonMD(vd){return (vd+38)%84}
// Moon % and phase name exactly as the server works them out
// (vana_time.h moon::get_phase/get_direction, fishingutils GetMoonPhase).
function _moonAt(vd){
 var md=_moonMD(vd),dir=(md===42||md===0)?0:(md<42?1:2),
 pct=md>=42?Math.round(100*(md-42)/42):Math.round(100*(1-md/42)),pi;
 if(pct<=5||(pct<=10&&dir===1))pi=0;
 else if(pct>=7&&pct<=38&&dir===2)pi=1;
 else if(pct>=40&&pct<=55&&dir===2)pi=2;
 else if(pct>=57&&pct<=88&&dir===2)pi=3;
 else if(pct>=95||(pct>=90&&dir===2))pi=4;
 else if(pct>=62&&pct<=93&&dir===1)pi=5;
 else if(pct>=45&&pct<=60&&dir===1)pi=6;
 else pi=dir===1&&pct>=11?7:0; // the server has a one-day gap at 43% waning; the sky shows a crescent
 return{pct:pct,wax:md>=42,phase:_MN[pi],pi:pi};
}
function _moonInfo(vd){var m=_moonAt(vd);return{pct:m.pct,wax:m.wax,phase:m.phase,pos:_moonMD(vd)};}

function _moonSvg(pct,wax){
 var r=11,cx=12,cy=12;
 var lit='#e8e0c8',shade='#2a2a2e',edge='#555';
 var f=pct/100;
 var dx=Math.round(r*(1-2*f));
 if(!wax)dx=-dx;
 var sweep=f>0.5?1:0;
 if(!wax)sweep=f>0.5?0:1;
 return '<svg viewBox="0 0 24 24" class="moon-orb">'
  +'<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+shade+'" stroke="'+edge+'" stroke-width=".5"/>'
  +'<path d="M'+cx+' '+(cy-r)+' A'+r+' '+r+' 0 0 '+(wax?1:0)+' '+cx+' '+(cy+r)
  +' A'+Math.abs(dx)+' '+r+' 0 0 '+sweep+' '+cx+' '+(cy-r)+'Z" fill="'+lit+'"/>'
  +'</svg>';
}

// Real-time durations, shortest readable form
function _dur(sec){
 sec=Math.max(0,Math.floor(sec));
 var d=Math.floor(sec/86400),h=Math.floor(sec%86400/3600),m=Math.floor(sec%3600/60),s=sec%60;
 if(d)return d+'d '+h+'h';
 if(h)return h+'h '+_pad(m)+'m';
 return m+'m '+_pad(s)+'s';
}
function _ord(n){var v=n%100;return n+((v>10&&v<14)?'th':(['th','st','nd','rd'][n%10]||'th'));}
var _VDS=["Fire","Earth","Water","Wind","Ice","Ltng","Light","Dark"],_lastVD=-1;

function _vanaTick(){
 var now=Date.now()/1000,vs=(now-_VE)*25,              // Vana'diel seconds since the epoch (25x real)
 vm=Math.floor(vs/60),vd=Math.floor(vm/1440),mod=vm%1440,
 hr=Math.floor(mod/60),mn=mod%60,wd=vd%8;
 var ck=document.getElementById('cgClock');
 if(ck){
  var night=hr>=18||hr<6;                               // server day/night: 06:00-18:00 is day
  var yr=886+Math.floor(vd/360),mo=Math.floor(vd%360/30)+1,dy=vd%30+1;
  var toDay=((1440-mod)*60-(vs%60))/25;                 // real seconds to Vana'diel midnight
  ck.innerHTML='<div class="cg-time">'+_pad(hr)+':'+_pad(mn)+'</div>'
   +'<div class="cg-day-row"><span class="cg-day" style="color:'+_VC[wd]+'">'+_VDN[wd]+'</span>'
   +'<span class="cg-tod-badge'+(night?' night':' day')+'" title="Day 06:00&ndash;18:00, Night 18:00&ndash;06:00 (Vana&#39;diel time)">'+(night?'Night':'Day')+'</span></div>'
   +'<div class="cg-sub">'+_ord(dy)+' of Month '+mo+', '+yr+'</div>'
   +'<div class="cg-sub">Next day in '+_dur(toDay)+' (real)</div>';
 }
 var cal=document.getElementById('cgCal');
 if(cal&&vd!==_lastVD){
  _lastVD=vd;var h='';
  for(var i=0;i<8;i++){var d=vd+i,e=d%8,m=_moonAt(d);
   h+='<div class="cg-cell'+(i===0?' now':'')+'" title="'+_VDN[e]+': '+m.phase+' '+m.pct+'%">'
    +'<div class="w"><span class="wl">'+_VDN[e]+'</span><span class="ws">'+_VDS[e]+'</span></div>'
    +'<div class="e" style="background:'+_VC[e]+'"></div>'
    +'<div class="m">'+_moonSvg(m.pct,m.wax)+m.pct+'%</div>'
    +'<div class="t">'+(i===0?'today':'+'+i+'d')+'</div></div>';}
  cal.innerHTML=h;
 }
 var sd=document.getElementById('cgSide');
 if(sd){
  // Tide: the server's fishing code treats game hours 05 and 17 as low tide, every other hour as high
  var low=hr===5||hr===17,nxt=low?hr+1:(hr<5?5:(hr<17?17:29));
  var tide=((nxt*60-mod)*60-(vs%60))/25;
  // Next full or new moon: the first game day the server calls it that
  var cur=_moonAt(vd),want=cur.wax||cur.pi===4?4:0,k=1;
  if(cur.pi===want)want=want===4?0:4;
  while(k<90&&_moonAt(vd+k).pi!==want)k++;
  var moonS=((k*1440-mod)*60-(vs%60))/25;
  // Japan midnight = guild turn-in reset; Monday Japan midnight = weekly conquest tally (time_server.cpp)
  var jst=new Date((now+9*3600)*1000),secJ=jst.getUTCHours()*3600+jst.getUTCMinutes()*60+jst.getUTCSeconds();
  var toReset=86400-secJ,dow=jst.getUTCDay(),toTally=((8-dow)%7||7)*86400-secJ;
  if(dow===1)toTally=7*86400-secJ;
  sd.innerHTML='<div title="Fishing tide: the game hours 05:00 and 17:00 are low tide, every other hour is high. Clamming tides follow the moon instead."><b><span class="tide-dot '+(low?'low':'high')+'"></span>'+(low?'Low tide':'High tide')+'</b> <span>&middot; '+(low?'high':'low')+' in '+_dur(tide)+'</span></div>'
   +'<div><b>'+(want===4?'Full moon':'New moon')+'</b> <span>in '+_dur(moonS)+'</span></div>'
   +'<div><b>Guild reset</b> <span>in '+_dur(toReset)+'</span></div>'
   +'<div><b>Conquest tally</b> <span>in '+_dur(toTally)+'</span></div>';
 }
}

function initChrome(){
 document.body.insertAdjacentHTML('afterbegin',_SVG);

 var p=location.pathname.replace(/\/$/,'');
 function ac(test){return test?' active':''}
 function acl(test){return test?' class="active"':''}

 var isGathering=/^\/(gathering|fishing)/.test(p);
 var isZones=p.indexOf('/zone')===0;
 var isNM=p==='/nm'||p.indexOf('/nm/')===0;
 var isBCNM=p==='/bcnm';
 var isFC=p==='/guides/fishing-cooking';
 var isF101=p==='/guides/fishing-101';
 var isFLvl=p==='/guides/fishing-leveling';
 var isJob=p.indexOf('/guides/jobs')===0;
 var isGuide=isFC||isF101||isFLvl;
 var isCrafts=/^\/crafts/.test(p);
 var isProf=isCrafts||isGuide;

 // === TOP BAR ===
 var tb=document.getElementById('topBar');
 if(tb){
  var gPages=[
   ['/gathering/mining','Mining'],['/gathering/logging','Logging'],
   ['/gathering/harvesting','Harvesting'],['/gathering/excavation','Excavation'],
   ['/gathering/gardening','Gardening'],['/fishing','Fishing'],
   ['/gathering/digging','Chocobo Digging'],['/gathering/clamming','Clamming']
  ];
  var gdd='<div class="nav-dd"><span class="nav-dd-btn'+ac(isGathering)+'">Gathering <span class="nav-dd-arr">&#9662;</span></span><div class="nav-dd-menu">';
  gdd+='<a href="/gathering/" class="nav-dd-all">All Gathering</a>';
  for(var i=0;i<gPages.length;i++){
   var gp=gPages[i],gh=gp[0].replace(/\/$/,'');
   gdd+='<a href="'+gp[0]+'"'+(p===gh?' class="active"':'')+'>'+gp[1]+'</a>';
  }
  gdd+='</div></div>';

  var profDD='<div class="nav-dd"><span class="nav-dd-btn'+ac(isProf)+'">Professions <span class="nav-dd-arr">&#9662;</span></span><div class="nav-dd-menu">';
  profDD+='<a href="/crafts/woodworking"'+acl(p==='/crafts/woodworking')+'>Woodworking</a>';
  profDD+='<a href="/crafts/smithing"'+acl(p==='/crafts/smithing')+'>Smithing</a>';
  profDD+='<a href="/crafts/goldsmithing"'+acl(p==='/crafts/goldsmithing')+'>Goldsmithing</a>';
  profDD+='<a href="/crafts/clothcraft"'+acl(p==='/crafts/clothcraft')+'>Clothcraft</a>';
  profDD+='<a href="/crafts/leathercraft"'+acl(p==='/crafts/leathercraft')+'>Leathercraft</a>';
  profDD+='<a href="/crafts/bonecraft"'+acl(p==='/crafts/bonecraft')+'>Bonecraft</a>';
  profDD+='<a href="/crafts/alchemy"'+acl(p==='/crafts/alchemy')+'>Alchemy</a>';
  profDD+='<a href="/crafts/cooking"'+acl(p==='/crafts/cooking')+'>Cooking</a>';
  profDD+='<a href="/gathering/fishing"'+acl(p==='/gathering/fishing')+'>Fishing</a>';
  profDD+='<span class="nav-dd-sep"></span>';
  // Fishing + Cooking and Fishing Leveling guides hidden 2026-12-18 (pages still exist).
  profDD+='<a href="/guides/fishing-101"'+acl(isF101)+'>Fishing 101</a>';
  profDD+='</div></div>';

  var jobsDD='<div class="nav-dd"><span class="nav-dd-btn'+ac(isJob)+'">Jobs <span class="nav-dd-arr">&#9662;</span></span><div class="nav-dd-menu">';
  jobsDD+='<a href="/guides/jobs/warrior"'+acl(p==='/guides/jobs/warrior')+'>Warrior</a>';
  jobsDD+='<a href="/guides/jobs/monk"'+acl(p==='/guides/jobs/monk')+'>Monk</a>';
  jobsDD+='<a href="/guides/jobs/white-mage"'+acl(p==='/guides/jobs/white-mage')+'>White Mage</a>';
  jobsDD+='<a href="/guides/jobs/black-mage"'+acl(p==='/guides/jobs/black-mage')+'>Black Mage</a>';
  jobsDD+='<a href="/guides/jobs/paladin"'+acl(p==='/guides/jobs/paladin')+'>Paladin</a>';
  jobsDD+='<a href="/guides/jobs/red-mage"'+acl(p==='/guides/jobs/red-mage')+'>Red Mage</a>';
  jobsDD+='<a href="/guides/jobs/thief"'+acl(p==='/guides/jobs/thief')+'>Thief</a>';
  jobsDD+='<span class="nav-dd-sep"></span>';
  jobsDD+='<a href="/guides/jobs/beastmaster"'+acl(p==='/guides/jobs/beastmaster')+'>Beastmaster</a>';
  jobsDD+='<a href="/guides/jobs/ninja"'+acl(p==='/guides/jobs/ninja')+'>Ninja</a>';
  jobsDD+='<a href="/guides/jobs/corsair"'+acl(p==='/guides/jobs/corsair')+'>Corsair</a>';
  jobsDD+='<span class="nav-dd-sep"></span>';
  jobsDD+='<a href="/guides/jobs/rse"'+acl(p==='/guides/jobs/rse')+'>Race Gear (RSE)</a>';
  jobsDD+='</div></div>';

  var isRecipes=p==='/recipes';
  var isPlanner=p==='/planner';
  var isProfit=p==='/profit';
  var isVendors=p==='/vendors';
  var isFishCodex=p==='/fishing';
  var isGarden=p==='/gathering/gardening';
  var isConquest=p==='/conquest';
  var isTool=isRecipes||isPlanner||isProfit||isVendors||isFishCodex||isGarden||isConquest;
  var toolsDD='<div class="nav-dd"><span class="nav-dd-btn'+ac(isTool)+'">Tools <span class="nav-dd-arr">&#9662;</span></span><div class="nav-dd-menu">';
  toolsDD+='<span class="nav-dd-label">Market Tools</span>';
  toolsDD+='<a href="/recipes"'+acl(isRecipes)+'>Crafting Recipes</a>';
  toolsDD+='<a href="/planner"'+acl(isPlanner)+'>Crafting Planner</a>';
  toolsDD+='<a href="/profit"'+acl(isProfit)+'>Profit Finder</a>';
  toolsDD+='<a href="/vendors"'+acl(isVendors)+'>Vendor Directory</a>';
  toolsDD+='<span class="nav-dd-sep"></span>';
  toolsDD+='<span class="nav-dd-label">Gathering Tools</span>';
  toolsDD+='<a href="/fishing"'+acl(isFishCodex)+'>Fishing Tracker</a>';
  toolsDD+='<a href="/gathering/gardening"'+acl(isGarden)+'>Gardening Lookup</a>';
  toolsDD+='<span class="nav-dd-sep"></span>';
  toolsDD+='<a href="/conquest"'+acl(isConquest)+'>Conquest</a>';
  toolsDD+='</div></div>';

  tb.innerHTML=
   '<button class="hamburger" id="menuBtn" type="button" aria-label="Open menu">&#9776;</button>'+
   '<a href="/" class="logo">FFXI Crafting</a>'+
   // Tools dropdown hidden 2026-12-18: the sidebar already lists every tool. Add toolsDD back here to restore it.
   '<div class="nav-links">'+gdd+
   profDD+jobsDD+
   '<a href="/nm/" class="nav-link'+ac(isNM)+'">NMs</a>'+
   '<a href="/bcnm" class="nav-link'+ac(isBCNM)+'">BCNMs</a>'+
   '</div>';
 }

 // === CLOCK + CALENDAR BAR ===
 var gb=document.getElementById('guildBar');
 if(gb){
  gb.className='cg-bar';
  gb.innerHTML='<div class="cg-clockbox" id="cgClock"></div>'
   +'<div class="cg-cal" id="cgCal"></div>'
   +'<div class="cg-side" id="cgSide"></div>';
 }

 // === DEFERRED: sidebar, footer, toggles, clock ===
 // These elements appear AFTER the initChrome() call in the HTML,
 // so we defer until the DOM is fully parsed.
 function _initDeferred(){
  var sb=document.getElementById('sidebar');
  if(sb){
   var marketTools=[
    ['/recipes','Crafting Recipes','calc'],
    ['/planner','Crafting Planner','tree'],
    ['/profit','Profit Finder','profit'],
    ['/vendors','Vendor Directory','shop']
   ];
   var gatherTools=[
    ['/fishing','Fishing Tracker','fish'],
    ['/gathering/gardening','Gardening Lookup','garden'],
    ['/timers','Personal Timers','clock',1]
   ];
   var inlineIcons={clock:'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9.5 2.5h5"/></svg>'};
   // Phoenix, characters, Buy Me a Coffee and Discord: top of the sidebar, above the item search
   var sh='<div style="padding:0 8px 10px"><div class="sb-footer-card">';
   sh+='<div class="sb-footer-info">';
   sh+='<div class="sb-server"><strong>Phoenix</strong> <span>era 75 · ToAU</span></div>';
   sh+='<div class="sb-chars-label">In-Game Characters</div>';
   sh+='<div class="sb-chars"><span>Secrets</span> · <span>Secret</span></div>';
   sh+='<div class="sb-donate"><p>Any donations are welcome and appreciated.</p>';
   sh+='<a href="https://buymeacoffee.com/ffxicrafting" class="sb-donate-btn" target="_blank" rel="noopener">Buy Me a Coffee</a>';
   sh+='<a href="https://discord.gg/PRvvCkqQCa" class="sb-discord" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M20.317 4.37a19.8 19.8 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.6 12.6 0 00-.617-1.25.077.077 0 00-.079-.037A19.74 19.74 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.08.08 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 00-.041-.106 13.1 13.1 0 01-1.872-.892.077.077 0 01-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 01.078-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.099.246.198.373.292a.077.077 0 01-.006.127 12.3 12.3 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.84 19.84 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.06.06 0 00-.031-.03z"/></svg> Join the Discord</a></div>';
   sh+='</div>';
   sh+='</div></div>';
   sh+='<div class="sb-search"><input type="search" id="search" placeholder="Search items…" autocomplete="off" aria-label="Search items"><span class="kbd">/</span><div id="searchResults" class="search-results" hidden></div></div>';
   // Conquest: its own section with no heading (Recent Updates is reachable from the home page, the footer and /changelog)
   sh+='<div class="sb-section" style="border-bottom:1px solid var(--border);padding-bottom:6px">';
   sh+='<a href="/conquest"'+(p==='/conquest'?' class="active"':'')+'><span class="sb-tool"><svg aria-hidden="true"><use href="#i-conquest"/></svg>Conquest</span></a>';
   sh+='</div>';
   sh+='<div class="sb-section"><div class="sb-heading">Market Tools</div>';
   for(var i=0;i<marketTools.length;i++){
    var t=marketTools[i],href=t[0],label=t[1],icon=t[2];
    var isAct=p===href.replace(/\/$/,'');
    sh+='<a href="'+href+'"'+(isAct?' class="active"':'')+'><span class="sb-tool"><svg aria-hidden="true"><use href="#i-'+icon+'"/></svg>'+label+'</span></a>';
   }
   sh+='</div>';
   sh+='<div class="sb-section"><div class="sb-heading">Gathering Tools</div>';
   for(var i=0;i<gatherTools.length;i++){
    var t=gatherTools[i],href=t[0],label=t[1],icon=t[2];
    var isAct=p===href.replace(/\/$/,'');
    sh+='<a href="'+href+'"'+(isAct?' class="active"':'')+'><span class="sb-tool">'+(inlineIcons[icon]||'<svg aria-hidden="true"><use href="#i-'+icon+'"/></svg>')+label+(t[3]?' <span style="font:700 9px var(--font-mono);letter-spacing:.08em;color:#1a1206;background:var(--accent);border-radius:6px;padding:1px 5px;margin-left:4px">NEW</span>':'')+'</span></a>';
   }
   sh+='</div>';
   // Chocobo: the raising guide (book icon) and the raising tracker (chick icon = a tool)
   var chickSvg='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
    +'<ellipse cx="10.5" cy="14.5" rx="6" ry="4.8"/><circle cx="15" cy="8.2" r="3.2"/><path d="M18.1 7.8l2.6.9-2.5 1"/>'
    +'<circle cx="15.7" cy="7.6" r=".55" fill="currentColor" stroke="none"/><path d="M7.5 14c1.4 1.4 3.4 1.4 4.8 0"/><path d="M9.5 19.2v2M12.5 19.2v2"/></svg>';
   var guides=[
    ['/guides/chocobo-raising','Chocobo Raising','guide'],
    ['/chocobo-tracker','Chocobo Tracker','chick',1]
   ];
   sh+='<div class="sb-section"><div class="sb-heading">Chocobo</div>';
   for(var i=0;i<guides.length;i++){
    var t=guides[i],href=t[0],label=t[1],icon=t[2];
    var isAct=p===href.replace(/\/$/,'');
    var ico=icon==='chick'?chickSvg:'<svg aria-hidden="true"><use href="#i-'+icon+'"/></svg>';
    sh+='<a href="'+href+'"'+(isAct?' class="active"':'')+'><span class="sb-tool">'+ico+label+(t[3]?' <span style="font:700 9px var(--font-mono);letter-spacing:.08em;color:#1a1206;background:var(--accent);border-radius:6px;padding:1px 5px;margin-left:4px">NEW</span>':'')+'</span></a>';
   }
   sh+='</div>';
   sh+='<div class="sb-footer"><div class="sb-footer-card">';
   sh+='<div style="display:flex;flex-direction:column;gap:1px;padding:6px 4px">';
   sh+='<a href="/feedback" style="font-size:.8rem"><span class="sb-tool"><svg aria-hidden="true"><use href="#i-flag"/></svg>Report a Bug</span></a>';
   sh+='<a href="/changelog" style="font-size:.8rem"><span class="sb-tool"><svg aria-hidden="true"><use href="#i-updates"/></svg>Updates</span></a>';
   sh+='</div>';
   sh+='<button class="sb-theme-toggle" id="themeBtn" type="button">';
   sh+='<svg class="sb-theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>';
   sh+='<span class="sb-theme-label">Theme</span>';
   sh+='<span class="sb-theme-mode" id="themeMode"></span>';
   sh+='</button>';
   sh+='</div></div>';
   sh+='<div id="ahStatus" class="ah-status" style="display:none"></div>';
   sb.innerHTML=sh;

   var menuBtn=document.getElementById('menuBtn');
   var ov=document.getElementById('sidebarOverlay');
   if(menuBtn&&ov){
    menuBtn.addEventListener('click',function(){sb.classList.toggle('open');ov.classList.toggle('open')});
    ov.addEventListener('click',function(){sb.classList.remove('open');ov.classList.remove('open')});
   }
  }

  var ft=document.getElementById('siteFooter');
  if(ft){
   ft.className='site-footer panel pad';
   var lsb=_LSB.slice(0,10);
   ft.innerHTML='<p class="made">Made by <strong>Secretsos</strong></p>'
    +'<p>A fan resource. Final Fantasy XI is &copy; Square Enix. Server data parsed from '
    +'<a href="https://github.com/LandSandBoat/server" rel="noopener">LandSandBoat</a> (GPLv3) at commit '
    +'<a href="https://github.com/LandSandBoat/server/tree/'+_LSB+'" rel="noopener"><code style="font-size:.85em">'+lsb+'</code></a>. '
    +'<a href="/about-the-data">About the data</a>.</p>';
  }

  var themeBtn=document.getElementById('themeBtn');
  var themeMode=document.getElementById('themeMode');
  if(themeBtn){
   var _tNames={dark:'Dark',light:'Light',xmas:'Christmas'};
   var _tOrder=['dark','light','xmas'];
   var _curTheme=document.documentElement.getAttribute('data-theme')||(matchMedia('(prefers-color-scheme:light)').matches?'light':'dark');
   if(themeMode) themeMode.textContent=_tNames[_curTheme]||'Dark';
   themeBtn.addEventListener('click',function(){
    var r=document.documentElement;
    var now=r.getAttribute('data-theme')||(matchMedia('(prefers-color-scheme:light)').matches?'light':'dark');
    var i=_tOrder.indexOf(now);
    var next=_tOrder[(i+1)%_tOrder.length];
    r.setAttribute('data-theme',next);
    if(themeMode) themeMode.textContent=_tNames[next];
    try{localStorage.setItem('phoenix-theme',next)}catch(e){}
   });
  }

  _vanaTick();
  setInterval(_vanaTick,1000);
 }

 if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',_initDeferred);
 else _initDeferred();
}

var initNav=initChrome;
