/** True when running as an installed app (standalone window) or in fullscreen. */
export function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    ("standalone" in navigator && (navigator as { standalone?: boolean }).standalone === true)
  );
}

/**
 * Ask for landscape where the platform allows it (installed PWA on Android, fullscreen). Other
 * platforms reject or lack the API; the „Obróć ekran do poziomu” notice covers them.
 */
export async function requestLandscape(): Promise<void> {
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (orientation: "landscape") => Promise<void>;
  };
  if (!isStandalone() || typeof orientation.lock !== "function") return;
  try {
    await orientation.lock("landscape");
  } catch {
    // Not supported in this context; the portrait notice remains the fallback.
  }
}
