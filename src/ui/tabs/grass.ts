import { PRESTIGE } from '../../config.ts';
import { WORLD_TEXT } from '../../content.ts';
import { grassTokensFor } from '../../core/economy.ts';
import { formatNumber } from '../../core/format.ts';
import { worldOf } from '../../core/state.ts';
import { $, setText } from '../dom.ts';
import type { Tab } from '../panel.ts';
import { effectText } from './shop.ts';

const percent = (tokens: number) => `+${formatNumber(tokens * PRESTIGE.bonusPerToken * 100)}%`;

export const grassTab: Tab = {
  id: 'grass',
  icon: '🌱',
  label: 'Grass',
  key: (state) => JSON.stringify([state.world, state.grassTokens, state.grassUpgrades]),
  title: (state) => ({ icon: WORLD_TEXT[state.world].tokenIcon, label: WORLD_TEXT[state.world].tab }),
  html(state) {
    const text = WORLD_TEXT[state.world];
    return `
<h2>${text.prestige}</h2>
<p>${text.pitch}</p>
<div class="grass-stats">
  <div><b>${formatNumber(state.grassTokens)}</b><span>tokens owned</span></div>
  <div><b>${percent(state.grassTokens)}</b><span>income bonus</span></div>
</div>
<p class="gain-line"></p>
<span class="meter tall"><i class="grass-bar"></i></span>
<button class="btn wide" data-act="touch-grass"><span>${text.prestige}</span><b class="grass-gain"></b></button>
<p class="quiet">You keep ${text.token}, their upgrades, trophies, code rewards and VIP managers. This world's ${text.currency}, mine, hustles, shop and other managers reset.${state.parked ? ' The other world is not touched.' : ''}</p>
<h3 class="gap">${text.upgrades}</h3>
<p class="quiet">Permanent, and paid for with tokens. Spent tokens stop boosting your income, so choose wisely.</p>
<ul class="cards">${worldOf(state).tokenShop.map((u) => {
    const owned = state.grassUpgrades.includes(u.id);
    return `<li class="card ${owned ? 'here' : ''}"><span class="trophy" aria-hidden="true">${u.icon}</span>
<div class="grow"><h3>${u.name}</h3><p class="ability">${effectText(u)}</p></div>
${owned ? '<b class="ability">Owned</b>' : `<button class="btn small price" data-act="grass-buy" data-id="${u.id}" ${state.grassTokens < u.cost ? 'disabled' : ''} aria-label="Buy ${u.name} for ${u.cost} ${text.token}">${formatNumber(u.cost)} ${text.tokenIcon}</button>`}</li>`;
  }).join('')}</ul>`;
  },
  update(root, state) {
    const gain = grassTokensFor(state.runEarned, state.world);
    setText(
      $('.gain-line', root),
      gain > 0
        ? `Going now brings your bonus to ${percent(state.grassTokens + gain)}. Earning more first gives more tokens.`
        : `Earn ${formatNumber(worldOf(state).prestigeThreshold)} ${WORLD_TEXT[state.world].currency} in this run to unlock it. So far: ${formatNumber(state.runEarned)}.`,
    );
    // Log scale, because income grows exponentially.
    const progress = Math.log10(1 + state.runEarned) / Math.log10(1 + worldOf(state).prestigeThreshold);
    $('.grass-bar', root).style.width = `${Math.min(100, progress * 100)}%`;
    $<HTMLButtonElement>('[data-act="touch-grass"]', root).disabled = gain <= 0;
    setText($('.grass-gain', root), `+${formatNumber(gain)} ${WORLD_TEXT[state.world].tokenIcon}`);
  },
  // Worth a nudge once it would at least double the token pile.
  alert: (state) => {
    const gain = grassTokensFor(state.runEarned, state.world);
    return gain > 0 && gain >= state.grassTokens;
  },
};
