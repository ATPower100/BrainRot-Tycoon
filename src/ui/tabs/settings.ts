import type { Tab } from '../panel.ts';

const toggle = (key: string, label: string, on: boolean) =>
  `<button class="toggle" role="switch" aria-checked="${on}" data-act="${key}"><span>${label}</span><i aria-hidden="true"></i></button>`;

export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const devPanel = (speed: number) => `
<section class="dev">
  <h3>🛠️ Dev mode</h3>
  <div class="buttons">
    <button class="btn small" data-act="dev-clout" data-amount="1e6">+1M</button>
    <button class="btn small" data-act="dev-clout" data-amount="1e12">+1T</button>
    <button class="btn small" data-act="dev-clout" data-amount="1e24">+1ad</button>
    <button class="btn small" data-act="dev-tokens">+100 🌱</button>
  </div>
  <p class="quiet gap">Game speed</p>
  <div class="buttons">${[1, 5, 25, 100]
    .map((s) => `<button class="btn small ${s === speed ? '' : 'plain'}" aria-pressed="${s === speed}" data-act="dev-speed" data-speed="${s}">${s}x</button>`)
    .join('')}</div>
  <p class="quiet gap">Trigger an event</p>
  <div class="buttons">${['surge', 'zoomies', 'sale', 'viral', 'duck']
    .map((id) => `<button class="btn small plain" data-act="dev-event" data-event="${id}">${id}</button>`)
    .join('')}</div>
  <div class="buttons"><button class="btn small" data-act="dev-unlock">Unlock everything</button></div>
</section>`;

export const settingsTab: Tab = {
  id: 'settings',
  icon: '⚙️',
  label: 'Settings',
  key: (state, ui) => JSON.stringify([state.settings, state.goldTheme, state.devMode, ui.devSpeed, ui.codeMessage]),
  html: (state, ui) => `
<h2>Settings</h2>
${toggle('mute', 'Sound', !state.settings.muted)}
${toggle('calm', 'Reduced motion', state.settings.reducedMotion)}
${state.goldTheme ? toggle('gold', 'Golden VIP theme', state.settings.gold) : ''}
${state.goldTheme ? `<label class="field">Name on your VIP badge<input id="player-name" data-change="name" maxlength="16" autocomplete="off" value="${escapeHtml(state.playerName)}" placeholder="Your name" /></label>` : ''}
<form id="code-form" class="gap">
  <h3><label for="code">Secret Code</label></h3>
  <div class="code-row"><input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Whisper it here" /><button class="btn">Redeem</button></div>
  <p class="code-message ${ui.codeOk ? 'ok' : ''}" role="status">${ui.codeMessage}</p>
</form>
${state.devMode ? devPanel(ui.devSpeed) : ''}
<h3 class="gap">Your save</h3>
<p class="quiet">The game saves itself every 10 seconds on this device. Export a copy to back it up or move it.</p>
<textarea id="save-text" rows="3" spellcheck="false" placeholder="Export puts your save here. To import, paste one here first." aria-label="Save text"></textarea>
<div class="buttons">
  <button class="btn" data-act="export">Export</button>
  <button class="btn plain" data-act="import">Import</button>
  <button class="btn danger" data-act="reset">Reset game</button>
</div>`,
};
