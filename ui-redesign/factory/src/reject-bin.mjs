import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ink=0x493129, enamel=0xd86c4c, rust=0x9e4935, brass=0xf6b75c;
const paper=0xffebbb, sage=0xabc1a3, lining=0x513b34;

function rounded(w,h,r) {
  const s=new THREE.Shape(), x=w/2, y=h/2;
  s.moveTo(-x+r,-y);
  s.lineTo(x-r,-y); s.quadraticCurveTo(x,-y,x,-y+r);
  s.lineTo(x,y-r); s.quadraticCurveTo(x,y,x-r,y);
  s.lineTo(-x+r,y); s.quadraticCurveTo(-x,y,-x,y-r);
  s.lineTo(-x,-y+r); s.quadraticCurveTo(-x,-y,-x+r,-y);
  return s;
}

// A continuous folded rim, with a clear opening down to the original drop plane.
// Walk the cross section from the foot up the outside, then down the inside.
function shell(seat) {
  const sections=[
    // height, half-width, colour of the strip above this edge
    [0,1.13,ink],[.04,1.17,0x6b4131],[.12,1.18,ink],[.16,1.17,rust],
    [.22,1.18,enamel],[1.13,1.27,rust],[1.23,1.28,ink],
    [1.26,1.34,ink],[1.30,1.37,0x718975],[1.35,1.37,sage],
    [1.46,1.37,0xe6e2bb],[1.49,1.36,ink],[1.52,1.34,sage],
    [1.52,1.24,ink],[1.51,1.20,0x783c2d],[seat,1.20,lining]
  ];
  const positions=[],colors=[],tint=new THREE.Color();
  function ring([height,half]) {
    const points=rounded(2*half,2*half,.21).getPoints(6);
    return points.map(p=>[p.x,height,p.y]);
  }
  let a=ring(sections[0]);
  for(let i=1;i<sections.length;i++) {
    const b=ring(sections[i]);
    tint.setHex(sections[i-1][2]);
    for(let j=1;j<a.length;j++){
      positions.push(...a[j-1],...b[j-1],...a[j],...a[j],...b[j-1],...b[j]);
      for(let n=0;n<6;n++)colors.push(tint.r,tint.g,tint.b);
    }
    a=b;
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return geo;
}

export function createRejectBin(seat) {
  const parts=[shell(seat)];
  function piece(shape,depth,tint,x,y,z,tilt=0,spin=0) {
    const geometry=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:5});
    geometry.deleteAttribute('uv');
    geometry.rotateZ(spin).rotateX(tilt).translate(x,y,z);
    const color=new THREE.Color(tint),data=new Float32Array(geometry.attributes.position.count*3);
    for(let i=0;i<data.length;i+=3)color.toArray(data,i);
    geometry.setAttribute('color',new THREE.BufferAttribute(data,3));
    parts.push(geometry);
  }
  // A shallow, dark well. Its marking stays below both the disc and the guide.
  piece(rounded(2.41,2.41,.21),.05,lining,0,seat-.05,0,-Math.PI/2);
  for(const angle of [-Math.PI/4,Math.PI/4])
    piece(rounded(1.02,.135,.065),.008,paper,0,seat+.003,0,-Math.PI/2,angle);

  // Embossed flutes and a bolted enamel badge follow the slope of the front.
  function face(tint,x,y,w,h,r,lift) {
    piece(rounded(w,h,r),lift,tint,x,y,1.157+y*.099,.099);
  }
  for(const side of [-1,1]) {
    for(const offset of [.76,.96]){
      face(rust,side*offset,.68,.10,.62,.046,.022);
      face(0xee9062,side*offset+.025,.67,.035,.55,.017,.033);
    }
  }
  face(ink,0,.68,1.19,.80,.15,.045);
  face(brass,0,.68,1.12,.73,.12,.059);
  face(paper,0,.69,1.04,.64,.095,.070);
  for(const x of [-.42,.42]){
    face(ink,x,.69,.098,.098,.049,.078);
    face(brass,x,.69,.061,.061,.03,.089);
  }
  face(ink,0,.624,.34,.304,.052,.084);
  for(const x of [-.065,.065])face(paper,x,.63,.038,.205,.018,.094);
  face(ink,0,.847,.448,.072,.036,.084);
  face(ink,0,.901,.176,.078,.03,.084);

  const geometry=mergeGeometries(parts);
  parts.forEach(g=>g.dispose());
  const bin=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82}));
  bin.name='Workshop · wafer discard';
  bin.castShadow=bin.receiveShadow=true;
  const shadow=new THREE.Mesh(new THREE.ShapeGeometry(rounded(2.78,2.66,.36)),
    new THREE.MeshBasicMaterial({color:0x653721,transparent:true,opacity:.24,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.set(-.08,.008,.035);
  bin.add(shadow);
  return bin;
}
