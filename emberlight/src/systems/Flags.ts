// Global progress flags — opened chests, thrown switches, beaten bosses, story
// beats. Anything that must stay consistent after leaving/returning to a map (or
// after a save reload in M5) lives here, keyed by a stable string id.
const flags: Record<string, boolean> = {};

export function getFlag(id: string): boolean {
  return flags[id] === true;
}

export function setFlag(id: string, value = true): void {
  flags[id] = value;
}

export function allFlags(): Record<string, boolean> {
  return { ...flags };
}

export function loadFlags(saved: Record<string, boolean>): void {
  for (const k of Object.keys(flags)) delete flags[k];
  Object.assign(flags, saved);
}

export function resetFlags(): void {
  for (const k of Object.keys(flags)) delete flags[k];
}
