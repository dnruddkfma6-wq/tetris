import { ActivePiece, BoardGrid, RotationState, TetrominoType } from './types';

export const BOARD_COLS = 10;
export const VISIBLE_ROWS = 20;
export const BUFFER_ROWS = 2;
export const TOTAL_ROWS = VISIBLE_ROWS + BUFFER_ROWS;

export const TETROMINO_TYPES: TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

// 4x4 or 3x3 SRS matrices
const SHAPES: Record<TetrominoType, number[][][]> = {
  I: [
    [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
    ],
    [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
    ],
  ],
  O: [
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
    ],
  ],
  T: [
    [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ],
  S: [
    [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 1],
      [0, 0, 1],
    ],
    [
      [0, 0, 0],
      [0, 1, 1],
      [1, 1, 0],
    ],
    [
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ],
  Z: [
    [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
  ],
  J: [
    [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 1],
      [0, 1, 0],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [0, 0, 1],
    ],
    [
      [0, 1, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
  ],
  L: [
    [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [1, 0, 0],
    ],
    [
      [1, 1, 0],
      [0, 1, 0],
      [0, 1, 0],
    ],
  ],
};

// SRS Wall Kick Offsets: [fromRotation][toRotation] -> [dx, dy][] (y positive is down)
const JLSTZ_KICKS: Record<string, [number, number][]> = {
  '0->1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '1->0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '1->2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '2->1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '2->3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '3->2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '3->0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '0->3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};

const I_KICKS: Record<string, [number, number][]> = {
  '0->1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '1->0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '1->2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  '2->1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '2->3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '3->2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '3->0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '0->3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
};

export function createEmptyBoard(): BoardGrid {
  return Array.from({ length: TOTAL_ROWS }, () => Array(BOARD_COLS).fill(null));
}

export function getPieceMatrix(type: TetrominoType, rotation: RotationState): number[][] {
  return SHAPES[type][rotation];
}

export function createBag(): TetrominoType[] {
  const bag = [...TETROMINO_TYPES];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function spawnPiece(type: TetrominoType): ActivePiece {
  const x = type === 'O' ? 3 : type === 'I' ? 3 : 3;
  const y = type === 'I' ? 0 : 1;
  return { type, x, y, rotation: 0 };
}

export function isValidPosition(
  board: BoardGrid,
  piece: ActivePiece,
  offsetX = 0,
  offsetY = 0,
  rotation: RotationState = piece.rotation
): boolean {
  const matrix = getPieceMatrix(piece.type, rotation);
  for (let row = 0; row < matrix.length; row++) {
    for (let col = 0; col < matrix[row].length; col++) {
      if (!matrix[row][col]) continue;
      const targetX = piece.x + col + offsetX;
      const targetY = piece.y + row + offsetY;
      if (targetX < 0 || targetX >= BOARD_COLS || targetY >= TOTAL_ROWS) {
        return false;
      }
      if (targetY >= 0 && board[targetY][targetX] !== null) {
        return false;
      }
    }
  }
  return true;
}

export function tryRotatePiece(
  board: BoardGrid,
  piece: ActivePiece,
  direction: 1 | -1
): ActivePiece | null {
  if (piece.type === 'O') {
    const nextRot = (((piece.rotation + direction) % 4 + 4) % 4) as RotationState;
    return { ...piece, rotation: nextRot };
  }

  const from = piece.rotation;
  const to = (((from + direction) % 4 + 4) % 4) as RotationState;
  const key = `${from}->${to}`;
  const kicks = piece.type === 'I' ? I_KICKS[key] : JLSTZ_KICKS[key];

  for (const [dx, dy] of kicks) {
    if (isValidPosition(board, piece, dx, dy, to)) {
      return {
        ...piece,
        x: piece.x + dx,
        y: piece.y + dy,
        rotation: to,
      };
    }
  }
  return null;
}

export function getGhostY(board: BoardGrid, piece: ActivePiece): number {
  let drop = 0;
  while (isValidPosition(board, piece, 0, drop + 1)) {
    drop++;
  }
  return piece.y + drop;
}

export function lockPieceToBoard(board: BoardGrid, piece: ActivePiece): BoardGrid {
  const nextBoard = board.map((row) => [...row]);
  const matrix = getPieceMatrix(piece.type, piece.rotation);
  for (let row = 0; row < matrix.length; row++) {
    for (let col = 0; col < matrix[row].length; col++) {
      if (!matrix[row][col]) continue;
      const targetY = piece.y + row;
      const targetX = piece.x + col;
      if (targetY >= 0 && targetY < TOTAL_ROWS && targetX >= 0 && targetX < BOARD_COLS) {
        nextBoard[targetY][targetX] = piece.type;
      }
    }
  }
  return nextBoard;
}

export function findCompletedRows(board: BoardGrid): number[] {
  const fullRows: number[] = [];
  for (let r = 0; r < TOTAL_ROWS; r++) {
    if (board[r].every((cell) => cell !== null)) {
      fullRows.push(r);
    }
  }
  return fullRows;
}

export function removeRows(board: BoardGrid, rowsToClear: number[]): BoardGrid {
  const clearSet = new Set(rowsToClear);
  const remaining = board.filter((_, idx) => !clearSet.has(idx));
  const emptyRows = Array.from({ length: rowsToClear.length }, () =>
    Array(BOARD_COLS).fill(null)
  );
  return [...emptyRows, ...remaining];
}

export function getDropIntervalMs(level: number): number {
  // Authentic progressive speed curve (level 1 = 800ms down to level 15+ = 75ms)
  const clamped = Math.max(1, Math.min(20, level));
  return Math.max(70, Math.round(800 * Math.pow(0.84, clamped - 1)));
}

export function calculateClearScore(
  linesCleared: number,
  level: number,
  combo: number,
  wasBackToBack: boolean
): { points: number; title: string; isTetris: boolean; nextBackToBack: boolean } {
  const baseTable: Record<number, number> = {
    1: 100,
    2: 300,
    3: 500,
    4: 800,
  };
  const labels: Record<number, string> = {
    1: 'SINGLE',
    2: 'DOUBLE',
    3: 'TRIPLE',
    4: 'TETRIS!',
  };

  const isTetris = linesCleared === 4;
  let base = (baseTable[linesCleared] || 0) * level;
  if (isTetris && wasBackToBack) {
    base = Math.round(base * 1.5);
  }
  const comboBonus = combo > 0 ? 50 * combo * level : 0;

  return {
    points: base + comboBonus,
    title: labels[linesCleared] || '',
    isTetris,
    nextBackToBack: isTetris ? true : false,
  };
}
