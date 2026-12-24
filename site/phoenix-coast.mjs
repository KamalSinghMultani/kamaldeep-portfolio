import * as THREE from './vendor/three.module.min.js';

const { PI, sin, cos } = Math;
const tau = PI * 2;
const midnight = '#102338', blue = '#1d5264', lapis = '#27788a';
const bronze = '#985332', gold = '#e4ac59', gilt = '#ffe19b', cream = '#fff2c1';
const jade = '#35bdb4', aqua = '#84fdef', amber = '#ffab4e', vermilion = '#bd3d36';
const front = [PI / 2, 0, 0];
const polar = ([x, y, z], r, a) => [x + r * cos(a), y + r * sin(a), z];
const offset = ([x, y, z], dz) => [x, y, z + dz];

// Goldsmithing is split into folded faces so the ridges catch light independently.
function faces(batch, color, triangles) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flat(), 3));
  batch.add(geometry, color, [0, 0, 0]);
}

function diamond(batch, center, length, width, depth, color, angle = 0) {
  batch.add(new THREE.OctahedronGeometry(1), color, center, [0, 0, angle], [width, length, depth]);
}

function rose(batch, center, radius, count, width, spin = 0) {
  for (let i = 0; i < count; i++) {
    const a = spin + tau * i / count;
    const tip = polar(center, radius * (i % 2 ? .62 : 1), a);
    const base = offset(center, radius * .095);
    const left = polar(center, width, a + PI / 2);
    const right = polar(center, width, a - PI / 2);
    faces(batch, i % 2 ? jade : gilt, [base, tip, left]);
    faces(batch, i % 2 ? blue : bronze, [base, right, tip]);
  }
}

// Each feather is a pair of cambered vanes, punctuated with small diagonal
// notches. A twisted tip gives each wing a scalloped edge against the sky.
function feather(batch, root, tip, width, curve, palette) {
  const a = new THREE.Vector3(...root), b = new THREE.Vector3(...tip);
  const normal = new THREE.Vector3(a.y - b.y, b.x - a.x, 0).normalize();
  const point = (t, side) => {
    const bend = sin(PI * t);
    const spread = width * Math.pow(Math.max(0, bend), .7);
    return a.clone().lerp(b, t).addScaledVector(normal, side * spread + curve * bend)
      .add(new THREE.Vector3(0, 0, (1 - Math.abs(side)) * spread * .55)).toArray();
  };
  for (let i = 0; i < 7; i++) {
    const t = i / 7, end = (i + 1) / 7;
    for (const side of [-1, 1]) {
      const edge = point(t, side * (i > 1 && i < 6 ? .85 : 1));
      const next = point(end, side);
      faces(batch, palette[side < 0 ? 0 : 1], [point(t, 0), edge, next, next, point(end, 0), point(t, 0)]);
    }
    batch.beam(point(t, 0), point(end, 0), width * .043 + .008, palette[2], 4);
  }
}

function pendant(frame, light, x, y, z, length, size = 1) {
  const base = y - length;
  frame.beam([x, y, z], [x, base, z], .026, gold, 4);
  frame.column([x, base, z], .065 * size, .32 * size, .24 * size, 6, bronze);
  light.column([x, base - .37 * size, z], .265 * size, .19 * size, .51 * size, 6, cream);
  frame.column([x, base - .68 * size, z], .265 * size, .085 * size, .19 * size, 6, gold);
  diamond(frame, [x, base - 1.03 * size, z], .35 * size, .08 * size, .08 * size, vermilion);
}

function attach(parent, name, metal, light) {
  const body = metal.mesh(name);
  parent.add(body);
  if (light) body.add(light.mesh(name + '-inlay', true));
  return body;
}

function wingPair(b, z) {
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const start = [sign * (2.35 + .16 * i), 2.7 + .39 * i, z + .22];
      const end = [sign * (8.9 + .22 * i - .13 * i ** 2), 2.55 + i * 1.54, z - .14 * i];
      feather(b, start, end, .63, -sign * (1.01 - i * .085), [i % 2 ? lapis : blue, midnight, gold]);
    }
    for (let i = 0; i < 5; i++) {
      feather(b, [sign * 2.33, 2.82 + .42 * i, z + .49], [sign * (7.55 - .33 * i), 3.28 + 1.44 * i, z + .44],
        .45, -.75 * sign, [i % 2 ? gold : bronze, i % 2 ? bronze : gold, gilt]);
    }
  }
}

function starAtlas(kit) {
  const { Batch, group } = kit;
  const mount = new Batch(), inlay = new Batch();
  const center = [-5.83, 3.32, -7.76];
  mount.column(offset(center, -.16), 1.95, 1.78, .32, 32, blue, front);
  mount.column(center, 1.77, 1.77, .074, 36, midnight, front);
  for (const radius of [.69, 1.29, 1.72, 1.92]) {
    mount.ring(offset(center, .05), radius, radius > 1.71 ? .052 : .016, gold, [0,0,0], 44);
  }
  const stars = [[-1.26,.12],[-.83,.76],[-.46,.36],[.04,.02],[.78,.25],[1.22,-.38],[.53,-.79],[-.03,-.42],[-.46,.36]];
  stars.forEach(([dx, dy], i) => {
    const p = [center[0] + dx, center[1] + dy, center[2] + .11];
    if (i) inlay.beam([center[0] + stars[i-1][0], center[1] + stars[i-1][1], p[2]], p, .022, jade, 4);
    rose(inlay, p, i % 3 ? .126 : .227, 8, .048);
  });
  for (let i = 0; i < 36; i++) {
    const a = tau * i / 36;
    mount.beam(polar(offset(center,.07), 1.61, a), polar(offset(center,.07), i%3 ? 1.53 : 1.42, a), .018, gold, 4);
  }
  return {mesh: attach(group, 'Mariner’s star atlas', mount, inlay), focus: center};
}

function goldenQuill(kit) {
  const { Batch, group } = kit;
  const vane = new Batch(), inlay = new Batch();
  const focus = [5.77, 3.31, -7.66];
  const tip = [7.13, 5.65, -7.82];
  feather(vane, [4.76, .84, -7.82], tip, 1, .27, [bronze, gold, gilt]);
  feather(vane, [5.05, 1.59, -7.51], [6.96, 5.47, -7.61], .80, .24, [blue, lapis, aqua]);
  for (let side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const y = 1.82 + i * .35, x = 5.18 + i * .14;
    vane.beam([x,y,-7.23], [x + side * (.48 + .08 * i),y + .58 - .15 * side,-7.35], .023, gold, 4);
  }
  for (const [r, color, z] of [[.68,gilt,-7.16],[.54,midnight,-7.12],[.36,jade,-7.08],[.23,aqua,-7.04]]) {
    diamond(inlay,[6.18,4.12,z],r,.65*r,.055,color,-.41);
  }
  return {mesh: attach(group, 'Phoenix plume', vane, inlay), focus};
}

function moonGate(kit) {
  const { Batch, group, glow } = kit;
  const frame = new Batch(), jewels = new Batch();
  const z = -12.4;
  const center = [0, 6, z];
  wingPair(frame, z - .6);
  // The inner and outer arcs meet at the two horns, with a raised gold seam.
  const arc = (t, edge) => {
    const angle = PI * (.73 + 1.54 * t);
    return polar(offset(center, edge === .5 ? .42 : 0), 5.66 - edge * 1.58 * sin(t * PI), angle);
  };
  for (let i = 0; i < 56; i++) {
    const t = i/56, u = (i + 1)/56;
    for (const edge of [0, 1]) {
      faces(frame, edge ? bronze : gold, [arc(t,edge), arc(t,.5), arc(u,.5), arc(t,edge), arc(u,.5), arc(u,edge)]);
      frame.beam(arc(t,edge), arc(u,edge), .064, gilt, 5);
    }
    if (i % 3 === 1) diamond(jewels, offset(arc(t,.5),.04), .14,.093,.08,aqua,PI * (.23 + 1.54*t));
  }
  for (const sign of [-1, 1]) {
    frame.column([sign*5.85, .53, -7.98], 1, 1.36, 1.08, 8, midnight);
    frame.column([sign*5.85, 1.12, -7.98], 1.04, 1.11, .14, 8, gold);
    frame.beam([sign*5.85, .5, -7.98],[sign*5.85, 3.28, -8.21],.19,bronze);
    frame.beam([sign*3.7, 10.24, z], [sign*1.83, 8.85,z+.6], .037, gilt);
    for (let i = 0; i < 3; i++) {
      const x = sign * (6.3 + 1.24 * i);
      const y = 9.28 - i*1.15;
      pendant(frame, jewels, x, y, z + .42, 1.01 + i*.44, .91);
      glow([x,y - 1.35 - i*.44,z+.75],amber,1.73,.53);
    }
  }
  frame.column([0, .52, z], 2.65, 3.3, 1.08, 12, midnight);
  frame.column([0, 1.08, z], 2.58, 2.73, .145, 12, gold);
  attach(group, 'Moon gate and carved wings', frame, jewels);

  const dial = new Batch(), stars = new Batch();
  for (const r of [3.72,3.59,3.18,2.87,1.07,.58]) {
    dial.ring([0,0,0],r,r===3.72?.116:.052,r===2.87?jade:gold,[0,0,0],64);
  }
  for (let i = 0; i < 72; i++) {
    const angle = tau*i/72;
    dial.beam(polar([0,0,0],3.56,angle),polar([0,0,0],i%3 ? 3.41 : 3.21,angle),.027,i%3?jade:gilt,4);
    if (!(i%9)) diamond(stars,polar([0,0,.06],3.16,angle),.23,.13,.125,cream,angle-PI/2);
  }
  rose(dial,[0,0,.15],2.96,16,.34);
  rose(stars,[0,0,.49],.78,8,.145);
  diamond(stars,[0,0,.6],.36,.27,.17,aqua);
  const needle = attach(group,'Celestial compass',dial,stars);
  needle.position.set(0,6,z+.56);
  const star = glow([0,6,z+1.4],aqua,3.3,.75);
  const items = [{mesh:needle,focus:[0,6,z+1.1]},starAtlas(kit),goldenQuill(kit)];
  return {items, animate(time,selected,progress,variation) {
    const t=Math.min(1,Math.max(0,progress)*2);
    const ease=t*t*(3-2*t);
    const turn=variation ? variation-1+ease : 0;
    needle.rotation.z = selected===0 ? PI/2-turn*tau/3 : .15*sin(.49*time);
    star.material.opacity = .56 + .16*sin(2.2*time);
    items[1].mesh.children[0].material.color.setScalar(selected===1 ? 1+sin(PI*t)*2 : 1);
    items[2].mesh.position.y = .11*sin(time*1.4)+(selected===2 ? .61*sin(PI*t) : 0);
  }};
}

// The lantern roof sweeps upward at its eight hips. Tiles follow the curve,
// exposing a brass undersurface where the eaves turn up at the corners.
export function tiledRoof(batch, y, z, radius, height) {
  const steps = 8;
  const tile = (i, t) => {
    const a = tau * i / (8 * steps) + PI / 8;
    const corner = Math.abs(2 * (i % steps) / steps - 1);
    const r = radius * (.15 + .85 * t) * (.91 + .09*corner**2);
    return [r * cos(a), y + height * ((1 - t)**2 + .28 * corner**3 * t**2), z + r * sin(a)];
  };
  for (let i = 0; i < 64; i++) {
    for (let j = 0; j < 5; j++) {
      const a=tile(i,j/5), b=tile(i+1,j/5), c=tile(i+1,(j+1)/5), d=tile(i,(j+1)/5);
      faces(batch, i%2 ? blue : lapis, [a,b,c,a,c,d]);
      if (i%8 === 0) batch.beam(a,d,.092,gold,5);
      else if (i%2 === 0) batch.beam(a,d,.033,midnight,4);
      if (j === 4) {
        batch.beam(c,d,.103,gold,6);
        const under = p => [p[0], p[1]-.29,p[2]];
        faces(batch, bronze,[c,d,under(c),under(c),d,under(d)]);
      }
    }
  }
}

function sail(batch, sign, x, y, z, length, height) {
  const cloth = (u,v) => [x + sign*length*u*(.75+.25*v), y - height*(v+.33*u-.13*u*v) + .34*sin(PI*u),
    z + .48*sin(PI*u)*sin(v*PI) - .28*u];
  for (let i=0;i<8;i++) for(let j=0;j<5;j++) {
    const a=cloth(i/8,j/5), b=cloth((i+1)/8,j/5), c=cloth((i+1)/8,(j+1)/5), d=cloth(i/8,(j+1)/5);
    faces(batch,j===4 || i===7 ? gold : j===3 ? vermilion : '#902b34',[a,b,c,a,c,d]);
    if (!j) batch.beam(a,b,.047,gold,5);
    if (j===4) batch.beam(d,c,.037,bronze,5);
  }
}

function semaphore(kit) {
  const { Batch,group } = kit;
  const lines=new Batch(), stars=new Batch();
  const center=[-6.33,3.44,-8.32];
  for (const side of [-1,1]) {
    const hub=polar(center,.74,side<0?PI:0);
    lines.ring(hub,1.02,.132,side>0?gold:jade,[0,side*.43,0],36);
    diamond(stars,offset(hub,.13),.29,.16,.17,side>0?cream:aqua);
    lines.beam([hub[0],4.46,hub[2]],[hub[0],5.53,hub[2]],.029,gold,4);
    pendant(lines,stars,hub[0],2.42,hub[2],.47,.65);
  }
  lines.beam([-8.49,5.53,-8.32],[-4.24,5.53,-8.32],.092,gold);
  return {mesh:attach(group,'The linked signal rings',lines,stars),focus:center};
}

function dispatch(kit) {
  const {Batch,group} = kit;
  const letters=new Batch(),light=new Batch();
  const focus=[6.23,3.25,-8.4];
  for (const sign of [-1,1]) {
    const fold = (x, y, z) => [focus[0]+sign*x,focus[1]+y,focus[2]+z];
    faces(letters,sign===1?gilt:cream,[fold(0,0,.35),fold(2.22,1.52,-.22),fold(.39,-.66,.24)]);
    faces(letters,sign===1?gold:bronze,[fold(.39,-.66,.24),fold(2.22,1.52,-.22),fold(.79,-.17,-.25)]);
    faces(letters,cream,[fold(0,0,.35),fold(.39,-.66,.24),fold(0,-1.26,.31)]);
    for(let i=0;i<3;i++){
      const start=fold(.16+i*.17,-.42-i*.26,-.24);
      const tip=fold(2.08-i*.19,.7-i*.62,-.6);
      feather(letters,start,tip,.21,-.11*sign,[jade,blue,gilt]);
    }
  }
  // Keep the seal within the picking ray throughout the letter’s bob.
  diamond(light,offset(focus,.48),.44,.34,.14,vermilion);
  return {mesh:attach(group,'Winged dispatch',letters,light),focus};
}

function beacon(kit) {
  const {Batch,group,glow}=kit;
  const stone=new Batch(), highlights=new Batch();
  const z=-15.82;
  const ledge=(y,r1,r2,h,color)=>stone.column([0,y,z],r1,r2,h,16,color);
  // The shoreline here drops below the sea. A battered stone tower runs
  // down into the sand, with slit windows facing the approach from the reef.
  ledge(-19, 3.32, 4.89, 37, midnight);
  for (let tier = 0; tier < 6; tier++) {
    const y = -3.5 - 5.92 * tier;
    const radius = 3.51 + tier * .25;
    ledge(y, radius + .18, radius + .18, .42, blue);
    ledge(y + .24, radius + .16, radius + .16, .085, gold);
    for (let i = 0; i < 8; i++) {
      const a = (i + .5) * PI / 4;
      const position = [(radius + .073) * sin(a), y - 2.5, (radius + .073) * cos(a) + z];
      stone.box(position, [.64, 2.51, .33], bronze, [0, a, 0]);
      highlights.box(position, [.29, 1.87, .39], (i + tier) % 3 ? amber : cream, [0, a, 0]);
    }
  }
  ledge(-.28,2.91,4.14,2.04,midnight);
  ledge(.78,3.18,3.12,.24,gold);
  ledge(1.86,2.34,2.86,2.05,blue);
  ledge(2.88,3.01,2.55,.36,bronze);
  ledge(3.13,3.18,3.04,.16,gilt);
  ledge(3.33,2.76,3.18,.3,midnight);
  for (let i=0;i<8;i++) {
    const a = i*PI/4 + PI/8;
    const at = (radius,y) => [radius*cos(a),y,z+radius*sin(a)];
    stone.column(at(2.53,5.43),.1,.155,4.02,8,bronze);
    for(const y of [3.69,7.31]) stone.column(at(2.53,y),.211,.22,.31,8,gold);
    stone.beam(at(2.52,6.66),at(3.8,7.72),.121,bronze);
    stone.beam(at(2.16,2.8),at(3.1,.58),.144,gold);
    const [x,y0,z0]=at(4.12,8.21);
    pendant(stone,highlights,x,y0,z0,.71,.86);
    if (i<4) glow([x,y0-1.05,z0+.16],amber,1.84,.42);
  }
  tiledRoof(stone,7.68,z,4.55,2.35);
  ledge(9.67,1.66,1.91,1.04,midnight);
  tiledRoof(stone,10.03,z,3.02,1.99);
  ledge(12.11,.25,.92,.72,gold);
  ledge(12.99,.03,.29,1.26,bronze);
  diamond(highlights,[0,13.74,z],.62,.28,.28,cream);
  for(const sign of [-1,1]){
    const x=sign*7.61;
    const mastZ=-10.56;
    stone.column([x,4.98,mastZ],.111,.234,10.15,8,midnight);
    stone.column([x,.73,mastZ],.44,.82,1.55,8,blue);
    for(const height of [1.36,5.71,9.05,9.82]) stone.column([x,height,mastZ],.23,.26,.15,8,gold);
    diamond(highlights,[x,10.41,mastZ],.52,.19,.19,aqua);
    sail(stone,sign,x,9.57,mastZ,2.98,3.35);
    stone.beam([x,9.31,mastZ],[sign*3.94,7.84,z+1.55],.034,gold);
    stone.beam([x,8.61,mastZ],[sign*5.75,.72,-8.64],.037,bronze);
    stone.beam([x,5.69,mastZ],[sign*7.61,5.49,-8.32],.084,gold);
    stone.column([sign*6.24,.39,-8.42],1.26,1.52,.93,8,midnight);
    stone.column([sign*6.24,.91,-8.42],1.14,1.29,.12,8,gold);
  }
  attach(group,'The keepers’ lantern house',stone,highlights);
  const lens=new Batch(), glass=new Batch();
  for (let i=0;i<11;i++) {
    const rise=(i-5)*.278;
    const r=1.36+.48*cos(rise);
    glass.column([0,rise,0],r-.17,r,.253,24,i%2?cream:'#ffcf77');
    lens.column([0,rise-.129,0],r+.018,r+.018,.033,24,bronze);
  }
  for (const sign of [-1,1]) {
    lens.column([0,1.55*sign,0],1.62,1.62,.19,20,gold);
    lens.column([0,1.74*sign,0],.86,1.16,.21,16,blue);
    for(let i=0;i<3;i++){
      const a=sign*PI/2+i*PI/10;
      lens.beam([1.54*cos(a),-1.57,1.54*sin(a)],[1.99*cos(a),0,1.99*sin(a)],.066,midnight);
      lens.beam([1.54*cos(a),1.57,1.54*sin(a)],[1.99*cos(a),0,1.99*sin(a)],.066,midnight);
    }
  }
  const lantern=attach(group,'Fresnel signal',lens,glass);
  lantern.position.set(0,5.44,z);
  const light=glow([0,5.45,z+2.11],'#ffc153',8,.68);
  const items=[{mesh:lantern,focus:[0,5.44,z+1.8]},semaphore(kit),dispatch(kit)];
  return {items,animate(time,selected){
    lantern.rotation.y=time*.57;
    light.material.opacity=.45+.28*Math.pow(Math.max(0,cos(time*1.14)),5) + (selected === 0 ? .16 : 0);
    items[2].mesh.position.y=.15*sin(time*1.9);
  }};
}

export function buildCoast(id, kit) {
  return id === 'about' ? moonGate(kit) : beacon(kit);
}
