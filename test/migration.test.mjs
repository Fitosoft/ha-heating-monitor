import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Monitor} from '../src/monitor.mjs';
import {writeCsv} from '../src/csv.mjs';
import {buildPlan,applyPlan,planFingerprint} from '../src/migration.mjs';
const columns=['messzeit_lokal','gruppe','aussen_c','vorlauf_c','ruecklauf_c','spreizung_k','druck_bar','kessel_c','betriebsart','heizphase','tag_soll_c','nacht_soll_c','brenner','heizkreispumpe','pumpeneinstellung','mischerstellung','bw270_wasser_c','bw270_status','oel_cm','oel_gesamt_l','oel_nutzbar_l','quelle','bemerkung'];
function measurements(data){return writeCsv([columns,...data.map(r=>columns.map(c=>r[c]??''))]);}
const config={tank:{height:120,litresPerCm:10,offset:0,unusable:100,reserve:200,buffer:50},calibrations:[{from:'2000-01-01',until:'2026-01-01',offset:-5},{from:'2026-01-01',offset:0}],context:{deliveries:[{date:'2025-01-01',litres:500,quality:'reported'}]}};
function plan(){return buildPlan({measurements:measurements([{messzeit_lokal:'2026-01-02T18:00:00+01:00',aussen_c:'0',vorlauf_c:'40',ruecklauf_c:'35',druck_bar:'1.2',betriebsart:'Automatik',heizphase:'Tag',tag_soll_c:'21',pumpeneinstellung:'B',bw270_status:'Kompressor aus',oel_cm:'50',bemerkung:'LOGON Raum-Soll 21 °C, Kessel-Ist digital 41 °C; BW270 Soll 47 °C, Tmin 45 °C, W.Pumpe WP. Heizraumtemperatur 10 °C und relative Luftfeuchte 50 % rF (gemessen); Heizraum-Taupunkt 0 °C (berechnet).'}]),oil:writeCsv([['Zeitstempel','Füllstand \ngemessen (cm)','Füllstand \nreal (cm)','Füllstand (l)','Füllstand nutzbar (l)','Zeitdifferenz','Ölverbrauch (l)','Verbrauch (l/Monat)','Restkapazität (Monaten)','',''],['2.1.2025','60','55','550','450','','','','99','','Original note']]),config});}
test('preview maps observations, preserves raw evidence, date precision and calibrated oil without old forecasts',()=>{
 const p=plan();assert.equal(p.counts.measurements,1);assert.equal(p.counts.oilHistory,1);assert.equal(p.counts.tankProjections,1);
 const measurement=p.records.find(r=>r.input.kind==='measurement').input;
 assert.equal(measurement.values.outside,0);assert.equal(measurement.values.boilerDigital,41);assert.equal(measurement.values.humidity,50);assert.equal(measurement.values.compressor,'Steht');
 const oil=p.records.find(r=>r.input.timePrecision==='date');assert.equal(oil.input.observedDate,'2025-01-02');assert.equal(oil.input.observedAt,undefined);assert.equal(oil.tankConfig.offset,-5);assert.equal(oil.input.provenance.cells[8],'99');
 assert.equal(p.fingerprint,planFingerprint(p));
 const m=new Monitor(':memory:');try{assert.throws(()=>applyPlan(m,p,'wrong'),/Bestätigung/);assert.equal(m.history('measurement').length,0);const result=applyPlan(m,p,p.fingerprint);assert.equal(result.imported,3);assert.equal(m.history('tank').find(r=>r.timePrecision==='date').calculated.total,550);assert.equal(applyPlan(m,p,p.fingerprint).imported,0);}finally{m.close();}
});
test('uncertain LOGON and compressor wording stays raw; no false inferred measurement',()=>{
 const p=buildPlan({measurements:measurements([{messzeit_lokal:'2026-01-02T18:00:00+01:00',betriebsart:'Automatik',bw270_status:'Wärmetauscher gerade gestartet (Nutzerangabe)',bemerkung:'Untere Anzeige 42 °C, Bedeutung unbestätigt; nicht als Kesseltemperatur verbucht.'}]),config});
 assert.equal(p.records[0].input.values.boilerDigital,undefined);assert.equal(p.records[0].input.values.compressor,undefined);assert.ok(p.warnings.some(w=>w.code==='ambiguous_display'));
});
test('transaction rolls back on existing ID conflict and backup restores previous content',()=>{
 const dir=mkdtempSync(join(tmpdir(),'heating-import-'));let m;
 try{
  m=new Monitor(join(dir,'source.sqlite'));const p=plan();const conflict=p.records.at(-1).input;
  m.save({id:conflict.id,observedAt:'2026-01-03T10:00:00Z',values:{flow:25}});
  const backupPath=join(dir,'before.sqlite');assert.throws(()=>applyPlan(m,p,p.fingerprint,{backupPath}),/ID/);assert.equal(m.history('measurement').length,1);assert.equal(m.history('tank').length,0);m.close();m=null;
  const restored=new Monitor(backupPath);assert.equal(restored.history('measurement')[0].values.flow,25);assert.equal(restored.db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');restored.close();
 }finally{if(m)m.close();rmSync(dir,{recursive:true,force:true});}
});
test('malformed rows and altered preview are rejected',()=>{
 const p=plan(),m=new Monitor(':memory:');try{
  applyPlan(m,p,p.fingerprint);const altered=structuredClone(p);altered.records[0].input.values.flow=90;assert.throws(()=>applyPlan(m,altered,p.fingerprint),/Vorschau/);
  assert.throws(()=>buildPlan({measurements:'a,b\n1',config}),/Spalten/);
 }finally{m.close();}
});
test('appending a source row preserves prior identity and unknown source values stay raw',()=>{
 const first={messzeit_lokal:'2026-01-02T18:00:00+01:00',betriebsart:'Automatik',mischerstellung:'unbekannt'};
 const a=buildPlan({measurements:measurements([first]),config});
 const b=buildPlan({measurements:measurements([first,{...first,messzeit_lokal:'2026-01-03T18:00:00+01:00'}]),config});
 assert.deepEqual(a.records[0],b.records[0]);assert.equal(a.records[0].input.values.valveScale,undefined);assert.ok(a.warnings.some(w=>w.code==='unknown_source_value'));
});
