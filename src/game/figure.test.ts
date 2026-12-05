import { describe, expect, it } from "vitest";
import { BOARD_COLUMNS, BOARD_ROWS, EMPTY_LAYOUT, layoutFrom, occupantAt } from "./board";
import { chooseFigureCell, freeCells } from "./figure";
import { RANDOM_MAPS, seededRandom } from "./presets";

describe("girl placement", () => {
  it("counts every cell of an empty board as free", () => {
    expect(freeCells(EMPTY_LAYOUT)).toHaveLength(BOARD_COLUMNS * BOARD_ROWS);
  });

  it("always picks a free cell on dense maps", () => {
    const random = seededRandom(3);
    for (const map of RANDOM_MAPS) {
      const layout = map.make();
      for (let i = 0; i < 50; i++) {
        const cell = chooseFigureCell(layout, random, null);
        expect(cell).not.toBeNull();
        if (cell) expect(occupantAt(layout, cell.x, cell.y)).toBeUndefined();
      }
    }
  });

  it("never repeats the previous cell while another is free", () => {
    const random = seededRandom(11);
    const layout = layoutFrom([["straight-h", 0, 0]]);
    let previous = chooseFigureCell(layout, random, null);
    for (let i = 0; i < 100; i++) {
      const next = chooseFigureCell(layout, random, previous);
      expect(next).not.toEqual(previous);
      previous = next;
    }
  });

  it("keeps the only free cell and returns null on a full board", () => {
    const entries: [string, number, number][] = [];
    for (let y = 0; y < BOARD_ROWS; y++) {
      for (let x = 0; x < BOARD_COLUMNS; x++) if (x !== 5 || y !== 5) entries.push(["pine", x, y]);
    }
    const almostFull = layoutFrom(entries);
    expect(chooseFigureCell(almostFull, Math.random, { x: 5, y: 5 })).toEqual({ x: 5, y: 5 });
    const full = layoutFrom([...entries, ["pine", 5, 5]]);
    expect(chooseFigureCell(full, Math.random, null)).toBeNull();
  });
});
