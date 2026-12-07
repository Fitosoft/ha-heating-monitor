import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Monitor} from './monitor.mjs';
import {createApp} from './server.mjs';
import {thermostatOptions} from '../web/thermostat.mjs';
export function createDemo(){
 const monitor=new Monitor(':memory:');
 const radiators=[1,2].map(n=>({entity_id:`input_select.heizung_hk_demo_${n}`,name:`Demo-Heizkörper ${n}`,area_id:'demo',areaName:'Demoraum',options:thermostatOptions(['0','*','1','2','3','4','5'])}));
 const tankConfig={height:100,litresPerCm:10,offset:0,unusable:100,reserve:200,buffer:50};
 return {monitor,server:createApp({monitor,local:true,demo:true,tankConfig,loadInventory:async()=>radiators})};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const {monitor,server}=createDemo();server.listen(8100,'127.0.0.1',()=>console.log('Demo bereit: http://127.0.0.1:8100 — nur künstliche Daten, Speicherung bis zum Beenden.'));
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>{monitor.close();process.exit(0);}));
}
