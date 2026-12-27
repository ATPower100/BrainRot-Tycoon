/**
 * Two worlds, one set of rules. The world the player is on lives directly in
 * GameState; the other one is parked in `state.parked`. Visiting a world swaps
 * them, so every formula simply works on whichever world is current.
 */
import { MOON } from '../config.ts';
import { WORLD_KEYS, newWorld, type GameState, type WorldId, type WorldState } from './state.ts';

export const otherWorld = (world: WorldId): WorldId => (world === 'earth' ? 'moon' : 'earth');

/** Travels to the other world. Does nothing until the Moon is unlocked. */
export function travel(state: GameState): boolean {
  if (!state.parked) return false;
  const leaving = Object.fromEntries(WORLD_KEYS.map((key) => [key, state[key]])) as unknown as WorldState;
  Object.assign(state, state.parked);
  state.parked = leaving;
  state.world = otherWorld(state.world);
  return true;
}

/** Runs something as if the player were on the given world, then comes back. */
export function onWorld<T>(state: GameState, world: WorldId, action: () => T): T | undefined {
  if (state.world === world) return action();
  if (!travel(state)) return undefined;
  try {
    return action();
  } finally {
    travel(state);
  }
}

export function unlockMoon(state: GameState): boolean {
  if (state.parked || state.clout < MOON.unlockCost) return false;
  state.clout -= MOON.unlockCost;
  state.parked = newWorld('moon');
  return true;
}
