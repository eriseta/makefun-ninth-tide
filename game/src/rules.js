// Lane scoring: the whole duel in one readable place.
// Power is the sum of card values, then combos and the suit triangle
// bend it. Every bonus is returned with a label so the table can show
// exactly why a lane was won.

import { LANES, SUITS, TUNING } from "./config.js";

export function majoritySuit(cards) {
  const counts = new Map();
  for (const card of cards) {
    counts.set(card.suit, (counts.get(card.suit) ?? 0) + 1);
  }
  let best = null;
  let bestCount = 0;
  for (const [suit, count] of counts) {
    if (count > bestCount) {
      best = suit;
      bestCount = count;
    }
  }
  return bestCount >= 2 || cards.length === 1 ? best : null;
}

export function hasPair(cards) {
  const seen = new Set();
  for (const card of cards) {
    if (seen.has(card.suit)) return true;
    seen.add(card.suit);
  }
  return false;
}

export function hasRun(cards) {
  const values = [...new Set(cards.map((card) => card.value))].sort((a, b) => a - b);
  let streak = 1;
  for (let i = 1; i < values.length; i += 1) {
    streak = values[i] === values[i - 1] + 1 ? streak + 1 : 1;
    if (streak >= 3) return true;
  }
  return false;
}

export function lanePower(cards, laneIndex, opposingCards) {
  const lane = LANES[laneIndex];
  const notes = [];
  let power = cards.reduce((sum, card) => sum + card.power, 0);

  const homeCards = cards.filter((card) => card.suit === lane.favored).length;
  if (homeCards > 0) {
    power += homeCards * TUNING.homeLaneBonus;
    notes.push(`${SUITS[lane.favored].label} at home +${homeCards}`);
  }

  if (hasPair(cards)) {
    power += TUNING.pairBonus;
    notes.push(`Pair +${TUNING.pairBonus}`);
  }
  if (hasRun(cards)) {
    power += TUNING.runBonus;
    notes.push(`Run of three +${TUNING.runBonus}`);
  }

  const echoCards = cards.filter((card) => card.ability?.id === "echo");
  if (echoCards.length > 0 && cards.length > 1) {
    power += echoCards.length * 2;
    notes.push(`Echo +${echoCards.length * 2}`);
  }

  const mine = majoritySuit(cards);
  const theirs = majoritySuit(opposingCards);
  if (mine && theirs && SUITS[mine].beats === theirs) {
    power += TUNING.suitEdgeBonus;
    notes.push(`${SUITS[mine].motto} +${TUNING.suitEdgeBonus}`);
  }

  const suitsPresent = new Set(cards.map((card) => card.suit));
  if (suitsPresent.has("star") && suitsPresent.size > 1) {
    power += TUNING.starBlendBonus;
    notes.push(`Star blend +${TUNING.starBlendBonus}`);
  }

  return { power, notes };
}

export function shieldOf(cards) {
  return cards.filter((card) => card.ability?.id === "shield").length * 2;
}

export function pierceOf(cards) {
  return cards.filter((card) => card.ability?.id === "pierce").length * 2;
}

// Resolve one lane. Returns who takes damage and by how much, with the
// full breakdown for the resolution banner.
export function resolveLane(playerCards, foeCards, laneIndex) {
  const player = lanePower(playerCards, laneIndex, foeCards);
  const foe = lanePower(foeCards, laneIndex, playerCards);

  let playerPower = player.power;
  let foePower = foe.power;
  // Pierce only bites from behind: it is a comeback tool, not a win-more.
  if (playerPower < foePower) playerPower += pierceOf(playerCards);
  if (foePower < playerPower) foePower += pierceOf(foeCards);

  const margin = playerPower - foePower;
  let damageToPlayer = 0;
  let damageToFoe = 0;
  if (margin > 0) {
    damageToFoe = Math.max(0, Math.min(margin, TUNING.maxLaneDamage) - shieldOf(foeCards));
  } else if (margin < 0) {
    damageToPlayer = Math.max(0, Math.min(-margin, TUNING.maxLaneDamage) - shieldOf(playerCards));
  }

  return {
    laneIndex,
    playerPower,
    foePower,
    playerNotes: player.notes,
    foeNotes: foe.notes,
    winner: margin > 0 ? "player" : margin < 0 ? "foe" : "tie",
    damageToPlayer,
    damageToFoe,
  };
}

export function resolveRound(playerLanes, foeLanes) {
  return playerLanes.map((cards, index) => resolveLane(cards, foeLanes[index], index));
}

export function duelWinner(player, foe, round) {
  if (foe.life <= 0 && player.life > 0) return "player";
  if (player.life <= 0 && foe.life > 0) return "foe";
  if (player.life <= 0 && foe.life <= 0) {
    return player.life === foe.life ? "draw" : player.life > foe.life ? "player" : "foe";
  }
  if (round > TUNING.maxRounds) {
    if (player.life === foe.life) return "draw";
    return player.life > foe.life ? "player" : "foe";
  }
  return null;
}

export function finalScore(side, lanesWon) {
  return Math.max(0, side.life) * 10 + lanesWon * 25;
}
