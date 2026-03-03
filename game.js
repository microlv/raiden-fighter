const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayDesc = document.getElementById('overlay-desc');
const startBtn = document.getElementById('start-btn');

const W = canvas.width;
const H = canvas.height;

const keys = new Set();
let pointerDown = false;

const state = {
  running: false,
  score: 0,
  level: 1,
  lives: 3,
  cooldown: 0,
  autoFire: 0,
  spawnTimer: 0,
  enemySpeedBoost: 0,
  starOffset: 0,
};

const player = {
  x: W / 2,
  y: H - 90,
  w: 34,
  h: 44,
  speed: 320,
};

const bullets = [];
const enemies = [];
const enemyBullets = [];
const particles = [];

function resetGame() {
  state.score = 0;
  state.level = 1;
  state.lives = 3;
  state.cooldown = 0;
  state.autoFire = 0;
  state.spawnTimer = 0;
  state.enemySpeedBoost = 0;
  state.starOffset = 0;

  player.x = W / 2;
  player.y = H - 90;

  bullets.length = 0;
  enemies.length = 0;
  enemyBullets.length = 0;
  particles.length = 0;

  syncHUD();
}

function syncHUD() {
  scoreEl.textContent = state.score;
  livesEl.textContent = state.lives;
  levelEl.textContent = state.level;
}

function startGame() {
  resetGame();
  state.running = true;
  overlay.classList.remove('show');
}

function endGame() {
  state.running = false;
  overlayTitle.textContent = '任务失败';
  overlayDesc.textContent = `最终得分 ${state.score}。再来一局，把敌机打穿！`;
  startBtn.textContent = '重新开始';
  overlay.classList.add('show');
}

function levelUpCheck() {
  const nextLevel = 1 + Math.floor(state.score / 1200);
  if (nextLevel !== state.level) {
    state.level = nextLevel;
    state.enemySpeedBoost = (state.level - 1) * 20;
    syncHUD();
  }
}

function spawnEnemy() {
  const kind = Math.random();
  if (kind < 0.72) {
    enemies.push({
      type: 'light',
      x: 30 + Math.random() * (W - 60),
      y: -40,
      w: 30,
      h: 36,
      hp: 1,
      speed: 120 + state.enemySpeedBoost + Math.random() * 60,
      shootGap: 9999,
      shootCd: 0,
      score: 90,
    });
  } else if (kind < 0.94) {
    enemies.push({
      type: 'mid',
      x: 40 + Math.random() * (W - 80),
      y: -50,
      w: 42,
      h: 48,
      hp: 3,
      speed: 92 + state.enemySpeedBoost + Math.random() * 35,
      shootGap: 1.2,
      shootCd: Math.random() * 0.8,
      score: 260,
    });
  } else {
    enemies.push({
      type: 'elite',
      x: 50 + Math.random() * (W - 100),
      y: -72,
      w: 58,
      h: 66,
      hp: 9,
      speed: 75 + state.enemySpeedBoost * 0.65,
      shootGap: 0.58,
      shootCd: 0.3,
      score: 880,
    });
  }
}

function shoot() {
  bullets.push({ x: player.x - 8, y: player.y - 18, vy: -560 });
  bullets.push({ x: player.x + 8, y: player.y - 18, vy: -560 });
}

function enemyShoot(enemy) {
  enemyBullets.push({
    x: enemy.x,
    y: enemy.y + enemy.h / 2,
    vx: (player.x - enemy.x) * 0.3,
    vy: 220 + state.level * 26,
    r: enemy.type === 'elite' ? 5 : 4,
  });
}

function hitTest(a, b) {
  return (
    Math.abs(a.x - b.x) < (a.w + b.w) / 2 &&
    Math.abs(a.y - b.y) < (a.h + b.h) / 2
  );
}

function spark(x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 45 + Math.random() * 200;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.3 + Math.random() * 0.4,
      color,
      size: 1 + Math.random() * 2.8,
    });
  }
}

function damagePlayer() {
  state.lives -= 1;
  syncHUD();
  spark(player.x, player.y, '#7de2ff', 24);
  if (state.lives <= 0) {
    endGame();
  }
}

function update(dt) {
  if (!state.running) return;

  state.starOffset += 130 * dt;
  state.cooldown -= dt;
  state.autoFire -= dt;
  state.spawnTimer -= dt;

  if (state.spawnTimer <= 0) {
    spawnEnemy();
    const base = Math.max(0.22, 0.78 - state.level * 0.06);
    state.spawnTimer = base + Math.random() * 0.25;
  }

  let mx = 0;
  let my = 0;
  if (keys.has('ArrowLeft') || keys.has('a')) mx -= 1;
  if (keys.has('ArrowRight') || keys.has('d')) mx += 1;
  if (keys.has('ArrowUp') || keys.has('w')) my -= 1;
  if (keys.has('ArrowDown') || keys.has('s')) my += 1;

  const mag = Math.hypot(mx, my) || 1;
  player.x += (mx / mag) * player.speed * dt;
  player.y += (my / mag) * player.speed * dt;

  player.x = Math.max(player.w / 2, Math.min(W - player.w / 2, player.x));
  player.y = Math.max(player.h / 2, Math.min(H - player.h / 2, player.y));

  const shooting = keys.has(' ') || keys.has('j') || keys.has('k') || pointerDown;
  if (shooting && state.cooldown <= 0) {
    shoot();
    state.cooldown = 0.12;
  }

  bullets.forEach((b) => {
    b.y += b.vy * dt;
  });

  enemies.forEach((e) => {
    e.y += e.speed * dt;
    e.shootCd -= dt;
    if (e.shootCd <= 0) {
      enemyShoot(e);
      e.shootCd = e.shootGap;
      if (e.type === 'elite') {
        enemyBullets.push({ x: e.x - 12, y: e.y + 8, vx: -60, vy: 270, r: 4 });
        enemyBullets.push({ x: e.x + 12, y: e.y + 8, vx: 60, vy: 270, r: 4 });
      }
    }
  });

  enemyBullets.forEach((b) => {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  });

  particles.forEach((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.97;
    p.vy *= 0.97;
  });

  // bullet hit enemy
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    const bb = { x: b.x, y: b.y, w: 6, h: 12 };
    for (let j = enemies.length - 1; j >= 0; j--) {
      const e = enemies[j];
      if (hitTest(bb, e)) {
        bullets.splice(i, 1);
        e.hp -= 1;
        spark(b.x, b.y, '#59f1ff', 6);
        if (e.hp <= 0) {
          state.score += e.score;
          syncHUD();
          levelUpCheck();
          spark(e.x, e.y, e.type === 'elite' ? '#ff4f8b' : '#ffd166', e.type === 'elite' ? 32 : 16);
          enemies.splice(j, 1);
        }
        break;
      }
    }
  }

  // enemy bullet hit player
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const b = enemyBullets[i];
    if (Math.hypot(b.x - player.x, b.y - player.y) < 14 + b.r) {
      enemyBullets.splice(i, 1);
      damagePlayer();
      if (!state.running) return;
    }
  }

  // enemy collide / pass
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (hitTest(player, e)) {
      enemies.splice(i, 1);
      damagePlayer();
      if (!state.running) return;
      continue;
    }
    if (e.y > H + 100) {
      enemies.splice(i, 1);
      state.score = Math.max(0, state.score - 40);
      syncHUD();
    }
  }

  // cleanup
  for (let i = bullets.length - 1; i >= 0; i--) if (bullets[i].y < -20) bullets.splice(i, 1);
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const b = enemyBullets[i];
    if (b.y > H + 20 || b.x < -30 || b.x > W + 30) enemyBullets.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0) particles.splice(i, 1);
}

function drawShip(x, y, w, h, color, isEnemy = false) {
  ctx.save();
  ctx.translate(x, y);

  ctx.beginPath();
  if (!isEnemy) {
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(w / 2, h / 2);
    ctx.lineTo(0, h / 3);
    ctx.lineTo(-w / 2, h / 2);
  } else {
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w / 2, -h / 2);
    ctx.lineTo(0, -h / 4);
    ctx.lineTo(-w / 2, -h / 2);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-2, -h / 5, 4, h / 3);

  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, W, H);

  // Starfield
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 95; i++) {
    const x = (i * 53) % W;
    const y = (i * 137 + state.starOffset) % H;
    const s = (i % 4 === 0 ? 1.8 : 1);
    ctx.globalAlpha = i % 4 === 0 ? 0.7 : 0.32;
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;

  drawShip(player.x, player.y, player.w, player.h, '#72ecff');

  bullets.forEach((b) => {
    ctx.fillStyle = '#8ff7ff';
    ctx.fillRect(b.x - 2, b.y - 10, 4, 12);
    ctx.fillStyle = '#eaffff';
    ctx.fillRect(b.x - 1, b.y - 12, 2, 5);
  });

  enemies.forEach((e) => {
    const color = e.type === 'elite' ? '#ff4f8b' : e.type === 'mid' ? '#ffc34f' : '#ff7a5c';
    drawShip(e.x, e.y, e.w, e.h, color, true);

    if (e.hp > 1) {
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(e.x - 16, e.y - e.h / 2 - 9, 32, 4);
      ctx.fillStyle = '#fff';
      ctx.fillRect(e.x - 16, e.y - e.h / 2 - 9, (32 * e.hp) / (e.type === 'elite' ? 9 : 3), 4);
    }
  });

  enemyBullets.forEach((b) => {
    ctx.beginPath();
    ctx.fillStyle = '#ff92b8';
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  });

  particles.forEach((p) => {
    ctx.globalAlpha = Math.max(0, p.life * 1.8);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  });
  ctx.globalAlpha = 1;
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.035, (now - last) / 1000);
  last = now;

  update(dt);
  render();

  requestAnimationFrame(loop);
}

window.addEventListener('keydown', (e) => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if ([
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    ' ',
    'w',
    'a',
    's',
    'd',
    'j',
    'k',
  ].includes(key)) {
    e.preventDefault();
  }
  keys.add(key);
});

window.addEventListener('keyup', (e) => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  keys.delete(key);
});

canvas.addEventListener('pointerdown', (e) => {
  pointerDown = true;
  movePlayerByPointer(e);
});

canvas.addEventListener('pointermove', (e) => {
  if (pointerDown) movePlayerByPointer(e);
});

window.addEventListener('pointerup', () => {
  pointerDown = false;
});

function movePlayerByPointer(e) {
  const rect = canvas.getBoundingClientRect();
  const sx = W / rect.width;
  const sy = H / rect.height;
  player.x = (e.clientX - rect.left) * sx;
  player.y = (e.clientY - rect.top) * sy;
}

startBtn.addEventListener('click', () => {
  overlayTitle.textContent = '准备起飞';
  overlayDesc.textContent = 'WASD / 方向键移动，J/K/空格发射，躲子弹，打爆敌机！';
  startBtn.textContent = '开始游戏';
  startGame();
});

syncHUD();
render();
requestAnimationFrame(loop);
