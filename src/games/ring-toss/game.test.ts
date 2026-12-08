import { describe, expect, it } from 'vitest';
import {
  FLIGHT_TIME,
  NECK_RADIUS,
  RINGS_PER_ROUND,
  THROWER,
  bottleAt,
  createState,
  step,
  sway,
  toss,
} from './game';

/** Throws at (x, y) with no sway and lets the ring land. */
function throwAndLand(state: ReturnType<typeof createState>, x: number, y: number) {
  state.time = 0;
  toss(state, x, y);
  step(state, FLIGHT_TIME);
}

describe('ring toss', () => {
  it('starts with every ring in hand and no score', () => {
    const state = createState();
    expect(state.rings).toBe(RINGS_PER_ROUND);
    expect(state.score).toBe(0);
    expect(state.ring).toBeNull();
    expect(state.phase).toBe('playing');
  });

  it('stands a grid of bottles with the back row worth the most', () => {
    const state = createState();
    expect(state.bottles).toHaveLength(15);
    const back = state.bottles.reduce((a, b) => (b.y < a.y ? b : a));
    const front = state.bottles.reduce((a, b) => (b.y > a.y ? b : a));
    expect(back.points).toBeGreaterThan(front.points);
    expect([...new Set(state.bottles.map((b) => b.points))].sort()).toEqual([10, 20, 30]);
  });

  it('uses one ring per toss', () => {
    const state = createState();
    expect(toss(state, 400, 200)).toBe(true);
    expect(state.rings).toBe(RINGS_PER_ROUND - 1);
    expect(state.ring).not.toBeNull();
  });

  it('throws one ring at a time', () => {
    const state = createState();
    toss(state, 400, 200);
    expect(toss(state, 400, 200)).toBe(false);
    expect(state.rings).toBe(RINGS_PER_ROUND - 1);
  });

  it('cannot toss once the rings run out', () => {
    const state = createState();
    state.rings = 0;
    expect(toss(state, 400, 200)).toBe(false);
    expect(state.ring).toBeNull();
  });

  it('scores a ring that lands on a bottle neck', () => {
    const state = createState();
    const bottle = state.bottles[0];
    throwAndLand(state, bottle.x, bottle.y);
    expect(state.score).toBe(bottle.points);
    expect(bottle.ringed).toBe(1);
    expect(state.ring).toBeNull();
  });

  it('scores a back bottle higher than a front one', () => {
    const back = createState();
    const front = createState();
    const backBottle = back.bottles[0];
    const frontBottle = front.bottles[front.bottles.length - 1];
    throwAndLand(back, backBottle.x, backBottle.y);
    throwAndLand(front, frontBottle.x, frontBottle.y);
    expect(back.score).toBe(30);
    expect(front.score).toBe(10);
  });

  it('scores nothing for a ring that misses every neck', () => {
    const state = createState();
    throwAndLand(state, 20, 400);
    expect(state.score).toBe(0);
    expect(state.landings[0].scored).toBe(false);
  });

  it('scores only when the ring has landed', () => {
    const state = createState();
    const bottle = state.bottles[0];
    state.time = 0;
    toss(state, bottle.x, bottle.y);
    step(state, FLIGHT_TIME / 2);
    expect(state.score).toBe(0);
    expect(state.ring).not.toBeNull();
  });

  it('drifts the ring by the sway of the aim', () => {
    const state = createState();
    state.time = 0.5;
    toss(state, 400, 200);
    const drift = sway(0.5);
    expect(state.ring?.toX).toBeCloseTo(400 + drift.x);
    expect(state.ring?.toY).toBeCloseTo(200 + drift.y);
  });

  it('never throws a ring backwards, even when aimed below the player', () => {
    const state = createState();
    toss(state, THROWER.x, THROWER.y + 100);
    expect(state.ring?.toY).toBeLessThan(THROWER.y);
  });

  it('only rings a neck within reach of its centre', () => {
    const state = createState();
    const bottle = state.bottles[7];
    expect(bottleAt(state, bottle.x + NECK_RADIUS * bottle.scale - 1, bottle.y)).toBe(bottle);
    expect(bottleAt(state, bottle.x + NECK_RADIUS * bottle.scale + 1, bottle.y)).toBeUndefined();
  });

  it('ends the round when the last ring has landed', () => {
    const state = createState();
    state.rings = 1;
    toss(state, 400, 200);
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('playing');
    step(state, FLIGHT_TIME / 2);
    expect(state.phase).toBe('over');
    expect(toss(state, 400, 200)).toBe(false);
  });
});
