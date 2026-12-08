import { canvasFont, recordScore, theme, type CarnivalGame } from '../../carnival';

const { width: WIDTH, height: HEIGHT } = theme.canvas;

export const RINGS_PER_ROUND = 8;
/** How close to the centre of a bottle's neck a ring has to land, in pixels. */
export const NECK_RADIUS = 12;
/** Seconds a ring spends in the air. */
export const FLIGHT_TIME = 0.6;
/** How far the aim sways from the pointer, in pixels. */
export const SWAY = 18;
export const THROWER = { x: WIDTH / 2, y: HEIGHT - 30 } as const;
const COLUMNS = 5;
/** Back row first. Bottles further back are smaller and score more. */
const ROWS = [
  { y: 110, points: 30, scale: 0.75 },
  { y: 180, points: 20, scale: 0.875 },
  { y: 250, points: 10, scale: 1 },
];

export interface Bottle {
  x: number;
  y: number;
  points: number;
  scale: number;
  /** Rings that have landed on this bottle's neck. */
  ringed: number;
}

export interface Ring {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  /** Seconds since the ring left the player's hand. */
  age: number;
}

export interface Landing {
  x: number;
  y: number;
  scored: boolean;
  age: number;
}

export interface RingTossState {
  bottles: Bottle[];
  ring: Ring | null;
  landings: Landing[];
  rings: number;
  score: number;
  /** Seconds since the round began; drives the sway of the aim. */
  time: number;
  phase: 'playing' | 'over';
}

export function createState(): RingTossState {
  const spacing = 110;
  const left = WIDTH / 2 - (spacing * (COLUMNS - 1)) / 2;
  const bottles = ROWS.flatMap((row) =>
    Array.from({ length: COLUMNS }, (_, i) => ({
      x: left + spacing * i,
      y: row.y,
      points: row.points,
      scale: row.scale,
      ringed: 0,
    })),
  );
  return {
    bottles,
    ring: null,
    landings: [],
    rings: RINGS_PER_ROUND,
    score: 0,
    time: 0,
    phase: 'playing',
  };
}

/** How far the aim has drifted from the pointer at `time` seconds. */
export function sway(time: number): { x: number; y: number } {
  return { x: SWAY * Math.sin(time * 2.3), y: (SWAY / 2) * Math.sin(time * 3.1) };
}

/** The bottle whose neck a ring landing at (x, y) goes over, if any. */
export function bottleAt(state: RingTossState, x: number, y: number): Bottle | undefined {
  return state.bottles.find((b) => Math.hypot(x - b.x, y - b.y) <= NECK_RADIUS * b.scale);
}

/**
 * Throws one ring towards the aim point, drifted by the sway. Only one ring
 * flies at a time. Returns false if nothing was thrown.
 */
export function toss(state: RingTossState, aimX: number, aimY: number): boolean {
  if (state.phase !== 'playing' || state.rings === 0 || state.ring) return false;
  const drift = sway(state.time);
  state.ring = {
    fromX: THROWER.x,
    fromY: THROWER.y,
    toX: aimX + drift.x,
    toY: Math.min(aimY + drift.y, THROWER.y - 1),
    age: 0,
  };
  state.rings -= 1;
  return true;
}

/** Where a ring is on its way to the bottles, with its height above the table. */
export function ringPosition(ring: Ring): { x: number; y: number; lift: number } {
  const t = Math.min(ring.age / FLIGHT_TIME, 1);
  return {
    x: ring.fromX + (ring.toX - ring.fromX) * t,
    y: ring.fromY + (ring.toY - ring.fromY) * t,
    lift: Math.sin(t * Math.PI) * 120,
  };
}

/** Advances the game by `dt` seconds. */
export function step(state: RingTossState, dt: number): void {
  state.time += dt;
  for (const landing of state.landings) landing.age += dt;
  state.landings = state.landings.filter((l) => l.age < 0.6);

  if (state.ring) {
    state.ring.age += dt;
    if (state.ring.age >= FLIGHT_TIME) {
      const { toX: x, toY: y } = state.ring;
      const bottle = bottleAt(state, x, y);
      if (bottle) {
        bottle.ringed += 1;
        state.score += bottle.points;
      }
      state.landings.push({ x, y, scored: Boolean(bottle), age: 0 });
      state.ring = null;
    }
  }

  if (state.rings === 0 && !state.ring) state.phase = 'over';
}

function drawRing(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, size, size * 0.4, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function draw(ctx: CanvasRenderingContext2D, state: RingTossState, aim: { x: number; y: number }) {
  const { colors } = theme;

  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Booth awning.
  const stripe = WIDTH / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? colors.stripeA : colors.stripeB;
    ctx.fillRect(i * stripe, 0, stripe, 40);
  }

  // The table the bottles stand on.
  ctx.fillStyle = colors.wood;
  ctx.fillRect(40, 70, WIDTH - 80, 220);

  for (const bottle of state.bottles) {
    const s = bottle.scale;
    ctx.fillStyle = colors.water;
    ctx.fillRect(bottle.x - 12 * s, bottle.y + 6 * s, 24 * s, 34 * s);
    ctx.fillRect(bottle.x - 5 * s, bottle.y - 14 * s, 10 * s, 22 * s);
    ctx.fillStyle = colors.surface;
    ctx.beginPath();
    ctx.ellipse(bottle.x, bottle.y, NECK_RADIUS * s, NECK_RADIUS * s * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 3;
    for (let i = 0; i < Math.min(bottle.ringed, 3); i++) {
      drawRing(ctx, bottle.x, bottle.y + 4 * s + i * 5 * s, 14 * s);
    }
  }

  for (const landing of state.landings) {
    ctx.globalAlpha = 1 - landing.age / 0.6;
    ctx.fillStyle = landing.scored ? colors.accent : colors.danger;
    ctx.font = canvasFont('small', 'bold');
    ctx.textAlign = 'center';
    ctx.fillText(landing.scored ? 'Ringer!' : 'Miss', landing.x, landing.y - 30 - landing.age * 40);
  }
  ctx.globalAlpha = 1;

  // Where the next ring will land, swaying around the pointer.
  if (state.phase === 'playing' && !state.ring && state.rings > 0) {
    const drift = sway(state.time);
    ctx.strokeStyle = colors.muted;
    ctx.lineWidth = 2;
    drawRing(ctx, aim.x + drift.x, aim.y + drift.y, 14);
  }

  if (state.ring) {
    const { x, y, lift } = ringPosition(state.ring);
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 4;
    drawRing(ctx, x, y - lift, 16);
  }

  // The player's hand, holding the next ring.
  ctx.fillStyle = colors.surface;
  ctx.beginPath();
  ctx.arc(THROWER.x, THROWER.y, 20, 0, Math.PI * 2);
  ctx.fill();
  if (!state.ring && state.rings > 0) {
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 4;
    drawRing(ctx, THROWER.x, THROWER.y - 18, 16);
  }

  ctx.fillStyle = colors.text;
  ctx.font = canvasFont('body', 'bold');
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 16, HEIGHT - 20);
  ctx.textAlign = 'right';
  ctx.fillText(`Rings ${state.rings}/${RINGS_PER_ROUND}`, WIDTH - 16, HEIGHT - 20);

  if (state.phase === 'over') {
    ctx.fillStyle = colors.background;
    ctx.globalAlpha = 0.8;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = colors.accent;
    ctx.font = canvasFont('title', 'bold');
    ctx.fillText(`Out of rings! You scored ${state.score}`, WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = colors.text;
    ctx.font = canvasFont('body');
    ctx.fillText('Click to play again', WIDTH / 2, HEIGHT / 2 + 40);
  }
}

export const ringToss: CarnivalGame = {
  id: 'ring-toss',
  name: 'Ring Toss',
  description: 'Land your rings on the bottle necks. Bottles further back score more.',

  start(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    let state = createState();
    let scoreRecorded = false;
    const aim = { x: WIDTH / 2, y: 180 };

    const toCanvas = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * WIDTH,
        y: ((event.clientY - rect.top) / rect.height) * HEIGHT,
      };
    };
    const onMove = (event: PointerEvent) => Object.assign(aim, toCanvas(event));
    const onDown = (event: PointerEvent) => {
      Object.assign(aim, toCanvas(event));
      if (state.phase === 'over') {
        state = createState();
        scoreRecorded = false;
      } else {
        toss(state, aim.x, aim.y);
      }
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    let frame = 0;
    let last = performance.now();
    const loop = (time: number) => {
      // Cap the step so a background tab doesn't teleport everything.
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      step(state, dt);
      if (state.phase === 'over' && !scoreRecorded) {
        recordScore(ringToss.id, state.score);
        scoreRecorded = true;
      }
      draw(ctx, state, aim);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
    };
  },
};

export default ringToss;
