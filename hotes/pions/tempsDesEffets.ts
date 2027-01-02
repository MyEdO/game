/**
 * LE TEMPS DES EFFETS D'UN PAS DE COMBAT, à la vitesse 1 : ce que chacun prend, et quand il commence dans la file. L'écran qui les
 * joue (`ecranDeCombat.ts`) dit lesquels de leurs auteurs le studio joue. MyEdO/game#7981
 */
import type { Pas } from '../../src/hote/combat';
import { actionDeLEntite } from '../../src/hote/desAuJournal';
import { vitesseDuCombat } from '../../src/hote/preferences';
import { CHANGE_MS, RUGIT_MS } from '../kit/animation/assauts';
import { VISUELS } from '../kit/effets';
import { AVANT_LE_CHOC_MS, CHOC_DE_LA_CHARGE_MS, ELAN_DE_CHARGE_MS, TOUCHE_LE_SOL_MS } from './figurants';
import { changeDArmes, pionsDuPlateau } from './mesuresDesPions';
import { type Dessin, passageDuCri } from '../kit/encre';

/** Ce qu'un pas donne à voir (`effetsDeLAppel`). */
type EffetDuPas = Pas['effets'][number];
type Incantation = Extract<EffetDuPas, { quoi: 'incantation' }> & { rangZone?: number };
export type Effet = Exclude<EffetDuPas, { quoi: 'incantation' }> | Incantation;
export type DuCoup = Extract<Effet, { quoi: 'coup' }>;
/** La case d'un effet. */
export type CaseDEffet = NonNullable<Extract<Effet, { quoi: 'flottant' }>['case']>;
export type DuGeste = Extract<Effet, { quoi: 'geste' }>;
export type DuDeplacement = Extract<Effet, { quoi: 'deplacement' }>;
/** Le visuel d'une phase, tel que le noyau le nomme (`rendus.json`) : le kit en peint chacun (`VISUELS`). */
export type VisuelDuRendu = NonNullable<NonNullable<DuCoup['arrivee']>['visuel']>;
/** Le trajet d'un coup ou d'une zone. */
export type Trajet = NonNullable<DuCoup['trajet']>;
/** Le pion de cet id est-il joué par le studio, à terre, finit-il sa course, ce qu'il prend avant que parte son tir ou son sort, et ce qui le sépare d'un autre pion ou d'une
 *  case, en parts de ce qui sépare celle-ci du milieu des `pris`. */
export interface Joues { joue(id: string): boolean; empreinte(id: string): number; rampe(id: string): boolean; sElance(id: string, vers: string): boolean; avantLeTir(id: string): number; loin(id: string, de: string | DuDeplacement['cases'][number], pris: readonly string[]): number }

/** La place d'un effet qui part d'un coup, d'une incantation, d'une zone, dans son créneau. */
export const CRENEAU_MS = 720, ROULADE_MS = 1080;
/** L'arrivée d'un coup sans trajet : le contact, au plus fort de la fente. */
export const CONTACT_MS = 300;
/** L'arrêt sur image au contact, selon l'issue du coup : aucun sans touche. */
export const ARRET_MS: Record<DuCoup['issue'], number> = { touche: 45, critique: 95, pare: 0, manque: 0 };
/** Ce que l'éclair du contact a joué quand l'image s'arrête sur lui. */
export const ECLAIR_MS = 16;
/** Le temps entre deux flottants d'un même effet. */
export const ECART_DES_FLOTTANTS_MS = 150;
/** Le glissé d'un pion d'une case à l'autre (`.pion`, `pions.css`), le temps que sa traînée suit son chemin. */
export const GLISSE_DU_PION_MS = 450;

/** Ce que chaque visuel met à frapper, une fois paru. */
const FRAPPES = new Map<VisuelDuRendu, number>();
export function avantDeFrapper(nom: VisuelDuRendu | null | undefined): number {
  if (!nom) return 0;
  const peint: Dessin | null = FRAPPES.has(nom) ? null : VISUELS[nom](0, 0, { couleur: '#000', echelle: 1, graine: 1, sens: 1 });
  if (peint) FRAPPES.set(nom, peint.frappeMs ?? 0);
  return FRAPPES.get(nom)!;
}
/** Ce que vole au moins un trait avant que paraisse ce qu'il déchaîne : on le voit partir. */
const VOL_VU_MS = 160;
/** Les millisecondes du vol d'un trajet, telles que le noyau les donne, assez pour qu'il arrive avant ce qui frappe au bout, le `visuel`. */
export const dureeDuVol = (t: Trajet, visuel?: VisuelDuRendu | null): number => { const avant = avantDeFrapper(visuel); return Math.max(t.dureeS * 1000, avant && avant + VOL_VU_MS); };
/** L'instant où touche un coup sans trajet : plus tard quand le studio joue qui le porte, moins s'il est lancé. */
const contactDe = (e: DuCoup, { joue, sElance }: Joues): number => (e.de !== null && !e.trajet && joue(e.de) ? sElance(e.de, e.vers) ? CHOC_DE_LA_CHARGE_MS : AVANT_LE_CHOC_MS : CONTACT_MS);
/** Du départ d'un coup à son arrivée : son vol, ou sa fente. */
export const volDe = (e: DuCoup, joues: Joues): number => (e.trajet && e.de !== null ? dureeDuVol(e.trajet, e.arrivee?.visuel) : contactDe(e, joues));
/** Un État, une Psychologie qui prend quelqu'un ; ce que met le champ à le montrer avant. */
const prendQuelquUn = (e: Effet): e is DuGeste => e.quoi === 'geste' && (e.entite.kind === 'etat' || e.entite.kind === 'psychologie');
export const LE_CHAMP_SE_POSE_MS = 420;
/** Ce qu'on laisse lire d'un coup avant que le champ s'en aille. */
const SE_LIT_MS = 840;
/** Ceux qu'une zone vient de frapper reprennent leur garde pendant que le tour passe. */
const SE_REPRENNENT_MS = 60;
/** Le vol d'un trait vers qui se tient ailleurs : on le voit quitter son lanceur, puis la vue le suit. */
export const VOL_AU_LOIN_MS = LE_CHAMP_SE_POSE_MS + 200;
/** Quand on lit qu'il est hors de combat, celui qu'un coup achève à terre. */
export const DEJA_A_TERRE_MS = 300;
/** L'action de qui rugit sur ses adversaires. */
export const rugitSurEux = (e: Effet): e is DuGeste => e.quoi === 'geste' && e.entite.kind === 'action' && e.rendu?.visuel === 'fureur';
/** L'action de qui soigne, de qui vise, de qui se roule au sol et de qui rompt le combat. */
export const soigne = (e: Effet): boolean => e.quoi === 'geste' && actionDeLEntite(e.entite)?.mode === 'soins';
export const vise = (e: Effet): boolean => e.quoi === 'geste' && actionDeLEntite(e.entite)?.run === 'prendreLaVisee';
export const roule = (e: Effet): boolean => e.quoi === 'geste' && actionDeLEntite(e.entite)?.mime === 'roulade';
export const rompt = (e: Effet): boolean => e.quoi === 'geste' && actionDeLEntite(e.entite)?.run === 'rompreLEngagement';
/** Le geste, le coup ou l’incantation que suit le flottant de rang `i`, sur qui il porte, et son rang parmi ceux qui s'y disent déjà ; `null` pour un flottant seul. */
export function resultatDe(effets: readonly Effet[], i: number): { cause: DuGeste | DuCoup | Incantation; rang: number; n: number } | null {
  const e = effets[i];
  if (e.quoi !== 'flottant' || e.sur === null) return null;
  let j = i - 1, n = 0;
  for (; j >= 0 && (effets[j].quoi === 'flottant' || effets[j].quoi === 'son'); j--) { const a = effets[j]; if (a.quoi === 'flottant' && a.sur === e.sur) n++; }
  const cause = effets[j];
  if (cause?.quoi === 'incantation' && cause.reussie && cause.vers === e.sur && (e.flottant.genre === 'blessures' || e.flottant.genre === 'etat')) return { cause, rang: j, n };
  return (cause?.quoi === 'geste' && (cause.de === e.sur || (soigne(cause) && cause.vers === e.sur) || (rugitSurEux(cause) && e.flottant.genre === 'defense'))) || (cause?.quoi === 'coup' && cause.vers === e.sur && e.flottant.genre === 'etat') ? { cause, rang: j, n } : null;
}
/** Le rang de la peur que gagnent ceux que prend le cri de l'effet de rang `i` ; -1 sans elle. */
export const peurDuCri = (effets: readonly Effet[], i: number): number => { const e = effets[i]; return rugitSurEux(e) ? effets.findIndex((a, j) => j > i && a.quoi === 'geste' && a.cause === e.de) : -1; };
/** Comment répond au cri d'un autre celui que la peur n'a pas pris : il le brave, ou il en sursaute. */
export interface ReponseAuCri { qui: string; brave: boolean }
/** La réponse au cri de l'effet de rang `i` ; `null` sans cri, ou quand la peur en est la réponse. */
export function reponseAuCri(effets: readonly Effet[], i: number): ReponseAuCri | null {
  const e = effets[i];
  if (!rugitSurEux(e) || peurDuCri(effets, i) >= 0) return null;
  const resiste = effets.find((a, j) => a.quoi === 'flottant' && a.flottant.genre === 'defense' && resultatDe(effets, j)?.rang === i), qui = resiste?.quoi === 'flottant' ? resiste.sur : e.vers;
  return qui === null ? null : { qui, brave: !!resiste };
}
/** Ce que met à partir le cri de qui fait peur, le temps qu'il prenne son souffle ; il passe ensuite sur chacun de ceux qu'il effraie (`passageDuCri`). */
export const LE_CRI_PART_MS = RUGIT_MS[0];
/** Ce que met qui approche à prendre son souffle et à crier jusqu'à ceux dont il brise le courage. */
export const LE_CRI_ARRIVE_MS = LE_CRI_PART_MS + 160;
/** Le temps que prend, avant que cela parte, un tir ou un sort dont le studio joue l'auteur, ou le champ qui vient montrer ce qui les prend. */
export const prepareDe = (e: Effet, { avantLeTir }: Joues): number => (prendQuelquUn(e) ? LE_CHAMP_SE_POSE_MS + (e.cause ? LE_CRI_PART_MS : 0) : rugitSurEux(e) ? LE_CHAMP_SE_POSE_MS : (e.quoi === 'coup' && e.trajet || e.quoi === 'incantation' || e.quoi === 'zone') && e.de !== null ? avantLeTir(e.de) : 0);

export const arriveeDuSort = (e: Incantation, joues: Joues): number => e.rangZone === undefined ? prepareDe(e, joues) + CRENEAU_MS / 2 : 0;

/** Se déplace-t-il de lui-même ? */
export const deLuiMeme = (e: DuDeplacement): boolean => e.allure !== 'repousse';
/** Le studio fait-il courir qui se déplace ? */
export const court = (e: DuDeplacement, { joue }: Joues): boolean => deLuiMeme(e) && joue(e.qui);
export const metresDuChemin = (e: DuDeplacement): number => e.cases.reduce((m, c) => m + c.metres, 0);
/** Au-delà de ce temps, une course presse le pas : chaque mètre de plus en prend moitié moins. */
const PRESSE_LE_PAS_MS = 800;
/** Le mètre d'un pion qui glisse, d'un pion que joue le studio, du même quand il charge, puis quand il se traîne ; sa plus longue course. */
const MS_PAR_METRE = 90, MS_PAR_METRE_COURU = 120, MS_PAR_METRE_CHARGE = 85, MS_PAR_METRE_A_TERRE = 330, COURSE_MAX_MS = 2200;
/** Le temps que prend, avant de partir, qui charge. */
export const elanDe = (e: DuDeplacement, joues: Joues): number => (e.allure === 'charge' && court(e, joues) ? ELAN_DE_CHARGE_MS : 0);
/** Où s'arrête `qui` au bout du déplacement que montre le pas `i`, et de ceux des pas qui le suivent. */
export function finDuChemin(pas: readonly Pick<Pas, 'effets'>[], i: number, qui: string): DuDeplacement['cases'][number] | null {
  const siens = (p?: Pick<Pas, 'effets'>) => p?.effets.filter((e): e is DuDeplacement => e.quoi === 'deplacement' && e.qui === qui) ?? [];
  let fin: DuDeplacement | null = null;
  for (let j = i; siens(pas[j]).length; j++) fin = siens(pas[j])[siens(pas[j]).length - 1];
  return fin && fin.cases[fin.cases.length - 1];
}
/** Celui que `qui` va frapper au bout de la marche qu'il fait dans son tour, au pas `i` ou peu après, quand on le sait déjà. */
export function viseDeLaMarche(pas: readonly Pick<Pas, 'effets' | 'actif'>[], i: number, qui: string): string | null {
  const siens = pas.slice(i, i + 5).filter((p) => p.actif === qui).flatMap((p) => p.effets), va = siens.findIndex((e) => e.quoi === 'deplacement' && e.qui === qui);
  const coup = va < 0 ? undefined : siens.slice(va).find((e): e is DuCoup => e.quoi === 'coup' && e.de === qui);
  return coup ? coup.vers : null;
}
const enPressant = (ms: number): number => Math.min(ms, (ms + PRESSE_LE_PAS_MS) / 2);
/** La marche d'un déplacement que l'écran mène point par point. */
export function dureeDeLaMarche(e: DuDeplacement, joues: Joues): number {
  const metres = metresDuChemin(e);
  if (!court(e, joues)) return Math.max(GLISSE_DU_PION_MS, metres * MS_PAR_METRE);
  const rampe = joues.rampe(e.qui);
  const ms = e.allure === 'charge' ? metres * MS_PAR_METRE_CHARGE : rampe ? metres * MS_PAR_METRE_A_TERRE : enPressant(metres * MS_PAR_METRE_COURU);
  const poids = !rampe && joues.empreinte(e.qui) > 1 ? 1.6 : 1;
  return poids * Math.max(GLISSE_DU_PION_MS, Math.min(COURSE_MAX_MS, ms));
}

/** De combien la vue reste à qui vient de tomber, le temps qu'on lise qu'il est hors de combat. */
const TOMBE_DIT_MS = 1100;
/** Un coup d'arme se lit d'autant plus vite qu'il ne fait rien : le tour passe plus tôt. */
const PLUS_TOT_MS: Record<DuCoup['issue'], number> = { touche: 80, critique: 0, pare: 120, manque: 80 };
/** Un trait touche au loin : rien n'en revient, le tour passe dès qu'on a vu ce qu'il fait. */
const TRAIT_PLUS_TOT_MS = 200;
/** Le créneau d'un effet : celui d'un coup ou d'une zone allongé de son vol, celui d'un coup de son arrêt sur image, celui d'une
 *  incantation ou d'un geste, le battement d'un flottant seul ; la marche d'un déplacement mené point par point ; rien pour un autre, que
 *  le plateau montre en posant le pas, ni pour un son, dont les reprises jouent sous les effets qui le suivent. */
export function creneauDe(e: Effet, libre: boolean, joues: Joues): number {
  if (e.quoi === 'deplacement' && (libre || court(e, joues))) return elanDe(e, joues) + dureeDeLaMarche(e, joues);
  if (e.quoi === 'coup' || e.quoi === 'zone') return prepareDe(e, joues) + CRENEAU_MS + Math.max(0, (e.trajet ? dureeDuVol(e.trajet, e.quoi === 'zone' ? e.nappe?.visuel : e.arrivee?.visuel) : e.quoi === 'coup' ? contactDe(e, joues) : 0) - CONTACT_MS) + (e.quoi === 'coup' ? ARRET_MS[e.issue] - (e.trajet ? TRAIT_PLUS_TOT_MS : PLUS_TOT_MS[e.issue]) + (e.flottants.some(({ genre }) => genre === 'horsDeCombat') ? TOMBE_DIT_MS : 0) : 0);
  /** L'arme sortie, il s'en sert. */
  if (changeDArmes(e) && joues.joue(e.de)) return CHANGE_MS + 120;
  if (e.quoi === 'incantation' || e.quoi === 'geste') return prepareDe(e, joues) + (roule(e) ? ROULADE_MS : CRENEAU_MS);
  return e.quoi === 'flottant' ? ECART_DES_FLOTTANTS_MS : 0;
}

/** Ce qui les prend tous, une peur, une fureur, les prend ensemble : le geste `e` suit-il celui d'un autre, de la même entité ? */
export const ensemble = (e: Effet, avant: Effet | undefined): boolean => e.quoi === 'geste' && avant?.quoi === 'geste' && e.de !== avant.de && e.entite.kind === avant.entite.kind && e.entite.id === avant.entite.id && e.cause === avant.cause;
/** Tous ceux que prend `ensemble` ce que montre l'effet de rang `i`, ou la zone qu'il est ; personne quand un autre d'entre eux l'a déjà montré. */
export function prisEnsemble(effets: readonly Effet[], i: number): string[] {
  const z = effets[i].quoi === 'zone' ? i : zoneDuCoup(effets, i);
  if (z >= 0) {
    const siens = effets.flatMap((c, j) => (c.quoi === 'coup' && zoneDuCoup(effets, j) === z && ailleurs(effets, j, z) === (z !== i) ? [{ j, vers: c.vers }] : []));
    return z === i || siens[0]?.j === i ? siens.map(({ vers }) => vers) : [];
  }
  const pris: string[] = [];
  if (!ensemble(effets[i], effets[i - 1])) for (let j = i; j === i || (j < effets.length && ensemble(effets[j], effets[j - 1])); j++) { const e = effets[j]; if (e.quoi === 'geste') pris.push(e.de); }
  return pris;
}

/** Ce qui sépare ceux qu'un même mal prend, puis ceux que frappe un même sort : on voit chacun recevoir le sien. */
const DE_L_UN_A_L_AUTRE_MS = 90;
/** Un `visuel` qui met du temps à frapper ne paraît sur l'un que défait sur l'autre. */
export const dUnEclatALAutre = (visuel: VisuelDuRendu | null | undefined): number => Math.max(220, avantDeFrapper(visuel) + SE_DEFAIT_MS);
const SE_DEFAIT_MS = 440;
/** La marche, dans les `effets`, de qui fait céder les siens à l'effet de rang `i` : ils cèdent avant qu'il ne parte. */
export function approcheDe(effets: readonly Effet[], i: number): DuDeplacement | null {
  const e = effets[i];
  return prendQuelquUn(e) && !e.cause ? effets.slice(0, i).reduce<DuDeplacement | null>((m, a) => (a.quoi === 'deplacement' && deLuiMeme(a) && a.qui !== e.de ? a : m), null) : null;
}
/** Le temps que met le mal de rang `i` à gagner chacun des `pris` : celui du cri qui passe sur eux, sinon du plus proche au plus loin de qui approche, ou l'un après l'autre. */
function passagesDe(e: DuGeste, pris: readonly string[], approche: DuDeplacement | null, joues: Joues): number[] {
  if (e.cause) return pris.map((id) => passageDuCri(joues.loin(id, e.cause!, pris)));
  if (!approche) return pris.map((_, j) => j * DE_L_UN_A_L_AUTRE_MS);
  const loin = pris.map((id) => joues.loin(id, approche.cases[approche.cases.length - 1], pris));
  return loin.map((l, j) => loin.filter((m, n) => m < l || (m === l && n < j)).length * DE_L_UN_A_L_AUTRE_MS);
}
/** Le temps de voir un courage brisé avant que celui qui l'a fait céder n'avance ; ce qui sépare un geste du chiffre qu'il donne, ou du mot qui dit qu'il a manqué. */
const BRISE_MS = 1000, CHIFFRE_MS = 160, RATE_MS = 1260;
/** Quand se voit ce que fait un soin, la plaie pressée ; ce qu'on lit d'un échec, de qui a bravé un cri, puis d'un résultat, avant la suite. */
const SOIGNE_MS = 620, RATE_SE_LIT_MS = 500, BRAVE_SE_LIT_MS = 900, RESULTAT_SE_LIT_MS = 560, ETAT_SE_LIT_MS = 380;
/** Quand se dit l'échec d'une action que rien ne mime. */
const RATE_TOUT_DE_SUITE_MS = 700;
/** Ce que le cri qui le vise laisse voir de celui qui en sursaute. */
const SURSAUTE_MS = 420;
/** Les `joues` vus de l'effet de rang `i` : qui a déjà frappé dans ce pas n'est plus dans l'élan de sa course. */
export const sansElan = (effets: readonly Effet[], i: number, joues: Joues): Joues => { const e = effets[i]; return e.quoi === 'coup' && effets.slice(0, i).some((a) => a.quoi === 'coup' && a.de === e.de) ? { ...joues, sElance: () => false } : joues; };
/** Ce que diffèrent, au plus, le vol d'un sort jusqu'au centre de sa zone et jusqu'à l'un de ceux que ce seul éclat y prend, en secondes : il prend les plus loin à la suite, tous ensemble. */
const MEME_ECLAT_S = 0.35;
/** Le rang de la zone que son auteur a jetée d'un seul trait, et dont l'effet de rang `i` dit ce qu'elle fait à l'un de ceux qu'elle prend ; -1 pour un autre. */
export function zoneDuCoup(effets: readonly Effet[], i: number): number {
  const e = effets[i];
  if (e.quoi !== 'coup' || !e.trajet || e.de === null) return -1;
  for (let j = i - 1; j >= 0; j--) { const a = effets[j]; if (a.quoi === 'zone') return a.de === e.de && a.trajet?.projectile === e.trajet.projectile ? j : -1; if (a.quoi !== 'flottant' && (a.quoi !== 'coup' || a.de !== e.de)) return -1; }
  return -1;
}
/** Le coup de rang `i` touche-t-il l'un de ceux que la zone de rang `z` prend ailleurs, plus loin que son éclat ? */
export const ailleurs = (effets: readonly Effet[], i: number, z: number): boolean => Math.abs((effets[i] as DuCoup).trajet!.dureeS - (effets[z] as DuCoup).trajet!.dureeS) >= MEME_ECLAT_S;
export function zoneDeLIncantation(effets: readonly Effet[], i: number): number {
  const e = effets[i];
  if (e.quoi !== 'incantation' || !e.reussie || e.de === null) return -1;
  for (let j = i - 1; j >= 0; j--) {
    const a = effets[j];
    if (a.quoi === 'zone') return a.de === e.de && a.sort === e.sort ? j : -1;
    if (a.quoi === 'son' || a.quoi === 'flottant') continue;
    if (a.quoi !== 'incantation' || !a.reussie || a.sort !== e.sort || a.de !== e.de) return -1;
  }
  return -1;
}
/** Les `effets`, où ceux que prend une zone n'attendent que son arrivée : elle seule est incantée, vole et porte jusqu'à eux. */
export const dUnSeulJet = (effets: readonly Effet[]): Effet[] => effets.map((e, i) => {
  if (e.quoi === 'coup' && zoneDuCoup(effets, i) >= 0) return { ...e, de: null, depart: null, trajet: null };
  if (e.quoi !== 'incantation') return e;
  const rangZone = zoneDeLIncantation(effets, i), zone = effets[rangZone];
  if (zone?.quoi !== 'zone') return e;
  const arrivee = e.arrivee?.son && e.arrivee.son.id === zone.nappe?.son?.id ? { ...e.arrivee, son: null } : e.arrivee;
  return { ...e, rangZone, depart: null, arrivee };
});

/** Le temps de lire ce qu'annonce qui s'en va aussitôt : son mot le suit. */
const SE_DIT_MS = 300;
/** Quand commence chacun des `effets`, l'un après l'autre, et ce qu'ils durent : ceux d'un même mal ensemble, l'un à peine après l'autre (`passagesDe`), avant la marche de qui les fait céder ;
 *  ceux que prend une zone, quand elle arrive, puis ceux qu'elle prend ailleurs, le temps que la vue y aille ; le geste de qui vient de se déplacer, sa Charge ou sa Course, se dit à son départ et le suit, sans créneau à lui, comme le chiffre que donne un geste. */
export function fileDesEffets(effets: readonly Effet[], libre: boolean, joues: Joues): { debuts: number[]; duree: number; sortsQuiBlessent: ReadonlySet<number> } {
  const jouables = dUnSeulJet(effets), sortsQuiBlessent = new Set<number>(), debuts: number[] = [], departs = new Map<string, number>();
  /** Qui tombe hors de combat ne dit plus ses États. */
  const gisants = new Set(effets.flatMap((e) => (e.quoi === 'coup' && e.flottants.some(({ genre }) => genre === 'horsDeCombat') ? [e.vers] : [])));
  let t = 0;
  /** Le mal que montre l'effet de rang `i` gagne tous ceux qu'il prend, à partir de `t` ; rend quand il tient le dernier. */
  const gagner = (i: number, approche: DuDeplacement | null): number => {
    const e = effets[i] as DuGeste, passages = passagesDe(e, prisEnsemble(effets, i), approche, joues);
    passages.forEach((ms, j) => { debuts[i + j] = t + ms; });
    return t + Math.max(...passages);
  };
  effets.forEach((e, i) => {
    if (debuts[i] !== undefined) return;
    const parti = e.quoi === 'geste' ? departs.get(e.de) : undefined;
    if (parti !== undefined) { debuts[i] = parti; return; }
    if (peurDuCri(effets, i) > 0) { const j = peurDuCri(effets, i); gagner(i, null); t = Math.max(t + creneauDe(e, libre, joues), gagner(j, null) + creneauDe(effets[j], libre, joues)); return; }
    if (e.quoi === 'geste') { t = gagner(i, null) + (effets.slice(i + 1).some((a) => a.quoi === 'deplacement' && a.qui === e.de && court(a, joues)) ? prepareDe(e, joues) + SE_DIT_MS : creneauDe(e, libre, joues) + (reponseAuCri(effets, i)?.brave === false ? SURSAUTE_MS : 0)); return; }
    const joue = jouables[i];
    if (joue.quoi === 'incantation' && joue.rangZone !== undefined) {
      const zone = effets[joue.rangZone];
      if (zone.quoi === 'zone') {
        debuts[i] = debuts[joue.rangZone] + prepareDe(zone, joues) + (zone.trajet ? dureeDuVol(zone.trajet, zone.nappe?.visuel) : 0);
        return;
      }
    }
    const dit = resultatDe(jouables, i);
    if (e.quoi === 'flottant' && dit) {
      const { cause, rang, n } = dit;
      if (cause.quoi === 'incantation') {
        if (e.flottant.genre === 'blessures') sortsQuiBlessent.add(rang);
        debuts[i] = debuts[rang] + arriveeDuSort(cause, joues) + n * ECART_DES_FLOTTANTS_MS;
        t = Math.max(t, debuts[i] + RESULTAT_SE_LIT_MS);
        return;
      }
      const rate = e.flottant.genre === 'rate', brave = rugitSurEux(cause), soin = soigne(cause), mime = cause.quoi === 'geste' && !!cause.rendu?.visuel;
      debuts[i] = debuts[rang] + n * ECART_DES_FLOTTANTS_MS + (cause.quoi === 'coup' ? prepareDe(cause, joues) + volDe(cause, sansElan(effets, rang, joues)) + ARRET_MS[cause.issue] + TOUCHE_LE_SOL_MS : soin ? SOIGNE_MS : brave ? prepareDe(cause, joues) + RUGIT_MS[1] : rate ? prepareDe(cause, joues) + (mime ? RATE_MS : RATE_TOUT_DE_SUITE_MS) : CHIFFRE_MS);
      if (rate || brave || soin || (cause.quoi === 'coup' && !cause.flottants.some(({ genre }) => genre === 'horsDeCombat'))) t = Math.max(t, debuts[i] + (brave ? BRAVE_SE_LIT_MS : rate ? RATE_SE_LIT_MS : soin ? RESULTAT_SE_LIT_MS : ETAT_SE_LIT_MS));
      return;
    }
    if (e.quoi === 'deplacement' && deLuiMeme(e)) {
      effets.forEach((cede, j) => { if (j > i && debuts[j] === undefined && approcheDe(effets, j) === e) { t += LE_CRI_ARRIVE_MS; t = gagner(j, e) + prepareDe(cede, joues) + BRISE_MS; } });
      if (!departs.has(e.qui)) departs.set(e.qui, t);
    }
    const z = zoneDuCoup(effets, i), zone = effets[z];
    if (zone?.quoi === 'zone') {
      const la = ailleurs(effets, i, z), avant = effets.slice(0, i).flatMap((_, j) => (zoneDuCoup(effets, j) === z && ailleurs(effets, j, z) === la ? [debuts[j]] : []));
      debuts[i] = avant.length ? avant[avant.length - 1] + dUnEclatALAutre(zone.nappe?.visuel) : la ? t + SE_LIT_MS + LE_CHAMP_SE_POSE_MS : debuts[z] + prepareDe(zone, joues) + dureeDuVol(zone.trajet!, zone.nappe?.visuel) - CONTACT_MS;
      t = Math.max(t, debuts[i] + creneauDe({ ...e, de: null, trajet: null } as DuCoup, libre, joues) - SE_REPRENNENT_MS);
      return;
    }
    debuts[i] = t;
    if (e.quoi === 'flottant' && e.flottant.genre === 'etat' && e.sur !== null && gisants.has(e.sur)) return;
    t += creneauDe(e, libre, sansElan(effets, i, joues));
  });
  return { debuts, duree: t, sortsQuiBlessent };
}

/** Le temps que met qui a frappé à se reprendre avant de faire un pas, et celui où l'on voit d'abord tomber qui il abat. */
const SE_REPREND_MS = 330, TOMBE_SOUS_LUI_MS = 1300;
/** Quand font leur pas ceux que ces `effets` ont posés ailleurs (`bougent`) sans dire leur chemin : son premier coup porté, quand l'un d'eux frappe ; quand il est touché ; sinon d'emblée. */
export function quandIlsCedent(effets: readonly Effet[], bougent: ReadonlySet<string>, libre: boolean, joues: Joues): (id: string) => number {
  const { debuts } = fileDesEffets(effets, libre, joues), coups = effets.flatMap((e, i) => (e.quoi === 'coup' ? [{ ...e, porte: debuts[i] + prepareDe(e, joues) + volDe(e, sansElan(effets, i, joues)) + ARRET_MS[e.issue] }] : []));
  const avance = coups.find(({ de }) => de !== null && bougent.has(de));
  return (id) => (avance ? avance.porte + (avance.flottants.some(({ genre }) => genre === 'horsDeCombat') ? TOMBE_SOUS_LUI_MS : SE_REPREND_MS) : coups.find(({ vers }) => vers === id)?.porte ?? 0);
}

/** Le dernier impact reçu par chacun, ou porté avec une arme qu’il lâche. */
export function impactsDe(effets: readonly Effet[], libre: boolean, joues: Joues, perdSonArme?: (id: string) => boolean): Map<string, number> {
  const { debuts } = fileDesEffets(effets, libre, joues), impacts = new Map<string, number>();
  const retenir = (id: string, ms: number) => impacts.set(id, Math.max(impacts.get(id) ?? 0, ms));
  dUnSeulJet(effets).forEach((e, i) => {
    if (e.quoi === 'coup' || e.quoi === 'incantation') {
      const ms = debuts[i] + (e.quoi === 'coup' ? prepareDe(e, joues) + volDe(e, sansElan(effets, i, joues)) : arriveeDuSort(e, joues));
      retenir(e.vers, ms);
      if (e.quoi === 'coup' && !e.trajet && e.de !== null && perdSonArme?.(e.de)) retenir(e.de, ms);
    } else if (e.quoi === 'flottant' && e.sur !== null && e.flottant.genre !== 'rate' && resultatDe(effets, i)?.cause.quoi === 'geste') retenir(e.sur, debuts[i]);
    else if (prendQuelquUn(e)) retenir(e.de, debuts[i] + prepareDe(e, joues));
  });
  return impacts;
}

/** Le temps d'un pas après ses effets. */
export const SUITE_DES_EFFETS_MS = 80;

/** La durée d'un pas : le temps de ses effets, un mouvement, ou un battement bref, le même pour tous ceux d'un tour qui se suivent sans rien montrer. */
export function dureeDuPas(p: Pas, avant: Pas | null, apres: Pas | undefined, joues: Joues): number {
  const bouge = !!avant && pionsDuPlateau(p).some((q) => { const a = pionsDuPlateau(avant).find((x) => x.id === q.id); return a && (a.x !== q.x || a.y !== q.y || a.z !== q.z); });
  const effets = fileDesEffets(p.effets, !!p.terrain.libre, joues).duree;
  /** Qui charge, court encore ou frappe au pas `apres` le fait sur son élan ; qui sort une arme s'en sert aussitôt. */
  const enchaine = (qui: string) => !!apres?.effets.some((f) => (f.quoi === 'coup' && f.de === qui) || (f.quoi === 'deplacement' && f.qui === qui));
  const suite = p.effets.some((e) => (e.quoi === 'deplacement' && court(e, joues) && (e.allure === 'charge' || enchaine(e.qui))) || (changeDArmes(e) && enchaine(e.de))) ? 0 : SUITE_DES_EFFETS_MS;
  return (effets ? suite + effets : bouge ? 520 : apres && !apres.effets.length && apres.actif === p.actif ? 0 : 160) / vitesseDuCombat();
}
