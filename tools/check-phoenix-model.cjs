const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { loadGeometry } = require('./phoenix-test-assets.cjs');

(async () => {
  const THREE = await import(pathToFileURL(path.resolve('site/vendor/three.module.min.js')).href);
  const { createPhoenixVisual } = await import(pathToFileURL(path.resolve('site/phoenix-model.mjs')).href);
  const asset = await loadGeometry('site/media/phoenix-island/phoenix.glb');
  const visual = createPhoenixVisual(asset);
  const pilot = new THREE.Group(); pilot.add(visual.group);
  const point = new THREE.Vector3();
  let worstDrift = 0;
  visual.reset();
  for (let i = 0; i < 600; i++) {
    pilot.position.set(Math.sin(i / 100) * 80, 120 - i * .15, i / 3);
    pilot.rotation.set(Math.sin(i / 100) * .6, i / 100, i / 30, 'YXZ');
    visual.update(1 / 60, 25);
    visual.anchor.getWorldPosition(point);
    worstDrift = Math.max(worstDrift, point.distanceTo(pilot.position));
  }
  assert(worstDrift < 1e-5, `Animated body must follow pilot during descents and rolls: ${worstDrift}`);
  const wingTrack = asset.animations[0].tracks.find(track => /Wing|wing/.test(track.name));
  assert(wingTrack, 'Original articulated wing animation remains');
  assert(visual.mixer.time > 9, 'Supplied skeleton clip advances during flight');
  visual.reset(); visual.anchor.getWorldPosition(point);
  assert(point.distanceTo(pilot.position) < 1e-5, 'Reset anchors the same body position');
  const foot = asset.scene.getObjectByName('b_Left_Foot_037');
  assert(foot, 'Supplied rig has a measurable landing foot');
  pilot.rotation.set(0, .8, 0, 'YXZ'); pilot.position.set(20, 50, -30);
  const platformHeight = pilot.position.y-1.8;
  const head=asset.scene.getObjectByName('b_Head_06');
  const primary=asset.scene.getObjectByName('B_Left_Wing_8_075');
  const fire=visual.group.getObjectByName('Phoenix mantle and embers');
  const firstFoot=new THREE.Vector3(), firstHead=new THREE.Vector3();
  let low=Infinity, high=-Infinity, look=0;
  for (let frame=0; frame<600; frame++) {
    visual.update(1/60, 0, 1, 1.8);
    if (!frame) {
      foot.getWorldPosition(firstFoot);
      head.getWorldPosition(firstHead);
    }
    foot.getWorldPosition(point);
    assert(point.distanceTo(firstFoot)<1e-5, 'Feet stay planted through the wing beat');
    assert(point.y >= platformHeight-.02 && point.y <= platformHeight+.75,
      'Resting foot pivot remains close above the solid platform');
    head.getWorldPosition(point);
    assert(point.y>platformHeight+1.8,'Head stays upright');
    look=Math.max(look,point.distanceTo(firstHead));
    primary.getWorldPosition(point);
    low=Math.min(low,point.y); high=Math.max(high,point.y);
    if (frame%10===0) {
      asset.scene.traverse(mesh=>{
        if (!mesh.isSkinnedMesh) return;
        for(let i=0;i<mesh.geometry.attributes.position.count;i++){
          mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
          assert(point.y>=platformHeight-.02, 'Perch animation clears the court');
        }
      });
    }
  }
  assert(high-low>1.3 && look>.12,'Idle wing stretch and head motion remain visible');
  assert(fire.visible && fire.material.uniforms.clock.value>9,'Perch fire keeps rising after landing');
  visual.update(.1,0,1,1.8,true);
  const still=primary.getWorldPosition(point).clone();
  visual.update(.2,0,1,1.8,true);
  assert(!fire.visible && primary.getWorldPosition(point).distanceTo(still)<1e-5,'Reduced motion holds a steady perch');
  visual.update(1/60, 17, 0);
  assert(!fire.visible,'Perch fire clears on takeoff');
  visual.anchor.getWorldPosition(point);
  assert(point.distanceTo(pilot.position) < 1e-5, 'Flight body reanchors when takeoff releases the grounded blend');
  console.log(`Phoenix model passed: real animated skeleton stays on pilot through 600 descent/turn/roll frames (drift ${worstDrift.toExponential(2)}).`);
})().catch(error => { console.error(error); process.exitCode = 1; });
