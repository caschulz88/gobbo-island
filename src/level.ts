import * as THREE from 'three';
import { Crystal, CrystalColor } from './crystal';
import { Enemy } from './enemy';
import { Gobbo } from './gobbo';
import { Portal } from './portal';
import { LevelKind, World } from './world';

export class Level {
  readonly world: World;
  readonly gobbos: Gobbo[];
  readonly crystals: Crystal[];
  readonly enemies: Enemy[];
  readonly portal: Portal;
  crystalCount = 0;
  nextExtraLifeAt = 100;
  collectedGobbos = 0;
  readonly coloredCollected = new Set<CrystalColor>();

  constructor(readonly kind: LevelKind) {
    this.world = new World(kind);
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
  }

  get playerSpawn(): THREE.Vector3 {
    return this.world.playerSpawn;
  }

  get hasCrystals(): boolean {
    return this.crystals.some((crystal) => crystal.state === 'held');
  }

  reset(): void {
    for (const gobbo of this.gobbos) gobbo.reset();
    for (const crystal of this.crystals) crystal.reset();
    for (const enemy of this.enemies) enemy.reset();
    this.portal.reset();
    this.crystalCount = 0;
    this.nextExtraLifeAt = 100;
    this.collectedGobbos = 0;
    this.coloredCollected.clear();
  }

  update(dt: number, elapsed: number, playerPosition: THREE.Vector3): void {
    for (const gobbo of this.gobbos) gobbo.update(dt, elapsed);
    for (const crystal of this.crystals) crystal.update(dt, elapsed);
    for (const enemy of this.enemies) enemy.update(dt, elapsed, playerPosition);
    this.portal.update(dt, elapsed);
    this.refreshPortal();
  }

  refreshPortal(): void {
    const unlocked = this.kind === 'main'
      ? this.coloredCollected.size === 5
      : this.gobbos.length > 0 && this.collectedGobbos === this.gobbos.length;
    this.portal.setUnlocked(unlocked);
  }

  collectGobbo(gobbo: Gobbo): boolean {
    if (gobbo.collected) return false;
    gobbo.collect();
    this.collectedGobbos += 1;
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
    return crystal.color;
  }

  dropCrystals(origin: THREE.Vector3): number {
    const held = this.crystals.filter((crystal) => crystal.state === 'held');
    held.forEach((crystal, index) => crystal.drop(origin, index, held.length));
    this.crystalCount = 0;
    this.coloredCollected.clear();
    return held.length;
  }
}
