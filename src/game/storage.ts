import { GameSettings, HighScoreRecord } from './types';

const SETTINGS_KEY = 'tetro1989_settings_v1';
const SCORES_KEY = 'tetro1989_highscores_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  theme: 'arcade',
  scanlines: true,
  ghostPiece: true,
  sfxEnabled: true,
  bgmEnabled: true,
  startLevel: 1,
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      theme: parsed.theme === 'pocket' || parsed.theme === 'amber' ? parsed.theme : 'arcade',
      scanlines: typeof parsed.scanlines === 'boolean' ? parsed.scanlines : true,
      ghostPiece: typeof parsed.ghostPiece === 'boolean' ? parsed.ghostPiece : true,
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : true,
      bgmEnabled: typeof parsed.bgmEnabled === 'boolean' ? parsed.bgmEnabled : true,
      startLevel:
        typeof parsed.startLevel === 'number' && parsed.startLevel >= 1 && parsed.startLevel <= 10
          ? parsed.startLevel
          : 1,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadHighScores(): HighScoreRecord[] {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is HighScoreRecord =>
          typeof item?.score === 'number' &&
          typeof item?.lines === 'number' &&
          typeof item?.level === 'number'
      )
      .slice(0, 5);
  } catch {
    return [];
  }
}

export function recordHighScore(score: number, lines: number, level: number): {
  records: HighScoreRecord[];
  isNewBest: boolean;
} {
  const existing = loadHighScores();
  if (score <= 0) {
    return { records: existing, isNewBest: false };
  }

  const prevBest = existing.length > 0 ? existing[0].score : 0;
  const now = new Date();
  const dateStr = `${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;

  const entry: HighScoreRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    score,
    lines,
    level,
    date: dateStr,
  };

  const updated = [...existing, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }

  return {
    records: updated,
    isNewBest: score > prevBest,
  };
}

export function clearHighScores(): HighScoreRecord[] {
  try {
    localStorage.removeItem(SCORES_KEY);
  } catch {
    // Ignore
  }
  return [];
}
