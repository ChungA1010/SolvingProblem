// The cutaway looks up at the polishing face. One wafer radius is one unit
// for the mesh, the orthographic camera, the pad marker and pointer input.
import * as T from 'three';

export const extent = 1.155;
const ink = '#284b47';

// Use the same fitted square for the canvas and the SVG overlay, including
// letterboxing, browser zoom and pointer capture beyond the edge of the disc.
export function surfacePoint(rect, clientX, clientY) {
  const scale = 2 * extent / Math.min(rect.width, rect.height);
  return {
    x:(clientX - rect.left - rect.width / 2) * scale,
    y:(rect.top + rect.height / 2 - clientY) * scale
  };
}

// A single diameter, fixed in wafer coordinates, follows the original tallest
// point as the wafer turns. Both curves sample the same cells as the game.
export function section(r) {
  const n = r.N, mid = (n - 1) / 2;
  let k = 0;
  for (let i = 1; i < r.stock.length; i++) if (r.stock[i] > r.stock[k]) k = i;
  const a = Math.atan2(Math.floor(k / n) - mid, k % n - mid);
  const dx = Math.cos(a), dy = Math.sin(a);
  const sample = (data, x, y) => {
    const col = Math.min(n - 2, Math.floor(x)), row = Math.min(n - 2, Math.floor(y));
    const u = x - col, v = y - row, i = col + row * n;
    return (1-v)*((1-u)*data[i]+u*data[i+1])+v*((1-u)*data[i+n]+u*data[i+n+1]);
  };
  let before = '', current = '';
  for (let i = 0; i <= 100; i++) {
    const d = (1-i/50)*mid, x = mid+d*dx, y = mid+d*dy;
    const stock = sample(r.stock,x,y), removed = sample(r.removed,x,y);
    const prefix = (i?'L':'M') + (10+i*1.8).toFixed(1) + ' ';
    before += prefix + (53-14*stock).toFixed(2);
    current += prefix + (53-14*(stock-removed)).toFixed(2);
  }
  return {a,before,current};
}

function panel() {
  const info = document.createElement('span');
  info.className = 'wp-section';
  info.setAttribute('aria-hidden', 'true');
  info.innerHTML = `
    <span class="wp-section-head">A–B 단면 <small>높이 확대</small></span>
    <svg viewBox="0 0 200 105" fill="none" stroke-linejoin="round">
      <defs>
        <linearGradient id="wp-film" x2="0" y2="1"><stop stop-color="#b0dec4"/><stop offset="1" stop-color="#54a78c"/></linearGradient>
        <pattern id="wp-hatch" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 5L5 0" stroke="#69877e" stroke-width="1"/></pattern>
      </defs>
      <path data-start-fill fill="#ffe8b7"/>
      <path data-film fill="url(#wp-film)" stroke="${ink}" stroke-width="1.2"/>
      <rect x="10" y="80" width="180" height="9" rx="1" fill="#c4d5cf" stroke="${ink}"/>
      <rect x="10" y="80" width="180" height="9" fill="url(#wp-hatch)"/>
      <path data-original stroke="#a75e20" stroke-width="1.8" stroke-dasharray="4 3" transform="translate(0,-1)"/>
      <path data-now stroke="${ink}" stroke-width="2"/>
      <g fill="${ink}" font-size="11" font-weight="700"><text x="6" y="102">A</text><text x="186" y="102">B</text></g>
    </svg>
    <span class="wp-key"><span>가공 전</span><span>현재</span></span>
    <span class="wp-state-key"><span>돌출부</span><span>마감</span><span>과연마</span></span>`;
  return info;
}

function overlay() {
  const s = document.createElementNS('http://www.w3.org/2000/svg','svg');
  s.setAttribute('viewBox','-231 -231 462 462');
  s.setAttribute('aria-hidden','true');
  s.classList.add('wp-overlay');
  s.innerHTML = `
    <defs>
      <linearGradient id="wp-bevel" x2="0.8" y2="1"><stop stop-color="#f9fcf1"/><stop offset=".28" stop-color="#91b2ae"/><stop offset=".56" stop-color="#edf6e9"/><stop offset=".84" stop-color="#81a39e"/><stop offset="1" stop-color="#537973"/></linearGradient>
    </defs>
    <circle r="204" stroke="#22473c" stroke-width="10" fill="none"/>
    <circle r="204" stroke="url(#wp-bevel)" stroke-width="6" fill="none"/>
    <circle r="214" stroke="#617f71" stroke-width="3" stroke-dasharray="1 7" opacity=".55" fill="none"/>
    <g class="wp-section-line">
      <path stroke="#fffdf2" stroke-width="3" opacity=".65"/>
      <path stroke="${ink}" stroke-width="1.2" stroke-dasharray="5 5"/>
      ${['A','B'].map(label=>'<g><circle r="12" fill="#fffdf1" stroke="#284b47" stroke-width="1.5"/><text text-anchor="middle" y="5" font-size="14" font-weight="800" fill="#284b47">'+label+'</text></g>').join('')}
    </g>
    <g class="wp-brush">
      <circle fill="none" stroke="#fffcf0" stroke-width="5"/>
      <circle fill="none" stroke="currentColor" stroke-width="2.5"/>
      <circle r="4" fill="currentColor" stroke="white" stroke-width="2"/>
      <path stroke="currentColor" stroke-width="2.5" d="M-11 0H-6M6 0H11M0 -11V-6M0 6V11"/>
    </g>`;
  return s;
}

// Each height is a vertex from the live game grid. Contours, film highlights
// and cross-hatching are drawing cues only. No GPU readback feeds the judge.
function film(r) {
  const geo = new T.PlaneGeometry(2, 2, r.N-1, r.N-1);
  const position = geo.getAttribute('position');
  const gloss = new T.BufferAttribute(new Float32Array(r.N*r.N),1);
  geo.setAttribute('sheenValue',gloss);
  for (let i=0;i<position.count;i++) position.setXYZ(i,position.getX(i),0,-position.getY(i));
  const material = new T.ShaderMaterial({
    uniforms:{high:{value:r.high},damage:{value:r.damage},polished:{value:r.polished}},
    side:T.DoubleSide,
    vertexShader:`
      attribute float sheenValue;
      varying vec2 p;
      varying float h, shine;
      void main(){
        p=position.xz; h=-position.y; shine=sheenValue;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x,-h*.09,p.y,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      varying float h, shine;
      uniform float high,damage,polished;
      void main(){
        float rad=length(p);
        if(rad>1.) discard;
        vec2 pixel=max(fwidth(p),vec2(.0001));
        float dh=max(fwidth(h),.001);
        vec2 grid=abs(fract(p*6.+.5)-.5)/(pixel*6.);
        float line=1.-smoothstep(.0,.8,min(grid.x,grid.y));
        vec3 ink=vec3(.15,.30,.28);
        vec3 film=mix(vec3(.47,.68,.69),vec3(.82,.91,.85),.5+.23*p.y-.22*p.x);
        film=mix(film,vec3(.36,.73,.58),smoothstep(0.,polished,shine)*.58);
        if(shine>=polished)film=mix(vec3(.18,.56,.45),vec3(.58,.86,.68),shine);
        float gleam=pow(max(0.,1.-abs(p.x-p.y*.52+.38)),7.);
        film+=vec3(.14,.12,.105)*gleam;
        film=mix(film,ink,.22*line);
        if(h>high){
          float level=(h-high)/.60;
          vec3 copper=mix(vec3(.91,.55,.22),vec3(1.,.91,.61),min(1.,level/4.));
          float ring=abs(fract(level+.5)-.5)*.60/dh;
          copper=mix(copper,vec3(.57,.27,.09),.68*(1.-smoothstep(.15,.96,ring)));
          film=mix(ink,copper,smoothstep(0.,1.35,(h-high)/dh));
        }else if(h<damage){
          float stripe=step(.62,fract((p.x-p.y)*13.));
          film=mix(vec3(.98,.74,.58),vec3(.65,.24,.15),stripe);
        }
        // Shade the actual height gradient, with a thin ink edge like the handbook.
        vec2 slope=vec2(dFdx(h),dFdy(h))/pixel;
        film+=smoothstep(high,high+.5,h)*clamp(dot(slope,vec2(-.007,.009)),-.12,.13);
        gl_FragColor=vec4(film,1.);
      }`
  });
  const mesh = new T.Mesh(geo,material);
  mesh.frustumCulled=false;
  return mesh;
}

export function createSurface(scene, viewport, r) {
  const disc=film(r);
  scene.add(disc);
  scene.background=new T.Color(0xf6f9ee);
  const map=document.createElement('span'), svg=overlay(), info=panel();
  map.className='wp-map';
  map.append(viewport.querySelector('canvas'),svg);
  viewport.append(map,info);
  const guide=svg.querySelector('.wp-section-line'),brush=svg.querySelector('.wp-brush');
  const [white,stroke]=brush.querySelectorAll('circle');
  const [a,b]=guide.querySelectorAll('g');
  let revision=-1, axis=0, lastAngle, lastTool, lastRadius;
  function draw(state) {
    const {stock,removed,sheen,angle,tool,radius,held,locked}=state;
    disc.rotation.y=-angle;
    if (revision!==state.surfaceRevision) {
      revision=state.surfaceRevision;
      const {position,sheenValue}=disc.geometry.attributes;
      for (let i=0;i<position.count;i++)position.setY(i,removed[i]-stock[i]);
      sheenValue.array.set(sheen);
      position.needsUpdate=sheenValue.needsUpdate=true;
      const cut=section(state);
      axis=cut.a;
      lastAngle=undefined;
      info.querySelector('[data-start-fill]').setAttribute('d',cut.before+'V80H10Z');
      info.querySelector('[data-film]').setAttribute('d',cut.current+'V80H10Z');
      info.querySelector('[data-original]').setAttribute('d',cut.before);
      info.querySelector('[data-now]').setAttribute('d',cut.current);
    }
    if(lastAngle!==angle){
      lastAngle=angle;
      const x=Math.cos(axis+angle)*212, y=-Math.sin(axis+angle)*212;
      a.setAttribute('transform',`translate(${x},${y})`);
      b.setAttribute('transform',`translate(${-x},${-y})`);
      for(const line of guide.querySelectorAll('path'))line.setAttribute('d',`M${x} ${y}L${-x} ${-y}`);
    }
    brush.style.display=locked?'none':'';
    brush.classList.toggle('held',held);
    if(lastTool!==tool){
      brush.setAttribute('transform',`translate(${tool.x*200},${-tool.y*200})`);
      lastTool=tool;
    }
    if(lastRadius!==radius){
      white.setAttribute('r',radius*200);
      stroke.setAttribute('r',radius*200);
      lastRadius=radius;
    }
    guide.style.opacity=held?'.3':'1';
  }
  return {map,draw};
}
