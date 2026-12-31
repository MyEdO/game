/** Kit de TEST de la file des Critiques de navire (`critiqueDeNavire.ts`) : ses dés posés, ses étapes jouées. */
import type { Banc } from './banc.testkit';
import { avanceEtapeCascade, type PoseDe } from './cascade.testkit';
import { ouvrirLesCritiques, type FileDeCritiques } from './critiqueDeNavire';

/** Les dés d'une file : le d100 de Localisation, le d10 de la rangée, chaque dé que la rangée demande ; absent, il est lancé. */
export interface DesDuCritiqueDeNavire { localisation?: number; critique?: number; rangee?: number; altitude?: number }

/** La pose de `des` sur les étapes d'une file. MDG 68 l.9-18, MDG 70 l.13 */
export const poseDuCritiqueDeNavire = (des: DesDuCritiqueDeNavire): PoseDe => (e) =>
  ({ localisationDeNavire: des.localisation, critiqueDeNavire: des.critique, deDuCritiqueDeNavire: des.rangee, altitudePerdue: des.altitude } as Record<string, number | undefined>)[String(e.kind)];

/** Joue les étapes de la file que la cascade présente, jusqu'à la première d'un autre genre ou la clôture ; rend leurs genres. */
export function jouerLaFile(get: Banc['getState'], des: DesDuCritiqueDeNavire = {}): string[] {
  const genres: string[] = [];
  for (let p = get().pendingCascade; p; p = get().pendingCascade) {
    const { kind, meta } = p.participants[p.cursor] ?? {};
    if (!meta?.critiquesDeNavire) break;
    genres.push(String(kind));
    avanceEtapeCascade(get, poseDuCritiqueDeNavire(des));
  }
  return genres;
}

/** Ouvre la file `f` et la joue sous `des`. */
export function subirLesCritiques(banc: Pick<Banc, 'getState' | 'setState'>, f: FileDeCritiques, des: DesDuCritiqueDeNavire = {}): void {
  ouvrirLesCritiques(banc.getState, banc.setState, f);
  jouerLaFile(banc.getState, des);
}
