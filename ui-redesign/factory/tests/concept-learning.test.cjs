const {test}=require('node:test');
const assert=require('node:assert/strict');
const learning=require('../concept-learning.js');

test('old or damaged saves start unlearned and accepted topics survive serialization',()=>{
  for(const raw of [undefined,null,{},[],{version:2,completed:['pressure']},{version:1,completed:true}])
    assert.deepEqual(learning.restore(raw),{version:1,completed:[]});
  const restored=learning.restore({version:1,completed:['pressure','unknown','pressure','rotation']});
  assert.deepEqual(restored.completed,['pressure','rotation']);
  assert.deepEqual(learning.restore(JSON.parse(JSON.stringify(restored))),restored);
});
test('a wrong answer never unlocks a process and both rotation centers are required',()=>{
  const before=learning.restore();
  assert.deepEqual(learning.complete(before,'pressure',['up']),before);
  assert.deepEqual(learning.complete(before,'rotation',['wafer']),before);
  const after=learning.complete(before,'rotation',['pad','wafer']);
  assert.deepEqual(after.completed,['rotation']);
  assert.deepEqual(before.completed,[]);
  assert.deepEqual(learning.complete(after,'rotation',['pad','wafer']),after);
});
test('prerequisites remain required after an unrelated chapter is learned',()=>{
  const read=learning.complete(learning.restore(),'surface',['high']);
  assert.deepEqual(learning.missing(read,['overview','landing','surface','overview']),['overview','landing']);
  let all=learning.restore();
  for(const id of learning.ids)all=learning.complete(all,id,learning.checks[id].correct);
  assert.deepEqual(learning.missing(all,learning.ids),[]);
  assert.equal(learning.ids.length,9);
});


test('endpoint requires sustained change, and adding it preserves earlier learned chapters',()=>{
 const old=learning.restore({version:1,completed:['overview','pressure']});
 assert.deepEqual(learning.complete(old,'endpoint',['noise']),old);
 assert.deepEqual(learning.complete(old,'endpoint',['stable']).completed,['overview','pressure','endpoint']);
});
