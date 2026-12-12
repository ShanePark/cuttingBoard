import assert from "node:assert/strict";
import test from "node:test";
import { planBoardLayout, type BoardPlan } from "../src/board-layout-plan.ts";

// Above 650px the board keeps a 12px inset on each side, so the cards get the window width less 24px.
// Roomy cards are at least 300px wide with 12px gaps, compact ones 248px with 8px gaps:
//   1080px window -> 1056px: roomy 3 columns, compact 4
//   1400px window -> 1376px: roomy 4 columns, compact 5
//    700px window ->  676px: roomy 2 columns, compact 2
const at = (windowWidth: number): number => windowWidth - 24;
// The Docker list viewport of a 1080x900 window with the console minimised.
const HEIGHT = 754;

// Sketches: a group is [..], ■ is a card, | starts the group's next row of cards, / starts the
// board's next row, and [ ] is an empty board column.
type Case = { name: string; window: number; tiles: number[]; expected: BoardPlan };
const cases: Case[] = [
  // One card stays roomy; the empty columns trail the only row.  [■][ ][ ]
  { name: "[1]", window: 1080, tiles: [1], expected: { compact: false, columns: 3, spans: [1] } },
  // Three roomy cards fill exactly one row.  [■■■]
  { name: "[3]", window: 1080, tiles: [3], expected: { compact: false, columns: 3, spans: [3] } },
  // Four cards fit one compact row; roomy would wrap them as 3+1 (orphan) or 2+2 beside an empty
  // column.  [■■■■]
  { name: "[4]", window: 1080, tiles: [4], expected: { compact: true, columns: 4, spans: [4] } },
  // Four compact cards on one row and the stopped group below. Roomy has the same two rows only as
  // a 3+1 orphan or as a 2+2 block that leaves a hole under the one-card group beside it.
  // [■■■■] / [■][ ][ ][ ]
  { name: "[4,1]", window: 1080, tiles: [4, 1], expected: { compact: true, columns: 4, spans: [4, 1] } },
  // Five cards never fit one row here, so the roomy 3+2 split beats compact 4+1 (orphan).  [■■■|■■ ]
  { name: "[5]", window: 1080, tiles: [5], expected: { compact: false, columns: 3, spans: [3] } },
  // Two balanced roomy rows.  [■■■|■■■]
  { name: "[6]", window: 1080, tiles: [6], expected: { compact: false, columns: 3, spans: [3] } },
  // Roomy wraps seven as 3+3+1 or 2+2+2+1 (orphans); compact splits it 4+3.  [■■■■|■■■ ]
  { name: "[7]", window: 1080, tiles: [7], expected: { compact: true, columns: 4, spans: [4] } },
  // Compact 4+4 takes two rows where roomy needs three (3+3+2).  [■■■■|■■■■]
  { name: "[8]", window: 1080, tiles: [8], expected: { compact: true, columns: 4, spans: [4] } },
  // Three full roomy rows still fit the height.  [■■■|■■■|■■■]
  { name: "[9]", window: 1080, tiles: [9], expected: { compact: false, columns: 3, spans: [3] } },
  // The whole board fits one compact row; roomy would wrap the last group onto a row of its own.
  // [■][■][■][■]
  { name: "[1,1,1,1]", window: 1080, tiles: [1, 1, 1, 1], expected: { compact: true, columns: 4, spans: [1, 1, 1, 1] } },
  // Every layout here leaves a hole or an orphan, so the least empty space wins: the three-card
  // group takes the next row whole rather than wrap beside the pair; compact would leave more
  // empty.  [■■][ ] / [■■■]
  { name: "[2,3]", window: 1080, tiles: [2, 3], expected: { compact: false, columns: 3, spans: [2, 3] } },
  // Roomy can only leave a hole after the first pair (order is kept, so the single card cannot fill
  // it); compact fits both pairs on one row and puts the single card last.  [■■][■■] / [■][ ][ ][ ]
  { name: "[2,2,1]", window: 1080, tiles: [2, 2, 1], expected: { compact: true, columns: 4, spans: [2, 2, 1] } },
  // A full first row and the two single cards together below; nothing forces compact.
  // [■■■] / [■][■][ ]
  { name: "[3,1,1]", window: 1080, tiles: [3, 1, 1], expected: { compact: false, columns: 3, spans: [3, 1, 1] } },
  // 3+3 on top and the pair beside the single card below fill every column.  [■■■|■■■] / [■■][■]
  { name: "[6,2,1]", window: 1080, tiles: [6, 2, 1], expected: { compact: false, columns: 3, spans: [3, 2, 1] } },
  // No layout avoids empty space here; two rows with a hole under the single card beat compact,
  // which either leaves the same hole or puts the four cards a row below an otherwise empty one.
  // [■][■■|■■]
  { name: "[1,4]", window: 1080, tiles: [1, 4], expected: { compact: false, columns: 3, spans: [1, 2] } },
  // Nineteen cards overflow the window at either size, so they go compact. 7 splits 4+3 and 5 splits
  // 3+2 rather than 4+1; the single empty column beside the 3+2 and the 3 is the price of keeping the
  // groups in order.  [■■■■|■■■ ] / [■■■|■■ ][ ] / [■■■][ ] / [■■][■][■]
  {
    name: "[7,5,3,2,1,1] overflows",
    window: 1080,
    tiles: [7, 5, 3, 2, 1, 1],
    expected: { compact: true, columns: 4, spans: [4, 3, 3, 2, 1, 1] }
  },
  // Four roomy columns hold four cards on one row.  [■■■■]
  { name: "[4] wide", window: 1400, tiles: [4], expected: { compact: false, columns: 4, spans: [4] } },
  // Five fit one compact row of five, like [4] at 1080 (each card is still about 268px wide);
  // roomy would be 4+1 (orphan) or 3+2 beside an empty column.  [■■■■■]
  { name: "[5] wide", window: 1400, tiles: [5], expected: { compact: true, columns: 5, spans: [5] } },
  // 3+3 beside an empty column beats the unbalanced 4+2 and compact 5+1 (orphan).  [■■■|■■■][ ]
  { name: "[6] wide", window: 1400, tiles: [6], expected: { compact: false, columns: 4, spans: [3] } },
  // Compact gives no extra column here, so the cards stay roomy: 2+2 and the stopped card below.
  // [■■|■■] / [■][ ]
  { name: "[4,1] narrow", window: 700, tiles: [4, 1], expected: { compact: false, columns: 2, spans: [2, 1] } }
];

for (const { name, window, tiles, expected } of cases) {
  test(`lays out ${name} at ${window}px`, () => {
    assert.deepEqual(planBoardLayout({ tileCounts: tiles, width: at(window), availableHeight: HEIGHT }), expected);
  });
}

function lastRowFill(tiles: number, span: number): number {
  return tiles - (Math.ceil(tiles / span) - 1) * span;
}

test("gives every section, in order, a span between one and its card count", () => {
  for (const { window, tiles } of cases) {
    const plan = planBoardLayout({ tileCounts: tiles, width: at(window), availableHeight: HEIGHT });
    assert.equal(plan.spans.length, tiles.length);
    plan.spans.forEach((span, index) => {
      assert.ok(span >= 1 && span <= Math.min(tiles[index], plan.columns), `${tiles}: section ${index} spans ${span}`);
    });
  }
});

test("never leaves a lone card or a short last row in a group when a better split exists", () => {
  // Every count up to twelve has a split whose last row is at least half full at one of the sizes.
  for (let count = 1; count <= 12; count += 1) {
    const plan = planBoardLayout({ tileCounts: [count], width: at(1080), availableHeight: HEIGHT });
    const [span] = plan.spans;
    if (count > span) {
      assert.ok(lastRowFill(count, span) * 2 >= span, `${count} cards: span ${span} leaves ${lastRowFill(count, span)}`);
    }
  }
});

test("plans from card counts alone, so starting or stopping a card changes nothing", () => {
  // The input carries no running state; the same counts give the same plan every time.
  const input = { tileCounts: [4, 1], width: at(1080), availableHeight: HEIGHT };
  assert.deepEqual(planBoardLayout(input), planBoardLayout({ ...input, tileCounts: [...input.tileCounts] }));
});

test("goes compact once a board would overflow its height", () => {
  const plan = planBoardLayout({ tileCounts: [6, 6, 6], width: at(1080), availableHeight: HEIGHT });
  assert.equal(plan.compact, true);
  assert.equal(plan.columns, 4);
});

test("stays roomy for a board that only fits roomy in a taller window", () => {
  // Three 133px cards, two 8px gaps, the 64px section header and padding, and 24px board padding.
  assert.equal(planBoardLayout({ tileCounts: [9], width: at(1080), availableHeight: HEIGHT }).compact, false);
  assert.equal(planBoardLayout({ tileCounts: [9], width: at(1080), availableHeight: 503 }).compact, false);
  assert.equal(planBoardLayout({ tileCounts: [9], width: at(1080), availableHeight: 480 }).compact, true);
});

test("keeps the size on screen when the other one is only slightly better", () => {
  // [3,1,1] reads about as well compact ([■■■][■] / [■]) as roomy, so a compact board stays compact.
  const input = { tileCounts: [3, 1, 1], width: at(1080), availableHeight: HEIGHT };
  assert.equal(planBoardLayout(input).compact, false);
  assert.deepEqual(planBoardLayout({ ...input, previous: { compact: true } }), { compact: true, columns: 4, spans: [3, 1, 1] });
});

test("still switches size when the other one is clearly better", () => {
  // A roomy [4,1] board would show a 3+1 orphan; compact wins by a wide margin.
  const plan = planBoardLayout({ tileCounts: [4, 1], width: at(1080), availableHeight: HEIGHT, previous: { compact: false } });
  assert.deepEqual(plan, { compact: true, columns: 4, spans: [4, 1] });
});

test("keeps its own plan when asked again", () => {
  for (const { window, tiles, expected } of cases) {
    const plan = planBoardLayout({ tileCounts: tiles, width: at(window), availableHeight: HEIGHT, previous: expected });
    assert.deepEqual(plan, expected, `${tiles} at ${window}px`);
  }
});

test("lays out an empty board without failing", () => {
  assert.deepEqual(planBoardLayout({ tileCounts: [], width: at(1080), availableHeight: HEIGHT }), { compact: false, columns: 3, spans: [] });
});
