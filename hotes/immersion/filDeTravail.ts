/** Un fil de travail de la page, qui répond à chacune de ses demandes, l'image pendant ce temps libre. MyEdO/game#7374 */

/** Les fils que la page ouvre pour un même travail : `auPlus`, et un cœur laissé à l'image. */
export const filsDeFront = (auPlus: number): number => Math.min(auPlus, Math.max(1, navigator.hardwareConcurrency - 1));

interface Demande<D> { rang: number; demande: D }
type Reponse<R> = { rang: number } & ({ rendu: R } | { refus: string });

/** Ce que rend `fil`, tenu par `tenirLeFil`, à une demande ; `panne` se dit d'un fil qui tombe, `signal` le ferme, et `cedes` passe sans copie. */
export function interroger<D, R>(fil: Worker, panne: string, signal?: AbortSignal, cedes: (demande: D) => ArrayBuffer[] = () => []): (demande: D) => Promise<R> {
  const attentes = new Map<number, { rendre: (rendu: R) => void; refuser: (raison: unknown) => void }>();
  let demandes = 0;
  const toutRefuser = (raison: unknown) => {
    for (const { refuser } of attentes.values()) refuser(raison);
    attentes.clear();
  };
  fil.onmessage = ({ data }: MessageEvent<Reponse<R>>) => {
    const attente = attentes.get(data.rang);
    attentes.delete(data.rang);
    if ('rendu' in data) attente?.rendre(data.rendu);
    else attente?.refuser(new Error(data.refus));
  };
  fil.onerror = (e) => {
    e.preventDefault();
    toutRefuser(new Error(e.message || panne));
  };
  signal?.addEventListener('abort', () => { fil.terminate(); toutRefuser(signal.reason); }, { once: true });
  return (demande) => new Promise<R>((rendre, refuser) => {
    signal?.throwIfAborted();
    const rang = demandes++;
    attentes.set(rang, { rendre, refuser });
    fil.postMessage({ rang, demande } satisfies Demande<D>, cedes(demande));
  });
}

/** Un même travail, ses demandes à tour de rôle entre `fils`. */
export function aTourDeRole<D, R>(fils: readonly ((demande: D) => Promise<R>)[]): (demande: D) => Promise<R> {
  let tour = 0;
  return (demande) => fils[tour++ % fils.length](demande);
}

/** Fait de ce fil celui qui rend `traiter` de chaque demande ; `tampons`, ce qui y passe sans copie. */
export function tenirLeFil<D, R>(traiter: (demande: D) => Promise<R>, tampons: (rendu: R) => ArrayBuffer[]): void {
  const fil = globalThis as { addEventListener?: (type: 'message', ecouteur: (message: MessageEvent<Demande<D>>) => void) => void };
  const repondre = (reponse: Reponse<R>, transfer: ArrayBuffer[] = []) => postMessage(reponse, { transfer });
  fil.addEventListener?.('message', ({ data: { rang, demande } }) => {
    traiter(demande).then(
      (rendu) => repondre({ rang, rendu }, tampons(rendu)),
      (raison: unknown) => repondre({ rang, refus: raison instanceof Error ? raison.message : String(raison) }),
    );
  });
}
