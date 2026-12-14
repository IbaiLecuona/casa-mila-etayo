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
let memo=null;
// Return only fixed diagnostic codes, never URLs, error messages or guest data.
class CalendarError extends Error {}
function fail(code){throw new CalendarError(code)}
async function readBooking(value){
 let url;
 try{
  const clean=value.trim().replace(/^BOOKING_ICAL_URL\s*=\s*/,"").replace(/^["'`<]|["'`>]$/g,"").trim();
  url=new URL(clean);
 }catch{fail("CONFIG_URL")}
 if(url.origin!=="https://ical.booking.com"||url.pathname!=="/v1/export"||url.username||url.password||!url.searchParams.get("t")) fail("CONFIG_URL");
 const controller=new AbortController();
 const signal=controller.signal;
 const timer=setTimeout(()=>controller.abort(),8500);
 let response,raw;
 try{
  response=await fetch(url.href,{redirect:"manual",signal,headers:{Accept:"text/calendar, */*;q=0.1"}});
  if(response.status!==200) fail("ICAL_HTTP_"+response.status);
  if(Number(response.headers.get("content-length"))>2097152) fail("ICAL_SIZE");
  raw=await response.text();
 }catch(e){
  if(e instanceof CalendarError) throw e;
  fail(signal.aborted?"ICAL_TIMEOUT":"ICAL_NETWORK");
 }finally{clearTimeout(timer)}
 if(raw.length>2097152) fail("ICAL_SIZE");
 if(!raw.trimStart().startsWith("BEGIN:VCALENDAR")) fail("ICAL_CONTENT");
 try{return {busy:parseCalendar(raw),updated:Date.now()}}
 catch{fail("ICAL_FORMAT")}
}
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path!=="/api/disponibilidad") return env.ASSETS.fetch(request);
  if(request.method!=="GET")return new Response(null,{status:405,headers:{Allow:"GET"}});
  const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
  try{
   if(!env.BOOKING_ICAL_URL) fail("CONFIG_MISSING");
   if(!memo||Date.now()-memo.updated>=600000){
    // Cache only completed data. Keep ongoing I/O scoped to this request.
    const result=await readBooking(env.BOOKING_ICAL_URL);
    if(!memo||result.updated>=memo.updated) memo=result;
   }
   return Response.json(memo,{headers});
  }catch(e){return Response.json({code:e instanceof CalendarError?e.message:"INTERNAL",error:"No se pudo consultar la disponibilidad."},{status:503,headers})}
 }
};
