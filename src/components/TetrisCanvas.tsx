import React, { useEffect, useRef } from 'react';
import { drawRetroBlock } from '../game/blockRenderer';
import {
  BOARD_COLS,
  BUFFER_ROWS,
  getGhostY,
  getPieceMatrix,
  VISIBLE_ROWS,
} from '../game/tetrisEngine';
import { RetroTheme } from '../game/themes';
import { ActivePiece, BoardGrid, PixelParticle } from '../game/types';

interface TetrisCanvasProps {
  board: BoardGrid;
  activePiece: ActivePiece | null;
  clearingRows: number[];
  particles: PixelParticle[];
  theme: RetroTheme;
  showGhost: boolean;
  cellSize: number;
}

export const TetrisCanvas: React.FC<TetrisCanvasProps> = ({
  board,
  activePiece,
  clearingRows,
  particles,
  theme,
  showGhost,
  cellSize,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const width = BOARD_COLS * cellSize;
  const height = VISIBLE_ROWS * cellSize;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // 1. Background screen fill
    ctx.fillStyle = theme.screenBg;
    ctx.fillRect(0, 0, width, height);

    // 2. Subtle retro dot-matrix / grid lines
    ctx.strokeStyle = theme.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < BOARD_COLS; c++) {
      const x = c * cellSize + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let r = 1; r < VISIBLE_ROWS; r++) {
      const y = r * cellSize + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // 3. Locked board cells (skip hidden buffer rows 0..BUFFER_ROWS-1)
    const clearingSet = new Set(clearingRows);
    for (let r = BUFFER_ROWS; r < board.length; r++) {
      const visibleRow = r - BUFFER_ROWS;
      const isClearing = clearingSet.has(r);

      if (isClearing) {
        ctx.fillStyle = theme.id === 'pocket' ? '#0F380F' : '#FFFFFF';
        ctx.fillRect(0, visibleRow * cellSize, width, cellSize);
        continue;
      }

      for (let c = 0; c < BOARD_COLS; c++) {
        const cell = board[r][c];
        if (!cell) continue;
        drawRetroBlock(
          ctx,
          c * cellSize,
          visibleRow * cellSize,
          cellSize,
          cell,
          theme
        );
      }
    }

    // 4. Ghost piece preview
    if (activePiece && showGhost && clearingRows.length === 0) {
      const ghostY = getGhostY(board, activePiece);
      if (ghostY > activePiece.y) {
        const matrix = getPieceMatrix(activePiece.type, activePiece.rotation);
        for (let r = 0; r < matrix.length; r++) {
          for (let c = 0; c < matrix[r].length; c++) {
            if (!matrix[r][c]) continue;
            const boardRow = ghostY + r;
            if (boardRow < BUFFER_ROWS) continue;
            const px = (activePiece.x + c) * cellSize;
            const py = (boardRow - BUFFER_ROWS) * cellSize;

            ctx.fillStyle = theme.ghostFill;
            ctx.fillRect(px + 2, py + 2, cellSize - 4, cellSize - 4);
            ctx.strokeStyle = theme.ghostStroke;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(px + 2.5, py + 2.5, cellSize - 5, cellSize - 5);
          }
        }
      }
    }

    // 5. Active falling piece
    if (activePiece && clearingRows.length === 0) {
      const matrix = getPieceMatrix(activePiece.type, activePiece.rotation);
      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (!matrix[r][c]) continue;
          const boardRow = activePiece.y + r;
          if (boardRow < BUFFER_ROWS) continue;
          const px = (activePiece.x + c) * cellSize;
          const py = (boardRow - BUFFER_ROWS) * cellSize;
          drawRetroBlock(ctx, px, py, cellSize, activePiece.type, theme);
        }
      }
    }

    // 6. Pixel clear particles
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      ctx.restore();
    }
  }, [board, activePiece, clearingRows, particles, theme, showGhost, cellSize, width, height]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="테트리스 게임 보드"
      style={{ width: `${width}px`, height: `${height}px` }}
      className="block"
    />
  );
};
