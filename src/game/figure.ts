import { BOARD_COLUMNS, BOARD_ROWS, occupantAt, type Layout } from "./board";

export interface Cell {
  readonly x: number;
  readonly y: number;
}

/** Every board cell with no track, tree or station on it. */
export function freeCells(layout: Layout): Cell[] {
  const cells: Cell[] = [];
  for (let y = 0; y < BOARD_ROWS; y++) {
    for (let x = 0; x < BOARD_COLUMNS; x++) {
      if (!occupantAt(layout, x, y)) cells.push({ x, y });
    }
  }
  return cells;
}

/**
 * Cell where the girl stands in Jedź: a random free cell, different from `previous` whenever
 * another free cell exists. Null when the board is full.
 */
export function chooseFigureCell(
  layout: Layout,
  random: () => number,
  previous: Cell | null,
): Cell | null {
  const free = freeCells(layout);
  const others = free.filter((cell) => !previous || cell.x !== previous.x || cell.y !== previous.y);
  const pool = others.length > 0 ? others : free;
  return pool[Math.min(Math.floor(random() * pool.length), pool.length - 1)] ?? null;
}

/**
 * Cell where the snowman stands in a winter Jedź: a random free cell other than the girl's.
 * Null when there is no such cell.
 */
export function chooseSnowmanCell(
  layout: Layout,
  random: () => number,
  girl: Cell | null,
): Cell | null {
  const pool = freeCells(layout).filter((cell) => !girl || cell.x !== girl.x || cell.y !== girl.y);
  return pool[Math.min(Math.floor(random() * pool.length), pool.length - 1)] ?? null;
}
