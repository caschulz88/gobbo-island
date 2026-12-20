import * as THREE from 'three';
import type { CrystalSpawn } from './crystal';
import {
  COLOR_SEQUENCE,
  LEVELS_PER_WORLD,
  STAGES_PER_LEVEL,
  type ColoredCrystal,
  type LevelConfig,
} from './config';

export type PlatformRole = 'main' | 'gobbo' | 'colored';

export interface LayoutPlatform {
  x: number;
  z: number;
  top: number;
  width: number;
  depth: number;
  height: number;
  parentIndex: number;
  role: PlatformRole;
}

export interface LayoutEnemySpawn {
  position: THREE.Vector3;
  patrolRadius: number;
}

export interface LevelLayout {
  groundRadius: number;
  playerSpawn: THREE.Vector3;
  platforms: LayoutPlatform[];
  mainPlatforms: LayoutPlatform[];
  gobboSpawn: THREE.Vector3 | null;
  crystalSpawns: CrystalSpawn[];
  enemySpawns: LayoutEnemySpawn[];
  portalSpawn: THREE.Vector3;
  bonusPortalSpawn: THREE.Vector3 | null;
}

function createRandom(config: LevelConfig): () => number {
  let state = (
    Math.imul(config.worldIndex + 1, 73856093)
    ^ Math.imul(config.levelIndex + 1, 19349663)
    ^ Math.imul(config.stageIndex + 1, 83492791)
  ) >>> 0;
  if (state === 0) state = 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function generateLayout(config: LevelConfig): LevelLayout {
  const random = createRandom(config);
  const range = (min: number, max: number): number => min + (max - min) * random();
  const bonus = config.stageIndex >= STAGES_PER_LEVEL;
  const groundRadius = 12 + ((config.worldIndex + config.levelIndex + config.stageIndex) % 4);
  const layoutType = (config.levelIndex + config.stageIndex + config.worldIndex * 2) % 5;
  const mainCount = bonus
    ? 6 + Math.floor(config.levelIndex / 10)
    : 5 + Math.min(4, Math.floor(config.levelIndex / 5) + (config.stageIndex >= 3 ? 1 : 0));
  const platforms: LayoutPlatform[] = [];
  const mainPlatforms: LayoutPlatform[] = [];
  const crystalSpawns: CrystalSpawn[] = [];
  const enemySpawns: LayoutEnemySpawn[] = [];
  let x = 0;
  let z = -groundRadius + 3;
  let top = 0.8;

  const addCrystal = (color: CrystalSpawn['color'], px: number, py: number, pz: number): void => {
    crystalSpawns.push({ color, position: new THREE.Vector3(px, py, pz) });
  };

  for (let i = 0; i < mainCount; i++) {
    if (i > 0) {
      z -= range(3.8, 4.6);
      if (layoutType === 0) {
        x = THREE.MathUtils.clamp(x + range(-1.4, 1.4), -5, 5);
        top += range(-0.2, 0.7);
      } else if (layoutType === 1) {
        x = (i % 2 === 0 ? -1 : 1) * range(2.2, 3.0);
        top += range(-0.1, 0.8);
      } else if (layoutType === 2) {
        x = THREE.MathUtils.clamp(x + range(-0.6, 0.6), -2, 2);
        top += range(0.65, 1.0);
      } else if (layoutType === 3) {
        x = Math.sin(i * 0.9 + config.worldIndex) * range(3.0, 4.0);
        top += range(-0.3, 0.8);
      } else {
        x = (i % 2 === 0 ? -1 : 1) * range(2.8, 3.4);
        top += i % 2 === 0 ? range(0.7, 1.0) : range(-0.5, -0.1);
      }
      top = THREE.MathUtils.clamp(top, 0.6, 7.5);
    }

    const last = i === mainCount - 1;
    const width = config.stageIndex === STAGES_PER_LEVEL - 1 && last ? 5 : range(3.4, 4.4);
    const depth = config.stageIndex === STAGES_PER_LEVEL - 1 && last ? 5 : range(3.4, 4.4);
    const platform: LayoutPlatform = {
      x,
      z,
      top,
      width,
      depth,
      height: top + range(1.0, 2.5),
      parentIndex: i - 1,
      role: 'main',
    };
    platforms.push(platform);
    mainPlatforms.push(platform);
  }

  const gobboParentIndex = bonus ? mainCount - 1 : Math.max(0, Math.floor((mainCount - 1) / 2));
  const gobboParent = mainPlatforms[gobboParentIndex];
  const gobboSide = random() < 0.5 ? -1 : 1;
  const gobboPlatform: LayoutPlatform = {
    x: gobboParent.x + gobboSide * range(4.0, 4.8),
    z: gobboParent.z - range(0.5, 1.5),
    top: gobboParent.top + range(0.5, 0.9),
    width: bonus ? 4.5 : 3.4,
    depth: bonus ? 4.5 : 3.4,
    height: gobboParent.top + 2.2,
    parentIndex: gobboParentIndex,
    role: 'gobbo',
  };
  gobboPlatform.height = gobboPlatform.top + range(1.2, 2.0);
  platforms.push(gobboPlatform);

  let coloredPlatform: LayoutPlatform | null = null;
  if (!bonus) {
    const coloredParentIndex = Math.max(0, mainCount - 2);
    const coloredParent = mainPlatforms[coloredParentIndex];
    coloredPlatform = {
      x: coloredParent.x - gobboSide * range(4.2, 5.0),
      z: coloredParent.z + range(0.5, 1.5),
      top: coloredParent.top + range(0.7, 1.1),
      width: 3.4,
      depth: 3.4,
      height: coloredParent.top + 2.4,
      parentIndex: coloredParentIndex,
      role: 'colored',
    };
    coloredPlatform.height = coloredPlatform.top + range(1.2, 2.0);
    platforms.push(coloredPlatform);
  }

  const groundCrystalCount = 18 + (config.levelIndex % 12);
  for (let i = 0; i < groundCrystalCount; i++) {
    const angle = (i / groundCrystalCount) * Math.PI * 2;
    const radius = groundRadius * 0.55;
    addCrystal('white', Math.cos(angle) * radius, 0.85, Math.sin(angle) * radius);
  }

  for (const platform of platforms) {
    const count = platform.role === 'main' ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = Math.min(1.1, platform.width / 3);
      addCrystal(
        'white',
        platform.x + Math.cos(angle) * radius,
        platform.top + 0.8,
        platform.z + Math.sin(angle) * radius
      );
    }
  }

  for (let i = 1; i < mainPlatforms.length; i++) {
    const source = mainPlatforms[i - 1];
    const target = mainPlatforms[i];
    for (const t of [0.33, 0.66]) {
      addCrystal(
        'white',
        THREE.MathUtils.lerp(source.x, target.x, t),
        THREE.MathUtils.lerp(source.top, target.top, t) + 1.1 + Math.sin(t * Math.PI) * 0.4,
        THREE.MathUtils.lerp(source.z, target.z, t)
      );
    }
  }

  if (!bonus && coloredPlatform && !config.colorCollected) {
    const color: ColoredCrystal = COLOR_SEQUENCE[config.stageIndex];
    addCrystal(color, coloredPlatform.x, coloredPlatform.top + 0.8, coloredPlatform.z);
  }

  const enemyCount = Math.min(
    4,
    1 + Math.floor(config.levelIndex / 5) + (config.stageIndex >= 2 ? 1 : 0) + (bonus ? 1 : 0)
  );
  for (let i = 0; i < enemyCount; i++) {
    const platform = mainPlatforms[1 + Math.floor(random() * Math.max(1, mainCount - 2))];
    enemySpawns.push({
      position: new THREE.Vector3(
        platform.x + range(-0.45, 0.45),
        platform.top,
        platform.z + range(-0.45, 0.45)
      ),
      patrolRadius: Math.min(0.9, platform.width / 4),
    });
  }

  const last = mainPlatforms[mainPlatforms.length - 1];
  const gobboSpawn = config.gobboCollected ? null : new THREE.Vector3(
    gobboPlatform.x + (bonus ? -0.8 : 0),
    gobboPlatform.top,
    gobboPlatform.z + (bonus ? -0.8 : 0)
  );
  const portalSpawn = bonus
    ? new THREE.Vector3(gobboPlatform.x + 0.9, gobboPlatform.top, gobboPlatform.z + 0.9)
    : new THREE.Vector3(last.x - (config.stageIndex === 4 ? 1.2 : 0), last.top, last.z + 0.8);
  const bonusPortalSpawn = config.stageIndex === STAGES_PER_LEVEL - 1
    ? new THREE.Vector3(last.x + 1.2, last.top, last.z - 0.8)
    : null;

  return {
    groundRadius,
    playerSpawn: new THREE.Vector3(mainPlatforms[0].x, 0.5, mainPlatforms[0].z + 3),
    platforms,
    mainPlatforms,
    gobboSpawn,
    crystalSpawns,
    enemySpawns,
    portalSpawn,
    bonusPortalSpawn,
  };
}

export function isValidConfig(config: LevelConfig): boolean {
  return config.worldIndex >= 0
    && config.worldIndex < 5
    && config.levelIndex >= 0
    && config.levelIndex < LEVELS_PER_WORLD
    && config.stageIndex >= 0
    && config.stageIndex <= STAGES_PER_LEVEL;
}
