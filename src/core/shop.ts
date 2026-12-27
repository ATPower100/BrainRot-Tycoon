import { nextShaftCost, stageOf, upgradeQuote, type BuyMode } from './economy.ts';
import { newShaft, type GameState, type StageRef } from './state.ts';

/** Returns how many levels were bought (0 = could not afford it). */
export function buyUpgrade(state: GameState, ref: StageRef, mode: BuyMode): number {
  const quote = upgradeQuote(state, ref, mode);
  if (!quote.affordable) return 0;
  state.clout -= quote.cost;
  stageOf(state, ref).level += quote.count;
  return quote.count;
}

export function unlockShaft(state: GameState): boolean {
  const cost = nextShaftCost(state);
  if (cost === undefined || state.clout < cost) return false;
  state.clout -= cost;
  state.shafts.push(newShaft());
  return true;
}
