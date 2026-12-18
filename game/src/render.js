// Canvas rendering for the lantern table. One painter per screen
// region; hit regions are registered while drawing so mouse input
// always matches what is on screen.

import { LANES, SUITS, TUNING } from "./config.js";
import { lanePower } from "./rules.js";

export const VIEW = { width: 1280, height: 800 };

const INK = "#f7ead2";
const DIM = "#cdbfa5";
const GOLD = "#f5c542";

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color = INK, align = "center", weight = "600", family = "Georgia, 'Times New Roman', serif") {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(value, x, y);
}

export function drawTableBackdrop(ctx, time) {
  const grad = ctx.createRadialGradient(640, 380, 120, 640, 420, 900);
  grad.addColorStop(0, "#175e63");
  grad.addColorStop(0.55, "#0d3f4a");
  grad.addColorStop(1, "#06222e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Woven felt rings, faint as tide marks.
  ctx.save();
  ctx.strokeStyle = "rgba(247,234,210,0.055)";
  ctx.lineWidth = 2;
  for (let r = 90; r <= 560; r += 78) {
    ctx.beginPath();
    ctx.ellipse(640, 400, r * 1.35, r * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Hanging lanterns in the corners, breathing with the clock.
  for (const [x, y, hue] of [[64, 70, "#ffb35c"], [1216, 70, "#7fd4f7"], [64, 730, "#9fe8a8"], [1216, 730, "#ffd97a"]]) {
    const glow = 0.75 + Math.sin(time / 700 + x) * 0.18;
    const halo = ctx.createRadialGradient(x, y, 4, x, y, 92);
    halo.addColorStop(0, hue + "55");
    halo.addColorStop(1, hue + "00");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, 92 * glow, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hue;
    ctx.beginPath();
    ctx.ellipse(x, y, 13, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(6,34,46,0.85)";
    ctx.fillRect(x - 8, y - 24, 16, 6);
    ctx.fillRect(x - 8, y + 18, 16, 6);
  }

  // Wooden rail.
  ctx.strokeStyle = "#5a3a1e";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, VIEW.width - 14, VIEW.height - 14);
  ctx.strokeStyle = "rgba(245,197,66,0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, VIEW.width - 32, VIEW.height - 32);
}

export function drawSuitGlyph(ctx, suitId, x, y, size, color) {
  const suit = SUITS[suitId];
  ctx.save();
  ctx.fillStyle = color ?? suit.color;
  ctx.strokeStyle = color ?? suit.color;
  ctx.translate(x, y);
  const s = size / 2;
  ctx.beginPath();
  if (suitId === "ember") {
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.9, s * 0.35, s * 0.45, s);
    ctx.quadraticCurveTo(0, s * 0.55, -s * 0.45, s);
    ctx.quadraticCurveTo(-s * 0.9, s * 0.35, 0, -s);
    ctx.fill();
  } else if (suitId === "tide") {
    ctx.lineWidth = size / 5;
    ctx.lineCap = "round";
    for (const dy of [-s * 0.45, s * 0.25]) {
      ctx.beginPath();
      ctx.moveTo(-s, dy);
      ctx.quadraticCurveTo(-s * 0.5, dy - s * 0.55, 0, dy);
      ctx.quadraticCurveTo(s * 0.5, dy + s * 0.55, s, dy);
      ctx.stroke();
    }
  } else if (suitId === "leaf") {
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s, -s * 0.2, 0, s);
    ctx.quadraticCurveTo(-s, -s * 0.2, 0, -s);
    ctx.fill();
    ctx.strokeStyle = "rgba(6,34,46,0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.8);
    ctx.lineTo(0, s * 0.85);
    ctx.stroke();
  } else {
    for (let i = 0; i < 10; i += 1) {
      const angle = -Math.PI / 2 + (i * Math.PI) / 5;
      const radius = i % 2 === 0 ? s : s * 0.45;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// A face-up card. flip runs 0..1 (edge-on to flat) for deal/play motion.
export function drawCard(ctx, card, x, y, w, h, options = {}) {
  const suit = SUITS[card.suit];
  const flip = options.flip ?? 1;
  const scaleX = Math.max(0.04, Math.abs(Math.cos((1 - flip) * Math.PI * 0.5)));
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  if (options.tilt) ctx.rotate(options.tilt);
  ctx.scale(scaleX, 1);
  ctx.translate(-w / 2, -h / 2);

  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = options.lifted ? 22 : 10;
  ctx.shadowOffsetY = options.lifted ? 12 : 5;
  const body = ctx.createLinearGradient(0, 0, 0, h);
  body.addColorStop(0, "#fffaf0");
  body.addColorStop(1, suit.pale);
  ctx.fillStyle = body;
  roundRect(ctx, 0, 0, w, h, 12);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = options.selected ? 4 : 2;
  ctx.strokeStyle = options.selected ? GOLD : suit.deep;
  roundRect(ctx, 1, 1, w - 2, h - 2, 11);
  ctx.stroke();

  // Suit banner across the top.
  ctx.save();
  roundRect(ctx, 0, 0, w, h, 12);
  ctx.clip();
  ctx.fillStyle = suit.color;
  ctx.fillRect(0, 0, w, h * 0.3);
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fillRect(0, h * 0.3, w, 3);
  ctx.restore();

  const big = w > 100;
  text(ctx, String(card.value), w * 0.24, h * 0.155, big ? 40 : 30, "#ffffff", "center", "800", "Georgia, serif");
  drawSuitGlyph(ctx, card.suit, w * 0.68, h * 0.155, big ? 38 : 28, "#ffffff");

  // Cost orb, top-right corner.
  ctx.fillStyle = "#123c4c";
  ctx.beginPath();
  ctx.arc(w - 15, 15, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, String(card.cost), w - 15, 16, 16, GOLD, "center", "800", "system-ui, sans-serif");

  drawSuitGlyph(ctx, card.suit, w / 2, h * 0.52, big ? 54 : 40, suit.color);
  text(ctx, card.name, w / 2, h * 0.72, big ? 15.5 : 12.5, "#22303a", "center", "700", "Georgia, serif");
  text(ctx, `${suit.label} · power ${card.power}`, w / 2, h * 0.815, big ? 12.5 : 10.5, suit.deep, "center", "700", "system-ui, sans-serif");
  if (card.ability) {
    ctx.fillStyle = suit.deep;
    roundRect(ctx, w * 0.045, h * 0.865, w * 0.91, h * 0.105, 7);
    ctx.fill();
    text(ctx, `${card.ability.label}: ${card.ability.text}`, w / 2, h * 0.918, big ? 10.5 : 8.5, "#fff7e6", "center", "700", "system-ui, sans-serif");
  }

  if (options.dimmed) {
    ctx.fillStyle = "rgba(10,30,40,0.48)";
    roundRect(ctx, 0, 0, w, h, 12);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCardBack(ctx, x, y, w, h, tilt = 0) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(tilt);
  ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = "rgba(0,0,0,0.4)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 4;
  const body = ctx.createLinearGradient(0, 0, w, h);
  body.addColorStop(0, "#17455c");
  body.addColorStop(1, "#0a2c3d");
  ctx.fillStyle = body;
  roundRect(ctx, 0, 0, w, h, 10);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  roundRect(ctx, 4, 4, w - 8, h - 8, 8);
  ctx.stroke();
  ctx.strokeStyle = "rgba(245,197,66,0.4)";
  roundRect(ctx, 9, 9, w - 18, h - 18, 6);
  ctx.stroke();
  // The ninth lantern on every back.
  const cx = w / 2;
  const cy = h / 2;
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, w * 0.42);
  halo.addColorStop(0, "rgba(255,205,110,0.75)");
  halo.addColorStop(1, "rgba(255,205,110,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffcf6e";
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.16, h * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0a2c3d";
  ctx.fillRect(cx - w * 0.11, cy - h * 0.23, w * 0.22, 5);
  ctx.fillRect(cx - w * 0.11, cy + h * 0.19, w * 0.22, 5);
  ctx.restore();
}

function drawLifeBar(ctx, x, y, w, life, label) {
  const frac = Math.max(0, Math.min(1, life / TUNING.startLife));
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  roundRect(ctx, x, y, w, 20, 10);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, life <= 6 ? "#e5484d" : "#f5c542");
  grad.addColorStop(1, life <= 6 ? "#ff8a5c" : "#ffe29a");
  ctx.fillStyle = grad;
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, Math.max(14, (w - 4) * frac), 16, 8);
    ctx.fill();
  }
  text(ctx, `${label}  ${Math.max(0, life)} / ${TUNING.startLife}`, x + w / 2, y + 11, 14, "#10222c", "center", "800", "system-ui, sans-serif");
}

function drawEnergyOrbs(ctx, x, y, energy, maxEnergy) {
  for (let i = 0; i < maxEnergy; i += 1) {
    ctx.beginPath();
    ctx.arc(x + i * 24, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < energy ? "#7fd4f7" : "rgba(255,255,255,0.14)";
    ctx.fill();
    ctx.strokeStyle = "rgba(247,234,210,0.5)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawSidePanel(ctx, state, side, x, y, title, subtitle) {
  ctx.fillStyle = "rgba(4,26,36,0.72)";
  roundRect(ctx, x, y, 300, 96, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(245,197,66,0.4)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, 300, 96, 14);
  ctx.stroke();
  text(ctx, title, x + 18, y + 24, 21, INK, "left", "800");
  text(ctx, subtitle, x + 282, y + 24, 13, DIM, "right", "600", "system-ui, sans-serif");
  drawLifeBar(ctx, x + 18, y + 42, 264, side.life, "LIFE");
  drawEnergyOrbs(ctx, x + 28, y + 80, side.energy, side.maxEnergy);
  text(ctx, `deck ${side.deck.length}`, x + 282, y + 80, 13, DIM, "right", "600", "system-ui, sans-serif");
}

export const LANE_LAYOUT = LANES.map((lane, i) => ({
  lane,
  x: 92 + i * 382,
  y: 196,
  w: 340,
  h: 372,
}));

function drawLane(ctx, state, index, time) {
  const box = LANE_LAYOUT[index];
  const lane = LANES[index];
  const suit = SUITS[lane.favored];
  const isIntent = state.intentLane === index && state.phase === "play";
  const isTarget = state.phase === "play" && state.selectedUid != null && state.cursorLane === index;

  ctx.fillStyle = isTarget ? "rgba(245,197,66,0.16)" : "rgba(4,26,36,0.55)";
  roundRect(ctx, box.x, box.y, box.w, box.h, 18);
  ctx.fill();
  ctx.lineWidth = isTarget || isIntent ? 3 : 1.5;
  ctx.strokeStyle = isTarget ? GOLD : isIntent ? "#ff8a5c" : "rgba(247,234,210,0.28)";
  roundRect(ctx, box.x, box.y, box.w, box.h, 18);
  ctx.stroke();

  drawSuitGlyph(ctx, lane.favored, box.x + 34, box.y + 30, 30, suit.color);
  text(ctx, lane.name, box.x + 58, box.y + 24, 21, INK, "left", "800");
  text(ctx, lane.note, box.x + 58, box.y + 46, 13, suit.color, "left", "700", "system-ui, sans-serif");
  if (isIntent) {
    const pulse = 0.65 + Math.sin(time / 260) * 0.35;
    ctx.save();
    ctx.globalAlpha = pulse;
    text(ctx, "👁 strongest commitment", box.x + box.w - 14, box.y + 30, 13.5, "#ffb35c", "right", "800", "system-ui, sans-serif");
    ctx.restore();
  }

  const foeCards = state.foeLanes[index];
  const playerCards = state.playerLanes[index];
  const foePower = lanePower(foeCards, index, playerCards).power;
  const playerPower = lanePower(playerCards, index, foeCards).power;

  drawLaneCards(ctx, state, foeCards, box, box.y + 62, "foe");
  drawLaneCards(ctx, state, playerCards, box, box.y + 226, "player");

  // Power badges meet in the middle of the lane. The foe's stays a
  // question mark until the reveal — you counter the backs, not sums.
  drawPowerBadge(ctx, box.x + box.w / 2 - 52, box.y + 196, state.foeRevealed ? foePower : "?", state.foeRevealed && foePower > playerPower, "#ff8a5c");
  text(ctx, "vs", box.x + box.w / 2, box.y + 197, 15, DIM, "center", "700", "Georgia, serif");
  drawPowerBadge(ctx, box.x + box.w / 2 + 52, box.y + 196, playerPower, playerPower > foePower, "#7fd4f7");

  const result = state.lastResults?.[index];
  if (state.phase === "resolve" && result) {
    const label =
      result.winner === "tie"
        ? "Lane tied — no damage"
        : result.winner === "player"
          ? `You take the lane · Tidekeeper −${result.damageToFoe} life`
          : `Tidekeeper takes it · You −${result.damageToPlayer} life`;
    ctx.fillStyle = "rgba(4,26,36,0.88)";
    roundRect(ctx, box.x + 18, box.y + box.h - 42, box.w - 36, 32, 9);
    ctx.fill();
    text(ctx, label, box.x + box.w / 2, box.y + box.h - 25, 14.5, result.winner === "player" ? "#9fe8a8" : result.winner === "foe" ? "#ffb0a0" : DIM, "center", "800", "system-ui, sans-serif");
  }

  state.hits.push({ kind: "lane", laneIndex: index, x: box.x, y: box.y, w: box.w, h: box.h });
}

function drawPowerBadge(ctx, cx, cy, power, leading, color) {
  ctx.beginPath();
  ctx.arc(cx, cy, 21, 0, Math.PI * 2);
  ctx.fillStyle = leading ? color : "rgba(4,26,36,0.85)";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, String(power), cx, cy + 1, 19, leading ? "#10222c" : color, "center", "800", "system-ui, sans-serif");
}

function drawLaneCards(ctx, state, cards, box, y, owner) {
  const w = 88;
  const h = 122;
  if (cards.length === 0) {
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = "rgba(247,234,210,0.3)";
    ctx.lineWidth = 2;
    roundRect(ctx, box.x + box.w / 2 - w / 2, y, w, h, 12);
    ctx.stroke();
    ctx.restore();
    text(ctx, owner === "foe" ? "no foe cards" : "play a card here", box.x + box.w / 2, y + h / 2, 13, "rgba(247,234,210,0.45)", "center", "600", "system-ui, sans-serif");
    return;
  }
  const spread = Math.min(104, (box.w - 40) / cards.length);
  const startX = box.x + box.w / 2 - ((cards.length - 1) * spread + w) / 2;
  cards.forEach((card, i) => {
    const anim = state.cardAnims.get(card.uid);
    const flip = anim ? anim.flip : 1;
    const lift = anim ? Math.sin(anim.t * Math.PI) * -14 : 0;
    const faceDown = owner === "foe" && !state.foeRevealed && !anim;
    if (faceDown) drawCardBack(ctx, startX + i * spread, y, w, h);
    else drawCard(ctx, card, startX + i * spread, y + lift, w, h, { flip });
  });
}

function drawPlayerHand(ctx, state) {
  const hand = state.player.hand;
  const w = 118;
  const h = 164;
  const spread = hand.length > 1 ? Math.min(114, 560 / (hand.length - 1)) : 0;
  const startX = 640 - ((hand.length - 1) * spread + w) / 2;
  hand.forEach((card, i) => {
    const selected = card.uid === state.selectedUid;
    const cursor = state.phase === "play" && i === state.cursorCard;
    const x = startX + i * spread;
    const y = 800 - h - 14 - (selected ? 34 : cursor ? 16 : 0);
    const tilt = (i - (hand.length - 1) / 2) * 0.035;
    drawCard(ctx, card, x, y, w, h, {
      selected: selected || cursor,
      lifted: selected || cursor,
      tilt,
      dimmed: state.phase === "play" && card.cost > state.player.energy,
    });
    text(ctx, String(i + 1), x + w / 2, 786, 13, selected ? GOLD : DIM, "center", "800", "system-ui, sans-serif");
    state.hits.push({ kind: "hand", uid: card.uid, index: i, x, y, w, h });
  });
}

function drawFoeHand(ctx, state) {
  const hand = state.foe.hand;
  const w = 62;
  const h = 88;
  const spread = hand.length > 1 ? Math.min(66, 360 / (hand.length - 1)) : 0;
  const startX = 640 - ((hand.length - 1) * spread + w) / 2;
  hand.forEach((card, i) => {
    drawCardBack(ctx, startX + i * spread, 96, w, h, (i - (hand.length - 1) / 2) * 0.05);
  });
  if (hand.length > 0) {
    text(ctx, `Tidekeeper's hand · ${hand.length}`, 640, 88, 13, DIM, "center", "700", "system-ui, sans-serif");
  }
}

function drawButton(ctx, state, id, x, y, w, h, label, sublabel, enabled = true) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, enabled ? "#f7cf5e" : "#6b6250");
  grad.addColorStop(1, enabled ? "#d99a26" : "#4c463c");
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,247,230,0.7)";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 - (sublabel ? 11 : 0), 20, "#2a1c05", "center", "800", "Georgia, serif");
  if (sublabel) text(ctx, sublabel, x + w / 2, y + h / 2 + 15, 12.5, "#5a3f10", "center", "700", "system-ui, sans-serif");
  if (enabled) state.hits.push({ kind: "button", id, x, y, w, h });
}

export function drawDuel(ctx, state, time) {
  drawTableBackdrop(ctx, time);
  state.hits = [];

  drawSidePanel(ctx, state, state.foe, 36, 34, "🌊 The Tidekeeper", `lanes won ${state.foeLanesWon}`);
  drawSidePanel(ctx, state, state.player, 36, 642, "🏮 You, Keeper", `lanes won ${state.playerLanesWon}`);

  text(ctx, "NINTH TIDE", 640, 44, 30, INK, "center", "800");
  text(ctx, `Round ${Math.min(state.round, TUNING.maxRounds)} of ${TUNING.maxRounds} · first to 0 life falls`, 640, 70, 14.5, DIM, "center", "600", "system-ui, sans-serif");
  drawFoeHand(ctx, state);

  for (let i = 0; i < LANES.length; i += 1) drawLane(ctx, state, i, time);

  // Message ribbon under the lanes.
  if (state.message) {
    ctx.fillStyle = "rgba(4,26,36,0.82)";
    const w = Math.min(760, 40 + state.message.length * 8.4);
    roundRect(ctx, 640 - w / 2, 578, w, 34, 10);
    ctx.fill();
    text(ctx, state.message, 640, 596, 15.5, INK, "center", "700", "system-ui, sans-serif");
  }

  drawPlayerHand(ctx, state);

  const canEnd = state.phase === "play";
  const endLabel = canEnd
    ? "End Turn ⏎"
    : state.phase === "commit"
      ? "Tidekeeper commits…"
      : state.phase === "reveal"
        ? "The reveal…"
        : "Lanes resolve…";
  drawButton(ctx, state, "endTurn", 1010, 648, 226, 66, endLabel, canEnd ? "reveal, then lanes resolve" : "watch the lanes", canEnd);
  drawButton(ctx, state, "help", 1010, 728, 108, 44, "How to play", "H", true);
  drawButton(ctx, state, "mute", 1128, 728, 108, 44, state.muted ? "Unmute" : "Mute", "M", true);

  drawParticles(ctx, state);
  drawFloaters(ctx, state);
  if (state.helpOpen) drawHelp(ctx, state);
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFloaters(ctx, state) {
  for (const f of state.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    text(ctx, f.label, f.x, f.y, f.size, f.color, "center", "800", "Georgia, serif");
    ctx.restore();
  }
}

function drawHelp(ctx, state) {
  ctx.fillStyle = "rgba(3,18,26,0.82)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = "#0d3542";
  roundRect(ctx, 290, 96, 700, 608, 20);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  roundRect(ctx, 290, 96, 700, 608, 20);
  ctx.stroke();
  text(ctx, "How the duel works", 640, 140, 32, INK, "center", "800");
  const lines = [
    "Each round you gain energy (orbs) and draw back to five cards.",
    "The Tidekeeper commits its cards face-down first and declares",
    "its strongest lane. You counter the backs, then End Turn reveals.",
    "",
    "Lane power = card values + bonuses:",
    "▲ Ember beats ❧ Leaf · ❧ Leaf beats ≈ Tide · ≈ Tide beats ▲ Ember  (+2)",
    "A pair of one suit +2 · a run of three values +3 · home suit +1 each",
    "★ Star blends with any suit for +1 and has no weakness.",
    "",
    "The stronger lane deals its margin as life damage (max 6).",
    "Shield blunts it, Pierce strikes back from behind,",
    "Mend heals, Surge draws, Echo empowers beside an ally.",
    "",
    "Drop the Tidekeeper to 0 life within 8 rounds — or hold",
    "more life when the eighth tide goes out.",
  ];
  lines.forEach((line, i) => {
    text(ctx, line, 640, 192 + i * 30, 17, i === 4 ? GOLD : INK, "center", i === 4 ? "800" : "600", "system-ui, sans-serif");
  });
  drawButton(ctx, state, "closeHelp", 540, 632, 200, 50, "Back to the table", "Esc", true);
}

// The four suits fan out under the title, one hero card each.
const TITLE_CARDS = [
  { uid: -1, owner: "player", suit: "ember", value: 8, power: 8, cost: 3, name: "Ninth Flame", ability: { id: "echo", label: "Echo", text: "+2 with ally" } },
  { uid: -2, owner: "player", suit: "tide", value: 7, power: 7, cost: 3, name: "Moonlit Siren", ability: { id: "mend", label: "Mend", text: "heal 2" } },
  { uid: -3, owner: "player", suit: "leaf", value: 5, power: 5, cost: 2, name: "Grove Keeper", ability: { id: "pierce", label: "Pierce", text: "+2 if behind" } },
  { uid: -4, owner: "player", suit: "star", value: 8, power: 8, cost: 3, name: "Ninth Star", ability: { id: "echo", label: "Echo", text: "+2 with ally" } },
];

export function drawTitle(ctx, state, time) {
  drawTableBackdrop(ctx, time);
  state.hits = [];
  text(ctx, "🏮  NINTH TIDE  🌊", 640, 108, 64, INK, "center", "800");
  text(ctx, "— Lantern Duel —", 640, 158, 28, GOLD, "center", "700");
  text(ctx, "Outplay the Tidekeeper across three lantern lanes. Every hand is a decision:", 640, 202, 18, DIM, "center", "600", "system-ui, sans-serif");
  text(ctx, "read its commitment, stack a pair, chase a run, or hold your Star for the kill.", 640, 230, 18, DIM, "center", "600", "system-ui, sans-serif");

  TITLE_CARDS.forEach((card, i) => {
    const bob = Math.sin(time / 600 + i * 1.4) * 7;
    drawCard(ctx, card, 318 + i * 168, 268 + bob, 150, 206, { tilt: (i - 1.5) * 0.045, lifted: true });
  });

  const rules = [
    "▲ Ember beats ❧ Leaf beats ≈ Tide beats ▲ Ember",
    "Pairs +2 · runs of three +3 · home lanes +1 · ★ Star blends anywhere",
    "Win a lane to deal its margin in life damage — 20 life, 8 rounds, one keeper standing.",
  ];
  rules.forEach((line, i) => {
    text(ctx, line, 640, 528 + i * 30, 17.5, i === 2 ? GOLD : INK, "center", "700", "system-ui, sans-serif");
  });

  drawButton(ctx, state, "start", 490, 636, 300, 70, "Light the lanterns", "Enter · mouse or keyboard", true);
  text(ctx, "Keyboard + mouse · plays fully offline · M mute · H help", 640, 742, 14, DIM, "center", "600", "system-ui, sans-serif");
  drawParticles(ctx, state);
}

export function drawEndScreen(ctx, state, time) {
  drawDuel(ctx, state, time);
  const won = state.winner === "player";
  const draw = state.winner === "draw";
  ctx.fillStyle = won ? "rgba(58,42,4,0.62)" : "rgba(4,18,30,0.72)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.fillStyle = "rgba(7,34,46,0.94)";
  roundRect(ctx, 340, 150, 600, 500, 24);
  ctx.fill();
  ctx.strokeStyle = won ? GOLD : "#7fd4f7";
  ctx.lineWidth = 3;
  roundRect(ctx, 340, 150, 600, 500, 24);
  ctx.stroke();

  text(ctx, won ? "🏮 VICTORY 🏮" : draw ? "🌊 THE TIDE HOLDS 🌊" : "🌊 THE LANTERNS DIM 🌊", 640, 226, 46, won ? GOLD : "#bfe9fb", "center", "800");
  text(
    ctx,
    won
      ? "The Tidekeeper bows. The ninth lantern is yours."
      : draw
        ? "Neither keeper yields. The harbor keeps its secret."
        : "The Tidekeeper keeps the harbor — this time.",
    640,
    276,
    18,
    INK,
    "center",
    "600",
    "system-ui, sans-serif",
  );

  const rows = [
    ["Your life", `${Math.max(0, state.player.life)} / ${TUNING.startLife}`],
    ["Tidekeeper life", `${Math.max(0, state.foe.life)} / ${TUNING.startLife}`],
    ["Rounds played", String(Math.min(state.round, TUNING.maxRounds))],
    ["Lanes you took", String(state.playerLanesWon)],
    ["Lanes the Tidekeeper took", String(state.foeLanesWon)],
    ["Final score", String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 328 + i * 40;
    text(ctx, label, 452, y, 18, DIM, "left", "600", "system-ui, sans-serif");
    text(ctx, value, 828, y, 20, INK, "right", "800", "system-ui, sans-serif");
  });

  drawButton(ctx, state, "rematch", 470, 560, 340, 66, won ? "Defend the lantern" : "Challenge again", "Enter · a fresh shuffle", true);
  drawParticles(ctx, state);
}
