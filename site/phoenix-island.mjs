import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { createFlightState, stepFlight, resetFlight, requestTrick } from './phoenix-flight-core.mjs';
import { createCollisionWorld } from './phoenix-collision.mjs';
import { createCameraState, updateCameraRig } from './phoenix-camera.mjs';
import { prepareIsland, createPhoenixVisual } from './phoenix-model.mjs';
import { readFlightCommands } from './phoenix-input.mjs';
import { DESTINATIONS, createJourney, nearestDestination, landingAvailability, requestLanding, requestPassage, requestDeparture, updateJourney, cancelLanding, resetJourney } from './phoenix-journey.mjs';
import { createWaypoints } from './phoenix-waypoints.mjs';
import { islandSky } from './phoenix-approaches.mjs';
import { plotRoute, distance, onApproach } from './phoenix-route.mjs';
import { createExhibitGuide, STATION_NAMES } from './phoenix-exhibits.mjs';

import { islandAudio } from './phoenix-sound.mjs';
import { createChallengeControls } from './phoenix-entrances.mjs';

const $ = id => document.getElementById(id);
const app = $('flight-app'), canvas = $('flight-canvas');
const coarse = matchMedia('(pointer: coarse)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
// The intro follows the OS. Like Play in the tour, Take flight explicitly
// starts the scene. A low-motion flight remains available alongside it.
let quiet = reduced.matches;
const keys = new Set();
const pointer = { turn: 0, climb: 0, forward: 0, boost: false, vertical: 0, active: false };
const heldTouch = new Map();
const scene = new THREE.Scene();
scene.background = new THREE.Color('#050b25');
scene.fog = new THREE.FogExp2('#1b4162', .00165);
const camera = new THREE.PerspectiveCamera(57, innerWidth / innerHeight, .2, 2200);
const actor = new THREE.Group();
actor.name = 'PhoenixPilot'; scene.add(actor);
const cameraPosition = new THREE.Vector3(245, 178, 280);
const cameraFocus = new THREE.Vector3(0, 28, 0);
const desiredCamera = new THREE.Vector3(), desiredFocus = new THREE.Vector3();
const actorRotation = new THREE.Euler(0, 0, 0, 'YXZ');
const progress = { island: 0, phoenix: 0 };
const params = new URLSearchParams(location.search);
const arrival = DESTINATIONS.find(stop => stop.id === params.get('start')) || DESTINATIONS[0];
const spawn = { position: onApproach(arrival,arrival.approachStart ?? 34), yaw: arrival.targetYaw };
const soundButton=$('island-sound'), audio=islandAudio(soundButton);
let tour,challenges;
const flight = createFlightState({ ...spawn, worldRadius: 360, maximumAltitude: 180, bodyRadius: 1.2 });
const journey = createJourney();
const visited = new Set();
let selectedDestination = arrival.id;
let course = [], legOrigin = { ...spawn.position };
let nextRouteCheck = 0;
let exhibit = null, cameraSettled = false, preparedStation = null;
const pickRay = new THREE.Raycaster();
const screenPoint = new THREE.Vector2();
const cameraAnchor = new THREE.Vector3();
const returnEye = new THREE.Vector3(), returnFocus = new THREE.Vector3();
let resumeSections = new Map();
const chase = createCameraState(flight, {distance:16.8, height:3.8, lookAhead:9, focusHeight:.6, fov:49});
let renderer, phoenix, collision, waypoints, started = false, paused = false, overview = false;
let loaded = false, hidden = document.hidden, previousTime = null, frame = 0, frames = 0, hudClock = 0;
let introClock = 0, failed = false, pointerOrigin = null;
let steeringPointerId = null;
let frameMilliseconds = 16.7;
let feedbackUntil = 0;
const islandView = { angle: Math.atan2(245, 280), elevation: .4, distance: 400 };
const islandOrbit = { ...islandView };

// Baked island textures carry the original art direction. Light the bird gently.
scene.add(new THREE.HemisphereLight('#d4e2ff', '#725343', 1.12));
const lantern = new THREE.PointLight('#ffbc65', 76, 24, 2);
scene.add(lantern);
const moon = new THREE.DirectionalLight('#b5d6ff', 1.25);
moon.position.set(-140, 260, 100); scene.add(moon);
const warm = new THREE.DirectionalLight('#ffd59a', 1.06);
warm.position.set(100, 40, -90); scene.add(warm);

function clearInput() {
  keys.clear(); pointer.turn = 0; pointer.climb = 0; pointer.forward = 0; pointer.vertical = 0; pointer.boost = false;
  pointer.active = false; pointerOrigin = null; steeringPointerId = null; heldTouch.clear();
  $('flight-stick').querySelector('span').style.transform = '';
}

function updateLoading(name, event) {
  progress[name] = event.total > 0 ? event.loaded / event.total : Math.max(progress[name], .15);
  const value = Math.min(95, Math.round((progress.island * 11960316 + progress.phoenix * 1630364) / 13590680 * 95));
  $('asset-progress').setAttribute('aria-valuenow', String(value));
  $('asset-progress').querySelector('i').style.width = value + '%';
  $('load-status').textContent = value < 90 ? 'Bringing the island into view… ' + value + '%' : 'Preparing your flight…';
}

function updateActor() {
  actor.position.set(flight.position.x, flight.position.y, flight.position.z);
  actorRotation.set(flight.pitch + flight.trickPitch, -flight.yaw, flight.bank + flight.trickRoll, 'YXZ');
  actor.quaternion.setFromEuler(actorRotation);
}

// Use the same framing on both sides of touchdown, including portrait screens.
function frameLandmark(view) {
  desiredCamera.copy(view.cameraPosition);
  desiredFocus.copy(view.position);
  if (camera.aspect >= 1.26) return 48;
  const scale = Math.min(1.45, 1.26 / camera.aspect);
  desiredCamera.sub(desiredFocus).multiplyScalar(scale).add(desiredFocus);
  const distance = desiredCamera.distanceTo(desiredFocus);
  return THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(11.6 / (distance * camera.aspect))), 48, 84);
}

function updateCamera(dt, snap = false) {
  if (journey.phase === 'reading' && exhibit) {
    const wide = guide.index < 0;
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight);
    const narrow = width <= 550 && height > 490;
    const blend = quiet || snap ? 1 : 1 - Math.exp(-5 * dt);
    const fov = wide ? frameLandmark(exhibit) : narrow ? 61 : 47;
    if (!wide) {
      desiredFocus.copy(exhibit.aim);
      desiredCamera.copy(exhibit.cameraPosition);
    }
    camera.fov += (fov - camera.fov) * blend;
    const shiftX = wide || narrow ? 0 : width < 760 ? -.216 : -.15;
    const shiftY = wide ? .035 : narrow ? .19 : .05;
    const fromX = camera.view?.enabled ? camera.view.offsetX : 0;
    const fromY = camera.view?.enabled ? camera.view.offsetY : 0;
    camera.setViewOffset(width, height, THREE.MathUtils.lerp(fromX, width * shiftX, blend),
      THREE.MathUtils.lerp(fromY, height * shiftY, blend), width, height);
    cameraPosition.lerp(desiredCamera, blend);
    cameraFocus.lerp(desiredFocus, blend);
    cameraAnchor.copy(flight.position); cameraAnchor.y += 3;
    camera.position.copy(collision.clipCamera(cameraAnchor, cameraPosition, .25).position);
    camera.up.set(0, 1, 0);
    camera.lookAt(cameraFocus);
    camera.updateMatrixWorld();
    if (wide && !cameraSettled) {
      guide.positionTargets(waypoints.getExhibits(journey.sectionId).map(item => {
        const ndc = item.aim.clone().project(camera);
        return { x: THREE.MathUtils.clamp(50 + 50 * ndc.x, 10, 90), y: THREE.MathUtils.clamp(50 - 50 * ndc.y, 26, 74) };
      }));
    }
    cameraSettled = cameraPosition.distanceToSquared(desiredCamera) < .0001 &&
      cameraFocus.distanceToSquared(desiredFocus) < .0001 && Math.abs(camera.fov-fov) < .01 &&
      Math.abs(camera.view.offsetX-width*shiftX) < .1 && Math.abs(camera.view.offsetY-height*shiftY) < .1;
    return;
  }
  if (camera.view?.enabled && journey.phase !== 'landing') camera.clearViewOffset();
  if (!started || overview) {
    const drift = !started && !quiet ? Math.sin(introClock * .04) * .045 : 0;
    const fit = Math.max(1, .85 / camera.aspect);
    for (const key of ['angle', 'elevation', 'distance']) islandOrbit[key] = snap ? islandView[key] : THREE.MathUtils.damp(islandOrbit[key], islandView[key], 6, dt);
    const distance = islandOrbit.distance * fit, angle = islandOrbit.angle + drift;
    desiredCamera.set(Math.sin(angle) * distance * Math.cos(islandOrbit.elevation), 28 + Math.sin(islandOrbit.elevation) * distance, Math.cos(angle) * distance * Math.cos(islandOrbit.elevation));
    desiredFocus.set(0, 28, 0);
  } else {
    // Frame both sides of the harbour and the waterfall on tall screens.
    const portrait=1-THREE.MathUtils.smoothstep(camera.aspect,.42,.84);
    const entering=portrait>0 && (challenges.current ||
      (snap && waypoints.entrances.some(g=>!g.ready && Number.isFinite(g.distance(flight.position)))));
    const fov=57+(entering?portrait*20:0);
    updateCameraRig(chase, flight, dt, { aspect: camera.aspect, fov, collision: collision?.clipCamera }, snap);
    camera.fov = chase.fov;
    if (journey.phase === 'landing' && !quiet) {
      // Settle into the landmark framing during the descent, before the
      // exhibit opens. Keep the pilot in view when crossing an overhang.
      const view = waypoints.getView(journey.destination.id);
      const t = THREE.MathUtils.smoothstep(journey.progress, journey.transition?.passage ? .58 : 0, 1);
      camera.fov = THREE.MathUtils.lerp(chase.fov,frameLandmark(view),t);
      const width = Math.max(1,canvas.clientWidth), height = Math.max(1,canvas.clientHeight);
      camera.setViewOffset(width,height,0,height*.035*t,width,height);
      cameraPosition.copy(chase.position).lerp(desiredCamera,t);
      cameraFocus.copy(chase.focus).lerp(desiredFocus,t);
    } else if (journey.phase === 'takingOff' && !quiet) {
      const t = THREE.MathUtils.smoothstep(journey.progress, 0, 1);
      cameraPosition.copy(returnEye).lerp(chase.position, t);
      cameraFocus.copy(returnFocus).lerp(chase.focus, t);
    } else {
      cameraPosition.copy(chase.position); cameraFocus.copy(chase.focus);
    }
    if (journey.destination && !quiet) {
      cameraAnchor.copy(flight.position); cameraAnchor.y += .4;
      cameraPosition.copy(collision.clipCamera(cameraAnchor,cameraPosition,.25).position);
    }
    camera.up.copy(chase.up);
    camera.position.copy(cameraPosition); camera.lookAt(cameraFocus); camera.updateProjectionMatrix();
    return;
  }
  // Damp orbit coordinates instead of cutting a chord through the island.
  cameraPosition.copy(desiredCamera); cameraFocus.copy(desiredFocus);
  camera.position.copy(cameraPosition); camera.lookAt(cameraFocus);
  camera.fov = THREE.MathUtils.damp(camera.fov, 57, 2.5, dt);
  camera.updateProjectionMatrix();
}

function openPassage() {
  if (flight.trick || journey.phase !== 'flying') return;
  return waypoints.entrances.find(gate => gate.passage(flight.position));
}

function updateHUD() {
  const radius = Math.hypot(flight.position.x, flight.position.z);
  $('flight-location').textContent = radius < 125 ? 'Above the island' : radius < 200 ? 'Along the coast' : 'Over open water';
  const commands = readInput();
  $('flight-state').textContent = flightStatus(commands);
  $('speed-value').textContent = Math.round(flight.actualSpeed ?? flight.speed);
  $('height-value').textContent = Math.round(flight.position.y);
  canvas.dataset.x = flight.position.x.toFixed(2); canvas.dataset.y = flight.position.y.toFixed(2); canvas.dataset.z = flight.position.z.toFixed(2);
  canvas.dataset.speed = flight.speed.toFixed(2); canvas.dataset.heading = flight.yaw.toFixed(3);
  canvas.dataset.pitch = flight.pitch.toFixed(3); canvas.dataset.bank = flight.bank.toFixed(3);
  canvas.dataset.frames = String(frames); canvas.dataset.paused = String(paused);
  canvas.dataset.fps = (1000 / Math.max(frameMilliseconds, 1)).toFixed(1);
  canvas.dataset.drawCalls = String(renderer.info.render.calls);
  canvas.dataset.input = Array.from(keys).join(',');
  canvas.dataset.trick = flight.trick?.name || '';
  canvas.dataset.trickRoll = flight.trickRoll.toFixed(3);
  canvas.dataset.trickPitch = flight.trickPitch.toFixed(3);
  canvas.dataset.blocked = String(flight.blocked);
  canvas.dataset.cameraY = camera.position.y.toFixed(2);
  canvas.dataset.vx = flight.velocity.x.toFixed(3); canvas.dataset.vy = flight.velocity.y.toFixed(3); canvas.dataset.vz = flight.velocity.z.toFixed(3);
  canvas.dataset.journey = journey.phase;
  canvas.dataset.destination = journey.destination?.id || '';
  canvas.dataset.visited = [...visited].join(',');
  updateCourse();
  const nearby = landingAvailability(journey, flight);
  const showLanding = journey.phase === 'flying' && !paused && !overview && nearby.horizontalDistance < 24 && Math.abs(nearby.verticalDistance) < 30;
  const passage = !paused && !overview && openPassage();
  if (showLanding) prepareResume(nearby.destination);
  $('landing-action').hidden = !passage && !(showLanding && waypoints.entrance(nearby.destination.id).ready);
  $('flight-land').disabled = !passage && !nearby.canLand;
  $('flight-land').textContent = passage ? 'Fly through & land' : `Land at ${STATION_NAMES[nearby.destination.id]}`;
  $('landing-hint').textContent = passage ? 'Enter for a guided landing · or steer freely' :
    nearby.canLand ? 'Enter to land · release to hover' : nearby.reason;
  $('flight-cancel-landing').hidden = paused || journey.phase !== 'landing';
  if (performance.now() > feedbackUntil) $('flight-feedback').textContent = '';
}

function redrawCourse() {
  legOrigin = { ...flight.position };
  waypoints.setRoute(course.length && journey.phase === 'flying' ? [legOrigin, ...course] : []);
}

function chartCourse() {
  const gate = selectedDestination && waypoints.entrance(selectedDestination);
  course = gate ? plotRoute(flight.position, selectedDestination, collision.clipCamera,
    gate.ready ? 0 : gate.threshold + 2) : [];
  nextRouteCheck = performance.now() + 1500;
  redrawCourse();
}

function updateCourse() {
  if (!waypoints || !started || journey.phase !== 'flying') return;
  $('guide-direction').parentElement.hidden = !selectedDestination;
  if (!selectedDestination) return;
  if (course.at(-1)?.entrance && waypoints.entrance(selectedDestination).ready) chartCourse();
  let point = course[0];
  if (course.length > 1 && distance(flight.position, point) < 9 && !collision.clipCamera(flight.position, course[1], 1.2).hit) {
    course.shift(); redrawCourse(); point = course[0];
  }
  // A pilot who leaves the trail can pick it up again from open air.
  if (!paused && performance.now() >= nextRouteCheck) {
    nextRouteCheck = performance.now() + 1500;
    if (!point || distance(legOrigin, flight.position) + distance(flight.position, point) > distance(legOrigin, point) + 35) {
      chartCourse(); point = course[0];
    }
  }
  $('guide-name').textContent = STATION_NAMES[selectedDestination];
  $('guide-direction').hidden = !point;
  if (!point) {
    $('guide-distance').textContent = 'Move into open sky to pick up the trail.';
    return;
  }
  const dx = point.x - flight.position.x, dz = point.z - flight.position.z;
  const bearing = Math.atan2(dx, -dz) - flight.yaw;
  $('guide-direction').style.transform = `rotate(${bearing}rad)`;
  const rise = Math.round(point.y - flight.position.y);
  const elevation = Math.abs(rise) > 4 ? ` · ${rise > 0 ? 'climb' : 'descend'} ${Math.abs(rise)}` : '';
  $('guide-distance').textContent = `${point.name} · ${Math.round(distance(flight.position, point))} away${elevation}`;
}

function flightStatus(commands) {
  if (journey.phase === 'landing') return `Landing at ${journey.destination.name}`;
  if (journey.phase === 'reading') return `Exploring ${journey.destination.name}`;
  if (journey.phase === 'takingOff') return 'Taking flight';
  if (overview) return 'Drag / arrows to orbit · scroll to zoom';
  if (flight.trick) return flight.trick.name === 'loop' ? 'Looping' : 'Rolling';
  if (flight.blocked) {
    if (challenges.current) return challenges.current.completed ? 'Passage opening…' : 'Complete the entrance or choose Skip';
    return 'Obstacle · choose another direction';
  }
  if (flight.actualSpeed < .05) return 'Hovering · waiting for your command';
  if (commands.climb) return commands.climb > 0 ? 'Ascending' : 'Descending';
  if (commands.strafe) return 'Moving sideways';
  return commands.forward < 0 ? 'Moving backward' : 'Moving forward';
}

function feedback(message) {
  $('flight-feedback').textContent = message;
  feedbackUntil = performance.now() + 4000;
}

function showDestinations(visible) {
  clearInput();
  $('destination-menu').hidden = !visible;
  $('destinations-toggle').setAttribute('aria-expanded', String(visible));
  if (!visible && started && !paused) canvas.focus({ preventScroll: true });
}

function selectDestination(destination) {
  selectedDestination = destination?.id ?? null;
  for (const button of $('destination-list').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.destination === selectedDestination));
  }
  showDestinations(false);
  if (journey.phase === 'flying') chartCourse();
  updateHUD();
}

function makeText(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

const guide = createExhibitGuide({
  onInspect(id, index) {
    exhibit = index < 0 ? waypoints.getView(id) : waypoints.getExhibits(id)[index];
    waypoints.focusExhibit(id, index);
    cameraSettled = false; wake();
  },
  onPick(clientX, clientY) {
    if (journey.phase !== 'reading') return;
    const rect = canvas.getBoundingClientRect();
    screenPoint.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2);
    pickRay.setFromCamera(screenPoint, camera);
    const index = waypoints.pickExhibit(pickRay, journey.sectionId);
    if (index >= 0) guide.inspect(index);
  },
  onNextStop: leaveResume,
  onDepart: () => leaveResume(),
  onDemonstrate(id, index, variation) {
    waypoints.setDemonstration(id, index, variation);
    wake();
  },
});

function openResume() {
  const section = resumeSections.get(journey.sectionId);
  visited.add(section.id);
  $('destination-list').querySelector(`[data-destination="${section.id}"]`).dataset.visited = 'true';
  clearInput(); app.dataset.mode = 'reading';
  audio.cue(section.id,'land');
  $('resume-panel').append(soundButton);
  guide.open();
  preparedStation = null;
  updateHUD();
}

function prepareResume(destination) {
  if (preparedStation === destination) return;
  preparedStation = destination;
  const index = DESTINATIONS.indexOf(destination);
  const remaining = [...DESTINATIONS.slice(index + 1), ...DESTINATIONS.slice(0, index)];
  guide.prepare(destination, resumeSections.get(destination.id), remaining.find(stop => !visited.has(stop.id)));
}

function applyJourneyPose() {
  if (!journey.pose) return;
  Object.assign(flight.position, journey.pose.position);
  flight.yaw = journey.pose.yaw; flight.pitch = journey.pose.pitch; flight.bank = journey.pose.bank;
  flight.speed = 0; flight.diveSpeed = 0; flight.actualSpeed = 0; flight.turnRate = 0;
  flight.trick = null; flight.trickPitch = 0; flight.trickRoll = 0;
  Object.assign(flight.commandVelocity, { forward: 0, strafe: 0, climb: 0 });
  Object.assign(flight.velocity, { x: 0, y: 0, z: 0 });
}

function land() {
  if (!started || paused || overview || journey.phase !== 'flying') return;
  const passage = openPassage();
  const nearest = waypoints.entrance(nearestDestination(flight.position).destination.id);
  if (!passage && !nearest.ready) {
    feedback(nearest.completed ? 'Passage opening…' : 'Complete the entrance or choose Skip');
    return;
  }
  const options = { resolveMotion: collision.constrainMotion };
  const accepted = passage ? requestPassage(journey, flight, passage, options)
    : requestLanding(journey, flight, nearest.id, options);
  if (!accepted) {
    feedback(journey.lastError); canvas.focus({ preventScroll: true }); return;
  }
  if (!$('flight-credits').hidden) showCredits(false);
  clearInput();
  feedback('');
  canvas.focus({ preventScroll: true });
  prepareResume(journey.destination);
  waypoints.setRoute([]);
  applyJourneyPose();
  app.dataset.mode = 'landing';
  selectDestination(journey.destination);
  wake();
}

function leaveResume(nextStop) {
  if (!requestDeparture(journey, flight, { resolveMotion: collision.constrainMotion })) {
    $('resume-message').textContent = journey.lastError; return;
  }
  returnEye.copy(camera.position); returnFocus.copy(cameraFocus);
  exhibit = null; waypoints.focusExhibit(null);
  selectDestination(nextStop);
  app.append(soundButton);
  $('resume-panel').close(); clearInput();
  app.dataset.mode = 'takingOff'; canvas.focus({ preventScroll: true }); wake();
}

function cancelApproach() {
  if (!cancelLanding(journey)) return;
  applyJourneyPose(); clearInput(); app.dataset.mode = 'flying'; chartCourse(); updateHUD();
  canvas.focus({ preventScroll: true });
}

function trick(type) {
  if (!started || paused || overview || journey.phase !== 'flying') return;
  if (!requestTrick(flight, type)) {
    feedback(flight.trickRejectedReason || 'Find some open sky before trying that maneuver.');
  }
  canvas.focus({ preventScroll: true });
}

function readInput() {
  return overview ? { brake: true } : readFlightCommands(keys, pointer);
}

function loop(now) {
  frame = 0;
  if (hidden || failed || !renderer) { previousTime = null; return; }
  const elapsed = previousTime === null ? 0 : (now - previousTime) / 1000;
  if (elapsed > 0) frameMilliseconds = THREE.MathUtils.lerp(frameMilliseconds, elapsed * 1000, .15);
  const dt = Math.min(elapsed, .2);
  previousTime = now;
  if (tour) {
    const playing = tour(dt,camera,actor,phoenix,waypoints,lantern);
    renderer.render(scene,camera);
    if (playing) frame=requestAnimationFrame(loop);
    else previousTime = null;
    return;
  }
  if (loaded) {
    if (started && !paused) {
      if (journey.phase === 'flying') stepFlight(flight, readInput(), dt);
      else if (journey.phase !== 'reading') {
        const previousPhase = journey.phase;
        updateJourney(journey, flight, dt, { resolveMotion: collision.constrainMotion });
        applyJourneyPose();
        if (journey.phase === 'reading' && previousPhase === 'landing') openResume();
        if (journey.phase === 'flying' && previousPhase !== 'flying') {
          clearInput(); chartCourse();
          app.dataset.mode = 'flying';
          if (journey.lastError) feedback(journey.lastError);
        }
      }
      updateActor();
      // Passing low over the court is still flight. Only fold the wings
      // during an actual landing, and keep the skeleton alive on the perch.
      const destination = journey.destination;
      const grounded = destination ? 1 - THREE.MathUtils.smoothstep(
        flight.position.y - destination.position.y, destination.landingHeight, 5.5) : 0;
      phoenix.update(dt, flight.speed, grounded, destination?.landingHeight, quiet);
    } else if (!started && !quiet) {
      introClock += dt; phoenix.update(dt * .75);
    }
    if (!paused && (journey.phase !== 'reading' || !cameraSettled)) updateCamera(dt);
    hudClock += dt;
    if (hudClock >= .1 && journey.phase !== 'reading') { updateHUD(); hudClock = 0; }
  }
  if (loaded && !paused) {
    challenges.update(flight.position,started && !overview && journey.phase==='flying' &&
      $('destination-menu').hidden && $('flight-credits').hidden);
    waypoints.animate(dt, flight.position, quiet, camera.position);
    const nearest = journey.destination || nearestDestination(flight.position).destination;
    lantern.position.copy(waypoints.getView(nearest.id).position);
    lantern.position.y += 2;
  }
  renderer.render(scene, camera); frames++;
  const still = quiet && (!started || (journey.phase === 'reading' && cameraSettled));
  if (!frame && !paused && loaded && !still) frame = requestAnimationFrame(loop);
}

function wake() {
  // Input and dialog events can fire inside a frame. Preserve the timebase.
  if (hidden || paused) previousTime = null;
  if (!frame && !hidden && !failed) frame = requestAnimationFrame(loop);
}

function resize() {
  if (!renderer) return;
  cameraSettled = false;
  const { width, height } = app.getBoundingClientRect();
  camera.aspect = width / Math.max(height, 1); camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, coarse.matches ? 1 : 1.25));
  renderer.setSize(width, height, false); wake();
}

function pause(value) {
  if (!started || failed || journey.phase === 'reading') return;
  audio.hold(value);
  if(value)challenges.update(flight.position,false);
  paused = value; previousTime = null; clearInput();
  $('pause-panel').hidden = !paused;
  $('flight-pause').textContent = paused ? 'Resume' : 'Pause';
  $('flight-pause').setAttribute('aria-pressed', String(paused));
  app.dataset.mode = paused ? 'paused' : journey.phase;
  updateHUD(); wake();
  if (paused) $('flight-resume').focus();
  else canvas.focus({ preventScroll: true });
}

function reset() {
  if ($('resume-panel').open) $('resume-panel').close();
  resetJourney(journey); showDestinations(false); showCredits(false);
  exhibit = null; waypoints.focusExhibit(null);
  if (overview) toggleView();
  resetFlight(flight); clearInput();
  app.dataset.mode = 'flying';
  updateActor(); phoenix.reset();
  selectDestination(arrival);
  updateCamera(0, true); updateHUD(); previousTime = null;
  if (paused) pause(false); else { wake(); canvas.focus({ preventScroll: true }); }
}

function toggleView() {
  if (journey.phase !== 'flying') return;
  overview = !overview; clearInput();
  $('view-toggle').textContent = overview ? 'Follow phoenix' : 'Island view';
  $('view-toggle').setAttribute('aria-pressed', String(overview));
  canvas.dataset.camera = overview ? 'overview' : 'follow';
  updateHUD();
  updateCamera(0, true); renderer.render(scene, camera);
  if (!paused) canvas.focus({ preventScroll: true });
}

function fail(error) {
  console.error('Phoenix flight could not start.', error);
  failed = true; cancelAnimationFrame(frame); clearInput();
  if ($('resume-panel').open) $('resume-panel').close();
  $('pause-panel').hidden = true;
  $('destination-menu').hidden = true;
  $('flight-credits').hidden = true;
  app.dataset.status = 'error'; $('flight-intro').hidden = true;
  $('flight-error').hidden = false;
  $('error-detail').textContent = error?.message?.includes('WebGL') ? 'This browser could not start 3D graphics. The complete résumé is still available.' : 'A world asset could not load. Please reload, or open the quick résumé.';
}

async function initialize() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.09;
  camera.position.copy(cameraPosition); camera.lookAt(cameraFocus);
  new ResizeObserver(resize).observe(app);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail(new Error('WebGL context lost')); });
  const loader = new GLTFLoader();
  const [islandAsset, birdAsset, resume] = await Promise.all([
    loader.loadAsync(new URL('./media/phoenix-island/island.glb', import.meta.url).href, e => updateLoading('island', e)),
    loader.loadAsync(new URL('./media/phoenix-island/phoenix.glb', import.meta.url).href, e => updateLoading('phoenix', e)),
    fetch(new URL('./phoenix-resume.json', import.meta.url), {cache: 'no-cache'}).then(response => {
      if (!response.ok) throw new Error('The resume content could not load.');
      return response.json();
    }),
  ]);
  const { root: islandRoot, solid } = prepareIsland(islandAsset, DESTINATIONS);
  waypoints = createWaypoints(DESTINATIONS,audio);
  challenges=createChallengeControls(waypoints,canvas,camera);
  scene.add(islandRoot,islandSky(islandRoot,waypoints.clock),waypoints.group);
  collision = createCollisionWorld([...solid, ...waypoints.colliders]);
  resumeSections = new Map(resume.sections.map(section => [section.id, section]));
  for (const destination of DESTINATIONS) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.destination = destination.id;
    button.setAttribute('aria-pressed', String(destination.id === selectedDestination));
    if (!resumeSections.has(destination.id)) throw new Error('Missing island résumé section: ' + destination.id);
    button.append(makeText('span', STATION_NAMES[destination.id]), makeText('small', `${destination.name} · ${destination.landmark}`));
    button.addEventListener('click', () => selectDestination(destination));
    item.append(button); $('destination-list').append(item);
  }
  // Lay out the first landmark offscreen before flight, including its fonts.
  prepareResume(arrival);
  flight.config.resolveMotion = collision.constrainMotion;
  resetFlight(flight);
  phoenix = createPhoenixVisual(birdAsset); actor.add(phoenix.group);
  updateActor(); phoenix.reset();
  // Prime the perched skeleton, mantle, ripple and shadow while loading.
  // Use the real canvas format so WebGL can reuse the compiled programs.
  waypoints.focusExhibit(arrival.id);
  waypoints.animate(0,flight.position);
  phoenix.update(0,0,1);
  waypoints.warmInteriors(true);
  await renderer.compileAsync(scene, camera);
  renderer.setViewport(0,0,4,4);
  renderer.render(scene,camera);
  renderer.setViewport(0,0,canvas.clientWidth,canvas.clientHeight);
  waypoints.warmInteriors(false);
  phoenix.reset();
  waypoints.focusExhibit(null);
  const preview=params.get('tour');
  if (preview!==null) {
    const {createTour}=await import('./phoenix-tour.mjs');
    soundButton.hidden=false;
    tour=createTour(preview,reduced.matches,wake,audio);
  }
  loaded = true; app.dataset.status = 'ready'; app.dataset.mode = tour ? 'tour' : 'intro';
  canvas.dataset.animation = phoenix.clip.name; canvas.dataset.camera = 'overview';
  $('flight-start').disabled = $('flight-quiet').disabled = false;
  $('start-label').textContent = reduced.matches ? 'Take flight · Animated' : 'Take flight';
  $('load-status').textContent = coarse.matches ? 'The stick moves and turns. ↑ / ↓ move straight up and down. Release to hover.' : 'W/S forward/back · A/D sideways · ←/→ turn · Space/C up/down. Release to hover.';
  $('asset-progress').querySelector('i').style.width = '100%'; $('asset-progress').setAttribute('aria-valuenow', '100');
  resize(); updateHUD(); wake();
}

function startFlight(reduceMotion) {
  if (!loaded) return;
  quiet = reduceMotion;
  app.dataset.quiet = String(quiet);
  soundButton.hidden=false;
  audio.enable(true);
  started = true; paused = false; overview = false; app.dataset.mode = 'flying';
  $('flight-intro').hidden = true; $('flight-hud').hidden = false;
  $('flight-pause').hidden = false; $('view-toggle').hidden = false;
  $('destinations-toggle').hidden = false;
  $('touch-controls').hidden = !coarse.matches;
  canvas.dataset.camera = 'follow'; clearInput(); previousTime = null; chartCourse(); updateCamera(0, true); updateHUD();
  canvas.focus({ preventScroll: true }); wake();
}
$('flight-start').addEventListener('click', () => startFlight(false));
$('flight-quiet').addEventListener('click', () => startFlight(true));
$('flight-pause').addEventListener('click', () => pause(!paused));
$('flight-resume').addEventListener('click', () => pause(false));
$('flight-reset').addEventListener('click', reset);
$('view-toggle').addEventListener('click', toggleView);
$('destinations-toggle').addEventListener('click', () => showDestinations($('destination-menu').hidden));
$('destinations-close').addEventListener('click', () => showDestinations(false));
$('flight-land').addEventListener('click', land);
$('flight-cancel-landing').addEventListener('click', cancelApproach);
$('resume-depart').addEventListener('click', () => leaveResume());
$('resume-panel').addEventListener('cancel', event => {
  event.preventDefault();
  if (guide.index >= 0) guide.showLandmark();
  else leaveResume();
});
for (const [id, type] of [['touch-roll-left','rollLeft'], ['touch-roll-right','rollRight'], ['touch-loop','loop']]) $(id).addEventListener('click', () => trick(type));
function showCredits(visible) {
  clearInput();
  $('flight-credits').hidden = !visible;
  $('credits-toggle').setAttribute('aria-expanded', String(visible));
  if (!visible && started && !paused) canvas.focus({ preventScroll: true });
}
$('credits-toggle').addEventListener('click', () => showCredits($('flight-credits').hidden));
$('credits-close').addEventListener('click', () => showCredits(false));

window.addEventListener('keydown', event => {
  if (!started || event.ctrlKey || event.metaKey || event.altKey) return;
  if ($('resume-panel').open) return;
  if (event.code === 'Escape' && !$('destination-menu').hidden) {
    showDestinations(false); event.preventDefault(); return;
  }
  if (event.code === 'Escape' && !$('flight-credits').hidden) {
    showCredits(false); event.preventDefault(); return;
  }
  if (!paused && journey.phase === 'landing' && ['KeyX','Escape'].includes(event.code)) {
    event.preventDefault(); cancelApproach(); return;
  }
  if (event.code === 'Escape' || event.code === 'KeyP') { if (!event.repeat) pause(!paused); event.preventDefault(); return; }
  if (event.target instanceof Element && event.target.closest('button,a,aside')) return;
  if (!$('destination-menu').hidden || !$('flight-credits').hidden) return;
  if (overview && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code)) {
    event.preventDefault();
    islandView.angle += event.code === 'ArrowRight' ? .14 : event.code === 'ArrowLeft' ? -.14 : 0;
    islandView.elevation = THREE.MathUtils.clamp(islandView.elevation + (event.code === 'ArrowUp' ? .08 : event.code === 'ArrowDown' ? -.08 : 0), .12, 1.45);
    if (paused) { updateCamera(0, true); renderer.render(scene, camera); }
    return;
  }
  if (paused) return;
  if (journey.phase !== 'flying') return;
  if (event.code === 'KeyG' && !event.repeat){challenges.activate();return;}
  if (event.code === 'Enter' && !event.repeat) { event.preventDefault(); land(); return; }
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyC','KeyX','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(event.code)) {
    keys.add(event.code); event.preventDefault();
  }
  if (event.code === 'KeyR' && !event.repeat) reset();
  if (event.code === 'KeyF' && !event.repeat) toggleView();
  const maneuver = { KeyQ: 'rollLeft', KeyE: 'rollRight', KeyL: 'loop' }[event.code];
  if (maneuver) { event.preventDefault(); if (!event.repeat) trick(maneuver); }
});
window.addEventListener('keyup', event => {
  keys.delete(event.code);
  if(event.code==='KeyG')challenges?.release();
});
window.addEventListener('blur', () => { clearInput(); if (started && !paused) pause(true); });
document.addEventListener('visibilitychange', () => {
  hidden = document.hidden; clearInput();
  audio.sync();
  if (hidden && started && !paused) pause(true);
  wake();
});

function bindSteering(element, isStick = false) {
  element.addEventListener('pointerdown', event => {
    if (!started || journey.phase !== 'flying' || paused && !overview || event.button > 0 || steeringPointerId !== null) return;
    steeringPointerId = event.pointerId;
    pointer.active = true; pointerOrigin = { x: event.clientX, y: event.clientY, angle: islandView.angle, elevation: islandView.elevation };
    element.setPointerCapture(event.pointerId);
    if (!isStick) canvas.focus({ preventScroll: true });
  });
  element.addEventListener('pointermove', event => {
    if (!pointer.active || !pointerOrigin || event.pointerId !== steeringPointerId) return;
    if (overview) {
      islandView.angle = pointerOrigin.angle - (event.clientX - pointerOrigin.x) * .006;
      islandView.elevation = THREE.MathUtils.clamp(pointerOrigin.elevation + (event.clientY - pointerOrigin.y) * .004, .12, 1.45);
      if (paused) { updateCamera(0, true); renderer.render(scene, camera); }
      return;
    }
    const max = isStick ? 35 : Math.min(innerWidth, innerHeight) * .18;
    const x = THREE.MathUtils.clamp((event.clientX - pointerOrigin.x) / max, -1, 1);
    const y = THREE.MathUtils.clamp((event.clientY - pointerOrigin.y) / max, -1, 1);
    pointer.turn = x;
    if (isStick) pointer.forward = -y;
    else pointer.climb = -y;
    if (isStick) element.querySelector('span').style.transform = `translate(${x * 29}px,${y * 29}px)`;
  });
  const release = event => {
    if (event.pointerId !== steeringPointerId) return;
    steeringPointerId = null; pointer.active = false; pointerOrigin = null; pointer.turn = 0; pointer.climb = 0; pointer.forward = 0;
    if (isStick) element.querySelector('span').style.transform = '';
  };
  element.addEventListener('pointerup', release); element.addEventListener('pointercancel', release);
  element.addEventListener('lostpointercapture', release);
}
bindSteering(canvas); bindSteering($('flight-stick'), true);
canvas.addEventListener('wheel', event => {
  if (!started || !overview) return;
  event.preventDefault();
  islandView.distance = THREE.MathUtils.clamp(islandView.distance * Math.exp(event.deltaY * .001), 140, 650);
  if (paused) { updateCamera(0, true); renderer.render(scene, camera); }
}, { passive: false });
function updateTouchActions() {
  const actions = [...heldTouch.values()];
  pointer.vertical = (actions.includes('climb') ? 1 : 0) - (actions.includes('descend') ? 1 : 0);
  pointer.boost = actions.includes('boost');
}
function holdButton(id, action) {
  const button = $(id);
  button.addEventListener('pointerdown', e => {
    if (!started || paused || overview || journey.phase !== 'flying') return;
    e.preventDefault(); button.setPointerCapture(e.pointerId);
    heldTouch.set(e.pointerId, action); updateTouchActions();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, e => {
    heldTouch.delete(e.pointerId); updateTouchActions();
  });
}
holdButton('touch-climb', 'climb'); holdButton('touch-descend', 'descend'); holdButton('touch-boost', 'boost');

initialize().catch(fail);
