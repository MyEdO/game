/** Les ids du monde d'une partie (#2907) : la fabrique (`FabriqueDId`, `src/engine/fabriqueDId.ts`) qui lit et avance le
 *  compteur `prochainId` de l'état (`forgerUnId`), l'avance au-delà des ids qu'une valeur venue d'ailleurs porte
 *  (`marquerLesIdsPortes`, #5219), en réserve une plage à une partie dérivée (`reserverDesIds`), et le compte des combats ouverts (`marquerUnCombatOuvert`, #3009), l'identité
 *  du `battle` courant. Les compteurs voyagent dans la save et dans l'instantané coop. Seul l'hôte
 *  les écrit. L'id d'un héros de roster vient de l'entropie de la plateforme, que l'hôte passe à `engagerLeHeros`
 *  (`hote/roster.ts`). */
import { GENRES_D_ID, idDuGenre, type FabriqueDId, type GenreDId } from '../engine/fabriqueDId';
import type { EtatDeJeu } from './etat';
import type { Get, PatchDeFlux, SetDesClesReservees } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';

function fabriqueDuCompteur(prochainId: number) {
  return {
    forgerUnId: (genre: GenreDId) => idDuGenre(genre, prochainId++),
    lireLeCompteur: () => prochainId,
  };
}

/** Un id du monde (`idDuGenre`) : son genre, puis son rang. */
const ID_DU_MONDE = new RegExp(`^(${GENRES_D_ID.join('|')})-(\\d+)$`);

/** Les ids que le monde laisse à une partie qui joue hors de lui (`reserverDesIds`). MyEdO/game#5325 */
export const PLAGE_D_IDS = 1_000_000;

/** Le plus grand rang d'id du monde (`idDuGenre`) que `valeur` porte, 0 sans aucun. */
export function plusGrandRangPorte(valeur: unknown): number {
  if (typeof valeur === 'string') {
    const m = ID_DU_MONDE.exec(valeur);
    return m ? Number(m[2]) : 0;
  }
  if (typeof valeur !== 'object' || valeur === null) return 0;
  let max = 0;
  for (const v of Object.values(valeur)) max = Math.max(max, plusGrandRangPorte(v));
  return max;
}

export function patchAvecIdsNeufs(
  etat: Pick<EtatDeJeu, 'prochainId'>,
  preparer: (idNeuf: FabriqueDId) => PatchDeFlux<EtatDeJeu>,
): Partial<EtatDeJeu> {
  const fabrique = fabriqueDuCompteur(etat.prochainId);
  const patch = preparer(fabrique.forgerUnId);
  const prochainId = fabrique.lireLeCompteur();
  return prochainId === etat.prochainId ? patch : { ...patch, prochainId };
}

export function creerFabriqueDIds(get: Get, set: SetDesClesReservees) {
  return {
    forgerUnId: (genre) => {
      const fabrique = fabriqueDuCompteur(get().prochainId);
      const id = fabrique.forgerUnId(genre);
      set({ prochainId: fabrique.lireLeCompteur() });
      return id;
    },
    marquerLesIdsPortes: (valeur) => {
      const rang = plusGrandRangPorte(valeur);
      if (rang >= get().prochainId) set({ prochainId: rang + 1 });
    },
    reserverDesIds: () => {
      const { prochainId } = get();
      set({ prochainId: prochainId + PLAGE_D_IDS });
      return prochainId;
    },
    /** L'UNIQUE écrivain de `combatsOuverts`, hors la garde de `lancerLaScene`. */
    marquerUnCombatOuvert: () => {
      set((s) => ({ combatsOuverts: s.combatsOuverts + 1 }));
    },
  } satisfies FabriqueDuNoyau;
}
