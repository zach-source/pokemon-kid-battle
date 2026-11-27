(() => {
  const STORAGE_KEY = "pokemon-kid-battle-v2";
  const LEGACY_STORAGE_KEY = "pokemon-kid-battle-v1";
  const CATALOG_STORAGE_KEY = "pokemon-catalog-v1";
  const SAVED_TEAMS_STORAGE_KEY = "pokemon-trainer-teams-v1";
  const POKEAPI_LIST_URL = "https://pokeapi.co/api/v2/pokemon?limit=1025";
  const MAX_HP = 10;
  const CONDITION_DURATIONS = {
    evasion: 2,
    paralyzed: 1,
    slow: 1,
    frozen: 1,
    burn: 1,
    poison: 1,
  };
  const SPIN_DURATION_MS = 1220;
  const ADVANTAGE_PAUSE_MS = 600;

  // Built-in popular starter catalog so autocomplete & thumbnails work immediately
  // even before PokéAPI finishes loading (or if offline).
  const FALLBACK_CATALOG = [
    [1, "Bulbasaur"], [4, "Charmander"], [6, "Charizard"], [7, "Squirtle"],
    [9, "Blastoise"], [12, "Butterfree"], [25, "Pikachu"], [26, "Raichu"],
    [39, "Jigglypuff"], [52, "Meowth"], [54, "Psyduck"], [59, "Arcanine"],
    [65, "Alakazam"], [68, "Machamp"], [94, "Gengar"], [113, "Chansey"],
    [129, "Magikarp"], [130, "Gyarados"], [131, "Lapras"], [132, "Ditto"],
    [133, "Eevee"], [134, "Vaporeon"], [135, "Jolteon"], [136, "Flareon"],
    [143, "Snorlax"], [144, "Articuno"], [145, "Zapdos"], [146, "Moltres"],
    [149, "Dragonite"], [150, "Mewtwo"], [151, "Mew"], [152, "Chikorita"],
    [155, "Cyndaquil"], [158, "Totodile"], [175, "Togepi"], [196, "Espeon"],
    [197, "Umbreon"], [212, "Scizor"], [248, "Tyranitar"], [249, "Lugia"],
    [250, "Ho-Oh"], [252, "Treecko"], [255, "Torchic"], [258, "Mudkip"],
    [282, "Gardevoir"], [376, "Metagross"], [384, "Rayquaza"], [393, "Piplup"],
    [445, "Garchomp"], [448, "Lucario"], [470, "Leafeon"], [471, "Glaceon"],
    [658, "Greninja"], [700, "Sylveon"], [722, "Rowlet"], [778, "Mimikyu"],
    [813, "Scorbunny"], [887, "Dragapult"], [906, "Sprigatito"], [909, "Fuecoco"],
    [912, "Quaxly"], [937, "Ceruledge"], [987, "Flutter Mane"], [1007, "Koraidon"],
    [1008, "Miraidon"],
  ].map(([dexId, name]) => ({
    dexId,
    name,
    searchKey: normalizeSearchKey(name),
  }));

  const SPECIAL_NAMES = {
    "nidoran-f": "Nidoran ♀",
    "nidoran-m": "Nidoran ♂",
    "mr-mime": "Mr. Mime",
    "mr-rime": "Mr. Rime",
    "mime-jr": "Mime Jr.",
    "ho-oh": "Ho-Oh",
    "porygon-z": "Porygon-Z",
    "farfetchd": "Farfetch'd",
    "sirfetchd": "Sirfetch'd",
    "type-null": "Type: Null",
    "jangmo-o": "Jangmo-o",
    "hakamo-o": "Hakamo-o",
    "kommo-o": "Kommo-o",
    "wo-chien": "Wo-Chien",
    "chien-pao": "Chien-Pao",
    "ting-lu": "Ting-Lu",
    "chi-yu": "Chi-Yu",
    "flabebe": "Flabébé",
  };

  function normalizeSearchKey(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }

  function formatPokemonDisplayName(slug) {
    const clean = String(slug || "").trim().toLowerCase();
    if (SPECIAL_NAMES[clean]) return SPECIAL_NAMES[clean];
    return clean
      .split("-")
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }

  function getSpriteThumbUrl(dexId) {
    if (!dexId) return null;
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${dexId}.png`;
  }

  function getArtworkThumbUrl(dexId) {
    if (!dexId) return null;
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexId}.png`;
  }

  function createId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return `id-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function formatTurns(n) {
    return n === 1 ? "1 turn" : `${n} turns`;
  }

  function createDefaultConditions() {
    return {
      evasionTurns: 0,
      paralyzedTurns: 0,
      slowTurns: 0,
      frozenTurns: 0,
      burnTurns: 0,
      poisonTurns: 0,
    };
  }

  function normalizeConditions(raw) {
    const c = raw || {};
    const toTurns = (turnsVal, legacyBool, defaultTurns) => {
      if (typeof turnsVal === "number" && turnsVal > 0) {
        return Math.floor(turnsVal);
      }
      if (legacyBool === true) {
        return defaultTurns;
      }
      return 0;
    };

    return {
      evasionTurns: toTurns(c.evasionTurns, false, CONDITION_DURATIONS.evasion),
      paralyzedTurns: toTurns(
        c.paralyzedTurns,
        c.paralyzed,
        CONDITION_DURATIONS.paralyzed
      ),
      slowTurns: toTurns(c.slowTurns, c.slow, CONDITION_DURATIONS.slow),
      frozenTurns: toTurns(
        c.frozenTurns,
        c.frozen,
        CONDITION_DURATIONS.frozen
      ),
      burnTurns: toTurns(c.burnTurns, c.burn, CONDITION_DURATIONS.burn),
      poisonTurns: toTurns(c.poisonTurns, c.poison, CONDITION_DURATIONS.poison),
    };
  }

  function createInitialState() {
    return {
      teams: [
        {
          id: 0,
          name: "Team 1",
          pokemon: [],
          activeId: null,
          stats: { hits: 0, misses: 0, kos: 0 },
        },
        {
          id: 1,
          name: "Team 2",
          pokemon: [],
          activeId: null,
          stats: { hits: 0, misses: 0, kos: 0 },
        },
      ],
      turnNumber: 1,
      currentTeamIndex: 0,
      turnPhase: "setup", // "setup" | "ready" | "rolling" | "resolved" | "needs_switch" | "game_over"
      lastResult: null,
      winnerTeamIndex: null, // 0 | 1 | "draw" | null
      log: [],
    };
  }

  function startBattle(state) {
    if (state.turnPhase !== "setup") return false;
    if (!hasLivingActive(state.teams[0]) || !hasLivingActive(state.teams[1])) {
      return false;
    }

    state.turnPhase = "ready";
    state.turnNumber = 1;
    state.lastResult = null;
    const active0 = getActivePokemon(state.teams[0]);
    const active1 = getActivePokemon(state.teams[1]);
    pushLog(
      state,
      "info",
      `⚔️ Battle started! ${state.teams[0].name} (${active0.name}) vs ${state.teams[1].name} (${active1.name})!`
    );
    return true;
  }

  function rollHitWithChance(hitChancePercent = 50) {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      if (hitChancePercent === 50) return (buf[0] & 1) === 0;
      if (hitChancePercent === 25) return (buf[0] & 3) === 0;
      return (buf[0] / 4294967296) * 100 < hitChancePercent;
    }
    return Math.random() * 100 < hitChancePercent;
  }

  function getActivePokemon(team) {
    if (!team || !team.activeId) return null;
    return team.pokemon.find((p) => p.id === team.activeId) || null;
  }

  function getLivingPokemon(team) {
    return team.pokemon.filter((p) => p.hp > 0);
  }

  function hasLivingActive(team) {
    const active = getActivePokemon(team);
    return Boolean(active && active.hp > 0);
  }

  function getTeamsNeedingSwitch(state) {
    const needing = [];
    for (let idx = 0; idx < 2; idx += 1) {
      const team = state.teams[idx];
      const active = getActivePokemon(team);
      const aliveCount = getLivingPokemon(team).length;
      if (aliveCount > 0 && (!active || active.hp <= 0)) {
        needing.push(idx);
      }
    }
    return needing;
  }

  function getAttackHitChance(defender) {
    if (defender && defender.conditions && defender.conditions.evasionTurns > 0) {
      return 25;
    }
    return 50;
  }

  function isParalyzed(poke) {
    return Boolean(poke && poke.conditions && poke.conditions.paralyzedTurns > 0);
  }

  function isSlowed(poke) {
    return Boolean(poke && poke.conditions && poke.conditions.slowTurns > 0);
  }

  function mustSkipTurn(poke) {
    return isParalyzed(poke) || isSlowed(poke);
  }

  function hasAttackAdvantage(defender) {
    return Boolean(
      defender && defender.conditions && defender.conditions.frozenTurns > 0
    );
  }

  function canTakeTurnAction(state) {
    if (state.turnPhase !== "ready") return false;
    if (!hasLivingActive(state.teams[0]) || !hasLivingActive(state.teams[1])) {
      return false;
    }
    const attacker = getActivePokemon(state.teams[state.currentTeamIndex]);
    return Boolean(attacker && attacker.hp > 0 && !mustSkipTurn(attacker));
  }

  function clearConditions(poke) {
    poke.conditions = createDefaultConditions();
  }

  function pushLog(state, type, text) {
    state.log.unshift({
      id: createId(),
      turn: state.turnNumber,
      type,
      text,
    });
  }

  function moveKoPokemonToBottom(team) {
    const alive = team.pokemon.filter((p) => p.hp > 0);
    const ko = team.pokemon.filter((p) => p.hp <= 0);
    team.pokemon = [...alive, ...ko];
  }

  function promotePokemonToFront(team, pokeId) {
    const idx = team.pokemon.findIndex((p) => p.id === pokeId);
    if (idx === -1) return false;
    const [picked] = team.pokemon.splice(idx, 1);
    team.pokemon.unshift(picked);
    moveKoPokemonToBottom(team);
    team.activeId = picked.id;
    return true;
  }

  function finalizeTurnPhase(state) {
    const alive0 = getLivingPokemon(state.teams[0]).length;
    const alive1 = getLivingPokemon(state.teams[1]).length;

    if (alive0 === 0 && alive1 === 0) {
      state.turnPhase = "game_over";
      state.winnerTeamIndex = "draw";
      pushLog(state, "win", "🤝 Double knockout! The battle ends in a draw!");
    } else if (alive0 === 0) {
      state.turnPhase = "game_over";
      state.winnerTeamIndex = 1;
      pushLog(state, "win", `🏆 ${state.teams[1].name} wins the battle!`);
    } else if (alive1 === 0) {
      state.turnPhase = "game_over";
      state.winnerTeamIndex = 0;
      pushLog(state, "win", `🏆 ${state.teams[0].name} wins the battle!`);
    } else if (getTeamsNeedingSwitch(state).length > 0) {
      state.turnPhase = "needs_switch";
    } else {
      state.turnPhase = "resolved";
    }
  }

  function addPokemonToTeam(state, teamIndex, rawName, dexId = null) {
    const name = rawName.trim();
    if (!name || state.turnPhase === "rolling") return false;

    const team = state.teams[teamIndex];
    const newPoke = {
      id: createId(),
      name,
      dexId: typeof dexId === "number" && dexId > 0 ? dexId : null,
      hp: MAX_HP,
      maxHp: MAX_HP,
      hitsLanded: 0,
      misses: 0,
      conditions: createDefaultConditions(),
    };

    // Insert before any KO'd Pokémon so living Pokémon stay grouped at the top
    const firstKoIdx = team.pokemon.findIndex((p) => p.hp <= 0);
    if (firstKoIdx === -1) {
      team.pokemon.push(newPoke);
    } else {
      team.pokemon.splice(firstKoIdx, 0, newPoke);
    }

    if (state.turnPhase !== "game_over" && !hasLivingActive(team)) {
      promotePokemonToFront(team, newPoke.id);
      if (state.turnPhase === "needs_switch") {
        pushLog(state, "switch", `${team.name} sent out ${newPoke.name}!`);
        if (getTeamsNeedingSwitch(state).length === 0) {
          state.turnPhase = "resolved";
        }
      }
    }

    return true;
  }

  function removePokemonFromTeam(state, teamIndex, pokeId) {
    if (state.turnPhase === "rolling") return false;
    const team = state.teams[teamIndex];
    const idx = team.pokemon.findIndex((p) => p.id === pokeId);
    if (idx === -1) return false;

    team.pokemon.splice(idx, 1);

    if (team.activeId === pokeId) {
      const nextAlive = getLivingPokemon(team)[0] || null;
      team.activeId = nextAlive ? nextAlive.id : null;
    }

    if (state.turnPhase === "needs_switch") {
      if (
        getLivingPokemon(state.teams[0]).length === 0 ||
        getLivingPokemon(state.teams[1]).length === 0
      ) {
        state.turnPhase = "ready";
        state.lastResult = null;
      } else if (getTeamsNeedingSwitch(state).length === 0) {
        state.turnPhase = "resolved";
      }
    }

    return true;
  }

  function applyTurnDamageConditions(state, attacker, attackerTeam) {
    let burnDamageApplied = false;
    let burnRemoved = false;
    let poisonDamageApplied = false;
    let poisonRemoved = false;

    if (!attacker || attacker.hp <= 0) {
      return {
        burnDamageApplied,
        burnRemoved,
        poisonDamageApplied,
        poisonRemoved,
      };
    }

    attacker.conditions = normalizeConditions(attacker.conditions);

    if (attacker.conditions.burnTurns > 0 && attacker.hp > 0) {
      attacker.hp = Math.max(0, attacker.hp - 1);
      attacker.conditions.burnTurns = Math.max(
        0,
        attacker.conditions.burnTurns - 1
      );
      burnDamageApplied = true;
      burnRemoved = attacker.conditions.burnTurns === 0;
      const removedNote = burnRemoved ? " — Burn removed" : "";
      pushLog(
        state,
        "burn",
        `🔥 ${attacker.name} (${attackerTeam.name}) took 1 Burn damage! (${attacker.hp}/${attacker.maxHp} HP left${removedNote})`
      );
    }

    if (attacker.conditions.poisonTurns > 0 && attacker.hp > 0) {
      attacker.hp = Math.max(0, attacker.hp - 1);
      attacker.conditions.poisonTurns = Math.max(
        0,
        attacker.conditions.poisonTurns - 1
      );
      poisonDamageApplied = true;
      poisonRemoved = attacker.conditions.poisonTurns === 0;
      const removedNote = poisonRemoved ? " — Poison removed" : "";
      pushLog(
        state,
        "poison",
        `☠️ ${attacker.name} (${attackerTeam.name}) took 1 Poison damage! (${attacker.hp}/${attacker.maxHp} HP left${removedNote})`
      );
    }

    return {
      burnDamageApplied,
      burnRemoved,
      poisonDamageApplied,
      poisonRemoved,
    };
  }

  function handleAttackerDotKnockout(state, attacker, attackerTeam, defenderTeam, dot) {
    const attackerKnockedOut = Boolean(attacker && attacker.hp === 0);
    if (attackerKnockedOut) {
      clearConditions(attacker);
      moveKoPokemonToBottom(attackerTeam);
      defenderTeam.stats.kos += 1;
      const koSource =
        dot.burnDamageApplied && dot.poisonDamageApplied
          ? "Burn & Poison"
          : dot.poisonDamageApplied
          ? "Poison"
          : "Burn";
      pushLog(
        state,
        "ko",
        `💀 ${attacker.name} (${attackerTeam.name}) was knocked out by ${koSource}!`
      );
    }
    return attackerKnockedOut;
  }

  // Reorders a Pokémon up (-1) or down (+1) in its team's living order.
  // Free during setup; consumes your turn once battle has started.
  function movePokemonOrder(state, teamIndex, pokeId, direction) {
    if (direction !== -1 && direction !== 1) return false;
    if (
      state.turnPhase === "rolling" ||
      state.turnPhase === "game_over" ||
      state.turnPhase === "needs_switch"
    ) {
      return false;
    }

    const isSetup = state.turnPhase === "setup";
    const bothReady =
      hasLivingActive(state.teams[0]) && hasLivingActive(state.teams[1]);
    const inActiveBattle = !isSetup && bothReady;

    if (inActiveBattle) {
      if (!canTakeTurnAction(state) || teamIndex !== state.currentTeamIndex) {
        return false;
      }
    }

    const team = state.teams[teamIndex];
    const idx = team.pokemon.findIndex((p) => p.id === pokeId);
    if (idx === -1 || team.pokemon[idx].hp <= 0) return false;

    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= team.pokemon.length) return false;
    if (team.pokemon[targetIdx].hp <= 0) return false;

    const movedPoke = team.pokemon[idx];
    const otherPoke = team.pokemon[targetIdx];

    // Perform swap
    team.pokemon[idx] = otherPoke;
    team.pokemon[targetIdx] = movedPoke;

    const prevActiveId = team.activeId;
    const firstLiving = getLivingPokemon(team)[0] || null;
    team.activeId = firstLiving ? firstLiving.id : null;
    const activeChanged = team.activeId !== prevActiveId;

    if (!inActiveBattle) {
      return true;
    }

    // Battle is underway -> reordering consumes the turn!
    const defenderTeamIndex = 1 - teamIndex;
    const defenderTeam = state.teams[defenderTeamIndex];
    const currentActive = getActivePokemon(team);
    const defender = getActivePokemon(defenderTeam);

    const newSlotNum = targetIdx + 1;
    let actionDetail;
    if (activeChanged && currentActive) {
      actionDetail = `${team.name} changed team order — ${currentActive.name} is now #1 (Active)!`;
      pushLog(state, "switch", `🔄 ${actionDetail}`);
    } else {
      const dirWord = direction === -1 ? "up" : "down";
      actionDetail = `${team.name} moved ${movedPoke.name} ${dirWord} to #${newSlotNum}!`;
      pushLog(state, "switch", `↕️ ${actionDetail}`);
    }

    const dot = applyTurnDamageConditions(state, currentActive, team);
    const attackerKnockedOut = handleAttackerDotKnockout(
      state,
      currentActive,
      team,
      defenderTeam,
      dot
    );

    state.lastResult = {
      outcome: "reorder",
      actionTitle: activeChanged ? "🔄 TEAM SWITCHED" : "↕️ TEAM REORDERED",
      actionDetail,
      skipReasons: [],
      rolls: [],
      hitChance: getAttackHitChance(defender),
      hadAdvantage: false,
      hitOnSecondRoll: false,
      attackerName: currentActive ? currentActive.name : movedPoke.name,
      defenderName: defender ? defender.name : "",
      attackerTeamIndex: teamIndex,
      defenderTeamIndex,
      defenderHpLeft: defender ? defender.hp : 0,
      attackerHpLeft: currentActive ? currentActive.hp : 0,
      defenderKnockedOut: false,
      attackerKnockedOut,
      ...dot,
      evasionExpired: false,
      frozenExpired: false,
      paralyzeExpired: false,
      slowExpired: false,
    };

    finalizeTurnPhase(state);
    return true;
  }

  // Clicking a bench Pokémon directly:
  // - During needs_switch: free KO replacement (promotes to #1 Active).
  // - During setup: free switch to #1 Active.
  // - During battle (ready): promotes to #1 Active and consumes the turn!
  function selectActivePokemon(state, teamIndex, pokeId) {
    if (state.turnPhase === "rolling" || state.turnPhase === "game_over") {
      return false;
    }

    const team = state.teams[teamIndex];
    const target = team.pokemon.find((p) => p.id === pokeId);
    if (!target || target.hp <= 0 || team.activeId === pokeId) {
      return false;
    }

    if (state.turnPhase === "needs_switch") {
      const needing = getTeamsNeedingSwitch(state);
      if (!needing.includes(teamIndex)) {
        return false;
      }
      promotePokemonToFront(team, target.id);
      pushLog(state, "switch", `${team.name} sent out ${target.name}!`);
      if (getTeamsNeedingSwitch(state).length === 0) {
        state.turnPhase = "resolved";
      }
      return true;
    }

    const isSetup = state.turnPhase === "setup";
    const bothReady =
      hasLivingActive(state.teams[0]) && hasLivingActive(state.teams[1]);
    if (isSetup || !bothReady) {
      promotePokemonToFront(team, target.id);
      return true;
    }

    if (!canTakeTurnAction(state) || teamIndex !== state.currentTeamIndex) {
      return false;
    }

    promotePokemonToFront(team, target.id);

    const defenderTeamIndex = 1 - teamIndex;
    const defenderTeam = state.teams[defenderTeamIndex];
    const defender = getActivePokemon(defenderTeam);

    const actionDetail = `${team.name} switched ${target.name} to #1 (Active)!`;
    pushLog(state, "switch", `🔄 ${actionDetail}`);

    const dot = applyTurnDamageConditions(state, target, team);
    const attackerKnockedOut = handleAttackerDotKnockout(
      state,
      target,
      team,
      defenderTeam,
      dot
    );

    state.lastResult = {
      outcome: "reorder",
      actionTitle: "🔄 POKÉMON SWITCHED",
      actionDetail,
      skipReasons: [],
      rolls: [],
      hitChance: getAttackHitChance(defender),
      hadAdvantage: false,
      hitOnSecondRoll: false,
      attackerName: target.name,
      defenderName: defender ? defender.name : "",
      attackerTeamIndex: teamIndex,
      defenderTeamIndex,
      defenderHpLeft: defender ? defender.hp : 0,
      attackerHpLeft: target.hp,
      defenderKnockedOut: false,
      attackerKnockedOut,
      ...dot,
      evasionExpired: false,
      frozenExpired: false,
      paralyzeExpired: false,
      slowExpired: false,
    };

    finalizeTurnPhase(state);
    return true;
  }

  // Applying a status condition consumes the current player's 1 action for the turn.
  // - Evasion targets the current team's active Pokémon (self-buff, 2 turns).
  // - Freeze, Paralyze, Slow, Burn, Poison target the opponent's active Pokémon (1 turn).
  function applyConditionAction(state, targetTeamIndex, conditionKey) {
    if (!canTakeTurnAction(state)) return false;

    const attackerTeamIndex = state.currentTeamIndex;
    const defenderTeamIndex = 1 - attackerTeamIndex;
    const attackerTeam = state.teams[attackerTeamIndex];
    const defenderTeam = state.teams[defenderTeamIndex];
    const attacker = getActivePokemon(attackerTeam);
    const defender = getActivePokemon(defenderTeam);

    if (!attacker || !defender || attacker.hp <= 0 || defender.hp <= 0) {
      return false;
    }

    attacker.conditions = normalizeConditions(attacker.conditions);
    defender.conditions = normalizeConditions(defender.conditions);

    let actionTitle = "";
    let actionDetail = "";

    if (conditionKey === "evasion") {
      if (targetTeamIndex !== attackerTeamIndex) return false;
      if (attacker.conditions.evasionTurns > 0) return false;
      attacker.conditions.evasionTurns = CONDITION_DURATIONS.evasion;
      actionTitle = `💨 EVASION (${CONDITION_DURATIONS.evasion} TURNS)`;
      actionDetail = `${attacker.name} (${attackerTeam.name}) used Evasion! Incoming hit rate is 25% for ${formatTurns(CONDITION_DURATIONS.evasion)}.`;
      pushLog(state, "condition", `💨 ${actionDetail}`);
    } else if (conditionKey === "frozen") {
      if (targetTeamIndex !== defenderTeamIndex) return false;
      if (defender.conditions.frozenTurns > 0) return false;
      defender.conditions.frozenTurns = CONDITION_DURATIONS.frozen;
      actionTitle = `❄️ FROZEN (${CONDITION_DURATIONS.frozen} TURN)`;
      actionDetail = `${attacker.name} froze ${defender.name}! ${attackerTeam.name} gets Advantage (2 spins) on next attack.`;
      pushLog(state, "condition", `❄️ ${actionDetail}`);
    } else if (conditionKey === "paralyzed") {
      if (targetTeamIndex !== defenderTeamIndex) return false;
      if (defender.conditions.paralyzedTurns > 0) return false;
      defender.conditions.paralyzedTurns = CONDITION_DURATIONS.paralyzed;
      actionTitle = `⚡ PARALYZED (${CONDITION_DURATIONS.paralyzed} TURN)`;
      actionDetail = `${attacker.name} paralyzed ${defender.name}! ${defender.name} will skip its next turn.`;
      pushLog(state, "condition", `⚡ ${actionDetail}`);
    } else if (conditionKey === "slow") {
      if (targetTeamIndex !== defenderTeamIndex) return false;
      if (defender.conditions.slowTurns > 0) return false;
      defender.conditions.slowTurns = CONDITION_DURATIONS.slow;
      actionTitle = `🐌 SLOWED (${CONDITION_DURATIONS.slow} TURN)`;
      actionDetail = `${attacker.name} slowed ${defender.name}! ${defender.name} will skip its next turn.`;
      pushLog(state, "condition", `🐌 ${actionDetail}`);
    } else if (conditionKey === "burn") {
      if (targetTeamIndex !== defenderTeamIndex) return false;
      if (defender.conditions.burnTurns > 0) return false;
      defender.conditions.burnTurns = CONDITION_DURATIONS.burn;
      actionTitle = `🔥 BURNED (${CONDITION_DURATIONS.burn} TURN)`;
      actionDetail = `${attacker.name} burned ${defender.name}! ${defender.name} will take 1 Burn damage on its next turn.`;
      pushLog(state, "condition", `🔥 ${actionDetail}`);
    } else if (conditionKey === "poison") {
      if (targetTeamIndex !== defenderTeamIndex) return false;
      if (defender.conditions.poisonTurns > 0) return false;
      defender.conditions.poisonTurns = CONDITION_DURATIONS.poison;
      actionTitle = `☠️ POISONED (${CONDITION_DURATIONS.poison} TURN)`;
      actionDetail = `${attacker.name} poisoned ${defender.name}! ${defender.name} will take 1 Poison damage on its next turn.`;
      pushLog(state, "condition", `☠️ ${actionDetail}`);
    } else {
      return false;
    }

    const dot = applyTurnDamageConditions(state, attacker, attackerTeam);
    const attackerKnockedOut = handleAttackerDotKnockout(
      state,
      attacker,
      attackerTeam,
      defenderTeam,
      dot
    );

    state.lastResult = {
      outcome: "condition",
      conditionKey,
      actionTitle,
      actionDetail,
      skipReasons: [],
      rolls: [],
      hitChance: getAttackHitChance(defender),
      hadAdvantage: false,
      hitOnSecondRoll: false,
      attackerName: attacker.name,
      defenderName: defender.name,
      attackerTeamIndex,
      defenderTeamIndex,
      defenderHpLeft: defender.hp,
      attackerHpLeft: attacker.hp,
      defenderKnockedOut: false,
      attackerKnockedOut,
      ...dot,
      evasionExpired: false,
      frozenExpired: false,
      paralyzeExpired: false,
      slowExpired: false,
    };

    finalizeTurnPhase(state);
    return true;
  }

  function resolveSkippedTurn(state) {
    const attackerTeamIndex = state.currentTeamIndex;
    const defenderTeamIndex = 1 - attackerTeamIndex;
    const attackerTeam = state.teams[attackerTeamIndex];
    const defenderTeam = state.teams[defenderTeamIndex];
    const attacker = getActivePokemon(attackerTeam);
    const defender = getActivePokemon(defenderTeam);

    if (!attacker || !defender || attacker.hp <= 0 || defender.hp <= 0) {
      state.turnPhase = "ready";
      return null;
    }

    attacker.conditions = normalizeConditions(attacker.conditions);
    defender.conditions = normalizeConditions(defender.conditions);

    const wasParalyzed = attacker.conditions.paralyzedTurns > 0;
    const wasSlowed = attacker.conditions.slowTurns > 0;
    if (!wasParalyzed && !wasSlowed) {
      return null;
    }

    let paralyzeExpired = false;
    let slowExpired = false;
    const skipReasons = [];

    if (wasParalyzed) {
      attacker.conditions.paralyzedTurns = Math.max(
        0,
        attacker.conditions.paralyzedTurns - 1
      );
      paralyzeExpired = attacker.conditions.paralyzedTurns === 0;
      skipReasons.push("Paralyzed");
    }

    if (wasSlowed) {
      attacker.conditions.slowTurns = Math.max(
        0,
        attacker.conditions.slowTurns - 1
      );
      slowExpired = attacker.conditions.slowTurns === 0;
      skipReasons.push("Slowed");
    }

    const reasonLabel = skipReasons.join(" & ");
    const icon = wasParalyzed && !wasSlowed ? "⚡" : wasSlowed && !wasParalyzed ? "🐌" : "⚡";
    pushLog(
      state,
      "skip",
      `${icon} ${attacker.name} (${attackerTeam.name}) is ${reasonLabel} and skipped its turn!`
    );

    const dot = applyTurnDamageConditions(state, attacker, attackerTeam);
    const attackerKnockedOut = handleAttackerDotKnockout(
      state,
      attacker,
      attackerTeam,
      defenderTeam,
      dot
    );

    state.lastResult = {
      outcome: "skipped",
      skipReasons,
      rolls: [],
      hitChance: getAttackHitChance(defender),
      hadAdvantage: false,
      hitOnSecondRoll: false,
      attackerName: attacker.name,
      defenderName: defender.name,
      attackerTeamIndex,
      defenderTeamIndex,
      defenderHpLeft: defender.hp,
      attackerHpLeft: attacker.hp,
      defenderKnockedOut: false,
      attackerKnockedOut,
      ...dot,
      evasionExpired: false,
      frozenExpired: false,
      paralyzeExpired,
      slowExpired,
    };

    finalizeTurnPhase(state);
    return state.lastResult;
  }

  function resolveAttack(state, rollInput) {
    const rolls = Array.isArray(rollInput) ? rollInput : [Boolean(rollInput)];
    const attackerTeamIndex = state.currentTeamIndex;
    const defenderTeamIndex = 1 - attackerTeamIndex;
    const attackerTeam = state.teams[attackerTeamIndex];
    const defenderTeam = state.teams[defenderTeamIndex];
    const attacker = getActivePokemon(attackerTeam);
    const defender = getActivePokemon(defenderTeam);

    if (!attacker || !defender || attacker.hp <= 0 || defender.hp <= 0) {
      state.turnPhase = "ready";
      return null;
    }

    attacker.conditions = normalizeConditions(attacker.conditions);
    defender.conditions = normalizeConditions(defender.conditions);

    const hitChance = getAttackHitChance(defender);
    const hadAdvantage = hasAttackAdvantage(defender);
    const isHit = rolls.some(Boolean);
    const hitOnSecondRoll = rolls.length === 2 && !rolls[0] && rolls[1];

    // 1. Apply attack hit or miss
    if (isHit) {
      defender.hp = Math.max(0, defender.hp - 1);
      attacker.hitsLanded += 1;
      attackerTeam.stats.hits += 1;

      const advNote = hitOnSecondRoll
        ? " on Frozen Advantage spin #2"
        : hadAdvantage
        ? " (Frozen Advantage)"
        : "";
      pushLog(
        state,
        "hit",
        `💥 ${attacker.name} (${attackerTeam.name}) HIT ${defender.name}${advNote}! (${defender.hp}/${defender.maxHp} HP left)`
      );
    } else {
      attacker.misses += 1;
      attackerTeam.stats.misses += 1;

      const reasonParts = [];
      if (hitChance === 25) reasonParts.push("25% Evasion");
      if (rolls.length === 2) reasonParts.push("missed both Advantage spins");
      const note = reasonParts.length ? ` (${reasonParts.join(", ")})` : "";
      pushLog(
        state,
        "miss",
        `💨 ${attacker.name} (${attackerTeam.name}) MISSED ${defender.name}${note}!`
      );
    }

    // 2. Tick defender's Evasion (2 turns of incoming attacks)
    let evasionExpired = false;
    if (defender.conditions.evasionTurns > 0 && defender.hp > 0) {
      defender.conditions.evasionTurns -= 1;
      if (defender.conditions.evasionTurns === 0) {
        evasionExpired = true;
        pushLog(state, "condition", `💨 ${defender.name}'s Evasion wore off!`);
      }
    }

    // 3. Tick defender's Frozen (1 turn of Advantage against them)
    let frozenExpired = false;
    if (defender.conditions.frozenTurns > 0 && defender.hp > 0) {
      defender.conditions.frozenTurns -= 1;
      if (defender.conditions.frozenTurns === 0) {
        frozenExpired = true;
        pushLog(state, "condition", `❄️ ${defender.name} thawed out!`);
      }
    }

    // 4. Apply attacker's Burn & Poison (1 additional damage on its turn, then removed)
    const dot = applyTurnDamageConditions(state, attacker, attackerTeam);

    // 5. Check Knockouts
    const defenderKnockedOut = defender.hp === 0;
    if (defenderKnockedOut) {
      clearConditions(defender);
      moveKoPokemonToBottom(defenderTeam);
      attackerTeam.stats.kos += 1;
      pushLog(
        state,
        "ko",
        `💀 ${defender.name} (${defenderTeam.name}) was knocked out!`
      );
    }

    const attackerKnockedOut = handleAttackerDotKnockout(
      state,
      attacker,
      attackerTeam,
      defenderTeam,
      dot
    );

    state.lastResult = {
      outcome: isHit ? "hit" : "miss",
      skipReasons: [],
      rolls,
      hitChance,
      hadAdvantage,
      hitOnSecondRoll,
      attackerName: attacker.name,
      defenderName: defender.name,
      attackerTeamIndex,
      defenderTeamIndex,
      defenderHpLeft: defender.hp,
      attackerHpLeft: attacker.hp,
      defenderKnockedOut,
      attackerKnockedOut,
      ...dot,
      evasionExpired,
      frozenExpired,
      paralyzeExpired: false,
      slowExpired: false,
    };

    finalizeTurnPhase(state);
    return state.lastResult;
  }

  function advanceToNextTurn(state) {
    if (state.turnPhase !== "resolved") return false;
    if (!hasLivingActive(state.teams[0]) || !hasLivingActive(state.teams[1])) {
      return false;
    }

    state.currentTeamIndex = 1 - state.currentTeamIndex;
    state.turnNumber += 1;
    state.turnPhase = "ready";
    state.lastResult = null;
    return true;
  }

  function rematchHealAll(state) {
    state.teams.forEach((team) => {
      team.pokemon.forEach((p) => {
        p.hp = MAX_HP;
        p.maxHp = MAX_HP;
        p.hitsLanded = 0;
        p.misses = 0;
        p.conditions = createDefaultConditions();
      });
      team.activeId = team.pokemon[0] ? team.pokemon[0].id : null;
      team.stats = { hits: 0, misses: 0, kos: 0 };
    });

    state.turnNumber = 1;
    state.currentTeamIndex = 0;
    state.turnPhase = "setup";
    state.lastResult = null;
    state.winnerTeamIndex = null;
    state.log = [];
  }

  function searchPokemonCatalog(catalog, query, limit = 8) {
    const raw = String(query || "").trim();
    if (!raw) return catalog.slice(0, limit);

    const norm = normalizeSearchKey(raw);
    const numQuery = /^\d+$/.test(raw) ? parseInt(raw, 10) : null;

    const exact = [];
    const prefix = [];
    const contains = [];

    for (const entry of catalog) {
      if (numQuery !== null && entry.dexId === numQuery) {
        exact.push(entry);
      } else if (norm && entry.searchKey === norm) {
        exact.push(entry);
      } else if (norm && entry.searchKey.startsWith(norm)) {
        prefix.push(entry);
      } else if (
        (norm && entry.searchKey.includes(norm)) ||
        (numQuery !== null && String(entry.dexId).startsWith(raw))
      ) {
        contains.push(entry);
      }
    }

    return [...exact, ...prefix, ...contains].slice(0, limit);
  }

  function findExactCatalogMatch(catalog, rawName) {
    const norm = normalizeSearchKey(rawName);
    if (!norm) return null;
    return catalog.find((entry) => entry.searchKey === norm) || null;
  }

  function saveTrainerTeam(savedTeams, rawTrainerName, pokemonList) {
    const trainer = String(rawTrainerName || "").trim();
    if (!trainer || !Array.isArray(pokemonList) || pokemonList.length === 0) {
      return null;
    }

    const snapshot = pokemonList.map((p) => ({
      name: String(p.name || "").trim(),
      dexId: typeof p.dexId === "number" && p.dexId > 0 ? p.dexId : null,
    }));

    const key = trainer.toLowerCase();
    const list = Array.isArray(savedTeams) ? [...savedTeams] : [];
    const existingIdx = list.findIndex(
      (entry) => String(entry.trainer || "").trim().toLowerCase() === key
    );

    const now = Date.now();
    let entry;
    let updated = false;

    if (existingIdx !== -1) {
      entry = {
        ...list[existingIdx],
        trainer,
        pokemon: snapshot,
        updatedAt: now,
      };
      list.splice(existingIdx, 1);
      list.unshift(entry);
      updated = true;
    } else {
      entry = {
        id: createId(),
        trainer,
        pokemon: snapshot,
        updatedAt: now,
      };
      list.unshift(entry);
    }

    return { savedTeams: list, entry, updated };
  }

  function deleteTrainerTeam(savedTeams, trainerId) {
    if (!Array.isArray(savedTeams)) return [];
    return savedTeams.filter((entry) => entry.id !== trainerId);
  }

  function loadTrainerTeamIntoState(state, teamIndex, savedEntry) {
    if (state.turnPhase === "rolling") return false;
    if (
      !savedEntry ||
      !Array.isArray(savedEntry.pokemon) ||
      savedEntry.pokemon.length === 0
    ) {
      return false;
    }

    const team = state.teams[teamIndex];
    if (!team) return false;

    team.name = String(savedEntry.trainer || `Team ${teamIndex + 1}`).trim();
    team.pokemon = savedEntry.pokemon.map((p) => ({
      id: createId(),
      name: String(p.name || "Pokémon").trim(),
      dexId: typeof p.dexId === "number" && p.dexId > 0 ? p.dexId : null,
      hp: MAX_HP,
      maxHp: MAX_HP,
      hitsLanded: 0,
      misses: 0,
      conditions: createDefaultConditions(),
    }));
    team.activeId = team.pokemon[0] ? team.pokemon[0].id : null;

    if (state.turnPhase === "game_over") {
      state.teams.forEach((t) => {
        t.pokemon.forEach((p) => {
          p.hp = MAX_HP;
          p.maxHp = MAX_HP;
          p.hitsLanded = 0;
          p.misses = 0;
          p.conditions = createDefaultConditions();
        });
        t.activeId = t.pokemon[0] ? t.pokemon[0].id : null;
        t.stats = { hits: 0, misses: 0, kos: 0 };
      });
      state.turnNumber = 1;
      state.currentTeamIndex = 0;
      state.turnPhase = "setup";
      state.lastResult = null;
      state.winnerTeamIndex = null;
      state.log = [];
    } else if (state.turnPhase === "needs_switch") {
      if (getTeamsNeedingSwitch(state).length === 0) {
        state.turnPhase = "resolved";
      }
    }

    return true;
  }

  // Export core logic for Node tests when run outside the browser.
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      MAX_HP,
      CONDITION_DURATIONS,
      FALLBACK_CATALOG,
      formatPokemonDisplayName,
      getSpriteThumbUrl,
      getArtworkThumbUrl,
      searchPokemonCatalog,
      findExactCatalogMatch,
      saveTrainerTeam,
      deleteTrainerTeam,
      loadTrainerTeamIntoState,
      createInitialState,
      startBattle,
      createDefaultConditions,
      normalizeConditions,
      rollHitWithChance,
      getActivePokemon,
      getLivingPokemon,
      hasLivingActive,
      getTeamsNeedingSwitch,
      getAttackHitChance,
      isParalyzed,
      isSlowed,
      mustSkipTurn,
      hasAttackAdvantage,
      canTakeTurnAction,
      addPokemonToTeam,
      removePokemonFromTeam,
      movePokemonOrder,
      selectActivePokemon,
      applyConditionAction,
      resolveSkippedTurn,
      resolveAttack,
      advanceToNextTurn,
      rematchHealAll,
    };
  }

  if (typeof document === "undefined") {
    return;
  }

  // ---------- BROWSER UI ----------

  let pokemonCatalog = loadCachedCatalog();
  let savedTeams = loadSavedTeams();
  let state = loadState();
  let activeTimers = [];
  let damagedTeamIndices = new Set();
  let spinnerRotation = 0;
  let spinStatusOverride = null;
  let frozenWheelHitChance = null;
  let pendingConfirmAction = null;
  let openSavedMenuTeamIndex = null;
  const savedFlashTimers = [null, null];
  const savedFlashLabels = [null, null];
  const autocompleteState = [
    { open: false, items: [], highlighted: -1 },
    { open: false, items: [], highlighted: -1 },
  ];

  const els = {
    rematchBtn: document.getElementById("rematch-btn"),
    resetBtn: document.getElementById("reset-btn"),
    victoryRematchBtn: document.getElementById("victory-rematch-btn"),
    victoryNewBtn: document.getElementById("victory-new-btn"),
    swapStarterBtn: document.getElementById("swap-starter-btn"),
    turnPill: document.getElementById("turn-pill"),
    turnOwner: document.getElementById("turn-owner"),
    oddsRatePill: document.getElementById("odds-rate-pill"),
    oddsSkipPill: document.getElementById("odds-skip-pill"),
    oddsAdvPill: document.getElementById("odds-adv-pill"),
    oddsBurnPill: document.getElementById("odds-burn-pill"),
    oddsPoisonPill: document.getElementById("odds-poison-pill"),
    spinnerWheel: document.getElementById("spinner-wheel"),
    wedges: [0, 1, 2, 3].map((i) => document.getElementById(`wedge-${i}`)),
    wedgeLabels: [0, 1, 2, 3].map((i) =>
      document.getElementById(`wedge-label-${i}`)
    ),
    resultBadge: document.getElementById("result-badge"),
    resultDetail: document.getElementById("result-detail"),
    victoryBanner: document.getElementById("victory-banner"),
    victoryTrophy: document.getElementById("victory-trophy"),
    victoryTitle: document.getElementById("victory-title"),
    victorySummary: document.getElementById("victory-summary"),
    startBattleBar: document.getElementById("start-battle-bar"),
    startBattleBtn: document.getElementById("start-battle-btn"),
    controlsBar: document.getElementById("controls-bar"),
    rollBtn: document.getElementById("roll-btn"),
    nextTurnBtn: document.getElementById("next-turn-btn"),
    logSummary: document.getElementById("log-summary"),
    battleLog: document.getElementById("battle-log"),
    confirmModal: document.getElementById("confirm-modal"),
    confirmIcon: document.getElementById("confirm-icon"),
    confirmTitle: document.getElementById("confirm-title"),
    confirmMessage: document.getElementById("confirm-message"),
    confirmCancelBtn: document.getElementById("confirm-cancel-btn"),
    confirmOkBtn: document.getElementById("confirm-ok-btn"),
    teams: [0, 1].map((idx) => ({
      panel: document.getElementById(`team-panel-${idx}`),
      nameInput: document.getElementById(`team-name-${idx}`),
      stats: document.getElementById(`team-stats-${idx}`),
      saveTeamBtn: document.getElementById(`save-team-btn-${idx}`),
      loadTeamBtn: document.getElementById(`load-team-btn-${idx}`),
      savedTeamsMenu: document.getElementById(`saved-teams-menu-${idx}`),
      addForm: document.getElementById(`add-form-${idx}`),
      addInput: document.getElementById(`add-input-${idx}`),
      autocomplete: document.getElementById(`autocomplete-${idx}`),
      randomBtn: document.getElementById(`random-btn-${idx}`),
      switchBanner: document.getElementById(`switch-banner-${idx}`),
      roster: document.getElementById(`roster-${idx}`),
      activeSlot: document.getElementById(`active-slot-${idx}`),
      slotRole: document.getElementById(`slot-role-${idx}`),
      slotAvatar: document.getElementById(`slot-avatar-${idx}`),
      slotName: document.getElementById(`slot-name-${idx}`),
      slotHp: document.getElementById(`slot-hp-${idx}`),
      slotMeta: document.getElementById(`slot-meta-${idx}`),
      slotStatuses: document.getElementById(`slot-statuses-${idx}`),
      slotActionLabel: document.getElementById(`slot-action-label-${idx}`),
      conditions: document.getElementById(`conditions-${idx}`),
    })),
  };

  function loadSavedTeams() {
    try {
      const raw = localStorage.getItem(SAVED_TEAMS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (entry) =>
            entry &&
            typeof entry.trainer === "string" &&
            Array.isArray(entry.pokemon) &&
            entry.pokemon.length > 0
        )
        .map((entry) => ({
          id: entry.id || createId(),
          trainer: entry.trainer.trim(),
          updatedAt: entry.updatedAt || Date.now(),
          pokemon: entry.pokemon.map((p) => {
            const match = !p.dexId
              ? findExactCatalogMatch(pokemonCatalog, p.name)
              : null;
            return {
              name: String(p.name || "Pokémon").trim(),
              dexId: p.dexId || (match ? match.dexId : null),
            };
          }),
        }));
    } catch {
      return [];
    }
  }

  function persistSavedTeams() {
    try {
      localStorage.setItem(SAVED_TEAMS_STORAGE_KEY, JSON.stringify(savedTeams));
    } catch {
      // Ignore storage errors.
    }
  }

  function loadCachedCatalog() {
    try {
      const raw = localStorage.getItem(CATALOG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 100) {
          return parsed.map(([dexId, name]) => ({
            dexId,
            name,
            searchKey: normalizeSearchKey(name),
          }));
        }
      }
    } catch {
      // Fall back to built-in catalog.
    }
    return FALLBACK_CATALOG;
  }

  function enrichStateWithDexIds() {
    let stateChanged = false;
    state.teams.forEach((team) => {
      team.pokemon.forEach((p) => {
        if (!p.dexId) {
          const match = findExactCatalogMatch(pokemonCatalog, p.name);
          if (match) {
            p.dexId = match.dexId;
            stateChanged = true;
          }
        }
      });
    });

    let savedChanged = false;
    savedTeams.forEach((entry) => {
      entry.pokemon.forEach((p) => {
        if (!p.dexId) {
          const match = findExactCatalogMatch(pokemonCatalog, p.name);
          if (match) {
            p.dexId = match.dexId;
            savedChanged = true;
          }
        }
      });
    });

    if (stateChanged) saveState();
    if (savedChanged) persistSavedTeams();
    if (stateChanged || savedChanged) render();
  }

  async function fetchFullPokemonCatalog() {
    if (pokemonCatalog.length >= 1000) {
      enrichStateWithDexIds();
      return;
    }
    try {
      const response = await fetch(POKEAPI_LIST_URL);
      if (!response.ok) return;
      const data = await response.json();
      if (!data || !Array.isArray(data.results)) return;

      const compact = [];
      const full = [];
      for (const item of data.results) {
        const parts = String(item.url || "").split("/").filter(Boolean);
        const dexId = parseInt(parts[parts.length - 1], 10);
        if (!Number.isFinite(dexId) || dexId <= 0) continue;
        const name = formatPokemonDisplayName(item.name);
        compact.push([dexId, name]);
        full.push({ dexId, name, searchKey: normalizeSearchKey(name) });
      }

      if (full.length > 100) {
        pokemonCatalog = full;
        try {
          localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(compact));
        } catch {
          // Ignore storage quota errors.
        }
        enrichStateWithDexIds();
      }
    } catch {
      // Offline or blocked network — built-in starter catalog continues working seamlessly.
    }
  }

  function clearAllTimers() {
    activeTimers.forEach((id) => window.clearTimeout(id));
    activeTimers = [];
  }

  function scheduleTimer(fn, ms) {
    const id = window.setTimeout(() => {
      activeTimers = activeTimers.filter((t) => t !== id);
      fn();
    }, ms);
    activeTimers.push(id);
    return id;
  }

  function prefersReducedMotion() {
    return (
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function migrateLegacyV1(parsed) {
    const migrated = createInitialState();
    [0, 1].forEach((idx) => {
      const oldTeam = parsed.teams[idx];
      if (!oldTeam) return;
      migrated.teams[idx].name = oldTeam.name || `Team ${idx + 1}`;
      migrated.teams[idx].pokemon = (oldTeam.pokemon || []).map((p) => {
        const match = findExactCatalogMatch(pokemonCatalog, p.name);
        return {
          id: p.id || createId(),
          name: p.name || "Pokémon",
          dexId: match ? match.dexId : null,
          hp: MAX_HP,
          maxHp: MAX_HP,
          hitsLanded: 0,
          misses: 0,
          conditions: createDefaultConditions(),
        };
      });
      migrated.teams[idx].activeId = migrated.teams[idx].pokemon[0]
        ? migrated.teams[idx].pokemon[0].id
        : null;
    });
    return migrated;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.teams) && parsed.teams.length === 2) {
          parsed.teams.forEach((team) => {
            team.pokemon = (team.pokemon || []).map((p) => {
              const match = !p.dexId
                ? findExactCatalogMatch(pokemonCatalog, p.name)
                : null;
              return {
                ...p,
                dexId: p.dexId || (match ? match.dexId : null),
                hp: typeof p.hp === "number" ? p.hp : MAX_HP,
                maxHp: typeof p.maxHp === "number" ? p.maxHp : MAX_HP,
                conditions: normalizeConditions(p.conditions),
              };
            });
            moveKoPokemonToBottom(team);
          });
          if (parsed.turnPhase === "rolling") {
            parsed.turnPhase = "ready";
          }
          if (
            parsed.turnPhase === "ready" &&
            parsed.turnNumber === 1 &&
            (!parsed.log || parsed.log.length === 0)
          ) {
            parsed.turnPhase = "setup";
          }
          return parsed;
        }
      }

      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw);
        if (
          legacyParsed &&
          Array.isArray(legacyParsed.teams) &&
          legacyParsed.teams.length === 2
        ) {
          return migrateLegacyV1(legacyParsed);
        }
      }
    } catch {
      // Ignore parse/storage errors.
    }
    return createInitialState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota / private mode errors.
    }
  }

  function createThumbnailElement(poke, sizeMode) {
    const initial = (poke && poke.name ? poke.name.trim()[0] : "?").toUpperCase();

    if (!poke || !poke.dexId) {
      const fallback = document.createElement("span");
      fallback.className =
        sizeMode === "slot" ? "slot-avatar-fallback" : "poke-thumb-fallback";
      fallback.textContent = initial;
      return fallback;
    }

    const img = document.createElement("img");
    img.alt = poke.name;
    img.loading = "lazy";
    if (sizeMode === "roster") {
      img.className = "poke-thumb";
      img.src = getSpriteThumbUrl(poke.dexId);
    } else {
      img.src = getArtworkThumbUrl(poke.dexId);
    }

    img.addEventListener("error", () => {
      if (sizeMode === "slot" && img.dataset.fallbackTried !== "1") {
        img.dataset.fallbackTried = "1";
        img.src = getSpriteThumbUrl(poke.dexId);
        return;
      }
      const fallback = document.createElement("span");
      fallback.className =
        sizeMode === "slot" ? "slot-avatar-fallback" : "poke-thumb-fallback";
      fallback.textContent = initial;
      img.replaceWith(fallback);
    });

    return img;
  }

  function getHpColorClass(hp, maxHp) {
    const ratio = maxHp > 0 ? hp / maxHp : 0;
    if (ratio > 0.6) return "hp-high";
    if (ratio > 0.3) return "hp-mid";
    return "hp-low";
  }

  function renderHpPips(container, hp, maxHp) {
    const colorCls = getHpColorClass(hp, maxHp);
    let html = "";
    for (let i = 0; i < maxHp; i += 1) {
      const filled = i < hp;
      html += `<span class="hp-pip ${filled ? `filled ${colorCls}` : ""}" aria-hidden="true"></span>`;
    }
    container.innerHTML = html;
  }

  function updateSpinnerWedges(hitChancePercent) {
    const isHitWedge =
      hitChancePercent === 25
        ? [true, false, false, false]
        : [true, false, true, false];

    for (let i = 0; i < 4; i += 1) {
      els.wedges[i].setAttribute(
        "class",
        isHitWedge[i] ? "wedge-hit" : "wedge-miss"
      );
      els.wedgeLabels[i].textContent = isHitWedge[i] ? "HIT" : "MISS";
    }
  }

  function spinWheelToOutcome(isHit, hitChancePercent) {
    const hitWedges = hitChancePercent === 25 ? [0] : [0, 2];
    const missWedges = hitChancePercent === 25 ? [1, 2, 3] : [1, 3];
    const pool = isHit ? hitWedges : missWedges;
    const chosenWedge = pool[Math.floor(Math.random() * pool.length)];

    const targetWheelDeg = chosenWedge * 90 + 14 + Math.random() * 62;
    const desiredMod = (360 - targetWheelDeg + 360) % 360;
    const currentMod = ((spinnerRotation % 360) + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const fullTurns = prefersReducedMotion() ? 1 : 4 + Math.floor(Math.random() * 2);

    spinnerRotation += fullTurns * 360 + delta;

    els.spinnerWheel.classList.add("spinning");
    els.spinnerWheel.style.transform = `rotate(${spinnerRotation}deg)`;
  }

  function renderConditionBadges(conditions) {
    const c = normalizeConditions(conditions);
    const items = [];
    if (c.evasionTurns > 0) {
      items.push({
        cls: "evasion",
        text: `💨 Evasion (${formatTurns(c.evasionTurns)})`,
      });
    }
    if (c.paralyzedTurns > 0) {
      items.push({
        cls: "paralyzed",
        text: `⚡ Paralyzed (${formatTurns(c.paralyzedTurns)})`,
      });
    }
    if (c.slowTurns > 0) {
      items.push({
        cls: "slow",
        text: `🐌 Slow (${formatTurns(c.slowTurns)})`,
      });
    }
    if (c.frozenTurns > 0) {
      items.push({
        cls: "frozen",
        text: `❄️ Frozen (${formatTurns(c.frozenTurns)})`,
      });
    }
    if (c.burnTurns > 0) {
      items.push({
        cls: "burn",
        text: `🔥 Burn (${formatTurns(c.burnTurns)})`,
      });
    }
    if (c.poisonTurns > 0) {
      items.push({
        cls: "poison",
        text: `☠️ Poison (${formatTurns(c.poisonTurns)})`,
      });
    }
    return items;
  }

  // ---------- AUTOCOMPLETE ----------

  function closeAutocomplete(teamIndex) {
    const ac = autocompleteState[teamIndex];
    const ui = els.teams[teamIndex];
    ac.open = false;
    ac.items = [];
    ac.highlighted = -1;
    ui.autocomplete.classList.add("hidden");
    ui.autocomplete.innerHTML = "";
    ui.addInput.setAttribute("aria-expanded", "false");
  }

  function openAutocomplete(teamIndex, query) {
    const ac = autocompleteState[teamIndex];
    const ui = els.teams[teamIndex];
    const matches = searchPokemonCatalog(pokemonCatalog, query, 8);

    if (matches.length === 0) {
      closeAutocomplete(teamIndex);
      return;
    }

    ac.open = true;
    ac.items = matches;
    ac.highlighted = -1;
    renderAutocomplete(teamIndex);
    ui.addInput.setAttribute("aria-expanded", "true");
  }

  function renderAutocomplete(teamIndex) {
    const ac = autocompleteState[teamIndex];
    const ui = els.teams[teamIndex];
    ui.autocomplete.innerHTML = "";

    if (!ac.open || ac.items.length === 0) {
      ui.autocomplete.classList.add("hidden");
      return;
    }

    ac.items.forEach((item, index) => {
      const li = document.createElement("li");
      li.className = `autocomplete-item ${index === ac.highlighted ? "is-highlighted" : ""}`.trim();
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(index === ac.highlighted));

      const img = document.createElement("img");
      img.className = "autocomplete-thumb";
      img.src = getSpriteThumbUrl(item.dexId);
      img.alt = "";
      img.loading = "lazy";

      const nameSpan = document.createElement("span");
      nameSpan.textContent = item.name;

      const dexSpan = document.createElement("span");
      dexSpan.className = "autocomplete-dex";
      dexSpan.textContent = `#${String(item.dexId).padStart(3, "0")}`;

      li.append(img, nameSpan, dexSpan);
      li.addEventListener("mousedown", (e) => {
        e.preventDefault();
        selectAutocompleteItem(teamIndex, item);
      });
      ui.autocomplete.appendChild(li);
    });

    ui.autocomplete.classList.remove("hidden");
  }

  function selectAutocompleteItem(teamIndex, item) {
    const added = addPokemonToTeam(state, teamIndex, item.name, item.dexId);
    if (added) {
      els.teams[teamIndex].addInput.value = "";
      closeAutocomplete(teamIndex);
      saveState();
      render();
      els.teams[teamIndex].addInput.focus();
    }
  }

  // ---------- RENDERERS ----------

  function renderSavedTeamsControls(teamIndex) {
    const team = state.teams[teamIndex];
    const ui = els.teams[teamIndex];
    const isRolling = state.turnPhase === "rolling";
    const flashLabel = savedFlashLabels[teamIndex];

    ui.saveTeamBtn.disabled = team.pokemon.length === 0 || isRolling;
    ui.saveTeamBtn.classList.toggle("saved-flash", Boolean(flashLabel));
    ui.saveTeamBtn.textContent = flashLabel || "💾 Save Team";
    ui.saveTeamBtn.title =
      team.pokemon.length === 0
        ? "Add at least one Pokémon to save"
        : `Save ${team.name}'s team (${team.pokemon.length} Pokémon)`;

    const count = savedTeams.length;
    const isOpen = openSavedMenuTeamIndex === teamIndex;
    ui.loadTeamBtn.disabled = isRolling;
    ui.loadTeamBtn.textContent =
      count > 0 ? `📂 Trainers (${count})` : "📂 Trainers";
    ui.loadTeamBtn.setAttribute("aria-expanded", String(isOpen));
    ui.savedTeamsMenu.classList.toggle("hidden", !isOpen);

    if (!isOpen) {
      ui.savedTeamsMenu.innerHTML = "";
      return;
    }

    ui.savedTeamsMenu.innerHTML = "";
    if (savedTeams.length === 0) {
      const empty = document.createElement("div");
      empty.className = "saved-teams-empty";
      empty.textContent =
        "No saved trainers yet. Type a trainer name, add Pokémon, and tap 💾 Save Team!";
      ui.savedTeamsMenu.appendChild(empty);
      return;
    }

    savedTeams.forEach((entry) => {
      const row = document.createElement("div");
      row.className = "saved-team-row";

      const loadBtn = document.createElement("button");
      loadBtn.type = "button";
      loadBtn.className = "saved-team-load-btn";
      loadBtn.setAttribute("role", "menuitem");

      const meta = document.createElement("div");
      meta.className = "saved-team-meta";

      const trainerSpan = document.createElement("span");
      trainerSpan.className = "saved-team-trainer";
      trainerSpan.textContent = entry.trainer;

      const countSpan = document.createElement("span");
      countSpan.className = "saved-team-count";
      countSpan.textContent = `${entry.pokemon.length} Pokémon`;

      meta.append(trainerSpan, countSpan);

      const thumbs = document.createElement("div");
      thumbs.className = "saved-team-thumbs";
      entry.pokemon.slice(0, 6).forEach((p) => {
        if (p.dexId) {
          const img = document.createElement("img");
          img.className = "saved-mini-thumb";
          img.src = getSpriteThumbUrl(p.dexId);
          img.alt = p.name;
          img.title = p.name;
          img.loading = "lazy";
          thumbs.appendChild(img);
        } else {
          const fb = document.createElement("span");
          fb.className = "saved-mini-fallback";
          fb.textContent = (p.name[0] || "?").toUpperCase();
          fb.title = p.name;
          thumbs.appendChild(fb);
        }
      });
      if (entry.pokemon.length > 6) {
        const more = document.createElement("span");
        more.className = "saved-team-count";
        more.textContent = `+${entry.pokemon.length - 6}`;
        thumbs.appendChild(more);
      }

      loadBtn.append(meta, thumbs);
      loadBtn.addEventListener("click", () =>
        handleLoadSavedTeam(teamIndex, entry)
      );

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "saved-team-delete";
      delBtn.textContent = "×";
      delBtn.title = `Delete saved team for ${entry.trainer}`;
      delBtn.setAttribute("aria-label", `Delete saved team for ${entry.trainer}`);
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        handleDeleteSavedTeam(entry.id);
      });

      row.append(loadBtn, delBtn);
      ui.savedTeamsMenu.appendChild(row);
    });
  }

  function renderTeamPanel(teamIndex) {
    const team = state.teams[teamIndex];
    const ui = els.teams[teamIndex];
    const isSetup = state.turnPhase === "setup";
    const needingSwitch =
      state.turnPhase === "needs_switch" ? getTeamsNeedingSwitch(state) : [];
    const needsSwitchHere = needingSwitch.includes(teamIndex);
    const bothReady =
      hasLivingActive(state.teams[0]) && hasLivingActive(state.teams[1]);
    const inActiveBattle = !isSetup && bothReady;
    const isCurrentTurn =
      !isSetup &&
      state.turnPhase !== "game_over" &&
      bothReady &&
      state.currentTeamIndex === teamIndex;
    const canReorderTeam =
      state.turnPhase !== "rolling" &&
      state.turnPhase !== "game_over" &&
      state.turnPhase !== "needs_switch" &&
      (!inActiveBattle ||
        (canTakeTurnAction(state) && teamIndex === state.currentTeamIndex));

    ui.panel.classList.toggle("is-current-turn", isCurrentTurn);
    ui.panel.classList.toggle("needs-switch", needsSwitchHere);
    ui.switchBanner.classList.toggle("hidden", !needsSwitchHere);
    ui.randomBtn.disabled = state.turnPhase === "rolling";

    if (document.activeElement !== ui.nameInput) {
      ui.nameInput.value = team.name;
    }

    renderSavedTeamsControls(teamIndex);

    // Score pills
    const totalAttacks = team.stats.hits + team.stats.misses;
    const hitRate =
      totalAttacks > 0 ? Math.round((team.stats.hits / totalAttacks) * 100) : null;
    const aliveList = getLivingPokemon(team);
    const aliveCount = aliveList.length;

    ui.stats.innerHTML = "";
    const pills = [
      { label: `Alive: ${aliveCount}/${team.pokemon.length}`, cls: "" },
      {
        label:
          hitRate !== null
            ? `Hits: ${team.stats.hits} (${hitRate}%)`
            : `Hits: ${team.stats.hits}`,
        cls: "hits",
      },
      { label: `Misses: ${team.stats.misses}`, cls: "" },
      { label: `KOs: ${team.stats.kos}`, cls: "kos" },
    ];
    pills.forEach(({ label, cls }) => {
      const span = document.createElement("span");
      span.className = `stat-pill ${cls}`.trim();
      span.textContent = label;
      ui.stats.appendChild(span);
    });

    // Roster list
    ui.roster.innerHTML = "";
    if (team.pokemon.length === 0) {
      const empty = document.createElement("li");
      empty.className = "empty-roster";
      empty.textContent = "No Pokémon yet — search above, type a name, or tap 🎲!";
      ui.roster.appendChild(empty);
      return;
    }

    team.pokemon.forEach((poke, idx) => {
      const isActive = team.activeId === poke.id;
      const isKO = poke.hp <= 0;
      const canSelect =
        !isKO &&
        !isActive &&
        (needsSwitchHere || canReorderTeam);

      const li = document.createElement("li");
      li.className = "poke-card";
      if (isActive && !isKO) li.classList.add("is-active");
      if (isKO) li.classList.add("is-ko");
      if (canSelect) li.classList.add("selectable");
      if (needsSwitchHere && !isKO) li.classList.add("pick-next");

      if (canSelect) {
        li.tabIndex = 0;
        li.setAttribute("role", "button");
        li.setAttribute(
          "aria-label",
          needsSwitchHere
            ? `Send out ${poke.name}`
            : `Switch ${poke.name} to Active (${inActiveBattle ? "uses your turn" : "setup"})`
        );
        li.addEventListener("click", () => handleSelectPokemon(teamIndex, poke.id));
        li.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleSelectPokemon(teamIndex, poke.id);
          }
        });
      }

      const top = document.createElement("div");
      top.className = "poke-card-top";

      const identity = document.createElement("div");
      identity.className = "poke-identity";

      if (!isKO) {
        const rank = document.createElement("span");
        rank.className = "order-rank";
        rank.textContent = `#${idx + 1}`;
        identity.appendChild(rank);
      }

      identity.appendChild(createThumbnailElement(poke, "roster"));

      const nameEl = document.createElement("span");
      nameEl.className = "poke-name";
      nameEl.textContent = poke.name;
      identity.appendChild(nameEl);

      const badges = document.createElement("div");
      badges.className = "poke-badges";

      if (isKO) {
        const koBadge = document.createElement("span");
        koBadge.className = "badge badge-ko";
        koBadge.textContent = "KO";
        badges.appendChild(koBadge);
      } else if (isActive) {
        const activeBadge = document.createElement("span");
        activeBadge.className = `badge badge-active-${teamIndex + 1}`;
        activeBadge.textContent = isSetup ? "Lead" : "Active";
        badges.appendChild(activeBadge);
      } else if (needsSwitchHere) {
        const pickBadge = document.createElement("span");
        pickBadge.className = "badge badge-pick";
        pickBadge.textContent = "Send Out";
        badges.appendChild(pickBadge);
      }

      if (!isKO && aliveCount > 1) {
        const orderGroup = document.createElement("div");
        orderGroup.className = "order-btn-group";

        const canMoveUp =
          canReorderTeam && idx > 0 && team.pokemon[idx - 1].hp > 0;
        const canMoveDown =
          canReorderTeam &&
          idx < team.pokemon.length - 1 &&
          team.pokemon[idx + 1].hp > 0;

        const upBtn = document.createElement("button");
        upBtn.type = "button";
        upBtn.className = "order-btn";
        upBtn.textContent = "▲";
        upBtn.disabled = !canMoveUp;
        upBtn.title = canMoveUp
          ? inActiveBattle
            ? `Move ${poke.name} up (uses your turn)`
            : `Move ${poke.name} up`
          : inActiveBattle && teamIndex !== state.currentTeamIndex
          ? "Wait for your turn to reorder"
          : "Already at the top";
        upBtn.setAttribute("aria-label", `Move ${poke.name} up`);
        upBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          handleMoveOrder(teamIndex, poke.id, -1);
        });

        const downBtn = document.createElement("button");
        downBtn.type = "button";
        downBtn.className = "order-btn";
        downBtn.textContent = "▼";
        downBtn.disabled = !canMoveDown;
        downBtn.title = canMoveDown
          ? inActiveBattle
            ? `Move ${poke.name} down (uses your turn)`
            : `Move ${poke.name} down`
          : inActiveBattle && teamIndex !== state.currentTeamIndex
          ? "Wait for your turn to reorder"
          : "Already at the bottom";
        downBtn.setAttribute("aria-label", `Move ${poke.name} down`);
        downBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          handleMoveOrder(teamIndex, poke.id, 1);
        });

        orderGroup.append(upBtn, downBtn);
        badges.appendChild(orderGroup);
      }

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "remove-btn";
      removeBtn.textContent = "×";
      removeBtn.title = `Remove ${poke.name}`;
      removeBtn.setAttribute("aria-label", `Remove ${poke.name}`);
      removeBtn.disabled = state.turnPhase === "rolling";
      removeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        handleRemovePokemon(teamIndex, poke.id);
      });
      badges.appendChild(removeBtn);

      top.append(identity, badges);

      const hpBar = document.createElement("div");
      hpBar.className = "hp-meter compact";
      hpBar.setAttribute("aria-label", `${poke.hp} of ${poke.maxHp} HP`);
      renderHpPips(hpBar, poke.hp, poke.maxHp);

      const condBadges = renderConditionBadges(poke.conditions);
      let condRow = null;
      if (condBadges.length > 0 && !isKO) {
        condRow = document.createElement("div");
        condRow.className = "roster-conditions";
        condBadges.forEach(({ cls, text }) => {
          const tag = document.createElement("span");
          tag.className = `cond-tag ${cls}`;
          tag.textContent = text;
          condRow.appendChild(tag);
        });
      }

      const bottom = document.createElement("div");
      bottom.className = "poke-card-bottom";

      const hpText = document.createElement("span");
      hpText.className = "poke-mini-stats";
      hpText.textContent = `${poke.hp}/${poke.maxHp} HP`;

      const miniStats = document.createElement("span");
      miniStats.className = "poke-mini-stats";
      if (isKO) {
        miniStats.textContent = `Knocked out • ${poke.hitsLanded} hits`;
      } else if (canSelect && needsSwitchHere) {
        miniStats.textContent = "Tap to battle!";
      } else if (canSelect && inActiveBattle) {
        miniStats.textContent = "Tap to swap (uses turn)";
      } else if (canSelect) {
        miniStats.textContent = "Tap to set #1";
      } else {
        miniStats.textContent = `${poke.hitsLanded} hits • ${poke.misses} misses`;
      }

      bottom.append(hpText, miniStats);
      li.append(top, hpBar);
      if (condRow) li.append(condRow);
      li.append(bottom);
      ui.roster.appendChild(li);
    });
  }

  function renderConditionActions(teamIndex, active) {
    const ui = els.teams[teamIndex];
    ui.slotStatuses.innerHTML = "";
    ui.conditions.innerHTML = "";
    ui.conditions.classList.remove("single-col");

    if (!active) {
      ui.slotActionLabel.textContent = "";
      return;
    }

    // Always display active status badges (with remaining turns)
    const activeBadges = renderConditionBadges(active.conditions);
    if (activeBadges.length > 0 && active.hp > 0) {
      activeBadges.forEach(({ cls, text }) => {
        const tag = document.createElement("span");
        tag.className = `cond-tag ${cls}`;
        tag.textContent = text;
        ui.slotStatuses.appendChild(tag);
      });
    }

    const bothReady =
      hasLivingActive(state.teams[0]) && hasLivingActive(state.teams[1]);
    if (
      state.turnPhase === "setup" ||
      !bothReady ||
      state.turnPhase === "game_over"
    ) {
      ui.slotActionLabel.textContent =
        state.turnPhase === "setup" ? "Ready for battle" : "";
      return;
    }

    const actionAllowed = canTakeTurnAction(state);
    const isAttackerSlot = teamIndex === state.currentTeamIndex;
    const c = normalizeConditions(active.conditions);

    if (isAttackerSlot) {
      ui.slotActionLabel.textContent = "Self Action (uses turn)";
      ui.conditions.classList.add("single-col");

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cond-btn evasion ${c.evasionTurns > 0 ? "active" : ""}`.trim();
      btn.textContent =
        c.evasionTurns > 0
          ? `💨 Evasion Active (${c.evasionTurns}t left)`
          : `💨 Use Evasion (${CONDITION_DURATIONS.evasion}t)`;
      btn.title =
        c.evasionTurns > 0
          ? "Evasion is already active"
          : `Uses your turn: reduce incoming hit rate to 25% for ${formatTurns(CONDITION_DURATIONS.evasion)}`;
      btn.disabled = !actionAllowed || c.evasionTurns > 0;
      btn.addEventListener("click", () =>
        handleApplyCondition(teamIndex, "evasion")
      );
      ui.conditions.appendChild(btn);
      return;
    }

    // Defender slot: offensive conditions the current player can apply as their 1 turn action
    ui.slotActionLabel.textContent = "Apply Condition (uses turn)";

    const defs = [
      {
        key: "frozen",
        cls: "frozen",
        turns: c.frozenTurns,
        label: `❄️ Freeze (${CONDITION_DURATIONS.frozen}t)`,
        activeLabel: `❄️ Frozen (${c.frozenTurns}t)`,
        title: `Uses your turn: freeze defender so you get Advantage (2 spins) for ${formatTurns(CONDITION_DURATIONS.frozen)}`,
      },
      {
        key: "paralyzed",
        cls: "paralyzed",
        turns: c.paralyzedTurns,
        label: `⚡ Paralyze (${CONDITION_DURATIONS.paralyzed}t)`,
        activeLabel: `⚡ Paralyzed (${c.paralyzedTurns}t)`,
        title: `Uses your turn: defender skips its next turn (${formatTurns(CONDITION_DURATIONS.paralyzed)})`,
      },
      {
        key: "slow",
        cls: "slow",
        turns: c.slowTurns,
        label: `🐌 Slow (${CONDITION_DURATIONS.slow}t)`,
        activeLabel: `🐌 Slow (${c.slowTurns}t)`,
        title: `Uses your turn: defender skips its next turn (${formatTurns(CONDITION_DURATIONS.slow)})`,
      },
      {
        key: "burn",
        cls: "burn",
        turns: c.burnTurns,
        label: `🔥 Burn (${CONDITION_DURATIONS.burn}t)`,
        activeLabel: `🔥 Burn (${c.burnTurns}t)`,
        title: "Uses your turn: defender takes 1 extra damage on its next turn, then Burn wears off",
      },
      {
        key: "poison",
        cls: "poison",
        turns: c.poisonTurns,
        label: `☠️ Poison (${CONDITION_DURATIONS.poison}t)`,
        activeLabel: `☠️ Poison (${c.poisonTurns}t)`,
        title: "Uses your turn: defender takes 1 extra damage on its next turn, then Poison wears off",
      },
    ];

    defs.forEach((def) => {
      const isAlreadyOn = def.turns > 0;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cond-btn ${def.cls} ${isAlreadyOn ? "active" : ""}`.trim();
      btn.textContent = isAlreadyOn ? def.activeLabel : def.label;
      btn.title = isAlreadyOn ? "Already active on this Pokémon" : def.title;
      btn.disabled = !actionAllowed || isAlreadyOn;
      btn.addEventListener("click", () =>
        handleApplyCondition(teamIndex, def.key)
      );
      ui.conditions.appendChild(btn);
    });
  }

  function renderMatchupSlot(teamIndex) {
    const team = state.teams[teamIndex];
    const ui = els.teams[teamIndex];
    const active = getActivePokemon(team);
    const isSetup = state.turnPhase === "setup";
    const bothReady =
      hasLivingActive(state.teams[0]) && hasLivingActive(state.teams[1]);
    const isAttacker =
      !isSetup &&
      state.turnPhase !== "game_over" &&
      bothReady &&
      state.currentTeamIndex === teamIndex;

    ui.activeSlot.classList.toggle("is-attacker", isAttacker);
    ui.activeSlot.classList.toggle("is-ko-slot", Boolean(active && active.hp <= 0));
    ui.activeSlot.classList.toggle("is-damaged", damagedTeamIndices.has(teamIndex));

    let roleText = team.name;
    if (state.turnPhase === "game_over") {
      roleText =
        state.winnerTeamIndex === teamIndex ? `🏆 ${team.name}` : team.name;
    } else if (isSetup) {
      roleText =
        bothReady && state.currentTeamIndex === teamIndex
          ? `⭐ ${team.name} (Starts First)`
          : team.name;
    } else if (bothReady) {
      roleText = isAttacker
        ? `⚔️ ${team.name} (Attacker)`
        : `🛡️ ${team.name} (Defender)`;
    }
    ui.slotRole.textContent = roleText;

    const avatarKey = active ? `${active.id}:${active.dexId || ""}` : "empty";
    if (ui.slotAvatar.dataset.avatarKey !== avatarKey) {
      ui.slotAvatar.dataset.avatarKey = avatarKey;
      ui.slotAvatar.innerHTML = "";
      ui.slotAvatar.appendChild(createThumbnailElement(active, "slot"));
    }

    if (!active) {
      ui.slotName.textContent = "No Pokémon";
      renderHpPips(ui.slotHp, 0, MAX_HP);
      ui.slotMeta.textContent = "Add a Pokémon to this team";
      renderConditionActions(teamIndex, null);
      return;
    }

    ui.slotName.textContent = active.name;
    renderHpPips(ui.slotHp, active.hp, active.maxHp);
    ui.slotHp.setAttribute(
      "aria-label",
      `${active.name}: ${active.hp} of ${active.maxHp} HP`
    );

    if (active.hp <= 0) {
      ui.slotMeta.textContent = "💀 Knocked Out! (0 / 10 HP)";
    } else {
      ui.slotMeta.textContent = `${active.hp} / ${active.maxHp} HP`;
    }

    renderConditionActions(teamIndex, active);
  }

  function renderBattleStage() {
    const team0 = state.teams[0];
    const team1 = state.teams[1];
    const active0 = getActivePokemon(team0);
    const active1 = getActivePokemon(team1);
    const isSetup = state.turnPhase === "setup";
    const bothHaveActive = hasLivingActive(team0) && hasLivingActive(team1);
    const attackerTeam = state.teams[state.currentTeamIndex];
    const defenderTeam = state.teams[1 - state.currentTeamIndex];
    const attacker = getActivePokemon(attackerTeam);
    const defender = getActivePokemon(defenderTeam);
    const needingSwitch =
      state.turnPhase === "needs_switch" ? getTeamsNeedingSwitch(state) : [];

    // Turn header
    if (isSetup) {
      els.turnPill.textContent = "Team Setup";
    } else if (state.turnPhase === "game_over") {
      els.turnPill.textContent = `Finished • ${state.turnNumber} ${
        state.turnNumber === 1 ? "Turn" : "Turns"
      }`;
    } else {
      els.turnPill.textContent = `Turn ${state.turnNumber}`;
    }

    els.turnOwner.classList.remove("team-1-text", "team-2-text");
    if (state.turnPhase === "game_over") {
      if (state.winnerTeamIndex === "draw") {
        els.turnOwner.textContent = "Double Knockout — Draw!";
      } else {
        const winner = state.teams[state.winnerTeamIndex];
        els.turnOwner.textContent = `${winner.name} Wins!`;
        els.turnOwner.classList.add(
          state.winnerTeamIndex === 0 ? "team-1-text" : "team-2-text"
        );
      }
    } else if (!bothHaveActive && state.turnPhase !== "needs_switch") {
      els.turnOwner.textContent = "Add a Pokémon to both teams";
    } else if (isSetup) {
      els.turnOwner.textContent = `${attackerTeam.name} goes first`;
      els.turnOwner.classList.add(
        state.currentTeamIndex === 0 ? "team-1-text" : "team-2-text"
      );
    } else {
      els.turnOwner.textContent = `${attackerTeam.name}'s Turn`;
      els.turnOwner.classList.add(
        state.currentTeamIndex === 0 ? "team-1-text" : "team-2-text"
      );
    }

    // Swap starting team button during setup once both teams have Pokémon
    const canSwapStarter = isSetup && bothHaveActive;
    els.swapStarterBtn.classList.toggle("hidden", !canSwapStarter);

    // Matchup slots
    renderMatchupSlot(0);
    renderMatchupSlot(1);

    // Live conditions for current turn
    const attackerMustSkip =
      bothHaveActive && state.turnPhase === "ready" && mustSkipTurn(attacker);
    const attackerParalyzedTurns =
      attacker && attacker.conditions ? attacker.conditions.paralyzedTurns : 0;
    const attackerSlowTurns =
      attacker && attacker.conditions ? attacker.conditions.slowTurns : 0;
    const attackerBurnTurns =
      attacker && attacker.conditions ? attacker.conditions.burnTurns : 0;
    const attackerPoisonTurns =
      attacker && attacker.conditions ? attacker.conditions.poisonTurns : 0;
    const defenderEvasionTurns =
      defender && defender.conditions ? defender.conditions.evasionTurns : 0;
    const defenderFrozenTurns =
      defender && defender.conditions ? defender.conditions.frozenTurns : 0;

    const liveHitChance = getAttackHitChance(defender);
    const wheelHitChance =
      frozenWheelHitChance !== null
        ? frozenWheelHitChance
        : state.lastResult
        ? state.lastResult.hitChance
        : liveHitChance;
    updateSpinnerWedges(wheelHitChance);

    const displayHitChance =
      state.turnPhase === "ready" ? liveHitChance : wheelHitChance;
    const displayAdv =
      state.turnPhase === "ready"
        ? !attackerMustSkip && defenderFrozenTurns > 0
        : Boolean(state.lastResult && state.lastResult.hadAdvantage);

    els.oddsRatePill.classList.toggle("hidden", attackerMustSkip);
    if (displayHitChance === 25) {
      els.oddsRatePill.textContent =
        state.turnPhase === "ready" && defenderEvasionTurns > 0
          ? `💨 Hit Rate: 25% (Evasion • ${formatTurns(defenderEvasionTurns)} left)`
          : "💨 Hit Rate: 25% (Evasion)";
    } else {
      els.oddsRatePill.textContent = "Hit Rate: 50%";
    }
    els.oddsRatePill.classList.toggle("evasion-active", displayHitChance === 25);

    const skipParts = [];
    if (attackerParalyzedTurns > 0) {
      skipParts.push(`⚡ Paralyzed (${formatTurns(attackerParalyzedTurns)})`);
    }
    if (attackerSlowTurns > 0) {
      skipParts.push(`🐌 Slow (${formatTurns(attackerSlowTurns)})`);
    }
    const skipLabelText = skipParts.join(" + ");

    els.oddsSkipPill.classList.toggle("hidden", !attackerMustSkip);
    if (attackerMustSkip) {
      els.oddsSkipPill.textContent = `${skipLabelText} — Turn Skipped`;
    }

    els.oddsAdvPill.classList.toggle("hidden", !displayAdv);
    if (displayAdv) {
      els.oddsAdvPill.textContent =
        state.turnPhase === "ready" && defenderFrozenTurns > 0
          ? `❄️ Advantage: 2 Spins (Frozen • ${formatTurns(defenderFrozenTurns)} left)`
          : "❄️ Advantage: 2 Spins (Frozen)";
    }

    const showBurnPill =
      state.turnPhase === "ready" && bothHaveActive && attackerBurnTurns > 0;
    els.oddsBurnPill.classList.toggle("hidden", !showBurnPill);
    if (showBurnPill) {
      els.oddsBurnPill.textContent = `🔥 Burn (${formatTurns(attackerBurnTurns)} left): -1 HP this turn`;
    }

    const showPoisonPill =
      state.turnPhase === "ready" && bothHaveActive && attackerPoisonTurns > 0;
    els.oddsPoisonPill.classList.toggle("hidden", !showPoisonPill);
    if (showPoisonPill) {
      els.oddsPoisonPill.textContent = `☠️ Poison (${formatTurns(attackerPoisonTurns)} left): -1 HP this turn`;
    }

    // Victory banner / Start Battle bar / Turn controls
    const isGameOver = state.turnPhase === "game_over";
    els.victoryBanner.classList.toggle("hidden", !isGameOver);
    els.startBattleBar.classList.toggle("hidden", !isSetup);
    els.controlsBar.classList.toggle("hidden", isSetup || isGameOver);
    els.startBattleBtn.disabled = !bothHaveActive;

    if (isGameOver) {
      const totalHits = team0.stats.hits + team1.stats.hits;
      const totalMisses = team0.stats.misses + team1.stats.misses;
      if (state.winnerTeamIndex === "draw") {
        els.victoryTrophy.textContent = "🤝";
        els.victoryTitle.textContent = "It's a Draw!";
      } else {
        const winner = state.teams[state.winnerTeamIndex];
        els.victoryTrophy.textContent = "🏆";
        els.victoryTitle.textContent = `${winner.name} Wins the Battle!`;
      }
      els.victorySummary.textContent = `Finished in ${state.turnNumber} turns • ${totalHits} total hits & ${totalMisses} misses.`;
    }

    // Result badge & detail
    els.resultBadge.className = "result-badge";
    if (state.turnPhase === "rolling") {
      els.resultBadge.classList.add("rolling");
      if (spinStatusOverride) {
        els.resultBadge.textContent = spinStatusOverride.badge;
        els.resultDetail.textContent = spinStatusOverride.detail;
      } else {
        els.resultBadge.textContent = `🎯 Spinning (${wheelHitChance}% Hit)...`;
        els.resultDetail.textContent = `${attacker ? attacker.name : ""} attacks ${
          defender ? defender.name : ""
        }!`;
      }
    } else if (state.turnPhase === "needs_switch" && state.lastResult) {
      const r = state.lastResult;
      els.resultBadge.classList.add("ko");
      if (r.defenderKnockedOut && r.attackerKnockedOut) {
        els.resultBadge.textContent = "💥 DOUBLE KNOCKOUT!";
      } else if (r.defenderKnockedOut) {
        els.resultBadge.textContent = "💥 HIT! KNOCKED OUT!";
      } else if (r.poisonDamageApplied && !r.burnDamageApplied) {
        els.resultBadge.textContent = "☠️ POISON KNOCKOUT!";
      } else {
        els.resultBadge.textContent = "🔥 STATUS KNOCKOUT!";
      }
      const names = needingSwitch.map((i) => state.teams[i].name).join(" & ");
      els.resultDetail.textContent = `${names}: pick your next Pokémon to continue!`;
    } else if (state.turnPhase === "game_over" && state.lastResult) {
      els.resultBadge.classList.add("ko");
      els.resultBadge.textContent =
        state.winnerTeamIndex === "draw" ? "💥 DOUBLE KO!" : "💥 FINAL KNOCKOUT!";
      els.resultDetail.textContent =
        state.winnerTeamIndex === "draw"
          ? "Both final Pokémon were knocked out on the same turn!"
          : `${state.teams[state.winnerTeamIndex].name} takes the win!`;
    } else if (state.turnPhase === "resolved" && state.lastResult) {
      const r = state.lastResult;
      const extras = [];
      if (r.burnDamageApplied) {
        extras.push(
          `🔥 ${r.attackerName} took 1 Burn damage${r.burnRemoved ? " (removed)" : ""}`
        );
      }
      if (r.poisonDamageApplied) {
        extras.push(
          `☠️ ${r.attackerName} took 1 Poison damage${r.poisonRemoved ? " (removed)" : ""}`
        );
      }
      if (r.burnDamageApplied || r.poisonDamageApplied) {
        extras.push(`${r.attackerName}: ${r.attackerHpLeft}/${MAX_HP} HP`);
      }
      if (r.evasionExpired) {
        extras.push(`💨 ${r.defenderName}'s Evasion wore off`);
      }
      if (r.frozenExpired) {
        extras.push(`❄️ ${r.defenderName} thawed out`);
      }
      const extraText = extras.length ? ` • ${extras.join(" • ")}` : "";

      if (r.outcome === "condition" || r.outcome === "reorder") {
        els.resultBadge.classList.add("action");
        els.resultBadge.textContent = r.actionTitle || "ACTION USED";
        els.resultDetail.textContent = `${r.actionDetail}${extraText} Click "Next Turn →".`;
      } else if (r.outcome === "skipped") {
        const why = (r.skipReasons || ["Paralyzed"]).join(" & ");
        els.resultBadge.classList.add("skipped");
        els.resultBadge.textContent = `⏭️ TURN SKIPPED (${why.toUpperCase()})`;
        els.resultDetail.textContent = `${r.attackerName} couldn't attack (${why} wore off)!${extraText} Click "Next Turn →".`;
      } else if (r.outcome === "hit") {
        els.resultBadge.classList.add("hit");
        els.resultBadge.textContent = r.hitOnSecondRoll
          ? "❄️ ADVANTAGE HIT! (-1 HP)"
          : "💥 HIT! (-1 HP)";
        if (r.defenderKnockedOut || r.attackerKnockedOut) {
          els.resultDetail.textContent = `Replacement Pokémon ready! Click "Next Turn →" to continue.${extraText}`;
        } else {
          els.resultDetail.textContent = `${r.attackerName} hit ${r.defenderName}! (${r.defenderHpLeft}/${MAX_HP} HP left)${extraText}`;
        }
      } else {
        els.resultBadge.classList.add("miss");
        els.resultBadge.textContent =
          r.rolls.length === 2 ? "💨 MISSED BOTH SPINS!" : "💨 MISS!";
        els.resultDetail.textContent = `${r.attackerName}'s attack missed ${r.defenderName}!${extraText}`;
      }
    } else if (!bothHaveActive) {
      els.resultBadge.classList.add("neutral");
      els.resultBadge.textContent = "Team Setup";
      if (!active0 && !active1) {
        els.resultDetail.textContent =
          "Add at least one Pokémon to each team, then click Start Battle!";
      } else if (!hasLivingActive(team0)) {
        els.resultDetail.textContent = `Add a Pokémon to ${team0.name} to get ready!`;
      } else {
        els.resultDetail.textContent = `Add a Pokémon to ${team1.name} to get ready!`;
      }
    } else if (isSetup) {
      els.resultBadge.classList.add("action");
      els.resultBadge.textContent = "Teams Ready!";
      els.resultDetail.textContent =
        "Set your team order freely, then click \"⚔️ Start Battle!\" when ready.";
    } else if (attackerMustSkip) {
      els.resultBadge.classList.add("skipped");
      els.resultBadge.textContent = skipLabelText;
      els.resultDetail.textContent = `${attacker.name} must skip this turn! Click "Skip Turn" to continue.`;
    } else {
      els.resultBadge.classList.add("neutral");
      els.resultBadge.textContent = "Choose 1 Action";
      els.resultDetail.textContent = `${attackerTeam.name}: Spin to attack (${liveHitChance}%${
        displayAdv ? " × 2 Advantage" : ""
      }), apply a Condition, or reorder/swap your team!`;
    }

    // Buttons state
    const canAct = state.turnPhase === "ready" && bothHaveActive;
    const canNextTurn = state.turnPhase === "resolved" && bothHaveActive;

    els.rollBtn.disabled = !canAct;
    els.rollBtn.classList.toggle("is-skip", attackerMustSkip);
    if (attackerMustSkip) {
      const skipShort =
        attackerParalyzedTurns > 0 && attackerSlowTurns > 0
          ? "Paralyzed & Slow"
          : attackerSlowTurns > 0
          ? "Slow"
          : "Paralyzed";
      els.rollBtn.textContent = `⏭️ Skip Turn (${skipShort})`;
    } else if (bothHaveActive && displayAdv && state.turnPhase === "ready") {
      els.rollBtn.textContent = `❄️ Spin with Advantage (${liveHitChance}%)`;
    } else {
      els.rollBtn.textContent = `🎯 Spin Hit or Miss (${displayHitChance}%)`;
    }

    els.nextTurnBtn.disabled = !canNextTurn;
    els.nextTurnBtn.classList.toggle("pulse-ready", canNextTurn);

    if (state.turnPhase === "needs_switch") {
      const names = needingSwitch.map((i) => state.teams[i].name).join(" & ");
      els.nextTurnBtn.textContent = `Pick Next Pokémon (${names})`;
    } else {
      els.nextTurnBtn.textContent = "Next Turn →";
    }

    const hasAnyPokemon = team0.pokemon.length > 0 || team1.pokemon.length > 0;
    els.rematchBtn.disabled = !hasAnyPokemon || state.turnPhase === "rolling";
    els.resetBtn.disabled = state.turnPhase === "rolling";
  }

  function renderBattleLog() {
    const totalHits = state.teams[0].stats.hits + state.teams[1].stats.hits;
    const totalMisses =
      state.teams[0].stats.misses + state.teams[1].stats.misses;
    const totalAttacks = totalHits + totalMisses;

    els.logSummary.textContent = `${totalAttacks} ${
      totalAttacks === 1 ? "attack" : "attacks"
    } • ${totalHits} hits • ${totalMisses} misses`;

    els.battleLog.innerHTML = "";
    if (state.log.length === 0) {
      const li = document.createElement("li");
      li.className = "log-empty";
      li.textContent =
        "No turns played yet. Pick your first action: Attack, Condition, or Reorder!";
      els.battleLog.appendChild(li);
      return;
    }

    state.log.forEach((entry) => {
      const li = document.createElement("li");
      li.className = `log-item type-${entry.type}`;

      const turnBadge = document.createElement("span");
      turnBadge.className = "log-turn";
      turnBadge.textContent = `T${entry.turn}`;

      const textSpan = document.createElement("span");
      textSpan.textContent = entry.text;

      li.append(turnBadge, textSpan);
      els.battleLog.appendChild(li);
    });
  }

  function render() {
    renderTeamPanel(0);
    renderTeamPanel(1);
    renderBattleStage();
    renderBattleLog();
  }

  // ---------- EVENT HANDLERS ----------

  function handleAddPokemon(teamIndex, event) {
    event.preventDefault();
    const ac = autocompleteState[teamIndex];
    if (ac.open && ac.highlighted >= 0 && ac.items[ac.highlighted]) {
      selectAutocompleteItem(teamIndex, ac.items[ac.highlighted]);
      return;
    }

    const input = els.teams[teamIndex].addInput;
    const raw = input.value.trim();
    if (!raw) return;

    const match = findExactCatalogMatch(pokemonCatalog, raw);
    const nameToUse = match ? match.name : raw;
    const dexIdToUse = match ? match.dexId : null;

    const added = addPokemonToTeam(state, teamIndex, nameToUse, dexIdToUse);
    if (added) {
      input.value = "";
      closeAutocomplete(teamIndex);
      input.focus();
      saveState();
      render();
    }
  }

  function handleAddRandomPokemon(teamIndex) {
    if (state.turnPhase === "rolling" || pokemonCatalog.length === 0) return;
    const existingIds = new Set(
      state.teams[teamIndex].pokemon.map((p) => p.dexId).filter(Boolean)
    );
    const pool = pokemonCatalog.filter((entry) => !existingIds.has(entry.dexId));
    const list = pool.length > 0 ? pool : pokemonCatalog;
    const pick = list[Math.floor(Math.random() * list.length)];
    if (addPokemonToTeam(state, teamIndex, pick.name, pick.dexId)) {
      closeAutocomplete(teamIndex);
      saveState();
      render();
    }
  }

  function handleRemovePokemon(teamIndex, pokeId) {
    if (removePokemonFromTeam(state, teamIndex, pokeId)) {
      saveState();
      render();
    }
  }

  function triggerDamageShake(result) {
    damagedTeamIndices = new Set();
    if (result) {
      if (result.outcome === "hit") {
        damagedTeamIndices.add(result.defenderTeamIndex);
      }
      if (result.burnDamageApplied || result.poisonDamageApplied) {
        damagedTeamIndices.add(result.attackerTeamIndex);
      }
    }
  }

  function clearDamageShakeSoon() {
    if (damagedTeamIndices.size > 0) {
      scheduleTimer(() => {
        damagedTeamIndices = new Set();
        els.teams[0].activeSlot.classList.remove("is-damaged");
        els.teams[1].activeSlot.classList.remove("is-damaged");
      }, 480);
    }
  }

  function openConfirmModal({ icon, title, message, okLabel, onConfirm }) {
    pendingConfirmAction = onConfirm;
    els.confirmIcon.textContent = icon || "🔄";
    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    els.confirmOkBtn.textContent = okLabel || "Yes, Use My Turn";
    els.confirmModal.classList.remove("hidden");
    els.confirmCancelBtn.focus();
  }

  function closeConfirmModal() {
    pendingConfirmAction = null;
    els.confirmModal.classList.add("hidden");
  }

  function handleStartBattle() {
    if (startBattle(state)) {
      closeConfirmModal();
      saveState();
      render();
    }
  }

  function executeMoveOrder(teamIndex, pokeId, direction) {
    if (movePokemonOrder(state, teamIndex, pokeId, direction)) {
      triggerDamageShake(state.lastResult);
      saveState();
      render();
      clearDamageShakeSoon();
    }
  }

  function handleMoveOrder(teamIndex, pokeId, direction) {
    if (state.turnPhase === "setup") {
      executeMoveOrder(teamIndex, pokeId, direction);
      return;
    }

    const bothReady =
      hasLivingActive(state.teams[0]) && hasLivingActive(state.teams[1]);
    if (!bothReady) {
      executeMoveOrder(teamIndex, pokeId, direction);
      return;
    }

    if (!canTakeTurnAction(state) || teamIndex !== state.currentTeamIndex) {
      return;
    }

    const team = state.teams[teamIndex];
    const idx = team.pokemon.findIndex((p) => p.id === pokeId);
    const targetIdx = idx + direction;
    if (
      idx === -1 ||
      targetIdx < 0 ||
      targetIdx >= team.pokemon.length ||
      team.pokemon[idx].hp <= 0 ||
      team.pokemon[targetIdx].hp <= 0
    ) {
      return;
    }

    const movedPoke = team.pokemon[idx];
    const otherPoke = team.pokemon[targetIdx];
    const switchesActive = idx === 0 || targetIdx === 0;
    const newActiveName = targetIdx === 0 ? movedPoke.name : otherPoke.name;

    openConfirmModal({
      icon: switchesActive ? "🔄" : "↕️",
      title: switchesActive ? "Switch Active Pokémon?" : "Reorder Team?",
      message: switchesActive
        ? `Switch ${newActiveName} in as #1 (Active)? This will use ${team.name}'s turn.`
        : `Move ${movedPoke.name} ${direction === -1 ? "up" : "down"} to #${
            targetIdx + 1
          }? This will use ${team.name}'s turn.`,
      onConfirm: () => executeMoveOrder(teamIndex, pokeId, direction),
    });
  }

  function executeSelectPokemon(teamIndex, pokeId) {
    if (selectActivePokemon(state, teamIndex, pokeId)) {
      triggerDamageShake(state.lastResult);
      saveState();
      render();
      clearDamageShakeSoon();
    }
  }

  function handleSelectPokemon(teamIndex, pokeId) {
    const team = state.teams[teamIndex];
    const target = team.pokemon.find((p) => p.id === pokeId);
    if (!target || target.hp <= 0 || team.activeId === pokeId) {
      return;
    }

    // Free during setup or KO replacement -> no turn-cost confirmation needed
    const bothReady =
      hasLivingActive(state.teams[0]) && hasLivingActive(state.teams[1]);
    if (
      state.turnPhase === "setup" ||
      state.turnPhase === "needs_switch" ||
      !bothReady
    ) {
      executeSelectPokemon(teamIndex, pokeId);
      return;
    }

    if (!canTakeTurnAction(state) || teamIndex !== state.currentTeamIndex) {
      return;
    }

    openConfirmModal({
      icon: "🔄",
      title: "Switch Active Pokémon?",
      message: `Switch ${target.name} in as #1 (Active)? This will use ${team.name}'s turn.`,
      onConfirm: () => executeSelectPokemon(teamIndex, pokeId),
    });
  }

  function handleApplyCondition(targetTeamIndex, conditionKey) {
    if (applyConditionAction(state, targetTeamIndex, conditionKey)) {
      triggerDamageShake(state.lastResult);
      saveState();
      render();
      clearDamageShakeSoon();
    }
  }

  function finishSpinSequence(rolls) {
    const result = resolveAttack(state, rolls);
    spinStatusOverride = null;
    triggerDamageShake(result);
    saveState();
    render();
    clearDamageShakeSoon();
  }

  function handleRollAttack() {
    if (state.turnPhase !== "ready") return;
    if (!hasLivingActive(state.teams[0]) || !hasLivingActive(state.teams[1])) {
      return;
    }

    const attackerTeam = state.teams[state.currentTeamIndex];
    const defenderTeam = state.teams[1 - state.currentTeamIndex];
    const attacker = getActivePokemon(attackerTeam);
    const defender = getActivePokemon(defenderTeam);

    if (mustSkipTurn(attacker)) {
      clearAllTimers();
      const result = resolveSkippedTurn(state);
      triggerDamageShake(result);
      saveState();
      render();
      clearDamageShakeSoon();
      return;
    }

    const hitChance = getAttackHitChance(defender);
    const hasAdv = hasAttackAdvantage(defender);

    const roll1 = rollHitWithChance(hitChance);
    const rolls = hasAdv && !roll1 ? [roll1, rollHitWithChance(hitChance)] : [roll1];

    clearAllTimers();
    state.turnPhase = "rolling";
    frozenWheelHitChance = hitChance;
    damagedTeamIndices = new Set();
    spinStatusOverride = {
      badge: hasAdv
        ? "❄️ Spinning Advantage (1 of 2)..."
        : `🎯 Spinning (${hitChance}% Hit)...`,
      detail: `${attacker.name} attacks ${defender.name}!`,
    };
    render();

    const spinMs = prefersReducedMotion() ? 140 : SPIN_DURATION_MS;
    const pauseMs = prefersReducedMotion() ? 160 : ADVANTAGE_PAUSE_MS;

    window.requestAnimationFrame(() => {
      spinWheelToOutcome(rolls[0], hitChance);
    });

    scheduleTimer(() => {
      if (rolls.length === 1) {
        finishSpinSequence(rolls);
        return;
      }

      spinStatusOverride = {
        badge: "❄️ Spin 1 Missed — Advantage Re-spin!",
        detail: `${defender.name} is Frozen! Spinning again (2 of 2)...`,
      };
      render();

      scheduleTimer(() => {
        spinStatusOverride = {
          badge: "❄️ Spinning Advantage (2 of 2)...",
          detail: `${attacker.name} gets a second chance to hit ${defender.name}!`,
        };
        render();

        window.requestAnimationFrame(() => {
          spinWheelToOutcome(rolls[1], hitChance);
        });

        scheduleTimer(() => {
          finishSpinSequence(rolls);
        }, spinMs);
      }, pauseMs);
    }, spinMs);
  }

  function handleNextTurn() {
    if (advanceToNextTurn(state)) {
      frozenWheelHitChance = null;
      spinStatusOverride = null;
      damagedTeamIndices = new Set();
      saveState();
      render();
    }
  }

  function handleRematch() {
    clearAllTimers();
    closeConfirmModal();
    rematchHealAll(state);
    frozenWheelHitChance = null;
    spinStatusOverride = null;
    damagedTeamIndices = new Set();
    saveState();
    render();
  }

  function handleResetGame() {
    const hasData =
      state.teams[0].pokemon.length > 0 || state.teams[1].pokemon.length > 0;
    if (hasData && !window.confirm("Clear both teams and start a brand new game?")) {
      return;
    }
    clearAllTimers();
    closeConfirmModal();
    state = createInitialState();
    frozenWheelHitChance = null;
    spinStatusOverride = null;
    damagedTeamIndices = new Set();
    saveState();
    render();
  }

  function handleSwapStarter() {
    if (state.turnPhase !== "setup") {
      return;
    }
    state.currentTeamIndex = 1 - state.currentTeamIndex;
    saveState();
    render();
  }

  function handleSaveTeam(teamIndex) {
    if (state.turnPhase === "rolling") return;
    const team = state.teams[teamIndex];
    const result = saveTrainerTeam(savedTeams, team.name, team.pokemon);
    if (!result) return;

    savedTeams = result.savedTeams;
    persistSavedTeams();

    if (savedFlashTimers[teamIndex]) {
      window.clearTimeout(savedFlashTimers[teamIndex]);
    }
    savedFlashLabels[teamIndex] = result.updated ? "✓ Updated!" : "✓ Saved!";
    render();

    savedFlashTimers[teamIndex] = window.setTimeout(() => {
      savedFlashTimers[teamIndex] = null;
      savedFlashLabels[teamIndex] = null;
      renderSavedTeamsControls(teamIndex);
    }, 1500);
  }

  function handleToggleSavedMenu(teamIndex) {
    if (state.turnPhase === "rolling") return;
    openSavedMenuTeamIndex =
      openSavedMenuTeamIndex === teamIndex ? null : teamIndex;
    renderSavedTeamsControls(0);
    renderSavedTeamsControls(1);
  }

  function executeLoadSavedTeam(teamIndex, savedEntry) {
    if (loadTrainerTeamIntoState(state, teamIndex, savedEntry)) {
      saveState();
      render();
    }
  }

  function handleLoadSavedTeam(teamIndex, savedEntry) {
    openSavedMenuTeamIndex = null;
    renderSavedTeamsControls(0);
    renderSavedTeamsControls(1);

    const team = state.teams[teamIndex];
    const needsConfirm =
      state.turnPhase !== "setup" &&
      state.turnPhase !== "game_over" &&
      team.pokemon.length > 0;

    if (!needsConfirm) {
      executeLoadSavedTeam(teamIndex, savedEntry);
      return;
    }

    openConfirmModal({
      icon: "📂",
      title: `Load ${savedEntry.trainer}'s Team?`,
      message: `Replace ${team.name}'s current Pokémon with ${savedEntry.trainer}'s saved team (${savedEntry.pokemon.length} Pokémon)?`,
      okLabel: "Yes, Load Team",
      onConfirm: () => executeLoadSavedTeam(teamIndex, savedEntry),
    });
  }

  function handleDeleteSavedTeam(trainerId) {
    savedTeams = deleteTrainerTeam(savedTeams, trainerId);
    persistSavedTeams();
    renderSavedTeamsControls(0);
    renderSavedTeamsControls(1);
  }

  // Bind listeners
  [0, 1].forEach((idx) => {
    const ui = els.teams[idx];
    ui.addForm.addEventListener("submit", (e) => handleAddPokemon(idx, e));
    ui.randomBtn.addEventListener("click", () => handleAddRandomPokemon(idx));
    ui.saveTeamBtn.addEventListener("click", () => handleSaveTeam(idx));
    ui.loadTeamBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      handleToggleSavedMenu(idx);
    });

    ui.addInput.addEventListener("input", () => {
      openAutocomplete(idx, ui.addInput.value);
    });
    ui.addInput.addEventListener("focus", () => {
      openAutocomplete(idx, ui.addInput.value);
    });
    ui.addInput.addEventListener("blur", () => {
      closeAutocomplete(idx);
    });
    ui.addInput.addEventListener("keydown", (e) => {
      const ac = autocompleteState[idx];
      if (!ac.open || ac.items.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        ac.highlighted = (ac.highlighted + 1) % ac.items.length;
        renderAutocomplete(idx);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        ac.highlighted =
          ac.highlighted <= 0 ? ac.items.length - 1 : ac.highlighted - 1;
        renderAutocomplete(idx);
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeAutocomplete(idx);
      }
    });

    ui.nameInput.addEventListener("input", (e) => {
      const value = e.target.value.trim();
      state.teams[idx].name = value || `Team ${idx + 1}`;
      saveState();
      renderBattleStage();
      renderSavedTeamsControls(idx);
    });
    ui.nameInput.addEventListener("blur", (e) => {
      e.target.value = state.teams[idx].name;
    });
  });

  els.startBattleBtn.addEventListener("click", handleStartBattle);
  els.rollBtn.addEventListener("click", handleRollAttack);
  els.nextTurnBtn.addEventListener("click", handleNextTurn);
  els.rematchBtn.addEventListener("click", handleRematch);
  els.victoryRematchBtn.addEventListener("click", handleRematch);
  els.resetBtn.addEventListener("click", handleResetGame);
  els.victoryNewBtn.addEventListener("click", handleResetGame);
  els.swapStarterBtn.addEventListener("click", handleSwapStarter);

  els.confirmCancelBtn.addEventListener("click", closeConfirmModal);
  els.confirmOkBtn.addEventListener("click", () => {
    const action = pendingConfirmAction;
    closeConfirmModal();
    if (typeof action === "function") {
      action();
    }
  });
  els.confirmModal.addEventListener("click", (e) => {
    if (e.target === els.confirmModal) {
      closeConfirmModal();
    }
  });
  document.addEventListener("click", (e) => {
    if (openSavedMenuTeamIndex === null) return;
    const ui = els.teams[openSavedMenuTeamIndex];
    if (
      !ui.savedTeamsMenu.contains(e.target) &&
      !ui.loadTeamBtn.contains(e.target)
    ) {
      openSavedMenuTeamIndex = null;
      renderSavedTeamsControls(0);
      renderSavedTeamsControls(1);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!els.confirmModal.classList.contains("hidden")) {
        closeConfirmModal();
      } else if (openSavedMenuTeamIndex !== null) {
        openSavedMenuTeamIndex = null;
        renderSavedTeamsControls(0);
        renderSavedTeamsControls(1);
      }
    }
  });

  // Initial render & background PokéAPI catalog fetch
  render();
  fetchFullPokemonCatalog();
})();
