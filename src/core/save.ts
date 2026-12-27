/** Turns the game into text and back. Anything odd in a save is repaired or refused, never trusted. */
import { CHARACTERS, OFFLINE, SHAFT, WORLDS, type WorldId } from '../config.ts';
import { ACHIEVEMENT_IDS } from './achievement-ids.ts';
import { MAX_CLOUT, simulate } from './sim.ts';
import { otherWorld } from './worlds.ts';
import {
  newGame,
  newShaft,
  newWorld,
  type Boost,
  type Elevator,
  type Emit,
  type GameState,
  type Manager,
  type StageRef,
  type WorldState,
} from './state.ts';

/**
 * Raise this when the save format changes in a way `clean` cannot absorb
 * (a renamed or re-scaled field), and add a step to MIGRATIONS.
 */
export const SAVE_VERSION = 1;

type Raw = Record<string, unknown>;

/** MIGRATIONS[n] turns the game data of a version n save into version n + 1. */
const MIGRATIONS: Record<number, (game: Raw) => Raw> = {};

export class SaveError extends Error {}

export interface LoadedSave {
  state: GameState;
  savedAt: number;
}

export function serialize(state: GameState, savedAt: number): string {
  return JSON.stringify({ version: SAVE_VERSION, savedAt, game: state });
}

/** Throws SaveError when the text is not a usable save. */
export function deserialize(text: string): LoadedSave {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new SaveError('That is not a Brainrot Tycoon save.');
  }
  if (!isObject(file) || !isObject(file.game) || !Number.isInteger(file.version) || (file.version as number) < 1) {
    throw new SaveError('That is not a Brainrot Tycoon save.');
  }
  const version = file.version as number;
  if (version > SAVE_VERSION) throw new SaveError('This save comes from a newer version of the game.');
  let game = file.game;
  for (let v = version; v < SAVE_VERSION; v++) game = MIGRATIONS[v](game);
  if (!Array.isArray(game.shafts) || game.shafts.length === 0) throw new SaveError('This save is damaged.');
  return { state: clean(game), savedAt: num(file.savedAt, 0) };
}

/** Text that survives copy and paste through chats and emails. */
export function exportSave(state: GameState, savedAt: number): string {
  const bytes = new TextEncoder().encode(serialize(state, savedAt));
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
}

export function importSave(text: string): LoadedSave {
  let json: string;
  try {
    const binary = atob(text.replace(/\s+/g, ''));
    json = new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
  } catch {
    throw new SaveError('That is not a Brainrot Tycoon save.');
  }
  return deserialize(json);
}

// ---------------------------------------------------------------- repair

const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const obj = (v: unknown): Raw => (isObject(v) ? v : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const bool = (v: unknown): boolean => v === true;

function num(v: unknown, fallback: number, min = 0, max = MAX_CLOUT): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}
const int = (v: unknown, fallback: number, min = 0, max = 1e9) => Math.floor(num(v, fallback, min, max));

/** Known ids only, each once. */
const ownedIds = (v: unknown, table: { id: string }[]) =>
  [...new Set(list(v))].filter((id): id is string => table.some((u) => u.id === id));

/** Beyond this, even the biggest balance cannot buy another level. */
const level = (v: unknown) => int(v, 1, 1, 5000);

function cleanWorld(raw: Raw, world: WorldId): WorldState {
  const s = newWorld(world);
  s.clout = num(raw.clout, 0);
  s.runEarned = num(raw.runEarned, 0);
  s.depot = num(raw.depot, 0);
  s.shafts = list(raw.shafts)
    .slice(0, SHAFT.maxShafts)
    .map(obj)
    .map((x) => ({ level: level(x.level), bin: num(x.bin, 0), running: bool(x.running), progress: num(x.progress, 0, 0, 60) }));
  if (s.shafts.length === 0) s.shafts = [newShaft()];

  const e = obj(raw.elevator);
  const phases: Elevator['phase'][] = ['idle', 'down', 'load', 'up', 'unload'];
  const depth = s.shafts.length;
  s.elevator = {
    level: level(e.level),
    phase: phases.find((p) => p === e.phase) ?? 'idle',
    position: num(e.position, 0, 0, depth),
    target: int(e.target, 1, 1, depth),
    timer: num(e.timer, 0, 0, 60),
    load: num(e.load, 0),
  };
  const m = obj(raw.market);
  s.market = { level: level(m.level), running: bool(m.running), progress: num(m.progress, 0, 0, 60), carrying: num(m.carrying, 0) };

  const taken = new Set<StageRef>();
  s.managers = list(raw.managers)
    .map(obj)
    .filter((x) => CHARACTERS.some((c) => c.id === x.characterId))
    .slice(0, 500)
    .map((x, i): Manager => {
      const ref = x.stage as StageRef;
      const valid = (ref === 'elevator' || ref === 'market' || (Number.isInteger(ref) && ref in s.shafts)) && !taken.has(ref);
      if (valid) taken.add(ref);
      return {
        id: i + 1,
        characterId: x.characterId as string,
        stage: valid ? ref : null,
        activeLeft: num(x.activeLeft, 0, 0, 3600),
        cooldownLeft: num(x.cooldownLeft, 0, 0, 3600),
      };
    });
  s.nextManagerId = s.managers.length + 1;

  // Saves from before hustles existed have none of these and simply start at zero.
  const hustles = list(raw.hustles).map(obj);
  s.hustles = s.hustles.map((_, i) => {
    const h = hustles[i] ?? {};
    return { level: int(h.level, 0, 0, 10_000), running: bool(h.running), progress: num(h.progress, 0, 0, 1), managed: bool(h.managed) };
  });
  s.upgrades = ownedIds(raw.upgrades, WORLDS[world].shop);
  s.grassUpgrades = ownedIds(raw.grassUpgrades, WORLDS[world].tokenShop);
  s.grassTokens = int(raw.grassTokens, 0, 0, 1e15);
  return s;
}

function clean(raw: Raw): GameState {
  // Saves from before the Moon have neither field, which means Earth only.
  const world: WorldId = raw.world === 'moon' ? 'moon' : 'earth';
  const parked = isObject(raw.parked) || world === 'moon' ? cleanWorld(obj(raw.parked), otherWorld(world)) : null;
  const s: GameState = { ...newGame(), ...cleanWorld(raw, world), world, parked };

  s.boosts = list(raw.boosts)
    .map(obj)
    .filter((b) => typeof b.id === 'string' && ['income', 'speed', 'price'].includes(b.kind as string))
    .map((b): Boost => ({
      id: b.id as string,
      label: String(b.label ?? '').slice(0, 40),
      kind: b.kind as Boost['kind'],
      multiplier: num(b.multiplier, 1, 0.01, 100),
      secondsLeft: num(b.secondsLeft, 0, 0, 86_400),
    }));
  s.nextEventIn = num(raw.nextEventIn, s.nextEventIn, 0, 3600);
  s.duckLeft = num(raw.duckLeft, 0, 0, 60);
  s.achievements = [...new Set(list(raw.achievements))].filter((id): id is string => ACHIEVEMENT_IDS.includes(id as string));
  for (const [hash, uses] of Object.entries(obj(raw.redeemed))) {
    if (/^[0-9a-f]{64}$/.test(hash)) s.redeemed[hash] = int(uses, 1, 1);
  }
  s.goldTheme = bool(raw.goldTheme);
  s.playerName = typeof raw.playerName === 'string' ? raw.playerName.slice(0, 16) : '';
  s.devMode = bool(raw.devMode);
  s.tutorial = int(raw.tutorial, 0, -1, 20);
  const stats = obj(raw.stats);
  for (const key of Object.keys(s.stats) as (keyof GameState['stats'])[]) s.stats[key] = num(stats[key], 0);
  const settings = obj(raw.settings);
  s.settings = { muted: bool(settings.muted), reducedMotion: bool(settings.reducedMotion), gold: bool(settings.gold) };
  return s;
}

// ---------------------------------------------------------------- time away

/** Runs the automated stages for the time away, up to the cap. */
export function catchUp(state: GameState, seconds: number, emit: Emit = () => {}) {
  const counted = Math.min(OFFLINE.maxSeconds, Math.max(0, seconds));
  const worlds = (): WorldState[] => (state.parked ? [state, state.parked] : [state]);
  const before = worlds().map((w) => ({ clout: w.clout, run: w.runEarned }));
  const { totalEarned, moonEarned } = state.stats;
  simulate(state, counted, Math.max(OFFLINE.stepSeconds, counted / OFFLINE.maxSteps), emit);
  const keep = (from: number, to: number) => from + (to - from) * OFFLINE.efficiency;
  const earned = worlds().map((w, i) => {
    w.clout = keep(before[i].clout, w.clout);
    w.runEarned = keep(before[i].run, w.runEarned);
    return w.clout - before[i].clout;
  });
  state.stats.totalEarned = keep(totalEarned, state.stats.totalEarned);
  state.stats.moonEarned = keep(moonEarned, state.stats.moonEarned);
  return { counted, capped: seconds > OFFLINE.maxSeconds, earned: earned[0], earnedElsewhere: earned[1] ?? 0 };
}
