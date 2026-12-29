(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ui = {
    hud: document.getElementById('hud'),
    scoreUser: document.getElementById('scoreUser'),
    scoreOpp: document.getElementById('scoreOpp'),
    timerLabel: document.getElementById('timerLabel'),
    powerHint: document.getElementById('powerHint'),
    squadScreen: document.getElementById('squadScreen'),
    rosterGrid: document.getElementById('rosterGrid'),
    squadCount: document.getElementById('squadCount'),
    startMatchButton: document.getElementById('startMatchButton'),
    webglError: document.getElementById('webglError'),
    endScreen: document.getElementById('endScreen'),
    finalResult: document.getElementById('finalResult'),
    finalScore: document.getElementById('finalScore'),
    pauseScreen: document.getElementById('pauseScreen'),
    gameControls: document.getElementById('gameControls'),
    joystick: document.getElementById('joystick'),
    knob: document.getElementById('knob'),
    powerButton: document.getElementById('powerButton'),
    passButton: document.getElementById('passButton'),
    shootButton: document.getElementById('shootButton'),
    switchButton: document.getElementById('switchButton'),
    toast: document.getElementById('toast')
  };

  const HALF_WIDTH = 10;
  const HALF_LENGTH = 18;
  const GOAL_WIDTH = 3;
  const GOAL_HEIGHT = 2.5;
  const MATCH_TIME = 90;
  const roster = [
    { id: 'leo', name: 'Leo', power: 'Yıldırım', type: 'speed', desc: '3 saniye hız patlaması', color: [0.2, 0.9, 1] },
    { id: 'mila', name: 'Mila', power: 'Duvar', type: 'shield', desc: '5 saniye savunma kalkanı', color: [0.55, 0.45, 1] },
    { id: 'rex', name: 'Rex', power: 'Ateş', type: 'shot', desc: 'Güçlü ve eğri şut', color: [1, 0.45, 0.2] },
    { id: 'zey', name: 'Zey', power: 'Mıknatıs', type: 'magnet', desc: 'Topu kendine çeker', color: [0.3, 1, 0.6] },
    { id: 'kai', name: 'Kai', power: 'Radar', type: 'pass', desc: 'Takım arkadaşları hızlanır', color: [1, 0.8, 0.25] },
    { id: 'nova', name: 'Nova', power: 'Şok', type: 'stun', desc: 'Yakındaki rakipleri sersemletir', color: [1, 0.35, 0.75] }
  ];

  let renderer = null;
  try {
    renderer = new window.StreetRenderer(canvas);
  } catch {
    ui.webglError.classList.remove('hidden');
  }

  const selected = new Set([0, 1, 2]);
  const keys = new Set();
  const input = { x: 0, y: 0 };
  let mode = 'squad';
  let players = [];
  let ball = createBall();
  let score = [0, 0];
  let timeLeft = MATCH_TIME;
  let controlled = 0;
  let lastTime = 0;
  let toastTimer = 0;
  let joystickPointer = null;

  function createBall() {
    return { x: 0, y: 0.35, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: null, pickupDelay: 0 };
  }

  function cssColor(color) {
    return `rgb(${color.map((value) => Math.round(value * 255)).join(',')})`;
  }

  function makePlayer(definition, team, index) {
    return {
      def: definition,
      team,
      index,
      x: (index - 1) * 5,
      z: team === 0 ? 7 - index * 2 : -7 + index * 2,
      vx: 0,
      vz: 0,
      facing: team === 0 ? Math.PI : 0,
      speed: (team === 0 ? 4.6 : 4.2) + index * 0.12,
      radius: 0.45,
      color: team === 0 ? definition.color : [0.95, 0.25 + index * 0.08, 0.35],
      cooldown: 0,
      stun: 0,
      shield: 0,
      buffSpeed: 0,
      buffShot: 0,
      tackleCooldown: 0,
      shootCooldown: 0,
      passCooldown: 0
    };
  }

  function renderRoster() {
    ui.rosterGrid.replaceChildren();
    roster.forEach((definition, index) => {
      const button = document.createElement('button');
      const isSelected = selected.has(index);
      button.type = 'button';
      button.className = `roster-card${isSelected ? ' selected' : ''}`;
      button.innerHTML = `<span class="player-dot" style="background:${cssColor(definition.color)};color:${cssColor(definition.color)}"></span><span class="player-name">${definition.name}</span><span class="player-power">${definition.power}</span><span class="player-desc">${definition.desc}</span>${isSelected ? '<span class="selected-mark">✓</span>' : ''}`;
      button.addEventListener('click', () => togglePlayer(index));
      ui.rosterGrid.append(button);
    });
    ui.squadCount.textContent = `${selected.size}/3 oyuncu seçildi`;
    ui.startMatchButton.disabled = selected.size !== 3 || !renderer;
  }

  function togglePlayer(index) {
    if (selected.has(index)) {
      selected.delete(index);
    } else if (selected.size < 3) {
      selected.add(index);
    } else {
      showToast('Kadro dolu: önce bir oyuncu çıkar');
      return;
    }
    renderRoster();
  }

  function showToast(text) {
    ui.toast.textContent = text;
    ui.toast.classList.remove('hidden');
    toastTimer = 1.7;
  }

  function updateToast(dt) {
    if (toastTimer <= 0) {
      return;
    }
    toastTimer -= dt;
    if (toastTimer <= 0) {
      ui.toast.classList.add('hidden');
    }
  }

  function resetPositions() {
    for (const player of players) {
      player.x = (player.index - 1) * 5;
      player.z = player.team === 0 ? 7 - player.index * 2 : -7 + player.index * 2;
      player.vx = 0;
      player.vz = 0;
      player.stun = 0;
      player.facing = player.team === 0 ? Math.PI : 0;
    }
    ball = createBall();
  }

  function resetKickoff(team) {
    resetPositions();
    const receiver = players.find((player) => player.team === team && player.index === 1) || players.find((player) => player.team === team);
    if (receiver) {
      ball.owner = receiver;
      ball.lastTouch = receiver;
    }
  }

  function startMatch() {
    if (selected.size !== 3 || !renderer) {
      return;
    }
    const userDefinitions = [...selected].map((index) => roster[index]);
    const opponentDefinitions = roster.filter((definition, index) => !selected.has(index));
    players = [
      ...userDefinitions.map((definition, index) => makePlayer(definition, 0, index)),
      ...opponentDefinitions.map((definition, index) => makePlayer(definition, 1, index))
    ];
    score = [0, 0];
    timeLeft = MATCH_TIME;
    controlled = 0;
    input.x = 0;
    input.y = 0;
    resetPositions();
    mode = 'playing';
    ui.squadScreen.classList.add('hidden');
    ui.endScreen.classList.add('hidden');
    ui.pauseScreen.classList.add('hidden');
    ui.hud.classList.remove('hidden');
    ui.gameControls.classList.remove('hidden');
    updateHUD();
    showToast('Maç başladı!');
  }

  function quitToSquad() {
    mode = 'squad';
    players = [];
    ball = createBall();
    input.x = 0;
    input.y = 0;
    ui.hud.classList.add('hidden');
    ui.gameControls.classList.add('hidden');
    ui.endScreen.classList.add('hidden');
    ui.pauseScreen.classList.add('hidden');
    ui.squadScreen.classList.remove('hidden');
    renderRoster();
  }

  function endMatch() {
    mode = 'ended';
    input.x = 0;
    input.y = 0;
    ui.finalResult.textContent = score[0] > score[1] ? 'Kazandın!' : score[0] < score[1] ? 'Kaybettin' : 'Berabere';
    ui.finalScore.textContent = `${score[0]} - ${score[1]}`;
    ui.endScreen.classList.remove('hidden');
    ui.hud.classList.add('hidden');
    ui.gameControls.classList.add('hidden');
  }

  function togglePause() {
    if (mode === 'playing') {
      mode = 'paused';
      input.x = 0;
      input.y = 0;
      ui.pauseScreen.classList.remove('hidden');
    } else if (mode === 'paused') {
      mode = 'playing';
      ui.pauseScreen.classList.add('hidden');
      lastTime = performance.now();
    }
  }

  function switchPlayer() {
    if (mode !== 'playing') {
      return;
    }
    let best = null;
    let nearest = Infinity;
    for (const player of players) {
      if (player.team !== 0 || player.index === controlled) {
        continue;
      }
      const distance = (player.x - ball.x) ** 2 + (player.z - ball.z) ** 2;
      if (distance < nearest) {
        nearest = distance;
        best = player;
      }
    }
    if (best) {
      controlled = best.index;
      showToast(`${best.def.name} kontrolde`);
      updateHUD();
    }
  }

  function movePlayer(player, dx, dy, dt) {
    const length = Math.hypot(dx, dy);
    if (length > 0.05) {
      const magnitude = Math.min(1, length);
      const speed = player.speed * (player.buffSpeed > 0 ? 1.8 : 1) * magnitude;
      player.vx = (dx / length) * speed;
      player.vz = (dy / length) * speed;
      player.facing = Math.atan2(dx / length, dy / length);
    } else {
      player.vx *= Math.pow(0.001, dt);
      player.vz *= Math.pow(0.001, dt);
    }
    player.x += player.vx * dt;
    player.z += player.vz * dt;
    player.x = Math.max(-HALF_WIDTH - 0.5, Math.min(HALF_WIDTH + 0.5, player.x));
    player.z = Math.max(-HALF_LENGTH - 0.5, Math.min(HALF_LENGTH + 0.5, player.z));
  }

  function moveToward(player, x, z, dt) {
    movePlayer(player, x - player.x, z - player.z, dt);
  }

  function nearestToBall(team) {
    let best = null;
    let nearest = Infinity;
    for (const player of players) {
      if (player.team !== team || player.stun > 0 || (player.team === 0 && player.index === controlled)) {
        continue;
      }
      const distance = (player.x - ball.x) ** 2 + (player.z - ball.z) ** 2;
      if (distance < nearest) {
        nearest = distance;
        best = player;
      }
    }
    return best;
  }

  function nearestToPoint(team, x, z) {
    let best = null;
    let nearest = Infinity;
    for (const player of players) {
      if (player.team !== team || player.stun > 0 || (player.team === 0 && player.index === controlled)) {
        continue;
      }
      const distance = (player.x - x) ** 2 + (player.z - z) ** 2;
      if (distance < nearest) {
        nearest = distance;
        best = player;
      }
    }
    return best;
  }

  function nearestOpponent(player) {
    let best = null;
    let nearest = Infinity;
    for (const opponent of players) {
      if (opponent.team === player.team) {
        continue;
      }
      const distance = (opponent.x - player.x) ** 2 + (opponent.z - player.z) ** 2;
      if (distance < nearest) {
        nearest = distance;
        best = opponent;
      }
    }
    return best;
  }

  function moveToFormation(player, dt) {
    const attacking = ball.owner && ball.owner.team === player.team;
    const direction = player.team === 0 ? -1 : 1;
    const targetX = (player.index - 1) * 5;
    const targetZ = (player.team === 0 ? 6 : -6) + direction * (attacking ? 4 : 0);
    if (Math.hypot(targetX - player.x, targetZ - player.z) > 1) {
      moveToward(player, targetX, targetZ, dt);
    } else {
      movePlayer(player, 0, 0, dt);
    }
  }

  function updateUser(player, dt) {
    if (player.stun > 0) {
      movePlayer(player, 0, 0, dt);
      return;
    }
    let dx = input.x;
    let dy = input.y;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;
    movePlayer(player, dx, dy, dt);
  }

  function updateAI(player, dt) {
    if (player.stun > 0) {
      movePlayer(player, 0, 0, dt);
      return;
    }
    const owner = ball.owner;
    if (owner === player) {
      const goalZ = player.team === 0 ? -HALF_LENGTH : HALF_LENGTH;
      const goalDistance = Math.hypot(player.x, player.z - goalZ);
      const defender = nearestOpponent(player);
      const defenderDistance = defender ? Math.hypot(defender.x - player.x, defender.z - player.z) : Infinity;
      if (goalDistance < 12 && player.shootCooldown <= 0) {
        shootBall(player, false);
      } else if (defenderDistance < 1.15 && player.passCooldown <= 0) {
        passBall(player);
      } else {
        moveToward(player, 0, goalZ, dt);
      }
    } else if (!owner) {
      if (nearestToBall(player.team) === player) {
        moveToward(player, ball.x, ball.z, dt);
      } else {
        moveToFormation(player, dt);
      }
    } else if (owner.team !== player.team) {
      if (nearestToPoint(player.team, owner.x, owner.z) === player) {
        moveToward(player, owner.x, owner.z, dt);
      } else {
        moveToFormation(player, dt);
      }
    } else {
      moveToFormation(player, dt);
    }
    if (player.cooldown <= 0 && Math.random() < dt * 0.08) {
      activatePower(player);
    }
  }

  function updatePlayers(dt) {
    for (const player of players) {
      player.cooldown = Math.max(0, player.cooldown - dt);
      player.stun = Math.max(0, player.stun - dt);
      player.shield = Math.max(0, player.shield - dt);
      player.buffSpeed = Math.max(0, player.buffSpeed - dt);
      player.buffShot = Math.max(0, player.buffShot - dt);
      player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
      player.shootCooldown = Math.max(0, player.shootCooldown - dt);
      player.passCooldown = Math.max(0, player.passCooldown - dt);
      if (player.team === 0 && player.index === controlled) {
        updateUser(player, dt);
      } else {
        updateAI(player, dt);
      }
    }
  }

  function shootBall(player, isUser) {
    if (ball.owner !== player) {
      return;
    }
    const spread = isUser ? 0 : player.team === 0 ? 1.2 : 2.8;
    const targetX = (Math.random() - 0.5) * spread;
    const targetZ = player.team === 0 ? -HALF_LENGTH : HALF_LENGTH;
    let dx = targetX - player.x;
    let dz = targetZ - player.z;
    const length = Math.hypot(dx, dz) || 1;
    dx /= length;
    dz /= length;
    const power = player.buffShot > 0 ? 30 : 22;
    ball.owner = null;
    ball.pickupDelay = 0.3;
    ball.x = player.x + dx * 0.7;
    ball.z = player.z + dz * 0.7;
    ball.y = 0.35;
    ball.vx = dx * power;
    ball.vz = dz * power;
    if (player.buffShot > 0) {
      ball.vx += -dz * 5;
      ball.vz += dx * 5;
    }
    ball.vy = player.buffShot > 0 ? 5.5 : 4.2;
    ball.lastTouch = player;
    player.buffShot = 0;
    player.shootCooldown = 1.2;
  }

  function passBall(player) {
    if (ball.owner !== player) {
      return;
    }
    const teammates = players
      .filter((candidate) => candidate.team === player.team && candidate !== player)
      .sort((a, b) => ((a.x - player.x) ** 2 + (a.z - player.z) ** 2) - ((b.x - player.x) ** 2 + (b.z - player.z) ** 2));
    const teammate = teammates[0];
    if (!teammate) {
      return;
    }
    const dx = teammate.x - player.x;
    const dz = teammate.z - player.z;
    const length = Math.hypot(dx, dz) || 1;
    ball.owner = null;
    ball.pickupDelay = 0.2;
    ball.x = player.x + (dx / length) * 0.6;
    ball.z = player.z + (dz / length) * 0.6;
    ball.y = 0.35;
    ball.vx = (dx / length) * 14;
    ball.vz = (dz / length) * 14;
    ball.vy = 2.2;
    ball.lastTouch = player;
    player.passCooldown = 1;
  }

  function userShoot() {
    if (mode === 'playing') {
      shootBall(players[controlled], true);
    }
  }

  function userPass() {
    if (mode === 'playing') {
      passBall(players[controlled]);
    }
  }

  function userPower() {
    if (mode === 'playing') {
      activatePower(players[controlled]);
    }
  }

  function activatePower(player) {
    if (mode !== 'playing' || player.cooldown > 0 || player.stun > 0) {
      return false;
    }
    if (player.def.type === 'speed') {
      player.buffSpeed = 3;
    } else if (player.def.type === 'shield') {
      player.shield = 5;
    } else if (player.def.type === 'shot') {
      player.buffShot = 5;
    } else if (player.def.type === 'magnet') {
      if (ball.owner !== player) {
        ball.owner = null;
        ball.pickupDelay = 0.1;
        const dx = player.x - ball.x;
        const dz = player.z - ball.z;
        const length = Math.hypot(dx, dz) || 1;
        ball.vx = (dx / length) * 12;
        ball.vz = (dz / length) * 12;
        ball.vy = 3;
      }
    } else if (player.def.type === 'pass') {
      for (const teammate of players) {
        if (teammate.team === player.team) {
          teammate.buffSpeed = 4;
        }
      }
    } else if (player.def.type === 'stun') {
      for (const opponent of players) {
        if (opponent.team !== player.team && Math.hypot(opponent.x - player.x, opponent.z - player.z) < 4) {
          opponent.stun = 1.5;
        }
      }
    }
    player.cooldown = 8;
    showToast(`${player.def.name}: ${player.def.power}!`);
    updateHUD();
    return true;
  }

  function updateBall(dt) {
    if (ball.owner) {
      const owner = ball.owner;
      if (owner.stun > 0) {
        ball.owner = null;
        ball.pickupDelay = 0.15;
      } else {
        ball.x = owner.x + Math.sin(owner.facing) * 0.65;
        ball.z = owner.z + Math.cos(owner.facing) * 0.65;
        ball.y = 0.35;
        ball.vx = owner.vx;
        ball.vz = owner.vz;
        ball.lastTouch = owner;
        return;
      }
    }
    ball.pickupDelay = Math.max(0, ball.pickupDelay - dt);
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;
    ball.y += ball.vy * dt;
    ball.vy -= 9.8 * dt;
    if (ball.y <= 0.35) {
      ball.y = 0.35;
      ball.vy = Math.abs(ball.vy) * 0.55;
      if (ball.vy < 1) {
        ball.vy = 0;
      }
    }
    const friction = Math.pow(0.35, dt);
    ball.vx *= friction;
    ball.vz *= friction;
    if (ball.pickupDelay <= 0 && ball.y < 0.8) {
      let closest = null;
      let nearest = Infinity;
      for (const player of players) {
        if (player.stun > 0) {
          continue;
        }
        const distance = Math.hypot(player.x - ball.x, player.z - ball.z);
        if (distance < 0.75 && distance < nearest) {
          nearest = distance;
          closest = player;
        }
      }
      if (closest) {
        ball.owner = closest;
        ball.lastTouch = closest;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
      }
    }
  }

  function handleTackles() {
    const owner = ball.owner;
    if (!owner) {
      return;
    }
    for (const player of players) {
      if (player.team === owner.team || player.stun > 0 || player.tackleCooldown > 0) {
        continue;
      }
      if (Math.hypot(player.x - owner.x, player.z - owner.z) >= 0.75) {
        continue;
      }
      player.tackleCooldown = 1;
      if (owner.shield > 0) {
        owner.shield = 0;
        player.stun = 1;
        showToast('Kalkan darbeyi kırdı!');
      } else {
        ball.owner = null;
        ball.pickupDelay = 0.15;
        owner.stun = 0.35;
        ball.vx = (Math.random() - 0.5) * 5;
        ball.vz = (Math.random() - 0.5) * 5;
        ball.vy = 2;
      }
      break;
    }
  }

  function checkGoalAndBounds() {
    if (ball.owner) {
      return;
    }
    if (ball.z < -HALF_LENGTH && Math.abs(ball.x) < GOAL_WIDTH && ball.y < GOAL_HEIGHT) {
      score[0] += 1;
      showToast('GOL! Sen attın');
      resetKickoff(1);
      updateHUD();
      return;
    }
    if (ball.z > HALF_LENGTH && Math.abs(ball.x) < GOAL_WIDTH && ball.y < GOAL_HEIGHT) {
      score[1] += 1;
      showToast('Rakip gol attı');
      resetKickoff(0);
      updateHUD();
      return;
    }
    if (Math.abs(ball.x) > HALF_WIDTH + 1 || Math.abs(ball.z) > HALF_LENGTH + 1) {
      const nextTeam = ball.lastTouch && ball.lastTouch.team === 0 ? 1 : 0;
      resetKickoff(nextTeam);
    }
  }

  function updateHUD() {
    ui.scoreUser.textContent = String(score[0]);
    ui.scoreOpp.textContent = String(score[1]);
    const minutes = Math.floor(timeLeft / 60);
    const seconds = Math.floor(timeLeft % 60).toString().padStart(2, '0');
    ui.timerLabel.textContent = `${minutes}:${seconds}`;
    const player = players[controlled];
    if (player) {
      ui.powerButton.textContent = player.cooldown > 0 ? `${Math.ceil(player.cooldown)} sn` : player.def.power;
      ui.powerButton.disabled = player.cooldown > 0 || player.stun > 0;
      ui.powerHint.textContent = `${player.def.name}: ${player.def.power}`;
    }
  }

  function update(dt) {
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      endMatch();
      return;
    }
    updatePlayers(dt);
    handleTackles();
    updateBall(dt);
    checkGoalAndBounds();
    updateHUD();
  }

  function addItem(items, mesh, x, y, z, sx, sy, sz, color, emissive = 0, ry = 0) {
    items.push({ mesh, x, y, z, sx, sy, sz, color, emissive, ry });
  }

  function renderScene() {
    if (!renderer) {
      return;
    }
    const items = [];
    addItem(items, 'cube', 0, -0.3, 0, 30, 0.2, 35, [0.03, 0.04, 0.08]);
    addItem(items, 'cube', 0, -0.1, 0, HALF_WIDTH, 0.1, HALF_LENGTH, [0.06, 0.16, 0.14]);
    addItem(items, 'cube', 0, 0.02, 0, HALF_WIDTH, 0.02, 0.06, [0.2, 0.8, 0.75], 0.35);
    addItem(items, 'cube', -HALF_WIDTH, 0.02, 0, 0.06, 0.02, HALF_LENGTH, [0.2, 0.8, 0.75], 0.35);
    addItem(items, 'cube', HALF_WIDTH, 0.02, 0, 0.06, 0.02, HALF_LENGTH, [0.2, 0.8, 0.75], 0.35);
    for (let i = 0; i < 20; i += 1) {
      const angle = (i / 20) * Math.PI * 2;
      addItem(items, 'cube', Math.cos(angle) * 2, 0.03, Math.sin(angle) * 2, 0.12, 0.02, 0.12, [0.2, 0.8, 0.75], 0.3, -angle);
    }
    for (const z of [-HALF_LENGTH, HALF_LENGTH]) {
      for (const x of [-GOAL_WIDTH, GOAL_WIDTH]) {
        addItem(items, 'cube', x, 1.25, z, 0.12, 1.25, 0.12, [0.9, 0.95, 1], 0.25);
      }
      addItem(items, 'cube', 0, 2.5, z, GOAL_WIDTH, 0.12, 0.12, [0.9, 0.95, 1], 0.25);
      addItem(items, 'cube', 0, 0.02, z + (z < 0 ? 3 : -3), GOAL_WIDTH, 0.02, 0.06, [0.2, 0.8, 0.75], 0.3);
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i += 1) {
        const z = -14 + i * 7;
        const height = 3 + ((i * 7 + (side > 0 ? 3 : 0)) % 5);
        addItem(items, 'cube', side * 16, height / 2, z, 3, height / 2, 3, [0.08, 0.06, 0.16]);
        addItem(items, 'cube', side * 13.05, height * 0.65, z, 0.08, 0.35, 1.2, [0.2, 0.8, 1], 0.65);
      }
    }
    for (const player of players) {
      addItem(items, 'cylinder', player.x, 0.025, player.z, 0.55, 0.015, 0.55, [0, 0, 0]);
      addItem(items, 'cylinder', player.x, 0.75, player.z, 0.34, 0.75, 0.34, player.color);
      addItem(items, 'sphere', player.x, 1.65, player.z, 0.25, 0.25, 0.25, [0.85, 0.65, 0.5]);
      if (player.team === 0 && player.index === controlled) {
        addItem(items, 'cylinder', player.x, 0.04, player.z, 0.65, 0.02, 0.65, [0.2, 1, 1], 0.8);
      }
      if (player.shield > 0) {
        addItem(items, 'cylinder', player.x, 0.05, player.z, 0.82, 0.02, 0.82, [0.4, 0.8, 1], 0.6);
      }
      if (player.buffSpeed > 0) {
        addItem(items, 'cylinder', player.x, 0.04, player.z, 0.72, 0.02, 0.72, player.color, 0.5);
      }
    }
    addItem(items, 'cylinder', ball.x, 0.03, ball.z, 0.35, 0.015, 0.35, [0, 0, 0]);
    addItem(items, 'sphere', ball.x, ball.y, ball.z, 0.35, 0.35, 0.35, [1, 1, 1], 0.25);
    renderer.render({
      eye: [ball.x * 0.12, 20, 23 + ball.z * 0.08],
      center: [ball.x * 0.08, 0, ball.z * 0.12],
      items
    });
  }

  function frame(time) {
    const dt = Math.min((time - lastTime) / 1000 || 0, 0.033);
    lastTime = time;
    if (mode === 'playing') {
      update(dt);
    }
    updateToast(dt);
    renderScene();
    requestAnimationFrame(frame);
  }

  function updateJoystick(event) {
    const rect = ui.joystick.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = (event.clientX - centerX) / (rect.width * 0.32);
    let dy = (event.clientY - centerY) / (rect.height * 0.32);
    const length = Math.hypot(dx, dy);
    if (length > 1) {
      dx /= length;
      dy /= length;
    }
    input.x = dx;
    input.y = dy;
    ui.knob.style.transform = `translate(-50%, -50%) translate(${dx * 30}px, ${dy * 30}px)`;
  }

  function resetJoystick() {
    joystickPointer = null;
    input.x = 0;
    input.y = 0;
    ui.knob.style.transform = 'translate(-50%, -50%)';
  }

  ui.joystick.addEventListener('pointerdown', (event) => {
    joystickPointer = event.pointerId;
    ui.joystick.setPointerCapture(event.pointerId);
    updateJoystick(event);
    event.preventDefault();
  });
  ui.joystick.addEventListener('pointermove', (event) => {
    if (event.pointerId === joystickPointer) {
      updateJoystick(event);
    }
  });
  ui.joystick.addEventListener('pointerup', resetJoystick);
  ui.joystick.addEventListener('pointercancel', resetJoystick);

  window.addEventListener('keydown', (event) => {
    keys.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === 'Escape' || event.code === 'KeyP') {
      togglePause();
    } else if (event.code === 'KeyE') {
      userPower();
    } else if (event.code === 'KeyF') {
      userShoot();
    } else if (event.code === 'KeyQ') {
      userPass();
    } else if (event.code === 'Tab') {
      event.preventDefault();
      switchPlayer();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('resize', () => {
    if (renderer) {
      renderer.resize();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'playing') {
      togglePause();
    }
  });

  document.getElementById('startMatchButton').addEventListener('click', startMatch);
  document.getElementById('rematchButton').addEventListener('click', startMatch);
  document.getElementById('squadButton').addEventListener('click', quitToSquad);
  document.getElementById('quitButton').addEventListener('click', quitToSquad);
  document.getElementById('resumeButton').addEventListener('click', togglePause);
  document.getElementById('pauseButton').addEventListener('click', togglePause);
  ui.shootButton.addEventListener('click', userShoot);
  ui.passButton.addEventListener('click', userPass);
  ui.powerButton.addEventListener('click', userPower);
  ui.switchButton.addEventListener('click', switchPlayer);

  renderRoster();
  requestAnimationFrame(frame);
})();
