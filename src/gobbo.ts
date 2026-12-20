import * as THREE from 'three';

export class Gobbo {
  readonly group = new THREE.Group();
  collected = false;
  private baseY = 0;
  private readonly spawn = new THREE.Vector3();
  private readonly phase: number;

  constructor(index: number) {
    this.phase = index * 0.73;
    const brown = new THREE.MeshToonMaterial({ color: 0x8d6e63 });
    const darkBrown = new THREE.MeshToonMaterial({ color: 0x5d4037 });
    const bellyMaterial = new THREE.MeshToonMaterial({ color: 0xd7b98a });
    const eyeWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyeBlack = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xfff59d,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), brown);
    body.scale.set(1, 1.1, 0.9);
    body.position.y = 0.4;
    body.castShadow = true;
    this.group.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12), bellyMaterial);
    belly.scale.set(0.8, 1, 0.45);
    belly.position.set(0, 0.37, 0.23);
    this.group.add(belly);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 14), brown);
    head.position.y = 0.8;
    head.castShadow = true;
    this.group.add(head);

    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bellyMaterial);
    snout.scale.set(1, 0.7, 1.1);
    snout.position.set(0, 0.74, 0.24);
    this.group.add(snout);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 10), brown);
      ear.scale.set(0.45, 1.35, 0.75);
      ear.position.set(side * 0.3, 0.91, -0.02);
      ear.rotation.z = side * -0.55;
      ear.castShadow = true;
      this.group.add(ear);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), eyeWhite);
      eye.position.set(side * 0.1, 0.86, 0.21);
      this.group.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeBlack);
      pupil.position.set(side * 0.1, 0.86, 0.27);
      this.group.add(pupil);

      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 5, 8), brown);
      arm.position.set(side * 0.31, 0.43, 0.04);
      arm.rotation.z = side * 0.45;
      this.group.add(arm);

      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), darkBrown);
      foot.scale.set(1, 0.55, 1.35);
      foot.position.set(side * 0.14, 0.08, 0.07);
      foot.castShadow = true;
      this.group.add(foot);
    }

    const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 24), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    this.group.add(ring);
  }

  get position(): THREE.Vector3 {
    return this.group.position;
  }

  setPosition(x: number, y: number, z: number): void {
    this.group.position.set(x, y, z);
    this.spawn.set(x, y, z);
    this.baseY = y;
  }

  update(dt: number, elapsed: number): void {
    if (this.collected) return;
    this.group.position.y = this.baseY + 0.12 + Math.sin(elapsed * 2.4 + this.phase) * 0.1;
    this.group.rotation.y += dt * 1.4;
  }

  collect(): void {
    this.collected = true;
    this.group.visible = false;
  }

  reset(): void {
    this.collected = false;
    this.group.visible = true;
    this.group.position.copy(this.spawn);
    this.group.rotation.set(0, 0, 0);
    this.baseY = this.spawn.y;
  }
}
