/**
 * Le MODIFICATEUR D'ÉTAPES d'un profil de voyage (`profils-de-voyage.json`) : `quand` sur le groupe en route, il
 * `ajoute` une quantité au nombre d'Étapes ou `divise` le total (arrondi inférieur, maison), dans l'ordre du profil
 * (`stageCount`). EDOC 050 l.7 ; Lustria 83 l.15
 *
 * Les TABLES DU JOUR d'un profil : la table que chaque jour de trajet tire, sans dé de péril, et combien de fois.
 * SYL 09 l.51-55, l.130 ; SYL 10 l.25 ; SYL 11 l.29
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { conditionAuxKinds } from './mecanique/conditions';
import { ref, refs } from './ref';
import { deDeTirageSchema } from './valeurs/des';
import { formuleSansActeurSchema } from './valeurs/formules';
import type { Condition } from '../../../engine/flowCore';

/** Les kinds que nourrit le contexte d'un modificateur d'Étapes (`ConditionCtx.enRoute`, `stageCount`). */
const KINDS_DU_GROUPE_EN_ROUTE: ReadonlySet<Condition['kind']> = new Set<Condition['kind']>(['mouvementDuGroupe', 'groupeEnSelle', 'all', 'any', 'not']);

export const modificateurDEtapesSchema = nommerChamps(z.strictObject({
  when: conditionAuxKinds(KINDS_DU_GROUPE_EN_ROUTE, (hors) =>
    `modificateur d'Étapes : « ${hors.join(' », « ')} » n'est pas évaluable sur le groupe en route (« enRoute », stageCount) : ` +
    `la Condition serait FAUSSE en silence. Kinds admis : ${[...KINDS_DU_GROUPE_EN_ROUTE].join(', ')}.`),
  effet: z.union([
    nommerChamps(z.strictObject({ ajoute: formuleSansActeurSchema }), { ajoute: { label: 'Étapes ajoutées' } }),
    nommerChamps(z.strictObject({ divise: z.int().positive() }), { divise: { label: 'diviseur' } }),
  ]),
}), { when: { label: 'quand' }, effet: { label: 'effet' } });

/** Le dé qui décide de la rencontre d'une Étape, qui en tire une au `seuil` et au-delà. LSS 37 l.5 */
export const cadenceDeRencontreSchema = nommerChamps(z.strictObject({
  die: deDeTirageSchema,
  seuil: z.number().int().min(1),
}).refine(({ die, seuil }) => seuil <= die.n * die.sides, { path: ['seuil'], message: 'le seuil dépasse la plus haute face du dé : aucune Étape ne tirerait de rencontre.' }),
{ die: { label: 'dé' }, seuil: { label: 'rencontre à partir de' } });

/** Les rencontres d'un jour hors des routes : leur dé (`cadence`) et leurs tables, dans l'ordre où le terrain y trouve la
 *  sienne (`lieu`), la sans-lieu valant partout. DSLF 113 l.5, l.13-57 */
export const rencontresEnPleineNatureSchema = nommerChamps(z.strictObject({
  cadence: cadenceDeRencontreSchema,
  tables: refs('table', { min: 1, sousListe: 'rencontre' }),
}), { cadence: { label: 'dé du jour' }, tables: { label: 'tables' } });

/** Une table que tire un jour de trajet à son lieu (`tables.json › lieu`, en tout lieu sans lui), `tirages` fois, ou
 *  `sansMarcher` fois en selle ou en voiture. SYL 09 l.51-55 */
export const tableDuJourSchema = nommerChamps(z.strictObject({
  table: ref('table', undefined, 'rencontre'),
  tirages: z.int().positive(),
  sansMarcher: z.int().positive().optional(),
}), { table: { label: 'table' }, tirages: { label: 'tirages' }, sansMarcher: { label: 'tirages en selle ou en voiture' } });
