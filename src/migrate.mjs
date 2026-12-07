import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Monitor} from './monitor.mjs';
import {buildPlan,applyPlan,planFingerprint} from './migration.mjs';
export function migrate(args){
 const [command,...flags]=args,options={};
 if(flags.length%2)throw Error('Optionen als --name wert angeben');
 for(let i=0;i<flags.length;i+=2){if(!flags[i].startsWith('--')||options[flags[i].slice(2)])throw Error('Option ungültig');options[flags[i].slice(2)]=flags[i+1];}
 const read=path=>readFileSync(path,'utf8');
 if(command==='preview'){
  if(!options.config||!options.out)throw Error('--config und --out erforderlich');
  const plan=buildPlan({measurements:options.measurements?read(options.measurements):undefined,oil:options.oil?read(options.oil):undefined,config:JSON.parse(read(options.config))});
  writeFileSync(options.out,JSON.stringify(plan,null,2)+'\n',{flag:'wx',mode:0o600});
  return {counts:plan.counts,warnings:plan.warnings.length,fingerprint:plan.fingerprint};
 }
 if(command==='apply'){
  if(!options.plan||!options.database||!options.confirm)throw Error('--plan, --database und --confirm erforderlich');
  const plan=JSON.parse(read(options.plan));
  if(plan.fingerprint!==planFingerprint(plan)||options.confirm!==plan.fingerprint)throw Error('Vorschau und Bestätigung prüfen');
  const monitor=new Monitor(options.database);
  try{return applyPlan(monitor,plan,options.confirm,{backupPath:options.backup});}finally{monitor.close();}
 }
 throw Error('Befehl preview oder apply erforderlich');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 try{console.log(JSON.stringify(migrate(process.argv.slice(2))));}catch{console.error('Import abgebrochen. Private Dateien, Optionen und Bestätigung prüfen. Keine Rohdaten werden protokolliert.');process.exitCode=1;}
}
