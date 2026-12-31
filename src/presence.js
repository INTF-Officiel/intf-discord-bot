import {disciplineTick} from './discipline.js';
import {blank,capture,report,localHour,due,parisParts} from './presence-logic.js';
const PREFIX='presence:v1:';
const GUILD='1338461153847672856';
const API='https://discord.com/api/v10';
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const DISCORD=/^\d{17,20}$/;
const ms=60000;
const dateShift=(day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);

export function configuration(env){
 if(env.PRESENCE_MODE!=='active'||typeof env.INTF_PRESENCE?.snapshot!=='function')return null;
 let raw;
 try{raw=JSON.parse(env.PRESENCE_ID_MAP||'{}');}catch{return null;}
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const pairs=Object.entries(raw);
 if(!pairs.length||pairs.length>500||pairs.some(([d,g])=>!DISCORD.test(d)||typeof g!=='string'||!UUID.test(g)))return null;
 const mapping=Object.fromEntries(pairs.sort(([a],[b])=>a.localeCompare(b)).map(([d,g])=>[d,g.toLowerCase()]));
 if(new Set(Object.values(mapping)).size!==pairs.length)return null;
 return {mapping,channel:DISCORD.test(env.PRESENCE_REPORT_CHANNEL||'')?env.PRESENCE_REPORT_CHANNEL:null};
}
async function mapVersion(mapping){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(mapping)));
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
const status={online:'🟢 Présent',not_observed:'⚪ Non vu',unknown:'❔ Inconnu',unmapped:'🔗 Non lié'};
const time=at=>Number.isFinite(at)?new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}).format(at):'—';
function safeVote(v){return ['Disponible','Absent','Incertain','Sans réponse'].includes(v)?v:'Sans réponse';}
function legacyReport(result,phase){
 const header='**INTF — Pointage réel du '+result.day.split('-').reverse().join('/')+'** '+(phase==='end'?'(22h)':'(21h)');
 const lines=[header,'Heure de Paris. Votes conservés. Une présence non observée n’est pas une preuve d’absence.',`Échantillons : 21h ${time(result.startSample)}${phase==='end'?' | 22h '+time(result.endSample):''}`,...phase==='end'?[result.complete?'Couverture de 21h à 22h disponible.':'Couverture incomplète : aucune absence déduite des interruptions.']:[],...(result.partial?['Source Kova partielle : joueurs non visibles indéterminés.']:[]),''];
 for(const row of result.rows){
  if(!DISCORD.test(row.id))continue;
  const a=status[row.start]||status.unknown,b=status[row.end]||status.unknown;
  const presence=row.attendance==='observed'?'Vu pendant le pointage':row.attendance==='not_observed'?'Non observé entre 21h et 22h':row.attendance==='unmapped'?'Identité non liée':'Non déterminé';
  const reconcile=row.attendance==='observed'?(row.vote==='Absent'?'Présent malgré vote absent':row.vote==='Sans réponse'?'Présent sans vote':row.vote==='Incertain'?'Présence confirmée après vote incertain':'Présence conforme au vote'):
    row.attendance==='not_observed'&&row.vote==='Disponible'?'Disponible, mais non observé':presence;
  const movement=row.start==='online'&&row.end==='not_observed'?' • Vu à 21h, non vu à 22h':row.start==='not_observed'&&row.end==='online'?' • Non vu à 21h, vu à 22h':'';
  const bilan=reconcile+movement;
  lines.push(`<@${row.id}> • Vote : ${safeVote(row.vote)} • 21h : ${a}${phase==='end'?' • 22h : '+b+' • '+bilan+' • 1re présence opé : '+time(row.firstOperation):''} • 1re présence du jour : ${time(row.dayFirst)}`);
 }
 const chunks=[];let chunk='';
 for(const line of lines){if(chunk.length+line.length+1>1850){chunks.push(chunk);chunk=header+' (suite)\n';}chunk+=line+'\n';}
 if(chunk)chunks.push(chunk);
 return chunks;
}
const unitLabels={ALPHA:'ALPHA — Les Gardiens',BRAVO:'BRAVO — Les Loups',U0:'U0 — Unité Zéro',GM:'GM — Game Masters',OTHER:'Autres'};
const voteIcons={Disponible:'🟢',Absent:'🔴',Incertain:'🟠'};
const cleanName=v=>String(v||'').replace(/[\r\n\t]+/g,' ').replace(/[@`*_~|<>\\]/g,'').trim().slice(0,80);
function groupOf(row){
 const units=Array.isArray(row.units)?row.units:[row.unit];
 return ['ALPHA','BRAVO','U0','GM'].find(u=>units.includes(u))||'OTHER';
}
function observation(row,phase){
 if(phase==='start')return {
  online:['✅','En jeu'],not_observed:['⚪','Non observé'],unknown:['❔','Non déterminé'],unmapped:['🔗','Non lié']
 }[row.start]||['❔','Non déterminé'];
 return {
  observed:['✅','Observé'],not_observed:['⚪','Non observé'],unknown:['❔','Non déterminé'],unmapped:['🔗','Non lié']
 }[row.attendance]||['❔','Non déterminé'];
}
function memberLine(row,phase){
 const [icon,state]=observation(row,phase),name=cleanName(row.name)||`<@${row.id}>`;
 const vote=safeVote(row.vote);
 let line=`${icon} **${name}** — ${state} · ${voteIcons[vote]} ${vote}${row.withdrawalAuthorized?" · Désistement autorisé": ""}`;
 if(phase==='end'&&row.attendance==='observed'){
  const duration=Number.isInteger(row.observedMinutes)?(row.observedMinutes>0?`~${row.observedMinutes} min`:'Durée non mesurable'):'Durée indisponible';
  const movement=[row.start==='online'?'21h ✓':row.start==='not_observed'?'21h non vu':null,row.end==='online'?'22h ✓':row.end==='not_observed'?'22h non vu':null].filter(Boolean).join(' / ');
  const times=[time(row.firstOperation)!=='—'?'Op. '+time(row.firstOperation):null,time(row.dayFirst)!=='—'?'Jour '+time(row.dayFirst):null].filter(Boolean);
  line+='\n↳ '+[duration,...times,movement].filter(Boolean).join(' · ');
 }else if(phase==='start'&&row.start==='online'&&Number.isFinite(row.dayFirst))line+='\n↳ 1re observation du jour : '+time(row.dayFirst);
 return line;
}
// One compact embed per page. Only explicit voters enter the published roster.
export function renderReport(result,phase){
 const rows=result.rows.filter(row=>DISCORD.test(row.id)&&Object.hasOwn(voteIcons,row.vote));
 const nonvoters=result.rows.length-rows.length;
 const counts={seen:0,notSeen:0,unknown:0,unmapped:0};
 for(const row of rows){
  const k=phase==='start'?row.start:row.attendance;
  counts[k==='online'||k==='observed'?'seen':k==='not_observed'?'notSeen':k==='unmapped'?'unmapped':'unknown']++;
 }
 const title=phase==='end'?'INTF • BILAN DE PRÉSENCE':'INTF • POINTAGE OPÉRATIONNEL';
 const date=result.day.split('-').reverse().join('/');
 const sample=phase==='end'?`21h : ${time(result.startSample)} · 22h : ${time(result.endSample)}`:`Relevé : ${time(result.startSample)}`;
 const description=`**${date}  |  ${phase==='end'?'22h00 — Bilan':'21h00 — Début'}**\n${sample} (Paris)`;
 const summary={name:'Effectifs ayant voté',value:`✅ **${counts.seen}** ${phase==='end'?'observés':'en jeu'}    ⚪ **${counts.notSeen}** non observés\n❔ **${counts.unknown}** indéterminés    🔗 **${counts.unmapped}** non liés\n**${rows.length}** votants${nonvoters?' · '+nonvoters+' sans vote (non affichés)':''}`,inline:false};
 const note='Non observé ≠ absent.'+(result.partial?' Source Kova partielle : les joueurs non visibles restent indéterminés.':'')+(phase==='end'?(result.complete?' Couverture disponible.':' Couverture incomplète.')+' Durées estimées sur relevés.':'');
 const groups=[];
 for(const [unit,label] of Object.entries(unitLabels)){
  const members=rows.filter(row=>groupOf(row)===unit).sort((a,b)=>(a.name||a.id).localeCompare(b.name||b.id,'fr',{numeric:true}));
  if(!members.length)continue;
  const lines=members.map(row=>memberLine(row,phase));
  let part='',index=0;
  const flush=()=>{if(part){groups.push({name:label+(index++?' (suite)':'')+' • '+members.length+' votant(s)',value:part,inline:false});part='';}};
  for(const line of lines){if(part.length+line.length+1>1000)flush();part+=(part?'\n':'')+line;}
  flush();
 }
 if(!groups.length)groups.push({name:'Personnel',value:'Aucun vote enregistré.',inline:false});
 const embeds=[];
 let fields=[summary],length=title.length+description.length+note.length+summary.name.length+summary.value.length;
 for(const field of groups){
  const size=field.name.length+field.value.length;
  if(fields.length>=24||length+size>5600){
   embeds.push({title,description,color:phase==='end'?0x668A73:0xD5B36C,fields,footer:{text:'INTF • '+note}});
   fields=[];length=title.length+description.length+note.length;
  }
  fields.push(field);length+=size;
 }
 embeds.push({title,description,color:phase==='end'?0x668A73:0xD5B36C,fields,footer:{text:'INTF • '+note}});
 return embeds.map((embed,i)=>({...embed,title:embed.title+(embeds.length>1?` · ${i+1}/${embeds.length}`:'')}));
}
async function discord(env,path,method='GET',body){
 const r=await fetch(API+path,{method,headers:{Authorization:'Bot '+env.DISCORD_TOKEN,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 if(!r.ok){const e=new Error('Discord '+r.status);e.status=r.status;throw e;}
 return r.status===204?null:r.json();
}
async function privateChannel(env,channel){
 const c=await discord(env,'/channels/'+channel);
 // Deliberately fail closed: text channel in this guild, explicitly hidden from @everyone.
 return c.guild_id===GUILD&&c.type===0&&(c.permission_overwrites||[]).some(x=>x.type===0&&x.id===GUILD&&(BigInt(x.deny||0)&1024n)!==0n);
}
async function publish(env,storage,channel,result,phase){
 if(!channel||!env.DISCORD_TOKEN)return;
 const key=PREFIX+'posted:'+result.day+':'+phase;
 const p=await storage.get(key)||{channel,ids:[],format:'embed-v2'};
 if(p.channel!==channel||p.done)return;
 if(!await privateChannel(env,channel)){console.warn('INTF présence : salon non privé ou invalide');return;}
 // Finish rare interrupted legacy publications in their original format.
 const legacy=!p.format&&p.ids.length>0;
 if(!legacy)p.format='embed-v2';
 const chunks=legacy?legacyReport(result,phase):renderReport(result,phase);
 for(let i=0;i<chunks.length;i++){
  if(p.ids[i])continue;
  // Discord enforces the deterministic nonce during short retry windows.
  const nonce='pr'+result.day.replaceAll('-','')+(phase==='end'?'e':'s')+i;
  const m=await discord(env,'/channels/'+channel+'/messages','POST',{...(legacy?{content:chunks[i]}:{embeds:[chunks[i]]}),allowed_mentions:{parse:[]},nonce,enforce_nonce:true});
  p.ids[i]=m.id;await storage.put(key,p);
 }
 p.done=true;await storage.put(key,p);
}
async function cleanup(storage,day){
 const key=PREFIX+'cleanup';
 if(await storage.get(key)===day)return;
 const cutoff=dateShift(day,-6),reportCutoff=dateShift(day,-34);
 for(const kind of ['day','report','posted']){
  const rows=await storage.list({prefix:PREFIX+kind+':'});
  const old=[...rows.keys()].filter(k=>k.slice((PREFIX+kind+':').length,(PREFIX+kind+':').length+10)<(kind==='day'?cutoff:reportCutoff));
  for(let i=0;i<old.length;i+=100)await storage.delete(old.slice(i,i+100));
 }
 await storage.put(key,day);
}
export async function presenceTick(env,storage,now=Date.now(),deps={}){
 const fail=(reason)=>{console.warn('INTF présence : '+reason);return {status:'disabled',reason};};
 if(env.PRESENCE_MODE!=='active')return fail('mode_inactive');
 if(!env.INTF_PRESENCE)return fail('presence_binding_missing');
 let raw;
 if(env.INTF_RH_DISTINCTIONS){
  try{raw=await env.INTF_RH_DISTINCTIONS.presenceMapping();}
  catch{return fail('rh_rpc_unavailable');}
 }else{
  try{raw=JSON.parse(env.PRESENCE_ID_MAP||'{}');}catch{return fail('mapping_json_invalid');}
 }
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return fail('mapping_invalid');
 if(!Object.keys(raw).length)return fail(env.INTF_RH_DISTINCTIONS?'rh_no_linked_members':'mapping_empty');
 // Do not spread Cloudflare env or inspect RPC proxy method types.
 const config=configuration({PRESENCE_MODE:'active',INTF_PRESENCE:{snapshot(){}},PRESENCE_REPORT_CHANNEL:env.PRESENCE_REPORT_CHANNEL,PRESENCE_ID_MAP:JSON.stringify(raw)});
 if(!config)return fail('mapping_invalid_or_duplicate');
 const {mapping,channel}=config;
 const last=await storage.get(PREFIX+'attempt');
 if(!due(now,last))return {status:'duplicate'};
 await storage.put(PREFIX+'attempt',now);
 const {day,minute}=parisParts(now),key=PREFIX+'day:'+day;
 const version=await mapVersion(mapping);
 let state=await storage.get(key);
 if(!state||state.version!==version)state={...blank(day),version};
 let snapshot;
 try{snapshot=await env.INTF_PRESENCE.snapshot({acceptPartial:true});}catch{snapshot=null;console.warn('INTF présence : snapshot_rpc_failed');}
 if(snapshot&&!snapshot.ok)console.warn('INTF présence : snapshot_unavailable',String(snapshot.stage||'unknown').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,80));
 const sampledAt=deps.clock?deps.clock():Date.now();
 const updated=capture(state,snapshot,mapping,sampledAt);
 // Aggregate diagnostics only: never expose Discord IDs or game UUIDs in logs.
 const source=env.INTF_RH_DISTINCTIONS?'RH':'manual';
 console.info('INTF présence : mapping_ok',JSON.stringify({source,linkedMembers:Object.keys(mapping).length}));
 if(updated!==state){
  const known=new Set(Object.values(mapping));
  const matched=snapshot.gameIds.filter(id=>known.has(String(id).toLowerCase())).length;
  const diagnostic=snapshot.coverage==='partial'
   ?{source:'kova_staff',coverage:'partial',observedPlayers:snapshot.players,matched,unmatched:snapshot.players-matched}
   :{players:snapshot.players,matched,unmatched:snapshot.players-matched};
  console.info('INTF présence : snapshot_ok',JSON.stringify(diagnostic));
 }else if(snapshot?.ok){
  console.warn('INTF présence : snapshot_not_accepted');
 }else if(!snapshot){
  console.warn('INTF présence : snapshot_missing');
 }
 if(updated!==state)await storage.put(key,updated);
 if(minute<1260||minute>1330){await cleanup(storage,day);return {status:snapshot?.ok?'sampled':'unavailable'};}
 const op=await storage.get('op14:'+day);
 // Existing weekly votes remain untouched. Only confirmed operations with a frozen roster.
 if(op?.status!=='confirmed'||!Array.isArray(op.final))return {status:'no_confirmed_operation'};
 const start=localHour(day,21),end=localHour(day,22);
 const operation={status:op.status,final:true,members:op.final};
 // Keep fixed snapshots at 21:00 and 22:00, allowing 90 seconds for refresh.
 // If a poll is late or missing report "inconnu", not "absent".
 for(const [phase,target] of [['start',start],['end',end]]){
  if(now<target+90000)continue;
  const reportKey=PREFIX+'report:'+day+':'+phase;
  let saved=await storage.get(reportKey);
  if(!saved){
   if(now>target+10*ms)continue;
   saved=report(updated,operation,mapping,phase==='start'?Math.min(now,end-1):now);
   if(saved)await storage.put(reportKey,saved);
  }
  if(saved&&phase==='end'&&env.DISCIPLINE_MODE&& !deps.publish)await disciplineTick(env,storage,saved,op);
  if(saved&&channel){
   const roster=new Map(op.final.map(m=>[String(m.id),m]));
   const enriched={...saved,rows:saved.rows.map(row=>({...row,name:row.name??roster.get(row.id)?.name,unit:row.unit??roster.get(row.id)?.unit,units:row.units??roster.get(row.id)?.units,vote:roster.get(row.id)?.vote??row.vote,withdrawalAuthorized:!!roster.get(row.id)?.withdrawalAuthorized}))};
   await (deps.publish||publish)(env,storage,channel,enriched,phase);
  }
  else if(saved)console.warn('INTF présence : PRESENCE_REPORT_CHANNEL manquant ou invalide');
 }
 return {status:snapshot?.ok?'sampled':'unavailable'};
}
