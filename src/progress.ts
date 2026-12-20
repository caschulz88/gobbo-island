import {
  COLOR_SEQUENCE,
  LEVELS_PER_WORLD,
  WORLDS,
  type ColoredCrystal,
  type RunSnapshot,
  type RunState,
} from './config';

export const STORAGE_KEY = 'gobbo-island-save-v2';

export interface LevelProgress {
  gobbos: boolean[];
  colors: ColoredCrystal[];
  completed: boolean;
  bonusCompleted: boolean;
  unlocked: boolean;
}

export interface CurrentRunSave extends RunSnapshot {
  worldIndex: number;
  levelIndex: number;
  stageIndex: number;
  lives: number;
}

export interface SaveData {
  version: 1;
  lives: number;
  muted: boolean;
  current: CurrentRunSave | null;
  levels: Record<string, LevelProgress[]>;
}

function createLevelProgress(unlocked: boolean): LevelProgress {
  return {
    gobbos: Array.from({ length: 6 }, () => false),
    colors: [],
    completed: false,
    bonusCompleted: false,
    unlocked,
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    lives: 2,
    muted: false,
    current: null,
    levels: Object.fromEntries(WORLDS.map((world) => [
      world.id,
      Array.from({ length: LEVELS_PER_WORLD }, (_, index) => createLevelProgress(index === 0)),
    ])),
  };
}

function normalizeColors(colors: unknown): ColoredCrystal[] {
  if (!Array.isArray(colors)) return [];
  return [...new Set(colors.filter((color): color is ColoredCrystal =>
    typeof color === 'string' && COLOR_SEQUENCE.includes(color as ColoredCrystal)
  ))];
}

function normalizeLives(value: unknown): number {
  if (value === undefined || value === null) return 2;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(0, Math.min(98, Math.floor(numeric))) : 2;
}

function normalizeSnapshot(raw: Partial<RunSnapshot> | undefined): RunSnapshot {
  return {
    gobbos: Array.from({ length: 6 }, (_, index) => Boolean(raw?.gobbos?.[index])),
    colors: normalizeColors(raw?.colors),
    whiteCrystals: Math.max(0, Math.floor(Number(raw?.whiteCrystals) || 0)),
    nextExtraLifeAt: Math.max(100, Math.floor(Number(raw?.nextExtraLifeAt) || 100)),
  };
}

export class ProgressStore {
  data: SaveData;

  constructor(private readonly storage: Storage | null = typeof localStorage === 'undefined' ? null : localStorage) {
    this.data = this.load();
  }

  getLevel(worldIndex: number, levelIndex: number): LevelProgress {
    return this.data.levels[WORLDS[worldIndex].id][levelIndex];
  }

  commit(run: RunState, completed = false, bonusCompleted = false): void {
    const progress = this.getLevel(run.worldIndex, run.levelIndex);
    progress.gobbos = [...run.gobbos];
    progress.colors = normalizeColors(run.colors);
    progress.completed ||= completed;
    progress.bonusCompleted ||= bonusCompleted;
    if (bonusCompleted) {
      progress.gobbos[5] = true;
      progress.completed = true;
    }
    if (progress.completed && run.levelIndex + 1 < LEVELS_PER_WORLD) {
      this.getLevel(run.worldIndex, run.levelIndex + 1).unlocked = true;
    }
    this.data.lives = run.lives;
    this.save();
  }

  saveCheckpoint(run: RunState, snapshot: RunSnapshot): void {
    this.data.lives = run.lives;
    this.data.current = {
      worldIndex: run.worldIndex,
      levelIndex: run.levelIndex,
      stageIndex: run.stageIndex,
      lives: run.lives,
      gobbos: [...snapshot.gobbos],
      colors: [...snapshot.colors],
      whiteCrystals: snapshot.whiteCrystals,
      nextExtraLifeAt: snapshot.nextExtraLifeAt,
    };
    this.save();
  }

  clearCurrent(): void {
    this.data.current = null;
    this.save();
  }

  setMuted(muted: boolean): void {
    this.data.muted = muted;
    this.save();
  }

  setLives(lives: number): void {
    this.data.lives = Math.max(0, Math.min(98, Math.floor(lives)));
    this.save();
  }

  reset(): void {
    this.data = createDefaultSave();
    this.save();
  }

  save(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      return;
    }
  }

  private load(): SaveData {
    const fallback = createDefaultSave();
    if (!this.storage) return fallback;
    try {
      const raw = JSON.parse(this.storage.getItem(STORAGE_KEY) ?? 'null') as Partial<SaveData> | null;
      if (!raw || raw.version !== 1) return fallback;
      fallback.lives = normalizeLives(raw.lives);
      fallback.muted = Boolean(raw.muted);
      for (let worldIndex = 0; worldIndex < WORLDS.length; worldIndex++) {
        const worldId = WORLDS[worldIndex].id;
        for (let levelIndex = 0; levelIndex < LEVELS_PER_WORLD; levelIndex++) {
          const source = raw.levels?.[worldId]?.[levelIndex];
          if (!source) continue;
          const target = fallback.levels[worldId][levelIndex];
          target.gobbos = Array.from({ length: 6 }, (_, index) => Boolean(source.gobbos?.[index]));
          target.colors = normalizeColors(source.colors);
          target.completed = Boolean(source.completed);
          target.bonusCompleted = Boolean(source.bonusCompleted);
          target.unlocked = Boolean(source.unlocked) || levelIndex === 0;
        }
      }
      for (const levels of Object.values(fallback.levels)) {
        for (let i = 1; i < levels.length; i++) {
          if (levels[i - 1].completed) levels[i].unlocked = true;
        }
      }
      const current = raw.current;
      if (current
        && Number.isInteger(current.worldIndex)
        && Number.isInteger(current.levelIndex)
        && Number.isInteger(current.stageIndex)
        && current.worldIndex >= 0 && current.worldIndex < WORLDS.length
        && current.levelIndex >= 0 && current.levelIndex < LEVELS_PER_WORLD
        && current.stageIndex >= 0 && current.stageIndex <= 5) {
        fallback.current = {
          ...normalizeSnapshot(current),
          worldIndex: current.worldIndex,
          levelIndex: current.levelIndex,
          stageIndex: current.stageIndex,
          lives: normalizeLives(current.lives),
        };
        fallback.lives = fallback.current.lives;
      }
      return fallback;
    } catch {
      return createDefaultSave();
    }
  }
}
