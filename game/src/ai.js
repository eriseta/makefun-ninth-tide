// The Tidekeeper: an opponent whose choices you can read and counter.
// Each round it commits its cards face-down first, hunting pairs, runs
// and home lanes, and declares the lane of its strongest commitment.
// You counter what you can see — the card backs and the intent —
// then End Turn flips its cards and the lanes resolve.

import { LANES, TUNING } from "./config.js";
import { lanePower } from "./rules.js";

// The lane where the committed cards threaten most: the declared intent.
export function declareIntent(foeLanes) {
  let bestLane = 0;
  let bestPower = -1;
  foeLanes.forEach((cards, index) => {
    const power = lanePower(cards, index, []).power;
    if (power > bestPower) {
      bestPower = power;
      bestLane = index;
    }
  });
  return bestLane;
}

// Threat saturates: piling past the damage cap wastes cards, so the
// Tidekeeper spreads real danger across lanes instead of one bonfire.
function laneThreat(cards, laneIndex) {
  const power = lanePower(cards, laneIndex, []).power;
  return Math.min(power, 8) + Math.max(0, power - 8) * 0.15;
}

// Plan the foe's face-down commitment: a list of {card, laneIndex}.
// It re-scores after every pick, so combos (pair, run, home suit,
// Star blend) are found rather than scripted.
export function planFoeCommit(state) {
  const foe = state.foe;
  let energy = foe.energy;
  const hand = [...foe.hand];
  const foeLanes = state.foeLanes.map((lane) => [...lane]);
  const plays = [];

  for (;;) {
    let best = null;
    for (const card of hand) {
      if (card.cost > energy) continue;
      for (let laneIndex = 0; laneIndex < LANES.length; laneIndex += 1) {
        if (foeLanes[laneIndex].length >= TUNING.laneCapacity) continue;
        const before = laneThreat(foeLanes[laneIndex], laneIndex);
        const after = laneThreat([...foeLanes[laneIndex], card], laneIndex);
        let gain = (after - before) / card.cost;
        if (card.ability?.id === "mend" && foe.life <= 12) gain += 0.8;
        if (card.ability?.id === "surge") gain += 0.35;
        if (card.ability?.id === "shield") gain += 0.2;
        if (!best || gain > best.gain) best = { card, laneIndex, gain };
      }
    }
    if (!best || best.gain <= 0.05) break;
    plays.push({ card: best.card, laneIndex: best.laneIndex });
    foeLanes[best.laneIndex].push(best.card);
    hand.splice(hand.indexOf(best.card), 1);
    energy -= best.card.cost;
  }
  return plays;
}
