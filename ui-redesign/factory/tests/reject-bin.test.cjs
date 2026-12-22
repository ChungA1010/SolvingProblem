const test = require('node:test');
const assert = require('node:assert/strict');

test('the reject bin leaves the drop plane clear across a whole wafer', async () => {
  const { Raycaster, Vector3 } = await import('three');
  const { createRejectBin } = await import('../src/reject-bin.mjs');
  const seat = 1.16, bin = createRejectBin(seat);
  const ray = new Raycaster();
  const height = (x,z) => {
    ray.set(new Vector3(x,3,z),new Vector3(0,-1,0));
    return ray.intersectObject(bin,false)[0]?.point.y;
  };
  for (const radius of [0,.42,1.154]) {
    for (let i=0;i<24;i++) {
      const angle=i*Math.PI/12;
      const y=height(radius*Math.cos(angle),radius*Math.sin(angle));
      assert.ok(y >= seat-.001 && y < seat+.03, 'the bed supports the disc below its anchor');
    }
  }
  assert.ok(height(1.3,0) > seat+.3, 'the rolled rim surrounds the opening');
});
