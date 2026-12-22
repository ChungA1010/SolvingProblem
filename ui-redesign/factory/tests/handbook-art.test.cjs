const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const concepts=require('../concept-learning.js');

function handbook(){
  const context=vm.createContext({});
  for(const file of ['handbook-art.js','handbook.js']){
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context);
  }
  return context.CMPHandbook;
}

test('all handbook diagrams are different and safe to show simultaneously in the review and reader',()=>{
  const book=handbook(),ids=new Set(),plates=new Set();
  for(const topic of concepts.ids){
    const diagram=book.illustration(topic);
    assert.match(diagram,/viewBox="0 0 320 165"/);
    plates.add(diagram.replaceAll(/hb-plate-\d+-/g,'plate-'));
    for(const copy of [diagram,book.illustration(topic)]){
      const local=new Set();
      for(const [,id] of copy.matchAll(/\bid="([^"]+)"/g)){
        assert.ok(!ids.has(id),topic+' shared an SVG id '+id);
        local.add(id);ids.add(id);
      }
      for(const [,id] of copy.matchAll(/url\(#([^)]+)\)/g))assert.ok(local.has(id),topic+' missing '+id);
    }
  }
  assert.equal(plates.size,concepts.ids.length);
});

test('hotspots have a unique selectable region in the same coordinates as the drawing',()=>{
  for(const [id,{spots,correct}] of Object.entries(concepts.checks)){
    const keys=new Set();
    for(const [key,label,x,y,w,h] of spots){
      assert.ok(!keys.has(key)&&label.length>0,id+' needs a distinct named button');
      keys.add(key);
      assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=320&&y+h<=165,id+' out of view');
      for(const [other,,left,top,width,height] of spots){
        if(other===key)continue;
        assert.ok(x+w<=left||left+width<=x||y+h<=top||top+height<=y,id+' overlapping buttons');
      }
    }
    for(const key of correct)assert.ok(keys.has(key),id+' missing answer button '+key);
  }
});
