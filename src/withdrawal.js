export const withdrawalRoles=['1338461395443908711','1357259886110572564'];
export const voteClosed=(day,now)=>day<now.day||(day===now.day&&now.minute>=960);
export const canDecide=member=>withdrawalRoles.some(r=>member?.roles?.includes(r));
export const withdrawalKey=(day,id)=>`withdrawal:v1:${day}:${id}`;
export async function decideWithdrawal(storage,day,id,actor,accept,now){
 if(!canDecide(actor))return 'unauthorized';
 return storage.transaction(async tx=>{
  const key=withdrawalKey(day,id),t=await tx.get(key),op=await tx.get('op14:'+day);
  if(!t||t.status!=='pending'||!op||op.status==='cancelled'||day!==now.day||now.minute>=1320)return 'closed';
  const status=accept?'accepted':'refused';
  await tx.put(key,{...t,status,decidedBy:actor.user.id,decidedAt:Date.now()});
  if(accept){
   await tx.put(`vote14:${day}:${id}`,'Absent');
   const gmKey=`gm-confirm:v1:${day}:${id}`,gm=await tx.get(gmKey);
   if(gm)await tx.put(gmKey,{...gm,decision:null});
   if(op.final){op.final=op.final.map(m=>m.id===id?{...m,vote:'Absent',withdrawalAuthorized:true}:m);await tx.put('op14:'+day,op);}
   await tx.put(`dirty152:${day}`,true);
  }
  return status;
 });
}
