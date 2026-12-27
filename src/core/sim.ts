/** Moves the game forward in time. No DOM, no clocks: the caller passes seconds. */
import { CLOUT_PER_AURA, ELEVATOR } from '../config.ts';
import { capacity, cycleSeconds, incomeMultiplier, managerAt, speed } from './economy.ts';
import { tickHustles } from './hustles.ts';
import { travel } from './worlds.ts';
import type { Emit, GameState, StageRef } from './state.ts';

/** Keeps balances finite, however hard the dev panel is abused. */
export const MAX_CLOUT = 1e300;

export function earn(state: GameState, amount: number): void {
  state.clout = Math.min(MAX_CLOUT, state.clout + amount);
  state.runEarned = Math.min(MAX_CLOUT, state.runEarned + amount);
  const total = state.world === 'moon' ? 'moonEarned' : 'totalEarned';
  state.stats[total] = Math.min(MAX_CLOUT, state.stats[total] + amount);
}

export function tick(state: GameState, dt: number, emit: Emit): void {
  if (!(dt > 0)) return;
  tickWorld(state, dt, emit);
  if (travel(state)) {
    // The other world keeps working, silently.
    tickWorld(state, dt, () => {});
    travel(state);
  }
  tickBoosts(state, dt);
  state.stats.playSeconds += dt;
}

function tickWorld(state: GameState, dt: number, emit: Emit): void {
  for (let i = 0; i < state.shafts.length; i++) tickShaft(state, i, dt, emit);
  tickElevator(state, dt, emit);
  tickMarket(state, dt, emit);
  tickHustles(state, dt, emit);
  tickManagers(state, dt);
}

/** Splits long stretches so stages feed each other smoothly. */
export function simulate(state: GameState, seconds: number, step: number, emit: Emit): void {
  for (let left = seconds; left > 1e-9; left -= step) tick(state, Math.min(step, left), emit);
}

// ---------------------------------------------------------------- stages

function tickShaft(state: GameState, index: number, dt: number, emit: Emit): void {
  const shaft = state.shafts[index];
  const auto = managerAt(state, index) !== undefined;
  const cycle = cycleSeconds(index);
  let time = dt * speed(state, index);
  while (time > 0) {
    if (!shaft.running) {
      if (!auto) return;
      shaft.running = true;
    }
    const needed = Math.max(0, cycle - shaft.progress);
    if (time < needed) {
      shaft.progress += time;
      return;
    }
    time -= needed;
    const amount = capacity(state, index);
    shaft.bin += amount;
    shaft.progress = 0;
    shaft.running = false;
    emit({ type: 'mined', shaft: index, amount });
  }
}

/** Next shaft at or below `from` with Aura in its bin, as an elevator position. */
function nextStop(state: GameState, from: number): number | undefined {
  for (let i = from; i < state.shafts.length; i++) if (state.shafts[i].bin > 0) return i + 1;
  return undefined;
}

function tickElevator(state: GameState, dt: number, emit: Emit): void {
  const e = state.elevator;
  const auto = managerAt(state, 'elevator') !== undefined;
  const cap = capacity(state, 'elevator');
  let time = dt * speed(state, 'elevator');
  while (time > 0) {
    if (e.phase === 'idle') {
      if (!auto || !startElevator(state)) return;
    } else if (e.phase === 'down' || e.phase === 'up') {
      const target = e.phase === 'down' ? e.target : 0;
      const needed = Math.abs(target - e.position) * ELEVATOR.secondsPerFloor;
      if (time < needed) {
        e.position += (Math.sign(target - e.position) * time) / ELEVATOR.secondsPerFloor;
        return;
      }
      time -= needed;
      e.position = target;
      e.timer = e.phase === 'down' ? ELEVATOR.loadSeconds : ELEVATOR.unloadSeconds;
      e.phase = e.phase === 'down' ? 'load' : 'unload';
    } else {
      if (time < e.timer) {
        e.timer -= time;
        return;
      }
      time -= e.timer;
      e.timer = 0;
      if (e.phase === 'load') {
        const shaft = state.shafts[e.target - 1];
        const taken = Math.max(0, Math.min(shaft.bin, cap - e.load));
        shaft.bin -= taken;
        e.load += taken;
        const next = e.load >= cap ? undefined : nextStop(state, e.target);
        if (next === undefined) e.phase = 'up';
        else {
          e.target = next;
          e.phase = 'down';
        }
      } else {
        state.depot += e.load;
        emit({ type: 'delivered', amount: e.load });
        e.load = 0;
        e.phase = 'idle';
      }
    }
  }
}

function startElevator(state: GameState): boolean {
  const stop = nextStop(state, 0);
  if (stop === undefined) return false;
  state.elevator.target = stop;
  state.elevator.phase = 'down';
  return true;
}

/** First half of the trip: carry Aura to the farm. Second half: walk back. */
function tickMarket(state: GameState, dt: number, emit: Emit): void {
  const m = state.market;
  const auto = managerAt(state, 'market') !== undefined;
  const cycle = cycleSeconds('market');
  let time = dt * speed(state, 'market');
  while (time > 0) {
    if (!m.running && (!auto || !startMarket(state))) return;
    const goal = m.carrying > 0 ? cycle / 2 : cycle;
    const needed = Math.max(0, goal - m.progress);
    if (time < needed) {
      m.progress += time;
      return;
    }
    time -= needed;
    m.progress = goal;
    if (m.carrying > 0) {
      const amount = m.carrying * CLOUT_PER_AURA * incomeMultiplier(state);
      m.carrying = 0;
      earn(state, amount);
      emit({ type: 'sold', amount });
    } else {
      m.progress = 0;
      m.running = false;
    }
  }
}

function startMarket(state: GameState): boolean {
  if (state.depot <= 0) return false;
  const amount = Math.min(state.depot, capacity(state, 'market'));
  state.depot -= amount;
  state.market.carrying = amount;
  state.market.progress = 0;
  state.market.running = true;
  return true;
}

// ---------------------------------------------------------------- tapping

export type TapResult = 'started' | 'busy' | 'empty';

/** Runs one trip of a stage by hand. */
export function tap(state: GameState, ref: StageRef): TapResult {
  let result: TapResult;
  if (ref === 'elevator') {
    result = state.elevator.phase !== 'idle' ? 'busy' : startElevator(state) ? 'started' : 'empty';
  } else if (ref === 'market') {
    result = state.market.running ? 'busy' : startMarket(state) ? 'started' : 'empty';
  } else {
    const shaft = state.shafts[ref];
    result = shaft.running ? 'busy' : 'started';
    shaft.running = true;
  }
  if (result === 'started') state.stats.taps++;
  return result;
}

// ---------------------------------------------------------------- timers

function tickManagers(state: GameState, dt: number): void {
  for (const m of state.managers) {
    if (m.activeLeft > 0) m.activeLeft = Math.max(0, m.activeLeft - dt);
    else if (m.cooldownLeft > 0) m.cooldownLeft = Math.max(0, m.cooldownLeft - dt);
  }
}

/** Boosts are shared by both worlds, so they tick once. */
function tickBoosts(state: GameState, dt: number): void {
  if (state.boosts.length > 0) {
    for (const b of state.boosts) b.secondsLeft -= dt;
    state.boosts = state.boosts.filter((b) => b.secondsLeft > 0);
  }
}

/** Adds a timed boost. Getting the same one again resets its timer. */
export function addBoost(state: GameState, boost: GameState['boosts'][number]): void {
  state.boosts = [...state.boosts.filter((b) => b.id !== boost.id), boost];
}
