import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formDefaults,correctionTimes,viennaCandidates,resolveViennaTime,measurementGroups,observedConfiguration} from '../web/form.mjs';
test('new entries use current Vienna date/time and signed-in person',()=>{
 const draft=formDefaults(null,'Demo User',new Date('2026-07-01T10:15:30Z'));
 assert.deepEqual(draft,{localTime:'2026-07-01T12:15:30',offset:'+02:00',actor:'Demo User',note:'',supersedes:''});
 assert.equal(formDefaults(null,null,new Date('2026-01-01T10:00:00Z')).actor,'');
});
test('Austrian time resolves automatically by observation date and rejects nonexistent spring time',()=>{
 assert.equal(resolveViennaTime('2026-01-02T18:00'),'2026-01-02T17:00:00.000Z');
 assert.equal(resolveViennaTime('2026-07-02T18:00'),'2026-07-02T16:00:00.000Z');
 assert.deepEqual(viennaCandidates('2026-03-29T02:30'),[]);
 assert.throws(()=>resolveViennaTime('2026-03-29T02:30'),/existiert nicht/);
 const first='2026-10-25T00:30:00.000Z',second='2026-10-25T01:30:00.000Z';
 assert.deepEqual(viennaCandidates('2026-10-25T02:30'),[first,second]);
 assert.equal(resolveViennaTime('2026-10-25T02:30',first),first);
 assert.equal(resolveViennaTime('2026-10-25T02:30',second),second);
 assert.throws(()=>resolveViennaTime('2026-10-25T02:30'),/zweimal/);
 assert.equal(resolveViennaTime('2026-01-02T18:00:00.123'),'2026-01-02T17:00:00.123Z');
});
test('20 active fields are grouped by reading location; historical valve is not offered for new records',()=>{
 const keys=measurementGroups.flatMap(g=>g.fields.map(f=>f[0]));
 assert.equal(keys.length,20);assert.equal(new Set(keys).size,20);assert.equal(keys.includes('valveScale'),false);
 assert.deepEqual(measurementGroups.find(g=>g.title==='LOGON PLUS').fields.map(f=>f[0]),['mode','phase','roomSetpoint','boilerDigital']);
});
test('configuration is confirmed only by selecting an observed value, not by displaying last known text',()=>{
 assert.deepEqual(observedConfiguration({mode:'',pumpSetting:'B',energy:'WP'},['mode','pumpSetting','energy']),['pumpSetting','energy']);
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
