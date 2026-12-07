import {test} from 'node:test';
import assert from 'node:assert/strict';
import {thermostatOptions,thermostatValue,thermostatLabel} from '../web/thermostat.mjs';
test('standard rotary scale has distinct off and frost plus quarter marks from 1 to 5',()=>{
 const options=thermostatOptions(['Aus','1','2','3','4','5']);
 assert.equal(options.length,19);assert.deepEqual(options.slice(0,7),['0','*','1','1.25','1.5','1.75','2']);
 assert.equal(options.at(-1),'5');assert.equal(options.includes('0.25'),false);assert.equal(options.includes('5.25'),false);
 assert.equal(thermostatLabel('0'),'0 · Aus');assert.equal(thermostatLabel('*'),'❄ Frostschutz (*)');assert.equal(thermostatLabel('2.25'),'2,25');
 assert.equal(thermostatValue('2,50'),'2.5');assert.equal(thermostatValue('Aus'),'0');assert.equal(thermostatValue('Frostschutz'),'*');
});
test('missing or custom HA scales are not replaced with invented standard options',()=>{
 assert.deepEqual(thermostatOptions([]),[]);assert.deepEqual(thermostatOptions(['Eco','Komfort']),['Eco','Komfort']);
 assert.deepEqual(thermostatOptions(['1','2']),['1','2']);
});
