/** Un fil de travail de la page, qui répond à chacune de ses demandes, l'image pendant ce temps libre. MyEdO/game#7374 */

/** Les fils que la page ouvre pour un même travail : `auPlus`, et un cœur laissé à l'image. */
export const filsDeFront = (auPlus: number): number => Math.min(auPlus, Math.max(1, navigator.hardwareConcurrency - 1));

interface Demande<D> { rang: number; demande: D }
type Reponse<R> = { illisible: true } | ({ rang: number } & ({ rendu: R } | { refus: string }));

/** Ce que rend `fil`, tenu par `tenirLeFil`, à une demande ; `panne` se dit d'un fil qui tombe, `signal` le ferme, et `cedes` passe sans copie. */
export function interroger<D, R>(fil: Worker, panne: string, signal?: AbortSignal, cedes: (demande: D) => ArrayBuffer[] = () => []): (demande: D) => Promise<R> {
  const attentes = new Map<number, { rendre: (rendu: R) => void; refuser: (raison: unknown) => void }>();
  let demandes = 0;
  let erreur: Error | undefined;
  const toutRefuser = (raison: unknown) => {
    for (const { refuser } of attentes.values()) refuser(raison);
    attentes.clear();
  };
  const illisible = () => toutRefuser(new Error(panne));
  fil.onmessage = ({ data }: MessageEvent<Reponse<R>>) => {
    if ('illisible' in data) return illisible();
    const attente = attentes.get(data.rang);
    attentes.delete(data.rang);
    if ('rendu' in data) attente?.rendre(data.rendu);
    else attente?.refuser(new Error(data.refus));
  };
  fil.onerror = (e) => {
    e.preventDefault();
    erreur = new Error(e.message || panne);
    toutRefuser(erreur);
  };
  fil.onmessageerror = illisible;
  signal?.addEventListener('abort', () => { fil.terminate(); toutRefuser(signal.reason); }, { once: true });
  return (demande) => new Promise<R>((rendre, refuser) => {
    signal?.throwIfAborted();
    if (erreur) throw erreur;
    const rang = demandes++;
    attentes.set(rang, { rendre, refuser });
    try {
      fil.postMessage({ rang, demande } satisfies Demande<D>, cedes(demande));
    } catch (raison) {
      attentes.delete(rang);
      refuser(raison);
    }
  });
}

/** Un même travail, ses demandes à tour de rôle entre `fils`. */
export function aTourDeRole<D, R>(fils: readonly ((demande: D) => Promise<R>)[]): (demande: D) => Promise<R> {
  let tour = 0;
  return (demande) => fils[tour++ % fils.length](demande);
}

/** Fait de ce fil celui qui rend `traiter` de chaque demande ; `tampons`, ce qui y passe sans copie. */
export function tenirLeFil<D, R>(traiter: (demande: D) => Promise<R>, tampons: (rendu: R) => ArrayBuffer[]): void {
  const fil = globalThis as { addEventListener?: (type: 'message' | 'messageerror', ecouteur: (message: MessageEvent<Demande<D>>) => void) => void };
  const repondre = (reponse: Reponse<R>, transfer: ArrayBuffer[] = []) => postMessage(reponse, { transfer });
  fil.addEventListener?.('messageerror', () => repondre({ illisible: true }));
  fil.addEventListener?.('message', async ({ data: { rang, demande } }) => {
    try {
      const rendu = await traiter(demande);
      repondre({ rang, rendu }, tampons(rendu));
    } catch (raison) {
      repondre({ rang, refus: raison instanceof Error ? raison.message : String(raison) });
    }
  });
}
