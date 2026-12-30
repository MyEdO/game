/** CE QUI FAIT ENTRER dans une rencontre ouverte et CE QUI EN FAIT SORTIR vivant (`FaitApplique` de genre `presence`). */

/** La raison d'une sortie vivante de la rencontre (`sortirDeLaRencontre`). LDB 17 l.31 ; #215 ; #237 */
export type RaisonDuRetrait =
  /** #215 */
  | 'reddition'
  /** #237 */
  | 'prise'
  /** LDB 17 l.31 */
  | 'destin'
  /** MDG 13 l.672 ; #237 */
  | 'naufrage'
  /** NADJ 06 l.175-177 ; #471 */
  | 'firstBlood'
  /** MDG 15 l.137 ; #215 */
  | 'repousse'
  /** MSRC 14 l.163-165 ; LDB 13 l.19 ; CRB 033 l.19 */
  | 'fuite'
  /** LDB 46 l.93 ; LDB 47 l.29 */
  | 'finDInvocation'
  /** LDB 19 l.87-89 */
  | 'damnation'
  /** MDG 15 l.144 */
  | 'retourABord'
  /** LDB 15 l.94 */
  | 'poursuite'
  /** VDM 07 l.260 ; VDM 09 l.384-390 */
  | 'horsDuMonde'
  /** EER 014 l.109 */
  | 'perche';

/** La raison d'une entrée dans une rencontre ouverte (`entreeEnPresence`). */
export type RaisonDeLEntree =
  /** LDB 50 l.43 */
  | 'invocation'
  /** Middenheim 04 p.115 */
  | 'reconstitution'
  /** MDG 15 l.141, l.147 */
  | 'abordage'
  /** MSR 04 l.230 */
  | 'renfort'
  /** MDG 15 l.144 */
  | 'assailli'
  /** LDB 15 l.94 */
  | 'rejoint'
  /** VDM 07 l.260 ; VDM 09 l.389 */
  | 'retour';
