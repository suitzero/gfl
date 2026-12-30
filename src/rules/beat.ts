/**
 * Day 28: a heartbeat hook for long measurements. A worker running a depth measurement sets `beat`
 * to StreetVM's grain beat; the explorer, the cheap players and the learner call `pulse()` now and
 * then, so the worker's thread, blocked by the measurement, still tells the supervisor it is alive.
 * Elsewhere `beat` is unset and `pulse()` does nothing.
 */
export const heart: { beat?: () => void } = {};
export const pulse = (): void => heart.beat?.();
