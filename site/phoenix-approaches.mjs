import * as T from './vendor/three.module.min.js';
import { Batch, halo } from './phoenix-craft.mjs';
import { rigSail, lantern } from './phoenix-yards.mjs';
import { tiledRoof } from './phoenix-coast.mjs';
import { buildMountain } from './phoenix-peaks.mjs';

const { sin, cos, PI } = Math;
const sample = n => T.MathUtils.euclideanModulo(43758.5453*sin(n*78.233+12.21),1);
const stone = ['#1b3347','#234059','#293c51','#163242','#25495a','#334865'];
const gold = '#cd8b40', ink = '#122239', wood = '#643737', mint = '#7dfff0', amber = '#ffb755';
const noise = new T.DataTexture(Uint8Array.from({length:128*128},(_,i)=>sample(i)*256),128,128,T.RedFormat);
noise.wrapS = noise.wrapT = T.RepeatWrapping;
noise.magFilter = noise.minFilter = T.LinearFilter;
noise.needsUpdate = true;

// Local coordinates run up the channel from +Z to the court at the origin.
// Reflect the colour of each bank in broken bands at two scales.
function channel(kit, id, clock, level) {
  const material = new T.ShaderMaterial({
    uniforms:{ clock, grain:{value:noise} },
    defines:{ [id.toUpperCase()]:1 },
    transparent:true, depthWrite:false,
    vertexShader:`
      varying vec2 p;
      void main(){
        p=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      uniform sampler2D grain;
      uniform float clock;
      void main(){
        float a=texture2D(grain,p*vec2(.005,.031)+clock*vec2(.002,-.008)).r;
        float b=texture2D(grain,p*vec2(.009,.08)-clock*vec2(.005,.016)).r;
        float v=.65*a+.35*b;
        float x=abs(p.x+4.*(v-.5));
        float shine=smoothstep(.61,.93,v);
        float moon=exp(-.55*x);
        vec3 c=vec3(.004,.035,.075)*(.21+v);
        #ifdef ABOUT
          float wash=smoothstep(6.,13.,x);
          c+=vec3(.01,.34,.32)*wash*(v+.25)+vec3(.0,.084,.085)*v;
          c+=vec3(.45,1.,.95)*(wash*.7+moon)*shine*1.6+vec3(.6,.32,.06)*moon*shine;
        #elif defined(EXPERIENCE)
          float flame=exp(-1.9*abs(x-8.5))+exp(-1.5*abs(x-5.))+moon*.6;
          c=c*.35+vec3(.004,.01,.035)+vec3(1.,.39,.04)*flame*(shine*3.+.13);
        #elif defined(CONTACT)
          c+=vec3(.25,.62,.86)*(v*.18+shine*.43)+vec3(.9,.63,.32)*exp(-abs(x-3.8))*shine;
        #else
          c=c*.46+vec3(.06,.47,.48)*shine*.34;
        #endif
        float alpha=1.-smoothstep(.69,1.,length(vec2(p.x/35.,(p.y-14.)/53.)));
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`
  });
  const surface = new T.Mesh(new T.PlaneGeometry(70,106).rotateX(-PI/2).translate(0,level,14),material);
  surface.renderOrder=-2;
  surface.name=id+' rippling water';
  kit.group.add(surface);
}

function rock(batch,x,y,z,w,h,d,i) {
  batch.add(new T.DodecahedronGeometry(1),stone[Math.abs(i)%stone.length],
    [x,y,z],[.18*sin(i*2),i*1.3,.24*cos(i*7)],[w,h,d]);
}

function palms(batch,x,y,z,s) {
  const leaf = new T.OctahedronGeometry(1);
  for(let j=0;j<11;j++){
    const a=j*2.4, r=s*(1+sample(j+x));
    batch.add(leaf.clone(),['#328166','#1c6952','#619641','#124d42'][j%4],
      [x+r*sin(a),y+s*(1+.9*sin(j)),z+r*cos(a)],[.36*cos(j*7),a,0],[s*.52,.26*s,r*1.34]);
  }
  leaf.dispose();
  batch.column([x,y,z],s*.34,s*.49,2*s,7,'#3a4438');
}

// A falling sheet bends over the lip and fans out where it hits the pool.
function waterfall(kit,clock,sign,level) {
  const sheet = new T.PlaneGeometry(1,1,32,22);
  const p=sheet.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i), v=.5-p.getY(i);
    p.setXYZ(i, sign*(17.5-5.2*Math.sqrt(v)+.35*cos(32*u)+1.1*cos(6*u)),
      level+16.8*(1-v)+.48*sin(9*u)-.4, 21+u*(13+4*v));
  }
  const falls = new T.Mesh(sheet,new T.ShaderMaterial({
    side:T.DoubleSide, uniforms:{clock,grain:{value:noise}},
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform sampler2D grain;
      uniform float clock;
      void main(){
        vec2 uv=vec2(st.x+.007*sin(9.*st.y+clock*2.),st.y+clock*.78);
        float strand=texture2D(grain,uv*vec2(.53,.029)).r;
        float pulse=texture2D(grain,uv*vec2(.17,.052)).r;
        float foam=pow(abs(st.y*2.-1.),4.);
        vec3 c=mix(vec3(.004,.14,.19), vec3(.05,.75,.65),pulse*.71+strand*.4);
        c+=vec3(.64,1.,.93)*(foam+smoothstep(.69,.98,strand)*pulse);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  falls.name='Silver cascade';
  kit.group.add(falls);
  for(let i=0;i<5;i++) kit.glow([sign*11.7,level+1.1,14+i*3.6],mint,10,.54);
}

function quay(kit,world) {
  const {body,solid,clock,level}=world;
  for(const sign of [-1,1]){
    waterfall(kit,clock,sign,level);
    for(let i=0;i<13;i++){
      const z=-14+i*4.45, falls=z>11 && z<32;
      const x=sign*(falls?21:16+sample(i)*3);
      const height=falls?16:7+sample(i+sign)*11;
      rock(body,x,level-1,z,6.6,height+1,6,i);
      solid.column([x,level+height*.41,z],4.5,6.4,height*1.12,7,ink);
      if(!falls) palms(body,x,level+height*.76,z,1.4);
      for(let j=0;j<3;j++){
        rock(body,sign*(10.8+sample(j*i)*3),level-.4,z+j,2+sample(i+j),1.2+sample(i),2.1,i+j);
      }
    }
    for (let j=0;j<7;j++){
      rock(body,sign*19.6,level+9.5,13+j*2.65,4.55,6.7+sample(j)*1.2,3.4,j);
    }
    solid.box([sign*14.6,level+7,21],[4,15,14],ink);
    for(let i=0;i<42;i++){
      const z=13+sample(i)*16;
      body.add(new T.IcosahedronGeometry(1),i%2?'#b2fcf2':'#79d7e5',
        [sign*(11.85+sample(i+8)*1.9),level+.2,z],[i,1,2],[1.4,.4+sample(i+4)*1.4,1.1]);
    }
  }
  for(let i=0;i<=22;i++){
    const a=PI*i/22,x=18*cos(a),y=level+2+17*sin(a);
    rock(body,x,y,-18,4.9,4+sample(i)*2,5,i);
    if(i%3===2)palms(body,x,y+3.9,-17,1.16);
    if(i>0)solid.beam([x,y,-18],[18*cos(a-PI/22),level+2+17*sin(a-PI/22),-18],4.25,ink);
  }
  kit.glow([0,6,-16],'#ffb945',20,.28);
}

function harbour(kit,{body,lights,solid,level}) {
  for(const side of [-1,1]){
    const dock=side*13;
    body.box([dock,level+.56,15],[8,1,49],wood);
    solid.box([dock,level+.1,15],[8,2,49],wood);
    for(let j=0;j<46;j++){
      const z=j-8;
      body.box([dock,level+1.1,z],[8.4,.21,.93],j%2?'#825446':'#703e36');
      if(j%3)continue;
      body.column([side*9.42,level+.66,z],.29,.36,4.5,7,wood);
      body.column([side*9.42,level+2.72,z],.35,.35,.24,7,gold);
      if(j%6===0)lights.column([side*9.42,level+2.96,z],.19,.25,.28,7,amber);
    }
    for(let j=0;j<5;j++){
      const x=side*(15+2*sample(j+side)),z=-11+9.6*j, floors=2+(j%2);
      const h=5*floors;
      solid.box([x,h/2-1,z],[8,h+2,8.7],wood);
      for(let k=0;k<floors;k++){
        const y=k*5;
        body.box([x,y+1.25,z],[6.5,5,7.2],k%2?'#573038':'#382942');
        for(const facing of [-1,1]){
          for(let m=-2;m<=2;m++){
            lights.box([x+m*1.14,y+1.56,z+facing*3.64],[.88,1.84,.12],m%2?amber:'#ffd889');
            body.box([x+m*1.14,y+1.65,z+facing*3.76],[.95,.11,.14],wood);
            if(facing===1){
              const tint=sample(m+j*4+k*17+side)<.24?'#643338':m%2?'#f68b37':'#ffbe62';
              lights.box([x-side*3.29,y+1.56,z+m*1.27],[.14,1.82,1.02],tint);
              body.box([x-side*3.43,y+1.66,z+m*1.27],[.12,.14,1.1],wood);
              body.box([x-side*3.45,y+1.56,z+m*1.27],[.1,1.92,.054],wood);
            }
          }
          body.column([x-side*3.85,y+1.1,z+facing*3.44],.14,.21,5.3,7,'#882c21');
          body.beam([x-side*3.85,y+2.14,z+facing*3.44],[x-side*4.66,y+4.29,z+facing*3.44],.11,gold);
          body.column([x+facing*3.28,y+1,z+3.7],.23,.26,5.3,6,'#91262a');
          body.box([x,y-.08,z+facing*3.92],[7.24,.32,.78],gold);
        }
        for(let m=-7;m<=7;m++){
          const ry=y+3.58+.034*m*m,rot=[0,0,.107*m];
          body.box([x+m*.625,ry,z],[.82,.42,9.4],m%2?'#115267':'#1b3953',rot);
          body.box([x+m*.625,ry,z+4.74],[.81,.13,.17],gold,rot);
        }
      }
      lantern(body,lights,x-side*4,2.7,z+3.9,.53);
      kit.glow([x-side*4,2.7,z+4.6],'#ff872d',6,.62);
      rock(body,x*1.57,level-3,z,10,h+6+sample(j)*16,10,j+side);
    }
    // Moored junks make a narrow, brightly lit threshold at the harbour mouth.
    const x=side*14,z=40+side*2;
    body.column([x,level+1.7,z],5.3,3.1,4.2,8,wood);
    solid.column([x,level+2,z],5.2,3.6,5,8,wood);
    for(let j=0;j<4;j++)body.column([x,level+1+j*.91,z],4.1+j*.48,4+j*.48,.18,8,j===2?mint:gold);
    body.column([x,8,z],.13,.32,17,8,wood);
    rigSail(body,x,15,z,10,12,side,true);
    solid.box([x,9,z+.6],[9.25,13,1.2],wood);
    for(const tip of [-1,1])body.beam([x,16,z],[x+tip*4.7,1,z],.055,gold);
  }
  for(const z of [6,20,34]){
    const wire=u=>[u*12,16.65+1.75*u*u,z+u*3];
    for(let i=-8;i<8;i++){
      body.beam(wire(i/8),wire((i+1)/8),.048,wood,4);
      if((i+1)%3)continue;
      const [x,y,depth]=wire(i/8);
      lantern(body,lights,x,y-1.09,depth,.56);
      kit.glow([x,y-1,depth+.4],'#ff8026',5,.83);
    }
  }
}

function beacon(kit,{body,solid,lights,level,motion}){
  // Staggered basalt paving and low tidal stacks lead to the keep.
  for(let i=0;i<19;i++){
    const z=6.6+i*2.4, x=1.85*sin(i*.34), h=level+2.1+.21*sin(i);
    for(let j=-1;j<=1;j++){
      const top=h+.17*sample(i+j);
      body.box([x+j*2.42,top-1.8,z],[2.39,3.6,2.33],stone[(i+j+7)%6]);
      body.box([x+j*2.42,top,z],[2.32,.09,2.22],i%3?'#42627b':'#547086');
    }
    solid.box([x,h-1.75,z],[7.2,3.6,2.4],ink);
    for(const side of [-1,1]){
      const edge=x+side*3.38;
      if(i%3===0){
        body.column([edge,h+.5,z],.33,.56,2.8,6,ink);
        body.column([edge,h+1.95,z],.41,.41,.22,6,gold);
        lights.column([edge,h+2.21,z],.08,.31,.43,6,amber);
        kit.glow([edge,h+2.3,z],amber,3.6,.53);
      }
      const rise=sample(i*7+side)**3*15+1.6;
      const sx=side*(13+sample(i*9+side)*12);
      for(let k=0;k<4;k++){
        const height=rise*(1-.2*k);
        body.column([sx+2*k,level+height*.5-1,z],1.15,3.6,height+2,5,stone[(i+k)%6],[0,i,side*.18]);
      }
      solid.column([sx+2,level+rise*.5-1,z],2.1,5.5,rise+2,6,ink);
    }
  }
  for(let j=0;j<31;j++){
    const a=j*2.4,r=5+sample(j)*9;
    rock(body,r*sin(a),level-3.8,-17+r*cos(a),6,6+sample(j)*3,6,j);
  }
  // The headland light rises above the low signal room on the jetty.
  const towerX=19, towerZ=-20;
  for(let i=0;i<16;i++){
    const a=i*2.4,r=4+sample(i)*8;
    const x=towerX+cos(a)*r, z=towerZ+sin(a)*r, h=10+sample(i)*9;
    body.column([x,level+h*.5-1,z],2.8,5.7,h+2,6,stone[i%6],[.11*cos(a),a,-.14*sin(a)]);
    solid.column([x,level+h*.5-1,z],2.7,5.4,h+2,6,ink);
  }
  body.column([towerX,5,towerZ],5.5,10,22,8,ink);
  solid.column([towerX,9,towerZ],5.7,9.3,30,8,ink);
  const roof=new Batch();
  tiledRoof(roof,20.5,0,7.6,4.6);
  const cap=roof.mesh('Headland eaves');
  cap.position.set(towerX,0,towerZ);
  kit.group.add(cap);
  body.column([towerX,25.3,towerZ],.9,1.48,1,8,gold);
  body.column([towerX,26.8,towerZ],.04,.46,3.4,8,gold);
  for(const y of [11,14.4,15.6,20.5]){
    body.column([towerX,y,towerZ],6,5.8,.52,8,gold);
    body.column([towerX,y-.48,towerZ],6.2,5.47,.59,8,'#205164');
  }
  for(let i=0;i<8;i++){
    const a=i*PI/4;
    const at=(h,r)=>[towerX+sin(a)*r,h,towerZ+cos(a)*r];
    body.column(at(18,4.9),.22,.33,5,6,wood);
    body.beam(at(18.46,4.9),at(20.54,6.9),.18,gold);
    body.column(at(12.6,5.9),.42,.58,4.8,6,ink);
    lights.box(at(12.8,6.34),[.34,1.58,.22],amber,[0,a,0]);
  }
  lights.column([towerX,18,towerZ],3.7,3.7,4.1,12,'#fff4bb');
  const sweep=new T.Group();
  sweep.position.set(towerX,18,towerZ);
  kit.group.add(sweep);
  const beam=new T.CylinderGeometry(8,1.9,80,24,1,true);
  beam.translate(0,40,0).rotateZ(-PI/2);
  const shaft=new T.Mesh(beam,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying float distanceAlong;
      void main(){distanceAlong=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float distanceAlong;
      void main(){gl_FragColor=vec4(1.,.69,.29,.53*pow(1.-distanceAlong,1.6));}`
  }));
  sweep.add(shaft);
  const flash=kit.glow([towerX,18,towerZ+4],'#ffc466',27,.9);
  motion.push(t=>{
    sweep.rotation.y=-2.55+.56*sin(.8*t);
    flash.material.opacity=.41+.59*Math.pow(sin(-sweep.rotation.y),8);
  });
}

function forge(kit,{body,solid,lights,level}){
  for(let i=0;i<9;i++){
    const z=-16+i*7;
    for(let j=0;j<=12;j++){
      const a=j*PI/12;
      const height=sin(a)*17;
      rock(body,17*cos(a),3+height,z,5,4+sample(i+j)*2,7,i*7+j);
    }
    for(const side of [-1,1]){
      const x=side*12.65;
      // Continue the mountain all the way down to the hillside.
      rock(body,side*22,-18,z,13,31+sample(i)*5,10,7+i);
      body.column([x,2,z],1.12,1.58,8,9,ink);
      body.column([x,4.8,z],1.84,1.09,1.8,9,gold);
      for(let j=0;j<3;j++)lights.column([x,3.25+j*.32,z],1.3,1.3,.072,10,mint);
      for(let j=0;j<9;j++) body.add(new T.OctahedronGeometry(1),j%3?'#1d6573':'#0baca4',
        [side*(11.6+sample(j)*2),.1,z+sample(j+i)*2],[.2,0,side*.3*sin(j*2)],[.42,1+sample(j+i*33)*5,.42]);
      kit.glow([x,3.65,z+1.5],mint,7,.58);
    }
    for(let j=0;j<24;j++){
      const p=(k,r)=>[r*cos(k*PI/24),4.84+r*.86*sin(k*PI/24),z];
      body.beam(p(j,12.65),p(j+1,12.65),.53,gold);
      lights.beam(p(j,12),p(j+1,12),.05,amber,4);
      if(j%3===0 && j!==12){
        const [x,y]=p(j,11.9);
        body.beam([x,y,z],[x,y-1.1,z],.028,gold);
        lights.add(new T.OctahedronGeometry(.36),amber,[x,y-1.35,z],[0,0,0],[.74,1.65,.74]);
      }
    }
  }
  body.box([0,-22,10],[36,39,71],ink);
  body.box([0,7,-21],[40,30,3],ink);
  solid.box([0,7,-21],[40,30,3],ink);
  solid.box([0,19,12],[34,8,63],ink);
  solid.box([0,level-17,12],[31,34,64],ink);
  for(const side of [-1,1])solid.box([side*20,-10,12],[17,39,64],ink);
}

// Ballistic spray arcs are instanced in one points draw per shore.
function spray(kit,{level,motion},cascade){
  const count=cascade?380:540, xyz=new Float32Array(count*3);
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(xyz,3);
  geometry.setAttribute('position',positions);
  const foam=new T.Points(geometry,new T.PointsMaterial({
    map:halo,size:cascade?.8:.54,color:'#bcffff',transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }));
  foam.renderOrder=-1;
  foam.frustumCulled=false;
  kit.group.add(foam);
  const drops=Array.from({length:count},(_,i)=>[sample(i),sample(i+120),sample(i+621)]);
  motion.push(t=>{
    for(let i=0;i<count;i++){
      const [a,b,c]=drops[i];
      const u=(b+t*(.65+.43*c))%1;
      const z=cascade?13+16*a:7+42*a;
      const swell=cascade?1:.32+.68*Math.pow(.5+.5*sin(t*2-z*.62),4);
      const x=(cascade?12.4:7.8)+1.7*c-u*(1.5+3*b);
      positions.setXYZ(i,(i%2?x:-x)+(cascade?0:1.85*sin((z-6.6)*.34)),
        level+4*u*(1-u)*swell*(1+4*c),z+u*.55);
    }
    positions.needsUpdate=true;
  });
}

export function buildApproach(id,kit,colliders) {
  if(id==='education'||id==='skills')return buildMountain(id,kit,colliders);
  const body=new Batch(), lights=new Batch(), solid=new Batch(), motion=[];
  const clock={value:0}, level={about:-2.4,experience:-3.6,projects:-2.1,contact:-5.3}[id];
  const world={body,lights,solid,clock,level,motion};
  channel(kit,id,clock,level);
  if(id==='about'||id==='contact')spray(kit,world,id==='about');
  ({about:quay,experience:harbour,projects:forge,contact:beacon})[id](kit,world);
  kit.group.add(body.mesh(id+' approach'));
  if(lights.positions.length) kit.group.add(lights.mesh(id+' approach lights',true));
  const shell=solid.mesh(id+' approach walls');
  shell.visible=false;
  kit.group.add(shell);
  colliders.push(shell);
  return time=>{
    clock.value=time;
    for(const update of motion)update(time);
  };
}

// A single world-space moon and horizon keep their bearings in free flight.
// The original skydome has opaque cloud triangles across the upper galleries.
export function islandSky(root) {
  for(const name of ['ISLE_17_ile-nuage_0','ISLE_17_LUNE_0']) {
    const dome=root.getObjectByName(name);
    if(dome)dome.visible=false;
  }
  const material=new T.ShaderMaterial({
    uniforms:{grain:{value:noise}},
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      }`,
    fragmentShader:`varying vec3 direction;
      uniform sampler2D grain;
      float n(vec2 uv){return texture2D(grain,uv).r;}
      void main(){
        vec3 ray=normalize(direction);
        float h=ray.y;
        vec3 moon=normalize(vec3(.285,.217,.944));
        float d=distance(ray,moon);
        vec3 sky=mix(vec3(.028,.167,.256),vec3(.001,.006,.041),smoothstep(-.04,.34,h));
        vec2 uv=vec2(atan(ray.z,ray.x)/6.2831853,h);
        float ridge=n(uv*vec2(.4,.03))*.12+n(uv*vec2(1.3,.03))*.07;
        sky+=vec3(.18,.44,.63)*exp(-11.*d);
        vec2 tile=uv*vec2(370.,61.);
        float seed=fract(sin(dot(floor(tile),vec2(63.2,156.8)))*1247.);
        float stars=smoothstep(.84,.98,seed)*(1.-smoothstep(.01,.14,length(fract(tile)-.5)));
        sky+=stars*vec3(.64,.83,1.)*smoothstep(.05,.25,h);
        float lunar=n(ray.xy*.27)*.29+n(ray.xy*.96)*.18;
        sky=mix(sky,vec3(.68,.93,1.12)-lunar*.49,1.-smoothstep(.063,.065,d));
        vec2 q=uv*vec2(.26,.065);
        float vapor=n(q)*.6+n(q*2.4)*.23+n(q*6.3)*.17;
        float cloud=smoothstep(.55,.75,vapor)*(1.-smoothstep(.08,.48,h));
        sky=mix(sky,vec3(.064,.218,.33)+.33*exp(-7.*d),.57*cloud);
        sky=mix(sky,vec3(.025,.106,.18),1.-smoothstep(ridge-.086,ridge-.08,h));
        sky=mix(sky,vec3(.009,.037,.102),1.-smoothstep(.42*ridge-.08,.42*ridge-.076,h));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  });
  const sky=new T.Mesh(new T.SphereGeometry(1500,48,24),material);
  sky.frustumCulled=false;
  sky.renderOrder=-1;
  return sky;
}
