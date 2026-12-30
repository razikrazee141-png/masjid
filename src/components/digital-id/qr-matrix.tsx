interface QrMatrixProps {
  value: string;
  size?: number;
}

/**
 * Deterministic vector QR-style matrix for Digital Jamaat ID preview cards.
 * Uses only the opaque token string — never encodes private household details.
 */
export function QrMatrix({ value, size = 112 }: QrMatrixProps) {
  const grid = 21;
  const cell = size / grid;

  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  function isFinder(r: number, c: number, top: number, left: number) {
    const dr = r - top;
    const dc = c - left;
    if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return false;
    if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
    return dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
  }

  function isFinderZone(r: number, c: number) {
    return (
      (r < 8 && c < 8) ||
      (r < 8 && c >= grid - 8) ||
      (r >= grid - 8 && c < 8)
    );
  }

  const rects: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      let dark = false;
      if (isFinderZone(r, c)) {
        dark =
          isFinder(r, c, 0, 0) ||
          isFinder(r, c, 0, grid - 7) ||
          isFinder(r, c, grid - 7, 0);
      } else {
        const seed = Math.imul(hash ^ (r * 31 + c * 17), 2654435761) >>> 0;
        dark = (seed & 1) === 1;
      }
      if (dark) {
        rects.push({ x: c * cell, y: r * cell });
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`QR verification token ${value}`}
      className="rounded-md bg-white p-1.5 border border-slate-200"
    >
      <rect width={size} height={size} fill="#ffffff" />
      {rects.map((pt, i) => (
        <rect
          key={i}
          x={pt.x}
          y={pt.y}
          width={cell + 0.15}
          height={cell + 0.15}
          fill="#04403d"
        />
      ))}
    </svg>
  );
}
