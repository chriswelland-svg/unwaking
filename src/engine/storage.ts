/** Browser storage that cannot crash the game. Where the browser blocks it (some private windows and embeds), values last until the page closes. */
const memory = new Map<string, string>();

const local: Storage | null = (() => {
  try {
    const s = window.localStorage;
    s.getItem('unwaking_settings');
    return s;
  } catch { return null; }
})();

export const storage = {
  /** False when nothing outlives the page. */
  lasting: local !== null,
  get(key: string): string | null { return local ? local.getItem(key) : memory.get(key) ?? null; },
  /** Returns false when the browser's storage is full. */
  set(key: string, value: string): boolean {
    if (!local) { memory.set(key, value); return true; }
    try { local.setItem(key, value); return true; } catch { return false; }
  },
  remove(key: string) { if (local) local.removeItem(key); else memory.delete(key); },
  keys(): string[] { return local ? Object.keys(local) : [...memory.keys()]; },
};
