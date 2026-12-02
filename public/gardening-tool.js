(function(){
var seedEl=document.getElementById('gd-seed'),
    c1El=document.getElementById('gd-c1'),
    c2El=document.getElementById('gd-c2'),
    c2wrap=document.getElementById('gd-c2-wrap'),
    c1Label=document.getElementById('gd-c1-label'),
    hint=document.getElementById('gd-hint'),
    out=document.getElementById('gd-results'),
    countEl=document.getElementById('gd-count');

if(!seedEl||typeof GD==='undefined') return;

// GD.seeds[id] = [name, item id, two crystals?, own element]
Object.keys(GD.seeds).forEach(function(sid){
  var o=document.createElement('option');
  o.value=sid;o.textContent=GD.seeds[sid][0];seedEl.appendChild(o);
});

function fill(el){
  el.innerHTML='';
  GD.elems.forEach(function(name,i){
    var o=document.createElement('option');
    o.value=i;o.textContent=name==='None'?'None (skip)':name;el.appendChild(o);
  });
}
fill(c1El);fill(c2El);

// same markup as page_template.icon_html: GD.icons[id] = [sheet, col, row]
function icon(iid){var p=(GD.icons||{})[iid];if(!p)return'';return '<span class="icon" style="--ic:'+p[1]+';--ir:'+p[2]+';--isz:20px'+(p[0]?';--is:'+p[0]:'')+'"></span> ';}

function msg(t){out.innerHTML='<tr><td colspan="3" style="color:var(--ink-faint);text-align:center;padding:18px">'+t+'</td></tr>';}

function update(){
  var sid=seedEl.value;
  if(!sid){msg('Select a seed to begin');c2wrap.style.display='none';c1Label.textContent='Crystal';countEl.textContent='';hint.textContent='';return;}
  var seed=GD.seeds[sid], two=seed[2];
  c2wrap.style.display=two?'':'none';
  c1Label.textContent=two?'2nd crystal':'Crystal';
  var c2=two?c2El.value:'0';
  hint.textContent=(two?'Feed the 1st crystal at the first sprouts and the 2nd at the second sprouts. ':'Feed the crystal at the second sprouts. ')+
    seed[0]+' are '+GD.elems[seed[3]]+'; a '+GD.elems[seed[3]]+' crystal pushes the result down its list.';
  var rows=GD.results[sid+'-'+c1El.value+'-'+c2]||[];
  if(!rows.length){msg('No results for this mix');countEl.textContent='';return;}
  countEl.textContent=rows.length+(rows.length===1?' result':' results');
  var html='';
  rows.forEach(function(r){
    var iid=r[0],q=r[1]===r[2]?r[1]:r[1]+'–'+r[2],pct=r[3];
    var name=GD.items[iid]||('Item #'+iid);
    var cell=(GD.nolink||[]).indexOf(iid)>=0?name:'<a href="/item/'+iid+'" data-item="'+iid+'" class="icon-link">'+icon(iid)+name+'</a>';
    html+='<tr><td>'+cell+'</td>'+
      '<td class="num">'+q+'</td>'+
      '<td class="num pct"><span class="gd-bar" style="width:'+Math.max(2,Math.round(pct*0.6))+'px"></span>'+Math.round(pct)+'%</td></tr>';
  });
  out.innerHTML=html;
}

seedEl.addEventListener('change',function(){c1El.value='0';c2El.value='0';update();});
c1El.addEventListener('change',update);
c2El.addEventListener('change',update);
update();
})();
