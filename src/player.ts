import * as THREE from 'three';

export class Player {
  readonly group = new THREE.Group();
  velocity = new THREE.Vector3();
  onGround = false;
  private tail: THREE.Mesh;
  private body: THREE.Mesh;
  private walkTime = 0;

  readonly radius = 0.45;
  readonly height = 1.4;

  constructor() {
    const green = new THREE.MeshToonMaterial({ color: 0x4caf50 });
    const darkGreen = new THREE.MeshToonMaterial({ color: 0x2e7d32 });
    const bellyMat = new THREE.MeshToonMaterial({ color: 0xa5d6a7 });
    const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyeBlack = new THREE.MeshBasicMaterial({ color: 0x111111 });

    // Body (rounded, pear-shaped like a gobbo)
    this.body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 18), green);
    this.body.scale.set(1, 1.15, 0.9);
    this.body.position.y = 0.75;
    this.body.castShadow = true;
    this.group.add(this.body);

    // Belly patch
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), bellyMat);
    belly.scale.set(0.85, 1, 0.5);
    belly.position.set(0, 0.68, 0.28);
    this.group.add(belly);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 18), green);
    head.position.y = 1.35;
    head.castShadow = true;
    this.group.add(head);

    // Snout
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), bellyMat);
    snout.scale.set(1, 0.7, 1.2);
    snout.position.set(0, 1.28, 0.32);
    this.group.add(snout);

    // Eyes
    for (const side of [-1, 1]) {
      const white = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), eyeWhite);
      white.position.set(side * 0.15, 1.45, 0.28);
      this.group.add(white);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeBlack);
      pupil.position.set(side * 0.15, 1.45, 0.35);
      this.group.add(pupil);
    }

    // Big gobbo ears
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), green);
      ear.scale.set(0.4, 1.4, 0.8);
      ear.position.set(side * 0.42, 1.5, -0.05);
      ear.rotation.z = side * -0.5;
      ear.castShadow = true;
      this.group.add(ear);
    }

    // Horns (small, like young gobbos)
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 8), darkGreen);
      horn.position.set(side * 0.18, 1.68, 0.05);
      horn.rotation.x = -0.3;
      this.group.add(horn);
    }

    // Arms
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.3, 6, 12), green);
      arm.position.set(side * 0.48, 0.85, 0.05);
      arm.rotation.z = side * 0.35;
      arm.castShadow = true;
      this.group.add(arm);
    }

    // Legs/feet
    for (const side of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), darkGreen);
      foot.scale.set(1, 0.6, 1.5);
      foot.position.set(side * 0.2, 0.1, 0.08);
      foot.castShadow = true;
      this.group.add(foot);
    }

    // Tail (curved, will be animated)
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.6, -0.35),
      new THREE.Vector3(0, 0.45, -0.8),
      new THREE.Vector3(0, 0.7, -1.15),
      new THREE.Vector3(0, 1.0, -1.3),
    ]);
    this.tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 16, 0.07, 8, false), darkGreen);
    this.tail.castShadow = true;
    this.group.add(this.tail);

    // Tail tip (spade shape)
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 4), darkGreen);
    tip.position.set(0, 1.05, -1.32);
    tip.rotation.x = Math.PI;
    this.group.add(tip);
  }

  get position(): THREE.Vector3 {
    return this.group.position;
  }

  update(dt: number, moving: boolean): void {
    // Idle & walk animation: body bobbing, tail wagging
    if (moving && this.onGround) this.walkTime += dt * 10;
    else this.walkTime += dt * 3;

    const bob = moving && this.onGround ? Math.abs(Math.sin(this.walkTime)) * 0.08 : Math.sin(this.walkTime) * 0.02;
    this.body.position.y = 0.75 + bob;
    this.tail.rotation.y = Math.sin(this.walkTime * 0.7) * 0.25;

    // Squash & stretch while airborne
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
