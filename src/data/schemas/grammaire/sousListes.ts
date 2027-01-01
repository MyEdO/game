/**
 * SOUS-LISTES NOMMÉES de la grammaire (#1988) — déclarées UNE fois, lues par le schéma (`idDe`, `refs`,
 * `grammaire/ref.ts`) et par le runtime (`dansLaSousListe`, `trappingsInstanciables`, `data/index.ts`).
 *
 * FEUILLE : aucun import — le schéma, le moteur et les scripts l'atteignent sans cycle.
 */

/** Trappings que le moteur INSTANCIE par leur seul id (`itemFromTrappingById`, `engine/items/gabarit.ts`) :
 *  l'espace `trappings.json` privé des entrées marquées `service` (LDB 66 l.12-14). */
export const INSTANCIABLE_PAR_ID = { horsMarqueurs: ['service'] } as const;

/** Les RACINES du catalogue des apparences (`defs/apparence/apparences.ts`) : l'espace `apparences.json` privé
 *  des entrées marquées `forme`, qui sont des variantes. Cible de `forme` et de `trappings.json ›
 *  shape`/`formChoices`. */
export const RACINE_D_APPARENCE = { horsMarqueurs: ['shape'] } as const;

/** Groupes qu'un PORTEUR déclare (`grantGroups`, `groupes`) : l'espace `groups.json` privé des Groupes-Cibles
 *  jokers (`matchesAll`), relatifs (`relatif`) et composites (`inclut`) — ils visent, ils ne se déclarent pas. #3045 */
export const DECLARABLE_PAR_UN_PORTEUR = { horsMarqueurs: ['matchesAll', 'relatif', 'inclut'] } as const;

/** Groupes qu'une Cible d'APPARTENANCE lit sans porteur de Trait psy (`onlyGroups`, `exceptGroups`,
 *  Conditions `has` et `interlocuteur`) : l'espace `groups.json` privé des Groupes relatifs, qui n'ont de sens
 *  que rapportés à ce porteur. #3045 */
export const CIBLE_D_APPARTENANCE = { horsMarqueurs: ['relatif'] } as const;

/** Tables d'effets lues par une valeur ou tirées hors de leur moment (op `rangeeDeTable`) : l'espace `tables.json` privé des
 *  tables de voyage, dont `moment` joue seul les rangées. #6599 */
export const HORS_DU_VOYAGE = { horsMarqueurs: ['moment'] } as const;

/** Séquelles que le moteur pose SANS convalescence (`traumaById`, `engine/evolutionDesTraumas.ts`) : l'espace `traumas.json` privé des
 *  fiches à `kind`, déchirures et fractures, que pose `traumaAvecConvalescence`. LDB 18 l.200, l.220 */
export const SANS_CONVALESCENCE = { horsMarqueurs: ['kind'] } as const;
