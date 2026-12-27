/** `npm run balance [hours]`: a bot plays the game and prints when things happen. */
import { MOON, WORLDS } from '../src/config.ts';
import { grassTokensFor, rates } from '../src/core/economy.ts';
import { formatNumber, formatTime } from '../src/core/format.ts';
import { touchGrass } from '../src/core/prestige.ts';
import { newGame, newWorld } from '../src/core/state.ts';
import { travel } from '../src/core/worlds.ts';
import { playSecond, seededRandom } from './bot.ts';

/** Usage: balance.ts [hours] [moon]. With "moon", the bot starts on a fresh Moon. */
const HOURS = Number(process.argv[2] ?? 3);
const ON_MOON = process.argv[3] === 'moon';
const SEEDS = [1, 2, 3];

for (const seed of SEEDS) {
  let state = newGame();
  if (ON_MOON) {
    state.parked = newWorld('moon');
    travel(state);
  }
  const random = seededRandom(seed);
  const log: string[] = [];
  const seen = new Set<string>();
  const slowest: Record<string, number> = { shafts: 0, elevator: 0, market: 0 };
  const once = (key: string, second: number) => {
    if (seen.has(key)) return;
    seen.add(key);
    log.push(`${key} ${formatTime(second)}`);
  };
  const runs: string[] = [];
  let runStart = 0;
  let hustleShare = 0;
  for (let second = 1; second <= HOURS * 3600; second++) {
    playSecond(state, random, () => {});
    const now = rates(state);
    slowest[now.bottleneck]++;
    hustleShare += now.hustles / now.income;
    if (runs.length === 0) {
      if (state.shafts[0].level > 1 || state.elevator.level > 1 || state.market.level > 1) once('first upgrade', second);
      if (state.managers.length >= 1) once('first manager', second);
      if (state.managers.length >= 3) once('mine automated', second);
      const opened = state.hustles.filter((h) => h.level > 0).length;
      if (opened > 0) once(`hustle ${opened}`, second);
      once(`shaft ${state.shafts.length}`, second);
      if (state.runEarned >= WORLDS[state.world].prestigeThreshold) once('FIRST PRESTIGE', second);
    }
    if (!ON_MOON && state.clout >= MOON.unlockCost) once('CAN AFFORD THE MOON', second);
    // First prestige as soon as possible, later ones after an hour.
    const gain = grassTokensFor(state.runEarned, state.world);
    if (gain > 0 && (runs.length === 0 || second - runStart >= 3600)) {
      const done = `${state.shafts.length} shafts, hustles ${state.hustles.map((h) => h.level).join('/')}, ${state.upgrades.length} upgrades`;
      runs.push(`  run ${runs.length + 1}: ${formatTime(second - runStart)}, +${gain} tokens, ${done}`);
      state = touchGrass(state)!;
      runStart = second;
    }
  }
  const percent = (n: number) => `${Math.round(n / HOURS / 36)}%`;
  console.log(`\nSeed ${seed}: ${log.join(' | ')}`);
  console.log(runs.join('\n'));
  console.log(`  now: ${formatNumber(rates(state).income)}/s, ${state.shafts.length} shafts, ${formatNumber(state.grassTokens)} tokens`);
  console.log(`  hustles' share of income: ${percent(hustleShare)}. Slowest mine stage: ${Object.entries(slowest).map(([k, v]) => `${k} ${percent(v)}`).join(', ')}`);
}
