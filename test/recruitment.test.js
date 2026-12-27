import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recruitDecision,recruitAnnounce,retryRecruitment,clearRecruitRetry,recruitInspect,recruitCorrect,recruitResetPending} from '../src/recruitment.js';
const actor='692422381385416775',member='123456789012345678',bot='223456789012345678';
const RECRUIT='1338530901566427217',U0='1545044324998185030',INTF='1338770019798089749',ALPHA='1338480305916350464',BRAVO='1549402263934476318';
const nick='U0 | John Campbell 1U0';
const accept={member,action:'accept',unit:'ALPHA',nick};
const welcome='✅ <@'+member+'>, candidature acceptée ! Bienvenue parmi nous au sein de l’International Nations Task Force. Tu intègres officiellement l’Unité Zéro. 🫡';
class Storage extends Map{async put(k,v){this.set(k,structuredClone(v));}async delete(k){super.delete(k);}}
function fixture({already=false,unauthorized=false}={}){
 const store=new Storage(),env={DISCORD_TOKEN:'test'};
 const calls={patch:0,post:0,history:0};let failPatch=false,failPost=false,lossPatch=false,lossPost=false;
 let target={user:{id:member},roles:already?[U0,INTF,ALPHA]:[RECRUIT],nick:already?nick:null,joined_at:'2026-12-01T10:00:00Z'};
 const history=[];
 const original=globalThis.fetch;
 globalThis.fetch=async(url,o)=>{
  const path=url.split('/api/v10')[1],body=o.body?JSON.parse(o.body):null;
  if(path.endsWith('/members/'+actor))return Response.json({user:{id:actor},roles:[]});
  if(/\/members\/\d+$/.test(path)&&!path.endsWith('/members/'+member))return Response.json({user:{id:path.split('/').at(-1)},roles:[]});
  if(path.endsWith('/members/'+member)){
   if(o.method==='PATCH'){
    calls.patch++;
    if(failPatch){failPatch=false;return new Response(null,{status:503});}
    target={...target,...body};
    if(lossPatch){lossPatch=false;throw Error('Network response lost');}
   }
   return Response.json(target);
  }
  if(path==='/users/@me')return Response.json({id:bot});
  if(path.includes('/messages?limit=')){calls.history++;return Response.json(history);}
  if(path.endsWith('/messages')&&o.method==='POST'){
   calls.post++;
   if(failPost){failPost=false;return new Response(null,{status:503});}
   const msg={id:'323456789012345678',author:{id:bot},content:body.content,timestamp:new Date().toISOString()};
   history.push(msg);
   if(lossPost){lossPost=false;throw Error('Network response lost');}
   return Response.json(msg);
  }
  throw Error('Unexpected request '+path);
 };
 return {store,env,calls,history,restore:()=>{globalThis.fetch=original;},failPatch:()=>{failPatch=true;},failPost:()=>{failPost=true;},lossPatch:()=>{lossPatch=true;},lossPost:()=>{lossPost=true;},target:()=>target,
  reset:()=>{target={...target,roles:[RECRUIT],nick:null};},
  decision:(input=accept,by=actor)=>recruitDecision(env,store,by,input),
  announce:()=>recruitAnnounce(env,store,actor,member),
  retry:confirm=>retryRecruitment(env,store,actor,member,confirm)};
}
test('acceptance and repeated same acceptance are idempotent, role/nick changes not allowed',async()=>{
 const f=fixture();
 try{
  assert.equal((await f.decision()).ok,true);
  assert.equal((await f.decision()).alreadyApplied,true);
  assert.equal(f.calls.patch,1);
  assert.deepEqual(f.target().roles,[U0,INTF,ALPHA]);
  await assert.rejects(f.decision({...accept,unit:'BRAVO'}),/already integrated|differs/);
  assert.equal(f.calls.patch,1);
 }finally{f.restore();}
});
test('legacy already-integrated U0 is recoverable without a second role patch',async()=>{
 const f=fixture({already:true});
 try{
  assert.equal((await f.decision()).alreadyApplied,true);
  assert.equal(f.calls.patch,0);
  f.history.push({id:'old',author:{id:bot},content:welcome});
  assert.equal((await f.announce()).alreadyAnnounced,true);
  assert.equal(f.calls.post,0);
 }finally{f.restore();}
});
test('Discord PATCH failure can be retried from admin command, but announcement waits for RH',async()=>{
 const f=fixture();
 try{
  f.failPatch();await assert.rejects(f.decision(),/503/);
  assert.equal((await f.retry(false)).announcement,'not_requested');
  assert.equal(f.calls.patch,2);assert.equal(f.calls.post,0);
  assert.equal((await f.announce()).ok,true);assert.equal(f.calls.post,1);
  assert.equal((await f.announce()).alreadyAnnounced,true);assert.equal(f.calls.post,1);
 }finally{f.restore();}
});
test('lost PATCH response and lost POST response do not cause duplicate mutations',async()=>{
 const f=fixture();
 try{
  f.lossPatch();await assert.rejects(f.decision(),/lost/);
  assert.equal((await f.decision()).alreadyApplied,true);assert.equal(f.calls.patch,1);
  f.lossPost();await assert.rejects(f.announce(),/lost/);
  assert.equal((await f.retry(false)).announcement,'existing');
  assert.equal(f.calls.post,1);assert.equal(f.calls.history,1);
 }finally{f.restore();}
});
test('legacy command requires explicit RH confirmation to announce and refuses fresh untracked recruits',async()=>{
 let f=fixture({already:true});
 try{
  assert.equal((await f.retry(false)).announcement,'not_requested');
  assert.equal(f.calls.post,0);
  assert.equal((await f.retry(true)).announcement,'sent');
 }finally{f.restore();}
 f=fixture();
 try{await assert.rejects(f.retry(true),/Aucune acceptation/);assert.equal(f.calls.patch,0);assert.equal(f.calls.post,0);}finally{f.restore();}
});
test('unauthorized actor and rejecting an integrated U0 are denied',async()=>{
 const f=fixture({already:true});
 try{
  await assert.rejects(f.decision(accept,'423456789012345678'),/denied/);
  await assert.rejects(f.decision({member,action:'reject',reason:'test'}),/eligible/);
  assert.equal(f.calls.patch,0);
 }finally{f.restore();}
});
test('a completed old acceptance cannot re-integrate a reset member; a new RH acceptance can',async()=>{
 const f=fixture();
 try{
  await f.decision();f.reset();
  await assert.rejects(f.retry(false),/Aucune acceptation/);
  await clearRecruitRetry(f.store,member);
  assert.equal((await f.decision()).ok,true);assert.equal(f.calls.patch,2);
 }finally{f.restore();}
});
test('simultaneous RPCs result in single role PATCH and single announcement',async()=>{
 const f=fixture();
 try{
  await Promise.all([f.decision(),f.decision()]);
  await Promise.all([f.announce(),f.announce()]);
  assert.equal(f.calls.patch,1);assert.equal(f.calls.post,1);
 }finally{f.restore();}
});

test('live inspection and safe correction of accepted U0 preserve welcome checkpoint',async()=>{
 const f=fixture();
 try{
  assert.equal((await recruitInspect(f.env,f.store,actor,member)).state,'recruit');
  await f.decision();await f.announce();
  const live=await recruitInspect(f.env,f.store,actor,member);
  assert.deepEqual(live.details,{rp:'John Campbell',call:'1U0',unit:'ALPHA'});
  const data={member,nick:'U0 | John Campbell 2U0',unit:'BRAVO',previousNick:nick,previousUnit:'ALPHA'};
  assert.equal((await recruitCorrect(f.env,f.store,actor,data)).alreadyApplied,false);
  assert.equal((await recruitCorrect(f.env,f.store,actor,data)).alreadyApplied,true);
  assert.equal(f.calls.patch,2);
  assert.equal(f.target().roles.includes(BRAVO),true);
  assert.equal(f.target().roles.includes(ALPHA),false);
  assert.equal((await f.announce()).alreadyAnnounced,true);assert.equal(f.calls.post,1);
  await assert.rejects(recruitCorrect(f.env,f.store,actor,{...data,nick:'U0 | John Campbell 3U0'}),/correspond/);
 }finally{f.restore();}
});

test('reset pending clears only bot retry record, never demotes an integrated member',async()=>{
 const f=fixture();
 try{
  f.failPatch();await assert.rejects(f.decision(),/503/);
  assert.equal((await recruitResetPending(f.env,f.store,actor,member)).ok,true);
  await assert.rejects(f.retry(false),/Aucune acceptation/);
  await f.decision();
  await assert.rejects(recruitResetPending(f.env,f.store,actor,member),/plus Recrue/);
 }finally{f.restore();}
});
