import * as THREE from 'three';

export class Portal {
  readonly group = new THREE.Group();
  unlocked = false;
  private readonly ring: THREE.Mesh;
  private readonly innerRing: THREE.Mesh;
  private readonly ringMaterial: THREE.MeshToonMaterial;
  private readonly discMaterial: THREE.MeshBasicMaterial;
  private readonly light: THREE.PointLight;

  constructor(position: THREE.Vector3) {
    this.group.position.copy(position);
    this.ringMaterial = new THREE.MeshToonMaterial({ color: 0x616161 });
    this.discMaterial = new THREE.MeshBasicMaterial({
      color: 0x263238,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.0, 0.22, 24),
      new THREE.MeshToonMaterial({ color: 0x546e7a })
    );
    base.position.y = 0.11;
    base.castShadow = true;
    this.group.add(base);

    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.12, 12, 32), this.ringMaterial);
    this.ring.position.y = 1.3;
    this.ring.castShadow = true;
    this.group.add(this.ring);

    this.innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.045, 10, 28), this.ringMaterial);
    this.innerRing.position.y = 1.3;
    this.group.add(this.innerRing);

    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.86, 32), this.discMaterial);
    disc.position.set(0, 1.3, -0.02);
    this.group.add(disc);

    this.light = new THREE.PointLight(0xffd54a, 0, 8);
    this.light.position.y = 1.4;
    this.group.add(this.light);
    this.applyState();
  }

  get position(): THREE.Vector3 {
    return this.group.position;
  }

  setUnlocked(unlocked: boolean): void {
    if (this.unlocked === unlocked) return;
    this.unlocked = unlocked;
    this.applyState();
  }

  update(dt: number, elapsed: number): void {
    this.ring.rotation.z += dt * (this.unlocked ? 1.8 : 0.25);
    this.innerRing.rotation.z -= dt * (this.unlocked ? 2.4 : 0.4);
    this.discMaterial.opacity = (this.unlocked ? 0.5 : 0.3) + Math.sin(elapsed * 3) * 0.08;
    const pulse = this.unlocked ? 1 + Math.sin(elapsed * 4) * 0.04 : 1;
    this.ring.scale.setScalar(pulse);
  }

  reset(): void {
    this.unlocked = false;
    this.ring.rotation.set(0, 0, 0);
    this.innerRing.rotation.set(0, 0, 0);
    this.applyState();
  }

  private applyState(): void {
    const color = this.unlocked ? 0xffd54a : 0x616161;
    this.ringMaterial.color.setHex(color);
    this.ringMaterial.emissive.setHex(this.unlocked ? 0xffb300 : 0x000000);
    this.ringMaterial.emissiveIntensity = this.unlocked ? 0.8 : 0;
    this.discMaterial.color.setHex(this.unlocked ? 0x64ffda : 0x263238);
    this.light.intensity = this.unlocked ? 2 : 0;
  }
}
