import * as THREE from 'three';
import { Input } from './input';
import { Player } from './player';
import { World } from './world';

const GRAVITY = -28;
const MOVE_SPEED = 7;
const JUMP_SPEED = 11;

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

  const input = new Input(canvas);

  // Third-person orbit camera state
  let camYaw = 0;
  let camPitch = 0.35;
  const camDistance = 8;

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();
  const moveDir = new THREE.Vector3();
  const camForward = new THREE.Vector3();

  function tick(): void {
    const dt = Math.min(clock.getDelta(), 0.05);

    // --- Camera orbit via mouse ---
    const mouse = input.consumeMouseDelta();
    camYaw -= mouse.x * 0.0025;
    camPitch = THREE.MathUtils.clamp(camPitch + mouse.y * 0.002, 0.05, 1.2);

    // --- Movement relative to camera ---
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

    // --- Jump & gravity ---
    if (input.jumpPressed && player.onGround) {
      player.velocity.y = JUMP_SPEED;
      player.onGround = false;
    }
    player.velocity.y += GRAVITY * dt;

    // --- Integrate position ---
    player.position.x += player.velocity.x * dt;
    player.position.y += player.velocity.y * dt;
    player.position.z += player.velocity.z * dt;

    // --- Ground collision (simple: island top at y=0) ---
    const distFromCenter = Math.hypot(player.position.x, player.position.z);
    const onIsland = distFromCenter < 18;
    if (onIsland && player.position.y <= 0 && player.velocity.y <= 0) {
      player.position.y = 0;
      player.velocity.y = 0;
      player.onGround = true;
    } else {
      player.onGround = false;
    }

    // --- Respawn if fallen into the ocean ---
    if (player.position.y < -8) {
      player.position.set(0, 0.5, 4);
      player.velocity.set(0, 0, 0);
    }

    // --- Keep player inside island bounds (soft wall) ---
    if (distFromCenter > 17.5 && player.position.y < 2) {
      const angle = Math.atan2(player.position.z, player.position.x);
      player.position.x = Math.cos(angle) * 17.5;
      player.position.z = Math.sin(angle) * 17.5;
    }

    player.update(dt, moving);

    // --- Follow camera ---
    const target = player.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    const offset = new THREE.Vector3(
      Math.sin(camYaw) * Math.cos(camPitch),
      Math.sin(camPitch),
      Math.cos(camYaw) * Math.cos(camPitch)
    ).multiplyScalar(camDistance);
    camera.position.lerp(target.clone().add(offset), 1 - Math.pow(0.001, dt));
    camera.lookAt(target);

    hud.textContent = `Gobbo Island — Phase 1`;
    renderer.render(world.scene, camera);
    requestAnimationFrame(tick);
  }

  tick();
}

main();
