import React, { useEffect, useRef } from 'react';
import { drawRetroBlock } from '../game/blockRenderer';
import { getPieceMatrix } from '../game/tetrisEngine';
import { RetroTheme } from '../game/themes';
import { TetrominoType } from '../game/types';

interface PiecePreviewProps {
  type: TetrominoType | null;
  theme: RetroTheme;
  cellSize?: number;
  dimmed?: boolean;
  label?: string;
}

export const PiecePreview: React.FC<PiecePreviewProps> = ({
  type,
  theme,
  cellSize = 18,
  dimmed = false,
  label,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const width = cellSize * 4 + 8;
  const height = cellSize * 3 + 4;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = theme.screenBg;
    ctx.fillRect(0, 0, width, height);

    if (!type) return;

    const matrix = getPieceMatrix(type, 0);
    // Calculate tight bounding box of filled cells for clean centering
    let minC = 4;
    let maxC = -1;
    let minR = 4;
    let maxR = -1;

    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c]) {
          minC = Math.min(minC, c);
          maxC = Math.max(maxC, c);
          minR = Math.min(minR, r);
          maxR = Math.max(maxR, r);
        }
      }
    }

    const colsUsed = maxC - minC + 1;
    const rowsUsed = maxR - minR + 1;
    const offsetX = (width - colsUsed * cellSize) / 2;
    const offsetY = (height - rowsUsed * cellSize) / 2;

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!matrix[r][c]) continue;
        const px = Math.round(offsetX + (c - minC) * cellSize);
        const py = Math.round(offsetY + (r - minR) * cellSize);
        drawRetroBlock(ctx, px, py, cellSize, type, theme, dimmed ? 0.35 : 1);
      }
    }
  }, [type, theme, cellSize, dimmed, width, height]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={label || (type ? `${type} 블록` : '빈 슬롯')}
      style={{ width: `${width}px`, height: `${height}px` }}
      className="block mx-auto"
    />
  );
};
