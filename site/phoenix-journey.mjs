/** Resume destinations and explicit landing/departure transitions, in world units. */
export const DESTINATIONS = Object.freeze([
  { id: 'about', approachStart: 54, name: 'About', landmark: 'Western beach', position: { x: -103, y: 6, z: -92 }, targetYaw: .65 },
  { id: 'experience', approachStart: 62, name: 'Experience', landmark: 'Southern harbour', position: { x: -25, y: 4, z: 112 }, targetYaw: -.47 },
  { id: 'projects', name: 'Projects', approachStart: 68, landmark: 'Eastern hillside', position: { x: 25, y: 46, z: 13 }, targetYaw: -.7 },
  { id: 'education', approachStart: 52, name: 'Education', landmark: 'High hillside huts', position: { x: -60, y: 94, z: -10 }, targetYaw: .8 },
  { id: 'skills', approachStart: 56, name: 'Skills', landmark: 'Rocky spire', position: { x: -44, y: 116, z: -45 }, targetYaw: Math.PI },
  { id: 'contact', approachStart: 60, name: 'Contact', landmark: 'Lighthouse reef', position: { x: 109, y: 6, z: -96 }, targetYaw: 2.5 },
].map(destination => Object.freeze({
  ...destination,
  position: Object.freeze(destination.position),
  radius: 6,
  approachHeight: 8,
  landingHeight: 1.8,
})));

const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const finitePosition = position => position && [position.x, position.y, position.z].every(Number.isFinite);
const angleDifference = value => ((value + Math.PI) % TAU + TAU) % TAU - Math.PI;

export function createJourney(options = {}) {
  const journey = {
    destinations: options.destinations || DESTINATIONS,
    options: {
      bodyRadius: options.bodyRadius ?? 1.2,
      landingDuration: options.landingDuration ?? 1.8,
      departureDuration: options.departureDuration ?? 1.3,
      maximumDelta: options.maximumDelta ?? .25,
      maximumLandingSpeed: options.maximumLandingSpeed ?? 10,
    },
    transitionId: 0,
  };
  return resetJourney(journey);
}

export function resetJourney(journey) {
  journey.phase = 'flying';
  journey.pose = null;
  journey.destination = null;
  journey.progress = 0;
  journey.sectionId = null;
  journey.lastError = '';
  journey.transition = null;
  journey.transitionId++;
  return journey;
}

export function nearestDestination(position, destinations = DESTINATIONS) {
  if (!finitePosition(position)) return null;
  let nearest = null;
  for (const destination of destinations) {
    const body = { ...destination.position, y: destination.position.y + destination.landingHeight };
    const result = {
      destination,
      distance: distance(position, body),
      horizontalDistance: Math.hypot(position.x - body.x, position.z - body.z),
      verticalDistance: position.y - body.y,
    };
    if (!nearest || result.distance < nearest.distance) nearest = result;
  }
  return nearest;
}

export function landingAvailability(journey, pilot, destinationId) {
  const destinations = destinationId ? journey.destinations.filter(destination => destination.id === destinationId) : journey.destinations;
  const nearest = nearestDestination(pilot.position, destinations);
  if (!nearest) return { canLand: false, reason: 'Choose a destination on the island.' };
  let reason = '';
  if (journey.phase !== 'flying') reason = 'Finish the current landing or departure first.';
  else if (pilot.trick || Math.abs(pilot.trickPitch || 0) > .05 || Math.abs(pilot.trickRoll || 0) > .05) reason = 'Let the current maneuver finish before landing.';
  else if (nearest.horizontalDistance > nearest.destination.radius + 3) reason = 'Move above the landing circle.';
  else if (nearest.verticalDistance < -.25) reason = 'Approach the landing circle from above.';
  else if (nearest.verticalDistance > nearest.destination.approachHeight + 10) reason = 'Descend closer to the landing circle.';
  else if ((pilot.actualSpeed ?? Math.hypot(pilot.velocity?.x || 0, pilot.velocity?.y || 0, pilot.velocity?.z || 0)) > journey.options.maximumLandingSpeed) reason = 'Slow down before landing.';
  return { ...nearest, canLand: reason === '', reason };
}

function curvePoint(transition, progress) {
  // The cubic already eases in. Double easing left the bird hanging in place.
  const t = progress + .38 * progress * progress * (1 - progress), inverse = 1 - t;
  const [a, b, c, d] = transition.points;
  const weights = [inverse ** 3, 3 * inverse * inverse * t, 3 * inverse * t * t, t ** 3];
  const position = { x: 0, y: 0, z: 0 };
  for (const [index, point] of [a, b, c, d].entries()) {
    position.x += point.x * weights[index];
    position.y += point.y * weights[index];
    position.z += point.z * weights[index];
  }
  const heading = transition.passage ? 1 - Math.max(0, 1 - 3*t) ** 2 : t;
  return {
    position,
    yaw: transition.startYaw + angleDifference(transition.endYaw - transition.startYaw) * heading,
    pitch: transition.startPitch * (1 - t),
    bank: transition.startBank * (1 - t),
  };
}

function pathIsClear(journey, transition, resolveMotion) {
  if (!resolveMotion) return true;
  const mid = (a,b) => ({ x:(a.x+b.x)/2, y:(a.y+b.y)/2, z:(a.z+b.z)/2 });
  // A cubic lies inside its control hull. Enclose each arc in an inflated
  // swept sphere, subdividing near obstacles instead of sampling 48 times.
  function sweep(a,b,c,d,depth) {
    const length = distance(a,d);
    function deviation(p) {
      const u = length ? clamp(((p.x-a.x)*(d.x-a.x)+(p.y-a.y)*(d.y-a.y)+(p.z-a.z)*(d.z-a.z))/(length*length),0,1) : 0;
      return Math.hypot(p.x-a.x-u*(d.x-a.x),p.y-a.y-u*(d.y-a.y),p.z-a.z-u*(d.z-a.z));
    }
    const margin = Math.max(deviation(b),deviation(c));
    if (margin < .65 || depth === 6) {
      const hit = resolveMotion(a,d,journey.options.bodyRadius + margin);
      if (!finitePosition(hit?.position)) return false;
      if (!hit.hit && !hit.startedPenetrating && distance(hit.position,d) <= .001) return true;
      if (depth === 6 || margin < .00001) return false;
    }
    const ab = mid(a,b), bc = mid(b,c), cd = mid(c,d);
    const left = mid(ab,bc), right = mid(bc,cd), center = mid(left,right);
    return sweep(a,ab,left,center,depth+1) && sweep(center,right,cd,d,depth+1);
  }
  return sweep(...transition.points,0);
}

function beginTransition(journey, pilot, destination, phase, points, duration, resolveMotion, passage = false) {
  const transition = {
    points, passage,
    duration: Math.max(.1, duration),
    elapsed: 0,
    startYaw: Number.isFinite(pilot.yaw) ? pilot.yaw : 0,
    endYaw: destination.targetYaw,
    startPitch: Number.isFinite(pilot.pitch) ? pilot.pitch : 0,
    startBank: Number.isFinite(pilot.bank) ? pilot.bank : 0,
  };
  if (!pathIsClear(journey, transition, resolveMotion)) {
    journey.lastError = 'The approach is obstructed. Choose a clear position above the circle.';
    return false;
  }
  journey.phase = phase;
  journey.destination = destination;
  journey.transition = transition;
  journey.progress = 0;
  journey.pose = curvePoint(transition, 0);
  journey.lastError = '';
  journey.sectionId = null;
  journey.transitionId++;
  return true;
}

export function requestLanding(journey, pilot, destinationId, { resolveMotion } = {}) {
  const availability = landingAvailability(journey, pilot, destinationId);
  if (!availability.canLand) {
    journey.lastError = availability.reason;
    return false;
  }
  const destination = availability.destination;
  const start = { ...pilot.position };
  const target = { ...destination.position, y: destination.position.y + destination.landingHeight };
  const overhead = Math.max(start.y, destination.position.y + destination.approachHeight);
  const entering = overhead === start.y;
  const points = [start, {
    x: start.x + (target.x-start.x)*.25, z: start.z + (target.z-start.z)*.25,
    y: entering ? start.y - (start.y-target.y)*.23 : overhead,
  }, { ...target, y: entering ? start.y - (start.y-target.y)*.57 : overhead }, target];
  return beginTransition(journey, pilot, destination, 'landing', points, journey.options.landingDuration, resolveMotion);
}

// An explicit alternative to free steering. Arc toward the centre before
// reaching the door so finishing on a side target cannot aim at a pier.
export function requestPassage(journey, pilot, gate, { resolveMotion } = {}) {
  const z = gate.passage(pilot.position);
  if (!z || journey.phase !== 'flying' || pilot.trick || !resolveMotion) return false;
  const stop = gate.stop;
  const at = (along, height) => ({
    x: stop.position.x - Math.sin(stop.targetYaw)*along,
    y: stop.position.y + height,
    z: stop.position.z + Math.cos(stop.targetYaw)*along,
  });
  const start = { ...pilot.position };
  const centre = at(z, stop.approachHeight);
  const offset = distance(start, centre);
  const duration = 1.65 + (z + offset*.65)/15;
  // Try the shortest turn first. A wider turn backs away from the lip
  // before crossing it. Each entire curve goes through the terrain sweep.
  for (const lead of [Math.min(.79*z + .95*offset, z+5), z+12, z*.54]) {
    const points = [start, at(lead, stop.approachHeight), at(Math.min(11,z*.3),7), at(0,stop.landingHeight)];
    if (beginTransition(journey,pilot,stop,'landing',points,duration,resolveMotion,true)) return true;
  }
  journey.lastError = 'Move toward the middle of the entrance and try again.';
  return false;
}

export function requestDeparture(journey, pilot, { resolveMotion } = {}) {
  if (journey.phase !== 'reading' || !journey.destination) return false;
  const start = { ...pilot.position };
  const target = { ...start, y: journey.destination.position.y + journey.destination.approachHeight };
  const points = [start, { ...start }, { ...target }, target];
  return beginTransition(journey, pilot, journey.destination, 'takingOff', points, journey.options.departureDuration, resolveMotion);
}

export function cancelLanding(journey) {
  if (journey.phase !== 'landing') return false;
  journey.phase = 'flying';
  journey.transition = null;
  journey.destination = null;
  journey.sectionId = null;
  journey.progress = 0;
  journey.lastError = '';
  return true;
}

export function updateJourney(journey, pilot, deltaSeconds, { resolveMotion, paused = false } = {}) {
  if (paused || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0 || !journey.transition) return journey;
  const transition = journey.transition;
  const elapsed = Math.min(transition.duration, transition.elapsed + Math.min(deltaSeconds, journey.options.maximumDelta));
  const progress = elapsed / transition.duration;
  const pose = curvePoint(transition, progress);
  if (resolveMotion) {
    const currentPosition = finitePosition(pilot?.position) ? pilot.position : journey.pose.position;
    const result = resolveMotion(currentPosition, pose.position, journey.options.bodyRadius);
    if (!finitePosition(result?.position) || result.hit || result.startedPenetrating || distance(result.position, pose.position) > .001) {
      journey.phase = 'flying';
      journey.transition = null;
      journey.sectionId = null;
      journey.destination = null;
      journey.lastError = 'The flight transition was blocked. You have control again.';
      return journey;
    }
  }
  transition.elapsed = elapsed;
  journey.progress = progress;
  journey.pose = pose;
  if (elapsed >= transition.duration) {
    journey.transition = null;
    if (journey.phase === 'landing') {
      journey.phase = 'reading';
      journey.sectionId = journey.destination.id;
    }
    else {
      journey.phase = 'flying';
      journey.destination = null;
      journey.sectionId = null;
    }
  }
  return journey;
}
