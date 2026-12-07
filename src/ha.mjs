import {instant} from './monitor.mjs';
import {thermostatOptions} from '../web/thermostat.mjs';
const commands=new Set(['get_states','config/entity_registry/list','config/device_registry/list','config/area_registry/list','config/label_registry/list']);
export async function readCommand(type,{token=process.env.SUPERVISOR_TOKEN,WebSocketClass=WebSocket}={}){
 if(!commands.has(type))throw Error('Kein erlaubter Lesebefehl');
 if(!token)throw Error('HA-Verbindung nicht konfiguriert');
 return new Promise((resolve,reject)=>{
  const ws=new WebSocketClass('ws://supervisor/core/websocket');let done=false;
  const timeout=setTimeout(()=>finish(Error('HA Zeitüberschreitung')),15000);
  function finish(error,result){if(done)return;done=true;clearTimeout(timeout);ws.close();error?reject(error):resolve(result);}
  ws.addEventListener('error',()=>finish(Error('HA nicht erreichbar')));
  ws.addEventListener('close',()=>finish(Error('HA Verbindung geschlossen')));
  ws.addEventListener('message',event=>{try{
   const m=JSON.parse(event.data);
   if(m.type==='auth_required')ws.send(JSON.stringify({type:'auth',access_token:token}));
   else if(m.type==='auth_invalid')finish(Error('HA Zugang abgelehnt'));
   else if(m.type==='auth_ok')ws.send(JSON.stringify({id:1,type}));
   else if(m.type==='result'&&m.id===1)m.success?finish(null,m.result):finish(Error('HA Lesebefehl abgelehnt'));
  }catch{finish(Error('HA Antwort ungültig'));}});
 });
}
export function inventory({entities,devices,areas,labels,states}){
 const label=labels.find(l=>l.name==='Heizung – Heizkörper')?.label_id;
 if(!label)return [];
 return entities.filter(e=>!e.disabled_by&&e.entity_id.startsWith('input_select.heizung_hk_')&&e.labels?.includes(label)).map(e=>{
  const state=states.find(s=>s.entity_id===e.entity_id),device=devices.find(d=>d.id===e.device_id);
  const area_id=e.area_id??device?.area_id??null;
  return {entity_id:e.entity_id,name:e.name??state?.attributes?.friendly_name??e.original_name??e.entity_id,area_id,areaName:areas.find(a=>a.area_id===area_id)?.name??'Ohne Raum',options:thermostatOptions(state?.attributes?.options)};
 });
}
export async function readInventory(request=readCommand){
 const [entities,devices,areas,labels,states]=await Promise.all(['config/entity_registry/list','config/device_registry/list','config/area_registry/list','config/label_registry/list','get_states'].map(type=>request(type)));
 return inventory({entities,devices,areas,labels,states});
}
export function snapshot(s,capturedAt){
 const numeric=typeof s.state==='string'&&s.state.trim()!==''?Number(s.state):NaN;
 return {entityId:s.entity_id,state:s.state,value:Number.isFinite(numeric)?numeric:null,lastChanged:s.last_changed?instant(s.last_changed):null,lastUpdated:s.last_updated?instant(s.last_updated):null,lastReported:s.last_reported?instant(s.last_reported):null,capturedAt:instant(capturedAt),source:'ha-state',freshness:'source-timestamp-not-physical-measurement'};
}
