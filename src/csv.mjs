export function parseCsv(text){
 if(typeof text!=='string')throw Error('CSV-Text erforderlich');
 if(text.charCodeAt(0)===0xfeff)text=text.slice(1);
 if(!text)return [];
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 const endCell=()=>{row.push(cell);cell='';closed=false;};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
  if(c===','){endCell();continue;}
  if(c==='\r'||c==='\n'){endCell();rows.push(row);row=[];if(c==='\r'&&text[i+1]==='\n')i++;continue;}
  if(closed)throw Error('CSV: Zeichen nach schließendem Anführungszeichen');
  if(c==='"'){if(cell)throw Error('CSV: Anführungszeichen im ungequoteten Feld');quoted=true;}else cell+=c;
 }
 if(quoted)throw Error('CSV: Nicht geschlossenes Anführungszeichen');
 if(cell||closed||row.length){endCell();rows.push(row);}
 return rows;
}
export function writeCsv(rows,{spreadsheetSafe=false}={}){
 return rows.map(row=>row.map(value=>{
  let cell=value===undefined||value===null?'':String(value);
  if(spreadsheetSafe&&typeof value==='string'&&/^[\s]*[=+@-]/.test(cell))cell="'"+cell;
  return /[",\r\n]/.test(cell)?'"'+cell.replaceAll('"','""')+'"':cell;
 }).join(',')).join('\r\n')+'\r\n';
}
