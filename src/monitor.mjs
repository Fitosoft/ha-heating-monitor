import { DatabaseSync } from 'node:sqlite';
import {thermostatOptions,thermostatValue} from '../web/thermostat.mjs';

// Bounds validate transcription, never indicate safe operating limits.
export const fields = [
  ['outside','Außentemperatur °C',-80,80],['roomTemperature','Heizraumtemperatur °C',-50,80],
  ['humidity','Heizraumfeuchte % rF',0,100],['oilHeight','Ölfüllhöhe cm',0,1000],
  ['boilerAnalog','Kessel analog °C',-20,150],['boilerDigital','Kessel digital (LOGON unten) °C',-20,150],
  ['flow','Vorlauf °C',-20,150],['return','Rücklauf °C',-20,150],['pressure','Anlagendruck bar',0,10],
  ['roomSetpoint','Raum-Soll (LOGON oben) °C',0,40],['valveScale','SQS3 Skalenwert',0,10],
  ['mode','LOGON Betriebsart',['Automatik','Tag','Nacht','Aus','Andere'],true],
  ['phase','Heizphase',['Tag','Nacht','Andere']],['burner','Ölbrenner',['Läuft','Steht','Unklar']],
  ['pump','Heizkreispumpe',['Läuft','Steht','Unklar']],['pumpSetting','Pumpeneinstellung',['A','B','C','Andere'],true],
  ['water','BW270 Wassertemperatur °C',-20,100],['waterSetpoint','BW270 Solltemperatur °C',0,100],
  ['waterMin','BW270 Tmin °C',0,100],['compressor','BW270 Kompressor',['Läuft','Steht','Unklar']],
  ['energy','BW270 Energieart W.Pumpe',['WP','WW','WP+EL','WP+KES','EL','KESSEL','AUS','Andere'],true]
];
export const configKeys=fields.filter(f=>f[3]===true).map(f=>f[0]);
export function instant(value) {
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(value)||!Number.isFinite(Date.parse(value))) throw Error('Zeit mit explizitem UTC-Offset erforderlich');
  const [year,month,day]=value.slice(0,10).split('-').map(Number);
  if(month<1||month>12||day<1||day>new Date(Date.UTC(year,month,0)).getUTCDate())throw Error('Zeit: ungültiges Datum');
  return new Date(value).toISOString();
}
export function derived(v){
  const result={};
  if(Number.isFinite(v.flow)&&Number.isFinite(v.return))result.spread=v.flow-v.return;
  if(Number.isFinite(v.roomTemperature)&&v.humidity>0&&v.humidity<=100){
    const gamma=Math.log(v.humidity/100)+17.62*v.roomTemperature/(243.12+v.roomTemperature);
    result.dewPoint=243.12*gamma/(17.62-gamma);
  }
  return result;
}
export function calendarDate(value){
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d$/.test(value))throw Error('Datum ungültig');
  instant(value+'T00:00:00Z');return value;
}
export function tank(height,c){
  if(!c||!['height','litresPerCm','offset','unusable','reserve','buffer'].every(k=>Number.isFinite(c[k]))||c.height<=0||c.litresPerCm<=0||c.unusable<0||c.reserve<0||c.buffer<0||!Number.isFinite(height))throw Error('Tankkonfiguration fehlt oder ist ungültig');
  const correctedHeight=height+c.offset;
  if(height<0||correctedHeight<0||correctedHeight>c.height)throw Error('Tankhöhe außerhalb Kalibrierung');
  const total=correctedHeight*c.litresPerCm,usable=Math.max(0,total-c.unusable);
  return {correctedHeight,total,usable,aboveReserve:usable-c.reserve-c.buffer};
}
export class Monitor {
  constructor(path){
    this.db=new DatabaseSync(path);
    this.db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=DELETE;');
    const version=this.db.prepare('PRAGMA user_version').get().user_version;
    if(version>1){this.db.close();throw Error('Datenbankschema ist neuer als diese App');}
    this.db.exec(`BEGIN; CREATE TABLE IF NOT EXISTS records(seq INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, kind TEXT NOT NULL, observed_at TEXT NOT NULL, captured_at TEXT NOT NULL, payload TEXT NOT NULL); PRAGMA user_version=1; COMMIT;`);
    this.db.exec('CREATE TABLE IF NOT EXISTS sensor_archive(entity_id TEXT NOT NULL, slot INTEGER NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(entity_id,slot));');
  }
  history(kind,limit=100){return this.db.prepare('SELECT payload,captured_at FROM records WHERE kind=? ORDER BY observed_at DESC,seq DESC LIMIT ?').all(kind,limit).map(r=>({...JSON.parse(r.payload),capturedAt:r.captured_at}));}
  latestConfig(){
    const result={};
    const superseded=new Set(this.db.prepare('SELECT payload FROM records').all().map(r=>JSON.parse(r.payload).supersedes).filter(Boolean));
    for(const row of this.db.prepare("SELECT payload FROM records WHERE kind='measurement' ORDER BY observed_at DESC,seq DESC").all()){
      const e=JSON.parse(row.payload);
      if(superseded.has(e.id))continue;
      for(const key of configKeys)if(e.values[key]!==undefined&&!result[key])result[key]={value:e.values[key],observedAt:e.fieldTimes?.[key]??e.observedAt,source:e.source};
    }
    return result;
  }
  save(input,{radiators=[],tankConfig,imported=false}={}){
    if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Eingabe ungültig');
    if(typeof input.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(input.id))throw Error('ID ungültig');
    const kind=input.kind??'measurement';
    const dateOnly=input.timePrecision==='date'&&(imported||!!input.supersedes)&&kind==='tank';
    const e={id:input.id,kind,...(dateOnly?{observedDate:calendarDate(input.observedDate),timePrecision:'date'}:{observedAt:instant(input.observedAt)}),source:imported?'legacy-import':'manual'};
    if(imported)e.provenance=structuredClone(input.provenance);
    if(input.actor!==undefined){if(typeof input.actor!=='string'||input.actor.length>100)throw Error('Person ungültig');e.actor=input.actor;}
    if(input.submittedBy!==undefined){if(typeof input.submittedBy!=='string'||input.submittedBy.length>100)throw Error('Benutzer ungültig');e.submittedBy=input.submittedBy;}
    if(input.note!==undefined){if(typeof input.note!=='string'||input.note.length>4000)throw Error('Bemerkung zu lang');e.note=input.note;}
    if(input.supersedes){
      const prior=this.db.prepare('SELECT kind FROM records WHERE id=?').get(input.supersedes);
      if(!prior||prior.kind!==kind)throw Error('Korrekturbezug ungültig');
      const replacement=this.db.prepare('SELECT id,payload FROM records').all().find(r=>JSON.parse(r.payload).supersedes===input.supersedes&&r.id!==input.id);
      if(replacement)throw Error('Korrektur: Bezug bereits ersetzt');
      e.supersedes=input.supersedes;
    }
    if(kind==='measurement'){
      if(!input.values||typeof input.values!=='object'||Array.isArray(input.values))throw Error('Messwerte fehlen');
      e.values={};
      for(const [key,value]of Object.entries(input.values)){
        const f=fields.find(f=>f[0]===key);if(!f)throw Error('Unbekanntes Feld');
        if(value===null||value==='')continue;
        if(Array.isArray(f[2])?!f[2].includes(value):(typeof value!=='number'||!Number.isFinite(value)||value<f[2]||value>f[3]))throw Error('Wert außerhalb Eingabebereich');
        if(configKeys.includes(key)&&!input.confirmed?.includes(key))continue;
        e.values[key]=value;
      }
      if(!Object.keys(e.values).length)throw Error('Keine neuen Beobachtungen bestätigt');
      e.fieldTimes={};for(const key of Object.keys(e.values))e.fieldTimes[key]=input.fieldTimes?.[key]?instant(input.fieldTimes[key]):e.observedAt;
      e.calculated=derived(e.values);
      if(e.fieldTimes.flow!==e.fieldTimes.return)delete e.calculated.spread;
      if(e.fieldTimes.roomTemperature!==e.fieldTimes.humidity)delete e.calculated.dewPoint;
    }else if(kind==='tank'){
      const calibration=e.supersedes?JSON.parse(this.db.prepare('SELECT payload FROM records WHERE id=?').get(e.supersedes).payload).calibration:tankConfig;
      e.height=input.height;e.calibration={...calibration};e.calculated=tank(e.height,calibration);
    }else if(kind==='thermostat'){
      const r=radiators.find(r=>r.entity_id===input.entityId);
      const value=thermostatValue(input.value);
      if(!r||!thermostatOptions(r.options).includes(value))throw Error('Heizkörper oder Stellung ungültig');
      e.entityId=input.entityId;e.value=value;
      e.areaId=r.area_id??null;e.name=r.name??r.entity_id;
    }else throw Error('Art ungültig');
    const payload=JSON.stringify(e),existing=this.db.prepare('SELECT payload FROM records WHERE id=?').get(e.id);
    if(existing){if(existing.payload!==payload)throw Error('ID bereits mit anderem Inhalt gespeichert');return e;}
    if(kind==='thermostat'){
      const rows=this.history('thermostat',100000),superseded=new Set(rows.map(r=>r.supersedes));
      const previous=rows.filter(r=>!superseded.has(r.id)&&r.entityId===e.entityId).sort((a,b)=>b.observedAt.localeCompare(a.observedAt))[0];
      if(previous&&e.observedAt<previous.observedAt&&!e.supersedes)throw Error('Historische Thermostatänderung benötigt Korrekturbezug');
      if(previous&&thermostatValue(previous.value)===e.value&&!e.supersedes)throw Error('Keine Änderung der Thermostatstellung');
    }
    this.db.prepare('INSERT INTO records(id,kind,observed_at,captured_at,payload) VALUES(?,?,?,?,?)').run(e.id,kind,e.observedAt??e.observedDate,new Date().toISOString(),payload);
    return e;
  }
  close(){this.db.close();}
}
