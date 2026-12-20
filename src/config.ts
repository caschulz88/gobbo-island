import type { CrystalColor } from './crystal';

export type ColoredCrystal = Exclude<CrystalColor, 'white'>;

export const WORLDS = [
  {
    id: 'meadow', name: 'Wiese/Berge', sky: 0x87ceeb, fog: 0x87ceeb,
    ground: 0x66bb6a, dirt: 0x8d6e63, top: 0x66bb6a, ocean: 0x29b6f6,
    accent: 0x2e7d32, light: 0xfff3e0,
  },
  {
    id: 'ice', name: 'Eis/Schnee', sky: 0xdff4ff, fog: 0xdff4ff,
    ground: 0xe3f2fd, dirt: 0x90a4ae, top: 0xb3e5fc, ocean: 0x4fc3f7,
    accent: 0xffffff, light: 0xe3f2fd,
  },
  {
    id: 'desert', name: 'Wüste', sky: 0xffcc80, fog: 0xffcc80,
    ground: 0xd7b56d, dirt: 0x9c6b46, top: 0xe0c47a, ocean: 0xc98f4e,
    accent: 0x558b2f, light: 0xfff3e0,
  },
  {
    id: 'castle', name: 'Burg', sky: 0x90a4ae, fog: 0x78909c,
    ground: 0x757575, dirt: 0x424242, top: 0x9e9e9e, ocean: 0x263238,
    accent: 0xb71c1c, light: 0xcfd8dc,
  },
  {
    id: 'lava', name: 'Lava', sky: 0x3e2723, fog: 0x4e342e,
    ground: 0x4e342e, dirt: 0x212121, top: 0x6d4c41, ocean: 0xff5722,
    accent: 0xffb300, light: 0xffab91,
  },
] as const;

export const LEVELS_PER_WORLD = 20;
export const STAGES_PER_LEVEL = 5;
export const COLOR_SEQUENCE: ColoredCrystal[] = ['red', 'pink', 'yellow', 'green', 'blue'];

export interface LevelConfig {
  worldIndex: number;
  levelIndex: number;
  stageIndex: number;
  gobboCollected: boolean;
  colorCollected: boolean;
}

export interface RunState {
  worldIndex: number;
  levelIndex: number;
  stageIndex: number;
  lives: number;
  gobbos: boolean[];
  colors: ColoredCrystal[];
  whiteCrystals: number;
  nextExtraLifeAt: number;
}

export interface RunSnapshot {
  gobbos: boolean[];
  colors: ColoredCrystal[];
  whiteCrystals: number;
  nextExtraLifeAt: number;
}
