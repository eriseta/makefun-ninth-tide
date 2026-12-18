// Ninth Tide — Lantern Duel: game state, turn flow and input.
// The duel: play cards into three lanes, the Tidekeeper answers,
// lanes resolve into life damage. Eight rounds or a keeper at 0.

import { LANES, TUNING, energyForRound } from "./config.js";
import { buildDeck, drawCards, makeRng, shuffle, takeFromHand } from "./deck.js";
import { duelWinner, finalScore, resolveRound } from "./rules.js";
import { declareIntent, planFoeCommit } from "./ai.js";
import { drawDuel, drawEndScreen, drawTitle, VIEW } from "./render.js";
import {
  damageSound, fanfareSound, flipSound, healSound, isMuted,
  playCardSound, toggleMute, unlockAudio,
} from "./audio.js";

const canvas = document.getElementById("table");
const ctx = canvas.getContext("2d");
const statusLine = document.getElementById("status");
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") ?? Math.floor(Math.random() * 1e9));

function freshSide(owner, rng) {
  return {
    owner,
    life: TUNING.startLife,
    energy: 0,
    maxEnergy: 0,
    deck: shuffle(buildDeck(owner), rng),
    hand: [],
    discard: [],
    rng,
  };
}

function newDuel(duelSeed) {
  const rng = makeRng(duelSeed);
  const state = {
    phase: "title",
    round: 1,
    player: freshSide("player", rng),
    foe: freshSide("foe", rng),
    playerLanes: [[], [], []],
    foeLanes: [[], [], []],
    playerLanesWon: 0,
    foeLanesWon: 0,
    intentLane: 1,
    foeRevealed: false,
    selectedUid: null,
    cursorCard: 0,
    cursorLane: 1,
    message: "",
    lastResults: null,
    winner: null,
    score: 0,
    helpOpen: false,
    muted: isMuted(),
    hits: [],
    particles: [],
    floaters: [],
    cardAnims: new Map(),
    rng,
    seed: duelSeed,
  };
  drawCards(state.player, TUNING.handSize);
  drawCards(state.foe, TUNING.handSize);
  return state;
}

let state = newDuel(seed);
let timers = [];

function later(ms, fn) {
  timers.push(setTimeout(fn, ms));
}

function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

function announce(message) {
  state.message = message;
  statusLine.textContent = message;
}

function burst(x, y, color, count = 26) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng() * Math.PI * 2;
    const speed = 0.6 + state.rng() * 2.6;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.1,
      size: 2 + state.rng() * 3.5,
      color,
      life: 1,
    });
  }
}

function floater(label, x, y, color, size = 30) {
  state.floaters.push({ label, x, y, color, size, life: 1.6 });
}

function startRound() {
  state.phase = "commit";
  state.lastResults = null;
  state.foeRevealed = false;
  state.selectedUid = null;
  state.cursorCard = 0;
  for (const side of [state.player, state.foe]) {
    side.maxEnergy = energyForRound(state.round);
    side.energy = side.maxEnergy;
    drawCards(side, TUNING.handSize - side.hand.length);
  }
  // The Tidekeeper commits face-down first; you counter the backs.
  const commitment = planFoeCommit(state);
  commitment.forEach((play, i) => {
    later(260 * (i + 1), () => {
      playCard(state.foe, state.foeLanes, play.card.uid, play.laneIndex);
      flipSound();
    });
  });
  state.intentLane = declareIntent(
    state.foeLanes.map((lane, index) => [
      ...lane,
      ...commitment.filter((play) => play.laneIndex === index).map((play) => play.card),
    ]),
  );
  announce(
    `Round ${state.round}: ${state.player.energy} energy. The Tidekeeper commits face-down — ` +
      `its strongest threat is ${LANES[state.intentLane].name}. Counter it, or take the other lanes.`,
  );
  later(260 * (commitment.length + 1), () => {
    if (state.phase === "commit") state.phase = "play";
  });
}

function startDuel() {
  clearTimers();
  const keepMuted = state.muted;
  state = newDuel(seed + Math.floor(Math.random() * 100000));
  state.muted = keepMuted;
  startRound();
  burst(640, 400, "#f5c542", 40);
}

function applyOnPlay(side, card) {
  if (card.ability?.id === "mend") {
    side.life = Math.min(TUNING.startLife, side.life + 2);
    healSound();
    floater("+2 life", side.owner === "player" ? 190 : 190, side.owner === "player" ? 620 : 140, "#9fe8a8", 26);
  }
  if (card.ability?.id === "surge") {
    drawCards(side, 1);
  }
}

function playCard(side, lanes, uid, laneIndex) {
  const card = side.hand.find((c) => c.uid === uid);
  if (!card || card.cost > side.energy) return false;
  if (lanes[laneIndex].length >= TUNING.laneCapacity) return false;
  takeFromHand(side, uid);
  side.energy -= card.cost;
  lanes[laneIndex].push(card);
  if (side.owner === "player") {
    state.cardAnims.set(card.uid, { t: 0, flip: 0 });
    playCardSound(card.suit);
  }
  applyOnPlay(side, card);
  return true;
}

function playerPlay(uid, laneIndex) {
  if (state.phase !== "play") return;
  const card = state.player.hand.find((c) => c.uid === uid);
  if (!card) return;
  if (card.cost > state.player.energy) {
    announce(`${card.name} costs ${card.cost} — you have ${state.player.energy} energy left.`);
    return;
  }
  if (state.playerLanes[laneIndex].length >= TUNING.laneCapacity) {
    announce(`${LANES[laneIndex].name} is full (3 cards). Pick another lane.`);
    return;
  }
  playCard(state.player, state.playerLanes, uid, laneIndex);
  state.selectedUid = null;
  state.cursorCard = Math.min(state.cursorCard, Math.max(0, state.player.hand.length - 1));
  announce(`${card.name} (${card.value}) joins ${LANES[laneIndex].name}. ${state.player.energy} energy left.`);
}

function endTurn() {
  if (state.phase !== "play") return;
  state.phase = "reveal";
  state.selectedUid = null;
  announce("The Tidekeeper turns its cards over…");
  const committed = state.foeLanes.flat();
  committed.forEach((card, i) => {
    later(300 * (i + 1), () => {
      state.cardAnims.set(card.uid, { t: 0, flip: 0 });
      flipSound();
      if (i === committed.length - 1) state.foeRevealed = true;
    });
  });
  if (committed.length === 0) state.foeRevealed = true;
  later(300 * (committed.length + 1) + 300, resolveAndContinue);
}

function resolveAndContinue() {
  state.phase = "resolve";
  const results = resolveRound(state.playerLanes, state.foeLanes);
  state.lastResults = results;
  let hurtPlayer = 0;
  let hurtFoe = 0;
  results.forEach((result, i) => {
    hurtPlayer += result.damageToPlayer;
    hurtFoe += result.damageToFoe;
    if (result.winner === "player") state.playerLanesWon += 1;
    if (result.winner === "foe") state.foeLanesWon += 1;
    const cx = 262 + i * 382;
    if (result.damageToFoe > 0) floater(`−${result.damageToFoe}`, cx, 250, "#9fe8a8", 34);
    if (result.damageToPlayer > 0) floater(`−${result.damageToPlayer}`, cx, 520, "#ffb0a0", 34);
    if (result.winner !== "tie") burst(cx, 392, result.winner === "player" ? "#7fd4f7" : "#ff8a5c", 18);
  });
  state.player.life -= hurtPlayer;
  state.foe.life -= hurtFoe;
  if (hurtPlayer > 0 || hurtFoe > 0) damageSound();
  announce(
    `Lanes resolve: you deal ${hurtFoe}, the Tidekeeper deals ${hurtPlayer}. ` +
      `Life — you ${Math.max(0, state.player.life)}, Tidekeeper ${Math.max(0, state.foe.life)}.`,
  );

  later(2400, () => {
    for (const lanes of [state.playerLanes, state.foeLanes]) {
      lanes.forEach((lane, i) => {
        const owner = lanes === state.playerLanes ? state.player : state.foe;
        owner.discard.push(...lane);
        lanes[i] = [];
      });
    }
    const winner = duelWinner(state.player, state.foe, state.round + 1);
    if (winner) {
      state.winner = winner;
      state.phase = "over";
      state.score = finalScore(state.player, state.playerLanesWon);
      fanfareSound(winner === "player");
      if (winner === "player") burst(640, 300, "#f5c542", 90);
      announce(
        winner === "player"
          ? `Victory! Final score ${state.score}.`
          : winner === "draw"
            ? "A draw — the tide holds."
            : "Defeat. The lanterns dim.",
      );
    } else {
      state.round += 1;
      startRound();
    }
  });
}

// ---- input ---------------------------------------------------------------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

function hitAt(point) {
  // Later hits draw on top (hand cards over lanes, buttons over all).
  for (let i = state.hits.length - 1; i >= 0; i -= 1) {
    const hit = state.hits[i];
    if (point.x >= hit.x && point.x <= hit.x + hit.w && point.y >= hit.y && point.y <= hit.y + hit.h) {
      return hit;
    }
  }
  return null;
}

canvas.addEventListener("pointerdown", (event) => {
  unlockAudio();
  const hit = hitAt(canvasPoint(event));
  if (!hit) return;
  if (hit.kind === "button") return pressButton(hit.id);
  if (state.phase !== "play" || state.helpOpen) return;
  if (hit.kind === "hand") {
    state.cursorCard = hit.index;
    state.selectedUid = state.selectedUid === hit.uid ? null : hit.uid;
    flipSound();
    const card = state.player.hand[hit.index];
    if (card && state.selectedUid) {
      announce(`${card.name} selected — click a lane to play it (cost ${card.cost}).`);
    }
  }
  if (hit.kind === "lane") {
    state.cursorLane = hit.laneIndex;
    if (state.selectedUid != null) playerPlay(state.selectedUid, hit.laneIndex);
  }
});

function pressButton(id) {
  if (id === "start" || id === "rematch") startDuel();
  if (id === "endTurn") endTurn();
  if (id === "help") state.helpOpen = true;
  if (id === "closeHelp") state.helpOpen = false;
  if (id === "mute") state.muted = toggleMute();
}

window.addEventListener("keydown", (event) => {
  unlockAudio();
  const key = event.key;
  if (key === "m" || key === "M") state.muted = toggleMute();
  if (key === "h" || key === "H") state.helpOpen = !state.helpOpen;
  if (key === "Escape") state.helpOpen = false;
  if (state.helpOpen) return;

  if (state.phase === "title" || state.phase === "over") {
    if (key === "Enter" || key === " ") startDuel();
    return;
  }
  if (state.phase !== "play") return;

  const handLength = state.player.hand.length;
  if (key === "ArrowLeft" || key === "a") state.cursorCard = (state.cursorCard + handLength - 1) % Math.max(1, handLength);
  if (key === "ArrowRight" || key === "d") state.cursorCard = (state.cursorCard + 1) % Math.max(1, handLength);
  if (key === "ArrowUp" || key === "w") state.cursorLane = (state.cursorLane + LANES.length - 1) % LANES.length;
  if (key === "ArrowDown" || key === "s") state.cursorLane = (state.cursorLane + 1) % LANES.length;
  if (/^[1-9]$/.test(key)) {
    const index = Number(key) - 1;
    if (index < handLength) state.cursorCard = index;
  }
  if (key === "Enter") {
    const card = state.player.hand[state.cursorCard];
    if (card) playerPlay(card.uid, state.cursorLane);
  }
  if (key === " " || key === "e" || key === "E") {
    event.preventDefault();
    endTurn();
  }
});

// ---- staged screenshots ----------------------------------------------------
// ?shot=title|table|win|loss deals a real, readable duel state so the
// entry screenshots are honest renders of this exact code.

function stagedCard(owner, suit, value) {
  const deck = buildDeck(owner);
  return deck.find((card) => card.suit === suit && card.value === value);
}

function stageShot(kind) {
  state = newDuel(20261218);
  state.player.hand = [
    stagedCard("player", "star", 8),
    stagedCard("player", "ember", 6),
    stagedCard("player", "tide", 5),
    stagedCard("player", "leaf", 7),
    stagedCard("player", "ember", 3),
  ];
  state.foe.hand = [
    stagedCard("foe", "tide", 4),
    stagedCard("foe", "leaf", 6),
    stagedCard("foe", "ember", 2),
    stagedCard("foe", "star", 3),
  ];
  state.playerLanes = [
    [stagedCard("player", "ember", 7), stagedCard("player", "ember", 6)],
    [stagedCard("player", "tide", 6), stagedCard("player", "star", 2)],
    [stagedCard("player", "leaf", 5)],
  ];
  state.foeLanes = [
    [stagedCard("foe", "leaf", 8), stagedCard("foe", "leaf", 3)],
    [stagedCard("foe", "ember", 6), stagedCard("foe", "tide", 3)],
    [stagedCard("foe", "star", 6), stagedCard("foe", "tide", 7)],
  ];
  state.round = 3;
  state.player.life = 14;
  state.foe.life = 11;
  state.player.maxEnergy = state.player.energy = 4;
  state.foe.maxEnergy = state.foe.energy = 2;
  state.playerLanesWon = 4;
  state.foeLanesWon = 3;
  state.intentLane = 1;
  state.cursorLane = 1;
  state.cursorCard = 0;
  state.selectedUid = null;
  state.foeRevealed = true;
  state.phase = "resolve";
  state.lastResults = resolveRound(state.playerLanes, state.foeLanes);
  floater("−2", 262, 302, "#9fe8a8", 34);
  floater("−6", 1006, 498, "#ffb0a0", 34);
  burst(262, 392, "#7fd4f7", 22);
  burst(644, 392, "#f5c542", 22);
  announce("The reveal: Ember burns Leaf in the Forge, the Harbor is tied, the Grove falls.");

  if (kind === "title") {
    state.phase = "title";
    state.particles = [];
    state.floaters = [];
    announce("Ninth Tide — Lantern Duel. Press Enter or click Light the lanterns to begin.");
  }
  if (kind === "win" || kind === "loss") {
    state.phase = "over";
    state.round = 6;
    state.selectedUid = null;
    state.winner = kind === "win" ? "player" : "foe";
    state.player.life = kind === "win" ? 9 : 0;
    state.foe.life = kind === "win" ? 0 : 7;
    state.playerLanesWon = kind === "win" ? 11 : 6;
    state.foeLanesWon = kind === "win" ? 6 : 11;
    state.score = finalScore(state.player, state.playerLanesWon);
    state.particles = [];
    state.floaters = [];
    burst(640, 260, kind === "win" ? "#f5c542" : "#7fd4f7", 60);
    announce(
      kind === "win"
        ? `Victory! Final score ${state.score}.`
        : "Defeat. The lanterns dim — challenge again.",
    );
  }
}

const shot = params.get("shot");
if (shot) stageShot(shot);

// ---- frame loop --------------------------------------------------------------

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastFrame);
  lastFrame = now;
  for (const anim of state.cardAnims.values()) {
    anim.t = Math.min(1, anim.t + dt / 420);
    anim.flip = anim.t;
  }
  for (const [uid, anim] of state.cardAnims) {
    if (anim.t >= 1) state.cardAnims.delete(uid);
  }
  state.particles = state.particles.filter((p) => (p.life -= dt / 1100) > 0);
  for (const p of state.particles) {
    p.x += p.vx * (dt / 16);
    p.y += p.vy * (dt / 16);
    p.vy += 0.012 * (dt / 16);
  }
  state.floaters = state.floaters.filter((f) => (f.life -= dt / 1000) > 0);
  for (const f of state.floaters) f.y -= dt * 0.035;

  if (state.phase === "title") drawTitle(ctx, state, now);
  else if (state.phase === "over") drawEndScreen(ctx, state, now);
  else drawDuel(ctx, state, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
