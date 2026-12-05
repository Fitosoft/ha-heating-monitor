import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Monitor} from '../src/monitor.mjs';
import {archiveOnce} from '../src/archive.mjs';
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
