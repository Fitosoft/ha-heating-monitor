const rotaryScale=['0','*',...Array.from({length:17},(_,i)=>String(1+i/4))];
export function thermostatValue(value){
 if(typeof value!=='string')return value;
 if(value==='Aus')return '0';
 if(['*','❄','Frostschutz'].includes(value))return '*';
 return /^\d+(?:[.,]\d+)?$/.test(value)?String(Number(value.replace(',','.'))):value;
}
export function thermostatOptions(options){
 if(!Array.isArray(options))return [];
 const values=[...new Set(options.map(thermostatValue))];
 return ['1','2','3','4','5'].every(value=>values.includes(value))&&values.every(value=>rotaryScale.includes(value))?[...rotaryScale]:values;
}
export function thermostatLabel(value){
 const normalized=thermostatValue(value);
 return normalized==='0'?'0 · Aus':normalized==='*'?'❄ Frostschutz (*)':String(normalized).replace('.',',');
}
