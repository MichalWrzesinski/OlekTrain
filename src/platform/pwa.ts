import { registerSW } from "virtual:pwa-register";

/**
 * Service worker registration for the web/PWA build. The worker precaches the versioned build
 * and never skips waiting on its own: an update becomes active after all old windows close, or
 * when the player chooses to restart from the title screen. Native shells (Tauri) and plain
 * http origins other than localhost do not register it.
 */
export function setupPwa(options: {
  onUpdateReady: (apply: () => void) => void;
  onOfflineReady: () => void;
}): void {
  const { protocol, hostname } = window.location;
  const secure = protocol === "https:" || hostname === "localhost" || hostname === "127.0.0.1";
  if (!("serviceWorker" in navigator) || !secure || "__TAURI_INTERNALS__" in window) return;
  const update = registerSW({
    immediate: true,
    onNeedRefresh() {
      options.onUpdateReady(() => {
        // workbox-window reloads only when the page was already controlled at registration;
        // a page that installed the first worker reloads here once the new one takes over.
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => {
            window.location.reload();
          },
          { once: true },
        );
        void update(true);
      });
    },
    onOfflineReady: options.onOfflineReady,
  });
}
