import * as T from './vendor/three.module.min.js';

const { PI, sin, cos } = Math;
const TAU = PI * 2;
const front = [PI / 2, 0, 0];
const gold = '#efb65f', bronze = '#97562d', black = '#132036', wood = '#663237';
const ivory = '#ffe9b8', teal = '#148e91', mint = '#7df4dc', amber = '#ffbb54';
const jade = '#154958', red = '#a32c32', scarlet = '#db4638';

function mount(parent, batch, name, unlit = false) {
  const mesh = batch.mesh(name, unlit);
  parent.add(mesh);
  return mesh;
}

function patch(batch, color, a, b, c, d) {
  const triangles = new T.BufferGeometry();
  const xyz = d ? [...a, ...b, ...c, ...a, ...c, ...d] : [...a, ...b, ...c];
  triangles.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  batch.add(triangles, color, [0, 0, 0]);
}

function disc(b, point, radius, depth, color, sides = 32) {
  b.column(point, radius, radius, depth, sides, color, front);
}

function compass(b, x, y, z, r, count, color) {
  const pt = (a, radius) => [x + sin(a) * radius, y + cos(a) * radius, z];
  for (let i = 0; i < count; ++i) {
    const a = i * TAU / count;
    const tip = pt(a, r * (i % 2 ? .73 : 1));
    const center = [x, y, z + r * .09];
    patch(b, color, center, pt(a - PI / count, r * .34), tip);
    patch(b, bronze, center, tip, pt(a + PI / count, r * .34));
  }
}

// Sew each horizontal panel over bowed bamboo battens. The same surface
// evaluation places the embroidered gold sigil on the curve of the canvas.
export function rigSail(b, x, y, z, width, height, side, crimson) {
  const sail = (u, v, lift = 0) => [
    x + side * width * ((u - .5) * (.59 + .41 * v) + .13 * v + .045 * sin(PI * v)),
    y - height * v + (u - .5) * width * (.21 + .07 * v) - .27 * sin(PI * u),
    z + 1.05 * sin(PI * v) + .46 * sin(PI * u) + lift,
  ];
  for (let j = 0; j < 7; ++j) {
    for (let i = 0; i < 10; ++i) {
      const u = i / 10, v = j / 7, u1 = (i + 1) / 10, v1 = (j + 1) / 7;
      const border = i === 0 || i === 9;
      const tint = crimson ? (border ? '#711d32' : j % 2 ? red : scarlet) : (border ? red : j % 2 ? '#ebbd82' : ivory);
      patch(b, tint, sail(u, v), sail(u1, v), sail(u1, v1), sail(u, v1));
      if (i === 1 || i === 9) b.beam(sail(u, v, .025), sail(u, v1, .025), .024, gold);
      if (!(i % 2)) b.beam(sail(u, v, .04), sail(u + .20, v, .04), j === 0 ? .086 : .037, j === 0 ? bronze : wood);
    }
  }
  for (const v of [0, 1]) b.beam(sail(-.065, v), sail(1.065, v), .075, bronze);
  for (const u of [0, 1]) b.beam([x, y + 1.25, z], sail(u, 0), .038, gold);
  const point = (a, radius) => sail(.5 + sin(a) * radius, .49 + cos(a) * radius * width / height, .095);
  for (let i = 0; i < 24; i++) {
    const a = TAU * i / 24, next = TAU * (i + 1) / 24;
    patch(b, crimson ? gold : red, point(a, .179), point(a, .194), point(next, .194), point(next, .179));
    if (i % 3 === 0) patch(b, crimson ? ivory : red, point(a-.53,.045), point(a, i % 6 ? .10 : .158), point(a+.53,.045), point(a, 0));
  }
}

export function lantern(b, lights, x, y, z, r) {
  b.column([x, y + r * 1.44, z], .045, .045, r * 1.4, 5, bronze);
  lights.column([x, y, z], r * .83, r, r * 1.65, 8, amber);
  for (const sign of [-1, 1]) b.column([x, y + sign * r * .94, z], r * .89, r * 1.04, r * .28, 8, bronze);
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + .4;
    b.column([x + sin(a) * r * .92, y, z + cos(a) * r * .92], .023, .023, r * 1.85, 4, wood);
  }
  b.column([x, y - r * 1.58, z], r * .11, r * .19, r, 6, scarlet);
}

function hull(b, lights) {
  // Rising sheer and overhanging stern echo a wooden junk hauled into dry dock.
  const at = (u, v) => [
    u * (8.0 + 2.6 * v),
    .06 + 2.72 * v + Math.pow(Math.abs(u), 3) * (1.5 + v * .4),
    -9.28 + 2.06 * v - 1.52 * u ** 2,
  ];
  const planks = [black, wood, '#873e35', wood, red, '#7e2630', jade];
  for (let section = -10; section < 10; section++) {
    const left = section / 10, right = left + .1;
    for (const [j, color] of planks.entries()) {
      const bottom = j / 7, top = (j+1) / 7;
      patch(b, color, at(left, bottom), at(left, top), at(right, top), at(right, bottom));
      if ([0, 2, 5, 6].includes(j)) b.beam(at(left, top), at(right, top), j === 6 ? .095 : .046, gold);
    }
    b.beam(at(left, .05), at(left, 1), .065, bronze);
    const [x, y, z] = at(left + .05, .60);
    disc(b, [x, y, z + .02], .225, .115, bronze, 10);
    disc(lights, [x, y, z + .09], .134, .04, amber, 10);
    patch(b, '#884a37', at(left, 1), at(right, 1), [(right)*10.6, at(right, 1)[1], -13.5], [left*10.6, at(left, 1)[1], -13.5]);
  }
  for (const side of [-1, 1]) {
    const pole = side * 8.5;
    b.beam([pole, .12, -9], [pole, 5.03, -9], .155, wood);
    b.beam([pole, 4.94, -9], [side*10.74, 5.24, -9], .105, bronze);
    lantern(b, lights, side*9.68, 4.21, -8.89, .48);
  }
}

// Bend the panels, decorative stitching and crest together. The mast stays put.
export function hoist(group,cloth,clock) {
  const mesh=cloth.mesh('Wind in the silk');
  mesh.material.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;
    shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float wind=clock*2.1+position.x*.43+position.y*.76;
      transformed.z+=.31*sin(wind)+.13*sin(wind*1.8-clock);
      transformed.x+=.16*cos(wind*.6);`);
  };
  group.add(mesh);
}

function buildShipyard({ Batch, group, glow }) {
  const cloth=new Batch(),clock={value:0};
  const b = new Batch(), lights = new Batch();
  hull(b, lights);
  for (const [x, top, z, width, height, sign] of [[-5.8,10.8,-12.88,6.2,5.8,-1],[.65,13.6,-12.64,7.4,7.46,1],[6.35,9.84,-13.25,5.28,4.37,1]]) {
    b.column([x, top / 2, z], .10, .26, top, 8, wood);
    b.column([x, top, z], .015, .25, .8, 8, gold);
    b.beam([x, top-.15, z], [x-3.48, 3.15, -10.2], .034, bronze);
    b.beam([x, top-.15, z], [x+3.68, 3.15, -10.2], .034, bronze);
    rigSail(cloth, x, top-1.33, z, width, height, sign, x !== 6.35);
    patch(b, gold, [x,top-.18,z],[x,top-.88,z],[x-1.94,top-.53,z+.5]);
  }
  for (let i = 0; i < 3; ++i) {
    const x = (i - 1) * 5.65;
    b.box([x, 3.1, -9.27], [4.8, 3.87, 2.62], i === 1 ? red : wood);
    for (const side of [-1, 1]) {
      b.column([x+2.24*side, 3.10, -7.85], .135, .23, 4.13, 8, wood);
      b.beam([x + side*2.15, 4.05, -7.83],[x+side*2.75,5.17,-7.8],.08,gold);
    }
    for (let j = -4; j <= 4; j++) {
      const height = 5.11+.36*(j/4)**2;
      b.box([x+j*.603, height, -9.18],[.63,.23,4.01],j%2?jade:'#246364',[-.12,0,.048*j]);
      b.box([x+j*.603,height - .13,-7.1],[.63,.11,.17],gold,[0,0,.048*j]);
    }
    for (const sign of [-1,1]) lantern(b, lights, x+sign*2.16, 4.17, -7.01, .257);
    glow([x+2.16,4.17,-6.94], amber, 2.26, .48);
  }
  hoist(group,cloth,clock);
  mount(group,b,'Scarlet junk and dry dock');
  mount(group,lights,'Cabin lanterns',true);

  const tiles = new Batch(), windows = new Batch(), wheel = new Batch();
  const boardX = -5.58;
  tiles.box([boardX,3.06,-7.52],[3.76,3.33,.18],gold);
  tiles.box([boardX,3.06,-7.39],[3.56,3.13,.14],black);
  const mosaic = ['#ffa05a','#ffc973','#14b3ad','#49858c', '#c43832'];
  for (let i=0;i<5;i++) for(let j=0;j<4;j++) {
    const x=boardX+.67*(i-2), y=3.04+(j-1.5)*.72;
    tiles.box([x,y,-7.24],[.61,.65,.13],mosaic[(j*2+i*3)%mosaic.length]);
    patch(tiles, i%2 ? ivory : gold, [x-.28,y-.29,-7.16],[x+.28,y-.29,-7.16],[x+(j%2?.28:-.28),y+.29,-7.16]);
  }
  compass(tiles,boardX,3.08,-7.03,.87,8,ivory);
  const panel = mount(group,tiles,'Painted tiles');

  windows.box([0,3.03,-7.63],[3.94,3.54,.3],black);
  for(let i=-4;i<=4;i++) {
    const h = 2.96 - .04*i*i;
    windows.box([i*.406,1.49+h/2,-7.4],[.345,h,.2],i%2?'#ffba59':'#ffe7a0');
  }
  for(const y of [1.62,2.05,3.98,4.44]) windows.box([0,y,-7.26],[3.8,.078,.10],bronze);
  windows.ring([0,3.08,-7.09],1.13,.108,wood,[0,0,0],24);
  compass(windows,0,3.08,-7.02,.96,8,jade);
  const bay = mount(group,windows,'Guild windows',true);
  glow([0,3.12,-6.83],amber,5.3,.27);
  wheel.ring([0,0,0],1.24,.18,wood,[0,0,0],24);
  wheel.ring([0,0,.14],1.22,.054,gold,[0,0,0],24);
  for(let i=0;i<10;i++) {
    const a=i*TAU/10, x=sin(a), y=cos(a);
    wheel.beam([0,0,0],[1.69*x,1.69*y,0],.088,gold);
    wheel.beam([1.44*x,1.44*y,0],[1.76*x,1.76*y,0],.13,wood);
  }
  disc(wheel,[0,0,0],.44,.37,bronze);
  compass(wheel,0,0,.22,.37,8,ivory);
  const drum = mount(group,wheel,'Tide winch');
  drum.position.set(5.61,3.11,-7.05);
  return {
    items:[{mesh:panel,focus:[boardX,3.08,-7.02]}, {mesh:bay,focus:[0,3.08,-7.02]}, {mesh:drum,focus:[5.61,3.11,-6.82]}],
    animate(time, selected, progress) {
      clock.value=time;
      const pulse=sin(PI*Math.max(0,progress));
      drum.rotation.z=time*.17+(selected===2 ? TAU*T.MathUtils.smoothstep(progress,0,1) : 0);
      panel.material.emissive.setHex(selected === 0 ? 0x432318 : 0);
      panel.position.z=selected===0 ? .42*pulse : 0;
      bay.material.color.setScalar(selected === 1 ? 1+.8*pulse : .88 + .09 * sin(time*2.1));
    },
  };
}


function forgeFrame(frame, inlay) {
  // The stepped stone courses, metallic wings and traversing watercourses
  // form one interconnected engine across the entire width of the terrace.
  for (const tier of [0,1,2]) {
    const y = .34 + tier*.54;
    frame.box([0,y,-9.95],[20.9-tier*.86,.65,5.6-tier*.45], tier === 1 ? jade : black);
    frame.box([0,y+.26,-9.95],[21-tier*.86,.09,5.71-tier*.45],bronze);
  }
  for (const sign of [-1,1]) {
    const x = sign*9.09;
    frame.column([x,3.44,-10.72],.75,1.45,6.88,6,black);
    for(const y of [1.96,5.64,6.76]) frame.column([x,y,-10.72],1.12,1.09,.19,6,gold);
    frame.column([x,7.8,-10.72],0,.8,2.27,6,jade);
    inlay.add(new T.OctahedronGeometry(.37),amber,[x,9.18,-10.72],[0,0,0],[.82,1.84,.82]);
    for(let i=0;i<5;i++) {
      const crest = 12.1-i*.88;
      const outer = 4.8+i*1.32;
      const root = [.25*sign,4+i*.08,-12.33];
      const elbow = [(outer-1.5)*sign,crest-3.7,-12.38];
      const ridge = [(outer-1.1)*sign,crest-2.43,-12.02];
      const tip = [outer*sign,crest,-12.46];
      const inner = [(outer-2.52)*sign,crest-2.76,-12.83];
      patch(frame,i%2 ? '#225e70' : '#317984',root,elbow,tip,inner);
      patch(frame,jade,elbow,ridge,tip);
      frame.beam(elbow,tip,.087,gold);
      frame.beam(root,elbow,.083,bronze);
      inlay.beam(inner,tip,.041,i%2?mint:amber);
    }
    for(let i=0;i<2;i++) {
      const y=2.07+i*.38;
      frame.beam([sign*1.59,y+1.26,-9.62],[sign*5.07,y,-8.66],.24,bronze);
      inlay.beam([sign*1.59,y+1.26,-9.39],[sign*5.07,y,-8.43],.068,mint);
    }
  }
  for(const radius of [3.66,4.08,4.34]) frame.ring([0,5.46,-12.05],radius,radius > 4 ? .078 : .27,gold,[0,0,0],48);
  for(let i=0;i<32;i++){
    const a = i*TAU/32;
    const r = i%4 ? .37 : .94;
    frame.box([4.12*sin(a),5.46+4.12*cos(a),-11.88],[.12,r,.22],i%4?bronze:gold,[0,0,-a]);
    if(i%4===0) inlay.add(new T.OctahedronGeometry(.185),ivory,[4.12*sin(a),5.46+4.12*cos(a),-11.66]);
  }
  frame.column([0,6.33,-12.17],.11,.45,12.55,8,bronze);
  inlay.add(new T.OctahedronGeometry(.71),mint,[0,12.14,-12.17],[0,0,0],[.61,1.81,.61]);
}

function makeRelays({Batch, group, glow}) {
  const towers=new Batch(), glass=new Batch();
  for(const x of [-7.97,-5.08]){
    for(const [y,top,bottom,h,color] of [[1.65,.81,1.22,2.68,black],[2.9,1.01,.87,.28,gold],[3.58,.62,.73,1.33,jade],[4.27,.94,.68,.32,bronze],[4.48,.81,.94,.11,gold]]) {
      towers.column([x,y,-8.09],top,bottom,h,8,color);
    }
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      glass.beam([x+.73*sin(a),3.09,-8.09+.73*cos(a)],[x+.69*sin(a),4.10,-8.09+.69*cos(a)],.054,mint);
    }
    towers.ring([x,5.09,-8.12],.86,.070,gold,[0,0,0],12);
    glass.add(new T.OctahedronGeometry(.54),mint,[x,5.08,-8.09],[0,.3,0],[.82,1.26,.82]);
    glow([x,5.1,-7.83], mint, 2.97, .43);
  }
  towers.beam([-7.97,4.1,-8.13],[-6.52,3.09,-8.13],.145,gold);
  towers.beam([-5.08,4.1,-8.13],[-6.52,3.09,-8.13],.145,gold);
  disc(towers,[-6.52,3.15,-7.98],.63,.19,bronze,8);
  compass(towers,-6.52,3.15,-7.84,.56,8,ivory);
  const mesh=mount(group,towers,'Twin beacons');
  mount(mesh,glass,'Beacon prisms',true);
  const signal=new Batch();
  signal.beam([0,0,0],[2.89,0,0],.071,amber);
  const line=mount(mesh,signal,'Replication signal',true);
  line.visible=false;
  line.position.set(-7.97,5.08,-7.94);
  const spark=glow([-7.97,5.08,-7.86],ivory,2.67,.87);
  return {
    item:{mesh,focus:[-6.52,3.15,-7.81]},
    animate(time, selected, progress, variation) {
      const active=selected===0&&progress>=0;
      line.visible=active;
      const fraction=T.MathUtils.smoothstep(progress,0,.79);
      const direction=variation%2 ? -1 : 1;
      line.position.x=direction>0 ? -7.97 : -5.08;
      line.scale.x=direction*Math.max(.0001,fraction);
      spark.position.x=line.position.x+direction*fraction*2.89;
      spark.material.opacity=active ? .97 : .22+.11*sin(time*2);
    },
  };
}

function makeHoneycomb({ Batch, group, glow }) {
  const rim=new Batch(), tracery=new Batch();
  const x=0,y=4.69,z=-11.81;
  disc(rim,[x,y,z-.31],3.4,.72,black,24);
  for(const [radius,thickness,color] of [[3.17,.21,bronze],[2.91,.079,gold],[3.39,.067,gold]]) {
    rim.ring([x,y,z+.08],radius,thickness,color,[0,0,0],48);
  }
  const centers=[];
  for(let r=-2;r<=2;r++) for(let q=-2;q<=2;q++) {
    if(Math.abs(q+r)>2) continue;
    const cx=x+(q+r/2)*1.045,cy=y+r*.908;
    rim.ring([cx,cy,z+.16],.596,.046,gold,[0,0,PI/6],6);
    disc(rim,[cx,cy,z+.072],.539,.08,jade,6);
    if(Math.abs(r)+Math.abs(q)>0)tracery.ring([cx,cy,z+.17],.396,.016,teal,[0,0,PI/6],6);
    centers.push([cx,cy,z+.183]);
  }
  const mesh=mount(group,rim,'Hive core');
  mount(mesh,tracery,'Circuit etching',true);
  const cells=[0,1,2].map((radius)=>{
    const light=new Batch();
    for(const center of centers) {
      if(Math.round(Math.hypot(center[0],center[1]-y))!==radius)continue;
      disc(light,center,.487,.055,radius===0?ivory:mint,6);
    }
    return mount(mesh,light,'Light wave '+radius,true);
  });
  const aura=glow([0,y,z+.39],mint,7,.68);
  return {
    item:{mesh,focus:[x,y,z+.15]},
    animate(time, selected, progress) {
      const active=selected===1&&progress>=0;
      cells.forEach((cell,index)=>{
        const shimmer= .18+.13*(1+cos(time*1.72-index*1.08));
        const level=active ? T.MathUtils.smoothstep(progress,index*.27,index*.27+.31) : shimmer;
        cell.material.color.setScalar(index===0 ? .92 : .10+level*.9);
      });
      aura.material.opacity=active ? .25+progress*.51 : .25+.08*sin(time*2);
    },
  };
}

function makeRegister({Batch,group,glow}) {
  const b=new Batch(), inscribed=new Batch(), moving=new Batch();
  const x=6.58,y=3.62,z=-8.24;
  disc(b,[x,y,z-.2],2.62,.75,black,36);
  for(const [radius,thickness,color] of [[2.57,.1,gold],[2.29,.17,bronze],[2.09,.045,gold],[1.64,.043,teal],[1.43,.091,gold]]) {
    b.ring([x,y,z+.26],radius,thickness,color,[0,0,0],36);
  }
  for(let i=0;i<36;i++) {
    const a=TAU*i/36;
    const long=i%3===0;
    b.box([x+2.59*sin(a),y+2.59*cos(a),z-.16],[.23,.48,.45],bronze,[0,0,-a]);
    inscribed.box([x+1.87*sin(a),y+1.87*cos(a),z+.26],[long ? .13 : .043,long ? .32 : .16,.12],long?ivory:gold,[0,0,-a]);
    if(long) disc(inscribed,[x+2.34*sin(a),y+2.34*cos(a),z+.463],.075,.034,mint,8);
  }
  const mesh=mount(group,b,'Register wheel');
  mount(mesh,inscribed,'Clock inlay',true);
  compass(moving,0,0,0,1.32,16,gold);
  moving.beam([0,0,.15],[0,1.9,.15],.087,scarlet);
  disc(moving,[0,0,.2],.36,.17,teal,12);
  moving.add(new T.OctahedronGeometry(.25),gold,[0,0,.39]);
  const dial=mount(mesh,moving,'Registration hand');
  dial.position.set(x,y,z+.43);
  const pulse=glow([x+1.87*sin(PI/3),y+1.87*cos(PI/3),z+.84],amber,2,.62);
  return {
    item:{mesh,focus:[x,y,z+.25]},
    animate(time, selected, progress, variation) {
      const move=T.MathUtils.smoothstep(progress,.025,.74);
      const amount=selected===2 && variation ? (variation%2 ? move : 1-move) : 0;
      dial.rotation.z=-PI*(1+amount)/6;
      pulse.material.opacity=T.MathUtils.smoothstep(amount,.75,1)*.98;
    },
  };
}

function buildForge(kit) {
  const b = new kit.Batch(), lights = new kit.Batch();
  forgeFrame(b,lights);
  mount(kit.group,b,'The foundry');
  mount(kit.group,lights,'Brass and fire',true);
  const installations=[makeRelays(kit), makeHoneycomb(kit), makeRegister(kit)];
  return {
    items:installations.map(piece=>piece.item),
    animate(time, selected, progress, variation) {
      for(const piece of installations) piece.animate(time,selected,progress,variation);
    },
  };
}

export function buildYards(id, kit) {
  return id==='projects' ? buildForge(kit) : buildShipyard(kit);
}
