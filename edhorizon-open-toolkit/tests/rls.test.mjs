import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkVisibility,assertVisibility} from '../rls-check/index.mjs';
const cases=[{name:'student A',identity:'a',resource:'lessons',expectedIds:['a-1']},{name:'anonymous',identity:'anon',resource:'lessons',expectedIds:[]}];
test('correct fixture visibility',async()=>{const r=await checkVisibility(cases,async({identity})=>identity==='a'?['a-1']:[]);assertVisibility(r);});
test('unexpected and missing rows fail without leaking identifiers',async()=>{const r=await checkVisibility(cases,async()=>['private-b']);assert.equal(r.pass,false);assert.equal(r.results[0].unexpectedCount,1);assert.equal(r.results[0].missingCount,1);assert.ok(!JSON.stringify(r).includes('private-b'));assert.throws(()=>assertVisibility(r));});
test('query errors never pass empty-row tests',async()=>{const r=await checkVisibility(cases,async()=>{throw new Error('secret');});assert.equal(r.pass,false);assert.ok(!JSON.stringify(r).includes('secret'));});
test('invalid duplicate rows and cases fail',async()=>{assert.equal((await checkVisibility(cases,async()=>['x','x'])).pass,false);await assert.rejects(checkVisibility([cases[0],cases[0]],async()=>[]));});
