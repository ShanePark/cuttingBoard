import assert from "node:assert/strict";
import test from "node:test";
import { appShortcut, shortcutAria, shortcutHint, shortcutModifier, workspaceShortcutAllowed } from "../src/shortcuts.ts";

function key(key: string, overrides = {}) {
  return { key, code: "", metaKey: true, ctrlKey: false, altKey: false, shiftKey: false, defaultPrevented: false, isComposing: false, ...overrides };
}

test("maps desktop commands using the platform modifier", () => {
  const shortcuts = { ",": "settings", "1": "services", "2": "docker", "3": "launch", r: "refresh", f: "find", s: "save" };
  for (const [input, action] of Object.entries(shortcuts)) {
    assert.equal(appShortcut(key(input), "macos"), action);
    assert.equal(appShortcut(key(input, { metaKey: false, ctrlKey: true }), "windows"), action);
    assert.equal(appShortcut(key(input), "windows"), null);
    assert.equal(appShortcut(key(input, { metaKey: false, ctrlKey: true }), "macos"), null);
  }
  assert.equal(appShortcut(key("R"), "macos"), "refresh");
  assert.equal(appShortcut(key("x"), "macos"), null);
});

test("Linux accepts either Alt or Ctrl for every desktop command", () => {
  const shortcuts = { ",": "settings", "1": "services", "2": "docker", "3": "launch", r: "refresh", f: "find", s: "save" };
  for (const [input, action] of Object.entries(shortcuts)) {
    assert.equal(appShortcut(key(input, { metaKey: false, altKey: true }), "linux"), action);
    assert.equal(appShortcut(key(input, { metaKey: false, ctrlKey: true }), "linux"), action);
  }
  for (const platform of ["macos", "windows", "other"] as const) {
    assert.equal(appShortcut(key(",", { metaKey: false, altKey: true }), platform), null);
  }
});

test("Linux leaves composition, shifted commands, mixed modifiers and AltGr alone", () => {
  const alt = { metaKey: false, altKey: true };
  for (const guard of ["defaultPrevented", "isComposing", "shiftKey", "ctrlKey", "metaKey"]) {
    assert.equal(appShortcut(key("f", { ...alt, [guard]: true }), "linux"), null);
  }
  assert.equal(appShortcut(key("f", { ...alt, getModifierState: (modifier: string) => modifier === "AltGraph" }), "linux"), null);
  assert.equal(appShortcut(key("f", { metaKey: false }), "linux"), null);
});

test("Linux recognizes physical keys when Alt or a keyboard layout changes the key value", () => {
  const alt = { metaKey: false, altKey: true };
  for (const [input, code, action] of [
    ["Dead", "Comma", "settings"], ["¡", "Digit1", "services"], ["²", "Digit2", "docker"],
    ["³", "Digit3", "launch"], ["ㄱ", "KeyR", "refresh"], ["ㄹ", "KeyF", "find"], ["ㄴ", "KeyS", "save"]
  ]) {
    assert.equal(appShortcut(key(input, { ...alt, code }), "linux"), action);
  }
});

test("the shared modifier predicate supports shifted match navigation without AltGr", () => {
  assert.equal(shortcutModifier(key("G", { metaKey: false, altKey: true, shiftKey: true }), "linux"), true);
  assert.equal(shortcutModifier(key("G", { metaKey: false, ctrlKey: true, shiftKey: true }), "linux"), true);
  assert.equal(shortcutModifier(key("G", { shiftKey: true }), "macos"), true);
  assert.equal(shortcutModifier(key("G", { metaKey: false, ctrlKey: true, altKey: true }), "linux"), false);
  assert.equal(shortcutModifier(key("G", { metaKey: false, altKey: true, getModifierState: () => true }), "linux"), false);
});

test("leaves handled events, composition and extra modifiers alone", () => {
  for (const guard of ["defaultPrevented", "isComposing", "altKey", "shiftKey", "ctrlKey"]) {
    assert.equal(appShortcut(key(",", { [guard]: true }), "macos"), null);
  }
  assert.equal(appShortcut(key(",", { metaKey: false }), "macos"), null);
  assert.equal(appShortcut(key(",", { metaKey: true, ctrlKey: true }), "windows"), null);
});

test("recognizes the comma key across keyboard layouts", () => {
  assert.equal(appShortcut(key("ㅂ", { code: "Comma" }), "macos"), "settings");
});

test("recognizes commands from physical keys with non-Latin input", () => {
  for (const [input, code, action] of [["ㄱ", "KeyR", "refresh"], ["ㄹ", "KeyF", "find"], ["ㄴ", "KeyS", "save"]]) {
    assert.equal(appShortcut(key(input, { code }), "macos"), action);
    assert.equal(appShortcut(key(input, { code, isComposing: true }), "macos"), null);
  }
});

test("workspace actions do not replace modal or text editing interactions", () => {
  assert.equal(workspaceShortcutAllowed(false, false), true);
  assert.equal(workspaceShortcutAllowed(true, false), false);
  assert.equal(workspaceShortcutAllowed(false, true), false);
  assert.equal(workspaceShortcutAllowed(true, true), false);
});

test("shortcut hints and accessible keys use the same platform modifier", () => {
  assert.equal(shortcutHint(",", "macos"), "⌘,");
  assert.equal(shortcutHint("1", "windows"), "Ctrl+1");
  assert.equal(shortcutAria(",", "macos"), "Meta+,");
  assert.equal(shortcutAria("1", "windows"), "Control+1");
  assert.equal(shortcutHint(",", "linux"), "Alt+, / Ctrl+,");
  assert.equal(shortcutHint("Shift+G", "linux"), "Alt+Shift+G / Ctrl+Shift+G");
  assert.equal(shortcutAria(",", "linux"), "Alt+, Control+,");
  assert.equal(shortcutAria("Shift+G", "linux"), "Alt+Shift+G Control+Shift+G");
});
