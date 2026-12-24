import * as THREE from './vendor/three.module.min.js';

const TAU = Math.PI * 2;
const HALF = Math.PI / 2;
const origin = [0, 0, 0];
const forward = [HALF, 0, 0];
const day = '#ffe198', night = '#192637', enamel = '#195c70', water = '#50ddda';

function polar([x, y, z], radius, angle, depth = 0) {
  return [x + radius * Math.cos(angle), y + radius * Math.sin(angle), z + depth];
}

// A pair of rails describes the fold, taper and twist of a sail or a gilded leaf.
function ribbon(batch, rows, color) {
  const vertices = [];
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = rows[i - 1], [c, d] = rows[i];
    vertices.push(...a, ...b, ...c, ...b, ...d, ...c);
  }
  const surface = new THREE.BufferGeometry();
  surface.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  batch.add(surface, color, origin);
}

function star(batch, p, radius, color) {
  batch.add(new THREE.OctahedronGeometry(1), color, p, origin, [radius * .55, radius, radius * .48]);
  batch.add(new THREE.OctahedronGeometry(1), color, p, origin, [radius, radius * .34, radius * .48]);
}

function reveal(items, time, selected) {
  for (let i = 0; i < items.length; i++) {
    const { material } = items[i].mesh;
    material.emissive.setHex(0x9d5314);
    material.emissiveIntensity = i === selected ? .28 + .08 * Math.sin(time * 2) : 0;
  }
}

function dial(batch, center, radius, count, color, span = TAU) {
  for (let i = 0; i < count; i++) {
    const a = span * i / count;
    const major = i % 4 === 0;
    batch.box(polar(center, radius, a), [major ? .35 : .15, major ? .075 : .047, .075], color, [0, 0, a]);
  }
}

function pedestal(b, x, z, height, width, colors) {
  const { basalt, slate, brass, jade, ink } = colors;
  b.column([x, height * .5, z], width * .68, width, height, 8, basalt);
  for (const [level, scale, thickness, tint] of [
    [.03, 1.12, .28, slate], [.1, 1, .09, brass], [.75, .8, .19, jade],
    [.85, .84, .2, ink], [.94, .95, .22, slate], [1, .96, .08, brass],
  ]) b.column([x, height * level, z], width * scale, width * scale, thickness, 8, tint);
  for (const side of [-1, 1]) {
    b.beam([x + side * width * .4, .3, z + width * .83],
      [x + side * width * .27, height * .85, z + width * .6], .045, brass);
  }
}

function buttresses(b, colors, sky) {
  // Bridge the gap to the cliff behind the terrace. The long supports on the
  // windward side are seated beneath the steep lip of the summit.
  for (const x of [-6.9, 0, 6.9]) {
    const depth = sky ? 16 : x > 0 ? 24 : 13;
    b.column([x, -depth / 2, -12.8], 2.1, 2.85, depth, 7, colors.basalt);
    b.column([x, -1.55, -12.8], 2.75, 1.9, 2.65, 7, colors.slate);
    b.beam([x, -5, -12.6], [x * .84, -.46, -6.2], .55, colors.basalt);
    b.beam([x, -3.6, -12.7], [x * .84, -.52, -6.2], .095, colors.gold);
    b.column([x, -2.18, -12.8], 2.45, 2.45, .21, 7, colors.gold);
  }
  b.box([0, -.7, -11.35], [17.6, 1.34, 5.75], colors.basalt);
  b.box([0, -.3, -11.35], [17.75, .17, 5.83], colors.gold);
  for (let i = -4; i <= 4; i++) {
    b.box([i * 1.95, -.09, -11], [1.93, .22, 6.45], i % 2 ? colors.slate : colors.basalt);
  }
}

function instrument(b, lights, index, colors) {
  const { brass, ivory, gold, red, jade } = colors;
  if (index === 0) {
    // Two engraved leaves open into a stone-and-metal codex. Each page bends
    // over the spine. Gilt fore-edges and a long ribbon run below the cover.
    for (const sign of [-1, 1]) {
      const page = (u, v, depth) => [
        sign * (u * 1.66 + .02), v + .16 * Math.sin(Math.PI * u),
        Math.sin(u * Math.PI * .83) * .39 + .29 * u - .38 * v + depth,
      ];
      for (const [extra, depth, color] of [[.17, -.17, red], [.07, -.06, gold], [0, 0, ivory]]) {
        ribbon(b, Array.from({ length: 10 }, (_, i) => {
          const u = (1 + extra * .5) * i / 9;
          return [page(u, -1.06 - extra, depth), page(u, 1.04 + extra, depth)];
        }), color);
      }
      for (let line = 0; line < 6; line++) {
        const v = .17 - line * .175;
        const count = line === 5 ? 4 : 7;
        for (let j = 0; j < count; j++) {
          b.beam(page(.13 + j * .104, v, .023), page(.13 + (j + 1) * .104, v, .023), .018, enamel, 4);
        }
      }
      star(b, page(.5, .63, .05), .32, sign > 0 ? gold : jade);
    }
    b.beam([0, -1.23, .43], [0, 1.28, -.47], .095, brass);
    ribbon(b, [[[-.21, .98, -.31], [-.07, .98, -.34]], [[-.22, -.92, .47], [-.07, -.95, .45]],
      [[-.26, -1.64, .65], [-.11, -1.48, .66]]], red);
  } else {
    b.column(origin, 1.63, 1.74, .28, 24, enamel, forward);
    b.ring([0, 0, .15], 1.68, .089, brass, origin, 36);
    b.ring([0, 0, .18], 1.21, .045, gold, origin, 32);
    dial(b, [0, 0, .18], 1.43, 48, ivory);
    for (let i = 0; i < 16; i++) {
      const angle = TAU * i / 16;
      ribbon(b, [[polar(origin, .48, angle - .18, .21), polar(origin, .48, angle + .18, .21)],
        [polar(origin, i % 2 ? .83 : 1.15, angle, .26), polar(origin, i % 2 ? .83 : 1.15, angle, .26)]],
        i % 2 ? gold : ivory);
    }
    lights.add(new THREE.IcosahedronGeometry(.47, 1), day, [0, 0, .26]);
    b.beam([0, 0, .44], [.91, .84, 1.06], .053, red);
    b.column([.91, .84, 1.06], .1, .1, .23, 8, brass, forward);
  }
}

function observatory({ Batch, colors, glow, group }) {
  const { brass, gold, slate, jade, basalt, ivory } = colors;
  const b = new Batch(), stars = new Batch();
  buttresses(b, colors, true);
  // A masonry archivolt with a navigable sky inscribed on its inner rim.
  const center = [0, 4.25, -13.8];
  for (const sign of [-1, 1]) {
    const x = sign * 7.8;
    pedestal(b, x, center[2], 4.25, 1.06, colors);
    b.column([x, 5.3, center[2]], .21, .32, 2.4, 8, jade);
    b.column([x, 7.44, center[2]], 0, .37, 2.05, 6, brass);
    star(stars, [x, 8.54, center[2]], .25, day);
  }
  for (let i = 0; i < 40; i++) {
    const a = Math.PI * (i + .5) / 40;
    b.box(polar(center, 7.78, a), [.88, .59, .78], i % 4 ? basalt : slate, [0, 0, a]);
    if (!(i % 2)) star(stars, polar(center, 7.78, a, .46), i % 4 ? .09 : .19, day);
  }
  for (const radius of [6.96, 7.32, 8.22]) b.ring([0, center[1], -13.4], radius, .073, brass, origin, 60, Math.PI);
  dial(b, [0, center[1], -13.33], 7.14, 80, gold, Math.PI);
  for (const sign of [-1, 1]) {
    const chain = [[.55, 11.38], [1.82, 10.05], [3.25, 10.06], [4.1, 8.46],
      [5.66, 7.48], [5.2, 5.78], [6.61, 4.26]].map(([x, y]) => [x * sign, y, -12.81]);
    for (const [i, p] of chain.entries()) {
      star(stars, p, i % 2 ? .18 : .3, i % 2 ? day : water);
      if (i) stars.beam(chain[i - 1], p, .023, water, 4);
      if (i === 2 || i === 4) glow(p, water, 1.45, .52);
    }
  }
  star(stars, [0, 12.46, -13.32], 1.01, day);
  glow([0, 12.46, -13.2], day, 4, .52);
  pedestal(b, 0, -12.56, 2.7, 2.62, colors);
  b.column([0, 2.98, -12.56], 1.1, 2.24, .54, 16, jade);
  b.column([0, 3.41, -12.56], .32, 1.12, .34, 16, gold);
  const items = [];
  const orbit = new THREE.Group();
  const axis = [0, 6.42, -13.35];
  for (const i of [0, 1, 2]) {
    const position = i === 1 ? axis : [(i - 1) * 6.46, 3.34, -8.48];
    const metal = new Batch(), luminous = new Batch();
    if (i !== 1) {
      pedestal(b, position[0], position[2], 1.71, 1.46, colors);
      instrument(metal, luminous, i, colors);
    } else {
      metal.ring(origin, 3.34, .14, brass, origin, 56);
      metal.ring(origin, 3.04, .052, jade, origin, 48);
      dial(metal, [0, 0, .14], 3.21, 60, ivory);
      metal.beam([-1.54, -3.38, 0], [1.54, 3.38, 0], .07, gold);
      for (const sign of [-1, 1]) {
        metal.add(new THREE.OctahedronGeometry(.32), brass, [1.54 * sign, 3.38 * sign, 0]);
      }
      luminous.add(new THREE.IcosahedronGeometry(.84, 2), day, origin);
      const moving = new Batch();
      for (const [radius, tilt, color] of [[1.31, -.9, jade], [2.08, .97, brass], [2.84, -.78, brass]]) {
        moving.ring(origin, radius, .066, color, [tilt, 0, .3], 44);
        moving.add(new THREE.IcosahedronGeometry(.16 + radius * .06, 1), color === jade ? ivory : water, [radius * Math.cos(.3), radius * Math.sin(.3), 0]);
      }
      orbit.add(moving.mesh('Inclined epicycles'));
      orbit.scale.z = .83;
      glow([0, axis[1], -12.4], '#ffaf42', 5.2, .82);
    }
    const mesh = metal.mesh(['Illuminated folio', 'Celestial orrery', 'Solar dial'][i]);
    if (i !== 0) mesh.add(luminous.mesh('Sunlight', true));
    if (i === 1) mesh.add(orbit);
    mesh.position.set(...position);
    mesh.rotation.y = (1 - i) * .21;
    group.add(mesh);
    items.push({ mesh, focus: position });
  }
  group.add(b.mesh('Archivolt and reading gallery'), stars.mesh('Engraved constellations', true));
  return { items, animate(time, selected, progress, variation) {
    const turn=THREE.MathUtils.smoothstep(progress,0,1);
    orbit.rotation.z = time * .24 + (selected===1 ? TAU*turn : 0);
    orbit.rotation.x = .12 * Math.sin(time * .63);
    items[0].mesh.position.y = 3.34 + .07 * Math.sin(time * 1.4) + (selected===0 ? .38*Math.sin(turn*Math.PI) : 0);
    items[2].mesh.rotation.z = selected===2 ? (variation%2 ? 1-2*turn : variation ? 2*turn-1 : 1) : .055*Math.sin(time*.63);
    reveal(items, time, selected);
  } };
}

// Cambered textile vanes follow a twisted spar. Two colours on either side of
// the crease give each sail its own lit face as the rotor catches the wind.
function windRose(b, line, colors) {
  const { ivory, brass, gold, jade } = colors;
  for (let i = 0; i < 8; i++) {
    const base = i * TAU / 8;
    const rows = [];
    for (let j = 0; j <= 10; j++) {
      const u = j / 10;
      const angle = base + u * u * .43;
      const radius = 1.03 + u * 4.15;
      const width = .319 * Math.sin(Math.PI * u ** 1.62) + .031;
      rows.push([
        polar(origin, radius, angle - width, -.25 * u),
        polar(origin, radius, angle - .045, .3 * Math.sin(Math.PI * u)),
        polar(origin, radius, angle + width, .26 * u),
      ]);
    }
    const sail = [['#ec4836','#ff7b46'], ['#e6a128','#ffd267'], ['#16999a','#58d5c1'], ['#2972a5','#59b5cd']][i%4];
    ribbon(b, rows.map(row => [row[0], row[1]]), sail[0]);
    ribbon(b, rows.map(row => [row[1], row[2]]), sail[1]);
    for (let j = 1; j < rows.length; j++) {
      b.beam(rows[j - 1][0], rows[j][0], .052, brass, 5);
      b.beam(rows[j - 1][1], rows[j][1], .033, ivory, 4);
    }
    for (const j of [4, 7, 8]) {
      const [a, mid, c] = rows[j];
      b.beam(a, mid, .031, ivory, 4);
      b.beam(mid, c, .031, ivory, 4);
    }
    b.beam(origin, rows[0][1], .096, brass);
    line.add(new THREE.OctahedronGeometry(.11), day, rows.at(-1)[0]);
  }
  b.ring([0, 0, -.27], 3.95, .048, gold, origin, 56);
  b.column(origin, .85, 1.08, .67, 12, jade, forward);
  b.ring([0, 0, .34], .81, .13, brass, origin, 24);
  b.ring([0, 0, .4], .59, .066, gold, origin, 24);
  line.add(new THREE.IcosahedronGeometry(.48, 1), day, [0, 0, .37]);
}

function drive(b, radius, teeth, colors) {
  b.ring(origin, radius * .87, .14, colors.gold, origin, teeth * 2);
  b.ring([0, 0, .07], radius * .71, .055, colors.brass, origin, teeth * 2);
  for (let i = 0; i < teeth; i++) {
    const a = i * TAU / teeth;
    b.box(polar(origin, radius, a), [.26, .21, .27], colors.brass, [0, 0, a]);
    if (i % 3 === 0) {
      b.beam(origin, polar(origin, radius * .83, a), .093, colors.gold);
      b.add(new THREE.OctahedronGeometry(.073), water, polar(origin, radius * .83, a, .155));
    }
  }
  b.column(origin, .38, .47, .39, 10, colors.jade, forward);
  b.column([0, 0, .25], .21, .22, .18, 6, colors.ivory, forward);
}

function windHall({ Batch, colors, group, glow, gate }) {
  const b = new Batch(), lights = new Batch();
  const { brass, gold, jade, slate, basalt, ivory } = colors;
  buttresses(b, colors, false);
  const hub = [0, 9.58, -11.93];
  // The lantern gallery and buttressed shaft are behind the rotating blades.
  pedestal(b, 0, -13.98, 6.5, 2.5, colors);
  b.column([0, 8.1, -13.98], .91, 1.58, 3.56, 10, enamel);
  b.column([0, 10.35, -13.98], 1.44, .84, .9, 10, gold);
  lights.column([0, 11.04, -13.98], 1.1, 1.1, .88, 10, day);
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10;
    b.column([1.1 * Math.sin(a), 11.04, -13.98 + 1.1 * Math.cos(a)], .075, .08, .98, 6, night);
  }
  b.column([0, 11.71, -13.98], .8, 1.77, .54, 10, jade);
  b.column([0, 12.51, -13.98], .06, .84, 1.13, 10, brass);
  b.column([0, 13.19, -13.98], .02, .09, 1, 6, gold);
  star(lights, [0, 13.78, -13.98], .29, day);
  for (const sign of [-1, 1]) {
    const x = sign * 6.89;
    const z = sign === 1 ? -11.7 : -10.1;
    pedestal(b, x, z, 2.31, 1.66, colors);
    b.beam([sign * 1.32, 7.61, -13.83], [x, .1, z], .29, basalt);
    b.beam([sign * 1.32, 7.72, -13.5], [x, .2, z + .12], .074, brass);
    b.beam([sign * 1.12, .11, -13.85], [x, 4.45, z], .18, slate);
    const mast = [x + sign * .89, 8.04 + sign * .65, -11.3];
    b.beam([mast[0], .12, mast[2]], mast, .107, gold);
    b.beam([mast[0] - 1.1, mast[1], mast[2]], [mast[0] + 1.1, mast[1], mast[2]], .081, brass);
    star(lights, [mast[0], mast[1] + .22, mast[2]], .32, day);
    for (let j = 0; j < 3; j++) {
      const length = 2.6 + j * .67;
      const rows = [];
      for (let k = 0; k <= 9; k++) {
        const u = k / 9, w = .22 * (1 - .8 * u ** 5);
        const xx = mast[0] + sign * ((j - 1) * .58 + u ** 2 * 1.11);
        const y = mast[1] - length * u;
        const zz = mast[2] + Math.sin(u * 6.28) * .43;
        rows.push([[xx - w, y, zz], [xx + w, y, zz + .13]]);
      }
      ribbon(b, rows, [ivory, colors.red, jade][j]);
    }
  }
  const rotor = new Batch(), gleam = new Batch();
  windRose(rotor, gleam, colors);
  const wheel = rotor.mesh('Wind engine');
  wheel.add(gleam.mesh('Sail tips', true));
  wheel.scale.set(1.48, 1.48, 1);
  wheel.position.set(...hub);
  glow([0, hub[1], hub[2] + .89], day, 3.7, .67);

  const signal = new Batch(), pulses = new Batch();
  const loomCenter = [-6.89, 3.93, -9.44];
  signal.ring(origin, 1.67, .087, brass, origin, 32);
  signal.ring(origin, 1.47, .038, jade, origin, 32);
  const points = [];
  for (let i = 0; i < 7; i++) {
    const p = polar(origin, 1.18, i * TAU / 7 + HALF, .12);
    points.push(p);
    signal.beam(origin, p, .037, gold);
    signal.ring(p, .19, .04, brass, origin, 12);
    pulses.add(new THREE.IcosahedronGeometry(.114, 0), water, p);
  }
  for (let i = 0; i < points.length; i++) pulses.beam(points[i], points[(i + 2) % points.length], .018, water, 4);
  signal.column(origin, .32, .42, .38, 8, enamel, forward);
  star(pulses, [0, 0, .34], .32, day);
  const loom = signal.mesh('Signal loom');
  loom.position.set(...loomCenter);
  loom.add(pulses.mesh('Signal paths', true));
  glow([loomCenter[0], loomCenter[1], loomCenter[2] + .45], water, 2.43, .57);

  const primary = new Batch(), secondary = new Batch();
  drive(primary, 1.32, 18, colors);
  drive(secondary, .88, 12, colors);
  const gearCenter = [6.31, 3.59, -11.15];
  const main = primary.mesh('Clockwork drive'), follower = secondary.mesh('Faster pinion');
  main.position.set(...gearCenter);
  follower.position.set(7.85, 5.06, -11.22);
  b.beam([7.41, 2.07, -11.72], [7.85, 5.06, -11.7], .26, basalt);
  b.beam([7.85, 5.06, -11.7], [7.85, 5.06, -11.22], .19, brass);
  group.add(b.mesh('Windward buttresses'), lights.mesh('Beacon gallery', true), wheel, loom, main, follower);
  const items = [{ mesh: loom, focus: loomCenter }, { mesh: wheel, focus: hub }, { mesh: main, focus: gearCenter }];
  return {
    items,
    animate(time, selected, progress) {
      reveal(items, time, selected);
      const turn=TAU*THREE.MathUtils.smoothstep(progress,0,1);
      // Integrate the gust as two extra revolutions, then resume the
      // original angular velocity without a reset at the end of the gust.
      const gust=gate?.progress??0;
      wheel.rotation.z = -.34*time - TAU*2*gust - (selected===1 ? turn : 0);
      const driveTurn=selected===2 ? turn*2 : 0;
      main.rotation.z = .57 * time + driveTurn;
      follower.rotation.z = -.855 * time + .17 - 1.5*driveTurn;
      loom.rotation.z = .18 * Math.sin(time * .77) + (selected===0 ? turn : 0);
    },
  };
}

export function buildPeaks(id, kit) {
  return id === 'education' ? observatory(kit) : windHall(kit);
}

// The library faces the valley. Its annular floor and stacks leave an open
// flight lane to the reading desk and a skylight above the landing circle.
// One shared open volume. Curved leaves rise from the spine, with a
// flexible outer edge so each book can turn in a different part of the breeze.
function flyingBooks(Batch,group) {
  const b=new Batch();
  for(const side of [-1,1]){
    b.box([side*.66,.01,0],[1.36,.13,1.73],'#a63728',[0,0,side*.15]);
    b.box([side*.66,.095,0],[1.29,.07,1.62],day,[0,0,side*.15]);
    for(let i=0;i<3;i++){
      const leaf=[];
      for(let k=0;k<=9;k++){
        const u=k/9;
        const y=.14+.2*u+(.12+i*.087)*Math.sin(u*Math.PI*.78);
        leaf.push([-.8,.8].map(z=>[side*u*(1.31-i*.062),y,z]));
      }
      ribbon(b,leaf,['#d99854','#ffdb8f','#fff1bc'][i]);
    }
    for(let i=0;i<4;i++){
      const z=.29*i-.5;
      b.beam([side*.26,.36,z],[side*.68,.555,z],.016,'#a76a34',3);
    }
  }
  b.column([0,.06,0],.095,.095,1.77,7,'#bb5a22',forward);
  const source=b.mesh('Atlas',true),clock={value:0};
  const books=new THREE.InstancedMesh(source.geometry,source.material,10);
  books.name='Flight of the atlases';
  books.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,10,6),24);
  books.material.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;
    shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float flutter=sin(clock*3.3+float(gl_InstanceID)*1.93);
      transformed.y+=position.x*position.x*(.11+.12*flutter);`);
  };
  group.add(books);
  const pose=new THREE.Object3D();
  return time=>{
    clock.value=time;
    for(let i=0;i<books.count;i++){
      const u=(i/books.count+time*.036)%1;
      const phase=i*2.4+time*1.9;
      // Curl from the port stacks over the steps, then around the sun.
      const a=u*4.6-2.3;
      pose.position.set(10.1*Math.sin(a),5.3+11.7*u+.55*Math.sin(phase),
        10-16*Math.cos(a)+Math.sin(phase*.57));
      pose.rotation.set(.67+.13*Math.sin(phase),-.27*a,.37*Math.cos(phase*.7)+.18);
      pose.scale.setScalar(Math.min(1,u*12,(1-u)*12)*1.13);
      pose.updateMatrix();
      books.setMatrixAt(i,pose.matrix);
    }
    books.instanceMatrix.needsUpdate=true;
  };
}

function library({ Batch, colors, glow, group }, stone, lamps, shell) {
  const { gold, brass } = colors;
  const point = (angle, radius, y) => [radius * Math.sin(angle), y, -radius * Math.cos(angle)];
  const bay = Math.PI / 9;
  const bindings = ['#b14b36','#93633f','#254267','#417579','#6c3543','#9c854f','#603861'];
  const books = new Batch();
  // Books are shallow front faces. Thousands of separate volumes would
  // obscure one another except for the spines when viewed from the nave.
  const spine = (a, x, bottom, width, height, color, r) => {
    const p = (u,y) => [r*Math.sin(a)+u*Math.cos(a), y, -r*Math.cos(a)+u*Math.sin(a)];
    ribbon(books, [[p(x,bottom),p(x+width,bottom)], [p(x,bottom+height),p(x+width,bottom+height)]], color);
  };
  for (let i=-6; i<=6; ++i) {
    const a = i*bay, rot = [0,-a,0], at = (r,y) => point(a,r,y);
    const base = i<0 ? -35 : -28;
    stone.column(at(18,base/2),3.6,4.6,-base,7,'#20334a');
    stone.box(at(18.45,9.2), [6.62,20.5,1.65], '#271d2d', rot);
    shell.box(at(18.3,(base+20)/2), [6.68,20-base,2.4], night, rot);
    for (let row=0; row<12; row++) {
      const y = .18+1.56*row;
      stone.box(at(17.24,y), [6.27,.18,1.18], '#8b4735', rot);
      if (row%4===0) {
        stone.box(at(16.54,y), [5.97,.42,.48], '#62332a', rot);
        stone.box(at(16.24,y+.17), [5.84,.054,.13], brass, rot);
      }
      const seed=51*(i+7)+row*7;
      for (let j=0; j<14; j++) {
        const h=.7+.64*Math.abs(Math.sin(14.8*j+seed));
        const x=(j-7)*.39;
        spine(a,x,y+.09,.36,h,bindings[(seed*3+j*2+Math.floor(j*.7))%bindings.length],16.84);
        if((j+row)%3) spine(a,x,y+h-.12,.35,.053,'#d49c55',16.82);
      }
    }
    const phi=a-bay*.5;
    const pillar = (r,y)=>point(phi,r,y);
    stone.column(pillar(16.7,9.3),.47,.61,19,9,'#26334d');
    for (const y of [.34,6.43,12.66,18.9]) {
      stone.column(pillar(16.7,y),.91,.68,.73,8,gold);
      lamps.column(pillar(16.7,y+.39),.89,.89,.07,8,day);
    }
    stone.box(at(16.64,19.47),[6.16,1.55,2.83],enamel,rot);
    stone.box(at(15.24,19.93),[5.5,.36,.45],brass,rot);
    // Inclined rafters and a luminous bronze lip around the oculus.
    stone.beam(pillar(16.4,19.4),pillar(10.7,22.1),.33,gold);
    stone.beam(pillar(10.7,22.1),point(phi+bay,10.7,22.1),.41,brass);
    lamps.beam(pillar(10.42,21.94),point(phi+bay,10.42,21.94),.068,day);
    ribbon(stone,[[pillar(17,19.4),point(phi+bay,17,19.4)],
      [pillar(10.7,22.1),point(phi+bay,10.7,22.1)]],i%2?'#25455f':'#345466');
    if (i%2) {
      const p=(t,y)=>point(a+t,15.97,y);
      ribbon(stone,[[p(-.081,18.92),p(.081,18.92)], [p(-.081,14.3),p(.081,14.3)],
        [p(0,13),p(0,13)]], '#563369');
      for(const s of [-1,1]) stone.beam(p(s*.081,18.9),p(s*.081,14.26),.048,brass);
      star(lamps,at(15.77,15.83),.84,day);
    }
    if (i%2===0) {
      stone.beam(at(16.5,11),at(14.9,10.6),.12,gold);
      stone.beam(at(14.9,10.6),at(14.9,9.15),.045,gold);
      lamps.column(at(14.9,8.7),.37,.28,1.16,6,'#ffcd75');
      for(const y of [8.07,9.34]) stone.column(at(14.9,y),.37,.49,.2,6,brass);
      glow(at(14.53,8.7),'#ff9c3e',5.6,.91);
    }
  }
  // Extend the stacks along the approach, with amber vaults over the aisle.
  for (let i=0;i<4;i++) {
    const z=12+i*6.25;
    for (const s of [-1,1]){
      const x=14.7*s;
      stone.box([x,-5,z],[2,50,6.35],'#372538');
      shell.box([x,-5,z],[2.5,50,6.35],night);
      stone.column([x-s*1.4,8,z+3],.51,.72,24,8,'#463444');
      for(let row=0;row<12;row++){
        const y=row*1.56;
        stone.box([x-s*1.3,y,z],[1.35,.14,6.24],row%4?'#843c2e':brass);
        for(let k=0;k<14;k++){
          const h=.82+.55*Math.sin(row+k*2.5)**2, at=z+(k-7)*.409;
          const face=(z,y)=>[x-s*1.68,y,z];
          ribbon(books,[[face(at,y),face(at+.37,y)],[face(at,y+h),face(at+.37,y+h)]],
            bindings[(i+row*3+k*2)%bindings.length]);
        }
      }
      for(const y of [4,11,17]){
        lamps.column([s*12.25,y,z+3],.43,.31,1.13,7,'#ffdb86');
        stone.beam([x,y+1.1,z+3],[s*12.25,y+.63,z+3],.13,brass);
        glow([s*12.25,y,z+3],'#ff912b',5,.77);
      }
    }
    const rib=t=>[13.34*Math.cos(t*TAU/40),16+7*Math.sin(t*TAU/40),z+3];
    for(let k=0;k<20;k++) stone.beam(rib(k),rib(k+1),.27,brass);
    shell.box([0,22,z],[28,2,6.25],night);
  }
  stone.box([0,-3.12,15],[29,2,38],night);
  shell.box([0,-3.12,15],[29,2,38],night);
  for(let j=0;j<18;j++){
    stone.box([0,-2.07,j*1.88],[12,.18,1.85],j%2?'#522e43':'#652c44');
    for(const s of [-1,1])stone.box([5.42*s,-1.96,j*1.88],[.12,.06,1.9],brass);
  }
  group.add(books.mesh('Leather and gilt bindings',true));
  // A midnight half dome behind the skylight screens the higher windmill.
  for(let j=-7;j<7;j++){
    const a=bay*j;
    const vault=(t,angle)=>point(angle,17.5*Math.cos(t*HALF),19.5+11.5*Math.sin(t*HALF));
    const panels=[];
    for(let k=0;k<=6;k++){
      const u=vault(k/6,a),v=vault(k/6,a+bay);
      panels.push([u,v]);
      if(k)stone.beam(vault((k-1)/6,a),u,.13,brass);
    }
    ribbon(stone,panels,j%2?'#131e4a':'#192955');
    let prev;
    for(let k=0;k<7;k++){
      const v=vault(.14+k*.107,a+bay*(.5+.35*Math.sin(j*8+k*3.7)));
      v[0]*=.93;v[1]-=.56;v[2]*=.93;
      star(lamps,v,k%2?.103:.22,day);
      if(prev)lamps.beam(prev,v,.018,gold,3);
      prev=v;
    }
  }
  shell.column([0,25,0],6,17.5,12,16,night);
  for(const s of [-1,1])for(let j=0;j<6;j++){
    const p=[s*8,-1.08,5+j*5];
    stone.column(p,.34,.64,2,8,night);
    stone.column([p[0],0,p[2]],.68,.36,.43,8,brass);
    star(lamps,[p[0],.63,p[2]],.53,day);
    glow([p[0],.63,p[2]],'#ff9833',4,.68);
  }
  // A walkable-width helix with a continuous inner handrail.
  for(let j=0;j<57;j++){
    const t=j/56, a=-2.49+1.78*t, y=12.6*t;
    const at = (r,h)=>point(a,r,y+h);
    stone.box(at(13.67,-.02), [ .56,.27,3.54 ], '#365781',[0,-a,0]);
    stone.box(at(11.88,-.05), [.55,.24,.15],brass,[0,-a,0]);
    const next = (r,h)=>point(a+1.78/56,r,y+h+.225);
    stone.beam(at(11.88,1.36),next(11.88,1.36),.132,brass);
    stone.beam(at(12,-.16),next(12,-.16),.14,gold);
    if (!(j%4)) stone.beam(at(11.88,0),at(11.88,1.36),.065,brass);
    if (!(j%3)) shell.box(at(13.67,.44),[1.53,2.23,3.67],night,[0,-a,0]);
  }
  // Hanging heliocentric model. Inclined rings and moons turn independently.
  const center = [0,13.64,-11.35], planets=[];
  lamps.add(new THREE.IcosahedronGeometry(1.62,1),'#ffdc76',center);
  glow([0,13.64,-9.86],'#ffa727',10,.97);
  for(const [r,tilt,roll,shade] of [[3.4,.77,.72,'#ea7750'],[5.32,1.14,-.49,'#e2ba68'],[7.4,1.25,.21,'#4fd1c7']]){
    const orbit=new THREE.Group();
    orbit.position.fromArray(center);
    orbit.rotation.set(tilt,0,roll,'ZXY');
    const b=new Batch();
    b.ring(origin,r,.085,brass,origin,68);
    b.add(new THREE.IcosahedronGeometry(r*.103,1),shade,[r,0,0]);
    b.ring([r,0,0],r*.14,.048,brass,[.85,0,-.4],32);
    const ring=b.mesh('Orrery orbit');
    orbit.add(ring);group.add(orbit);
    planets.push(ring);
    shell.ring(center,r,.11,gold,[tilt,0,roll,'ZXY'],32);
  }
  shell.add(new THREE.IcosahedronGeometry(1.64,0),night,center);
  const turnPages=flyingBooks(Batch,group);
  const tracers=new Batch();
  for(let i=0;i<86;i++){
    const a=i*2.4;
    star(tracers,[10.8*Math.sin(a),7+i%15,-11*Math.cos(a)],.052+.072*(i%3),day);
  }
  const dust=tracers.mesh('Astral dust',true);
  group.add(dust);
  return time=>{
    planets.forEach((p,i)=>{p.rotation.z=time*.61/(i+1)+i*2.91;});
    turnPages(time);
    dust.rotation.y=.19*time;
    dust.position.y=.5*Math.sin(time*1.5);
    dust.material.color.setScalar(.74+.26*Math.sin(time*3));
  };
}

// Twin suspension spans descend into the cloud belt. Keep the crown of
// each span below the approach and the side towers outside the wing lane.
function suspensionBridge(stone, lamps, shell, a, b, colors) {
  const dx=b[0]-a[0], dz=b[2]-a[2], length=Math.hypot(dx,dz);
  const X=dz/length, Z=-dx/length, steps=Math.ceil(length/.67);
  const point=(i,w,h)=>{
    const t=i/steps;
    return [a[0]+t*dx+w*X, a[1]+t*(b[1]-a[1])-13.8*t*(1-t)+h, a[2]+t*dz+w*Z];
  };
  for(let i=0;i<steps;i++) {
    stone.box(point(i+.5,0,0),[2.54,.21,length/steps-.042],i%3?'#a76036':'#734033',[0,Math.atan2(dx,dz),0]);
    shell.beam(point(i,0,0),point(i+1,0,0),1.05,night,4);
    for(const s of [-1,1]) {
      for(const y of [0,1.31]) stone.beam(point(i,s*1.14,y),point(i+1,s*1.14,y),.082,colors.gold,4);
      if (!(i%4)){
        stone.beam(point(i,s*1.14,-.3),point(i,s*1.14,1.6),.086,night,5);
        lamps.column(point(i,s*1.14,1.59),.13,.13,.27,5,day);
      }
    }
  }
}

function cloudBelt({Batch,group}){
  // Fading clouds of faceted ice-blue vapour, all in one translucent pass.
  const clouds = new Batch();
  for(let j=0;j<105;j++){
    const a=j*2.4, r=17+31*(j%11)/11;
    // Keep the southern cloud edge out of the neighbouring library.
    if (r*Math.cos(a)<-13) continue;
    clouds.add(new THREE.IcosahedronGeometry(1,1),'#ffffff',
      [r*Math.sin(a),-13+6*Math.sin(3*j),r*Math.cos(a)],
      [0,j,0],[7.5+2.7*Math.sin(j),3+1.8*Math.cos(j),6.7]);
  }
  const mesh=clouds.mesh('Cloud inversion',true);
  mesh.material.dispose();
  mesh.material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 vNormal;
      varying vec3 vEye;
      varying float vHeight;
      void main() {
        vNormal=normalMatrix*normal;
        vHeight=position.y;
        vec4 p=modelViewMatrix*vec4(position,1.0);
        vEye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader:`
      varying vec3 vNormal;
      varying vec3 vEye;
      varying float vHeight;
      void main() {
        float h=smoothstep(-22.0,-3.0,vHeight);
        float edge=smoothstep(0.0,0.81,dot(normalize(vEye),normalize(vNormal)));
        float fade=smoothstep(2.0,8.0,length(vEye));
        vec3 rgb=mix(vec3(0.033,0.094,0.218),vec3(0.49,0.88,0.98),h*h);
        gl_FragColor=vec4(rgb,edge*fade*.69);
        #include <colorspace_fragment>
      }
    `
  });
  group.add(mesh);
  return mesh;
}

// Tapered streamlines spiral around the mill. Each gust is a short
// travelling highlight on a fixed ribbon, with no per-frame geometry edits.
function windTrails({group,Batch},clock) {
  const air=new Batch();
  for(let i=0;i<13;i++){
    const rows=[];
    for(let k=0;k<=80;k++){
      const u=k/80, a=TAU*u+i*.27, r=10+i*.87;
      const h=7.4+i*.49+Math.sin(2*a)*1.24;
      const y=i<5?-4+i*.43+Math.sin(a)*1.41:h+3*Math.sin(a+.6);
      const p=offset=>[r*Math.cos(a),y+offset,-9+r*.63*Math.sin(a)];
      rows.push([p(0),p(.055+.047*(i%4))]);
    }
    ribbon(air,rows,'#c0f8ff');
  }
  const gust=air.mesh('Circling winds',true);
  gust.material.transparent=true;
  gust.material.depthWrite=false;
  gust.material.blending=THREE.AdditiveBlending;
  gust.material.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;
    shader.vertexShader='uniform float clock; varying float gust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float band=float(gl_VertexID/480);
      float t=float((gl_VertexID%480)/6)/80.;
      gust=pow(.5+.5*cos(6.283185*(t+band*.31-clock*(.17+.03*mod(band,3.)))),9.);
      transformed.y+=.47*sin(position.x*.24-clock+band);`);
    shader.fragmentShader='varying float gust;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a*=.32*gust;\n#include <opaque_fragment>');
  };
  group.add(gust);

  const gull=new Batch();
  for(const side of [-1,1]){
    ribbon(gull,[[[0,0,-.42],[0,0,.18]],[[side*.57,.32,-.2],[side*.57,.31,.08]],
      [[side*1.23,.14,.31],[side*1.23,.14,.31]]],'#ffffec');
  }
  gull.add(new THREE.OctahedronGeometry(1),'#c7ecf9',origin,origin,[.17,.14,.62]);
  const source=gull.mesh('Gull',true);
  const flock=new THREE.InstancedMesh(source.geometry,source.material,9);
  flock.name='Thermal riders';
  flock.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,13,-7),38);
  flock.material.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;
    shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float beat=clock*6.+float(gl_InstanceID);
      transformed.y+=abs(position.x)*sin(beat)*(.26+.21*cos(beat*.18));`);
  };
  group.add(flock);
  const pose=new THREE.Object3D();
  return t=>{
    for(let i=0;i<flock.count;i++){
      const a=t*.215+i*.132+.42;
      const r=i<5?24+i:28-(i-4)*1.6;
      pose.position.set(r*Math.cos(a),12.5+.59*i+1.24*Math.sin(a*2+i*.45),-7-15*Math.sin(a));
      pose.rotation.set(.07,a,.24+.13*Math.cos(a+i),'YXZ');
      pose.updateMatrix();
      flock.setMatrixAt(i,pose.matrix);
    }
    flock.instanceMatrix.needsUpdate=true;
  };
}

function windward(kit, stone, lamps, shell){
  const {Batch,colors,group}=kit;
  const cloth=new Batch();
  const clouds=cloudBelt(kit.exterior);
  for(const s of [-1,1]){
    // Jagged flanks frame the open span under the sails.
    const flankZ=s===1 ? -8 : -15;
    for(let j=0;j<10;j++){
      const a=j*2.45,x=s*(14.5+Math.sin(a)*2.9),z=flankZ+Math.cos(a)*4.4;
      const h=3.2+Math.sin(j*4.8+s)*3.6;
      stone.column([x,h-16,z],.68,4.47,32,5,j%2?'#355574':'#23465c',[0,a,.07*s]);
      stone.column([x-s*1.11,h+.37,z],.16,.71,1.68,5,'#598574');
    }
    shell.column([s*14,-13,flankZ],3.3,8,35,7,night);
    const towers = [
      [s*9.6,-1.03,-5.7],
      [s*22,s===1 ? 4 : 1.85, 4+s*3],
      [s*28,s===1 ? 1 : 7.2,23-s*2],
    ];
    for (let i=1;i<towers.length;i++) {
      const [x,y,z]=towers[i];
      const depth=i===2?107:82;
      const at=(h)=>[x,y+h,z];
      // Irregular fluted spires anchored deep in the mountainside.
      stone.column(at(-depth/2),2.66,7.66,depth,7,'#26384c');
      shell.column(at(-depth/2),3.23,8,depth,7,night);
      for(let k=0;k<8;k++) {
        const a=TAU*k/8, drop=1.86+3.8*Math.sin(k+i)**2;
        const r=2.4+1.3*Math.sin(k*4)**2;
        stone.column([x+r*Math.cos(a), y-12-drop,z+r*Math.sin(a)],.58,2.6,24,5,
          ['#335368','#487080','#1f384e','#3c6271'][k%4],[.074*Math.sin(a),a,-.074*Math.cos(a)]);
        for(let j=0;j<4;j++) {
          stone.add(new THREE.OctahedronGeometry(1),j%2?'#488960':'#87aa5c',
            [x+(r-.26)*Math.cos(a),y-drop-.24,z+(r-.26)*Math.sin(a)],
            [.69,a+j,.3],[.41,1.2,.29]);
        }
      }
      for(const [h,r,tint] of [[-.74,2.96,colors.gold],[-.42,3.11,night],[-.15,3.14,'#3f706b']]){
        stone.column(at(h),r,r+.06,.31,9,tint);
      }
      stone.column(at(3.26),.115,.23,6.8,8,colors.brass);
      lamps.add(new THREE.OctahedronGeometry(.34),day,at(6.78),origin,[.91,1.93,.91]);
      shell.column(at(3.26),.15,.26,6.8,6,night);
      for(const [j,tint] of ['#df3526','#f49c29'].entries()){
        const strips=[];
        for(let k=0;k<=18;k++){
          const u=k/18, w=(1-u**3)*(j?.37:.77);
          const p=h=>[x+u*(j?5.5:7.8),y+5.61-1.13*j+h+.86*u,z+.27*u];
          strips.push([p(-w),p(w)]);
        }
        ribbon(cloth,strips,tint);
      }
      suspensionBridge(stone,lamps,shell,towers[i-1],towers[i],colors);
    }
  }
  // Each flag's local displacement is pinned at its mast.
  const flags=cloth.mesh('Wind pennants',true);

  const timer={value:0};
  const glide=windTrails(kit,timer);
  flags.material.onBeforeCompile=shader=>{
    shader.uniforms.timer=timer;
    shader.vertexShader='uniform float timer;\n'+shader.vertexShader.replace('#include <begin_vertex>',[
      'int k=gl_VertexID;',
      'float u=float((k%108)/6)+(k%6==2||k%6>3?1.:0.);',
      'float phase=.47*u+position.z*.53-timer*4.3;',
      'vec3 transformed=position+vec3(0.,u*.038*sin(phase),u*.056*cos(phase*.78));'
    ].join('\n'));
  };
  group.add(flags);
  shell.column([0,9.58,-11.93],7.56,7.56,.56,20,night,forward);
  return time=>{
    glide(time);
    clouds.position.x=4.8*Math.sin(time*.15);
    clouds.position.y=1.2*Math.cos(time*.26);
    timer.value=time;
  };
}

export function buildMountain(id,kit,colliders){
  const {Batch,group}=kit;
  const stone=new Batch(),lamps=new Batch(),shell=new Batch();
  const animate=(id==='education'?library:windward)(kit,stone,lamps,shell);
  const walls=shell.mesh(id+' approach collision');
  walls.visible=false;
  group.add(stone.mesh(id+' approach'),lamps.mesh(id+' illumination',true),walls);
  colliders.push(walls);
  return animate;
}
