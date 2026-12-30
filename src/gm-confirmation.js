// Validation privée d'une opération : chaque GM invité décide uniquement pour lui-même.
export const GM_CONFIRM_CHANNEL = '1362095294149427301';
export const GM_CONFIRM_ROLE = '1338482672951103498';
export const GM_CONFIRM_GUILD = '1338461153847672856';
const prefix = day => 'gm-confirm:v1:'+day+':';
const requestKey = (day,id) => prefix(day)+id;

export function eligibleGMs(members) {
  return [...new Set(members.filter(m =>
    (m.units||[m.unit]).includes('GM') && m.vote==='Disponible' &&
    /^\d{17,20}$/.test(m.id)).map(m=>m.id))];
}

export async function requestGMConfirmations(storage, day, members, send, isOpen) {
  for (const id of eligibleGMs(members)) {
    if (!isOpen()) return;
    const key = requestKey(day,id);
    if (await storage.get(key)) continue;
    if (!isOpen()) return;
    const message = await send({
      content: `<@${id}>\n\n⚠️ **INTF — CONFIRMATION D'OPÉRATION**\n\nTu as indiqué être disponible pour ce soir (${day.split('-').reverse().join('/')}). Peux-tu confirmer si une opération aura lieu ?\nMerci de répondre avant **18h00 (Paris)**.\n\n🎖️ *État-major de l’INTF*`,
      allowed_mentions: {parse:[],users:[id],roles:[]},
      components:[{type:1,components:[
        {type:2,style:3,label:'Opération confirmée',custom_id:`intf-gm:${day}:${id}:yes`},
        {type:2,style:4,label:"Pas d’opération",custom_id:`intf-gm:${day}:${id}:no`}
      ]}],
      // Discord limite la taille du nonce à 25 caractères.
      nonce:'g'+day.slice(5).replace('-','')+id,
      enforce_nonce:true
    });
    if (!message?.id) throw Error('Confirmation GM : réponse Discord sans ID');
    await storage.put(key,{message:String(message.id),decision:null});
  }
}

export function parseGMConfirmation(i) {
  const match=/^intf-gm:(\d{4}-\d{2}-\d{2}):(\d{17,20}):(yes|no)$/.exec(i.data?.custom_id||'');
  if(i.type!==3||!match) return null;
  const [,day,id,decision]=match;
  return {day,id,decision};
}

export function isAuthorizedGM(i, request) {
  return !!request && i.guild_id===GM_CONFIRM_GUILD &&
    i.channel_id===GM_CONFIRM_CHANNEL &&
    i.member?.user?.id===request.id &&
    (i.member.roles||[]).includes(GM_CONFIRM_ROLE);
}

// Appelé sous le verrou du jour, tout comme la clôture à 18h.
export async function recordGMConfirmation(storage, i, request, now) {
  if(!isAuthorizedGM(i,request)) return 'unauthorized';
  const {day,id,decision}=request;
  if(now.day!==day||now.minute<1020||now.minute>=1080) return 'closed';
  const operation=await storage.get('op14:'+day);
  if(!operation?.message||operation.gmDecision||operation.announced||operation.final||operation.status==='cancelled') return 'closed';
  const key=requestKey(day,id), saved=await storage.get(key);
  if(!saved||saved.message!==i.message?.id) return 'unauthorized';
  if(await storage.get(`vote14:${day}:${id}`)!=='Disponible') return 'not-available';
  if(saved.interaction && BigInt(saved.interaction)>=BigInt(i.id)) return 'superseded';
  await storage.put(key,{...saved,decision,interaction:i.id});
  return decision;
}

export async function confirmationResult(storage,day) {
  const records=await storage.list({prefix:prefix(day)});
  return [...records.values()].some(r=>r.decision==='yes')?'confirmed':'cancelled';
}
