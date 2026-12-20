import * as THREE from 'three';
import type { CrystalSpawn } from './crystal';
import { WORLDS, type LevelConfig } from './config';
import { generateLayout, type LayoutEnemySpawn, type LevelLayout } from './layout';

export type EnemySpawn = LayoutEnemySpawn;

export class World {
  readonly scene = new THREE.Scene();
  readonly colliders: THREE.Box3[] = [];
  readonly gobboSpawns: THREE.Vector3[];
  readonly crystalSpawns: CrystalSpawn[];
  readonly enemySpawns: EnemySpawn[];
  readonly playerSpawn: THREE.Vector3;
  readonly portalSpawn: THREE.Vector3;
  readonly bonusPortalSpawn: THREE.Vector3 | null;
  readonly groundRadius: number;
  readonly layout: LevelLayout;
  readonly theme: typeof WORLDS[number];

  constructor(readonly config: LevelConfig) {
    this.layout = generateLayout(config);
    this.theme = WORLDS[config.worldIndex];
    this.gobboSpawns = this.layout.gobboSpawn ? [this.layout.gobboSpawn] : [];
    this.crystalSpawns = this.layout.crystalSpawns;
    this.enemySpawns = this.layout.enemySpawns;
    this.playerSpawn = this.layout.playerSpawn;
    this.portalSpawn = this.layout.portalSpawn;
    this.bonusPortalSpawn = this.layout.bonusPortalSpawn;
    this.groundRadius = this.layout.groundRadius;
    this.scene.background = new THREE.Color(this.theme.sky);
    this.scene.fog = new THREE.Fog(this.theme.fog, 45, 135);

    const sun = new THREE.DirectionalLight(this.theme.light, 2.2);
    sun.position.set(30, 50, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -45;
    sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45;
    sun.shadow.camera.bottom = -45;
    sun.shadow.camera.far = 160;
    this.scene.add(sun);
    this.scene.add(new THREE.HemisphereLight(this.theme.sky, this.theme.ground, 1.0));

    this.buildGround();
    this.buildPlatforms();
    this.buildScenery();
  }

  private buildGround(): void {
    const radius = this.groundRadius;
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius + 2, 2, 48),
      new THREE.MeshToonMaterial({ color: this.theme.ground })
    );
    ground.position.y = -1;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const dirt = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 2, Math.max(2, radius - 2), 4, 48),
      new THREE.MeshToonMaterial({ color: this.theme.dirt })
    );
    dirt.position.y = -4;
    this.scene.add(dirt);

    const oceanMaterial = this.config.worldIndex === 4
      ? new THREE.MeshBasicMaterial({ color: this.theme.ocean })
      : new THREE.MeshToonMaterial({ color: this.theme.ocean });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), oceanMaterial);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -6;
    this.scene.add(ocean);
  }

  private buildPlatforms(): void {
    const dirtMaterial = new THREE.MeshToonMaterial({ color: this.theme.dirt });
    const topMaterial = new THREE.MeshToonMaterial({
      color: this.theme.top,
      emissive: this.config.worldIndex === 4 ? this.theme.accent : 0x000000,
      emissiveIntensity: this.config.worldIndex === 4 ? 0.12 : 0,
    });

    for (const platform of this.layout.platforms) {
      const baseHeight = platform.height - 0.16;
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(platform.width, baseHeight, platform.depth),
        dirtMaterial
      );
      base.position.set(platform.x, platform.top - 0.16 - baseHeight / 2, platform.z);
      base.castShadow = true;
      base.receiveShadow = true;
      this.scene.add(base);

      const top = new THREE.Mesh(
        new THREE.BoxGeometry(platform.width + 0.08, 0.16, platform.depth + 0.08),
        topMaterial
      );
      top.position.set(platform.x, platform.top - 0.08, platform.z);
      top.receiveShadow = true;
      this.scene.add(top);

      this.colliders.push(new THREE.Box3(
        new THREE.Vector3(
          platform.x - platform.width / 2,
          platform.top - platform.height,
          platform.z - platform.depth / 2
        ),
        new THREE.Vector3(
          platform.x + platform.width / 2,
          platform.top,
          platform.z + platform.depth / 2
        )
      ));
    }
  }

  private buildScenery(): void {
    const count = 6 + (this.config.levelIndex % 3);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + this.config.stageIndex * 0.37;
      const radius = this.groundRadius - 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (this.config.worldIndex === 0) this.addTree(x, z, false);
      else if (this.config.worldIndex === 1) this.addTree(x, z, true);
      else if (this.config.worldIndex === 2) this.addCactus(x, z);
      else if (this.config.worldIndex === 3) this.addTower(x, z, i);
      else this.addVolcano(x, z, false);
    }

    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + 0.4;
      const radius = this.groundRadius + 8;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (this.config.worldIndex === 0) this.addMountain(x, z, i);
      else if (this.config.worldIndex === 1) this.addIceSpike(x, z, i);
      else if (this.config.worldIndex === 2) this.addDune(x, z, i);
      else if (this.config.worldIndex === 3) this.addTower(x, z, i + 10);
      else this.addVolcano(x, z, true);
    }

    const cloudMaterial = new THREE.MeshBasicMaterial({
      color: this.config.worldIndex === 4 ? 0x212121 : 0xffffff,
      transparent: true,
      opacity: this.config.worldIndex === 4 ? 0.35 : 0.85,
    });
    for (let i = 0; i < 6; i++) {
      const cloud = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(1.5 + ((i + j) % 3) * 0.4, 12, 10), cloudMaterial);
        puff.position.set(j * 1.8 - 2.7, ((i + j) % 2) * 0.5, ((i + j) % 3) * 0.4);
        cloud.add(puff);
      }
      const angle = (i / 6) * Math.PI * 2;
      cloud.position.set(Math.cos(angle) * 45, 18 + (i % 3) * 3, Math.sin(angle) * 45);
      this.scene.add(cloud);
    }

    if (this.config.worldIndex === 1) this.addSnow();
  }

  private addTree(x: number, z: number, ice: boolean): void {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.38, 3.2, 8),
      new THREE.MeshToonMaterial({ color: ice ? 0x90a4ae : 0x795548 })
    );
    trunk.position.y = 1.6;
    tree.add(trunk);
    const leafMaterial = new THREE.MeshToonMaterial({ color: ice ? 0xe8f5e9 : 0x2e7d32 });
    for (let i = 0; i < 3; i++) {
      const crown = new THREE.Mesh(new THREE.ConeGeometry(1.2 - i * 0.25, 1.8, 8), leafMaterial);
      crown.position.y = 2.6 + i * 0.85;
      crown.castShadow = true;
      tree.add(crown);
    }
    tree.position.set(x, 0, z);
    this.scene.add(tree);
  }

  private addMountain(x: number, z: number, index: number): void {
    const mountain = new THREE.Mesh(
      new THREE.ConeGeometry(5 + (index % 2), 10 + (index % 3) * 2, 7),
      new THREE.MeshToonMaterial({ color: 0x795548 })
    );
    mountain.position.set(x, 3, z);
    this.scene.add(mountain);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(2.1, 3.2, 7),
      new THREE.MeshToonMaterial({ color: 0xffffff })
    );
    cap.position.set(x, 8.2 + (index % 3) * 2, z);
    this.scene.add(cap);
  }

  private addIceSpike(x: number, z: number, index: number): void {
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(1.4 + (index % 2) * 0.5, 6 + (index % 3), 5),
      new THREE.MeshToonMaterial({ color: 0xb3e5fc, emissive: 0x4fc3f7, emissiveIntensity: 0.2 })
    );
    spike.position.set(x, 2.5, z);
    spike.rotation.z = (index % 2 === 0 ? 1 : -1) * 0.15;
    this.scene.add(spike);
  }

  private addSnow(): void {
    const positions = new Float32Array(300 * 3);
    for (let i = 0; i < 300; i++) {
      const angle = i * 2.39996;
      const radius = 4 + (i % 40);
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = (i % 20) * 1.2;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const snow = new THREE.Points(geometry, new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.12,
      transparent: true,
      opacity: 0.8,
    }));
    this.scene.add(snow);
  }

  private addCactus(x: number, z: number): void {
    const cactus = new THREE.Group();
    const material = new THREE.MeshToonMaterial({ color: 0x558b2f });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 3.2, 8), material);
    trunk.position.y = 1.6;
    cactus.add(trunk);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.0, 6, 8), material);
      arm.position.set(side * 0.55, 1.8 + side * 0.25, 0);
      arm.rotation.z = side * 0.75;
      cactus.add(arm);
    }
    cactus.position.set(x, 0, z);
    this.scene.add(cactus);
  }

  private addDune(x: number, z: number, index: number): void {
    const dune = new THREE.Mesh(
      new THREE.SphereGeometry(4 + (index % 2), 16, 10),
      new THREE.MeshToonMaterial({ color: 0xe0c47a })
    );
    dune.scale.set(1.5, 0.35, 1);
    dune.position.set(x, -0.5, z);
    this.scene.add(dune);
  }

  private addTower(x: number, z: number, index: number): void {
    const tower = new THREE.Group();
    const stone = new THREE.MeshToonMaterial({ color: index % 2 === 0 ? 0x757575 : 0x616161 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 6, 8), stone);
    body.position.y = 3;
    body.castShadow = true;
    tower.add(body);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(1.8, 2.4, 8),
      new THREE.MeshToonMaterial({ color: 0xb71c1c })
    );
    roof.position.y = 7.2;
    tower.add(roof);
    tower.position.set(x, 0, z);
    this.scene.add(tower);
  }

  private addVolcano(x: number, z: number, large: boolean): void {
    const scale = large ? 2.2 : 1;
    const volcano = new THREE.Mesh(
      new THREE.ConeGeometry(2.2 * scale, 4.5 * scale, 7),
      new THREE.MeshToonMaterial({ color: 0x212121 })
    );
    volcano.position.set(x, 1.8 * scale, z);
    this.scene.add(volcano);
    const crater = new THREE.Mesh(
      new THREE.ConeGeometry(0.8 * scale, 1.2 * scale, 7),
      new THREE.MeshBasicMaterial({ color: 0xffb300 })
    );
    crater.position.set(x, 4.1 * scale, z);
    this.scene.add(crater);
  }
}
