import {createServer} from 'node:http';
import {readFileSync,mkdirSync,existsSync} from 'node:fs';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Monitor,fields,configKeys,tank} from './monitor.mjs';
import {readInventory} from './ha.mjs';
import {startArchive} from './archive.mjs';
import {writeCsv} from './csv.mjs';

export function trustedPeer(address,local){return (local?['127.0.0.1','::1']:['172.30.32.2']).includes(address?.replace(/^::ffff:/,''));}
export function userIdentity(headers,local){
 if(local||!headers['x-remote-user-id'])return null;
 return {id:String(headers['x-remote-user-id']),name:String(headers['x-remote-user-display-name']??headers['x-remote-user-name']??headers['x-remote-user-id'])};
}
export function attributeSubmission(input,headers,local){
 const result={...input},user=userIdentity(headers,local);delete result.submittedBy;
 if(user){result.submittedBy=user.id;if(result.actor===undefined)result.actor=user.name;}
 return result;
}
const appVersion=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
export function createApp({monitor,local=false,tankConfig,loadInventory=readInventory,archiveStatus={state:'disabled'},demo=false}={}){
 if(demo&&!local)throw Error('Demo nur lokal verfügbar');
 let tankConfigured=false;try{tank(Math.max(0,-tankConfig.offset),tankConfig);tankConfigured=true;}catch{}
 const csrf=randomBytes(32).toString('hex');let radiators=[],inventoryStatus='Noch nicht geladen';
 const assets={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/form.mjs':['form.mjs','text/javascript; charset=utf-8'],'/thermostat.mjs':['thermostat.mjs','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8']};
 return createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'");
  function send(status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value));}
  if(!trustedPeer(req.socket.remoteAddress,local))return send(403,{error:'Zugriff nur über Home Assistant'});
  try{
   const url=new URL(req.url,'http://localhost');
   if(req.method==='GET'&&assets[url.pathname]){
    const [file,type]=assets[url.pathname];res.writeHead(200,{'Content-Type':type});return res.end(readFileSync(new URL('../web/'+file,import.meta.url)));
   }
   if(req.method==='GET'&&url.pathname==='/api/bootstrap')return send(200,{appVersion,demo,local,fields,configKeys,csrf,latestConfig:monitor.latestConfig(),tankConfigured,archive:archiveStatus,actor:userIdentity(req.headers,local)?.name??null});
   if(req.method==='GET'&&url.pathname==='/api/radiators'){
    try{
     radiators=await loadInventory();
     const usable=radiators.filter(r=>r.options?.length);
     inventoryStatus=!radiators.length?'In Home Assistant sind noch keine Heizkörper für die Erfassung zugeordnet.':!usable.length?'Für die zugeordneten Heizkörper sind noch keine gültigen Stellungen verfügbar.':demo?'Künstliche Demo-Heizkörper und Beispielstellungen geladen.':'Heizkörper und Stellungen aus Home Assistant geladen.';
     return send(200,{radiators,available:!!usable.length,status:inventoryStatus});
    }catch{radiators=[];inventoryStatus=local?'Lokaler Test ohne Verbindung zu Home Assistant: Räume, Heizkörper und Stellungen können hier noch nicht geladen werden. Die Thermostaterfassung steht nach der HA-Anbindung zur Verfügung.':'Home Assistant ist nicht erreichbar. Die Thermostaterfassung ist vorübergehend nicht verfügbar.';}
    return send(200,{radiators,available:false,status:inventoryStatus});
   }
   if(req.method==='GET'&&url.pathname==='/api/history'){
    const kind=url.searchParams.get('kind');if(!['measurement','thermostat','tank'].includes(kind))return send(400,{error:'Art ungültig'});
    return send(200,monitor.history(kind));
   }
   if(req.method==='GET'&&url.pathname==='/api/export'){
    const kind=url.searchParams.get('kind');if(!['measurement','thermostat','tank'].includes(kind))return send(400,{error:'Art ungültig'});
    const columns=['id','kind','observedAt','observedDate','timePrecision','capturedAt','source','actor','submittedBy','supersedes','note','entityId','name','areaId','value','height',...fields.map(f=>f[0]),'fieldTimes','calculated','calibration','provenance'];
    const rows=monitor.history(kind,-1).map(row=>columns.map(key=>{const value=row.values?.[key]??row[key];return value&&typeof value==='object'?JSON.stringify(value):value;}));
    res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="heating-${kind}.csv"`});return res.end('\ufeff'+writeCsv([columns,...rows],{spreadsheetSafe:true}));
   }
   if(req.method==='POST'&&url.pathname==='/api/records'){
    const supplied=String(req.headers['x-csrf-token']??'');
    if(supplied.length!==csrf.length||!timingSafeEqual(Buffer.from(supplied),Buffer.from(csrf)))return send(403,{error:'Seite neu laden'});
    if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON erforderlich'});
    let data='';for await(const chunk of req){data+=chunk;if(Buffer.byteLength(data)>32768)return send(413,{error:'Eingabe zu groß'});}
    let input;try{input=JSON.parse(data);}catch{return send(400,{error:'JSON ungültig'});}
    if(!input||typeof input!=='object'||Array.isArray(input))return send(400,{error:'Eingabe ungültig'});
    input=attributeSubmission(input,req.headers,local);
    if(input.kind==='tank'&&!input.supersedes&&!tankConfigured)return send(409,{error:'Tankkonfiguration fehlt oder ist ungültig. Bitte die lokalen Tankwerte einrichten und den Server neu starten.'});
    if(input.kind==='thermostat'){
     try{radiators=await loadInventory();}catch{return send(503,{error:'HA-Zuordnung nicht erreichbar'});}
    }
    try{return send(201,monitor.save(input,{radiators,tankConfig}));}catch(error){
     const allowed=['Zeit mit explizitem UTC-Offset erforderlich','Zeit: ungültiges Datum','Tankhöhe außerhalb Kalibrierung','Keine Änderung der Thermostatstellung','Heizkörper oder Stellung ungültig','Keine neuen Beobachtungen bestätigt','ID bereits mit anderem Inhalt gespeichert','Korrekturbezug ungültig','Korrektur: Bezug bereits ersetzt','Wert außerhalb Eingabebereich'];
     const messages={'Tankhöhe außerhalb Kalibrierung':'Die Füllhöhe liegt außerhalb der konfigurierten Tankhöhe.','Keine Änderung der Thermostatstellung':'Diese Stellung ist bereits erfasst. Bitte nur eine Änderung speichern.','Heizkörper oder Stellung ungültig':'Bitte einen verfügbaren Heizkörper und eine gültige Stellung auswählen.'};
     return send(400,{error:allowed.includes(error.message)?messages[error.message]??error.message:'Eingabe ungültig. Bitte die angegebenen Werte prüfen.'});
    }
   }
   send(404,{error:'Nicht gefunden'});
  }catch{if(!res.headersSent)send(500,{error:'Verarbeitung fehlgeschlagen'});else res.end();}
 });
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const local=process.env.HEATING_LOCAL==='1';
 const directory=process.env.HEATING_DATA_DIR??'/data';mkdirSync(directory,{recursive:true});
 const optionsPath=join(directory,'options.json');
 const options=existsSync(optionsPath)?JSON.parse(readFileSync(optionsPath,'utf8')):{};
 const monitor=new Monitor(join(directory,'heating.sqlite'));
 const tankConfig=options.tank_json?JSON.parse(options.tank_json):undefined;
 const stopArchive=startArchive(monitor,options.archive_entities??[],{discover:options.archive_discovery!==false&&!!process.env.SUPERVISOR_TOKEN});
 const server=createApp({monitor,local,tankConfig,archiveStatus:stopArchive.status});
 server.listen(8099,local?'127.0.0.1':'0.0.0.0',()=>console.log('Heating Monitor bereit'));
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{await stopArchive();server.close(()=>{monitor.close();process.exit(0);});});
}
