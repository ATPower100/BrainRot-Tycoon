/** Random events. Only runs while the game is open, never during offline catch-up. */
import { EVENTS } from '../config.ts';
import { rates } from './economy.ts';
import { addBoost, earn } from './sim.ts';
import type { Emit, GameState } from './state.ts';

/** Money worth `seconds` of automated income, with a floor for brand new players. */
export function payout(state: GameState, seconds: number): number {
  return Math.max(EVENTS.minimumPayout, rates(state, true).income * seconds);
}

const EVENT_LIST = {
  surge(state: GameState, emit: Emit) {
    const { multiplier, seconds } = EVENTS.surge;
    addBoost(state, { id: 'surge', label: `Aura Surge ${multiplier}x`, kind: 'income', multiplier, secondsLeft: seconds });
    emit({ type: 'random', title: 'Aura Surge!', text: `${multiplier}x income for ${seconds} seconds. Nobody knows why.` });
  },
  zoomies(state: GameState, emit: Emit) {
    const { multiplier, seconds } = EVENTS.zoomies;
    addBoost(state, { id: 'zoomies', label: `Zoomies ${multiplier}x`, kind: 'speed', multiplier, secondsLeft: seconds });
    emit({ type: 'random', title: 'Office Zoomies!', text: `Someone left the juice open. ${multiplier}x speed for ${seconds} seconds.` });
  },
  sale(state: GameState, emit: Emit) {
    const { multiplier, seconds } = EVENTS.sale;
    const off = Math.round((1 - multiplier) * 100);
    addBoost(state, { id: 'sale', label: `Upgrades ${off}% off`, kind: 'price', multiplier, secondsLeft: seconds });
    emit({ type: 'random', title: 'Clearance Goblin!', text: `Upgrades are ${off}% off for ${seconds} seconds. Run.` });
  },
  viral(state: GameState, emit: Emit) {
    const amount = payout(state, EVENTS.viral.incomeSeconds);
    earn(state, amount);
    emit({ type: 'random', title: 'A spoon went viral!', text: 'Free money from strangers.' });
    emit({ type: 'sold', amount });
  },
  duck(state: GameState, emit: Emit) {
    state.duckLeft = EVENTS.duck.visibleSeconds;
    emit({ type: 'random', title: 'Golden duck!', text: 'Tap it before it remembers an appointment.' });
  },
};
export type EventId = keyof typeof EVENT_LIST;

export function triggerEvent(state: GameState, id: EventId, emit: Emit): void {
  EVENT_LIST[id](state, emit);
}

export function tickEvents(state: GameState, dt: number, emit: Emit, random: () => number = Math.random): void {
  state.duckLeft = Math.max(0, state.duckLeft - dt);
  state.nextEventIn -= dt;
  if (state.nextEventIn > 0) return;
  state.nextEventIn = EVENTS.minGapSeconds + random() * (EVENTS.maxGapSeconds - EVENTS.minGapSeconds);
  const ids = Object.keys(EVENT_LIST) as EventId[];
  let roll = random() * ids.reduce((sum, id) => sum + EVENTS[id].weight, 0);
  triggerEvent(state, ids.find((id) => (roll -= EVENTS[id].weight) < 0) ?? 'surge', emit);
}

/** Returns the payout, or 0 when the duck already left. */
export function catchDuck(state: GameState): number {
  if (state.duckLeft <= 0) return 0;
  state.duckLeft = 0;
  state.stats.ducks++;
  const amount = payout(state, EVENTS.duck.incomeSeconds);
  earn(state, amount);
  return amount;
}
