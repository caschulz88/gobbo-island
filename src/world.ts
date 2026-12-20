import * as THREE from 'three';
import type { CrystalColor, CrystalSpawn } from './crystal';

export type LevelKind = 'main' | 'bonus';

export interface EnemySpawn {
  position: THREE.Vector3;
  patrolRadius: number;
}

interface PlatformDefinition {
  x: number;
  z: number;
  top: number;
  width: number;
  depth: number;
  height: number;
  gobboX: number;
  gobboZ: number;
}

export class World {
  readonly scene = new THREE.Scene();
  readonly colliders: THREE.Box3[] = [];
  readonly gobboSpawns: THREE.Vector3[] = [];
  readonly crystalSpawns: CrystalSpawn[] = [];
  readonly enemySpawns: EnemySpawn[] = [];
  readonly playerSpawn: THREE.Vector3;
  readonly portalSpawn: THREE.Vector3;
  readonly groundRadius: number;
  private readonly platforms: PlatformDefinition[];

  constructor(readonly kind: LevelKind = 'main') {
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.Fog(0x87ceeb, 40, 120);
    this.groundRadius = kind === 'main' ? 18 : 12;
    this.playerSpawn = kind === 'main'
      ? new THREE.Vector3(0, 0.5, 4)
      : new THREE.Vector3(0, 0.5, 6);
    this.portalSpawn = kind === 'main'
      ? new THREE.Vector3(6, 4.4, -6.6)
      : new THREE.Vector3(3, 3.2, -1.8);
    this.platforms = kind === 'main'
      ? [
          { x: 0, z: -16, top: 0.8, width: 4, depth: 4, height: 1.2, gobboX: 0, gobboZ: 0 },
          { x: 0, z: -21, top: 1.4, width: 3.5, depth: 3.5, height: 1.6, gobboX: 0, gobboZ: 0 },
          { x: 4, z: -24, top: 2, width: 3.5, depth: 3.5, height: 1.8, gobboX: 0.7, gobboZ: -0.6 },
          { x: 9, z: -23, top: 2.6, width: 3.5, depth: 3.5, height: 2, gobboX: -0.6, gobboZ: 0.4 },
          { x: 12, z: -18, top: 3.2, width: 3.5, depth: 3.5, height: 2.2, gobboX: 0.6, gobboZ: -0.6 },
          { x: 10, z: -12, top: 3.8, width: 3.5, depth: 3.5, height: 2.4, gobboX: 0, gobboZ: 0 },
          { x: 6, z: -8, top: 4.4, width: 3.5, depth: 3.5, height: 2.6, gobboX: -0.6, gobboZ: -0.4 },
        ]
      : [
          { x: 0, z: -10, top: 0.8, width: 3, depth: 3, height: 1.2, gobboX: 0, gobboZ: 0 },
          { x: 4, z: -13, top: 1.4, width: 3, depth: 3, height: 1.5, gobboX: 0.45, gobboZ: -0.4 },
          { x: 8, z: -10, top: 2, width: 3, depth: 3, height: 1.8, gobboX: -0.45, gobboZ: 0.4 },
          { x: 7, z: -5, top: 2.6, width: 3, depth: 3, height: 2.1, gobboX: 0.45, gobboZ: 0.35 },
          { x: 3, z: -3, top: 3.2, width: 3, depth: 3, height: 2.4, gobboX: -0.5, gobboZ: -0.5 },
        ];

    const sun = new THREE.DirectionalLight(0xfff3e0, 2.2);
    sun.position.set(30, 50, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -40;
    sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40;
    sun.shadow.camera.bottom = -40;
    sun.shadow.camera.far = 150;
    this.scene.add(sun);
    this.scene.add(new THREE.HemisphereLight(0xb3e5fc, 0x558b2f, 1.0));

    if (kind === 'main') {
      this.gobboSpawns.push(
        new THREE.Vector3(-3, 0, 3),
        new THREE.Vector3(4, 0, 6),
        new THREE.Vector3(-6, 0, -2)
      );
      this.enemySpawns.push(
        { position: new THREE.Vector3(2, 0, -3), patrolRadius: 1.4 },
        { position: new THREE.Vector3(-9, 0, 6), patrolRadius: 1.4 },
        { position: new THREE.Vector3(3.3, 2, -23.3), patrolRadius: 0.65 },
        { position: new THREE.Vector3(11.4, 3.2, -17.4), patrolRadius: 0.65 }
      );
    } else {
      this.enemySpawns.push(
        { position: new THREE.Vector3(-4, 0, 2), patrolRadius: 1.2 },
        { position: new THREE.Vector3(4, 0, -2), patrolRadius: 1.2 }
      );
    }

    this.buildGround();
    this.buildPlatforms();
    this.buildScenery();
    this.buildCrystals();
  }

  private buildGround(): void {
    const radius = this.groundRadius;
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius + 2, 2, 48),
      new THREE.MeshToonMaterial({ color: 0x66bb6a })
    );
    ground.position.y = -1;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const dirt = new THREE.Mesh(
      new THREE.CylinderGeometry(radius + 2, radius - 2, 4, 48),
      new THREE.MeshToonMaterial({ color: 0x8d6e63 })
    );
    dirt.position.y = -4;
    this.scene.add(dirt);

    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(500, 500),
      new THREE.MeshToonMaterial({ color: 0x29b6f6 })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -6;
    this.scene.add(ocean);
  }

  private buildPlatforms(): void {
    const dirtMaterial = new THREE.MeshToonMaterial({ color: 0x8d6e63 });
    const grassMaterial = new THREE.MeshToonMaterial({ color: 0x66bb6a });

    for (const platform of this.platforms) {
      const baseHeight = platform.height - 0.16;
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(platform.width, baseHeight, platform.depth),
        dirtMaterial
      );
      base.position.set(platform.x, platform.top - 0.16 - baseHeight / 2, platform.z);
      base.castShadow = true;
      base.receiveShadow = true;
      this.scene.add(base);

      const grass = new THREE.Mesh(
        new THREE.BoxGeometry(platform.width + 0.08, 0.16, platform.depth + 0.08),
        grassMaterial
      );
      grass.position.set(platform.x, platform.top - 0.08, platform.z);
      grass.receiveShadow = true;
      this.scene.add(grass);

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
      this.gobboSpawns.push(new THREE.Vector3(
        platform.x + platform.gobboX,
        platform.top,
        platform.z + platform.gobboZ
      ));
    }
  }

  private buildScenery(): void {
    const trunkMaterial = new THREE.MeshToonMaterial({ color: 0x795548 });
    const leafMaterial = new THREE.MeshToonMaterial({ color: 0x2e7d32 });
    const rockMaterial = new THREE.MeshToonMaterial({ color: 0x9e9e9e });
    const treePositions: [number, number][] = this.kind === 'main'
      ? [[-12, -8], [15, -8], [14, 6], [-8, 12], [-15, 2], [4, 14], [-3, -14]]
      : [[-8, -5], [8, 5], [-6, 7], [6, -7]];

    for (const [x, z] of treePositions) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 3.5, 8), trunkMaterial);
      trunk.position.y = 1.75;
      trunk.castShadow = true;
      tree.add(trunk);
      for (let i = 0; i < 5; i++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.2, 6), leafMaterial);
        const angle = (i / 5) * Math.PI * 2;
        leaf.position.set(Math.cos(angle) * 0.7, 3.6, Math.sin(angle) * 0.7);
        leaf.rotation.z = Math.cos(angle) * 0.9;
        leaf.rotation.x = Math.sin(angle) * -0.9;
        leaf.castShadow = true;
        tree.add(leaf);
      }
      tree.position.set(x, 0, z);
      this.scene.add(tree);
    }

    const rockPositions: [number, number, number][] = this.kind === 'main'
      ? [[6, 0.4, -4], [-6, 0.3, 5], [2, 0.5, 8], [-10, 0.35, -3]]
      : [[4, 0.4, 3], [-4, 0.3, -2]];
    for (const [x, y, z] of rockPositions) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 0), rockMaterial);
      rock.position.set(x, y, z);
      rock.rotation.set(Math.random(), Math.random(), Math.random());
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.scene.add(rock);
      this.colliders.push(new THREE.Box3().setFromObject(rock));
    }

    const cloudMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 6; i++) {
      const cloud = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(1.5 + Math.random(), 12, 10), cloudMaterial);
        puff.position.set(j * 1.8 - 2.7, Math.random() * 0.5, Math.random() * 1.2);
        cloud.add(puff);
      }
      const angle = (i / 6) * Math.PI * 2;
      cloud.position.set(Math.cos(angle) * 45, 18 + Math.random() * 8, Math.sin(angle) * 45);
      this.scene.add(cloud);
    }
  }

  private buildCrystals(): void {
    const add = (color: CrystalColor, x: number, y: number, z: number): void => {
      this.crystalSpawns.push({ color, position: new THREE.Vector3(x, y, z) });
    };
    const ringCount = this.kind === 'main' ? 3 : 1;
    for (let ring = 0; ring < ringCount; ring++) {
      const radius = this.kind === 'main' ? 5 + ring * 4 : 6;
      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2 + ring * 0.2;
        add('white', Math.cos(angle) * radius, 0.85, Math.sin(angle) * radius);
      }
    }

    for (const platform of this.platforms) {
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2;
        add(
          'white',
          platform.x + Math.cos(angle) * 1.05,
          platform.top + 0.8,
          platform.z + Math.sin(angle) * 1.05
        );
      }
    }

    const linkCount = this.kind === 'main' ? 3 : 2;
    for (let i = 1; i < this.platforms.length; i++) {
      const source = this.platforms[i - 1];
      const target = this.platforms[i];
      for (let j = 1; j <= linkCount; j++) {
        const t = j / (linkCount + 1);
        add(
          'white',
          THREE.MathUtils.lerp(source.x, target.x, t),
          THREE.MathUtils.lerp(source.top, target.top, t) + 1.1 + Math.sin(t * Math.PI) * 0.5,
          THREE.MathUtils.lerp(source.z, target.z, t)
        );
      }
    }

    if (this.kind === 'main') {
      const colored: [CrystalColor, number, number, number][] = [
        ['red', -10, 0.9, 0],
        ['pink', 12, 0.9, 4],
        ['yellow', -0.8, 2.2, -21.4],
        ['green', 9.7, 3.4, -23.5],
        ['blue', 7, 5.2, -8],
      ];
      for (const [color, x, y, z] of colored) add(color, x, y, z);
    }
  }
}
