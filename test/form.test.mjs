import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formDefaults,correctionTimes} from '../web/form.mjs';
test('new entries use current Vienna date/time and signed-in person',()=>{
 const draft=formDefaults(null,'Demo User',new Date('2026-07-01T10:15:30Z'));
 assert.deepEqual(draft,{localTime:'2026-07-01T12:15:30',offset:'+02:00',actor:'Demo User',note:'',supersedes:''});
 assert.equal(formDefaults(null,null,new Date('2026-01-01T10:00:00Z')).actor,'');
});
test('editing preloads original identity, observation time, note and correction link',()=>{
 const row={id:'original',observedAt:'2026-10-25T01:30:00Z',actor:'Original Observer',note:'Demo'};
 assert.deepEqual(formDefaults(row,'Current Editor'),{localTime:'2026-10-25T02:30:00',offset:'+01:00',actor:'Original Observer',note:'Demo',supersedes:'original'});
 assert.equal(formDefaults({...row,observedAt:'2026-10-25T00:30:00Z'},'Editor').offset,'+02:00');
 assert.equal(formDefaults({...row,observedAt:'2026-01-02T17:00:00.123Z'},'Editor').localTime,'2026-01-02T18:00:00.123');
});
test('corrections retain individual original field times unless observation time is changed',()=>{
 const row={observedAt:'2026-01-01T10:00:00Z',fieldTimes:{flow:'2026-01-01T09:59:00Z'}};
 assert.deepEqual(correctionTimes(row,row.observedAt,{flow:41,pressure:1}),{flow:'2026-01-01T09:59:00Z',pressure:row.observedAt});
 assert.equal(correctionTimes(row,'2026-01-01T11:00:00Z',{flow:41}),undefined);
});
