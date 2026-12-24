// The game and the film use the same cue scheduler. All sounds are synthesized
// locally. No fetch, audio decoding, or per-frame sample generation.
export function createScore(ctx) {
  const out=ctx.createGain();
  out.gain.value=.68;
  const limiter=ctx.createDynamicsCompressor();
  limiter.threshold.value=-14;
  limiter.ratio.value=5;
  out.connect(limiter).connect(ctx.destination);
  const noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
  const samples=noise.getChannelData(0);
  let seed=1234;
  for(let i=0;i<samples.length;i++){
    seed=seed*16807%2147483647;
    samples[i]=2*seed/2147483647-1;
  }
  function envelope(source,at,length,volume,attack) {
    const amp=ctx.createGain();
    amp.gain.setValueAtTime(0,at);
    amp.gain.linearRampToValueAtTime(volume,at+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,at+length);
    source.connect(amp).connect(out);
  }
  function tone(at,hz,end,length,volume,attack=.015,type='sine'){
    const osc=ctx.createOscillator();
    osc.type=type;
    osc.frequency.setValueAtTime(hz,at);
    osc.frequency.exponentialRampToValueAtTime(end,at+length);
    envelope(osc,at,length,volume,attack);
    osc.start(at); osc.stop(at+length+.02);
  }
  function air(at,a,b,length,volume,attack=.06,sharpness=.74){
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    src.buffer=noise; src.loop=true;
    filter.type='bandpass'; filter.Q.value=sharpness;
    filter.frequency.setValueAtTime(a,at);
    filter.frequency.exponentialRampToValueAtTime(b,at+length);
    src.connect(filter);
    envelope(filter,at,length,volume,attack);
    src.start(at,at%2.7); src.stop(at+length+.02);
  }
  function bell(at,hz,volume=.13){
    for(const [ratio,gain] of [[1,1],[2.005,.32],[3.01,.1]])
      tone(at,hz*ratio,hz*ratio,1.82/ratio,volume*gain);
  }
  function cue(id,event,index=0,at=ctx.currentTime) {
    const base={about:587,experience:330,projects:294,education:440,skills:392,contact:220}[id];
    if(event==='kindle'){air(at,120,2200,1.24,.29,.47);return;}
    if(event==='miss'){tone(at,178,103,.29,.1);return;}
    if(event==='call'){bell(at,base*[1,1.25,1.5][index],.12);return;}
    if(event==='hit'){
      const note=base*[1,1.25,1.5,2,2.5][index];
      bell(at,note);
      if(id==='skills')air(at,180,2200,.89,.26,.24);
      if(id==='contact')tone(at,98,290,.65,.14,.04);
      if(id==='experience'||id==='projects')air(at,2400,180,.54,.33);
      return;
    }
    if(event==='land'){
      air(at,520,90,1.4,.31);
      bell(at,440); bell(at+.18,659,.09);
      return;
    }
    if(event==='near'){
      if(id==='about'||id==='projects'||id==='contact')air(at,570,850,5,.105,1);
      if(id==='skills')air(at,240,600,5,.14,.8);
      if(id==='education')bell(at,440,.034);
      if(id==='experience')air(at,330,670,5,.084,.6);
      return;
    }
    if(event!=='open')return;
    if(id==='about'){
      air(at,1200,4200,2.8,.12,.6);
      for(let i=0;i<10;i++)bell(at+i*.11,587*[1,1.25,1.5,2,2.5][i%5],.052);
    }else if(id==='experience'){
      tone(at,78,48,2.7,.18,.2,'triangle');
      for(let i=0;i<19;i++){
        const t=at+i*.092;
        air(t,1400,340,.2,.17);
        tone(t,360+i%3*140,120,.18,.075);
      }
      tone(at+1.75,122,42,.67,.28);
      bell(at+1.85,660);
    }else if(id==='projects'){
      air(at,210,1650,4,.5,.62);
      tone(at,105,40,2.5,.15,.15);
      for(let i=0;i<8;i++)air(at+.85+i*.12,3500,900,.45,.095);
    }else if(id==='education'){
      air(at,115,270,2.6,.29,.4);
      for(let i=0;i<12;i++)air(at+i*.13,2100,680,.32,.13,.08);
      for(const [i,hz] of [330,440,554,659,880].entries())bell(at+.33*i,hz,.092);
    }else if(id==='skills'){
      // A rising turbine, blade passes and the rush of air as the fog lifts.
      air(at,110,1850,3.7,.74,.85);
      air(at+.6,1600,95,4.2,.48,.68);
      tone(at,54,195,1.42,.18,.49,'triangle');
      tone(at+1.24,195,51,3.6,.11,.18,'triangle');
      for(let t=0;t<4;t+=.12+.087*(t-1.36)**2)
        air(at+t,460,110,.34,.38*(1-t/5));
    }else{
      air(at,95,640,5,.76,1.29);
      tone(at,66,35,4,.22,.45);
      for(let i=0;i<7;i++){
        const t=at+i*.27;
        tone(t,120,42,.53,.2);
        air(t,1600,230,.78,.17);
        bell(t+.23,220*[1,1.25,1.5,2,2.5,3,4][i],.082);
      }
      tone(at+2.3,144,147,2.7,.16,.38,'triangle');
      bell(at+2.88,440,.16);
    }
    bell(at+1.92,base*1.5,.085);
    // The rush of wings as the pilot flies into the new space.
    const passage=at+(id==='contact'?4:id==='skills'?3:2.35);
    air(passage,300,920,5,.14,1.52);
    for(let j=0;j<6;j++)air(passage+j*.69,600,90,.69,.084,.16);
  }
  return {
    cue,
    mute(value){out.gain.setTargetAtTime(value?0:.68,ctx.currentTime,.012);},
  };
}

export function islandAudio(button) {
  let ctx,score,enabled=false,held=false;
  function sync(){
    if(!ctx)return;
    if(!held&&!document.hidden)ctx.resume().catch(()=>{});
    else ctx.suspend().catch(()=>{});
  }
  function enable(value){
    if(value && !ctx){
      try{
        ctx=new AudioContext();
        score=createScore(ctx);
      }catch{ button.disabled=true;button.textContent='Audio unavailable';return; }
    }
    enabled=value;
    score?.mute(!value);
    button.textContent=value?'Sound on':'Sound off';
    button.setAttribute('aria-pressed',String(value));
    sync();
  }
  button.onclick=()=>{enable(!enabled);button.blur();};
  return {
    enable,sync,
    hold(value){held=value;sync();},
    cue(id,event,index){if(enabled&&!held)score.cue(id,event,index);},
  };
}
