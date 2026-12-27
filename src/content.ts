import type { WorldId } from './config.ts';

/** Names and jokes. No balance numbers here; those are in config.ts. */

/** One entry per shaft: name, tunnel hue (0-360), decorations. */
const EARTH_SHAFTS: { name: string; hue: number; decor: string }[] = [
  { name: 'The Cringe Quarry', hue: 285, decor: '🪨🦴' },
  { name: 'Lost Sock Dimension', hue: 200, decor: '🧦🧦' },
  { name: 'Soup Cavern', hue: 25, decor: '🍜🥄' },
  { name: 'Duck Tax Office', hue: 50, decor: '🦆🧾' },
  { name: 'Spaghetti Fault Line', hue: 350, decor: '🍝🍅' },
  { name: 'Goose Parliament', hue: 160, decor: '🏛️🪶' },
  { name: 'The Damp Disco', hue: 310, decor: '🪩💧' },
  { name: 'Forbidden Ball Pit', hue: 180, decor: '🔴🔵' },
  { name: 'Haunted Snack Drawer', hue: 265, decor: '👻🍪' },
  { name: 'Moist Library', hue: 95, decor: '📚🐸' },
  { name: 'Potato Senate', hue: 38, decor: '🥔🎩' },
  { name: 'Unskippable Ad Abyss', hue: 0, decor: '📺⏳' },
  { name: 'Yodel Reactor', hue: 140, decor: '⚛️📯' },
  { name: 'Sentient Beanbag Den', hue: 325, decor: '🛋️👁️' },
  { name: 'Cheese Weather Station', hue: 55, decor: '🧀🌦️' },
  { name: 'Gravity Lost & Found', hue: 220, decor: '🪐🧲' },
  { name: 'Intern Labyrinth', hue: 170, decor: '🗂️☕' },
  { name: 'Quantum Laundry', hue: 240, decor: '🧺🌀' },
  { name: 'The Yapping Void', hue: 295, decor: '🕳️💬' },
  { name: "Earth's Belly Button", hue: 15, decor: '🌋🌍' },
];

const MOON_SHAFTS: typeof EARTH_SHAFTS = [
  { name: 'Crater of Mild Concern', hue: 210, decor: '🌑🪨' },
  { name: 'Fondue Fissure', hue: 45, decor: '🫕🥖' },
  { name: 'Lost Astronaut Sock Pit', hue: 190, decor: '🧦👩‍🚀' },
  { name: 'Whispering Vacuum', hue: 260, decor: '🤫🌌' },
  { name: 'The Holey Gallery', hue: 55, decor: '🧀🖼️' },
  { name: 'Blorp Family Basement', hue: 130, decor: '👾📦' },
  { name: 'Satellite Dentist', hue: 175, decor: '🛰️🦷' },
  { name: 'Tunnel of Slow Jumping', hue: 320, decor: '🦘💫' },
  { name: 'Anti-Cow Bunker', hue: 95, decor: '🐄🚫' },
  { name: 'Leftover Rocket Closet', hue: 5, decor: '🚀🧹' },
  { name: 'Gouda Vibrations', hue: 35, decor: '🎶🧀' },
  { name: 'Probe Petting Zoo', hue: 155, decor: '🤖🥕' },
  { name: 'Eclipse Storage', hue: 245, decor: '🌘📦' },
  { name: 'Flag Laundry', hue: 340, decor: '🚩🫧' },
  { name: 'Emergency Parmesan Reserve', hue: 50, decor: '🧂🔒' },
  { name: 'Meteor Lost & Found', hue: 18, decor: '☄️🏷️' },
  { name: 'Echo Chamber (Silent)', hue: 280, decor: '🔇🔇' },
  { name: 'Tentacle Yoga Studio', hue: 300, decor: '🐙🧘' },
  { name: 'Backside of the Dark Side', hue: 230, decor: '🌚🔦' },
  { name: "The Moon's Belly Button", hue: 60, decor: '🌝🕳️' },
];

export const shaftTheme = (index: number, world: WorldId) => (world === 'moon' ? MOON_SHAFTS : EARTH_SHAFTS)[index];

/** Every word that differs between the worlds. */
export const WORLD_TEXT = {
  earth: {
    name: 'Earth',
    icon: '🌍',
    currency: 'Clout',
    ore: 'Aura',
    elevator: 'Vibe Elevator',
    market: 'Aura Market',
    farm: 'Content Farm',
    full: 'All 20 shafts open. The planet is mostly hole now.',
    token: 'Grass Tokens',
    tokenIcon: '🌱',
    tab: 'Grass',
    prestige: 'Touch Grass',
    pitch: 'Go outside. Your mine resets, but you come back with Grass Tokens that boost income forever.',
    yes: 'Go outside',
    no: 'Stay in the cave',
    doneHeading: 'You touched grass',
    doneText: 'It was damp. You are stronger now.',
    confetti: ['🌱', '🍃', '🌼', '🦋'],
    upgrades: 'Grass upgrades',
  },
  moon: {
    name: 'the Moon',
    icon: '🌙',
    currency: 'Cheese',
    ore: 'Goop',
    elevator: 'Bouncevator',
    market: 'Goop Market',
    farm: 'Fromage Factory',
    full: 'All 20 shafts open. The Moon now whistles when it turns.',
    token: 'Moon Crumbs',
    tokenIcon: '✨',
    tab: 'Lick',
    prestige: 'Lick the Moon',
    pitch: 'Science demands it. Your moon mine resets, but you come back with Moon Crumbs that boost Cheese income forever.',
    yes: 'Lick it',
    no: 'Keep my dignity',
    doneHeading: 'You licked the Moon',
    doneText: 'Chalky. Slightly cheddar. Worth it.',
    confetti: ['✨', '🧀', '🌙', '👅'],
    upgrades: 'Crumb upgrades',
  },
} satisfies Record<WorldId, Record<string, string | string[]>>;

const MOON_HEADLINES = [
  'Moon confirms: "yes, I have been following you"',
  'Astronaut drops sandwich, sandwich now a satellite',
  'Cheese futures up, gravity still down',
  'UFO towed for parking in a crater reserved for craters',
  'Local alien enters staring contest with telescope, wins',
  'Dark side of the Moon found: someone left the light off',
  'Moon goober jumps on Monday, lands on Thursday',
  'Tides late again, Moon blames traffic',
  'Flag from old visit now legally the mayor',
  'Area crater voted deepest listener three years running',
  'Rocket returns for charger',
];

export const headlines = (world: WorldId): string[] => (world === 'moon' ? MOON_HEADLINES : HEADLINES);

const HEADLINES = [
  'Local duck declared mayor, immediately bans Tuesdays',
  'Scientists confirm the moon is "just a guy"',
  'Man who said "one more upgrade" now 340 years old',
  'Aura prices soar after pigeon does sick backflip',
  'Study finds 9 in 10 spoons are up to something',
  'Content Farm apologizes for releasing the content',
  'Breaking: nothing. Also broken: everything',
  'Area goober mines so hard he unlocks a second elbow',
  'Lasagna wins chess tournament by refusing to move',
  'Weather today: loud, with a chance of soup',
  'Elevator reports feeling "up and down lately"',
  'World record: snail finishes sentence',
  'Grass reports record loneliness, asks to be touched',
  'Wizard fired for casting "reply all"',
  'Experts warn: that chair saw what you did',
  'Goose Parliament votes 41 to HONK',
  'Toaster refuses interview, gets heated',
  'Llama sues lemon, both somehow win',
  'New diet lets you eat anything except consequences',
  'Your left sock has been promoted to regional manager',
  'Cloud arrested for looking too much like a different cloud',
  'Broccoli claims it was "the main character all along"',
  'Archaeologists unearth ancient tab, still loading',
  'Local cave asks miners to use their inside voices',
  'Stock market replaced by a bigger, wetter market',
];

export const WRONG_CODE = [
  'Nope. The goobers laughed at that one.',
  'That code opened a door. There was a goose behind it.',
  'Incorrect, but delivered with confidence.',
  'We asked the elevator. The elevator said no.',
  'Close! (It was not close.)',
  'Error 404: secret not secreted.',
];
export const EXPIRED_CODE = 'That code went stale. It is basically a crouton now.';
export const USED_CODE = 'You already ate that one. It was delicious.';
export const BLANK_CODE = 'Bold choice, whispering nothing.';

export function stageName(ref: number | 'elevator' | 'market', world: WorldId): string {
  return typeof ref === 'number' ? shaftTheme(ref, world).name : WORLD_TEXT[world][ref];
}
