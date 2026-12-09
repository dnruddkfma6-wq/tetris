import { RetroTheme } from './themes';
import { TetrominoType } from './types';

export function drawRetroBlock(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  size: number,
  type: TetrominoType,
  theme: RetroTheme,
  alpha = 1
) {
  const style = theme.pieces[type];
  const bevel = Math.max(2, Math.floor(size * 0.12));

  ctx.save();
  ctx.globalAlpha = alpha;

  // Base fill
  ctx.fillStyle = style.fill;
  ctx.fillRect(px, py, size, size);

  // Top & Left crisp highlight
  ctx.fillStyle = style.light;
  ctx.fillRect(px, py, size, bevel);
  ctx.fillRect(px, py, bevel, size);

  // Bottom & Right crisp shadow
  ctx.fillStyle = style.dark;
  ctx.fillRect(px, py + size - bevel, size, bevel);
  ctx.fillRect(px + size - bevel, py, bevel, size);

  // Classic monochrome/retro inner pixel motifs for accessibility & 8-bit character
  if (style.pattern === 'hollow') {
    const inset = Math.max(4, Math.floor(size * 0.28));
    ctx.fillStyle = theme.screenBg;
    ctx.fillRect(px + inset, py + inset, size - inset * 2, size - inset * 2);
  } else if (style.pattern === 'dot') {
    const dotSize = Math.max(3, Math.floor(size * 0.26));
    const offset = Math.floor((size - dotSize) / 2);
    ctx.fillStyle = style.light;
    ctx.fillRect(px + offset, py + offset, dotSize, dotSize);
  } else if (style.pattern === 'hatch') {
    const unit = Math.max(2, Math.floor(size * 0.16));
    ctx.fillStyle = style.dark;
    ctx.fillRect(px + bevel + 1, py + bevel + 1, unit, unit);
    ctx.fillRect(px + size - bevel - unit - 1, py + size - bevel - unit - 1, unit, unit);
  } else {
    // Subtle corner pixel glint on solid arcade blocks
    const glint = Math.max(2, Math.floor(size * 0.12));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.fillRect(px + bevel, py + bevel, glint, glint);
  }

  // Crisp outer 1px separation line
  ctx.strokeStyle = theme.screenBg;
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);

  ctx.restore();
}
