(()=>{
const root=document.getElementById("disponibilidad"),get=id=>document.getElementById("cal-"+id);
const days=get("days"),zone="Europe/Madrid";
const iso=d=>new Date(d).toISOString().slice(0,10);
const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:zone}).format(new Date());
const fmt=options=>new Intl.DateTimeFormat("es-ES",{timeZone:"UTC",...options});
const full=fmt({dateStyle:"full"}),monthLabel=fmt({month:"long",year:"numeric"});
const stamp=fmt({timeZone:zone,day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
let now=today(),offset=0,data=null,refreshing=false,last=0;
function fresh(){return data && Date.now()-data.updated < 1800000}
function occupied(day){return data.busy.some(([a,b])=>day>=a&&day<b)}
function render(){
 const valid=fresh(),old=now;
 now=today();
 if(now.slice(0,7)!==old.slice(0,7))offset=Math.max(0,offset-1);
 const month=new Date(now.slice(0,7)+"-01T00:00:00Z");
 month.setUTCMonth(month.getUTCMonth()+offset);
 const label=monthLabel.format(month);
 get("month").textContent=label[0].toUpperCase()+label.slice(1);
 get("back").disabled=offset===0;get("forward").disabled=offset===11;
 const gap=(month.getUTCDay()+6)%7,idx=month.getUTCMonth(),frag=document.createDocumentFragment();
 while(month.getUTCMonth()===idx){
  const day=iso(month),past=day<now,blocked=valid && occupied(day);
  const el=document.createElement("span");
  el.textContent=month.getUTCDate();
  if(month.getUTCDate()===1)el.style.gridColumnStart=gap+1;
  el.className=past?"past":blocked?"busy":valid?"free":"unknown";
  const state=past?"Pasado":blocked?"Noche bloqueada":valid?"Sin bloqueo registrado":"Por confirmar";
  if(day===now)el.setAttribute("aria-current","date");
  el.setAttribute("role","img");
  el.setAttribute("aria-label",full.format(month)+". "+state);
  frag.append(el);
  month.setUTCDate(month.getUTCDate()+1);
 }
 days.replaceChildren(frag);
 get("stamp").textContent=valid ? "Última actualización · "+stamp.format(data.updated)+" (Madrid)" : "No hemos podido actualizar el calendario. Confirma las fechas por teléfono o WhatsApp.";
 get("open").textContent=valid?"Sin bloqueo":"Por confirmar";
 get("open").className=valid?"":"unknown";
}
get("back").onclick=()=>{offset--;render()};
get("forward").onclick=()=>{offset++;render()};
root.querySelector(".cal-panel").hidden=false;
async function sync(){
 if(document.hidden||refreshing)return;
 if(location.protocol==="file:"||Date.now()-last<60000){
  if(now!==today()||!fresh())render();
  return;
 }
 last=Date.now();refreshing=true;
 try{
  const res=await fetch("/api/disponibilidad",{cache:"no-store",signal:AbortSignal.timeout(11000)});
  if(!res.ok)throw Error();
  const next=await res.json();
  if(!Number.isFinite(next.updated)||!Array.isArray(next.busy)||!next.busy.every(p=>Array.isArray(p)&&p.length===2&&p.every(d=>/^\d{4}-\d\d-\d\d$/.test(d))&&p[0]<p[1]))throw Error();
  if(next.updated>Date.now()+300000)throw Error();
  data=next;
 }catch{data=null}
 finally{refreshing=false;render()}
}
render();sync();document.addEventListener("visibilitychange",sync);setInterval(sync,600000);
})();
