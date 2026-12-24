const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { loadGeometry } = require('./phoenix-test-assets.cjs');

(async () => {
  const local = file => pathToFileURL(path.resolve(file)).href;
  const {
    DESTINATIONS, createJourney, nearestDestination, landingAvailability,
    requestLanding, requestPassage, updateJourney, requestDeparture, cancelLanding, resetJourney,
  } = await import(local('site/phoenix-journey.mjs'));
  const THREE = await import(local('site/vendor/three.module.min.js'));
  const { createCollisionWorld } = await import(local('site/phoenix-collision.mjs'));
  const separation = (a, b) => Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z);
  const pilotAt = destination => ({
    position: { x: destination.position.x + 4, y: destination.position.y + 6, z: destination.position.z },
    yaw: -.4, pitch: .2, bank: -.15, actualSpeed: 0,
    velocity: { x: 0, y: 0, z: 0 }, trick: null, trickRoll: 0, trickPitch: 0,
  });
  function applyPose(journey, pilot) {
    if (!journey.pose) return;
    Object.assign(pilot.position, journey.pose.position);
    for (const axis of ['yaw', 'pitch', 'bank']) pilot[axis] = journey.pose[axis];
  }
  function advance(journey, pilot, seconds, fps = 60, options = {}) {
    for (let i=0; i<Math.round(seconds*fps); i++) {
      const previous = { ...pilot.position };
      updateJourney(journey, pilot, 1/fps, options);
      applyPose(journey, pilot);
      assert(Object.values(pilot.position).every(Number.isFinite), 'Journey poses stay finite');
      assert(separation(previous, pilot.position) < 3, 'Landing/departure never teleports between frames');
    }
  }
  assert.deepEqual(DESTINATIONS.map(destination=>destination.id).sort(),
    ['about','contact','education','experience','projects','skills']);
  assert.equal(new Set(DESTINATIONS.map(destination=>destination.id)).size, 6);
  assert.equal(nearestDestination({ x: NaN, y: 0, z: 0 }), null);

  for (const destination of DESTINATIONS) {
    const journey = createJourney(), pilot = pilotAt(destination), origin = { ...pilot.position };
    assert.equal(nearestDestination(pilot.position).destination.id, destination.id);
    assert(landingAvailability(journey, pilot, destination.id).canLand);
    assert(requestLanding(journey, pilot, destination.id));
    assert.equal(journey.phase, 'landing');
    assert.equal(journey.sectionId, null, 'The resume opens only after the landing completes');
    assert.deepEqual(pilot.position, origin, 'A landing request does not move the pilot immediately');
    assert.equal(requestLanding(journey, pilot, destination.id), false, 'Double landing requests cannot replace an active transition');
    advance(journey, pilot, 2.5);
    assert.equal(journey.phase, 'reading');
    assert.equal(journey.sectionId, destination.id);
    assert(separation(pilot.position, { ...destination.position, y: destination.position.y+destination.landingHeight }) < 1e-8);
    assert(Math.abs(pilot.pitch) < 1e-8 && Math.abs(pilot.bank) < 1e-8, 'Settled pose levels pitch and bank');
    const readingPose = JSON.stringify(journey.pose);
    advance(journey, pilot, .5);
    assert.equal(JSON.stringify(journey.pose), readingPose, 'Reading keeps the settled body still');
    assert(requestDeparture(journey, pilot));
    assert.equal(journey.phase, 'takingOff');
    assert.equal(requestDeparture(journey, pilot), false, 'Repeated fly-away cannot restart takeoff');
    advance(journey, pilot, 2);
    assert.equal(journey.phase, 'flying'); assert.equal(journey.sectionId, null);
    assert.equal(journey.destination, null);
    assert.equal(pilot.position.x, destination.position.x); assert.equal(pilot.position.z, destination.position.z);
    assert.equal(pilot.position.y, destination.position.y+destination.approachHeight);
  }

  const destination = DESTINATIONS[0];
  for (const mutate of [
    pilot=>{ pilot.position.x += 100; },
    pilot=>{ pilot.position.y = destination.position.y; },
    pilot=>{ pilot.position.y += 100; },
    pilot=>{ pilot.actualSpeed = 20; },
    pilot=>{ pilot.trick = { name: 'rollLeft' }; },
    pilot=>{ pilot.trickPitch = .2; },
  ]) {
    const journey = createJourney(), pilot = pilotAt(destination); mutate(pilot);
    assert.equal(requestLanding(journey, pilot, destination.id), false);
    assert(journey.lastError); assert.equal(journey.phase, 'flying'); assert.equal(journey.pose, null);
  }
  const invalid = createJourney();
  assert.equal(requestLanding(invalid, pilotAt(destination), 'missing'), false);
  assert.equal(requestDeparture(invalid, pilotAt(destination)), false);

  const paused = createJourney(), pausedPilot = pilotAt(destination);
  requestLanding(paused, pausedPilot, destination.id); advance(paused, pausedPilot, .3);
  const pauseSnapshot = JSON.stringify(paused), pausedPosition = { ...pausedPilot.position };
  for (const delta of [0, -1, NaN]) updateJourney(paused, pausedPilot, delta);
  updateJourney(paused, pausedPilot, 1000, { paused: true });
  assert.equal(JSON.stringify(paused), pauseSnapshot); assert.deepEqual(pausedPilot.position, pausedPosition);
  const elapsed = paused.transition.elapsed;
  updateJourney(paused, pausedPilot, 1000);
  assert(paused.transition.elapsed - elapsed <= .25 + 1e-8, 'A resumed long gap uses bounded catch-up');

  const samplePoses = [60, 10, 15, 20, 30, 120].map(fps => {
    const journey = createJourney(), pilot = pilotAt(destination);
    requestLanding(journey, pilot, destination.id); advance(journey, pilot, .6, fps);
    return journey.pose;
  });
  for (const pose of samplePoses.slice(1)) assert(separation(pose.position, samplePoses[0].position) < 1e-8,
    'Landing reaches the same place after equal elapsed time at 10–120 FPS');

  const cancelled = createJourney(), cancelledPilot = pilotAt(destination);
  requestLanding(cancelled, cancelledPilot, destination.id); advance(cancelled, cancelledPilot, .5);
  const cancelledPosition = { ...cancelledPilot.position }, cancelledPose = JSON.stringify(cancelled.pose);
  assert(cancelLanding(cancelled)); assert.equal(cancelled.phase, 'flying'); assert.equal(cancelled.sectionId, null);
  advance(cancelled, cancelledPilot, .5);
  assert.deepEqual(cancelledPilot.position, cancelledPosition); assert.equal(JSON.stringify(cancelled.pose), cancelledPose);
  assert.equal(cancelLanding(cancelled), false);
  resetJourney(cancelled); assert.equal(cancelled.pose, null); assert.equal(cancelled.destination, null);
  assert.equal(cancelled.transition, null); assert.equal(cancelled.progress, 0); assert.equal(cancelled.phase, 'flying');

  const stopped = (start, end) => ({ position: { ...start }, hit: true, startedPenetrating: false });
  const obstructed = createJourney(), obstructedPilot = pilotAt(destination);
  assert.equal(requestLanding(obstructed, obstructedPilot, destination.id, { resolveMotion: stopped }), false);
  assert.equal(obstructed.phase, 'flying'); assert.equal(obstructed.pose, null);
  assert.match(obstructed.lastError, /obstructed/);

  const interrupted = createJourney(), interruptedPilot = pilotAt(destination);
  requestLanding(interrupted, interruptedPilot, destination.id); advance(interrupted, interruptedPilot, .5);
  const safePose = JSON.stringify(interrupted.pose);
  updateJourney(interrupted, interruptedPilot, 1/60, { resolveMotion: stopped });
  assert.equal(interrupted.phase, 'flying'); assert.equal(interrupted.sectionId, null);
  assert.equal(JSON.stringify(interrupted.pose), safePose, 'An obstruction preserves the last safe pose');
  assert.match(interrupted.lastError, /blocked/);

  const departure = createJourney(), departurePilot = pilotAt(destination);
  requestLanding(departure, departurePilot, destination.id); advance(departure, departurePilot, 2);
  const section = departure.sectionId, settled = JSON.stringify(departure.pose);
  assert.equal(requestDeparture(departure, departurePilot, { resolveMotion: stopped }), false);
  assert.equal(departure.phase, 'reading'); assert.equal(departure.sectionId, section);
  assert.equal(JSON.stringify(departure.pose), settled, 'A blocked takeoff leaves the section and settled pose available');

  const roof = new THREE.Mesh(new THREE.BoxGeometry(60, 1, 60));
  roof.position.set(destination.position.x, destination.position.y+7, destination.position.z);
  roof.rotation.z = .03; roof.updateMatrixWorld(true);
  const roofWorld = createCollisionWorld([roof]);
  const belowRoof = pilotAt(destination); belowRoof.position.y = destination.position.y+3.2;
  assert.equal(requestLanding(createJourney(), belowRoof, destination.id, { resolveMotion: roofWorld.constrainMotion }), false,
    'Actual sloped overhead geometry blocks the rise-align-descent approach');
  const { prepareIsland } = await import(local('site/phoenix-model.mjs'));
  const { createWaypoints } = await import(local('site/phoenix-waypoints.mjs'));
  const { ISLAND_TRAIL, plotRoute, onApproach } = await import(local('site/phoenix-route.mjs'));
  const { EXHIBIT_NAMES, STATION_NAMES, getExhibitRecords } = await import(local('site/phoenix-exhibits.mjs'));
  const { drawExhibit } = await import(local('site/phoenix-art.mjs'));
  const { createFlightState, stepFlight } = await import(local('site/phoenix-flight-core.mjs'));
  const { root, solid } = prepareIsland(await loadGeometry('site/media/phoenix-island/island.glb'), DESTINATIONS);
  const cues=[];
  const platforms = createWaypoints(DESTINATIONS,{cue:(...event)=>cues.push(event)});
  // A distant or parked pilot must never put the other five courts to sleep.
  // Check actual object transforms as well as shader clocks, excluding fireflies.
  const far = new THREE.Vector3(330,170,0);
  function motionState(id) {
    const station = platforms.group.getObjectByName(id+'-landing');
    const state = [];
    station.traverse(node => {
      if (node.isPoints) return;
      state.push(...node.position, ...node.quaternion);
      if (node.isInstancedMesh) state.push(...node.instanceMatrix.array);
      const clock = node.material?.uniforms?.clock;
      if (clock) state.push(clock.value);
    });
    return state;
  }
  platforms.animate(.1, far);
  const snapshot = () => DESTINATIONS.map(({id})=>motionState(id));
  const initial = snapshot();
  platforms.animate(.5, far);
  const distant = snapshot();
  platforms.focusExhibit('about');
  platforms.animate(.5, DESTINATIONS[0].position);
  const landed = snapshot();
  for (const [i, {id}] of DESTINATIONS.entries()) {
    assert.notDeepEqual(distant[i], initial[i], id+' stays animated beyond the old distance cutoff');
    assert.notDeepEqual(landed[i], distant[i], id+' stays animated while the pilot is perched');
  }
  platforms.animate(.5, far, true);
  assert.deepEqual(snapshot(),landed,'Reduced motion holds the environment clock');
  platforms.focusExhibit(null);
  console.log('Phoenix motion passed: all six scenes advance at long range and on the perch, and respect reduced motion.');

  const landingWorld = createCollisionWorld([...solid, ...platforms.colliders]);
  const shells = platforms.colliders.filter(mesh => mesh.collisionEnabled);
  assert.equal(shells.length, 6);
  for (const from of DESTINATIONS) {
    const start = onApproach(from, from.approachStart);
    for (const stop of DESTINATIONS) {
      const gate = platforms.entrance(stop.id);
      const route = plotRoute(start, stop.id, landingWorld.clipCamera, gate.threshold + 2);
      const label = from.id + ' to ' + stop.id;
      assert(route.at(-1)?.entrance && Number.isFinite(gate.distance(route.at(-1))), label + ' ends outside the gate');
      let previous = start;
      for (const point of route) {
        assert(!landingWorld.clipCamera(previous, point, 1.2).hit, label + ' clear route to ' + point.name);
        previous = point;
      }
    }
  }
  for(const stop of DESTINATIONS){
    const game=platforms.entrance(stop.id);
    const gatesOnly = createCollisionWorld(shells.filter(mesh => mesh.parent === game.group));
    const approach=onApproach(stop,game.z+7);
    const outside = onApproach(stop,stop.approachStart);
    const inside = onApproach(stop,0);
    const world = (x,y,z) => new THREE.Vector3(x,y,z).applyMatrix4(game.group.matrixWorld);
    const local = p => new THREE.Vector3().copy(p).applyMatrix4(game.frame);
    assert(!game.ready && !game.completed);
    const interior = game.group.getObjectByName(stop.id+' interior');
    const angles = [[0,10,game.z+20],[0,48,0],[0,-30,0],[-40,10,0],[40,10,0],[0,8,-50],[30,40,game.z]];
    for (const angle of angles) {
      platforms.animate(.01, outside, false, world(...angle));
      assert(!interior.visible, stop.id+' hides the court at '+angle);
      for (const item of platforms.getExhibits(stop.id)) {
        assert(interior.getObjectById(item.mesh.id),stop.id+' contains '+item.name);
      }
    }
    const passageOptions = {resolveMotion:landingWorld.constrainMotion};
    assert(!requestPassage(createJourney(), {position:outside}, game, passageOptions));
    const blocked = landingWorld.constrainMotion(outside,inside,1.2);
    assert(blocked.hit && Math.abs(local(blocked.position).z - game.threshold) < .05,
      stop.id+' protects the entrance while closed');
    assert(!landingWorld.constrainMotion(blocked.position,outside,1.2).hit,stop.id+' retreat is clear');
    assert(Number.isFinite(game.distance(blocked.position)), stop.id+' challenge works at contact');
    assert(!gatesOnly.clipCamera(world(0,32,game.threshold+10),world(0,32,-22),1.2).hit, stop.id+' free overflight');
    // Cross the whole volume in a single sweep from faces, edges and corners.
    // Cover the approach corridor as well as the landing circle.
    for (const z of [0,game.z-5]) {
      const center = world(0,8,z);
      for (const x of [-1,0,1]) for (const y of [-1,0,1]) for (const d of [-1,0,1]) {
        if (!x && !y && !d) continue;
        const from = world(30*x,8+30*y,z+65*d), to = world(-30*x,8-30*y,z-65*d);
        const label = stop.id+' '+[x,y,d,z].join('/');
        assert(gatesOnly.clipCamera(from,to,.55).hit, label+' clips camera');
        const result = gatesOnly.constrainMotion(from,to,1.2);
        const p = local(result.position);
        assert(result.hit && (Math.abs(p.x)>=18 || p.y>=24 || p.y<=-8 || p.z<=-20 || p.z>=game.threshold-1.25),
          label+' swept body remains outside');
        assert(landingWorld.clipCamera(from,center,1.2).hit, label+' blocked with real terrain');
      }
    }
    for (const p of [world(0,8,-22),world(19,8,game.z),world(0,26,0),world(0,-10,0),inside]) {
      assert.equal(game.distance(p),Infinity,stop.id+' no remote controls');
      game.approach(p);
      assert(!game.near && !game.count);
    }
    if(game.ordered)assert(!game.hit(1,approach),'No out-of-order shortcuts');
    const pilot=onApproach(stop,stop.approachStart);
    game.approach(pilot);
    for(const [i,target] of game.targets.entries()){
      assert.equal(game.next,i);
      const point=target.node.position.clone();
      point.z=Math.max(game.z+6,point.z);
      game.approach(point.applyMatrix4(game.group.matrixWorld));
      assert(target.lit,stop.id+' reachable in free flight '+i);
      assert(!game.hit(i,pilot),'No duplicate hits');
    }
    assert(game.completed&&!game.ready);
    platforms.animate(.45*game.duration,far);
    assert(game.progress>0&&game.progress<1,'Opening continues from far away');
    assert(!requestPassage(createJourney(), {position:outside}, game, passageOptions));
    for (const angle of angles.slice(1)) assert(!game.revealed(world(...angle)),stop.id+' protected during opening');
    platforms.animate(.54*game.duration,far);
    assert(!game.ready && landingWorld.clipCamera(outside,inside,1.2).hit,stop.id+' blocks until the opening finishes');
    platforms.animate(.02*game.duration,far);
    assert(game.ready && interior.visible);
    for (const [x,y,z] of game.points) {
      const start = world(x,y,Math.max(z,game.threshold));
      assert(!landingWorld.clipCamera(start,world(x,y,0),1.2).hit, stop.id+' clear straight flight from '+x);
    }
    for (const point of [outside,blocked.position,...game.points.map(([x,y,z])=>world(x,y,Math.max(z,game.threshold)))]) {
      const visitor={position:{x:point.x,y:point.y,z:point.z},yaw:stop.targetYaw+.5}, guided=createJourney();
      assert(requestPassage(guided,visitor,game,passageOptions), stop.id+' guided approach accepted');
      advance(guided,visitor,9,30,passageOptions);
      assert.equal(guided.sectionId,stop.id);
    }
    const interrupted = createJourney();
    assert(requestPassage(interrupted,{position:outside},game,passageOptions));
    assert(cancelLanding(interrupted));
    assert.equal(interrupted.phase,'flying');
    assert(!requestPassage(createJourney(),{position:world(0,8,-25)},game,passageOptions));
    assert(!landingWorld.clipCamera(outside,inside,1.2).hit,stop.id+' passage opens without rebuilding the world');
    assert.equal(cues.filter(([id,event])=>id===stop.id&&event==='hit').length,game.targets.length);
    assert.equal(cues.filter(([id,event])=>id===stop.id&&event==='open').length,1);
    game.reset();
    assert(!game.ready&&game.count===0);
    assert(landingWorld.clipCamera(outside,inside,1.2).hit,stop.id+' replay closes the gate again');
    game.unlock();
    platforms.animate(0,far,true);
    assert(game.ready,'Skip works with reduced motion');
  }
  console.log('Closed gates passed 36 routes and 312 swept approaches from faces, edges and corners.');
  const fires=platforms.entrance('experience');
  fires.reset();
  fires.begin();
  platforms.animate(.01,far);
  fires.press(0,far);
  platforms.animate(.33,far);
  assert.equal(fires.count,0,'A short press only warms the brazier');
  platforms.animate(.34,far);
  assert.equal(fires.count,1,'Sustained fire kindles one brazier');
  fires.press(1,far);
  platforms.animate(.67,far);
  assert(fires.completed);
  const notes=platforms.entrance('contact');
  notes.reset();
  notes.begin();
  for(let i=0;i<12;i++)platforms.animate(.1,far);
  assert.deepEqual(cues.filter(([id,e])=>id==='contact'&&e==='call').slice(-3).map(e=>e[2]),[0,1,2]);
  notes.press(1,far);
  assert.equal(notes.nearTime,0,'Wrong note replays the call');
  for(let i=0;i<3;i++)notes.press(i,far);
  assert(notes.completed);
  platforms.animate(8,far);
  platforms.group.updateMatrixWorld(true);
  console.log('Six entrance challenges passed proximity, ordering, audio triggers, replay, and skip.');

  const collisionOptions = { resolveMotion: landingWorld.constrainMotion };
  const forge = DESTINATIONS.find(stop => stop.id === 'projects');
  const cascade = platforms.group.getObjectByName('Forge cascade');
  const atForge = z => onApproach(forge,z);
  const gate = (bird,eye,quiet=false) => {
    platforms.animate(.016,atForge(bird),quiet,onApproach(forge,eye,12));
    return cascade.material.uniforms.opening.value;
  };
  const seals=platforms.entrance('projects');
  seals.reset();
  assert.equal(gate(forge.approachStart,85),0,'The falls hide the Forge on arrival');
  assert.equal(gate(46,63),0,'Proximity alone cannot unlock the waterfall');
  seals.begin();
  seals.press(0,atForge(52));
  assert.equal(seals.count,0,'Wait for gold on the first seal');
  platforms.animate(1,far);
  seals.press(0,atForge(52));
  assert.equal(seals.count,1);
  assert.equal(gate(46,63),0);
  platforms.animate(1.04,far);
  seals.press(1,atForge(52));
  platforms.animate(seals.duration*.5,far);
  const halfway=gate(57,74);
  assert(halfway>.45 && halfway<.55,'The falls part progressively during the opening');
  platforms.animate(7.5,far);
  assert.equal(gate(84,101),.5,'The falls close progressively on retreat');
  assert.equal(gate(68,85),1,'The solved waterfall stays open at the hover point');
  assert.equal(gate(46,63),1,'The entrance is clear before the phoenix crosses');
  assert.equal(gate(19,49),1,'Keep the longer portrait camera arm clear');
  assert.equal(gate(0,14),0,'The water closes behind the perch');
  assert.equal(gate(48,31,true),1,'Reverse passage works in reduced motion');
  assert.equal(gate(66,36),1,'The returning camera can still see the bird');
  assert.equal(gate(86,69),0,'The cascade closes after departure');
  assert(!landingWorld.clipCamera(atForge(forge.approachStart),atForge(0),3.6).hit,
    'The new cliffs leave the whole entrance open for the wings');
  console.log('Tide Forge waterfall passed: concealment, approach, camera clearance, reverse flight and departure.');

  const cover = [];
  platforms.group.traverseVisible(node => {
    if (node.isMesh && node.parent?.name.endsWith('-landing') && !node.material.transparent) cover.push(node);
  });
  assert(cover.some(mesh => mesh.name==='Basalt terraces'));
  const stations = ISLAND_TRAIL.filter(point => point.id);
  assert.deepEqual(stations.map(point => point.id), DESTINATIONS.map(point => point.id));
  const { sections } = JSON.parse(fs.readFileSync('dist/site/phoenix-resume.json', 'utf8'));
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0), up = new THREE.Vector3(0, 1, 0);
  const drawings = new Set();
  for (const stop of stations) {
    const section = sections.find(item => item.id === stop.id);
    const names = EXHIBIT_NAMES[stop.id], entries = getExhibitRecords(section);
    assert(STATION_NAMES[stop.id] && names.length === 3 && new Set(names).size === names.length);
    assert.equal(entries.length, names.length, `Every inspectable object has a record at ${stop.name}`);
    for (const [index,record] of entries.entries()) {
      const {subject,caption,notes}=record;
      const drawing=drawExhibit(stop.id,index);
      assert.match(drawing.art,/^<svg /);
      assert(!/NaN|undefined|Infinity/.test(drawing.art));
      assert(!drawings.has(drawing.art),names[index]+' has its own illustration');
      drawings.add(drawing.art);
      if(stop.id==='contact')assert(record.links.length>0);
      else {
        assert(drawing.action);
        assert.notEqual(drawing.art,drawExhibit(stop.id,index,1).art);
      }
      if(drawing.routeId)assert(DESTINATIONS.some(stop=>stop.id===drawing.routeId));
      assert(typeof subject === 'string' && subject.trim() && typeof caption === 'string' && caption.trim());
      assert(notes.every(note => typeof note === 'string' && note.trim()));
    }
    const hrefs = links => [...new Set(links.map(link => link.href))].sort();
    assert.deepEqual(hrefs(entries.flatMap(entry => entry.links)), hrefs([...section.links, ...section.cards.flatMap(card => card.links)]),
      `The objects at ${stop.name} preserve the original section's links`);
    ray.set(new THREE.Vector3(stop.x, 180, stop.z), down);
    const ground = ray.intersectObjects(solid, false)[0];
    ray.set(new THREE.Vector3(stop.x, -200, stop.z), up);
    const foundation = ray.intersectObjects(platforms.colliders, false)[0];
    assert(ground && foundation && foundation.point.y <= ground.point.y + .12, `${stop.name} has a solid pier rooted in the original island`);

    const objects = platforms.getExhibits(stop.id);
    assert.deepEqual(objects.map(object => object.name), names, `Mesh and résumé labels agree at ${stop.name}`);
    const station = DESTINATIONS.find(item => item.id === stop.id);
    const mouth=onApproach(station,34);
    assert.deepEqual(plotRoute(mouth,station.id,landingWorld.clipCamera),[stop],
      `Follow the channel straight in to ${stop.name} without backtracking`);
    const arrival=onApproach(station,3,4);
    assert(!landingWorld.clipCamera(onApproach(station,46,5),arrival,1.2).hit,
      `Preview flight clears the scenery at ${stop.name}`);
    const eyeAnchor = { ...station.position, y: station.position.y + station.landingHeight + 3 };
    const view = platforms.getView(stop.id);
    for (const scale of [1, 1.45]) {
      const camera = view.cameraPosition.clone().sub(view.position).multiplyScalar(scale).add(view.position);
      assert(!landingWorld.clipCamera(eyeAnchor, camera, .25).hit, `Clear view of ${stop.name} from the perch`);
      for (const [index, object] of objects.entries()) {
        ray.set(camera, object.aim.clone().sub(camera).normalize());
        const obstruction = ray.intersectObject(root, true)[0];
        assert(!obstruction || obstruction.distance > camera.distanceTo(object.aim) - 1,
          `No island geometry hides ${object.name} from the landing view`);
        assert.equal(platforms.pickExhibit(ray, stop.id), index, `Select ${object.name} at camera scale ${scale}`);
      }
    }
    for (const [index, object] of objects.entries()) {
      const eye = object.cameraPosition, focus = object.position;
      assert(!landingWorld.clipCamera(eyeAnchor, eye, .25).hit, `Camera has room to frame ${object.name}`);
      ray.set(eye, new THREE.Vector3().subVectors(focus, eye).normalize());
      const ownHit = ray.intersectObject(object.mesh, true)[0];
      assert(ownHit, `The camera aims at the surface of ${object.name}`);
      // Invisible flight collision volumes do not occlude the rendered scene.
      const blocker = ray.intersectObjects([...solid, ...cover, ...platforms.colliders.filter(m => m.visible)], false)[0];
      assert(!blocker || blocker.distance >= ownHit.distance - .12, `${object.name} is visible from its authored camera`);
      assert.equal(platforms.pickExhibit(ray, stop.id), index, `The visible object ${object.name} can be inspected directly`);
    }
  }
  for (let i = 0; i < ISLAND_TRAIL.length; i++) {
    const a = ISLAND_TRAIL[i], b = ISLAND_TRAIL[(i + 1) % ISLAND_TRAIL.length];
    for (const [from, to] of [[a, b], [b, a]]) {
      assert(!landingWorld.clipCamera(from, to, 3.6).hit, `Trail leaves wing clearance: ${from.name} → ${to.name}`);
    }
  }
  const freeStarts = [{ x: -134, y: 28, z: -70 }, { x: 0, y: 147, z: 0 }, { x: 115, y: 28, z: -110 }];
  for (const start of [...stations, ...freeStarts]) {
    for (const destination of DESTINATIONS) {
      const route = plotRoute(start, destination.id, landingWorld.clipCamera);
      assert.equal(route.at(-1)?.id, destination.id, `Find a route to ${destination.name}`);
      let previous = start;
      for (const next of route) {
        assert(!landingWorld.clipCamera(previous, next, 1.2).hit, `Rejoin and traverse the route to ${destination.name} without crossing rock`);
        previous = next;
      }
    }
  }
  assert.deepEqual(plotRoute(freeStarts[0], stations[0].id, () => ({ hit: true })), [],
    'A pilot with no clear return to the trail receives no direction through the terrain');
  assert.deepEqual(plotRoute(freeStarts[0], 'missing', landingWorld.clipCamera), []);

  // Steer using the same independently commanded axes as the game. The test
  // pilot brakes at each turn, then performs the actual land/read/depart loop.
  const tour = createJourney();
  const traveler = createFlightState({ position: stations[0], ...collisionOptions });
  for (const station of [...stations.slice(1), stations[0]]) {
    const route = plotRoute(traveler.position, station.id, landingWorld.clipCamera);
    for (const point of route) {
      for (let i = 0; separation(traveler.position, point) > .6 && i < 600; i++) {
        const dx = point.x - traveler.position.x, dy = point.y - traveler.position.y, dz = point.z - traveler.position.z;
        const length = Math.max(4, Math.hypot(dx, dy, dz));
        const sin = Math.sin(traveler.yaw), cos = Math.cos(traveler.yaw);
        stepFlight(traveler, { forward: (sin * dx - cos * dz) / length, strafe: (cos * dx + sin * dz) / length, climb: dy / length }, .05);
        assert(!traveler.blocked && !traveler.collision, `Flight controller can steer to ${point.name}`);
      }
      assert(separation(traveler.position, point) <= .6, `Visitor reaches ${point.name}`);
      stepFlight(traveler, {}, .05);
    }
    assert(requestLanding(tour, traveler, station.id, collisionOptions), tour.lastError);
    advance(tour, traveler, 2.5, 30, collisionOptions);
    assert.equal(tour.sectionId, station.id);
    assert(requestDeparture(tour, traveler, collisionOptions), tour.lastError);
    advance(tour, traveler, 2, 30, collisionOptions);
    assert.equal(tour.phase, 'flying');
  }
  console.log(`Phoenix itinerary passed: ${ISLAND_TRAIL.length} bidirectional trail segments, 54 selectable routes plus a free-steered circuit landing at all six stations.`);
  let realApproaches = 0;
  for (const landing of DESTINATIONS) {
    for (const radius of [0, 3, 6, 8]) for (let bearing=0; bearing<(radius ? 16 : 1); bearing++) {
      const radians = bearing * Math.PI / 8;
      const journey = createJourney(), pilot = pilotAt(landing);
      pilot.position = {
        x: landing.position.x + Math.sin(radians)*radius,
        y: landing.position.y + landing.approachHeight,
        z: landing.position.z + Math.cos(radians)*radius,
      };
      const label = `${landing.id} radius ${radius} bearing ${bearing}`;
      assert(requestLanding(journey, pilot, landing.id, collisionOptions), `${label}: actual island/platform approach is clear: ${journey.lastError}`);
      advance(journey, pilot, 2.5, 60, collisionOptions);
      assert.equal(journey.phase, 'reading', `${label}: reaches the section`);
      const footClearance = landingWorld.constrainMotion(pilot.position, pilot.position, 1.2);
      assert(footClearance.recoveryDistance < 1e-5, `${label}: settled body does not overlap the pad or island`);
      assert(requestDeparture(journey, pilot, collisionOptions), `${label}: fly-away path is clear`);
      advance(journey, pilot, 2, 60, collisionOptions);
      assert.equal(journey.phase, 'flying', `${label}: returns direct control`);
      const hover = createFlightState({ position: pilot.position, yaw: pilot.yaw, maximumAltitude: 180, ...collisionOptions });
      const hoverPosition = { ...hover.position };
      for (let frame=0; frame<10; frame++) stepFlight(hover, {}, 1/60);
      assert.deepEqual(hover.position, hoverPosition, `${label}: no automatic drift after takeoff`);
      realApproaches++;
    }
  }
  assert.equal(realApproaches, 294);
  // The cinematic path is independent of the free-flight physics. At low
  // frame rates the final input can arrive later than its scheduled beat.
  const { createTour } = await import(local('site/phoenix-tour.mjs'));
  const controls = { querySelectorAll: () => [{}, { setAttribute() {} }, {}], querySelector: () => ({}) };
  global.document = { getElementById: () => controls };
  global.window = { addEventListener() {} };
  const camera = new THREE.PerspectiveCamera(), bird = new THREE.Group(), lamp = new THREE.Group();
  for (const stop of DESTINATIONS) {
    const game = platforms.entrance(stop.id);
    const play = createTour(stop.id, false, () => {}, { hold() {}, cue() {} });
    let entered = false;
    for (let i=0; i<64; i++) {
      play(.2, camera, bird, { update() {} }, platforms, lamp);
      const p = bird.position.clone().applyMatrix4(game.frame);
      if (p.z < game.threshold - .001) {
        assert(game.ready, stop.id+' tour cannot enter early');
        entered = true;
      }
    }
    assert(entered && separation(bird.position,onApproach(stop,0,stop.landingHeight)) < .01, stop.id+' tour lands');
  }
  delete global.document;
  delete global.window;
  console.log('All six tour paths waited for the gates and landed at 200 ms per frame.');
  console.log(`Phoenix actual landing world passed: ${realApproaches} approaches across six pads, including imported island/boat and exact platform colliders, departure and free hover.`);
  console.log('Phoenix journey passed: all six land/read/fly-away sections, approach gates, continuous transitions, pause/time bounds, cancellation/reset, preflight and dynamic obstacles, blocked takeoff and frame-rate equivalence.');
})().catch(error=>{ console.error(error); process.exitCode=1; });
