import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Monitor, fields, derived, tank } from '../src/monitor.mjs';

const at = '2026-01-02T18:00:00+01:00';
function entry(id, values, extra={}) { return {id, observedAt:at, values, ...extra}; }
test('21 optional fields; derived values require paired observations', () => {
  assert.equal(fields.length,21);
  assert.deepEqual(derived({flow:40}),{});
  assert.equal(derived({flow:40,return:40}).spread,0);
  assert.ok(Math.abs(derived({roomTemperature:10,humidity:50}).dewPoint-0.05)<0.1);
});
test('partial observations, missing values, confirmation, immutable corrections and idempotency', () => {
  const m = new Monitor(':memory:');
  try {
    m.save(entry('one',{pressure:0,pumpSetting:'B'}));
    m.save(entry('two',{flow:40,pumpSetting:'B'},{confirmed:['pumpSetting']}));
    assert.deepEqual(m.history('measurement')[0].values,{flow:40,pumpSetting:'B'});
    assert.equal(m.latestConfig().pumpSetting.value,'B');
    assert.equal(m.history('measurement')[1].values.pumpSetting,undefined);
    assert.equal(m.history('measurement')[1].values.pressure,0);
    m.save(entry('two',{flow:40,pumpSetting:'B'},{confirmed:['pumpSetting']}));
    assert.equal(m.history('measurement').length,2);
    assert.throws(()=>m.save(entry('two',{flow:41})),/ID/);
    m.save(entry('three',{flow:41},{supersedes:'two'}));
    assert.equal(m.history('measurement').length,3);
    assert.equal(m.history('measurement')[1].values.flow,40);
    assert.throws(()=>m.save(entry('bad',{humidity:101})),/Wert/);
    assert.throws(()=>m.save(entry('bad',{flow:Infinity})),/Wert/);
    assert.throws(()=>m.save(entry('bad',{invented:1})),/Feld/);
    assert.throws(()=>m.save(entry('bad',{flow:1},{observedAt:'2026-10-25T02:30'})),/Zeit/);
  } finally {m.close();}
});
test('thermostats record changes only against HA inventory; correction preserves history',()=>{
  const m=new Monitor(':memory:');
  const radiators=[{entity_id:'input_select.heizung_hk_demo',options:['0','1','2','3']}];
  const e={id:'t1',observedAt:at,kind:'thermostat',entityId:radiators[0].entity_id,value:'2'};
  try {
    m.save(e,{radiators});
    assert.throws(()=>m.save({...e,id:'t2'},{radiators}),/Änderung/);
    assert.throws(()=>m.save({...e,id:'t3',value:'9'},{radiators}),/Heizkörper/);
    m.save({...e,id:'t4',value:'3'},{radiators});
    assert.equal(m.history('thermostat').length,2);
  } finally {m.close();}
});
test('standard rotary observations accept quarter marks, keep off/frost distinct and reject arbitrary fractions',()=>{
 const m=new Monitor(':memory:'),radiators=[{entity_id:'input_select.heizung_hk_demo',options:['Aus','1','2','3','4','5']}];
 const base={kind:'thermostat',observedAt:at,entityId:radiators[0].entity_id};
 try{
  for(const [id,value]of [['q1','0'],['q2','*'],['q3','2,25'],['q4','2.5'],['q5','2.75'],['q6','5']])m.save({...base,id,value},{radiators});
  assert.equal(m.history('thermostat')[0].value,'5');assert.equal(m.history('thermostat')[3].value,'2.25');
  assert.throws(()=>m.save({...base,id:'bad-quarter',value:'2.3'},{radiators}),/Heizkörper/);
  assert.throws(()=>m.save({...base,id:'bad-range',value:'5.25'},{radiators}),/Heizkörper/);
  assert.throws(()=>m.save({...base,id:'duplicate',value:'5,00'},{radiators}),/Änderung/);
 }finally{m.close();}
});
test('generic tank geometry, offsets and reserves, no forecast',()=>{
  assert.deepEqual(tank(50,{height:100,litresPerCm:10,offset:-5,unusable:100,reserve:200,buffer:50}),{correctedHeight:45,total:450,usable:350,aboveReserve:100});
  assert.throws(()=>tank(101,{height:100,litresPerCm:10,offset:0,unusable:0,reserve:0,buffer:0}),/Tank/);
});
test('SQLite restart and cold copy restore preserve records',()=>{
  const dir=mkdtempSync(join(tmpdir(),'heating-test-'));
  try {
    let m=new Monitor(join(dir,'source.sqlite'));m.save(entry('r1',{flow:20}));m.close();
    copyFileSync(join(dir,'source.sqlite'),join(dir,'restore.sqlite'));
    m=new Monitor(join(dir,'restore.sqlite'));assert.equal(m.history('measurement')[0].values.flow,20);m.close();
  } finally {rmSync(dir,{recursive:true,force:true});}
});
test('corrections replace configuration, paired values have independent times',()=>{
 const m=new Monitor(':memory:');try{
  m.save(entry('c1',{pumpSetting:'A',flow:40,return:35},{confirmed:['pumpSetting'],fieldTimes:{return:'2026-01-02T18:05:00+01:00'}}));
  assert.equal(m.history('measurement')[0].calculated.spread,undefined);
  m.save(entry('c2',{flow:41},{supersedes:'c1'}));
  assert.deepEqual(m.latestConfig(),{});
  assert.throws(()=>m.save(entry('c3',{flow:42},{supersedes:'c1'})),/Korrektur/);
  assert.throws(()=>m.save(entry('date',{flow:42},{observedAt:'2026-02-30T10:00:00Z'})),/Zeit/);
 }finally{m.close();}
});
test('editing tank observation preserves original calibration and observer, editor recorded separately',()=>{
 const m=new Monitor(':memory:');const calibration={height:100,litresPerCm:10,offset:0,unusable:100,reserve:200,buffer:50};
 try{
  m.save({id:'tank-original',kind:'tank',observedAt:at,height:50,actor:'Observer'},{tankConfig:calibration});
  m.save({id:'tank-corrected',kind:'tank',observedAt:at,height:51,actor:'Observer',submittedBy:'editor-id',supersedes:'tank-original'},{tankConfig:{...calibration,offset:-10}});
  const [corrected,original]=m.history('tank');assert.equal(corrected.calculated.total,510);assert.equal(original.calculated.total,500);
  assert.equal(corrected.actor,'Observer');assert.equal(corrected.submittedBy,'editor-id');assert.equal(corrected.supersedes,original.id);
 }finally{m.close();}
});
