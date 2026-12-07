import {formDefaults,correctionTimes} from './form.mjs';
let kind='measurement',bootstrap,radiators=[],requestId=crypto.randomUUID(),editing=null,renderVersion=0;
const $=id=>document.getElementById(id), time=value=>new Date(value).toLocaleString('de-AT',{timeZone:'Europe/Vienna'});
function node(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
function calculation(values){
 const labels={spread:'Spreizung K',dewPoint:'Taupunkt °C (berechnet)',correctedHeight:'Kalibrierte Füllhöhe cm',total:'Gesamtinhalt l',usable:'Technisch nutzbar l',aboveReserve:'Oberhalb Reserve l'};
 return Object.entries(values??{}).map(([key,v])=>`${labels[key]??key}: ${Number(v).toLocaleString('de-AT',{maximumFractionDigits:2})}`).join(' · ');
}
function addField(key,label,options,min,max){
 const l=node('label',label),input=node(options?'select':'input');input.id=key;
 if(options){input.append(new Option('Nicht erfasst',''));for(const option of options)input.append(new Option(option,option));}
 else {input.type='number';input.step='any';if(min!==undefined)input.min=min;if(max!==undefined)input.max=max;}
 l.append(input);$('fields').append(l);return input;
}
async function api(path,options){const response=await fetch(path,options);const value=await response.json();if(!response.ok)throw Error(value.error??'Abruf fehlgeschlagen');return value;}
async function render(row=null){
 const version=++renderVersion;editing=row;if(row)kind=row.kind;
 $('fields').replaceChildren();$('status').textContent='';$('calculated').textContent='';$('title').textContent={measurement:'Messprotokoll',thermostat:'Thermostatänderung',tank:'Tankstand'}[kind];
 const defaults=formDefaults(row,bootstrap.actor);
 $('observedAt').value=defaults.localTime;$('offset').value=defaults.offset;$('supersedes').value=defaults.supersedes;
 $('actor').value=defaults.actor;$('note').value=defaults.note;requestId=crypto.randomUUID();
 $('editHint').hidden=!row;$('cancelEdit').hidden=!row;$('save').textContent=row?'Korrektur speichern':'Speichern';
 if(kind==='measurement')for(const [key,label,range,max]of bootstrap.fields){
  const input=addField(key,label,Array.isArray(range)?range:null,Array.isArray(range)?undefined:range,max);
  if(row&&row.values?.[key]!==undefined)input.value=row.values[key];
  if(bootstrap.configKeys.includes(key)){
   const known=!row&&bootstrap.latestConfig[key];if(known){input.value=known.value;$('fields').append(node('small',`Zuletzt beobachtet: ${time(known.observedAt)} · ${known.source}`));}
   const l=node('label'),check=node('input');check.type='checkbox';check.id=key+'Confirmed';check.checked=!!row&&row.values?.[key]!==undefined;l.append(check,document.createTextNode(row?' In korrigierter Beobachtung enthalten':' Jetzt ausdrücklich abgelesen / bestätigt'));$('fields').append(l);
  }
 }
 if(kind==='tank'){
  const height=addField('height','Füllhöhe cm',null,0);if(row)height.value=row.height;
  if(!bootstrap.tankConfigured&&!row)$('status').textContent='Tankberechnung benötigt zuerst die private Tankkonfiguration.';
 }
 if(kind==='thermostat'){
  $('status').textContent='HA-Zuordnung wird geladen …';
  try{const result=await api('api/radiators');if(version!==renderVersion)return;radiators=result.radiators;$('status').textContent=result.status;}catch(e){if(version!==renderVersion)return;$('status').textContent=e.message;}
  const select=addField('radiator','Raum · Heizkörper',[]);
  for(const r of radiators)select.append(new Option(`${r.areaName} · ${r.name}`,r.entity_id));
  const value=addField('position','Neue Stellung',[]);
  const positions=()=>{value.replaceChildren(new Option('Bitte wählen',''));for(const p of radiators.find(r=>r.entity_id===select.value)?.options??[])value.append(new Option(p,p));};
  select.addEventListener('change',positions);
  if(row){select.value=row.entityId;positions();value.value=row.value;}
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
$('cancelEdit').addEventListener('click',()=>render().catch(e=>$('status').textContent=e.message));
$('entry').addEventListener('submit',async event=>{
 event.preventDefault();$('save').disabled=true;
 try{
  const localTime=$('observedAt').value.length===16?$('observedAt').value+':00':$('observedAt').value;
  const entry={id:requestId,kind,observedAt:localTime+$('offset').value};
  const check=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(entry.observedAt)).replace(' ','T');
  if(check!==localTime.slice(0,19))throw Error('Uhrzeit und Sommer-/Winterzeit passen nicht zusammen.');
  entry.actor=$('actor').value;if($('note').value)entry.note=$('note').value;if($('supersedes').value)entry.supersedes=$('supersedes').value;
  if(kind==='measurement'){
   entry.values={};entry.confirmed=[];
   for(const [key,,range]of bootstrap.fields)if($(key).value!==''){entry.values[key]=Array.isArray(range)?$(key).value:Number($(key).value);if($(key+'Confirmed')?.checked)entry.confirmed.push(key);}
   entry.fieldTimes=correctionTimes(editing,entry.observedAt,entry.values);
  }else if(kind==='tank'){if($('height').value==='')throw Error('Bitte Füllhöhe eingeben');entry.height=Number($('height').value);}
  else{entry.entityId=$('radiator').value;entry.value=$('position').value;}
  const result=await api('api/records',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':bootstrap.csrf},body:JSON.stringify(entry)});
  bootstrap=await api('api/bootstrap');$('note').value='';await render();$('status').textContent='Gespeichert.';
  $('calculated').textContent=calculation(result.calculated);
 }catch(e){$('status').textContent=e.message;}finally{$('save').disabled=false;}
});
try{bootstrap=await api('api/bootstrap');await render();}catch(e){$('status').textContent=e.message;}
