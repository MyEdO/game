/** Le temps des effets d'un pas de combat : leurs phases, et le créneau que chacun prend. MyEdO/game#7801 */
import type { Pas } from '../../src/hote/combat';

/** Ce qu'un pas donne à voir (`effetsDeLAppel`). */
export type Effet = Pas['effets'][number];
export type DuCoup = Extract<Effet, { quoi: 'coup' }>;
/** La case d'un effet. */
export type CaseDEffet = NonNullable<Extract<Effet, { quoi: 'flottant' }>['case']>;
/** Le trajet d'un coup ou d'une zone. */
type Trajet = NonNullable<DuCoup['trajet']>;
/** Le visuel d'une phase, tel que le noyau le nomme (`rendus.json`) : le kit en peint chacun (`VISUELS`), comme chaque
 *  projectile d'un trajet (`PROJECTILES`) et chaque traînée d'un déplacement (`TRAINEES`). */
export type VisuelDuRendu = NonNullable<NonNullable<DuCoup['arrivee']>['visuel']>;
export type DuDeplacement = Extract<Effet, { quoi: 'deplacement' }>;

/** La place d'un effet qui part d'un coup, d'une incantation, d'une zone, dans son créneau. */
export const CRENEAU_MS = 720;
/** L'arrivée d'un coup sans trajet : le contact, au plus fort de la fente. */
export const CONTACT_MS = 300;
/** L'élan d'une fente, à rebours du coup, avant sa détente vers le contact. */
export const ELAN_MS = 130;
/** Le retour d'une fente en garde, après le contact. */
export const RETOUR_MS = 260;
/** L'arrêt sur image au contact d'une touche. */
const ARRET_D_UNE_TOUCHE_MS = 60;
/** L'arrêt sur image au contact d'un Critique. */
const ARRET_D_UN_CRITIQUE_MS = 180;
/** L'arrêt sur image au contact, selon l'issue du coup : aucun sans touche. */
export const ARRET_MS: Record<DuCoup['issue'], number> = { touche: ARRET_D_UNE_TOUCHE_MS, critique: ARRET_D_UN_CRITIQUE_MS, pare: 0, manque: 0 };
/** Le déplacement de la cible au contact, à l'opposé de l'attaquant : repoussée par une touche, dérobée sinon. */
export const REACTION_PX: Record<DuCoup['issue'], number> = { touche: 6, critique: 12, pare: 9, manque: 9 };
/** La hauteur d'un mètre sur le plateau, celle de la cloche d'un vol. */
export const PIXELS_PAR_METRE = 30;
/** Le temps entre deux flottants d'un même effet. */
export const ECART_DES_FLOTTANTS_MS = 150;
/** Le glissé d'un pion d'une case à l'autre (`.pion`, `pions.css`), le temps que sa traînée suit son chemin. */
export const GLISSE_DU_PION_MS = 450;

/** Les millisecondes des effets d'un pas, à la vitesse 1 : un créneau par coup, incantation ou zone, le vol des plus
 *  longs compris, et le battement des flottants seuls. */
export const dureeDesEffets = (effets: readonly Effet[], libre = false): number => effets.reduce((t, e) => t + creneauDe(e, libre), 0);

/** Les millisecondes du vol d'un trajet, telles que le noyau les donne. */
export const dureeDuVol = (t: Trajet) => t.dureeS * 1000;

/** Le créneau d'un effet, à la vitesse 1 : celui d'un coup ou d'une zone allongé de son vol, celui d'un coup de son arrêt
 *  sur image, celui d'une incantation ou d'un geste, le battement d'un flottant seul ; la marche d'un déplacement sur un
 *  plan sans cases (`suivreLeChemin`), rien pour un autre, que le plateau montre en posant le pas, sa traînée avec lui, ni pour un son, dont les reprises jouent sous les effets qui
 *  le suivent. */
export function creneauDe(e: Effet, libre: boolean): number {
  if (e.quoi === 'deplacement' && libre) return dureeDeLaMarche(e);
  if (e.quoi === 'coup' || e.quoi === 'zone') return CRENEAU_MS + Math.max(0, (e.trajet ? dureeDuVol(e.trajet) : 0) - CONTACT_MS) + (e.quoi === 'coup' ? ARRET_MS[e.issue] : 0);
  if (e.quoi === 'incantation' || e.quoi === 'geste') return CRENEAU_MS;
  return e.quoi === 'flottant' ? ECART_DES_FLOTTANTS_MS : 0;
}

/** La marche d'un déplacement sur un plan sans cases, à la vitesse 1, au pas de `MS_PAR_METRE`. */
const MS_PAR_METRE = 90;
export const metresDuChemin = (e: DuDeplacement) => e.cases.reduce((m, c) => m + c.metres, 0);
export const dureeDeLaMarche = (e: DuDeplacement) => Math.max(GLISSE_DU_PION_MS, metresDuChemin(e) * MS_PAR_METRE);
