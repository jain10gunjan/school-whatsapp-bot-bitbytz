/** In-memory throttle so we don't reconcile/seed the calendar on every WhatsApp tap. */

let lastEnsureAt = 0;
const ENSURE_TTL_MS = 60_000; // 1 minute

export function shouldRunEnsureOpenSlots(force = false): boolean {
  const now = Date.now();
  if (force) {
    lastEnsureAt = now;
    return true;
  }
  if (now - lastEnsureAt < ENSURE_TTL_MS) return false;
  lastEnsureAt = now;
  return true;
}

export function markEnsureOpenSlotsDone() {
  lastEnsureAt = Date.now();
}
