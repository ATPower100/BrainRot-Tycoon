# Brainrot Tycoon

A silly idle tycoon game. Goobers dig up Aura, the Vibe Elevator hauls it to the surface, and the Content Farm turns it into Clout. Meanwhile, Side Hustles such as Sock Rental pay Clout on their own timers. The two halves boost each other. Save up for a rocket and there is a whole second world on the Moon, which runs on Cheese. It runs entirely in the browser, on phones and desktop, with no server.

## Run it

1. Install [Node.js](https://nodejs.org) (the LTS version, 22.18 or newer).
2. Open a terminal in this folder and run:

```
npm install
npm run dev
```

3. Open the address it prints, usually http://localhost:5173.

To play on your phone over your home Wi-Fi, run `npm run dev -- --host` and open the "Network" address on the phone.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the game and reloads it as you edit |
| `npm run build` | Checks the code and writes the finished game to `dist/` |
| `npm run preview` | Serves the finished build so you can try it |
| `npm test` | Tests the math, saves, codes and events |
| `npm run balance` | A bot plays 3 hours in seconds and prints the pacing |
| `npm run make-code -- MYCODE` | Prints the hash for a secret code |

## Change the balance

Every number is in `src/config.ts`, with a comment next to it. The ones that matter most:

| To change | Edit |
| --- | --- |
| How fast upgrades get expensive | `COST_GROWTH` |
| Levels that double output | `MILESTONES` |
| Price and output of each deeper shaft | `SHAFT.unlockPerShaft`, `SHAFT.costPerShaft`, `SHAFT.capacityPerShaft` |
| How often the elevator or market is the bottleneck | `ELEVATOR.capacityGrowth`, `MARKET.capacityGrowth` (lower = more often) |
| Price of managers | `HIRING` |
| Manager odds and ability strength | `RARITIES` |
| Managers themselves | `CHARACTERS` |
| Side Hustle prices, payouts, timers and managers | `HUSTLES` |
| Hustle speed milestones and the all-hustles bonus | `HUSTLE_MILESTONES`, `EVERY_HUSTLE` |
| How much the mine and hustles help each other | `SYNERGY` |
| One-time upgrades bought with Clout | `SHOP_UPGRADES` |
| Permanent upgrades bought with Grass Tokens | `GRASS_UPGRADES` |
| The rocket price and how Cheese helps Earth | `MOON` |
| Moon hustles, shop, crumb upgrades | `MOON_HUSTLES`, `MOON_SHOP`, `MOON_TOKEN_SHOP` |
| How the Moon mine differs, and when its prestige unlocks | `WORLDS.moon` |
| When Touch Grass unlocks and what prestige pays | `PRESTIGE` |
| Offline time limit | `OFFLINE.maxSeconds` |
| Random events | `EVENTS` |

After a change, run `npm run balance`. With the current numbers the bot buys its first upgrade at about 8 seconds, hires its first manager at about 2 minutes, and can prestige after about an hour. Add a number to simulate more hours, for example `npm run balance -- 6`; it then prestiges every hour and shows how each run went. `npm run balance -- 4 moon` does the same for a fresh Moon. The bot wastes no time, so expect real players to be slower.

Saves remember hustles by position and upgrades by `id`. Add new ones freely, but do not reorder hustles or rename ids once people are playing.

Shaft names, news headlines and the words that differ between Earth and the Moon are in `src/content.ts`.

## Add a secret code

1. Run `npm run make-code -- MYCODE`. Capital letters and spaces do not matter.
2. Paste the block it prints into `SECRET_CODES` in `src/config.ts`.
3. Pick a reward:

```ts
{ type: 'clout', amount: 5000, incomeSeconds: 600 }     // whichever is worth more
{ type: 'incomeBoost', multiplier: 5, seconds: 300 }
{ type: 'grassTokens', amount: 25 }
{ type: 'manager', characterId: 'pickleflamingo' }      // any id from CHARACTERS
{ type: 'goldTheme' }
{ type: 'devMode' }
```

4. Set `oneTime: true` for one use per save, or `false` for unlimited use.
5. Optional: add `expires: '2030-12-31'`. The code works through the end of that day.

Do not write the code itself in any file. Keep your list of codes somewhere private.

**How secret is it?** Hashes stop people from reading codes in the source, but everything runs in the player's browser. Short or common words can be guessed by a computer, and a determined player can edit their own save. That is fine for a single-player game, but do not use codes for anything worth money.

## Publish it for free

Run `npm run build` first. The whole game ends up in one file, `dist/index.html`. You can even double-click it to play.

- **Netlify Drop** (easiest): drag the `dist` folder onto https://app.netlify.com/drop.
- **itch.io**: zip `dist/index.html`, create a new project of type "HTML", upload the zip, and tick "This file will be played in the browser".
- **GitHub Pages**: put `dist/index.html` in a repository, then turn on Pages under Settings > Pages.

To update the game, build again and upload to the same place. Saves belong to the web address, so players keep their progress as long as the address stays the same. If you move it, they can use Export and Import in Settings.

## Saves

The game saves to the browser every 10 seconds and whenever the page is closed or hidden. If a save is damaged, the game starts fresh and sets the damaged copy aside instead of crashing.

If you change the save format in a way old saves cannot follow, raise `SAVE_VERSION` in `src/core/save.ts` and add a step to `MIGRATIONS`. New fields only need a line in `clean`.

## Where things are

```
src/config.ts     balance numbers, characters, code hashes
src/content.ts    shaft names, headlines, jokes
src/core/         game rules, no browser code (worlds.ts explains Earth and Moon)
src/ui/           everything you see and hear
src/main.ts       connects the two
scripts/          make-code and the balance bot
tests/            automated tests
```
