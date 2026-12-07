import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Monitor} from '../src/monitor.mjs';
import {formDefaults} from '../web/form.mjs';
test('date-only historical tank corrections retain precision and original calibration',()=>{
const m=new Monitor(':memory:');try{
 const original=m.save({id:'historic',kind:'tank',observedDate:'2025-01-02',timePrecision:'date',height:50,provenance:{source:'synthetic'}},{imported:true,tankConfig:{height:100,litresPerCm:10,offset:-5,unusable:100,reserve:200,buffer:50}});
 assert.equal(formDefaults(original,'Editor').localTime,'2025-01-02');
 const correction=m.save({id:'corrected',kind:'tank',supersedes:'historic',observedDate:'2025-01-02',timePrecision:'date',height:51});assert.equal(correction.observedAt,undefined);assert.equal(correction.calculated.total,460);
 assert.throws(()=>m.save({id:'invalid',kind:'tank',supersedes:'historic',observedDate:'2025-02-30',timePrecision:'date',height:51}),/Datum/);
 assert.equal(m.history('tank').length,2);
}finally{m.close();}
});
