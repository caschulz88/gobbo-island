import * as THREE from 'three';

export class Particles {
  readonly points: THREE.Points;
  private readonly max = 240;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly lives: Float32Array;
  private readonly velocities: THREE.Vector3[] = [];
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.PointsMaterial;
  private cursor = 0;

  constructor() {
    this.positions = new Float32Array(this.max * 3);
    this.colors = new Float32Array(this.max * 3);
    this.lives = new Float32Array(this.max);
    this.positions.fill(-1000);
    for (let i = 0; i < this.max; i++) this.velocities.push(new THREE.Vector3());

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.PointsMaterial({
      size: 0.16,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  burst(origin: THREE.Vector3, color: number, count = 12, speed = 3): void {
    const base = new THREE.Color(color);
    for (let n = 0; n < count; n++) {
      const index = this.cursor % this.max;
      this.cursor += 1;
      const offset = index * 3;
      this.positions[offset] = origin.x;
      this.positions[offset + 1] = origin.y + 0.5;
      this.positions[offset + 2] = origin.z;
      this.velocities[index].set(
        (Math.random() - 0.5) * speed,
        Math.random() * speed + 1,
        (Math.random() - 0.5) * speed
      );
      this.lives[index] = 0.45 + Math.random() * 0.55;
      const colorVariation = base.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.25);
      this.colors[offset] = colorVariation.r;
      this.colors[offset + 1] = colorVariation.g;
      this.colors[offset + 2] = colorVariation.b;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }

  update(dt: number): void {
    for (let i = 0; i < this.max; i++) {
      if (this.lives[i] <= 0) continue;
      this.lives[i] -= dt;
      const offset = i * 3;
      if (this.lives[i] <= 0) {
        this.positions[offset + 1] = -1000;
        continue;
      }
      this.velocities[i].y -= 9 * dt;
      this.positions[offset] += this.velocities[i].x * dt;
      this.positions[offset + 1] += this.velocities[i].y * dt;
      this.positions[offset + 2] += this.velocities[i].z * dt;
    }
    this.geometry.attributes.position.needsUpdate = true;
  }

  reset(): void {
    this.lives.fill(0);
    this.positions.fill(-1000);
    this.geometry.attributes.position.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
