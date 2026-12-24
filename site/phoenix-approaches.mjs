import * as T from './vendor/three.module.min.js';
import { Batch, halo } from './phoenix-craft.mjs';
import { rigSail, lantern, hoist } from './phoenix-yards.mjs';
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
    transparent:true, depthWrite:id==='contact',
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
          vec2 impact=vec2(abs(p.x)-11.,p.y+7.8);
          float radius=length(impact)+.65*(v-.5);
          float rings=smoothstep(.8,1.,sin(radius*5.-clock*4.));
          c+=vec3(.39,.97,1.)*rings*(1.-smoothstep(1.,5.,radius));
        #elif defined(EXPERIENCE)
          float flame=exp(-1.9*abs(x-8.5))+exp(-1.5*abs(x-5.))+moon*.6;
          c=c*.35+vec3(.004,.01,.035)+vec3(1.,.39,.04)*flame*(shine*3.+.13);
        #elif defined(CONTACT)
          c+=vec3(.25,.62,.86)*(v*.18+shine*.43)+vec3(.9,.63,.32)*exp(-abs(x-3.8))*shine;
        #else
          c=c*.46+vec3(.06,.47,.48)*shine*.34;
          float wash=abs(p.y-47.8+.76*(v-.5));
          c+=vec3(.15,.75,.79)*exp(-.54*wash)*(.22+v+shine);
          float pool=length(vec2(abs(p.x)-7.23,min(min(abs(p.y+3.75),abs(p.y-15.25)),abs(p.y-33.25))));
          c+=vec3(.13,.59,.64)*(1.-smoothstep(.38,2.1,pool))*(.64+v+.32*cos(pool*11.-clock*5.));
        #endif
        float alpha=1.-smoothstep(.69,1.,length(vec2(p.x/35.,(p.y-14.)/53.)));
        #ifdef PROJECTS
          alpha*=1.-smoothstep(49.7,50.6,p.y);
        #endif
        #ifdef CONTACT
          alpha=max(alpha,1.-smoothstep(.82,1.,max(abs(p.x)/20.,abs(p.y-14.)/48.)));
          if(alpha<.02)discard;
        #endif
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
function waterfall(kit,clock,sign,level,inner=false) {
  const sheet = new T.PlaneGeometry(1,1,32,22);
  const p=sheet.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i), v=.5-p.getY(i);
    if(inner) {
      p.setXYZ(i,sign*(11.65+5.4*u-.88*v),level+13.6*(1-v)+.34*sin(9*u)-.3,
        -12.8+4.9*Math.sqrt(v)+.28*cos(25*u)-1.8*u);
    } else p.setXYZ(i, sign*(17.5-5.2*Math.sqrt(v)+.35*cos(32*u)+1.1*cos(6*u)),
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
  if(inner) {
    kit.glow([sign*10,level+1.4,-7],mint,12,.76);
    return;
  }
  for(let i=0;i<5;i++) kit.glow([sign*11.7,level+1.1,14+i*3.6],mint,10,.54);
}

function quay(kit,world) {
  const {body,solid,clock,level}=world;
  for(const sign of [-1,1]){
    waterfall(kit,clock,sign,level);
    waterfall(kit,clock,sign,level,true);
    rock(body,sign*12,10,-15,4.7,2.2,2.6,1);
    for(let i=0;i<5;i++)rock(body,sign*(9.5+i),11.3,-13.8-i*.22,1.4,1.4,1.6,i);
    palms(body,sign*12.8,11.8,-14.5,1.2);
    solid.box([sign*11.7,5,-12.4],[5,14,3.6],ink);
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
  // Mist drifts along the foot of both curtains.
  const haze=new T.BufferGeometry();
  const motes=[];
  for(let i=0;i<64;i++){
    const near=i<32;
    motes.push((i%2?1:-1)*(near?9+sample(i)*4:11+sample(i)*2),
      level+.8+sample(i+3)*1.6,near?-7+sample(i+4)*2:13+sample(i+7)*16);
  }
  haze.setAttribute('position',new T.Float32BufferAttribute(motes,3));
  const mist=new T.Points(haze,new T.PointsMaterial({
    color:'#a2fff2',map:halo,size:8,transparent:true,opacity:.22,depthWrite:false,blending:T.AdditiveBlending,
  }));
  mist.name='Lagoon mist';
  kit.group.add(mist);
  world.motion.push(t=>{
    mist.position.y=.52*sin(t*1.7);
    mist.position.x=.58*cos(t*.89);
    mist.position.z=.76*sin(t*.54);
  });
  kit.glow([0,6,-16],'#ffb945',20,.28);
}

function lanternBoats({group},level,motion) {
  const paper=new Batch();
  for(const side of [-1,1]){
    const edges=[[0,.04,side*.16],[0,.48,side*.56],[1.28,.68,0],[.64,.04,0]];
    for(const tip of [-1,1]){
      const face=new T.BufferGeometry();
      const vertices=[0,1,2,0,2,3].flatMap(k=>[edges[k][0]*tip,edges[k][1],edges[k][2]]);
      face.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      paper.add(face,tip>0?'#ffc060':'#ed7632',[0,0,0]);
    }
  }
  paper.column([0,.45,0],.22,.3,.53,6,'#fff2a3');
  paper.add(new T.OctahedronGeometry(1),'#fffadd',[0,.89,0],[0,0,.18],[.13,.33,.13]);
  const src=paper.mesh('Paper lantern',true);
  const boats=new T.InstancedMesh(src.geometry,src.material,11);
  boats.name='Procession of floating lanterns';
  boats.boundingSphere=new T.Sphere(new T.Vector3(6,level,22),26);
  const glow=new T.BufferGeometry(),origins=new T.BufferAttribute(new Float32Array(boats.count*3),3);
  glow.setAttribute('position',origins);
  glow.boundingSphere=boats.boundingSphere;
  const halos=new T.Points(glow,new T.PointsMaterial({
    map:halo,size:7,color:'#ff8731',transparent:true,opacity:.88,blending:T.AdditiveBlending,depthWrite:false,
  }));
  group.add(boats,halos);
  const pose=new T.Object3D();
  motion.push(t=>{
    for(let i=0;i<boats.count;i++){
      const z=(i*4.2+t*1.3)%46.2,phase=t*2.4+i*5.73;
      pose.position.set(5.4+1.2*sin(.31*z+t*.21),level+.09+.11*sin(phase),z);
      pose.rotation.set(.13*sin(phase),-.51+.34*sin(.35*z),.075*cos(phase));
      pose.scale.setScalar(Math.min(1,z*.4,(46.2-z)*.35));
      pose.updateMatrix();
      boats.setMatrixAt(i,pose.matrix);
      origins.setXYZ(i,pose.position.x,pose.position.y+.63,z);
    }
    boats.instanceMatrix.needsUpdate=origins.needsUpdate=true;
  });
}

function harbour(kit,{body,lights,solid,level,clock,motion}) {
  lanternBoats(kit,level,motion);
  const cloth=new Batch(),hanging=new Batch(),flames=new Batch();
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
      const x=side*(15+2*sample(j+side)+(side<0 && j===4?6:0)),z=-11+9.6*j, floors=2+(j%2);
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
    const x=side*14,z=side<0?28:42;
    body.column([x,level+1.7,z],5.3,3.1,4.2,8,wood);
    solid.column([x,level+2,z],5.2,3.6,5,8,wood);
    for(let j=0;j<4;j++)body.column([x,level+1+j*.91,z],4.1+j*.48,4+j*.48,.18,8,j===2?mint:gold);
    body.column([x,8,z],.13,.32,17,8,wood);
    rigSail(cloth,x,15,z,10,12,side,true);
    for(let i=-2;i<=2;i++){
      body.box([x+i*1.05,1,z+2.14],[1.1,1.9,.74],wood);
      lights.box([x+i*1.05,1,z+2.53],[.81,1.13,.1],'#ffd078');
    }
    body.box([x,2,z+2.4],[6.2,.27,1.8],ink);
    body.box([x,2.16,z+3.26],[6.3,.09,.12],gold);
    solid.box([x,9,z+.6],[9.25,13,1.2],wood);
    for(const tip of [-1,1])body.beam([x,16,z],[x+tip*4.7,1,z],.055,gold);
  }
  hoist(kit.group,cloth,clock);
  for(const z of [-6,6,20,34]){
    const wire=u=>[u*12,(z<0?11.68:15.1)+1.75*u*u,z+u*3];
    for(let i=-8;i<8;i++){
      body.beam(wire(i/8),wire((i+1)/8),.048,wood,4);
      if((i+1)%3)continue;
      const [x,y,depth]=wire(i/8);
      lantern(hanging,flames,x,y-1.09,depth,.56);
      kit.glow([x,y-1,depth+.4],'#ff8026',5,.83);
    }
  }
  for(const lamps of [hanging.mesh('Swinging lanterns'),flames.mesh('Harbour firelight',true)]){
    lamps.material.onBeforeCompile=shader=>{
      shader.uniforms.clock=clock;
      shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 transformed=position;
        float pin=(position.z<0.?11.68:15.1)+1.75*pow(abs(position.x)/12.,2.);
        float swing=sin(2.*clock+position.z*.56)*.29;
        transformed.x+=(pin-position.y)*swing;
        transformed.y+=(pin-position.y)*swing*swing*.5;`);
    };
    kit.group.add(lamps);
  }
}

function breakers({group},clock,level) {
  // Two mirrored strips. As the swell peaks the upper lip curls back over
  // the face, then collapses into the white water around the causeway.
  const shape=new T.PlaneGeometry(1,1,28,120);
  const material=new T.ShaderMaterial({
    uniforms:{clock,grain:{value:noise},level:{value:level}},side:T.DoubleSide,
    vertexShader:`
      uniform float clock,level;
      varying vec3 surf;
      void main(){
        float z=uv.y*74.-22.;
        float phase=clock*1.83+z*.52+.33*sin(z*1.3)+float(gl_InstanceID)*2.;
        float energy=pow(.5+.5*sin(phase),2.);
        float t=uv.x,face=sin(t*3.141593);
        float crest=pow(max(face,0.),3.);
        float fade=smoothstep(-22.,-13.,z)*(1.-smoothstep(42.,52.,z));
        float side=gl_InstanceID==0?-1.:1.;
        float lane=smoothstep(3.,10.,z);
        float h=(2.6+4.1*energy+.27*sin(z*3.+clock*4.)+(1.-lane)*1.78)*fade;
        float x=5.+(1.-lane)*3.+t*13.-crest*(2.15+1.6*energy);
        vec3 p=vec3(side*x+lane*1.85*sin((z-6.6)*.34),level-.19+h*crest,z);
        surf=vec3(t,z,energy);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 surf;
      uniform float clock;
      uniform sampler2D grain;
      void main(){
        float t=surf.x;
        float n=texture2D(grain,vec2(t*.27-clock*.064,surf.y*.029)).r;
        float streak=texture2D(grain,vec2(t*.09-clock*.085,surf.y*.161)).r;
        float lip=abs(t-.49+.078*(n-.5));
        float white=1.-smoothstep(.014,.084,lip-.029*streak);
        vec3 c=mix(vec3(.004,.042,.109),vec3(.008,.49,.54),pow(max(0.,1.-lip*2.),2.)*(.55+.45*n));
        c+=vec3(.16,.49,.66)*pow(streak,5.)*(1.-lip);
        c+=vec3(.65,.9,1.)*white*(.63+surf.z*.6);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  const surf=new T.InstancedMesh(shape,material,2);
  surf.boundingSphere=new T.Sphere(new T.Vector3(0,level,15),47);
  surf.name='Reef breakers';
  group.add(surf);
}

function squall(kit,clock,level,motion) {
  const {group}=kit;
  const lines=[];
  for(let i=0;i<1460;i++){
    const x=sample(i)*70-35,y=sample(i+1900)*34,z=sample(i+3100)*68-28;
    lines.push(x,y,z,x,y,z);
  }
  const rain=new T.BufferGeometry();
  rain.setAttribute('position',new T.Float32BufferAttribute(lines,3));
  rain.boundingSphere=new T.Sphere(new T.Vector3(0,12,6),57);
  const streaks=new T.LineSegments(rain,new T.ShaderMaterial({
    uniforms:{clock,rainfall:{value:.21}},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock;
      void main(){
        float drop=mod(position.y-clock*(17.+fract(position.x)*6.),34.);
        drop+=gl_VertexID%2==0?0.:.76;
        vec3 p=vec3(position.x+.29*drop-5.,drop-5.,position.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:'uniform float rainfall; void main(){gl_FragColor=vec4(.58,.78,1.,rainfall);}'
  }));
  streaks.name='Salt rain';
  group.add(streaks);
  const lightning=new Batch();
  let point=[-23,25,-33];
  for(let i=1;i<19;i++){
    const end=[-23+sample(i)*3-.24*i,25-1.48*i,-33];
    lightning.beam(point,end,.063,'#dbffff',4);
    if(i%4===0)lightning.beam(point,[end[0]+(i%8?4:-4),end[1]-2,-33],.026,'#bce0ff',3);
    point=end;
  }
  const bolt=lightning.mesh('Distant lightning',true);
  bolt.material.transparent=true;
  bolt.material.depthWrite=false;
  group.add(bolt);
  const glow=kit.glow([-23,13,-32],'#819aff',49,0);
  const boat=new Batch();
  boat.column([0,.3,0],2.9,1.95,1.28,8,wood);
  boat.column([0,.95,0],2.94,2.91,.13,8,gold);
  boat.beam([0,0,0],[0,8,0],.1,gold);
  for(const side of [-1,1]){
    const canvas=new T.BufferGeometry();
    canvas.setAttribute('position',new T.Float32BufferAttribute([
      side*.12,1.25,0,side*3.14,1.53,.53,side*.12,side<0?7.8:6.3,0,
    ],3));
    boat.add(canvas,'#fff5ce',[0,0,0]);
  }
  const ship=boat.mesh('Homeward bound',true);
  ship.scale.z=.52;
  group.add(ship);
  motion.push(t=>{
    ship.position.set(-21+4*cos(t*.21),level+.29*sin(t*1.73),-22+1.24*sin(t*.44));
    ship.rotation.z=.14*sin(t*1.4);
    const storm=1-kit.gate.progress;
    streaks.material.uniforms.rainfall.value=.04+.17*storm;
    const pulse=storm*Math.pow(.5+.5*cos(t*.67-2.71),64);
    glow.material.opacity=.77*pulse;
    bolt.material.opacity=.84*pulse;
  });
}

function beacon(kit,{body,solid,lights,level,motion,clock}){
  breakers(kit.exterior,clock,level);
  squall(kit.exterior,clock,level,motion);
  // Staggered basalt paving and low tidal stacks lead to the keep.
  const path=new Batch(),lamps=new Batch(),glows=[];
  const harbor=kit.exterior;
  for(let i=0;i<19;i++){
    const z=6.6+i*2.4, x=1.85*sin(i*.34), h=level+2.1+.21*sin(i);
    for(let j=-1;j<=1;j++){
      const top=h+.17*sample(i+j);
      path.box([x+j*2.42,top-1.8,z],[2.39,3.6,2.33],stone[(i+j+7)%6]);
      path.box([x+j*2.42,top,z],[2.32,.09,2.22],i%3?'#42627b':'#547086');
    }
    solid.box([x,h-1.75,z],[7.2,3.6,2.4],ink);
    for(const side of [-1,1]){
      const edge=x+side*3.38;
      if(i%3===0){
        path.column([edge,h+.5,z],.33,.56,2.8,6,ink);
        path.column([edge,h+1.95,z],.41,.41,.22,6,gold);
        lamps.column([edge,h+2.21,z],.08,.31,.43,6,amber);
        glows.push({lamp:harbor.glow([edge,h+2.3,z],amber,3.6,0),at:(18-i)*.026+.1});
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
  // Each row rises as a rigid unit. The same two draws cover all 19 steps.
  const lift={value:0};
  for(const segment of [path.mesh('Tidal steps'),lamps.mesh('Path lights',true)]){
    segment.material.onBeforeCompile=shader=>{
      shader.uniforms.lift=lift;
      shader.vertexShader='uniform float lift;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        float row=floor((position.z-5.4)/2.4);
        float onset=(18.-row)*.026+${segment.material.isMeshBasicMaterial?'.10':'0.'};
        vec3 transformed=position;
        transformed.y-=6.*(1.-smoothstep(onset,onset+.18,lift));
      `);
    };
    harbor.group.add(segment);
  }
  motion.push(()=>{
    lift.value=kit.gate.progress;
    for(const {lamp,at} of glows)lamp.material.opacity=.67*T.MathUtils.smoothstep(lift.value,at+.09,at+.2);
  });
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
  const lens=new Batch();
  lens.column([towerX,18,towerZ],3.7,3.7,4.1,12,'#fff4bb');
  const lamp=lens.mesh('Watch light',true);
  kit.group.add(lamp);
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
    const power=T.MathUtils.smoothstep(lift.value,.63,.89);
    lamp.material.color.setScalar(.04+power);
    sweep.visible=power>0;
    shaft.scale.setScalar(power);
    sweep.rotation.y=-2.55+.56*sin(.8*t);
    flash.material.opacity=power*(.41+.59*Math.pow(sin(-sweep.rotation.y),8));
  });
}

function buildForgeDrive({group},solid,clock) {
  const {sin,cos,PI}=Math, tau=2*PI, gold='#eeb459',copper='#a75928',steel='#155569';
  const frame=new Batch(), rotor=new Batch(), follower=new Batch();
  function wheel(b,r,count,thickness,spokes) {
    for(const [scale,depth,color] of [[1,0,copper],[.93,.2,gold],[.75,0,steel],[.7,.16,gold],[.28,.1,gold]]) {
      b.ring([0,0,depth],r*scale,thickness*(scale===1?1:.45),color,[0,0,0],48);
    }
    for(let j=0;j<count;j++){
      const a=j*tau/count;
      b.box([r*1.05*sin(a),r*1.05*cos(a),0],[r*.13,r*.18,thickness*3],gold,[0,0,-a]);
    }
    for(let j=0;j<spokes;j++){
      const a=j*tau/spokes;
      b.beam([0,0,0],[r*sin(a),r*cos(a),0],thickness*.7,copper);
      b.box([r*.84*sin(a),r*.84*cos(a),.03],[r*.27,r*.24,.68],steel,[0,0,-a]);
      b.add(new T.OctahedronGeometry(thickness*.62),gold,[r*.84*sin(a),r*.84*cos(a),.47]);
    }
    b.column([0,0,.25],r*.22,r*.28,1.26,16,gold,[PI/2,0,0]);
    b.column([0,0,.92],r*.15,r*.2,.14,12,steel,[PI/2,0,0]);
  }
  wheel(rotor,3.48,28,.26,14);wheel(follower,1.74,14,.15,7);
  const all=[];
  function assembly(b,name) {
    const mesh=b.mesh(name);
    const inst=new T.InstancedMesh(mesh.geometry,mesh.material,6);
    inst.name=name;
    inst.boundingSphere=new T.Sphere(new T.Vector3(0,4,11),29);
    inst.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(inst);
    return inst;
  }
  const water=assembly(rotor,'Tidal wheels'),gear=assembly(follower,'Driven pinions');
  for(const z of [-6,13,31])for(const side of [-1,1]){
    const x=10.1*side;
    const y=1.32;
    all.push({side,x,y,z});
    frame.column([x,2.55,z-.8],.52,.91,9,8,steel);
    frame.column([x,7.25,z-.8],.74,.65,.59,8,gold);
    frame.beam([x,1,z-.85],[x,6.75,z-.8],.33,copper);
    solid.box([x,1.5,z],[5.1,7.6,1.3],steel,[0,-side*.91,0]);
    solid.box([x,6.9,z],[2.8,3.9,1.1],steel,[0,-side*.91,0]);
  }
  group.add(frame.mesh('Foundry axles'));
  // A single points draw combines 2,688 droplets, steam motes and sparks.
  const positions=[],data=[];
  for(const {x,y,z,side} of all)for(let i=0;i<448;i++){
    const type=i<292?0:i<380?1:2;
    positions.push(x,y,z);
    data.push((i*.618034)%1,(i*.27181)%1,side,type);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('params',new T.Float32BufferAttribute(data,4));
  const m=new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock;attribute vec4 params; varying vec4 tint;
    void main(){
        float a=params.x,b=params.y,s=params.z,k=params.w;
        float t=fract(a+clock*(k<0.5?1.2:k<1.5?.35:.73));
        vec3 p=position;
        float size=.1;
        if(k<.5){
            p.x-=s*(.5+2.7*b+1.6*t);
            p.y+=2.6*b-1.3-6.*t*t;
            p.z+=1.+a+1.4*t;
            size=.12+.21*b;
            tint=vec4(.31,.89,1.,.8*(1.-t*t));
        }else if(k<1.5){
            p.y+=6.+4.*t;
            p.x-=s*(.2+2.*t+sin(b*27.+3.*t)*(.3+t));
            p.z+=.5*cos(19.*b)-.5;
            size=.7+t*1.9;
            tint=vec4(.9,.81,.7,.09*(1.-t));
        }else{
            p.y+=3.+5.*t-6.*t*t;
            p.x-=s*(1.1+3.*b*t);
            p.z+=.8+1.5*b;
            tint=vec4(1.,.44,.05,1.-t);
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(size*520./max(1.,-view.z),1.,80.);
    }`,
    fragmentShader:`varying vec4 tint;void main(){float a=max(0.,1.-length(gl_PointCoord*2.-1.));gl_FragColor=vec4(tint.rgb,tint.a*a*a);}`
  });
  const fx=new T.Points(g,m);
  fx.name='Steam, sparks and spray';
  g.boundingSphere=water.boundingSphere;
  group.add(fx);
  // Six small spillways, sharing a single draw and the channel clock.
  const spout=new T.PlaneGeometry(1,1,8,16);
  const jets=new T.InstancedMesh(spout,new T.ShaderMaterial({
    uniforms:{clock,grain:{value:noise}},side:T.DoubleSide,
    vertexShader:`
      varying vec2 v;
      void main(){
          v=uv;
          float t=1.-uv.y;
          vec3 p=vec3(position.x*(.78+.68*t),-3.69*t*t,2.85*t+.91);
          p.y+=.16*cos(position.x*5.);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float clock;
      uniform sampler2D grain;
      void main(){
          float stream=texture2D(grain,vec2(v.x*.18,v.y*.042+clock*.088)).r;
          float foam=pow(abs(v.x*2.-1.),3.)+.47*pow(1.-v.y,4.);
          gl_FragColor=vec4(vec3(.02,.34,.46)+vec3(.69,.94,1.)*(foam+.57*stream),1.);
      }`
  }),all.length);
  all.forEach(({x,y,z,side},i)=>{
      const matrix=new T.Matrix4().makeRotationY(-side*.91);
      jets.setMatrixAt(i,matrix.setPosition(x,y,z));
  });
  jets.name='Axle sluices';
  jets.boundingSphere=water.boundingSphere;
  group.add(jets);
  const ribs=new Batch();
  for(let z=-16;z<42;z+=7)for(let i=0;i<12;i++){
    const pt=k=>[11.94*cos(k*PI/12),4.84+10.19*sin(k*PI/12),z+.07];
    ribs.beam(pt(i+.05),pt(i+.94),.094,'#58ffe8',5);
  }
  const rim=ribs.mesh('Cyan running lights',true);
  rim.material.onBeforeCompile=shader=>{
    shader.uniforms.clock=clock;
    shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <color_vertex>',
      '#include <color_vertex>\n vColor.rgb *= .12+.88*pow(.5+.5*sin(position.z*.23+clock*3.),4.);');
  };
  group.add(rim);
  const a=new T.Object3D();
  return t=>{
      all.forEach(({x,y,z,side},i)=>{
        a.position.set(x,y,z);
        a.rotation.set(0,-side*.91,t*.56*side,'YXZ');a.updateMatrix();
        water.setMatrixAt(i,a.matrix);
        a.position.y+=5.44;a.rotation.z=-t*1.12*side+.21;a.updateMatrix();
        gear.setMatrixAt(i,a.matrix);
      });
      water.instanceMatrix.needsUpdate=gear.instanceMatrix.needsUpdate=true;
  };
}

// A broad upper fall spills into a short pool at the tunnel mouth. The lower
// fall keeps spilling down the cliff even when the upper current divides.
function forgeCascade({group,glow,gate},{body,solid,lights,level,clock,motion}) {
  const opening={value:0};
  const pilotLocal=new T.Vector3(), eyeLocal=new T.Vector3();
  group.updateWorldMatrix(true,false);
  const frame=group.matrixWorld.clone().invert();
  motion.push((time,pilot,eye)=>{
    // Hold the opening until the entire chase arm clears the sheet. Derive
    // it from position so hovering, reversing and reduced motion also work.
    pilotLocal.copy(pilot).applyMatrix4(frame);
    eyeLocal.copy(eye).applyMatrix4(frame);
    // An island overview is not a chase camera and should never reveal it.
    if(eyeLocal.distanceToSquared(pilotLocal)>48*48)eyeLocal.copy(pilotLocal);
    const dz=eyeLocal.z-pilotLocal.z;
    const u=dz ? T.MathUtils.clamp((46-pilotLocal.z)/dz,0,1) : 0;
    eyeLocal.lerpVectors(pilotLocal,eyeLocal,u);
    const along=Math.abs(eyeLocal.z-46);
    const across=Math.max(0,Math.abs(eyeLocal.x)-8,Math.abs(eyeLocal.y-7)-8);
    // Once solved, reopen freely on return. Hold the first reveal for
    // the pilot watching from the outer approach before resuming proximity.
    const proximity=1-T.MathUtils.smoothstep(Math.hypot(along,across*1.6),4,18);
    const reveal=1-T.MathUtils.smoothstep(gate.elapsed,4.5,6.5);
    // Don't close again on someone who solved the seals from a hover.
    const approach=T.MathUtils.smoothstep(pilotLocal.z,46,55) *
      (1-T.MathUtils.smoothstep(pilotLocal.z,82,86)) *
      (1-T.MathUtils.smoothstep(Math.abs(pilotLocal.x),16,21));
    opening.value=gate.progress*Math.max(proximity,reveal,approach);
  });

  const uniforms={clock,opening,grain:{value:noise}};
  const water=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      uniform float clock,opening;
      varying vec3 flow;
      varying float edge;
      void main(){
        float side=gl_InstanceID%2==0?-1.:1.;
        bool upper=gl_InstanceID<2;
        float u=uv.x, t=1.-uv.y, fall=sqrt(t);
        float phase=side*u*28.+clock*.92;
        float arch=smoothstep(.01,.43,t);
        float curl=.34*sin(19.*fall+clock*2.1+side)+.14*sin(31.*fall+clock*3.7);
        float rim=opening*arch*(10.7+curl-1.67*smoothstep(.69,1.,t));
        float width=upper?13.4:10.6;
        float x=mix(upper?rim-.12:-.17,width+fall*1.15,u);
        float y=upper?20.5-23.*t:-2.15-45.*t;
        float z=upper?43.85+4.15*fall:49.74+5.*fall;
        x+=fall*.32*sin(phase+fall*6.)*smoothstep(0.,.11,u);
        z+=.24*cos(phase+fall*5.)+.37*cos(phase*.36)+.11*sin(phase*3.);
        edge=upper?opening*arch:0.;
        flow=vec3(u*side,fall,t);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(side*x,y,z,1.);
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform float clock;
      varying vec3 flow;
      varying float edge;
      void main(){
        float u=flow.x,t=flow.z;
        float v=flow.y-clock*.79;
        float warp=texture2D(grain,vec2(u*.27,v*.052)).r-.5;
        float s=u+warp*.023+.005*sin(8.*v+u*12.);
        float folds=texture2D(grain,vec2(s*.21,flow.y*.019-clock*.009)).r;
        float strands=texture2D(grain,vec2(s*1.08,v*.048)).r;
        float flecks=texture2D(grain,vec2(s*1.67,v*.34)).r;
        float streak=smoothstep(.52,.96,strands+.23*warp);
        float spray=smoothstep(.72,.98,flecks)*smoothstep(.37,.9,strands);
        float foam=smoothstep(.71,1.,t+.18*warp)+.7*(1.-smoothstep(.0,.18,t));
        float lip=edge*(1.-smoothstep(.0,.095,abs(u)));
        vec3 c=mix(vec3(.003,.049,.115),vec3(.02,.56,.57),folds*.77+strands*.32);
        c+=vec3(.09,.5,.59)*(streak+.28*warp+.34*t);
        c+=vec3(.64,.92,1.)*(foam*.46+lip*.77+.5*spray+.25*streak*streak);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  const falls=new T.InstancedMesh(new T.PlaneGeometry(1,1,44,40),water,4);
  falls.name='Forge cascade';
  falls.boundingSphere=new T.Sphere(new T.Vector3(0,-13,49),39);
  group.add(falls);

  // Mist and ballistic droplets share a single GPU draw. The spray tracks
  // the moving contact line instead of lingering across the flight path.
  const seeds=new Float32Array(1440*3);
  for(let i=0;i<seeds.length;i++) seeds[i]=sample(i);
  const jets=new T.BufferGeometry();
  jets.setAttribute('position',new T.BufferAttribute(seeds,3));
  jets.boundingSphere=new T.Sphere(new T.Vector3(0,0,48),19);
  const mist=new T.Points(jets,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float clock,opening;
      varying float alpha;
      void main(){
        bool fog=gl_VertexID%9==0;
        float side=gl_VertexID%2==0?-1.:1.;
        float life=fract(position.x+clock*(fog?.36:1.1+position.z*.67));
        float h=4.*life*(1.-life);
        float x=mix(opening*9.,14.,position.y)-life*(position.z-.28)*4.;
        float y=-2.27+h*(.65+2.85*position.z);
        vec3 p=vec3(side*x,y,47.7+2.*life+sin(19.*position.z));
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float size=fog?5.+life*6.:.08+position.z*.19;
        gl_PointSize=clamp(size*510./max(1.,-view.z),1.,136.);
        alpha=(fog?.032:.65)*h*smoothstep(1.,5.,-view.z);
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){
        float d=max(0.,1.-length(gl_PointCoord*2.-1.));
        gl_FragColor=vec4(.54,.94,1.,alpha*d*d);
      }`
  }));
  mist.name='Forge plunge pool mist';
  group.add(mist);

  // Ferns grow from cracks on the wet ledges. Alternating leaflets taper
  // along a bowed stem, with the outer fronds drooping over the stone.
  const greens=['#17715e','#319463','#8cbf55','#42b992'];
  function fern(x,y,z,scale) {
    for(let j=0;j<5;j++){
      const a=(j-2)*.78;
      const length=scale*(1.73+.48*cos(j*11));
      const stem=t=>[x+length*sin(a)*t,y+scale*(2.55*t-2.86*t*t+.58*cos(a)*t),z+length*cos(a)*t];
      for(let i=1;i<=7;i++){
        const p=stem(i/7);
        body.beam(stem((i-1)/7),p,.035*scale,'#55804c',3);
        for(const sign of [-1,1]){
          const b=a+.92*sign,r=scale*(.52-.042*i);
          body.add(new T.OctahedronGeometry(1),greens[(i+j)%4],
            [p[0]+r*sin(b)*.67,p[1]+.05,p[2]+r*cos(b)*.67],
            [i*.095-.4,b,sign*.21],[r*.42,r*.17,r]);
        }
      }
    }
  }
  // Broken basalt shoulders and a mossy overhang conceal the edges of the
  // curtain. Only the stone is solid. The water never blocks a flight.
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const x=side*(15.8+sample(i)*3.8),z=45+sample(i+7)*4;
      const top=19-i*2.9+sample(i+1)*3.4;
      rock(body,x,top-25,z,4.2,26,4.4,i);
      rock(body,x,top-1.5,z,4.6,3.7,4,i+2);
      if(i%2===0)palms(body,x,top+.8,z,1.17);
    }
    for(const [i,h] of [1.7,9.6,15.2].entries()){
      const x=side*(14.5+cos(i*3)),z=52.23-i*.32;
      rock(body,x,h-2.63,z-1.14,4.25,3.1,3.25,2+i);
      body.add(new T.DodecahedronGeometry(1),'#226555',[x,h-.34,z],[.04,i,.06],[3.45,.61,2.12]);
      fern(x-side*1.24,h,z+1.08,1.13);
      fern(x+side*1.46,h,z+.62,1.49);
      for(let k=0;k<4;k++){
        const X=x+(k-2)*.97;
        const n=3+(i*7+k*5)%9;
        for(let j=0;j<n;j++){
          const Y=h-.43*j;
          const p=[X+.13*cos(j*1.4),Y,z+1.85];
          body.beam([X,Y+.43,z+1.85],[X,Y,z+1.85],.041,'#247454',4);
          body.add(new T.OctahedronGeometry(1),greens[(j+k)%4],p,[.16,j,.53*cos(j*1.4)],[.22,.44,.11]);
        }
      }
    }
    solid.box([side*17,-12,46],[10,59,9],ink);
    for(let i=0;i<5;i++){
      const x=side*(11+i*1.51);
      // Keep tall pillars upright so their crowns stay out of the stream.
      body.column([x,-23,48],2.26,3.67,42+sample(i)*2,7,stone[i]);
      rock(body,x,level,49,2.4,1.7+sample(i)*2,3.2,i+1);
    }
    for(let j=0;j<4;j++)rock(body,side*(8.1+j),level-.48,50.1+.32*sin(j),1.45,.97+sample(j),1.43,j+1);
    // Small amber pilot lights mark the safe gap in the rock.
    const x=side*10.63,z=51.4;
    solid.box([x,1.5,z],[1.5,7,1.2],ink);
    body.column([x,.92,z],.32,.68,4.1,7,ink);
    for(const h of [2.26,2.77,5.07])body.column([x,h,z],.62,.62,.19,7,gold);
    body.ring([x,3.92,z],1.14,.09,gold,[0,0,0],4);
    body.ring([x,3.92,z],1.38,.044,mint,[0,0,0],24);
    body.column([x,5.54,z],.035,.39,.94,6,gold);
    lights.add(new T.OctahedronGeometry(1),'#ffe391',[x,3.92,z],[0,0,0],[.38,.76,.38]);
    glow([x,3.92,z+.4],'#ff9825',5,.83);
  }
  for(let i=-6;i<=6;i++){
    const x=i*2.25;
    rock(body,x,22.15+sample(i),41.76,3.8,2.79,3.25,i);
    if(i%2!==0){
      body.add(new T.DodecahedronGeometry(1),'#275643',[x,21.32,44.73],[.08,i,0],[2.89,.67,2.4]);
      fern(x,21.86,46.53,1.35);
    }
    if(i%3!==0)palms(body,x,24,43,.86);
  }
  solid.box([0,19,42],[26,7,5],ink);
  solid.box([0,level-16,46.8],[24,32,6],ink);
}

function forge(kit,{body,solid,lights,level,motion,clock}){
  const cliff=new Batch(),markers=new Batch();
  forgeCascade(kit.exterior,{body:cliff,solid,lights:markers,level,clock,motion});
  kit.exterior.group.add(cliff.mesh('Cascade headland'),markers.mesh('Pilot lights',true));
  motion.push(buildForgeDrive(kit,solid,clock));
  for(let i=0;i<9;i++){
    const z=-16+i*7;
    for(let j=0;j<=12;j++){
      const a=j*PI/12;
      // Leave headroom for the chase camera at the outer two archways.
      const radius=i>=7?18.8:17;
      rock(body,radius*cos(a),3+radius*sin(a),z,5,4+sample(i+j)*2,7,i*7+j);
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
function spray(kit,{level,clock},cascade){
  const count=cascade?780:540, xyz=new Float32Array(count*3);
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(xyz,3);
  geometry.setAttribute('position',positions);
  const foam=new T.Points(geometry,new T.PointsMaterial({
    map:halo,size:cascade?.8:.54,color:'#bcffff',transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }));
  foam.renderOrder=-1;
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,level+2,20),40);
  kit.group.add(foam);

  for(let i=0;i<count;i++)positions.setXYZ(i,sample(i),sample(i+120),sample(i+621));
  foam.material.onBeforeCompile=shader=>{
    shader.uniforms.timer=clock;
    shader.uniforms.cascade={value:cascade};
    shader.uniforms.level={value:level};
    shader.vertexShader='uniform float timer; uniform float level; uniform bool cascade;\n'+shader.vertexShader.replace('#include <begin_vertex>',[
      'float a=position.x,b=position.y,c=position.z;',
      'float u=fract(b+timer*(.65+.43*c));',
      'bool inner=cascade && a<.48;',
      'float z=inner?-8.+3.*a:(cascade?13.+16.*(a-.48)/.52:-13.+62.*a);',
      'float side=gl_VertexID%2==1?1.:-1.;',
      'float swell=cascade?1.:pow(.5+.5*sin(timer*1.83+z*.52+.33*sin(z*1.3)+1.-side),2.);',
      'float lane=smoothstep(3.,10.,z);',
      'float x=inner?8.8+4.*c-u*b:(cascade?12.4:9.3+3.*(1.-lane)-1.6*swell)+1.7*c-u*(1.5+3.*b);',
      'float h=cascade?0.:2.1+4.*swell+1.78*(1.-lane);',
      'vec3 transformed=vec3(side*x+(cascade?0.:lane*1.85*sin((z-6.6)*.34)),level+h+4.*u*(1.-u)*swell*(1.+3.*c),z+u*(inner?2.4:.55));'
    ].join('\n'));
  };

}

// Build the outside separately. Each closed landmark still has a silhouette
// from the sea and from above, without rendering the exhibits through cracks.
function headland(id,{group,gate},colliders) {
  const bank=new Batch(),front=gate.z-1;
  if(id==='experience'){
    // Two flanking breakwaters frame the harbour mouth. The channel beyond
    // them is hidden until the drawbridge lifts.
    for(const sign of [-1,1]){
      for(let j=0;j<12;j++){
        const x=sign*(18+3*sin(j*.71)),z=front-j*5;
        rock(bank,x,-3,z,5,5+sample(j)*3,6,j);
        bank.column([x,1,z],.46,.69,6,7,wood);
        bank.column([x,3.8,z],.55,.62,.34,8,gold);
        if(j)bank.beam([x,2.7,z],[sign*(18+3*sin((j-1)*.71)),2.7,z+5],.14,wood);
      }
    }
    group.add(bank.mesh('Harbour breakwaters'));
    return;
  }
  if(!['about','projects','education'].includes(id))return;
  const grove=id==='about', alpine=id==='education';
  const base=grove?-5:alpine?-24:-34;
  const height=grove?20:alpine?26:23;
  const outer=new Batch();
  // An irregular, continuous ridge over the passage. Join adjacent
  // cross sections edge to edge so the sky cannot show between boulders.
  const rings=[];
  for(let i=0;i<=12;i++){
    const z=front-(front+23)*i/12;
    const ridge=Math.sin(PI*i/12);
    const row=[];
    for(let j=0;j<=12;j++){
      const a=j*PI/12, seed=i*31+j;
      const width=17+sample(seed)*2.4+ridge*2.2;
      const x=width*cos(a);
      // The Windworks sit just above the north lip of the observatory.
      const saddle=alpine ? T.MathUtils.smoothstep(-z,5,19)*15 : 0;
      const y=(j===0||j===12) ? base : 9+(height-9+ridge*(alpine?8:3)+sample(seed)*2-saddle)*sin(a);
      const pt=[x,y,z+sample(seed+153)*1.7];
      row.push(pt);
      if(i && j){
        const prev=rings[i-1];
        const verts=[prev[j-1],prev[j],pt,pt,row[j-1],prev[j-1]];
        for(let k=0;k<2;k++){
          const face=new T.BufferGeometry();
          face.setAttribute('position',new T.Float32BufferAttribute(verts.slice(k*3,k*3+3).flat(),3));
          outer.add(face,stone[Math.floor(sample(seed+93*k)*stone.length)], [0,0,0]);
        }
      }
      if(j===0||j===12)continue;
      const green=grove || (!alpine && sample(seed+12)>.74);
      const h=1.7+sample(seed+212)*2.4;
      rock(bank,x,y,z,4.8,h,5.7,seed);
      if(green){
        const tint=['#0c4735','#186043','#294f35','#126051','#244837'][seed%5];
        bank.add(new T.IcosahedronGeometry(1),tint,[x,y+h*.78,z],[.23,seed,.2],[4.6,h*.72,4.4]);
        if(j%2===0)palms(bank,x,y+h*1.21,z,1.45);
      }else if(alpine && j%2===0 && z>0){
        bank.column([x,y+h*.53,z],.43,3.8,4+h,5,'#394668',[.25,seed,.19]);
      }
    }
    rings.push(row);
  }
  // Talus and vegetation soften the vertical water line on exposed flanks.
  for(const side of [-1,1])for(let i=0;i<=14;i++){
    const z=front-(front+23)*i/14, r=sample(i+60*side);
    const x=side*(18+2.7*sin(i*.65)+r*2), y=5+4*cos(i*1.74);
    rock(bank,x,base*.5,z,5+r*2,y-base*.54+4,5,i);
    if(grove){
      rock(bank,x+side*2,0,z+1,4+r*2,3+r*4,5,i+2);
      palms(bank,x+side*3,3+r*2,z,1.5);
    }
  }
  // Upright buttresses keep the back wall behind the mechanisms, even
  // where the foundations continue a long way down the slope.
  for(let j=0;j<11;j++){
    const top=(alpine?11:height-3)+sample(j)*4;
    bank.column([(j-5)*3.4,(top+base)/2,-22],3,4.6,top-base,7,stone[j%stone.length]);
  }
  const ridge=outer.mesh(id+' ridge');
  group.add(ridge,bank.mesh(grove?'Emerald canopy':alpine?'Observatory spurs':'Basalt terraces'));
  colliders.push(ridge);
}

export function buildApproach(id,kit,colliders) {
  headland(id,kit.exterior,colliders);
  if(id==='education'||id==='skills')return buildMountain(id,kit,colliders);
  const body=new Batch(), lights=new Batch(), solid=new Batch(), motion=[];
  const clock={value:0}, level={about:-2.4,experience:-3.6,projects:-2.1,contact:-5.3}[id];
  const world={body,lights,solid,clock,level,motion};
  channel(id==='projects'?kit:kit.exterior,id,clock,level);
  if(id==='experience'){
    const mist=new T.BufferGeometry(),points=[];
    for(let i=0;i<80;i++) points.push((sample(i)-.5)*30,2+sample(i+40)*9,sample(i+80)*42-8);
    mist.setAttribute('position',new T.Float32BufferAttribute(points,3));
    const fog=new T.Points(mist,new T.PointsMaterial({
      map:halo,size:37,color:'#607e91',transparent:true,depthWrite:false
    }));
    fog.name='Harbour fog';
    kit.exterior.group.add(fog);
    motion.push(t=>{
      fog.position.x=2.3*sin(.53*t);
      fog.position.y=1.1*cos(.42*t);
      fog.material.opacity=.84*(1-T.MathUtils.smoothstep(kit.gate.progress,.05,.8));
      fog.visible=fog.material.opacity>0;
    });
  }
  if(id==='about'||id==='contact')spray(id==='about'?kit:kit.exterior,world,id==='about');
  ({about:quay,experience:harbour,projects:forge,contact:beacon})[id](kit,world);
  kit.group.add(body.mesh(id+' approach'));
  if(lights.positions.length) kit.group.add(lights.mesh(id+' approach lights',true));
  const shell=solid.mesh(id+' approach walls');
  shell.visible=false;
  kit.group.add(shell);
  colliders.push(shell);
  return (time,pilot,eye)=>{
    clock.value=time;
    for(const update of motion)update(time,pilot,eye);
  };
}

// A single world-space moon and horizon keep their bearings in free flight.
// The original skydome has opaque cloud triangles across the upper galleries.
export function islandSky(root, clock = {value:0}) {
  for(const name of ['ISLE_17_ile-nuage_0','ISLE_17_LUNE_0']) {
    const dome=root.getObjectByName(name);
    if(dome)dome.visible=false;
  }
  const material=new T.ShaderMaterial({
    uniforms:{clock,grain:{value:noise}},
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      }`,
    fragmentShader:`varying vec3 direction;
      uniform sampler2D grain;
      uniform float clock;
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
        sky+=stars*(.8+.2*sin(clock*2.+seed*134.))*vec3(.64,.83,1.)*smoothstep(.05,.25,h);
        float lunar=n(ray.xy*.27)*.29+n(ray.xy*.96)*.18;
        sky=mix(sky,vec3(.68,.93,1.12)-lunar*.49,1.-smoothstep(.063,.065,d));
        vec2 q=uv*vec2(.26,.065)+vec2(clock*.00052,0.);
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
