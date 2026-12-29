/* ============================================================
 * G0445 – POTION RUNNER
 * Phase 1: Scaffolding, Canvas setup, Game Loop & Start Screen
 * ============================================================ */

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;

// Game states
const STATE = {
  MENU: "menu",
  PLAYING: "playing",
  PAUSED: "paused",
  LEVEL_COMPLETE: "level_complete",
  GAME_OVER: "game_over",
  VICTORY: "victory",
};

let gameState = STATE.MENU;
let lastTime = 0;
let worldTime = 0;

// DOM references
const ui = {
  hud: document.getElementById("hud"),
  hudLevel: document.getElementById("hud-level"),
  hudHearts: document.getElementById("hud-hearts"),
  hudIngredients: document.getElementById("hud-ingredients"),
  hudScore: document.getElementById("hud-score"),
  abilityBar: document.getElementById("ability-bar"),
  chipDoubleJump: document.getElementById("chip-doublejump"),
  chipDash: document.getElementById("chip-dash"),
  dashCd: document.getElementById("dash-cd"),
  chipShield: document.getElementById("chip-shield"),
  shieldTimer: document.getElementById("shield-timer"),
  overlayStart: document.getElementById("overlay-start"),
  overlayInstructions: document.getElementById("overlay-instructions"),
  overlayPause: document.getElementById("overlay-pause"),
  overlayLevelComplete: document.getElementById("overlay-level-complete"),
  overlayGameOver: document.getElementById("overlay-gameover"),
  overlayVictory: document.getElementById("overlay-victory"),
  lcTitle: document.getElementById("lc-title"),
  lcStats: document.getElementById("lc-stats"),
  goStats: document.getElementById("go-stats"),
  victoryStats: document.getElementById("victory-stats"),
};

function hideAllOverlays() {
  ui.overlayStart.classList.add("hidden");
  ui.overlayInstructions.classList.add("hidden");
  ui.overlayPause.classList.add("hidden");
  ui.overlayLevelComplete.classList.add("hidden");
  ui.overlayGameOver.classList.add("hidden");
  ui.overlayVictory.classList.add("hidden");
}

function showMenu() {
  gameState = STATE.MENU;
  hideAllOverlays();
  ui.hud.classList.add("hidden");
  ui.abilityBar.classList.add("hidden");
  ui.overlayStart.classList.remove("hidden");
}

// Button bindings
document.getElementById("btn-play").addEventListener("click", () => {
  hideAllOverlays();
  ui.hud.classList.remove("hidden");
  gameState = STATE.PLAYING;
});

document.getElementById("btn-instructions").addEventListener("click", () => {
  ui.overlayInstructions.classList.remove("hidden");
});

document.getElementById("btn-close-instructions").addEventListener("click", () => {
  ui.overlayInstructions.classList.add("hidden");
});

// Animated sky backdrop for the menu canvas
function drawMenuBackdrop(t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#1d1140");
  grad.addColorStop(0.55, "#3b216b");
  grad.addColorStop(1, "#1e3a34");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Twinkling stars
  for (let i = 0; i < 42; i++) {
    const sx = (i * 197 + 40) % W;
    const sy = (i * 89 + 20) % (H * 0.6);
    const alpha = 0.35 + 0.55 * Math.sin(t * 2 + i);
    ctx.fillStyle = `rgba(255, 248, 220, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, (i % 3) + 1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling meadow hills silhouette
  ctx.fillStyle = "#162d29";
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 20) {
    const y = H - 110 + Math.sin(x * 0.008 + t * 0.25) * 18;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

function update(dt) {
  worldTime += dt;
}

function render() {
  ctx.clearRect(0, 0, W, H);
  drawMenuBackdrop(worldTime);
}

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000 || 0, 0.05);
  lastTime = timestamp;
  update(dt);
  render();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
