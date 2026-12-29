(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const ui = {
    hud: document.getElementById('hud'),
    score: document.getElementById('score'),
    best: document.getElementById('bestLabel'),
    wave: document.getElementById('waveLabel'),
    combo: document.getElementById('comboLabel'),
    healthFill: document.getElementById('healthFill'),
    startScreen: document.getElementById('startScreen'),
    startBest: document.getElementById('startBest'),
    upgradeScreen: document.getElementById('upgradeScreen'),
    upgradeWave: document.getElementById('upgradeWave'),
    upgradeCards: document.getElementById('upgradeCards'),
    pauseScreen: document.getElementById('pauseScreen'),
    gameOverScreen: document.getElementById('gameOverScreen'),
    finalScore: document.getElementById('finalScore'),
    finalWave: document.getElementById('finalWave'),
    finalBest: document.getElementById('finalBest'),
    soundButton: document.getElementById('soundButton')
  };

  const TAU = Math.PI * 2;
  const STORAGE_KEY = 'neon-nova-save-v1';
  const upgradeDefs = [
    { id: 'damage', icon: '✦', name: 'Hasar', desc: 'Mermi hasarı +0.5', max: 5 },
    { id: 'fireRate', icon: '»', name: 'Ateş Hızı', desc: 'Ateş aralığı %12 kısalır', max: 5 },
    { id: 'multishot', icon: '⋔', name: 'Çoklu Ateş', desc: 'Bir mermi daha eklenir', max: 4 },
    { id: 'speed', icon: '↗', name: 'Manevra', desc: 'Geminin hareket hızı artar', max: 5 },
    { id: 'shield', icon: '◇', name: 'Kalkan', desc: 'Maksimum can +1 ve can yenilenir', max: 4 },
    { id: 'magnet', icon: '◎', name: 'Mıknatıs', desc: 'Enerji toplama alanı büyür', max: 4 },
    { id: 'crit', icon: '✧', name: 'Kritik', desc: 'Kritik vuruş şansı %8 artar', max: 5 },
    { id: 'pierce', icon: '↟', name: 'Delici', desc: 'Mermiler bir düşmandan daha geçer', max: 3 }
  ];
  const saved = loadSave();
  const game = {
    mode: 'menu',
    score: 0,
    best: saved.best,
    wave: 1,
    combo: 1,
    comboTimer: 0,
    spawnLeft: 0,
    spawnTimer: 0,
    waveBanner: 0,
    shake: 0,
    time: 0
  };

  let width = 0;
  let height = 0;
  let lastTime = 0;
  let player = null;
  let enemies = [];
  let bullets = [];
  let enemyBullets = [];
  let particles = [];
  let pickups = [];
  let floaters = [];
  let stars = [];
  let nebulae = [];
  let upgradeLevels = {};
  let audioCtx = null;
  let soundOn = saved.sound;
  const pointer = { x: 0, y: 0, active: false };
  const keys = new Set();

  function loadSave() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return { best: Number(value.best) || 0, sound: value.sound !== false };
    } catch {
      return { best: 0, sound: true };
    }
  }

  function saveGame() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ best: game.best, sound: soundOn }));
    } catch {
      return;
    }
  }

  function resetUpgrades() {
    upgradeLevels = Object.fromEntries(upgradeDefs.map((definition) => [definition.id, 0]));
  }

  function createPlayer() {
    return {
      x: width / 2,
      y: height - 104,
      tx: width / 2,
      ty: height - 104,
      radius: 16,
      health: 3,
      maxHealth: 3,
      fireTimer: 0,
      invulnerable: 0
    };
  }

  function getStats() {
    return {
      damage: 1 + upgradeLevels.damage * 0.5,
      fireInterval: Math.max(0.09, 0.34 * Math.pow(0.88, upgradeLevels.fireRate)),
      shots: 1 + upgradeLevels.multishot,
      speed: 430 * (1 + upgradeLevels.speed * 0.12),
      magnet: 90 + upgradeLevels.magnet * 70,
      crit: 0.05 + upgradeLevels.crit * 0.08,
      pierce: upgradeLevels.pierce
    };
  }

  function initBackground() {
    const starCount = Math.max(55, Math.min(150, Math.floor((width * height) / 8500)));
    stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 0.5 + Math.random() * 1.8,
      speed: 10 + Math.random() * 42,
      alpha: 0.25 + Math.random() * 0.65
    }));
    nebulae = [
      { x: width * 0.18, y: height * 0.2, radius: width * 0.55, color: '34, 211, 238', phase: 0 },
      { x: width * 0.85, y: height * 0.42, radius: width * 0.48, color: '129, 140, 248', phase: 2 },
      { x: width * 0.45, y: height * 0.85, radius: width * 0.62, color: '244, 114, 182', phase: 4 }
    ];
  }

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    initBackground();
    if (!player) {
      player = createPlayer();
      pointer.x = player.x;
      pointer.y = player.y;
    } else {
      player.x = Math.max(player.radius, Math.min(width - player.radius, player.x));
      player.y = Math.max(height * 0.25, Math.min(height - player.radius - 70, player.y));
      player.tx = Math.max(player.radius, Math.min(width - player.radius, player.tx));
      player.ty = Math.max(height * 0.25, Math.min(height - player.radius - 70, player.ty));
    }
  }

  function hideOverlays() {
    ui.startScreen.classList.add('hidden');
    ui.upgradeScreen.classList.add('hidden');
    ui.pauseScreen.classList.add('hidden');
    ui.gameOverScreen.classList.add('hidden');
  }

  function startGame() {
    ensureAudio();
    resetUpgrades();
    player = createPlayer();
    pointer.x = player.x;
    pointer.y = player.y;
    pointer.active = false;
    enemies = [];
    bullets = [];
    enemyBullets = [];
    particles = [];
    pickups = [];
    floaters = [];
    game.score = 0;
    game.combo = 1;
    game.comboTimer = 0;
    game.shake = 0;
    hideOverlays();
    ui.hud.classList.remove('hidden');
    startWave(1);
  }

  function startWave(number) {
    game.wave = number;
    game.mode = 'playing';
    game.spawnLeft = number % 5 === 0 ? 4 + Math.floor(number / 2) : 5 + number * 2;
    game.spawnTimer = 0.45;
    game.waveBanner = 1.8;
    if (number % 5 === 0) {
      spawnEnemy('boss');
    }
    updateHUD();
  }

  function completeWave() {
    if (game.mode !== 'playing') {
      return;
    }
    game.score += game.wave * 25;
    game.best = Math.max(game.best, game.score);
    bullets = [];
    enemyBullets = [];
    saveGame();
    const choices = getUpgradeChoices();
    if (!choices.length) {
      startWave(game.wave + 1);
      return;
    }
    game.mode = 'upgrade';
    showUpgrades(choices);
    updateHUD();
  }

  function getUpgradeChoices() {
    const available = upgradeDefs.filter((definition) => upgradeLevels[definition.id] < definition.max);
    for (let i = available.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [available[i], available[j]] = [available[j], available[i]];
    }
    return available.slice(0, 3);
  }

  function showUpgrades(choices) {
    ui.upgradeWave.textContent = String(game.wave);
    ui.upgradeCards.replaceChildren();
    for (const definition of choices) {
      const button = document.createElement('button');
      const level = upgradeLevels[definition.id];
      button.type = 'button';
      button.className = 'upgrade-card';
      button.innerHTML = `<span class="upgrade-icon">${definition.icon}</span><span class="upgrade-name">${definition.name}</span><span class="upgrade-desc">${definition.desc}</span><span class="upgrade-level">Seviye ${level + 1}/${definition.max}</span>`;
      button.addEventListener('click', () => chooseUpgrade(definition.id));
      ui.upgradeCards.append(button);
    }
    ui.upgradeScreen.classList.remove('hidden');
  }

  function chooseUpgrade(id) {
    if (game.mode !== 'upgrade' || upgradeLevels[id] >= upgradeDefs.find((definition) => definition.id === id).max) {
      return;
    }
    ensureAudio();
    upgradeLevels[id] += 1;
    if (id === 'shield') {
      player.maxHealth += 1;
      player.health = Math.min(player.maxHealth, player.health + 1);
    }
    playSound('upgrade');
    ui.upgradeScreen.classList.add('hidden');
    startWave(game.wave + 1);
  }

  function endGame() {
    game.mode = 'gameover';
    game.best = Math.max(game.best, game.score);
    saveGame();
    ui.finalScore.textContent = String(game.score);
    ui.finalWave.textContent = String(game.wave);
    ui.finalBest.textContent = String(game.best);
    ui.startBest.textContent = String(game.best);
    ui.gameOverScreen.classList.remove('hidden');
    ui.hud.classList.add('hidden');
    playSound('gameover');
  }

  function togglePause() {
    if (game.mode === 'playing') {
      game.mode = 'paused';
      pointer.active = false;
      ui.pauseScreen.classList.remove('hidden');
    } else if (game.mode === 'paused') {
      game.mode = 'playing';
      ui.pauseScreen.classList.add('hidden');
      lastTime = performance.now();
    }
  }

  function updateHUD() {
    if (game.score > game.best) {
      game.best = game.score;
    }
    const health = player ? Math.max(0, player.health) : 3;
    const maxHealth = player ? player.maxHealth : 3;
    ui.score.textContent = String(game.score);
    ui.best.textContent = String(game.best);
    ui.wave.textContent = `Dalga ${game.wave}`;
    ui.combo.textContent = `x${game.combo}`;
    ui.healthFill.style.width = `${Math.max(0, Math.min(100, (health / maxHealth) * 100))}%`;
    ui.healthFill.classList.toggle('low', health / maxHealth <= 0.34);
  }

  function ensureAudio() {
    if (!soundOn) {
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return;
    }
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playSound(kind) {
    if (!soundOn || !audioCtx) {
      return;
    }
    const sounds = {
      shoot: [520, 0.05, 'square', 0.018],
      hit: [190, 0.06, 'sawtooth', 0.025],
      explosion: [95, 0.18, 'sawtooth', 0.05],
      hurt: [120, 0.24, 'square', 0.07],
      upgrade: [660, 0.24, 'sine', 0.07],
      gameover: [110, 0.55, 'sawtooth', 0.07],
      enemyShoot: [240, 0.07, 'triangle', 0.015]
    };
    const sound = sounds[kind];
    if (!sound) {
      return;
    }
    const [frequency, duration, type, volume] = sound;
    const now = audioCtx.currentTime;
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, frequency * 0.62), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(audioCtx.destination);
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  function updateSoundButton() {
    ui.soundButton.textContent = `Ses: ${soundOn ? 'Açık' : 'Kapalı'}`;
  }

  function burst(x, y, color, count = 10, force = 1) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TAU;
      const speed = (35 + Math.random() * 155) * force;
      const life = 0.3 + Math.random() * 0.45;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size: 1.5 + Math.random() * 3.5,
        color
      });
    }
  }

  function addFloater(x, y, text, color = '#a5f3fc') {
    floaters.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  function damagePlayer(amount) {
    if (game.mode !== 'playing' || player.invulnerable > 0) {
      return;
    }
    player.health -= amount;
    player.invulnerable = 1.05;
    game.shake = 15;
    burst(player.x, player.y, '#fb7185', 20, 1.2);
    playSound('hurt');
    updateHUD();
    if (player.health <= 0) {
      endGame();
    }
  }

  function spawnEnemy(type) {
    if (type === 'boss') {
      const health = 26 + game.wave * 7;
      enemies.push({
        type,
        x: width / 2,
        y: -50,
        radius: 46,
        health,
        maxHealth: health,
        speed: 55,
        drift: 0,
        phase: 0,
        fireTimer: 1.2,
        value: 500,
        color: '#f43f5e',
        hitFlash: 0,
        dead: false
      });
      return;
    }
    const types = {
      drone: { radius: 14, health: 1 + game.wave * 0.12, speed: 70 + game.wave * 4, drift: 55, value: 10, color: '#fb7185' },
      zig: { radius: 15, health: 1.4 + game.wave * 0.14, speed: 84 + game.wave * 4, drift: 135, value: 15, color: '#f472b6' },
      tank: { radius: 23, health: 4 + game.wave * 0.45, speed: 42 + game.wave * 3, drift: 35, value: 30, color: '#fbbf24' },
      shooter: { radius: 17, health: 2 + game.wave * 0.2, speed: 58 + game.wave * 3, drift: 70, value: 25, color: '#a78bfa' }
    };
    const config = types[type] || types.drone;
    const health = config.health;
    enemies.push({
      type,
      x: config.radius + Math.random() * Math.max(1, width - config.radius * 2),
      y: -config.radius,
      radius: config.radius,
      health,
      maxHealth: health,
      speed: config.speed,
      drift: config.drift,
      phase: Math.random() * TAU,
      fireTimer: 0.8 + Math.random(),
      holdY: type === 'tank' ? height * 0.22 : type === 'shooter' ? height * 0.34 : 0,
      holdTimer: 3.5 + Math.random() * 2,
      value: config.value,
      color: config.color,
      hitFlash: 0,
      dead: false
    });
  }

  function chooseEnemyType() {
    const roll = Math.random();
    if (game.wave >= 4 && roll > 0.56 && roll < 0.76) {
      return 'shooter';
    }
    if (game.wave >= 3 && roll >= 0.76) {
      return 'tank';
    }
    if (game.wave >= 2 && roll < 0.28) {
      return 'zig';
    }
    return 'drone';
  }

  function firePlayer() {
    const stats = getStats();
    let target = null;
    let nearest = Infinity;
    for (const enemy of enemies) {
      if (enemy.dead) {
        continue;
      }
      const distance = (enemy.x - player.x) ** 2 + (enemy.y - player.y) ** 2;
      if (distance < nearest) {
        nearest = distance;
        target = enemy;
      }
    }
    const baseAngle = target ? Math.atan2(target.y - player.y, target.x - player.x) : -Math.PI / 2;
    const critical = Math.random() < stats.crit;
    for (let i = 0; i < stats.shots; i += 1) {
      const angle = baseAngle + (i - (stats.shots - 1) / 2) * 0.11;
      bullets.push({
        x: player.x + Math.cos(angle) * 20,
        y: player.y + Math.sin(angle) * 20,
        vx: Math.cos(angle) * 560,
        vy: Math.sin(angle) * 560,
        radius: 4,
        damage: stats.damage * (critical ? 2 : 1),
        crit: critical,
        pierce: stats.pierce,
        dead: false
      });
    }
    playSound('shoot');
  }

  function enemyShoot(enemy) {
    const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
    const speed = 170 + game.wave * 5;
    enemyBullets.push({
      x: enemy.x,
      y: enemy.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 5,
      life: 7,
      dead: false
    });
    playSound('enemyShoot');
  }

  function bossShoot(enemy) {
    const count = 10 + Math.min(6, Math.floor(game.wave / 2));
    const speed = 145 + game.wave * 4;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * TAU + enemy.phase * 0.2;
      enemyBullets.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 6,
        life: 8,
        dead: false
      });
    }
    playSound('enemyShoot');
  }

  function killEnemy(enemy) {
    if (enemy.dead) {
      return;
    }
    enemy.dead = true;
    game.combo = game.comboTimer > 0 ? Math.min(8, game.combo + 1) : 1;
    game.comboTimer = 2.4;
    const points = enemy.value * game.combo;
    game.score += points;
    addFloater(enemy.x, enemy.y, `+${points}`, enemy.crit ? '#fbbf24' : '#a5f3fc');
    burst(enemy.x, enemy.y, enemy.color, enemy.type === 'boss' ? 42 : 14, enemy.type === 'boss' ? 1.8 : 1);
    if (enemy.type === 'boss') {
      game.shake = 22;
      for (let i = 0; i < 12; i += 1) {
        pickups.push({ x: enemy.x, y: enemy.y, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220, phase: Math.random() * TAU, type: i === 0 ? 'heart' : 'gem', dead: false });
      }
    } else if (Math.random() < 0.28) {
      pickups.push({ x: enemy.x, y: enemy.y, vx: 0, vy: 35, phase: Math.random() * TAU, type: Math.random() < 0.08 ? 'heart' : 'gem', dead: false });
    }
    playSound('explosion');
  }

  function updateBackground(dt) {
    game.time += dt;
    for (const star of stars) {
      star.y += (star.speed + game.wave * 2) * dt;
      if (star.y > height + 4) {
        star.y = -4;
        star.x = Math.random() * width;
      }
    }
  }

  function updatePlayer(dt) {
    const stats = getStats();
    let horizontal = 0;
    let vertical = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) horizontal -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) horizontal += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) vertical -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) vertical += 1;
    if (horizontal || vertical) {
      player.tx += horizontal * stats.speed * dt;
      player.ty += vertical * stats.speed * dt;
    }
    player.tx = Math.max(player.radius, Math.min(width - player.radius, player.tx));
    player.ty = Math.max(height * 0.25, Math.min(height - player.radius - 70, player.ty));
    const dx = player.tx - player.x;
    const dy = player.ty - player.y;
    const distance = Math.hypot(dx, dy);
    const step = stats.speed * dt;
    if (distance > step && distance > 0) {
      player.x += (dx / distance) * step;
      player.y += (dy / distance) * step;
    } else {
      player.x = player.tx;
      player.y = player.ty;
    }
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.fireTimer -= dt;
    if (player.fireTimer <= 0) {
      firePlayer();
      player.fireTimer = stats.fireInterval;
    }
  }

  function updateSpawning(dt) {
    if (game.spawnLeft <= 0) {
      return;
    }
    game.spawnTimer -= dt;
    if (game.spawnTimer > 0) {
      return;
    }
    spawnEnemy(chooseEnemyType());
    game.spawnLeft -= 1;
    game.spawnTimer = Math.max(0.18, 0.72 - game.wave * 0.025) * (0.75 + Math.random() * 0.5);
  }

  function updateBullets(dt) {
    for (const bullet of bullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (bullet.x < -30 || bullet.x > width + 30 || bullet.y < -30 || bullet.y > height + 30) {
        bullet.dead = true;
      }
    }
    for (const bullet of bullets) {
      if (bullet.dead) {
        continue;
      }
      for (const enemy of enemies) {
        if (enemy.dead) {
          continue;
        }
        const dx = bullet.x - enemy.x;
        const dy = bullet.y - enemy.y;
        if (dx * dx + dy * dy < (bullet.radius + enemy.radius) ** 2) {
          enemy.health -= bullet.damage;
          enemy.hitFlash = 0.12;
          enemy.crit = bullet.crit;
          burst(bullet.x, bullet.y, bullet.crit ? '#fbbf24' : '#a5f3fc', bullet.crit ? 8 : 4, 0.7);
          playSound('hit');
          if (enemy.health <= 0) {
            killEnemy(enemy);
          }
          if (bullet.pierce > 0) {
            bullet.pierce -= 1;
          } else {
            bullet.dead = true;
          }
          break;
        }
      }
    }
    bullets = bullets.filter((bullet) => !bullet.dead);
    enemies = enemies.filter((enemy) => !enemy.dead);
  }

  function updateEnemies(dt) {
    for (const enemy of enemies) {
      enemy.phase += dt * (enemy.type === 'boss' ? 1.4 : 3);
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      enemy.fireTimer -= dt;
      if (enemy.type === 'boss') {
        if (enemy.y < 112) {
          enemy.y += enemy.speed * dt;
        } else {
          enemy.x += Math.sin(enemy.phase) * 82 * dt;
          enemy.y = 112 + Math.sin(enemy.phase * 0.7) * 18;
        }
        if (enemy.fireTimer <= 0) {
          bossShoot(enemy);
          enemy.fireTimer = Math.max(0.62, 1.45 - game.wave * 0.05);
        }
      } else if (enemy.holdY && enemy.y >= enemy.holdY && enemy.holdTimer > 0) {
        enemy.holdTimer -= dt;
        enemy.x += enemy.drift * dt;
        if (enemy.fireTimer <= 0) {
          enemyShoot(enemy);
          enemy.fireTimer = Math.max(0.75, 1.8 - game.wave * 0.06);
        }
        if (enemy.holdTimer <= 0) {
          enemy.holdY = 0;
        }
      } else {
        enemy.y += enemy.speed * dt;
        enemy.x += Math.sin(enemy.phase) * enemy.drift * dt;
        if (enemy.holdY && enemy.y >= enemy.holdY) {
          enemy.y = enemy.holdY;
        }
      }
      enemy.x = Math.max(enemy.radius, Math.min(width - enemy.radius, enemy.x));
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      if (dx * dx + dy * dy < (player.radius + enemy.radius) ** 2) {
        if (enemy.type !== 'boss') {
          enemy.dead = true;
          burst(enemy.x, enemy.y, enemy.color, 10);
        }
        damagePlayer(1);
      }
      if (enemy.type !== 'boss' && enemy.y > height + enemy.radius) {
        enemy.dead = true;
        damagePlayer(1);
      }
      if (game.mode !== 'playing') {
        break;
      }
    }
    enemies = enemies.filter((enemy) => !enemy.dead);
  }

  function updateEnemyBullets(dt) {
    for (const bullet of enemyBullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < -40 || bullet.x > width + 40 || bullet.y < -40 || bullet.y > height + 40) {
        bullet.dead = true;
      }
      const dx = player.x - bullet.x;
      const dy = player.y - bullet.y;
      if (!bullet.dead && dx * dx + dy * dy < (player.radius + bullet.radius) ** 2) {
        bullet.dead = true;
        damagePlayer(1);
      }
    }
    enemyBullets = enemyBullets.filter((bullet) => !bullet.dead);
  }

  function updatePickups(dt) {
    const stats = getStats();
    for (const pickup of pickups) {
      pickup.phase += dt * 4;
      pickup.x += pickup.vx * dt;
      pickup.y += pickup.vy * dt;
      pickup.vx *= Math.pow(0.12, dt);
      pickup.vy *= Math.pow(0.12, dt);
      const dx = player.x - pickup.x;
      const dy = player.y - pickup.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < stats.magnet) {
        pickup.x += (dx / distance) * 300 * dt;
        pickup.y += (dy / distance) * 300 * dt;
      }
      if (distance < player.radius + 12) {
        pickup.dead = true;
        if (pickup.type === 'heart') {
          player.health = Math.min(player.maxHealth, player.health + 1);
          addFloater(player.x, player.y - 28, '+1 Can', '#86efac');
        } else {
          game.score += 5;
          addFloater(pickup.x, pickup.y, '+5', '#67e8f9');
        }
        burst(pickup.x, pickup.y, pickup.type === 'heart' ? '#86efac' : '#67e8f9', 6, 0.6);
      }
    }
    pickups = pickups.filter((pickup) => !pickup.dead);
  }

  function updateParticles(dt) {
    for (const particle of particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= Math.pow(0.05, dt);
      particle.vy *= Math.pow(0.05, dt);
      particle.life -= dt;
    }
    particles = particles.filter((particle) => particle.life > 0);
    for (const floater of floaters) {
      floater.y -= 34 * dt;
      floater.life -= dt;
    }
    floaters = floaters.filter((floater) => floater.life > 0);
  }

  function update(dt) {
    updateBackground(dt);
    if (game.mode !== 'playing') {
      updateParticles(dt);
      return;
    }
    game.waveBanner = Math.max(0, game.waveBanner - dt);
    game.shake = Math.max(0, game.shake - dt * 34);
    if (game.comboTimer > 0) {
      game.comboTimer -= dt;
      if (game.comboTimer <= 0) {
        game.combo = 1;
      }
    }
    updatePlayer(dt);
    updateSpawning(dt);
    updateBullets(dt);
    updateEnemies(dt);
    updateEnemyBullets(dt);
    updatePickups(dt);
    updateParticles(dt);
    updateHUD();
    if (game.mode === 'playing' && game.spawnLeft === 0 && enemies.length === 0) {
      completeWave();
    }
  }

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#101a38');
    gradient.addColorStop(0.55, '#070b18');
    gradient.addColorStop(1, '#040713');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    for (const nebula of nebulae) {
      const x = nebula.x + Math.sin(game.time * 0.08 + nebula.phase) * 28;
      const y = nebula.y + Math.cos(game.time * 0.06 + nebula.phase) * 20;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, nebula.radius);
      glow.addColorStop(0, `rgba(${nebula.color}, 0.12)`);
      glow.addColorStop(1, `rgba(${nebula.color}, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(x - nebula.radius, y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
    }
    for (const star of stars) {
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(star.x, star.y, star.size, star.size * 2.2);
    }
    ctx.globalAlpha = 1;
  }

  function drawShip(x, y, radius, color, enemy = false, rotation = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.shadowColor = color;
    ctx.shadowBlur = 20;
    ctx.fillStyle = color;
    ctx.beginPath();
    if (enemy) {
      ctx.moveTo(0, radius * 1.2);
      ctx.lineTo(-radius, -radius * 0.8);
      ctx.lineTo(0, -radius * 0.35);
      ctx.lineTo(radius, -radius * 0.8);
    } else {
      ctx.moveTo(0, -radius * 1.35);
      ctx.lineTo(radius, radius);
      ctx.lineTo(0, radius * 0.55);
      ctx.lineTo(-radius, radius);
    }
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.beginPath();
    ctx.arc(0, enemy ? radius * 0.15 : -radius * 0.25, radius * 0.22, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer() {
    if (!player || game.mode === 'gameover') {
      return;
    }
    if (player.invulnerable > 0 && Math.floor(game.time * 18) % 2 === 0) {
      return;
    }
    const flicker = 8 + Math.sin(game.time * 28) * 5;
    const flame = ctx.createLinearGradient(0, player.y + 8, 0, player.y + 48 + flicker);
    flame.addColorStop(0, 'rgba(165, 243, 252, 0.95)');
    flame.addColorStop(1, 'rgba(129, 140, 248, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(player.x - 7, player.y + 10);
    ctx.lineTo(player.x, player.y + 42 + flicker);
    ctx.lineTo(player.x + 7, player.y + 10);
    ctx.closePath();
    ctx.fill();
    drawShip(player.x, player.y, player.radius, '#67e8f9');
    if (upgradeLevels.shield > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(103, 232, 249, ${0.25 + upgradeLevels.shield * 0.1})`;
      ctx.lineWidth = 2;
      ctx.shadowColor = '#67e8f9';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius + 10 + Math.sin(game.time * 4) * 2, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEnemy(enemy) {
    const rotation = enemy.type === 'boss' ? game.time * 0.35 : Math.sin(enemy.phase) * 0.18;
    drawShip(enemy.x, enemy.y, enemy.radius, enemy.color, true, rotation);
    if (enemy.hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = enemy.hitFlash * 6;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.radius * 0.8, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    if (enemy.type === 'boss') {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(enemy.x, enemy.y, enemy.radius + 12 + Math.sin(game.time * 3) * 3, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    if (enemy.type === 'boss' || enemy.maxHealth > 2) {
      const barWidth = enemy.radius * 2;
      const ratio = Math.max(0, enemy.health / enemy.maxHealth);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.8)';
      ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.radius - 13, barWidth, 5);
      ctx.fillStyle = enemy.color;
      ctx.fillRect(enemy.x - barWidth / 2, enemy.y - enemy.radius - 13, barWidth * ratio, 5);
    }
  }

  function drawEntities() {
    for (const pickup of pickups) {
      ctx.save();
      ctx.translate(pickup.x, pickup.y);
      ctx.rotate(pickup.phase);
      ctx.shadowColor = pickup.type === 'heart' ? '#86efac' : '#67e8f9';
      ctx.shadowBlur = 16;
      ctx.fillStyle = pickup.type === 'heart' ? '#86efac' : '#67e8f9';
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(7, 0);
      ctx.lineTo(0, 7);
      ctx.lineTo(-7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (const bullet of enemyBullets) {
      ctx.save();
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.arc(bullet.x, bullet.y, bullet.radius, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    for (const bullet of bullets) {
      ctx.save();
      ctx.strokeStyle = bullet.crit ? '#fbbf24' : '#a5f3fc';
      ctx.lineWidth = bullet.radius;
      ctx.lineCap = 'round';
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(bullet.x, bullet.y);
      ctx.lineTo(bullet.x - bullet.vx * 0.025, bullet.y - bullet.vy * 0.025);
      ctx.stroke();
      ctx.restore();
    }
    for (const enemy of enemies) {
      drawEnemy(enemy);
    }
    drawPlayer();
    for (const particle of particles) {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = '800 14px Inter, system-ui, sans-serif';
    for (const floater of floaters) {
      ctx.globalAlpha = Math.max(0, floater.life / floater.maxLife);
      ctx.fillStyle = floater.color;
      ctx.fillText(floater.text, floater.x, floater.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawWaveBanner() {
    if (game.waveBanner <= 0 || game.mode !== 'playing') {
      return;
    }
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.waveBanner);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4f7ff';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 24;
    ctx.font = '900 30px Inter, system-ui, sans-serif';
    ctx.fillText(game.wave % 5 === 0 ? 'BOSS DALGASI' : `DALGA ${game.wave}`, width / 2, height * 0.28);
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    drawBackground();
    ctx.save();
    if (game.shake > 0) {
      ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    }
    drawEntities();
    ctx.restore();
    drawWaveBanner();
  }

  function frame(time) {
    const dt = Math.min((time - lastTime) / 1000 || 0, 0.033);
    lastTime = time;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  function setPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    if (player) {
      player.tx = pointer.x;
      player.ty = pointer.y;
    }
  }

  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    pointer.active = true;
    canvas.setPointerCapture(event.pointerId);
    setPointer(event);
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer.active || event.pointerType === 'mouse') {
      setPointer(event);
    }
  });
  canvas.addEventListener('pointerup', () => {
    pointer.active = false;
  });
  canvas.addEventListener('pointercancel', () => {
    pointer.active = false;
  });

  window.addEventListener('keydown', (event) => {
    keys.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'Escape' || event.code === 'KeyP') {
      togglePause();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.mode === 'playing') {
      togglePause();
    }
  });
  window.addEventListener('resize', resize);

  document.getElementById('startButton').addEventListener('click', startGame);
  document.getElementById('restartButton').addEventListener('click', startGame);
  document.getElementById('pauseRestartButton').addEventListener('click', startGame);
  document.getElementById('resumeButton').addEventListener('click', togglePause);
  document.getElementById('pauseButton').addEventListener('click', togglePause);
  ui.soundButton.addEventListener('click', () => {
    soundOn = !soundOn;
    updateSoundButton();
    saveGame();
    if (soundOn) {
      ensureAudio();
      playSound('upgrade');
    }
  });

  resetUpgrades();
  resize();
  ui.startBest.textContent = String(game.best);
  updateSoundButton();
  updateHUD();
  requestAnimationFrame(frame);
})();
