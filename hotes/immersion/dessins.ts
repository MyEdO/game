/** Les dessins servis d'une ville, lus et dépliés hors du fil de l'image. MyEdO/game#7374 */
import type { DessinDeMorceau } from '../../src/noyau/index';

export interface DemandeDeDessin { rang: number; adresse: string }
export type ReponseDeDessin = { rang: number } & ({ dessin: DessinDeMorceau } | { refus: string });

/** Le lecteur des dessins, jusqu'à la fin de `signal`. */
export function lecteurDeDessins(signal: AbortSignal) {
  const fil = new Worker(new URL('./filDesDessins.ts', import.meta.url), { type: 'module' });
  const attentes = new Map<number, { rendre: (dessin: DessinDeMorceau) => void; refuser: (raison: unknown) => void }>();
  let demandes = 0;
  const toutRefuser = (raison: unknown) => {
    for (const { refuser } of attentes.values()) refuser(raison);
    attentes.clear();
  };
  fil.onmessage = ({ data }: MessageEvent<ReponseDeDessin>) => {
    const attente = attentes.get(data.rang);
    attentes.delete(data.rang);
    if ('dessin' in data) attente?.rendre(data.dessin);
    else attente?.refuser(new Error(data.refus));
  };
  fil.onerror = (e) => {
    e.preventDefault();
    toutRefuser(new Error(e.message || 'Les dessins de la ville n’ont pas pu se lire.'));
  };
  signal.addEventListener('abort', () => { fil.terminate(); toutRefuser(signal.reason); }, { once: true });
  return (adresse: string) => new Promise<DessinDeMorceau>((rendre, refuser) => {
    signal.throwIfAborted();
    const rang = demandes++;
    attentes.set(rang, { rendre, refuser });
    fil.postMessage({ rang, adresse: new URL(adresse, document.baseURI).href } satisfies DemandeDeDessin);
  });
}
