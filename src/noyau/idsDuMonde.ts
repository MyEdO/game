/** Les ids du monde d'une partie (#2907) : la fabrique (`FabriqueDId`, `src/engine/fabriqueDId.ts`) qui lit et avance le
 *  compteur `prochainId` de l'état (`forgerUnId`), l'avance au-delà des ids qu'une valeur venue d'ailleurs porte
 *  (`marquerLesIdsPortes`, #5219), en réserve une plage à une partie dérivée (`reserverDesIds`), et le compte des combats ouverts (`marquerUnCombatOuvert`, #3009), l'identité
 *  du `battle` courant. Les compteurs voyagent dans la save et dans l'instantané coop. Seul l'hôte
 *  les écrit. L'id d'un héros de roster vient de l'entropie de la plateforme, que l'hôte passe à `engagerLeHeros`
 *  (`hote/roster.ts`). */
import { GENRES_D_ID, idDuGenre, parOrdreDeForge, type FabriqueDId, type GenreDId } from '../engine/fabriqueDId';
import { prefixeDId } from '../lib/idDeHerosDuRoster';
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

/** Le premier rang d'id d'une partie que le monde n'attend pas pour forger ses ids (`auCompteurDuMonde`) : au-delà de tous ceux d'un
 *  monde. MyEdO/game#7989 */
export const RANG_HORS_DU_MONDE = 1e12;
const IDS_HORS_DU_MONDE = new RegExp(`\\b(${GENRES_D_ID.join('|')})-(1\\d{12})\\b`, 'g');

/** `valeur`, chaque texte qu'elle porte, clés comprises, passé par `enId`. PUR. */
function reprendreLesIds<T>(valeur: T, enId: (texte: string) => string): T {
  const reprise = (v: unknown): unknown => {
    if (typeof v === 'string') return enId(v);
    if (typeof v !== 'object' || v === null) return v;
    return Array.isArray(v) ? v.map(reprise) : Object.fromEntries(Object.entries(v).map(([cle, x]) => [enId(cle), reprise(x)]));
  };
  return reprise(valeur) as T;
}

/** `valeur`, clés comprises, les ids qu'une partie a forgés hors du monde (`RANG_HORS_DU_MONDE`) repris à la suite du compteur
 *  `prochainId`, dans leur ordre. PUR. MyEdO/game#7989 */
export const auCompteurDuMonde = <T>(valeur: T, prochainId: number): T => reprendreLesIds(valeur, (texte) =>
  texte.replace(IDS_HORS_DU_MONDE, (_id, genre: string, rang: string) => `${genre}-${Number(rang) - RANG_HORS_DU_MONDE + prochainId}`));

const OBJETS = new RegExp(`\\b${prefixeDId('it')}(?!1\\d{12}\\b)\\d+\\b`, 'g');

/** Le texte JSON `json`, ses objets du monde désignés par leur rang dans `objets`, leurs ids dans leur ordre de forge (`parOrdreDeForge`) : deux états qui ne diffèrent que
 *  par le compteur dont ils ont forgé les leurs donnent le même. PUR. MyEdO/game#7989 */
export function sansLeCompteurDesObjets(json: string): { json: string; objets: readonly string[] } {
  const objets = [...new Set(json.match(OBJETS))].sort(parOrdreDeForge);
  const rangs = new Map(objets.map((id, i) => [id, `it#${i}`]));
  return { json: json.replace(OBJETS, (id) => rangs.get(id)!), objets };
}

/** `valeur`, clés comprises, chaque objet de `de` repris sous l'id de même rang de `vers`. PUR. MyEdO/game#7989 */
export function auxObjets<T>(valeur: T, de: readonly string[], vers: readonly string[]): T {
  const repris = new Map(de.map((id, i) => [id, vers[i]!]));
  return reprendreLesIds(valeur, (texte) => texte.replace(OBJETS, (id) => repris.get(id) ?? id));
}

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
