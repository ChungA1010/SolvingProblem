const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

test('Blender trim stays clear of wafer travel and ships as a small, static GLB',async()=>{
  const { GLTFLoader }=await import('three/addons/loaders/GLTFLoader.js');
  const THREE=await import('three');
  const bytes=fs.readFileSync(path.join(__dirname,'../models/workstation-trim.glb'));
  assert.ok(bytes.length<1024*1024);
  const glb=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  assert.equal(glb.animations.length,0);
  glb.scene.updateMatrixWorld(true);
  const point=new THREE.Vector3();
  let count=0,triangles=0;
  glb.scene.traverse(node=>{
    if(!node.isMesh)return;
    count++;
    const surface=node.geometry,vertices=surface.attributes.position;
    triangles+=surface.index.count/3;
    assert.equal(surface.getAttribute('_cmp_part'),undefined);
    for(let i=0;i<vertices.count;i++){
      point.fromBufferAttribute(vertices,i).applyMatrix4(node.matrixWorld);
      const {x,y,z}=point;
      if(y<-.54)continue;
      assert.ok(Math.hypot(x,z)>3.2,'pad surface');
      if(y<.9)assert.ok(Math.hypot(x-4.6,z+2.2)>1.15,'meter bed');
      assert.ok(Math.hypot(x+4.9,z-2.1)>1.15,'feed slots');
      assert.ok(Math.hypot(x-7.55,z-1.8)>1.15,'storage slots');
    }
  });
  assert.ok(count>0&&count<=8);
  assert.ok(triangles>0&&triangles<21000);
});

test('workbench shading preserves picking, shared materials, geometry and clipping controls',async()=>{
  const THREE=await import('three');
  const {finishBench}=await import('../src/workbench-finish.mjs');
  const material=new THREE.MeshStandardMaterial({name:'Machined_Aluminum'});
  const plane=new THREE.Plane();
  material.clippingPlanes=[plane];
  const active={value:3};
  material.onBeforeCompile=shader=>{shader.uniforms.cmpActivePart=active;};
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(),material);
  const positions=mesh.geometry.attributes.position.array.slice();
  finishBench(mesh);
  const hook=material.onBeforeCompile;
  finishBench(mesh);
  assert.equal(material.onBeforeCompile,hook);
  const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
  hook.call(material,shader);
  assert.equal(shader.uniforms.cmpActivePart,active);
  assert.equal(material.clippingPlanes[0],plane);
  assert.match(shader.fragmentShader,/shopStep/);
  assert.match(shader.fragmentShader,/shopRay/);
  assert.deepEqual(mesh.geometry.attributes.position.array,positions);
});

test('order lighting changes direction and fill, reusing the rig and resetting on the next morning',async()=>{
  const THREE=await import('three');
  const {lightBench}=await import('../src/workbench-finish.mjs');
  const scene=new THREE.Scene(),renderer={},key=new THREE.DirectionalLight();
  scene.add(key);
  const illuminate=lightBench(scene,renderer,key);
  const original=[...scene.children];
  const snapshot=()=>[key.position.toArray(),key.color.getHex(),key.intensity,scene.environmentIntensity];
  const morning=snapshot();
  illuminate('noon');
  const noon=snapshot();
  illuminate('evening');
  const end=snapshot();
  assert.ok(noon[0][1]>morning[0][1]);
  assert.ok(end[0][0]*morning[0][0]<0);
  assert.ok(noon[3]>end[3]);
  assert.notEqual(end[1],morning[1]);
  illuminate('morning');
  assert.deepEqual(snapshot(),morning);
  assert.equal(scene.children.length,original.length);
  original.forEach((child,i)=>assert.equal(child,scene.children[i]));
});
