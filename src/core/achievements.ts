import { ACHIEVEMENT_IDS } from './achievement-ids.ts';
import { characterOf } from './economy.ts';
import type { Emit, GameState } from './state.ts';

export interface Achievement {
  icon: string;
  name: string;
  goal: string;
  done(state: GameState): boolean;
}

const bestLevel = (s: GameState) => Math.max(s.elevator.level, s.market.level, ...s.shafts.map((x) => x.level));

export const ACHIEVEMENTS: Record<string, Achievement> = {
  'first-clout': { icon: '🍼', name: "Baby's First Clout", goal: 'Earn any Clout', done: (s) => s.stats.totalEarned > 0 },
  taps: { icon: '👆', name: 'Finger of Destiny', goal: 'Tap 100 trips by hand', done: (s) => s.stats.taps >= 100 },
  'level-10': { icon: '🔟', name: 'Double Digits, Double Trouble', goal: 'Get any stage to level 10', done: (s) => bestLevel(s) >= 10 },
  'level-50': { icon: '🧗', name: 'Suspiciously Good', goal: 'Get any stage to level 50', done: (s) => bestLevel(s) >= 50 },
  'level-100': { icon: '💯', name: 'Certified Unit', goal: 'Get any stage to level 100', done: (s) => bestLevel(s) >= 100 },
  'hire-1': { icon: '🤝', name: 'Delegation Nation', goal: 'Hire a manager', done: (s) => s.stats.hires >= 1 },
  'hire-10': { icon: '🏢', name: 'Too Many Bosses', goal: 'Hire 10 managers in total', done: (s) => s.stats.hires >= 10 },
  goated: {
    icon: '🐐',
    name: 'Nap Time Is Over',
    goal: 'Hire a Goated manager',
    done: (s) => s.managers.some((m) => characterOf(m).rarity === 'goated' && !characterOf(m).vip),
  },
  'shafts-5': { icon: '🕳️', name: 'Hole Enthusiast', goal: 'Open 5 shafts', done: (s) => s.shafts.length >= 5 },
  'shafts-10': { icon: '🐹', name: 'Professional Mole', goal: 'Open 10 shafts', done: (s) => s.shafts.length >= 10 },
  'shafts-20': { icon: '🌋', name: 'Planet Swiss Cheese', goal: 'Open all 20 shafts', done: (s) => s.shafts.length >= 20 },
  million: { icon: '💸', name: 'Mildly Famous', goal: 'Earn 1.0M Clout in total', done: (s) => s.stats.totalEarned >= 1e6 },
  quadrillion: { icon: '👑', name: 'Known by Pigeons Worldwide', goal: 'Earn 1.0aa Clout in total', done: (s) => s.stats.totalEarned >= 1e15 },
  grass: { icon: '🌱', name: 'It Was Green Outside', goal: 'Touch Grass once', done: (s) => s.stats.prestiges >= 1 },
  ducks: { icon: '🦆', name: 'Duck Whisperer', goal: 'Catch 5 golden ducks', done: (s) => s.stats.ducks >= 5 },
};

export function checkAchievements(state: GameState, emit: Emit): void {
  for (const id of ACHIEVEMENT_IDS) {
    if (state.achievements.includes(id) || !ACHIEVEMENTS[id].done(state)) continue;
    state.achievements.push(id);
    emit({ type: 'achievement', id });
  }
}
