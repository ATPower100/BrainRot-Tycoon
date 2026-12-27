import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OFFLINE } from '../src/config.ts';
import { rates } from '../src/core/economy.ts';
import { addManager } from '../src/core/managers.ts';
import { SAVE_VERSION, SaveError, catchUp, deserialize, exportSave, importSave, serialize } from '../src/core/save.ts';
import { addBoost, simulate } from '../src/core/sim.ts';
import { newGame, type GameState } from '../src/core/state.ts';
import { playSecond, seededRandom } from '../scripts/bot.ts';

function played(seconds: number): GameState {
  const s = newGame();
  const random = seededRandom(5);
  for (let i = 0; i < seconds; i++) playSecond(s, random, () => {});
  return s;
}

function automated(): GameState {
  const s = newGame();
  for (const ref of [0, 'elevator', 'market'] as const) addManager(s, 'waffle', ref);
  return s;
}

test('a save round-trips exactly, including through export text', () => {
  const s = played(900);
  addBoost(s, { id: 'x', label: '🌀 Emoji boost', kind: 'income', multiplier: 3, secondsLeft: 9 });
  s.achievements = ['first-clout'];
  const back = importSave(`  ${exportSave(s, 1234).replace(/(.{70})/g, '$1\n')}  `);
  assert.equal(back.savedAt, 1234);
  // Manager ids are renumbered on load; everything else must match.
  s.managers.forEach((m, i) => (m.id = i + 1));
  s.nextManagerId = s.managers.length + 1;
  assert.deepEqual(back.state, s);
});

test('garbage is refused with a SaveError, never another crash', () => {
  const bad = ['', 'null', '[]', '{}', '42', '{"version":1}', '{"version":1,"game":{}}', '{"version":0,"game":{"shafts":[{}]}}', '{"version":1,"game":{"shafts":[]}}', '{"vers'];
  for (const text of bad) assert.throws(() => deserialize(text), SaveError, text);
  for (const text of ['hello!', '%%%', 'aGVsbG8=', '']) assert.throws(() => importSave(text), SaveError, text);
  assert.throws(() => deserialize(serialize(newGame(), 0).replace(`"version":${SAVE_VERSION}`, '"version":99')), /newer/);
});

test('damaged fields are repaired and the game keeps running', () => {
  const random = seededRandom(11);
  const junk = [null, -5, 1e999, 'x', [], {}, true, undefined, NaN, 1e308];
  const base = JSON.parse(serialize(played(600), 0));
  for (let i = 0; i < 400; i++) {
    const file = structuredClone(base);
    for (let k = 0; k < 6; k++) corrupt(file.game, random, junk);
    let state: GameState;
    try {
      state = deserialize(JSON.stringify(file)).state;
    } catch (error) {
      assert.ok(error instanceof SaveError);
      continue;
    }
    simulate(state, 30, 0.5, () => {});
    assert.ok(Number.isFinite(state.clout) && state.clout >= 0);
    assert.ok(Number.isFinite(rates(state).income));
  }
});

function corrupt(node: any, random: () => number, junk: unknown[]): void {
  const keys = Object.keys(node);
  if (keys.length === 0) return;
  const key = keys[Math.floor(random() * keys.length)];
  if (typeof node[key] === 'object' && node[key] !== null && random() < 0.7) corrupt(node[key], random, junk);
  else node[key] = junk[Math.floor(random() * junk.length)];
}

test('offline earnings match online play and stop at 8 hours', () => {
  const online = automated();
  const offline = structuredClone(online);
  simulate(online, 3600, 0.1, () => {});
  const result = catchUp(offline, 3600);
  assert.ok(Math.abs(result.earned / (online.clout * OFFLINE.efficiency) - 1) < 0.03);

  const eight = catchUp(automated(), 8 * 3600);
  const twenty = catchUp(automated(), 20 * 3600);
  assert.equal(eight.capped, false);
  assert.equal(twenty.capped, true);
  assert.equal(twenty.counted, 8 * 3600);
  assert.equal(twenty.earned, eight.earned);
});

test('the bigger steps used for a full 8 hours stay accurate', () => {
  const exact = played(1200);
  const quick = structuredClone(exact);
  const before = exact.clout;
  simulate(exact, 8 * 3600, 0.1, () => {});
  assert.ok(Math.abs(catchUp(quick, 8 * 3600).earned / (exact.clout - before) - 1) < 0.01);
});

test('nothing is earned offline without managers, or when the clock goes backwards', () => {
  assert.equal(catchUp(newGame(), 3600).earned, 0);
  assert.equal(catchUp(automated(), -3600).earned, 0);
});

test('catching up 8 hours with 20 shafts is quick', () => {
  const s = automated();
  while (s.shafts.length < 20) s.shafts.push({ level: 50, bin: 0, running: false, progress: 0 });
  while (s.managers.length < 22) addManager(s, 'waffle');
  const start = performance.now();
  catchUp(s, 8 * 3600);
  assert.ok(performance.now() - start < 1500);
});
