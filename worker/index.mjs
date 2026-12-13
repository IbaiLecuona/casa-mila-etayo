// Only date ranges can leave the server.
function invalid(){throw Error("Calendario no válido")}
function day(raw){
 if(!/^\d{8}$/.test(raw)) invalid();
 const iso=raw.slice(0,4)+"-"+raw.slice(4,6)+"-"+raw.slice(6);
 if(!Number.isFinite(Date.parse(iso)) || new Date(iso).toISOString().slice(0,10)!==iso) invalid();
 return iso;
}
export function parseCalendar(raw){
 const lines=raw.replace(/^\uFEFF/,"").trim().replace(/\r?\n[ \t]/g,"").split(/\r?\n/);
 if(lines.shift()!=="BEGIN:VCALENDAR"||lines.pop()!=="END:VCALENDAR"||!lines.includes("VERSION:2.0")) invalid();
 const ranges=[];
 let event=null;
 for(const line of lines){
  if(line==="BEGIN:VEVENT"){if(event) invalid();event={};continue}
  if(line==="END:VEVENT"){
   if(!event) invalid();
   if(!event.skip){
    const a=day(event.DTSTART),b=day(event.DTEND);
    if(a>=b) invalid();
    ranges.push([a,b]);
   }
   event=null;
   continue;
  }
  if(/^BEGIN:(?:VCALENDAR|VFREEBUSY)|^END:VCALENDAR|^METHOD:CANCEL/i.test(line)) invalid();
  if(!event) continue;
  if(/^(?:STATUS:CANCELLED|TRANSP:TRANSPARENT)$/i.test(line)) event.skip=true;
  if(/^(?:RRULE|EXRULE|RDATE|EXDATE|RECURRENCE-ID)[:;]/i.test(line)) invalid();
  const match=/^(DTSTART|DTEND)(?:;VALUE=DATE)?:(\d{8})$/i.exec(line);
  if(match){
   const key=match[1].toUpperCase();
   if(event[key]) invalid();
   event[key]=match[2];
  }
 }
 if(event) invalid();
 const merged=[];
 for(const [a,b] of ranges.sort()){
  const last=merged.at(-1);
  if(last && a<=last[1]){if(last[1]<b) last[1]=b}
  else merged.push([a,b]);
 }
 return merged;
}
let memo=null,pending=null;
async function readBooking(value){
 const url=new URL(value);
 if(url.origin!=="https://ical.booking.com"||url.pathname!=="/v1/export"||url.username||url.password||!url.searchParams.get("t")) invalid();
 const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(8000),headers:{Accept:"text/calendar, */*;q=0.1"}});
 if(response.status!==200||Number(response.headers.get("content-length"))>2097152) invalid();
 const raw=await response.text();
 if(raw.length>2097152) invalid();
 return {busy:parseCalendar(raw),updated:Date.now()};
}
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path!=="/api/disponibilidad") return env.ASSETS.fetch(request);
  if(request.method!=="GET")return new Response(null,{status:405,headers:{Allow:"GET"}});
  const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
  try{
   if(!env.BOOKING_ICAL_URL) invalid();
   if(!memo||Date.now()-memo.updated>=600000){
    pending??=readBooking(env.BOOKING_ICAL_URL).finally(()=>{pending=null});
    memo=await pending;
   }
   return Response.json(memo,{headers});
  }catch{return Response.json({error:"No se pudo consultar la disponibilidad."},{status:503,headers})}
 }
};
