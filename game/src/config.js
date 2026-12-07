// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
// MOON LEAGUE: top-down lunar soccer. One rule — a goal only counts when the ball curves
// around a crater rim (the slingshot). Low gravity stretches every kick into a slow arc;
// the craters bend each shot.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The pitch: goals sit at its left and right ends. */
export const PITCH = { left: 70, right: 1210, top: 100, bottom: 620 };
export const GOAL = { mouthTop: 300, mouthBottom: 420, depth: 30 };

/** A match lasts 90 seconds on the clock. */
export const MATCH_SECONDS = 90;

export const PLAYER = {
  radius: 16,
  speed: 235,
  aiSpeed: 208,
};

export const BALL = {
  radius: 9,
  /** Lunar gravity on the ball's height, px/s^2: slow arcs, long hang time. */
  gravity: 140,
  /** How much upward speed survives a bounce off the regolith. */
  bounce: 0.35,
  /** Ground friction on a rolling ball, per second. */
  rollFriction: 1.1,
  /** Air drag on a flying ball, per second. */
  airDrag: 0.12,
  /** Kick: horizontal speed and loft. */
  kickSpeed: 540,
  kickLoft: 200,
  /** A ball counts as on the ground (dribbleable, tackleable) below this height. */
  groundHeight: 26,
};

export const CRATER = {
  count: 3,
  /** Radius of a crater's rim (the bend zone reaches a little further). */
  minRadius: 52,
  maxRadius: 78,
  /** Pull toward the crater centre at its rim, px/s^2. */
  pull: 420,
  /** How far past the rim the pull still reaches. */
  reach: 150,
  /** A fast ball is "bent" while its distance from a crater centre is inside this rim band. */
  rimBand: { inner: -15, outer: 45 },
};

/** 3v3: the player captains the Moon side; the rival side is all AI. */
export const TEAM_SIZE = 3;

export const PALETTE = {
  backdrop: '#05070d',
  sky: '#0a0e1a',
  regolith: '#3a3f4a',
  regolithDark: '#2c303a',
  line: '#9aa3b2',
  crater: '#23262e',
  craterRim: '#6b7280',
  earth: '#4f8fd0',
  earthLand: '#3f7a4a',
  moonTeam: '#ffd166',
  rivalTeam: '#ef476f',
  ball: '#f4f6f8',
  panel: '#171b26',
  text: '#eef1f5',
  muted: '#8b93a3',
  bent: '#7ee787',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'moon-league.best';
