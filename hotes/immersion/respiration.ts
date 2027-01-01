/** Le temps (ms) que le montage tient l'écran sans lui rendre la main. */
const BUDGET_MS = 30;

/** Rend la main à l'écran au premier appel, puis dès que `BUDGET_MS` sont passées ; lève si `signal` abandonne. #7374 */
export function respiration(signal?: AbortSignal) {
  let depuis = -Infinity;
  return async () => {
    signal?.throwIfAborted();
    if (performance.now() - depuis < BUDGET_MS) return;
    await new Promise((suite) => setTimeout(suite));
    signal?.throwIfAborted();
    depuis = performance.now();
  };
}

/** Les préparations en vol pendant que le montage reçoit leurs textures ou leurs ébauches. */
const PREPARATIONS = 12;

/** Une seule boucle engage les travaux et consulte le budget entre deux départs. Elle attend aussi les travaux déjà partis en cas d'échec. */
export async function preparerParTranches<T>(elements: readonly T[], respirer: ReturnType<typeof respiration> | undefined, preparer: (element: T) => Promise<void>) {
  if (!respirer) {
    await Promise.all(elements.map(preparer));
    return;
  }
  let actifs = 0, reprendre: (() => void) | undefined, echec: { raison: unknown } | undefined;
  const attendre = () => new Promise<void>((suite) => { reprendre = suite; });
  async function lancer(element: T) {
    actifs++;
    try { await preparer(element); }
    catch (raison) { echec ??= { raison }; }
    finally {
      actifs--;
      reprendre?.();
      reprendre = undefined;
    }
  }
  try {
    for (const element of elements) {
      if (actifs === PREPARATIONS) await attendre();
      if (echec) break;
      await respirer();
      if (echec) break;
      void lancer(element);
    }
  } catch (raison) { echec ??= { raison }; }
  while (actifs) await attendre();
  if (echec) throw echec.raison;
  await respirer();
}
