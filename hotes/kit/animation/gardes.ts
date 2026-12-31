/**
 * LES GARDES : comment chacun porte son arme quand il se bat, selon ce qu'il tient et comment il porte la tête, debout,
 * au pas ou à la course ; jamais devant son visage. MyEdO/game#7981
 */
import type { Corps } from './corps';
import { aCourtesJambes, epauleDeProfil, longueurDuBras } from './pose';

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
