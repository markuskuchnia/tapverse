/** Color helpers that always return hex, so the result can be mixed or made transparent again. */
import { hexToRgb } from '../../core/color';
import { clamp01 } from '../../core/math';

function hex2(n: number): string {
  return Math.round(Math.max(0, Math.min(255, n)))
    .toString(16)
    .padStart(2, '0');
}

/** Mixes two hex colors (t = 0 gives a, t = 1 gives b). */
export function mixHex(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const k = clamp01(t);
  return `#${hex2(A[0] + (B[0] - A[0]) * k)}${hex2(A[1] + (B[1] - A[1]) * k)}${hex2(A[2] + (B[2] - A[2]) * k)}`;
}

/** Darkens (amount < 0) or lightens (amount > 0) a hex color. */
export function shadeHex(hex: string, amount: number): string {
  return amount < 0 ? mixHex(hex, '#000000', -amount) : mixHex(hex, '#ffffff', amount);
}
