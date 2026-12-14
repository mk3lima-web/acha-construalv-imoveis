// A small raster mask reveals the real page, not a screenshot of it. Cached
// ordered-dither tiles keep per-frame work bounded without WebGL or DOM cells.
export function createPixelDissolve(canvas: HTMLCanvasElement, color: string, width: number, height: number) {
  const context = canvas.getContext('2d');
  if (!context) return null;
  const columns = Math.min(48, Math.max(8, Math.ceil(width / (width <= 600 ? 30 : 44))));
  const rows = Math.min(64, Math.max(8, Math.round(columns * height / width)));
  const tileSize = 8;
  canvas.width = columns * tileSize;
  canvas.height = rows * tileSize;
  context.imageSmoothingEnabled = false;
  context.fillStyle = color;

  let bayer = [[0]];
  for (let size = 1; size < tileSize; size *= 2) {
    const previous = bayer;
    bayer = Array.from({ length: size * 2 }, (_, y) => Array.from({ length: size * 2 }, (_, x) => previous[y % size][x % size] * 4 + [[0, 2], [3, 1]][Math.floor(y / size)][Math.floor(x / size)]));
  }
  const tiles = Array.from({ length: 65 }, (_, level) => {
    const tile = document.createElement('canvas');
    tile.width = tile.height = tileSize;
    const tileContext = tile.getContext('2d');
    if (!tileContext) return tile;
    tileContext.fillStyle = color;
    for (let y = 0; y < tileSize; y++) for (let x = 0; x < tileSize; x++) {
      if (bayer[y][x] >= level) tileContext.fillRect(x, y, 1, 1);
    }
    return tile;
  });
  const cells = Array.from({ length: columns * rows }, (_, index) => {
    const x = index % columns, y = Math.floor(index / columns);
    // Deterministic scatter with an upward bias: no flicker or random flashes.
    let seed = Math.imul(index + 1, 0x45d9f3b);
    seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
    const noise = ((seed ^ (seed >>> 16)) >>> 0) / 4294967296;
    return { x: x * tileSize, y: y * tileSize, threshold: .14 + (1 - y / rows) * .42 + noise * .42 };
  });
  return {
    draw(progress: number) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      if (progress <= 0) { context.fillRect(0, 0, canvas.width, canvas.height); return; }
      if (progress >= 1.15) return;
      for (const cell of cells) {
        const level = Math.max(0, Math.min(64, Math.floor(((progress - cell.threshold) / .22 + .5) * 64)));
        if (level === 0) context.fillRect(cell.x, cell.y, tileSize, tileSize);
        else if (level < 64) context.drawImage(tiles[level], cell.x, cell.y);
      }
    },
  };
}
