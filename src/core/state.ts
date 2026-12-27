import { EVENTS, WORLDS, type World, type WorldId } from '../config.ts';

export type { WorldId };

/** A shaft is its index (0 = the top one). */
export type StageRef = number | 'elevator' | 'market';

export interface Shaft {
  level: number;
  /** Aura waiting for the elevator. */
  bin: number;
  running: boolean;
  /** Seconds into the current trip, measured at normal speed. */
  progress: number;
}

export interface Elevator {
  level: number;
  phase: 'idle' | 'down' | 'load' | 'up' | 'unload';
  /** 0 = surface, 1 = first shaft, 2 = second shaft... */
  position: number;
  target: number;
  timer: number;
  load: number;
}

export interface Market {
  level: number;
  running: boolean;
  progress: number;
  carrying: number;
}

export interface Manager {
  id: number;
  characterId: string;
  stage: StageRef | null;
  activeLeft: number;
  cooldownLeft: number;
}

export interface HustleState {
  /** 0 = not opened yet. */
  level: number;
  running: boolean;
  /** Share of the current cycle that is done, 0 to 1. */
  progress: number;
  managed: boolean;
}

export interface Boost {
  id: string;
  label: string;
  kind: 'income' | 'speed' | 'price';
  multiplier: number;
  secondsLeft: number;
}

/** Everything that exists once per world. On the Moon, `clout` holds Cheese. */
export interface WorldState {
  clout: number;
  runEarned: number;
  shafts: Shaft[];
  elevator: Elevator;
  market: Market;
  /** Aura at the surface, waiting to be carried to the Content Farm. */
  depot: number;
  managers: Manager[];
  nextManagerId: number;
  /** Same order as the world's hustles in config. */
  hustles: HustleState[];
  /** Ids of owned one-time upgrades. Replace these arrays, never push to them. */
  upgrades: string[];
  grassUpgrades: string[];
  /** Grass Tokens on Earth, Moon Crumbs on the Moon. */
  grassTokens: number;
}

/** The current world's fields sit directly in here; see worlds.ts. */
export interface GameState extends WorldState {
  world: WorldId;
  /** The world the player is not on. Null until the Moon is unlocked. */
  parked: WorldState | null;
  boosts: Boost[];
  nextEventIn: number;
  /** Seconds left to catch the golden duck. 0 = no duck. */
  duckLeft: number;
  achievements: string[];
  /** Hash of each redeemed code -> how many times it was used. */
  redeemed: Record<string, number>;
  /** True once unlocked; settings.gold turns it on and off. */
  goldTheme: boolean;
  /** Shown on the VIP badge. */
  playerName: string;
  devMode: boolean;
  /** Current tutorial step; -1 = finished. */
  tutorial: number;
  stats: {
    /** Clout only. */
    totalEarned: number;
    /** Cheese only. */
    moonEarned: number;
    taps: number;
    hires: number;
    ducks: number;
    prestiges: number;
    playSeconds: number;
  };
  settings: { muted: boolean; reducedMotion: boolean; gold: boolean };
}

export const newShaft = (): Shaft => ({ level: 1, bin: 0, running: false, progress: 0 });

export const newElevator = (): Elevator => ({
  level: 1,
  phase: 'idle',
  position: 0,
  target: 1,
  timer: 0,
  load: 0,
});

export const newMarket = (): Market => ({ level: 1, running: false, progress: 0, carrying: 0 });

export const newHustle = (): HustleState => ({ level: 0, running: false, progress: 0, managed: false });

export const worldOf = (state: { world: WorldId }): World => WORLDS[state.world];

export function newWorld(world: WorldId): WorldState {
  return {
    clout: 0,
    runEarned: 0,
    shafts: [newShaft()],
    elevator: newElevator(),
    market: newMarket(),
    depot: 0,
    managers: [],
    nextManagerId: 1,
    hustles: WORLDS[world].hustles.map(newHustle),
    upgrades: [],
    grassUpgrades: [],
    grassTokens: 0,
  };
}

export const WORLD_KEYS = Object.keys(newWorld('earth')) as (keyof WorldState)[];

export function newGame(): GameState {
  return {
    ...newWorld('earth'),
    world: 'earth',
    parked: null,
    boosts: [],
    nextEventIn: EVENTS.firstAfterSeconds,
    duckLeft: 0,
    achievements: [],
    redeemed: {},
    goldTheme: false,
    playerName: '',
    devMode: false,
    tutorial: 0,
    stats: { totalEarned: 0, moonEarned: 0, taps: 0, hires: 0, ducks: 0, prestiges: 0, playSeconds: 0 },
    settings: { muted: false, reducedMotion: false, gold: false },
  };
}

/** Things the simulation reports so the UI can show or play them. */
export type GameEvent =
  | { type: 'mined'; shaft: number; amount: number }
  | { type: 'delivered'; amount: number }
  | { type: 'sold'; amount: number }
  | { type: 'hustle'; index: number; amount: number }
  | { type: 'random'; title: string; text: string }
  | { type: 'achievement'; id: string };

export type Emit = (event: GameEvent) => void;
