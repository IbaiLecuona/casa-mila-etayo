(()=>{
const one=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const menu=one('#menu'),toggle=one('header button'),header=one('header');
function setMenu(open){
menu.classList.toggle('open',open);
toggle.setAttribute('aria-expanded',String(open));
}
toggle.onclick=()=>setMenu(!menu.classList.contains('open'));
document.addEventListener('click',e=>{
if(menu.classList.contains('open')&&!toggle.contains(e.target))setMenu(false);
});
document.addEventListener('keydown',e=>{
if(e.key==='Escape'&&menu.classList.contains('open')){setMenu(false);toggle.focus()}
});
header.addEventListener('focusout',e=>{if(e.relatedTarget&&!header.contains(e.relatedTarget))setMenu(false)});
const grid=one('.realgrid'),photos=all('.photo'),filters=all('.filters button'),viewer=one('#viewer');
const enlarged=one('#viewer img'),count=one('#viewer p');
let active=photos,index=0,start=null,generation=0;
function show(i){
index=(i+active.length)%active.length;
const target=active[index],thumb=target.querySelector('img');
const lo=thumb.src;
const hi=target.dataset.full||lo;
const id=++generation;
enlarged.alt=thumb.alt;
enlarged.src=lo;
count.textContent=(index+1)+' / '+active.length;
if(hi===lo)return;
const full=new Image();
full.decoding='async';
full.onload=async()=>{
try{await full.decode()}catch{}
if(generation===id)enlarged.src=hi;
};
full.src=hi;
}
for(const button of filters)button.onclick=()=>{
const group=button.dataset.filter;
for(const f of filters)f.setAttribute('aria-pressed',String(f===button));
active=photos.filter(p=>{
p.hidden=group!=='all'&&p.dataset.group!==group;
return !p.hidden;
});
};
grid.onclick=e=>{
const b=e.target.closest('.photo');
if(!b||b.hidden)return;
show(active.indexOf(b));
viewer.showModal();
};
one('#viewer .close').onclick=()=>viewer.close();
one('#viewer .prev').onclick=()=>show(index-1);
one('#viewer .next').onclick=()=>show(index+1);
viewer.onclose=()=>{generation++;enlarged.removeAttribute('src');start=null};
viewer.onkeydown=e=>{
if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
e.preventDefault();
show(index+(e.key==='ArrowRight'?1:-1));
}
};
viewer.onclick=e=>{
if(e.target!==viewer)return;
const r=viewer.getBoundingClientRect();
if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)viewer.close();
};
enlarged.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
enlarged.addEventListener('touchcancel',()=>{start=null},{passive:true});
enlarged.addEventListener('touchend',e=>{
if(!start)return;
const p=e.changedTouches[0],x=p.clientX-start.clientX,y=p.clientY-start.clientY;
if(Math.abs(x)>46&&Math.abs(x)>1.5*Math.abs(y))show(index+(x<0?1:-1));
start=null;
},{passive:true});
const mapButton=one('button.map');
if(mapButton)mapButton.onclick=()=>{
const frame=document.createElement('iframe');
frame.title='Mapa de Etayo';
frame.src=mapButton.dataset.map;
frame.referrerPolicy='no-referrer-when-downgrade';
mapButton.parentElement.replaceWith(frame);
frame.focus();
};
})();