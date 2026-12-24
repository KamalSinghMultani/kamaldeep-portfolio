// Commands are independent: yaw changes facing, while climb always means world Y.
// Reject small pointer jitter, then give the centre more precision for
// lining up an entrance. The outer edge still commands full travel.
function analog(value = 0) {
  const t = Math.max(0, (Math.min(1, Math.abs(value)) - .055) / .945);
  return Math.sign(value) * t * (.6 + .4 * t);
}

export function readFlightCommands(keys, pointer = {}) {
  const held = (...codes) => codes.some(code => keys.has(code));
  const axis = (positive, negative) => Number(positive) - Number(negative);
  const unit = n => Math.max(-1, Math.min(1, n));
  return {
    forward: unit(axis(held('KeyW'), held('KeyS')) + analog(pointer.forward)),
    strafe: unit(axis(held('KeyD'), held('KeyA')) + (pointer.strafe || 0)),
    turn: unit(axis(held('ArrowRight'), held('ArrowLeft')) + analog(pointer.turn)),
    climb: unit(axis(held('Space', 'ArrowUp'), held('KeyC', 'ArrowDown')) + analog(pointer.climb) + (pointer.vertical || 0)),
    boost: Boolean(pointer.boost || held('ShiftLeft', 'ShiftRight')),
    brake: held('KeyX'),
  };
}
