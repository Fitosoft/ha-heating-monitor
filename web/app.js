import {formDefaults,correctionTimes,measurementGroups,observedConfiguration,viennaCandidates,resolveViennaTime} from './form.mjs';
let kind='measurement',bootstrap,radiators=[],requestId=crypto.randomUUID(),editing=null,renderVersion=0,referenceTime=null;
const $=id=>document.getElementById(id), time=value=>new Date(value).toLocaleString('de-AT',{timeZone:'Europe/Vienna'});
function node(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
function calculation(values){
 const labels={spread:'Spreizung K',dewPoint:'Taupunkt °C (berechnet)',correctedHeight:'Kalibrierte Füllhöhe cm',total:'Gesamtinhalt l',usable:'Technisch nutzbar l',aboveReserve:'Oberhalb Reserve l'};
 return Object.entries(values??{}).map(([key,v])=>`${labels[key]??key}: ${Number(v).toLocaleString('de-AT',{maximumFractionDigits:2})}`).join(' · ');
}
function addField(key,label,options,min,max,parent=$('fields')){
 const l=node('label',label),input=node(options?'select':'input');input.id=key;
 if(options){input.append(new Option('Nicht erfasst',''));for(const option of options)input.append(new Option(option,option));}
 else {input.type='number';input.step='any';if(min!==undefined)input.min=min;if(max!==undefined)input.max=max;}
 l.append(input);parent.append(l);return input;
}
function timeChoice(){
 const candidates=viennaCandidates($('observedAt').value),select=$('timeOccurrence');
 const ambiguous=candidates.length===2&&!candidates.includes(referenceTime);
 $('timeChoice').hidden=!ambiguous;select.required=ambiguous;
 select.replaceChildren(new Option('Bitte wählen',''));
 if(ambiguous)candidates.forEach((value,i)=>select.append(new Option(i===0?'Erstes Vorkommen (Sommerzeit)':'Zweites Vorkommen (Winterzeit)',value)));
}
async function api(path,options){const response=await fetch(path,options);const value=await response.json();if(!response.ok)throw Error(value.error??'Abruf fehlgeschlagen');return value;}
async function render(row=null){
 const version=++renderVersion;editing=row;if(row)kind=row.kind;
 $('fields').replaceChildren();$('status').textContent='';$('calculated').textContent='';$('title').textContent={measurement:'Messprotokoll',thermostat:'Thermostatänderung',tank:'Tankstand'}[kind];
 const defaults=formDefaults(row,bootstrap.actor);
 $('observedAt').value=defaults.localTime;referenceTime=new Date(defaults.localTime+defaults.offset).toISOString();timeChoice();$('supersedes').value=defaults.supersedes;
 $('actor').value=defaults.actor;$('note').value=defaults.note;requestId=crypto.randomUUID();
 $('editHint').hidden=!row;$('cancelEdit').hidden=!row;$('save').textContent=row?'Korrektur speichern':'Speichern';$('save').disabled=false;
 if(kind==='measurement'){
  $('fields').append(node('p','Alle Angaben sind optional. Eine Auswahl bedeutet: für diese Beobachtung abgelesen. Ein angezeigter letzter Stand wird nicht automatisch neu erfasst.'));
  const groups=row?.values?.valveScale!==undefined?[...measurementGroups,{title:'Historischer Zusatzwert',fields:[['valveScale','SQS3 Skalenwert (nicht mehr Teil neuer Messungen)']]}]:measurementGroups;
  for(const group of groups){
   const section=node('fieldset');section.append(node('legend',group.title));$('fields').append(section);
   for(const [key,label]of group.fields){
    const definition=bootstrap.fields.find(f=>f[0]===key);if(!definition)continue;
    const [,,range,max]=definition;
    const input=addField(key,label,Array.isArray(range)?range:null,Array.isArray(range)?undefined:range,max,section);
    if(row&&row.values?.[key]!==undefined)input.value=row.values[key];
    if(bootstrap.configKeys.includes(key)){
     const known=!row&&bootstrap.latestConfig[key];
     if(known){input.options[0].textContent=`Nicht neu erfasst · zuletzt: ${known.value}`;const info=node('small',`Letzter bestätigter Stand: ${known.value} · ${time(known.observedAt)}. Zum erneuten Erfassen den Wert auswählen.`);info.id=key+'LastKnown';input.setAttribute('aria-describedby',info.id);section.append(info);}
    }
   }
  }
 }
 if(kind==='tank'){
  const height=addField('height','Füllhöhe cm',null,0);if(row)height.value=row.height;
  if(!bootstrap.tankConfigured&&!row)$('status').textContent='Tankberechnung benötigt zuerst die private Tankkonfiguration.';
 }
 if(kind==='thermostat'){
  $('status').textContent='HA-Zuordnung wird geladen …';
  $('save').disabled=true;
  try{
   const result=await api('api/radiators');if(version!==renderVersion)return;radiators=result.radiators.filter(r=>r.options?.length);$('status').textContent=result.status;
   if(result.available){
    const select=addField('radiator','Raum · Heizkörper',[]);select.required=true;
    for(const r of radiators)select.append(new Option(`${r.areaName} · ${r.name}`,r.entity_id));
    const value=addField('position','Neue Stellung',[]);value.required=true;
    const positions=()=>{value.replaceChildren(new Option('Bitte wählen',''));for(const p of radiators.find(r=>r.entity_id===select.value)?.options??[])value.append(new Option(p,p));};
    select.addEventListener('change',positions);
    if(row){select.value=row.entityId;positions();value.value=row.value;}
    $('save').disabled=false;
   }
  }catch(e){if(version!==renderVersion)return;$('status').textContent=e.message;}
 }
 await history(version);
}
async function history(version){
 const rows=await api('api/history?kind='+kind);if(version!==renderVersion)return;$('history').replaceChildren();
 const replaced=new Set(rows.map(row=>row.supersedes).filter(Boolean));
 for(const row of rows){
  const a=node('article');a.append(node('strong',time(row.observedAt)),node('small','Erfasst: '+time(row.capturedAt)));
  if(row.values)for(const [key,value]of Object.entries(row.values))a.append(node('p',`${bootstrap.fields.find(f=>f[0]===key)?.[1]??key}: ${value}`));
  if(row.kind==='thermostat')a.append(node('p',`${row.name}: ${row.value}`));
  if(row.kind==='tank')a.append(node('p',`Füllhöhe: ${row.height} cm`));
  if(row.calculated)a.append(node('p',calculation(row.calculated)));
  if(row.note)a.append(node('p',row.note));
  if(row.actor)a.append(node('small','Beobachtet von: '+row.actor));
  const edit=node('button','Bearbeiten');edit.type='button';edit.disabled=replaced.has(row.id);
  edit.addEventListener('click',()=>render(row).then(()=>{$('entry').scrollIntoView({block:'start'});$('observedAt').focus();}).catch(e=>$('status').textContent=e.message));
  a.append(edit);if(replaced.has(row.id))a.append(node('small','Durch eine Korrektur ersetzt. Bitte den neueren Eintrag bearbeiten.'));
  const detail=node('details');detail.append(node('summary','Korrekturbezug'),node('small','ID: '+row.id));if(row.supersedes)detail.append(node('small','Ersetzt: '+row.supersedes));a.append(detail);$('history').append(a);
 }
}
document.querySelectorAll('[data-kind]').forEach(button=>button.addEventListener('click',()=>{kind=button.dataset.kind;render().catch(e=>$('status').textContent=e.message);}));
$('observedAt').addEventListener('input',timeChoice);
$('cancelEdit').addEventListener('click',()=>render().catch(e=>$('status').textContent=e.message));
$('entry').addEventListener('submit',async event=>{
 event.preventDefault();$('save').disabled=true;
 try{
  const entry={id:requestId,kind,observedAt:resolveViennaTime($('observedAt').value,$('timeOccurrence').value||referenceTime)};
  entry.actor=$('actor').value;if($('note').value)entry.note=$('note').value;if($('supersedes').value)entry.supersedes=$('supersedes').value;
  if(kind==='measurement'){
   entry.values={};entry.confirmed=[];
   for(const [key,,range]of bootstrap.fields)if($(key)&&$(key).value!=='')entry.values[key]=Array.isArray(range)?$(key).value:Number($(key).value);
   entry.confirmed=observedConfiguration(entry.values,bootstrap.configKeys);
   entry.fieldTimes=correctionTimes(editing,entry.observedAt,entry.values);
  }else if(kind==='tank'){if($('height').value==='')throw Error('Bitte Füllhöhe eingeben');entry.height=Number($('height').value);}
  else{entry.entityId=$('radiator').value;entry.value=$('position').value;}
  const result=await api('api/records',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':bootstrap.csrf},body:JSON.stringify(entry)});
  bootstrap=await api('api/bootstrap');$('note').value='';await render();$('status').textContent='Gespeichert.';
  $('calculated').textContent=calculation(result.calculated);
 }catch(e){$('status').textContent=e.message;}finally{$('save').disabled=kind==='thermostat'&&!$('radiator');}
});
try{bootstrap=await api('api/bootstrap');await render();}catch(e){$('status').textContent=e.message;}
