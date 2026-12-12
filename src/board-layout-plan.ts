/** A board's card size, column count and the number of columns each section spans, in order. */
export type BoardPlan = {
  compact: boolean;
  columns: number;
  spans: number[];
};

export type BoardPlanInput = {
  /** Cards per section, in board order. Nothing else about the cards (such as whether they run) counts. */
  tileCounts: readonly number[];
  /** Width left for the cards inside the board's side padding, in px. */
  width: number;
  /** Height of the board's scroll viewport, in px. */
  availableHeight: number;
  /** The plan currently on screen, kept unless the alternative is clearly better. */
  previous?: Pick<BoardPlan, "compact"> | null;
};

type Density = {
  tileWidth: number;
  /** Board gap between sections, in px; mirrors `.board` in header-board.css. */
  gap: number;
  paddingBlock: number;
  /** A section's header and padding around its cards. */
  sectionChrome: number;
  tileHeight: number;
  tileGap: number;
};

// Pixel metrics follow the board CSS at each density; heights were measured on Docker cards and
// only decide whether a board overflows, so other card kinds being a little taller or shorter is fine.
const ROOMY: Density = { tileWidth: 300, gap: 12, paddingBlock: 24, sectionChrome: 64, tileHeight: 133, tileGap: 8 };
const COMPACT: Density = { tileWidth: 248, gap: 8, paddingBlock: 24, sectionChrome: 54, tileHeight: 109, tileGap: 6 };

// The layout reads best with the fewest rows of cards, counting rows within groups and on the
// board, as long as no group ends in a lone or short last row and no empty space opens inside the
// board. Costs are in rows of cards:
const ROW_COST = 1;
// Each row a group wraps onto, on top of the board rows it shares, so a group stays wide rather
// than stacking its cards in a narrow column beside its neighbours.
const GROUP_ROW_COST = 0.5;
// Empty space beside a shorter section or at the end of a row that is not the last, per column
// and row of cards: worse than an extra row, so a hole is only left when every layout has one.
const HOLE_COST = 1.2;
// Columns left empty after the last section only break a tie.
const TRAILING_COLUMN_COST = 0.05;
// A lone card on a group's last row, per empty column beside it: 4+1 is worse than a hole and an
// extra row, while 2+2+1 in a two-column board still beats stacking every card in one column.
const ORPHAN_COST = 1;
// A last row short of full, scaled by how much is missing: 3+2 costs 0.2, 4+2 costs 0.3.
const SHORT_ROW_COST = 0.6;
// Roomy cards win a tie.
const COMPACT_COST = 0.3;
// Running past the viewport, per roomy row of overflow: a board that overflows goes compact.
const OVERFLOW_COST = 3;
const OVERFLOW_ROW_PX = ROOMY.tileHeight + ROOMY.tileGap;
// The size on screen stays until the other one is better by this much, so a resize or a card coming
// or going near a tie never flips the whole board.
const SWITCH_MARGIN = 0.5;
const EPSILON = 1e-9;

/** How many columns of cards fit the width at one card size. */
export function boardColumns(width: number, compact: boolean): number {
  const { tileWidth, gap } = compact ? COMPACT : ROOMY;
  return Math.max(1, Math.floor((width + gap) / (tileWidth + gap)));
}

/**
 * Picks the card size, the column count and each section's span (which is also its number of card
 * columns). Sections flow in order, a section that does not fit the rest of a row starting the next
 * one, so the spans alone decide where everything lands.
 */
export function planBoardLayout(input: BoardPlanInput): BoardPlan {
  const tileCounts = input.tileCounts.map((count) => Math.max(1, Math.floor(count) || 1));
  const roomy = evaluate(tileCounts, false, boardColumns(input.width, false), input.availableHeight);
  const candidates = [roomy];
  const compactColumns = boardColumns(input.width, true);
  if (compactColumns > roomy.plan.columns || roomy.overflows) {
    candidates.push(evaluate(tileCounts, true, compactColumns, input.availableHeight));
  }
  let best = candidates.reduce((winner, candidate) => candidate.cost < winner.cost - EPSILON ? candidate : winner);
  const kept = candidates.find((candidate) => candidate.plan.compact === input.previous?.compact);
  if (kept && kept !== best && kept.cost <= best.cost + SWITCH_MARGIN) best = kept;
  return best.plan;
}

type Evaluation = { plan: BoardPlan; cost: number; overflows: boolean };

function evaluate(tileCounts: readonly number[], compact: boolean, columns: number, availableHeight: number): Evaluation {
  const density = compact ? COMPACT : ROOMY;
  const { spans, cost, rowHeights } = bestSpans(tileCounts, columns);
  const overflow = Math.max(0, boardHeight(rowHeights, density) - availableHeight);
  return {
    plan: { compact, columns, spans },
    cost: cost + (compact ? COMPACT_COST : 0) + (OVERFLOW_COST * overflow) / OVERFLOW_ROW_PX,
    overflows: overflow > 0
  };
}

/** The cost of a group's own shape: n cards in k columns. */
function shapeCost(tiles: number, span: number): number {
  const rows = Math.ceil(tiles / span);
  const lastRow = tiles - (rows - 1) * span;
  const wrapping = (rows - 1) * GROUP_ROW_COST;
  if (lastRow === span) return wrapping;
  return wrapping + SHORT_ROW_COST * (span - lastRow) / span + (lastRow === 1 ? ORPHAN_COST * (span - 1) : 0);
}

/** The open board row: its filled columns, its height in card rows and the card area its sections cover. */
type OpenRow = { filled: number; height: number; covered: number };

/** Places a section as sparse grid flow does: beside the open row when it fits, else on a new row. */
function place(row: OpenRow, span: number, rows: number, columns: number): { row: OpenRow; closed: OpenRow | null } {
  if (row.filled > 0 && row.filled + span <= columns) {
    return { row: { filled: row.filled + span, height: Math.max(row.height, rows), covered: row.covered + span * rows }, closed: null };
  }
  return { row: { filled: span, height: rows, covered: span * rows }, closed: row.filled > 0 ? row : null };
}

/** Chooses spans by dynamic programming over the sections in order, keyed by the open board row. */
function bestSpans(tileCounts: readonly number[], columns: number): { spans: number[]; cost: number; rowHeights: number[] } {
  type Step = { cost: number; span: number };
  const memo = new Map<string, Step>();
  const rowCost = (row: OpenRow | null, last: boolean): number => {
    if (!row || row.filled === 0) return 0;
    const inside = row.height * row.filled - row.covered;
    const trailing = columns - row.filled;
    return row.height * ROW_COST + inside * HOLE_COST
      + (last ? trailing * TRAILING_COLUMN_COST : trailing * row.height * HOLE_COST);
  };
  const solve = (index: number, row: OpenRow): Step => {
    const tiles = tileCounts[index];
    if (tiles === undefined) return { cost: rowCost(row, true), span: 0 };
    const key = `${index},${row.filled},${row.height},${row.covered}`;
    const cached = memo.get(key);
    if (cached) return cached;
    let best: Step = { cost: Number.POSITIVE_INFINITY, span: 1 };
    // Widest spans first, so a tie keeps a group on fewer rows.
    for (let span = Math.min(tiles, columns); span >= 1; span -= 1) {
      const next = place(row, span, Math.ceil(tiles / span), columns);
      const cost = shapeCost(tiles, span) + rowCost(next.closed, false) + solve(index + 1, next.row).cost;
      if (cost < best.cost - EPSILON) best = { cost, span };
    }
    memo.set(key, best);
    return best;
  };

  const empty: OpenRow = { filled: 0, height: 0, covered: 0 };
  const cost = solve(0, empty).cost;
  const spans: number[] = [];
  const rowHeights: number[] = [];
  let row = empty;
  for (const [index, tiles] of tileCounts.entries()) {
    const { span } = solve(index, row);
    const next = place(row, span, Math.ceil(tiles / span), columns);
    if (next.closed) rowHeights.push(next.closed.height);
    spans.push(span);
    row = next.row;
  }
  if (row.filled > 0) rowHeights.push(row.height);
  return { spans, cost, rowHeights };
}

/** The board's height in px, from the height of each board row in card rows. */
function boardHeight(rowHeights: readonly number[], density: Density): number {
  const sections = rowHeights.reduce(
    (total, rows) => total + density.sectionChrome + rows * density.tileHeight + (rows - 1) * density.tileGap,
    0
  );
  return density.paddingBlock + sections + Math.max(0, rowHeights.length - 1) * density.gap;
}
