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
  return { items, animate(time, selected) {
    orbit.rotation.z = time * .24;
    orbit.rotation.x = .12 * Math.sin(time * .63);
    items[0].mesh.position.y = 3.34 + .07 * Math.sin(time * 1.4);
    items[2].mesh.rotation.z = .055 * Math.sin(time * .63);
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
      const width = .225 * Math.sin(Math.PI * u ** 1.38) + .026;
      rows.push([
        polar(origin, radius, angle - width, -.25 * u),
        polar(origin, radius, angle - .045, .3 * Math.sin(Math.PI * u)),
        polar(origin, radius, angle + width, .26 * u),
      ]);
    }
    ribbon(b, rows.map(row => [row[0], row[1]]), i % 2 ? '#158b8d' : '#ab3929');
    ribbon(b, rows.map(row => [row[1], row[2]]), i % 2 ? '#55cdb7' : '#e58546');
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

function windHall({ Batch, colors, group, glow }) {
  const b = new Batch(), lights = new Batch();
  const { brass, gold, jade, slate, basalt, ivory } = colors;
  buttresses(b, colors, false);
  const hub = [0, 6.36, -11.93];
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
    animate(time, selected) {
      reveal(items, time, selected);
      wheel.rotation.z = -.34 * time;
      main.rotation.z = .57 * time;
      follower.rotation.z = -.855 * time + .17;
      loom.rotation.z = .18 * Math.sin(time * .77);
    },
  };
}

export function buildPeaks(id, kit) {
  return id === 'education' ? observatory(kit) : windHall(kit);
}
