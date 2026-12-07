import {readCommand,snapshot} from './ha.mjs';
import {instant} from './monitor.mjs';
export const intervalMs=300000;
const entityPattern=/^(sensor|binary_sensor|input_select|climate)\.[a-z0-9_]+$/;
async function archiveMetadata(request){
 const results=await Promise.allSettled(['config/entity_registry/list','config/device_registry/list','config/area_registry/list','config/label_registry/list'].map(type=>request(type)));
 if(results.some(r=>r.status==='rejected'))return {available:false,entities:[],devices:[],areas:[],labels:[]};
 const [entities,devices,areas,labels]=results.map(r=>r.value);return {available:true,entities,devices,areas,labels};
}
export async function archiveOnce(monitor,entities,request=readCommand,capturedAt,{discover=false}={}){
 if(!Array.isArray(entities)||entities.some(e=>typeof e!=='string'||!entityPattern.test(e)))throw Error('Archiv benötigt gültige Messentitäten');
 if(!entities.length&&!discover)return {count:0};
 const [states,registry]=await Promise.all([request('get_states'),discover?archiveMetadata(request):Promise.resolve({available:true,entities:[],devices:[],areas:[],labels:[]})]);
 const captured=instant(capturedAt??new Date().toISOString()),slot=Math.floor(Date.parse(captured)/intervalMs);
 const selected=new Set(entities),metadata=new Map();
 const climateLabel=registry.labels.find(l=>l.name==='Heizung – Raumklima')?.label_id;
 const radiatorLabel=registry.labels.find(l=>l.name==='Heizung – Heizkörper')?.label_id;
 for(const e of registry.entities){
  if(e.disabled_by||!entityPattern.test(e.entity_id))continue;
  const role=climateLabel&&e.labels?.includes(climateLabel)&&e.entity_id.startsWith('sensor.')?'room_climate':radiatorLabel&&e.labels?.includes(radiatorLabel)&&e.entity_id.startsWith('input_select.heizung_hk_')?'radiator':null;
  if(role)selected.add(e.entity_id);
  if(!selected.has(e.entity_id))continue;
  const areaId=e.area_id??registry.devices.find(d=>d.id===e.device_id)?.area_id??null,area=registry.areas.find(a=>a.area_id===areaId);
  metadata.set(e.entity_id,{role:role??'configured',areaId,areaName:area?.name??null,floorId:area?.floor_id??null,deviceId:e.device_id??null});
 }
 const insert=monitor.db.prepare('INSERT OR IGNORE INTO sensor_archive(entity_id,slot,payload) VALUES(?,?,?)');
 monitor.db.exec('BEGIN');
 try{
  for(const id of selected){
   const state=states.find(s=>s.entity_id===id)??{entity_id:id,state:'missing'};
   const row={...snapshot(state,captured),...metadata.get(id)};row.unit=state.attributes?.unit_of_measurement??null;row.deviceClass=state.attributes?.device_class??null;
   row.attributes={};for(const key of ['current_temperature','temperature','current_humidity','humidity','hvac_action'])if(state.attributes?.[key]!==undefined)row.attributes[key]=state.attributes[key];
   insert.run(id,slot,JSON.stringify(row));
  }
  monitor.db.exec('COMMIT');
  return {count:selected.size,discoveryAvailable:registry.available};
 }catch(error){monitor.db.exec('ROLLBACK');throw error;}
}
export function startArchive(monitor,entities,{discover=false,request=readCommand}={}){
 let busy=false,stopped=false,pending=Promise.resolve();
 const status={state:entities.length||discover?'waiting':'disabled',intervalSeconds:intervalMs/1000,entities:0,lastAttempt:null,lastSuccess:null,discovery:discover};
 const tick=()=>{
  if(busy||stopped)return;busy=true;
  status.lastAttempt=new Date().toISOString();
  pending=archiveOnce(monitor,entities,request,undefined,{discover}).then(result=>{
   status.entities=result.count;status.state=result.count?'running':result.discoveryAvailable===false?'error':'empty';status.discoveryAvailable=result.discoveryAvailable??true;
   if(result.count)status.lastSuccess=new Date().toISOString();
  }).catch(()=>{status.state='error';}).finally(()=>{busy=false;});
 };
 const enabled=entities.length||discover,timer=enabled?setInterval(tick,intervalMs):null;if(enabled)tick();
 const stop=async()=>{stopped=true;if(timer)clearInterval(timer);await pending;};stop.status=status;return stop;
}
