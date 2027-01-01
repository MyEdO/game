/**
 * LES GARDES : comment chacun porte son arme quand il se bat, selon ce qu'il tient et comment il porte la tête, debout,
 * au pas ou à la course ; jamais devant son visage. MyEdO/game#7981
 */
import type { Corps } from './corps';
import { aCourtesJambes, epauleDeProfil, longueurDuBras } from './pose';
import type { Posture } from './postures';

/** Une main : sa direction depuis l'épaule en degrés, son éloignement en longueurs de bras, l'angle de ce qu'elle tient. */
type Prise = readonly [direction: number, loin: number, angle?: number];
/** Une façon de porter son arme : sa main et l'autre, en garde ; sa main quand les deux la tiennent ; où elle va au pas. */
interface Garde { arme: Prise; libre: Prise; deux: Prise; marche: { devant: number; bas: number; angle: number } }
const GARDES = {
  /** Une arme courte, basse et pointée devant lui ; à deux mains, le fer levé. */
  courte: { arme: [124, 0.93, 54], libre: [138, 0.6], deux: [124, 0.78, 32], marche: { devant: 0.44, bas: 0.8, angle: 1.05 } },
  /** Un corps court la couche devant lui. */
  court: { arme: [122, 1, 74], libre: [128, 0.66], deux: [124, 0.78, 32], marche: { devant: 0.5, bas: 0.8, angle: 1.3 } },
  /** Une hallebarde ou une lance, en travers du corps. */
  hampe: { arme: [112, 0.74, 40], libre: [118, 0.88], deux: [112, 0.74, 40], marche: { devant: 0.52, bas: 0.36, angle: 0.92 } },
  /** Un bâton planté devant lui. */
  baton: { arme: [94, 1, -5], libre: [118, 0.88], deux: [94, 1, -5], marche: { devant: 0.84, bas: 0.12, angle: 0.1 } },
  /** Un voûté, sa lame sous son museau et l'autre griffe levée ; à deux mains, en travers de ses genoux. */
  voute: { arme: [156, 0.96, 92], libre: [118, 0.94], deux: [140, 0.84, 64], marche: { devant: 0.34, bas: 0.92, angle: 1.45 } },
  /** Une arbalète ou une arquebuse, basse et pointée. */
  crosse: { arme: [106, 0.66, 84], libre: [118, 0.88], deux: [106, 0.66, 84], marche: { devant: 0.42, bas: 0.62, angle: 1.25 } },
} satisfies Record<string, Garde>;
/** Les griffes d'un voûté qui ne tient rien. */
export const GRIFFES = { arme: [122, 1], libre: [80, 1] } as const;
/** Le coup d'un voûté, sous son museau. */
export const AU_VENTRE: Prise = [98, 1, 80];

/** Vrai de qui tient une arme plus longue que lui : une lance, une hallebarde, un bâton, que ses deux mains portent. */
export const aUneHampe = ({ arme, hanche }: Corps): boolean => !!arme && !arme.corde && !arme.crosse && arme.auDessus + arme.sousLePoing > 1.5 * Math.max(40, -hanche);
export const estVoute = (corps: Corps): boolean => (corps.deCote ?? corps).voute;

/** La garde de `corps` avec son arme : la main d'un bâton est à la hauteur où son pied touche le sol. */
export function gardeDe(corps: Corps): Garde {
  if (corps.arme?.crosse) return GARDES.crosse;
  if (estVoute(corps)) return aCourtesJambes(corps) ? { ...GARDES.voute, deux: GARDES.voute.arme } : GARDES.voute;
  if (!aUneHampe(corps)) return aCourtesJambes(corps) ? GARDES.court : GARDES.courte;
  if (!corps.arme!.baton) return GARDES.hampe;
  const [direction, loin, angle] = GARDES.baton.arme, [, ey] = epauleDeProfil(corps, 1), haut = (ey + corps.arme!.sousLePoing - 0.24 * corps.hanche) / (longueurDuBras(corps.bras![1]) * loin);
  const plante: Prise = [Math.max(44, Math.min(direction + 32, (Math.acos(Math.max(-1, Math.min(1, haut))) * 180) / Math.PI)), loin, angle];
  return { ...GARDES.baton, arme: plante, deux: plante };
}

/** Une tête plus large que cette part de son manche emporte l'arme ; ce qui dépasse moins sous le poing pend tout entier devant lui ; ce que pèse la plus lourde, sa tête au bout de son manche. */
const TETE_LARGE = 0.3, TOUT_DEVANT = 0.3, LA_PLUS_LOURDE = 1900;
/** La tête de son arme l'emporte-t-elle : hache, marteau, massue, hallebarde ? */
export const aUneTeteLourde = ({ arme }: Corps): boolean => !!arme && arme.tete > TETE_LARGE * arme.auDessus;
/** Ce que son arme pèse dans son geste, de 0 (une lame) à 1 (la massue d'un troll) ; `deux` : elle prend ses deux mains. */
export const poidsDe = (corps: Corps, deux: boolean): number => (corps.arme ? Math.min(1, (aUneTeteLourde(corps) ? (corps.arme.tete * corps.arme.auDessus) / LA_PLUS_LOURDE : 0.1) + (deux ? 0.25 : 0)) : 0.4);
/** Ce qui pèse sur qui attend son tour : combien d'ennemis à portée de bras, s'il a peur, s'il est gravement blessé. */
export interface Situation { cernes: number; peur: boolean; blesse: boolean }
/** Une arme de tir que rien ne presse de lever : la crosse à la hanche, le canon devant lui vers le haut. */
const CROSSE_AU_REPOS: Prise = [142, 0.8, 55];
/** Ce que sa `situation` change à la garde de `corps` ; `deux` : son arme prend ses deux mains. */
export function tenueDe(corps: Corps, deux: boolean, { cernes, peur, blesse }: Situation): Partial<Posture> {
  const garde = gardeDe(corps), voute = estVoute(corps), [direction, loin, angle = 0] = deux ? garde.deux : garde.arme, lourde = deux && (!aUneHampe(corps) || corps.arme!.sousLePoing < TOUT_DEVANT * corps.arme!.auDessus);
  /** Un voûté ne se redresse ni ne se plie : seuls ses appuis et ses bras parlent. */
  const buste = (penche: number, hoche: number) => (voute ? { hoche: 0.4 * hoche } : { penche, hoche });
  /** Une hampe se redresse face à qui est tout près : elle lui barrerait le visage. */
  const haste: Partial<Posture> = aUneHampe(corps) ? { arme: voute ? [192, 0.72, -44] : [136, 0.74, 20] } : {};
  /** Une masse à deux mains se couche devant lui : dressée, elle lui barrerait le visage. */
  const masse: Partial<Posture> = lourde && !voute ? { arme: [132, 0.84, 62] } : {};
  if (blesse) return { ...buste(19, 12), fond: [0.3], pres: [-0.46], bassin: [-0.03, 0.13], arme: lourde ? [148, 0.84, 124] : [Math.min(166, direction + 30), Math.min(1, loin + 0.1), angle + 34], ...(deux ? {} : { libre: [152, 0.5] }) };
  if (peur) return { ...buste(3, 15), fond: [0.3], pres: [-0.46], bassin: [-0.04, 0.11], arme: [direction + 8, (lourde ? 0.86 : 0.68) * loin, lourde ? Math.max(58, angle - 6) : angle - 16], ...(deux ? {} : { libre: [112, 0.6] }) };
  if (cernes > 1) return { ...buste(7, 6), fond: [0.52], pres: [-0.54], bassin: [0, 0.14], arme: [direction - 14, 0.84 * loin, angle - 14], ...(deux ? {} : { libre: [106, 0.62] }), ...haste, ...masse };
  if (cernes) return { ...buste(11, 0), fond: [0.52], pres: [-0.52], bassin: [0.03, 0.1], ...haste, ...masse };
  return { ...buste(2, 1), fond: [0.2], pres: [-0.24], bassin: [0, 0.015], ...(corps.arme?.baton || corps.arme?.corde ? {} : { arme: corps.arme?.crosse ? CROSSE_AU_REPOS : deux ? lourde ? [152, 0.8, 134] : [128, 0.78, 18] : [136, 0.86, voute ? angle : 48] }), ...(deux ? {} : { libre: [172, 0.9] }) };
}
