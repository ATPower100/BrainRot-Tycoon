import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COST_GROWTH, SHAFT } from '../src/config.ts';
import {
  allStages,
  baseCost,
  bulkCost,
  capacityAtLevel,
  maxAffordable,
  milestoneMultiplier,
  nextShaftCost,
  rates,
  upgradeQuote,
} from '../src/core/economy.ts';
import { formatNumber, formatTime } from '../src/core/format.ts';
import { buyUpgrade, unlockShaft } from '../src/core/shop.ts';
import { simulate, tap, tick } from '../src/core/sim.ts';
import { newGame, type GameState } from '../src/core/state.ts';

const near = (a: number, b: number, tolerance = 1e-9) =>
  assert.ok(Math.abs(a - b) <= Math.abs(b) * tolerance, `${a} is not close to ${b}`);

/** Puts a manager on every stage without touching any other rule. */
export function automate(state: GameState): GameState {
  for (const stage of allStages(state)) {
    state.managers.push({ id: state.nextManagerId++, characterId: 'waffle', stage, activeLeft: 0, cooldownLeft: 0 });
  }
  return state;
}

test('numbers format with K, M, B, T, aa, ab...', () => {
  const cases: [number, string][] = [
    [0, '0'], [9.25, '9.2'], [999, '999'], [1000, '1.0K'], [1500, '1.5K'], [2.3e6, '2.3M'], [4.1e9, '4.1B'],
    [7.8e12, '7.8T'], [1e15, '1.0aa'], [1e18, '1.0ab'], [1e90, '1.0az'], [1e93, '1.0ba'], [999_999, '999.9K'],
  ];
  for (const [value, expected] of cases) assert.equal(formatNumber(value), expected);
  assert.equal(formatNumber(999_999, 'up'), '1.0M');
  assert.equal(formatNumber(999.5, 'up'), '1.0K');
  assert.equal(formatNumber(1e300).length > 3, true);
  assert.equal(formatTime(3661), '1h 1m');
});

test('upgrade cost is baseCost * 1.15^level, and bulk cost is the sum of single costs', () => {
  const base = baseCost(0);
  let sum = 0;
  for (let level = 1; level <= 40; level++) {
    near(bulkCost(base, level, 1), base * 1.15 ** level);
    sum += base * COST_GROWTH ** level;
  }
  near(bulkCost(base, 1, 40), sum);
});

test('Max buys as many levels as possible and never overspends', () => {
  for (const budget of [0, 9, 9.2, 500, 1e6, 1e15, 1e40, 1e300]) {
    for (const level of [1, 10, 99, 400]) {
      const n = maxAffordable(8, level, budget);
      if (n > 0) assert.ok(bulkCost(8, level, n) <= budget);
      assert.ok(bulkCost(8, level, n + 1) > budget);
    }
  }
});

test('output doubles exactly at levels 10, 25, 50 and 100', () => {
  assert.deepEqual([9, 10, 24, 25, 49, 50, 99, 100, 500].map(milestoneMultiplier), [1, 2, 2, 4, 4, 8, 8, 16, 16]);
  near(capacityAtLevel(0, 10), SHAFT.baseCapacity * 10 * SHAFT.capacityGrowth ** 9 * 2);
});

test('buying takes the quoted price and refuses when broke', () => {
  const s = newGame();
  assert.equal(buyUpgrade(s, 0, 1), 0);
  assert.equal(s.shafts[0].level, 1);
  s.clout = 1000;
  const { cost } = upgradeQuote(s, 0, 10);
  assert.equal(buyUpgrade(s, 0, 10), 10);
  near(s.clout, 1000 - cost);
  assert.equal(s.shafts[0].level, 11);
});

test('shafts open one at a time up to 20, each pricier than the last', () => {
  const s = newGame();
  assert.equal(unlockShaft(s), false);
  let previous = 0;
  while (nextShaftCost(s) !== undefined) {
    const cost = nextShaftCost(s)!;
    assert.ok(cost > previous * 2);
    previous = cost;
    s.clout = cost;
    assert.ok(unlockShaft(s));
    assert.equal(s.clout, 0);
  }
  assert.equal(s.shafts.length, 20);
  s.clout = 1e300;
  assert.equal(unlockShaft(s), false);
});

test('without managers nothing moves until tapped, and one tap runs one trip', () => {
  const s = newGame();
  simulate(s, 60, 0.1, () => {});
  assert.equal(s.shafts[0].bin, 0);
  assert.equal(tap(s, 'elevator'), 'empty');
  assert.equal(tap(s, 0), 'started');
  assert.equal(tap(s, 0), 'busy');
  simulate(s, 20, 0.1, () => {});
  assert.equal(s.shafts[0].bin, 10);
  assert.equal(tap(s, 'elevator'), 'started');
  simulate(s, 20, 0.1, () => {});
  assert.equal(s.depot, 10);
  assert.equal(tap(s, 'market'), 'started');
  simulate(s, 20, 0.1, () => {});
  assert.equal(s.clout, 10);
});

test('Aura is never created or lost between stages', () => {
  const s = automate(newGame());
  s.clout = 1e9;
  while (s.shafts.length < 6) unlockShaft(s);
  let mined = 0;
  let sold = 0;
  simulate(s, 600, 0.1, (e) => {
    if (e.type === 'mined') mined += e.amount;
    if (e.type === 'sold') sold += e.amount;
  });
  const inside = s.shafts.reduce((a, x) => a + x.bin, 0) + s.elevator.load + s.depot + s.market.carrying;
  near(sold + inside, mined, 1e-6);
});

test('any stage can be the bottleneck, and the predicted rate matches a real run', () => {
  const setups: [string, number, number, number][] = [
    ['shafts', 1, 60, 60],
    ['elevator', 60, 1, 60],
    ['market', 60, 60, 1],
  ];
  for (const [expected, shaft, elevator, market] of setups) {
    const s = newGame();
    s.shafts = [1, 2, 3, 4].map(() => ({ level: shaft, bin: 0, running: false, progress: 0 }));
    s.elevator.level = elevator;
    s.market.level = market;
    automate(s);
    const predicted = rates(s);
    assert.equal(predicted.bottleneck, expected);
    simulate(s, 600, 0.1, () => {});
    const before = s.clout;
    simulate(s, 3600, 0.1, () => {});
    near((s.clout - before) / 3600, predicted.income, 0.12);
  }
});

test('step size barely changes the result', () => {
  const run = (step: number) => {
    const s = automate(newGame());
    simulate(s, 3600, step, () => {});
    return s.clout;
  };
  near(run(0.5), run(1 / 60), 0.03);
});

test('zero, negative and NaN time are ignored', () => {
  const s = automate(newGame());
  const before = JSON.stringify(s);
  for (const dt of [0, -5, NaN]) tick(s, dt, () => {});
  assert.equal(JSON.stringify(s), before);
});
