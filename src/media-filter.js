const GUILD = '1338461153847672856';
const CHANNEL = '1338547634217947187';
const PREFIX = 'media-filter:warning:';
async function api(env,path,method='GET',body){
 const r=await fetch('https://discord.com/api/v10'+path,{method,headers:{Authorization:'Bot '+env.DISCORD_TOKEN,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 if(r.status===404)return null;
 if(!r.ok)throw Error(`Media filter Discord HTTP ${r.status}`);
 return r.status===204?true:r.json();
}
export function hasMedia(d){
 return /https?:\/\/[^\s<>]+/i.test(d.content||'') || (d.attachments||[]).some(a=>/^(image|video|audio)\//i.test(a.content_type||'') || /\.(png|jpe?g|gif|webp|avif|bmp|heic|mp4|mov|webm|mkv|mp3|wav|ogg)$/i.test(a.filename||'')) || (d.sticker_items||[]).length>0;
}
export async function mediaFilterEvent(env,storage,t,d){
 if(d.guild_id!==GUILD||d.channel_id!==CHANNEL)return;
 const base=`/channels/${CHANNEL}/messages`;
 if(t==='MESSAGE_UPDATE'){d=await api(env,`${base}/${d.id}`);if(!d)return;}
 if(!d.author||d.author.bot||d.webhook_id||hasMedia(d))return;
 if(!await api(env,`${base}/${d.id}`,'DELETE'))return;
 const warning=await api(env,base,'POST',{content:`<@${d.author.id}>`,allowed_mentions:{parse:[],users:[d.author.id]},embeds:[{title:'⚠️ Message non autorisé',description:'Ce salon est réservé au partage de médias et de liens. Merci de joindre un média ou un lien à ton message.',color:0xd6a84b,footer:{text:'INTF • Modération automatique'}}]});
 if(!warning?.id)return;
 const key=PREFIX+warning.id;
 await storage.put(key,{due:Date.now()+10000});
 await new Promise(resolve=>setTimeout(resolve,10000));
 await api(env,`${base}/${warning.id}`,'DELETE');
 await storage.delete(key);
}
export async function mediaFilterCleanup(env,storage){
 for(const [key,value] of await storage.list({prefix:PREFIX,limit:100})){
  if(value.due>Date.now())continue;
  try{await api(env,`/channels/${CHANNEL}/messages/${key.slice(PREFIX.length)}`,'DELETE');await storage.delete(key);}catch(e){console.error('INTF MEDIA FILTER CLEANUP',e.message);}
 }
}
