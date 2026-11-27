# Pokémon Kid Battle

A little just-for-fun, zero-dependency local web app built for me to play simple turn-by-turn Pokémon battles with my kids.

## Features
- **Two customizable teams & PokéAPI picker**: Type each player's trainer name, search from all 1,025 Pokémon (sourced from PokéAPI with cached autocomplete + thumbnails), type custom names, or tap `🎲` to add a random Pokémon.
- **Save & Load Teams by Trainer**: Tap **💾 Save Team** to save a team under that trainer's name in browser memory (`localStorage`), and tap **📂 Trainers** on either side to load a saved trainer's team (with mini sprite previews) or delete old entries.
- **10 HP per Pokémon**: Every Pokémon starts with **10 Hit Points** (`10 / 10 HP`) displayed as a color-coded 10-pip meter, and is knocked out at 0.
- **Animated Hit/Miss Spinner Wheel**: Spins and lands on **HIT** or **MISS** with accurate visual wedges (2 of 4 green wedges at 50%, 1 of 4 green wedges at 25% when Evasion is active).
- **Setup & Start Battle**: Add Pokémon, arrange each team's order freely, pick who goes first, and click **⚔️ Start Battle!** to lock in and begin.
- **1 Action per Turn**: On your turn, choose **one** action:
  1. **Attack**: Spin the Hit/Miss wheel.
  2. **Apply a Condition**: Use **💨 Evasion** on your active Pokémon, or apply **❄️ Freeze**, **⚡ Paralyze**, **🐌 Slow**, **🔥 Burn**, or **☠️ Poison** to the opponent.
  3. **Reorder / Swap Team**: Move Pokémon up/down (`▲` / `▼`) or tap a bench Pokémon to promote it to `#1 (Active)`. Includes a confirmation dialog mid-game so you don't accidentally spend your turn (free during setup or when replacing a knocked-out Pokémon).
- **6 Status Conditions** (each shows remaining turns):
  - **💨 Evasion (2 turns)**: Reduces incoming hit rate from **50% → 25%** for 2 incoming attacks, then wears off.
  - **⚡ Paralyzed (1 turn)**: Skips the paralyzed Pokémon's next turn, then wears off.
  - **🐌 Slow (1 turn)**: Skips the slowed Pokémon's next turn, then wears off.
  - **❄️ Frozen (1 turn)**: Grants the opponent **Advantage** on hit (spins twice, only needs 1 hit), then thaws.
  - **🔥 Burn (1 turn)**: Deals **1 additional damage** on the burned Pokémon's next turn, then is automatically removed.
  - **☠️ Poison (1 turn)**: Deals **1 additional damage** on the poisoned Pokémon's next turn, then is automatically removed.
- **Turn-by-Turn Progression**: Complete your single action, review any condition/KO effects, pick a replacement if knocked out, and click **Next Turn →** to pass the turn.
- **Auto-saves locally**: Progress is saved in your browser's `localStorage`, with one-click **Rematch (Heal All)** and **New Game** buttons.

## How to Run Locally
No installation or build step is needed:

1. **Using `make` (local server)**:
   ```bash
   make
   ```
   Starts a local server at [http://localhost:8000](http://localhost:8000) (override the port with `make PORT=3000`).
2. **Direct open**:
   ```bash
   make open
   ```
   Or double-click `index.html` to open it in any browser.

## Disclaimer
This is an unofficial, non-commercial personal project made just for fun to play at home with my kids. Pokémon and all related names, characters, imagery, and trademarked material belong solely to their respective rights holders (Nintendo, Game Freak, and The Pokémon Company). No copyrighted assets are bundled in this repository; names and thumbnails are loaded at runtime via [PokéAPI](https://pokeapi.co/).
