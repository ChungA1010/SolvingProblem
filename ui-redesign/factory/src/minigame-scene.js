import * as T from 'three';
import {createSurface,extent,surfacePoint} from './surface-detail.js';
import {installStudy,drawStudy} from './study-instruments.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import sceneModel from '../scene-model.js';
import modelBase64 from '../models/cmp-polishing-cell.glb';

// Local presentation adapter. Original engines retain all timing, judging and scoring.
// Equipment geometry and coordinates come from the SAME Blender asset as the workbench.
const tau=Math.PI*2, clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const records=new WeakMap(), ray=new T.Raycaster(), mouse=new T.Vector2();
let current=null,renderer=null,environment=null,frame=0,pending=null,asset=null,assetError=null;
const modelURL='cmp-polishing-cell.glb';
let loading=false;
function loadAsset(){
 if(loading)return;loading=true;
 const bytes=Uint8Array.from(atob(modelBase64),ch=>ch.charCodeAt(0));
 new GLTFLoader().parseAsync(bytes.buffer,'').then(g=>{asset=g.scene;wake();}).catch(e=>{assetError=e;console.error('Workbench model could not load',e);wake();});
}
const poses={
  overview:{eye:[8,7.2,10],at:[-.3,.8,0],span:9.3,width:11.5},
  landing:{eye:[5,3.3,7],at:[.8,1.3,.18],span:4.6,width:4.9},
  endpoint:{eye:[4,2.25,6.4],at:[.8,.95,.18],span:3.8,width:4.4},
  pressure:{eye:[4,2.25,6.4],at:[.8,.95,.18],span:3.8,width:4.4},
  slurry:{eye:[-5,4.5,6],at:[-2.1,.8,.9],span:3.5,width:4.7},
  rotation:{eye:[.8,9,6],at:[0,.6,0],span:7.8,width:8.2},
  condition:{eye:[-8,4.4,4],at:[-3.15,.82,-1.35],span:3.8,width:4.4},
  surface:{eye:[4,2.5,6.8],at:[.8,.75,.18],span:3.7,width:4.4},
  conditionDetail:{eye:[0,9,3],at:[0,.4,0],span:7.8,width:7.8},
  surfaceDetail:{eye:[0,-5,0],at:[0,0,0],span:extent*2,width:extent*2}
};
const labels={endpoint:'같은 접촉부 · 광학 신호는 별도 학습 계기',landing:'캐리어 헤드 · 기존 축 위치',pressure:'헤드와 패드의 접촉부',slurry:'왼쪽 슬러리 노즐',rotation:'중앙 플래튼',condition:'왼쪽 뒤 컨디셔너 · 세척컵 위 대기',surface:'헤드 아래 · 웨이퍼 연마면'};
function mat(color,roughness=.7,metalness=0){return new T.MeshStandardMaterial({color,roughness,metalness});}
function mesh(parent,geo,m,x=0,y=0,z=0){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o;}
function texture(kind){
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='#888';g.fillRect(0,0,128,128);let seed=8;
  for(let i=0;i<2200;i++){seed=(seed*1664525+1013904223)>>>0;const n=100+(seed>>>16)%80;g.fillStyle=`rgb(${n},${n},${n})`;g.fillRect(seed%128,(seed>>>8)%128,kind==='metal'?32:1,1);}
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
function makeScene(){
  const scene=new T.Scene();scene.background=new T.Color(0xe5e5da);scene.environment=environment;scene.environmentIntensity=.6;
  scene.add(new T.HemisphereLight(0xfffaf0,0x929c95,1.2));
  const key=new T.DirectionalLight(0xfff9ed,2.1);key.position.set(-5,9,7);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-7,right:7,top:7,bottom:-7});key.shadow.normalBias=.018;scene.add(key);
  const fill=new T.DirectionalLight(0xdbeaff,.65);fill.position.set(5,4,-4);scene.add(fill);
  return scene;
}
function cloneEquipment(v){
  const model=asset.clone(true);v.model=model;v.scene.add(model);v.roles={};v.padMeshes=[];
  const materials=new Map(),brush=texture('metal'),grain=texture('pad');
  const styles={Housing_Powdercoat:[[.88,.86,.71],.08,.6],Anodized_Blue:[[.25,.43,.32],.25,.46],Brushed_Steel:[[.36,.44,.56],.72,.3],Machined_Aluminum:[[.67,.75,.87],.68,.25],Pad_Polyurethane:[[.19,.24,.32],.02,.86],Silicon_Back:[[.13,.22,.37],.7,.19]};
  const cloneMaterial=m=>{
    if(materials.has(m))return materials.get(m);
    const c=m.clone(),s=styles[c.name];if(s){c.color.setRGB(...s[0]);c.metalness=s[1];c.roughness=s[2];}
    if(/Steel|Aluminum|Chrome/.test(c.name)){c.bumpMap=brush;c.bumpScale=.0018;}
    if(c.name==='Pad_Polyurethane'){c.bumpMap=grain;c.bumpScale=.004;}
    c.envMapIntensity=.65;materials.set(m,c);return c;
  };
  model.traverse(o=>{if(o.isMesh){o.geometry=o.geometry.clone();o.material=Array.isArray(o.material)?o.material.map(cloneMaterial):cloneMaterial(o.material);o.castShadow=o.receiveShadow=true;}});
  for(const name of ['CmpStatic','CmpPadRotor','CmpPadSurface','CmpHeadAssembly','CmpHeadCover','CmpRetainer','CmpWafer','CmpFilm','CmpSpindle','CmpBellows']){
    v.roles[name]=model.getObjectByName(name);if(!v.roles[name])throw Error('Missing workbench role '+name);
  }
  v.roles.CmpPadSurface.traverse(o=>{if(o.isMesh)v.padMeshes.push({mesh:o,base:o.geometry.attributes.position.array.slice()});});
  const floor=mesh(v.scene,new T.PlaneGeometry(100,100),mat(0xe1e2d7),0,-.79,0);floor.rotation.x=-Math.PI/2;floor.castShadow=false;
  // Feed stream starts at the ORIGINAL nozzle outlet; no new nozzle or valve model.
  v.stream=mesh(v.scene,new T.CylinderGeometry(.027,.04,.33,12),new T.MeshStandardMaterial({color:0xdce8df,roughness:.2,transparent:true,opacity:.7}),-1.55,.645,.95);v.stream.visible=false;
  v.rotationMarker=mesh(v.roles.CmpPadRotor,new T.BoxGeometry(.17,.006,.035),new T.MeshBasicMaterial({color:0xeeb45f}),2.94,.485,0);v.rotationMarker.visible=v.kind==='rotation';
}
function poseEquipment(v,r){
  let engagement=1;
  if(v.kind==='landing')engagement=r.phase==='success'?1:clamp(.14+.73*r.fraction);
  if(v.kind==='condition')engagement=0;
  const elapsed=r.elapsed||0,rotation=v.kind==='rotation'?(r.revolutions||0)*360/.55:v.kind==='surface'?(r.angle||0)*180/Math.PI/.55:elapsed*70;
  const g=sceneModel.geometry({engagement,compression:v.kind==='pressure'?r.pressure*14:0,removedFraction:0,rotation:v.kind==='landing'||v.kind==='condition'?0:rotation,phase:engagement===1?'contact':'idle'});
  v.roles.CmpPadRotor.rotation.y=g.padRotation;
  for(const n of ['CmpHeadAssembly','CmpRetainer','CmpWafer','CmpFilm'])v.roles[n].rotation.y=g.headRotation;
  v.roles.CmpFilm.position.set(.8,g.filmBottom,.18);v.roles.CmpFilm.scale.y=g.filmHeight;
  v.roles.CmpWafer.position.set(.8,g.waferBottom,.18);v.roles.CmpWafer.scale.y=g.waferHeight/.075;
  v.roles.CmpHeadAssembly.position.set(.8,g.waferTop,.18);v.roles.CmpHeadAssembly.scale.y=.70;
  v.roles.CmpRetainer.position.set(.8,g.filmBottom,.18);
  const bottom=g.waferTop+.955*.70,height=Math.max(.08,2.42-bottom);
  for(const n of ['CmpSpindle','CmpBellows']){v.roles[n].position.set(.8,bottom+height/2,.18);v.roles[n].scale.y=height;}
  // Same thin overview pad as the workbench. Pressure is not an exaggerated head stroke.
  if(v.lastPadDepth!==g.padDepth)for(const {mesh:o,base}of v.padMeshes){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){const j=i*3,weight=clamp((base[j+1]-.42)/.06);p.setY(i,base[j+1]-sceneModel.padContact(base[j],base[j+2],g.padDepth).drop*weight);}p.needsUpdate=true;}
  v.lastPadDepth=g.padDepth;
  v.stream.visible=v.kind==='slurry'&&elapsed>0;v.stream.scale.x=v.stream.scale.z=.4+(r.actual||0)*1.4;
}
function makeConditionDetail(v){
  v.detail.background=new T.Color(0xf6f9ee);
  const root=new T.Group();v.detail.add(root);v.rotor=root;v.zones=[];
  for(const role of ['CmpPadRotor']){
    const copy=v.roles[role].clone(true);copy.traverse(o=>{if(o.isMesh){o.geometry=o.geometry.clone();o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();}});root.add(copy);
  }
  // In the isolated section, nest the cloned pad under the teaching layer.
  // The workbench, hit plane and camera all retain their original coordinates.
  const pad=root.children[0];
  pad.position.y+=.458-new T.Box3().setFromObject(pad).max.y;
  function ring(parent,inside,outside,y,color){
    const o=mesh(parent,new T.RingGeometry(inside,outside,128),new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false}),0,y,0);
    o.rotation.x=Math.PI/2;
    return o;
  }
  ring(root,0,3.2,.46,0xbddcc1);
  ring(root,3.12,3.2,.47,0x335c50);
  ring(root,3.06,3.10,.47,0xe4f3ce);
  ring(root,.16,.23,.47,0x34594c);
  ring(root,.39,.405,.47,0x558d73);
  for(let i=0;i<24;i++){
    const a=i*tau/24;
    const line=mesh(root,new T.PlaneGeometry(i%3===0?.026:.012,2.59),new T.MeshBasicMaterial({color:0x77aa8e}),1.74*Math.sin(a),.465,1.74*Math.cos(a));
    line.rotation.order='YXZ';line.rotation.set(-Math.PI/2,a,0);
  }
  for(let i=0;i<5;i++){
    const radius=(21+55*i/4)/84*3.2;
    ring(root,radius-.14,radius+.14,.47,0x88b49a);
    ring(root,radius-.009,radius+.009,.48,0x528770);
  }
  v.selected=ring(v.detail,.985,1.015,.5,0xfffcea);
  for(let ring=0;ring<5;ring++)for(let sector=0;sector<8;sector++){
    const radius=(21+55*ring/4)/84*3.2;
    const o=mesh(root,new T.RingGeometry(radius-.13,radius+.13,24,1,(sector+.03)*tau/8,.94*tau/8),new T.MeshBasicMaterial({color:0xdca46a,side:T.DoubleSide,toneMapped:false}),0,.49,0);
    o.rotation.x=Math.PI/2;o.userData={ring,sector};v.zones.push(o);
  }
  v.contact=ring(v.detail,.11,.19,.51,0xfff8de);
  ring(v.contact,.19,.22,0,0x244d44).rotation.x=0;
  v.hit=mesh(v.detail,new T.CircleGeometry(3.2,96),new T.MeshBasicMaterial({visible:false,side:T.DoubleSide}),0,.50,0);v.hit.rotation.x=-Math.PI/2;v.planeY=.50;
}
function updateDetail(v,r){
  if(v.kind==='condition'){
    v.rotor.rotation.y=-r.revolutions*tau;
    v.selected.scale.setScalar((21+55*Math.round(r.control*4)/4)/84*3.2);
    v.selected.material.color.setHex(r.contact?0x235346:0xfffcea);
    v.contact.position.x=(21+55*r.control)/84*3.2;v.contact.material.color.setHex(r.contact?0xfab344:0xfff8de);
    for(const o of v.zones){const zone=r.zones.find(z=>z.ring===o.userData.ring),i=zone?(o.userData.sector-zone.start+8)%8:-1,left=zone&&i<zone.remaining.length?zone.remaining[i]:0;o.visible=left>0;if(left)o.material.color.setHex([0,0xffdc91,0xe48e36,0xa84f20][left]);}
  }else if(v.surface)v.surface.draw(r);
}
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
function installControls(v){
  const side=v.dialog.querySelector('.mini-instrument-controls')||v.dialog.querySelector('.wp-info');
  const panel=element('section','mini3d-controls');panel.setAttribute('aria-label','장비 보기와 조작');v.controls=panel;
  const views=element('div','mini3d-views');panel.append(views);v.viewButtons=[];
  const lesson={condition:['detail','패드 구간'],endpoint:['study','신호 관찰']}[v.kind]||['study','개념도'];
  const modes=v.surface?[['overview','장비 전체'],['focus','부위 확대'],['detail','연마면 학습']]:
    [lesson,['focus','부위 확대'],['overview','장비 전체']];
  for(const [mode,text]of modes){
    const b=element('button','',text);b.type='button';b.dataset.view=mode;b.addEventListener('click',()=>setView(v,mode));views.append(b);v.viewButtons.push(b);
  }
  if(v.surface)panel.append(element('p','mini3d-control-note','웨이퍼는 앞면이 아래로 향해요. 학습 화면에서는 그 면만 확대합니다.'));
  else installStudy(v,panel);
  side.prepend(panel);
}
function setView(v,mode){
  v.releasePointer?.();v.mode=mode;
  const p=poses[mode==='overview'?'overview':mode==='detail'?v.kind+'Detail':v.kind];v.pose=p;
  // Normal to the front face, with +Z toward the top of the drawing.
  if(v.surface && mode==='detail')v.camera.up.set(0,0,1);
  else v.camera.up.set(0,1,0);
  v.camera.position.set(...p.eye);v.camera.lookAt(...p.at);v.width=0;
  for(const b of v.viewButtons)b.setAttribute('aria-pressed',String(b.dataset.view===mode));
  const detail=mode==='detail';v.viewport.dataset.view=mode;
  if(!v.surface)v.dialog.dataset.view=mode;
  v.badge.textContent=detail?'LEARNING VIEW · 학습 확대':'WORKBENCH · 원본 장비';
  v.caption.textContent=v.surface?'웨이퍼 앞면은 패드를 향해요. 연마면 학습에서 조작하세요.':
    v.kind==='condition'?'패드 구간에서 조작하세요':mode==='overview'?'연마기 전체 구조':labels[v.kind];
  v.viewport.style.cursor=detail?'grab':['landing','pressure'].includes(v.kind)?'pointer':'default';
}
function bindInput(v){
  if(!['condition','surface'].includes(v.kind))return;
  let pointer=null;const canvas=renderer.domElement,abort=new AbortController(),opts={signal:abort.signal};v.abort=abort;
  function inputPoint(e,starting=false) {
    const b=canvas.getBoundingClientRect();
    if(v.surface){
      const p=surfacePoint(b,e.clientX,e.clientY);
      return starting&&Math.hypot(p.x,p.y)>1 ? null : p;
    }
    mouse.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);
    ray.setFromCamera(mouse,v.camera);
    if(starting&&!ray.intersectObject(v.hit,true).length)return null;
    const p=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-v.planeY),new T.Vector3());
    return p && clamp((Math.hypot(p.x,p.z)/3.2*84-21)/55);
  }
  function release(){if(pointer!==null){v.record.input?.('release');const id=pointer;pointer=null;if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}v.viewport.dataset.dragging='false';}
  v.releasePointer=release;
  canvas.addEventListener('pointerdown',e=>{
    e.stopPropagation();
    if(v.mode!=='detail'||!e.isPrimary||e.button!==0||pointer!==null)return;
    const p=inputPoint(e,true);
    if(p===null)return;
    e.preventDefault();
    (v.surface?v.host:v.dialog.querySelector('#pm-stage')).focus({preventScroll:true});
    pointer=e.pointerId;canvas.setPointerCapture(pointer);v.viewport.dataset.dragging='true';
    v.record.input?.('begin',p);
  },opts);
  canvas.addEventListener('pointermove',e=>{
    if(v.mode!=='detail')return;
    if(v.surface&&pointer===null&&e.pointerType==='mouse'&&!e.buttons){
      v.record.input?.('hover',inputPoint(e));
    }else if(pointer===e.pointerId){
      const p=inputPoint(e);
      if(p!==null){e.preventDefault();v.record.input?.('move',p);}
    }
  },opts);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(e.pointerId===pointer)release();},opts);
  window.addEventListener('blur',release,opts);document.addEventListener('visibilitychange',()=>{if(document.hidden)release();},opts);
}
function disposeScene(scene){
  const geo=new Set(),mats=new Set(),textures=new Set();scene.traverse(o=>{if(o.geometry)geo.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){mats.add(m);for(const prop of ['map','bumpMap','roughnessMap'])if(m[prop])textures.add(m[prop]);}});for(const g of geo)g.dispose();for(const m of mats)m.dispose();for(const t of textures)t.dispose();
}
function disposeView(){
  if(!current)return;const v=current;current=null;v.releasePointer?.();v.abort?.abort();v.host.classList.remove('mini3d-enabled');v.viewport.remove();v.controls?.remove();v.meter?.remove();v.holdRow?.remove();delete v.dialog.dataset.view;disposeScene(v.scene);disposeScene(v.detail);
}
function mount(record){
  const host=record.dialog.querySelector(record.kind==='landing'?'#hl-trigger':record.kind==='pressure'?'#polish-control-machine':record.kind==='surface'?'#wp-field':'.mini-scene-well');if(!host)return null;
  if(!renderer){
    renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=1;
    const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);environment=pmrem.fromScene(room,.04).texture;room.dispose();pmrem.dispose();
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();disposeView();renderer.dispose();renderer=null;environment?.dispose();environment=null;});
  }
  const v={kind:record.kind,dialog:record.dialog,record,host,scene:makeScene(),detail:makeScene(),camera:new T.OrthographicCamera(-5,5,4,-4,.01,100),width:0,height:0};cloneEquipment(v);
  if(v.kind==='condition')makeConditionDetail(v);
  const viewport=element('div','mini3d-viewport');v.viewport=viewport;viewport.dataset.model=modelURL;viewport.append(renderer.domElement);v.caption=element('span','mini3d-caption');v.badge=element('span','mini3d-label');viewport.append(v.caption,v.badge);host.classList.add('mini3d-enabled');
  if(v.kind==='surface')v.surface=createSurface(v.detail,viewport,record.state);
  if(['slurry','rotation','condition'].includes(v.kind))host.prepend(viewport);else host.append(viewport);
  if(['landing','pressure'].includes(v.kind))viewport.style.pointerEvents='none';
  installControls(v);bindInput(v);setView(v,['surface','condition'].includes(v.kind)?'detail':'study');return v;
}
function tick(){
  frame=0;const dialog=[...document.querySelectorAll('dialog[open][data-preview-skin]')].at(-1),record=dialog&&records.get(dialog);
  if(!record){disposeView();return;}
  if(assetError){disposeView();return;}if(!asset){frame=requestAnimationFrame(tick);return;}
  try{
    if(!current||current.dialog!==dialog||current.kind!==record.kind){disposeView();current=mount(record);}if(!current){frame=requestAnimationFrame(tick);return;}
    const v=current;v.record=record;const b=(v.surface?.map||v.viewport).getBoundingClientRect(),w=Math.round(b.width),h=Math.round(b.height);
    if(!v.surface)drawStudy(v,record.state);
    if(v.mode!=='study'&&w>0&&h>0){
      if(v.width!==w||v.height!==h){v.width=w;v.height=h;renderer.setSize(w,h,false);const a=w/h,half=Math.max(v.pose.span/2,v.pose.width/a/2);v.camera.left=-half*a;v.camera.right=half*a;v.camera.top=half;v.camera.bottom=-half;v.camera.updateProjectionMatrix();}
      if(v.mode!=='detail')poseEquipment(v,record.state);
      if(v.mode==='detail')updateDetail(v,record.state);
      renderer.render(v.mode==='detail'?v.detail:v.scene,v.camera);
    }
  }catch(e){console.error('Workbench preview returned to original controls',e);disposeView();return;}
  if(!document.hidden)frame=requestAnimationFrame(tick);
}
function wake(){if(pending?.open&&!loading)loadAsset();if(!frame&&!document.hidden&&pending?.open)frame=requestAnimationFrame(tick);}
window.CMPMini3D={focus(dialog){if(current?.dialog===dialog&&['surface','condition'].includes(current.kind))setView(current,'detail');},sync(kind,dialog,state,input){if(!dialog)return;records.set(dialog,{kind,dialog,state,input});pending=dialog;wake();}};
document.addEventListener('visibilitychange',wake);
