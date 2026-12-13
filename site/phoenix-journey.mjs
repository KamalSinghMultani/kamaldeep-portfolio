/** Resume destinations and explicit landing/departure transitions, in world units. */
export const DESTINATIONS = Object.freeze([
  { id: 'about', name: 'About', landmark: 'Western beach', position: { x: -103, y: 6, z: -92 }, targetYaw: .65 },
  { id: 'experience', name: 'Experience', landmark: 'Southern terrace', position: { x: -48, y: 23, z: 72 }, targetYaw: Math.PI },
  { id: 'projects', name: 'Projects', landmark: 'Eastern hillside', position: { x: 25, y: 46, z: 13 }, targetYaw: -.7 },
  { id: 'education', name: 'Education', landmark: 'High hillside huts', position: { x: -60, y: 94, z: -10 }, targetYaw: .8 },
  { id: 'skills', name: 'Skills', landmark: 'Rocky spire', position: { x: -44, y: 116, z: -45 }, targetYaw: Math.PI },
  { id: 'contact', name: 'Contact', landmark: 'Lighthouse ledge', position: { x: 96, y: 35, z: -74 }, targetYaw: 2.24 },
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
const ease = value => value * value * (3 - 2 * value);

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
  const t = ease(progress), inverse = 1 - t;
  const [a, b, c, d] = transition.points;
  const weights = [inverse ** 3, 3 * inverse * inverse * t, 3 * inverse * t * t, t ** 3];
  const position = { x: 0, y: 0, z: 0 };
  for (const [index, point] of [a, b, c, d].entries()) {
    position.x += point.x * weights[index];
    position.y += point.y * weights[index];
    position.z += point.z * weights[index];
  }
  return {
    position,
    yaw: transition.startYaw + angleDifference(transition.endYaw - transition.startYaw) * t,
    pitch: transition.startPitch * (1 - t),
    bank: transition.startBank * (1 - t),
  };
}

function pathIsClear(journey, transition, resolveMotion) {
  if (!resolveMotion) return true;
  let previous = transition.points[0];
  for (let index = 1; index <= 48; index++) {
    const next = curvePoint(transition, index / 48).position;
    const result = resolveMotion(previous, next, journey.options.bodyRadius);
    if (!finitePosition(result?.position) || result.hit || result.startedPenetrating || distance(result.position, next) > .001) return false;
    previous = next;
  }
  return true;
}

function beginTransition(journey, pilot, destination, phase, points, duration, resolveMotion) {
  const transition = {
    points,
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
  const points = [start, { ...start, y: overhead }, { ...target, y: overhead }, target];
  return beginTransition(journey, pilot, destination, 'landing', points, journey.options.landingDuration, resolveMotion);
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
