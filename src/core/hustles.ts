/** Actions for Side Hustles and both kinds of one-time upgrades. Formulas are in economy.ts. */
import { boostProduct, hustleCycleSeconds, hustlePayout, hustleQuote, type BuyMode } from './economy.ts';
import { earn } from './sim.ts';
import { worldOf, type Emit, type GameState } from './state.ts';

/** Returns how many levels were bought. The first level opens the hustle. */
export function buyHustle(state: GameState, index: number, mode: BuyMode): number {
  const quote = hustleQuote(state, index, mode);
  if (!quote.affordable) return 0;
  state.clout -= quote.cost;
  state.hustles[index].level += quote.count;
  return quote.count;
}

export function runHustle(state: GameState, index: number): boolean {
  const h = state.hustles[index];
  if (h.level === 0 || h.running) return false;
  h.running = true;
  state.stats.taps++;
  return true;
}

export function hireHustleManager(state: GameState, index: number): boolean {
  const h = state.hustles[index];
  const cost = worldOf(state).hustles[index].managerCost;
  if (h.level === 0 || h.managed || state.clout < cost) return false;
  state.clout -= cost;
  h.managed = true;
  return true;
}

export function buyShopUpgrade(state: GameState, id: string): boolean {
  const u = worldOf(state).shop.find((x) => x.id === id);
  if (!u || state.upgrades.includes(id) || state.clout < u.cost) return false;
  state.clout -= u.cost;
  state.upgrades = [...state.upgrades, id];
  return true;
}

/** Spends the current world's tokens, which also gives up the income bonus they carried. */
export function buyGrassUpgrade(state: GameState, id: string): boolean {
  const u = worldOf(state).tokenShop.find((x) => x.id === id);
  if (!u || state.grassUpgrades.includes(id) || state.grassTokens < u.cost) return false;
  state.grassTokens -= u.cost;
  state.grassUpgrades = [...state.grassUpgrades, id];
  return true;
}

/** Counts finished cycles in one go, because late timers are far shorter than a frame. */
export function tickHustles(state: GameState, dt: number, emit: Emit): void {
  const speed = boostProduct(state, 'speed');
  state.hustles.forEach((h, i) => {
    if (h.level === 0) return;
    if (h.managed) h.running = true;
    if (!h.running) return;
    const total = h.progress + (dt * speed) / hustleCycleSeconds(state, i);
    const finished = h.managed ? Math.floor(total) : Math.min(1, Math.floor(total));
    h.progress = finished > 0 && !h.managed ? 0 : total - finished;
    if (finished === 0) return;
    h.running = h.managed;
    const amount = finished * hustlePayout(state, i);
    earn(state, amount);
    emit({ type: 'hustle', index: i, amount });
  });
}
