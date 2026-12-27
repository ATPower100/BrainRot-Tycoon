import { CHARACTERS, RARITIES } from '../../config.ts';
import { stageName } from '../../content.ts';
import { abilityOf, allStages, characterOf, hireCost, managerAt } from '../../core/economy.ts';
import { formatNumber, formatTime } from '../../core/format.ts';
import type { Character, WorldId } from '../../config.ts';
import { portrait } from '../art.ts';
import { $, setText } from '../dom.ts';
import type { Tab } from '../panel.ts';

export function abilityText(c: Character): string {
  const a = abilityOf(c);
  const what =
    a.kind === 'speed' ? `${a.boost}x speed` : a.kind === 'capacity' ? `${a.boost}x capacity` : `${Math.round(a.discount * 100)}% off upgrades`;
  return `${what} for ${formatTime(a.seconds)}`;
}

const label = (ref: number | 'elevator' | 'market', world: WorldId) =>
  typeof ref === 'number' ? `Shaft ${ref + 1}: ${stageName(ref, world)}` : stageName(ref, world);

export const crewTab: Tab = {
  id: 'crew',
  icon: '🧑‍💼',
  label: 'Crew',

  key: (state, ui) =>
    JSON.stringify([state.world, ui.stage, state.shafts.length, state.managers.map((m) => [m.id, m.stage])]),

  html(state, ui) {
    const chosen = managerAt(state, ui.stage);
    const cards = [...state.managers]
      .sort((a, b) => order(b.characterId) - order(a.characterId))
      .map((m) => {
        const c = characterOf(m);
        const here = m.stage === ui.stage;
        return `
<li class="card ${here ? 'here' : ''}">
  ${portrait(c)}
  <div class="grow">
    <h3>${c.name} <span class="tag r-${c.rarity}">${c.vip ? 'VIP ' : ''}${RARITIES[c.rarity].label}</span></h3>
    <p class="ability">${abilityText(c)}</p>
    <p class="quiet">${m.stage === null ? 'On the bench' : label(m.stage, state.world)}</p>
    <p class="quote">“${c.catchphrase}”</p>
  </div>
  <div class="stack">
    ${here ? `<button class="btn small" data-act="ability" data-id="${m.id}">Boost</button>` : `<button class="btn small" data-act="assign" data-id="${m.id}">Move here</button>`}
    ${c.vip ? '' : `<button class="btn small plain" data-act="fire" data-id="${m.id}">Let go</button>`}
  </div>
</li>`;
      })
      .join('');
    return `
<h2>Crew</h2>
<label class="field">Managing
  <select data-change="stage">${allStages(state)
    .map((ref) => `<option value="${ref}" ${ref === ui.stage ? 'selected' : ''}>${label(ref, state.world)}${managerAt(state, ref) ? '' : ' (empty)'}</option>`)
    .join('')}</select>
</label>
<button class="btn wide" data-act="hire"><span>Hire a random manager</span><b class="hire-cost"></b></button>
<p class="quiet">${chosen ? 'New hires fill the first empty spot.' : `They will start at ${stageName(ui.stage, state.world)} and run it for you.`}
Odds: ${Object.values(RARITIES).map((r) => `${r.label} ${r.weight}%`).join(', ')}.</p>
<ul class="cards">${cards || `<li class="empty-note">Nobody works here yet. You are the entire company, tapping with your bare thumb.</li>`}</ul>`;
  },

  update(root, state) {
    const cost = hireCost(state);
    setText($('.hire-cost', root), formatNumber(cost, 'up'));
    $<HTMLButtonElement>('[data-act="hire"]', root).disabled = state.clout < cost;
    const b = root.querySelector<HTMLButtonElement>('[data-act="ability"]');
    const m = b && state.managers.find((x) => x.id === Number(b.dataset.id));
    if (b && m) {
      b.disabled = m.activeLeft > 0 || m.cooldownLeft > 0;
      setText(b, m.activeLeft > 0 ? `On ${formatTime(m.activeLeft)}` : m.cooldownLeft > 0 ? formatTime(m.cooldownLeft) : 'Boost');
    }
  },

  alert: (state) =>
    state.clout >= hireCost(state) && allStages(state).some((ref) => managerAt(state, ref) === undefined),
};

const order = (id: string) => CHARACTERS.findIndex((c) => c.id === id);
