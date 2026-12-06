import { describe, expect, it } from "vitest";
import { GREETING_COOLDOWN, GREETING_DISTANCE, GreetingGate } from "./greeting";

const far = GREETING_DISTANCE + 1;
const close = GREETING_DISTANCE - 0.5;

describe("girl's greeting", () => {
  it("plays once as the moving train comes within range", () => {
    const gate = new GreetingGate();
    expect(gate.update(0.1, far, true)).toBe(false);
    expect(gate.update(0.1, close, true)).toBe(true);
    // Staying close does not repeat it, however long the pass takes.
    for (let i = 0; i < 100; i++) expect(gate.update(0.1, close, true)).toBe(false);
  });

  it("is blocked for the cooldown after playing, then plays on the next approach", () => {
    const gate = new GreetingGate();
    gate.update(0.1, far, true);
    expect(gate.update(0.1, close, true)).toBe(true);
    // Leaves and comes back within the cooldown: skipped.
    gate.update(0.5, far, true);
    expect(gate.update(0.5, close, true)).toBe(false);
    gate.update(GREETING_COOLDOWN, far, true);
    expect(gate.update(0.1, close, true)).toBe(true);
  });

  it("stays quiet for a train standing still or a missing girl", () => {
    const gate = new GreetingGate();
    expect(gate.update(0.1, close, false)).toBe(false);
    // Starting to move from beside her is not an approach.
    expect(gate.update(0.1, close, true)).toBe(false);
    expect(gate.update(0.1, null, true)).toBe(false);
  });

  it("forgets the last approach on reset", () => {
    const gate = new GreetingGate();
    gate.update(0.1, far, true);
    expect(gate.update(0.1, close, true)).toBe(true);
    gate.reset();
    expect(gate.update(0.1, close, true)).toBe(true);
  });
});
