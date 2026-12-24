import { DESTINATIONS } from './phoenix-journey.mjs';

const pass = (name, x, y, z) => ({ name, x, y, z });
const approach = destination => ({
  ...destination.position, y: destination.position.y + destination.approachHeight,
  id: destination.id, name: destination.landmark,
});

export function onApproach(stop, offset, height=stop.approachHeight) {
  const {position, targetYaw}=stop;
  return {
    x:position.x-offset*Math.sin(targetYaw),
    y:position.y+height,
    z:position.z+offset*Math.cos(targetYaw),
  };
}

// Each stop branches off the trail at the mouth of its approach. Reuse
// that exact junction in both directions so passing flights skip the spur.
function visit(index, name, offset) {
  const stop=DESTINATIONS[index];
  const junction={name,...onApproach(stop,offset)};
  return [junction,approach(stop),junction];
}

export const ISLAND_TRAIL = Object.freeze([
  ...visit(0,'Waterfall passage',50),
  pass('Western headland',-150,30,36), pass('Southern inlet',-98,26,152),
  pass('Outer harbour',-21,16,181), ...visit(1,'Lantern channel',58),
  pass('Southern cove',54,36,146), pass('Eastern rise',84,55,91),
  ...visit(2,'Forge entrance',DESTINATIONS[2].approachStart), pass('Hillside ascent',85,93,57),
  pass('Hut overlook',-20,110,33), pass('Library descent',-72,111,53),
  ...visit(3,'Reading gallery',50), pass('Spire saddle',-121,128,16),
  pass('Cloud bank',-106,134,-99), ...visit(4,'Windward pass',53),
  pass('Northern ridge',8,118,-119), pass('Lighthouse approach',49,49,-137),
  ...visit(5,'Basalt causeway',60), pass('Outer reef',128,36,-160),
  pass('Northern shore',-55,43,-156), pass('Western inlet',-187,37,-104), pass('Quay bend',-164,24,-36),
].map(Object.freeze));

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

function walkTrail(start, end, direction) {
  const points = [ISLAND_TRAIL[start]];
  let length = 0;
  while (start !== end) {
    start = (start + direction + ISLAND_TRAIL.length) % ISLAND_TRAIL.length;
    if (points.at(-2) === ISLAND_TRAIL[start]) {
      const detour=points.pop();
      length-=distance(points.at(-1),detour);
      continue;
    }
    length += distance(points.at(-1), ISLAND_TRAIL[start]);
    points.push(ISLAND_TRAIL[start]);
  }
  return { points, length };
}

export function plotRoute(position, destinationId, clip, entranceOffset = 0) {
  const end = ISLAND_TRAIL.findIndex(point => point.id === destinationId);
  if (end < 0) return [];
  const stop=DESTINATIONS.find(s=>s.id===destinationId);
  // Route to open air in front of a locked gate. Keep the island trail
  // unchanged so other routes can still pass its junction in either direction.
  const target = entranceOffset ? { ...onApproach(stop, entranceOffset), entrance: true,
    name: stop.name + ' entrance' } : ISLAND_TRAIL[end];
  const dx=position.x-stop.position.x, dz=position.z-stop.position.z;
  const along=dz*Math.cos(stop.targetYaw)-dx*Math.sin(stop.targetYaw);
  const across=dx*Math.cos(stop.targetYaw)+dz*Math.sin(stop.targetYaw);
  if (along>=0 && along<=(stop.approachStart ?? 60) && Math.abs(across)<7 && !clip(position,target,1.2).hit) {
    return [target];
  }
  const joins = ISLAND_TRAIL.map((point, index) => ({ point, index, distance: distance(position, point) }));
  joins.sort((a, b) => a.distance - b.distance);
  // A visitor can leave the route anywhere. Rejoin at an accessible landmark.
  const join = joins.find(({ point }) => !clip(position, point, 1.2).hit);
  if (!join) return [];
  const outward = walkTrail(join.index, end, 1);
  const inward = walkTrail(join.index, end, -1);
  const points = outward.length <= inward.length ? outward.points : inward.points;
  points[points.length - 1] = target;
  if (points.length > 1 && join.distance < 8 && !clip(position, points[1], 1.2).hit) points.shift();
  return points;
}
