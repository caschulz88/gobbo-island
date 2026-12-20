import * as THREE from 'three';

export class Enemy {
  readonly group = new THREE.Group();
  readonly radius = 0.4;
  alive = true;
  private readonly origin: THREE.Vector3;
  private readonly patrolRadius: number;
  private readonly phase: number;
  private readonly baseY: number;

  constructor(x: number, y: number, z: number, patrolRadius: number, index: number) {
    this.origin = new THREE.Vector3(x, y, z);
    this.baseY = y;
    this.patrolRadius = patrolRadius;
    this.phase = index * 1.37;
    this.group.position.copy(this.origin);

    const red = new THREE.MeshToonMaterial({ color: 0xc94f4f });
    const darkRed = new THREE.MeshToonMaterial({ color: 0x7f2d3b });
    const bellyMaterial = new THREE.MeshToonMaterial({ color: 0xe8a598 });
    const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyeBlack = new THREE.MeshBasicMaterial({ color: 0x111111 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), red);
    body.scale.set(1, 1.05, 0.85);
    body.position.y = 0.46;
    body.castShadow = true;
    this.group.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 12), bellyMaterial);
    belly.scale.set(0.8, 0.9, 0.4);
    belly.position.set(0, 0.43, 0.25);
    this.group.add(belly);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 14), red);
    head.scale.set(1.05, 0.85, 0.95);
    head.position.set(0, 0.88, 0.04);
    head.castShadow = true;
    this.group.add(head);

    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), darkRed);
    snout.scale.set(1.1, 0.55, 1.25);
    snout.position.set(0, 0.8, 0.27);
    this.group.add(snout);

    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 8), darkRed);
      horn.position.set(side * 0.19, 1.13, 0);
      horn.rotation.z = side * -0.35;
      this.group.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), eyeWhite);
      eye.position.set(side * 0.12, 0.94, 0.23);
      this.group.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeBlack);
      pupil.position.set(side * 0.12, 0.94, 0.29);
      this.group.add(pupil);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), darkRed);
      brow.position.set(side * 0.12, 1.02, 0.27);
      brow.rotation.z = side * 0.35;
      this.group.add(brow);

      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), darkRed);
      foot.scale.set(1, 0.55, 1.35);
      foot.position.set(side * 0.17, 0.09, 0.08);
      foot.castShadow = true;
      this.group.add(foot);
    }

    for (let i = 0; i < 3; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 6), darkRed);
      spike.position.set(0, 0.78 - i * 0.2, -0.28);
      spike.rotation.x = -0.5;
      this.group.add(spike);
    }
  }

  get position(): THREE.Vector3 {
    return this.group.position;
  }

  update(dt: number, elapsed: number, playerPosition: THREE.Vector3): void {
    if (!this.alive) return;

    const playerDx = playerPosition.x - this.group.position.x;
    const playerDz = playerPosition.z - this.group.position.z;
    const playerDistance = Math.hypot(playerDx, playerDz);
    const chasing = playerDistance < 4 && Math.abs(playerPosition.y - this.baseY) < 1.5;

    let targetX: number;
    let targetZ: number;
    if (chasing) {
      targetX = playerPosition.x;
      targetZ = playerPosition.z;
    } else {
      const angle = elapsed * 0.8 + this.phase;
      targetX = this.origin.x + Math.cos(angle) * this.patrolRadius;
      targetZ = this.origin.z + Math.sin(angle) * this.patrolRadius;
    }

    const originDx = targetX - this.origin.x;
    const originDz = targetZ - this.origin.z;
    const originDistance = Math.hypot(originDx, originDz);
    if (originDistance > this.patrolRadius) {
      targetX = this.origin.x + (originDx / originDistance) * this.patrolRadius;
      targetZ = this.origin.z + (originDz / originDistance) * this.patrolRadius;
    }

    const dx = targetX - this.group.position.x;
    const dz = targetZ - this.group.position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 0.04) {
      const speed = chasing ? 2.4 : 1.2;
      const step = Math.min(distance, speed * dt);
      this.group.position.x += (dx / distance) * step;
      this.group.position.z += (dz / distance) * step;
      this.group.rotation.y = Math.atan2(dx, dz);
    }
    this.group.position.y = this.baseY + Math.abs(Math.sin(elapsed * 7 + this.phase)) * 0.035;
  }

  defeat(): void {
    this.alive = false;
    this.group.visible = false;
  }

  reset(): void {
    this.alive = true;
    this.group.visible = true;
    this.group.position.copy(this.origin);
    this.group.rotation.set(0, 0, 0);
  }
}
