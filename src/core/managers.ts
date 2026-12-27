import { CHARACTERS, RARITIES, type Character } from '../config.ts';
import { abilityOf, allStages, characterOf, hireCost, managerAt } from './economy.ts';
import type { GameState, Manager, StageRef } from './state.ts';

/** Picks a rarity by weight, then any non-VIP character of that rarity. */
export function rollCharacter(random: () => number = Math.random): Character {
  const pool = CHARACTERS.filter((c) => !c.vip);
  const rarities = [...new Set(pool.map((c) => c.rarity))];
  let roll = random() * rarities.reduce((sum, r) => sum + RARITIES[r].weight, 0);
  const rarity = rarities.find((r) => (roll -= RARITIES[r].weight) < 0) ?? rarities[0];
  const options = pool.filter((c) => c.rarity === rarity);
  return options[Math.min(options.length - 1, Math.floor(random() * options.length))];
}

/** Adds a character to the roster, on `preferred` or else the first empty stage. */
export function addManager(state: GameState, characterId: string, preferred?: StageRef): Manager {
  const isFree = (ref: StageRef) => managerAt(state, ref) === undefined;
  const stage =
    preferred !== undefined && isFree(preferred) ? preferred : (allStages(state).find(isFree) ?? null);
  const manager: Manager = { id: state.nextManagerId++, characterId, stage, activeLeft: 0, cooldownLeft: 0 };
  state.managers.push(manager);
  return manager;
}

export function hire(state: GameState, preferred?: StageRef, random?: () => number): Manager | undefined {
  const cost = hireCost(state);
  if (state.clout < cost) return undefined;
  state.clout -= cost;
  state.stats.hires++;
  return addManager(state, rollCharacter(random).id, preferred);
}

/** Moves a manager to a stage. Whoever was there takes the manager's old spot. */
export function assign(state: GameState, managerId: number, stage: StageRef): void {
  const manager = state.managers.find((m) => m.id === managerId);
  if (!manager) return;
  const current = managerAt(state, stage);
  if (current) current.stage = manager.stage;
  manager.stage = stage;
}

export function fire(state: GameState, managerId: number): boolean {
  const manager = state.managers.find((m) => m.id === managerId);
  if (!manager || characterOf(manager).vip) return false;
  state.managers = state.managers.filter((m) => m !== manager);
  return true;
}

export function useAbility(manager: Manager): boolean {
  if (manager.stage === null || manager.activeLeft > 0 || manager.cooldownLeft > 0) return false;
  const ability = abilityOf(characterOf(manager));
  manager.activeLeft = ability.seconds;
  manager.cooldownLeft = ability.cooldown;
  return true;
}
