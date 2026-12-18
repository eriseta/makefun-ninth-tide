// Deck building and the seeded shuffle. A seed in the URL (?seed=7)
// deals the same duel every time, which is how the screenshots are staged.

import { CARD_NAMES, SUIT_ORDER, abilityOfValue, costOfValue } from "./config.js";

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

let nextCardUid = 1;

export function buildDeck(owner) {
  const deck = [];
  for (const suit of SUIT_ORDER) {
    for (let value = 1; value <= 8; value += 1) {
      deck.push({
        uid: nextCardUid++,
        owner,
        suit,
        value,
        power: value,
        cost: costOfValue(value),
        name: CARD_NAMES[suit][value - 1],
        ability: abilityOfValue(value),
      });
    }
  }
  return deck;
}

export function shuffle(deck, rng) {
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function drawCards(side, count) {
  const drawn = [];
  for (let i = 0; i < count; i += 1) {
    if (side.deck.length === 0 && side.discard.length > 0) {
      side.deck = shuffle(side.discard.splice(0), side.rng);
    }
    const card = side.deck.pop();
    if (!card) break;
    side.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

export function findCard(side, uid) {
  return side.hand.find((card) => card.uid === uid) ?? null;
}

export function takeFromHand(side, uid) {
  const index = side.hand.findIndex((card) => card.uid === uid);
  if (index < 0) return null;
  return side.hand.splice(index, 1)[0];
}
