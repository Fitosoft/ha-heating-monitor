import {readCommand,snapshot} from './ha.mjs';
import {instant} from './monitor.mjs';
export const intervalMs=300000;
export async function archiveOnce(monitor,entities,request=readCommand,capturedAt=new Date().toISOString()){
 if(!Array.isArray(entities)||entities.some(e=>typeof e!=='string'||!/^sensor\.[a-z0-9_]+$/.test(e)))throw Error('Archiv benötigt Sensor-Entitäten');
 if(!entities.length)return;
 const captured=instant(capturedAt),slot=Math.floor(Date.parse(captured)/intervalMs),states=await request('get_states');
 const insert=monitor.db.prepare('INSERT OR IGNORE INTO sensor_archive(entity_id,slot,payload) VALUES(?,?,?)');
 monitor.db.exec('BEGIN');
 try{
  for(const id of new Set(entities)){
   const state=states.find(s=>s.entity_id===id)??{entity_id:id,state:'missing'};
   const row=snapshot(state,captured);row.unit=state.attributes?.unit_of_measurement??null;
   insert.run(id,slot,JSON.stringify(row));
  }
  monitor.db.exec('COMMIT');
 }catch(error){monitor.db.exec('ROLLBACK');throw error;}
}
export function startArchive(monitor,entities){
 let busy=false,stopped=false,pending=Promise.resolve();
 const tick=()=>{
  if(busy||stopped)return;busy=true;
  pending=archiveOnce(monitor,entities).catch(()=>console.error('Sensorarchiv: HA-Lesefehler; Lücke bleibt sichtbar')).finally(()=>{busy=false;});
 };
 const timer=setInterval(tick,intervalMs);tick();
 return async()=>{stopped=true;clearInterval(timer);await pending;};
}
