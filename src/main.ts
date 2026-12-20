import * as THREE from 'three';
import type { CrystalColor } from './crystal';
import { Input } from './input';
import { Level } from './level';
import { Player } from './player';
import type { LevelKind } from './world';

const GRAVITY = -28;
const MOVE_SPEED = 7;
const JUMP_SPEED = 11;
const STOMP_SPEED = -24;
const TAIL_RANGE = 2.2;
const STOMP_RANGE = 2.6;
const COLOR_NAMES: Record<Exclude<CrystalColor, 'white'>, string> = {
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
  const overlay = document.getElementById('overlay')!;
  const overlayTitle = document.getElementById('overlay-title')!;
  const overlayText = document.getElementById('overlay-text')!;
  const overlayButton = document.getElementById('overlay-button') as HTMLButtonElement;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 300);
  const levels: Record<LevelKind, Level> = {
    main: new Level('main'),
    bonus: new Level('bonus'),
  };
  let activeLevel = levels.main;
  const player = new Player();
  const input = new Input(canvas);

  let camYaw = 0;
  let camPitch = 0.35;
  const camDistance = 8;
  let lives = 2;
  let elapsed = 0;
  let invulnerability = 0;
  let message = '';
  let messageTimer = 0;
  let jumpsUsed = 0;
  let stomping = false;
  let portalCooldown = 0;
  let gameOver = false;

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();
  const moveDir = new THREE.Vector3();
  const camForward = new THREE.Vector3();

  function showMessage(text: string, duration = 1.4): void {
    message = text;
    messageTimer = duration;
  }

  function resetPlayerAtSpawn(): void {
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
  }

  function activateLevel(kind: LevelKind, resetTarget: boolean): void {
    if (resetTarget) levels[kind].reset();
    player.group.removeFromParent();
    activeLevel = levels[kind];
    activeLevel.world.scene.add(player.group);
    resetPlayerAtSpawn();
    camera.position.copy(player.position).add(new THREE.Vector3(0, 4, 8));
    camera.lookAt(player.position);
  }

  function startNewGame(): void {
    gameOver = false;
    overlay.hidden = true;
    lives = 2;
    message = '';
    messageTimer = 0;
    levels.main.reset();
    levels.bonus.reset();
    activateLevel('main', false);
    showMessage('Neues Spiel — viel Glück!', 2);
  }

  function loseLife(): void {
    if (lives > 0) {
      lives -= 1;
      activeLevel.reset();
      resetPlayerAtSpawn();
      showMessage(`Level neu gestartet — Leben: ${lives}`, 2);
      return;
    }
    gameOver = true;
    overlayTitle.textContent = 'Game over';
    overlayText.textContent = 'Croc hat keine Leben mehr. Starte ein neues Spiel.';
    overlayButton.textContent = 'Neu starten';
    overlay.hidden = false;
  }

  function hitByEnemy(dirX: number, dirZ: number): void {
    if (!activeLevel.hasCrystals) {
      loseLife();
      return;
    }
    const dropped = activeLevel.dropCrystals(player.position);
    player.velocity.x = dirX * 6;
    player.velocity.z = dirZ * 6;
    player.velocity.y = 5;
    player.onGround = false;
    jumpsUsed = 1;
    invulnerability = 1.2;
    showMessage(`${dropped} Kristalle verstreut — 5 Sekunden!`, 2);
  }

  function defeatEnemies(range: number): number {
    let hits = 0;
    for (const enemy of activeLevel.enemies) {
      if (!enemy.alive) continue;
      const dx = enemy.position.x - player.position.x;
      const dz = enemy.position.z - player.position.z;
      const dy = enemy.position.y + 0.5 - (player.position.y + 0.8);
      if (dx * dx + dz * dz <= range * range && Math.abs(dy) < 1.5) {
        enemy.defeat();
        hits += 1;
      }
    }
    return hits;
  }

  function moveHorizontal(axis: 'x' | 'z', amount: number): void {
    if (amount === 0) return;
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

  function tick(): void {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (gameOver) {
      renderer.render(activeLevel.world.scene, camera);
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
        showMessage(hits > 0 ? 'Stampfer — Gegner besiegt!' : 'Stampfer!', 0.8);
      }
    }

    if (player.position.y < -8) {
      resetPlayerAtSpawn();
      showMessage('Zurück zum Start!');
    }

    const tailLeft = input.consumePressed('ControlLeft');
    const tailRight = input.consumePressed('ControlRight');
    if ((tailLeft || tailRight) && player.startAttack()) {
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
        if (activeLevel.crystalCount === activeLevel.nextExtraLifeAt) {
          lives = Math.min(98, lives + 1);
          activeLevel.nextExtraLifeAt += 100;
          showMessage(`Extraleben! Leben: ${lives}`, 2);
        }
      } else if (color !== null) {
        showMessage(`${COLOR_NAMES[color]} Kristall: ${activeLevel.coloredCollected.size}/5`, 1.6);
      }
    }

    for (const gobbo of activeLevel.gobbos) {
      if (gobbo.collected) continue;
      const dx = gobbo.position.x - player.position.x;
      const dz = gobbo.position.z - player.position.z;
      const dy = gobbo.position.y + 0.55 - (player.position.y + 0.8);
      if (dx * dx + dz * dz < 1.21 && Math.abs(dy) < 1.2) {
        if (activeLevel.collectGobbo(gobbo)) {
          const allCollected = activeLevel.collectedGobbos === activeLevel.gobbos.length;
          const text = activeLevel.kind === 'bonus' && allCollected
            ? 'Bonusziel erfüllt — Portal offen!'
            : allCollected ? 'Alle Gobbos gerettet!' : 'Gobbo gerettet!';
          showMessage(text, 1.8);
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
    if (!gameOver && portalCooldown <= 0 && activeLevel.portal.unlocked) {
      const dx = player.position.x - activeLevel.portal.position.x;
      const dz = player.position.z - activeLevel.portal.position.z;
      if (dx * dx + dz * dz < 1.44 && Math.abs(player.position.y - activeLevel.portal.position.y) < 1.6) {
        if (activeLevel.kind === 'main') {
          activateLevel('bonus', true);
          showMessage('Bonuslevel betreten!', 2);
        } else {
          activateLevel('main', false);
          showMessage('Bonuslevel geschafft — zurück im Hauptlevel!', 2);
        }
      }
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

    const levelName = activeLevel.kind === 'main' ? 'Hauptlevel' : 'Bonuslevel';
    const colorStatus = activeLevel.kind === 'main'
      ? `  •  Farben: ${activeLevel.coloredCollected.size}/5`
      : '';
    hud.textContent = `${levelName}  •  Leben: ${lives}  •  Kristalle: ${activeLevel.crystalCount}  •  Gobbos: ${activeLevel.collectedGobbos}/${activeLevel.gobbos.length}\nExtraleben bei ${activeLevel.nextExtraLifeAt} weißen Kristallen${colorStatus}${message ? `\n${message}` : ''}`;
    renderer.render(activeLevel.world.scene, camera);
    requestAnimationFrame(tick);
  }

  overlayButton.addEventListener('click', startNewGame);
  startNewGame();
  tick();
}

main();
