import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import trimGLB from '../models/workstation-trim.glb';
import { benchShadows,finishBench } from './workbench-finish.mjs';
import { createPolishingRoomShell } from './polishing-room-shell.js';
import { createFurnishings } from './workshop-furnishings.js';
import { createWorkshopGrowth } from './workshop-growth.mjs';
import { createWorkshopPrints, printFace } from './workshop-prints.mjs';

// A physical room around the existing Blender cell. No process geometry changes.
export function createWorkshopRoom(illuminate) {
  const room = new THREE.Group();
  const matte = (color, roughness = .85) => new THREE.MeshStandardMaterial({color, roughness});
  const art = createWorkshopPrints(), prints = art.materials;
  const trim = matte(0xd4975a);
  const wood = matte(0xb9966a), edge = matte(0x876747), metal = matte(0x476052);
  const cream = matte(0xf1edda);
  const top=cream.clone();
  top.userData.woodGrain={value:0};
  function box(size, position, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);mesh.receiveShadow = true;mesh.castShadow = true;room.add(mesh);return mesh;
  }
  // The cell's original base rests at y = -0.915.
  box([19,.28,13],[0,-1.055,-1.8],top);
  room.add(benchShadows());
  box([19,.13,.16],[0,-1.05,4.68],edge);
  box([19,1.8,.26],[0,-2.09,4.48],wood);
  box([19,.08,.14],[0,-1.31,4.65],edge);
  const drawers=new THREE.Group();
  room.add(drawers);
  for(const x of [-7,-3.5,0,3.5,7]) {
    printFace(drawers,prints.drawer,3.38,1.45,x,-2.14,4.636);
  }
  // Bound field guide on the front of the bench. The interactive caption
  // projects from the cover, so orbiting the camera never moves the book.
  const book=new THREE.Group();
  book.position.set(4.62,-.915,3.52);
  book.rotation.y=-.16;
  room.add(book);
  const cloth=matte(0x305340),paper=matte(0xf0ddb0),ribbon=matte(0xbd7848);
  const binding=matte(0x193d36),foil=matte(0xe8bb6c);
  function leaf(size,position,material){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),material);
    mesh.position.set(...position);mesh.castShadow=mesh.receiveShadow=true;book.add(mesh);
  }
  leaf([1.65,.06,1.78],[0,.03,0],cloth);
  leaf([1.57,.16,1.70],[0,.14,0],paper);
  leaf([1.65,.06,1.78],[0,.25,0],cloth);
  leaf([.14,.30,1.79],[-.78,.15,0],binding);
  for(const z of [-.7,.7]){
    leaf([.15,.31,.05],[-.78,.155,z],foil);
    leaf([1.23,.014,.022],[.06,.285,z],foil);
  }
  for(const x of [-.55,.67])leaf([.018,.014,1.41],[x,.285,0],foil);
  leaf([.12,.012,.43],[.43,.09,.81],ribbon);
  leaf([.12,.10,.02],[.43,.046,1.016],ribbon);
  book.updateMatrix();
  room.userData.handbookPoint=new THREE.Vector3(0,.29,0).applyMatrix4(book.matrix);
  const shell = createPolishingRoomShell({ prints, trim, metal, edge });
  room.add(shell.root);
  room.userData.updateCamera = shell.updateCamera;
  const board=box([2.73,1.93,.16],[-3.16,2.33,-8.26],edge);
  printFace(board,prints.shade,2.8,2,-.13,-.15,-.09);
  const orders=printFace(board,prints.board,2.86,2.05,0,0,.088);
  // Service shelf at the back of the polishing bench.
  printFace(room,prints.shade,5,.39,4.65,1.15,-8.35);
  box([5,.2,1.56],[4.9,1.38,-7.58],edge);
  box([4.96,.105,1.58],[4.9,1.40,-7.58],trim);
  for(const x of [3.2,6.6]){
    box([.15,.68,.16],[x,.97,-8.27],metal);
    box([.15,.13,1.02],[x,1,-7.83],metal).rotation.x=-.55;
  }
  const sampleCase=box([1.35,1.08,.7],[5.8,2.04,-7.2],metal);
  printFace(sampleCase,prints.case,1.4,1.1,0,0,.358);
  const manuals=new THREE.Group();
  room.add(manuals);
  for(const [i,cover] of [metal,trim].entries()){
    const volume=new THREE.Mesh(new THREE.BoxGeometry(1.47,.25,.79),cover);
    volume.position.set(3.85+i*.12,1.61+i*.25,-7.41);
    volume.rotation.y=i ? .09 : -.09;
    manuals.add(volume);
    const pages=new THREE.Mesh(new THREE.BoxGeometry(1.32,.14,.03),cream);
    pages.position.z=.397;
    volume.add(pages);
  }
  const taskLight = new THREE.PointLight(0xfff2d9, 14, 18, 2);
  taskLight.position.set(0, 6.7, -2.6);
  room.add(taskLight);
  // Visible purchases are decor only; calculations stay in the game model.
  const furnishings=createFurnishings();room.add(furnishings.root);
  const growth=createWorkshopGrowth();room.add(growth.root);
  room.userData.bindMachine=growth.bindMachine;
  const finishes={
    1:[0xd49558,0x935328,0x4c3225,0x5b6c47,0xd79762],
    3:[0xe3a463,0x935328,0x4c3225,0x556647,0xe6a563],
    5:[0xd69655,0x798562,0x4e3927,0x405847,0xe2af72],
    7:[0xe3ab68,0x45625b,0x49362d,0x3a5852,0xe5b884]
  };
  const palettes={sage:finishes[1],sand:[0xc4ae87,0xba885d,0x8d6142,0x6c654e,0xf1edda],slate:[0xa2b4c0,0x8b8378,0x66646a,0x455e70,0xf1edda]};
  let period;
  room.userData.setAppearance=({theme='sage',environment=0,care=0,pad=0,endpoint=0,metrology=0,decor=[],workshopStage=0,daylight='morning'}={})=>{
    if(period!==daylight){
      period=daylight;
      art.shift(daylight);
      illuminate?.(daylight);
      taskLight.intensity=daylight==='evening'?54:daylight==='noon'?9:15;
      taskLight.color.setHex(daylight==='evening'?0xfff1d3:0xfffaf1);
    }
    const colors=finishes[workshopStage]||palettes[theme]||palettes.sage;
    [trim,wood,edge,metal,top].forEach((m,i)=>m.color.setHex(colors[i]));
    board.visible=workshopStage>0;
    orders.material=workshopStage>=3?prints.files:prints.board;
    manuals.visible=workshopStage<3;
    drawers.visible=workshopStage<5;
    top.userData.woodGrain.value=workshopStage===1 ? 1 : workshopStage===3 ? .48 : 0;
    const oldCount=growth.root.children.length;
    growth.update(workshopStage);
    if(growth.root.children.length!==oldCount)finishBench(growth.root);
    furnishings.update({environment,care,pad,endpoint,metrology,decor});
  };
  // This cosmetic layer must never block a playable game if an asset fails.
  let disposed=false;
  const trimReady=new GLTFLoader().parseAsync(Uint8Array.from(atob(trimGLB),c=>c.charCodeAt(0)).buffer,'')
    .then(({scene})=>{
      scene.traverse(node=>{
        if(!node.isMesh)return;
        node.castShadow=node.receiveShadow=true;
        if(disposed){node.geometry.dispose();node.material.dispose();}
      });
      if(!disposed)room.add(scene);
    }).catch(error=>console.warn('Workstation trim unavailable',error));
  room.userData.ready=Promise.all([furnishings.ready,trimReady]).then(([catalog])=>catalog);
  room.userData.animateInstallation=furnishings.animate;
  room.userData.disposeTextures=()=>{disposed=true;art.dispose();furnishings.disposeTextures();};
  room.userData.setAppearance();
  return room;
}
