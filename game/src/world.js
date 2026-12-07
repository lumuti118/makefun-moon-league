// The game's rules and state, with no drawing and no browser in it: the pitch, the players,
// the ball, the craters, the clock and the one rule — a goal only counts when the ball
// curves around a crater rim (the slingshot). step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.
import { BALL, CRATER, FIELD, GOAL, MATCH_SECONDS, PITCH, PLAYER, TEAM_SIZE } from './config.js';

export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_OVER = 4;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const players = [];
  for (let i = 0; i < TEAM_SIZE * 2; i += 1) {
    players.push({ x: 0, y: 0, vx: 0, vy: 0, team: i < TEAM_SIZE ? 0 : 1, role: 'mate', controlled: false, diveY: null });
  }
  players[0].role = 'captain';
  players[0].controlled = true;
  players[1].role = 'keeper';
  players[3].role = 'striker';
  players[4].role = 'keeper';

  const craters = [];
  for (let i = 0; i < CRATER.count; i += 1) {
    craters.push({ x: 0, y: 0, r: 0 });
  }

  const ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, bent: false, carrier: null, carrierTime: 0 };
  const state = {
    players, ball, craters,
    score: 0, conceded: 0, clock: MATCH_SECONDS,
    phase: 'play', goalTimer: 0, shieldFlash: 0, kickoffTeam: null,
    earthPhase: 0, elapsed: 0, kicks: 0, shots: 0,
  };

  function placeCraters() {
    // One crater guards each goal mouth, one sits at midfield: every shot at goal
    // has to pass a rim. Positions are seeded, so a match reshuffles them.
    const spots = [
      { x: PITCH.left + 210 + random() * 60, y: 300 + random() * 120 },
      { x: (PITCH.left + PITCH.right) / 2 + (random() - 0.5) * 160, y: 260 + random() * 200 },
      { x: PITCH.right - 210 - random() * 60, y: 300 + random() * 120 },
    ];
    for (let i = 0; i < CRATER.count; i += 1) {
      craters[i].x = spots[i].x;
      craters[i].y = spots[i].y;
      craters[i].r = CRATER.minRadius + random() * (CRATER.maxRadius - CRATER.minRadius);
    }
    state.earthPhase = random();
  }

  function kickoff(kickoffTeam) {
    players[0].x = 320; players[0].y = 360;
    players[1].x = 230; players[1].y = 200;
    players[2].x = 230; players[2].y = 520;
    players[3].x = 960; players[3].y = 360;
    players[4].x = 1050; players[4].y = 200;
    players[5].x = 1050; players[5].y = 520;
    for (const p of players) { p.vx = 0; p.vy = 0; }
    ball.x = (PITCH.left + PITCH.right) / 2;
    ball.y = 360;
    ball.z = 0; ball.vx = 0; ball.vy = 0; ball.vz = 0;
    ball.bent = false; ball.carrier = null; ball.carrierTime = 0;
    // The team that conceded kicks off, with the ball at its forward's feet.
    if (kickoffTeam === 0) { ball.carrier = players[0]; ball.carrierTime = 0; }
    else if (kickoffTeam === 1) { ball.carrier = players[3]; ball.carrierTime = 0; }
    state.phase = 'play';
    state.goalTimer = 0;
  }

  function reset() {
    placeCraters();
    state.score = 0;
    state.conceded = 0;
    state.clock = MATCH_SECONDS;
    state.elapsed = 0;
    state.kicks = 0;
    state.shots = 0;
    state.shieldFlash = 0;
    state.kickoffTeam = null;
    kickoff();
  }

  function goalX(team) {
    // The goal the team attacks: Moon (0) attacks right, Rival (1) attacks left.
    return team === 0 ? PITCH.right : PITCH.left;
  }

  function kickBall(player, aimX, aimY) {
    const dx = aimX - ball.x;
    const dy = aimY - ball.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    ball.vx = (dx / len) * BALL.kickSpeed;
    ball.vy = (dy / len) * BALL.kickSpeed;
    ball.vz = BALL.kickLoft;
    ball.bent = false;
    ball.carrier = null;
    ball.carrierTime = 0;
    state.kicks += 1;
    state.shots += 1;
  }

  function tryKick(player, move) {
    if (ball.carrier !== player && dist(player.x, player.y, ball.x, ball.y) > 34) return false;
    if (ball.z > BALL.groundHeight) return false;
    // Aim: the goal mouth, steered up or down by the direction the player is moving —
    // that is how a shot is bent round the rim instead of ploughed straight at it.
    const gx = goalX(player.team);
    const aimY = clamp(360 + (move ? move.y : 0) * 100, GOAL.mouthTop + 12, GOAL.mouthBottom - 12);
    kickBall(player, gx, aimY);
    return true;
  }

  /** The crater guarding a goal: the one nearest that goal's line. */
  function guardCraterFor(gx) {
    let best = null;
    let bestD = Infinity;
    for (const c of craters) {
      const d = Math.abs(c.x - gx);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  /** The mouth corner on the crater's side: where a shot grazes the rim on its way in. */
  function guardAimY(gx) {
    const best = guardCraterFor(gx);
    return best ? (best.y < 360 ? GOAL.mouthBottom - 12 : GOAL.mouthTop + 12) : 360;
  }

  function steerPlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 4) { p.vx = 0; p.vy = 0; return; }
    p.vx = (dx / d) * speed;
    p.vy = (dy / d) * speed;
    p.x = clamp(p.x + p.vx * dt, PITCH.left + 10, PITCH.right - 10);
    p.y = clamp(p.y + p.vy * dt, PITCH.top + 10, PITCH.bottom - 10);
  }

  function aiThink(p, dt) {
    const b = ball;
    const ownGoalX = p.team === 0 ? PITCH.left : PITCH.right;
    const attackX = goalX(p.team);
    if (b.carrier === p) {
      // Dribble to the shooting lane (one crater radius off the guard crater, on the
      // mouth's side), then shoot at the corner on that side: the ball grazes the rim.
      const g = guardCraterFor(attackX);
      const laneX = attackX === PITCH.right ? (g ? g.x - 240 : attackX - 440) : (g ? g.x + 240 : attackX + 440);
      const laneY = g ? g.y + (360 >= g.y ? g.r : -g.r) : 360;
      const dx = laneX - p.x;
      const dy = laneY - p.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d < 50) kickBall(p, attackX, guardAimY(attackX));
      else steerPlayer(p, laneX, laneY, PLAYER.aiSpeed * 0.8, dt);
      return;
    }
    if (p.role === 'keeper') {
      // The keeper never chases: it stays goal-side and cuts off the shot.
      // On a fast ball it commits to the ball's height at that moment and dives there —
      // it does not track the ball, so a shot the crater bends away from the dive beats it.
      const ballSpeed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      const towardGoal = p.team === 0 ? b.vx < 0 : b.vx > 0;
      const distToGoal = Math.abs(b.x - ownGoalX);
      if (!b.carrier && ballSpeed > 300 && towardGoal && distToGoal < 400 && Math.abs(b.vx) > 60) {
        if (p.diveY === null) p.diveY = clamp(b.y, GOAL.mouthTop, GOAL.mouthBottom);
        steerPlayer(p, ownGoalX + (p.team === 0 ? 60 : -60), p.diveY, PLAYER.aiSpeed * 1.2, dt);
        return;
      }
      p.diveY = null;
      // Otherwise hold goal-side near the middle of the mouth.
      steerPlayer(p, ownGoalX + (p.team === 0 ? 60 : -60), clamp(b.y, GOAL.mouthTop + 45, GOAL.mouthBottom - 45), PLAYER.aiSpeed, dt);
      return;
    }
    // Chase the ball if this player is its team's closest to it.
    let closest = null;
    let closestD = Infinity;
    for (const q of players) {
      if (q.team !== p.team) continue;
      const d = dist(q.x, q.y, b.carrier ? b.carrier.x : b.x, b.carrier ? b.carrier.y : b.y);
      if (d < closestD) { closestD = d; closest = q; }
    }
    if (closest === p) {
      const tx = b.carrier ? b.carrier.x : b.x;
      const ty = b.carrier ? b.carrier.y : b.y;
      steerPlayer(p, tx, ty, PLAYER.aiSpeed, dt);
      return;
    }
    // Support: spread out toward the attack.
    const spotX = p.team === 0 ? 480 + (p.role === 'mate' ? 0 : 120) : 800 - (p.role === 'mate' ? 0 : 120);
    const spotY = p.role === 'mate' ? 200 : 520;
    steerPlayer(p, spotX, spotY, PLAYER.aiSpeed * 0.7, dt);
  }

  function stepBall(dt) {
    const b = ball;
    if (b.carrier) {
      const c = b.carrier;
      b.x = c.x + (c.team === 0 ? 20 : -20);
      b.y = c.y;
      b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
      b.carrierTime += dt;
      return;
    }
    // Crater wells bend the ball: the slingshot.
    for (const c of craters) {
      const d = dist(b.x, b.y, c.x, c.y);
      const reach = c.r + CRATER.reach;
      if (d < reach && d > 1) {
        const strength = CRATER.pull * (d <= c.r ? 1 : 1 - (d - c.r) / CRATER.reach);
        b.vx += ((c.x - b.x) / d) * strength * dt;
        b.vy += ((c.y - b.y) / d) * strength * dt;
      }
    }
    // The slingshot: a fast ball swinging round a crater's rim is "bent" — only then
    // can it score. A ball ploughing over the middle of a crater, or missing it wide,
    // is not bent, and the rim shield turns it away at the goal.
    const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (speed > 250) {
      for (const c of craters) {
        const d = dist(b.x, b.y, c.x, c.y);
        if (d >= c.r + CRATER.rimBand.inner && d <= c.r + CRATER.rimBand.outer) { b.bent = true; break; }
      }
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.vz -= BALL.gravity * dt;
    if (b.z <= 0) {
      b.z = 0;
      if (Math.abs(b.vz) > 40) b.vz = -b.vz * BALL.bounce;
      else b.vz = 0;
    }
    const drag = b.z > 0 ? BALL.airDrag : BALL.rollFriction;
    const damp = Math.exp(-drag * dt);
    b.vx *= damp;
    b.vy *= damp;
    // Side walls always bounce.
    if (b.y < PITCH.top + BALL.radius) { b.y = PITCH.top + BALL.radius; b.vy = Math.abs(b.vy) * 0.6; }
    if (b.y > PITCH.bottom - BALL.radius) { b.y = PITCH.bottom - BALL.radius; b.vy = -Math.abs(b.vy) * 0.6; }
    // Back walls bounce everywhere except the goal mouths; the mouths are the goal check's.
    if (b.x < PITCH.left + BALL.radius && (b.y < GOAL.mouthTop || b.y > GOAL.mouthBottom)) {
      b.x = PITCH.left + BALL.radius;
      b.vx = Math.abs(b.vx) * 0.6;
    }
    if (b.x > PITCH.right - BALL.radius && (b.y < GOAL.mouthTop || b.y > GOAL.mouthBottom)) {
      b.x = PITCH.right - BALL.radius;
      b.vx = -Math.abs(b.vx) * 0.6;
    }
  }

  function stepPlayers(dt, move, kick) {
    const captain = players[0];
    const len = Math.sqrt(move.x * move.x + move.y * move.y) || 1;
    const nx = move.x / (len > 1 ? len : 1);
    const ny = move.y / (len > 1 ? len : 1);
    // Dribbling is slower than running free: a carrier can be caught and tackled.
    const speed = ball.carrier === captain ? PLAYER.speed * 0.7 : PLAYER.speed;
    captain.vx = nx * speed;
    captain.vy = ny * speed;
    captain.x = clamp(captain.x + captain.vx * dt, PITCH.left + 10, PITCH.right - 10);
    captain.y = clamp(captain.y + captain.vy * dt, PITCH.top + 10, PITCH.bottom - 10);
    if (kick) tryKick(captain, move);
    for (let i = 1; i < players.length; i += 1) aiThink(players[i], dt);
  }

  function trapAndTackle() {
    const b = ball;
    if (b.carrier) {
      // A rival close to the carrier can win it back.
      for (const p of players) {
        if (p.team === b.carrier.team) continue;
        if (dist(p.x, p.y, b.carrier.x, b.carrier.y) < 24 && random() < 0.5 * (1 / 60)) {
          const dx = b.carrier.x - p.x;
          const dy = b.carrier.y - p.y;
          const len = Math.sqrt(dx * dx + dy * dy) || 1;
          b.carrier = null;
          b.vx = (dx / len) * 190;
          b.vy = (dy / len) * 190;
          b.vz = 70;
          return;
        }
      }
      return;
    }
    if (b.z > BALL.groundHeight) {
      // An airborne ball can still be headed away by a player under it — it is not
      // immune just because it is flying. Only the trap (taking possession) needs it low.
      const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (speed < 260) return;
      for (const p of players) {
        if (dist(p.x, p.y, b.x, b.y) < PLAYER.radius + BALL.radius + 2) {
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          const len = Math.sqrt(dx * dx + dy * dy) || 1;
          const dot = b.vx * (dx / len) + b.vy * (dy / len);
          if (dot < 0) {
            b.vx -= 2 * dot * (dx / len);
            b.vy -= 2 * dot * (dy / len);
            b.vx *= 0.6;
            b.vy *= 0.6;
          }
          return;
        }
      }
      return;
    }
    const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    for (const p of players) {
      if (dist(p.x, p.y, b.x, b.y) < PLAYER.radius + BALL.radius + 2) {
        if (speed < 260) {
          b.carrier = p;
          b.carrierTime = 0;
          return;
        }
        // A fast ball bounces off the player instead.
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const dot = b.vx * (dx / len) + b.vy * (dy / len);
        if (dot < 0) {
          b.vx -= 2 * dot * (dx / len);
          b.vy -= 2 * dot * (dy / len);
          b.vx *= 0.6;
          b.vy *= 0.6;
        }
        return;
      }
    }
  }

  function checkGoal() {
    const b = ball;
    if (b.y < GOAL.mouthTop || b.y > GOAL.mouthBottom) return 0;
    if (b.x < PITCH.left - GOAL.depth) {
      // Into the Moon goal: the Rival scores — but only if the ball bent.
      if (!b.bent) {
        b.x = PITCH.left - GOAL.depth;
        b.vx = Math.abs(b.vx) * 0.55;
        state.shieldFlash = 1.2;
        return 0;
      }
      state.conceded += 1;
      state.kickoffTeam = 0;
      state.phase = 'goal';
      state.goalTimer = 1.4;
      return EVENT_GOAL_AWAY;
    }
    if (b.x > PITCH.right + GOAL.depth) {
      if (!b.bent) {
        b.x = PITCH.right + GOAL.depth;
        b.vx = -Math.abs(b.vx) * 0.55;
        state.shieldFlash = 1.2;
        return 0;
      }
      state.score += 1;
      state.kickoffTeam = 1;
      state.phase = 'goal';
      state.goalTimer = 1.4;
      return EVENT_GOAL_HOME;
    }
    return 0;
  }

  /**
   * One fixed step. `move` is the captain's steering vector {x, y}; `kick` is true on
   * the frame the kick button is pressed. With `harmless` set (the title screen's
   * backdrop) the ball drifts and nobody scores and the clock does not run.
   */
  function step(dt, move, kick, harmless) {
    if (state.phase === 'over') return 0;
    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      if (state.goalTimer <= 0) kickoff(state.kickoffTeam);
      return 0;
    }
    state.elapsed += dt;
    if (!harmless) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'over';
        return EVENT_OVER;
      }
    }
    if (state.shieldFlash > 0) state.shieldFlash = Math.max(0, state.shieldFlash - dt);
    stepPlayers(dt, move, kick);
    stepBall(dt);
    trapAndTackle();
    if (harmless) {
      // Title backdrop: a goal mouth crossing just bounces back, never scores.
      if (ball.x < PITCH.left - GOAL.depth) { ball.x = PITCH.left - GOAL.depth; ball.vx = Math.abs(ball.vx) * 0.55; }
      if (ball.x > PITCH.right + GOAL.depth) { ball.x = PITCH.right + GOAL.depth; ball.vx = -Math.abs(ball.vx) * 0.55; }
      return 0;
    }
    return checkGoal();
  }

  reset();
  return { state, reset, step, tryKick };
}
