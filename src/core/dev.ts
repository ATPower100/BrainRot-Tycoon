import { CHARACTERS, SHAFT } from '../config.ts';
import { ACHIEVEMENT_IDS } from './achievement-ids.ts';
import { allStages, managerAt } from './economy.ts';
import { addManager } from './managers.ts';
import { newShaft, newWorld, worldOf, type GameState } from './state.ts';

/** Dev panel: opens the Moon and fills the current world: every shaft and hustle with managers, the whole shop, all trophies and the gold theme. */
export function unlockEverything(state: GameState): void {
  while (state.shafts.length < SHAFT.maxShafts) state.shafts.push(newShaft());
  const regular = CHARACTERS.filter((c) => !c.vip);
  allStages(state).forEach((ref, i) => {
    if (!managerAt(state, ref)) addManager(state, regular[i % regular.length].id, ref);
  });
  for (const h of state.hustles) {
    h.level = Math.max(1, h.level);
    h.managed = true;
  }
  state.parked ??= newWorld('moon');
  state.upgrades = worldOf(state).shop.map((u) => u.id);
  state.achievements = [...ACHIEVEMENT_IDS];
  state.goldTheme = true;
}
