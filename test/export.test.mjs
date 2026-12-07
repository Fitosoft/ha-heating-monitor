import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Monitor} from '../src/monitor.mjs';
import {createApp} from '../src/server.mjs';
import {parseCsv} from '../src/csv.mjs';
test('CSV download includes all observations and corrections, precision and safe spreadsheet text',async()=>{
 const m=new Monitor(':memory:');const s=createApp({monitor:m,local:true});
 for(let i=0;i<105;i++)m.save({id:'m'+i,observedAt:'2026-01-02T10:00:00Z',actor:'=formula',values:{flow:0}});
 await new Promise(r=>s.listen(0,'127.0.0.1',r));
 try{const response=await fetch(`http://127.0.0.1:${s.address().port}/api/export?kind=measurement`);assert.equal(response.status,200);assert.match(response.headers.get('content-disposition'),/attachment/);const rows=parseCsv(await response.text());assert.equal(rows.length,106);assert.ok(rows[0].includes('flow'));assert.equal(rows[1][rows[0].indexOf('flow')],'0');assert.equal(rows[1][rows[0].indexOf('actor')],"'=formula");}finally{await new Promise(r=>s.close(r));m.close();}
});
