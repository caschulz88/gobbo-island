import * as THREE from 'three';

export const CRYSTAL_COLORS = {
  white: 0xffffff,
  red: 0xff3b30,
  pink: 0xff4fa3,
  yellow: 0xffd928,
  green: 0x35d07f,
  blue: 0x3498ff,
} as const;

export type CrystalColor = keyof typeof CRYSTAL_COLORS;
export type CrystalState = 'available' | 'held' | 'dropped' | 'expired';

export interface CrystalSpawn {
  position: THREE.Vector3;
  color: CrystalColor;
}

export class Crystal {
  readonly group = new THREE.Group();
  readonly color: CrystalColor;
  state: CrystalState = 'available';
  private readonly spawn: THREE.Vector3;
  private readonly phase: number;
  private baseY: number;
  private dropTime = 0;
  private readonly dropOrigin = new THREE.Vector3();
  private readonly dropVelocity = new THREE.Vector3();

  constructor(spawn: CrystalSpawn, index: number, readonly temporary = false) {
    this.color = spawn.color;
    this.spawn = spawn.position.clone();
    this.baseY = spawn.position.y;
    this.phase = index * 0.61;
    this.group.position.copy(this.spawn);

    const color = CRYSTAL_COLORS[this.color];
    const material = new THREE.MeshToonMaterial({
      color,
      emissive: color,
      emissiveIntensity: this.color === 'white' ? 0.18 : 0.4,
    });
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(this.color === 'white' ? 0.16 : 0.23, 0),
      material
    );
    mesh.scale.y = 1.35;
    mesh.castShadow = this.color !== 'white';
    this.group.add(mesh);
  }

  get position(): THREE.Vector3 {
    return this.group.position;
  }

  get canCollect(): boolean {
    return this.state === 'available' || this.state === 'dropped';
  }

  update(dt: number, elapsed: number): void {
    if (this.state === 'held' || this.state === 'expired') {
      this.group.visible = false;
      return;
    }

    if (this.state === 'available') {
      this.group.visible = true;
      this.group.position.y = this.baseY + Math.sin(elapsed * 2.8 + this.phase) * 0.12;
      this.group.rotation.y += dt * 2.2;
      return;
    }

    this.dropTime += dt;
    const remaining = 5 - this.dropTime;
    if (remaining <= 0) {
      this.state = 'expired';
      this.group.visible = false;
      return;
    }

    const travel = Math.min(this.dropTime, 0.75);
    this.group.position.x = this.dropOrigin.x + this.dropVelocity.x * travel;
    this.group.position.z = this.dropOrigin.z + this.dropVelocity.z * travel;
    const ballisticY = this.dropOrigin.y + this.dropVelocity.y * this.dropTime - 6 * this.dropTime * this.dropTime;
    this.group.position.y = Math.max(this.dropOrigin.y - 0.35, ballisticY);
    this.group.rotation.y += dt * 5;
    this.group.visible = Math.floor(remaining * 10) % 2 === 0;
  }

  collect(): void {
    if (!this.canCollect) return;
    this.state = 'held';
    this.group.visible = false;
  }

  drop(origin: THREE.Vector3, index: number, total: number): void {
    if (this.state !== 'held') return;
    this.state = 'dropped';
    this.dropTime = 0;
    this.group.visible = true;
    this.dropOrigin.copy(origin).add(new THREE.Vector3(0, 0.9, 0));
    const angle = (index / Math.max(total, 1)) * Math.PI * 2 + (index % 3) * 0.17;
    const speed = 2.2 + (index % 5) * 0.35;
    this.dropVelocity.set(
      Math.cos(angle) * speed,
      4.5 + (index % 4) * 0.45,
      Math.sin(angle) * speed
    );
    this.group.position.copy(this.dropOrigin);
  }

  reset(): void {
    if (this.temporary) {
      this.state = 'expired';
      this.group.visible = false;
      return;
    }
    this.state = 'available';
    this.dropTime = 0;
    this.baseY = this.spawn.y;
    this.group.visible = true;
    this.group.position.copy(this.spawn);
    this.group.rotation.set(0, 0, 0);
  }
}
