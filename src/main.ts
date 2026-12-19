import * as THREE from 'three';
import { Enemy } from './enemy';
import { Gobbo } from './gobbo';
import { Input } from './input';
import { Player } from './player';
import { World } from './world';

const GRAVITY = -28;
const MOVE_SPEED = 7;
const JUMP_SPEED = 11;
const TAIL_RANGE = 2.2;
const ISLAND_RADIUS = 18;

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

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 300);
  const world = new World();
  const player = new Player();
  player.position.set(0, 0.5, 4);
  world.scene.add(player.group);

  const gobbos = world.gobboSpawns.map((spawn, index) => {
    const gobbo = new Gobbo(index);
    gobbo.setPosition(spawn.x, spawn.y, spawn.z);
    world.scene.add(gobbo.group);
    return gobbo;
  });
  const enemies = world.enemySpawns.map((spawn, index) => {
    const enemy = new Enemy(
      spawn.position.x,
      spawn.position.y,
      spawn.position.z,
      spawn.patrolRadius,
      index
    );
    world.scene.add(enemy.group);
    return enemy;
  });

  const input = new Input(canvas);
  let camYaw = 0;
  let camPitch = 0.35;
  const camDistance = 8;
  let collected = 0;
  let elapsed = 0;
  let invulnerability = 0;
  let message = '';
  let messageTimer = 0;

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();
  const moveDir = new THREE.Vector3();
  const camForward = new THREE.Vector3();

  function showMessage(text: string): void {
    message = text;
    messageTimer = 1.4;
  }

  function moveHorizontal(axis: 'x' | 'z', amount: number): void {
    if (amount === 0) return;
    player.position[axis] += amount;
    for (const box of world.colliders) {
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
    elapsed += dt;
    invulnerability = Math.max(0, invulnerability - dt);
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

    if (input.consumePressed('Space') && player.onGround) {
      player.velocity.y = JUMP_SPEED;
      player.onGround = false;
    }
    player.velocity.y += GRAVITY * dt;

    moveHorizontal('x', player.velocity.x * dt);
    moveHorizontal('z', player.velocity.z * dt);

    const previousY = player.position.y;
    player.position.y += player.velocity.y * dt;
    player.onGround = false;

    if (player.velocity.y <= 0) {
      let landingY: number | null = null;
      for (const box of world.colliders) {
        if (!overlapsHorizontally(player.position, player.radius, box)) continue;
        const top = box.max.y;
        if (previousY >= top - 0.08 && player.position.y <= top) {
          if (landingY === null || top > landingY) landingY = top;
        }
      }
      const distFromCenter = Math.hypot(player.position.x, player.position.z);
      if (distFromCenter < ISLAND_RADIUS && previousY >= 0 && player.position.y <= 0) {
        if (landingY === null || landingY < 0) landingY = 0;
      }
      if (landingY !== null) {
        player.position.y = landingY;
        player.velocity.y = 0;
        player.onGround = true;
      }
    } else {
      for (const box of world.colliders) {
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

    if (player.position.y < -8) {
      player.position.set(0, 0.5, 4);
      player.velocity.set(0, 0, 0);
      player.onGround = false;
      invulnerability = 1;
      showMessage('Zurück zum Start!');
    }

    if (input.consumePressed('KeyF') && player.startAttack()) {
      let hit = false;
      for (const enemy of enemies) {
        if (!enemy.alive) continue;
        const dx = enemy.position.x - player.position.x;
        const dz = enemy.position.z - player.position.z;
        const dy = enemy.position.y + 0.5 - (player.position.y + 0.8);
        if (dx * dx + dz * dz <= TAIL_RANGE * TAIL_RANGE && Math.abs(dy) < 1.5) {
          enemy.defeat();
          hit = true;
        }
      }
      if (hit) showMessage('Gegner besiegt!');
    }

    for (const gobbo of gobbos) {
      gobbo.update(dt, elapsed);
      if (gobbo.collected) continue;
      const dx = gobbo.position.x - player.position.x;
      const dz = gobbo.position.z - player.position.z;
      const dy = gobbo.position.y + 0.55 - (player.position.y + 0.8);
      if (dx * dx + dz * dz < 1.21 && Math.abs(dy) < 1.2) {
        gobbo.collect();
        collected += 1;
        showMessage(collected === gobbos.length ? 'Alle Gobbos gerettet!' : 'Gobbo gerettet!');
      }
    }

    for (const enemy of enemies) {
      enemy.update(dt, elapsed, player.position);
      if (!enemy.alive || invulnerability > 0) continue;
      const dx = player.position.x - enemy.position.x;
      const dz = player.position.z - enemy.position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.9 && Math.abs(player.position.y - enemy.position.y) < 1.1) {
        const dirX = distance > 0.001 ? dx / distance : 0;
        const dirZ = distance > 0.001 ? dz / distance : 1;
        player.velocity.x = dirX * 8;
        player.velocity.z = dirZ * 8;
        player.velocity.y = 6;
        player.onGround = false;
        invulnerability = 1.1;
        showMessage('Autsch!');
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

    hud.textContent = `Gobbos: ${collected}/${gobbos.length} — Phase 2${message ? ` — ${message}` : ''}`;
    renderer.render(world.scene, camera);
    requestAnimationFrame(tick);
  }

  tick();
}

main();
