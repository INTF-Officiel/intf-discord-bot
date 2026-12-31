import test from 'node:test';import assert from 'node:assert/strict';import {outcome,transition} from '../src/discipline.js';
const row={vote:'Disponible',start:'not_observed',end:'not_observed',attendance:'not_observed'},report={complete:true,partial:false};
test('absence fiable uniquement',()=>{assert.equal(outcome(row,report),'absent');for(const r of [{...row,vote:'Absent'},{...row,start:'unmapped'},{...row,end:'unknown'},{...row,withdrawalAuthorized:true}])assert.equal(outcome(r,report),null);assert.equal(outcome(row,{complete:false}),null);assert.equal(outcome(row,{...report,partial:true}),null);for(const status of ['pending','accepted'])assert.equal(outcome(row,report,{status}),null);});
test('presence même entre les fenêtres',()=>assert.equal(outcome({...row,attendance:'observed'},report),'present'));
test('progression et plafond',()=>{let s={level:0,progress:0};for(let i=1;i<=4;i++){s=transition(s,'absent');assert.equal(s.level,Math.min(i,3));}});
test('six présences effacent deux niveaux',()=>{let s={level:2,progress:0};for(let i=1;i<=6;i++){s=transition(s,'present');assert.equal(s.level,i<3?2:i<6?1:0);assert.equal(s.progress,i%3);}});
test('absence remet compteur à zéro',()=>assert.deepEqual(transition({level:1,progress:2},'absent'),{level:2,progress:0}));
