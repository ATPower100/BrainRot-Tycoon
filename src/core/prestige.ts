import { characterOf, grassTokensFor } from './economy.ts';
import { addManager } from './managers.ts';
import { newWorld, worldOf, type GameState } from './state.ts';

/**
 * Touch Grass on Earth, Lick the Moon on the Moon. Resets only the current
 * world. Returns the new game, or undefined when there is nothing to gain yet.
 */
export function touchGrass(state: GameState): GameState | undefined {
  const tokens = grassTokensFor(state.runEarned, state.world);
  if (tokens <= 0) return undefined;
  const next: GameState = {
    ...state,
    ...newWorld(state.world),
    grassTokens: state.grassTokens + tokens,
    grassUpgrades: state.grassUpgrades,
    stats: { ...state.stats, prestiges: state.stats.prestiges + 1 },
  };
  for (const m of state.managers) if (characterOf(m).vip) addManager(next, m.characterId);
  const perks = worldOf(state).tokenShop.filter((u) => state.grassUpgrades.includes(u.id));
  // Not counted as earned, so it does not bring the next prestige closer.
  next.clout = Math.max(0, ...perks.map((u) => u.startClout ?? 0));
  if (perks.some((u) => u.keepHustleManagers)) next.hustles.forEach((h, i) => (h.managed = state.hustles[i].managed));
  return next;
}
