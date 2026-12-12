import { uiIcon } from "./icons";
import { shortcutAria, shortcutHint } from "./shortcuts";
import { renderWindowControls, type WindowPlatform } from "./window-controls";

export function renderAppShell(platform: WindowPlatform): string {
  // Without a native title bar the empty toolbar moves the window; Tauri's drag script skips
  // buttons and other interactive descendants of a "deep" region.
  const dragRegion = platform === "linux" || platform === "macos" ? ' data-tauri-drag-region="deep"' : "";
  return `
  <div class="app-shell">
    <header class="toolbar"${dragRegion}>
      <nav class="tabs" aria-label="Workspace">
        <button class="tab is-active" type="button" data-tab="services" aria-current="page" aria-label="Services" aria-keyshortcuts="${shortcutAria("1", platform)}" title="Services (${shortcutHint("1", platform)})">${uiIcon("power", 18)}<span class="tab-label">Services</span><span class="tab-count" id="services-count">0</span></button>
        <button class="tab" type="button" data-tab="docker" aria-label="Docker" aria-keyshortcuts="${shortcutAria("2", platform)}" title="Docker (${shortcutHint("2", platform)})">${uiIcon("docker", 18)}<span class="tab-label">Docker</span><span class="tab-count" id="docker-count">0</span></button>
        <button class="tab" type="button" data-tab="launch" aria-label="Launch" aria-keyshortcuts="${shortcutAria("3", platform)}" title="Launch (${shortcutHint("3", platform)})">${uiIcon("play", 18)}<span class="tab-label">Launch</span><span class="tab-count" id="launch-count">0</span></button>
      </nav>
      <div class="toolbar-actions" aria-label="Application actions">
        <button id="update-button" class="update-button" type="button" data-action="update" aria-label="Update Cutting Board" title="Update available — build and restart" hidden>${uiIcon("refresh", 18)}</button>
        <div id="system-metrics" class="system-metrics" role="group" aria-label="System resource usage" title="System resource usage — updates every 2 seconds">
          <span class="system-metric" data-system-metric="cpu">CPU <span class="system-metric-value" data-system-metric-value="cpu">—</span></span>
          <span class="system-metrics-separator" aria-hidden="true">·</span>
          <span class="system-metric" data-system-metric="memory">MEM <span class="system-metric-value" data-system-metric-value="memory">—</span></span>
        </div>
        <button class="gear-button" type="button" data-action="settings" aria-label="Settings" aria-keyshortcuts="${shortcutAria(",", platform)}" title="Settings (${shortcutHint(",", platform)})">${uiIcon("settings", 18)}</button>
        ${renderWindowControls(platform)}
      </div>
    </header>
    <main id="workspace" class="workspace" aria-live="polite"></main>
    <footer id="status-footer" class="footer" hidden><span id="app-status"></span></footer>
  </div>
  <div id="modal-root"></div>
  <div id="toast-root" aria-live="assertive"></div>
`;
}
