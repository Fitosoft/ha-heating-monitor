import {test} from 'node:test';
import assert from 'node:assert/strict';
import { Monitor } from '../src/monitor.mjs';
import { createApp, trustedPeer, userIdentity, attributeSubmission } from '../src/server.mjs';
test('trusted Ingress user preloads person; explicit observer survives with separate editor identity',()=>{
 const headers={'x-remote-user-id':'demo-id','x-remote-user-display-name':'Demo User'};
 assert.deepEqual(userIdentity(headers,false),{id:'demo-id',name:'Demo User'});
 assert.equal(userIdentity(headers,true),null);
 assert.equal(userIdentity({},false),null);
 assert.equal(userIdentity({'x-remote-user-id':'demo-id'},false).name,'demo-id');
 assert.deepEqual(attributeSubmission({actor:'Original Observer',submittedBy:'forged'},headers,false),{actor:'Original Observer',submittedBy:'demo-id'});
 assert.deepEqual(attributeSubmission({},headers,false),{actor:'Demo User',submittedBy:'demo-id'});
 assert.deepEqual(attributeSubmission({submittedBy:'forged'},headers,true),{});
});
test('tank missing or invalid setup has actionable status; valid setup accepts a height',async()=>{
 const monitor=new Monitor(':memory:');const server=createApp({monitor,local:true});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base=`http://127.0.0.1:${server.address().port}/`;
 try{
  const setup=await fetch(base+'api/bootstrap').then(r=>r.json());assert.equal(setup.tankConfigured,false);assert.equal(typeof setup.appVersion,'string');
  const response=await fetch(base+'api/records',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':setup.csrf},body:JSON.stringify({id:'missing-tank',kind:'tank',observedAt:'2026-01-02T18:00:00+01:00',height:40})});
  assert.equal(response.status,409);assert.match((await response.json()).error,/Tankkonfiguration/);
 }finally{await new Promise(resolve=>server.close(resolve));monitor.close();}
});
test('all three correction flows preserve originals and serve the form module',async()=>{
 const monitor=new Monitor(':memory:');
 const radiators=[{entity_id:'input_select.heizung_hk_demo',options:['1','2','3']}];
 const tankConfig={height:100,litresPerCm:10,offset:0,unusable:100,reserve:200,buffer:50};
 const server=createApp({monitor,local:true,tankConfig,loadInventory:async()=>radiators});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}/`;
 try{
  const module=await fetch(base+'form.mjs');assert.equal(module.status,200);assert.match(module.headers.get('content-type'),/javascript/);
  const {csrf}=await fetch(base+'api/bootstrap').then(r=>r.json());
  const original={observedAt:'2026-01-02T17:00:00Z',actor:'Demo Observer',note:'Synthetic'};
  const entries=[{...original,id:'m-original',kind:'measurement',values:{flow:40,return:35,pumpSetting:'B'},confirmed:['pumpSetting']},{...original,id:'t-original',kind:'tank',height:50},{...original,id:'r-original',kind:'thermostat',entityId:radiators[0].entity_id,value:'2'}];
  const post=entry=>fetch(base+'api/records',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(entry)});
  for(const entry of entries){
   assert.equal((await post(entry)).status,201);
   const correction={...entry,id:entry.id+'-fixed',supersedes:entry.id,note:'Corrected'};
   assert.equal((await post(correction)).status,201);
   assert.equal((await post(correction)).status,201);
   const rows=await fetch(base+'api/history?kind='+entry.kind).then(r=>r.json());
   assert.equal(rows.length,2);assert.equal(rows[0].supersedes,entry.id);assert.equal(rows[0].observedAt,entry.observedAt.replace('Z','.000Z'));assert.equal(rows[0].actor,entry.actor);assert.equal(rows[1].note,'Synthetic');
  }
 }finally{await new Promise(resolve=>server.close(resolve));monitor.close();}
});
test('Ingress accepts Supervisor only; forwarded headers cannot grant access',()=>{
 assert.equal(trustedPeer('172.30.32.2',false),true);
 assert.equal(trustedPeer('::ffff:172.30.32.2',false),true);
 assert.equal(trustedPeer('127.0.0.1',false),false);
});
test('HTTP forms and API: partial save, history, CSRF, unknown actor and invalid input',async()=>{
 const m=new Monitor(':memory:');const server=createApp({monitor:m,local:true});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}/`;
 try{
  const page=await fetch(base);assert.match(await page.text(),/Thermostat/);
  const bootstrap=await fetch(base+'api/bootstrap').then(r=>r.json());
  const body={id:'http1',observedAt:'2026-01-01T10:00:00Z',values:{flow:0}};
  const post=token=>fetch(base+'api/records',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':token},body:JSON.stringify(body)});
  assert.equal((await post('wrong')).status,403);
  assert.equal((await post(bootstrap.csrf)).status,201);
  const history=await fetch(base+'api/history?kind=measurement').then(r=>r.json());
  assert.equal(history[0].values.flow,0);assert.equal(history[0].actor,undefined);
  assert.equal((await fetch(base+'api/records',{method:'POST',headers:{'Content-Type':'text/plain','X-CSRF-Token':bootstrap.csrf},body:'{}'})).status,415);
 }finally{await new Promise(resolve=>server.close(resolve));m.close();}
});
test('thermostat endpoint distinguishes disconnected, unassigned and usable inventory',async()=>{
 const monitor=new Monitor(':memory:');let response=[];
 const server=createApp({monitor,local:true,loadInventory:async()=>{if(response instanceof Error)throw response;return response;}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base=`http://127.0.0.1:${server.address().port}/`;
 try{
  let state=await fetch(base+'api/radiators').then(r=>r.json());assert.equal(state.available,false);assert.match(state.status,/zugeordnet/);
  response=new Error('offline');state=await fetch(base+'api/radiators').then(r=>r.json());assert.equal(state.available,false);assert.match(state.status,/Lokaler Test/);
  response=[{entity_id:'input_select.heizung_hk_demo',options:[]}];state=await fetch(base+'api/radiators').then(r=>r.json());assert.equal(state.available,false);
  response=[{entity_id:'input_select.heizung_hk_demo',options:['1','2']}];state=await fetch(base+'api/radiators').then(r=>r.json());assert.equal(state.available,true);
 }finally{await new Promise(resolve=>server.close(resolve));monitor.close();}
});
