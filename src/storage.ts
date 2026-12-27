/** The only file that touches localStorage. Every call survives it being full, blocked or broken. */
import { deserialize, serialize, type LoadedSave } from './core/save.ts';
import type { GameState } from './core/state.ts';

const KEY = 'brainrot-tycoon-save';
const BROKEN_KEY = 'brainrot-tycoon-broken-save';

export function saveGame(state: GameState, savedAt: number): boolean {
  try {
    localStorage.setItem(KEY, serialize(state, savedAt));
    return true;
  } catch {
    return false;
  }
}

/** `problem` is set when a save existed but could not be used; a copy is kept aside. */
export function loadGame(): { save?: LoadedSave; problem?: string } {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
    if (text === null) return {};
    return { save: deserialize(text) };
  } catch (error) {
    try {
      if (text !== null) localStorage.setItem(BROKEN_KEY, text);
    } catch {
      // Nothing more we can do; the player still gets a fresh game.
    }
    return { problem: error instanceof Error ? error.message : 'Unknown problem' };
  }
}
