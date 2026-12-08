import { Resvg } from "@resvg/resvg-wasm";
import { ensureWasm } from "./render-init.js";
import font from "../BarlowCondensed-Bold.ttf";
// INTF V1.5.2 — limitation API et cache.
const GUILD = '1338461153847672856';
const CHANNEL = '1338477741812486186';
const ANNOUNCEMENTS = '1579832656714137611';
const STATS = '1579829545823895732';
const ROLES = { GM:'1338482672951103498', ALPHA:'1392437558067073075', BRAVO:'1374287046054772827', U0:'1545044324998185030' };
const INTF = '1338770019798089749';
const API = 'https://discord.com/api/v10';
const fmt = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function local(ms=Date.now()){const p=Object.fromEntries(fmt.formatToParts(ms).map(x=>[x.type,x.value]));return {day:`${p.year}-${p.month}-${p.day}`,minute:+p.hour*60 + +p.minute};}
function add(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function dateLabel(day){return new Intl.DateTimeFormat('fr-FR',{timeZone:'UTC',weekday:'long',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(day+'T12:00:00Z'));}
function weekday(day){return new Date(day+'T12:00:00Z').getUTCDay();}
function instant(day,h){let t=Date.parse(`${day}T${String(h).padStart(2,'0')}:00:00Z`);for(let i=0;i<3;i++){const p=local(t);t+= (Date.parse(day+'T00:00:00Z')-Date.parse(p.day+'T00:00:00Z'))+(h*60-p.minute)*60000;}return t;}
// File d'attente commune aux requêtes opérationnelles (hors accusés de réception).
let requestTail=Promise.resolve(), nextRequest=0;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function discordFetch(url,options){
  const task=requestTail.catch(()=>{}).then(async()=>{
    for(let attempt=0;attempt<5;attempt++){
      await sleep(Math.max(0,nextRequest-Date.now()));
      const r=await fetch(url,options);
      nextRequest=Date.now()+250;
      if(r.headers.get('X-RateLimit-Remaining')==='0'){
        const delay=Number(r.headers.get('X-RateLimit-Reset-After'));
        if(Number.isFinite(delay))nextRequest=Math.max(nextRequest,Date.now()+delay*1000+100);
      }
      if(r.status!==429||attempt===4)return r;
      const data=await r.json().catch(()=>({}));
      const delay=Number(data.retry_after??r.headers.get('Retry-After')??1);
      nextRequest=Math.max(nextRequest,Date.now()+Math.max(250,Number.isFinite(delay)?delay*1000+150:1150));
      console.log('INTF Discord : attente automatique après 429');
    }
  });
  requestTail=task.then(()=>{},()=>{});return task;
}
async function api(env,path,method='GET',body){const r=await discordFetch(API+path,{method,headers:{Authorization:`Bot ${env.DISCORD_TOKEN}`,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok){const e=Error(`Opérations Discord ${r.status} ${method} ${path}: ${(await r.text()).slice(0,250)}`);e.status=r.status;throw e;}return r.status===204?null:r.json();}
const msgPath=`/channels/${CHANNEL}/messages`;
async function post(env,content,users=[],roles=[]){return api(env,`/channels/${ANNOUNCEMENTS}/messages`,'POST',{content,allowed_mentions:{parse:[],users,roles}});}
async function fetchRoster(env){let after='0',out=[];for(;;){const page=await api(env,`/guilds/${GUILD}/members?limit=1000&after=${after}`);out.push(...page.filter(m=>!m.user.bot));if(page.length<1000)return out;after=page.at(-1).user.id;}}
let rosterCache=null, rosterUntil=0, rosterPending=null;
const liveMembers=new Map();
export function invalidateRoster(){rosterUntil=0;liveMembers.clear();}
async function roster(env){
  if(rosterCache&&Date.now()<rosterUntil)return rosterCache;
  if(!rosterPending)rosterPending=fetchRoster(env).then(rows=>{rosterCache=rows;rosterUntil=Date.now()+60000;return rows;}).finally(()=>{rosterPending=null;});
  return rosterPending;
}
const checkedMessages=new Map();
async function checkMessage(env,id){
  if(Date.now()-(checkedMessages.get(id)||0)<600000)return;
  await api(env,`${msgPath}/${id}`);checkedMessages.set(id,Date.now());
}
async function report(env,storage,month){const ops=[...(await storage.list({prefix:'op14:'+month})).values()].filter(o=>o.final&&o.status==='confirmed');const rows=new Map();for(const o of ops)for(const m of o.final){const r=rows.get(m.id)||{name:m.name,unit:m.unit,yes:0,no:0,maybe:0,none:0};r.name=m.name;r.unit=m.unit;r[m.vote==='Disponible'?'yes':m.vote==='Absent'?'no':m.vote==='Incertain'?'maybe':'none']++;rows.set(m.id,r);}const lines=[`**INTF — Disponibilités ${month}**`,`${ops.length} opérations confirmées • inscriptions, pas présences réelles.`];for(const unit of Object.keys(ROLES)){lines.push(`\n**${unit}**`);for(const r of [...rows.values()].filter(r=>r.unit===unit).sort((a,b)=>b.yes-a.yes))lines.push(`${r.name.replace(/[\r\n]/g,' ').slice(0,60)} : ${r.yes} dispo / ${r.no} abs. / ${r.maybe} inc. / ${r.none} NR`);}const chunks=[];let chunk='';for(const line of lines){if(chunk.length+line.length>1800){chunks.push(chunk);chunk='';}chunk+=line+'\n';}if(chunk)chunks.push(chunk);const key='report:'+month;const ids=await storage.get(key)||[];for(let i=0;i<chunks.length;i++){const body={content:chunks[i],allowed_mentions:{parse:[]}};if(ids[i])await api(env,`/channels/${STATS}/messages/${ids[i]}`,'PATCH',body);else{const m=await api(env,`/channels/${STATS}/messages`,'POST',body);ids[i]=m.id;await storage.put(key,ids);}}}
const choices=['Disponible','Absent','Incertain'];
const unitsOf=m=>Object.keys(ROLES).filter(k=>(m.roles||[]).map(String).includes(ROLES[k]));
const unitOf=m=>unitsOf(m)[0];
const inUnit=(m,u)=>(m.units||[m.unit]).includes(u);
const locks=new Map();
async function locked(day,fn){const previous=locks.get(day)||Promise.resolve();const next=previous.catch(()=>{}).then(fn);locks.set(day,next);try{return await next;}finally{if(locks.get(day)===next)locks.delete(day);}}
async function snapshot(env,storage,day){const votes=await storage.list({prefix:`vote14:${day}:`});return (await roster(env)).map(m=>liveMembers.get(m.user.id)||m).filter(unitOf).map(m=>({id:m.user.id,name:m.nick||m.user.global_name||m.user.username,unit:unitOf(m),units:unitsOf(m),vote:votes.get(`vote14:${day}:${m.user.id}`)||'Sans réponse'}));}
function render(day,o,s){
  const gm=s.some(m=>inUnit(m,'GM')&&m.vote==='Disponible');
  const closed=o.status==='cancelled'||!!o.final;
  const status=o.status==='cancelled'?'🔴 ANNULÉE':o.final?'🔒 INSCRIPTIONS CLÔTURÉES':o.status==='confirmed'?'🟢 CONFIRMÉE':gm?'🟢 GM disponible — confirmation à 18h':'🟠 EN ATTENTE DE GM';
  const counts=a=>choices.map(v=>a.filter(m=>m.vote===v).length);
  const [yes,no,maybe]=counts(s);
  const labels={GM:'🎮 GAME MASTER',ALPHA:'🛡️ ALPHA — LES GARDIENS',BRAVO:'🐺 BRAVO — LES LOUPS',U0:'🎓 U0 — CENTRE DE FORMATION'};
  const fields=Object.keys(ROLES).map(u=>{
    const members=s.filter(m=>inUnit(m,u)),[y,n,m]=counts(members);
    const names=members.filter(m=>m.vote==='Disponible').map(m=>`<@${m.id}>`);
    let list='';for(const name of names){if(list.length+name.length+1>850){list+=' …';break;}list+=(list?' ':'')+name;}
    return {name:labels[u],value:`🟢 **${y}** dispo  •  🔴 **${n}** abs.  •  🟠 **${m}** inc.\n${list||'*Aucun disponible*'}`,inline:false};
  });
  return {content:`<@&${INTF}>`,allowed_mentions:{parse:[]},embeds:[{
    author:{name:'INTF • COMMANDEMENT OPÉRATIONNEL'},
    title:weekday(day)===3?'OPÉRATION MAJEURE — LORE':'OPÉRATION SECONDAIRE',
    description:`📅 **${new Intl.DateTimeFormat('fr-FR',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date(day+'T12:00:00Z')).toUpperCase()}** • **21H00**\n${status}\n━━━━━━━━━━━━━━━━━━━━`,
    color:o.status==='cancelled'?0xb71c1c:0xc6a04b,
    fields:[{name:'🟢 Disponibles',value:`**${yes}**`,inline:true},{name:'🔴 Absents',value:`**${no}**`,inline:true},{name:'🟠 Incertains',value:`**${maybe}**`,inline:true},...fields],
    footer:{text:'International Nations Task Force • Confirmation à 18h00 • Heure de Paris'}
  }],components:[{type:1,components:choices.map((v,i)=>({type:2,style:[3,4,2][i],label:v,emoji:{name:['✅','❌','❔'][i]},custom_id:`intf14:${day}:${i}`,disabled:closed}))}]};
}
const xml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
async function dashboard(day,o,s){
 await ensureWasm();
 const major=weekday(day)===3, accent=major?'#D65C59':'#D8B66C';
 const count=(a,v)=>a.filter(m=>m.vote===v).length;
 const gm=s.some(m=>inUnit(m,'GM')&&m.vote===choices[0]);
 const status=o.status==='cancelled'?'ANNULEE':o.final?'INSCRIPTIONS CLOTUREES':o.status==='confirmed'?'CONFIRMEE':gm?'GM DISPONIBLE — CONFIRMATION A 18H':'EN ATTENTE DE GM';
 const groups=Object.keys(ROLES).map(u=>({u,all:s.filter(m=>inUnit(m,u))}));
 const names=g=>g.all.filter(m=>m.vote===choices[0]).map(m=>Array.from(m.name.replace(/[\r\n]/g,' ')).slice(0,32).join(''));
 const lines=g=>{const a=names(g);return a.length?Array.from({length:Math.ceil(a.length/2)},(_,i)=>a.slice(i*2,i*2+2)): [['Aucun disponible']];};
 const H=350+groups.reduce((n,g)=>n+108+lines(g).length*42,0)+60;
 const text=(x,y,v,size=24,color='#E9E6DE')=>`<text x="${x}" y="${y}" font-family="Barlow Condensed" font-weight="700" font-size="${size}" fill="${color}">${xml(v)}</text>`;
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${H}"><defs><pattern id="grid" width="54" height="54" patternUnits="userSpaceOnUse"><path d="M54 0H0V54" fill="none" stroke="#A58D58" stroke-opacity=".12"/></pattern><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#1C2425"/><stop offset="1" stop-color="#090C10"/></linearGradient></defs><rect width="1080" height="${H}" fill="url(#bg)"/><rect width="1080" height="${H}" fill="url(#grid)"/>`;
 for(let j=0;j<12;j++)svg+=`<ellipse cx="950" cy="180" rx="${70+j*32}" ry="${40+j*23}" transform="rotate(-28 950 180)" fill="none" stroke="${accent}" stroke-opacity=".09"/>`;
 svg+=`<rect x="22" y="22" width="1036" height="${H-44}" rx="12" fill="none" stroke="${accent}" stroke-opacity=".7"/>`;
 svg+=text(48,65,'INTF  /  COMMANDEMENT OPERATIONNEL',26,accent)+text(48,125,major?'OPERATION MAJEURE — LORE':'OPERATION SECONDAIRE',54)+text(48,170,dateLabel(day).toUpperCase()+'  •  21H00 PARIS',30)+text(48,211,status,26,o.status==='cancelled'?'#EF7777':o.status==='confirmed'?'#7AD9A0':accent);
 choices.forEach((v,i)=>{const x=48+i*334,c=['#7AD9A0','#EF7777','#E8B96B'][i];svg+=`<rect x="${x}" y="235" width="316" height="100" rx="8" fill="#11191D" stroke="${c}" stroke-opacity=".5"/>`+text(x+18,280,count(s,v),52,c)+text(x+90,282,['DISPONIBLES','ABSENTS','INCERTAINS'][i],25,c);});
 let y=350;const labels={GM:'GAME MASTER',ALPHA:'ALPHA — LES GARDIENS',BRAVO:'BRAVO — LES LOUPS',U0:'U0 — CENTRE DE FORMATION'};
 for(const g of groups){const ls=lines(g),h=98+ls.length*42;svg+=`<rect x="48" y="${y}" width="984" height="${h}" rx="8" fill="#10171B" fill-opacity=".94" stroke="#414745"/><rect x="48" y="${y}" width="5" height="${h}" fill="${accent}"/>`+text(68,y+33,labels[g.u],35,accent);choices.forEach((v,i)=>svg+=text(670+i*115,y+33,['D ','A ','I '][i]+count(g.all,v),32,['#7AD9A0','#EF7777','#E8B96B'][i]));svg+=text(68,y+61,'PERSONNEL DISPONIBLE',18,'#A7A9A3');ls.forEach((row,i)=>row.forEach((n,j)=>svg+=text(68+j*490,y+100+i*42,n,32)));y+=h+10;}
 svg+=text(48,H-30,'INTERNATIONAL NATIONS TASK FORCE  /  CONFIRMATION 18H00',21,accent)+'</svg>';
 const r=new Resvg(svg,{font:{fontBuffers:[new Uint8Array(font)],loadSystemFonts:false,defaultFontFamily:'Barlow Condensed'}});let img;try{img=r.render();return new Uint8Array(img.asPng());}finally{img?.free();r.free();}
}
async function sendDashboard(env,path,method,day,o,s){
 const body=render(day,o,s);if(method==='POST'){body.allowed_mentions={parse:[],roles:[INTF]};body.nonce=`intf153-${day}`;body.enforce_nonce=true;}
 let png;try{png=await dashboard(day,o,s);}catch(e){console.error('INTF image — secours texte',e.message);return api(env,path,method,{...body,attachments:[]});}
 const fallback=body.embeds[0];body.embeds=[];body.content+=`\n**${fallback.title}** • ${dateLabel(day)} • 21h00`;body.attachments=[{id:0,filename:'operation.png'}];
 const form=new FormData();form.append('payload_json',JSON.stringify(body));form.append('files[0]',new Blob([png],{type:'image/png'}),'operation.png');
 const r=await discordFetch(API+path,{method,headers:{Authorization:`Bot ${env.DISCORD_TOKEN}`},body:form});if(!r.ok){const e=Error(`Image Discord ${r.status}: ${(await r.text()).slice(0,250)}`);e.status=r.status;throw e;}return r.json();
}
async function refresh(env,storage,day,o,s){
 const signature=JSON.stringify([o.message,o.status,!!o.final,s.map(m=>[m.id,m.name,m.units||[m.unit],m.vote]).sort((a,b)=>a[0].localeCompare(b[0]))]);
 const key='render154:'+day;
 if(await storage.get(key)===signature)return;
 await sendDashboard(env,`${msgPath}/${o.message}`,'PATCH',day,o,s);
 await storage.put(key,signature);
}
async function create14(env,storage,day,o){const old=await storage.get('op:'+day);if(old?.message&&!o.imported){try{const m=await api(env,`${msgPath}/${old.message}`);for(const a of m.poll?.answers||[]){let after='0';for(;;){const p=await api(env,`${msgPath}/${old.message}/polls/${a.answer_id}/answers?limit=100&after=${after}`);if(choices.includes(a.poll_media.text))for(const u of p.users)await storage.put(`vote14:${day}:${u.id}`,a.poll_media.text);if(p.users.length<100)break;after=p.users.at(-1).id;}}}catch(e){if(e.status!==404)throw e;console.log('Ancien sondage supprimé :',day);}o.imported=true;await storage.put('op14:'+day,o);}
const s=await snapshot(env,storage,day);if(!o.message){const m=await sendDashboard(env,msgPath,'POST',day,o,s);o.message=m.id;o.layout154=true;await storage.put('op14:'+day,o);}
if(old&&!o.cleaned){for(const [path,id] of [[`${msgPath}/`,old.message],[`/guilds/${GUILD}/scheduled-events/`,old.event]]){if(!id)continue;try{await api(env,path+id,'DELETE');}catch(e){if(e.status!==404)throw e;}}o.cleaned=true;await storage.put('op14:'+day,o);}}
async function callback(i,body){const r=await fetch(`${API}/interactions/${i.id}/${i.token}/callback`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error(`Interaction Discord ${r.status}`);}
export async function handleVote(env,storage,i){const match=/^intf14:(\d{4}-\d{2}-\d{2}):([012])$/.exec(i.data?.custom_id||'');if(i.type!==3||!match||i.guild_id!==GUILD||i.channel_id!==CHANNEL)return;const [,day,n]=match;const m=i.member;const now=local();if(!m||!unitOf(m)||day<now.day||(day===now.day&&now.minute>=1260)){await callback(i,{type:4,data:{content:'Vote fermé ou rôle opérationnel requis.',flags:64}});return;}await callback(i,{type:6});liveMembers.set(m.user.id,m);await locked(day,async()=>{const o=await storage.get('op14:'+day);if(!o||o.message!==i.message.id||o.status==='cancelled'||o.final)return;await storage.put(`vote14:${day}:${m.user.id}`,choices[+n]);await storage.put(`dirty152:${day}`,true);const s=await snapshot(env,storage,day);await refresh(env,storage,day,o,s);await storage.delete(`dirty152:${day}`);});}
// Reset unique, limité aux inscriptions encore ouvertes de la semaine du 7 décembre.
async function reset153(env,storage,day,minute){
 const key='reset153:2026-12-07';
 if(await storage.get(key))return false;
 if(day<'2026-12-07'||day>'2026-12-13'){await storage.put(key,true);return false;}
 for(let d=day;d<='2026-12-13';d=add(d,1)){
  if(d===day&&minute>=1080)continue;
  const done=key+':'+d;
  if(await storage.get(done))continue;
  await locked(d,async()=>{
   const o=await storage.get('op14:'+d)||{};
   if(o.final||o.status){await storage.put(done,true);return;}
   const pending=done+':pending';
   let state=await storage.get(pending);
   if(!state){state={oldMessage:o.message||null};await storage.put(pending,state);}
   if(state.oldMessage){try{await api(env,`${msgPath}/${state.oldMessage}`,'DELETE');}catch(e){if(e.status!==404)throw e;}}
   // Clear only this day's votes, never historical reports or session.
   const votes=await storage.list({prefix:`vote14:${d}:`});
   const keys=[...votes.keys()];for(let j=0;j<keys.length;j+=100)await storage.delete(keys.slice(j,j+100));
   await storage.delete('render152:'+d);await storage.delete('dirty152:'+d);
   await storage.put('op14:'+d,{imported:true,cleaned:false});
   await storage.put(done,true);
   await storage.delete(pending);
  });
  return true;
 }
 await storage.put(key,true);return false;
}
export async function operationsTick(env,storage){const {day,minute}=local();const dow=weekday(day),monday=add(day,-((dow+6)%7));
// V1.5.5 : rappel prioritaire, aucune réinitialisation des votes.
if(minute>=720&&minute<1080&&!await storage.get('weekly-reminder:'+day)){await post(env,`<@&${INTF}> 📢 **Rappel — disponibilités**\nMerci de voter dans <#${CHANNEL}>. Sans GM disponible à 18h00, l’opération sera annulée.`,[],[INTF]);await storage.put('weekly-reminder:'+day,true);}

await locked(day,async()=>{const o=await storage.get('op14:'+day);if(!o?.message)return;try{await checkMessage(env,o.message);}catch(e){if(e.status!==404)throw e;delete o.message;await storage.put('op14:'+day,o);if(minute<1260)await create14(env,storage,day,o);else return;}let s;const get=async()=>s??=await snapshot(env,storage,day);if(minute>=1020&&minute<1080&&!o.reminded){if(!(await get()).some(m=>inUnit(m,'GM')&&m.vote==='Disponible'))await post(env,`<@&${ROLES.GM}> Aucun GM disponible pour ce soir.`,[],[ROLES.GM]);o.reminded=true;await storage.put('op14:'+day,o);}
if(minute>=1080&&minute<1260&&o.status!=='cancelled'){const yes=(await get()).some(m=>inUnit(m,'GM')&&m.vote==='Disponible');const status=yes?'confirmed':'cancelled';if(o.status!==status){o.status=status;o.announced=false;await storage.put('op14:'+day,o);}}
if(o.status&&!o.announced){await refresh(env,storage,day,o,await get());await post(env,`<@&${INTF}> ${o.status==='confirmed'?'🟢 Opération confirmée — 21h00':'🔴 Opération annulée : aucun GM disponible. Aucune absence comptabilisée.'} — ${dateLabel(day)}`,[],[INTF]);o.announced=true;await storage.put('op14:'+day,o);}
if(o.status==='confirmed'&&minute>=1230&&minute<1260&&!o.lastReminder){const ids=(await get()).filter(m=>m.vote==='Disponible').map(m=>m.id);for(let i=0;i<ids.length;i+=50){const g=ids.slice(i,i+50);await post(env,`⏰ Opération à 21h00 : ${g.map(id=>`<@${id}>`).join(' ')}`,g);}o.lastReminder=true;await storage.put('op14:'+day,o);}
if(minute>=1260&&!o.final&&o.status!=='cancelled'){o.status=o.status||'cancelled';o.final=await get();await storage.put('op14:'+day,o);await refresh(env,storage,day,o,o.final);}});
if(dow!==1||minute>=480){for(let i=0;i<7;i++){const d=add(monday,i);if(d<day||(d===day&&minute>=1260))continue;const o=await storage.get('op14:'+d)||{};if(o.message){try{await checkMessage(env,o.message);}catch(e){if(e.status!==404)throw e;delete o.message;await storage.put('op14:'+d,o);}}if(o.message&&o.cleaned&&(!o.layout154||await storage.get(`dirty152:${d}`)||(!o.final&&o.status!=='cancelled'&&Date.now()-(o.rolesChecked154||0)>300000))){await locked(d,async()=>{const saved=await storage.get('op14:'+d);if(!saved?.message)return;await refresh(env,storage,d,saved,await snapshot(env,storage,d));saved.layout154=true;saved.rolesChecked154=Date.now();await storage.put('op14:'+d,saved);await storage.delete(`dirty152:${d}`);});return;}if(!o.message||!o.cleaned){await locked(d,async()=>{await create14(env,storage,d,await storage.get('op14:'+d)||{});const saved=await storage.get('op14:'+d);saved.cleaned=true;await storage.put('op14:'+d,saved);});return;}}const key='opening14:'+monday;if(!await storage.get(key)){await api(env,msgPath,'POST',{content:`<@&${INTF}> 📅 Les inscriptions de la semaine sont ouvertes ! Merci de voter pour chaque journée restante.`,allowed_mentions:{parse:[],roles:[INTF]}});await storage.put(key,true);}}
if(minute>=1260&&!await storage.get('reported14:'+day)){await report(env,storage,day.slice(0,7));await storage.put('reported14:'+day,true);}}
