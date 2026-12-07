import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {parseCsv} from './csv.mjs';
import {Monitor,configKeys,calendarDate} from './monitor.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
export function planFingerprint(plan){const {fingerprint,...body}=plan;return hash(JSON.stringify(body));}
function rows(text){
 if(!text)return {headers:[],rows:[]};
 const [headers,...data]=parseCsv(text);
 if(!headers||data.some(row=>row.length!==headers.length))throw Error('CSV: Spalten stimmen nicht überein');
 return {headers,rows:data};
}
function number(value){
 if(value===undefined||value==='')return undefined;
 const n=Number(value.replace(',','.').replace('−','-'));
 if(!Number.isFinite(n))throw Error('CSV: Zahl ungültig');return n;
}
function provenance(source,headers,cells){return {source,headers,cells,rowHash:hash(JSON.stringify(cells)),mappingVersion:1};}
function identity(source,cells){return 'legacy_'+hash(source+JSON.stringify(cells)).slice(0,40);}
export function buildPlan({measurements,oil,config}){
 if(!config?.tank)throw Error('Private Tankkonfiguration erforderlich');
 const plan={format:1,sources:{},config:structuredClone(config),counts:{measurements:0,oilHistory:0,tankProjections:0},records:[],warnings:[]};
 const warn=(code,id)=>plan.warnings.push({code,id});
 const calibration=date=>{
  const periods=(config.calibrations??[]).filter(p=>date>=calendarDate(p.from)&&(!p.until||date<calendarDate(p.until)));
  if(periods.length!==1)throw Error('Historische Kalibrierung fehlt oder überschneidet sich');
  return {...config.tank,offset:periods[0].offset};
 };
 if(measurements){
  const {headers,rows:data}=rows(measurements);plan.sources.measurements=hash(measurements);
  for(const key of ['messzeit_lokal','bemerkung','oel_cm'])if(!headers.includes(key))throw Error('CSV: Messprotokoll-Spalten fehlen');
  for(const cells of data){
   const r=Object.fromEntries(headers.map((h,i)=>[h,cells[i]])),id=identity('measurements',cells),values={};
   const direct={aussen_c:'outside',vorlauf_c:'flow',ruecklauf_c:'return',druck_bar:'pressure',kessel_c:'boilerAnalog',mischerstellung:'valveScale',bw270_wasser_c:'water',oel_cm:'oilHeight'};
   for(const [column,key]of Object.entries(direct)){if(r[column]==='unbekannt'){warn('unknown_source_value',id);continue;}const v=number(r[column]);if(v!==undefined)values[key]=v;}
   if(r.betriebsart)values.mode=r.betriebsart;
   if(r.heizphase)values.phase=r.heizphase;
   if(r.pumpeneinstellung)values.pumpSetting=r.pumpeneinstellung;
   for(const [column,key]of [['brenner','burner'],['heizkreispumpe','pump']])if(r[column]){
    const value={ein:'Läuft',aus:'Steht',Start:'Läuft'}[r[column]];if(!value)throw Error('CSV: Betriebszustand unbekannt');values[key]=value;
   }
   if(r.bw270_status==='Kompressor ein')values.compressor='Läuft';
   else if(r.bw270_status==='Kompressor aus')values.compressor='Steht';
   else if(r.bw270_status)warn('ambiguous_compressor',id);
   const note=r.bemerkung??'';
   const explicit={roomSetpoint:/LOGON (?:Raum-Soll|oben)\s+([−\d.,-]+)\s*°C/i,boilerDigital:/Kessel-Ist digital\s+([−\d.,-]+)\s*°C/i,waterSetpoint:/BW270 Soll\s+([−\d.,-]+)\s*°C/i,waterMin:/Tmin\s+([−\d.,-]+)\s*°C/i,roomTemperature:/Heizraumtemperatur\s+([−\d.,-]+)\s*°C/i,humidity:/(?:relative Luftfeuchte|Heizraum-Luftfeuchtigkeit)\s+([\d.,]+)\s*%/i};
   for(const [key,re]of Object.entries(explicit)){const match=note.match(re);if(match)values[key]=number(match[1]);}
   if(/W\.Pumpe\s+WP\b/.test(note))values.energy='WP';
   if(r.tag_soll_c||r.nacht_soll_c)warn('schedule_setpoints_preserved_raw',id);
   if(/(?:unten|untere Anzeige|Unteranzeige)/i.test(note)&&values.boilerDigital===undefined)warn('ambiguous_display',id);
   const input={id,kind:'measurement',observedAt:r.messzeit_lokal,values,confirmed:configKeys.filter(k=>values[k]!==undefined),note,provenance:provenance('measurements',headers,cells)};
   plan.records.push({input});plan.counts.measurements++;
   if(values.oilHeight!==undefined){
    plan.records.push({input:{id:id+'_tank',kind:'tank',observedAt:r.messzeit_lokal,height:values.oilHeight,provenance:{...input.provenance,parentId:id,projection:true}},tankConfig:calibration(r.messzeit_lokal.slice(0,10))});plan.counts.tankProjections++;
   }
  }
 }
 if(oil){
  const {headers,rows:data}=rows(oil);plan.sources.oil=hash(oil);
  if(headers.length!==11||headers[0]!=='Zeitstempel'||!headers[1].includes('gemessen'))throw Error('CSV: Öl-Spalten fehlen');
  for(const cells of data){
   const match=cells[0].match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);if(!match)throw Error('CSV: Datum ungültig');
   const date=calendarDate(`${match[3]}-${match[2].padStart(2,'0')}-${match[1].padStart(2,'0')}`),id=identity('oil',cells);
   if(cells.slice(9).some(Boolean))warn('unnamed_source_columns',id);
   plan.records.push({input:{id,kind:'tank',observedDate:date,timePrecision:'date',height:number(cells[1]),provenance:provenance('oil',headers,cells)},tankConfig:calibration(date)});plan.counts.oilHistory++;
  }
 }
 if(!plan.records.length)throw Error('Keine Importdaten');
 const ids=new Set();for(const r of plan.records){if(ids.has(r.input.id))throw Error('Doppelte Originalzeile');ids.add(r.input.id);}
 validate(plan);plan.fingerprint=planFingerprint(plan);return plan;
}
function validate(plan){const trial=new Monitor(':memory:');try{for(const r of plan.records)trial.save(r.input,{imported:true,tankConfig:r.tankConfig});}finally{trial.close();}}
export function applyPlan(monitor,plan,confirmation,{backupPath}={}){
 if(plan.fingerprint!==planFingerprint(plan))throw Error('Vorschau verändert; neu erstellen');
 if(confirmation!==plan.fingerprint)throw Error('Ausdrückliche Bestätigung der Vorschau erforderlich');
 if(plan.format!==1)throw Error('Vorschauformat unbekannt');validate(plan);
 const db=monitor.db,count=db.prepare('SELECT count(*) AS n FROM records').get().n;
 const batches=db.prepare("SELECT name FROM sqlite_master WHERE name='import_batches'").get();
 const repeated=batches&&db.prepare('SELECT fingerprint FROM import_batches WHERE fingerprint=?').get(plan.fingerprint)&&plan.records.every(r=>db.prepare('SELECT id FROM records WHERE id=?').get(r.input.id));
 if(count&&!repeated){
  if(!backupPath||existsSync(backupPath))throw Error('Neue private Sicherungsdatei erforderlich');
  db.exec("VACUUM INTO '"+backupPath.replaceAll("'","''")+"'");
 }
 let imported=0;db.exec('BEGIN IMMEDIATE');
 try{
  for(const r of plan.records){const existed=db.prepare('SELECT id FROM records WHERE id=?').get(r.input.id);monitor.save(r.input,{imported:true,tankConfig:r.tankConfig});if(!existed)imported++;}
  db.exec('CREATE TABLE IF NOT EXISTS import_batches(fingerprint TEXT PRIMARY KEY, imported_at TEXT NOT NULL, manifest TEXT NOT NULL)');
  db.prepare('INSERT OR IGNORE INTO import_batches VALUES(?,?,?)').run(plan.fingerprint,new Date().toISOString(),JSON.stringify({sources:plan.sources,counts:plan.counts,config:plan.config,warnings:plan.warnings}));
  db.exec('COMMIT');return {imported,total:plan.records.length,fingerprint:plan.fingerprint};
 }catch(error){db.exec('ROLLBACK');throw error;}
}
