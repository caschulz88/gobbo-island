import * as THREE from 'three';
import { AudioFX } from './audio';
import { CRYSTAL_COLORS, type CrystalColor } from './crystal';
import {
  COLOR_SEQUENCE,
  LEVELS_PER_WORLD,
  STAGES_PER_LEVEL,
  WORLDS,
  type ColoredCrystal,
  type LevelConfig,
  type RunSnapshot,
  type RunState,
} from './config';
import { Input } from './input';
import { Level } from './level';
import { Player } from './player';
import { ProgressStore } from './progress';

const GRAVITY = -28;
const MOVE_SPEED = 7;
const JUMP_SPEED = 11;
const STOMP_SPEED = -24;
const TAIL_RANGE = 2.2;
const STOMP_RANGE = 2.6;
const COLOR_NAMES: Record<ColoredCrystal, string> = {
  red: 'Rot',
  pink: 'Pink',
  yellow: 'Gelb',
  green: 'Grün',
  blue: 'Blau',
};

function overlapsHorizontally(position: THREE.Vector3, radius: number, box: THREE.Box3): boolean {
  const closestX = THREE.MathUtils.clamp(position.x, box.min.x, box.max.x);
  const closestZ = THREE.MathUtils.clamp(position.z, box.min.z, box.max.z);
  const dx = position.x - closestX;
  const dz = position.z - closestZ;
  return dx * dx + dz * dz <= radius * radius;
}

function overlapsPlayer(position: THREE.Vector3, radius: number, height: number, box: THREE.Box3): boolean {
  return position.x + radius > box.min.x
    && position.x - radius < box.max.x
    && position.y + height > box.min.y
    && position.y < box.max.y
    && position.z + radius > box.min.z
    && position.z - radius < box.max.z;
}

async function main(): Promise<void> {
  const canvas = document.getElementById('app') as HTMLCanvasElement;
  const hud = document.getElementById('hud')!;
  const help = document.getElementById('help')!;
  const overlay = document.getElementById('overlay')!;
  const overlayTitle = document.getElementById('overlay-title')!;
  const overlayText = document.getElementById('overlay-text')!;
  const overlayContent = document.getElementById('overlay-content')!;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x87ceeb, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 300);
  const store = new ProgressStore();
  const audio = new AudioFX(store.data.muted);
  const player = new Player();
  const input = new Input(canvas);
  let activeLevel: Level | null = null;
  let run: RunState | null = null;
  let stageSnapshot: RunSnapshot = {
    gobbos: Array.from({ length: 6 }, () => false),
    colors: [],
    whiteCrystals: 0,
    nextExtraLifeAt: 100,
  };
  let camYaw = 0;
  let camPitch = 0.35;
  const camDistance = 8;
  let elapsed = 0;
  let invulnerability = 0;
  let message = '';
  let messageTimer = 0;
  let jumpsUsed = 0;
  let stomping = false;
  let portalCooldown = 0;
  let paused = true;
  let gameOver = false;

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', () => audio.unlock(), { once: true });
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && !paused && activeLevel && run && !gameOver) showPauseMenu();
  });

  const clock = new THREE.Clock();
  const moveDir = new THREE.Vector3();
  const camForward = new THREE.Vector3();

  function showMessage(text: string, duration = 1.4): void {
    message = text;
    messageTimer = duration;
  }

  function setOverlay(title: string, text: string, className = ''): void {
    paused = true;
    input.clearPressed();
    if (document.pointerLockElement) document.exitPointerLock();
    overlay.hidden = false;
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    overlayContent.replaceChildren();
    overlayContent.className = className;
    hud.style.display = 'none';
    help.style.display = 'none';
  }

  function hideOverlay(): void {
    if (!activeLevel || !run || gameOver) return;
    paused = false;
    input.clearPressed();
    overlay.hidden = true;
    hud.style.display = 'block';
    help.style.display = 'block';
  }

  function addButton(
    label: string,
    callback: () => void,
    options: { secondary?: boolean; disabled?: boolean; level?: boolean; fullWidth?: boolean } = {}
  ): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.className = options.level ? 'level-button' : 'menu-button';
    if (options.secondary) button.classList.add('secondary');
    if (options.fullWidth) button.style.gridColumn = '1 / -1';
    button.disabled = Boolean(options.disabled);
    button.addEventListener('click', () => {
      audio.play('click');
      callback();
    });
    overlayContent.appendChild(button);
    return button;
  }

  function toggleSound(refresh: () => void = showMainMenu): void {
    const muted = audio.toggle();
    store.setMuted(muted);
    if (paused) refresh();
    else showMessage(muted ? 'Sound aus' : 'Sound an', 0.8);
  }

  function showMainMenu(): void {
    setOverlay(
      'Gobbo Island',
      'Croc rettet die Gobbos\n5 Welten • je 20 Level • 5 Stufen + Bonus • 6 Gobbos pro Level'
    );
    if (store.data.current) addButton('Weiter', continueSavedRun);
    addButton('Levelauswahl', showWorldSelect);
    addButton(audio.isMuted ? 'Sound: Aus' : 'Sound: An', () => toggleSound(showMainMenu), { secondary: true });
    addButton('Neues Spiel', () => {
      if (!window.confirm('Neues Spiel starten? Der gespeicherte Fortschritt wird gelöscht.')) return;
      store.reset();
      if (audio.isMuted) audio.toggle();
      startLevelFromSelection(0, 0);
    }, { secondary: true });
  }

  function showWorldSelect(): void {
    setOverlay('Welten', 'Wähle eine Welt. Level 1 ist jeweils frei spielbar.', 'world-grid');
    WORLDS.forEach((world, worldIndex) => {
      const levels = store.data.levels[world.id];
      const completed = levels.filter((level) => level.completed).length;
      const gobbos = levels.reduce((sum, level) => sum + level.gobbos.filter(Boolean).length, 0);
      addButton(`${world.name}\n${completed}/${LEVELS_PER_WORLD} Level • ${gobbos}/120 Gobbos`, () => {
        showLevelSelect(worldIndex);
      });
    });
    addButton('Zurück', showMainMenu, { secondary: true, fullWidth: true });
  }

  function showLevelSelect(worldIndex: number, notice = ''): void {
    const world = WORLDS[worldIndex];
    setOverlay(
      world.name,
      notice || '20 Level • jeweils 5 Stufen plus optionalem Bonuslevel',
      'level-grid'
    );
    for (let levelIndex = 0; levelIndex < LEVELS_PER_WORLD; levelIndex++) {
      const progress = store.getLevel(worldIndex, levelIndex);
      const gobbos = progress.gobbos.filter(Boolean).length;
      const status = progress.bonusCompleted
        ? 'Bonus geschafft'
        : progress.completed ? 'Geschafft' : 'Offen';
      addButton(
        `Level ${levelIndex + 1}\nGobbos ${gobbos}/6 • Farben ${progress.colors.length}/5\n${status}`,
        () => startLevelFromSelection(worldIndex, levelIndex),
        { disabled: !progress.unlocked, level: true }
      );
    }
    addButton('Zurück zur Weltenauswahl', showWorldSelect, { secondary: true, fullWidth: true });
  }

  function showPauseMenu(): void {
    if (!run || gameOver) return;
    const stage = run.stageIndex < STAGES_PER_LEVEL ? `Stufe ${run.stageIndex + 1}/5` : 'Bonuslevel';
    setOverlay('Pause', `${WORLDS[run.worldIndex].name} • Level ${run.levelIndex + 1} • ${stage}`);
    addButton('Weiter', hideOverlay);
    addButton('Stufe neu starten', () => {
      if (!run) return;
      restoreSnapshot();
      startStage(run);
    }, { secondary: true });
    addButton(audio.isMuted ? 'Sound: Aus' : 'Sound: An', () => toggleSound(showPauseMenu), { secondary: true });
    addButton('Levelauswahl', () => {
      if (!run) return;
      store.saveCheckpoint(run, stageSnapshot);
      showLevelSelect(run.worldIndex);
    }, { secondary: true });
    addButton('Hauptmenü', () => {
      if (!run) return;
      store.saveCheckpoint(run, stageSnapshot);
      showMainMenu();
    }, { secondary: true });
  }

  function showGameOver(): void {
    setOverlay('Game over', 'Croc hat keine Leben mehr.');
    addButton('Level erneut versuchen', () => {
      if (!run) return;
      store.setLives(2);
      startLevelFromSelection(run.worldIndex, run.levelIndex);
    });
    addButton('Levelauswahl', () => {
      if (!run) return;
      store.setLives(2);
      showLevelSelect(run.worldIndex);
    }, { secondary: true });
    addButton('Hauptmenü', showMainMenu, { secondary: true });
  }

  function startLevelFromSelection(worldIndex: number, levelIndex: number): void {
    const progress = store.getLevel(worldIndex, levelIndex);
    const lives = store.data.lives > 0 ? store.data.lives : 2;
    const nextRun: RunState = {
      worldIndex,
      levelIndex,
      stageIndex: 0,
      lives,
      gobbos: [...progress.gobbos],
      colors: [...progress.colors],
      whiteCrystals: 0,
      nextExtraLifeAt: 100,
    };
    store.setLives(lives);
    startStage(nextRun);
  }

  function continueSavedRun(): void {
    const current = store.data.current;
    if (!current) {
      showWorldSelect();
      return;
    }
    const nextRun: RunState = {
      worldIndex: current.worldIndex,
      levelIndex: current.levelIndex,
      stageIndex: current.stageIndex,
      lives: current.lives,
      gobbos: [...current.gobbos],
      colors: [...current.colors],
      whiteCrystals: current.whiteCrystals,
      nextExtraLifeAt: current.nextExtraLifeAt,
    };
    startStage(nextRun);
  }

  function startStage(nextRun: RunState): void {
    run = nextRun;
    const color = run.stageIndex < STAGES_PER_LEVEL ? COLOR_SEQUENCE[run.stageIndex] : null;
    const config: LevelConfig = {
      worldIndex: run.worldIndex,
      levelIndex: run.levelIndex,
      stageIndex: run.stageIndex,
      gobboCollected: Boolean(run.gobbos[run.stageIndex]),
      colorCollected: color !== null && run.colors.includes(color),
    };
    player.group.removeFromParent();
    if (activeLevel) {
      activeLevel.dispose();
      renderer.renderLists.dispose();
    }
    activeLevel = new Level(config);
    activeLevel.world.scene.add(player.group);
    stageSnapshot = {
      gobbos: [...run.gobbos],
      colors: [...run.colors],
      whiteCrystals: run.whiteCrystals,
      nextExtraLifeAt: run.nextExtraLifeAt,
    };
    gameOver = false;
    resetPlayerAtSpawn();
    activeLevel.refreshBonusPortal(bonusUnlocked());
    store.saveCheckpoint(run, stageSnapshot);
    hideOverlay();
    const stage = run.stageIndex < STAGES_PER_LEVEL ? `Stufe ${run.stageIndex + 1}/5` : 'Bonuslevel';
    showMessage(`${WORLDS[run.worldIndex].name} • Level ${run.levelIndex + 1} • ${stage}`, 2);
  }

  function resetPlayerAtSpawn(): void {
    if (!activeLevel) return;
    player.position.copy(activeLevel.playerSpawn);
    player.velocity.set(0, 0, 0);
    player.onGround = false;
    player.group.rotation.set(0, 0, 0);
    player.group.scale.set(1, 1, 1);
    player.stopStomp();
    jumpsUsed = 0;
    stomping = false;
    invulnerability = 1;
    portalCooldown = 1;
    camYaw = 0;
    camPitch = 0.35;
    camera.position.copy(player.position).add(new THREE.Vector3(0, 4, 8));
    camera.lookAt(player.position);
  }

  function restoreSnapshot(): void {
    if (!run) return;
    run.gobbos = [...stageSnapshot.gobbos];
    run.colors = [...stageSnapshot.colors];
    run.whiteCrystals = stageSnapshot.whiteCrystals;
    run.nextExtraLifeAt = stageSnapshot.nextExtraLifeAt;
  }

  function bonusUnlocked(): boolean {
    return Boolean(run)
      && run!.gobbos.slice(0, STAGES_PER_LEVEL).every(Boolean)
      && new Set(run!.colors).size === COLOR_SEQUENCE.length;
  }

  function loseLife(reason: string): void {
    if (!run || !activeLevel) return;
    audio.play('hit');
    if (run.lives > 0) {
      run.lives -= 1;
      restoreSnapshot();
      startStage(run);
      showMessage(`${reason} — Leben: ${run.lives}`, 2);
      return;
    }
    gameOver = true;
    store.clearCurrent();
    store.setLives(0);
    showGameOver();
  }

  function hitByEnemy(dirX: number, dirZ: number): void {
    if (!run || !activeLevel) return;
    const heldTotal = run.whiteCrystals + run.colors.length;
    if (heldTotal === 0) {
      loseLife('Treffer ohne Kristalle');
      return;
    }
    const previousWhite = Math.max(0, run.whiteCrystals - activeLevel.crystalCount);
    const previousColors = run.colors.filter((color) => !activeLevel!.coloredCollected.has(color));
    const dropped = activeLevel.dropCrystals(player.position, previousWhite, previousColors);
    run.whiteCrystals = 0;
    run.colors = [];
    activeLevel.refreshBonusPortal(false);
    player.velocity.x = dirX * 6;
    player.velocity.z = dirZ * 6;
    player.velocity.y = 5;
    player.onGround = false;
    jumpsUsed = 1;
    invulnerability = 1.2;
    activeLevel.burst(player.position, 0xffffff, 20, 4);
    audio.play('hit');
    showMessage(`${dropped} Kristalle verstreut — 5 Sekunden!`, 2);
  }

  function defeatEnemies(range: number): number {
    if (!activeLevel) return 0;
    let hits = 0;
    for (const enemy of activeLevel.enemies) {
      if (!enemy.alive) continue;
      const dx = enemy.position.x - player.position.x;
      const dz = enemy.position.z - player.position.z;
      const dy = enemy.position.y + 0.5 - (player.position.y + 0.8);
      if (dx * dx + dz * dz <= range * range && Math.abs(dy) < 1.5) {
        enemy.defeat();
        activeLevel.burst(enemy.position, 0xc94f4f, 18, 4);
        hits += 1;
      }
    }
    if (hits > 0) audio.play('enemy');
    return hits;
  }

  function moveHorizontal(axis: 'x' | 'z', amount: number): void {
    if (!activeLevel || amount === 0) return;
    player.position[axis] += amount;
    for (const box of activeLevel.world.colliders) {
      if (!overlapsPlayer(player.position, player.radius, player.height, box)) continue;
      if (axis === 'x') {
        player.position.x = amount > 0 ? box.min.x - player.radius : box.max.x + player.radius;
        player.velocity.x = 0;
      } else {
        player.position.z = amount > 0 ? box.min.z - player.radius : box.max.z + player.radius;
        player.velocity.z = 0;
      }
    }
  }

  function advanceStage(): void {
    if (!run) return;
    store.commit(run);
    run.stageIndex += 1;
    audio.play('portal');
    startStage(run);
  }

  function enterBonusStage(): void {
    if (!run) return;
    store.commit(run);
    run.stageIndex = STAGES_PER_LEVEL;
    audio.play('portal');
    startStage(run);
  }

  function finishLevel(bonusCompleted: boolean): void {
    if (!run) return;
    if (bonusCompleted) run.gobbos[STAGES_PER_LEVEL] = true;
    const worldIndex = run.worldIndex;
    const levelIndex = run.levelIndex;
    store.commit(run, true, bonusCompleted);
    store.clearCurrent();
    audio.play('portal');
    showLevelSelect(
      worldIndex,
      `Level ${levelIndex + 1} abgeschlossen • ${run.gobbos.filter(Boolean).length}/6 Gobbos${bonusCompleted ? ' • Bonus geschafft!' : ''}`
    );
    run = null;
  }

  function touchesPortal(portal: { position: THREE.Vector3 }): boolean {
    const dx = player.position.x - portal.position.x;
    const dz = player.position.z - portal.position.z;
    return dx * dx + dz * dz < 1.44 && Math.abs(player.position.y - portal.position.y) < 1.6;
  }

  function tick(): void {
    const dt = Math.min(clock.getDelta(), 0.05);
    const mutePressed = input.consumePressed('KeyM');
    if (mutePressed && !paused) toggleSound(() => undefined);
    const escapePressed = input.consumePressed('Escape');
    const pausePressed = input.consumePressed('KeyP');
    if (!paused && (escapePressed || pausePressed)) showPauseMenu();
    if (paused || gameOver || !activeLevel || !run) {
      if (activeLevel) renderer.render(activeLevel.world.scene, camera);
      else renderer.clear();
      requestAnimationFrame(tick);
      return;
    }

    elapsed += dt;
    invulnerability = Math.max(0, invulnerability - dt);
    portalCooldown = Math.max(0, portalCooldown - dt);
    messageTimer = Math.max(0, messageTimer - dt);
    if (messageTimer === 0) message = '';

    const mouse = input.consumeMouseDelta();
    camYaw -= mouse.x * 0.0025;
    camPitch = THREE.MathUtils.clamp(camPitch + mouse.y * 0.002, 0.05, 1.2);

    const mv = input.moveVector;
    camForward.set(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const camRight = new THREE.Vector3(-camForward.z, 0, camForward.x);
    moveDir.set(0, 0, 0)
      .addScaledVector(camForward, -mv.z)
      .addScaledVector(camRight, mv.x);

    const moving = moveDir.lengthSq() > 0.001;
    if (moving) {
      moveDir.normalize();
      player.velocity.x = moveDir.x * MOVE_SPEED;
      player.velocity.z = moveDir.z * MOVE_SPEED;
      player.faceDirection(moveDir, dt);
    } else {
      player.velocity.x *= Math.pow(0.001, dt);
      player.velocity.z *= Math.pow(0.001, dt);
    }

    if (input.consumePressed('Space')) {
      if (player.onGround) {
        player.velocity.y = JUMP_SPEED;
        player.onGround = false;
        jumpsUsed = 1;
        audio.play('jump');
      } else if (jumpsUsed === 1 && !stomping) {
        jumpsUsed = 2;
        stomping = true;
        player.startStomp();
        player.velocity.y = STOMP_SPEED;
        player.velocity.x *= 0.35;
        player.velocity.z *= 0.35;
      }
    }
    player.velocity.y += GRAVITY * dt;

    moveHorizontal('x', player.velocity.x * dt);
    moveHorizontal('z', player.velocity.z * dt);

    const previousY = player.position.y;
    player.position.y += player.velocity.y * dt;
    player.onGround = false;
    let landed = false;

    if (player.velocity.y <= 0) {
      let landingY: number | null = null;
      for (const box of activeLevel.world.colliders) {
        if (!overlapsHorizontally(player.position, player.radius, box)) continue;
        const top = box.max.y;
        if (previousY >= top - 0.08 && player.position.y <= top) {
          if (landingY === null || top > landingY) landingY = top;
        }
      }
      const distFromCenter = Math.hypot(player.position.x, player.position.z);
      if (distFromCenter < activeLevel.world.groundRadius && previousY >= 0 && player.position.y <= 0) {
        if (landingY === null || landingY < 0) landingY = 0;
      }
      if (landingY !== null) {
        player.position.y = landingY;
        player.velocity.y = 0;
        player.onGround = true;
        landed = true;
      }
    } else {
      for (const box of activeLevel.world.colliders) {
        if (!overlapsHorizontally(player.position, player.radius, box)) continue;
        const previousHead = previousY + player.height;
        const currentHead = player.position.y + player.height;
        if (previousHead <= box.min.y + 0.08 && currentHead >= box.min.y) {
          player.position.y = box.min.y - player.height;
          player.velocity.y = 0;
          break;
        }
      }
    }

    if (landed) {
      jumpsUsed = 0;
      if (stomping) {
        stomping = false;
        player.stopStomp();
        const hits = defeatEnemies(STOMP_RANGE);
        activeLevel.burst(player.position, 0xffd54a, 26, 5);
        audio.play('stomp');
        showMessage(hits > 0 ? 'Stampfer — Gegner besiegt!' : 'Stampfer!', 0.8);
      }
    }

    if (player.position.y < -8) {
      loseLife('Sturz ins Leere');
      if (gameOver) {
        renderer.render(activeLevel.world.scene, camera);
        requestAnimationFrame(tick);
        return;
      }
    }

    const tailLeft = input.consumePressed('ControlLeft');
    const tailRight = input.consumePressed('ControlRight');
    if ((tailLeft || tailRight) && player.startAttack()) {
      audio.play('tail');
      const hits = defeatEnemies(TAIL_RANGE);
      if (hits > 0) showMessage('Schwanzangriff — Gegner besiegt!');
    }

    activeLevel.update(dt, elapsed, player.position);

    for (const crystal of activeLevel.crystals) {
      if (!crystal.canCollect) continue;
      const dx = crystal.position.x - player.position.x;
      const dz = crystal.position.z - player.position.z;
      const dy = crystal.position.y - (player.position.y + 0.8);
      if (dx * dx + dz * dz > 0.9 || Math.abs(dy) > 1.1) continue;
      const color = activeLevel.collectCrystal(crystal);
      if (color === 'white') {
        run.whiteCrystals += 1;
        if (run.whiteCrystals === run.nextExtraLifeAt) {
          run.lives = Math.min(98, run.lives + 1);
          run.nextExtraLifeAt += 100;
          store.setLives(run.lives);
          audio.play('life');
          showMessage(`Extraleben! Leben: ${run.lives}`, 2);
        } else {
          audio.play('collect');
        }
      } else if (color !== null) {
        if (!run.colors.includes(color)) run.colors.push(color);
        audio.play('colored');
        showMessage(`${COLOR_NAMES[color]} Kristall: ${new Set(run.colors).size}/5`, 1.6);
      }
    }

    for (const gobbo of activeLevel.gobbos) {
      if (gobbo.collected) continue;
      const dx = gobbo.position.x - player.position.x;
      const dz = gobbo.position.z - player.position.z;
      const dy = gobbo.position.y + 0.55 - (player.position.y + 0.8);
      if (dx * dx + dz * dz < 1.21 && Math.abs(dy) < 1.2) {
        if (activeLevel.collectGobbo(gobbo)) {
          run.gobbos[run.stageIndex] = true;
          audio.play('gobbo');
          const count = run.gobbos.filter(Boolean).length;
          showMessage(run.stageIndex === STAGES_PER_LEVEL
            ? 'Sechsten Gobbo gerettet — Rückkehrportal offen!'
            : `Gobbo ${count}/6 gerettet — Ausgang offen!`, 1.8);
        }
      }
    }

    for (const enemy of activeLevel.enemies) {
      if (gameOver) break;
      if (!enemy.alive || invulnerability > 0 || stomping) continue;
      const dx = player.position.x - enemy.position.x;
      const dz = player.position.z - enemy.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.9 && Math.abs(player.position.y - enemy.position.y) < 1.1) {
        const dirX = distance > 0.001 ? dx / distance : 0;
        const dirZ = distance > 0.001 ? dz / distance : 1;
        hitByEnemy(dirX, dirZ);
      }
    }

    activeLevel.refreshPortal();
    activeLevel.refreshBonusPortal(bonusUnlocked());
    if (!gameOver && portalCooldown <= 0) {
      if (activeLevel.bonusPortal?.unlocked && touchesPortal(activeLevel.bonusPortal)) {
        enterBonusStage();
      } else if (activeLevel.portal.unlocked && touchesPortal(activeLevel.portal)) {
        if (run.stageIndex < STAGES_PER_LEVEL - 1) advanceStage();
        else finishLevel(run.stageIndex === STAGES_PER_LEVEL);
      }
    }

    if (paused || gameOver) {
      renderer.render(activeLevel.world.scene, camera);
      requestAnimationFrame(tick);
      return;
    }

    player.update(dt, moving);
    const target = player.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    const offset = new THREE.Vector3(
      Math.sin(camYaw) * Math.cos(camPitch),
      Math.sin(camPitch),
      Math.cos(camYaw) * Math.cos(camPitch)
    ).multiplyScalar(camDistance);
    camera.position.lerp(target.clone().add(offset), 1 - Math.pow(0.001, dt));
    camera.lookAt(target);

    const stageName = run.stageIndex < STAGES_PER_LEVEL ? `Stufe ${run.stageIndex + 1}/5` : 'Bonus';
    const gobboCount = run.gobbos.filter(Boolean).length;
    hud.textContent = `${WORLDS[run.worldIndex].name} • Level ${run.levelIndex + 1}/${LEVELS_PER_WORLD} • ${stageName}\nLeben: ${run.lives} • Kristalle: ${run.whiteCrystals} • Gobbos: ${gobboCount}/6 • Farben: ${new Set(run.colors).size}/5\nExtraleben bei ${run.nextExtraLifeAt} weißen Kristallen${message ? `\n${message}` : ''}`;
    renderer.render(activeLevel.world.scene, camera);
    requestAnimationFrame(tick);
  }

  showMainMenu();
  tick();
}

main();
