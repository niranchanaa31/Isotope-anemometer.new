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
  } catch (_) { }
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

// Floating pickup popups (Phase 3 collection animations)
let floatingTexts = [];
function spawnFloatingText(x, y, text, color = "#fde047") {
  floatingTexts.push({ x, y, text, color, life: 0.75, maxLife: 0.75 });
}
function updateFloatingTexts(dt) {
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 42 * dt;
    ft.life -= dt;
    if (ft.life <= 0) floatingTexts.splice(i, 1);
  }
}
// Phase 4: Basic spike obstacles & damage feedback
let shakeTimer = 0;
let hitFlashTimer = 0;
let activeObstacles = [];

function updateObstacles(dt) {
  if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
  if (hitFlashTimer > 0) hitFlashTimer = Math.max(0, hitFlashTimer - dt);
  for (const ob of activeObstacles) {
    if (rectsOverlap(player, ob)) {
      damagePlayer(1);
    }
  }
}

function drawObstacles() {
  for (const ob of activeObstacles) {
    ctx.save();
    const count = 3;
    const sw = ob.w / count;
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.moveTo(ob.x + i * sw, ob.y + ob.h);
      ctx.lineTo(ob.x + i * sw + sw / 2, ob.y);
      ctx.lineTo(ob.x + (i + 1) * sw, ob.y + ob.h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      ctx.arc(ob.x + i * sw + sw / 2, ob.y + 3, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloatingTexts() {
  ctx.save();
  ctx.font = "bold 14px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  for (const ft of floatingTexts) {
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();
}

// Phase 8 & 13: Ingredient inventory system (with rare crystals)
let inventory = { herb: 0, star: 0, crystal: 0, rareCrystal: 0 };

function resetInventory() {
  inventory = { herb: 0, star: 0, crystal: 0, rareCrystal: 0 };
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
let score = 0;
let collectedCount = 0;
let totalIngredients = 0;
let hearts = 3;
const MAX_HEARTS = 3;

// Level 1 portal & enemies initialized inside level1 below
let activeEnemies = [];
let activePortal = null;

function damagePlayer(amount = 1) {
  if (player.invulnTimer > 0) return;
  hearts = Math.max(0, hearts - amount);
  player.invulnTimer = 1.3;
  player.vy = -300;
  shakeTimer = 0.25;
  hitFlashTimer = 0.2;
  sfx.hurt();
  spawnParticles(player.x + player.w / 2, player.y + player.h / 2, "#fb7185", 12, 160);
  spawnFloatingText(player.x + player.w / 2, player.y - 10, `-${amount} ❤️`, "#fb7185");
  updateHud();
  if (hearts <= 0) {
    gameState = STATE.GAME_OVER;
    ui.goStats.textContent = `You reached Level 1 with score ${score}`;
    ui.overlayGameOver.classList.remove("hidden");
  }
}

// Phase 17: Wizard enemies & magical projectiles
let activeProjectiles = [];
function updateProjectiles(dt) {
  for (let i = activeProjectiles.length - 1; i >= 0; i--) {
    const pr = activeProjectiles[i];
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    if (rectsOverlap(player, { x: pr.x - 6, y: pr.y - 6, w: 12, h: 12 })) {
      damagePlayer(1);
      spawnParticles(pr.x, pr.y, "#e879f9", 10, 140);
      activeProjectiles.splice(i, 1);
      continue;
    }
    if (pr.life <= 0 || pr.x < 0 || pr.x > W) activeProjectiles.splice(i, 1);
  }
}

function drawProjectiles() {
  for (const pr of activeProjectiles) {
    ctx.save();
    ctx.shadowColor = "#e879f9";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#d946ef";
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fae8ff";
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, 3, 0, Math.PI * 2);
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

    if (e.kind === "wisp") {
      e.y = e.baseY + Math.sin(worldTime * 4 + e.x * 0.03) * 18;
    }
    if (e.kind === "wizard") {
      e.castTimer = (e.castTimer || 0) + dt;
      if (e.castTimer >= 2.2) {
        e.castTimer = 0;
        const dir = player.x < e.x ? -1 : 1;
        activeProjectiles.push({
          x: e.x + e.w / 2,
          y: e.y + 16,
          vx: dir * 210,
          vy: 0,
          life: 3.5,
        });
      }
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
    if (e.kind === "wisp") {
      ctx.shadowColor = "#38bdf8";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#0ea5e9";
      ctx.beginPath();
      ctx.arc(e.x + e.w / 2, e.y + e.h / 2, e.w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e0f2fe";
      ctx.beginPath();
      ctx.arc(e.x + e.w / 2 - 4, e.y + e.h / 2 - 3, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }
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
  ctx.shadowBlur = 0;
  ctx.font = "bold 11px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fde68a";
  ctx.fillText("DELIVER", 0, -p.h / 2 - 10);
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
  enemies: [
    { x: 350, y: GROUND_Y - 26, w: 34, h: 26, vx: 70, minX: 240, maxX: 500, alive: true, kind: "slime" },
    { x: 640, y: GROUND_Y - 26, w: 34, h: 26, vx: -85, minX: 560, maxX: 790, alive: true, kind: "slime" },
  ],
  portal: { x: 878, y: GROUND_Y - 76, w: 50, h: 76 },
};

let activePlatforms = level1.platforms;
let activeCollectibles = level1.collectibles;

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
  coyoteTimer: 0,
  jumpBufferTimer: 0,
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

  if (jumpJustPressed) {
    player.jumpBufferTimer = 0.12;
    jumpJustPressed = false;
  } else if (player.jumpBufferTimer > 0) {
    player.jumpBufferTimer -= dt;
  }

  if (player.onGround) {
    player.coyoteTimer = 0.1;
  } else if (player.coyoteTimer > 0) {
    player.coyoteTimer -= dt;
  }

  if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = -player.jumpForce;
    player.onGround = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
    player.squashX = 0.8;
    player.squashY = 1.25;
    sfx.jump();
    spawnParticles(player.x + player.w / 2, player.y + player.h, "#fde68a", 6, 80);
  }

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
      const kindKey =
        c.kind === "ultimate_potion" ? "ultimatePotion" :
        c.kind === "rare_crystal" ? "rareCrystal" :
          c.kind === "star" ? "star" :
            c.kind === "crystal" ? "crystal" : "herb";
      inventory[kindKey] = (inventory[kindKey] || 0) + 1;
      const pts = c.kind === "ultimate_potion" ? 1500 : c.kind === "rare_crystal" ? 500 : c.kind === "crystal" ? 200 : c.kind === "star" ? 250 : 100;
      score += pts;
      if (c.kind === "ultimate_potion") {
        player.transformed = true;
        sfx.portal();
      } else {
        sfx.collect();
      }
      const burstColor =
        c.kind === "ultimate_potion" ? "#fde047" :
        c.kind === "rare_crystal" ? "#38bdf8" :
          c.kind === "crystal" ? "#a78bfa" :
            c.kind === "star" ? "#fde047" : "#34d399";
      spawnParticles(c.x, bobY, burstColor, c.kind === "ultimate_potion" ? 28 : c.kind === "rare_crystal" ? 20 : 14, c.kind === "ultimate_potion" ? 220 : c.kind === "rare_crystal" ? 190 : 150);
      spawnFloatingText(c.x, bobY - 12, c.kind === "ultimate_potion" ? `ULTIMATE +${pts}!` : c.kind === "rare_crystal" ? `RARE +${pts}!` : `+${pts}`, burstColor);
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

  // Magical transformation aura after collecting the Ultimate Potion
  if (player.transformed) {
    ctx.save();
    ctx.shadowColor = "#fde047";
    ctx.shadowBlur = 22;
    ctx.fillStyle = "rgba(253, 224, 71, 0.28)";
    ctx.beginPath();
    ctx.arc(0, -24, 28 + Math.sin(worldTime * 8) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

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

function updateHud() {
  const lvl = LEVELS[currentLevelIndex] || level1;
  ui.hudLevel.textContent = `Lv. ${currentLevelIndex + 1}: ${lvl.name}`;
  ui.hudHearts.textContent = "❤️".repeat(hearts) + "🖤".repeat(Math.max(0, MAX_HEARTS - hearts));
  ui.hudIngredients.textContent = `🧪 ${collectedCount} / ${totalIngredients}`;
  ui.hudScore.textContent = `✨ ${score}`;
}

// Phase 9: Moving platforms & riding physics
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
    if (c.kind === "ultimate_potion") {
      ctx.fillStyle = "#fde047";
      ctx.shadowColor = "#f59e0b";
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(0, 2, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#78350f";
      ctx.fillRect(-4, -14, 8, 6);
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(-4, -2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.kind === "rare_crystal") {
      ctx.rotate(worldTime * 2.2);
      ctx.fillStyle = "#38bdf8";
      ctx.shadowColor = "#e879f9";
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 14);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f5d0fe";
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (c.kind === "crystal") {
      ctx.rotate(Math.sin(worldTime * 3 + c.x) * 0.25);
      ctx.fillStyle = "#c084fc";
      ctx.shadowColor = "#a855f7";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
    } else if (c.kind === "star") {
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
  resetInventory();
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

document.getElementById("btn-instructions").addEventListener("click", () => {
  ui.overlayInstructions.classList.remove("hidden");
});

document.getElementById("btn-close-instructions").addEventListener("click", () => {
  ui.overlayInstructions.classList.add("hidden");
});

function togglePause() {
  if (gameState === STATE.PLAYING) {
    gameState = STATE.PAUSED;
    ui.overlayPause.classList.remove("hidden");
  } else if (gameState === STATE.PAUSED) {
    gameState = STATE.PLAYING;
    ui.overlayPause.classList.add("hidden");
  }
}

document.getElementById("btn-pause").addEventListener("click", togglePause);
document.getElementById("btn-resume").addEventListener("click", togglePause);
document.getElementById("btn-restart-level").addEventListener("click", () => {
  hideAllOverlays();
  loadLevel(currentLevelIndex, true);
  gameState = STATE.PLAYING;
});
document.getElementById("btn-quit-menu").addEventListener("click", showMenu);
document.getElementById("btn-retry").addEventListener("click", () => {
  hideAllOverlays();
  loadLevel(currentLevelIndex, true);
  gameState = STATE.PLAYING;
});
document.getElementById("btn-go-menu").addEventListener("click", showMenu);
document.getElementById("btn-play-again").addEventListener("click", () => {
  hideAllOverlays();
  ui.hud.classList.remove("hidden");
  resetInventory();
  levelScores = [];
  player.transformed = false;
  loadLevel(0, false);
  gameState = STATE.PLAYING;
});
document.getElementById("btn-victory-menu").addEventListener("click", showMenu);

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyP" || e.code === "Escape") {
    if (gameState === STATE.PLAYING || gameState === STATE.PAUSED) togglePause();
  } else if (e.code === "KeyR" && gameState === STATE.PLAYING) {
    loadLevel(currentLevelIndex, true);
  }
});

// Animated sky backdrop for the menu canvas
// Phase 6: Magical Forest Environment (Level 2)
let currentLevelIndex = 0;

function drawForestBackdrop(t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#0b241d");
  grad.addColorStop(0.55, "#153d30");
  grad.addColorStop(1, "#0d261f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Far swaying trees & glowing canopies
  for (let i = 0; i < 12; i++) {
    const sway = Math.sin(t * 0.9 + i) * 3;
    const tx = i * 92 + sway;
    ctx.fillStyle = i % 2 === 0 ? "#0f2e24" : "#12362a";
    ctx.fillRect(tx, 70, 26, H - 70);
    ctx.fillStyle = "rgba(52, 211, 153, 0.1)";
    ctx.beginPath();
    ctx.arc(tx + 13, 120 + (i % 3) * 30, 62, 0, Math.PI * 2);
    ctx.fill();
  }

  // Decorative mossy ferns along the floor
  ctx.fillStyle = "#166534";
  for (let i = 0; i < 14; i++) {
    const fx = i * 74 + 12;
    const fh = 16 + (i % 3) * 6;
    ctx.beginPath();
    ctx.moveTo(fx, GROUND_Y);
    ctx.lineTo(fx + 8 + Math.sin(t * 2 + i) * 3, GROUND_Y - fh);
    ctx.lineTo(fx + 16, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  // Floating animated fireflies
  for (let i = 0; i < 24; i++) {
    const fx = (i * 137 + t * (10 + (i % 4) * 5)) % W;
    const fy = 80 + ((i * 73) % (H - 160)) + Math.sin(t * 2 + i) * 14;
    const a = 0.35 + 0.55 * Math.sin(t * 3 + i * 1.3);
    ctx.fillStyle = `rgba(190, 242, 100, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

const level2 = {
  name: "Bramblewood Forest",
  theme: "forest",
  spawn: { x: 55, y: GROUND_Y - 46 },
  platforms: [
    { x: 0, y: GROUND_Y, w: W, h: 64, type: "ground" },
    { x: 180, y: 380, w: 130, h: 20, type: "solid" },
    { x: 350, y: 325, originX: 350, originY: 325, w: 110, h: 18, type: "moving", axis: "x", range: 65, speed: 1.7 },
    { x: 640, y: 365, originX: 640, originY: 365, w: 110, h: 18, type: "moving", axis: "y", range: 55, speed: 1.9 },
  ],
  collectibles: [
    { x: 245, y: 340, collected: false, kind: "herb" },
    { x: 465, y: 285, collected: false, kind: "star" },
    { x: 705, y: 325, collected: false, kind: "crystal" },
    { x: 695, y: 190, collected: false, kind: "star" }, // Hidden high collectible
  ],
  enemies: [
    { x: 320, y: 290, w: 28, h: 28, vx: 70, minX: 220, maxX: 520, alive: true, kind: "wisp", baseY: 290 },
    { x: 640, y: 255, w: 28, h: 28, vx: -85, minX: 540, maxX: 820, alive: true, kind: "wisp", baseY: 255 },
  ],
  portal: { x: 878, y: GROUND_Y - 76, w: 50, h: 76 },
};

// Phase 11: Crystal Caverns environment (Level 3)
function drawCaveBackdrop(t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#0b0a1a");
  grad.addColorStop(0.55, "#191538");
  grad.addColorStop(1, "#0d1b2a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Glowing crystal clusters along background walls
  for (let i = 0; i < 8; i++) {
    const cx = i * 130 + 40;
    const ch = 48 + (i % 3) * 26;
    const glow = 0.25 + 0.15 * Math.sin(t * 2 + i);
    ctx.save();
    ctx.fillStyle = `rgba(56, 189, 248, ${glow.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, GROUND_Y - ch * 0.5, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i % 2 === 0 ? "#38bdf8" : "#a855f7";
    ctx.beginPath();
    ctx.moveTo(cx - 12, GROUND_Y);
    ctx.lineTo(cx, GROUND_Y - ch);
    ctx.lineTo(cx + 12, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Sparkling cavern dust
  for (let i = 0; i < 28; i++) {
    const sx = (i * 151 + t * 6) % W;
    const sy = 50 + ((i * 67) % (H - 120)) + Math.sin(t * 1.5 + i) * 8;
    const a = 0.25 + 0.65 * Math.abs(Math.sin(t * 2.4 + i));
    ctx.fillStyle = `rgba(186, 230, 253, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
}

const level3 = {
  name: "Crystal Caverns",
  theme: "cave",
  spawn: { x: 55, y: GROUND_Y - 46 },
  platforms: [
    { x: 0, y: GROUND_Y, w: W, h: 64, type: "ground" },
    { x: 160, y: 390, w: 120, h: 20, type: "solid" },
    { x: 350, y: 315, w: 120, h: 20, type: "solid" },
    { x: 540, y: 250, w: 120, h: 20, type: "solid" },
    { x: 720, y: 335, w: 120, h: 20, type: "solid" },
  ],
  collectibles: [
    { x: 220, y: 350, collected: false, kind: "crystal" },
    { x: 410, y: 275, collected: false, kind: "rare_crystal" },
    { x: 600, y: 210, collected: false, kind: "star" },
    { x: 780, y: 295, collected: false, kind: "rare_crystal" },
  ],
  enemies: [],
  portal: { x: 878, y: GROUND_Y - 76, w: 50, h: 76 },
};

// Phase 16: Wizard's Castle environment (Level 4)
function drawCastleBackdrop(t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#1c1230");
  grad.addColorStop(0.55, "#2d1e4f");
  grad.addColorStop(1, "#1b1429");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Stone corridor arches
  for (let i = 0; i < 5; i++) {
    const ax = i * 200 + 20;
    ctx.fillStyle = "rgba(15, 10, 28, 0.55)";
    ctx.fillRect(ax, 120, 120, GROUND_Y - 120);
    ctx.beginPath();
    ctx.arc(ax + 60, 120, 60, Math.PI, 0, false);
    ctx.fill();

    // Hanging magical banner
    ctx.fillStyle = i % 2 === 0 ? "#7c3aed" : "#b45309";
    ctx.fillRect(ax + 48, 120, 24, 62);
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(ax + 60, 145, 5, 0, Math.PI * 2);
    ctx.fill();

    // Flickering wall torch
    const fx = ax - 24;
    const fy = 220;
    ctx.fillStyle = "#475569";
    ctx.fillRect(fx, fy, 6, 22);
    const flicker = 0.75 + 0.25 * Math.sin(t * 14 + i);
    ctx.fillStyle = `rgba(251, 146, 60, ${flicker.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(fx + 3, fy - 4, 8 * flicker, 0, Math.PI * 2);
    ctx.fill();
  }
}

const level4 = {
  name: "Wizard's Castle",
  theme: "castle",
  spawn: { x: 55, y: GROUND_Y - 46 },
  platforms: [
    { x: 0, y: GROUND_Y, w: W, h: 64, type: "ground" },
    { x: 160, y: 385, w: 120, h: 20, type: "solid" },
    { x: 350, y: 315, w: 120, h: 20, type: "solid" },
    { x: 540, y: 265, w: 120, h: 20, type: "solid" },
    { x: 720, y: 340, w: 120, h: 20, type: "solid" },
  ],
  collectibles: [
    { x: 220, y: 345, collected: false, kind: "herb" },
    { x: 410, y: 275, collected: false, kind: "crystal" },
    { x: 600, y: 225, collected: false, kind: "rare_crystal" },
    { x: 780, y: 300, collected: false, kind: "star" },
  ],
  enemies: [
    { x: 420, y: GROUND_Y - 44, w: 30, h: 44, vx: 55, minX: 300, maxX: 540, alive: true, kind: "wizard", castTimer: 0.6 },
    { x: 700, y: GROUND_Y - 44, w: 30, h: 44, vx: -60, minX: 580, maxX: 820, alive: true, kind: "wizard", castTimer: 1.4 },
  ],
  portal: { x: 878, y: GROUND_Y - 76, w: 50, h: 76 },
};

// Phase 21: Final Environment – Obsidian Spire (Level 5)
function drawSpireBackdrop(t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#190714");
  grad.addColorStop(0.5, "#3b0a22");
  grad.addColorStop(1, "#6b1d0d");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Distant volcanic peaks & arcane spires
  ctx.fillStyle = "#1f0912";
  for (let i = 0; i < 6; i++) {
    const sx = i * 180 - 20;
    const sh = 140 + (i % 3) * 45;
    ctx.beginPath();
    ctx.moveTo(sx, GROUND_Y);
    ctx.lineTo(sx + 80, GROUND_Y - sh);
    ctx.lineTo(sx + 160, GROUND_Y);
    ctx.closePath();
    ctx.fill();
  }

  // Rising glowing embers
  for (let i = 0; i < 36; i++) {
    const ex = (i * 113 + Math.sin(t * 2 + i) * 24 + W) % W;
    const ey = (H - ((t * (35 + (i % 5) * 14) + i * 47) % H));
    const a = 0.35 + 0.55 * Math.sin(t * 4 + i);
    ctx.fillStyle = i % 2 === 0
      ? `rgba(251, 146, 60, ${a.toFixed(2)})`
      : `rgba(253, 224, 71, ${a.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(ex, ey, (i % 2) + 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

const level5 = {
  name: "Obsidian Spire",
  theme: "spire",
  spawn: { x: 55, y: GROUND_Y - 46 },
  platforms: [
    { x: 0, y: GROUND_Y, w: W, h: 64, type: "ground" },
    { x: 160, y: 380, w: 120, h: 20, type: "solid" },
    { x: 360, y: 310, w: 120, h: 20, type: "solid" },
    { x: 560, y: 265, w: 120, h: 20, type: "solid" },
    { x: 740, y: 335, w: 120, h: 20, type: "solid" },
  ],
  collectibles: [
    { x: 220, y: 340, collected: false, kind: "rare_crystal" },
    { x: 420, y: 270, collected: false, kind: "star" },
    { x: 620, y: 225, collected: false, kind: "ultimate_potion" },
  ],
  enemies: [],
  portal: { x: 878, y: GROUND_Y - 76, w: 50, h: 76 },
};

const LEVELS = [level1, level2, level3, level4, level5];

function loadLevel(idx, keepScore = false) {
  currentLevelIndex = Math.max(0, Math.min(idx, LEVELS.length - 1));
  const lvl = LEVELS[currentLevelIndex];
  if (!keepScore) score = 0;
  hearts = MAX_HEARTS;
  collectedCount = 0;
  lvl.collectibles.forEach((c) => (c.collected = false));
  activePlatforms = lvl.platforms.map((p) => ({ ...p }));
  activeCollectibles = lvl.collectibles;
  activeEnemies = (lvl.enemies || []).map((e) => ({ ...e, alive: true }));
  activePortal = lvl.portal;
  activeObstacles = [
    { x: 300, y: GROUND_Y - 18, w: 36, h: 18, kind: "spikes" },
    { x: 690, y: GROUND_Y - 18, w: 36, h: 18, kind: "spikes" },
  ];
  totalIngredients = activeCollectibles.length;
  particles = [];
  floatingTexts = [];
  initFallingRocksForLevel(lvl);
  initSwitchesForLevel(lvl);
  initCastleDoors(lvl);
  initTrapsForLevel(lvl);
  initBossForLevel(lvl);
  resetPlayer(lvl.spawn ? lvl.spawn.x : 80, lvl.spawn ? lvl.spawn.y : GROUND_Y - 46);
  updateHud();
}

// Phase 12: Falling rocks / stalactite hazards (Level 3)
let activeFallingRocks = [];
function initFallingRocksForLevel(lvl) {
  if (lvl.theme !== "cave") {
    activeFallingRocks = [];
    return;
  }
  activeFallingRocks = [
    { x: 280, y: 0, w: 24, h: 30, vy: 0, delay: 0.6, timer: 0, state: "wait" },
    { x: 495, y: 0, w: 24, h: 30, vy: 0, delay: 1.5, timer: 0, state: "wait" },
    { x: 700, y: 0, w: 24, h: 30, vy: 0, delay: 2.3, timer: 0, state: "wait" },
  ];
}

function updateFallingRocks(dt) {
  for (const r of activeFallingRocks) {
    r.timer += dt;
    if (r.state === "wait") {
      if (r.timer >= r.delay) {
        r.state = "warn";
        r.timer = 0;
      }
    } else if (r.state === "warn") {
      if (r.timer >= 0.6) {
        r.state = "fall";
        r.vy = 180;
      }
    } else if (r.state === "fall") {
      r.vy += 680 * dt;
      r.y += r.vy * dt;
      if (rectsOverlap(player, r)) {
        damagePlayer(1);
        r.y = 0;
        r.vy = 0;
        r.timer = 0;
        r.state = "wait";
      } else if (r.y + r.h >= GROUND_Y) {
        spawnParticles(r.x + r.w / 2, GROUND_Y, "#94a3b8", 8, 120);
        r.y = 0;
        r.vy = 0;
        r.timer = 0;
        r.state = "wait";
      }
    }
  }
}

// Phase 14: Cave puzzle switches & hidden paths
let activeSwitches = [];
function initSwitchesForLevel(lvl) {
  if (lvl.theme !== "cave") {
    activeSwitches = [];
    return;
  }
  activeSwitches = [
    { x: 400, y: 299, w: 22, h: 16, activated: false },
  ];
}

function updateSwitches() {
  for (const sw of activeSwitches) {
    if (!sw.activated && rectsOverlap(player, sw)) {
      sw.activated = true;
      sfx.collect();
      spawnParticles(sw.x + sw.w / 2, sw.y, "#38bdf8", 16, 150);
      spawnFloatingText(sw.x + sw.w / 2, sw.y - 16, "PATH UNLOCKED!", "#7dd3fc");
      activePlatforms.push({ x: 640, y: 245, w: 125, h: 18, type: "solid" });
    }
  }
}

function drawSwitches() {
  for (const sw of activeSwitches) {
    ctx.save();
    ctx.fillStyle = sw.activated ? "#22d3ee" : "#f59e0b";
    ctx.fillRect(sw.x, sw.y + (sw.activated ? 8 : 0), sw.w, sw.activated ? 8 : 16);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(sw.x - 3, sw.y + 12, sw.w + 6, 4);
    ctx.restore();
  }
}

function drawFallingRocks() {
  for (const r of activeFallingRocks) {
    const shake = r.state === "warn" ? Math.sin(worldTime * 60) * 3 : 0;
    ctx.save();
    ctx.fillStyle = r.state === "warn" ? "#f97316" : "#64748b";
    ctx.beginPath();
    ctx.moveTo(r.x + shake, r.y);
    ctx.lineTo(r.x + r.w + shake, r.y);
    ctx.lineTo(r.x + r.w / 2 + shake, r.y + r.h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

// Phase 15: Per-level score comparison tracker
let levelScores = [];

// Phase 18: Magical locked doors & castle keys
let activeKeys = [];
let activeDoors = [];
let hasCastleKey = false;

function initCastleDoors(lvl) {
  hasCastleKey = false;
  if (lvl.theme !== "castle") {
    activeKeys = [];
    activeDoors = [];
    return;
  }
  activeKeys = [{ x: 595, y: 225, w: 22, h: 22, collected: false }];
  activeDoors = [{ x: 825, y: GROUND_Y - 88, w: 24, h: 88, open: false }];
}

function updateKeysAndDoors() {
  for (const k of activeKeys) {
    if (!k.collected && rectsOverlap(player, k)) {
      k.collected = true;
      hasCastleKey = true;
      sfx.collect();
      spawnParticles(k.x + 11, k.y + 11, "#fde047", 16, 150);
      spawnFloatingText(k.x + 11, k.y - 10, "KEY FOUND!", "#fde047");
    }
  }
  for (const d of activeDoors) {
    if (d.open) continue;
    if (rectsOverlap(player, d)) {
      if (hasCastleKey) {
        d.open = true;
        sfx.portal();
        spawnParticles(d.x + 12, d.y + 44, "#a855f7", 20, 170);
        spawnFloatingText(d.x + 12, d.y - 10, "DOOR UNLOCKED!", "#e9d5ff");
      } else if (player.x < d.x) {
        player.x = d.x - player.w;
      }
    }
  }
}

function drawKeysAndDoors() {
  for (const k of activeKeys) {
    if (k.collected) continue;
    const bob = Math.sin(worldTime * 4) * 4;
    ctx.save();
    ctx.translate(k.x + 11, k.y + 11 + bob);
    ctx.fillStyle = "#fde047";
    ctx.shadowColor = "#facc15";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(-4, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(0, -2, 11, 4);
    ctx.fillRect(7, 2, 3, 4);
    ctx.restore();
  }
  for (const d of activeDoors) {
    if (d.open) continue;
    ctx.save();
    ctx.fillStyle = "#4c1d95";
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2;
    ctx.strokeRect(d.x, d.y, d.w, d.h);
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(d.x + d.w / 2, d.y + d.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Phase 19: Moving magical traps (Level 4)
let activeTraps = [];
function initTrapsForLevel(lvl) {
  if (lvl.theme !== "castle") {
    activeTraps = [];
    return;
  }
  activeTraps = [
    { x: 320, y: 390, originX: 320, originY: 390, r: 16, range: 60, speed: 2.8, axis: "x" },
    { x: 645, y: 330, originX: 645, originY: 330, r: 16, range: 65, speed: 2.4, axis: "y" },
  ];
}

function updateTraps() {
  for (const tr of activeTraps) {
    if (tr.axis === "x") tr.x = tr.originX + Math.sin(worldTime * tr.speed) * tr.range;
    else tr.y = tr.originY + Math.sin(worldTime * tr.speed) * tr.range;
    if (rectsOverlap(player, { x: tr.x - tr.r, y: tr.y - tr.r, w: tr.r * 2, h: tr.r * 2 })) {
      damagePlayer(1);
    }
  }
}

function drawTraps() {
  for (const tr of activeTraps) {
    ctx.save();
    ctx.translate(tr.x, tr.y);
    ctx.rotate(worldTime * 7);
    ctx.fillStyle = "#e879f9";
    ctx.shadowColor = "#c026d3";
    ctx.shadowBlur = 12;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -tr.r);
      ctx.lineTo(5, 0);
      ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#1e1b4b";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Phase 20: Level 4 Castle Exit Reward Bonus
function getLevelReward(idx) {
  const rewards = [500, 750, 1000, 1500, 2500];
  return rewards[idx] || 500;
}

// Phase 22: Final Boss – Spire Guardian (Level 5)
let activeBoss = null;
function initBossForLevel(lvl) {
  if (lvl.theme !== "spire") {
    activeBoss = null;
    return;
  }
  activeBoss = {
    x: 620,
    y: GROUND_Y - 72,
    w: 58,
    h: 72,
    vx: -95,
    vy: 0,
    hp: 3,
    maxHp: 3,
    alive: true,
    attackTimer: 0,
    hitFlash: 0,
  };
}

function updateBoss(dt) {
  if (!activeBoss || !activeBoss.alive) return;
  const b = activeBoss;
  if (b.hitFlash > 0) b.hitFlash -= dt;

  // Patrol horizontally across the spire arena
  b.x += b.vx * dt;
  if (b.x < 260) { b.x = 260; b.vx = Math.abs(b.vx); }
  if (b.x + b.w > 820) { b.x = 820 - b.w; b.vx = -Math.abs(b.vx); }

  // Periodic leap & fireball attack
  b.attackTimer += dt;
  if (b.attackTimer >= 2.4 && b.y >= GROUND_Y - b.h) {
    b.attackTimer = 0;
    b.vy = -440;
    const dir = player.x < b.x ? -1 : 1;
    activeProjectiles.push({
      x: b.x + b.w / 2,
      y: b.y + 24,
      vx: dir * 240,
      vy: 0,
      life: 3.5,
    });
  }

  b.vy += GRAVITY * dt;
  b.y += b.vy * dt;
  if (b.y + b.h >= GROUND_Y) {
    b.y = GROUND_Y - b.h;
    b.vy = 0;
  }

  // Collision: stomp from above damages boss, otherwise hurts player
  if (rectsOverlap(player, b)) {
    const stomping = player.vy > 0 && player.y + player.h - player.vy * dt <= b.y + 20;
    if (stomping) {
      b.hp -= 1;
      b.hitFlash = 0.25;
      player.vy = -460;
      sfx.stomp();
      spawnParticles(b.x + b.w / 2, b.y + 10, "#fb923c", 18, 190);
      spawnFloatingText(b.x + b.w / 2, b.y - 12, "BOSS HIT!", "#fde047");
      if (b.hp <= 0) {
        b.alive = false;
        score += 1000;
        sfx.portal();
        spawnParticles(b.x + b.w / 2, b.y + b.h / 2, "#f97316", 32, 240);
        spawnFloatingText(b.x + b.w / 2, b.y - 16, "BOSS DEFEATED! +1000", "#fde047");
        updateHud();
      }
    } else {
      damagePlayer(1);
    }
  }
}

function drawBoss() {
  if (!activeBoss || !activeBoss.alive) return;
  const b = activeBoss;
  ctx.save();
  ctx.fillStyle = b.hitFlash > 0 ? "#fef08a" : "#7f1d1d";
  ctx.fillRect(b.x, b.y + 12, b.w, b.h - 12);
  ctx.fillStyle = "#450a0a";
  ctx.fillRect(b.x + 8, b.y, b.w - 16, 20);
  // Glowing eyes
  ctx.fillStyle = "#facc15";
  ctx.shadowColor = "#f97316";
  ctx.shadowBlur = 10;
  ctx.fillRect(b.x + 14, b.y + 18, 10, 6);
  ctx.fillRect(b.x + 34, b.y + 18, 10, 6);
  ctx.shadowBlur = 0;
  // Boss HP bar
  const bw = 64;
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(b.x + b.w / 2 - bw / 2, b.y - 16, bw, 8);
  ctx.fillStyle = "#f43f5e";
  ctx.fillRect(b.x + b.w / 2 - bw / 2, b.y - 16, bw * (b.hp / b.maxHp), 8);
  ctx.restore();
}

function drawLevelBackdrop(t) {
  const theme = LEVELS[currentLevelIndex]?.theme;
  if (theme === "spire") return drawSpireBackdrop(t);
  if (theme === "castle") return drawCastleBackdrop(t);
  if (theme === "cave") return drawCaveBackdrop(t);
  if (theme === "forest") return drawForestBackdrop(t);
  return drawMenuBackdrop(t);
}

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
  updateFloatingTexts(dt);
  if (gameState === STATE.PLAYING) {
    updatePlatforms(dt);
    updatePlayer(dt);
    updateObstacles(dt);
    updateFallingRocks(dt);
    updateSwitches();
    updateKeysAndDoors();
    updateTraps();
    updateEnemies(dt);
    updateBoss(dt);
    updateProjectiles(dt);
    if (activePortal && rectsOverlap(player, activePortal)) {
      const deliveryBonus = getLevelReward(currentLevelIndex);
      score += deliveryBonus;
      levelScores[currentLevelIndex] = score;
      updateHud();
      sfx.portal();
      spawnParticles(activePortal.x + 25, activePortal.y + 38, currentLevelIndex === LEVELS.length - 1 ? "#fde047" : "#c084fc", 28, 220);
      spawnFloatingText(activePortal.x + 25, activePortal.y - 16, `+${deliveryBonus}`, "#fde047");
      if (currentLevelIndex === LEVELS.length - 1) {
        gameState = STATE.VICTORY;
        const totalItems = (inventory.herb || 0) + (inventory.star || 0) + (inventory.crystal || 0) + (inventory.rareCrystal || 0) + (inventory.ultimatePotion || 0);
        ui.victoryStats.textContent =
          `All 5 Realms Cleared! Final Score: ${score} (+${deliveryBonus} grand reward) | Items: ${totalItems} ` +
          `(Herbs: ${inventory.herb || 0}, Stars: ${inventory.star || 0}, Crystals: ${inventory.crystal || 0}, Rare: ${inventory.rareCrystal || 0}, Ultimate: ${inventory.ultimatePotion || 0})`;
        ui.overlayVictory.classList.remove("hidden");
      } else {
        gameState = STATE.LEVEL_COMPLETE;
        ui.lcTitle.textContent = `Level ${currentLevelIndex + 1} Cleared!`;
        ui.lcStats.textContent = `Final Score: ${score} (incl. +${deliveryBonus} reward) | Potions: ${collectedCount}/${totalIngredients}`;
        ui.overlayLevelComplete.classList.remove("hidden");
      }
    }
  }
}

function render() {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (shakeTimer > 0) {
    const mag = 5 * (shakeTimer / 0.25);
    ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
  }
  drawMenuBackdrop(worldTime);
  if (gameState !== STATE.MENU) {
    drawLevelBackdrop(worldTime);
    drawPlatforms();
    drawObstacles();
    drawSwitches();
    drawKeysAndDoors();
    drawTraps();
    drawFallingRocks();
    drawPortal();
    drawCollectibles();
    drawEnemies();
    drawBoss();
    drawProjectiles();
    drawPlayer();
    drawParticles();
    drawFloatingTexts();
  }
  ctx.restore();
  if (hitFlashTimer > 0) {
    ctx.fillStyle = `rgba(244, 63, 94, ${(hitFlashTimer / 0.2) * 0.28})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 1000 || 0, 0.05);
  lastTime = timestamp;
  update(dt);
  render();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
