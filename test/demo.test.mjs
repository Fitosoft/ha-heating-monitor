import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDemo} from '../src/demo.mjs';
test('isolated demo can save tank and thermostat without HA or disk data',async()=>{
 const {server,monitor}=createDemo();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}/`;
 try{
  const setup=await fetch(base+'api/bootstrap').then(r=>r.json());assert.equal(setup.demo,true);assert.equal(setup.tankConfigured,true);
  const inventory=await fetch(base+'api/radiators').then(r=>r.json());assert.equal(inventory.available,true);
  const common={observedAt:'2026-01-02T18:00:00+01:00'};
  for(const entry of [{...common,id:'demo-tank',kind:'tank',height:50},{...common,id:'demo-thermostat',kind:'thermostat',entityId:inventory.radiators[0].entity_id,value:inventory.radiators[0].options[1]}]){
   const response=await fetch(base+'api/records',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':setup.csrf},body:JSON.stringify(entry)});assert.equal(response.status,201);
   assert.equal((await fetch(base+'api/history?kind='+entry.kind).then(r=>r.json())).length,1);
  }
 }finally{await new Promise(resolve=>server.close(resolve));monitor.close();}
 const fresh=createDemo();assert.equal(fresh.monitor.history('tank').length,0);fresh.monitor.close();
});
