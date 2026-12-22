import * as THREE from 'three';

// Same lighting rig for the live bench and the installation cutaway.
export function lightBench(scene,renderer,key){
  renderer.toneMapping=THREE.NeutralToneMapping;
  key.shadow.normalBias=.012;
  key.shadow.bias=-.00009;
  key.shadow.radius=2;
  Object.assign(key.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.5,far:40});
  key.shadow.camera.updateProjectionMatrix();
  const sky=new THREE.HemisphereLight(0xfff7e4,0x71837c,1.05);
  const softbox=new THREE.DirectionalLight(0xd7eeff,.63);
  softbox.position.set(5,4,-6);
  scene.add(sky,softbox);
  // Per-order presets reuse the original three lights and shadow map.
  const shifts={
    morning:{sun:0xffe4b9,position:[-8.4,9,5.2],power:2.38,sky:0xfff6e2,fill:1.06,rim:0xd7eeff,environment:.37},
    noon:{sun:0xfffaf1,position:[-2.2,13,3.2],power:2.06,sky:0xdbedff,fill:1.20,rim:0xe1f4ff,environment:.41},
    evening:{sun:0xffb374,position:[8.5,7,4.8],power:1.86,sky:0xbac9f5,fill:.87,rim:0xbbceff,environment:.26}
  };
  function illuminate(period){
    const light=shifts[period]||shifts.morning;
    renderer.toneMappingExposure=.91;
    scene.environmentIntensity=light.environment;
    key.position.set(...light.position);
    key.color.setHex(light.sun);key.intensity=light.power;
    sky.color.setHex(light.sky);sky.intensity=light.fill;
    softbox.color.setHex(light.rim);
  }
  illuminate('morning');
  return illuminate;
}

// Keep the physical specular and shadow terms. Compress only diffuse light into
// soft-edged bands, then ink grazing edges. No extra framebuffers or draw passes.
const shade = `
  vec3 shopView = normalize(vViewPosition);
  float shopFacing = clamp(dot(normal,shopView),0.0,1.0);
  // Three places the shadow-casting key first. Its direction is already in view space.
  vec3 shopKey = directionalLights[0].direction;
  float shopLight = max(dot(shopKey,normal),0.);
  float shopStep = .06 + .29*smoothstep(.10,.18,shopLight)
                       + .26*smoothstep(.42,.51,shopLight)
                       + .31*smoothstep(.72,.80,shopLight);
  outgoingLight *= 1.+.52*(shopStep-shopLight);
  outgoingLight *= mix(vec3(.78,.86,.91),vec3(1.),smoothstep(.0,.4,shopLight));
  float shopRim = 1.-smoothstep(.025, .12+min(.10,fwidth(shopFacing)),shopFacing);
  outgoingLight = mix(outgoingLight,vec3(.017,.027,.023),shopRim*.76);
`;

// Highlight bands move with the viewing angle, including on the rounded aluminium lip.
const metal = `
  vec3 shopRay = reflect(-shopView,normal);
  float stripe = shopRay.x*.84+shopRay.y*.24;
  float glint = smoothstep(-.82,-.75,stripe)-smoothstep(-.69,-.63,stripe)
              + smoothstep(.32,.37,stripe)-smoothstep(.45,.53,stripe);
  outgoingLight = outgoingLight*(.80+.14*shopRay.y) + (.09+.25*glint)*vec3(.87,.98,1.)*(1.-shopRim);
`;

// A plain optical back, identical for every loose disc regardless of its result.
const silicon = `
  float sweep = dot(shopPoint.xz,vec2(.76,.45))+.27*shopView.x;
  float shine = smoothstep(-.84,-.42,sweep)-smoothstep(-.32,-.27,sweep)
              + .38*(smoothstep(.48,.51,sweep)-smoothstep(.55,.65,sweep));
  vec3 tint = mix(vec3(.026,.059,.12),vec3(.045,.24,.35),smoothstep(-1.2,.18,sweep));
  tint = mix(tint,vec3(.22,.11,.30),smoothstep(.10,1.1,sweep));
  tint += .24*exp(-15.*abs(sweep+.32))*vec3(1.,.66,.29);
  tint += shine*vec3(.34,.38,.39);
  tint *= .72+.28*smoothstep(-1.,.64,shopPoint.z);
  outgoingLight = (tint+.28*outgoingLight)*(1.-shopRim*.8);
  outgoingLight *= 1.-.68*smoothstep(1.11,1.145,length(shopPoint.xz));
`;

const pad = `
  float shopRadius = length(shopPoint.xz);
  float shopDist = abs(fract((shopRadius-.007)/.159)-.5)*.159;
  float width = clamp(.6*fwidth(shopRadius),.005,.035);
  float groove = smoothstep(.073-width,.073+width,shopDist);
  outgoingLight *= 1.-.22*groove*(1.-smoothstep(.035,.085,fwidth(shopRadius)));
  outgoingLight *= 1.-.18*smoothstep(3.05,3.20,shopRadius);
`;

// Fine linework on the square-cut edges, independent of camera distance.
const outline = `
  vec2 border = min(shopUv,1.-shopUv)/clamp(fwidth(shopUv),vec2(.00001),vec2(.057));
  float contour = 1.-smoothstep(.30,1.25,min(border.x,border.y));
  outgoingLight = mix(outgoingLight,vec3(.018,.026,.021),contour*.44);
`;

const worktop = `
  float grainPhase=shopPoint.z*26.+sin(shopPoint.x*1.3+shopPoint.z*4.)*.6+
      sin(shopPoint.x*.52+shopPoint.z*6.)*1.6;
  float streak=sin(grainPhase)+.5*sin(grainPhase*2.7)+.32*sin(grainPhase*4.);
  float grain=.042*streak+.048*smoothstep(1.,1.8,streak);
  outgoingLight *= 1.-grain*woodGrain*(1.-smoothstep(.5,1.8,fwidth(grainPhase)));
  outgoingLight *= .85+.15*smoothstep(0.,2.1,6.5+shopPoint.z);
  // Broad slanted bands on the oak match the light across the counter.
  float shaft = shopPoint.x + .94*shopPoint.z;
  float band = smoothstep(-3.45,-3.36,shaft)-smoothstep(-.4,-.31,shaft)
             + smoothstep(1.4,1.46,shaft)-smoothstep(2.05,2.11,shaft)
             + smoothstep(7.9,7.98,shaft)-smoothstep(10.7,10.78,shaft);
  outgoingLight *= vec3(1.,.94,.91)+band*vec3(.16,.21,.22);
  outgoingLight *= 1.-.20*smoothstep(6.44,6.5,shopPoint.z);
`;

const finishes={
  Brushed_Steel:[0x789191,.61,.35],
  Machined_Aluminum:[0xb5c4bd,.54,.30],
  Chrome_Shaft:[0xd5e3da,.8,.21],
  Rubber_Seals:[0x222c2d,.02,.86],
  Graphite_Housing:[0x263939,.22,.48],
  Housing_Powdercoat:[0xf5e4c1,.09,.48],
  Pad_Polyurethane:[0x8fa5a2,.03,.84],
  Silicon_Back:[0x466b7c,.75,.21],
  PEEK_Retainer:[0xd3ab68,.14,.51],
  Anodized_Blue:[0x277162,.37,.35]
};

// New day scenery and the GLB can arrive in either order. Wrap shared materials only once.
const seen=new WeakSet();
export function finishBench(...roots){
  for(const root of roots)root.traverse(node=>{
    if(!node.isMesh)return;
    for(const mat of [].concat(node.material)){
      if(!mat.isMeshStandardMaterial||seen.has(mat))continue;
      seen.add(mat);
      const spec=finishes[mat.name];
      if(spec){
        mat.color.setHex(spec[0]);
        mat.metalness=spec[1];
        mat.roughness=spec[2];
      }
      const kind=mat.name==='Shop_Wafer'||mat.name==='Silicon_Back'?'silicon':
        mat.name==='Pad_Polyurethane'?'pad':mat.metalness>=.5?'metal':'matte';
      const grain=mat.userData.woodGrain;
      const edged=node.geometry.type==='BoxGeometry'||mat.userData.panelLines;
      const detail=(({metal,silicon,pad})[kind]||'')+(edged?outline:'')+(grain?worktop:'');
      const before=mat.onBeforeCompile, previousKey=mat.customProgramCacheKey();
      mat.onBeforeCompile=function(shader,renderer){
        before.call(this,shader,renderer);
        if(grain)shader.uniforms.woodGrain=grain;
        const varyings='varying vec3 shopPoint;\n'+(edged?'varying vec2 shopUv;\n':'');
        shader.vertexShader=varyings+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nshopPoint = position;'+(edged?'shopUv = uv;':''));
        shader.fragmentShader=varyings+(grain?'uniform float woodGrain;\n':'')+shader.fragmentShader.replace('#include <opaque_fragment>',
          shade+detail+'\n#include <opaque_fragment>');
      };
      mat.customProgramCacheKey=()=>previousKey+'-factory-ink-2-'+kind+(edged?'-edges':'')+(grain?'-wood':'');
      mat.needsUpdate=true;
    }
  });
}

// The room's soft fill would otherwise wash out the contact at the base of the
// machine and at each carrier foot. One analytic decal on the worktop, no texture.
export function benchShadows(){
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 bench;
      void main(){
        vec4 pos=modelMatrix*vec4(position,1.);
        bench=pos.xz;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:`
      varying vec2 bench;
      float foot(vec2 pos,vec2 halfSize,float spread){
        vec2 q=abs(bench-pos)-halfSize+.10;
        float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.10;
        return 1.-smoothstep(-.15,spread,d);
      }
      void main(){
        float contact=foot(vec2(0.,-.12),vec2(3.7,3.61),.52)*.61;
        contact=max(contact,.52*foot(vec2(-4.9,2.1),vec2(1.39,1.39),.23));
        contact=max(contact,.52*foot(vec2(7.55,1.8),vec2(1.39,1.39),.23));
        contact=max(contact,.46*foot(vec2(4.6,-2.2),vec2(1.52,1.55),.22));
        gl_FragColor=vec4(.072,.051,.028,contact);
        #include <colorspace_fragment>
      }`
  });
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(18.99,12.99),mat);
  shadow.rotation.x=-Math.PI/2;
  shadow.position.set(0,-.91,-1.8);
  return shadow;
}
