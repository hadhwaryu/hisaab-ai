import test from 'node:test';
import assert from 'node:assert/strict';
import { choose } from '../src/rotation.js';
test('fair draw uses attendance-adjusted turns then oldest turn',()=>{
  assert.equal(choose([{id:'a',turns:2,attendance:8,last:7},{id:'b',turns:1,attendance:4,last:6},
    {id:'c',turns:0,attendance:4,optOut:true}], 'fair',()=>0).id,'b');
  assert.equal(choose([{id:'a'},{id:'b'}],'random',()=>1).id,'b');
});
