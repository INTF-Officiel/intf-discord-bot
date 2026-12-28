import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blank,capture,report,localHour,due,parisParts} from '../src/presence-logic.js';
const day='2026-12-21',at=localHour(day,21),map={a:'x',b:'y',c:'z',d:'w'};
const op={status:'confirmed',final:true,members:[{id:'a',vote:'Disponible'},{id:'b',vote:'Absent'},{id:'c',vote:'Disponible'},{id:'d',vote:'Incertain'},{id:'e',vote:'Sans réponse'}]};
const s=(t,ids)=>({ok:true,updated:new Date(t).toISOString(),players:ids.length,gameIds:ids});
test('Paris hours follow summer and winter time',()=>{
 assert.equal(new Date(at).toISOString(),'2026-12-21T20:00:00.000Z');
 assert.equal(new Date(localHour('2026-07-21',21)).toISOString(),'2026-07-21T19:00:00.000Z');
 assert.equal(parisParts(at).minute,1260);
});
test('one poll per minute all day',()=>{assert.equal(due(at,at-60000),true);assert.equal(due(at+1000,at),false);assert.equal(due(at-36000000,at-36060000),true);});
test('daily first, 21 and 22, late join, departure and votes',()=>{
 let state=blank(day);
 state=capture(state,s(at-36000000,['x']),map,at-36000000);
 for(let i=0;i<=60;i++){let t=at+i*60000;state=capture(state,s(t,i<20?['x']:['y']),map,t);}
 const r=report(state,op,map,at+3690000);
 assert.equal(r.complete,true);
 assert.deepEqual(r.rows.map(x=>[x.vote,x.start,x.end,x.attendance]),[
 ['Disponible','online','not_observed','observed'],['Absent','not_observed','online','observed'],['Disponible','not_observed','not_observed','not_observed'],['Incertain','not_observed','not_observed','not_observed'],['Sans réponse','unmapped','unmapped','unmapped']]);
 assert.equal(r.rows[0].dayFirst,at-36000000);
 assert.equal(r.rows[1].firstOperation,at+20*60000);
 assert.equal(r.rows[0].observedMinutes,19);
 assert.equal(r.rows[1].observedMinutes,40);
 assert.equal(r.rows[4].observedMinutes,null);
});
test('stale, invalid, duplicate, gap, cancelled and unmapped',()=>{
 let state=blank(day);
 state=capture(state,s(at,['x']),map,at);
 assert.equal(capture(state,s(at,['y']),map,at),state);
 assert.equal(capture(state,s(at+60000,['y']),map,at+180000),state);
 state=capture(state,s(at+3600000,[]),map,at+3600000);
 const r=report(state,op,map,at+3690000);
 assert.equal(r.rows[2].attendance,'unknown');
 assert.equal(r.complete,false);
 assert.equal(report(state,{...op,status:'cancelled'},map,at+3690000),null);
 assert.equal(report(state,{...op,final:false},map,at+3690000),null);
 assert.equal(report(state,op,{a:'x',b:'x'},at+3690000).rows[0].attendance,'unmapped');
});

test('Kova partial observations keep unseen and departed players unknown, even with full temporal coverage',()=>{
 let state=blank(day);
 for(let i=0;i<=60;i++){
  const t=at+i*60000;
  state=capture(state,{...s(t,i<20?['x']:['y']),source:'kova_staff',coverage:'partial'},map,t);
 }
 const r=report(state,op,map,at+3690000);
 assert.equal(r.partial,true);assert.equal(r.complete,false);
 assert.deepEqual(r.rows.map(x=>[x.start,x.end,x.attendance]),[
  ['online','unknown','observed'],['unknown','online','observed'],['unknown','unknown','unknown'],['unknown','unknown','unknown'],['unmapped','unmapped','unmapped']
 ]);
 assert.equal(r.rows[0].observedMinutes,19);assert.equal(r.rows[1].observedMinutes,40);
});
test('mixed legacy and Kova observations preserve history but never infer complete coverage',()=>{
 let state=blank(day);
 for(let i=0;i<=60;i++){
  const t=at+i*60000;
  state=capture(state,{...s(t,['x']),...(i>=30?{source:'kova_staff',coverage:'partial'}:{})},map,t);
 }
 const r=report(state,op,map,at+3690000);
 assert.equal(r.partial,true);assert.equal(r.complete,false);
 assert.equal(r.rows[1].start,'not_observed');assert.equal(r.rows[1].end,'unknown');assert.equal(r.rows[1].attendance,'unknown');
 assert.equal(capture(state,{...s(at+60*60000+1000,[]),source:'kova_staff',coverage:'full'},map,at+60*60000+1000),state);
});
