import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inventory, snapshot, readCommand} from '../src/ha.mjs';
test('HA inventory inherits device room, respects label and excludes disabled entities',()=>{
 const result=inventory({entities:[{entity_id:'input_select.heizung_hk_demo',device_id:'d',labels:['hk']},{entity_id:'input_select.heizung_hk_disabled',disabled_by:'user',labels:['hk']}],devices:[{id:'d',area_id:'a'}],areas:[{area_id:'a',name:'Demo'}],labels:[{label_id:'hk',name:'Heizung – Heizkörper'}],states:[{entity_id:'input_select.heizung_hk_demo',attributes:{options:['1','2']}}]});
 assert.equal(result.length,1);assert.equal(result[0].area_id,'a');assert.equal(result[0].areaName,'Demo');
});
test('archive distinguishes source timestamps from capture; unavailable is preserved',()=>{
 const s=snapshot({entity_id:'sensor.demo',state:'unavailable',last_changed:'2026-01-01T10:00:00Z',last_updated:'2026-01-01T11:00:00Z',last_reported:'2026-01-01T12:00:00Z'},'2026-01-01T13:00:00Z');
 assert.equal(s.value,null);assert.equal(s.state,'unavailable');assert.equal(s.lastReported,'2026-01-01T12:00:00.000Z');assert.equal(s.capturedAt,'2026-01-01T13:00:00.000Z');
});
test('HA adapter rejects control commands before connecting',async()=>{
 await assert.rejects(readCommand('call_service'),/Lesebefehl/);
});
