import type { WindowPlatform } from "./window-controls";

export type AppShortcut = "settings" | "services" | "docker" | "launch" | "refresh" | "find" | "save";

type ShortcutModifiers = Pick<KeyboardEvent, "metaKey" | "ctrlKey" | "altKey"> & Partial<Pick<KeyboardEvent, "getModifierState">>;
type ShortcutKey = ShortcutModifiers & Pick<KeyboardEvent, "key" | "code" | "shiftKey" | "defaultPrevented" | "isComposing">;

export function shortcutModifier(event: ShortcutModifiers, platform: WindowPlatform): boolean {
  if (event.getModifierState?.("AltGraph")) return false;
  if (platform === "macos") return event.metaKey && !event.ctrlKey && !event.altKey;
  if (event.metaKey) return false;
  if (platform === "linux") return event.ctrlKey !== event.altKey;
  return event.ctrlKey && !event.altKey;
}

export function appShortcut(event: ShortcutKey, platform: WindowPlatform): AppShortcut | null {
  if (event.defaultPrevented || event.isComposing || event.shiftKey || !shortcutModifier(event, platform)) return null;
  if (event.key === "," || event.code === "Comma") return "settings";
  const key = event.key.toLowerCase();
  const shortcuts: Record<string, AppShortcut> = {
    "1": "services", "2": "docker", "3": "launch", r: "refresh", f: "find", s: "save"
  };
  const physicalKeys: Record<string, AppShortcut> = {
    Digit1: "services", Digit2: "docker", Digit3: "launch", KeyR: "refresh", KeyF: "find", KeyS: "save"
  };
  return shortcuts[key] ?? physicalKeys[event.code] ?? null;
}

export function workspaceShortcutAllowed(modalOpen: boolean, editing: boolean): boolean {
  return !modalOpen && !editing;
}

export function shortcutHint(key: string, platform: WindowPlatform): string {
  if (platform === "macos") return `⌘${key}`;
  if (platform === "linux") return `Alt+${key} / Ctrl+${key}`;
  return `Ctrl+${key}`;
}

export function shortcutAria(key: string, platform: WindowPlatform): string {
  if (platform === "macos") return `Meta+${key}`;
  if (platform === "linux") return `Alt+${key} Control+${key}`;
  return `Control+${key}`;
}
