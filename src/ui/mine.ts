/** Draws the surface, the elevator and the shafts. Reads state, never changes it. */
import { MILESTONES, MOON, type WorldId } from '../config.ts';
import { WORLD_TEXT, shaftTheme, stageName } from '../content.ts';
import {
  capacity,
  characterOf,
  cycleSeconds,
  managerAt,
  nextMilestone,
  nextShaftCost,
  rates,
  upgradeQuote,
  type BuyMode,
} from '../core/economy.ts';
import { formatNumber, formatTime } from '../core/format.ts';
import type { GameState, StageRef } from '../core/state.ts';
import { cabin, crystals, farm, goober, portrait } from './art.ts';
import { $, setText, toElement } from './dom.ts';

const MAX_WORKERS = 3;

const controls = (ref: StageRef, world: WorldId) => `
<div class="controls" data-stage="${ref}">
  <button class="slot" data-act="slot"></button>
  <button class="info" data-act="crew">
    <strong>${stageName(ref, world)}</strong>
    <span class="sub"><b class="lv"></b> <span class="rate"></span></span>
    <span class="meter"><i></i></span>
  </button>
  <button class="buy" data-act="upgrade"><span class="gain"></span><b class="cost"></b></button>
</div>`;

const shaftRow = (i: number, world: WorldId) => {
  const t = shaftTheme(i, world);
  return `
<div class="row shaft" data-stage="${i}" style="--h:${t.hue}">
  <button class="scene" data-act="tap" aria-label="Mine ${WORLD_TEXT[world].ore} in ${t.name}">
    <span class="decor" aria-hidden="true">${t.decor}</span>
    <span class="depth" aria-hidden="true">${i + 1}</span>
    ${crystals}
    ${`<span class="worker">${goober(t.hue + 150)}</span>`.repeat(MAX_WORKERS)}
    <span class="bin"><span class="bin-label">0</span></span>
    <span class="tap-hint">TAP!</span>
  </button>
  ${controls(i, world)}
</div>`;
};

interface StageView {
  ref: StageRef;
  root: HTMLElement;
  slot: HTMLButtonElement;
  slotKey: string;
  level: HTMLElement;
  rate: HTMLElement;
  meter: HTMLElement;
  buy: HTMLButtonElement;
  gain: HTMLElement;
  cost: HTMLElement;
}

export class MineView {
  private stages: StageView[] = [];
  private shaftScenes: { scene: HTMLElement; workers: HTMLElement[]; bin: HTMLElement; width: number }[] = [];
  private stops: number[] = [0];
  private surfaceWidth = 0;
  private world: WorldId | undefined;
  private readonly root: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
    new ResizeObserver(() => this.measure()).observe(root);
  }

  private build(world: WorldId): void {
    this.world = world;
    const text = WORLD_TEXT[world];
    const [sun, cloud] = world === 'moon' ? ['🌍', '🛸'] : ['🌞', '☁️'];
    this.root.innerHTML = `
<section class="surface">
  <button class="scene sky" data-act="tap" data-stage="market" aria-label="Carry ${text.ore} to the ${text.farm}">
    <span class="sun" aria-hidden="true">${sun}</span>
    <span class="cloud" aria-hidden="true">${cloud}</span><span class="cloud two" aria-hidden="true">${cloud}</span>
    <span class="tower" aria-hidden="true"></span>
    <span class="depot"><span class="bin-label">0</span></span>
    <span class="worker">${goober(95)}</span>
    ${farm}
    <span class="tap-hint">TAP!</span>
  </button>
  <button class="travel" data-act="travel" hidden></button>
  <div class="row">${controls('elevator', world)}</div>
  <div class="row">${controls('market', world)}</div>
</section>
<section class="shafts"></section>
<div class="row"><button class="unlock" data-act="unlock"><span></span><b></b></button></div>
<button class="track" data-act="tap" data-stage="elevator" aria-label="Run the elevator">
  <span class="cable"></span><span class="cabin">${cabin}<span class="load"></span></span>
  <span class="tap-hint">TAP!</span>
</button>`;
  }

  /** Matches the rows to the number of open shafts. Call after anything structural. */
  sync(state: GameState): void {
    if (this.world !== state.world) this.build(state.world);
    const holder = $('.shafts', this.root);
    while (holder.children.length > state.shafts.length) holder.lastElementChild!.remove();
    while (holder.children.length < state.shafts.length) holder.append(toElement(shaftRow(holder.children.length, state.world)));

    this.stages = [...this.root.querySelectorAll<HTMLElement>('.controls')].map((root) => ({
      ref: parseStage(root.dataset.stage!),
      root,
      slot: $<HTMLButtonElement>('.slot', root),
      slotKey: '',
      level: $('.lv', root),
      rate: $('.rate', root),
      meter: $('.meter i', root),
      buy: $<HTMLButtonElement>('.buy', root),
      gain: $('.gain', root),
      cost: $('.cost', root),
    }));
    this.shaftScenes = [...holder.children].map((row) => ({
      scene: $('.scene', row),
      workers: [...row.querySelectorAll<HTMLElement>('.worker')],
      bin: $('.bin-label', row),
      width: 0,
    }));
    this.measure();
  }

  private measure(): void {
    if (!this.world) return;
    const top = this.root.getBoundingClientRect().top;
    const middle = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.top - top + r.height / 2;
    };
    this.stops = [middle($('.sky', this.root)), ...this.shaftScenes.map((s) => middle(s.scene))];
    for (const s of this.shaftScenes) s.width = s.scene.clientWidth;
    this.surfaceWidth = $('.sky', this.root).clientWidth;
  }

  /** Positions of moving things. Runs every frame. */
  animate(state: GameState): void {
    this.shaftScenes.forEach((view, i) => {
      const shaft = state.shafts[i];
      if (!shaft) return;
      const t = shaft.running ? shaft.progress / cycleSeconds(i) : 0;
      const count = Math.min(MAX_WORKERS, 1 + MILESTONES.filter((m) => shaft.level >= m).length);
      const start = 52;
      const end = view.width - 112;
      view.workers.forEach((worker, k) => {
        worker.hidden = k >= count;
        if (worker.hidden) return;
        // Out during the first 30%, dig until 75%, then carry it back.
        const walk = t < 0.3 ? t / 0.3 : t < 0.75 ? 1 : (1 - t) / 0.25;
        const x = start + (end - start) * walk - k * 15 * walk + k * 6 * (1 - walk);
        worker.style.transform = `translateX(${x}px) scaleX(${t >= 0.75 ? -1 : 1})`;
        worker.className = `worker ${!shaft.running ? 'idle' : walk === 1 ? 'dig' : 'walk'}${t >= 0.75 ? ' full' : ''}`;
      });
    });

    const { position, phase } = state.elevator;
    const floor = Math.min(this.stops.length - 1, Math.floor(position));
    const from = this.stops[floor];
    const to = this.stops[Math.min(this.stops.length - 1, floor + 1)];
    const cabinEl = $('.cabin', this.root);
    cabinEl.style.transform = `translateY(${from + (to - from) * (position - floor) - 28}px)`;
    cabinEl.classList.toggle('busy', phase === 'load' || phase === 'unload');

    const m = state.market;
    const t = m.running ? m.progress / cycleSeconds('market') : 0;
    const out = t < 0.5 ? t * 2 : (1 - t) * 2;
    const worker = $('.sky .worker', this.root);
    const start = 104;
    const end = Math.max(start + 20, this.surfaceWidth - 168);
    worker.style.transform = `translateX(${start + (end - start) * out}px) scaleX(${t >= 0.5 ? -1 : 1})`;
    worker.className = `worker ${m.running ? 'walk' : 'idle'}${m.carrying > 0 ? ' full' : ''}`;
  }

  /** Numbers and buttons. Runs a few times a second. */
  refresh(state: GameState, mode: BuyMode): void {
    const now = rates(state);
    const text = WORLD_TEXT[state.world];
    const travel = $<HTMLButtonElement>('.travel', this.root);
    travel.hidden = !state.parked && state.stats.totalEarned < MOON.teaseAt;
    setText(
      travel,
      state.world === 'moon' ? '🌍 Earth' : state.parked ? '🚀 Moon' : `🚀 ${formatNumber(MOON.unlockCost)}`,
    );
    travel.setAttribute('aria-label', state.parked ? `Fly to ${state.world === 'moon' ? 'Earth' : 'the Moon'}` : 'Buy a rocket to the Moon');
    travel.classList.toggle('ready', !state.parked && state.clout >= MOON.unlockCost);
    for (const view of this.stages) {
      const { ref } = view;
      const manager = managerAt(state, ref);
      const level = typeof ref === 'number' ? state.shafts[ref].level : state[ref].level;
      const slow =
        state.stats.playSeconds > 30 && (typeof ref === 'number' ? now.bottleneck === 'shafts' : now.bottleneck === ref);

      this.refreshSlot(view, state);
      const next = nextMilestone(level);
      const previous = MILESTONES.filter((m) => m <= level).pop() ?? 0;
      setText(view.level, `Lv ${level}`);
      const perSecond = typeof ref === 'number' ? now.shafts[ref] : now[ref];
      setText(view.rate, `${formatNumber(perSecond)}/s${next ? ` · x2@${next}` : ''}`);
      view.meter.style.width = `${next ? ((level - previous) / (next - previous)) * 100 : 100}%`;
      view.root.classList.toggle('slowest', slow);

      const quote = upgradeQuote(state, ref, mode);
      setText(view.gain, `▲ +${quote.count}`);
      setText(view.cost, formatNumber(quote.cost, 'up'));
      view.buy.disabled = !quote.affordable;
      view.buy.setAttribute('aria-label', `Upgrade ${stageName(ref, state.world)} by ${quote.count} for ${formatNumber(quote.cost, 'up')} ${text.currency}`);

      const idle =
        !manager &&
        (typeof ref === 'number'
          ? !state.shafts[ref].running
          : ref === 'elevator'
            ? state.elevator.phase === 'idle' && state.shafts.some((s) => s.bin > 0)
            : !state.market.running && state.depot > 0);
      const scene =
        typeof ref === 'number' ? this.shaftScenes[ref].scene : $(ref === 'market' ? '.sky' : '.track', this.root);
      scene.classList.toggle('tappable', idle);
    }
    this.shaftScenes.forEach((view, i) => setText(view.bin, formatNumber(state.shafts[i].bin)));
    setText($('.depot .bin-label', this.root), formatNumber(state.depot));
    setText($('.cabin .load', this.root), state.elevator.load > 0 ? formatNumber(state.elevator.load) : '');
    $('.cabin', this.root).title = `Holds ${formatNumber(capacity(state, 'elevator'))}`;

    const cost = nextShaftCost(state);
    const unlock = $<HTMLButtonElement>('.unlock', this.root);
    unlock.disabled = cost === undefined || state.clout < cost;
    setText(
      $('span', unlock),
      cost === undefined ? text.full : `⛏️ Dig ${stageName(state.shafts.length, state.world)}`,
    );
    setText($('b', unlock), cost === undefined ? '' : formatNumber(cost, 'up'));
  }

  private refreshSlot(view: StageView, state: GameState): void {
    const manager = managerAt(state, view.ref);
    const key = manager ? `${manager.id}` : 'none';
    if (key !== view.slotKey) {
      view.slotKey = key;
      view.slot.innerHTML = manager
        ? `${portrait(characterOf(manager))}<span class="timer"></span>`
        : '<span class="empty">+</span><span class="timer">HIRE</span>';
      view.slot.setAttribute(
        'aria-label',
        manager
          ? `Use the ability of ${characterOf(manager).name}, ${stageName(view.ref, state.world)}`
          : `Hire a manager for ${stageName(view.ref, state.world)}`,
      );
    }
    if (!manager) return;
    const { activeLeft, cooldownLeft } = manager;
    view.slot.classList.toggle('active', activeLeft > 0);
    view.slot.classList.toggle('ready', activeLeft <= 0 && cooldownLeft <= 0);
    setText($('.timer', view.slot), activeLeft > 0 ? formatTime(activeLeft) : cooldownLeft > 0 ? formatTime(cooldownLeft) : 'BOOST');
  }

  /** The element a floating number for this stage should rise from. */
  anchor(ref: StageRef): HTMLElement {
    if (ref === 'elevator') return $('.depot', this.root);
    if (ref === 'market') return $('.farm', this.root);
    return $('.bin', this.shaftScenes[ref].scene);
  }
}

export function parseStage(value: string): StageRef {
  return value === 'elevator' || value === 'market' ? value : Number(value);
}
