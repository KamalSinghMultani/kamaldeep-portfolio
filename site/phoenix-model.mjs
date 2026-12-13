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

// The GLB supplies one flight loop. Build a second, articulated pose in the
// pilot's axes at the top of its wing stroke. Restore the mixer's base pose
// before advancing it, even if it skips a constant track this frame.
function createPerch(bird) {
  const joints = [];
  const rotation = new THREE.Quaternion();
  function joint(name) {
    const bone = bird.getObjectByName(name);
    const inverse = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    const axis = (x,y,z) => new THREE.Vector3(x,y,z).applyQuaternion(inverse);
    const pitch = axis(1,0,0), yaw = axis(0,1,0), roll = axis(0,0,1);
    const base = bone.quaternion.clone();
    joints.push({bone,base});
    return (x,y=0,z=0,unbank=0) => {
      base.copy(bone.quaternion);
      if (unbank) bone.quaternion.premultiply(rotation.setFromAxisAngle(roll,unbank));
      if (x) bone.quaternion.premultiply(rotation.setFromAxisAngle(pitch,x));
      if (y) bone.quaternion.premultiply(rotation.setFromAxisAngle(yaw,y));
      if (z) bone.quaternion.premultiply(rotation.setFromAxisAngle(roll,z));
    };
  }
  const chest=joint('B_Spine_02'), neck=joint('b_Neck_0_03'), head=joint('b_Head_06');
  const tail=joint('B_Tail_1_030'), fan=joint('B_Tail_3_032');
  const sides = [-1,1].map(side => {
    const left=side<0;
    return {
      side,
      thigh:joint(left?'B_Left_Thigh_035':'B_Right_Thigh_038'),
      foot:joint(left?'b_Left_Foot_037':'b_Right_Foot_039'),
      shoulder:joint(left?'B_Left_Wing_0_070':'B_Right_Wing_0_079'),
      wrist:joint(left?'B_Left_Wing_2_072':'B_Right_Wing_2_084'),
    };
  });
  let applied=false;
  const ease=THREE.MathUtils.smoothstep;
  function stretch(t) {
    return ease(t,0,.64)*(1-ease(t,1.18,2.06));
  }
  return {
    restore() {
      if (applied) for(const {bone,base} of joints) bone.quaternion.copy(base);
      applied=false;
    },
    pose(weight,time) {
      applied=true;
      const breath=Math.sin(time*2.52);
      const cycle=(time+5.4)%7.8;
      const open=stretch(cycle), tips=stretch(cycle-.12);
      const beat=ease(cycle,.53,.86)*(1-ease(cycle,.86,1.31));
      chest(weight*(.58+.052*breath+.12*open));
      neck(weight*(.27+.067*Math.sin(time*2.52-.68)-.15*beat));
      head(weight*(-.72+.092*Math.sin(time*1.93)),weight*.39*Math.sin(time*1.22));
      tail(weight*.036*Math.sin(time*2.1),weight*.14*Math.sin(time*1.58));
      fan(weight*.073*Math.sin(time*2.1-1),weight*.15*Math.sin(time*1.58-1.3));
      for (const {side,thigh,foot,shoulder,wrist} of sides) {
        // Bring both feet under the hips, counter-rotate the toes to keep
        // the soles flat. Breathing and wing beats affect only upper bones.
        thigh(.96*weight);
        foot(-.96*weight);
        // The flight clip starts in a bank. Level the primaries before
        // folding them, so the left tip cannot drag during the downstroke.
        shoulder(weight*(.96+.032*breath)*(1-open),
          -side*weight*.32*(1-open),-side*weight*(.64*beat+.05*open),-.25*weight);
        wrist(weight*.11*(1-tips),-side*weight*.1*(1-tips),side*weight*.14*(open-tips));
      }
      return beat;
    },
  };
}

// A single draw for the fire and the sparks. The emitter positions follow
// the bones, but the billboards rise vertically even when the bird turns.
function createPlumageFire(group, bird) {
  const sources = ['B_Spine_02','b_Neck_0_03','B_Left_Wing_6_073','B_Right_Wing_6_085',
    'B_Left_Wing_7_074','B_Right_Wing_7_086','B_Tail_1_030','B_Tail_2_031',
    'B_Tail_3_032','B_Tail_4_033'].map(name=>bird.getObjectByName(name));
  const clock={value:0}, strength={value:0};
  const count=sources.length*9;
  const geometry=new THREE.PlaneGeometry(1,1);
  const material=new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    uniforms:{clock,strength},
    vertexShader:`
      uniform float clock;
      varying vec2 st;
      varying float life, spark, seed;
      void main(){
        st=uv;
        float id=float(gl_InstanceID);
        seed=fract(id*.618034);
        spark=step(30.,id);
        life=fract(seed+clock*(.72+.33*fract(id*.75488)));
        vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        float angle=id*7.23+life*2.;
        center.x+=sin(angle)*(.105+life*.49*spark);
        center.y+=life*mix(.22,1.82,spark);
        center.xy+=vec2(position.x,uv.y)*mix(vec2(.245,.58),vec2(.105,.16),spark)*(.7+.64*seed);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      uniform float strength, clock;
      varying vec2 st;
      varying float life, spark, seed;
      void main(){
        float y=st.y;
        float curl=.16*y*sin(7.*y-clock*6.+19.*seed);
        float x=abs(st.x-.5+curl*(1.-spark));
        float fire=(1.-smoothstep(.0,.46*(1.-y)+.01,x))*(1.-y)*smoothstep(.0,.16,y);
        float ember=pow(max(0.,1.-2.*length(st-.5)),2.);
        vec3 c=mix(vec3(1.,.39,.035),vec3(1.,.92,.42),spark+fire);
        float a=mix(fire*.89,ember,spark)*sin(3.14159*life);
        gl_FragColor=vec4(c,a*strength);
      }`
  });
  const flames=new THREE.InstancedMesh(geometry,material,count);
  flames.name='Phoenix mantle and embers';
  flames.frustumCulled=false;
  flames.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flames.renderOrder=2;
  const glow=new THREE.PointLight('#ffb452',0,5.4,1.8);
  group.add(flames,glow);
  const matrix=new THREE.Matrix4(), inverse=new THREE.Matrix4();
  function animate(time,weight,beat) {
    flames.visible=weight>0;
    glow.intensity=weight*(4.1+.85*Math.sin(time*4.5)+beat*3);
    if (!flames.visible) return;
    clock.value=time;
    strength.value=weight*(1+.48*beat);
    inverse.copy(group.matrixWorld).invert();
    for (const [i,bone] of sources.entries()) {
      matrix.multiplyMatrices(inverse,bone.matrixWorld);
      if (i===0) {
        glow.position.setFromMatrixPosition(matrix);
        glow.position.y+=1.28/group.scale.y;
        glow.position.x-=1.36/group.scale.x;
      }
      for (let j=i;j<count;j+=sources.length) flames.setMatrixAt(j,matrix);
    }
    flames.instanceMatrix.needsUpdate=true;
  }
  animate(0,0,0);
  return animate;
}

export function createPhoenixVisual(asset) {
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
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
  const perch=createPerch(bird);
  perch.pose(1,0);
  group.updateMatrixWorld(true);
  const restingContactY = new THREE.Box3().setFromObject(group, true).min.y;
  perch.restore();
  const animateFire=createPlumageFire(group,bird);
  group.rotation.x = 0;
  action.setEffectiveWeight(1); restingAction.setEffectiveWeight(0);
  mixer.setTime(0); stabilize();

  let restTime = 0;
  function update(dt, speed = 17, grounded = 0, landingHeight = 1.8, quiet = false) {
    grounded = THREE.MathUtils.clamp(grounded, 0, 1);
    perch.restore();
    restTime = grounded && !quiet ? restTime+dt : 0;
    group.rotation.y = 1.5171840055 + .97 * grounded;
    group.rotation.x = -.25 * grounded;
    action.setEffectiveWeight(1 - grounded);
    restingAction.setEffectiveWeight(grounded);
    action.setEffectiveTimeScale(THREE.MathUtils.lerp(.85, 1.3, THREE.MathUtils.clamp((speed - 3) / 27, 0, 1)));
    mixer.update(dt);
    const beat=grounded ? perch.pose(grounded,restTime) : 0;
    stabilize();
    if (grounded) {
      group.position.y += (-landingHeight - restingContactY) * grounded;
      group.updateMatrixWorld(true);
    }
    animateFire(restTime, quiet ? 0 : grounded, beat);
  }
  function reset() {
    perch.restore();
    animateFire(0,0,0);
    restTime = 0;
    group.rotation.y = 1.5171840055;
    action.setEffectiveWeight(1); restingAction.setEffectiveWeight(0);
    group.rotation.x = 0;
    group.position.set(0, 0, 0); mixer.setTime(0); stabilize();
  }
  return { group, mixer, action, clip, anchor, update, reset };
}
