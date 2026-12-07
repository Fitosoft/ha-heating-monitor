import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Monitor} from '../src/monitor.mjs';
import {archiveOnce,startArchive} from '../src/archive.mjs';
test('one cached HA read archives configured states per five-minute slot; no sensor refresh',async()=>{
 const monitor=new Monitor(':memory:');const calls=[];
 const request=async type=>{calls.push(type);return [{entity_id:'sensor.demo',state:'12',last_changed:'2026-01-01T10:00:00Z',last_updated:'2026-01-01T10:00:00Z'}];};
 try{
  await archiveOnce(monitor,['sensor.demo','sensor.missing'],request,'2026-01-01T10:01:00Z');
  await archiveOnce(monitor,['sensor.demo','sensor.missing'],request,'2026-01-01T10:02:00Z');
  assert.deepEqual(calls,['get_states','get_states']);
  const rows=monitor.db.prepare('SELECT payload FROM sensor_archive ORDER BY entity_id').all().map(r=>JSON.parse(r.payload));
  assert.equal(rows.length,2);assert.equal(rows[0].value,12);assert.equal(rows[1].state,'missing');assert.equal(rows[1].value,null);
  assert.equal(rows[0].capturedAt,'2026-01-01T10:01:00.000Z');
 }finally{monitor.close();}
});
test('labeled climate and radiator entities are discovered with room metadata; explicit sensors retained',async()=>{
 const monitor=new Monitor(':memory:');const calls=[];
 const responses={
  'get_states':[{entity_id:'sensor.demo_temperature',state:'21',last_updated:'2026-01-01T10:00:00Z',attributes:{unit_of_measurement:'°C',device_class:'temperature'}},{entity_id:'input_select.heizung_hk_demo',state:'3'},{entity_id:'sensor.demo_outside',state:'-2'}],
  'config/label_registry/list':[{label_id:'room',name:'Heizung – Raumklima'},{label_id:'hk',name:'Heizung – Heizkörper'}],
  'config/entity_registry/list':[{entity_id:'sensor.demo_temperature',device_id:'d',labels:['room']},{entity_id:'input_select.heizung_hk_demo',area_id:'a',labels:['hk']},{entity_id:'sensor.disabled',disabled_by:'user',labels:['room']},{entity_id:'sensor.unrelated',labels:[]}],
  'config/device_registry/list':[{id:'d',area_id:'a'}],
  'config/area_registry/list':[{area_id:'a',name:'Demo',floor_id:'demo_floor'}]
 };
 try{
  const result=await archiveOnce(monitor,['sensor.demo_outside'],async type=>{calls.push(type);return responses[type];},'2026-01-01T10:01:00Z',{discover:true});
  assert.equal(result.count,3);assert.equal(calls.filter(c=>c==='get_states').length,1);
  const rows=monitor.db.prepare('SELECT payload FROM sensor_archive ORDER BY entity_id').all().map(r=>JSON.parse(r.payload));
  const climate=rows.find(r=>r.entityId==='sensor.demo_temperature');assert.equal(climate.areaId,'a');assert.equal(climate.areaName,'Demo');assert.equal(climate.floorId,'demo_floor');
  assert.equal(climate.deviceClass,'temperature');assert.equal(rows.find(r=>r.entityId.startsWith('input_select.')).state,'3');
 }finally{monitor.close();}
});
test('archive runs every 300 seconds, exposes failures, resumes and stops safely',async t=>{
 t.mock.timers.enable({apis:['setInterval']});const monitor=new Monitor(':memory:');let calls=0,fail=true;
 const stop=startArchive(monitor,['sensor.demo'],{request:async()=>{calls++;if(fail)throw Error('private data must not be logged');return [{entity_id:'sensor.demo',state:'10'}];}});
 try{
  await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,1);assert.equal(stop.status.state,'error');
  fail=false;t.mock.timers.tick(299999);assert.equal(calls,1);t.mock.timers.tick(1);
  await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,2);assert.equal(stop.status.state,'running');assert.equal(stop.status.entities,1);assert.ok(stop.status.lastSuccess);
  await stop();t.mock.timers.tick(300000);assert.equal(calls,2);
 }finally{await stop();monitor.close();t.mock.timers.reset();}
});
test('registry failure does not discard explicitly configured sensors; restart keeps a slot idempotent',async()=>{
 const monitor=new Monitor(':memory:');const request=async type=>{if(type!=='get_states')throw Error('registry unavailable');return [{entity_id:'sensor.demo',state:'unknown'}];};
 try{
  const first=await archiveOnce(monitor,['sensor.demo'],request,'2026-01-01T10:01:00Z',{discover:true});
  const second=await archiveOnce(monitor,['sensor.demo'],request,'2026-01-01T10:02:00Z',{discover:true});
  assert.equal(first.discoveryAvailable,false);assert.equal(second.count,1);
  const rows=monitor.db.prepare('SELECT payload FROM sensor_archive').all();assert.equal(rows.length,1);const row=JSON.parse(rows[0].payload);assert.equal(row.state,'unknown');assert.equal(row.value,null);
 }finally{monitor.close();}
});
