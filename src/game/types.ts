export type TetrominoType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type ThemeId = 'arcade' | 'pocket' | 'amber';

export type RotationState = 0 | 1 | 2 | 3;

export interface ActivePiece {
  type: TetrominoType;
  x: number;
  y: number;
  rotation: RotationState;
}

export type CellValue = TetrominoType | null;
export type BoardGrid = CellValue[][];

export interface HighScoreRecord {
  id: string;
  score: number;
  lines: number;
  level: number;
  date: string;
}

export interface ClearFeedback {
  id: number;
  title: string;
  subLabel?: string;
  points: number;
  isTetris: boolean;
}

export interface PixelParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

export interface GameSettings {
  theme: ThemeId;
  scanlines: boolean;
  ghostPiece: boolean;
  sfxEnabled: boolean;
  bgmEnabled: boolean;
  startLevel: number;
}
