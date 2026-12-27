import { CHARACTERS, SECRET_CODES, type Reward, type SecretCode } from '../config.ts';
import { rates } from './economy.ts';
import { addManager } from './managers.ts';
import { sha256 } from './sha256.ts';
import { addBoost, earn } from './sim.ts';
import type { GameState } from './state.ts';
import { onWorld } from './worlds.ts';

/** Capitals and spaces never matter. Used by the game and by `npm run make-code`. */
export const normalizeCode = (code: string) => code.normalize('NFKC').replace(/\s+/g, '').toUpperCase();
export const hashCode = (code: string) => sha256(normalizeCode(code));

/** A code works through the end of its last day, in the player's time zone. */
export function isExpired(code: SecretCode, now: number): boolean {
  if (!code.expires) return false;
  const [year, month, day] = code.expires.split('-').map(Number);
  return !(now < new Date(year, month - 1, day + 1).getTime());
}

export type RedeemResult =
  | { status: 'ok'; code: SecretCode }
  | { status: 'wrong' | 'expired' | 'used' | 'blank' };

export function redeem(state: GameState, input: string, now: number, codes = SECRET_CODES): RedeemResult {
  if (!normalizeCode(input)) return { status: 'blank' };
  const hash = hashCode(input);
  const code = codes.find((c) => c.hash === hash);
  if (!code) return { status: 'wrong' };
  if (code.oneTime && state.redeemed[hash]) return { status: 'used' };
  if (isExpired(code, now)) return { status: 'expired' };
  state.redeemed[hash] = (state.redeemed[hash] ?? 0) + 1;
  // Rewards are Clout and Earth staff, wherever the player happens to be.
  onWorld(state, 'earth', () => give(state, code.reward));
  return { status: 'ok', code };
}

function give(state: GameState, reward: Reward): void {
  switch (reward.type) {
    case 'clout':
      return earn(state, Math.max(reward.amount, rates(state, true).income * (reward.incomeSeconds ?? 0)));
    case 'incomeBoost':
      return addBoost(state, {
        id: 'code',
        label: `Secret ${reward.multiplier}x`,
        kind: 'income',
        multiplier: reward.multiplier,
        secondsLeft: reward.seconds,
      });
    case 'grassTokens':
      state.grassTokens += reward.amount;
      return;
    case 'manager':
      if (CHARACTERS.some((c) => c.id === reward.characterId) && !state.managers.some((m) => m.characterId === reward.characterId)) {
        addManager(state, reward.characterId);
      }
      return;
    case 'goldTheme':
      state.goldTheme = true;
      state.settings.gold = true;
      return;
    case 'devMode':
      state.devMode = true;
  }
}
