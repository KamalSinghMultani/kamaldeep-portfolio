import * as THREE from './vendor/three.module.min.js';

// Normalize the land itself, rather than the model's much larger sky/ocean.
export function prepareIsland(asset, destinations = []) {
  const root = new THREE.Group();
  root.scale.setScalar(1.866809003874327);
  root.position.set(-1.5093930651, 407.1977139701, 1.8787131657);
  root.add(asset.scene);
  root.updateMatrixWorld(true);
  const solid = [];
  asset.scene.traverse(object => {
    if (!object.isMesh) return;
    if (/ile-o_|ile-ecume/.test(object.name)) object.renderOrder=-3;
    if (/palmier-feuilles|palmier-tronc|maison-light|ile-nuage|_roc_0|phare-light/.test(object.name) && destinations.length) {
      // Each imported mesh covers the whole island. Clear only the triangles
      // crossing a new floor or the line of sight to its inspection camera.
      const geometry = object.geometry;
      const vertices = geometry.attributes.position;
      const indices = geometry.index.array;
      const triangle = new THREE.Triangle();
      const closest = new THREE.Vector3();
      const clearings = destinations.flatMap(({position, targetYaw, id}) => {
        const center = (x,y,z) => new THREE.Vector3(x,y,z).applyAxisAngle(new THREE.Vector3(0,1,0),-targetYaw).add(position);
        if (/ile-nuage/.test(object.name)) return id === 'skills' ? [[center(0,6,1), 26]] : [];
        // The old beacon is part of the shared rock mesh. Retire its shaft
        // and lens together, keeping the original headland beneath the new light.
        if (/_roc_0|phare-light/.test(object.name)) {
          return id==='contact' ? [14,20,26,30].map(y=>[new THREE.Vector3(86,y,-74),4.4]) : [];
        }
        if (/maison-light/.test(object.name)) return id === 'about' ? [[center(0,2,-6), 3]] : [];
        if (id === 'contact') return [[center(10,6,25), 18]];
        if (id === 'education') return [[center(0,0,-3), 18]];
        if (id === 'about' || id === 'projects') {
          return [-10,6,22,38].map(z=>[center(0,4,z),id==='about'?18:14]);
        }
        if (/palmier-tronc/.test(object.name)) {
          if (id === 'experience') return [[center(0,7,13), 10]];
          return [];
        }
        return [[center(0,4,0), 11], [center(0,6,-11), 11], [center(0,6,10), 11]];
      });
      const visible = [];
      for (let i = 0; i < indices.length; i += 3) {
        triangle.a.fromBufferAttribute(vertices, indices[i]).applyMatrix4(object.matrixWorld);
        triangle.b.fromBufferAttribute(vertices, indices[i+1]).applyMatrix4(object.matrixWorld);
        triangle.c.fromBufferAttribute(vertices, indices[i+2]).applyMatrix4(object.matrixWorld);
        const base = /_roc_0/.test(object.name) && Math.max(triangle.a.y,triangle.b.y,triangle.c.y)<11.4;
        if (!base && clearings.some(([center, radius]) => triangle.closestPointToPoint(center, closest).distanceToSquared(center) < radius ** 2)) continue;
        visible.push(indices[i], indices[i+1], indices[i+2]);
      }
      geometry.setIndex(visible);
    }
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      material.emissiveIntensity = .78;
      material.metalness = 0; material.roughness = 1;
      if (material.transparent) { material.depthWrite = false; material.alphaTest = .02; }
    }
    if (/ISLE_17_/.test(object.name) && !/ile-o_|ile-ecume|ile-nuage|LUNE|ile-lave|palmier-feuilles/.test(object.name)) solid.push(object);
  });
  // The supplied island clip moves the whole landscape; it is a showcase,
  // not an environmental animation suitable for a freely controlled world.
  return { root, solid };
}

export function createPhoenixVisual(asset) {
  const group = new THREE.Group();
  group.rotation.y = 1.5171840055;
  group.scale.setScalar(.0062019383);
  const bird = asset.scene;
  bird.position.set(41.22199, -116.22089, 14.98684);
  bird.traverse(object => {
    if (!object.isMesh) return;
    if (object.isSkinnedMesh) object.frustumCulled = false;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      material.emissiveIntensity = .95; material.roughness = .85; material.metalness = 0;
      material.alphaTest = .025; material.depthWrite = false;
    }
  });
  group.add(bird);
  const mixer = new THREE.AnimationMixer(bird);
  const clip = asset.animations.find(animation => animation.name === 'Take 001') || asset.animations[0];
  if (!clip) throw new Error('The phoenix has no supplied flight animation.');
  const anchor = bird.getObjectByName('b_Root_01');
  if (!anchor) throw new Error('The phoenix body anchor is missing.');
  const action = mixer.clipAction(clip); action.play();
  const restingAction = mixer.clipAction(clip.clone());
  restingAction.play(); restingAction.paused = true; restingAction.setEffectiveWeight(0);
  const point = new THREE.Vector3();
  function stabilize() {
    // Keep the authored wing/tail motion, but remove translation of the body
    // root. Otherwise the imported flap can visibly rise during a descent.
    anchor.getWorldPosition(point);
    if (group.parent) group.parent.worldToLocal(point);
    group.position.sub(point);
    group.updateMatrixWorld(true);
  }
  // Calibrate the visible resting geometry once. Foot joints sit above the
  // actual soles, and a slight forward lean clears the long trailing feathers.
  group.rotation.x = -.25;
  action.setEffectiveWeight(0); restingAction.setEffectiveWeight(1);
  mixer.update(0); stabilize();
  const restingContactY = new THREE.Box3().setFromObject(group, true).min.y;
  group.rotation.x = 0;
  action.setEffectiveWeight(1); restingAction.setEffectiveWeight(0);
  mixer.setTime(0); stabilize();

  function update(dt, speed = 17, grounded = 0, landingHeight = 1.8) {
    grounded = THREE.MathUtils.clamp(grounded, 0, 1);
    group.rotation.x = -.25 * grounded;
    action.setEffectiveWeight(1 - grounded);
    restingAction.setEffectiveWeight(grounded);
    action.setEffectiveTimeScale(THREE.MathUtils.lerp(.85, 1.3, THREE.MathUtils.clamp((speed - 3) / 27, 0, 1)));
    mixer.update(dt); stabilize();
    if (grounded) {
      group.position.y += (-landingHeight - restingContactY) * grounded;
      group.updateMatrixWorld(true);
    }
  }
  function reset() {
    action.setEffectiveWeight(1); restingAction.setEffectiveWeight(0);
    group.rotation.x = 0;
    group.position.set(0, 0, 0); mixer.setTime(0); stabilize();
  }
  return { group, mixer, action, clip, anchor, update, reset };
}
