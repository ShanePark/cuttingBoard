import assert from "node:assert/strict";
import test from "node:test";
import { boardColumns } from "../src/board-layout-plan.ts";

// Card size now follows the layout plan (tests/board-layout-plan.test.ts) instead of a card count;
// the columns each size offers still come from the room alone.
test("takes its columns from the room alone", () => {
  // A 1056px window leaves about 1024px for the cards.
  assert.equal(boardColumns(1024, false), 3);
  assert.equal(boardColumns(1024, true), 4);
  assert.equal(boardColumns(300 * 4 + 12 * 3, false), 4);
  assert.equal(boardColumns(300 * 4 + 12 * 3 - 1, false), 3);
  assert.equal(boardColumns(248 * 5 + 8 * 4, true), 5);
  assert.equal(boardColumns(248 * 5 + 8 * 4 - 1, true), 4);
});

test("never returns fewer than one column", () => {
  assert.equal(boardColumns(0, false), 1);
  assert.equal(boardColumns(200, true), 1);
});
