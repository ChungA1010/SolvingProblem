const {test}=require('node:test');
const assert=require('node:assert/strict');
const {workshopStage}=require('../counter-scene.js');
const course=require('../growth-course.js');

test('a new room opens with the next customer, never on the previous closing receipt',()=>{
  const progress=course.create();
  const look=(credited,settled)=>workshopStage(course.position(progress,credited,settled).day);
  assert.equal(look(0,false),1);
  for(const [day,stage] of [1,1,3,3,5,5,7,7,7].entries()){
    for(let slot=0;slot<3;slot++){
      const count=day*3+slot;
      assert.equal(look(count,false),stage);
      assert.equal(look(count+1,true),stage);
    }
  }
  for(const day of [0,undefined,null,-1,NaN])assert.equal(workshopStage(day),0);
});

test('scenery accumulates once, leaves the measuring surface free and restores the original finish',async()=>{
  const THREE=await import('three');
  const {createWorkshopGrowth}=await import('../src/workshop-growth.mjs');
  const visual=createWorkshopGrowth();
  const visible=()=>visual.root.children.filter(mesh=>mesh.visible).map(mesh=>mesh.name);
  const cell=new THREE.Group();
  const shell=new THREE.MeshStandardMaterial({name:'Housing_Powdercoat',color:0xaabbcc});
  const pad=new THREE.MeshStandardMaterial({name:'Pad_Polyurethane',color:0x775533});
  cell.add(new THREE.Mesh(new THREE.BoxGeometry(1,1,1),[shell,pad]));
  assert.deepEqual(visible(),[]);
  visual.update(1);
  assert.deepEqual(visible(),['Starter']);
  visual.update(3);
  assert.deepEqual(visible(),['Measurement']);
  const meter=visual.root.getObjectByName('Measurement');
  const positions=meter.geometry.getAttribute('position');
  for(let i=0;i<positions.count;i++){
    if(positions.getZ(i)>-4)assert.ok(positions.getY(i)>=1.5);
  }
  visual.update(5);
  visual.bindMachine(cell); // Saved later-day game, GLB resolves after the appearance.
  assert.deepEqual(visible(),['Measurement','Refit']);
  assert.notEqual(shell.color.getHex(),0xaabbcc);
  visual.update(7);
  const lab=visual.root.getObjectByName('Laboratory');
  visual.update(7);
  assert.deepEqual(visible(),['Measurement','Refit','Laboratory']);
  assert.equal(lab,visual.root.getObjectByName('Laboratory'));
  assert.equal(visual.root.children.length,4);
  assert.equal(cell.children.length,1);
  assert.equal(pad.color.getHex(),0x775533);
  visual.update(0);
  assert.deepEqual(visible(),[]);
  assert.equal(shell.color.getHex(),0xaabbcc);
});
