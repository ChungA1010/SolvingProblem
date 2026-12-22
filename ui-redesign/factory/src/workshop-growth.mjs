import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Scenery only. Keep these meshes out of the cell's picking, moving roles and wafer targets.
// Batch the static details of a milestone together, even when they have different colours.
function scenery(name, build) {
  const parts = [];
  function add(geometry, tint, x, y, z) {
    geometry.translate(x, y, z);
    const color = new THREE.Color(tint);
    const data = new Float32Array(geometry.getAttribute('position').count * 3);
    for(let i=0;i<data.length;i+=3)color.toArray(data,i);
    geometry.setAttribute('color',new THREE.BufferAttribute(data,3));
    parts.push(geometry);
  }
  function box(tint,x,y,z,w,h,d,tilt=0) {
    add(new THREE.BoxGeometry(w,h,d).rotateY(tilt),tint,x,y,z);
  }
  function disc(tint,x,y,z,radius) {
    add(new THREE.CylinderGeometry(radius,radius,.018,32).rotateX(Math.PI/2),tint,x,y,z);
  }
  build(box,disc);
  const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.14}));
  for(const p of parts)p.dispose();
  mesh.name=name;
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}

const ink=0x193d43, teal=0x24746c, brass=0xd49a4a, paper=0xfff3d4, light=0xdde8e7, steel=0x788e90;
function starter(box) {
  // Scuffed worktop and a patched edge on the side clear of the wafer path.
  for(const [x,z,len] of [[-4.6,3.97,.63],[-4.2,4.07,.18],[-3.3,3.89,.38],[-1.72,4.26,.65],[-1.95,4.19,.36],[1.76,4.03,.26]]){
    box(0x9a7652,x,-.911,z,len,.012,.022,.28);
  }
  for(const x of [-5.1,-4.7,1.15]){
    box(0xe4c48e,x,-.908,4.4,.26,.02,.61);
    box(0xd1b179,x,-.951,4.706,.26,.093,.016);
    box(0xd1b179,x,-1.08,4.77,.26,.21,.018);
  }
}

function metrology(box,disc) {
  // A passive instrument face mounted on the existing measuring bridge.
  // Its reticle contains no result or readout that could bypass paid measurement.
  for(const x of [4.02,5.18])box(ink,x,1.61,-2.61,.14,.22,.35);
  box(steel,4.6,2.12,-2.64,2.12,1.06,.35);
  box(light,4.6,2.14,-2.55,2.06,1.04,.35);
  box(ink,4.6,2.14,-2.36,1.91,.89,.08);
  for(const [r,tint,z] of [[.36,0x82e1cf,-2.30],[.324,0x155159,-2.28],[.195,teal,-2.26]]){
    disc(tint,4.36,2.14,z,r);
  }
  box(0xb5e7c5,4.36,2.14,-2.24,.82,.022,.018);
  box(0xb5e7c5,4.36,2.14,-2.24,.022,.80,.018);
  for(let i=0;i<3;i++)box(i===2?brass:steel,5.18,2.37-i*.2,-2.30,.34,.07,.04);
  // Rear sample files sit on the existing service shelf.
  for(let i=0;i<5;i++){
    const x=3.17+.32*i;
    box([ink,teal,brass,teal,ink][i],x,2.03,-7.35,.3,1.08,.73);
    box(paper,x,2.23,-6.975,.19,.33,.025);
    disc(steel,x,1.7,-6.97,.05);
  }
}

function refit(box,disc) {
  // Split fascia keeps the real front controls visible. No contact surface is replaced.
  for(const side of [-1,1]){
    const x=side*2.11;
    box(ink,x,-.31,3.19,1.92,.29,.06);
    box(teal,x,-.28,3.23,1.84,.19,.04);
    for(let i=0;i<6;i++)box(ink,x+side*(.06+.11*i),-.28,3.26,.054,.145,.024);
    disc(brass,x-side*.76,-.28,3.265,.054);
    box(steel,side*3.22,-.34,.25,.12,.18,5.34);
  }
  box(ink,-.52,-.754,3.54,6.15,.15,.095);
  box(brass,-.52,-.734,3.60,5.93,.036,.03);
  // Replace the chipped workbench lip with a fitted metal rail.
  box(ink,0,-1.05,4.786,19,.18,.06);
  box(steel,0,-.998,4.828,18.95,.034,.035);
  for(const x of [-8.25,-5.25,-1.75,1.75,5.25,8.25]){
    box(ink,x,-1.63,4.65,1.14,.20,.08);
    box(steel,x,-1.59,4.72,1.04,.09,.09);
  }
}

function lab(box) {
  // Tall glazed storage and under-cabinet lighting flank the original wall vent.
  for(const x of [-9.42,-.09,9.46]){
    box(ink,x,2.91,-7.94,3.22,3.64,.8);
    for(const side of [-1,1]){
      const m=x+side*.78;
      box(light,m,2.95,-7.50,1.52,3.42,.16);
      box(0x35606c,m,3.08,-7.40,1.30,2.77,.06);
      for(const y of [2.45,3.4])box(0x94c5c8,m,y,-7.36,1.29,.045,.025);
      for(let i=0;i<3;i++){
        const a=m-.38+.38*i;
        box(0x80a6a8,a,2.75,-7.35,.29,.53,.045);
        box(0xbcd2d0,a,3.62,-7.35,.31,.36,.045);
      }
      box(ink,m-side*.32,1.49,-7.38,.51,.08,.07);
    }
    box(0xb9ffea,x,1.17,-7.46,3.02,.095,.15);
  }
  // A continuous lab splashback, with separate drawers below the counter.
  box(ink,0,.52,-8.13,18.98,.33,.27);
  box(0xc2faf3,0,.53,-7.97,18.9,.076,.07);
  for(const x of [-5.25,-1.75,1.75,5.25]){
    box(light,x,-2.20,4.622,3.41,1.51,.03);
    for(const y of [-1.87,-2.43])box(steel,x,y,4.645,3.4,.022,.02);
    box(teal,x,-2.89,4.65,3.4,.10,.025);
  }
}

// Each group is built once on first use. No new lights, textures, animation loops or listeners.
export function createWorkshopGrowth() {
  const root=new THREE.Group(), layers=new Map(), finishes=new Map();
  const milestones=[
    ['Starter',starter,day=>day===1],
    ['Measurement',metrology,day=>day>=3],
    ['Refit',refit,day=>day>=5],
    ['Laboratory',lab,day=>day>=7]
  ];
  let current=0;
  function paint(){
    for(const [material,original] of finishes){
      if(current<5)material.color.copy(original);
      else if(material.name==='Housing_Powdercoat')material.color.setHex(current===7?0xc7e1eb:0xe8eadd);
      else material.color.setHex(current===7?0x008288:0x12624d);
    }
  }
  function bindMachine(asset){
    asset.traverse(node=>{
      if(!node.isMesh)return;
      for(const material of [].concat(node.material)){
        if(['Housing_Powdercoat','Anodized_Blue'].includes(material.name)&&!finishes.has(material))
          finishes.set(material,material.color.clone());
      }
    });
    paint();
  }
  function update(stage){
    if(stage===current)return;
    current=stage;
    for(const [name,build,active] of milestones){
      const visible=active(stage);
      if(visible&&!layers.has(name)){
        const mesh=scenery(name,build);
        layers.set(name,mesh);
        root.add(mesh);
      }
      if(layers.has(name))layers.get(name).visible=visible;
    }
    paint();
  }
  return {root,update,bindMachine};
}
