import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as typescript from "typescript";

const source = readFileSync(new URL("../src/keyboard-navigation.ts", import.meta.url), "utf8")
  .replace('import { required } from "./ui-support";', "const required = (value: string | undefined): string => { if (value === undefined) throw new Error('Missing value'); return value; };");
const output = typescript.transpileModule(source, {
  compilerOptions: { module: typescript.ModuleKind.ESNext, target: typescript.ScriptTarget.ES2022 }
}).outputText;
const { createKeyboardNavigation } = await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(output)}`);

class FakeElement {
  readonly dataset: Record<string, string> = {};
  readonly classList = { contains: () => false };
  focused = false;
  clicked = 0;
  parent: FakeElement | null = null;
  actions: FakeElement[] = [];
  readonly selector: string;

  constructor(selector: string) { this.selector = selector; }

  closest(selector: string): FakeElement | null {
    return selector === this.selector ? this : this.parent?.closest(selector) ?? null;
  }

  querySelectorAll(): FakeElement[] { return this.actions; }
  focus(): void { this.focused = true; }
  click(): void { this.clicked += 1; }
}

function setup() {
  const tabs = Array.from({ length: 3 }, () => new FakeElement(".tabs button[data-tab]"));
  const rows: FakeElement[] = [];
  const globals = globalThis as unknown as Record<string, unknown>;
  globals.HTMLElement = FakeElement;
  globals.document = {
    querySelectorAll: (selector: string) => selector === ".task-card" ? rows : tabs
  };
  const selectedTasks: unknown[][] = [];
  const selectedContainers: unknown[][] = [];
  const { handleKeyboard } = createKeyboardNavigation({
    handleResizeKey: () => false,
    selectTask: (...args: unknown[]) => selectedTasks.push(args),
    selectContainer: (...args: unknown[]) => selectedContainers.push(args)
  });
  function key(target: FakeElement, key: string, flags: Record<string, boolean> = {}) {
    const event = {
      target, key, defaultPrevented: false, isComposing: false,
      altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
      preventDefault() { this.defaultPrevented = true; }, ...flags
    };
    handleKeyboard(event);
    return event;
  }
  return { tabs, rows, key, selectedTasks, selectedContainers };
}

test("workspace arrow navigation wraps and activates the focused tab", () => {
  const { tabs, key } = setup();
  assert.equal(key(tabs[0], "ArrowLeft").defaultPrevented, true);
  assert.equal(tabs[2].focused, true);
  assert.equal(tabs[2].clicked, 1);
  key(tabs[2], "ArrowRight");
  assert.equal(tabs[0].focused, true);
  assert.equal(tabs[0].clicked, 1);
});

test("Home and End activate the first and last workspace tabs", () => {
  const { tabs, key } = setup();
  key(tabs[1], "Home");
  key(tabs[1], "End");
  assert.equal(tabs[0].clicked, 1);
  assert.equal(tabs[2].clicked, 1);
});

test("navigation leaves modified, composing, handled, and input events alone", () => {
  const { tabs, key } = setup();
  for (const flag of ["altKey", "ctrlKey", "metaKey", "shiftKey", "isComposing", "defaultPrevented"]) {
    key(tabs[0], "ArrowRight", { [flag]: true });
  }
  const input = new FakeElement("input");
  input.parent = tabs[0];
  assert.equal(key(input, "Home").defaultPrevented, false);
  assert.equal(tabs.reduce((total, tab) => total + tab.clicked, 0), 0);
});

test("task, container, and card action keyboard navigation remains available", () => {
  const { rows, key, selectedTasks, selectedContainers } = setup();
  const row = new FakeElement(".task-card");
  row.dataset.profileId = "profile";
  row.dataset.taskName = "task";
  const otherRow = new FakeElement(".task-card");
  rows.push(row, otherRow);
  key(row, "Enter");
  key(row, "ArrowDown");
  assert.deepEqual(selectedTasks, [["profile", "task", true]]);
  assert.equal(otherRow.focused, true);
  const container = new FakeElement(".container-tile[data-action='select-container']");
  container.dataset.containerId = "container";
  key(container, " ");
  assert.deepEqual(selectedContainers, [["container", true]]);
  const card = new FakeElement(".service-tile");
  const actions = [new FakeElement("[data-tile-action]"), new FakeElement("[data-tile-action]")];
  for (const action of actions) action.parent = card;
  card.actions = actions;
  key(actions[0], "ArrowRight");
  assert.equal(actions[1].focused, true);
  assert.equal(actions[1].clicked, 0);
});
