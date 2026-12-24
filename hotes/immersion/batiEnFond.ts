/**
 * Le bâti d'une scène calculé hors du fil de l'image, ses morceaux partagés entre plusieurs fils (`filDuBati.ts`) et ses
 * lots transférés sans copie. Sans `Worker` (jsdom), sur-le-champ. MyEdO/game#7374
 */
import { atelierDuMorceau, decorsDuBati, morceauxDuBati, reunirLeBati, type BatiDUnMorceau, type Catalogue, type Scene } from '../../src/noyau/index';

/** Ce que rend un fil : la part faite de son morceau, puis le bâti de ce morceau. */
export type ReponseDeBati = { part: number } | { bati: BatiDUnMorceau };

/** Au-delà, la mémoire des fils coûte plus que leur temps ne rend. */
const FILS_AU_PLUS = 4;

/** Le bâti de `scene` ; `avancer` reçoit la part faite, de 0 à 1. */
export async function batiEnFond(scene: Scene, cat: Catalogue, avancer: (part: number) => void, signal?: AbortSignal): Promise<BatiDUnMorceau> {
  const morceaux = morceauxDuBati(scene, decorsDuBati(scene, cat));
  const poids = morceaux.map(([{ emprises }]) => 1 + (emprises?.length ?? 0)), total = poids.reduce((a, b) => a + b, 0);
  const parts = morceaux.map(() => 0), batis: BatiDUnMorceau[] = [];
  const faire = (i: number, part: number) => {
    parts[i] = part;
    avancer(parts.reduce((s, p, j) => s + p * poids[j], 0) / total);
  };
  // les plus gros d'abord : aucun fil ne finit seul sur le plus long
  const aFaire = morceaux.map((_, i) => i).sort((a, b) => poids[b] - poids[a]);
  if (typeof Worker === 'undefined') {
    for (const i of aFaire) batis[i] = atelierDuMorceau(morceaux[i], (part) => faire(i, part));
    return reunirLeBati(batis);
  }
  const fils = Array.from({ length: Math.min(FILS_AU_PLUS, aFaire.length, Math.max(1, navigator.hardwareConcurrency - 1)) }, () => new Worker(new URL('./filDuBati.ts', import.meta.url), { type: 'module' }));
  const fini = new AbortController();
  try {
    await Promise.all(fils.map((fil) => new Promise<void>((finir, refuser) => {
      let i: number | undefined;
      const suivant = () => {
        i = aFaire.shift();
        if (i === undefined) finir();
        else fil.postMessage(morceaux[i]);
      };
      signal?.addEventListener('abort', () => refuser(signal.reason), { signal: fini.signal });
      fil.onmessage = ({ data }: MessageEvent<ReponseDeBati>) => {
        if ('part' in data) return faire(i!, data.part);
        batis[i!] = data.bati;
        suivant();
      };
      fil.onerror = (e) => {
        e.preventDefault();
        refuser(new Error(e.message || 'Le bâti de la scène n’a pas pu se calculer.'));
      };
      suivant();
    })));
  } finally {
    fini.abort();
    for (const fil of fils) fil.terminate();
  }
  return reunirLeBati(batis);
}
