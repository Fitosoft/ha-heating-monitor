let kind='measurement',bootstrap,radiators=[],requestId=crypto.randomUUID();
const $=id=>document.getElementById(id), time=value=>new Date(value).toLocaleString('de-AT',{timeZone:'Europe/Vienna'});
function node(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
function currentTime(){
 const date=new Date(),parts=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZoneName:'longOffset'}).formatToParts(date).map(p=>[p.type,p.value]));
 $('offset').value=parts.timeZoneName.replace('GMT','');
 return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
}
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
async function render(){
 $('fields').replaceChildren();$('status').textContent='';$('calculated').textContent='';$('title').textContent={measurement:'Messprotokoll',thermostat:'Thermostatänderung',tank:'Tankstand'}[kind];
 $('observedAt').value=currentTime();$('supersedes').value='';requestId=crypto.randomUUID();
 if(kind==='measurement')for(const [key,label,range,max]of bootstrap.fields){
  const input=addField(key,label,Array.isArray(range)?range:null,Array.isArray(range)?undefined:range,max);
  if(bootstrap.configKeys.includes(key)){
   const known=bootstrap.latestConfig[key];if(known){input.value=known.value;$('fields').append(node('small',`Zuletzt beobachtet: ${time(known.observedAt)} · ${known.source}`));}
   const l=node('label'),check=node('input');check.type='checkbox';check.id=key+'Confirmed';l.append(check,document.createTextNode(' Jetzt ausdrücklich abgelesen / bestätigt'));$('fields').append(l);
  }
 }
 if(kind==='tank'){
  addField('height','Füllhöhe cm',null,0);
  if(!bootstrap.tankConfigured)$('status').textContent='Tankberechnung benötigt zuerst die private Tankkonfiguration.';
 }
 if(kind==='thermostat'){
  $('status').textContent='HA-Zuordnung wird geladen …';
  try{const result=await api('api/radiators');radiators=result.radiators;$('status').textContent=result.status;}catch(e){$('status').textContent=e.message;}
  const select=addField('radiator','Raum · Heizkörper',[]);
  for(const r of radiators)select.append(new Option(`${r.areaName} · ${r.name}`,r.entity_id));
  const value=addField('position','Neue Stellung',[]);
  select.addEventListener('change',()=>{value.replaceChildren(new Option('Bitte wählen',''));for(const p of radiators.find(r=>r.entity_id===select.value)?.options??[])value.append(new Option(p,p));});
 }
 await history();
}
async function history(){
 const rows=await api('api/history?kind='+kind);$('history').replaceChildren();
 for(const row of rows){
  const a=node('article');a.append(node('strong',time(row.observedAt)),node('small','Erfasst: '+time(row.capturedAt)));
  if(row.values)for(const [key,value]of Object.entries(row.values))a.append(node('p',`${bootstrap.fields.find(f=>f[0]===key)?.[1]??key}: ${value}`));
  if(row.kind==='thermostat')a.append(node('p',`${row.name}: ${row.value}`));
  if(row.kind==='tank')a.append(node('p',`Füllhöhe: ${row.height} cm`));
  if(row.calculated)a.append(node('p',calculation(row.calculated)));
  if(row.note)a.append(node('p',row.note));
  const detail=node('details');detail.append(node('summary','Korrekturbezug'),node('small','ID: '+row.id));if(row.supersedes)detail.append(node('small','Ersetzt: '+row.supersedes));a.append(detail);$('history').append(a);
 }
}
document.querySelectorAll('[data-kind]').forEach(button=>button.addEventListener('click',()=>{kind=button.dataset.kind;render().catch(e=>$('status').textContent=e.message);}));
$('entry').addEventListener('submit',async event=>{
 event.preventDefault();$('save').disabled=true;
 try{
  const localTime=$('observedAt').value.length===16?$('observedAt').value+':00':$('observedAt').value;
  const entry={id:requestId,kind,observedAt:localTime+$('offset').value};
  const check=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(entry.observedAt)).replace(' ','T');
  if(check!==localTime)throw Error('Uhrzeit und Sommer-/Winterzeit passen nicht zusammen.');
  if($('actor').value)entry.actor=$('actor').value;if($('note').value)entry.note=$('note').value;if($('supersedes').value)entry.supersedes=$('supersedes').value;
  if(kind==='measurement'){
   entry.values={};entry.confirmed=[];
   for(const [key,,range]of bootstrap.fields)if($(key).value!==''){entry.values[key]=Array.isArray(range)?$(key).value:Number($(key).value);if($(key+'Confirmed')?.checked)entry.confirmed.push(key);}
  }else if(kind==='tank'){if($('height').value==='')throw Error('Bitte Füllhöhe eingeben');entry.height=Number($('height').value);}
  else{entry.entityId=$('radiator').value;entry.value=$('position').value;}
  const result=await api('api/records',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':bootstrap.csrf},body:JSON.stringify(entry)});
  bootstrap=await api('api/bootstrap');$('note').value='';await render();$('status').textContent='Gespeichert.';
  $('calculated').textContent=calculation(result.calculated);
 }catch(e){$('status').textContent=e.message;}finally{$('save').disabled=false;}
});
try{bootstrap=await api('api/bootstrap');$('actor').value=bootstrap.actor??'';await render();}catch(e){$('status').textContent=e.message;}
