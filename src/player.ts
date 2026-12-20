import * as THREE from 'three';

export class Player {
  readonly group = new THREE.Group();
  velocity = new THREE.Vector3();
  onGround = false;
  readonly radius = 0.5;
  readonly height = 1.8;

  private readonly model = new THREE.Group();
  private readonly tailPivot = new THREE.Group();
  private readonly arms: THREE.Group[] = [];
  private readonly legs: THREE.Group[] = [];
  private walkTime = 0;
  private attackTime = 0;
  private attackCooldown = 0;
  private readonly attackDuration = 0.45;
  private stomping = false;

  constructor() {
    const green = new THREE.MeshToonMaterial({ color: 0x55a630 });
    const darkGreen = new THREE.MeshToonMaterial({ color: 0x2b6a2d });
    const bellyMaterial = new THREE.MeshToonMaterial({ color: 0xe9d88a });
    const mouthMaterial = new THREE.MeshBasicMaterial({ color: 0x3d2818 });
    const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyeBlack = new THREE.MeshBasicMaterial({ color: 0x101010 });
    const toothMaterial = new THREE.MeshBasicMaterial({ color: 0xfff4d6 });

    this.group.add(this.model);

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 18), green);
    torso.scale.set(0.95, 1.15, 0.78);
    torso.position.set(0, 0.86, 0);
    torso.castShadow = true;
    this.model.add(torso);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 14), bellyMaterial);
    belly.scale.set(0.82, 1.15, 0.38);
    belly.position.set(0, 0.83, 0.31);
    this.model.add(belly);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 18), green);
    head.scale.set(1.05, 0.9, 0.95);
    head.position.set(0, 1.43, 0.06);
    head.castShadow = true;
    this.model.add(head);

    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), green);
    snout.scale.set(1.12, 0.48, 1.65);
    snout.position.set(0, 1.34, 0.62);
    snout.castShadow = true;
    this.model.add(snout);

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 14), bellyMaterial);
    jaw.scale.set(1.08, 0.3, 1.45);
    jaw.position.set(0, 1.19, 0.64);
    this.model.add(jaw);

    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.06), mouthMaterial);
    mouth.position.set(0, 1.23, 1.12);
    this.model.add(mouth);

    for (const side of [-1, 1]) {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), darkGreen);
      nostril.scale.set(1, 0.45, 1);
      nostril.position.set(side * 0.14, 1.46, 1.0);
      this.model.add(nostril);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), eyeWhite);
      eye.scale.set(1, 1.05, 0.85);
      eye.position.set(side * 0.19, 1.72, 0.2);
      this.model.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), eyeBlack);
      pupil.scale.set(1, 1, 0.55);
      pupil.position.set(side * 0.19, 1.74, 0.305);
      this.model.add(pupil);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), eyeWhite);
      glint.position.set(side * 0.19 + 0.015, 1.77, 0.335);
      this.model.add(glint);

      for (let i = 0; i < 3; i++) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 8), toothMaterial);
        tooth.position.set(side * (0.3 - i * 0.04), 1.2, 0.7 + i * 0.16);
        tooth.rotation.z = Math.PI;
        this.model.add(tooth);
      }

      const arm = new THREE.Group();
      arm.position.set(side * 0.43, 1.0, 0.08);
      const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.26, 6, 12), green);
      armMesh.position.set(side * 0.05, -0.18, 0.05);
      armMesh.rotation.z = side * -0.25;
      armMesh.castShadow = true;
      arm.add(armMesh);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), darkGreen);
      hand.scale.set(1, 0.75, 1.1);
      hand.position.set(side * 0.09, -0.36, 0.13);
      hand.castShadow = true;
      arm.add(hand);
      this.model.add(arm);
      this.arms.push(arm);

      const leg = new THREE.Group();
      leg.position.set(side * 0.24, 0.48, 0);
      const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 6, 12), green);
      legMesh.position.set(0, -0.18, 0);
      legMesh.castShadow = true;
      leg.add(legMesh);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), darkGreen);
      foot.scale.set(1.05, 0.55, 1.45);
      foot.position.set(0, -0.36, 0.16);
      foot.castShadow = true;
      leg.add(foot);
      for (const toeOffset of [-0.09, 0, 0.09]) {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), green);
        toe.scale.set(1, 0.6, 1.2);
        toe.position.set(toeOffset, -0.38, 0.38);
        leg.add(toe);
      }
      this.model.add(leg);
      this.legs.push(leg);
    }

    this.tailPivot.position.set(0, 0.66, -0.3);
    this.tailPivot.rotation.x = -0.12;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.65, 16), green);
    tail.position.set(0, 0, -0.72);
    tail.rotation.x = -Math.PI / 2;
    tail.castShadow = true;
    this.tailPivot.add(tail);

    const scutes = [
      { z: -0.2, y: 0.22, size: 0.09 },
      { z: -0.5, y: 0.18, size: 0.08 },
      { z: -0.8, y: 0.14, size: 0.07 },
      { z: -1.1, y: 0.09, size: 0.055 },
      { z: -1.35, y: 0.05, size: 0.04 },
    ];
    for (const data of scutes) {
      const scute = new THREE.Mesh(new THREE.ConeGeometry(data.size, data.size * 1.5, 6), darkGreen);
      scute.position.set(0, data.y, data.z);
      scute.castShadow = true;
      this.tailPivot.add(scute);
    }
    this.model.add(this.tailPivot);
  }

  get position(): THREE.Vector3 {
    return this.group.position;
  }

  startAttack(): boolean {
    if (this.attackCooldown > 0) return false;
    this.attackTime = this.attackDuration;
    this.attackCooldown = 0.65;
    return true;
  }

  startStomp(): void {
    this.stomping = true;
  }

  stopStomp(): void {
    this.stomping = false;
    this.model.rotation.x = 0;
  }

  update(dt: number, moving: boolean): void {
    this.attackTime = Math.max(0, this.attackTime - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    const walking = moving && this.onGround;
    this.walkTime += dt * (walking ? 10 : 3);
    const stride = walking ? Math.sin(this.walkTime) : 0;

    this.model.position.y = walking
      ? Math.abs(Math.sin(this.walkTime)) * 0.055
      : Math.sin(this.walkTime) * 0.015;
    this.model.rotation.x = THREE.MathUtils.lerp(
      this.model.rotation.x,
      this.stomping ? 0.45 : 0,
      Math.min(dt * 14, 1)
    );
    if (this.attackTime > 0) {
      const progress = 1 - this.attackTime / this.attackDuration;
      this.tailPivot.rotation.y = Math.sin(progress * Math.PI * 2) * 1.25;
    } else {
      this.tailPivot.rotation.y = Math.sin(this.walkTime * 0.65) * (walking ? 0.38 : 0.2);
    }

    this.arms.forEach((arm, index) => {
      arm.rotation.x = -0.12 + stride * (index === 0 ? 0.45 : -0.45);
    });
    this.legs.forEach((leg, index) => {
      leg.rotation.x = stride * (index === 0 ? -0.35 : 0.35);
    });

    if (!this.onGround) {
      const stretch = THREE.MathUtils.clamp(this.velocity.y * 0.03, -0.15, 0.2);
      this.group.scale.set(1 - stretch * 0.5, 1 + stretch, 1 - stretch * 0.5);
    } else {
      this.group.scale.lerp(new THREE.Vector3(1, 1, 1), 0.2);
    }
  }

  faceDirection(dir: THREE.Vector3, dt: number): void {
    if (dir.lengthSq() > 0.001) {
      const targetAngle = Math.atan2(dir.x, dir.z);
      let diff = targetAngle - this.group.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.group.rotation.y += diff * Math.min(dt * 12, 1);
    }
  }
}
