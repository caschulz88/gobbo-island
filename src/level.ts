import * as THREE from 'three';
import { CRYSTAL_COLORS, Crystal, type CrystalColor } from './crystal';
import type { ColoredCrystal, LevelConfig } from './config';
import { Enemy } from './enemy';
import { Gobbo } from './gobbo';
import { Particles } from './particles';
import { Portal } from './portal';
import { World } from './world';

export class Level {
  readonly world: World;
  readonly gobbos: Gobbo[];
  readonly crystals: Crystal[];
  readonly enemies: Enemy[];
  readonly portal: Portal;
  readonly bonusPortal: Portal | null;
  readonly particles: Particles;
  crystalCount = 0;
  stageCompleted: boolean;
  readonly coloredCollected = new Set<ColoredCrystal>();

  constructor(readonly config: LevelConfig) {
    this.world = new World(config);
    this.gobbos = this.world.gobboSpawns.map((spawn, index) => {
      const gobbo = new Gobbo(index);
      gobbo.setPosition(spawn.x, spawn.y, spawn.z);
      this.world.scene.add(gobbo.group);
      return gobbo;
    });
    this.crystals = this.world.crystalSpawns.map((spawn, index) => {
      const crystal = new Crystal(spawn, index);
      this.world.scene.add(crystal.group);
      return crystal;
    });
    this.enemies = this.world.enemySpawns.map((spawn, index) => {
      const enemy = new Enemy(
        spawn.position.x,
        spawn.position.y,
        spawn.position.z,
        spawn.patrolRadius,
        index
      );
      this.world.scene.add(enemy.group);
      return enemy;
    });
    this.portal = new Portal(this.world.portalSpawn);
    this.world.scene.add(this.portal.group);
    this.bonusPortal = this.world.bonusPortalSpawn
      ? new Portal(this.world.bonusPortalSpawn)
      : null;
    if (this.bonusPortal) this.world.scene.add(this.bonusPortal.group);
    this.particles = new Particles();
    this.world.scene.add(this.particles.points);
    this.stageCompleted = config.gobboCollected;
    this.refreshPortal();
  }

  get playerSpawn(): THREE.Vector3 {
    return this.world.playerSpawn;
  }

  reset(): void {
    for (const gobbo of this.gobbos) gobbo.reset();
    for (const crystal of this.crystals) crystal.reset();
    for (const enemy of this.enemies) enemy.reset();
    this.portal.reset();
    this.bonusPortal?.reset();
    this.particles.reset();
    this.crystalCount = 0;
    this.coloredCollected.clear();
    this.stageCompleted = this.config.gobboCollected;
    this.refreshPortal();
  }

  update(dt: number, elapsed: number, playerPosition: THREE.Vector3): void {
    for (const gobbo of this.gobbos) gobbo.update(dt, elapsed);
    for (const crystal of this.crystals) crystal.update(dt, elapsed);
    for (const enemy of this.enemies) enemy.update(dt, elapsed, playerPosition);
    this.portal.update(dt, elapsed);
    this.bonusPortal?.update(dt, elapsed);
    this.particles.update(dt);
    this.refreshPortal();
  }

  refreshPortal(): void {
    this.portal.setUnlocked(this.stageCompleted);
  }

  refreshBonusPortal(unlocked: boolean): void {
    this.bonusPortal?.setUnlocked(unlocked);
  }

  collectGobbo(gobbo: Gobbo): boolean {
    if (gobbo.collected) return false;
    gobbo.collect();
    this.stageCompleted = true;
    this.particles.burst(gobbo.position, 0xffd54a, 24, 4);
    this.refreshPortal();
    return true;
  }

  collectCrystal(crystal: Crystal): CrystalColor | null {
    if (!crystal.canCollect) return null;
    crystal.collect();
    if (crystal.color === 'white') {
      this.crystalCount += 1;
    } else {
      this.coloredCollected.add(crystal.color);
    }
    this.particles.burst(
      crystal.position,
      CRYSTAL_COLORS[crystal.color],
      crystal.color === 'white' ? 6 : 18,
      crystal.color === 'white' ? 2 : 4
    );
    return crystal.color;
  }

  dropCrystals(
    origin: THREE.Vector3,
    previousWhiteCount = 0,
    previousColors: ColoredCrystal[] = []
  ): number {
    for (let i = 0; i < Math.max(0, previousWhiteCount); i++) {
      this.addTemporaryCrystal('white', origin);
    }
    for (const color of previousColors) {
      if (!this.coloredCollected.has(color)) this.addTemporaryCrystal(color, origin);
    }
    const held = this.crystals.filter((crystal) => crystal.state === 'held');
    held.forEach((crystal, index) => crystal.drop(origin, index, held.length));
    this.crystalCount = 0;
    this.coloredCollected.clear();
    return held.length;
  }

  burst(position: THREE.Vector3, color: number, count = 16, speed = 3): void {
    this.particles.burst(position, color, count, speed);
  }

  dispose(): void {
    this.world.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh) && !(object instanceof THREE.Points)) return;
      object.geometry.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) material.dispose();
    });
  }

  private addTemporaryCrystal(color: CrystalColor, origin: THREE.Vector3): void {
    const crystal = new Crystal({ color, position: origin.clone() }, this.crystals.length, true);
    crystal.collect();
    this.world.scene.add(crystal.group);
    this.crystals.push(crystal);
    if (color === 'white') this.crystalCount += 1;
    else this.coloredCollected.add(color);
  }
}
