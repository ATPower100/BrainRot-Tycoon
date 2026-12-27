import './styles.css';
import { AUTOSAVE_SECONDS, HUSTLE_MILESTONES, MILESTONES, MOON, OFFLINE, PRESTIGE } from './config.ts';
import { BLANK_CODE, EXPIRED_CODE, USED_CODE, WORLD_TEXT, WRONG_CODE, headlines } from './content.ts';
import { ACHIEVEMENTS, checkAchievements } from './core/achievements.ts';
import { redeem } from './core/codes.ts';
import { unlockEverything } from './core/dev.ts';
import { characterOf, grassTokensFor, hustleCycleSeconds, managerAt, rates, stageOf } from './core/economy.ts';
import { catchDuck, tickEvents, triggerEvent, type EventId } from './core/events.ts';
import { buyGrassUpgrade, buyHustle, buyShopUpgrade, hireHustleManager, runHustle } from './core/hustles.ts';
import { formatNumber, formatTime } from './core/format.ts';
import { assign, fire, hire, useAbility } from './core/managers.ts';
import { touchGrass } from './core/prestige.ts';
import { catchUp, exportSave, importSave } from './core/save.ts';
import { buyUpgrade, unlockShaft } from './core/shop.ts';
import { earn, simulate, tap } from './core/sim.ts';
import { newGame, worldOf, type GameEvent, type GameState } from './core/state.ts';
import { otherWorld, travel, unlockMoon } from './core/worlds.ts';
import { loadGame, saveGame } from './storage.ts';
import { portrait } from './ui/art.ts';
import { play, setMuted } from './ui/audio.ts';
import { ask } from './ui/dialog.ts';
import { $, setText } from './ui/dom.ts';
import { confetti, floatText, reveal, toast } from './ui/effects.ts';
import { MineView, parseStage } from './ui/mine.ts';
import { Panel, type UiState } from './ui/panel.ts';
import { abilityText, crewTab } from './ui/tabs/crew.ts';
import { grassTab } from './ui/tabs/grass.ts';
import { hustlesTab } from './ui/tabs/hustles.ts';
import { settingsTab } from './ui/tabs/settings.ts';
import { effectText, shopTab } from './ui/tabs/shop.ts';
import { trophiesTab } from './ui/tabs/trophies.ts';
import { startTicker } from './ui/ticker.ts';
import { refreshTutorial } from './ui/tutorial.ts';

// ---------------------------------------------------------------- setup

const loaded = loadGame();
let state: GameState = loaded.save?.state ?? newGame();
if (!loaded.save) state.settings.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ui: UiState = { stage: 0, buyMode: 1, codeMessage: '', codeOk: false, devSpeed: 1 };

$('#app').innerHTML = `
<header class="topbar">
  <div class="money"><div class="brand"><span>🧠 Brainrot Tycoon</span><b id="badge" hidden></b></div><strong id="clout">0</strong><span id="currency"></span><span id="rate"></span></div>
  <button class="sound" id="sound" data-act="mute"></button>
  <div class="modes" role="group" aria-label="Levels per upgrade">
    ${[1, 10, 'max'].map((m) => `<button data-act="mode" data-mode="${m}" aria-pressed="${m === 1}">${m === 'max' ? 'Max' : `x${m}`}</button>`).join('')}
  </div>
  <div class="ticker" aria-hidden="true"><b>NEWS</b><div><span id="news"></span></div></div>
  <div class="chips" id="chips"></div>
</header>
<main class="layout">
  <section class="world" id="world"></section>
  <div class="side"><nav class="tabs" id="tabs"></nav><aside class="panel" id="panel"></aside></div>
</main>
<button class="duck" id="duck" data-act="duck" aria-label="Catch the golden duck" hidden>🦆</button>`;

const mine = new MineView($('#world'));
const panel = new Panel($('#panel'), $('#tabs'), [hustlesTab, shopTab, crewTab, trophiesTab, grassTab, settingsTab]);

const words = () => WORLD_TEXT[state.world];

/** Shows a whole different game: import, reset, prestige or the other world. */
function useState(next: GameState): void {
  state = next;
  ui.stage = 0;
  applySettings();
  mine.sync(state);
  refresh();
}

function applySettings(): void {
  setMuted(state.settings.muted);
  const sound = $('#sound');
  setText(sound, state.settings.muted ? '🔇' : '🔊');
  sound.setAttribute('aria-label', state.settings.muted ? 'Turn sound on' : 'Mute sound');
  document.documentElement.classList.toggle('calm', state.settings.reducedMotion);
  document.documentElement.classList.toggle('gold', state.goldTheme && state.settings.gold);
  document.documentElement.classList.toggle('moon', state.world === 'moon');
}

function onEvent(event: GameEvent): void {
  if (event.type === 'mined') floatText(mine.anchor(event.shaft), `+${formatNumber(event.amount)}`);
  if (event.type === 'delivered') floatText(mine.anchor('elevator'), `+${formatNumber(event.amount)}`);
  if (event.type === 'sold') {
    floatText(mine.anchor('market'), `+${formatNumber(event.amount)}`, 'clout');
    play('coin');
  }
  if (event.type === 'hustle' && panel.isShowing('hustles') && hustleCycleSeconds(state, event.index) >= 1) {
    const bar = document.querySelector(`[data-hustle="${event.index}"] .hustle-bar`);
    if (bar) floatText(bar, `+${formatNumber(event.amount)}`, 'clout');
    play('coin');
  }
  if (event.type === 'random') {
    toast(`${event.title} ${event.text}`, 'big');
    play('event');
  }
  if (event.type === 'achievement') {
    const a = ACHIEVEMENTS[event.id];
    toast(`${a.icon} Trophy: ${a.name}`);
    play('trophy');
  }
}

// ---------------------------------------------------------------- saving

let warned = false;
function save(): void {
  if (!saveGame(state, last) && !warned) {
    warned = true;
    toast('This browser will not let the game save. Use Export in Settings to keep your progress.', 'bad');
  }
}

const saveBox = () => $<HTMLTextAreaElement>('#save-text');

async function copyExport(): Promise<void> {
  const box = saveBox();
  box.value = exportSave(state, last);
  box.select();
  try {
    await navigator.clipboard.writeText(box.value);
    toast('Save copied. Guard it like a prized noodle.');
  } catch {
    toast('Save is in the box. Copy it from there.');
  }
}

async function pasteImport(): Promise<void> {
  const text = saveBox().value;
  if (!text.trim()) return toast('Paste a save into the box first.', 'bad');
  let next;
  try {
    next = importSave(text);
  } catch (error) {
    return toast((error as Error).message, 'bad');
  }
  const answer = await ask({
    title: 'Import this save?',
    html: `<p>It has ${formatNumber(next.state.clout)} ${WORLD_TEXT[next.state.world].currency} and ${next.state.shafts.length} open shafts${next.state.parked ? ', plus a second world' : ''}. It replaces your current game.</p>`,
    buttons: { yes: 'Import it', '': 'Keep my game' },
  });
  if (answer !== 'yes') return;
  useState(next.state);
  save();
  toast('Save imported.');
}

async function resetGame(): Promise<void> {
  const answer = await ask({
    title: 'Reset everything?',
    html: '<p>This erases all progress on this device, including the Moon, Grass Tokens, trophies and code rewards. It cannot be undone.</p>',
    buttons: { yes: 'Erase it all', '': 'Keep my game' },
    danger: true,
  });
  if (answer !== 'yes') return;
  const { settings } = state;
  useState({ ...newGame(), settings });
  save();
  toast('Fresh start. The goobers remember nothing.');
}

// ---------------------------------------------------------------- prestige and codes

async function goOutside(): Promise<void> {
  const answer = await ask({
    title: `${words().prestige}?`,
    html: `<p>Your mine and hustles here start over, and you gain <b>${formatNumber(grassTokensFor(state.runEarned, state.world))} ${words().token}</b> that boost income forever.</p>`,
    buttons: { yes: words().yes, '': words().no },
  });
  if (answer !== 'yes') return;
  const before = state.grassTokens;
  const next = touchGrass(state);
  if (!next) return;
  useState(next);
  save();
  panel.close();
  confetti(words().confetti);
  play('grass');
  reveal({
    heading: words().doneHeading,
    art: words().tokenIcon,
    title: `+${formatNumber(state.grassTokens - before)} ${words().token}`,
    text: words().doneText,
  });
}

async function fly(): Promise<void> {
  if (!state.parked) {
    const short = state.clout < MOON.unlockCost;
    const answer = await ask({
      title: 'Buy a rocket?',
      html: `<div class="big-art" aria-hidden="true">🚀🌙</div>
<p>The Moon is a whole second mine, with its own hustles, shop and Cheese. Both worlds keep earning wherever you are, and Cheese boosts your Clout income.</p>
<p class="payout">${formatNumber(MOON.unlockCost)} Clout</p>
${short ? `<p class="quiet">You have ${formatNumber(state.clout)}. You only pay once, ever.</p>` : '<p class="quiet">You only pay once, ever.</p>'}`,
      buttons: short ? { '': 'Keep saving' } : { yes: 'Blast off', '': 'Not yet' },
    });
    if (answer !== 'yes' || !unlockMoon(state)) return;
  }
  travel(state);
  panel.close();
  useState(state);
  save();
  play('boost');
  confetti(['🚀', '⭐', words().icon], 18);
  toast(state.world === 'moon' ? 'Welcome to the Moon. Please wipe your feet.' : 'Back on Earth. It is heavier than you remember.');
}

async function spendTokens(id: string): Promise<void> {
  const u = worldOf(state).tokenShop.find((x) => x.id === id);
  if (!u || state.grassTokens < u.cost) return;
  const bonus = (tokens: number) => `+${formatNumber(tokens * PRESTIGE.bonusPerToken * 100)}%`;
  const answer = await ask({
    title: `Buy ${u.name}?`,
    html: `<p><b>${effectText(u)}</b>, forever.</p>
<p>It costs ${u.cost} ${words().token}, so your token bonus drops from ${bonus(state.grassTokens)} to ${bonus(state.grassTokens - u.cost)}.</p>`,
    buttons: { yes: 'Buy it', '': 'Keep my tokens' },
  });
  if (answer !== 'yes' || !buyGrassUpgrade(state, id)) return;
  save();
  play('grass');
  confetti([words().tokenIcon, u.icon], 24);
  refresh();
}

function submitCode(input: string): void {
  const result = redeem(state, input, Date.now());
  ui.codeOk = result.status === 'ok';
  play(ui.codeOk ? 'code' : 'wrong');
  if (result.status === 'ok') {
    ui.codeMessage = result.code.message;
    applySettings();
    save();
    confetti(['✨', '🎉', '🦆', '💎', '🥒']);
    reveal({ heading: 'Secret code accepted', art: '🔓', title: 'You found one!', text: result.code.message });
  } else if (result.status === 'wrong') {
    const options = WRONG_CODE.filter((m) => m !== ui.codeMessage);
    ui.codeMessage = options[Math.floor(Math.random() * options.length)];
  } else {
    ui.codeMessage = { expired: EXPIRED_CODE, used: USED_CODE, blank: BLANK_CODE }[result.status];
  }
  panel.refresh(state, ui);
}

/** Dev tools do nothing unless the save has unlocked them. */
const dev = (action: (button: HTMLElement) => void) => (button: HTMLElement) => {
  if (state.devMode) action(button);
};

// ---------------------------------------------------------------- buttons

const hustleFrom = (el: HTMLElement) => Number(el.closest<HTMLElement>('[data-hustle]')!.dataset.hustle);
const stageFrom = (el: HTMLElement) => parseStage(el.closest<HTMLElement>('[data-stage]')?.dataset.stage ?? '0');

const actions: Record<string, (button: HTMLElement) => void> = {
  tap: (b) => {
    const result = tap(state, stageFrom(b));
    if (result !== 'busy') play(result === 'started' ? 'tap' : 'empty');
  },
  upgrade: (b) => {
    const stage = stageOf(state, stageFrom(b));
    const before = stage.level;
    if (!buyUpgrade(state, stageFrom(b), ui.buyMode)) return;
    const reached = MILESTONES.filter((m) => before < m && stage.level >= m).pop();
    play(reached ? 'milestone' : 'upgrade');
    if (reached) {
      toast(`Level ${reached}! Output doubled.`);
      confetti(['⭐', '✨'], 14);
    }
  },
  unlock: () => {
    if (!unlockShaft(state)) return;
    mine.sync(state);
    play('milestone');
  },
  mode: (b) => {
    const m = b.dataset.mode;
    ui.buyMode = m === 'max' ? 'max' : m === '10' ? 10 : 1;
    document.querySelectorAll('.modes button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  },
  'hustle-run': (b) => {
    if (runHustle(state, hustleFrom(b))) play('tap');
  },
  'hustle-buy': (b) => {
    const i = hustleFrom(b);
    const before = state.hustles[i].level;
    if (!buyHustle(state, i, ui.buyMode)) return;
    const reached = HUSTLE_MILESTONES.filter((m) => before < m && state.hustles[i].level >= m).pop();
    play(reached || before === 0 ? 'milestone' : 'upgrade');
    if (reached) {
      toast(`${worldOf(state).hustles[i].name} hit level ${reached}! Twice as fast.`);
      confetti(['💼', '✨'], 14);
    }
  },
  'hustle-hire': (b) => {
    const i = hustleFrom(b);
    if (!hireHustleManager(state, i)) return;
    const h = worldOf(state).hustles[i];
    toast(`${h.managerIcon} ${h.manager}: “${h.catchphrase}”`);
    play('hire');
  },
  'shop-buy': (b) => {
    if (!buyShopUpgrade(state, b.dataset.id!)) return;
    play('milestone');
    confetti(['🛍️', '✨'], 14);
  },
  'grass-buy': (b) => void spendTokens(b.dataset.id!),
  tab: (b) => panel.toggle(b.dataset.tab!),
  'close-panel': () => panel.close(),
  crew: (b) => {
    ui.stage = stageFrom(b);
    panel.open('crew');
  },
  slot: (b) => {
    const manager = managerAt(state, stageFrom(b));
    if (!manager || !useAbility(manager)) return actions.crew(b);
    toast(`${characterOf(manager).name}: “${characterOf(manager).catchphrase}”`);
    play('boost');
  },
  ability: (b) => {
    const manager = state.managers.find((m) => m.id === Number(b.dataset.id));
    if (manager && useAbility(manager)) play('boost');
  },
  hire: () => {
    const manager = hire(state, ui.stage);
    if (!manager) return;
    const c = characterOf(manager);
    play('hire');
    reveal({ art: portrait(c), title: c.name, text: `“${c.catchphrase}”`, detail: abilityText(c) });
  },
  assign: (b) => assign(state, Number(b.dataset.id), ui.stage),
  fire: (b) => void fire(state, Number(b.dataset.id)),
  mute: () => {
    state.settings.muted = !state.settings.muted;
    applySettings();
  },
  calm: () => {
    state.settings.reducedMotion = !state.settings.reducedMotion;
    applySettings();
  },
  export: () => void copyExport(),
  import: () => void pasteImport(),
  reset: () => void resetGame(),
  gold: () => {
    state.settings.gold = !state.settings.gold;
    applySettings();
  },
  duck: () => {
    const amount = catchDuck(state);
    if (amount <= 0) return;
    toast(`The duck coughs up ${formatNumber(amount)} ${words().currency}.`);
    play('duck');
  },
  travel: () => void fly(),
  'touch-grass': () => void goOutside(),
  'end-tutorial': () => {
    state.tutorial = -1;
  },
  'dev-clout': dev((b) => earn(state, Number(b.dataset.amount))),
  'dev-tokens': dev(() => {
    state.grassTokens += 100;
  }),
  'dev-speed': dev((b) => {
    ui.devSpeed = Number(b.dataset.speed);
  }),
  'dev-event': dev((b) => triggerEvent(state, b.dataset.event as EventId, onEvent)),
  'dev-unlock': dev(() => {
    unlockEverything(state);
    mine.sync(state);
  }),
};

document.addEventListener('click', (e) => {
  const button = (e.target as Element).closest<HTMLElement>('[data-act]');
  if (!button) return;
  actions[button.dataset.act!]?.(button);
  refresh();
});

document.addEventListener('change', (e) => {
  const el = e.target as HTMLSelectElement;
  if (el.dataset.change === 'stage') ui.stage = parseStage(el.value);
  if (el.dataset.change === 'name') state.playerName = el.value.trim().slice(0, 16);
  refresh();
});

document.addEventListener('submit', (e) => {
  if ((e.target as HTMLElement).id !== 'code-form') return;
  e.preventDefault();
  submitCode($<HTMLInputElement>('#code').value);
});

// ---------------------------------------------------------------- loop

function refreshHeader(): void {
  const badge = $('#badge');
  badge.hidden = !state.goldTheme;
  setText(badge, `👑 ${state.playerName || 'VIP'}`);
  const chips = $('#chips');
  while (chips.children.length > state.boosts.length) chips.lastElementChild!.remove();
  while (chips.children.length < state.boosts.length) chips.append(document.createElement('span'));
  state.boosts.forEach((b, i) => setText(chips.children[i] as HTMLElement, `${b.label} · ${formatTime(b.secondsLeft)}`));
  $('#duck').hidden = state.duckLeft <= 0;
}

function refresh(): void {
  checkAchievements(state, onEvent);
  refreshHeader();
  refreshTutorial(state);
  mine.refresh(state, ui.buyMode);
  panel.refresh(state, ui);
  setText($('#clout'), formatNumber(state.clout));
  const { income } = rates(state, true);
  setText($('#rate'), income > 0 ? `${formatNumber(income)}/s` : 'Tap to earn');
  setText($('#currency'), words().currency);
}

/** When the game last moved forward. Saves carry it, so no time is lost or counted twice. */
let last = loaded.save?.savedAt || Date.now();
let lastRefresh = 0;
let lastSave = Date.now();

function advance(): void {
  const now = Date.now();
  const elapsed = Math.max(0, now - last) / 1000;
  last = now;
  if (elapsed < 2) {
    simulate(state, elapsed * ui.devSpeed, 0.25, onEvent);
    tickEvents(state, elapsed * ui.devSpeed, onEvent);
    return;
  }
  // The tab was asleep, or the game was closed.
  const away = catchUp(state, elapsed);
  if (elapsed >= OFFLINE.popupAfterSeconds && away.earned + away.earnedElsewhere > 0 && !document.querySelector('dialog[open]')) {
    void ask({
      title: 'While you were touching grass',
      html: `<div class="big-art" aria-hidden="true">🌱🦶</div>
<p>Your goobers kept digging for ${formatTime(away.counted)} and earned</p>
<p class="payout">${formatNumber(away.earned)} ${words().currency}</p>
${away.earnedElsewhere > 0 ? `<p>and, on ${WORLD_TEXT[otherWorld(state.world)].name},</p><p class="payout">${formatNumber(away.earnedElsewhere)} ${WORLD_TEXT[otherWorld(state.world)].currency}</p>` : ''}
${away.capped ? `<p class="quiet">They stop after ${formatTime(OFFLINE.maxSeconds)}. Union rules.</p>` : ''}`,
      buttons: { ok: 'Nice' },
    });
  }
}

function frame(): void {
  advance();
  mine.animate(state);
  panel.animate(state);
  const now = Date.now();
  if (now - lastRefresh > 100) {
    lastRefresh = now;
    refresh();
  }
  if (now - lastSave > AUTOSAVE_SECONDS * 1000) {
    lastSave = now;
    save();
  }
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) save();
});
window.addEventListener('pagehide', save);

useState(state);
startTicker($('#news'), () => headlines(state.world));
if (loaded.problem) {
  toast('Your save was scrambled, so this is a fresh game. The broken save was set aside, not deleted.', 'bad');
}
requestAnimationFrame(frame);
