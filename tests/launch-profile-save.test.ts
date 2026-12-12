import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as typescript from "typescript";

const source = readFileSync(new URL("../src/launch-actions.ts", import.meta.url), "utf8");
const output = typescript.transpileModule(source, {
  compilerOptions: { module: typescript.ModuleKind.ESNext, target: typescript.ScriptTarget.ES2022 }
}).outputText.replace(/^import .*;\n/gm, "");
const { createLaunchActions } = await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(output)}`);

function form() {
  const save = { disabled: false };
  return { save, closest: () => ({ querySelector: () => save }) };
}

function setup(saveProfile: () => Promise<unknown[]>) {
  let currentForm: ReturnType<typeof form> | null = form();
  let reads = 0;
  let closes = 0;
  let refreshes = 0;
  const controller = createLaunchActions({
    api: { saveProfile },
    profileForm: () => currentForm,
    readProfileForm: () => ({ id: String(++reads) }),
    profileFormBaseline: () => undefined,
    setProfiles: () => undefined,
    closeModal: () => { closes += 1; currentForm = null; },
    renderHeaderCounts: () => undefined,
    renderLaunch: () => undefined,
    refreshLaunch: async () => { refreshes += 1; },
    toast: () => undefined
  });
  return {
    controller,
    get form() { return currentForm; },
    set form(value) { currentForm = value; },
    get reads() { return reads; },
    get closes() { return closes; },
    get refreshes() { return refreshes; }
  };
}

test("a pending profile save disables Save and suppresses duplicate submissions", async () => {
  let complete!: (profiles: unknown[]) => void;
  let requests = 0;
  const pending = new Promise<unknown[]>((resolve) => { complete = resolve; });
  const state = setup(() => { requests += 1; return pending; });
  const originalForm = state.form!;
  const first = state.controller.saveProfileFromModal(null);
  assert.equal(originalForm.save.disabled, true);
  await state.controller.saveProfileFromModal(null);
  assert.equal(requests, 1);
  assert.equal(state.reads, 1);
  complete([]);
  await first;
  assert.equal(state.closes, 1);
  assert.equal(originalForm.save.disabled, false);
});

test("a failed save keeps the same form available for retry", async () => {
  let requests = 0;
  const state = setup(async () => {
    if (++requests === 1) throw new Error("Save failed");
    return [];
  });
  const originalForm = state.form!;
  await assert.rejects(state.controller.saveProfileFromModal(null), /Save failed/);
  assert.equal(state.form, originalForm);
  assert.equal(originalForm.save.disabled, false);
  assert.equal(state.refreshes, 1);
  await state.controller.saveProfileFromModal(null);
  assert.equal(requests, 2);
  assert.equal(state.closes, 1);
});

test("a completed save leaves a different modal open", async () => {
  let complete!: (profiles: unknown[]) => void;
  const state = setup(() => new Promise<unknown[]>((resolve) => { complete = resolve; }));
  const saving = state.controller.saveProfileFromModal(null);
  const replacement = form();
  state.form = replacement;
  complete([]);
  await saving;
  assert.equal(state.form, replacement);
  assert.equal(replacement.save.disabled, false);
  assert.equal(state.closes, 0);
});
