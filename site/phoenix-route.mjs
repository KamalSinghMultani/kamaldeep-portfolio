import { DESTINATIONS } from './phoenix-journey.mjs';

const pass = (name, x, y, z) => ({ name, x, y, z });
const approach = destination => ({
  ...destination.position, y: destination.position.y + destination.approachHeight,
  id: destination.id, name: destination.landmark,
});

// Each bend was surveyed against the normalized island. The two coastal
// flights follow the shore; the hillside traverse climbs before crossing rock.
export const ISLAND_TRAIL = Object.freeze([
  approach(DESTINATIONS[0]), pass('Western headland', -137, 24, -48), pass('Terrace inlet', -118, 32, 39),
  approach(DESTINATIONS[1]), pass('Southern cove', 5, 48, 75),
  approach(DESTINATIONS[2]), pass('Hillside ascent', 9, 85, -9), pass('Hut overlook', -20, 110, 2),
  approach(DESTINATIONS[3]), pass('Spire saddle', -66, 121, -30),
  approach(DESTINATIONS[4]), pass('Northern ridge', -14, 120, -80), pass('Lighthouse approach', 48, 77, -98),
  approach(DESTINATIONS[5]), pass('Outer reef', 63, 50, -117), pass('Northern shore', -32, 43, -127),
  pass('Western inlet', -112, 34, -121),
].map(Object.freeze));

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

function walkTrail(start, end, direction) {
  const points = [ISLAND_TRAIL[start]];
  let length = 0;
  while (start !== end) {
    start = (start + direction + ISLAND_TRAIL.length) % ISLAND_TRAIL.length;
    length += distance(points.at(-1), ISLAND_TRAIL[start]);
    points.push(ISLAND_TRAIL[start]);
  }
  return { points, length };
}

export function plotRoute(position, destinationId, clip) {
  const end = ISLAND_TRAIL.findIndex(point => point.id === destinationId);
  if (end < 0) return [];
  const joins = ISLAND_TRAIL.map((point, index) => ({ point, index, distance: distance(position, point) }));
  joins.sort((a, b) => a.distance - b.distance);
  // A visitor can leave the route anywhere. Rejoin at an accessible landmark.
  const join = joins.find(({ point }) => !clip(position, point, 1.2).hit);
  if (!join) return [];
  const outward = walkTrail(join.index, end, 1);
  const inward = walkTrail(join.index, end, -1);
  const points = outward.length <= inward.length ? outward.points : inward.points;
  if (points.length > 1 && join.distance < 8 && !clip(position, points[1], 1.2).hit) points.shift();
  return points;
}
