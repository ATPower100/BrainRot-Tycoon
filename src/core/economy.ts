/** Pure formulas: read the state, never change it. */
import {
  ACHIEVEMENT_BONUS,
  CHARACTERS,
  CLOUT_PER_AURA,
  COST_GROWTH,
  ELEVATOR,
  EVERY_HUSTLE,
  HIRING,
  HUSTLE_MILESTONES,
  MARKET,
  MILESTONES,
  MILESTONE_MULTIPLIER,
  MOON,
  PRESTIGE,
  RARITIES,
  SHAFT,
  SYNERGY,
  WORLDS,
  type AbilityKind,
  type Character,
  type OneTimeUpgrade,
  type UpgradeTarget,
  type WorldId,
} from '../config.ts';
import { worldOf, type Boost, type GameState, type Manager, type StageRef } from './state.ts';

export type BuyMode = 1 | 10 | 'max';

export function stageOf(state: GameState, ref: StageRef) {
  return typeof ref === 'number' ? state.shafts[ref] : state[ref];
}

export function allStages(state: GameState): StageRef[] {
  return ['elevator', 'market', ...state.shafts.keys()];
}

// ---------------------------------------------------------------- managers

const characters = new Map(CHARACTERS.map((c) => [c.id, c]));

export function characterOf(manager: Manager): Character {
  return characters.get(manager.characterId) ?? CHARACTERS[0];
}

export function managerAt(state: GameState, ref: StageRef): Manager | undefined {
  for (const m of state.managers) if (m.stage === ref) return m;
  return undefined;
}

export function abilityOf(c: Character) {
  const r = RARITIES[c.rarity];
  return {
    kind: c.ability,
    boost: c.boost ?? r.boost,
    discount: r.discount,
    seconds: c.seconds ?? r.seconds,
    cooldown: r.cooldown,
  };
}

function activeAbility(state: GameState, ref: StageRef, kind: AbilityKind) {
  const m = managerAt(state, ref);
  if (!m || m.activeLeft <= 0) return undefined;
  const c = characterOf(m);
  return c.ability === kind ? abilityOf(c) : undefined;
}

/** VIP managers are gifts, so they do not make hiring more expensive. */
export function hireCost(state: GameState): number {
  const paid = state.managers.filter((m) => !characterOf(m).vip).length;
  return HIRING.baseCost * worldOf(state).mine.price * HIRING.costGrowth ** paid;
}

// ---------------------------------------------------------------- multipliers

export function boostProduct(state: GameState, kind: Boost['kind']): number {
  let product = 1;
  for (const b of state.boosts) if (b.kind === kind) product *= b.multiplier;
  return product;
}

const upgradeTotals = new WeakMap<string[], Partial<Record<UpgradeTarget, number>>>();

/** Combined effect of a list of owned upgrades, remembered until the list is replaced. */
function ownedEffect(owned: string[], table: OneTimeUpgrade[], target: UpgradeTarget): number {
  let totals = upgradeTotals.get(owned);
  if (!totals) {
    totals = {};
    for (const u of table) {
      if (!owned.includes(u.id)) continue;
      for (const [key, value] of Object.entries(u.effects) as [UpgradeTarget, number][]) totals[key] = (totals[key] ?? 1) * value;
    }
    upgradeTotals.set(owned, totals);
  }
  return totals[target] ?? 1;
}

/** Multiplier from everything bought in the current world, with money or with tokens. */
export function upgradeMultiplier(state: GameState, target: UpgradeTarget): number {
  const world = worldOf(state);
  return ownedEffect(state.upgrades, world.shop, target) * ownedEffect(state.grassUpgrades, world.tokenShop, target);
}

/** Earth's reward for all the Cheese ever earned. */
export function moonBonus(state: GameState): number {
  return 1 + MOON.earthBonusPerTenfold * Math.log10(1 + state.stats.moonEarned);
}

export function permanentMultiplier(state: GameState): number {
  const fromMoon = state.world === 'earth' ? moonBonus(state) : 1;
  return (1 + state.grassTokens * PRESTIGE.bonusPerToken) * (1 + state.achievements.length * ACHIEVEMENT_BONUS) * fromMoon;
}

export function incomeMultiplier(state: GameState): number {
  return permanentMultiplier(state) * upgradeMultiplier(state, 'income') * boostProduct(state, 'income');
}

export function milestoneMultiplier(level: number): number {
  return MILESTONE_MULTIPLIER ** MILESTONES.filter((m) => level >= m).length;
}

export function nextMilestone(level: number): number | undefined {
  return MILESTONES.find((m) => m > level);
}

// ---------------------------------------------------------------- stage stats

const settingsOf = (ref: StageRef) => (ref === 'elevator' ? ELEVATOR : ref === 'market' ? MARKET : SHAFT);

/** Aura moved per trip at a level, before upgrades, abilities and world differences. */
export function capacityAtLevel(ref: StageRef, level: number): number {
  const s = settingsOf(ref);
  const depth = typeof ref === 'number' ? SHAFT.capacityPerShaft ** ref : 1;
  return s.baseCapacity * depth * level * s.capacityGrowth ** (level - 1) * milestoneMultiplier(level);
}

export function capacity(state: GameState, ref: StageRef): number {
  const bought = upgradeMultiplier(state, typeof ref === 'number' ? 'shafts' : ref);
  return capacityAtLevel(ref, stageOf(state, ref).level) * worldOf(state).mine.load * bought * (activeAbility(state, ref, 'capacity')?.boost ?? 1);
}

export function speed(state: GameState, ref: StageRef): number {
  const s = settingsOf(ref);
  const fromLevel = Math.min(s.maxSpeed, 1 + s.speedPerLevel * (stageOf(state, ref).level - 1));
  const fromHustles = typeof ref === 'number' ? 1 : hustleSpeedBonus(state);
  const { mine } = worldOf(state);
  const fromWorld = ref === 'elevator' ? mine.elevatorSpeed : ref === 'market' ? mine.marketSpeed : mine.shaftSpeed;
  const total = fromLevel * fromWorld * fromHustles * boostProduct(state, 'speed') * (activeAbility(state, ref, 'speed')?.boost ?? 1);
  return Math.min(total, 1000); // keeps the simulation loops short whatever boosts pile up
}

/** Length of one trip at normal speed. */
export function cycleSeconds(ref: number | 'market'): number {
  return ref === 'market' ? MARKET.cycleSeconds : SHAFT.cycleSeconds + SHAFT.extraCyclePerShaft * ref;
}

/** Elevator round trip that stops at the first `floors` shafts, at normal speed. */
export function elevatorTripSeconds(floors: number): number {
  return floors * (2 * ELEVATOR.secondsPerFloor + ELEVATOR.loadSeconds) + ELEVATOR.unloadSeconds;
}

// ---------------------------------------------------------------- side hustles

const reached = (level: number, milestones: number[]) => milestones.filter((m) => level >= m).length;

/** Elevator and market speed multiplier earned by hustle milestones. */
export function hustleSpeedBonus(state: GameState): number {
  let count = 0;
  for (const h of state.hustles) count += reached(h.level, HUSTLE_MILESTONES);
  return 1 + count * SYNERGY.mineSpeedPerMilestone;
}

/** Hustle payout multiplier earned by digging deeper. */
export const shaftHustleBonus = (state: GameState): number => SYNERGY.hustlePerShaft ** (state.shafts.length - 1);

/** The level every hustle has reached. */
export const lowestHustle = (state: GameState): number => Math.min(...state.hustles.map((h) => h.level));

/** Seconds to fill the bar, before temporary speed boosts. */
export function hustleCycleSeconds(state: GameState, index: number): number {
  return worldOf(state).hustles[index].seconds / 2 ** reached(state.hustles[index].level, HUSTLE_MILESTONES);
}

/** Clout each time the bar fills. */
export function hustlePayout(state: GameState, index: number): number {
  const h = worldOf(state).hustles[index];
  return (
    h.payout *
    state.hustles[index].level *
    shaftHustleBonus(state) *
    EVERY_HUSTLE.multiplier ** reached(lowestHustle(state), EVERY_HUSTLE.levels) *
    upgradeMultiplier(state, 'hustles') *
    upgradeMultiplier(state, `hustle:${h.id}`) *
    incomeMultiplier(state)
  );
}

export function hustleRate(state: GameState, index: number): number {
  return (hustlePayout(state, index) * boostProduct(state, 'speed')) / hustleCycleSeconds(state, index);
}

export function hustleQuote(state: GameState, index: number, mode: BuyMode) {
  const h = worldOf(state).hustles[index];
  const base = h.baseCost * boostProduct(state, 'price');
  const { level } = state.hustles[index];
  const count = mode === 'max' ? Math.max(1, maxAffordable(base, level, state.clout, h.costGrowth)) : mode;
  const cost = bulkCost(base, level, count, h.costGrowth);
  return { count, cost, affordable: state.clout >= cost };
}

// ---------------------------------------------------------------- totals

export interface Rates {
  /** Aura per second each shaft, the elevator and the market can handle. */
  shafts: number[];
  mined: number;
  elevator: number;
  market: number;
  /** Clout per second from the mine, from the hustles, and both together. */
  mine: number;
  hustles: number;
  income: number;
  bottleneck: 'shafts' | 'elevator' | 'market';
}

/**
 * Long-run throughput. With `onlyAutomated`, stages without a manager count as
 * zero, which is what the player earns without tapping.
 */
export function rates(state: GameState, onlyAutomated = false): Rates {
  const on = (ref: StageRef) => !onlyAutomated || managerAt(state, ref) !== undefined;
  const shafts = state.shafts.map((_, i) => (on(i) ? (capacity(state, i) * speed(state, i)) / cycleSeconds(i) : 0));
  const mined = shafts.reduce((a, b) => a + b, 0);

  let elevator = 0;
  if (on('elevator')) {
    // When overloaded it fills up partway down and turns around early.
    const cap = capacity(state, 'elevator');
    const spd = speed(state, 'elevator');
    let trip = 0;
    let reach = 0;
    for (let i = 0; i < shafts.length; i++) {
      trip = elevatorTripSeconds(i + 1) / spd;
      reach += shafts[i];
      if (reach * trip >= cap) break;
    }
    elevator = cap / trip;
  }
  const market = on('market') ? (capacity(state, 'market') * speed(state, 'market')) / MARKET.cycleSeconds : 0;
  const flow = Math.min(mined, elevator, market);
  const mine = flow * CLOUT_PER_AURA * incomeMultiplier(state);
  let hustles = 0;
  state.hustles.forEach((h, i) => {
    if (h.level > 0 && (h.managed || !onlyAutomated)) hustles += hustleRate(state, i);
  });
  return {
    shafts,
    mined,
    elevator,
    market,
    mine,
    hustles,
    income: mine + hustles,
    bottleneck: flow === mined ? 'shafts' : flow === elevator ? 'elevator' : 'market',
  };
}

// ---------------------------------------------------------------- prices

export function baseCost(ref: StageRef): number {
  const s = settingsOf(ref);
  return typeof ref === 'number' ? s.baseCost * SHAFT.costPerShaft ** ref : s.baseCost;
}

/** Total price of buying `count` levels starting from `level`. */
export function bulkCost(base: number, level: number, count: number, growth = COST_GROWTH): number {
  return (base * growth ** level * (growth ** count - 1)) / (growth - 1);
}

export function maxAffordable(base: number, level: number, budget: number, growth = COST_GROWTH): number {
  const first = base * growth ** level;
  if (!(budget >= first)) return 0;
  let n = Math.max(1, Math.floor(Math.log(1 + (budget * (growth - 1)) / first) / Math.log(growth)));
  while (n > 1 && bulkCost(base, level, n, growth) > budget) n--;
  while (bulkCost(base, level, n + 1, growth) <= budget) n++;
  return n;
}

export function priceMultiplier(state: GameState, ref: StageRef): number {
  return worldOf(state).mine.price * boostProduct(state, 'price') * (1 - (activeAbility(state, ref, 'discount')?.discount ?? 0));
}

/** What the upgrade button would buy right now. */
export function upgradeQuote(state: GameState, ref: StageRef, mode: BuyMode) {
  const base = baseCost(ref) * priceMultiplier(state, ref);
  const { level } = stageOf(state, ref);
  const count = mode === 'max' ? Math.max(1, maxAffordable(base, level, state.clout)) : mode;
  const cost = bulkCost(base, level, count);
  return { count, cost, affordable: state.clout >= cost };
}

/** Price of the next shaft, or undefined when all are open. */
export function nextShaftCost(state: GameState): number | undefined {
  const n = state.shafts.length;
  return n >= SHAFT.maxShafts ? undefined : SHAFT.unlockCost * worldOf(state).mine.price * SHAFT.unlockPerShaft ** (n - 1);
}

export function grassTokensFor(runEarned: number, world: WorldId = 'earth'): number {
  const threshold = WORLDS[world].prestigeThreshold;
  if (runEarned < threshold) return 0;
  return Math.floor(PRESTIGE.baseTokens * (runEarned / threshold) ** PRESTIGE.exponent + 1e-9);
}
