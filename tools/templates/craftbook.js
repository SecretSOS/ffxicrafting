(function(){
"use strict";
// Shared by /recipes and /planner. Rules from the server's synthutils (era): skill-ups only while the
// recipe is above your skill (60% under skill 50, 25% from 50); success 95% at or above the recipe,
// -5% a level for 1-3 under, -10% a level beyond; HQ needs every craft at or above its level.
var CR=[['wood','Woodworking','--wood'],['smith','Smithing','--smith'],['gold','Goldsmithing','--gold'],['cloth','Clothcraft','--cloth'],
 ['leather','Leathercraft','--leather'],['bone','Bonecraft','--bone'],['alchemy','Alchemy','--alchemy'],['cook','Cooking','--cook']];
var RANKS=['Amateur','Recruit','Initiate','Novice','Apprentice','Journeyman','Craftsman','Artisan','Adept','Veteran','Expert'];
var CRYSTAL={4096:'Fire',4097:'Ice',4098:'Wind',4099:'Earth',4100:'Lightning',4101:'Water',4102:'Light',4103:'Dark',
 4238:'Inferno',4239:'Glacier',4240:'Cyclone',4241:'Terra',4242:'Plasma',4243:'Torrent',4244:'Aurora',4245:'Twilight'};
var CCOL={Fire:'--fire',Ice:'--ice',Wind:'--wind',Earth:'--earth',Lightning:'--lightning',Water:'--water',Light:'--light',Dark:'--dark'};
var D=null,AH={prices:{},stackPrices:{}};
function h(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function g(n){return n==null?'–':Math.round(n).toLocaleString();}
function $(id){return document.getElementById(id);}
function ls(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}}
function lss(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var SK=ls('fc-skills',{});CR.forEach(function(c){if(SK[c[0]]==null)SK[c[0]]=0;});
function skill(k){return +SK[k]||0;}
function iname(i){var it=D.items[i];return it?it[0]:'Item #'+i;}
function crystalName(i){return CRYSTAL[i]||iname(i);}
function mainIdx(r){var lv=r[3],m=0;for(var i=1;i<8;i++)if(lv[i]>lv[m])m=i;return m;}
// unit price: cheapest stocking vendor, else AH single, else AH stack / stack size
function unit(i){
 var v=D.vendors[i];if(v&&v.length)return {p:v[0][0],src:'vendor',v:v};
 var a=AH.prices[i];if(a)return {p:a,src:'ah'};
 var s=AH.stackPrices[i],st=D.items[i]?D.items[i][1]:1;if(s&&st>1)return {p:s/st,src:'ah'};
 return {p:null,src:null};
}
function sell(i){var a=AH.prices[i];if(a)return a;var s=AH.stackPrices[i],st=D.items[i]?D.items[i][1]:1;return s&&st>1?s/st:null;}
function cost(r){var t=0,ok=true;r[5].forEach(function(x){var u=unit(x[0]);if(u.p==null)ok=false;else t+=u.p*x[1];});
 var c=unit(r[4]);if(c.p!=null)t+=c.p;return {c:t,complete:ok};}
function odds(r){
 var lv=r[3],worst=-999,minOver=999,m=mainIdx(r);
 for(var i=0;i<8;i++)if(lv[i]>0){var d=lv[i]-skill(CR[i][0]);if(d>worst)worst=d;if(-d<minOver)minOver=-d;}
 var succ=worst<=0?95:worst<=3?95-5*worst:Math.max(0,80-10*(worst-3));
 var hq=minOver<0?0:minOver<=10?1.5625:minOver<=30?6.25:minOver<=50?25:50;
 var md=lv[m]-skill(CR[m][0]);
 var up=md>0?(skill(CR[m][0])<50?60:25):0;
 return {succ:succ,hq:hq,up:up,main:m,diff:md};
}
// expected skill gained per synth (estimate: era skill-ups are mostly 0.1-0.2, always 0.1 from 60)
function gainPer(sk){return sk<50?0.6*0.13:sk<60?0.25*0.13:0.25*0.1;}
function synthsFor(from,to){var n=0;for(var s=from;s<to;s++)n+=Math.min(1,to-s)/gainPer(s);return Math.ceil(n);}
function vendorLine(i,qty){
 var u=unit(i),nm=h(iname(i)),q=qty>1?qty+'× ':'';
 if(u.src==='vendor'){var v=u.v[0];
  return '<span>'+q+'<a href="/item/'+i+'" data-item="'+i+'">'+nm+'</a> · <span class="cb-where">'+h(v[1])+(v[2]?', '+h(v[2]):'')+'</span>'+(v[3]?' <span class="cb-grid">'+h(v[3])+'</span>':'')+' · '+g(v[0])+
   (v[4]&&v[4].indexOf('guild')!==0?'<br><span class="cb-gate">'+h(v[4])+'</span>':'')+'</span>';}
 if(u.src==='ah')return '<span>'+q+'<a href="/item/'+i+'" data-item="'+i+'">'+nm+'</a> · <span class="cb-where">AH</span> ~'+g(u.p)+'</span>';
 return '<span>'+q+'<a href="/item/'+i+'" data-item="'+i+'">'+nm+'</a> <span class="cb-warn">no vendor, no AH price</span></span>';
}
function craftsPanel(sel,onPick){
 var o='';CR.forEach(function(c){var k=c[0],lv=skill(k);
  o+='<div class="cb-craft'+(sel===k?' on':'')+'" style="--c:var('+c[2]+')" data-k="'+k+'"><span class="nm"><span>'+c[1]+'</span><span class="dot"></span></span>'+
   '<input type="number" min="0" max="110" value="'+lv+'" aria-label="Your '+c[1]+' level" data-sk="'+k+'"><span class="bar"><i style="width:'+Math.min(100,lv)+'%"></i></span></div>';});
 $('cbCrafts').innerHTML=o;
 Array.prototype.forEach.call(document.querySelectorAll('.cb-craft'),function(el){
  el.onclick=function(e){if(e.target.tagName!=='INPUT')onPick(el.dataset.k);};});
 Array.prototype.forEach.call(document.querySelectorAll('[data-sk]'),function(inp){
  inp.onchange=function(){SK[inp.dataset.sk]=Math.max(0,Math.min(110,+inp.value||0));lss('fc-skills',SK);onPick(null);};});
}

// ───────── Crafting Recipes ─────────
var RS={craft:ls('fc-craft','alchemy'),q:'',lo:null,hi:null,f:{up:false,vendor:false,profit:false,hq:false},sort:'level',limit:80};
function recipesPage(){
 var ci=CR.map(function(c){return c[0];}).indexOf(RS.craft);
 if(RS.lo==null){var s=skill(RS.craft);RS.lo=Math.max(1,Math.floor(s));RS.hi=Math.floor(s)+10;$('cbLo').value=RS.lo;$('cbHi').value=RS.hi;}
 craftsPanel(RS.craft,function(k){if(k){RS.craft=k;lss('fc-craft',k);RS.lo=null;}recipesPage();});
 var q=RS.q.toLowerCase(),rows=[];
 D.recipes.forEach(function(r){
  if(mainIdx(r)!==ci)return;var L=r[3][ci];if(L<RS.lo||L>RS.hi)return;
  if(q){var hit=iname(r[1]).toLowerCase().indexOf(q)>=0||r[5].some(function(x){return iname(x[0]).toLowerCase().indexOf(q)>=0;});if(!hit)return;}
  var o=odds(r),c=cost(r),sv=sell(r[1]),val=sv!=null?sv*r[2]:null,pr=(val!=null&&c.complete)?val-c.c:null;
  if(RS.f.up&&!o.up)return;if(RS.f.hq&&!o.hq)return;if(RS.f.profit&&!(pr>0))return;
  if(RS.f.vendor&&!r[5].every(function(x){return unit(x[0]).src==='vendor';}))return;
  rows.push({r:r,o:o,c:c,val:val,pr:pr,L:L});
 });
 var srt={level:function(a,b){return a.L-b.L;},profit:function(a,b){return (b.pr==null?-1e12:b.pr)-(a.pr==null?-1e12:a.pr);},
  cost:function(a,b){return a.c.c-b.c.c;},up:function(a,b){return (b.o.up-a.o.up)||(a.c.c-b.c.c);}};
 rows.sort(srt[RS.sort]);
 $('cbCount').innerHTML='<b>'+rows.length+' '+CR[ci][1]+' recipes</b> from level '+RS.lo+' to '+RS.hi+' · odds at your skill, <b>'+CR[ci][1]+' '+skill(RS.craft)+'</b>';
 var o='';rows.slice(0,RS.limit).forEach(function(x){var r=x.r,lv=r[3],m=mainIdx(r);
  var lvs='<div class="cb-lv"><span>'+CR[m][1]+' '+lv[m]+'</span>';
  for(var i=0;i<8;i++)if(i!==m&&lv[i]>0){var low=skill(CR[i][0])<lv[i];lvs+='<span class="'+(low?'low':'cb-dim')+'">Sub: '+CR[i][1]+' '+lv[i]+(low?' (you '+skill(CR[i][0])+')':'')+'</span>';}
  lvs+='</div>';
  var hq=r[6].filter(function(t){return t[0];}),hqTxt=hq.length&&(hq[0][0]!==r[1]||hq[0][1]!==r[2])?(hq[0][0]===r[1]?'HQ ×'+hq[0][1]:'HQ: '+h(iname(hq[0][0])))+' ':'';
  var cn=crystalName(r[4]);
  var ing='<div class="cb-ing"><span><span style="color:var('+(CCOL[cn]||'--ink-soft')+')">◆</span> '+h(cn)+' crystal</span>'+r[5].map(function(i){return vendorLine(i[0],i[1]);}).join('')+'</div>';
  var od=x.o,bar=od.succ>=90?'var(--gain)':od.succ>=60?'var(--accent)':'var(--loss)';
  var odh='<div class="cb-odds"><div class="row"><span>Success</span><b>'+od.succ+'%</b></div><div class="cb-meter"><i style="width:'+od.succ+'%;background:'+bar+'"></i></div>'+
   '<div class="row '+(od.up?'cb-up':'cb-dim')+'"><span>Skill-up</span><b>'+(od.up?od.up+'%':'none')+'</b></div>'+
   (od.hq?'<div class="row cb-hq"><span>HQ</span><b>'+(+od.hq.toFixed(2))+'%</b></div>':'')+'</div>';
  o+='<tr><th scope="row" style="font-weight:400"><div style="display:flex;flex-direction:column;gap:3px"><a class="cb-name" href="/item/'+r[1]+'" data-item="'+r[1]+'">'+h(iname(r[1]))+'</a>'+
   '<span class="cb-sub">×'+r[2]+(hqTxt?' · '+hqTxt:'')+(r[7]?' · <span class="cb-gate">needs a key item</span>':'')+(r[8]==='WOTG'?' · <span class="cb-gate">WotG: check it is enabled</span>':'')+'</span></div></th>'+
   '<td>'+lvs+'</td><td>'+ing+'</td><td>'+odh+'</td>'+
   '<td class="r">'+g(x.c.c)+(x.c.complete?'':'<br><span class="cb-warn">partial</span>')+'</td><td class="r">'+(x.val!=null?g(x.val):'<span class="cb-dim">no AH data</span>')+'</td>'+
   '<td class="r '+(x.pr==null?'cb-dim':x.pr>=0?'cb-pos':'cb-neg')+'">'+(x.pr==null?'–':(x.pr>=0?'+':'')+g(x.pr))+'</td></tr>';});
 $('cbRows').innerHTML=o||'<tr><td colspan="7" class="cb-dim">No recipes match. Widen the level range or clear a filter.</td></tr>';
 $('cbMore').hidden=rows.length<=RS.limit;
}
function initRecipes(){
 $('cbSearch').oninput=function(){RS.q=this.value;RS.limit=80;recipesPage();};
 $('cbLo').onchange=function(){RS.lo=+this.value||1;recipesPage();};
 $('cbHi').onchange=function(){RS.hi=+this.value||110;recipesPage();};
 $('cbSort').onchange=function(){RS.sort=this.value;recipesPage();};
 $('cbMore').onclick=function(){RS.limit+=80;recipesPage();};
 Array.prototype.forEach.call(document.querySelectorAll('[data-f]'),function(b){b.onclick=function(){var k=b.dataset.f;RS.f[k]=!RS.f[k];b.classList.toggle('on',RS.f[k]);recipesPage();};});
 recipesPage();
}

// ───────── Crafting Planner ─────────
var PS={craft:ls('fc-craft','alchemy'),from:null,to:null,mode:'cheap',ki:false,open:0};
function plan(){
 var ci=CR.map(function(c){return c[0];}).indexOf(PS.craft),L=PS.from,to=PS.to,legs=[],guard=0;
 while(L<to&&guard++<120){
  var cand=[];
  D.recipes.forEach(function(r){
   if(mainIdx(r)!==ci)return;var lv=r[3][ci];if(lv<=L||lv>L+5)return;
   if(r[7]&&!PS.ki)return;
   var sg=0;for(var i=0;i<8;i++)if(i!==ci&&r[3][i]>0)sg=Math.max(sg,r[3][i]-skill(CR[i][0]));  // subcraft gap: kept, but ranked after recipes you fully meet
   var c=cost(r);if(!c.complete)return;
   var top=Math.min(lv,to),span=top-L,sv=sell(r[1]),pr=sv!=null?sv*r[2]-c.c:null,ahOnly=r[5].some(function(x){return unit(x[0]).src!=='vendor';});
   var reach=lv-L<=3?0:(lv-L-3)*1e6; // past 3 levels over, success falls fast: only if nothing closer exists
   var s=PS.mode==='cheap'?c.c/span+(ahOnly?c.c*0.2/span:0):PS.mode==='gil'?-(pr==null?-1e9:pr)/1+(-span):-span*1000+c.c/1e6;
   cand.push({r:r,lv:lv,top:top,c:c,pr:pr,s:s+reach+(sg>0?sg*1e5:0),ahOnly:ahOnly});
  });
  if(!cand.length){legs.push({gap:true,from:L,to:Math.min(to,L+5)});L=Math.min(to,L+5);continue;}
  cand.sort(function(a,b){return a.s-b.s||b.lv-a.lv;});
  var b=cand[0],n=synthsFor(L,b.top);
  legs.push({from:L,to:b.top,r:b.r,c:b.c,pr:b.pr,n:n,ahOnly:b.ahOnly});L=b.top;
 }
 return legs;
}
var LCOL=['--alchemy','--accent','--fire','--water','--gold','--lightning','--cloth','--wind'];
function plannerPage(){
 var ci=CR.map(function(c){return c[0];}).indexOf(PS.craft);
 if(PS.from==null){PS.from=Math.floor(skill(PS.craft));PS.to=Math.min(100,Math.max(PS.from+10,Math.ceil((PS.from+1)/10)*10));$('plFrom').value=PS.from;$('plTo').value=PS.to;}
 $('plCraft').value=PS.craft;
 craftsPanel(PS.craft,function(k){if(k){PS.craft=k;lss('fc-craft',k);PS.from=null;}plannerPage();});
 var legs=plan(),tot=0,syn=0,partial=false,tests=D.tests[PS.craft]||[];
 legs.forEach(function(l){if(l.gap)return;syn+=l.n;tot+=l.c.c*l.n;});
 var tlist=[];for(var k=1;k<=10;k++){var at=10*k;if(at>PS.from&&at-2<=PS.to&&tests[k-1])tlist.push({k:k,at:at,item:tests[k-1]});}
 $('plTitle').textContent='Your road from '+PS.from+' to '+PS.to;
 $('plTiles').innerHTML='<div class="cb-tile"><span>Synths, about</span><b>'+g(syn)+'</b><span>estimate: era skill-ups are random</span></div>'+
  '<div class="cb-tile"><span>Materials, about</span><b style="color:var(--accent)">'+g(tot)+'</b><span>vendor prices, else AH</span></div>'+
  '<div class="cb-tile"><span>Rank tests on the way</span><b style="color:var(--lightning)">'+tlist.length+'</b><span>'+(tlist.map(function(t){return RANKS[t.k]+' at '+t.at;}).join(' · ')||'none')+'</span></div>'+
  '<div class="cb-tile"><span>Legs</span><b style="color:var(--gain)">'+legs.length+'</b><span>recipe changes on the way</span></div>';
 var span=PS.to-PS.from||1;
 $('plBar').innerHTML=legs.map(function(l,i){return '<span title="'+l.from+' → '+l.to+'" style="flex:'+(l.to-l.from)/span+';background:var('+(l.gap?'--loss':LCOL[i%LCOL.length])+')"></span>';}).join('');
 var o='';legs.forEach(function(l,i){
  if(l.gap){o+='<div class="cb-gap"><b>'+l.from+' → '+l.to+':</b> no recipe here gives skill-ups with priced ingredients. An ingredient may have no vendor or AH price, or the recipes need a key item.</div>';return;}
  var col=LCOL[i%LCOL.length],r=l.r,lv=r[3][ci],tst=tlist.filter(function(t){return t.at-2>=l.from&&t.at-2<l.to||t.at>l.from&&t.at<=l.to;});
  var subs=[],short=false;for(var s=0;s<8;s++)if(s!==ci&&r[3][s]>0){var mine=skill(CR[s][0]),lo=r[3][s]>mine;if(lo)short=true;subs.push(lo?'<span class="cb-warn">'+CR[s][1]+' '+r[3][s]+' (you '+mine+')</span>':h(CR[s][1]+' '+r[3][s]));}
  o+='<div class="cb-leg'+(PS.open===i?' open':'')+'" style="--c:var('+col+')"><button data-leg="'+i+'"><span class="rng">'+l.from+' → '+l.to+'</span>'+
   '<span class="what"><b>'+h(iname(r[1]))+'</b><span class="cb-sub">Lv '+lv+' · '+h(crystalName(r[4]))+(subs.length?' · Requires '+subs.join(', '):'')+(short?' · <span class="cb-warn">raise the subcraft or success drops</span>':'')+(l.pr!=null?' · '+(l.pr>=0?'sells for a profit':'sells at a loss')+' ('+(l.pr>=0?'+':'')+g(l.pr)+' a synth)':'')+'</span></span>'+
   '<span class="n">≈ '+g(l.n)+' synths<br><span class="cb-sub">'+g(l.c.c)+' a synth</span></span>'+
   tst.map(function(t){return '<span class="cb-test">Rank test: '+h(iname(t.item))+' ('+RANKS[t.k]+')</span>';}).join('')+'</button>';
  if(PS.open===i){var sum=0;
   o+='<div class="body"><div class="cb-wrap"><table class="cb-t" style="min-width:760px"><thead><tr><th scope="col" style="width:28%">Item</th><th scope="col" style="width:8%" class="r">Qty</th><th scope="col" style="width:40%">Where</th><th scope="col" style="width:10%" class="r">Each</th><th scope="col" style="width:14%" class="r">Total</th></tr></thead><tbody>';
   r[5].concat([[r[4],1]]).forEach(function(x){var u=unit(x[0]),q=x[1]*l.n,t=u.p!=null?u.p*q:null;if(t)sum+=t;var v=u.v&&u.v[0];
    o+='<tr><th scope="row" style="font-weight:400"><a href="/item/'+x[0]+'" data-item="'+x[0]+'">'+h(iname(x[0]))+'</a></th><td class="r">'+g(q)+'</td><td>'+
     (v?h(v[1])+(v[2]?', '+h(v[2]):'')+(v[3]?' <span class="cb-grid">'+h(v[3])+'</span>':'')+(v[4]&&v[4].indexOf('guild')!==0?' <span class="cb-gate">'+h(v[4])+'</span>':''):u.src==='ah'?'AH':'<span class="cb-warn">no vendor, no AH price</span>')+
     '</td><td class="r">'+g(u.p)+'</td><td class="r">'+g(t)+'</td></tr>';});
   tst.forEach(function(t){o+='<tr><th scope="row" style="font-weight:400"><a href="/item/'+t.item+'">'+h(iname(t.item))+'</a></th><td class="r">1</td><td><span class="cb-test">Rank test</span> trade to the guild master at '+(t.at-2)+'+ for '+RANKS[t.k]+'</td><td class="r"><br></td><td class="r"><br></td></tr>';});
   o+='</tbody><tfoot><tr><th scope="row">Leg total</th><td class="r"><br></td><td class="cb-dim">≈ '+g(l.n)+' synths</td><td class="r"><br></td><td class="r" style="color:var(--accent)">'+g(sum)+'</td></tr></tfoot></table></div></div>';}
  o+='</div>';});
 $('plLegs').innerHTML=o;
 Array.prototype.forEach.call(document.querySelectorAll('[data-leg]'),function(b){b.onclick=function(){var i=+b.dataset.leg;PS.open=PS.open===i?-1:i;plannerPage();};});
}
function initPlanner(){
 $('plCraft').innerHTML=CR.map(function(c){return '<option value="'+c[0]+'">'+c[1]+'</option>';}).join('');
 $('plCraft').onchange=function(){PS.craft=this.value;lss('fc-craft',PS.craft);PS.from=null;plannerPage();};
 $('plFrom').onchange=function(){PS.from=Math.max(0,+this.value||0);plannerPage();};
 $('plTo').onchange=function(){PS.to=Math.min(110,+this.value||PS.from+10);plannerPage();};
 $('plKi').onchange=function(){PS.ki=this.checked;plannerPage();};
 Array.prototype.forEach.call(document.querySelectorAll('[data-mode]'),function(b){b.onclick=function(){PS.mode=b.dataset.mode;
  Array.prototype.forEach.call(document.querySelectorAll('[data-mode]'),function(x){x.classList.toggle('on',x===b);});PS.open=0;plannerPage();};});
 plannerPage();
}
function getJSON(u){return fetch(u).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();});}
Promise.all([getJSON('/data/recipes.json'),getJSON('/data/ah-prices.json').catch(function(){return null;})]).then(function(a){
 D=a[0];if(a[1])AH=a[1];
 if($('cbRows'))initRecipes();if($('plLegs'))initPlanner();
}).catch(function(e){var el=$('cbRows')||$('plLegs');if(el)el.innerHTML='<div class="cb-warn">Could not load the recipe data ('+h(e.message)+').</div>';});
})();
