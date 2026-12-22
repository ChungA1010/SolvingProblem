import * as THREE from 'three';

// The room owns these maps. Each scene unit spans 100 drawing units.
const ink='#47352b', gold='#e9a652', sage='#536349', ivory='#fff0cf';
function stroke(c, color, width) {
  if (!width) return;
  c.strokeStyle=color;
  c.lineWidth=width;
  c.stroke();
}
function panel(c,x,y,w,h,r,color,line=0,edge=ink) {
  c.beginPath(); c.roundRect(x,y,w,h,r);
  c.fillStyle=color; c.fill();
  stroke(c,edge,line);
}
function dot(c,x,y,r,color,line=0) {
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2);
  c.fillStyle=color; c.fill();
  stroke(c,ink,line);
}
function daylight(c,w,h) {
  // Light from the shopfront falls across the closed polishing room.
  c.save(); c.transform(1,0,-1.28,1,w*.46,0);
  c.fillStyle='#fff1ba44';
  c.fillRect(0,0,w*.27,h);
  c.fillRect(w*.32,0,w*.06,h);
  c.restore();
}
function wall(c,w,h,dusk=false) {
  const rail=655;
  const light=c.createLinearGradient(0,0,0,rail);
  light.addColorStop(0,dusk?'#bf775f':'#cc9b70'); light.addColorStop(.12,dusk?'#efac91':'#f4d9bb');
  light.addColorStop(.63,dusk?'#ffcfb4':'#ffefda'); light.addColorStop(1,dusk?'#e9ad86':'#eed1b5');
  c.fillStyle=light; c.fillRect(0,0,w,h);
  // The same offset four petals as the paper either side of the counter sign.
  c.fillStyle=dusk?'#94644580':'#89905e8a';
  for(let j=0;j<10;j++) for(let x=j%2?18:90;x<w;x+=144) {
    const y=57+j*63;
    for(const [dx,dy] of [[0,9],[0,-9],[9,0],[-9,0]]) {
      c.beginPath(); c.ellipse(x+dx,y+dy,dx?5.5:4,dy?5.5:4,0,0,Math.PI*2); c.fill();
    }
  }
  daylight(c,w,h);
  const boards=c.createLinearGradient(0,rail,0,h);
  boards.addColorStop(0,dusk?'#34433b':'#53583d');
  boards.addColorStop(.14,dusk?'#657765':'#888d65');
  boards.addColorStop(1,dusk?'#435446':'#626848');
  c.fillStyle=boards; c.fillRect(0,rail,w,h-rail);
  for(let x=0;x<w;x+=w/29) {
    c.fillStyle='#3f412d'; c.fillRect(x,rail,4,h-rail);
    c.fillStyle='#fef4ac40'; c.fillRect(x+5,rail,4,h-rail);
  }
  for (const y of [12,rail,h-19]) {
    panel(c,-5,y-12,w+10,36,0,'#44342a54');
    panel(c,-5,y-14,w+10,23,0,'#be7540',6);
    panel(c,-5,y-11,w+10,6,0,'#eeb579');
  }
  const corner=c.createLinearGradient(0,0,w,0);
  for(const [stop,alpha] of [[0,.28],[.06,0],[.94,0],[1,.28]])
    corner.addColorStop(stop,'rgba(89,51,28,'+alpha+')');
  c.fillStyle=corner;c.fillRect(0,0,w,h);
}

function glow(c,w,h) {
  const beam=c.createLinearGradient(0,0,0,h);
  beam.addColorStop(0,'#fff29b8a');beam.addColorStop(1,'#fff6c000');
  c.fillStyle=beam;
  c.beginPath();c.moveTo(w*.23,0);c.lineTo(w*.77,0);
  c.lineTo(w,h);c.lineTo(0,h);c.fill();
}

function vent(c,w,h) {
  panel(c,4,4,w-8,h-8,17,'#b79468',8);
  panel(c,8,8,w-16,h-24,12,'#f3dfb7',4);
  panel(c,24,31,w-48,84,9,'#ac936b',4);
  for(let i=0;i<5;i++){
    panel(c,30,38+i*15,w-60,10,4,'#615542');
    panel(c,30,35+i*15,w-60,4,2,ivory);
  }
  panel(c,w-48,144,21,41,7,sage,4);
  panel(c,w-44,150,13,21,5,gold);
  for(const x of [21,w-21]) for(const y of [20,h-32]) dot(c,x,y,3,ink);
}

function pinboard(c,w,h,full) {
  panel(c,4,4,w-8,h-8,16,'#bd7d41',8);
  panel(c,12,11,w-24,h-24,10,'#f1b871',3);
  panel(c,20,19,w-40,h-38,7,'#c99158',4);
  panel(c,23,21,w-46,8,2,'#7e462636');
  function paper(x,y,angle,seal,diagram) {
    c.save();c.translate(x,y);c.rotate(angle);
    panel(c,-33,-49,81,116,3,'#79482388');
    panel(c,-40,-55,80,114,2,ivory,3.5);
    if(diagram) {
      dot(c,0,-7,27,'#c8d4b8',4);
      for(const t of [-10,10]) {
        panel(c,-24,t-8,48,3,1,sage);
        panel(c,t,-32,3,49,1,sage);
      }
      panel(c,-25,35,50,4,2,sage);
    }else{
      for(let i=0;i<4;i++)panel(c,-26,-28+i*17,i===3?31:51,4,2,'#887656');
      panel(c,13,32,16,9,3,seal);
    }
    dot(c,1,-45,10,'#6e43184f');
    dot(c,0,-51,10,seal,3);dot(c,-3,-54,3,ivory);
    c.restore();
  }
  paper(76,93,-.1,'#c3663e',true);
  paper(full?218:184,99,.09,sage,false);
  if(full)paper(143,117,.03,'#cf8a2c',false);
}

function drawer(c,w,h) {
  panel(c,0,0,w,h,0,'#9b562d');
  panel(c,3,3,w-6,h-6,13,'#eda861',5);
  const oak=c.createLinearGradient(0,0,0,h);
  oak.addColorStop(0,'#d3894b'); oak.addColorStop(.64,'#c67e43'); oak.addColorStop(1,'#b36b39');
  panel(c,10,10,w-20,h-20,9,oak,3.5);
  panel(c,15,14,w-30,4,2,'#ffe8a66b');
  c.translate(w/2,h*.57);
  c.fillStyle='#613b214f'; c.beginPath(); c.ellipse(-3,5,49,15,0,0,Math.PI*2); c.fill();
  c.beginPath();c.moveTo(-46,0);c.bezierCurveTo(-46,-43,46,-43,46,0);
  c.quadraticCurveTo(49,4,41,4);c.lineTo(-41,4);c.quadraticCurveTo(-48,4,-46,0);
  c.fillStyle='#d78b38';c.fill();stroke(c,ink,5);
  c.beginPath();c.moveTo(-35,-2);c.bezierCurveTo(-35,-38,35,-38,35,-2);
  c.fillStyle='#f8ba60';c.fill();stroke(c,ink,3);
  panel(c,-37,-1,74,5,2,'#51301f');
  c.beginPath();c.moveTo(-23,-15);c.quadraticCurveTo(-16,-22,-7,-22);stroke(c,'#fff1b0',5);
  for(const x of [-40,40])dot(c,x,-4,2.5,ink);
}

function caseFront(c,w,h) {
  panel(c,3,3,w-6,h-6,10,'#819164',6);
  panel(c,3,3,w-6,25,6,'#afba87',6);
  panel(c,38,41,64,37,4,ivory,4);
  panel(c,49,51,43,5,2,sage);panel(c,49,63,27,4,2,sage);
  for(const x of [16,106])panel(c,x,18,17,24,3,gold,4);
}

function floor(c,w,h) {
  c.fillStyle='#ac8d67'; c.fillRect(0,0,w,h);
  for(let i=0;i<10;i++) for(let j=0;j<9;j++) {
    panel(c,i*w/10+2,j*h/9+2,w/10-4,h/9-4,5,(i+j)%2?'#e1c69e':'#ecd6b4');
  }
  daylight(c,w,h);
  // Soft contact under the cabinet, clear of the discard bin's mouth.
  for(let i=1;i<=9;i++) panel(c,210-i*12,10,1900+14*i,1330+i*10,i*11,'#64351a0c');
}

// Share a map between identical panels and vary the tint only at shift changes.
// The side walls fold away with the original camera cutaway.
export function createWorkshopPrints() {
  const maps=new Set(), colours=new Map();
  function print(width,height,draw,density=1) {
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(width*density);canvas.height=Math.ceil(height*density);
    const ctx=canvas.getContext('2d');
    ctx.scale(canvas.width/width,canvas.height/height);
    ctx.lineJoin='round';ctx.lineCap='round';
    draw(ctx,width,height);
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    maps.add(map);
    return map;
  }
  function paint(map,tint=0xffffff) {
    const material=new THREE.MeshBasicMaterial({map,toneMapped:false,alphaTest:.5});
    colours.set(material,new THREE.Color(tint));
    return material;
  }
  const wallpaper=print(2320,1015,wall,.8);
  const shade=new THREE.MeshBasicMaterial({color:0x6f4025,opacity:.23,transparent:true,depthWrite:false});
  const beam=new THREE.MeshBasicMaterial({
    map:print(400,180,glow),transparent:true,depthWrite:false,toneMapped:false
  });
  const materials={
    shade,beam,
    back:paint(wallpaper),left:paint(wallpaper,0xeadccf),right:paint(wallpaper,0xfdf1e6),
    floor:paint(print(2320,2044,floor,.38)),
    vent:paint(print(210,225,vent)),drawer:paint(print(338,145,drawer,1.5)),
    board:paint(print(286,205,pinboard,1.5)),
    files:paint(print(286,205,(c,w,h)=>pinboard(c,w,h,true),1.5)),
    case:paint(print(140,110,caseFront,1.5))
  };
  const tint=new THREE.Color();
  let dusk=false;
  function shift(period) {
    if(dusk!==(period==='evening')) {
      dusk=!dusk;
      wall(wallpaper.image.getContext('2d'),2320,1015,dusk);
      wallpaper.needsUpdate=true;
    }
    beam.opacity=dusk?.85:.38;
    tint.setHex(dusk?0xffdfca:period==='noon'?0xfaffff:0xfffdf9);
    for(const [material,colour] of colours) {
      material.color.copy(colour);
      if(material.map!==wallpaper)material.color.multiply(tint);
    }
  }
  function dispose() {
    for(const map of maps)map.dispose();
    for(const mat of colours.keys())mat.dispose();
    shade.dispose();beam.dispose();
    maps.clear();colours.clear();
  }
  return {materials,shift,dispose};
}

export function printFace(group,material,w,h,x,y,z) {
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
  panel.position.set(x,y,z);
  group.add(panel);
  return panel;
}
