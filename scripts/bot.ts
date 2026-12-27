/** A decent, slightly impatient player, used to check the game's pacing. */
import { HUSTLE_MILESTONES } from '../src/config.ts';
import { allStages, bulkCost, hireCost, hustleQuote, hustleRate, managerAt, nextShaftCost, rates, upgradeQuote } from '../src/core/economy.ts';
import { buyHustle, buyShopUpgrade, hireHustleManager, runHustle } from '../src/core/hustles.ts';
import { hire, useAbility } from '../src/core/managers.ts';
import { buyUpgrade, unlockShaft } from '../src/core/shop.ts';
import { tap, tick } from '../src/core/sim.ts';
import { worldOf, type Emit, type GameState, type StageRef } from '../src/core/state.ts';

/** Repeatable random numbers, so two runs can be compared. */
export function seededRandom(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Offer = { cost: number; value: number; buy: () => boolean };

/** Income if every stage had a manager, after applying a temporary change. */
function incomeWith(state: GameState, change: () => void, undo: () => void): number {
  change();
  const { income } = rates(state);
  undo();
  return income;
}

function offers(state: GameState, useHustles: boolean): Offer[] {
  const now = rates(state);
  const stages: StageRef[] = now.bottleneck === 'shafts' ? [...state.shafts.keys()] : [now.bottleneck];
  const list = stages.map((ref): Offer => {
    const { cost } = upgradeQuote(state, ref, 1);
    const stage = typeof ref === 'number' ? state.shafts[ref] : state[ref];
    const gain = incomeWith(state, () => stage.level++, () => stage.level--) - now.income;
    return { cost, value: gain / cost, buy: () => buyUpgrade(state, ref, 1) > 0 };
  });
  const dig = nextShaftCost(state);
  if (dig !== undefined) {
    // A new shaft pays off through its upgrades, so look a few levels ahead.
    const probe = { level: 10, bin: 0, running: false, progress: 0 };
    const mined = incomeWith(state, () => state.shafts.push(probe), () => state.shafts.pop());
    const gain = Math.max(mined - now.income, now.mine * 0.5);
    list.push({ cost: dig, value: gain / (dig * 2), buy: () => unlockShaft(state) });
  }
  if (!useHustles) return list.sort((a, b) => b.value - a.value);

  const opened = state.hustles.filter((h) => h.level > 0).length;
  state.hustles.forEach((h, i) => {
    if (i > opened) return; // the game only shows the next one
    const grow = (levels: number, cost: number): Offer => {
      const gain = incomeWith(state, () => (h.level += levels), () => (h.level -= levels)) - now.income;
      return {
        cost,
        value: gain / cost,
        buy: () => {
          for (let k = 0; k < levels; k++) if (!buyHustle(state, i, 1)) return k > 0;
          return true;
        },
      };
    };
    const { cost } = hustleQuote(state, i, 1);
    list.push(grow(1, cost));
    const next = HUSTLE_MILESTONES.find((m) => m > h.level);
    if (h.level > 0 && next) list.push(grow(next - h.level, bulkCost(worldOf(state).hustles[i].baseCost, h.level, next - h.level, worldOf(state).hustles[i].costGrowth)));
    // Without a manager the player forgets to tap about half the time.
    if (h.level > 0 && !h.managed) {
      const { managerCost } = worldOf(state).hustles[i];
      list.push({ cost: managerCost, value: (hustleRate(state, i) * 0.5) / managerCost, buy: () => hireHustleManager(state, i) });
    }
  });
  for (const u of worldOf(state).shop) {
    if (state.upgrades.includes(u.id) || u.cost > (state.clout + now.income) * 100) continue;
    const { upgrades } = state;
    const gain = incomeWith(state, () => (state.upgrades = [...upgrades, u.id]), () => (state.upgrades = upgrades)) - now.income;
    list.push({ cost: u.cost, value: gain / u.cost, buy: () => buyShopUpgrade(state, u.id) });
  }
  return list.filter((o) => o.value > 0).sort((a, b) => b.value - a.value);
}

/** Plays one second: a few taps, then sensible purchases. */
export function playSecond(state: GameState, random: () => number, emit: Emit, useHustles = true): void {
  let taps = 2;
  for (const ref of allStages(state)) {
    if (taps > 0 && !managerAt(state, ref) && tap(state, ref) === 'started') taps--;
  }
  for (let i = state.hustles.length - 1; i >= 0; i--) if (taps > 0 && !state.hustles[i].managed && runHustle(state, i)) taps--;
  for (let i = 0; i < 4; i++) tick(state, 0.25, emit);
  state.managers.forEach(useAbility);

  const empty = allStages(state).find((ref) => !managerAt(state, ref));
  for (let bought = 0; bought < 4; bought++) {
    const income = Math.max(rates(state, true).income, rates(state).income * 0.3);
    const wait = (cost: number) => (cost - state.clout) / income;
    if (empty !== undefined && !managerAt(state, empty)) {
      if (hire(state, empty, random)) continue;
      if (wait(hireCost(state)) < 45) return; // almost there: save up
    }
    const list = offers(state, useHustles);
    if (list[0] && wait(list[0].cost) > 0 && wait(list[0].cost) < 60) return;
    if (!list.some((o) => o.cost <= state.clout && o.buy())) return;
  }
}
