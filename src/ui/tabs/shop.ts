import { WORLDS, type OneTimeUpgrade } from '../../config.ts';
import { WORLD_TEXT } from '../../content.ts';
import { formatNumber } from '../../core/format.ts';
import { worldOf, type GameState } from '../../core/state.ts';
import type { Tab } from '../panel.ts';

/** How many unowned upgrades to show at once. */
const SHOWN = 6;

const TARGETS: Record<string, string> = {
  income: 'All income',
  hustles: 'All hustles',
  shafts: 'All shafts',
  elevator: 'Elevator capacity',
  market: 'Market capacity',
};

const hustleNames = new Map(Object.values(WORLDS).flatMap((w) => w.hustles.map((h) => [`hustle:${h.id}`, h.name])));

export function effectText(u: OneTimeUpgrade): string {
  const parts = Object.entries(u.effects).map(([target, value]) => {
    const name = TARGETS[target] ?? hustleNames.get(target);
    return `${name} ${value}x`;
  });
  if (u.startClout) parts.push(`Start every run with ${formatNumber(u.startClout)}`);
  if (u.keepHustleManagers) parts.push('Hustle managers stay when this world resets');
  return parts.join(', ');
}

const forSale = (state: GameState) =>
  worldOf(state).shop.filter((u) => !state.upgrades.includes(u.id)).sort((a, b) => a.cost - b.cost);

export const shopTab: Tab = {
  id: 'shop',
  icon: '🛍️',
  label: 'Shop',
  key: (state) => state.world + state.upgrades.join(),
  html(state) {
    const items = forSale(state);
    const text = WORLD_TEXT[state.world];
    return `
<h2>Shop ${state.upgrades.length}/${worldOf(state).shop.length}</h2>
<p class="quiet">Buy each one once. They last until you ${text.prestige}.</p>
<ul class="cards">${items
      .slice(0, SHOWN)
      .map(
        (u) => `<li class="card"><span class="trophy" aria-hidden="true">${u.icon}</span>
<div class="grow"><h3>${u.name}</h3><p class="ability">${effectText(u)}</p></div>
<button class="btn small price" data-act="shop-buy" data-id="${u.id}" aria-label="Buy ${u.name} for ${formatNumber(u.cost, 'up')} ${text.currency}">${formatNumber(u.cost, 'up')}</button></li>`,
      )
      .join('')}</ul>
${items.length === 0 ? '<p class="empty-note">Sold out. The shopkeeper has gone home to count.</p>' : ''}`;
  },
  update(root, state) {
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-act="shop-buy"]')) {
      b.disabled = state.clout < worldOf(state).shop.find((u) => u.id === b.dataset.id)!.cost;
    }
  },
  alert: (state) => forSale(state).some((u) => state.clout >= u.cost),
};
