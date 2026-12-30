/**
 * Le MODIFICATEUR D'ÉTAPES d'un profil de voyage (`profils-de-voyage.json`) : `quand` sur le groupe en route, il
 * `ajoute` une quantité au nombre d'Étapes ou `divise` le total (arrondi inférieur, maison), dans l'ordre du profil
 * (`stageCount`). EDOC 08 l.25 ; Lustria 83 l.15
 *
 * Les TABLES DU JOUR d'un profil : la table que chaque jour de trajet tire, sans dé de péril, et combien de fois.
 * SYL 09 l.51-55, l.130 ; SYL 10 l.25 ; SYL 11 l.29
 *
 * Structures du domaine (`structureDuDomaine`) : le modificateur, ses deux effets, le dé de rencontre et la table du jour,
 * que seul le profil de voyage compose.
 */
import { z } from 'zod';
import { nommerChamps } from './meta';
import { conditionAuxKinds } from './mecanique/conditions';
import { ref, refs } from './ref';
import { deDeTirageSchema } from './valeurs/des';
import { effetDurableSchema } from './valeurs/enums';
import { formuleSansActeurSchema } from './valeurs/formules';
import { structureDuDomaine } from './interne/domaine';
import type { Condition } from '../../../engine/flowCore';

const DU_PROFIL = { raison: 'le modificateur d’Étapes, que seul le profil de voyage compose', ticket: 6498 } as const;
const TABLE_DU_PROFIL = { raison: 'la table du jour, que seul le profil de voyage compose', ticket: 7495 } as const;

/** Les kinds que nourrit le contexte d'un modificateur d'Étapes (`ConditionCtx.enRoute`, `stageCount`). */
const KINDS_DU_GROUPE_EN_ROUTE: ReadonlySet<Condition['kind']> = new Set<Condition['kind']>(['mouvementDuGroupe', 'groupeEnSelle', 'all', 'any', 'not']);

export const modificateurDEtapesSchema = structureDuDomaine(nommerChamps(z.strictObject({
  when: conditionAuxKinds(KINDS_DU_GROUPE_EN_ROUTE, (hors) =>
    `modificateur d'Étapes : « ${hors.join(' », « ')} » n'est pas évaluable sur le groupe en route (« enRoute », stageCount) : ` +
    `la Condition serait FAUSSE en silence. Kinds admis : ${[...KINDS_DU_GROUPE_EN_ROUTE].join(', ')}.`),
  effet: z.union([
    structureDuDomaine(nommerChamps(z.strictObject({ ajoute: formuleSansActeurSchema }), { ajoute: { label: 'Étapes ajoutées' } }), DU_PROFIL),
    structureDuDomaine(nommerChamps(z.strictObject({ divise: z.int().positive() }), { divise: { label: 'diviseur' } }), DU_PROFIL),
  ]),
}), { when: { label: 'quand' }, effet: { label: 'effet' } }), DU_PROFIL);

/** Le dé qui décide de la rencontre d'une Étape, qui en tire une au `seuil` et au-delà. LSS 37 l.5 */
export const cadenceDeRencontreSchema = structureDuDomaine(nommerChamps(z.strictObject({
  die: deDeTirageSchema,
  seuil: z.number().int().min(1),
}).refine(({ die, seuil }) => seuil <= die.n * die.sides, { path: ['seuil'], message: 'le seuil dépasse la plus haute face du dé : aucune Étape ne tirerait de rencontre.' }),
{ die: { label: 'dé' }, seuil: { label: 'rencontre à partir de' } }), DU_PROFIL);

const EN_PLEINE_NATURE = { raison: 'le voyage hors des routes, que seul le profil de voyage compose', ticket: 5701 } as const;

/** Le voyage hors des routes : le dé (`cadence`) des rencontres d'un jour et leurs tables, dans l'ordre où le terrain y trouve la
 *  sienne (`lieu`), la sans-lieu valant partout ; les jours de marche d'une Étape et les Activités qu'elle offre, à la place de
 *  celles du profil, en marche (`route`) puis au camp (`camp`), les DR de qui y reprend la sienne (`drAuCamp`), et celle d'avant le départ ; l'effet qui prévient d'une rencontre défavorable et le détour qui l'évite. DSLF 108 l.5 ;
 *  DSLF 113 l.5, l.13-57 ; DSLF 115 l.17 ; DSLF 116 l.5 ; DSLF 118 ; DSLF 119 */
export const enPleineNatureSchema = structureDuDomaine(nommerChamps(z.strictObject({
  joursParEtape: z.number().int().min(1).optional(),
  activites: structureDuDomaine(nommerChamps(z.strictObject({ route: refs('activity', { min: 1 }), camp: refs('activity', { min: 1 }).optional(), depart: ref('activity').optional(), drAuCamp: z.number().int().min(1).optional() }), { route: { label: 'en route' }, camp: { label: 'au camp', hint: 'Celles qu’offre la fin de la marche ; absentes, pas de camp' }, depart: { label: 'avant le départ' }, drAuCamp: { label: 'DR de l’Activité reprise au camp', hint: 'Ce que gagne au camp le Test de l’Activité que le voyageur a déjà tenue en route' } }), EN_PLEINE_NATURE).optional(),
  /** DSLF 117 l.13 */
  maladieDuCru: ref('maladie').optional(),
  cadence: cadenceDeRencontreSchema,
  tables: refs('table', { min: 1 }),
  eclaireur: structureDuDomaine(nommerChamps(z.strictObject({ effet: effetDurableSchema, detour: z.number().int().min(1) }), { effet: { label: 'effet qui prévient les voyageurs' }, detour: { label: 'Étapes de plus' } }), EN_PLEINE_NATURE).optional(),
}).refine((v) => !v.maladieDuCru || !!v.activites?.camp, { path: ['maladieDuCru'], message: 'le cru ne rend malade que là où le camp offre de le cuire.' })
  .refine((v) => !v.activites?.drAuCamp || !!v.activites.camp, { path: ['activites', 'drAuCamp'], message: 'une Activité ne se reprend qu’au camp.' }), { joursParEtape: { label: 'Jours par Étape', hint: 'Les jours de marche d’une Étape, sans plafond d’Étapes ; absent, l’Étape du profil' }, activites: { label: 'Activités', hint: 'Celles qu’offre l’Étape, à la place de celles du profil ; absentes, celles du profil' }, maladieDuCru: { label: 'maladie du cru', hint: 'Celle à laquelle s’expose qui mange cru ce qu’il a cueilli ou chassé' }, cadence: { label: 'dé du jour' }, tables: { label: 'tables' }, eclaireur: { label: 'Éclaireur', hint: 'Ce qui prévient d’une rencontre défavorable, et les Étapes de plus de qui l’évite ; absent, nul ne l’évite' } }), EN_PLEINE_NATURE);

/** Une table que tire un jour de trajet à son lieu (`tables.json › lieu`, en tout lieu sans lui), `tirages` fois, ou
 *  `sansMarcher` fois en selle ou en voiture. SYL 09 l.51-55 */
export const tableDuJourSchema = structureDuDomaine(nommerChamps(z.strictObject({
  table: ref('table'),
  tirages: z.int().positive(),
  sansMarcher: z.int().positive().optional(),
}), { table: { label: 'table' }, tirages: { label: 'tirages' }, sansMarcher: { label: 'tirages en selle ou en voiture' } }), TABLE_DU_PROFIL);
