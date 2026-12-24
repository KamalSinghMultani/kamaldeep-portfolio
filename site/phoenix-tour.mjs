import { MathUtils, Vector3 } from './vendor/three.module.min.js';
import { DESTINATIONS } from './phoenix-journey.mjs';
import { STATION_NAMES } from './phoenix-exhibits.mjs';
import { onApproach } from './phoenix-route.mjs';

// An opt-in camera pass through the live world. Never move the player's
// flight state or enable cruise in free flight.
export function createTour(id, reduced, wake, audio) {
  const controls=document.getElementById('tour-controls');
  const [back,play,next]=controls.querySelectorAll('button');
  const caption=controls.querySelector('output');
  controls.hidden=false;
  let index=Math.max(0,DESTINATIONS.findIndex(stop=>stop.id===id));
  let elapsed=0, playing=!reduced;
  let reset=true,landed=false,openedAt=null;
  const focus=new Vector3();
  function select(delta){
    index=(index+delta+DESTINATIONS.length)%DESTINATIONS.length;
    reset=true;
    elapsed=0;
    const stop=DESTINATIONS[index];
    caption.textContent=STATION_NAMES[stop.id];
    controls.querySelector('a').href='flight.html?start='+stop.id;
    if(!playing)wake();
  }
  function playback(value){
    playing=value;
    audio.hold(!playing);
    play.textContent=playing?'Ⅱ':'▶';
    play.setAttribute('aria-label',playing?'Pause tour':'Play tour');
    wake();
  }
  back.onclick=()=>select(-1);
  next.onclick=()=>select(1);
  play.onclick=()=>playback(!playing);
  window.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft')select(-1);
    if(e.key==='ArrowRight')select(1);
    if(e.code==='Space' && e.target.tagName!=='BUTTON'){
      e.preventDefault();
      if(!e.repeat)playback(!playing);
    }
  });
  select(0);
  playback(playing);
  return (dt,camera,actor,phoenix,waypoints,lantern)=>{
    if(playing)elapsed+=dt;
    if(elapsed>=13)select(1);
    const stop=DESTINATIONS[index],gate=waypoints.entrance(stop.id);
    if(reset){
      gate.reset();
      openedAt=null;
      waypoints.focusExhibit(null);
      if(playing)gate.begin();
      reset=landed=false;
    }
    const ocean=stop.id==='contact';
    const slalom=stop.id==='about'||stop.id==='skills';
    // Follow the actual challenge clock even when a slower frame delays
    // the final hit. The tour has no free-flight collision solver.
    if(gate.ready && openedAt===null)openedAt=elapsed;
    const t=openedAt===null?0:MathUtils.smoothstep(elapsed,openedAt,12.38);
    const settle=MathUtils.smoothstep(elapsed,10.6,12.26);
    const reach=MathUtils.smoothstep(elapsed,0,4.1+gate.duration);
    const waiting=gate.threshold+(ocean?5:2);
    let z=MathUtils.lerp(stop.approachStart,waiting,reach);
    let height=ocean?6:7.2;
    let x=0,bank=0;
    if(slalom){
      // A short bank through each collectible, then coast towards the opening.
      const [a,b,c]=gate.points;
      const path=[[0,7.2,stop.approachStart],a,b,c,[0,7.2,gate.threshold]];
      const beats=[0,1,2.55,4.1,4.1+gate.duration];
      const i=elapsed<1?0:elapsed<2.55?1:elapsed<4.1?2:3;
      const f=MathUtils.clamp((elapsed-beats[i])/(beats[i+1]-beats[i]),0,1);
      const u=MathUtils.smoothstep(f,0,1);
      const from=path[i],to=path[i+1];
      x=MathUtils.lerp(from[0],to[0],u);
      z=MathUtils.lerp(from[2],to[2],f);
      height=MathUtils.lerp(from[1],to[1],u);
      bank=(from[0]-to[0])*.06*Math.sin(f*Math.PI);
    }
    z=MathUtils.lerp(z,0,t);
    height=MathUtils.lerp(MathUtils.lerp(height,4.1,t),stop.landingHeight,settle);
    const high=stop.id==='skills'||stop.id==='education';
    const distance=16+4*Math.sin(t*Math.PI);
    actor.position.copy(onApproach(stop,z,height));
    actor.position.x+=x*Math.cos(stop.targetYaw);
    actor.position.z+=x*Math.sin(stop.targetYaw);
    actor.rotation.set(0,-stop.targetYaw,bank);
    if(playing&&!gate.completed){
      gate.begin();
      const i=gate.next;
      const due=stop.id==='contact'?1.45+i*1.325:1+3.1*i/(gate.targets.length-1);
      if(stop.id==='experience'){
        if(elapsed>=due-.64&&gate.charging<0)gate.press(i,actor.position);
      }else if(elapsed>=due)gate.hit(i,actor.position);
    }
    const step=playing?dt:0;
    if(!landed&&settle>.88){
      landed=true;
      waypoints.focusExhibit(stop.id);
      audio.cue(stop.id,'land');
    }
    phoenix.update(step,12*(1-settle),settle,stop.landingHeight);
    lantern.position.copy(waypoints.getView(stop.id).position);
    lantern.position.y+=2;
    const portrait=MathUtils.smoothstep(1/camera.aspect,.8,1.96);
    const pullback=distance*(1+portrait*(.75-.56*t));
    const cameraHeight=MathUtils.lerp(7.2+(height-7.2)*.38+3.4+(ocean?1:0),6.35,t);
    camera.position.copy(onApproach(stop,z+pullback,cameraHeight+portrait*3));
    camera.position.x+=x*.38*Math.cos(stop.targetYaw);
    camera.position.z+=x*.38*Math.sin(stop.targetYaw);
    const aim=MathUtils.lerp(ocean?5:high?9:7.35,high||ocean?5.8:4.1,t);
    focus.copy(onApproach(stop,z-11,aim+portrait*4));
    waypoints.animate(step,actor.position,false,camera.position);
    camera.lookAt(focus);
    camera.fov=46+portrait*29;
    camera.updateProjectionMatrix();
    return playing;
  };
}
