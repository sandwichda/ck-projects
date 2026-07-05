// Dev-mode detection for the headless test hooks. A `#hash` enables dev mode and
// latches it in localStorage so it survives a full page reload (e.g. the title →
// Continue → game flow that drops the hash). Production has neither and stays clean.
export function isDev(): boolean {
  try {
    if (location.hash) {
      localStorage.setItem('ember_dev', '1');
      return true;
    }
    return localStorage.getItem('ember_dev') === '1';
  } catch {
    return Boolean(location.hash);
  }
}
