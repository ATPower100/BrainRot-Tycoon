import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { CHARACTERS, EVENTS, PRESTIGE, SECRET_CODES, type SecretCode } from '../src/config.ts';
import { ACHIEVEMENT_IDS } from '../src/core/achievement-ids.ts';
import { ACHIEVEMENTS, checkAchievements } from '../src/core/achievements.ts';
import { hashCode, redeem } from '../src/core/codes.ts';
import { unlockEverything } from '../src/core/dev.ts';
import { grassTokensFor, incomeMultiplier, rates, upgradeQuote } from '../src/core/economy.ts';
import { catchDuck, tickEvents, triggerEvent } from '../src/core/events.ts';
import { addManager } from '../src/core/managers.ts';
import { touchGrass } from '../src/core/prestige.ts';
import { deserialize, serialize } from '../src/core/save.ts';
import { sha256 } from '../src/core/sha256.ts';
import { simulate, tick } from '../src/core/sim.ts';
import { newGame } from '../src/core/state.ts';
import { seededRandom } from '../scripts/bot.ts';

const quiet = () => {};

test('prestige needs the threshold, pays more for bigger runs, and keeps the right things', () => {
  assert.equal(grassTokensFor(PRESTIGE.threshold * 0.999), 0);
  assert.equal(grassTokensFor(PRESTIGE.threshold), PRESTIGE.baseTokens);
  assert.ok(grassTokensFor(PRESTIGE.threshold * 1e6) > PRESTIGE.baseTokens * 2);
  const s = newGame();
  assert.equal(touchGrass(s), undefined);
  s.clout = 1e14;
  s.runEarned = PRESTIGE.threshold;
  s.shafts[0].level = 90;
  s.goldTheme = true;
  s.redeemed['a'.repeat(64)] = 1;
  s.achievements = ['taps'];
  addManager(s, 'waffle');
  addManager(s, 'pickleflamingo');
  const next = touchGrass(s)!;
  assert.deepEqual([next.clout, next.runEarned, next.shafts.length, next.shafts[0].level], [0, 0, 1, 1]);
  assert.deepEqual(next.managers.map((m) => m.characterId), ['pickleflamingo']);
  assert.equal(next.stats.prestiges, 1);
  assert.ok(next.goldTheme && next.redeemed['a'.repeat(64)] === 1);
  const expected = (1 + PRESTIGE.baseTokens * PRESTIGE.bonusPerToken) * 1.02;
  assert.ok(Math.abs(incomeMultiplier(next) - expected) < 1e-9);
});

test('there are 15 achievements, each awarded once', () => {
  assert.equal(ACHIEVEMENT_IDS.length, 15);
  assert.deepEqual(Object.keys(ACHIEVEMENTS).sort(), [...ACHIEVEMENT_IDS].sort());
  const s = newGame();
  checkAchievements(s, quiet);
  assert.equal(s.achievements.length, 0);
  Object.assign(s.stats, { totalEarned: 1e16, taps: 100, hires: 10, ducks: 5, prestiges: 1 });
  s.shafts = Array.from({ length: 20 }, () => ({ level: 100, bin: 0, running: false, progress: 0 }));
  addManager(s, 'slothrocket');
  let shown = 0;
  checkAchievements(s, () => shown++);
  checkAchievements(s, () => shown++);
  assert.equal(shown, 15);
});

test('Aura Surge triples income and ends on time', () => {
  const s = newGame();
  triggerEvent(s, 'surge', quiet);
  assert.equal(incomeMultiplier(s), 3);
  simulate(s, 29.5, 0.1, quiet);
  assert.equal(incomeMultiplier(s), 3);
  simulate(s, 1, 0.1, quiet);
  assert.equal(incomeMultiplier(s), 1);
});

test('events arrive every few minutes and all kinds show up', () => {
  const s = newGame();
  const random = seededRandom(3);
  const titles: string[] = [];
  const hours = 20;
  for (let t = 0; t < hours * 3600; t++) tickEvents(s, 1, (e) => e.type === 'random' && titles.push(e.title), random);
  const average = (hours * 3600) / titles.length;
  assert.ok(average > EVENTS.minGapSeconds && average < EVENTS.maxGapSeconds);
  assert.equal(new Set(titles).size, 5);
});

test('the duck pays once', () => {
  const s = newGame();
  triggerEvent(s, 'duck', quiet);
  assert.equal(catchDuck(s), EVENTS.minimumPayout);
  assert.equal(catchDuck(s), 0);
  triggerEvent(s, 'sale', quiet);
  assert.ok(Math.abs(upgradeQuote(s, 0, 1).cost - 8 * 1.15 * EVENTS.sale.multiplier) < 1e-9);
});

test('sha256 agrees with Node for many lengths', () => {
  for (let n = 0; n < 200; n++) {
    const text = 'aé✓'.repeat(n).slice(0, n);
    assert.equal(sha256(text), createHash('sha256').update(text).digest('hex'));
  }
});

test('codes ignore capitals and spaces, respect one-time use, and survive saving', () => {
  const code: SecretCode = { hash: hashCode('unit test'), reward: { type: 'clout', amount: 500 }, message: '', oneTime: true };
  const s = newGame();
  assert.equal(redeem(s, '   ', 0, [code]).status, 'blank');
  assert.equal(redeem(s, 'unit tset', 0, [code]).status, 'wrong');
  assert.equal(s.clout, 0);
  assert.equal(redeem(s, '  UnIt   TEST ', 0, [code]).status, 'ok');
  assert.equal(s.clout, 500);
  const reloaded = deserialize(serialize(s, 0)).state;
  assert.equal(redeem(reloaded, 'unittest', 0, [code]).status, 'used');
  assert.equal(redeem(s, 'unittest', 0, [{ ...code, oneTime: false }]).status, 'ok');
});

test('codes work through their last day and then expire', () => {
  const code: SecretCode = { hash: hashCode('x'), reward: { type: 'goldTheme' }, message: '', oneTime: false, expires: '2030-06-15' };
  assert.equal(redeem(newGame(), 'x', new Date(2030, 5, 15, 23, 59).getTime(), [code]).status, 'ok');
  assert.equal(redeem(newGame(), 'x', new Date(2030, 5, 16, 0, 1).getTime(), [code]).status, 'expired');
});

test('every code in config is well formed', () => {
  assert.ok(SECRET_CODES.length >= 5);
  assert.equal(new Set(SECRET_CODES.map((c) => c.hash)).size, SECRET_CODES.length);
  for (const c of SECRET_CODES) {
    assert.match(c.hash, /^[0-9a-f]{64}$/);
    if (c.expires) assert.match(c.expires, /^\d{4}-\d{2}-\d{2}$/);
    const { reward } = c;
    if (reward.type === 'manager') assert.ok(CHARACTERS.some((x) => x.id === reward.characterId));
  }
});

test('unlock everything, max levels and huge balances stay finite', () => {
  const s = newGame();
  unlockEverything(s);
  assert.equal(s.shafts.length, 20);
  s.clout = 1e300;
  for (const ref of [0, 19, 'elevator', 'market'] as const) {
    const { count } = upgradeQuote(s, ref, 'max');
    assert.ok(count > 1000 && Number.isFinite(count));
    (typeof ref === 'number' ? s.shafts[ref] : s[ref]).level += count;
  }
  for (let i = 0; i < 500; i++) tick(s, 0.5, quiet);
  assert.ok(Number.isFinite(s.clout) && Number.isFinite(rates(s).income));
});
