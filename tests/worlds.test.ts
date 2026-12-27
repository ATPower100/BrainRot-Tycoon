import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHARACTERS, MOON, SHAFT, WORLDS, type SecretCode } from '../src/config.ts';
import { WORLD_TEXT, shaftTheme } from '../src/content.ts';
import { hashCode, redeem } from '../src/core/codes.ts';
import { incomeMultiplier, rates } from '../src/core/economy.ts';
import { buyHustle, buyShopUpgrade } from '../src/core/hustles.ts';
import { addManager } from '../src/core/managers.ts';
import { touchGrass } from '../src/core/prestige.ts';
import { catchUp, deserialize, serialize } from '../src/core/save.ts';
import { addBoost, simulate } from '../src/core/sim.ts';
import { newGame, newWorld, worldOf, type GameState } from '../src/core/state.ts';
import { travel, unlockMoon } from '../src/core/worlds.ts';
import { seededRandom } from '../scripts/bot.ts';

const quiet = () => {};
const near = (a: number, b: number, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= Math.abs(b) * tolerance, `${a} is not close to ${b}`);

/** A game with one managed hustle on each world, standing on Earth. */
function bothWorlds(): GameState {
  const s = newGame();
  s.parked = newWorld('moon');
  Object.assign(s.hustles[0], { level: 10, managed: true });
  Object.assign(s.parked.hustles[0], { level: 10, managed: true });
  return s;
}

test('the rocket is paid once, and travel needs it', () => {
  const s = newGame();
  assert.equal(travel(s), false);
  s.clout = MOON.unlockCost - 1e6;
  assert.equal(unlockMoon(s), false);
  s.clout = MOON.unlockCost * 2;
  assert.ok(unlockMoon(s));
  assert.equal(s.clout, MOON.unlockCost);
  assert.equal(unlockMoon(s), false);
  assert.ok(travel(s));
  assert.deepEqual([s.world, s.clout, s.parked!.clout], ['moon', 0, MOON.unlockCost]);
  assert.ok(travel(s));
  assert.deepEqual([s.world, s.clout], ['earth', MOON.unlockCost]);
});

test('both worlds earn at once, into separate piles', () => {
  const s = bothWorlds();
  simulate(s, 600, 0.25, quiet);
  assert.ok(s.clout > 0 && s.parked!.clout > 0);
  near(s.stats.totalEarned, s.clout);
  near(s.stats.moonEarned, s.parked!.clout);
});

test('it does not matter which world you stand on', () => {
  const a = bothWorlds();
  const b = bothWorlds();
  travel(b);
  for (const s of [a, b]) simulate(s, 900, 0.5, quiet);
  travel(b);
  near(b.clout, a.clout, 1e-3);
  near(b.parked!.clout, a.parked!.clout, 1e-3);
});

test('events from the other world stay silent, and shared boosts tick once', () => {
  const s = bothWorlds();
  s.hustles[0].managed = false;
  let events = 0;
  addBoost(s, { id: 'x', label: '', kind: 'income', multiplier: 2, secondsLeft: 10 });
  simulate(s, 9, 0.25, () => events++);
  assert.equal(events, 0);
  assert.equal(s.boosts.length, 1);
  simulate(s, 2, 0.25, quiet);
  assert.equal(s.boosts.length, 0);
});

test('Cheese boosts Clout but not itself', () => {
  const s = bothWorlds();
  const before = incomeMultiplier(s);
  s.stats.moonEarned = 1e10;
  near(incomeMultiplier(s), before * (1 + 10 * MOON.earthBonusPerTenfold), 1e-6);
  travel(s);
  near(incomeMultiplier(s), 1);
});

test('each world sells its own things', () => {
  const s = bothWorlds();
  travel(s);
  s.clout = 1e30;
  assert.equal(buyShopUpgrade(s, WORLDS.earth.shop[0].id), false);
  const before = rates(s, true).hustles;
  assert.ok(buyShopUpgrade(s, WORLDS.moon.shop[0].id));
  near(rates(s, true).hustles, before * 3);
  assert.equal(buyHustle(s, 1, 1), 1);
  assert.equal(s.parked!.hustles[1].level, 0);
});

test('prestige resets only the world you are on', () => {
  const s = bothWorlds();
  s.parked!.clout = 555;
  s.runEarned = WORLDS.earth.prestigeThreshold;
  const earthReset = touchGrass(s)!;
  assert.deepEqual([earthReset.world, earthReset.hustles[0].level, earthReset.parked!.hustles[0].level, earthReset.parked!.clout], ['earth', 0, 10, 555]);

  const m = bothWorlds();
  travel(m);
  m.runEarned = WORLDS.moon.prestigeThreshold;
  const moonReset = touchGrass(m)!;
  assert.deepEqual([moonReset.world, moonReset.hustles[0].level, moonReset.parked!.hustles[0].level], ['moon', 0, 10]);
  assert.ok(moonReset.grassTokens > 0);
  assert.equal(moonReset.parked!.grassTokens, 0);
});

test('codes pay out on Earth even when used on the Moon', () => {
  const code: SecretCode = { hash: hashCode('t'), reward: { type: 'clout', amount: 500 }, message: '', oneTime: true };
  const vip: SecretCode = { hash: hashCode('v'), reward: { type: 'manager', characterId: CHARACTERS.find((c) => c.vip)!.id }, message: '', oneTime: true };
  const s = bothWorlds();
  travel(s);
  for (const word of ['t', 'v']) assert.equal(redeem(s, word, 0, [code, vip]).status, 'ok');
  assert.deepEqual([s.world, s.clout, s.managers.length], ['moon', 0, 0]);
  assert.deepEqual([s.parked!.clout, s.parked!.managers.length], [500, 1]);
});

test('offline time pays both worlds', () => {
  const s = bothWorlds();
  const online = structuredClone(s);
  const away = catchUp(s, 7200);
  simulate(online, 7200, 0.1, quiet);
  near(away.earned, online.clout, 1e-3);
  near(away.earnedElsewhere, online.parked!.clout, 1e-3);
});

test('saves keep both worlds, from either side', () => {
  const s = bothWorlds();
  addManager(s, 'waffle', 0);
  for (let i = 0; i < 2; i++) {
    travel(s);
    simulate(s, 100, 0.25, quiet);
    assert.deepEqual(deserialize(serialize(s, 1)).state, s);
  }
});

test('Earth-only saves load, and a broken Moon is replaced instead of crashing', () => {
  const old = JSON.parse(serialize(newGame(), 1));
  delete old.game.world;
  delete old.game.parked;
  delete old.game.stats.moonEarned;
  const loaded = deserialize(JSON.stringify(old)).state;
  assert.deepEqual([loaded.world, loaded.parked, loaded.stats.moonEarned], ['earth', null, 0]);

  const random = seededRandom(4);
  const junk = [null, -1, 'x', [], {}, 1e999, true];
  const base = JSON.parse(serialize(bothWorlds(), 1));
  for (const key of Object.keys(base.game.parked)) {
    for (const value of junk) {
      const file = structuredClone(base);
      file.game.parked[key] = value;
      if (random() < 0.3) file.game.world = 'moon';
      const { state } = deserialize(JSON.stringify(file));
      simulate(state, 60, 0.5, quiet);
      travel(state);
      assert.ok(Number.isFinite(rates(state).income) && Number.isFinite(state.clout));
    }
  }
});

test('8 hours away with two full worlds is quick', () => {
  const s = bothWorlds();
  for (let i = 0; i < 2; i++) {
    while (s.shafts.length < SHAFT.maxShafts) s.shafts.push({ level: 50, bin: 0, running: false, progress: 0 });
    while (s.managers.length < 22) addManager(s, 'waffle');
    s.hustles.forEach((h) => Object.assign(h, { level: 400, managed: true }));
    s.upgrades = worldOf(s).shop.map((u) => u.id);
    travel(s);
  }
  const start = performance.now();
  catchUp(s, 8 * 3600);
  assert.ok(performance.now() - start < 3000);
});

test('both worlds are fully named and ids never collide', () => {
  for (const world of ['earth', 'moon'] as const) {
    for (let i = 0; i < SHAFT.maxShafts; i++) assert.ok(shaftTheme(i, world).name);
    assert.ok(WORLD_TEXT[world].currency);
    assert.ok(WORLDS[world].shop.length >= 24);
  }
  for (const key of ['hustles', 'shop', 'tokenShop'] as const) {
    const ids = [...WORLDS.earth[key], ...WORLDS.moon[key]].map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length);
  }
  for (const { hustles, shop, tokenShop } of Object.values(WORLDS)) {
    for (const u of [...shop, ...tokenShop]) {
      for (const t of Object.keys(u.effects)) if (t.startsWith('hustle:')) assert.ok(hustles.some((h) => t === `hustle:${h.id}`), t);
    }
  }
});
