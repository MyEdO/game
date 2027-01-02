/** Les genres d'étape d'une partie de taverne. */

/** Kind de l'étape-jet d'une manche (bande OU mono) — UNIQUE depuis #1279 S1. */
export const TAVERN_ROUND_KIND = 'taverneRound';

/** Kind de l'étape de CHOIX d'option de Test (Middenball NADJ 65 l.9) — une par héros surfacé. */
export const TAVERN_CHOICE_KIND = 'taverneOption';

/** Kind de l'étape où le porteur d'un double relance ou garde le jet adverse. CRB 021 l.97 */
export const TAVERN_REROLL_KIND = 'taverneRelanceAdverse';

/** NADJ 61 l.9 et NADJ 64 l.7 */
export const TAVERN_DRINK_KIND = 'taverneBoisson';

/** Étape du LANCER d'un tour (table à poser pour un héros tenu par un siège, affichage sinon). */
export const TAVERN_POT_KIND = 'tavernePotTour';
/** Étape d'UN dé du tour, quand un Spécial en ajoute. NADJ 55 l.9 */
export const TAVERN_DIE_KIND = 'tavernePotDe';
/** Étape de ce que le joueur garde de son lancer, ou de sa relance. NADJ 55 l.9 */
export const TAVERN_KEEP_KIND = 'tavernePotGarde';
/** Étape du choix « remettre ou abandonner ». */
export const TAVERN_FOLD_KIND = 'tavernePotCoucher';
/** L'option de `TAVERN_KEEP_KIND` qui dépense la Chance. */
export const RELANCE_DU_POT = 'relance';
/** Étape du choix du NOMBRE CIBLE, en ouverture de manche. */
export const TAVERN_TARGET_KIND = 'tavernePotCible';

/** Kind de l'étape du LANCER d'une volée. */
export const TAVERN_THROW_KIND = 'taverneLancer';
/** Kind de l'étape de CHOIX de la ligne visée (`pick: 'choix'`). */
export const TAVERN_AIM_KIND = 'taverneLancerVisee';
/** Kind de l'étape de CHOIX du gain, quand l'effet du lancer en offre plusieurs. */
export const TAVERN_GAIN_KIND = 'taverneLancerGain';
/** Kind de l'étape de CHOIX du camp mené par le challenger (famille 8). */
export const TAVERN_SIDE_KIND = 'taverneCamp';
/** Kind de l'étape du dé qui désigne le danseur visé. */
export const TAVERN_DANCER_KIND = 'taverneDanseur';
/** Kind de l'étape de CHOIX de la formule de la partie (`auxPoints`). NADJ 59 l.7 */
export const TAVERN_FORMULA_KIND = 'taverneFormule';
/** Kind de l'étape de CHOIX du lancer adverse à écarter (`ecartage`). NADJ 59 l.7 */
export const TAVERN_KNOCK_KIND = 'taverneEcartage';
/** Kind de l'étape de QUANTITÉ des DR dépensés à écarter. NADJ 59 l.7 */
export const TAVERN_KNOCK_DR_KIND = 'taverneEcartageDR';
/** L'option de `TAVERN_KNOCK_KIND` qui garde ses DR. */
export const GARDER_SES_DR = 'garder';
/** Kind de l'étape de la pièce de monnaie qui désigne le premier lanceur. */
export const TAVERN_COIN_KIND = 'tavernePiece';

/** Kind de l'étape de CHOIX « effacer une marque » (NADJ 61 l.7). */
export const TAVERN_ERASE_KIND = 'taverneEffacement';

/** Le siège du vis-à-vis qui n'est pas un héros. */
export const VIS_A_VIS = 'habitue-1';
