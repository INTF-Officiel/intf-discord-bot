// Minimum thresholds are enforced even when upgrading older persisted configuration.
export const DEFAULTS=Object.freeze({flood:7,flood15:12,repeat:4,multisalon:3,mentions:6,links:4,raid:5});
export const BOUNDS=Object.freeze({flood:[7,30],flood15:[12,50],repeat:[4,20],multisalon:[3,10],mentions:[6,30],links:[4,20],raid:[5,20]});
export function effectiveConfig(raw={}){
 return Object.fromEntries(Object.entries(BOUNDS).map(([k,[lo,hi]])=>{
  const n=Number(raw?.[k]);
  return [k,Number.isInteger(n)&&n>0?Math.max(lo,Math.min(hi,n)):DEFAULTS[k]];
 }));
}
export function mergeConfig(current,input){
 const config=effectiveConfig(current);
 for(const [k,[lo,hi]] of Object.entries(BOUNDS)){
  if(input?.[k]===undefined)continue;
  const n=Number(input[k]);
  if(!Number.isInteger(n)||n<lo||n>hi)throw Error('Seuil invalide : '+k+' ('+lo+'–'+hi+')');
  config[k]=n;
 }
 return config;
}
export function messageRow(d,now){
 const norm=String(d.content||'').trim().toLowerCase().replace(/\s+/g,' ');
 const unique=new Set([...(d.mentions||[]).map(x=>x.id).filter(Boolean),...(d.mention_roles||[])]);
 return {at:now,id:d.id,ch:d.channel_id,norm,mentions:Math.min(50,unique.size+(d.mention_everyone?1:0)),link:/https?:\/\/[^\s<>]+|(?:discord\.gg\/|discord\.gift\/|discord(?:app)?\.com\/(?:invite|gifts)\/)/i.test(norm)};
}
export function detect(rows,cfg){
 if(rows.length<2)return null; // No one-message automatic security infraction.
 const latest=rows.at(-1),now=latest.at;
 const window=ms=>rows.filter(r=>now-r.at<=ms);
 const same=latest.hash?window(30000).filter(r=>r.hash===latest.hash):[];
 const fast=window(5000),medium=window(15000),mentions=window(10000).filter(r=>r.mentions>0),links=medium.filter(r=>r.link);
 const rule=(reason,targets,detail)=>({reason,targets,detail});
 if(same.length>=cfg.repeat&&new Set(same.map(r=>r.ch)).size>=cfg.multisalon)return rule('Spam multisalon',same,`${same.length} messages identiques dans ${new Set(same.map(r=>r.ch)).size} salons en 30 s`);
 if(same.length>=cfg.repeat)return rule('Messages répétitifs',same,`${same.length} messages identiques en 30 s`);
 if(fast.length>=cfg.flood)return rule('Spam rapide',fast,`${fast.length} messages en 5 s`);
 if(medium.length>=cfg.flood15)return rule('Flood',medium,`${medium.length} messages en 15 s`);
 const total=mentions.reduce((n,r)=>n+r.mentions,0);
 if(latest.mentions>0&&mentions.length>=2&&total>=cfg.mentions)return rule('Mentions abusives',mentions,`${total} mentions dans ${mentions.length} messages en 10 s`);
 if(latest.link&&links.length>=cfg.links)return rule('Spam de liens',links,`${links.length} messages contenant un lien en 15 s`);
 return null;
}
export function nextInfraction(previous,now){
 const active=Array.isArray(previous)?previous.filter(t=>Number.isFinite(t)&&now-t<86400000&&now>=t):[];
 const history=[...active,now].slice(-50);
 const level=history.length;
 return {history,level,minutes:level===1?0:level===2?5:level===3?30:120};
}
