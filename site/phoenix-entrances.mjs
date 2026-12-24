import * as T from './vendor/three.module.min.js';
import { Batch, halo } from './phoenix-craft.mjs';

const {sin,cos,PI}=Math, tau=2*PI, smooth=T.MathUtils.smoothstep;
const seed=i=>T.MathUtils.euclideanModulo(sin(i*731.19+97)*27843,1);
const gold='#ebb657',wood='#63352c',night='#14263b',ice='#77fff2',sun='#fff1ab';
const origin=[0,0,0];
const games={
  about:{z:35,duration:2.6,title:'Follow the butterflies',noun:'butterfly',ordered:true,
    points:[[-4,8,47],[4.3,9,44],[0,10,41]]},
  experience:{z:44,duration:2.6,title:'Hold to light both fires',noun:'brazier',
    points:[[-7,7.3,47],[7,7.3,47]]},
  projects:{z:46,duration:2.35,title:'Strike each seal on gold',noun:'seal',
    points:[[-6,5.5,52],[6,5.5,52]]},
  education:{z:32,duration:2.8,title:'Trace the brightest stars',noun:'star',ordered:true,
    points:[[-8,7,33.5],[-4.4,12,33.5],[0,9.1,33.5],[4.6,13,33.5],[8,7.6,33.5]]},
  skills:{z:21,duration:3.9,title:'Ride the wind rings',noun:'wind ring',ordered:true,
    points:[[-3.4,8,46],[3.6,9.5,37],[0,8,28.5]]},
  contact:{z:31,duration:4.6,title:'Echo the beacon notes',noun:'beacon',ordered:true,
    points:[[0,5.9,34],[-8.6,2.4,43],[8.6,2.4,43]]},
};

function mesh(group,b,name,lit=false){
  const obj=b.mesh(name,lit);
  group.add(obj);
  return obj;
}
function haloAt(group,color,size){
  const sprite=new T.Sprite(new T.SpriteMaterial({color,map:halo,blending:T.AdditiveBlending,
    transparent:true,depthWrite:false,toneMapped:false}));
  sprite.scale.setScalar(size);
  group.add(sprite);
  return sprite;
}
function star(b,point,size,tint){
  for(const [x,y] of [[.23,1],[.84,.23]])b.add(new T.OctahedronGeometry(size),tint,point,origin,[x,y,.24]);
}

// Each court owns its progress. Flying away only dismisses the controls.
export function createEntrance(stop,group,audio) {
  const id=stop.id,spec=games[id];
  group.updateWorldMatrix(true,false);
  const frame=group.matrixWorld.clone().invert();
  const local=new T.Vector3();
  const gate={
    ...spec,id,stop,group,frame,elapsed:0,completed:false,count:0,progress:0,near:false,nearTime:0,charging:-1,
    targets:spec.points.map((point,i)=>{
      const node=new T.Group();
      node.name=id+' '+spec.noun+' '+(i+1);
      node.position.fromArray(point);
      group.add(node);
      const lamp=haloAt(node,id==='about'||id==='projects'?ice:sun,6);
      const target={node,lamp,point:new T.Vector3(...point),lit:false,age:0,heat:0};
      return target;
    }),
    get ready(){return this.completed && this.elapsed>=this.duration;},
    get next(){return this.targets.findIndex(t=>!t.lit);},
    reset(){
      this.elapsed=this.count=this.progress=0;
      this.completed=this.near=false;
      this.nearTime=0;
      this.charging=-1;
      for(const target of this.targets){target.lit=false;target.age=target.heat=0;target.source=null;}
    },
    unlock(){
      if(this.completed)return;
      this.completed=true;
      this.charging=-1;
      for(const target of this.targets)target.lit=true;
      this.count=this.targets.length;
      audio?.cue(id,'open');
    },
    begin(){
      if(this.near||this.completed)return;
      this.near=true;
      this.nearTime=0;
      audio?.cue(id,'near');
    },
    // Flying right up to an object also works. From a hover, the two
    // braziers need sustained fire and the tide seals alternate on the beat.
    press(index,from){
      const target=this.targets[index];
      if(!target||target.lit||this.completed)return;
      if(id==='experience'&&!this.reduced){
        this.charging=index;
        this.fireSource=from;
        audio?.cue(id,'kindle');
        return;
      }
      if(id==='projects'&&!target.aligned){
        audio?.cue(id,'miss');
        return;
      }
      if(id==='contact'&&this.next!==index){
        audio?.cue(id,'miss');
        this.nearTime=0;
        return;
      }
      this.hit(index,from);
    },
    hit(index,from){
      const target=this.targets[index];
      if(!target||target.lit||this.completed||(this.ordered&&index!==this.next))return false;
      if(this.charging===index)this.charging=-1;
      target.lit=true;
      target.age=0;
      target.source=new T.Vector3().copy(from).applyMatrix4(frame);
      audio?.cue(id,'hit',this.count);
      this.count++;
      if(this.count===this.targets.length)this.unlock();
      return true;
    },
    // The closed volume ends just behind the targets. Leave room for the
    // 1.2-unit pilot sphere to fly up to the last butterfly and the seals.
    get threshold(){return this.z+6;},
    revealed(eye){
      if(!this.completed || !this.progress)return false;
      if(this.ready)return true;
      // During the reveal only a camera looking in through the mouth sees
      // the court. Orbit and side views cannot preview a locked landing.
      local.copy(eye).applyMatrix4(frame);
      const range=local.z-this.z;
      return range>=0 && range<90 && Math.abs(local.x)<16+range*.32 && Math.abs(local.y-8)<12+range*.2;
    },
    // The controls, including Skip, are only available on the approach side.
    distance(pilot){
      local.copy(pilot).applyMatrix4(frame);
      if(Math.abs(local.x)>16||Math.abs(local.y-8)>10||local.z<this.threshold-.1||local.z>this.z+36)return Infinity;
      return Math.hypot(local.x,local.y-8,(local.z-this.z)*.42);
    },
    // Keep the guided approach available if the pilot has already started
    // through the doorway, but never offer it behind or above the court.
    passage(pilot){
      if(!this.ready)return 0;
      local.copy(pilot).applyMatrix4(frame);
      return Math.abs(local.x)<=16 && Math.abs(local.y-8)<=10 &&
        local.z>9 && local.z<=this.z+36 ? local.z : 0;
    },
    approach(pilot){
      if(this.completed||!Number.isFinite(this.distance(pilot)))return;
      this.begin();
      for(const [i,t] of this.targets.entries()){
        if(t.lit)continue;
        const radius=id==='skills'?3.25:id==='about'?2.45:id==='education'?4.95:3.7;
        if(local.distanceToSquared(t.node.position)<radius*radius)this.hit(i,pilot);
      }
    },
    update(dt,time,quiet) {
      this.reduced=quiet;
      if(this.near&&!this.completed)this.nearTime+=dt;
      if(this.charging>=0){
        const fire=this.targets[this.charging];
        fire.heat=Math.min(1,fire.heat+dt/.64);
        if(fire.heat>=1)this.hit(this.charging,this.fireSource);
      }
      if(this.completed){
        this.elapsed=quiet?8:Math.min(8,this.elapsed+dt);
        this.progress=smooth(this.elapsed/this.duration,0,1);
      }
      for(const [i,t] of this.targets.entries()){
        if(t.lit)t.age=quiet?2:Math.min(2,t.age+dt);
        t.active=!t.lit&&(!this.ordered||this.next===i);
        if(id==='projects'){
          const beat=cos((this.nearTime-1)*PI/1.04+i*PI);
          t.aligned=quiet||beat>=0;
        }
        if(id==='contact'){
          // Play the call once and let the player echo it at any speed.
          const note=.08+i*.37;
          t.calling=this.near&&!quiet&&!this.completed&&this.nearTime>=note&&this.nearTime<note+.36;
          if(t.calling&&this.nearTime-dt<note)audio?.cue(id,'call',i);
        }
        t.lamp.material.opacity=t.lit?.82:t.active?.65+.33*sin(time*4):.12;
        t.lamp.scale.setScalar(t.lit?6+6*sin(PI*Math.min(1,t.age*1.7)):t.active?8:3);
      }
      animate(time,this.progress);
      fire(quiet);
    },
  };
  const animate=builders[id](gate);
  const fire=makeTrails(gate);
  return gate;
}

// An arc of sparks ties a successful action to the phoenix, even on touch.
function makeTrails(gate){
  const count=46;
  const geometry=new T.BufferGeometry();
  const dots=new T.BufferAttribute(new Float32Array(count*3*gate.targets.length),3);
  geometry.setAttribute('position',dots);
  const sparks=new T.Points(geometry,new T.PointsMaterial({
    color:'#ffe397',size:.84,map:halo,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  }));
  sparks.frustumCulled=false;
  gate.group.add(sparks);
  return quiet=>{
    sparks.visible=!quiet&&gate.targets.some(t=>t.lit&&t.source&&t.age<.56);
    if(!sparks.visible)return;
    for(const [i,t] of gate.targets.entries()){
      for(let k=0;k<count;k++){
        const j=i*count+k;
        const u=t.age*2.65-k/count*.46;
        if(!t.lit||!t.source||u<0||u>1){dots.setXYZ(j,0,-500,0);continue;}
        const p=t.source,q=t.node.position;
        dots.setXYZ(j,p.x+(q.x-p.x)*u+.19*sin(j*15),p.y+(q.y-p.y)*u+2*sin(PI*u)+.16*cos(j*9),p.z+(q.z-p.z)*u);
      }
    }
    dots.needsUpdate=true;
  };
}

function about(gate){
  const {group,targets,z}=gate;
  const bark=new Batch(),crown=new Batch();
  for(let j=0;j<6;j++){
    for(let i=0;i<22;i++){
      const pt=k=>{
        const a=PI*k/22,r=13.8+1.8*sin(.72*k+j);
        return [r*cos(a),-2+20.8*sin(a)+1.6*cos(k*.84+j),z+2*sin(.9*k+j)];
      };
      bark.beam(pt(i),pt(i+1),1.17,['#3e332d','#5f4228','#2e3542'][j%3],7);
      if(i%2===0){
        const p=pt(i);
        crown.add(new T.DodecahedronGeometry(1),['#184836','#287055','#397644'][j%3],
          [p[0]*1.08,p[1]+1,p[2]],[i,j,0],[2.9,2.4,2.3]);
      }
    }
  }
  mesh(group,bark,'Banyan arch');
  mesh(group,crown,'Moonlit leaves');
  const vines=new Batch();
  for(let j=0;j<54;j++){
    const x=(j-26.5)*.445;
    const at=i=>[x+.51*cos(i*.5+j),19-i*.81,z+1.35*sin(j*2)+.35*cos(i*.38+j)];
    for(let i=0;i<27;i++){
      vines.beam(at(i),at(i+1),.074,'#477248',4);
      const p=at(i);
      vines.add(new T.OctahedronGeometry(1),['#11534b','#249362','#3b895a','#609854'][(i+j)%4],
        p,[.28*cos(i),j,.69*sin(2*i+j)],[.52,1.17,.24]);
    }
  }
  const curtain=mesh(group,vines,'Living veil');
  const clock={value:0},lift={value:0};
  curtain.material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{clock,lift});
    shader.vertexShader='uniform float clock,lift;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float root=clamp((19.-position.y)/19.,0.,1.);
      transformed.x+=root*.48*sin(position.y*.3+clock*1.63+position.z);
      transformed.y+=lift*root*(21.-.062*position.x*position.x);
      transformed.z+=root*.44*cos(position.x+clock*1.1);`);
  };
  const wing=new Batch();
  for(const sign of [-1,1]){
    for(const [y,w,h] of [[.27,.62,.97],[-.46,.45,.54]]){
      const place=[sign*w,y,0];
      wing.add(new T.OctahedronGeometry(1),'#00c7db',place,[0,.13,sign*-.74],[w,h,.145]);
      wing.add(new T.OctahedronGeometry(1),'#baffff',[place[0],y,.07],[0,.13,sign*-.74],[w*.63,h*.73,.16]);
    }
  }
  wing.column(origin,.07,.1,1.16,6,sun);
  const base=wing.mesh('Moon moth',true);
  for(const t of targets)t.node.add(base.clone());
  const swarm=new T.InstancedMesh(base.geometry,base.material,58);
  swarm.name='Butterfly spiral';
  swarm.boundingSphere=new T.Sphere(new T.Vector3(0,8,z),26);
  group.add(swarm);
  const pose=new T.Object3D();
  return (time,p)=>{
    clock.value=time;lift.value=p;
    for(const [i,t] of targets.entries()){
      t.node.position.y=t.point.y+.44*sin(2*time+i);
      t.node.scale.setScalar((t.active?1.24:.6)*(t.lit?1-smooth(t.age,.14,.6):1));
      t.node.rotation.set(.37*cos(time*6+i),.62*sin(8*time+i),.28*cos(3*time));
    }
    for(let i=0;i<swarm.count;i++){
      const a=i*2.4+.4*sin(time+i)+p*4;
      const r=seed(i)*8+3;
      pose.position.set((1-p)*r*cos(a)+p*(i%2?1:-1)*(10+3*cos(a)),
        8+r*.89*sin(a)+sin(time*2+i),z+2+cos(time+i)+p*8*sin(i+time*.24));
      pose.rotation.set(.57*sin(time*6+i),.97*sin(9*time+i),a*.31);
      pose.scale.setScalar(.19+seed(i+34)*.25);
      pose.updateMatrix();swarm.setMatrixAt(i,pose.matrix);
    }
    swarm.instanceMatrix.needsUpdate=true;
  };
}
function experience(gate){
  const {group,z,targets}=gate;
  const docks=new Batch(),windows=new Batch(),leaves=[];
  const posts=[-1,1];
  for(const [i,s] of posts.entries()){
    const x=s*13.7;
    docks.column([x,3,z],2.27,3.35,16,8,wood);
    for(const h of [-1,3,9.7,10.8,14.3]){
      docks.column([x,h,z],2.69,2.83,.39,8,night);
      docks.column([x,h+.26,z],2.78,2.78,.14,8,gold);
    }
    for(let k=0;k<8;k++){
      const a=k*PI/4;
      docks.column([x+2.2*sin(a),12.5,z+2.2*cos(a)],.16,.23,3.8,6,wood);
    }
    windows.column([x,12.5,z],1.94,1.96,3.2,8,'#ffb349');
    for(const [y,h,r] of [[14.8,1.24,4.2],[16,1.5,2.5],[17.67,2,.42]]){
      docks.column([x,y,z],r*.22,r,h,8,y>17?gold:'#1c4556');
      docks.column([x,y-h/2,z],r,r+.15,.16,8,gold);
    }
    const t=targets[i],stand=new Batch();
    stand.column([0,-4.26,0],.59,.97,7.38,8,night);
    for(let j=0;j<4;j++)stand.column([0,-1.75+j*.31,0],.74+.25*j,.65+.21*j,.3,8,j%2?gold:wood);
    stand.ring(origin,1.72,.11,gold,origin,20);
    t.node.add(stand.mesh('Bronze brazier'));
    const flame=new Batch();
    for(let k=-2;k<=2;k++){
      const h=1.72-.46*Math.abs(k);
      flame.add(new T.OctahedronGeometry(1),k%2?'#ff7c24':'#fff093',[k*.42,-.7+h*.74,0],[.1,k,k*.11],[.49,h,.47]);
    }
    t.flame=mesh(t.node,flame,'Phoenix fire',true);
    const leaf=new T.Group(),b=new Batch(),rim=new Batch();
    leaf.position.set(s*11.6,-2.5,z);
    const links=new Batch();
    for(let j=0;j<29;j++)links.ring([0,j*.37,0],.226,.048,gold,[0,j%2*1.17,0],8);
    leaf.chain=mesh(group,links,'Hauling chain');
    leaf.chain.position.set(x,14.8,z+1.45);
    for(let j=0;j<15;j++){
      b.box([-s*(j+.5)*.77,6.48,0],[.75,13,.87],j%2?'#844431':'#71352b');
      for(const h of [.55,10.75,12.54])rim.add(new T.OctahedronGeometry(.094),gold,[-s*(j+.5)*.77,h,.81]);
    }
    for(const h of [.55,2,10.75,12.54]){
      b.box([-s*5.78,h,.49],[11.56,.43,.31],wood);
      b.box([-s*5.78,h+.21,.68],[11.56,.07,.08],gold);
    }
    for(const v of [.47,10.96]){
      b.beam([-s*v,1,.6],[-s*(11.43-v),10.58,.6],.23,'#bc7636',5);
      b.box([-s*v,6.5,.69],[.19,13.2,.28],gold);
    }
    for(let k=0;k<4;k++){
      const xx=-s*(1.6+k*2.9);
      b.column([xx,13,0],.25,.38,1.33,6,wood);
      rim.column([xx,13.78,0],.34,.45,.84,6,sun);
      b.column([xx,14.36,0],.13,.62,.47,6,gold);
    }
    mesh(leaf,b,'Drawbridge timbers');
    mesh(leaf,rim,'Bridge lanterns',true);
    group.add(leaf);
    leaves.push(leaf);
    docks.beam([x,9,z],[s*11.34,-2.62,z],.39,gold,8);
  }
  mesh(group,docks,'Twin harbour watchtowers');
  mesh(group,windows,'Watch lights',true);
  const lantern=new Batch();
  lantern.column(origin,.42,.5,1.1,7,'#ffaf42');
  for(const h of [-.56,.56])lantern.column([0,h,0],.4,.43,.12,7,'#7f3926');
  const source=lantern.mesh('Wishing lamp',true);
  const fleet=new T.InstancedMesh(source.geometry,source.material,36);
  fleet.boundingSphere=new T.Sphere(new T.Vector3(0,12,z-10),34);
  group.add(fleet);
  const pose=new T.Object3D();
  return (time,p)=>{
    for(const [i,leaf] of leaves.entries()){
      const t=targets[i];
      t.node.position.x=t.point.x+posts[i]*4.4*p;
      leaf.rotation.z=-posts[i]*1.26*p;
      const dx=-posts[i]*(2.1+8.66*cos(1.26*p)-9.7*sin(1.26*p));
      const dy=8.66*sin(1.26*p)+9.7*cos(1.26*p)-17.3;
      leaf.chain.rotation.z=Math.atan2(-dx,dy);
      leaf.chain.scale.y=Math.hypot(dx,dy)/10.36;
      t.flame.scale.set(.69,t.lit?(.46+smooth(t.age,.09,.47))*(1+.11*sin(time*17+i)):.26+t.heat,.64);
      t.flame.rotation.y=.3*sin(time*9+i);
      t.lamp.material.color.set(t.lit||t.heat?'#ff7423':sun);
      if(t.heat&&!t.lit)t.lamp.scale.setScalar(8+6*t.heat);
    }
    fleet.visible=p>.01;
    if(!fleet.visible)return;
    for(let i=0;i<fleet.count;i++){
      pose.position.set((seed(i)-.5)*25+sin(i+time),5+seed(i+41)*18*p+sin(time*.91+i),z-2-seed(i+22)*23);
      pose.rotation.set(.16*sin(time+i),time*.4,.2*cos(i+time));
      pose.scale.setScalar(p*(.53+.47*seed(i+9)));
      pose.updateMatrix();fleet.setMatrixAt(i,pose.matrix);
    }
    fleet.instanceMatrix.needsUpdate=true;
  };
}
function projects(gate){
  const seals=[];
  for(const t of gate.targets){
    const face=new Batch();
    face.ring(origin,1.58,.088,gold,origin,36);
    face.ring(origin,1.91,.047,ice,origin,36);
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      face.add(new T.OctahedronGeometry(1),i%3?gold:sun,[1.82*sin(a),1.82*cos(a),0],[0,0,-a],
        [.093,i%3?.18:.39,.08]);
    }
    seals.push(mesh(t.node,face,'Seal of the tides',true));
  }
  return (time,p)=>{
    for(const [i,m] of seals.entries()){
      const t=gate.targets[i];
      t.node.position.x=t.point.x+(i?1:-1)*4.6*p;
      t.node.position.y=t.point.y-1.5*p;
      m.rotation.z=(i?1:-1)*(.26*time+smooth(t.age,0,1)*PI*2);
      m.scale.setScalar(1+.22*sin(PI*Math.min(1,t.age)));
      t.lamp.material.color.set(t.lit?ice:t.aligned?'#ffaa19':'#62e9ff');
      m.material.color.set(t.lit?ice:t.aligned?'#ffd48a':'#578fbc');
      if(!t.lit){
        t.lamp.material.opacity=t.aligned?1:.15;
        m.scale.setScalar(t.aligned?1.13:.9);
      }
    }
  };
}
function education(gate){
  const {group,z,targets}=gate;
  const halves=[];
  const spines=['#673055','#2f737b','#b95331','#26507b','#733435','#c49147','#473b73'];
  for(const side of [-1,1]){
    const shelf=new Batch(),foil=new Batch();
    const x=side*6.62;
    shelf.box([x,9,z-1],[13.24,23,1.6],'#291e2e');
    for(let k=0;k<14;k++){
      const y=-2+k*1.62;
      shelf.box([x,y,z],[13.24,.21,1.41],wood);
      foil.box([x,y+.078,z+.69],[13.24,.034,.095],gold);
      for(let j=0;j<29;j++){
        const h=.86+.57*seed(j+k*37),xx=side*(j*.44+.43);
        shelf.box([xx,y+.11+h/2,z+.1],[.41,h,.72],spines[(3*j+k*k)%7]);
        foil.box([xx,y+h-.07,z+.483],[.31,.049,.05],j%3?gold:wood);
      }
    }
    for(let j=0;j<=3;j++){
      const xx=side*(.18+j*4.27);
      shelf.box([xx,9,z+.43],[.26,22.5,.67],wood);
      foil.box([xx,9,z+.78],[.093,22.5,.038],gold);
      for(let k=0;k<5;k++)shelf.box([xx,-2+4.86*k,z+.42],[.48,.5,1.05],gold);
    }
    const half=new T.Group();
    mesh(half,shelf,'Secret stacks');mesh(half,foil,'Gilded spines',true);
    group.add(half);halves.push(half);
  }
  const surround=new Batch(),lanterns=new Batch();
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const x=side*(13.36+i*1.39);
      surround.column([x,0,z+2],.83,1.33,41-i*3,9,'#2b2945');
      for(const h of [-2,2,9,17-i*1.5]){
        surround.column([x,h,z+2],1.12,.86,.55,9,gold);
        lanterns.column([x,h+.35,z+2],1.11,1.11,.086,9,sun);
      }
    }
    for(const h of [5.5,13.5]){
      const x=side*13.36;
      surround.ring([x,h,z+3.1],1.21,.09,gold,origin,18);
      star(lanterns,[x,h,z+3.2],.91,sun);
    }
  }
  for(const r of [12.4,13.12,14.7]){
    surround.ring([0,11,z+1.6],r,.21,gold,origin,42,PI);
  }
  mesh(group,surround,'Meridian portal');
  mesh(group,lanterns,'Astral sconces',true);
  const line=new Batch();
  for(const [i,t] of targets.entries()){
    const b=new Batch();
    star(b,origin,1.19,sun);
    b.ring(origin,.74,.04,gold,origin,24);
    t.star=mesh(t.node,b,'Chart star',true);
    if(i){
      line.beam(targets[i-1].point.toArray(),t.point.toArray(),.043,'#bd9050');
      const trace=new Batch();
      trace.beam(targets[i-1].point.toArray(),t.point.toArray(),.105,sun);
      t.trace=mesh(group,trace,'Star connection',true);
    }
  }
  const chart=mesh(group,line,'The crown constellation',true);
  const page=new Batch();
  page.box(origin,[.68,.022,.88],'#ffedb4');
  for(let k=0;k<4;k++)page.box([0,.023,k*.14-.24],[.47,.011,.033],'#be824f');
  const model=page.mesh('Page',true);
  const pages=new T.InstancedMesh(model.geometry,model.material,68);
  pages.boundingSphere=new T.Sphere(new T.Vector3(0,10,z),26);
  group.add(pages);
  const pose=new T.Object3D();
  return (time,p)=>{
    chart.visible=p<.08;
    for(const [i,t] of targets.entries()){
      t.node.visible=p<.12;
      t.star.rotation.z=.2*sin(time+i);
      t.star.material.color.setScalar(t.active||t.lit?1:.23);
      t.star.scale.setScalar(t.active?1.22+.16*sin(time*4):.89);
      if(i)t.trace.visible=t.lit&&p<.15;
    }
    for(const [i,half] of halves.entries()){
      // Pocket doors stack inside the two outer bookcases.
      half.scale.x=1-p;
      half.position.x=(i?1:-1)*p*13.25;
      half.visible=p<1;
    }
    pages.visible=p>0&&p<1;
    if(!pages.visible)return;
    for(let j=0;j<pages.count;j++){
      const a=j*2.4+4*p,r=3+7*p+seed(j)*3;
      pose.position.set(r*cos(a),9+.8*r*sin(a),z+2+sin(j*14)*p*14);
      pose.rotation.set(9*p+j,3*p,1.7*sin(9*p+j));
      pose.scale.setScalar(1.3*sin(PI*p));
      pose.updateMatrix();pages.setMatrixAt(j,pose.matrix);
    }
    pages.instanceMatrix.needsUpdate=true;
  };
}
function skills(gate){
  const {group,z,targets}=gate;
  const cloudTime={value:0},clear={value:0};
  const grain=new T.DataTexture(Uint8Array.from({length:128*128},(_,i)=>seed(i)*256),128,128,T.RedFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.minFilter=grain.magFilter=T.LinearFilter;
  grain.needsUpdate=true;
  // Layered clouds with a rolling edge. The advancing front curls out
  // from the hub and uncovers the actual hillside behind it.
  const veil=new T.Mesh(new T.PlaneGeometry(94,58),new T.ShaderMaterial({
    uniforms:{cloudTime,clear,grain:{value:grain}},side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 pos;
      void main(){
        pos=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 pos;
      uniform float cloudTime,clear;
      uniform sampler2D grain;
      float vapor(vec2 q){
        return texture2D(grain,q).r*.46+texture2D(grain,q*2.13).r*.28+
          texture2D(grain,q*4.6).r*.17+texture2D(grain,q*9.5).r*.09;
      }
      void main(){
        float r=length(pos*vec2(.69,1.));
        float a=clear*4.*exp(-r*.052);
        vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*pos;
        vec2 q=p*vec2(.00072,.00098)-vec2(cloudTime*.0011,cloudTime*.00034);
        float d=vapor(q);
        float light=clamp(.17+pos.y*.011+.59*d+1.46*(d-vapor(q+vec2(.0006,.0013))),0.,1.);
        vec3 c=mix(vec3(.048,.1,.24),vec3(.77,.94,1.),light*light);
        float edge=r+d*8.;
        float front=smoothstep(38.*clear-6.,38.*clear+3.,edge);
        float alpha=front*(1.-smoothstep(18.,30.,edge))*(1.-smoothstep(.78,1.,clear));
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`
  }));
  veil.position.set(0,8,z);
  veil.name='Wind wall';
  group.add(veil);
  const fog=new Batch();
  for(let i=0;i<39;i++){
    const a=i*2.4,r=8+seed(i)*14;
    fog.add(new T.IcosahedronGeometry(1,1),'#bdddee',[r*1.3*cos(a),r*sin(a),seed(i)*3],
      [i,0,0],[3+seed(i+30)*5,3.6,3]);
  }
  // Carry the bank around the lee side and over the summit so the veil
  // also reads as a cloud from above and from the back of the island.
  for(let i=0;i<56;i++){
    const a=i*2.4,r=9+seed(i+42)*11;
    fog.add(new T.IcosahedronGeometry(1,1),i%2?'#c1ddec':'#98b9d9',
      [r*cos(a),4+seed(i)*7,-z+4+r*sin(a)],[i,a,0],[6+seed(i)*4,5.2,7.5]);
  }
  const banks=mesh(group,fog,'Rolling cloud banks',true);
  banks.position.copy(veil.position);
  banks.material.transparent=true;
  banks.material.depthWrite=false;
  banks.material.side=T.FrontSide;
  const band=new Batch();
  for(let k=0;k<3;k++){
    const arc=i=>{
      const a=(k+i/17)*tau/3,r=2.75+.5*i/15;
      return [r*cos(a),r*sin(a),i*.08];
    };
    for(let i=0;i<15;i++)band.beam(arc(i),arc(i+1),.02+i*.009,i>9?sun:ice,5);
    const a=(k+15/17)*tau/3;
    band.add(new T.OctahedronGeometry(1),sun,arc(15),[0,0,a],[.28,.57,.18]);
  }
  const rotor=band.mesh('Slipstream',true);
  for(const t of targets){
    t.ring=rotor.clone();
    t.ring.material=rotor.material.clone();
    t.node.add(t.ring);
  }
  return (time,p)=>{
    cloudTime.value=time;clear.value=p;
    veil.visible=banks.visible=p<1;
    banks.rotation.z=.046*time-1.8*p;
    banks.scale.setScalar(1+1.26*p);
    banks.material.opacity=.19*(1-p);
    for(const t of targets){
      t.ring.rotation.z=-time*1.7;
      t.ring.material.color.setScalar(t.active?1:.38);
      t.node.scale.setScalar((1+.14*sin(time*3))*(1+smooth(t.age,0,.58)));
      t.node.visible=t.age<.57;
      t.lamp.material.opacity*=.43;
    }
  };
}
function contact(gate){
  const {group,targets}=gate;
  for(const t of targets){
    const compass=new Batch(),light=new Batch();
    for(const r of [1.46,1.72])compass.ring(origin,r,.055,gold,origin,32);
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      compass.add(new T.OctahedronGeometry(1),i%2?gold:sun,[1.64*sin(a),1.64*cos(a),0],
        [0,0,-a],[.14,i%2?.22:.52,.13]);
    }
    star(light,origin,1.18,sun);
    const depth=t.point.y+4.85;
    light.column([0,-(depth+1)/2,0],.02,.11,depth-1,6,ice);
    for(const r of [1.85,2.3,3.4])light.ring([0,-depth,0],r,.06,ice,[PI/2,0,0],28);
    t.rose=mesh(t.node,compass,'Compass rose',true);
    t.core=mesh(t.node,light,'Signal flame',true);
  }
  const shower=new T.BufferGeometry(),count=860;
  const drops=new T.BufferAttribute(new Float32Array(count*3),3);
  shower.setAttribute('position',drops);
  const spray=new T.Points(shower,new T.PointsMaterial({
    color:'#b5faff',size:.81,map:halo,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  }));
  spray.name='Displaced surf';
  spray.frustumCulled=false;
  group.add(spray);
  return (time,p)=>{
    for(const [i,t] of targets.entries()){
      t.rose.rotation.z=-.45*time-1.6*t.age;
      t.rose.scale.setScalar(1+.06*sin(3*time+i)+.54*smooth(t.age,0,.65));
      t.node.position.y=t.point.y+.17*sin(time*2+i)-12*smooth(p,.05,.37);
      t.node.visible=p<.37;
      const pulse=t.calling||t.active&&(gate.nearTime>1.16||gate.reduced);
      t.core.material.color.set(t.lit?ice:pulse?sun:'#58667e');
      t.lamp.material.color.set(t.lit?ice:sun);
      if(!t.lit){
        t.lamp.material.opacity=pulse?1:.07;
        t.lamp.scale.setScalar(t.calling?14:8);
        if(t.calling)t.rose.scale.setScalar(1.4);
      }
    }
    spray.visible=p>0&&p<1;
    if(!spray.visible)return;
    for(let i=0;i<count;i++){
      const path=i<count*.54,r=seed(i+60),z=6.6+43.2*r,a=i*2.4;
      const u=(p-(path?.07+.47*(1-r):.48)-.18*seed(i))/(path?.22:.35);
      if(u<0||u>1){drops.setXYZ(i,0,-500,0);continue;}
      const offset=u*(2+seed(i+2)*6),radius=9+offset;
      const x=path?1.85*sin(.34*(z-6.6)/2.4)+(i%2?1:-1)*(3+offset):radius*cos(a);
      const y=-5.12+4*u*(1-u)*(2+seed(i+7)*(path?5:11));
      drops.setXYZ(i,x,y,path?z:radius*sin(a)-4);
    }
    drops.needsUpdate=true;
  };
}

const builders={about,experience,projects,education,skills,contact};

export function createChallengeControls(waypoints,canvas,camera) {
  const gates=waypoints.entrances;
  const root=document.getElementById('challenge');
  const hint=document.getElementById('challenge-hint');
  const skip=document.getElementById('challenge-skip');
  const projected=new T.Vector3();
  let current=null,caption='';
  let tracing=null;
  const buttons=Array.from({length:5},(_,i)=>{
    const button=document.createElement('button');
    button.className='flight-target';
    button.hidden=true;
    button.onclick=event=>{
      if(current?.id==='experience'&&event.detail!==0)return;
      activate(i);
      canvas.focus({preventScroll:true});
    };
    // The whole constellation can be drawn in a single stroke. Discrete taps
    // and keyboard commands are equivalent for players who cannot drag.
    button.onpointerdown=event=>{
      if(event.button!==0)return;
      if(current?.id==='experience'){
        button.setPointerCapture(event.pointerId);
        activate(i);
        return;
      }
      if(current?.id!=='education')return;
      tracing=event.pointerId;
      root.setPointerCapture(tracing);
      activate(i);
    };
    button.onlostpointercapture=()=>{if(current?.charging===i)release();};
    root.append(button);
    return button;
  });
  root.onpointermove=event=>{
    if(event.pointerId!==tracing||current?.id!=='education'||current.completed)return;
    const next=buttons[current.next];
    if(next.hidden)return;
    const b=next.getBoundingClientRect();
    if(Math.hypot(event.clientX-b.x-b.width/2,event.clientY-b.y-b.height/2)<b.width*.62)activate();
  };
  root.onlostpointercapture=()=>{tracing=null;};
  let position;
  function release(){if(current)current.charging=-1;}
  function activate(i){
    if(!current||root.hidden)return;
    if(i===undefined&&current.id==='projects'){
      i=current.targets.findIndex(t=>!t.lit&&t.aligned);
      if(i<0)i=current.next;
    }
    current.press(i??current.next,position);
  }
  function bypass(){
    if(root.hidden||!current)return;
    current.unlock();
    canvas.focus({preventScroll:true});
  }
  skip.onclick=bypass;
  return {
    activate,release,
    get current(){return current;},
    update(pilot,playing){
      position=pilot;
      let best=Infinity,chosen=null;
      if(playing)for(const game of gates){
        if(game.ready)continue;
        const d=game.distance(pilot);
        if(d<best){best=d;chosen=game;}
      }
      if(chosen!==current){
        release();
        if(current){
          current.near=false;
          if(root.contains(document.activeElement))canvas.focus({preventScroll:true});
        }
        current=chosen;
        root.hidden=!current;
      }
      if(!current)return;
      current.approach(pilot);
      const title=current.reduced&&current.id==='experience'?'Light both fires':current.title;
      const text=current.completed?'Passage opening…':title+'  '+current.count+'/'+current.targets.length;
      if(caption!==text){
        hint.textContent=caption=text;
        skip.hidden=current.completed;
        root.dataset.station=current.id;
        hint.nextElementSibling.textContent=current.id==='experience'&&!current.reduced
          ? 'Hold the glow or G' : 'Tap a glow or press G';
      }
      camera.updateMatrixWorld();
      for(const [i,button] of buttons.entries()){
        const t=current.targets[i];
        if(!t||t.lit||(current.ordered&&current.id!=='contact'&&current.next!==i)){
          button.hidden=true;
          continue;
        }
        projected.copy(t.node.position).applyMatrix4(current.group.matrixWorld).project(camera);
        button.hidden=projected.z>1||projected.z< -1||Math.abs(projected.y)>1.2;
        if(button.hidden)continue;
        button.classList.toggle('on-beat',current.id==='projects'&&t.aligned);
        button.classList.toggle('echo',current.id==='contact'&&(t.calling||t.active&&current.nearTime>1.16));
        button.classList.toggle('charging',t.heat>0);
        if(t.heat>0)button.style.setProperty('--heat',Math.floor(t.heat*360)+'deg');
        const label='Activate '+current.noun+' '+(i+1);
        if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
        const x=T.MathUtils.clamp(projected.x,-.84,.84);
        const edge=Math.abs(projected.x)>1 ? projected.x<0?'left':'right':'';
        if(button.dataset.edge!==edge)button.dataset.edge=edge;
        button.style.left=(50+50*x)+'%';
        button.style.top=T.MathUtils.clamp(50-50*projected.y,12,88)+'%';
      }
    },
  };
}
