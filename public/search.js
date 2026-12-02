(function(){
function _initSearch(){
var CRAFTS=[
 {n:'Woodworking',u:'/calculator'},{n:'Smithing',u:'/calculator'},
 {n:'Goldsmithing',u:'/calculator'},{n:'Clothcraft',u:'/calculator'},
 {n:'Leathercraft',u:'/calculator'},{n:'Bonecraft',u:'/calculator'},
 {n:'Alchemy',u:'/calculator'},{n:'Cooking',u:'/calculator'}
];
var input=document.getElementById('search');
var box=document.getElementById('searchResults');
if(!input||!box) return false;
if(input.getAttribute('data-search-ready')) return true;
input.setAttribute('data-search-ready','1');
var index=null, active=-1, shown=[];

function itemPageUrl(id){return'/item/'+id;}
function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

function load(cb){
 if(index) return cb();
 var x=new XMLHttpRequest();
 x.open('GET','/search-index.json');
 x.onload=function(){try{index=JSON.parse(x.responseText);cb();}catch(e){}};
 x.send();
}

function search(q){
 if(!index||!q||q.length<2){hide();return;}
 var ql=q.toLowerCase();
 var prefix=[],word=[],sub=[];
 for(var i=0;i<index.i.length;i++){
  var it=index.i[i], nl=it[1].toLowerCase();
  var pos=nl.indexOf(ql);
  if(pos===-1) continue;
  var entry={n:it[1],t:'item',u:itemPageUrl(it[0]),id:it[0]};
  if(pos===0) prefix.push(entry);
  else if(nl.charAt(pos-1)===' ') word.push(entry);
  else sub.push(entry);
  if(prefix.length+word.length+sub.length>=40) break;
 }
 for(var j=0;j<CRAFTS.length;j++){
  if(CRAFTS[j].n.toLowerCase().indexOf(ql)!==-1)
   prefix.unshift({n:CRAFTS[j].n,t:'craft',u:CRAFTS[j].u});
 }
 shown=prefix.concat(word).concat(sub).slice(0,20);
 if(!shown.length){hide();return;}
 render();
}

function render(){
 active=-1;
 var h='';
 for(var i=0;i<shown.length;i++){
  var m=shown[i];
  var ic=m.id?'<img src="/img/item/'+m.id+'.png" width="16" height="16" alt="" style="image-rendering:pixelated;flex-shrink:0;align-self:center" onerror="this.style.display=\'none\'">':'';
  var ext=m.u.indexOf('://')>-1?' target="_blank" rel="noopener"':'';
  var dataAttr=m.id&&m.t==='item'?' data-item="'+m.id+'"':'';
  h+='<a class="sr-item" href="'+m.u+'"'+ext+dataAttr+' data-i="'+i+'">'+ic+esc(m.n)+'<span class="sr-type">'+m.t+'</span></a>';
 }
 box.innerHTML=h;
 var r=input.getBoundingClientRect();
 box.style.top=(r.bottom+4)+'px';
 box.style.left=r.left+'px';
 if(!box.style.width) box.style.width=Math.max(r.width,280)+'px';
 box.hidden=false;
}

function hide(){box.hidden=true;shown=[];active=-1;}

function setActive(i){
 var els=box.querySelectorAll('.sr-item');
 for(var j=0;j<els.length;j++) els[j].classList.remove('active');
 if(i>=0&&i<els.length){els[i].classList.add('active');els[i].scrollIntoView({block:'nearest'});}
 active=i;
}

input.addEventListener('focus',function(){load(function(){if(input.value.length>=2)search(input.value);});});
input.addEventListener('input',function(){load(function(){search(input.value);});});
input.addEventListener('keydown',function(e){
 if(box.hidden) return;
 if(e.key==='ArrowDown'){e.preventDefault();setActive(Math.min(active+1,shown.length-1));}
 else if(e.key==='ArrowUp'){e.preventDefault();setActive(Math.max(active-1,-1));}
 else if(e.key==='Enter'&&active>=0){e.preventDefault();var sa=shown[active];if(sa.id&&sa.t==='item'&&window.openItemPopup){window.openItemPopup(sa.id);hide();}else if(sa.u.indexOf('://')>-1){window.open(sa.u,'_blank');}else{window.location.href=sa.u;}}
 else if(e.key==='Escape'){hide();input.blur();}
});
document.addEventListener('keydown',function(e){
 if(e.key==='/'&&document.activeElement!==input&&
    document.activeElement.tagName!=='INPUT'&&document.activeElement.tagName!=='TEXTAREA'&&
    !e.ctrlKey&&!e.metaKey){e.preventDefault();input.focus();}
});
box.addEventListener('click',function(e){
 var a=e.target.closest('a');
 if(a&&a.href){
  e.preventDefault();
  e.stopPropagation();
  var di=a.getAttribute('data-item');
  if(di&&window.openItemPopup){window.openItemPopup(di);}
  else if(a.href.indexOf('://')>-1){window.open(a.href,'_blank','noopener');}
  else{window.location.href=a.href;}
  hide();
 }
});
document.addEventListener('click',function(e){
 if(!input.contains(e.target)&&!box.contains(e.target)) hide();
});
return true;
}
// The search box lives in the sidebar, which nav.js builds on DOMContentLoaded. In the bundle (site.<hash>.js,
// loaded in <head>) this file's listener is registered before initChrome() queues the sidebar build, so on
// DOMContentLoaded the box may not exist yet: keep trying at each later stage until it does.
function _boot(){
 if(_initSearch()) return;
 if(document.readyState!=='complete') window.addEventListener('load',_boot,{once:true});
 else setTimeout(function(){_initSearch();},0);
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',_boot);
else _boot();
})();
