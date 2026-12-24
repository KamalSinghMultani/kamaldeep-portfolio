import * as THREE from './vendor/three.module.min.js';
import { Batch, colors, createKit, halo } from './phoenix-craft.mjs';
import { EXHIBIT_NAMES } from './phoenix-exhibits.mjs';
import { buildCoast } from './phoenix-coast.mjs';
import { buildYards } from './phoenix-yards.mjs';
import { buildApproach } from './phoenix-approaches.mjs';
import { createEntrance } from './phoenix-entrances.mjs';
import { buildPeaks } from './phoenix-peaks.mjs';

const depths = { about: 6, experience: 13, projects: 21, education: 18, skills: 12, contact: 32 };
const builders = { about: buildCoast, contact: buildCoast, education: buildPeaks, skills: buildPeaks, experience: buildYards, projects: buildYards };
const flat = [Math.PI / 2, 0, 0];
const vector = (x, y, z) => new THREE.Vector3(x, y, z);

// Break the terraces into the surrounding slope. Use the same stone and
// plant palette on both sides, with different outcrops on each side.
function terraceEdges(id, masonry, trim, light) {
  const pier = id === 'experience' || id === 'contact';
  const alpine = id === 'education' || id === 'skills';
  const rock = alpine ? ['#383449','#61577b','#494561'] : ['#403238','#684f48','#92765c'];
  for (const side of [-1,1]) {
    if (pier) {
      // Rope bulwarks with alternating high and low stanchions.
      for (let i=0;i<5;i++) {
        const x = 10.15*side, z = -4.35-i*2.46;
        trim.column([x,.48,z],.18,.23,2.37,7,colors.timber);
        trim.column([x,1.56,z],.23,.23,.24,7,colors.brass);
        if (i===0 || i===4) light.column([x,1.92,z],.13,.21,.48,6,colors.light);
        if (i) for (const y of [.98,1.45]) {
          for (let j=0;j<6;j++) {
            const rope = k => [x,y-.22*Math.sin(k*Math.PI/6),z+.41*k];
            trim.beam(rope(j),rope(j+1),.038,colors.gold,4);
          }
        }
      }
      for (let j=0;j<3;j++) {
        trim.beam([side*8,-5-j*2,-9],[side*10.4,-.65,-5-j*3.8],.24,colors.timber);
      }
      continue;
    }
    for (let j=0;j<9;j++) {
      const scale = .5+.5*Math.sin(j*47+side*3.7+depths[id]);
      const x = (9.9+scale)*side, z = -4.52-j*1.24;
      const height = (alpine ? 2.6 : 1.3) * (.38+scale) * (1+j*.061);
      masonry.add(new THREE.DodecahedronGeometry(1),rock[j%3],[x,-.86,z],
        [j*.34,j,side*.23],[1.54+scale,height+1.1,1.5]);
      for (let k=0;k<7;k++) {
        const a = k*2.4;
        const base = [x+.39*Math.sin(a),height*.83,z+.47*Math.cos(a)];
        const incline = .27+.72*Math.cos(2*a);
        trim.add(new THREE.OctahedronGeometry(1),alpine ? ['#546589','#949cc2','#394460'][k%3]
          : ['#15484a','#387350','#779749','#224b39'][k%4],base,[incline,a,.45],
          [alpine ? .25 : .19,(.68+scale)*(alpine ? 1.6 : 1.18),.12]);
      }
    }
  }
}

// The arrival court is an inlaid compass carved into the rock. Split its
// masonry from the detailed inlay so a feather or seam never catches the pilot.
function court(kit, destination, colliders) {
  const {group, glow} = kit, {id} = destination;
  const depth = depths[id];
  const stone = new Batch(), inlay = new Batch(), lamps = new Batch();
  const wood = ['about','experience','projects'].includes(id);
  const edge = wood ? '#543234' : '#324054';
  const tile = wood ? ['#845947','#734336','#684338','#84503e'] : ['#44566a','#506075','#445064','#3b5266'];
  terraceEdges(id,stone,inlay,lamps);
  stone.column([0,-depth/2-.5,0], 4.95, 3.8, depth-1, 10, colors.basalt);
  stone.column([0,-.85,0], 6.35, 5.15, 1.4, 24, edge);
  stone.column([0,-.12,0], 6.4, 6.4, .24, 48, colors.ink);
  stone.box([0,-.79,-9.15],[21.2,1.24,10.7],edge);
  for (let j=0; j<3; j++) {
    stone.box([0,-.43-j*.28,-4.64-j*.6],[13.4+j*2.3,.84+j*.7,1.32],colors.basalt);
  }
  for (const x of [-8,0,8]) {
    const supportDepth = depth + (id === 'skills' ? 18 : 5);
    stone.column([x,-supportDepth/2-.48,-10], 2.45, 3.7, supportDepth, 7, colors.basalt);
    inlay.column([x,-1.65,-10], 3, 2.5, .85, 8, colors.slate);
    inlay.column([x,-2.1,-10], 2.68, 2.68, .16, 8, colors.gold);
  }
  for (let j=0; j<13; j++) {
    const z = -4.38 - j*.805;
    const width = j<3 ? 14 + j*2.65 : 21;
    inlay.box([0,.055 + Math.min(3,j)*.065,z],[width,.18,.79],tile[(j*7)%4]);
    if (j<4) inlay.box([0,.105+j*.065,z+.388],[width,.065,.045], colors.gold);
  }
  const shell = stone.mesh(id+' stonework');
  group.add(shell); colliders.push(shell);
  for (const [r,thick] of [[6.25,.06],[5.93,.025],[5.1,.035],[3.38,.036],[3.15,.025],[1.2,.045]]) {
    inlay.ring([0,.044,0],r,thick,colors.brass,flat,72);
  }
  const arc = Math.PI/12;
  for (let i=0; i<24; i++) {
    const angle = i*arc, x = Math.sin(angle), z = Math.cos(angle);
    inlay.add(new THREE.RingGeometry(1.18,6.23,4,1,angle+.005,arc-.01),tile[i%4],[0,.018,0],[-Math.PI/2,0,0]);
    inlay.box([x*5.57,.054,z*5.57],[.065,.045,i%3===0?.69:.29], colors.gold,[0,angle,0]);
    if (i%3===0) {
      lamps.box([x*5.54,.09,z*5.54],[.24,.035,.24],colors.light,[0,angle+Math.PI/4,0]);
      for (const sign of [-1,1]) {
        inlay.beam([x*1.24+z*.32*sign,.047,z*1.24-x*.32*sign],[x*4.72,.047,z*4.72],.038,colors.brass,4);
      }
    }
  }
  const device = {about:8, experience:4, projects:6, education:12, skills:7, contact:3}[id];
  inlay.column([0,.02,0],1.16,1.16,.05,32,colors.ink);
  for (let j=0;j<device;j++) {
    const a = j*Math.PI*2/device;
    inlay.add(new THREE.OctahedronGeometry(1),j%2 ? colors.jade : colors.brass,
      [.51*Math.sin(a),.053,.51*Math.cos(a)],[0,a,0],[.18,.03,.59]);
  }
  for (const side of [-1,1]) {
    for (const z of [-2.4,-5.25]) {
      const x = side*(z < -3 ? 8.2 : 5.75);
      inlay.column([x,.16,z],.39,.57,.47,6,colors.ink);
      inlay.column([x,.61,z],.155,.21,.72,6,colors.brass);
      lamps.column([x,1.24,z],.31,.23,.72,6,colors.light);
      inlay.column([x,1.72,z],.04,.53,.26,6,colors.ink);
      glow([x,1.24,z], '#ffb954',3.3,.83);
    }
  }
  group.add(inlay.mesh(id+' marquetry'),lamps.mesh(id+' lanterns',true));
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.7,4.8), new THREE.MeshBasicMaterial({
    map:halo, color:0x040913, transparent:true, opacity:.89, depthWrite:false,
  }));
  shadow.rotation.x=-Math.PI/2; shadow.position.set(0,.12,0);
  group.add(shadow);
  const ripple = new THREE.Mesh(new THREE.RingGeometry(.975,1,80),new THREE.MeshBasicMaterial({
    color:0xffc978,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  }));
  ripple.rotation.x = -Math.PI/2;
  ripple.position.y = .122;
  ripple.visible = false;
  group.add(ripple);
  return {shadow,ripple};
}

function frameItem(item, group, name) {
  const center = vector(...item.focus);
  const localEye = vector(center.x*.66, Math.max(3.7, center.y+1.3), Math.max(1.9,center.z+10.6));
  const cameraPosition = group.localToWorld(localEye);
  const ray = new THREE.Raycaster(cameraPosition);
  const aim = group.localToWorld(center.clone());
  // The mechanism may have an open center. Target its closest visible detail.
  for (const radius of [0,.28,.7,1.24,2.1,3.1]) {
    for (let i=0; i<12; i++) {
      const angle = i*Math.PI/6;
      const target = group.localToWorld(center.clone().add(vector(radius*Math.cos(angle),radius*Math.sin(angle),0)));
      ray.ray.direction.copy(target).sub(cameraPosition).normalize();
      const hit = ray.intersectObject(item.mesh,true).find(h=>h.object.isMesh);
      if (hit) return { name, mesh:item.mesh, cameraPosition, position:hit.point, aim };
      if (!radius) break;
    }
  }
  return {name,mesh:item.mesh,cameraPosition,position:aim,aim};
}

// User-selected route only. Small, tapered sparks share one draw call and
// follow the exact verified polyline, including its turns around the cliffs.
function trailGeometry() {
  const b = new Batch();
  b.beam([-.29, -.025, -.36], [0, 0, .69], .067, colors.gold, 4);
  b.beam([.29, -.025, -.36], [0, 0, .69], .067, colors.brass, 4);
  b.add(new THREE.OctahedronGeometry(.145), colors.light, [0, 0, .64]);
  b.add(new THREE.OctahedronGeometry(.085), colors.jade, [0, .085, -.62]);
  const geometry = b.mesh('trail-spark');
  geometry.material.dispose();
  return geometry.geometry;
}


export function createWaypoints(destinations,audio) {
  const group = new THREE.Group(), stations = new Map(), colliders = [];
  for (const destination of destinations) {
    const { id, position, targetYaw } = destination;
    const landing = new THREE.Group();
    landing.name = id + '-landing';
    landing.position.copy(position); landing.rotation.y = -targetYaw;
    group.add(landing);
    const gate=createEntrance(destination,landing,audio);
    // One oriented shell covers the court and its passage on all six sides.
    // The collision grid is built once. Only the gate state changes at runtime.
    const front = gate.threshold - 1.25, back = -20;
    const barrier = new THREE.Mesh(new THREE.BoxGeometry(36,32,front-back));
    barrier.name = id+' closed entrance';
    barrier.position.set(0,8,(front+back)/2);
    barrier.visible = false;
    barrier.collisionEnabled = () => !gate.ready;
    landing.add(barrier);
    colliders.push(barrier);
    // Nothing behind the door participates in a locked render, including
    // additive sprites and transparent water effects that can leak through gaps.
    const inside = new THREE.Group();
    inside.name = id+' interior';
    inside.visible = false;
    landing.add(inside);
    const exterior = { ...createKit(landing), gate };
    const kit = { ...createKit(inside), gate, exterior };
    const {shadow,ripple} = court(kit, destination, colliders);
    const architecture = new THREE.Group();
    inside.add(architecture);
    const {items,animate} = builders[id](id,{...createKit(architecture),gate});
    const animateApproach = buildApproach(id,kit,colliders);
    landing.updateWorldMatrix(true,true);
    const exhibits = items.map((item,index)=>frameItem(item,landing,EXHIBIT_NAMES[id][index]));
    // Simple solid volumes for the stone walls behind the movable artwork.
    const walls = new Batch();
    if (id === 'contact') walls.column([0,-12.2,-15.82],3.1,4.3,46,12,colors.basalt);
    walls.box([0,5.25,-12.35],[16.6,10.5,2.1],colors.basalt);
    for (const item of items) {
      const [x,y,z] = item.focus;
      const height = Math.min(5.7,y+1.3);
      walls.box([x,height*.5,z],[2.65,height,1.55],colors.basalt);
    }
    const shell = walls.mesh(id+' walls');
    shell.visible=false; landing.add(shell); colliders.push(shell);
    // Give the orrery, wind rose and beacon enough headroom above the court.
    const elevated = ['education','skills','contact'].includes(id);
    const view = {
      position: landing.localToWorld(vector(0,elevated ? 6.8 : 4.5,-6.2)),
      cameraPosition: landing.localToWorld(vector(1.7,6.1,elevated ? 17.8 : 13.9)),
    };
    const fireflies = new THREE.BufferGeometry();
    const dots = new Float32Array(84*3);
    for (let j=0;j<84;j++) {
      dots[j*3]=Math.sin(j*27.4)*10;
      dots[j*3+1]=.55+(j*17%53)*.16;
      dots[j*3+2]=Math.sin(j*57.2)*5-6.4;
    }
    fireflies.setAttribute('position',new THREE.BufferAttribute(dots,3));
    const dust = new THREE.Points(fireflies,new THREE.PointsMaterial({
      map:halo,color:'#ffd982',size:.36,opacity:.84,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    }));
    inside.add(dust);
    stations.set(id,{gate,inside,landing,view,shadow,ripple,dust,exhibits,animate,animateApproach});
  }
  group.updateMatrixWorld(true);
  let selectedStation, selectedIndex = -1, demo = -1, variation = 0, time = 0, arrivalTime = 0;
  const clock = { value: 0 };
  const sparkGeometry = trailGeometry();
  const sparkMaterial = new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false});
  let trail;

  function setRoute(points = []) {
    if (trail) { group.remove(trail); trail.dispose(); trail = null; }
    const path = new THREE.CurvePath();
    for (let i = 1; i < points.length; i++) {
      const a = new THREE.Vector3().copy(points[i - 1]), b = new THREE.Vector3().copy(points[i]);
      if (a.distanceToSquared(b) > .001) path.add(new THREE.LineCurve3(a, b));
    }
    if (!path.curves.length) return;
    const length = path.getLength();
    const count = Math.max(1, Math.floor(length / 15));
    trail = new THREE.InstancedMesh(sparkGeometry, sparkMaterial, count);
    trail.name = 'Selected air trail';
    const transform = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const fraction = (i + .5) / count;
      transform.position.copy(path.getPoint(fraction));
      transform.lookAt(path.getPoint(Math.min(1, fraction + .001)));
      transform.updateMatrix();
      trail.setMatrixAt(i, transform.matrix);
    }
    trail.instanceMatrix.needsUpdate = true;
    trail.computeBoundingSphere();
    group.add(trail);
  }

  return {
    group, colliders, setRoute, clock,
    entrances:[...stations.values()].map(s=>s.gate),
    entrance(id){return stations.get(id).gate;},
    // Only used for the off-screen shader warmup, before the first frame.
    warmInteriors(show) {
      for (const station of stations.values()) station.inside.visible=show;
    },
    getExhibits(id) { return stations.get(id).exhibits; },
    getView(id) { return stations.get(id).view; },
    focusExhibit(id,index = -1) {
      if (selectedStation !== id) arrivalTime = time;
      selectedStation = id;
      selectedIndex = index;
      demo = -1;
    },
    setDemonstration(id,index,step) {
      if (selectedStation!==id || index!==selectedIndex) return;
      demo = 0;
      variation = step;
    },
    animate(dt, pilot, reduced=false, eye=pilot) {
      if (demo>=0) demo = reduced ? 1 : Math.min(1,demo+dt/1.8);
      // The whole island shares one timeline, even outside the camera frustum.
      if (!reduced) time += dt;
      clock.value = time;
      for(const [id,station] of stations) {
        const active = selectedStation===id;
        station.shadow.visible = active;
        const wave = (time - arrivalTime) / 1.35;
        station.ripple.visible = active && !reduced && wave < 1;
        if (station.ripple.visible) {
          station.ripple.scale.setScalar(1.15+5*wave);
          station.ripple.material.opacity = Math.sin(wave*Math.PI)*.94;
        }
        station.dust.position.y = Math.sin(time*.78)*.54;
        station.dust.rotation.y = Math.sin(time*.47)*.21;
        station.gate.update(dt,time,reduced);
        station.inside.visible = station.gate.revealed(eye);
        if(id==='contact'){
          const rise=THREE.MathUtils.smoothstep(station.gate.progress,.22,.96);
          station.inside.position.y=-36*(1-rise);
          station.inside.visible &&= rise>.01;
        }
        station.animateApproach(time,pilot,eye);
        station.animate(time,active?selectedIndex:-1,active?demo:-1,active?variation:0);
      }
    },
    pickExhibit(raycaster,id) {
      const items=stations.get(id).exhibits;
      let nearest=Infinity, pick=-1;
      for(const [index,item] of items.entries()) {
        const hit=raycaster.intersectObject(item.mesh,true).find(result=>result.object.isMesh);
        if(hit && hit.distance<nearest){ nearest=hit.distance; pick=index; }
      }
      return pick;
    },
  };
}
