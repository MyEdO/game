/**
 * Le bâti d'une scène calculé hors du fil de l'image, ses morceaux partagés entre plusieurs fils (`filDuBati.ts`) et ses
 * lots transférés sans copie. Sans `Worker` (jsdom), sur-le-champ. MyEdO/game#7374
 */
import { filsDeFront } from '../kit/filDeTravail';
import { atelierDuMorceau, reunirLeBati, type BatiDUnMorceau, type MorceauDeBati } from '../../src/noyau/index';

/** Ce que rend un fil : la part faite d'un morceau, puis son bâti. */
export type ReponseDeBati = { part: number } | { bati: BatiDUnMorceau };

/** Au-delà, la mémoire des fils coûte plus que leur temps ne rend. */
const FILS_AU_PLUS = 4;
/** Un fil garde le tas de ce qu'il a bâti bien après l'avoir rendu : il se ferme après ce nombre de morceaux. */
const MORCEAUX_PAR_FIL = 6;

const batir = (fil: Worker, morceau: MorceauDeBati, avancer: (part: number) => void, signal: AbortSignal) => new Promise<BatiDUnMorceau>((rendre, refuser) => {
  signal.throwIfAborted();
  signal.addEventListener('abort', () => refuser(signal.reason), { once: true });
  fil.onmessage = ({ data }: MessageEvent<ReponseDeBati>) => {
    if ('part' in data) avancer(data.part);
    else rendre(data.bati);
  };
  fil.onerror = (e) => {
    e.preventDefault();
    refuser(new Error(e.message || 'Le bâti de la scène n’a pas pu se calculer.'));
  };
  fil.postMessage(morceau);
});

/** Le bâti de tous les `morceaux` ; `avancer` reçoit la part faite, de 0 à 1. */
export async function batiEnFond(morceaux: readonly MorceauDeBati[], avancer: (part: number) => void, signal?: AbortSignal): Promise<BatiDUnMorceau> {
  const poids = morceaux.map(([{ emprises }]) => 1 + (emprises?.length ?? 0)), total = poids.reduce((a, b) => a + b, 0);
  const parts = morceaux.map(() => 0), batis: BatiDUnMorceau[] = [], fini = new AbortController();
  const arret = signal ? AbortSignal.any([signal, fini.signal]) : fini.signal;
  // les plus gros d'abord : aucun fil ne finit seul sur le plus long
  const aFaire = morceaux.map((_, i) => i).sort((a, b) => poids[b] - poids[a]);
  async function enchainer() {
    let fil: Worker | undefined, faits = 0;
    try {
      for (let i = aFaire.shift(); i !== undefined; i = aFaire.shift()) {
        const rang = i, dire = (part: number) => {
          parts[rang] = part;
          avancer(parts.reduce((s, p, j) => s + p * poids[j], 0) / total);
        };
        if (typeof Worker === 'undefined') {
          batis[rang] = atelierDuMorceau(morceaux[rang], dire);
          continue;
        }
        if (faits++ % MORCEAUX_PAR_FIL === 0) {
          fil?.terminate();
          fil = new Worker(new URL('./filDuBati.ts', import.meta.url), { type: 'module' });
        }
        batis[rang] = await batir(fil!, morceaux[rang], dire, arret);
      }
    } finally {
      fil?.terminate();
    }
  }
  const nombre = typeof Worker === 'undefined' ? 1 : Math.min(filsDeFront(FILS_AU_PLUS), aFaire.length);
  try {
    await Promise.all(Array.from({ length: nombre }, enchainer));
  } finally {
    fini.abort();
  }
  return reunirLeBati(batis);
}
