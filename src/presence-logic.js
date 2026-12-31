// Isolated logic. Input is a verified roster from the private Presence service.
// Do not use for production until the identity schema and RH mapping are confirmed.
const MINUTE=60000, GAP=90000;
const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function parisParts(at){
 const p=Object.fromEntries(fmt.formatToParts(new Date(at)).map(x=>[x.type,x.value]));
 return {day:`${p.year}-${p.month}-${p.day}`,minute:+p.hour*60 + +p.minute};
}
export function localHour(day,h){
 let t=Date.parse(day+'T'+String(h).padStart(2,'0')+':00:00Z');
 for(let i=0;i<3;i++){const p=parisParts(t);t+=(Date.parse(day)-Date.parse(p.day))+(h*60-p.minute)*MINUTE;}
 return t;
}
export function due(now,lastAttempt){
 // All day, at most one attempt per minute; no dependency on operations votes.
 return Math.floor(now/MINUTE)!==Math.floor((lastAttempt??-MINUTE)/MINUTE);
}
function resolved(mapping){
 const reverse=new Map();
 for(const [discord,game] of Object.entries(mapping)){
  if(typeof game!=='string'||!game)continue;
  const g=game.toLowerCase();reverse.set(g,reverse.has(g)?null:discord);
 }
 return reverse;
}
export function blank(day){return {day,lastAt:null,firstDaily:{},lastDaily:{},samples:[]};}
export function capture(state,snapshot,mapping,now){
 if(!snapshot?.ok||!Array.isArray(snapshot.gameIds)||!Number.isInteger(snapshot.players)||snapshot.players!==snapshot.gameIds.length)return state;
 // Existing providers omit coverage; they use the original verified full-roster contract.
 // An explicitly partial source can prove a positive observation, never a negative one.
 if(snapshot.coverage!==undefined&&!['full','partial'].includes(snapshot.coverage))return state;
 if(snapshot.source==='kova_staff'&&snapshot.coverage!=='partial')return state;
 const partial=snapshot.coverage==='partial';
 const at=Date.parse(snapshot.updated);
 if(!Number.isFinite(at)||at<now-GAP||at>now+5000||at<= (state.lastAt??-Infinity)||parisParts(at).day!==state.day)return state;
 const ids=[...new Set(snapshot.gameIds.map(g=>String(g).toLowerCase()))];
 if(ids.length!==snapshot.players)return state;
 const r=resolved(mapping);const known=ids.map(g=>r.get(g)).filter(Boolean);
 const next={...state,lastAt:at,firstDaily:{...state.firstDaily},lastDaily:{...state.lastDaily},samples:[...state.samples]};
 for(const id of known){if(!Object.hasOwn(next.firstDaily,id))next.firstDaily[id]=at;next.lastDaily[id]=at;}
 const start=localHour(state.day,21),end=localHour(state.day,22);
 if(at>=start-GAP&&at<=end+GAP)next.samples.push({at,ids:known,...(partial?{partial:true}:{})});
 return next;
}
function near(samples,time){
 const previous=samples.filter(s=>s.at<=time&&time-s.at<=GAP).at(-1);
 return previous??samples.find(s=>s.at>time&&s.at-time<=GAP)??null;
}
export function report(state,operation,mapping,now){
 // No report when cancelled/pending/unavailable; final frozen Discord votes only.
 if(operation?.status!=='confirmed'||!operation.final||!Array.isArray(operation.members))return null;
 const start=localHour(state.day,21),end=localHour(state.day,22);
 if(now<start)return null;
 const a=near(state.samples,start),b=now>=end?near(state.samples,end):null;
 const during=state.samples.filter(s=>s.at>=start&&s.at<=end);
 const partial=!!(a?.partial||b?.partial||during.some(s=>s.partial));
 const complete=!partial&&now>=end+GAP&&a&&b&&during.length>0&&during[0].at-start<=GAP&&end-during.at(-1).at<=GAP&&during.every((s,i)=>!i||s.at-during[i-1].at<=GAP);
 const reverse=resolved(mapping);
 const status=(snap,id)=>snap?snap.ids.includes(id)?'online':snap.partial?'unknown':'not_observed':'unknown';
 return {day:state.day,startSample:a?.at??null,endSample:b?.at??null,complete:!!complete,partial,rows:operation.members.map(v=>{
 const id=String(v.id),g=mapping[id],valid=typeof g==='string'&&reverse.get(g.toLowerCase())===id;
 const first=during.find(s=>s.ids.includes(id))?.at??null;
 // Only count adjacent observations with a small gap and presence at both ends.
 // This is an estimate within the operation window, not precise session duration.
 let observedMs=0;
 if(valid)for(let i=1;i<during.length;i++){
  const prev=during[i-1],next=during[i],gap=next.at-prev.at;
  if(gap>0&&gap<=GAP&&prev.ids.includes(id)&&next.ids.includes(id))observedMs+=gap;
 }
 return {id,name:v.name,unit:v.unit,units:v.units,vote:v.vote,withdrawalAuthorized:!!v.withdrawalAuthorized,observedMinutes:valid?Math.floor(observedMs/MINUTE):null,dayFirst:valid?state.firstDaily[id]??null:null,firstOperation:valid?first:null,
 start:valid?status(a,id):'unmapped',end:valid?status(b,id):'unmapped',
 attendance:!valid?'unmapped':first!==null||a?.ids.includes(id)||b?.ids.includes(id)?'observed':complete?'not_observed':'unknown'};
 })};
}
