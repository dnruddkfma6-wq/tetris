import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Eye,
  Monitor,
  Music,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PiecePreview } from './components/PiecePreview';
import { TetrisCanvas } from './components/TetrisCanvas';
import { retroAudio } from './game/chiptuneAudio';
import {
  clearHighScores,
  loadHighScores,
  loadSettings,
  recordHighScore,
  saveSettings,
} from './game/storage';
import {
  BOARD_COLS,
  BUFFER_ROWS,
  calculateClearScore,
  createBag,
  createEmptyBoard,
  findCompletedRows,
  getDropIntervalMs,
  getGhostY,
  isValidPosition,
  lockPieceToBoard,
  removeRows,
  spawnPiece,
  tryRotatePiece,
} from './game/tetrisEngine';
import { RETRO_THEMES } from './game/themes';
import {
  ActivePiece,
  BoardGrid,
  ClearFeedback,
  GameSettings,
  GameState,
  HighScoreRecord,
  PixelParticle,
  TetrominoType,
  ThemeId,
} from './game/types';

interface EngineState {
  board: BoardGrid;
  activePiece: ActivePiece | null;
  holdPiece: TetrominoType | null;
  canHold: boolean;
  queue: TetrominoType[];
  bag: TetrominoType[];
  score: number;
  lines: number;
  level: number;
  combo: number;
  backToBack: boolean;
  clearingRows: number[];
  clearTimerMs: number;
  dropAccumulatorMs: number;
  lockTimerMs: number;
  lockResets: number;
  particles: PixelParticle[];
}

function createInitialEngine(startLevel: number): EngineState {
  let bag = createBag();
  const nextQueue: TetrominoType[] = [];
  for (let i = 0; i < 4; i++) {
    if (bag.length === 0) bag = createBag();
    nextQueue.push(bag.shift()!);
  }
  const firstType = nextQueue.shift()!;
  if (bag.length === 0) bag = createBag();
  nextQueue.push(bag.shift()!);

  return {
    board: createEmptyBoard(),
    activePiece: spawnPiece(firstType),
    holdPiece: null,
    canHold: true,
    queue: nextQueue,
    bag,
    score: 0,
    lines: 0,
    level: startLevel,
    combo: -1,
    backToBack: false,
    clearingRows: [],
    clearTimerMs: 0,
    dropAccumulatorMs: 0,
    lockTimerMs: 0,
    lockResets: 0,
    particles: [],
  };
}

export default function App() {
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [highScores, setHighScores] = useState<HighScoreRecord[]>(() => loadHighScores());
  const [isNewBest, setIsNewBest] = useState(false);

  // Render state synced from mutable engine ref for crisp 60fps canvas + React HUD
  const engineRef = useRef<EngineState>(createInitialEngine(settings.startLevel));
  const [renderBoard, setRenderBoard] = useState<BoardGrid>(engineRef.current.board);
  const [renderPiece, setRenderPiece] = useState<ActivePiece | null>(null);
  const [renderHold, setRenderHold] = useState<TetrominoType | null>(null);
  const [renderCanHold, setRenderCanHold] = useState(true);
  const [renderQueue, setRenderQueue] = useState<TetrominoType[]>(engineRef.current.queue);
  const [renderScore, setRenderScore] = useState(0);
  const [renderLines, setRenderLines] = useState(0);
  const [renderLevel, setRenderLevel] = useState(settings.startLevel);
  const [renderCombo, setRenderCombo] = useState(0);
  const [renderClearingRows, setRenderClearingRows] = useState<number[]>([]);
  const [renderParticles, setRenderParticles] = useState<PixelParticle[]>([]);
  const [clearFeedback, setClearFeedback] = useState<ClearFeedback | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [cellSize, setCellSize] = useState(28);

  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;
  const settingsRef = useRef<GameSettings>(settings);
  settingsRef.current = settings;
  const feedbackTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  const theme = RETRO_THEMES[settings.theme];
  const bestScore = Math.max(highScores[0]?.score ?? 0, renderScore);

  // Responsive canvas cell sizing so desktop fits cleanly without vertical scrolling
  useEffect(() => {
    const updateSize = () => {
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      if (vw < 768) {
        const maxW = Math.floor((vw - 64) / BOARD_COLS);
        const maxH = Math.floor((vh - 280) / 20);
        setCellSize(Math.max(18, Math.min(26, maxW, maxH)));
      } else {
        const maxH = Math.floor((vh - 140) / 20);
        setCellSize(Math.max(22, Math.min(30, maxH)));
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Sync audio preferences
  useEffect(() => {
    saveSettings(settings);
    retroAudio.setPreferences(settings.sfxEnabled, settings.bgmEnabled);
    if (gameState === 'PLAYING' && settings.bgmEnabled) {
      retroAudio.startBgm();
    } else {
      retroAudio.stopBgm();
    }
  }, [settings, gameState]);

  const syncUiFromEngine = useCallback(() => {
    const eng = engineRef.current;
    setRenderBoard(eng.board);
    setRenderPiece(eng.activePiece);
    setRenderHold(eng.holdPiece);
    setRenderCanHold(eng.canHold);
    setRenderQueue([...eng.queue]);
    setRenderScore(eng.score);
    setRenderLines(eng.lines);
    setRenderLevel(eng.level);
    setRenderCombo(Math.max(0, eng.combo));
    setRenderClearingRows([...eng.clearingRows]);
    setRenderParticles([...eng.particles]);
  }, []);

  const triggerShake = useCallback(() => {
    setIsShaking(false);
    requestAnimationFrame(() => setIsShaking(true));
    if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => setIsShaking(false), 180);
  }, []);

  const showFeedback = useCallback((fb: Omit<ClearFeedback, 'id'>) => {
    setClearFeedback({ ...fb, id: Date.now() });
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setClearFeedback(null), 1100);
  }, []);

  const pullNextType = useCallback((eng: EngineState): TetrominoType => {
    const next = eng.queue.shift()!;
    if (eng.bag.length === 0) {
      eng.bag = createBag();
    }
    eng.queue.push(eng.bag.shift()!);
    return next;
  }, []);

  const finishGameOver = useCallback(() => {
    const eng = engineRef.current;
    retroAudio.stopBgm();
    retroAudio.playGameOver();
    const result = recordHighScore(eng.score, eng.lines, eng.level);
    setHighScores(result.records);
    setIsNewBest(result.isNewBest);
    setGameState('GAME_OVER');
  }, []);

  const spawnNextOrEnd = useCallback(
    (eng: EngineState) => {
      const nextType = pullNextType(eng);
      const nextPiece = spawnPiece(nextType);
      eng.canHold = true;
      eng.lockTimerMs = 0;
      eng.lockResets = 0;
      eng.dropAccumulatorMs = 0;

      if (!isValidPosition(eng.board, nextPiece)) {
        eng.activePiece = null;
        syncUiFromEngine();
        finishGameOver();
        return;
      }
      eng.activePiece = nextPiece;
    },
    [finishGameOver, pullNextType, syncUiFromEngine]
  );

  const spawnLineParticles = useCallback(
    (rows: number[], board: BoardGrid) => {
      const eng = engineRef.current;
      const activeTheme = RETRO_THEMES[settingsRef.current.theme];
      for (const r of rows) {
        const visibleRow = r - BUFFER_ROWS;
        if (visibleRow < 0) continue;
        for (let c = 0; c < BOARD_COLS; c++) {
          const cellType = board[r][c];
          const color = cellType
            ? activeTheme.pieces[cellType].light
            : activeTheme.accent;
          const cx = (c + 0.5) * cellSize;
          const cy = (visibleRow + 0.5) * cellSize;
          for (let i = 0; i < 3; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 45 + Math.random() * 115;
            eng.particles.push({
              x: cx,
              y: cy,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed - 35,
              color,
              life: 0.35 + Math.random() * 0.2,
              maxLife: 0.55,
              size: Math.max(3, Math.floor(cellSize * 0.18)),
            });
          }
        }
      }
    },
    [cellSize]
  );

  const lockActivePiece = useCallback(
    (eng: EngineState) => {
      if (!eng.activePiece) return;
      const mergedBoard = lockPieceToBoard(eng.board, eng.activePiece);
      eng.board = mergedBoard;
      eng.activePiece = null;

      const completed = findCompletedRows(mergedBoard);
      if (completed.length > 0) {
        eng.clearingRows = completed;
        eng.clearTimerMs = 150;
        spawnLineParticles(completed, mergedBoard);
        retroAudio.playLineClear(completed.length);
        if (completed.length === 4) {
          triggerShake();
        }
      } else {
        eng.combo = -1;
        spawnNextOrEnd(eng);
      }
    },
    [spawnLineParticles, spawnNextOrEnd, triggerShake]
  );

  const resolveLineClear = useCallback(
    (eng: EngineState) => {
      const count = eng.clearingRows.length;
      if (count === 0) return;

      eng.board = removeRows(eng.board, eng.clearingRows);
      eng.clearingRows = [];
      eng.combo += 1;

      const calc = calculateClearScore(count, eng.level, eng.combo, eng.backToBack);
      const subParts: string[] = [];
      if (calc.isTetris && eng.backToBack) subParts.push('BACK TO BACK');
      if (eng.combo > 0) subParts.push(`${eng.combo} COMBO`);

      eng.score += calc.points;
      eng.lines += count;
      eng.backToBack = calc.nextBackToBack;

      const prevLevel = eng.level;
      const targetLevel = Math.max(
        settingsRef.current.startLevel,
        Math.floor(eng.lines / 10) + settingsRef.current.startLevel
      );
      if (targetLevel > prevLevel) {
        eng.level = targetLevel;
        retroAudio.setLevel(targetLevel);
        retroAudio.playLevelUp();
      }

      showFeedback({
        title: calc.title,
        subLabel: subParts.join(' · ') || undefined,
        points: calc.points,
        isTetris: calc.isTetris,
      });

      spawnNextOrEnd(eng);
    },
    [showFeedback, spawnNextOrEnd]
  );

  // Actions
  const startGame = useCallback(
    (customLevel?: number) => {
      const lvl = customLevel ?? settingsRef.current.startLevel;
      const fresh = createInitialEngine(lvl);
      engineRef.current = fresh;
      setIsNewBest(false);
      setClearFeedback(null);
      retroAudio.setLevel(lvl);
      syncUiFromEngine();
      setGameState('PLAYING');
      if (settingsRef.current.bgmEnabled) {
        retroAudio.startBgm();
      }
    },
    [syncUiFromEngine]
  );

  const togglePause = useCallback(() => {
    if (gameStateRef.current === 'PLAYING') {
      retroAudio.stopBgm();
      setGameState('PAUSED');
    } else if (gameStateRef.current === 'PAUSED') {
      setGameState('PLAYING');
      if (settingsRef.current.bgmEnabled) {
        retroAudio.startBgm();
      }
    }
  }, []);

  const returnToTitle = useCallback(() => {
    retroAudio.stopBgm();
    const fresh = createInitialEngine(settingsRef.current.startLevel);
    engineRef.current = fresh;
    setRenderPiece(null);
    setRenderBoard(fresh.board);
    setRenderHold(null);
    setRenderQueue(fresh.queue);
    setRenderScore(0);
    setRenderLines(0);
    setRenderLevel(settingsRef.current.startLevel);
    setRenderCombo(0);
    setClearFeedback(null);
    setGameState('TITLE_MENU');
  }, []);

  const moveHorizontal = useCallback(
    (dx: -1 | 1): boolean => {
      if (gameStateRef.current !== 'PLAYING') return false;
      const eng = engineRef.current;
      if (!eng.activePiece || eng.clearingRows.length > 0) return false;
      if (isValidPosition(eng.board, eng.activePiece, dx, 0)) {
        eng.activePiece = { ...eng.activePiece, x: eng.activePiece.x + dx };
        if (eng.lockTimerMs > 0 && eng.lockResets < 15) {
          eng.lockTimerMs = 0;
          eng.lockResets += 1;
        }
        retroAudio.playMove();
        syncUiFromEngine();
        return true;
      }
      return false;
    },
    [syncUiFromEngine]
  );

  const softDrop = useCallback(
    (awardPoint = true): boolean => {
      if (gameStateRef.current !== 'PLAYING') return false;
      const eng = engineRef.current;
      if (!eng.activePiece || eng.clearingRows.length > 0) return false;
      if (isValidPosition(eng.board, eng.activePiece, 0, 1)) {
        eng.activePiece = { ...eng.activePiece, y: eng.activePiece.y + 1 };
        eng.dropAccumulatorMs = 0;
        eng.lockTimerMs = 0;
        if (awardPoint) {
          eng.score += 1;
          retroAudio.playSoftDrop();
        }
        syncUiFromEngine();
        return true;
      }
      return false;
    },
    [syncUiFromEngine]
  );

  const hardDrop = useCallback(() => {
    if (gameStateRef.current !== 'PLAYING') return;
    const eng = engineRef.current;
    if (!eng.activePiece || eng.clearingRows.length > 0) return;

    const ghostY = getGhostY(eng.board, eng.activePiece);
    const distance = Math.max(0, ghostY - eng.activePiece.y);
    eng.activePiece = { ...eng.activePiece, y: ghostY };
    eng.score += distance * 2;
    retroAudio.playHardDrop();
    triggerShake();
    lockActivePiece(eng);
    syncUiFromEngine();
  }, [lockActivePiece, syncUiFromEngine, triggerShake]);

  const rotatePiece = useCallback(
    (dir: 1 | -1) => {
      if (gameStateRef.current !== 'PLAYING') return;
      const eng = engineRef.current;
      if (!eng.activePiece || eng.clearingRows.length > 0) return;
      const rotated = tryRotatePiece(eng.board, eng.activePiece, dir);
      if (rotated) {
        eng.activePiece = rotated;
        if (eng.lockTimerMs > 0 && eng.lockResets < 15) {
          eng.lockTimerMs = 0;
          eng.lockResets += 1;
        }
        retroAudio.playRotate();
        syncUiFromEngine();
      }
    },
    [syncUiFromEngine]
  );

  const holdCurrentPiece = useCallback(() => {
    if (gameStateRef.current !== 'PLAYING') return;
    const eng = engineRef.current;
    if (!eng.activePiece || !eng.canHold || eng.clearingRows.length > 0) return;

    const currentType = eng.activePiece.type;
    if (eng.holdPiece === null) {
      eng.holdPiece = currentType;
      const nextType = pullNextType(eng);
      eng.activePiece = spawnPiece(nextType);
    } else {
      const swapType = eng.holdPiece;
      eng.holdPiece = currentType;
      eng.activePiece = spawnPiece(swapType);
    }
    eng.canHold = false;
    eng.lockTimerMs = 0;
    eng.lockResets = 0;
    eng.dropAccumulatorMs = 0;
    retroAudio.playHold();
    syncUiFromEngine();
  }, [pullNextType, syncUiFromEngine]);

  // Keyboard DAS/ARR + Main requestAnimationFrame Loop
  const keysHeldRef = useRef<{
    left: boolean;
    right: boolean;
    down: boolean;
    dir: -1 | 1 | 0;
    dasTimer: number;
    arrTimer: number;
    downTimer: number;
  }>({
    left: false,
    right: false,
    down: false,
    dir: 0,
    dasTimer: 0,
    arrTimer: 0,
    downTimer: 0,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = gameStateRef.current;

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)
      ) {
        e.preventDefault();
      }

      if (e.key === 'Enter') {
        if (state === 'TITLE_MENU' || state === 'GAME_OVER') {
          startGame();
          return;
        }
        if (state === 'PAUSED') {
          togglePause();
          return;
        }
      }

      if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && !e.repeat) {
        if (state === 'PLAYING' || state === 'PAUSED') {
          togglePause();
          return;
        }
      }

      if (state !== 'PLAYING') return;

      if (e.key === 'ArrowLeft') {
        if (!keysHeldRef.current.left) {
          keysHeldRef.current.left = true;
          keysHeldRef.current.dir = -1;
          keysHeldRef.current.dasTimer = 0;
          keysHeldRef.current.arrTimer = 0;
          moveHorizontal(-1);
        }
      } else if (e.key === 'ArrowRight') {
        if (!keysHeldRef.current.right) {
          keysHeldRef.current.right = true;
          keysHeldRef.current.dir = 1;
          keysHeldRef.current.dasTimer = 0;
          keysHeldRef.current.arrTimer = 0;
          moveHorizontal(1);
        }
      } else if (e.key === 'ArrowDown') {
        if (!keysHeldRef.current.down) {
          keysHeldRef.current.down = true;
          keysHeldRef.current.downTimer = 0;
          softDrop(true);
        }
      } else if ((e.key === 'ArrowUp' || e.key === 'x' || e.key === 'X') && !e.repeat) {
        rotatePiece(1);
      } else if ((e.key === 'z' || e.key === 'Z') && !e.repeat) {
        rotatePiece(-1);
      } else if (e.key === ' ' && !e.repeat) {
        hardDrop();
      } else if ((e.key === 'c' || e.key === 'C' || e.key === 'Shift') && !e.repeat) {
        holdCurrentPiece();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        keysHeldRef.current.left = false;
        keysHeldRef.current.dir = keysHeldRef.current.right ? 1 : 0;
        keysHeldRef.current.dasTimer = 0;
      } else if (e.key === 'ArrowRight') {
        keysHeldRef.current.right = false;
        keysHeldRef.current.dir = keysHeldRef.current.left ? -1 : 0;
        keysHeldRef.current.dasTimer = 0;
      } else if (e.key === 'ArrowDown') {
        keysHeldRef.current.down = false;
        keysHeldRef.current.downTimer = 0;
      }
    };

    const onBlur = () => {
      keysHeldRef.current.left = false;
      keysHeldRef.current.right = false;
      keysHeldRef.current.down = false;
      keysHeldRef.current.dir = 0;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [hardDrop, holdCurrentPiece, moveHorizontal, rotatePiece, softDrop, startGame, togglePause]);

  // Main 60fps loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(50, now - lastTime);
      lastTime = now;
      const eng = engineRef.current;
      let dirty = false;

      // Update particles smoothly even during line clear
      if (eng.particles.length > 0) {
        const dtSec = dt / 1000;
        eng.particles = eng.particles
          .map((p) => ({
            ...p,
            x: p.x + p.vx * dtSec,
            y: p.y + p.vy * dtSec,
            vy: p.vy + 260 * dtSec,
            life: p.life - dtSec,
          }))
          .filter((p) => p.life > 0);
        dirty = true;
      }

      if (gameStateRef.current === 'PLAYING') {
        // Line clear flash delay
        if (eng.clearingRows.length > 0) {
          eng.clearTimerMs -= dt;
          if (eng.clearTimerMs <= 0) {
            resolveLineClear(eng);
            dirty = true;
          }
        } else if (eng.activePiece) {
          // Handle DAS / ARR horizontal movement
          const held = keysHeldRef.current;
          if (held.dir !== 0) {
            held.dasTimer += dt;
            if (held.dasTimer >= 145) {
              held.arrTimer += dt;
              if (held.arrTimer >= 42) {
                held.arrTimer -= 42;
                moveHorizontal(held.dir);
              }
            }
          }

          // Handle soft drop repeat
          if (held.down) {
            held.downTimer += dt;
            if (held.downTimer >= 45) {
              held.downTimer -= 45;
              softDrop(true);
            }
          }

          // Gravity vs Lock Delay
          const canFall = isValidPosition(eng.board, eng.activePiece, 0, 1);
          if (canFall) {
            eng.lockTimerMs = 0;
            const interval = getDropIntervalMs(eng.level);
            eng.dropAccumulatorMs += dt;
            if (eng.dropAccumulatorMs >= interval) {
              eng.dropAccumulatorMs -= interval;
              eng.activePiece = { ...eng.activePiece, y: eng.activePiece.y + 1 };
              dirty = true;
            }
          } else {
            eng.lockTimerMs += dt;
            if (eng.lockTimerMs >= 480) {
              lockActivePiece(eng);
              dirty = true;
            }
          }
        }
      }

      if (dirty) {
        syncUiFromEngine();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [lockActivePiece, moveHorizontal, resolveLineClear, softDrop, syncUiFromEngine]);

  // Cleanup timers and audio on unmount
  useEffect(() => {
    return () => {
      retroAudio.stopBgm();
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const updateSetting = <K extends keyof GameSettings>(key: K, value: GameSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const boardWidth = BOARD_COLS * cellSize;
  const boardHeight = 20 * cellSize;

  return (
    <div
      style={{ backgroundColor: theme.cabinetBg, color: theme.textPrimary }}
      className="min-h-screen w-full flex flex-col justify-between transition-colors duration-200 select-none"
    >
      {/* Top Compact Arcade Header */}
      <header
        style={{ borderColor: theme.bezelBorder }}
        className="w-full border-b px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4"
      >
        <div className="flex items-baseline gap-3 min-w-0">
          <h1
            style={{ color: theme.accent }}
            className="font-arcade text-sm sm:text-base tracking-wider whitespace-nowrap shrink-0"
          >
            TETRO 1989
          </h1>
          <span
            style={{ color: theme.textMuted }}
            className="hidden sm:inline text-xs whitespace-nowrap truncate"
          >
            아케이드 블록 퍼즐 · {theme.name}
          </span>
        </div>

        {/* Display Mode Segmented Control */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="화면 컬러 모드"
            style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
            className="flex items-center p-0.5 border rounded"
          >
            {(['arcade', 'pocket', 'amber'] as ThemeId[]).map((id) => {
              const active = settings.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateSetting('theme', id)}
                  style={{
                    backgroundColor: active ? theme.accent : 'transparent',
                    color: active ? theme.accentText : theme.textMuted,
                  }}
                  className="px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1"
                >
                  {RETRO_THEMES[id].shortName}
                </button>
              );
            })}
          </div>

          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={togglePause}
              style={{
                backgroundColor: theme.bezelBg,
                borderColor: theme.bezelBorder,
                color: theme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              {gameState === 'PAUSED' ? (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>재개</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>일시정지</span>
                </>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Main Arcade Cabinet Workspace */}
      <main className="flex-1 flex items-center justify-center px-3 py-3 sm:py-4">
        <div className="w-full max-w-[1040px] flex flex-col md:flex-row items-center md:items-start justify-center gap-4 lg:gap-7">
          {/* Mobile Compact Top HUD */}
          <div
            style={{
              backgroundColor: theme.bezelBg,
              borderColor: theme.bezelBorder,
            }}
            className="w-full max-w-[360px] md:hidden border rounded-md px-3 py-2 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <div
                style={{ backgroundColor: theme.screenBg, borderColor: theme.bezelBorder }}
                className="border rounded p-1"
              >
                <PiecePreview type={renderHold} theme={theme} cellSize={10} dimmed={!renderCanHold} label="홀드 블록" />
              </div>
              <div>
                <div style={{ color: theme.textMuted }} className="text-[11px]">점수</div>
                <div className="font-arcade text-xs tabular-nums">{renderScore.toLocaleString()}</div>
              </div>
            </div>
            <div className="text-center">
              <div style={{ color: theme.textMuted }} className="text-[11px]">레벨 · 라인</div>
              <div className="font-retro-mono text-xs font-bold tabular-nums">
                LV.{renderLevel} · {renderLines}
              </div>
            </div>
            <div
              style={{ backgroundColor: theme.screenBg, borderColor: theme.bezelBorder }}
              className="border rounded p-1"
            >
              <PiecePreview type={renderQueue[0] ?? null} theme={theme} cellSize={10} label="다음 블록" />
            </div>
          </div>

          {/* LEFT COLUMN (Desktop): Hold + Live Stats + Key Guide */}
          <aside className="hidden md:flex flex-col gap-3 w-56 lg:w-64 shrink-0">
            {/* Hold Box */}
            <section
              style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
              className="border rounded-md p-3.5 arcade-bezel"
            >
              <div className="flex items-center justify-between mb-2">
                <h2 style={{ color: theme.textMuted }} className="text-xs font-semibold tracking-wide">
                  보관 (HOLD)
                </h2>
                <span style={{ color: theme.textMuted }} className="font-retro-mono text-[11px]">
                  C / SHIFT
                </span>
              </div>
              <div
                style={{ backgroundColor: theme.screenBg, borderColor: theme.bezelBorder }}
                className="border rounded py-2.5 arcade-screen-recess"
              >
                <PiecePreview
                  type={renderHold}
                  theme={theme}
                  cellSize={17}
                  dimmed={!renderCanHold}
                  label="보관 블록"
                />
              </div>
            </section>

            {/* Score & Telemetry */}
            <section
              style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
              className="border rounded-md p-3.5 arcade-bezel space-y-3"
            >
              <div>
                <div style={{ color: theme.textMuted }} className="text-xs mb-1">
                  현재 점수
                </div>
                <div
                  style={{ color: theme.accent }}
                  className="font-arcade text-lg tabular-nums tracking-tight"
                >
                  {renderScore.toLocaleString()}
                </div>
              </div>

              <div
                style={{ borderColor: theme.bezelBorder }}
                className="border-t pt-2.5 grid grid-cols-2 gap-3"
              >
                <div>
                  <div style={{ color: theme.textMuted }} className="text-[11px] mb-0.5">
                    최고 점수
                  </div>
                  <div className="font-retro-mono text-sm font-bold tabular-nums">
                    {bestScore.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div style={{ color: theme.textMuted }} className="text-[11px] mb-0.5">
                    콤보
                  </div>
                  <div className="font-retro-mono text-sm font-bold tabular-nums">
                    {renderCombo > 0 ? `${renderCombo}x` : '0'}
                  </div>
                </div>
                <div>
                  <div style={{ color: theme.textMuted }} className="text-[11px] mb-0.5">
                    레벨
                  </div>
                  <div className="font-arcade text-sm tabular-nums">
                    {String(renderLevel).padStart(2, '0')}
                  </div>
                </div>
                <div>
                  <div style={{ color: theme.textMuted }} className="text-[11px] mb-0.5">
                    제거 라인
                  </div>
                  <div className="font-arcade text-sm tabular-nums">
                    {String(renderLines).padStart(3, '0')}
                  </div>
                </div>
              </div>
            </section>

            {/* Controls Cheat Sheet */}
            <section
              style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
              className="border rounded-md p-3.5 arcade-bezel"
            >
              <h2 style={{ color: theme.textMuted }} className="text-xs font-semibold mb-2.5">
                조작키 안내
              </h2>
              <dl className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt style={{ color: theme.textMuted }}>좌우 이동</dt>
                  <dd className="font-retro-mono text-[11px]">← / →</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt style={{ color: theme.textMuted }}>소프트 드롭</dt>
                  <dd className="font-retro-mono text-[11px]">↓</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt style={{ color: theme.textMuted }}>하드 드롭</dt>
                  <dd className="font-retro-mono text-[11px]">SPACE</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt style={{ color: theme.textMuted }}>회전 (시계/반시계)</dt>
                  <dd className="font-retro-mono text-[11px]">↑, X / Z</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt style={{ color: theme.textMuted }}>블록 보관</dt>
                  <dd className="font-retro-mono text-[11px]">C / SHIFT</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt style={{ color: theme.textMuted }}>일시정지</dt>
                  <dd className="font-retro-mono text-[11px]">P / ESC</dd>
                </div>
              </dl>
            </section>
          </aside>

          {/* CENTER FOCAL ANCHOR: Arcade CRT Playfield */}
          <div
            style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
            className={`border-2 rounded-lg p-2.5 sm:p-3.5 arcade-bezel shrink-0 ${
              isShaking ? 'animate-retro-shake' : ''
            }`}
          >
            <div
              style={{
                width: `${boardWidth}px`,
                height: `${boardHeight}px`,
                backgroundColor: theme.screenBg,
                borderColor: theme.bezelBorder,
              }}
              className="relative border-2 rounded-sm overflow-hidden arcade-screen-recess"
            >
              <TetrisCanvas
                board={renderBoard}
                activePiece={renderPiece}
                clearingRows={renderClearingRows}
                particles={renderParticles}
                theme={theme}
                showGhost={settings.ghostPiece}
                cellSize={cellSize}
              />

              {/* Clear Banner Feedback Popup */}
              {clearFeedback && gameState === 'PLAYING' && (
                <div
                  key={clearFeedback.id}
                  className="pointer-events-none absolute inset-x-0 top-10 flex flex-col items-center text-center px-2 z-10"
                >
                  <div
                    style={{
                      backgroundColor: theme.screenBg,
                      borderColor: clearFeedback.isTetris ? theme.accent : theme.bezelBorder,
                      color: clearFeedback.isTetris ? theme.accent : theme.textPrimary,
                    }}
                    className="border px-3 py-1.5 rounded-sm shadow-md"
                  >
                    <div className="font-arcade text-xs sm:text-sm tracking-wide">
                      {clearFeedback.title}
                    </div>
                    {clearFeedback.subLabel && (
                      <div style={{ color: theme.textMuted }} className="font-retro-mono text-[10px] mt-0.5">
                        {clearFeedback.subLabel}
                      </div>
                    )}
                    <div className="font-retro-mono text-xs font-bold mt-0.5 tabular-nums">
                      +{clearFeedback.points}
                    </div>
                  </div>
                </div>
              )}

              {/* TITLE_MENU Overlay */}
              {gameState === 'TITLE_MENU' && (
                <div
                  style={{ backgroundColor: theme.screenBg, color: theme.textPrimary }}
                  className="absolute inset-0 z-20 flex flex-col items-center justify-between p-5 text-center"
                >
                  <div className="mt-4 space-y-2">
                    <p style={{ color: theme.textMuted }} className="font-retro-mono text-[11px] tracking-widest">
                      INSERT COIN · 1P READY
                    </p>
                    <h2
                      style={{ color: theme.accent }}
                      className="font-arcade text-xl sm:text-2xl leading-relaxed tracking-wider"
                    >
                      TETRO
                      <br />
                      1989
                    </h2>
                    <p style={{ color: theme.textMuted }} className="text-xs leading-relaxed max-w-[220px] mx-auto">
                      7-Bag 순환 및 벽 차기 회전이 적용된 클래식 아케이드 테트리스
                    </p>
                  </div>

                  {/* Decorative Retro Block Strip */}
                  <div className="flex items-center gap-1.5 my-2" aria-hidden="true">
                    {(['I', 'O', 'T', 'S', 'Z', 'J', 'L'] as TetrominoType[]).map((t) => (
                      <span
                        key={t}
                        style={{
                          backgroundColor: theme.pieces[t].fill,
                          borderTop: `2px solid ${theme.pieces[t].light}`,
                          borderLeft: `2px solid ${theme.pieces[t].light}`,
                          borderBottom: `2px solid ${theme.pieces[t].dark}`,
                          borderRight: `2px solid ${theme.pieces[t].dark}`,
                        }}
                        className="w-5 h-5 inline-block"
                      />
                    ))}
                  </div>

                  {/* Start Level Selector */}
                  <div className="w-full max-w-[230px] space-y-3">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span style={{ color: theme.textMuted }}>시작 속도 레벨</span>
                        <span className="font-arcade text-xs tabular-nums">
                          LV.{settings.startLevel}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1">
                        {[1, 3, 5, 7, 9].map((lvl) => {
                          const selected = settings.startLevel === lvl;
                          return (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => updateSetting('startLevel', lvl)}
                              style={{
                                backgroundColor: selected ? theme.accent : theme.bezelBg,
                                color: selected ? theme.accentText : theme.textPrimary,
                                borderColor: theme.bezelBorder,
                              }}
                              className="py-1.5 border rounded-sm font-retro-mono text-xs font-bold cursor-pointer transition-colors"
                            >
                              {lvl}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => startGame()}
                      style={{
                        backgroundColor: theme.accent,
                        color: theme.accentText,
                      }}
                      className="w-full py-3 px-4 rounded-sm font-arcade text-xs sm:text-sm tracking-wide hover:opacity-90 active:translate-y-0.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      게임 시작
                    </button>

                    <p style={{ color: theme.textMuted }} className="font-retro-mono text-[11px]">
                      ENTER 키로 바로 시작
                    </p>
                  </div>
                </div>
              )}

              {/* PAUSED Overlay */}
              {gameState === 'PAUSED' && (
                <div
                  style={{
                    backgroundColor:
                      theme.id === 'pocket' ? 'rgba(155, 188, 15, 0.94)' : 'rgba(9, 12, 16, 0.9)',
                    color: theme.textPrimary,
                  }}
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center"
                >
                  <h2
                    style={{ color: theme.accent }}
                    className="font-arcade text-lg mb-2 tracking-wider"
                  >
                    PAUSED
                  </h2>
                  <p style={{ color: theme.textMuted }} className="text-xs mb-6">
                    잠시 쉬어가는 중입니다
                  </p>
                  <div className="w-full max-w-[200px] space-y-2.5">
                    <button
                      type="button"
                      onClick={togglePause}
                      style={{ backgroundColor: theme.accent, color: theme.accentText }}
                      className="w-full py-2.5 px-4 rounded-sm font-semibold text-sm cursor-pointer whitespace-nowrap"
                    >
                      계속하기
                    </button>
                    <button
                      type="button"
                      onClick={() => startGame()}
                      style={{
                        backgroundColor: theme.bezelBg,
                        color: theme.textPrimary,
                        borderColor: theme.bezelBorder,
                      }}
                      className="w-full py-2.5 px-4 border rounded-sm font-medium text-sm cursor-pointer whitespace-nowrap"
                    >
                      다시 시작
                    </button>
                    <button
                      type="button"
                      onClick={returnToTitle}
                      style={{ color: theme.textMuted }}
                      className="w-full py-2 px-4 text-xs font-medium hover:underline cursor-pointer whitespace-nowrap"
                    >
                      타이틀로 돌아가기
                    </button>
                  </div>
                </div>
              )}

              {/* GAME_OVER Overlay */}
              {gameState === 'GAME_OVER' && (
                <div
                  style={{
                    backgroundColor:
                      theme.id === 'pocket' ? 'rgba(155, 188, 15, 0.95)' : 'rgba(9, 12, 16, 0.93)',
                    color: theme.textPrimary,
                  }}
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center p-5 text-center"
                >
                  <p
                    style={{ color: theme.danger }}
                    className="font-arcade text-base sm:text-lg mb-1 tracking-wide"
                  >
                    GAME OVER
                  </p>
                  {isNewBest && (
                    <p
                      style={{ color: theme.accent }}
                      className="font-retro-mono text-xs font-bold mb-3"
                    >
                      신기록 달성! NEW HIGH SCORE
                    </p>
                  )}

                  <div
                    style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
                    className="w-full max-w-[220px] border rounded-sm p-3.5 my-3 space-y-2 text-left"
                  >
                    <div className="flex items-center justify-between">
                      <span style={{ color: theme.textMuted }} className="text-xs">최종 점수</span>
                      <span style={{ color: theme.accent }} className="font-arcade text-sm tabular-nums">
                        {renderScore.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span style={{ color: theme.textMuted }} className="text-xs">제거 라인</span>
                      <span className="font-retro-mono text-xs font-bold tabular-nums">
                        {renderLines} 줄
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span style={{ color: theme.textMuted }} className="text-xs">도달 레벨</span>
                      <span className="font-retro-mono text-xs font-bold tabular-nums">
                        LV.{renderLevel}
                      </span>
                    </div>
                  </div>

                  <div className="w-full max-w-[220px] space-y-2 mt-2">
                    <button
                      type="button"
                      onClick={() => startGame()}
                      style={{ backgroundColor: theme.accent, color: theme.accentText }}
                      className="w-full py-2.5 px-4 rounded-sm font-arcade text-xs cursor-pointer whitespace-nowrap"
                    >
                      다시 플레이
                    </button>
                    <button
                      type="button"
                      onClick={returnToTitle}
                      style={{ color: theme.textMuted }}
                      className="w-full py-2 px-4 text-xs font-medium hover:underline cursor-pointer whitespace-nowrap"
                    >
                      타이틀로 돌아가기
                    </button>
                  </div>
                </div>
              )}

              {/* Authentic CRT Scanlines & Vignette Overlay */}
              {settings.scanlines && (
                <>
                  <div className="absolute inset-0 crt-scanlines z-30" />
                  <div className="absolute inset-0 crt-vignette z-30" />
                </>
              )}
            </div>
          </div>

          {/* Mobile Touch Controls (Visible on mobile/tablet) */}
          <div className="w-full max-w-[360px] md:hidden space-y-2">
            <div className="grid grid-cols-5 gap-2">
              <button
                type="button"
                aria-label="왼쪽 이동"
                onClick={() => moveHorizontal(-1)}
                style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
                className="min-h-[48px] border rounded flex items-center justify-center keycap active:translate-y-0.5"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="소프트 드롭"
                onClick={() => softDrop(true)}
                style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
                className="min-h-[48px] border rounded flex items-center justify-center keycap active:translate-y-0.5"
              >
                <ArrowDown className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="오른쪽 이동"
                onClick={() => moveHorizontal(1)}
                style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
                className="min-h-[48px] border rounded flex items-center justify-center keycap active:translate-y-0.5"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="블록 회전"
                onClick={() => rotatePiece(1)}
                style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
                className="min-h-[48px] border rounded flex items-center justify-center keycap active:translate-y-0.5"
              >
                <RotateCw className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="하드 드롭"
                onClick={hardDrop}
                style={{
                  backgroundColor: theme.accent,
                  color: theme.accentText,
                  borderColor: theme.bezelBorder,
                }}
                className="min-h-[48px] border rounded flex items-center justify-center font-bold text-xs keycap active:translate-y-0.5"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={holdCurrentPiece}
                style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
                className="min-h-[44px] border rounded flex items-center justify-center gap-1.5 text-xs font-medium"
              >
                <Repeat className="w-4 h-4" />
                <span>블록 보관</span>
              </button>
              <button
                type="button"
                onClick={() => rotatePiece(-1)}
                style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
                className="min-h-[44px] border rounded flex items-center justify-center gap-1.5 text-xs font-medium"
              >
                <RotateCcw className="w-4 h-4" />
                <span>반시계 회전</span>
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN (Desktop): Next Queue + Audio/CRT Toggles + Hall of Fame */}
          <aside className="w-full max-w-[360px] md:w-56 lg:w-64 shrink-0 flex flex-col gap-3">
            {/* Next 3 Queue (Desktop) */}
            <section
              style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
              className="hidden md:block border rounded-md p-3.5 arcade-bezel"
            >
              <h2 style={{ color: theme.textMuted }} className="text-xs font-semibold mb-2">
                다음 블록 (NEXT)
              </h2>
              <div
                style={{ backgroundColor: theme.screenBg, borderColor: theme.bezelBorder }}
                className="border rounded py-2 space-y-2 arcade-screen-recess"
              >
                {renderQueue.slice(0, 3).map((type, idx) => (
                  <div
                    key={`${type}-${idx}`}
                    className={idx === 0 ? 'opacity-100' : 'opacity-75'}
                  >
                    <PiecePreview
                      type={type}
                      theme={theme}
                      cellSize={idx === 0 ? 17 : 14}
                      label={`다음 블록 ${idx + 1}`}
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Audio & Display Toggles */}
            <section
              style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
              className="border rounded-md p-3.5 arcade-bezel space-y-2"
            >
              <h2 style={{ color: theme.textMuted }} className="text-xs font-semibold mb-2">
                오디오 · 화면 옵션
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updateSetting('bgmEnabled', !settings.bgmEnabled)}
                  style={{
                    backgroundColor: settings.bgmEnabled ? theme.screenBg : 'transparent',
                    borderColor: settings.bgmEnabled ? theme.accent : theme.bezelBorder,
                    color: settings.bgmEnabled ? theme.accent : theme.textMuted,
                  }}
                  className="flex items-center justify-center gap-1.5 py-2 px-2.5 border rounded-sm text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <Music className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>칩튠 BGM</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateSetting('sfxEnabled', !settings.sfxEnabled)}
                  style={{
                    backgroundColor: settings.sfxEnabled ? theme.screenBg : 'transparent',
                    borderColor: settings.sfxEnabled ? theme.accent : theme.bezelBorder,
                    color: settings.sfxEnabled ? theme.accent : theme.textMuted,
                  }}
                  className="flex items-center justify-center gap-1.5 py-2 px-2.5 border rounded-sm text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  {settings.sfxEnabled ? (
                    <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>효과음</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateSetting('scanlines', !settings.scanlines)}
                  style={{
                    backgroundColor: settings.scanlines ? theme.screenBg : 'transparent',
                    borderColor: settings.scanlines ? theme.accent : theme.bezelBorder,
                    color: settings.scanlines ? theme.accent : theme.textMuted,
                  }}
                  className="flex items-center justify-center gap-1.5 py-2 px-2.5 border rounded-sm text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <Monitor className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>주사선</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateSetting('ghostPiece', !settings.ghostPiece)}
                  style={{
                    backgroundColor: settings.ghostPiece ? theme.screenBg : 'transparent',
                    borderColor: settings.ghostPiece ? theme.accent : theme.bezelBorder,
                    color: settings.ghostPiece ? theme.accent : theme.textMuted,
                  }}
                  className="flex items-center justify-center gap-1.5 py-2 px-2.5 border rounded-sm text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>고스트</span>
                </button>
              </div>
            </section>

            {/* Local High Scores */}
            <section
              style={{ backgroundColor: theme.bezelBg, borderColor: theme.bezelBorder }}
              className="border rounded-md p-3.5 arcade-bezel"
            >
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" style={{ color: theme.accent }} aria-hidden="true" />
                  <h2 style={{ color: theme.textMuted }} className="text-xs font-semibold">
                    명예의 전당 TOP 5
                  </h2>
                </div>
                {highScores.length > 0 && (
                  <button
                    type="button"
                    aria-label="기록 초기화"
                    onClick={() => setHighScores(clearHighScores())}
                    style={{ color: theme.textMuted }}
                    className="p-1 hover:opacity-80 cursor-pointer"
                    title="기록 초기화"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {highScores.length === 0 ? (
                <p style={{ color: theme.textMuted }} className="text-xs py-2">
                  아직 등록된 점수가 없습니다. 첫 기록을 세워보세요!
                </p>
              ) : (
                <ol className="space-y-1.5">
                  {highScores.map((rec, index) => (
                    <li
                      key={rec.id}
                      className="flex items-center justify-between text-xs font-retro-mono tabular-nums"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          style={{ color: index === 0 ? theme.accent : theme.textMuted }}
                          className="w-4 font-bold"
                        >
                          {index + 1}.
                        </span>
                        <span className="font-bold truncate">{rec.score.toLocaleString()}</span>
                      </div>
                      <span style={{ color: theme.textMuted }} className="text-[11px] shrink-0">
                        LV.{rec.level} · {rec.lines}L
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
