// Ninth Tide — Lantern Duel: suits, lanes, card names and tuning.
// Everything the table shows is named here so the rules stay readable.

export const SUITS = {
  ember: {
    id: "ember",
    label: "Ember",
    glyph: "▲",
    color: "#ff7a3c",
    deep: "#8a2f12",
    pale: "#ffe3d1",
    beats: "leaf",
    motto: "Ember burns Leaf",
  },
  leaf: {
    id: "leaf",
    label: "Leaf",
    glyph: "❧",
    color: "#58c96b",
    deep: "#14532d",
    pale: "#dcf5df",
    beats: "tide",
    motto: "Leaf drinks Tide",
  },
  tide: {
    id: "tide",
    label: "Tide",
    glyph: "≈",
    color: "#38b6e8",
    deep: "#0c4a6e",
    pale: "#d9f2fd",
    beats: "ember",
    motto: "Tide douses Ember",
  },
  star: {
    id: "star",
    label: "Star",
    glyph: "★",
    color: "#f5c542",
    deep: "#7a5410",
    pale: "#fdf0cd",
    beats: null,
    motto: "Star stands apart",
  },
};

export const SUIT_ORDER = ["ember", "tide", "leaf", "star"];

export const LANES = [
  { id: "forge", name: "The Forge", favored: "ember", note: "Ember +1 here" },
  { id: "harbor", name: "The Harbor", favored: "tide", note: "Tide +1 here" },
  { id: "grove", name: "The Grove", favored: "leaf", note: "Leaf +1 here" },
];

// One name per suit and value 1..8 — the deck is these 32 cards, twice over.
export const CARD_NAMES = {
  ember: [
    "Cinder Pup", "Coal Sprite", "Forge Runner", "Ash Archer",
    "Brazier Knight", "Magma Hound", "Pyre Dancer", "Ninth Flame",
  ],
  tide: [
    "Puddle Imp", "Mist Fisher", "Reef Runner", "Foam Archer",
    "Harbor Warden", "Riptide Mare", "Moonlit Siren", "Ninth Wave",
  ],
  leaf: [
    "Seed Mouse", "Moss Gatherer", "Thicket Runner", "Thorn Archer",
    "Grove Keeper", "Rootback Stag", "Bloom Oracle", "Ninth Root",
  ],
  star: [
    "Spark Moth", "Comet Page", "Orbit Runner", "Meteor Archer",
    "Lantern Saint", "Eclipse Mare", "Aurora Oracle", "Ninth Star",
  ],
};

// Abilities ride on fixed values so a hand can be read at a glance.
export const ABILITIES = {
  1: { id: "surge", label: "Surge", text: "draw 1" },
  3: { id: "shield", label: "Shield", text: "damage −2" },
  5: { id: "pierce", label: "Pierce", text: "+2 if behind" },
  7: { id: "mend", label: "Mend", text: "heal 2" },
  8: { id: "echo", label: "Echo", text: "+2 with ally" },
};

export const TUNING = {
  startLife: 20,
  maxRounds: 8,
  handSize: 5,
  laneCapacity: 3,
  maxLaneDamage: 6,
  pairBonus: 2,
  runBonus: 3,
  suitEdgeBonus: 2,
  homeLaneBonus: 1,
  starBlendBonus: 1,
};

export function costOfValue(value) {
  if (value <= 3) return 1;
  if (value <= 6) return 2;
  return 3;
}

export function energyForRound(round) {
  return Math.min(3 + round, 8);
}

export function abilityOfValue(value) {
  return ABILITIES[value] ?? null;
}
