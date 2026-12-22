import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { printFace } from './workshop-prints.mjs';

// Surfaces share coordinates with the bench, wall-mounted purchases and installation preview.
export function createPolishingRoomShell({ prints, trim, metal, edge }) {
  const root = new THREE.Group();
  // Enclose the widest preset (camera z=25), including its zoomed-out view.
  const floor = -3.05, roof = 7.1, halfWidth = 11.6, rear = -8.44, front = 26;
  const depth = front - rear, midZ = (front + rear) / 2;
  // Continue the original 20.44-unit prints towards the viewer without
  // stretching the tiles, wallpaper or the shadow under the bench.
  const repeats = depth / 20.44;
  prints.floor.map.wrapT = THREE.MirroredRepeatWrapping;
  prints.floor.map.repeat.y = repeats;
  prints.floor.map.offset.y = 1 - repeats;
  const joint = new THREE.MeshStandardMaterial({ color: 0x534334, roughness: .85 });
  const aluminium = new THREE.MeshStandardMaterial({ color: 0xc59358, metalness: .1, roughness: .66 });
  const tile = new THREE.MeshBasicMaterial({ color: 0xc8ae8c, toneMapped: false });
  const diffuser = new THREE.MeshBasicMaterial({ color: 0xfff1bc, toneMapped: false });

  function assembly(name, build) {
    const group = new THREE.Group();
    group.name = name;
    const batches = new Map();
    build((material, width, height, depth, x, y, z) => {
      if (!batches.has(material)) batches.set(material, []);
      batches.get(material).push(new THREE.BoxGeometry(width, height, depth).translate(x, y, z));
    });
    for (const [material, shapes] of batches) {
      const mesh = new THREE.Mesh(mergeGeometries(shapes), material);
      mesh.receiveShadow = true;
      group.add(mesh);
      shapes.forEach(shape => shape.dispose());
    }
    root.add(group);
    return group;
  }

  function wall(name, width, surface) {
    const group=assembly(name, box => {
      // Physical cap rails line up with the printed woodwork at both corners.
      box(edge, width, .22, .15, 0, .55, .092);
      box(trim, width, .13, .17, 0, .56, .104);
      box(edge, width, .24, .16, 0, roof - .12, .08);
      box(trim, width, .12, .17, 0, roof - .09, .106);
      box(edge, width, .22, .11, 0, floor + .11, .072);
    });
    const panel = printFace(group,surface,width,roof-floor,0,(roof+floor)/2,.0725);
    if (surface !== prints.back) {
      // Side walls share the back wall's map, but their rear corners have opposite UVs.
      surface.map.wrapS = THREE.MirroredRepeatWrapping;
      const uv = panel.geometry.attributes.uv;
      const rearU = surface === prints.left ? 1 : 0;
      for (let i = 0; i < uv.count; i++) uv.setX(i, rearU + (uv.getX(i) - rearU) * repeats);
    }
    return group;
  }

  const back = wall('Process room · back wall', halfWidth * 2, prints.back);
  back.position.z = rear;
  // Shallow utility hatch, clear of the wall-mounted equipment and decor.
  const vent = assembly('Service vent', box=>{
    box(edge,1.99,2.14,.12,-5.85,2.55,-8.30);
  });
  printFace(vent,prints.shade,2.05,2.20,-5.97,2.42,-8.35);
  printFace(vent,prints.vent,2.1,2.25,-5.85,2.55,-8.23);
  const left = wall('Process room · left return', depth, prints.left);
  left.rotation.y = Math.PI / 2;
  left.position.set(-halfWidth, 0, midZ);
  const right = wall('Process room · right return', depth, prints.right);
  right.rotation.y = -Math.PI / 2;
  right.position.set(halfWidth, 0, midZ);
  printFace(root,prints.floor,halfWidth*2,depth,0,floor,midZ).rotation.x=-Math.PI/2;

  // The task light is a backdrop fixture only. Keep the cell's original light rig.
  const fixture=assembly('Workshop · wall light', box => {
    for(const x of [-2.55,2.55]) box(edge,.16,.52,.56,x,5.95,-8.1);
    box(edge,7.2,.51,.44,0,5.63,-7.99);
    box(metal,7.08,.38,.46,0,5.64,-7.94);
    box(joint,6.81,.24,.33,0,5.37,-7.84);
    box(diffuser,6.70,.16,.35,0,5.37,-7.84);
    for(const x of [-3.21,3.21])box(trim,.15,.38,.48,x,5.64,-7.93);
  });
  printFace(fixture,prints.beam,12.5,5.3,0,2.66,-8.34);

  const ceiling = assembly('Process room · closed ceiling', box => {
    box(tile, halfWidth * 2, .13, depth, 0, roof + .065, midZ);
    for(const x of [-8.3,-3.3,3.3,8.3]){
      box(joint,.31,.22,depth,x,roof-.10,midZ);
      box(aluminium,.22,.05,depth,x,roof-.21,midZ);
    }
    for(const x of [-5.8,5.8])for(const z of [-4,4.5]) {
      box(joint,1.69,.15,3.22,x,roof-.08,z);
      box(diffuser,1.48,.04,3.01,x,roof-.16,z);
    }
  });
  // Lift the ceiling for elevated presets.
  function updateCamera(camera) {
    ceiling.visible = camera.position.y < roof - .15;
    left.visible = camera.position.x > -halfWidth + .12;
    right.visible = camera.position.x < halfWidth - .12;
  }
  return { root, updateCamera };
}
