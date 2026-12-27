import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EVERY_HUSTLE, GRASS_UPGRADES, HUSTLES, PRESTIGE, SHOP_UPGRADES, SYNERGY } from '../src/config.ts';
import { capacity, hustleCycleSeconds, hustlePayout, hustleQuote, incomeMultiplier, rates, speed } from '../src/core/economy.ts';
import { buyGrassUpgrade, buyHustle, buyShopUpgrade, hireHustleManager, runHustle } from '../src/core/hustles.ts';
import { touchGrass } from '../src/core/prestige.ts';
import { catchUp, deserialize, serialize } from '../src/core/save.ts';
import { simulate } from '../src/core/sim.ts';
import { newGame, newShaft } from '../src/core/state.ts';

const quiet = () => {};
const near = (a: number, b: number, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= Math.abs(b) * tolerance, `${a} is not close to ${b}`);

test('a hustle opens, pays once per tap, and repeats only with a manager', () => {
  const s = newGame();
  assert.equal(runHustle(s, 0), false);
  assert.equal(hireHustleManager(s, 0), false);
  s.clout = HUSTLES[0].baseCost;
  assert.equal(buyHustle(s, 0, 1), 1);
  assert.equal(s.clout, 0);
  simulate(s, 30, 0.1, quiet);
  assert.equal(s.clout, 0);
  assert.ok(runHustle(s, 0));
  assert.equal(runHustle(s, 0), false);
  simulate(s, 30, 0.1, quiet);
  near(s.clout, HUSTLES[0].payout);
  s.clout = HUSTLES[0].managerCost;
  assert.ok(hireHustleManager(s, 0));
  assert.equal(s.clout, 0);
  simulate(s, 30, 0.1, quiet);
  near(s.clout, HUSTLES[0].payout * 20, 0.06);
});

test('each milestone halves the timer, and long or short steps earn the same', () => {
  const s = newGame();
  s.hustles[0].level = 24;
  const slow = hustleCycleSeconds(s, 0);
  s.hustles[0].level = 25;
  assert.equal(hustleCycleSeconds(s, 0), slow / 2);
  s.hustles[0].level = 400;
  s.hustles[0].managed = true;
  const big = structuredClone(s);
  simulate(s, 600, 1 / 60, quiet);
  simulate(big, 600, 0.5, quiet);
  near(big.clout, s.clout, 1e-3);
  near(s.clout, rates(s, true).income * 600, 1e-3);
});

test('buying Max never overspends', () => {
  const s = newGame();
  for (const clout of [59, 60, 1e4, 1e9, 1e20, 1e300]) {
    s.clout = clout;
    const q = hustleQuote(s, 0, 'max');
    assert.equal(q.affordable, clout >= 60);
    if (q.affordable) assert.ok(q.cost <= clout);
  }
});

test('levelling every hustle pays a shared bonus', () => {
  const s = newGame();
  s.hustles.forEach((h) => (h.level = EVERY_HUSTLE.levels[0]));
  s.hustles[7].level--;
  const before = hustlePayout(s, 0);
  s.hustles[7].level++;
  near(hustlePayout(s, 0), before * EVERY_HUSTLE.multiplier);
});

test('mine and hustles boost each other', () => {
  const s = newGame();
  s.hustles[0].level = 24;
  const [elevator, market, shaft] = [speed(s, 'elevator'), speed(s, 'market'), speed(s, 0)];
  s.hustles[0].level = 25;
  near(speed(s, 'elevator'), elevator * (1 + SYNERGY.mineSpeedPerMilestone));
  near(speed(s, 'market'), market * (1 + SYNERGY.mineSpeedPerMilestone));
  assert.equal(speed(s, 0), shaft);
  const payout = hustlePayout(s, 0);
  s.shafts.push(newShaft());
  near(hustlePayout(s, 0), payout * SYNERGY.hustlePerShaft);
});

test('shop upgrades are bought once and change what they say', () => {
  const s = newGame();
  const spoons = SHOP_UPGRADES.find((u) => u.effects.shafts)!;
  const before = capacity(s, 0);
  assert.equal(buyShopUpgrade(s, spoons.id), false);
  s.clout = spoons.cost * 3;
  assert.ok(buyShopUpgrade(s, spoons.id));
  assert.equal(buyShopUpgrade(s, spoons.id), false);
  assert.equal(s.clout, spoons.cost * 2);
  near(capacity(s, 0), before * spoons.effects.shafts!);
});

test('spending tokens gives up their bonus but every grass upgrade can pay off', () => {
  const s = newGame();
  s.grassTokens = 10;
  const full = incomeMultiplier(s);
  assert.ok(buyGrassUpgrade(s, 'dew'));
  assert.equal(s.grassTokens, 5);
  near(incomeMultiplier(s), 1.5 * 1.75);
  assert.ok(incomeMultiplier(s) > full);
  assert.equal(buyGrassUpgrade(s, 'dew'), false);
  assert.equal(buyGrassUpgrade(s, 'photosynthesis'), false);
});

test('Touch Grass resets hustles and shop, keeps grass upgrades and their perks', () => {
  const s = newGame();
  s.runEarned = PRESTIGE.threshold;
  Object.assign(s.hustles[0], { level: 50, managed: true });
  s.upgrades = [SHOP_UPGRADES[0].id];
  s.grassUpgrades = ['dew'];
  const plain = touchGrass(s)!;
  assert.deepEqual([plain.hustles[0].level, plain.hustles[0].managed, plain.upgrades.length, plain.clout], [0, false, 0, 0]);
  assert.deepEqual(plain.grassUpgrades, ['dew']);
  s.grassUpgrades = ['lint', 'loyal'];
  const perky = touchGrass(s)!;
  assert.deepEqual([perky.hustles[0].level, perky.hustles[0].managed, perky.clout, perky.runEarned], [0, true, 1e6, 0]);
  assert.equal(touchGrass(perky), undefined);
});

test('saves made before hustles existed load and keep their progress', () => {
  const file = JSON.parse(serialize(newGame(), 5));
  for (const key of ['hustles', 'upgrades', 'grassUpgrades']) delete file.game[key];
  file.game.clout = 777;
  file.game.grassTokens = 12;
  const { state } = deserialize(JSON.stringify(file));
  assert.deepEqual([state.clout, state.grassTokens, state.hustles.length], [777, 12, HUSTLES.length]);
  assert.ok(state.hustles.every((h) => h.level === 0));
});

test('managed hustles earn while away, unmanaged ones finish at most one round', () => {
  const s = newGame();
  Object.assign(s.hustles[0], { level: 1, managed: true });
  Object.assign(s.hustles[1], { level: 1, running: true });
  near(catchUp(s, 3600).earned, (3600 / HUSTLES[0].seconds) * HUSTLES[0].payout + HUSTLES[1].payout, 1e-3);
});

test('config ids are unique and every upgrade points at something real', () => {
  const all = [...SHOP_UPGRADES, ...GRASS_UPGRADES];
  for (const list of [HUSTLES, SHOP_UPGRADES, GRASS_UPGRADES]) assert.equal(new Set(list.map((x) => x.id)).size, list.length);
  for (const u of all) {
    for (const target of Object.keys(u.effects)) {
      if (target.startsWith('hustle:')) assert.ok(HUSTLES.some((h) => `hustle:${h.id}` === target), target);
    }
  }
});
