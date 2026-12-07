# Game Description: Planet Collecting Game (working title, no final name yet)

*Status: 7 December 2026. Written to brief another AI or a new collaborator. Values marked **(open)** are placeholders that have not been finally decided.*

## 1. Elevator pitch

A free-to-play PC game for Steam, also optimized for Steam Deck (controller, readable at 1280×800). Players collect procedurally generated, unique 3D planets. Every hour you are online you receive a Signal Card. Opening it reveals one planet in one of five rarities. You put planets on mining slots, where they produce chests. Chests contain crystals, which you sell for Stardust, the in-game currency. Planets and Keys are real Steam inventory items and can be sold on the Steam Community Market. That is why rarity and scarcity matter.

The design goal is **extremely simple, satisfying, with many dopamine moments, and low maintenance**. It is explicitly *not* a tycoon game with endlessly growing numbers.

## 2. Core loop (Early Access scope)

1. **Signal Card drop**: you get 1 Signal Card per full hour, **only while online**. The timer runs on the server.
2. **Open it** (a deliberate "special moment" with an animated popup): it becomes exactly **1 planet**. On top of that you get:
   - **1 Blueprint** of that planet, always. It goes into a separate Blueprint inventory and has no use yet.
   - **1 Antimatter**, always. This is a second in-game currency with no use yet.
   - A **chance at a Key** of 10% base **(open)**, scaled by the key pot (see §5).
3. **Place the planet on a mining slot.** A slot produces **1 chest per hour** in the planet's rarity. Upgrading the slot makes this faster.
4. **Collect chests** into the inventory. A slot holds at most 10 chests and pauses when full. Chests of the same kind stack. You can open one or "open all".
5. **Open chests**: each chest gives exactly **1 Crystal**. The chest's rarity sets the odds (§4).
6. **Sell crystals** to the trader (NPC) for Stardust, one at a time or all at once. Nothing is converted automatically.
7. **Spend Stardust** on slot upgrades.
8. **Burn** (destroy) unwanted planets for Stardust and a chance at a Key. The explosion is short and punchy.
9. **Keys unlock more slots.** More slots mean more chests, which means more Stardust.

Offline, only mining keeps running. New Signal Cards only arrive while online.

## 3. Rarities

There are five rarities: **Common, Rare, Epic, Legendary, Mythic**.

| | Common | Rare | Epic | Legendary | Mythic |
|---|---|---|---|---|---|
| Drop chance per Signal Card | 65% | 25% | 8% | 1.8% | 0.2% |

- Ultra-rare bonus collectibles: **Sun** (1 in 1,000,000) and **Black Hole** (1 in 4,000,000). They are tradable, cannot be burned and do not mine.
- Every planet is unique: its look comes from a seed plus its rarity (procedural "clay-like" planets in Three.js with craters, cracks, crystals, debris rings and 1–6 moons). Seeds are assigned sequentially by the server, so there are no duplicates. Each planet has a serial number per rarity. The game shows how many have been dropped, are in circulation and have been burned.
- There is no global cap per rarity.

## 4. Mining, chests and crystals

- A planet on a slot produces chests of its own rarity. All planets of the same rarity are equal; there are no rolled stats.
- **Slot level 1–10** sets the minutes per chest: 60, 55, 50, 46, 43, 40, 37, 35, 32, 30. Level 10 gives exactly 2 chests per hour. Upgrade costs in Stardust for levels 2–10: 40, 100, 200, 400, 700, 1100, 1700, 2500, 3500 **(open)**.
- **Crystal value** when sold to the trader, in Stardust: Common 1, Rare 3, Epic 10, Legendary 40, Mythic 200.
- **Crystal odds per chest** (Common / Rare / Epic / Legendary / Mythic crystal, in %):

| Chest | C | R | E | L | M | Avg. Stardust |
|---|---|---|---|---|---|---|
| Common | 90 | 8.5 | 1.3 | 0.19 | 0.01 | ≈1.4 |
| Rare | 70 | 24 | 5 | 0.9 | 0.1 | ≈2.5 |
| Epic | 45 | 38 | 14 | 2.6 | 0.4 | ≈4.8 |
| Legendary | 20 | 40 | 30 | 8.5 | 1.5 | ≈10.8 |
| Mythic | 0 | 30 | 45 | 20 | 5 | ≈23.4 |

- Crystals and chests are in-game only and not tradable. Crystals stack in the inventory.

## 5. Keys and slots

- **1 Key = 1 new mining slot.** This cost is fixed and does not rise. The Key is consumed. The maximum is **100 slots per account**.
- Keys are **Steam items** (tradable or marketable). Keys come from Signal Cards (10% base) and from burning planets (Common 2%, Rare 5%, Epic 12%, Legendary 35%, Mythic 100% base) **(open)**.
- **Key pot (self-balancing)**: the more Keys are in circulation, the lower the drop and burn chances, so the Key value stays stable. Current formula: factor = (target / circulation)², clamped to 0.1–1.5, with a target of 2 Keys per active player. The chance is shown openly to players. **(open; still needs a proper simulation)**
- Players start with 1 slot. The tutorial gives 2 account-bound Keys (one from the tutorial drop, one guaranteed from a practice burn) to unlock slots 2 and 3.

## 6. Burning

- Burning destroys a planet permanently (done server-side via Steam ExchangeItems) and gives Stardust plus a Key chance.
- Stardust per burn: Common 5, Rare 15, Epic 50, Legendary 200, Mythic 1000 **(open)**.
- There is no daily limit; buying cheap Commons and burning them is intended.
- Burned planets go to a Graveyard with a replay.
- Feel: a quick, punchy explosion right after a "Are you sure? Yes/No" confirmation. There is no timer and no cinematic, because players do this often.

## 7. Economy and monetization

- **Free-to-play.** Stardust can **not** be bought with real money.
- **Steam Community Market** (real money between players, Valve takes a fee): planets, Keys, Sun and Black Hole. At launch items are marketable but not directly tradable between players; this may change later.
- Rich players should be able to buy almost everything indirectly via the Steam Market, but not time. There is no direct pay-to-win shop.
- Planned extra: a cheap supporter DLC (limited-edition skin, available for 1 month, about 5 USD).
- No anti-bot measures at launch (by design decision). A server-side kill switch is prepared but off.
- Planned (not designed yet): the NPC trader also sells a special box for Stardust.

## 8. Galaxy

- In Early Access the galaxy is only a **shared, live-growing map**. Every dropped planet appears at a position determined by its drop number (spiral arms; the core holds the oldest planets). You can click a planet to view it and search by ID or serial number.
- **Not in Early Access**: flying with a UFO, landing on planets, looting other planets, any PvP or combat. Prototypes exist but are parked.

## 9. Onboarding (tutorial, 6 steps)

1. Open the first Signal Card. It gives a bound starter Common with no Antimatter or Blueprint.
2. Place it on slot 1.
3. Unlock slot 2 with the bound Key from the tutorial drop.
4. Do the optional practice burn. It gives 40 Stardust and a guaranteed bound Key.
5. Unlock slot 3.
6. Upgrade a slot to level 2 with the 40 Stardust.

Rule: the tutorial never does anything for the player. It points at the exact button with a pulsing frame, and the player presses it.

## 10. UI and feel

- UI concept "Werkzeug" (tool-like): a dense, tidy layout with a sidebar, tiled inventory, an inspector panel on the right, Ctrl+K command palette, multi-select and full keyboard and controller navigation.
- It must **not look AI-generated**: small corner radii on controls, flat surfaces mostly square, a 60/30/10 color rule with the accent only on actions, and dark and light themes.
- Every button has an iPhone-like springy press. There are no loading spinners and no hold-to-confirm buttons. Destructive actions use a Yes/No dialog.
- Fixed layout skeleton: nothing may jump or shift.
- Rarity is shown as colored text plus a soft glow behind the item, not as colored frames. Mythic uses red text with a gold outline.
- Drop moments (Signal reveal, Key found, rare crystal) may be loud. Frequent actions stay calm.
- Sound is soft, "calm metallic", iPhone-like, with a recognizable motif per rarity.
- All in-game text is English.

## 11. Tech

- Three.js (WebGL), currently delivered as one offline HTML alpha with a simulated server and simulated Steam. It will later be wrapped as a desktop app for Steam.
- A real backend is planned after the game is fully built and tested: online-only drop timer, global seed counter (BIGINT), Steam Inventory Service (itemdefs, tags for fixed attributes, ExchangeItems for burning).
- Steam constraints already checked: item tags are predefined and immutable. Dynamic properties are not shown on the market and are lost on trade, so seeds and serials live in the game's own database.

## 12. Open questions

- Final numbers marked (open), above all the key pot simulation.
- What Antimatter and Blueprints will be used for.
- Contents and price of the trader's special box.
- Game name.
