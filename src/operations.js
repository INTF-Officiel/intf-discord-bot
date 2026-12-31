import { voteClosed, withdrawalKey, withdrawalRoles, canDecide, decideWithdrawal } from "./withdrawal.js";
import { Resvg } from "@resvg/resvg-wasm";
import { ensureWasm } from "./render-init.js";
import briefing from "../briefing.png";
import font from "../BarlowCondensed-Bold.ttf";
import { GM_CONFIRM_CHANNEL, requestGMConfirmations, parseGMConfirmation, isAuthorizedGM, recordGMConfirmation, confirmationResult } from "./gm-confirmation.js";
// INTF V1.5.7 — briefing immersif.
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
async function post(env,content,users=[],roles=[],nonce){return api(env,`/channels/${ANNOUNCEMENTS}/messages`,'POST',{content,allowed_mentions:{parse:[],users,roles},...(nonce?{nonce,enforce_nonce:true}:{})});}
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
async function report(env,storage,month){const ops=[...(await storage.list({prefix:'op14:'+month})).values()].filter(o=>o.final&&o.status==='confirmed');const rows=new Map();for(const o of ops)for(const m of o.final){const r=rows.get(m.id)||{name:m.name,unit:m.unit,yes:0,no:0,maybe:0,none:0};r.name=m.name;r.unit=m.unit;r[m.vote==='Disponible'?'yes':m.vote==='Absent'?'no':m.vote==='Incertain'?'maybe':'none']++;rows.set(m.id,r);}const lines=[`**INTF — Disponibilités ${month}**`,`${ops.length} opérations confirmées • inscriptions, pas présences réelles.`];for(const unit of Object.keys(ROLES)){lines.push(`\n**${unit}**`);for(const r of [...rows.values()].filter(r=>r.unit===unit).sort((a,b)=>b.yes-a.yes))lines.push(`${r.name.replace(/[\r\n]/g,' ').slice(0,60)} : ${r.yes} dispo / ${r.no} abs. / ${r.maybe} inc. / ${r.none} NR`);}const chunks=[];let chunk='';for(const line of lines){if(chunk.length+line.length>1800){chunks.push(chunk);chunk='';}chunk+=line+'\n';}if(chunk)chunks.push(chunk);const key='report:'+month;const ids=await storage.get(key)||[];for(let i=0;i<chunks.length;i++){const body={content:chunks[i],allowed_mentions:{parse:[]}};if(ids[i]){try{await api(env,`/channels/${STATS}/messages/${ids[i]}`,'PATCH',body);continue;}catch(e){if(e.status!==404)throw e;delete ids[i];await storage.put(key,ids);}}{const m=await api(env,`/channels/${STATS}/messages`,'POST',body);ids[i]=m.id;await storage.put(key,ids);}}}
const choices=['Disponible','Absent','Incertain'];
const unitsOf=m=>Object.keys(ROLES).filter(k=>(m.roles||[]).map(String).includes(ROLES[k]));
const unitOf=m=>unitsOf(m)[0];
const inUnit=(m,u)=>(m.units||[m.unit]).includes(u);
const locks=new Map();
async function locked(day,fn){const previous=locks.get(day)||Promise.resolve();const next=previous.catch(()=>{}).then(fn);locks.set(day,next);try{return await next;}finally{if(locks.get(day)===next)locks.delete(day);}}
async function snapshot(env,storage,day){const votes=await storage.list({prefix:`vote14:${day}:`});const withdrawals=await storage.list({prefix:`withdrawal:v1:${day}:`});return (await roster(env)).map(m=>liveMembers.get(m.user.id)||m).filter(unitOf).map(m=>({id:m.user.id,name:m.nick||m.user.global_name||m.user.username,unit:unitOf(m),units:unitsOf(m),vote:votes.get(`vote14:${day}:${m.user.id}`)||'Sans réponse',withdrawalAuthorized:withdrawals.get(withdrawalKey(day,m.user.id))?.status==='accepted'}));}
const xml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const labels={GM:'GM — GAME MASTER',ALPHA:'ALPHA — LES GARDIENS',BRAVO:'BRAVO — LES LOUPS',U0:'U0 — CENTRE DE FORMATION'};
const cleanName=v=>String(v).replace(/[\r\n]/g,' ').replace(/[@`*_~|<>]/g,'').slice(0,100);
function titleFor(day){return weekday(day)===3?'OPÉRATION MAJEURE — LORE':'OPÉRATION SECONDAIRE';}
function statusFor(o,s){return o.status==='cancelled'?'ANNULÉE':o.final?'INSCRIPTIONS CLÔTURÉES':o.status==='confirmed'?'CONFIRMÉE':s.some(m=>inUnit(m,'GM')&&m.vote===choices[0])?'GM DISPONIBLE — CONFIRMATION À 18H':'EN ATTENTE DE GM';}
function base64(bytes){let out='';for(let i=0;i<bytes.length;i+=8192)out+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(out);}
let backgroundUri;
async function dashboard(day,o,s){
 await ensureWasm();
 const accent=weekday(day)===3?'#FF7770':'#B7D18A';
 const groups=Object.keys(ROLES).map(u=>({u,names:s.filter(m=>inUnit(m,u)&&m.vote===choices[0]).map(m=>cleanName(m.name))}));
 const rows=g=>Math.max(1,Math.ceil(g.names.length/2));
 const extra=groups.reduce((n,g)=>n+Math.max(0,rows(g)-1)*42,0);
 const H=928+extra, screenBottom=680+extra;
 const text=(x,y,v,size=30,color='#F1F4EE')=>`<text x="${x}" y="${y}" font-family="Barlow Condensed" font-weight="700" font-size="${size}" fill="${color}">${xml(v)}</text>`;
 backgroundUri??='data:image/png;base64,'+base64(new Uint8Array(briefing));
 let svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1648" height="${H}"><image xlink:href="${backgroundUri}" width="1648" height="${H}" preserveAspectRatio="none"/><rect x="265" y="76" width="1250" height="${screenBottom-76}" rx="8" fill="#091419" stroke="#587B80" stroke-width="2"/>`;
 svg+=text(290,112,'INTF  //  BRIEFING OPÉRATIONNEL',32,accent)+text(290,170,titleFor(day),54)+text(290,209,dateLabel(day).toUpperCase()+'  •  21H00 PARIS',30)+text(290,244,(voteClosed(day,local())&&!o.status?'INSCRIPTIONS CLÔTURÉES':statusFor(o,s)),28,accent);
 choices.forEach((v,i)=>{const x=290+i*400,c=['#91E9A0','#FF7770','#FFD080'][i];svg+=`<rect x="${x}" y="260" width="380" height="82" rx="8" fill="#142328" stroke="${c}" stroke-width="2"/>`+text(x+20,315,s.filter(m=>m.vote===v).length,52,c)+text(x+100,311,['DISPONIBLES','ABSENTS','INCERTAINS'][i],32,c);});
 let y=354;for(const g of groups){const h=72+(rows(g)-1)*42;svg+=`<rect x="290" y="${y}" width="1200" height="${h}" rx="5" fill="#15252B" stroke="#567074"/><rect x="290" y="${y}" width="6" height="${h}" fill="${accent}"/>`+text(306,y+30,labels[g.u],29,accent);if(!g.names.length)svg+=text(306,y+59,'Aucun disponible',25,'#BAC6C7');else g.names.forEach((n,i)=>svg+=text(306+(i%2)*590,y+59+Math.floor(i/2)*42,Array.from(n).slice(0,42).join(''),30,'#F1F4EE'));y+=h+7;}
 svg+='</svg>';const r=new Resvg(svg,{font:{fontBuffers:[new Uint8Array(font)],loadSystemFonts:false,defaultFontFamily:'Barlow Condensed'}});let img;try{img=r.render();return new Uint8Array(img.asPng());}finally{img?.free();r.free();}
}
function render(day,o,s,hasImage){
 const closed=o.status==='cancelled'||!!o.final||voteClosed(day,local());
 const components=[{type:10,content:`<@&${INTF}>\n**${titleFor(day)}** • ${dateLabel(day)} • 21h00`}];
 if(hasImage)components.push({type:12,items:[{media:{url:'attachment://operation.png'}}]});
 else components.push({type:10,content:statusFor(o,s)+'\n'+Object.keys(ROLES).map(u=>`**${labels[u]}** : ${s.filter(m=>inUnit(m,u)&&m.vote===choices[0]).map(m=>cleanName(m.name)).join(', ')||'Aucun disponible'}`).join('\n').slice(0,3500)});
 components.push({type:1,components:choices.map((v,i)=>({type:2,style:[3,4,2][i],label:v,emoji:{name:['✅','❌','❔'][i]},custom_id:`intf14:${day}:${i}`,disabled:closed}))});
 if(closed&&o.status!=='cancelled'&&day===local().day&&local().minute<1320)components.push({type:10,content:'🔒 Votes clôturés à 16h. Désistement uniquement sur autorisation.'},{type:1,components:[{type:2,style:2,label:'Demander un désistement',custom_id:`intf-withdraw:${day}:open`}]});
 for(const [vote,heading] of [['Absent','🔴 PERSONNEL ABSENT'],['Incertain','🟠 PERSONNEL INCERTAIN']]){
  const people=s.filter(m=>m.vote===vote);let chunk=`**${heading} (${people.length})**`;
  if(!people.length)chunk+='\nAucun personnel.';
  for(const m of people){const line=`\n• ${(m.units||[m.unit]).join(' / ')} — ${cleanName(m.name)}${m.withdrawalAuthorized?' — désistement autorisé':''}`;if(chunk.length+line.length>1800){components.push({type:10,content:chunk});chunk='';}chunk+=line;}
  if(chunk)components.push({type:10,content:chunk});
 }
 return {flags:32768,components,allowed_mentions:{parse:[]}};
}
async function sendDashboard(env,path,method,day,o,s){
 let png;try{png=await dashboard(day,o,s);}catch(e){console.error('INTF image — secours texte',e.message);}
 const body=render(day,o,s,!!png);
 if(method==='POST'){body.allowed_mentions={parse:[],roles:[INTF]};body.nonce=`intf153-${day}`;body.enforce_nonce=true;}else{body.content=null;body.embeds=[];}
 body.attachments=png?[{id:0,filename:'operation.png'}]:[];
 if(!png)return api(env,path,method,body);
 const form=new FormData();form.append('payload_json',JSON.stringify(body));form.append('files[0]',new Blob([png],{type:'image/png'}),'operation.png');
 const r=await discordFetch(API+path,{method,headers:{Authorization:`Bot ${env.DISCORD_TOKEN}`},body:form});if(!r.ok){const e=Error(`Image Discord ${r.status}: ${(await r.text()).slice(0,250)}`);e.status=r.status;throw e;}return r.json();
}
async function refresh(env,storage,day,o,s){
 const signature=JSON.stringify([o.message,o.status,!!o.final,voteClosed(day,local()),s.map(m=>[m.id,m.name,m.units||[m.unit],m.vote,!!m.withdrawalAuthorized]).sort((a,b)=>a[0].localeCompare(b[0]))]);
 const key='render157:'+day;
 if(await storage.get(key)===signature)return;
 await sendDashboard(env,`${msgPath}/${o.message}`,'PATCH',day,o,s);
 await storage.put(key,signature);
}
async function create14(env,storage,day,o){const old=await storage.get('op:'+day);if(old?.message&&!o.imported){try{const m=await api(env,`${msgPath}/${old.message}`);for(const a of m.poll?.answers||[]){let after='0';for(;;){const p=await api(env,`${msgPath}/${old.message}/polls/${a.answer_id}/answers?limit=100&after=${after}`);if(choices.includes(a.poll_media.text))for(const u of p.users)await storage.put(`vote14:${day}:${u.id}`,a.poll_media.text);if(p.users.length<100)break;after=p.users.at(-1).id;}}}catch(e){if(e.status!==404)throw e;console.log('Ancien sondage supprimé :',day);}o.imported=true;await storage.put('op14:'+day,o);}
const s=await snapshot(env,storage,day);if(!o.message){const m=await sendDashboard(env,msgPath,'POST',day,o,s);o.message=m.id;o.layout157=true;await storage.put('op14:'+day,o);}
if(old&&!o.cleaned){for(const [path,id] of [[`${msgPath}/`,old.message],[`/guilds/${GUILD}/scheduled-events/`,old.event]]){if(!id)continue;try{await api(env,path+id,'DELETE');}catch(e){if(e.status!==404)throw e;}}o.cleaned=true;await storage.put('op14:'+day,o);}}
async function callback(i,body){
 const deadline=Number((BigInt(i.id)>>22n)+1420070400000n)+2800;
 for(let attempt=0;attempt<2;attempt++){
  const remaining=deadline-Date.now();
  if(remaining<=0)throw Error('Interaction Discord: délai expiré');
  try{
   const r=await fetch(`${API}/interactions/${i.id}/${i.token}/callback`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(remaining)});
   if(r.ok)return;
   const detail=await r.json().catch(()=>({}));
   if(detail.code===40060)return;
   if(r.status<500||attempt===1)throw Error(`Interaction Discord callback HTTP ${r.status} code ${detail.code||'inconnu'}`);
  }catch(e){if(attempt===1||String(e.message).includes('callback HTTP'))throw e;}
  if(deadline-Date.now()>200)await new Promise(resolve=>setTimeout(resolve,100));
 }
}
export async function handleGMConfirmation(env,storage,i){
 const request=parseGMConfirmation(i);
 const now=local();
 if(!isAuthorizedGM(i,request)){
  await callback(i,{type:4,data:{content:"Seul le GM mentionné ayant voté disponible peut répondre.",flags:64}});return;
 }
 if(now.day!==request.day||now.minute<1020||now.minute>=1080){
  await callback(i,{type:4,data:{content:"Confirmation clôturée. La réponse doit être donnée entre 17h et 18h.",flags:64}});return;
 }
 // Acquittement immédiat : le verrou du jour peut être occupé par un rendu.
 await callback(i,{type:5,data:{flags:64}});
 let result;
 try{result=await locked(request.day,()=>recordGMConfirmation(storage,i,request,local()));}
 catch(e){console.error('Confirmation GM :',e.message);result='error';}
 const messages={yes:"✅ Ta confirmation est enregistrée. L’annonce officielle sera publiée à 18h00.",no:"❌ Ton refus est enregistré. L’annonce officielle sera publiée à 18h00.",unauthorized:"Tu n’es pas autorisé à répondre à cette confirmation.",closed:"La confirmation est clôturée.",'not-available':"Tu dois avoir voté Disponible pour ce soir.",superseded:"Une réponse plus récente est déjà enregistrée.",error:"Impossible d’enregistrer ta réponse. Réessaie avant 18h00."};
 const r=await fetch(`${API}/webhooks/${i.application_id}/${i.token}/messages/@original`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({content:messages[result],allowed_mentions:{parse:[]}})});
 if(!r.ok)console.error('Confirmation GM : retour privé Discord',r.status);
}
export async function handleVote(env,storage,i){
 const match=/^intf14:(\d{4}-\d{2}-\d{2}):([012])$/.exec(i.data?.custom_id||'');
 if(i.type!==3||!match||i.guild_id!==GUILD||i.channel_id!==CHANNEL)return;
 const [,day,n]=match;const m=i.member;const now=local();
 if(!m?.user?.id||!unitOf(m)||voteClosed(day,now)){
  await callback(i,{type:4,data:{content:'Vote fermé ou rôle opérationnel requis.',flags:64}});return;
 }
 // Start acknowledgement before any storage or rendering work.
 const ack=callback(i,{type:6}).catch(e=>console.error('Vote: acquittement échoué',i.id,e.message));
 liveMembers.set(m.user.id,m);
 try{
  await locked(day,async()=>{
   const o=await storage.get('op14:'+day);
   if(!o||o.message!==i.message?.id||o.status==='cancelled'||o.final||voteClosed(day,local()))return;
   const key=`vote14:${day}:${m.user.id}`;
   const orderKey=`vote-order:${day}:${m.user.id}`;
   const previous=await storage.get(orderKey);
   if(previous&&BigInt(previous)>=BigInt(i.id))return;
   await storage.put({[key]:choices[+n],[orderKey]:i.id,[`dirty152:${day}`]:true});
   try{await refresh(env,storage,day,o,await snapshot(env,storage,day));await storage.delete(`dirty152:${day}`);}
   catch(e){console.error('Vote enregistré; actualisation à reprendre',day,e.message);}
  });
 }finally{await ack;}
}
export async function operationsTick(env,storage){const {day,minute}=local();const dow=weekday(day),monday=add(day,-((dow+6)%7));
// V1.5.5 : rappel prioritaire, aucune réinitialisation des votes.
if(minute>=720&&minute<960&&!await storage.get('weekly-reminder:'+day)){await post(env,`<@&${INTF}>\n\n📢 **RAPPEL — DISPONIBILITÉS OPÉRATIONNELLES**\n\nMerci à l’ensemble du personnel de renseigner ses disponibilités dans le salon <#${CHANNEL}>.\n\nVotre participation aux votes est essentielle pour organiser les opérations et anticiper les effectifs.\n\n**Merci de voter, même en cas d’indisponibilité. Clôture à 16h ; désistement ensuite par ticket.**\n\n🎖️ *État-major de l’INTF*`,[],[INTF]);await storage.put('weekly-reminder:'+day,true);}

await locked(day,async()=>{const o=await storage.get('op14:'+day);if(!o?.message)return;try{await checkMessage(env,o.message);}catch(e){if(e.status!==404)throw e;delete o.message;await storage.put('op14:'+day,o);if(minute<1260)await create14(env,storage,day,o);else return;}let s;const get=async()=>s??=await snapshot(env,storage,day);if(minute>=960&&(!o.locked16||await storage.get(`dirty152:${day}`))){await refresh(env,storage,day,o,o.final||await get());await storage.delete(`dirty152:${day}`);o.locked16=true;await storage.put('op14:'+day,o);}if(minute>=1020&&minute<1080&&!o.gmDecision&&!o.announced&&!o.final&&o.status!=='cancelled'){
 await requestGMConfirmations(storage,day,await get(),body=>api(env,`/channels/${GM_CONFIRM_CHANNEL}/messages`,'POST',body),()=>{const t=local();return t.day===day&&t.minute>=1020&&t.minute<1080;});
}
// Une fois arrêté à 18h, le résultat ne dépend plus des changements de disponibilité.
// Les annonces déjà envoyées avant le déploiement ne sont jamais republiées.
if(minute>=1080&&minute<1260&&!o.gmDecision&&!o.announced&&!o.final&&o.status!=='cancelled'){
 o.gmDecision=await confirmationResult(storage,day);
 o.status=o.gmDecision;o.announced=false;await storage.put('op14:'+day,o);
}
if(o.status&&!o.announced){await refresh(env,storage,day,o,await get());await post(env,`<@&${INTF}> ${o.status==='confirmed'?'🟢 Opération confirmée — 21h00':'🔴 Opération annulée : aucun GM n’a confirmé l’opération. Aucune absence comptabilisée.'} — ${dateLabel(day)}`,[],[INTF],`op18-${day}`);o.announced=true;await storage.put('op14:'+day,o);}
if(o.status==='confirmed'&&minute>=1230&&minute<1260&&!o.lastReminder){const ids=(await get()).filter(m=>m.vote==='Disponible').map(m=>m.id);for(let i=0;i<ids.length;i+=50){const g=ids.slice(i,i+50);await post(env,`⏰ Opération à 21h00 : ${g.map(id=>`<@${id}>`).join(' ')}`,g);}o.lastReminder=true;await storage.put('op14:'+day,o);}
if(minute>=1260&&!o.final&&o.status!=='cancelled'){o.status=o.status||'cancelled';o.final=await get();await storage.put('op14:'+day,o);await refresh(env,storage,day,o,o.final);}});
// Publication hebdomadaire prioritaire : lundi 08h00–08h10, heure de Paris.
if(dow===1&&minute>=480&&minute<=490){
 const key='opening156:'+monday;
 for(let i=0;i<7;i++){
  if(local().day!==monday||local().minute>490)return;
  const d=add(monday,i);
  await locked(d,async()=>{
   const o=await storage.get('op14:'+d)||{};
   if(o.message){try{await checkMessage(env,o.message);}catch(e){if(e.status!==404)throw e;delete o.message;await storage.put('op14:'+d,o);}}
   if(!o.message||!o.cleaned){await create14(env,storage,d,o);const saved=await storage.get('op14:'+d);saved.cleaned=true;await storage.put('op14:'+d,saved);}
  });
 }
 await locked('opening:'+monday,async()=>{
  if(await storage.get(key))return;
  if(local().day!==monday||local().minute>490)return;
  for(let i=0;i<7;i++){const o=await storage.get('op14:'+add(monday,i));if(!o?.message||!o.cleaned)return;await checkMessage(env,o.message);}
  await api(env,`/channels/${ANNOUNCEMENTS}/messages`,'POST',{content:`<@&${INTF}> 📅 Les inscriptions de la semaine sont ouvertes ! Merci de renseigner vos disponibilités du lundi au dimanche dans <#${CHANNEL}>. Chaque sondage ferme à 16h le jour concerné. Après 16h, tout désistement nécessite un ticket validé par un fondateur ou administrateur.`,nonce:`opening-${monday}`,enforce_nonce:true,allowed_mentions:{parse:[],roles:[INTF]}});
  await storage.put(key,true);
 });
}
// Maintenance indépendante : aucune annonce d'ouverture ni création de nouveaux jours.
if(dow!==1||minute>490){for(let i=0;i<7;i++){
 const d=add(monday,i);if(d<day||(d===day&&minute>=1260))continue;
 let maintained=false;
 await locked(d,async()=>{
  const o=await storage.get('op14:'+d);if(!o?.message)return;
  try{await checkMessage(env,o.message);}catch(e){if(e.status!==404)throw e;delete o.message;await storage.put('op14:'+d,o);await create14(env,storage,d,o);maintained=true;return;}
  if(o.cleaned&&(!o.layout157||await storage.get(`dirty152:${d}`)||(!o.final&&o.status!=='cancelled'&&Date.now()-(o.rolesChecked156||0)>300000))){await refresh(env,storage,d,o,await snapshot(env,storage,d));o.layout157=true;o.rolesChecked156=Date.now();await storage.put('op14:'+d,o);await storage.delete(`dirty152:${d}`);maintained=true;}
 });
 if(maintained)break;
}}

}

export async function statisticsTick(env,storage){const {day,minute}=local();const month=day.slice(0,7);const key='stats-repair:v2:'+month;const slot=day+':'+Math.floor(minute/15);if(await storage.get(key)===slot)return;await report(env,storage,month);await storage.put(key,slot);}

export async function operationsRead(env,storage,day){const o=await storage.get('op14:'+day);if(!o)return {status:'unavailable',members:[]};return {status:o.status||'pending',members:o.final||await snapshot(env,storage,day)};}

export async function handleWithdrawal(env,storage,i){
 const match=/^intf-withdraw:(\d{4}-\d{2}-\d{2}):(open|submit|yes|no)(?::(\d{17,20}))?$/.exec(i.data?.custom_id||'');
 if(!match||i.guild_id!==GUILD||!i.member?.user)return;
 const [,day,action,target]=match,id=i.member.user.id,now=local();
 const tell=content=>callback(i,{type:4,data:{content,flags:64}});
 if(day!==now.day||now.minute<960||now.minute>=1320)return tell('Demandes disponibles de 16h à 22h le jour concerné.');
 if(action==='open'){
  if(i.channel_id!==CHANNEL||!unitOf(i.member))return tell('Accès refusé.');
  return callback(i,{type:9,data:{custom_id:`intf-withdraw:${day}:submit`,title:'Demande de désistement',components:[{type:1,components:[{type:4,custom_id:'reason',label:'Motif',style:2,required:true,min_length:3,max_length:1000}]}]}});
 }
 if(action==='submit'&&(i.channel_id!==CHANNEL||!unitOf(i.member)))return tell('Accès refusé.');
 if(action!=='submit'&&!canDecide(i.member))return tell('Réservé aux fondateurs et administrateurs.');
 await callback(i,{type:5,data:{flags:64}});
 let result;
 try{result=await locked(day,async()=>{
  const key=withdrawalKey(day,action==='submit'?id:target),op=await storage.get('op14:'+day);
  if(!op?.message||op.status==='cancelled'||local().day!==day||local().minute>=1320)return 'Demande clôturée.';
  if(action==='submit'){
   const reason=String(i.data.components?.flatMap(x=>x.components||[]).find(x=>x.custom_id==='reason')?.value||'').trim();
   if(reason.length<3||reason.length>1000)return 'Motif obligatoire.';
   if(await storage.get(key))return 'Une demande existe déjà pour cette opération.';
   if(await storage.get(`vote14:${day}:${id}`)!=='Disponible')return 'Seuls les inscrits disponibles peuvent se désister.';
   const bot=(await api(env,'/users/@me')).id;
   const t={day,id,reason,status:'pending',created:Date.now()};
   await storage.put(key,t);
   let channel;
   try{channel=await api(env,`/guilds/${GUILD}/channels`,'POST',{name:`desistement-${day}-${id.slice(-6)}`,type:0,parent_id:'1580900002128068690',permission_overwrites:[{id:GUILD,type:0,deny:'1024',allow:'0'},{id:bot,type:1,allow:'68608',deny:'0'},{id,type:1,allow:'68608',deny:'0'},...withdrawalRoles.map(id=>({id,type:0,allow:'68608',deny:'0'}))]});
   await storage.put(key,{...t,channel:channel.id});
   await api(env,`/channels/${channel.id}/messages`,'POST',{content:`<@${id}> ${withdrawalRoles.map(r=>`<@&${r}>`).join(' ')}`,allowed_mentions:{parse:[],users:[id],roles:withdrawalRoles},embeds:[{title:'INTF — Désistement '+day,description:reason,color:0xC6A04B}],components:[{type:1,components:[{type:2,style:3,label:'Accepter',custom_id:`intf-withdraw:${day}:yes:${id}`},{type:2,style:4,label:'Refuser',custom_id:`intf-withdraw:${day}:no:${id}`}]}]});
   }catch(e){if(!channel)await storage.delete(key);throw e;}
   return `Ticket créé : <#${channel.id}>`;
  }
  const t=await storage.get(key);if(!t||t.channel!==i.channel_id)return 'Ticket invalide.';
  const status=await decideWithdrawal(storage,day,target,i.member,action==='yes',local());
  if(!['accepted','refused'].includes(status))return 'Demande déjà traitée ou clôturée.';
  const label=status==='accepted'?'Désistement accepté — absence justifiée.':'Désistement refusé — vote maintenu.';
  await api(env,`/channels/${t.channel}/messages`,'POST',{content:`<@${target}> ${label}`,allowed_mentions:{parse:[],users:[target]}}).catch(console.error);
  await api(env,`/channels/${t.channel}/messages/${i.message.id}`,'PATCH',{components:[]}).catch(console.error);
  if(status==='accepted'){const updated=await storage.get('op14:'+day);if(updated.gmDecision==='confirmed'&&await confirmationResult(storage,day)==='cancelled')await api(env,`/channels/${GM_CONFIRM_CHANNEL}/messages`,'POST',{content:'⚠️ Dernière confirmation GM retirée après 18h. Le commandement doit vérifier le maintien de l’opération.',allowed_mentions:{parse:[]},nonce:'withdraw-gm-'+day,enforce_nonce:true}).catch(console.error);try{await refresh(env,storage,day,updated,updated.final||await snapshot(env,storage,day));await storage.delete(`dirty152:${day}`);}catch(e){console.error('Désistement enregistré, rendu à reprendre',e.message);}}
  return label;
 });}catch(e){console.error('INTF désistement',e.message);result='Erreur de traitement. Contactez un administrateur.';}
 await fetch(`${API}/webhooks/${i.application_id}/${i.token}/messages/@original`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({content:result,allowed_mentions:{parse:[]}})});
}
