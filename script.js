/* ============================================================
 * G0445 – POTION RUNNER
 * Phase 5: Web Audio SFX, Particle Effects & Level 1 Polish
 * ============================================================ */

// Simple Web Audio API synthesizer (no external assets needed)
let audioCtx = null;
function playTone(freq, dur = 0.12, type = "sine", vol = 0.08, slide = 0) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    if (slide !== 0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), audioCtx.currentTime + dur);
    }
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch (_) {}
}

const sfx = {
  jump: () => playTone(320, 0.12, "triangle", 0.08, 220),
  collect: () => playTone(660, 0.14, "sine", 0.09, 320),
  stomp: () => playTone(190, 0.14, "square", 0.07, -100),
  hurt: () => playTone(170, 0.22, "sawtooth", 0.08, -90),
  portal: () => {
    playTone(523, 0.14, "sine", 0.09, 0);
    setTimeout(() => playTone(659, 0.14, "sine", 0.09, 0), 90);
    setTimeout(() => playTone(784, 0.26, "sine", 0.1, 0), 180);
  },
};

// Particle system
let particles = [];
function spawnParticles(x, y, color, count = 10, speed = 140) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const mag = 30 + Math.random() * speed;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag - 40,
      life: 0.35 + Math.random() * 0.28,
      maxLife: 0.63,
      size: 2.5 + Math.random() * 3.5,
      color,
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 320 * dt;
    pt.life -= dt;
    if (pt.life <= 0) particles.splice(i, 1);
  }
}

function drawParticles() {
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;
const GRAVITY = 1380;
const GROUND_Y = H - 64;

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
let currentLevelIndex = 0;
let totalScore = 0;
let score = 0;
let collectedCount = 0;
let totalIngredients = 0;
let hearts = 3;
const MAX_HEARTS = 3;

// Level 1 portal & enemies
level1.portal = { x: 878, y: GROUND_Y - 76, w: 50, h: 76 };
level1.enemies = [
  { x: 350, y: GROUND_Y - 26, w: 34, h: 26, vx: 70, minX: 240, maxX: 500, alive: true, kind: "slime" },
  { x: 640, y: GROUND_Y - 26, w: 34, h: 26, vx: -85, minX: 560, maxX: 790, alive: true, kind: "slime" },
];
let activeEnemies = [];
let activePortal = null;

function damagePlayer(amount = 1) {
  if (player.invulnTimer > 0) return;
  hearts = Math.max(0, hearts - amount);
  player.invulnTimer = 1.3;
  player.vy = -300;
  sfx.hurt();
  spawnParticles(player.x + player.w / 2, player.y + player.h / 2, "#fb7185", 12, 160);
  updateHud();
  if (hearts <= 0) {
    gameState = STATE.GAME_OVER;
    ui.goStats.textContent = `You reached Level 1 with score ${score}`;
    ui.overlayGameOver.classList.remove("hidden");
  }
}

sfx.bounce = () => playTone(260, 0.18, "sine", 0.1, 380);

// Phase 8: Bouncy mushrooms
let activeMushrooms = [];
level2.mushrooms = [
  { x: 245, y: GROUND_Y - 22, w: 42, h: 22, bounce: 760, squash: 0 },
  { x: 675, y: GROUND_Y - 22, w: 42, h: 22, bounce: 760, squash: 0 },
];

function updateMushrooms(dt) {
  for (const m of activeMushrooms) {
    if (m.squash > 0) m.squash = Math.max(0, m.squash - dt * 5);
    if (rectsOverlap(player, m) && player.vy > 0) {
      player.vy = -m.bounce;
      player.onGround = false;
      player.squashX = 0.72;
      player.squashY = 1.32;
      m.squash = 1;
      sfx.bounce();
      spawnParticles(m.x + m.w / 2, m.y, "#f472b6", 12, 140);
    }
  }
}

function drawMushrooms() {
  for (const m of activeMushrooms) {
    const sy = 1 - m.squash * 0.35;
    const sx = 1 + m.squash * 0.25;
    ctx.save();
    ctx.translate(m.x + m.w / 2, m.y + m.h);
    ctx.scale(sx, sy);
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(-8, -12, 16, 12);
    ctx.fillStyle = "#ec4899";
    ctx.beginPath();
    ctx.ellipse(0, -12, 22, 11, 0, Math.PI, 0, false);
    ctx.fill();
    ctx.fillStyle = "#fbcfe8";
    ctx.beginPath();
    ctx.arc(-8, -16, 3, 0, Math.PI * 2);
    ctx.arc(6, -15, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function updateEnemies(dt) {
  for (const e of activeEnemies) {
    if (!e.alive) continue;
    e.x += e.vx * dt;
    if (e.x <= e.minX) {
      e.x = e.minX;
      e.vx = Math.abs(e.vx);
    } else if (e.x + e.w >= e.maxX) {
      e.x = e.maxX - e.w;
      e.vx = -Math.abs(e.vx);
    }

    if (rectsOverlap(player, e)) {
      const fallingOnto = player.vy > 0 && player.y + player.h - player.vy * dt <= e.y + 14;
      if (fallingOnto) {
        e.alive = false;
        player.vy = -420;
        score += 150;
        sfx.stomp();
        spawnParticles(e.x + e.w / 2, e.y + e.h / 2, "#4ade80", 14, 170);
        updateHud();
      } else {
        damagePlayer(1);
      }
    }
  }
}

function drawEnemies() {
  for (const e of activeEnemies) {
    if (!e.alive) continue;
    ctx.save();
    const wobble = Math.sin(worldTime * 8 + e.x * 0.05) * 2;
    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.ellipse(e.x + e.w / 2, e.y + e.h - 10 + wobble * 0.3, e.w / 2, 13 - wobble * 0.3, 0, Math.PI, 0, false);
    ctx.lineTo(e.x + e.w, e.y + e.h);
    ctx.lineTo(e.x, e.y + e.h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#052e16";
    ctx.beginPath();
    ctx.arc(e.x + 11, e.y + 13, 2.5, 0, Math.PI * 2);
    ctx.arc(e.x + 23, e.y + 13, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPortal() {
  if (!activePortal) return;
  const p = activePortal;
  const pulse = 0.88 + 0.12 * Math.sin(worldTime * 5);
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
  ctx.shadowColor = "#c084fc";
  ctx.shadowBlur = 22 * pulse;
  ctx.fillStyle = "#581c87";
  ctx.beginPath();
  ctx.ellipse(0, 0, (p.w / 2) * pulse, (p.h / 2) * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#a855f7";
  ctx.beginPath();
  ctx.ellipse(0, 0, (p.w / 3) * pulse, (p.h / 2.6) * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f5d0fe";
  ctx.beginPath();
  ctx.ellipse(0, 0, (p.w / 6) * pulse, (p.h / 4) * pulse, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Level 1 geometry & collectibles
const level1 = {
  name: "Whispering Meadow",
  platforms: [
    { x: 0, y: GROUND_Y, w: W, h: 64, type: "ground" },
    { x: 180, y: 390, w: 135, h: 20, type: "solid" },
    { x: 370, y: 325, w: 140, h: 20, type: "solid" },
    { x: 565, y: 265, w: 135, h: 20, type: "solid" },
    { x: 745, y: 345, w: 135, h: 20, type: "solid" },
  ],
  collectibles: [
    { x: 245, y: 350, collected: false, kind: "herb" },
    { x: 435, y: 285, collected: false, kind: "herb" },
    { x: 630, y: 225, collected: false, kind: "star" },
    { x: 810, y: 305, collected: false, kind: "herb" },
    { x: 500, y: GROUND_Y - 38, collected: false, kind: "herb" },
  ],
};

level1.theme = "meadow";
level1.spawn = { x: 70, y: GROUND_Y - 46 };

const level2 = {
  name: "Bramblewood Forest",
  theme: "forest",
  spawn: { x: 55, y: GROUND_Y - 46 },
  platforms: [
    { x: 0, y: GROUND_Y, w: 300, h: 64, type: "ground" },
    { x: 370, y: GROUND_Y, w: 220, h: 64, type: "ground" },
    { x: 660, y: GROUND_Y, w: 300, h: 64, type: "ground" },
    { x: 180, y: 370, w: 120, h: 20, type: "solid" },
    { x: 560, y: 310, w: 120, h: 20, type: "solid" },
  ],
  collectibles: [
    { x: 240, y: 330, collected: false, kind: "herb" },
    { x: 620, y: 270, collected: false, kind: "star" },
  ],
  enemies: [],
  portal: { x: 880, y: GROUND_Y - 76, w: 50, h: 76 },
};

const LEVELS = [level1, level2];

function loadLevel(idx, keepScore = false) {
  currentLevelIndex = Math.max(0, Math.min(idx, LEVELS.length - 1));
  const lvl = LEVELS[currentLevelIndex];
  if (!keepScore) {
    score = 0;
    totalScore = 0;
  }
  hearts = MAX_HEARTS;
  collectedCount = 0;
  lvl.collectibles.forEach((c) => (c.collected = false));
  activePlatforms = lvl.platforms.map((p) => ({ ...p }));
  activeCollectibles = lvl.collectibles;
  activeEnemies = (lvl.enemies || []).map((e) => ({ ...e, alive: true }));
  activeMushrooms = (lvl.mushrooms || []).map((m) => ({ ...m, squash: 0 }));
  activePortal = lvl.portal;
  totalIngredients = activeCollectibles.length;
  particles = [];
  resetPlayer(lvl.spawn.x, lvl.spawn.y);
  updateHud();
}

function drawForestBackdrop(t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#0b241d");
  grad.addColorStop(0.55, "#153d30");
  grad.addColorStop(1, "#0d261f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Far glowing forest trunks
  for (let i = 0; i < 12; i++) {
    const tx = i * 92 + ((Math.sin(t * 0.1 + i) * 4) | 0);
    ctx.fillStyle = i % 2 === 0 ? "#0f2e24" : "#12362a";
    ctx.fillRect(tx, 60, 26, H - 60);
    ctx.fillStyle = "rgba(52, 211, 153, 0.08)";
    ctx.beginPath();
    ctx.arc(tx + 13, 120 + (i % 3) * 35, 58, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floating fireflies
  for (let i = 0; i < 24; i++) {
    const fx = (i * 137 + t * (10 + (i % 4) * 5)) % W;
    const fy = 80 + ((i * 73) % (H - 160)) + Math.sin(t * 2 + i) * 14;
    const a = 0.35 + 0.55 * Math.sin(t * 3 + i * 1.3);
    ctx.fillStyle = `rgba(190, 242, 100, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLevelBackdrop(t) {
  const theme = LEVELS[currentLevelIndex]?.theme || "meadow";
  if (theme === "forest") return drawForestBackdrop(t);
  return drawMenuBackdrop(t);
}

function resetLevel1Data() {
  score = 0;
  hearts = MAX_HEARTS;
  collectedCount = 0;
  level1.collectibles.forEach((c) => (c.collected = false));
  activePlatforms = level1.platforms;
  activeCollectibles = level1.collectibles;
  activeEnemies = level1.enemies.map((e) => ({ ...e, alive: true }));
  activePortal = level1.portal;
  totalIngredients = activeCollectibles.length;
  updateHud();
}

// Input tracking
const keys = {};
let jumpJustPressed = false;
window.addEventListener("keydown", (e) => {
  const code = e.code;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
    e.preventDefault();
  }
  if ((code === "Space" || code === "ArrowUp" || code === "KeyW") && !keys[code]) {
    jumpJustPressed = true;
  }
  keys[code] = true;
});
window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

// Player apprentice
const player = {
  x: 80,
  y: GROUND_Y - 46,
  w: 30,
  h: 46,
  vx: 0,
  vy: 0,
  speed: 270,
  jumpForce: 540,
  facing: 1,
  onGround: false,
  walkCycle: 0,
  invulnTimer: 0,
  squashX: 1,
  squashY: 1,
};

function resetPlayer(spawnX = 80, spawnY = GROUND_Y - 46) {
  player.x = spawnX;
  player.y = spawnY;
  player.vx = 0;
  player.vy = 0;
  player.facing = 1;
  player.onGround = false;
  player.invulnTimer = 0;
  player.squashX = 1;
  player.squashY = 1;
}

function updatePlayer(dt) {
  const moveLeft = keys["ArrowLeft"] || keys["KeyA"];
  const moveRight = keys["ArrowRight"] || keys["KeyD"];
  let targetVx = 0;
  if (moveLeft) {
    targetVx -= player.speed;
    player.facing = -1;
  }
  if (moveRight) {
    targetVx += player.speed;
    player.facing = 1;
  }

  // Smooth horizontal acceleration
  const accel = player.onGround ? 14 : 9;
  player.vx += (targetVx - player.vx) * Math.min(1, accel * dt);

  if (jumpJustPressed && player.onGround) {
    player.vy = -player.jumpForce;
    player.onGround = false;
    player.squashX = 0.8;
    player.squashY = 1.25;
    sfx.jump();
    spawnParticles(player.x + player.w / 2, player.y + player.h, "#fde68a", 6, 80);
  }
  jumpJustPressed = false;

  player.vy += GRAVITY * dt;
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  // World horizontal bounds
  if (player.x < 10) player.x = 10;
  if (player.x + player.w > W - 10) player.x = W - 10 - player.w;

  // Platform collisions
  player.onGround = false;
  for (const p of activePlatforms) {
    if (rectsOverlap(player, p)) {
      const prevBottom = player.y + player.h - player.vy * dt;
      if (player.vy >= 0 && prevBottom <= p.y + 16) {
        if (player.vy > 180) {
          player.squashX = 1.22;
          player.squashY = 0.8;
        }
        player.y = p.y - player.h;
        player.vy = 0;
        player.onGround = true;
      } else if (player.vy < 0 && player.y > p.y) {
        player.y = p.y + p.h;
        player.vy = 0;
      }
    }
  }

  // Collectible pickups
  for (const c of activeCollectibles) {
    if (c.collected) continue;
    const bobY = c.y + Math.sin(worldTime * 4 + c.x * 0.02) * 5;
    const box = { x: c.x - 12, y: bobY - 12, w: 24, h: 24 };
    if (rectsOverlap(player, box)) {
      c.collected = true;
      collectedCount++;
      score += c.kind === "star" ? 250 : 100;
      sfx.collect();
      spawnParticles(c.x, bobY, c.kind === "star" ? "#fde047" : "#34d399", 10, 120);
      updateHud();
    }
  }

  // Animation & squash recovery
  if (player.onGround && Math.abs(player.vx) > 25) {
    player.walkCycle += dt * 11;
  } else if (player.onGround) {
    player.walkCycle = 0;
  }
  player.squashX += (1 - player.squashX) * Math.min(1, 14 * dt);
  player.squashY += (1 - player.squashY) * Math.min(1, 14 * dt);
  if (player.invulnTimer > 0) player.invulnTimer -= dt;
}

function drawPlayer() {
  if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) {
    return;
  }
  ctx.save();
  const cx = player.x + player.w / 2;
  const by = player.y + player.h;
  ctx.translate(cx, by);
  ctx.scale(player.facing * player.squashX, player.squashY);

  // Legs (animated)
  const swing = player.onGround ? Math.sin(player.walkCycle) * 5 : 4;
  ctx.fillStyle = "#312e81";
  ctx.fillRect(-9 + swing * 0.6, -12, 7, 12);
  ctx.fillRect(2 - swing * 0.6, -12, 7, 12);

  // Flowing cloak
  ctx.fillStyle = "#6d28d9";
  ctx.beginPath();
  ctx.moveTo(-11, -30);
  ctx.lineTo(-16, -8 + Math.sin(worldTime * 8) * 2);
  ctx.lineTo(10, -8);
  ctx.lineTo(9, -30);
  ctx.closePath();
  ctx.fill();

  // Potion satchel on back
  ctx.fillStyle = "#92400e";
  ctx.fillRect(-15, -24, 9, 11);
  ctx.fillStyle = "#34d399";
  ctx.beginPath();
  ctx.arc(-11, -18, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(1, -34, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Eye
  ctx.fillStyle = "#1e1b4b";
  ctx.beginPath();
  ctx.arc(5, -35, 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Apprentice wizard hat
  ctx.fillStyle = "#4c1d95";
  ctx.beginPath();
  ctx.moveTo(-13, -40);
  ctx.lineTo(14, -40);
  ctx.lineTo(1, -56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fbbf24";
  ctx.fillRect(-9, -42, 18, 3);

  ctx.restore();
}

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

let activePlatforms = level1.platforms;
let activeCollectibles = level1.collectibles;

function updateHud() {
  const lvl = LEVELS[currentLevelIndex];
  ui.hudLevel.textContent = `Lv. ${currentLevelIndex + 1}: ${lvl.name}`;
  ui.hudHearts.textContent = "❤️".repeat(hearts) + "🖤".repeat(Math.max(0, MAX_HEARTS - hearts));
  ui.hudIngredients.textContent = `🧪 ${collectedCount} / ${totalIngredients}`;
  ui.hudScore.textContent = `✨ ${score}`;
}

// Phase 7: Moving platforms update & riding support
function updatePlatforms(dt) {
  for (const p of activePlatforms) {
    if (p.type === "moving") {
      const prevX = p.x;
      const prevY = p.y;
      if (p.axis === "x") {
        p.x = p.originX + Math.sin(worldTime * p.speed + (p.phase || 0)) * p.range;
      } else if (p.axis === "y") {
        p.y = p.originY + Math.sin(worldTime * p.speed + (p.phase || 0)) * p.range;
      }
      p.dx = p.x - prevX;
      p.dy = p.y - prevY;
      // Carry player when standing on moving platform
      const standingOn =
        Math.abs(player.y + player.h - prevY) < 6 &&
        player.x + player.w > prevX &&
        player.x < prevX + p.w;
      if (standingOn) {
        player.x += p.dx;
        player.y += p.dy;
      }
    }
  }
}

const level2MovingTest = { x: 350, y: 365, originX: 350, originY: 365, w: 110, h: 18, type: "moving", axis: "x", range: 70, speed: 1.8 };
level2.platforms.push(level2MovingTest);

function drawPlatforms() {
  for (const p of activePlatforms) {
    if (p.type === "ground") {
      ctx.fillStyle = "#2b4d38";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "#4ade80";
      ctx.fillRect(p.x, p.y, p.w, 8);
    } else if (p.type === "moving") {
      ctx.fillStyle = "#6d28d9";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "#c4b5fd";
      ctx.fillRect(p.x, p.y, p.w, 5);
      ctx.strokeStyle = "#fde68a";
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    } else {
      ctx.fillStyle = "#5c3d2e";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "#4ade80";
      ctx.fillRect(p.x, p.y, p.w, 6);
      ctx.strokeStyle = "rgba(0,0,0,0.28)";
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    }
  }
}

function drawCollectibles() {
  for (const c of activeCollectibles) {
    if (c.collected) continue;
    const bobY = c.y + Math.sin(worldTime * 4 + c.x * 0.02) * 5;
    ctx.save();
    ctx.translate(c.x, bobY);
    if (c.kind === "star") {
      ctx.fillStyle = "#fde047";
      ctx.shadowColor = "#facc15";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#34d399";
      ctx.shadowColor = "#10b981";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#a7f3d0";
      ctx.fillRect(-2, -12, 4, 6);
    }
    ctx.restore();
  }
}

// Button bindings
document.getElementById("btn-play").addEventListener("click", () => {
  hideAllOverlays();
  ui.hud.classList.remove("hidden");
  loadLevel(0, false);
  gameState = STATE.PLAYING;
});

document.getElementById("btn-next-level").addEventListener("click", () => {
  hideAllOverlays();
  if (currentLevelIndex + 1 < LEVELS.length) {
    loadLevel(currentLevelIndex + 1, true);
    gameState = STATE.PLAYING;
  } else {
    gameState = STATE.VICTORY;
    ui.victoryStats.textContent = `All ${LEVELS.length} potions delivered! Final Score: ${score}`;
    ui.overlayVictory.classList.remove("hidden");
  }
});

document.getElementById("btn-retry").addEventListener("click", () => {
  hideAllOverlays();
  loadLevel(currentLevelIndex, true);
  gameState = STATE.PLAYING;
});

document.getElementById("btn-go-menu").addEventListener("click", showMenu);
document.getElementById("btn-play-again").addEventListener("click", () => {
  hideAllOverlays();
  ui.hud.classList.remove("hidden");
  loadLevel(0, false);
  gameState = STATE.PLAYING;
});
document.getElementById("btn-victory-menu").addEventListener("click", showMenu);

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
  updateParticles(dt);
  if (gameState === STATE.PLAYING) {
    updatePlatforms(dt);
    updateMushrooms(dt);
    updatePlayer(dt);
    updateEnemies(dt);
    if (activePortal && rectsOverlap(player, activePortal)) {
      sfx.portal();
      spawnParticles(activePortal.x + 25, activePortal.y + 38, "#c084fc", 22, 200);
      gameState = STATE.LEVEL_COMPLETE;
      ui.lcTitle.textContent = `Level ${currentLevelIndex + 1} Cleared!`;
      ui.lcStats.textContent = `Score: ${score} | Ingredients: ${collectedCount}/${totalIngredients}`;
      ui.overlayLevelComplete.classList.remove("hidden");
    }
  }
}

function render() {
  ctx.clearRect(0, 0, W, H);
  if (gameState === STATE.MENU) {
    drawMenuBackdrop(worldTime);
    return;
  }
  drawLevelBackdrop(worldTime);
  drawPlatforms();
  drawMushrooms();
  drawPortal();
  drawCollectibles();
  drawEnemies();
  drawPlayer();
  drawParticles();
}

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000 || 0, 0.05);
  lastTime = timestamp;
  update(dt);
  render();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
