// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward from a
// fresh world for a fixed number of steps, steered by a simple autopilot (chase the ball, kick at
// the goal when close, aiming so the shot passes a crater rim), so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { FIELD, PITCH, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;

/**
 * Steer the captain: chase the ball when loose, carry it toward the goal when held,
 * and kick once close enough that the shot will pass a crater rim on its way in.
 * The shot is taken from the far side of the crater guarding the Rival goal, so the
 * ball must bend round its rim to reach the net.
 */
function guardCrater(state) {
  let best = null;
  let bestD = Infinity;
  for (const c of state.craters) {
    const d = Math.abs(c.x - PITCH.right);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

function autopilot(state) {
  const captain = state.players[0];
  const b = state.ball;
  if (b.carrier === captain) {
    const g = guardCrater(state);
    // The shooting lane sits one crater radius off the guard crater's centre, on the
    // mouth's side: from there the shot grazes the rim on its way to the corner.
    const laneX = g ? g.x - 240 : PITCH.right - 440;
    const laneY = g ? g.y + (360 >= g.y ? g.r : -g.r) : 360;
    const cornerY = g ? (g.y < 360 ? 408 : 312) : 360;
    const dx = laneX - captain.x;
    const dy = laneY - captain.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < 50) {
      // In the lane: kick while moving toward the mouth corner on the crater's side.
      const kx = PITCH.right - captain.x;
      const ky = cornerY - captain.y;
      const kd = Math.sqrt(kx * kx + ky * ky) || 1;
      return { move: { x: kx / kd, y: ky / kd }, kick: true };
    }
    return { move: { x: dx / d, y: dy / d }, kick: false };
  }
  if (b.carrier) {
    // Chase the carrier to win it back.
    const dx = b.carrier.x - captain.x;
    const dy = b.carrier.y - captain.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    return { move: { x: dx / d, y: dy / d }, kick: false };
  }
  const dx = b.x - captain.x;
  const dy = b.y - captain.y;
  const d = Math.sqrt(dx * dx + dy * dy) || 1;
  return { move: { x: dx / d, y: dy / d }, kick: false };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let index = 0; index < limit / STEP; index += 1) {
    const auto = autopilot(world.state);
    if (world.step(STEP, auto.move, auto.kick, false) & EVENT_OVER) break;
  }
  const over = world.state.phase === 'over';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
