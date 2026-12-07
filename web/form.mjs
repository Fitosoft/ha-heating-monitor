export function formDefaults(row,user,now=new Date()){
 const date=row?new Date(row.observedAt):now;
 const p=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Vienna',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',fractionalSecondDigits:3,hourCycle:'h23',timeZoneName:'longOffset'}).formatToParts(date).map(p=>[p.type,p.value]));
 const milliseconds=date.getUTCMilliseconds()?'.'+p.fractionalSecond:'';
 return {localTime:`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${milliseconds}`,offset:p.timeZoneName.replace('GMT',''),actor:row?(row.actor??''):(user??''),note:row?.note??'',supersedes:row?.id??''};
}
export function correctionTimes(row,observedAt,values){
 if(!row||Date.parse(row.observedAt)!==Date.parse(observedAt))return;
 return Object.fromEntries(Object.keys(values).map(key=>[key,row.fieldTimes?.[key]??row.observedAt]));
}
