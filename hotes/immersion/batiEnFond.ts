/**
 * Le bâti d'une scène calculé hors du fil de l'image, ses morceaux partagés entre plusieurs fils (`filDuBati.ts`) et ses
 * lots transférés sans copie. Sans `Worker` (jsdom), sur-le-champ. MyEdO/game#7374
 */
import {
  atelierDuMorceau,
  ebaucheDuMorceau,
  reunirLeBati,
  type BatiDUnMorceau,
  type LotDeBati,
  type MorceauDeBati,
  type PorteDuBati,
} from '../../src/noyau/index';

/** Ce que fait un fil d'un morceau : son bâti, ou son ébauche au niveau que lui donnent `portes`. */
export interface TravailDuBati { morceau: MorceauDeBati; portes?: readonly PorteDuBati[] }
/** Ce que rend un fil : la part faite d'un bâti, puis ce qu'on lui a demandé. */
export type ReponseDeBati = { part: number } | { bati: BatiDUnMorceau } | { ebauche: LotDeBati[] };

/** Au-delà, la mémoire des fils coûte plus que leur temps ne rend. */
const FILS_AU_PLUS = 4;
/** Un fil garde le tas de ce qu'il a bâti bien après l'avoir rendu : il se ferme après ce nombre de morceaux, ou sans
 *  travail depuis ce délai (ms). */
const MORCEAUX_PAR_FIL = 6, REPOS_MS = 2000;

/** Les fils de fond, `nombre` travaux au plus à la fois. */
export function filsDuBati(signal?: AbortSignal) {
  const enFond = typeof Worker !== 'undefined', nombre = enFond ? Math.min(FILS_AU_PLUS, Math.max(1, navigator.hardwareConcurrency - 1)) : 1;
  /** Les fils ouverts : ce que chacun a bâti, et la fermeture qui l'attend s'il se repose. */
  const fils = new Map<Worker, { faits: number; fermeture?: ReturnType<typeof setTimeout> }>(), fini = new AbortController();
  function prendre() {
    const repose = [...fils].find(([, { fermeture }]) => fermeture !== undefined);
    if (repose) {
      clearTimeout(repose[1].fermeture);
      repose[1].fermeture = undefined;
      return repose[0];
    }
    const neuf = new Worker(new URL('./filDuBati.ts', import.meta.url), { type: 'module' });
    fils.set(neuf, { faits: 0 });
    return neuf;
  }
  const fermerLe = (fil: Worker) => {
    clearTimeout(fils.get(fil)?.fermeture);
    fils.delete(fil);
    fil.terminate();
  };
  const demander = (travail: TravailDuBati, avancer: (part: number) => void) => new Promise<Exclude<ReponseDeBati, { part: number }>>((rendre, refuser) => {
    signal?.throwIfAborted();
    signal?.addEventListener('abort', () => refuser(signal.reason), { signal: fini.signal, once: true });
    const fil = prendre();
    fil.onmessage = ({ data }: MessageEvent<ReponseDeBati>) => {
      if ('part' in data) return avancer(data.part);
      const suivi = fils.get(fil)!;
      if (++suivi.faits < MORCEAUX_PAR_FIL) suivi.fermeture = setTimeout(fermerLe, REPOS_MS, fil);
      else fermerLe(fil);
      rendre(data);
    };
    fil.onerror = (e) => {
      e.preventDefault();
      fermerLe(fil);
      refuser(new Error(e.message || 'Le bâti de la scène n’a pas pu se calculer.'));
    };
    fil.postMessage(travail);
  });
  return {
    nombre,
    async batir(morceau: MorceauDeBati, avancer: (part: number) => void = () => {}): Promise<BatiDUnMorceau> {
      if (!enFond) return atelierDuMorceau(morceau, avancer);
      return (await demander({ morceau }, avancer) as { bati: BatiDUnMorceau }).bati;
    },
    async ebaucher(morceau: MorceauDeBati, portes: readonly PorteDuBati[]): Promise<LotDeBati[]> {
      if (!enFond) return ebaucheDuMorceau(morceau, portes);
      return (await demander({ morceau, portes }, () => {}) as { ebauche: LotDeBati[] }).ebauche;
    },
    fermer() {
      fini.abort();
      for (const fil of [...fils.keys()]) fermerLe(fil);
    },
  };
}

/** Le bâti de tous les `morceaux` ; `avancer` reçoit la part faite, de 0 à 1. */
export async function batiEnFond(morceaux: readonly MorceauDeBati[], avancer: (part: number) => void, signal?: AbortSignal): Promise<BatiDUnMorceau> {
  const poids = morceaux.map(([{ emprises }]) => 1 + (emprises?.length ?? 0)), total = poids.reduce((a, b) => a + b, 0);
  const parts = morceaux.map(() => 0), batis: BatiDUnMorceau[] = [], fils = filsDuBati(signal);
  // les plus gros d'abord : aucun fil ne finit seul sur le plus long
  const aFaire = morceaux.map((_, i) => i).sort((a, b) => poids[b] - poids[a]);
  async function enchainer() {
    for (let i = aFaire.shift(); i !== undefined; i = aFaire.shift()) {
      const rang = i;
      batis[rang] = await fils.batir(morceaux[rang], (part) => {
        parts[rang] = part;
        avancer(parts.reduce((s, p, j) => s + p * poids[j], 0) / total);
      });
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(fils.nombre, aFaire.length) }, enchainer));
  } finally {
    fils.fermer();
  }
  return reunirLeBati(batis);
}
