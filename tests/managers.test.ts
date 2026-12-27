import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHARACTERS, HIRING, RARITIES } from '../src/config.ts';
import { capacity, hireCost, managerAt, speed, upgradeQuote } from '../src/core/economy.ts';
import { addManager, assign, fire, hire, rollCharacter, useAbility } from '../src/core/managers.ts';
import { simulate } from '../src/core/sim.ts';
import { newGame } from '../src/core/state.ts';
import { seededRandom } from '../scripts/bot.ts';

test('there are 10 regular characters covering every rarity and ability', () => {
  const regular = CHARACTERS.filter((c) => !c.vip);
  assert.equal(regular.length, 10);
  assert.equal(new Set(CHARACTERS.map((c) => c.id)).size, CHARACTERS.length);
  assert.equal(new Set(regular.map((c) => c.rarity)).size, 4);
  assert.equal(new Set(regular.map((c) => c.ability)).size, 3);
});

test('hire odds follow the rarity weights and never give a VIP', () => {
  const random = seededRandom(7);
  const counts: Record<string, number> = {};
  for (let i = 0; i < 40_000; i++) {
    const c = rollCharacter(random);
    assert.ok(!c.vip);
    counts[c.rarity] = (counts[c.rarity] ?? 0) + 1;
  }
  const total = Object.values(RARITIES).reduce((a, r) => a + r.weight, 0);
  for (const [rarity, r] of Object.entries(RARITIES)) {
    assert.ok(Math.abs(counts[rarity] / 40_000 - r.weight / total) < 0.01, rarity);
  }
});

test('hiring costs Clout, fills the chosen stage and automates it', () => {
  const s = newGame();
  assert.equal(hire(s, 0), undefined);
  s.clout = HIRING.baseCost;
  assert.equal(hire(s, 0)!.stage, 0);
  assert.equal(s.clout, 0);
  assert.equal(hireCost(s), HIRING.baseCost * HIRING.costGrowth);
  simulate(s, 10, 0.1, () => {});
  assert.ok(s.shafts[0].bin > 0);
});

test('moving a manager swaps places, letting one go lowers the next price', () => {
  const s = newGame();
  const a = addManager(s, 'waffle', 0);
  const b = addManager(s, 'vendguin', 'market');
  assign(s, a.id, 'market');
  assert.equal(managerAt(s, 'market'), a);
  assert.equal(managerAt(s, 0), b);
  assert.ok(fire(s, b.id));
  assert.equal(hireCost(s), HIRING.baseCost * HIRING.costGrowth);
  const vip = addManager(s, 'pickleflamingo');
  assert.equal(hireCost(s), HIRING.baseCost * HIRING.costGrowth);
  assert.equal(fire(s, vip.id), false);
});

test('each ability does its job, runs out, and cools down', () => {
  const s = newGame();
  const base = { speed: speed(s, 0), capacity: capacity(s, 'elevator'), cost: upgradeQuote(s, 'market', 1).cost };
  const fast = addManager(s, 'waffle', 0);
  const strong = addManager(s, 'vendguin', 'elevator');
  const cheap = addManager(s, 'snailbox', 'market');
  for (const m of [fast, strong, cheap]) assert.ok(useAbility(m));
  assert.equal(speed(s, 0), base.speed * 2);
  assert.equal(capacity(s, 'elevator'), base.capacity * 2);
  assert.ok(Math.abs(upgradeQuote(s, 'market', 1).cost - base.cost * 0.8) < 1e-9);
  assert.equal(useAbility(fast), false);
  simulate(s, RARITIES.mid.seconds + 1, 0.1, () => {});
  assert.equal(speed(s, 0), base.speed);
  assert.equal(useAbility(fast), false);
  simulate(s, RARITIES.mid.cooldown, 0.1, () => {});
  assert.ok(useAbility(fast));
});
