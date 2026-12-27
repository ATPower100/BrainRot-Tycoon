/**
 * BRAINROT TYCOON - every balance number lives in this file.
 * Change a value, save, and the dev server reloads the game.
 * After big changes run `npm run balance` to see how the pacing moved.
 */

export type AbilityKind = 'speed' | 'capacity' | 'discount';
export type Rarity = 'mid' | 'bussin' | 'sigma' | 'goated';

// ---------------------------------------------------------------- upgrades

/** Upgrade cost = baseCost * COST_GROWTH ^ level. */
export const COST_GROWTH = 1.15;

/** Reaching each of these levels multiplies that stage's output. */
export const MILESTONES = [10, 25, 50, 100];
export const MILESTONE_MULTIPLIER = 2;

// ---------------------------------------------------------------- stages
//
// capacity at level L = baseCapacity * L * capacityGrowth^(L-1) * milestones
// speed at level L    = 1 + speedPerLevel * (L-1), never above maxSpeed

export const SHAFT = {
  maxShafts: 20,
  /** Aura per trip for shaft 1 at level 1. Each deeper shaft multiplies it. */
  baseCapacity: 10,
  capacityPerShaft: 6.5,
  capacityGrowth: 1,
  /** Seconds for one mining trip in shaft 1; deeper shafts take a bit longer. */
  cycleSeconds: 3,
  extraCyclePerShaft: 0.15,
  speedPerLevel: 0.01,
  maxSpeed: 2.5,
  /** Upgrade base cost for shaft 1, and the multiplier per deeper shaft. */
  baseCost: 8,
  costPerShaft: 9,
  /** Price to open shaft 2, and the multiplier per deeper shaft. */
  unlockCost: 4000,
  unlockPerShaft: 10,
};

export const ELEVATOR = {
  baseCapacity: 20,
  capacityGrowth: 1.095,
  secondsPerFloor: 1,
  loadSeconds: 0.3,
  unloadSeconds: 0.4,
  speedPerLevel: 0.02,
  maxSpeed: 5,
  baseCost: 45,
};

export const MARKET = {
  baseCapacity: 20,
  capacityGrowth: 1.095,
  cycleSeconds: 4,
  speedPerLevel: 0.01,
  maxSpeed: 2.5,
  baseCost: 45,
};

/** Clout made from one Aura before multipliers. */
export const CLOUT_PER_AURA = 1;

// ---------------------------------------------------------------- managers

/** Hire price = baseCost * costGrowth ^ (managers on your roster). */
export const HIRING = { baseCost: 4000, costGrowth: 3.5 };

export const RARITIES: Record<
  Rarity,
  { label: string; weight: number; boost: number; discount: number; seconds: number; cooldown: number }
> = {
  // boost: multiplier for speed/capacity abilities. discount: 0.2 = 20% off.
  mid: { label: 'Mid', weight: 58, boost: 2, discount: 0.2, seconds: 30, cooldown: 240 },
  bussin: { label: 'Bussin', weight: 28, boost: 3, discount: 0.3, seconds: 45, cooldown: 240 },
  sigma: { label: 'Sigma', weight: 11, boost: 4, discount: 0.4, seconds: 60, cooldown: 240 },
  goated: { label: 'Goated', weight: 3, boost: 6, discount: 0.5, seconds: 90, cooldown: 240 },
};

export interface Character {
  id: string;
  name: string;
  /** Two emoji: the main body and the thing it is fused with. */
  art: [string, string];
  rarity: Rarity;
  ability: AbilityKind;
  catchphrase: string;
  /** VIP characters never appear in random hires and survive Touch Grass. */
  vip?: boolean;
  /** Optional override of the rarity's ability numbers. */
  boost?: number;
  seconds?: number;
}

export const CHARACTERS: Character[] = [
  { id: 'waffle', name: 'Waffle Gerald', art: ['🦆', '🧇'], rarity: 'mid', ability: 'speed', catchphrase: 'Quack. Syrup. Repeat.' },
  { id: 'broccolobster', name: 'Broccolobster', art: ['🦞', '🥦'], rarity: 'mid', ability: 'capacity', catchphrase: 'Pinch your vegetables!' },
  { id: 'snailbox', name: 'Professor Snailbox', art: ['🐌', '📬'], rarity: 'mid', ability: 'discount', catchphrase: 'Arriving in 4 to 6 business years.' },
  { id: 'vendguin', name: 'Vendguin', art: ['🐧', '🥫'], rarity: 'mid', ability: 'capacity', catchphrase: 'Insert coin. Receive fish. No refunds.' },
  { id: 'llamanade', name: 'Llamanade', art: ['🦙', '🍋'], rarity: 'bussin', ability: 'speed', catchphrase: 'Squeeze the day, spit out the rest.' },
  { id: 'toasterpotamus', name: 'Toasterpotamus', art: ['🦛', '🍞'], rarity: 'bussin', ability: 'capacity', catchphrase: 'I am not stuck. I am toasting.' },
  { id: 'deerstache', name: 'Count Deerstache', art: ['🦌', '🥸'], rarity: 'bussin', ability: 'discount', catchphrase: 'My lip antlers demand a bargain.' },
  { id: 'honkalamp', name: 'Sir Honks-a-Lamp', art: ['🦢', '💡'], rarity: 'sigma', ability: 'speed', catchphrase: 'HONK! Let there be light.' },
  { id: 'giraffridge', name: 'Giraffrigerator', art: ['🦒', '🧊'], rarity: 'sigma', ability: 'capacity', catchphrase: 'Chill all the way up.' },
  { id: 'slothrocket', name: 'Slothrocket 9000', art: ['🦥', '🚀'], rarity: 'goated', ability: 'speed', catchphrase: 'Three... two... ... ... nap.' },
  { id: 'pickleflamingo', name: 'Emperor Pickleflamingo', art: ['🦩', '🥒'], rarity: 'goated', ability: 'capacity', catchphrase: 'You may now kiss the brine.', vip: true, boost: 8, seconds: 120 },
];

// ---------------------------------------------------------------- side hustles
//
// payout per cycle = payout * level * bonuses. Timers halve at HUSTLE_MILESTONES.

export interface Hustle {
  id: string;
  name: string;
  icon: string;
  /** Price of the first level, and how much each further level adds. */
  baseCost: number;
  costGrowth: number;
  /** Clout per level each time the bar fills. */
  payout: number;
  seconds: number;
  /** One fixed price. The manager then restarts the timer until you Touch Grass. */
  managerCost: number;
  manager: string;
  managerIcon: string;
  catchphrase: string;
}

/** Saves store hustles by position: add new ones at the end and do not reorder. */
export const HUSTLES: Hustle[] = [
  { id: 'socks', name: 'Sock Rental', icon: '🧦', baseCost: 60, costGrowth: 1.09, payout: 1.5, seconds: 1.5, managerCost: 1500, manager: 'Barry Footman', managerIcon: '🦶', catchphrase: 'Returned damp? That is extra.' },
  { id: 'memes', name: 'Used Meme Lot', icon: '🖼️', baseCost: 1200, costGrowth: 1.12, payout: 40, seconds: 4, managerCost: 25e3, manager: 'Honest-ish Dave', managerIcon: '🤠', catchphrase: 'Only one previous laugh!' },
  { id: 'soup', name: 'Soup Subscription', icon: '🍲', baseCost: 25e3, costGrowth: 1.12, payout: 1200, seconds: 10, managerCost: 400e3, manager: 'Ladle Gary', managerIcon: '🥄', catchphrase: 'You cannot cancel soup.' },
  { id: 'llama', name: 'Llama Car Wash', icon: '🦙', baseCost: 600e3, costGrowth: 1.12, payout: 50e3, seconds: 30, managerCost: 8e6, manager: 'Suds McSpit', managerIcon: '🧽', catchphrase: 'Ptoo. Next!' },
  { id: 'timeshare', name: 'Haunted Timeshare', icon: '👻', baseCost: 15e6, costGrowth: 1.12, payout: 2.6e6, seconds: 90, managerCost: 200e6, manager: 'The Boo Keeper', managerIcon: '📒', catchphrase: 'One week a year. Forever.' },
  { id: 'naps', name: 'Nap Academy', icon: '😴', baseCost: 400e6, costGrowth: 1.12, payout: 150e6, seconds: 300, managerCost: 5e9, manager: 'Dean Snorington', managerIcon: '🎓', catchphrase: 'Class is dismi... zzz.' },
  { id: 'moon', name: 'Discount Moon Tours', icon: '🌙', baseCost: 12e9, costGrowth: 1.12, payout: 12e9, seconds: 1200, managerCost: 150e9, manager: 'Captain Probably', managerIcon: '👩‍🚀', catchphrase: 'We will probably land.' },
  { id: 'bank', name: 'Bank of Vibes', icon: '🏦', baseCost: 400e9, costGrowth: 1.12, payout: 900e9, seconds: 3600, managerCost: 5e12, manager: 'Baroness Von Yep', managerIcon: '🎩', catchphrase: 'Approved. No idea what for.' },
];

/** Each of these levels halves that hustle's timer. */
export const HUSTLE_MILESTONES = [25, 50, 100, 200, 300, 400];
/** Getting every hustle to one of these levels multiplies all hustle payouts. */
export const EVERY_HUSTLE = { levels: [10, 25, 50, 100, 200, 300, 400], multiplier: 2 };

/** How the mine and the hustles help each other. */
export const SYNERGY = {
  /** Every open shaft after the first multiplies hustle payouts by this. */
  hustlePerShaft: 1.25,
  /** Every hustle timer milestone adds this much elevator and market speed (0.05 = +5%). */
  mineSpeedPerMilestone: 0.05,
};

// ---------------------------------------------------------------- one-time upgrades

export type UpgradeTarget = 'income' | 'hustles' | 'shafts' | 'elevator' | 'market' | `hustle:${string}`;

export interface OneTimeUpgrade {
  id: string;
  name: string;
  icon: string;
  cost: number;
  effects: Partial<Record<UpgradeTarget, number>>;
  /** Special powers, used by Grass upgrades. */
  startClout?: number;
  keepHustleManagers?: boolean;
}

/** Bought with Clout. Reset by Touch Grass. */
export const SHOP_UPGRADES: OneTimeUpgrade[] = [
  { id: 'socks-1', name: 'Left Socks Too', icon: '🧦', cost: 8e3, effects: { 'hustle:socks': 3 } },
  { id: 'shafts-1', name: 'Bigger Spoons', icon: '🥄', cost: 40e3, effects: { shafts: 2 } },
  { id: 'memes-1', name: 'Fresh Coat of Irony', icon: '🎨', cost: 150e3, effects: { 'hustle:memes': 3 } },
  { id: 'elevator-1', name: 'Greased Vibes', icon: '🛗', cost: 500e3, effects: { elevator: 2 } },
  { id: 'soup-1', name: 'Chunky Tier', icon: '🥕', cost: 2.5e6, effects: { 'hustle:soup': 3 } },
  { id: 'market-1', name: 'Deeper Pockets', icon: '👖', cost: 8e6, effects: { market: 2 } },
  { id: 'llama-1', name: 'Double-Barrel Llama', icon: '🦙', cost: 50e6, effects: { 'hustle:llama': 3 } },
  { id: 'hustles-1', name: 'Motivational Goose Poster', icon: '🪧', cost: 400e6, effects: { hustles: 2 } },
  { id: 'timeshare-1', name: 'Second Ghost Free', icon: '👻', cost: 1.5e9, effects: { 'hustle:timeshare': 3 } },
  { id: 'shafts-2', name: 'Spoons That Are Also Forks', icon: '🍴', cost: 10e9, effects: { shafts: 2 } },
  { id: 'naps-1', name: 'Advanced Pillow Theory', icon: '🛏️', cost: 40e9, effects: { 'hustle:naps': 3 } },
  { id: 'socks-2', name: 'Socks for Hands', icon: '🧤', cost: 200e9, effects: { 'hustle:socks': 20 } },
  { id: 'moon-1', name: 'Round Trip Option', icon: '🌙', cost: 1e12, effects: { 'hustle:moon': 3 } },
  { id: 'elevator-2', name: 'Second Up Button', icon: '🔼', cost: 5e12, effects: { elevator: 3 } },
  { id: 'market-2', name: 'Wheelbarrow With Dreams', icon: '🛒', cost: 8e12, effects: { market: 3 } },
  { id: 'bank-1', name: 'Vibes Now Insured', icon: '🏦', cost: 40e12, effects: { 'hustle:bank': 3 } },
  { id: 'hustles-2', name: 'Business Hat, Business Shoes', icon: '👞', cost: 300e12, effects: { hustles: 3 } },
  { id: 'shafts-3', name: 'Gravity Coupon', icon: '🎟️', cost: 3e15, effects: { shafts: 3 } },
  { id: 'memes-2', name: 'Vintage Reaction Images', icon: '📼', cost: 20e15, effects: { 'hustle:memes': 30 } },
  { id: 'soup-2', name: 'Soup Pipeline', icon: '🚰', cost: 200e15, effects: { 'hustle:soup': 30 } },
  { id: 'logistics-3', name: 'Everything Is a Slide Now', icon: '🛝', cost: 2e18, effects: { elevator: 4, market: 4 } },
  { id: 'llama-2', name: 'Llama Union Deal', icon: '📜', cost: 20e18, effects: { 'hustle:llama': 30 } },
  { id: 'hustles-3', name: 'Synergy, Whatever That Is', icon: '🌀', cost: 300e18, effects: { hustles: 5 } },
  { id: 'income-1', name: 'The Big Number Button', icon: '🔴', cost: 5e21, effects: { income: 5 } },
  { id: 'timeshare-2', name: 'Ghosts With Benefits', icon: '🪦', cost: 60e18, effects: { 'hustle:timeshare': 25 } },
  { id: 'shafts-4', name: 'Emotional Support Drill', icon: '🔩', cost: 1e21, effects: { shafts: 4 } },
  { id: 'naps-2', name: 'Doctorate in Snoozing', icon: '🧸', cost: 20e21, effects: { 'hustle:naps': 25 } },
  { id: 'moon-2', name: 'Moon Tours, Now With Moon', icon: '🌝', cost: 80e21, effects: { 'hustle:moon': 20 } },
  { id: 'bank-2', name: 'Compound Vibes', icon: '📈', cost: 400e21, effects: { 'hustle:bank': 20 } },
  { id: 'logistics-4', name: 'Teleporter, Mostly Safe', icon: '🌀', cost: 2e24, effects: { elevator: 5, market: 5 } },
  { id: 'hustles-4', name: 'Hustle Culture (the Yogurt)', icon: '🥛', cost: 10e24, effects: { hustles: 5 } },
  { id: 'socks-3', name: 'Infinite Left Sock Glitch', icon: '♾️', cost: 60e24, effects: { 'hustle:socks': 2000 } },
  { id: 'income-2', name: 'Bigger, Redder Button', icon: '🟥', cost: 500e24, effects: { income: 5 } },
  { id: 'memes-3', name: 'Museum of Mildly Funny', icon: '🏛️', cost: 3e27, effects: { 'hustle:memes': 1000 } },
  { id: 'soup-3', name: 'Soup Becomes Legal Tender', icon: '⚖️', cost: 20e27, effects: { 'hustle:soup': 800 } },
  { id: 'shafts-5', name: 'Politely Ask the Rocks', icon: '🪨', cost: 100e27, effects: { shafts: 8 } },
  { id: 'llama-3', name: 'Pressure-Rated Llamas', icon: '💦', cost: 700e27, effects: { 'hustle:llama': 600 } },
  { id: 'timeshare-3', name: 'The Afterlife Has a Pool', icon: '🏊', cost: 4e30, effects: { 'hustle:timeshare': 400 } },
  { id: 'logistics-5', name: 'Elevator Now Goes Sideways', icon: '↔️', cost: 30e30, effects: { elevator: 8, market: 8 } },
  { id: 'naps-3', name: 'Synchronized National Nap', icon: '🛌', cost: 200e30, effects: { 'hustle:naps': 300 } },
  { id: 'moon-3', name: 'Slightly Used Second Moon', icon: '🌚', cost: 1e33, effects: { 'hustle:moon': 200 } },
  { id: 'bank-3', name: 'Vibes Too Big to Fail', icon: '🏛️', cost: 8e33, effects: { 'hustle:bank': 200 } },
  { id: 'hustles-5', name: 'Meeting That Was an Email', icon: '📧', cost: 60e33, effects: { hustles: 10 } },
  { id: 'income-3', name: 'Button-Shaped Planet', icon: '🔘', cost: 1e36, effects: { income: 10 } },
  { id: 'mine-6', name: 'Dig Up Instead', icon: '⤴️', cost: 50e36, effects: { shafts: 12, elevator: 12, market: 12 } },
  { id: 'income-4', name: 'Clout, but Louder', icon: '📣', cost: 5e39, effects: { income: 25 } },
];

/** Bought with Grass Tokens, kept forever. Spent tokens stop giving their income bonus. */
export const GRASS_UPGRADES: OneTimeUpgrade[] = [
  { id: 'dew', name: 'Morning Dew', icon: '💧', cost: 5, effects: { income: 1.75 } },
  { id: 'lint', name: 'Pocket Lint Fund', icon: '🪙', cost: 12, effects: {}, startClout: 1e6 },
  { id: 'loyal', name: 'Picnic Contracts', icon: '🧺', cost: 20, effects: {}, keepHustleManagers: true },
  { id: 'sunburn', name: 'Productive Sunburn', icon: '☀️', cost: 35, effects: { hustles: 4 } },
  { id: 'worms', name: 'Worm Consultants', icon: '🪱', cost: 60, effects: { shafts: 3, elevator: 3, market: 3 } },
  { id: 'butterfly', name: 'Butterfly Investor', icon: '🦋', cost: 120, effects: { income: 3 } },
  { id: 'meadow', name: 'Hostile Meadow Takeover', icon: '🌾', cost: 300, effects: { hustles: 10, shafts: 4, elevator: 4, market: 4 } },
  { id: 'photosynthesis', name: 'Personal Photosynthesis', icon: '🌿', cost: 1000, effects: { income: 10 } },
];

// ---------------------------------------------------------------- prestige

export const PRESTIGE = {
  /** Clout you must earn in one run before Touch Grass unlocks. The Moon has its own, in WORLDS. */
  threshold: 2e14,
  /** Tokens = baseTokens * (earned / threshold) ^ exponent, rounded down. */
  baseTokens: 10,
  exponent: 0.16,
  /** Each token adds this much permanent income (0.1 = +10%). */
  bonusPerToken: 0.1,
};

// ---------------------------------------------------------------- the Moon

export const MOON = {
  /** Clout price of the rocket. The Moon then stays open forever. */
  unlockCost: 1e18,
  /** The rocket button appears once this much Clout has been earned in total. */
  teaseAt: 1e12,
  /** Every tenfold of Cheese ever earned adds this much Clout income on Earth (0.15 = +15%). */
  earthBonusPerTenfold: 0.15,
};

const MOON_HUSTLES: Hustle[] = [
  { id: 'karaoke', name: 'Crater Karaoke', icon: '🎤', baseCost: 100, costGrowth: 1.09, payout: 3.3, seconds: 2, managerCost: 2500, manager: 'Echo Steve', managerIcon: '🕺', catchphrase: 'No air, no sound, no complaints.' },
  { id: 'tasting', name: 'Cheese Tasting', icon: '🧀', baseCost: 3000, costGrowth: 1.12, payout: 150, seconds: 6, managerCost: 60e3, manager: 'Madame Rindsworth', managerIcon: '🧐', catchphrase: 'Notes of crater. Hints of dust.' },
  { id: 'valet', name: 'UFO Valet', icon: '🛸', baseCost: 80e3, costGrowth: 1.12, payout: 7700, seconds: 20, managerCost: 1.3e6, manager: 'Blorp', managerIcon: '👾', catchphrase: 'The scratch was already there.' },
  { id: 'boots', name: 'Moon Boot Outlet', icon: '🥾', baseCost: 2.5e6, costGrowth: 1.12, payout: 420e3, seconds: 60, managerCost: 35e6, manager: 'Bouncy Keith', managerIcon: '🦘', catchphrase: 'Boing is a lifestyle.' },
  { id: 'daycare', name: 'Alien Daycare', icon: '👽', baseCost: 80e6, costGrowth: 1.12, payout: 36e6, seconds: 240, managerCost: 1e9, manager: 'Nanny Zorblax', managerIcon: '🍼', catchphrase: 'He is teething. All nine mouths.' },
  { id: 'telescope', name: 'Telescope Insurance', icon: '🔭', baseCost: 3e9, costGrowth: 1.12, payout: 3.4e9, seconds: 900, managerCost: 40e9, manager: 'Squinty Pam', managerIcon: '👓', catchphrase: 'I saw that coming.' },
  { id: 'nightclub', name: 'Dark Side Nightclub', icon: '🪩', baseCost: 120e9, costGrowth: 1.12, payout: 360e9, seconds: 3600, managerCost: 1.5e12, manager: 'DJ Eclipse', managerIcon: '🎧', catchphrase: 'Drop the mass.' },
  { id: 'tides', name: 'Tide Remote Control', icon: '🌊', baseCost: 6e12, costGrowth: 1.12, payout: 40e12, seconds: 10_800, managerCost: 75e12, manager: 'Admiral Splosh', managerIcon: '🧜', catchphrase: 'Oops. Sorry, Belgium.' },
];

/** Bought with Cheese. Reset by Lick the Moon. */
const MOON_SHOP: OneTimeUpgrade[] = [
  { id: 'm-karaoke-1', name: 'Second Microphone', icon: '🎙️', cost: 12e3, effects: { 'hustle:karaoke': 3 } },
  { id: 'm-shafts-1', name: 'Anti-Float Weights', icon: '🏋️', cost: 80e3, effects: { shafts: 2 } },
  { id: 'm-tasting-1', name: 'Toothpick Upgrade', icon: '🍢', cost: 350e3, effects: { 'hustle:tasting': 3 } },
  { id: 'm-market-1', name: 'Zero-G Backpacks', icon: '🎒', cost: 2e6, effects: { market: 2 } },
  { id: 'm-valet-1', name: 'Reserved Hover Spots', icon: '🅿️', cost: 8e6, effects: { 'hustle:valet': 3 } },
  { id: 'm-elevator-1', name: 'Trampoline Assist', icon: '🤸', cost: 40e6, effects: { elevator: 2 } },
  { id: 'm-boots-1', name: 'Boots for Tentacles', icon: '🐙', cost: 200e6, effects: { 'hustle:boots': 3 } },
  { id: 'm-hustles-1', name: 'Moonlighting', icon: '🌙', cost: 1.5e9, effects: { hustles: 2 } },
  { id: 'm-daycare-1', name: 'Snacks That Snack Back', icon: '🥨', cost: 8e9, effects: { 'hustle:daycare': 3 } },
  { id: 'm-shafts-2', name: 'Goop Whisperer', icon: '🫧', cost: 60e9, effects: { shafts: 3 } },
  { id: 'm-telescope-1', name: 'Wide-Angle Paperwork', icon: '📑', cost: 300e9, effects: { 'hustle:telescope': 3 } },
  { id: 'm-karaoke-2', name: 'Bring Your Own Atmosphere', icon: '💨', cost: 2e12, effects: { 'hustle:karaoke': 25 } },
  { id: 'm-nightclub-1', name: 'Disco Meteor', icon: '☄️', cost: 15e12, effects: { 'hustle:nightclub': 3 } },
  { id: 'm-logistics-2', name: 'Tube Full of Vacuum', icon: '🧪', cost: 90e12, effects: { elevator: 3, market: 3 } },
  { id: 'm-tides-1', name: 'Universal Remote', icon: '🎛️', cost: 600e12, effects: { 'hustle:tides': 3 } },
  { id: 'm-hustles-2', name: 'Small Business, Smaller Planet', icon: '🪐', cost: 5e15, effects: { hustles: 4 } },
  { id: 'm-tasting-2', name: 'Fondue Geyser', icon: '🫕', cost: 50e15, effects: { 'hustle:tasting': 40 } },
  { id: 'm-shafts-3', name: 'Core Sample Platter', icon: '🍽️', cost: 500e15, effects: { shafts: 4 } },
  { id: 'm-valet-2', name: 'Park Them Inside Each Other', icon: '🪆', cost: 5e18, effects: { 'hustle:valet': 40 } },
  { id: 'm-income-1', name: 'Extra Sharp Cheese', icon: '🔪', cost: 60e18, effects: { income: 5 } },
  { id: 'm-boots-2', name: 'Boots That Walk You', icon: '👢', cost: 800e18, effects: { 'hustle:boots': 50 } },
  { id: 'm-logistics-3', name: 'Just Throw It, It Floats', icon: '🤾', cost: 10e21, effects: { elevator: 6, market: 6 } },
  { id: 'm-hustles-3', name: 'One Giant Leap in Revenue', icon: '👣', cost: 200e21, effects: { hustles: 8 } },
  { id: 'm-income-2', name: 'The Moon Was Cheese All Along', icon: '🧀', cost: 10e24, effects: { income: 10 } },
];

/** Bought with Moon Crumbs, kept forever. */
const MOON_TOKEN_SHOP: OneTimeUpgrade[] = [
  { id: 'm-salt', name: 'Pinch of Moon Salt', icon: '🧂', cost: 5, effects: { income: 1.75 } },
  { id: 'm-fridge', name: 'Leftovers Fridge', icon: '🧊', cost: 12, effects: {}, startClout: 1e6 },
  { id: 'm-visa', name: 'Permanent Moon Visas', icon: '🛂', cost: 20, effects: {}, keepHustleManagers: true },
  { id: 'm-glow', name: 'Glow-in-the-Dark Staff', icon: '🔦', cost: 35, effects: { hustles: 4 } },
  { id: 'm-worm', name: 'Moon Worm Alliance', icon: '🪱', cost: 60, effects: { shafts: 3, elevator: 3, market: 3 } },
  { id: 'm-tongue', name: 'Reinforced Tongue', icon: '👅', cost: 120, effects: { income: 3 } },
  { id: 'm-orbit', name: 'Second Shift Orbit', icon: '🛰️', cost: 300, effects: { hustles: 10, shafts: 4, elevator: 4, market: 4 } },
  { id: 'm-wheel', name: 'The Eternal Cheese Wheel', icon: '🛞', cost: 1000, effects: { income: 10 } },
];

// ---------------------------------------------------------------- both worlds side by side

export type WorldId = 'earth' | 'moon';

export interface World {
  hustles: Hustle[];
  shop: OneTimeUpgrade[];
  tokenShop: OneTimeUpgrade[];
  /** Currency to earn in one run before this world's prestige unlocks. */
  prestigeThreshold: number;
  /** Changes to the mine numbers above. 1 = same as Earth. */
  mine: { price: number; load: number; shaftSpeed: number; elevatorSpeed: number; marketSpeed: number };
}

export const WORLDS: Record<WorldId, World> = {
  earth: {
    hustles: HUSTLES,
    shop: SHOP_UPGRADES,
    tokenShop: GRASS_UPGRADES,
    prestigeThreshold: PRESTIGE.threshold,
    mine: { price: 1, load: 1, shaftSpeed: 1, elevatorSpeed: 1, marketSpeed: 1 },
  },
  // Low gravity: goobers float slowly but carry a lot, and the elevator zooms.
  moon: {
    hustles: MOON_HUSTLES,
    shop: MOON_SHOP,
    tokenShop: MOON_TOKEN_SHOP,
    prestigeThreshold: 3e14,
    mine: { price: 3, load: 4, shaftSpeed: 0.5, elevatorSpeed: 2, marketSpeed: 0.6 },
  },
};

// ---------------------------------------------------------------- offline, saving, achievements

export const OFFLINE = {
  maxSeconds: 8 * 60 * 60,
  /** Share of normal income earned while away (1 = 100%). */
  efficiency: 1,
  /** Gaps shorter than this are caught up silently, without the popup. */
  popupAfterSeconds: 60,
  /** Smallest simulation step used to catch up. */
  stepSeconds: 0.5,
  /** Long absences use bigger steps so there are never more than this many. */
  maxSteps: 14_400,
};

export const AUTOSAVE_SECONDS = 10;

/** Every achievement adds this much permanent income (0.02 = +2%). */
export const ACHIEVEMENT_BONUS = 0.02;

// ---------------------------------------------------------------- random events

export const EVENTS = {
  firstAfterSeconds: 180,
  minGapSeconds: 120,
  maxGapSeconds: 270,
  surge: { weight: 4, multiplier: 3, seconds: 30 },
  zoomies: { weight: 3, multiplier: 2, seconds: 30 },
  sale: { weight: 2, multiplier: 0.5, seconds: 20 },
  /** Instant payout worth this many seconds of income. */
  viral: { weight: 3, incomeSeconds: 60 },
  /** A golden duck floats by. Tap it in time for a payout. */
  duck: { weight: 3, visibleSeconds: 14, incomeSeconds: 120 },
  /** Payout events never give less than this. */
  minimumPayout: 50,
};

// ---------------------------------------------------------------- secret codes
//
// Only SHA-256 hashes go here, never the code itself.
// Make one with:  npm run make-code -- YOURCODE

export type Reward =
  /** Pays `amount`, or `incomeSeconds` worth of income if that is bigger. */
  | { type: 'clout'; amount: number; incomeSeconds?: number }
  | { type: 'incomeBoost'; multiplier: number; seconds: number }
  | { type: 'grassTokens'; amount: number }
  | { type: 'manager'; characterId: string }
  | { type: 'goldTheme' }
  | { type: 'devMode' };

export interface SecretCode {
  hash: string;
  reward: Reward;
  /** Shown to the player when the code works. */
  message: string;
  /** true = one use per save. false = as often as you like. */
  oneTime: boolean;
  /** Optional last valid day, 'YYYY-MM-DD' in the player's time zone. */
  expires?: string;
}

export const SECRET_CODES: SecretCode[] = [
  {
    hash: '85bf0053b83c3acb1f59a5c257bc2f0f12a267ceaccf499f5ae705f0a65b2571',
    reward: { type: 'clout', amount: 1_000_000, incomeSeconds: 1800 },
    message: 'A truck full of Clout backed into your cave.',
    oneTime: true,
  },
  {
    hash: 'b461d3fee0fe4eced48e315ad95634c450f4ed8224bc5ee967de9eebbe5fa3e4',
    reward: { type: 'incomeBoost', multiplier: 10, seconds: 600 },
    message: '10x income for 10 minutes. Hold on to your eyebrows.',
    oneTime: false,
  },
  {
    hash: '599b7417c9369f743cf0656692fb817f5a145832db9c834043062597b22602af',
    reward: { type: 'manager', characterId: 'pickleflamingo' },
    message: 'Emperor Pickleflamingo has joined your crew. Do not make eye contact.',
    oneTime: true,
  },
  {
    hash: 'b2545683510ac14639b7147d91dbb929c28e182f3ffaaacb159a73aae1b2cf8c',
    reward: { type: 'goldTheme' },
    message: 'You are golden now. Put your name on your VIP badge below.',
    oneTime: true,
  },
  {
    hash: 'd52ac39a3c10baf8670efa19c443e0278df69c45c4e32ef1c0f5e4b4cb8137f2',
    reward: { type: 'devMode' },
    message: 'Dev mode is on. Reality is now a suggestion.',
    oneTime: false,
  },
];
