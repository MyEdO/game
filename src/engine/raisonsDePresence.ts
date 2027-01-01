/** CE QUI FAIT ENTRER dans une rencontre ouverte et CE QUI EN FAIT SORTIR vivant (`FaitApplique` de genre `presence`). */

/** La raison d'une sortie vivante de la rencontre (`sortirDeLaRencontre`). LDB 17 l.31 ; #215 ; #237 */
export type RaisonDuRetrait =
  /** #215 */
  | 'reddition'
  /** #237 */
  | 'prise'
  /** LDB 17 l.31 */
  | 'destin'
  /** MDG 70 l.23 ; #237 */
  | 'naufrage'
  /** NADJ 21 l.125-127 ; #471 */
  | 'firstBlood'
  /** MDG 79 l.58 ; #215 */
  | 'repousse'
  /** MSRC 43 l.72-74 ; LDB 13 l.19 ; CRB 033 l.19 */
  | 'fuite'
  /** LDB 46 l.96 ; LDB 47 l.29 */
  | 'finDInvocation'
  /** LDB 19 l.87-89 */
  | 'damnation'
  /** MDG 79 l.65 */
  | 'retourABord'
  /** LDB 15 l.94 */
  | 'poursuite'
  /** VDM 45 l.25 ; VDM 57 l.148-154 */
  | 'horsDuMonde'
  /** EER 014 l.109 */
  | 'perche'
  /** MSRC 39 l.57 */
  | 'parDessusBord';

/** La raison d'une entrée dans une rencontre ouverte (`entreeEnPresence`). */
export type RaisonDeLEntree =
  /** LDB 50 l.43 */
  | 'invocation'
  /** Middenheim 38 p.115 */
  | 'reconstitution'
  /** MDG 79 l.62, l.68 */
  | 'abordage'
  /** MSR 21 l.39 */
  | 'renfort'
  /** MDG 79 l.65 */
  | 'assailli'
  /** LDB 15 l.94 */
  | 'rejoint'
  /** VDM 45 l.25 ; VDM 57 l.153 */
  | 'retour';
