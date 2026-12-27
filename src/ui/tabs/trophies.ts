import { ACHIEVEMENT_BONUS } from '../../config.ts';
import { ACHIEVEMENT_IDS } from '../../core/achievement-ids.ts';
import { ACHIEVEMENTS } from '../../core/achievements.ts';
import type { Tab } from '../panel.ts';

export const trophiesTab: Tab = {
  id: 'trophies',
  icon: '🏆',
  label: 'Trophies',
  key: (state) => String(state.achievements.length),
  html: (state) => `
<h2>Trophies ${state.achievements.length}/${ACHIEVEMENT_IDS.length}</h2>
<p class="quiet">Each one adds ${Math.round(ACHIEVEMENT_BONUS * 100)}% income forever.</p>
<ul class="cards">${ACHIEVEMENT_IDS.map((id) => {
    const a = ACHIEVEMENTS[id];
    const done = state.achievements.includes(id);
    return `<li class="card ${done ? 'here' : 'locked'}"><span class="trophy" aria-hidden="true">${done ? a.icon : '🔒'}</span>
<div class="grow"><h3>${a.name}</h3><p class="quiet">${a.goal}</p></div>${done ? '<b class="ability">Done</b>' : ''}</li>`;
  }).join('')}</ul>`,
};
