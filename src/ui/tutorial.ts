import { hireCost } from '../core/economy.ts';
import { formatNumber } from '../core/format.ts';
import type { GameState } from '../core/state.ts';
import { $, setText, toElement } from './dom.ts';

interface Step {
  text(state: GameState): string;
  target?: string;
  done(state: GameState): boolean;
}

const STEPS: Step[] = [
  {
    text: () => 'Welcome, boss! Tap the tunnel to send a goober digging for Aura.',
    target: '.shaft .scene',
    done: (s) => s.shafts[0].running || s.shafts[0].bin > 0 || s.shafts[0].level > 1,
  },
  {
    text: () => 'Aura lands in the purple bin. When it does, tap the elevator to fetch it.',
    target: '.track .cabin',
    done: (s) => s.elevator.phase !== 'idle' || s.depot > 0 || s.stats.totalEarned > 0,
  },
  {
    text: () => 'When it is back up top, tap the sky to haul Aura to the Content Farm. Aura goes in, Clout comes out.',
    target: '.sky',
    done: (s) => s.stats.totalEarned > 0,
  },
  {
    text: () => 'You have Clout! Keep the loop going and buy an upgrade.',
    target: '.shaft .buy',
    done: (s) => Math.max(s.shafts[0].level, s.elevator.level, s.market.level) > 1,
  },
  {
    text: (s) => `Tired thumb? Save ${formatNumber(hireCost(s), 'up')} Clout and hire a manager. They work even while you are away.`,
    target: '.shaft .slot',
    done: (s) => s.managers.length > 0,
  },
  {
    text: () => 'Now open Hustles and start a Sock Rental. Hustles pay Clout on their own timers, no mining needed.',
    target: '[data-tab="hustles"]',
    done: (s) => s.hustles.some((h) => h.level > 0),
  },
  {
    text: () => 'Hustles and the mine boost each other, so grow both. The 🐌 marks your slowest stage, so upgrade that first. Go get weird!',
    done: () => false,
  },
];

const bubble = toElement(`<div class="tutorial" role="status"><span class="tutorial-face" aria-hidden="true">🧠</span><p></p><button class="btn small plain" data-act="end-tutorial"></button></div>`);

export function refreshTutorial(state: GameState): void {
  while (state.tutorial >= 0 && STEPS[state.tutorial]?.done(state)) state.tutorial++;
  if (state.tutorial >= STEPS.length) state.tutorial = -1;
  const step = STEPS[state.tutorial];
  const target = step?.target ? document.querySelector(step.target) : null;
  const old = document.querySelector('.spot');
  if (old !== target) {
    old?.classList.remove('spot');
    target?.classList.add('spot');
  }
  if (!step) return bubble.remove();
  if (!bubble.isConnected) document.body.append(bubble);
  setText($('p', bubble), step.text(state));
  setText($('button', bubble), state.tutorial === STEPS.length - 1 ? 'Got it' : 'Skip');
}
