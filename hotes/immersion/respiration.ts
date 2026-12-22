/** Le temps (ms) que le montage tient l'écran sans lui rendre la main. */
const BUDGET_MS = 30;

/** Rend la main à l'écran au premier appel, puis dès que `BUDGET_MS` sont passées ; lève si `signal` abandonne. #7374 */
export function respiration(signal?: AbortSignal) {
  let depuis = -Infinity;
  return async () => {
    if (performance.now() - depuis < BUDGET_MS) return;
    await new Promise((suite) => setTimeout(suite));
    signal?.throwIfAborted();
    depuis = performance.now();
  };
}
