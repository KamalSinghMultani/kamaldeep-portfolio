import { MathUtils, Vector3 } from './vendor/three.module.min.js';
import { DESTINATIONS } from './phoenix-journey.mjs';
import { STATION_NAMES } from './phoenix-exhibits.mjs';
import { onApproach } from './phoenix-route.mjs';

// An opt-in camera pass through the live world. Never move the player's
// flight state or enable cruise in free flight.
export function createTour(id, reduced, wake) {
  const controls=document.getElementById('tour-controls');
  const [back,play,next]=controls.querySelectorAll('button');
  const caption=controls.querySelector('output');
  controls.hidden=false;
  let index=Math.max(0,DESTINATIONS.findIndex(stop=>stop.id===id));
  let elapsed=0, playing=!reduced;
  const duration=9;
  const focus=new Vector3();
  function select(delta){
    index=(index+delta+DESTINATIONS.length)%DESTINATIONS.length;
    elapsed=playing?0:3.2;
    const stop=DESTINATIONS[index];
    caption.textContent=STATION_NAMES[stop.id];
    controls.querySelector('a').href='flight.html?start='+stop.id;
    if(!playing)wake();
  }
  function playback(value){
    playing=value;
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
    if(elapsed>=duration)select(1);
    const stop=DESTINATIONS[index], t=elapsed/duration;
    const high=stop.id==='skills'||stop.id==='education';
    const z=3+((stop.approachStart ?? 46)-3)*(1-t)**1.5;
    const height=4+(high?3:1.1)*(1-t);
    const distance=16+4*Math.sin(t*Math.PI);
    actor.position.copy(onApproach(stop,z,height));
    actor.rotation.set(0,-stop.targetYaw,0);
    const step=playing?dt:0;
    phoenix.update(step,12);
    lantern.position.copy(waypoints.getView(stop.id).position);
    lantern.position.y+=2;
    const portrait=MathUtils.smoothstep(1/camera.aspect,.8,1.96);
    const pullback=distance*(1+portrait*(.75-.56*t));
    camera.position.copy(onApproach(stop,z+pullback,height+3.4+portrait*3));
    focus.copy(onApproach(stop,z-11,height+(high?1.8:.4)+portrait*4));
    waypoints.animate(step,actor.position,!playing,camera.position);
    camera.lookAt(focus);
    camera.fov=46+portrait*29;
    camera.updateProjectionMatrix();
    return playing;
  };
}
