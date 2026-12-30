/**
 * LE TEMPS DES EFFETS D'UN PAS DE COMBAT, à la vitesse 1 : ce que chacun prend, et quand il commence dans la file. L'écran qui les
 * joue (`ecranDeCombat.ts`) dit lesquels de leurs auteurs le studio joue. MyEdO/game#7981
 */
import type { Pas } from '../../src/hote/combat';
import { AVANT_LE_CHOC_MS, CHOC_DE_LA_CHARGE_MS } from './figurants';

/** Ce qu'un pas donne à voir (`effetsDeLAppel`). */
export type Effet = Pas['effets'][number];
export type DuCoup = Extract<Effet, { quoi: 'coup' }>;
export type DuDeplacement = Extract<Effet, { quoi: 'deplacement' }>;
/** Le trajet d'un coup ou d'une zone. */
export type Trajet = NonNullable<DuCoup['trajet']>;
/** Le pion de cet id est-il joué par le studio, finit-il sa course, et ce qu'il prend avant que parte son tir ou son sort. */
export interface Joues { joue(id: string): boolean; sElance(id: string): boolean; avantLeTir(id: string): number }

/** La place d'un effet qui part d'un coup, d'une incantation, d'une zone, dans son créneau. */
export const CRENEAU_MS = 720;
/** L'arrivée d'un coup sans trajet : le contact, au plus fort de la fente. */
export const CONTACT_MS = 300;
/** L'arrêt sur image au contact, selon l'issue du coup : aucun sans touche. */
export const ARRET_MS: Record<DuCoup['issue'], number> = { touche: 60, critique: 180, pare: 0, manque: 0 };
/** Ce que l'éclair du contact a joué quand l'image s'arrête sur lui. */
export const ECLAIR_MS = 50;
/** Le temps entre deux flottants d'un même effet. */
export const ECART_DES_FLOTTANTS_MS = 150;
/** Le glissé d'un pion d'une case à l'autre (`.pion`, `pions.css`), le temps que sa traînée suit son chemin. */
export const GLISSE_DU_PION_MS = 450;

/** Les millisecondes du vol d'un trajet, telles que le noyau les donne. */
export const dureeDuVol = (t: Trajet): number => t.dureeS * 1000;
/** L'instant où touche un coup sans trajet : plus tard quand le studio joue qui le porte, moins s'il est lancé. */
const contactDe = (e: DuCoup, { joue, sElance }: Joues): number => (e.de !== null && !e.trajet && joue(e.de) ? sElance(e.de) ? CHOC_DE_LA_CHARGE_MS : AVANT_LE_CHOC_MS : CONTACT_MS);
/** Du départ d'un coup à son arrivée : son vol, ou sa fente. */
export const volDe = (e: DuCoup, joues: Joues): number => (e.trajet && e.de !== null ? dureeDuVol(e.trajet) : contactDe(e, joues));
/** Un État, une Psychologie qui prend quelqu'un ; ce que met le champ à le montrer avant. */
const prendQuelquUn = (e: Effet): e is Extract<Effet, { quoi: 'geste' }> => e.quoi === 'geste' && (e.entite.kind === 'etat' || e.entite.kind === 'psychologie');
const LE_CHAMP_SE_POSE_MS = 420;
/** Le temps que prend, avant que cela parte, un tir ou un sort dont le studio joue l'auteur, ou le champ qui vient montrer ce qui les prend. */
export const prepareDe = (e: Effet, { avantLeTir }: Joues): number => (prendQuelquUn(e) ? LE_CHAMP_SE_POSE_MS : (e.quoi === 'coup' && e.trajet || e.quoi === 'incantation' || e.quoi === 'zone') && e.de !== null ? avantLeTir(e.de) : 0);

/** Se déplace-t-il de lui-même ? */
export const deLuiMeme = (e: DuDeplacement): boolean => e.allure !== 'repousse';
/** Le studio fait-il courir qui se déplace ? */
export const court = (e: DuDeplacement, { joue }: Joues): boolean => deLuiMeme(e) && joue(e.qui);
export const metresDuChemin = (e: DuDeplacement): number => e.cases.reduce((m, c) => m + c.metres, 0);
/** Le mètre d'un pion qui glisse, d'un pion que joue le studio, et du même quand il charge ; sa plus longue course. */
const MS_PAR_METRE = 90, MS_PAR_METRE_COURU = 120, MS_PAR_METRE_CHARGE = 85, COURSE_MAX_MS = 2200;
/** La marche d'un déplacement que l'écran mène point par point. */
export const dureeDeLaMarche = (e: DuDeplacement, joues: Joues): number => Math.max(GLISSE_DU_PION_MS, court(e, joues) ? Math.min(COURSE_MAX_MS, metresDuChemin(e) * (e.allure === 'charge' ? MS_PAR_METRE_CHARGE : MS_PAR_METRE_COURU)) : metresDuChemin(e) * MS_PAR_METRE);

/** Le créneau d'un effet : celui d'un coup ou d'une zone allongé de son vol, celui d'un coup de son arrêt sur image, celui d'une
 *  incantation ou d'un geste, le battement d'un flottant seul ; la marche d'un déplacement mené point par point ; rien pour un autre, que
 *  le plateau montre en posant le pas, ni pour un son, dont les reprises jouent sous les effets qui le suivent. */
function creneauDe(e: Effet, libre: boolean, joues: Joues): number {
  if (e.quoi === 'deplacement' && (libre || court(e, joues))) return dureeDeLaMarche(e, joues);
  if (e.quoi === 'coup' || e.quoi === 'zone') return prepareDe(e, joues) + CRENEAU_MS + Math.max(0, (e.trajet ? dureeDuVol(e.trajet) : e.quoi === 'coup' ? contactDe(e, joues) : 0) - CONTACT_MS) + (e.quoi === 'coup' ? ARRET_MS[e.issue] : 0);
  if (e.quoi === 'incantation' || e.quoi === 'geste') return prepareDe(e, joues) + CRENEAU_MS;
  return e.quoi === 'flottant' ? ECART_DES_FLOTTANTS_MS : 0;
}

/** Ce qui les prend tous, une peur, une fureur, les prend ensemble : le geste `e` suit-il celui d'un autre, de la même entité ? */
export const ensemble = (e: Effet, avant: Effet | undefined): boolean => e.quoi === 'geste' && avant?.quoi === 'geste' && e.de !== avant.de && e.entite.kind === avant.entite.kind && e.entite.id === avant.entite.id;

/** Ce qui sépare ceux qu'un même mal prend. */
const DE_L_UN_A_L_AUTRE_MS = 240;
/** Quand commence chacun des `effets`, l'un après l'autre, et ce qu'ils durent : ceux d'un même mal ensemble, l'un à peine après l'autre (`ensemble`) ; le geste de qui vient de se déplacer, sa Charge ou sa
 *  Course, se dit à son départ et le suit, sans créneau à lui. */
export function fileDesEffets(effets: readonly Effet[], libre: boolean, joues: Joues): { debuts: number[]; duree: number } {
  const debuts: number[] = [], departs = new Map<string, number>();
  let t = 0;
  effets.forEach((e, i) => {
    const depart = e.quoi === 'geste' ? departs.get(e.de) ?? (ensemble(e, effets[i - 1]) ? debuts[i - 1] + DE_L_UN_A_L_AUTRE_MS : undefined) : undefined;
    debuts.push(depart ?? t);
    if (e.quoi === 'deplacement' && deLuiMeme(e) && !departs.has(e.qui)) departs.set(e.qui, t);
    if (depart === undefined) t += creneauDe(e, libre, joues);
    else if (ensemble(e, effets[i - 1])) t += DE_L_UN_A_L_AUTRE_MS;
  });
  return { debuts, duree: t };
}

/** Quand arrive sur chacun le dernier des `effets` qui le vise : un coup, une incantation, ou l'État et la Psychologie qui le prennent. */
export function impactsDe(effets: readonly Effet[], libre: boolean, joues: Joues): Map<string, number> {
  const { debuts } = fileDesEffets(effets, libre, joues), impacts = new Map<string, number>();
  effets.forEach((e, i) => {
    if (e.quoi === 'coup' || e.quoi === 'incantation') impacts.set(e.vers, Math.max(impacts.get(e.vers) ?? 0, debuts[i] + prepareDe(e, joues) + (e.quoi === 'coup' ? volDe(e, joues) : CRENEAU_MS / 2)));
    else if (prendQuelquUn(e)) impacts.set(e.de, Math.max(impacts.get(e.de) ?? 0, debuts[i] + prepareDe(e, joues)));
  });
  return impacts;
}
