(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreLabel = document.getElementById('score');
  const healthLabel = document.getElementById('health');
  const hud = document.getElementById('hud');
  const startScreen = document.getElementById('startScreen');
  const gameOverScreen = document.getElementById('gameOverScreen');
  const finalScore = document.getElementById('finalScore');

  let width = 0;
  let height = 0;
  let lastTime = 0;
  let spawnTimer = 0;
  let shotTimer = 0;
  let score = 0;
  let state = 'menu';
  let player;
  let enemies = [];
  let bullets = [];
  let particles = [];
  let stars = [];

  const pointer = { x: 0, y: 0, active: false };

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (!player) {
      player = { x: width / 2, y: height - 110, radius: 18, health: 3, cooldown: 0 };
      pointer.x = player.x;
      pointer.y = player.y;
    }
    stars = Array.from({ length: 70 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 1.8 + 0.4,
      speed: Math.random() * 24 + 8
    }));
  }

  function resetGame() {
    score = 0;
    enemies = [];
    bullets = [];
    particles = [];
    spawnTimer = 0;
    shotTimer = 0;
    player.x = width / 2;
    player.y = height - 110;
    player.health = 3;
    player.cooldown = 0;
    pointer.x = player.x;
    pointer.y = player.y;
    scoreLabel.textContent = '0';
    healthLabel.textContent = '3';
  }

  function startGame() {
    resetGame();
    state = 'playing';
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    hud.classList.remove('hidden');
  }

  function endGame() {
    state = 'gameover';
    finalScore.textContent = String(score);
    gameOverScreen.classList.remove('hidden');
    hud.classList.add('hidden');
  }

  function spawnEnemy() {
    const radius = 16 + Math.random() * 8;
    enemies.push({
      x: radius + Math.random() * Math.max(1, width - radius * 2),
      y: -30,
      radius,
      speed: 55 + Math.random() * 65 + score * 0.08,
      drift: (Math.random() - 0.5) * 70,
      phase: Math.random() * Math.PI * 2
    });
  }

  function burst(x, y, color, count = 10) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 150;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: 2 + Math.random() * 3,
        color
      });
    }
  }

  function update(dt) {
    for (const star of stars) {
      star.y += star.speed * dt;
      if (star.y > height + 4) {
        star.y = -4;
        star.x = Math.random() * width;
      }
    }

    if (state !== 'playing') {
      return;
    }

    const follow = 1 - Math.pow(0.0008, dt);
    player.x += (pointer.x - player.x) * follow;
    player.y += (pointer.y - player.y) * follow;
    player.x = Math.max(player.radius, Math.min(width - player.radius, player.x));
    player.y = Math.max(height * 0.35, Math.min(height - player.radius - 24, player.y));

    spawnTimer -= dt;
    shotTimer -= dt;
    if (spawnTimer <= 0) {
      spawnEnemy();
      spawnTimer = Math.max(0.28, 0.9 - score * 0.002);
    }

    if (shotTimer <= 0) {
      bullets.push({ x: player.x, y: player.y - 24, vy: -520, radius: 4 });
      shotTimer = 0.32;
    }

    for (const bullet of bullets) {
      bullet.y += bullet.vy * dt;
    }
    bullets = bullets.filter((bullet) => bullet.y > -20);

    for (const enemy of enemies) {
      enemy.phase += dt * 3;
      enemy.y += enemy.speed * dt;
      enemy.x += Math.sin(enemy.phase) * enemy.drift * dt;
      enemy.x = Math.max(enemy.radius, Math.min(width - enemy.radius, enemy.x));
    }

    for (const bullet of bullets) {
      for (const enemy of enemies) {
        if (enemy.dead || bullet.dead) {
          continue;
        }
        const dx = bullet.x - enemy.x;
        const dy = bullet.y - enemy.y;
        if (dx * dx + dy * dy < (bullet.radius + enemy.radius) ** 2) {
          bullet.dead = true;
          enemy.dead = true;
          score += 10;
          scoreLabel.textContent = String(score);
          burst(enemy.x, enemy.y, '#67e8f9');
        }
      }
    }
    bullets = bullets.filter((bullet) => !bullet.dead);

    for (const enemy of enemies) {
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      if (!enemy.dead && dx * dx + dy * dy < (player.radius + enemy.radius) ** 2) {
        enemy.dead = true;
        player.health -= 1;
        healthLabel.textContent = String(Math.max(0, player.health));
        burst(player.x, player.y, '#fb7185', 18);
      }
      if (enemy.y > height + enemy.radius) {
        enemy.dead = true;
        player.health -= 1;
        healthLabel.textContent = String(Math.max(0, player.health));
      }
    }
    enemies = enemies.filter((enemy) => !enemy.dead);

    for (const particle of particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= Math.pow(0.05, dt);
      particle.vy *= Math.pow(0.05, dt);
      particle.life -= dt;
    }
    particles = particles.filter((particle) => particle.life > 0);

    if (player.health <= 0) {
      endGame();
    }
  }

  function drawShip(x, y, radius, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -radius * 1.35);
    ctx.lineTo(radius, radius);
    ctx.lineTo(0, radius * 0.55);
    ctx.lineTo(-radius, radius);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const background = ctx.createRadialGradient(width / 2, height * 0.2, 0, width / 2, height * 0.2, height);
    background.addColorStop(0, '#17224a');
    background.addColorStop(1, '#070b18');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);

    for (const star of stars) {
      ctx.globalAlpha = 0.35 + star.size / 3;
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(star.x, star.y, star.size, star.size * 2);
    }
    ctx.globalAlpha = 1;

    for (const bullet of bullets) {
      ctx.save();
      ctx.shadowColor = '#67e8f9';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#a5f3fc';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const enemy of enemies) {
      drawShip(enemy.x, enemy.y, enemy.radius, '#fb7185');
    }

    if (state !== 'gameover') {
      drawShip(player.x, player.y, player.radius, '#67e8f9');
    }

    for (const particle of particles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    }
    ctx.globalAlpha = 1;
  }

  function frame(time) {
    const dt = Math.min((time - lastTime) / 1000 || 0, 0.033);
    lastTime = time;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  function movePointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
  }

  canvas.addEventListener('pointerdown', (event) => {
    pointer.active = true;
    canvas.setPointerCapture(event.pointerId);
    movePointer(event);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer.active || event.pointerType === 'mouse') {
      movePointer(event);
    }
  });
  canvas.addEventListener('pointerup', () => {
    pointer.active = false;
  });

  document.getElementById('startButton').addEventListener('click', startGame);
  document.getElementById('restartButton').addEventListener('click', startGame);
  window.addEventListener('resize', resize);

  resize();
  requestAnimationFrame(frame);
})();
