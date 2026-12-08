import { describe, it, expect, vi, afterEach } from "vitest";
import { Utils, Stopwatch } from "./utils.js";

describe("Utils", () => {
  it("shuffle returns a permutation of the input", () => {
    const input = [1, 2, 3, 4, 5];
    const out = Utils.shuffle(input);
    expect(out.slice().sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5]); // input untouched
  });

  it("isCommand matches command prefix", () => {
    expect(Utils.isCommand("/vote bob", "/vote")).toBe(true);
    expect(Utils.isCommand("hello /vote", "/vote")).toBe(false);
    expect(Utils.isCommand("/vot", "/vote")).toBe(false);
  });

  it("commandArguments returns args after the command", () => {
    expect(Utils.commandArguments("/vote bob extra")).toEqual(["bob", "extra"]);
    expect(Utils.commandArguments("/unvote")).toEqual([]);
  });

  it("chooseCombination returns r unique elements from the list", () => {
    const list = ["a", "b", "c", "d", "e"];
    const combo = Utils.chooseCombination(list, 3);
    expect(combo).toHaveLength(3);
    expect(new Set(combo).size).toBe(3);
    combo.forEach((x) => expect(list).toContain(x));
    expect(list).toHaveLength(5); // input untouched
  });

  it("chooseCombination returns empty when r exceeds list length", () => {
    expect(Utils.chooseCombination([1, 2], 5)).toEqual([]);
  });

  it("arrayToCommaSeparated joins with commas", () => {
    expect(Utils.arrayToCommaSeparated(["a", "b"])).toBe("a, b");
  });
});

describe("Stopwatch", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("accumulates elapsed time only while running", () => {
    vi.useFakeTimers();
    const sw = new Stopwatch();
    expect(sw.time).toBe(0);

    sw.start();
    vi.advanceTimersByTime(1000);
    expect(sw.time).toBeGreaterThanOrEqual(1000);

    sw.stop();
    const stopped = sw.time;
    vi.advanceTimersByTime(5000);
    expect(sw.time).toBe(stopped);

    sw.start();
    vi.advanceTimersByTime(1000);
    expect(sw.time).toBeGreaterThanOrEqual(stopped + 1000);
  });

  it("restart resets accumulated time", () => {
    vi.useFakeTimers();
    const sw = new Stopwatch();
    sw.start();
    vi.advanceTimersByTime(1000);
    sw.restart();
    expect(sw.time).toBeLessThan(100);
  });
});
