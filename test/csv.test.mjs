import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCsv,writeCsv} from '../src/csv.mjs';
test('CSV roundtrip preserves quoted multiline cells, decimal commas, empty and zero values',()=>{
 const rows=[['date','value','note'],['2026-01-02','0','First line\r\nSecond, with "quotes"'],['2026-01-03','','2,5']];
 assert.deepEqual(parseCsv(writeCsv(rows)),rows);
 assert.deepEqual(parseCsv('\uFEFFa,b\r\n1,2\r\n'),[['a','b'],['1','2']]);
 assert.throws(()=>parseCsv('a,b\n"open,2'),/CSV/);
 assert.throws(()=>parseCsv('a,b\nno"quote,2'),/CSV/);
 assert.throws(()=>parseCsv('a,b\n"x"junk,2'),/CSV/);
});
test('spreadsheet exports neutralize formula cells without changing numeric values',()=>{
 assert.deepEqual(parseCsv(writeCsv([['note','value'],['=DEMO()',-2],[' +DEMO()','ordinary']],{spreadsheetSafe:true})),[['note','value'],["'=DEMO()",'-2'],["' +DEMO()",'ordinary']]);
});
