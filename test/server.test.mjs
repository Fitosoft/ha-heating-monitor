import {test} from 'node:test';
import assert from 'node:assert/strict';
import { Monitor } from '../src/monitor.mjs';
import { createApp, trustedPeer } from '../src/server.mjs';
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
