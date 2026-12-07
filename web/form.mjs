export function formDefaults(row,user,now=new Date()){
 if(row?.timePrecision==='date')return {localTime:row.observedDate,offset:'',actor:row.actor??'',note:row.note??'',supersedes:row.id};
 const date=row?new Date(row.observedAt):now;
 const p=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',fractionalSecondDigits:3,hourCycle:'h23',timeZoneName:'longOffset'}).formatToParts(date).map(p=>[p.type,p.value]));
 const milliseconds=date.getUTCMilliseconds()?'.'+p.fractionalSecond:'';
 return {localTime:`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${milliseconds}`,offset:p.timeZoneName.replace('GMT',''),actor:row?(row.actor??''):(user??''),note:row?.note??'',supersedes:row?.id??''};
}
export function correctionTimes(row,observedAt,values){
 if(!row||Date.parse(row.observedAt)!==Date.parse(observedAt))return;
 return Object.fromEntries(Object.keys(values).map(key=>[key,row.fieldTimes?.[key]??row.observedAt]));
}
export const measurementGroups=[
 {title:'LOGON PLUS',fields:[['mode','Betriebsart'],['phase','Tag-/Nachtbetrieb'],['roomSetpoint','Raum-Solltemperatur (obere Anzeige) °C'],['boilerDigital','Kessel-Isttemperatur (untere Anzeige) °C']]},
 {title:'Kessel und Brenner',fields:[['boilerAnalog','Kesseltemperatur analog °C'],['burner','Ölbrenner']]},
 {title:'Leitungen und Heizkreispumpe',fields:[['flow','Vorlauf °C'],['return','Rücklauf °C'],['pressure','Anlagendruck bar'],['pump','Heizkreispumpe'],['pumpSetting','Pumpeneinstellung']]},
 {title:'Brauchwasserwärmepumpe · BW270',fields:[['water','Wassertemperatur °C'],['waterSetpoint','Solltemperatur °C'],['waterMin','Mindesttemperatur (Tmin) °C'],['compressor','Kompressor'],['energy','Energieart (W.Pumpe)']]},
 {title:'Heizraum',fields:[['roomTemperature','Temperatur °C'],['humidity','Relative Luftfeuchtigkeit % rF']]},
 {title:'Außen',fields:[['outside','Außentemperatur °C']]},
 {title:'Heizöl',fields:[['oilHeight','Füllhöhe cm']]}
];
export function observedConfiguration(values,keys){return keys.filter(key=>values[key]!==undefined&&values[key]!==null&&values[key]!=='');}
export function viennaCandidates(localTime){
 const match=/^(\d{4}-\d\d-\d\dT\d\d:\d\d)(?::(\d\d)(\.\d{1,3})?)?$/.exec(localTime);
 if(!match)return [];
 const local=match[1]+':'+(match[2]??'00')+(match[3]??'');
 return ['+02:00','+01:00'].map(offset=>new Date(local+offset)).filter(date=>Number.isFinite(date.getTime())).filter(date=>{
  const display=formDefaults({observedAt:date.toISOString()},null).localTime;
  return display.slice(0,19)===local.slice(0,19)&&Number('0'+(display.slice(19)||''))===Number('0'+(match[3]??''));
 }).map(date=>date.toISOString());
}
export function resolveViennaTime(localTime,reference){
 const candidates=viennaCandidates(localTime);
 if(!candidates.length)throw Error('Diese Uhrzeit existiert nicht in Österreich. Datum und Uhrzeit prüfen.');
 if(candidates.length===1)return candidates[0];
 const previous=reference&&Number.isFinite(Date.parse(reference))?new Date(reference).toISOString():null;
 if(candidates.includes(previous))return previous;
 throw Error('Diese Uhrzeit kommt bei der Zeitumstellung zweimal vor. Bitte das erste oder zweite Vorkommen wählen.');
}
