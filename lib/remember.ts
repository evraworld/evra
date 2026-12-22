/**
 * Keeps each answer for `ms`, so many people asking for the same thing cost one read. A failed read isn't kept.
 * shortcut: one memory per server process; put a shared cache in front once there is more than one.
 */
export function remember<T>(ms: number, read: (key: string) => Promise<T>, now: () => number = Date.now, most = 500) {
  const kept = new Map<string, { at: number; answer: Promise<T> }>();
  return (key: string): Promise<T> => {
    const old = kept.get(key);
    if (old && now() - old.at < ms) return old.answer;
    if (kept.size >= most) kept.clear();
    const fresh = { at: now(), answer: read(key) };
    kept.set(key, fresh);
    fresh.answer.catch(() => kept.get(key) === fresh && kept.delete(key));
    return fresh.answer;
  };
}
