import { EVERY_HUSTLE, HUSTLE_MILESTONES } from '../../config.ts';
import { WORLD_TEXT } from '../../content.ts';
import {
  boostProduct,
  hustleCycleSeconds,
  hustlePayout,
  hustleQuote,
  hustleRate,
  hustleSpeedBonus,
  lowestHustle,
  moonBonus,
  rates,
  shaftHustleBonus,
} from '../../core/economy.ts';
import { formatNumber, formatTime } from '../../core/format.ts';
import { worldOf, type GameState } from '../../core/state.ts';
import { $, setText } from '../dom.ts';
import type { Tab } from '../panel.ts';

/** Bars faster than this just look full and flicker, so they show Clout per second instead. */
const BLUR_SECONDS = 0.3;

const cycle = (state: GameState, i: number) => hustleCycleSeconds(state, i) / boostProduct(state, 'speed');

/** Owned hustles plus the next one to open. */
const visible = (state: GameState) => worldOf(state).hustles.filter((_, i) => i === 0 || state.hustles[i].level > 0 || state.hustles[i - 1].level > 0);

export const hustlesTab: Tab = {
  id: 'hustles',
  icon: '💼',
  label: 'Hustles',

  key: (state) => JSON.stringify([state.world, state.hustles.map((h) => [h.level > 0, h.managed])]),

  html(state) {
    const all = worldOf(state).hustles;
    const shown = visible(state);
    return `
<h2>Side Hustles</h2>
<p class="quiet hustle-totals"></p>
<p class="quiet synergy"></p>
<ul class="cards">${shown
      .map((h) => {
        const i = all.indexOf(h);
        const { level, managed } = state.hustles[i];
        return `
<li class="hustle ${level > 0 ? '' : 'unopened'}" data-hustle="${i}">
  <button class="hustle-run" data-act="hustle-run" ${level > 0 ? '' : 'disabled'} aria-label="Run ${h.name}">
    <span aria-hidden="true">${h.icon}</span><b class="hustle-level"></b>
  </button>
  <div class="grow">
    <h3>${h.name}</h3>
    <button class="hustle-bar" data-act="hustle-run" tabindex="-1" ${level > 0 ? '' : 'disabled'} aria-hidden="true"><i></i><span></span></button>
    <p class="quiet hustle-next"></p>
  </div>
  <button class="buy" data-act="hustle-buy"><span class="gain"></span><b class="cost"></b></button>
  ${
    level > 0 && !managed
      ? `<button class="btn plain hustle-hire" data-act="hustle-hire"><span>${h.managerIcon} Hire ${h.manager}</span><b>${formatNumber(h.managerCost, 'up')}</b></button>`
      : ''
  }
</li>`;
      })
      .join('')}</ul>
${shown.length < all.length ? `<p class="empty-note">${all.length - shown.length} more hustles are still being invented in a garage.</p>` : ''}`;
  },

  update(root, state, ui) {
    const all = worldOf(state).hustles;
    const r = rates(state, true);
    setText($('.hustle-totals', root), `Automatic income: hustles ${formatNumber(r.hustles)}/s, mine ${formatNumber(r.mine)}/s.`);
    const nextAll = EVERY_HUSTLE.levels.find((l) => l > lowestHustle(state));
    setText(
      $('.synergy', root),
      `Your ${state.shafts.length} shaft${state.shafts.length > 1 ? 's' : ''} pay hustles ${formatNumber(shaftHustleBonus(state))}x. ` +
        `Hustle milestones speed up the elevator and market by ${Math.round((hustleSpeedBonus(state) - 1) * 100)}%.` +
        (nextAll ? ` Get every hustle to level ${nextAll} for ${EVERY_HUSTLE.multiplier}x payouts.` : '') +
        (state.parked ? ` All the Cheese you have earned adds ${Math.round((moonBonus(state) - 1) * 100)}% income on Earth.` : ''),
    );
    for (const row of root.querySelectorAll<HTMLElement>('[data-hustle]')) {
      const i = Number(row.dataset.hustle);
      const h = state.hustles[i];
      const quote = hustleQuote(state, i, ui.buyMode);
      const buy = $<HTMLButtonElement>('.buy', row);
      buy.disabled = !quote.affordable;
      setText($('.gain', row), h.level > 0 ? `▲ +${quote.count}` : 'Open');
      setText($('.cost', row), formatNumber(quote.cost, 'up'));
      buy.setAttribute('aria-label', `${h.level > 0 ? 'Upgrade' : 'Open'} ${all[i].name} for ${formatNumber(quote.cost, 'up')} ${WORLD_TEXT[state.world].currency}`);
      setText($('.hustle-level', row), h.level > 0 ? String(h.level) : '');
      const next = HUSTLE_MILESTONES.find((m) => m > h.level);
      setText($('.hustle-next', row), h.level === 0 ? 'Not open yet' : next ? `2x speed at level ${next}` : 'Maximum speed');

      const seconds = cycle(state, i);
      const blur = h.managed && seconds < BLUR_SECONDS;
      row.classList.toggle('blur', blur);
      row.classList.toggle('ready', h.level > 0 && !h.running && !h.managed);
      setText(
        $('.hustle-bar span', row),
        h.level === 0
          ? `${formatTime(all[i].seconds)} per payout`
          : blur
            ? `${formatNumber(hustleRate(state, i))}/s`
            : h.running
              ? `${formatNumber(hustlePayout(state, i))} in ${formatTime((1 - h.progress) * seconds)}`
              : `Tap for ${formatNumber(hustlePayout(state, i))}`,
      );
      const hire = row.querySelector<HTMLButtonElement>('.hustle-hire');
      if (hire) hire.disabled = state.clout < all[i].managerCost;
    }
  },

  animate(root, state) {
    for (const row of root.querySelectorAll<HTMLElement>('[data-hustle]')) {
      const { progress } = state.hustles[Number(row.dataset.hustle)];
      $('.hustle-bar i', row).style.transform = `scaleX(${row.classList.contains('blur') ? 1 : progress})`;
    }
  },

  alert(state) {
    const all = worldOf(state).hustles;
    return state.hustles.some((h, i) =>
      h.level > 0 ? !h.managed && state.clout >= all[i].managerCost : (i === 0 || state.hustles[i - 1].level > 0) && state.clout >= all[i].baseCost,
    );
  },
};
