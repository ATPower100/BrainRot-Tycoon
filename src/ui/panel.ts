/** The tabbed panel: a bottom sheet on phones, a sidebar on wide screens. */
import type { BuyMode } from '../core/economy.ts';
import type { GameState, StageRef } from '../core/state.ts';
import { $, setText } from './dom.ts';

/** Choices that belong to the screen, not to the save. */
export interface UiState {
  /** Stage the crew tab is managing. */
  stage: StageRef;
  buyMode: BuyMode;
  codeMessage: string;
  codeOk: boolean;
  devSpeed: number;
}

export interface Tab {
  id: string;
  icon: string;
  label: string;
  /** The tab is rebuilt only when this string changes, so buttons stay put under a finger. */
  key(state: GameState, ui: UiState): string;
  html(state: GameState, ui: UiState): string;
  /** Updates numbers in place. */
  update?(root: HTMLElement, state: GameState, ui: UiState): void;
  /** Moves things every frame while the tab is showing. */
  animate?(root: HTMLElement, state: GameState): void;
  /** Replaces icon and label when they depend on the world. */
  title?(state: GameState): { icon: string; label: string };
  /** True shows a dot on the tab. */
  alert?(state: GameState): boolean;
}

const wide = matchMedia('(min-width: 1000px)');

export class Panel {
  private current: Tab;
  private key = '';
  private readonly tabs: Tab[];
  private readonly body: HTMLElement;
  private readonly nav: HTMLElement;
  private readonly root: HTMLElement;

  constructor(root: HTMLElement, nav: HTMLElement, tabs: Tab[]) {
    this.root = root;
    this.nav = nav;
    this.tabs = tabs;
    this.current = tabs[0];
    root.innerHTML =
      '<button class="close" data-act="close-panel" aria-label="Close panel">✕</button><div class="panel-body"></div>';
    this.body = root.querySelector<HTMLElement>('.panel-body')!;
    nav.innerHTML = tabs
      .map((t) => `<button data-act="tab" data-tab="${t.id}"><span aria-hidden="true">${t.icon}</span><em>${t.label}</em></button>`)
      .join('');
    wide.addEventListener('change', () => this.markNav());
    this.markNav();
  }

  get isOpen(): boolean {
    return this.root.classList.contains('open');
  }

  /** Whether the player can see this tab right now. */
  isShowing(id: string): boolean {
    return this.current.id === id && (this.isOpen || wide.matches);
  }

  animate(state: GameState): void {
    if (this.key && this.isShowing(this.current.id)) this.current.animate?.(this.body, state);
  }

  open(id: string): void {
    this.current = this.tabs.find((t) => t.id === id) ?? this.current;
    this.key = '';
    this.root.classList.add('open');
    this.root.scrollTop = 0;
    this.markNav();
  }

  toggle(id: string): void {
    if (this.isOpen && this.current.id === id && !wide.matches) this.close();
    else this.open(id);
  }

  close(): void {
    this.root.classList.remove('open');
    this.markNav();
  }

  private markNav(): void {
    const visible = this.isOpen || wide.matches;
    for (const b of this.nav.querySelectorAll<HTMLElement>('button')) {
      b.setAttribute('aria-pressed', String(visible && b.dataset.tab === this.current.id));
    }
  }

  refresh(state: GameState, ui: UiState): void {
    for (const t of this.tabs) {
      const button = this.nav.querySelector<HTMLElement>(`[data-tab="${t.id}"]`)!;
      button.classList.toggle('alert', t.alert?.(state) ?? false);
      const title = t.title?.(state);
      if (title) {
        setText($('span', button), title.icon);
        setText($('em', button), title.label);
      }
    }
    if (!this.isOpen && !wide.matches) return;
    const key = this.current.id + this.current.key(state, ui);
    if (key !== this.key) {
      this.key = key;
      this.body.innerHTML = this.current.html(state, ui);
    }
    this.current.update?.(this.body, state, ui);
  }
}
