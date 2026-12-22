const {test} = require('node:test');
const assert = require('node:assert/strict');
const {surfacePoint, extent, section} = require('../src/surface-detail.js');

test('face coordinates stay inside the same fitted square as the pointer ring', () => {
  for (const [width,height] of [[513,431],[330,256],[246,302],[339.5,257.25]]) {
    const rect = {left:28.5, top:33.25, width, height};
    const cx = rect.left+width/2, cy = rect.top+height/2;
    // The SVG radius is 200 in a 462 by 462 viewBox, with upward wafer +Z.
    const radius = Math.min(width,height)*200/462;
    assert.equal(extent,231/200);
    for (const [dx,dy] of [[0,0],[.31,.78],[-.85,-.23],[0,-.998],[1.07,0]]) {
      const p = surfacePoint(rect,cx+dx*radius,cy-dy*radius);
      assert.ok(Math.hypot(p.x-dx,p.y-dy)<1e-10);
      assert.equal(Math.hypot(p.x,p.y)>1,Math.hypot(dx,dy)>1);
    }
  }
});

test('the section tracks the same diameter after the original peak has been reduced', () => {
  const stock = new Float32Array(25), removed = new Float32Array(25);
  stock[13]=3;stock[11]=2;
  const r = {N:5,stock,removed};
  const old = section(r);
  assert.equal(old.current,old.before);
  removed[13]=2.75;
  const snapshot=structuredClone(r),cut=section(r);
  assert.equal(cut.a,old.a);
  assert.equal(cut.before,old.before);
  assert.match(cut.current,/L55\.0 49\.50/);
  assert.match(cut.current,/L145\.0 25\.00/);
  assert.deepEqual(r,snapshot);
});
