/**
 * LA POSE D'UN CORPS : où vont ses os pour une allure donnée, sans rien peindre. Un bras ne s'allonge jamais, son coude
 * plie du côté d'un vrai coude, et le pied qui porte ne glisse pas sur le sol. MyEdO/game#7981
 */
import { adoucie, borne } from '../peinture';
import { hautDuVisage, type Bras, type Corps, type Jambe } from './corps';
import type { Point } from './trace';

/** Ce que joue un visage ; chaque réglage absent laisse le trait du modèle. */
export interface Mimique {
  /** Les sourcils : 1 la colère, -1 l'inquiétude. */
  colere?: number;
  /** Où vont les pupilles, de -1 à 1 sur chaque axe. */
  regard?: Point;
  /** Les paupières : 0 l'œil du modèle, 1 fermé, négatif écarquillé. */
  clos?: number;
  /** La bouche : 1 le sourire, -1 la moue. */
  sourire?: number;
  /** La bouche ouverte, de 0 à 1. */
  ouvre?: number;
}
/** Un objet tenu : ce qu'il peint, la prise à l'origine et sa pointe vers le haut, aux unités de la figurine. */
export interface Objet {
  (ctx: CanvasRenderingContext2D): void;
  /** Ce qu'il éclaire autour de lui, peint derrière qui le tient. */
  lueur?: (ctx: CanvasRenderingContext2D) => void;
  /** Il pend du poing, qui reste dans la ligne de l'avant-bras. */
  pend?: true;
}
/** Ce que font les doigts d'une main de trois quarts, sans rien, le poing du modèle : `ouverts`, elle se tend ou lâche ;
 *  `laches`, à demi pliés, elle pend ; `offerts`, la paume en l'air, elle soutient ; `serres`, le pouce par-dessus, sur une hampe à l'`angle` de la main ; `saisis`,
 *  refermés sur l'avant-bras d'un autre. */
export type Doigts = 'laches' | 'ouverts' | 'offerts' | 'serres' | 'saisis';
/** Une main : où elle va au repère du pied, et ce qu'elle tient, son arme, un objet ou sa paume ouverte, à l'`angle` depuis
 *  la verticale ; la gauche prend aussi la `hampe` de ce que tient la droite, et l'arc, sa seule arme (`corps.arme.corde`), dont la
 *  droite tire la `corde`, une flèche dessus ; `derriere` : l'objet passe derrière le corps ; `devant` : la gauche passe devant ce que tient la droite ;
 *  `plusBas` : de combien elle le tient plus bas que sa prise, ou plus haut s'il est négatif, sans quitter la hampe de son arme ; `parti` : le carreau de son arbalète ne l'est plus ;
 *  `lache`, de 0 à 1 : la corde de celle-ci est revenue à ses branches ; `court` : la part de sa longueur que montre une arme vue en raccourci ; `relache`, de 0 à 1 : elle a lâché la corde de l'arc. */
export interface Main { ou: Point; tient?: Objet | 'arme' | 'paume' | 'hampe' | 'corde'; angle?: number; derriere?: boolean; devant?: boolean; plusBas?: number; doigts?: Doigts; parti?: boolean; lache?: number; court?: number; balance?: number; /** Le nez de son arbalète est sous la pointe de son pied, dans l'étrier. */ etrier?: boolean; relache?: number }

/** Un pied posé : son avancée depuis l'aplomb du corps, ce dont il se lève, et l'angle de sa semelle, talon levé. */
export interface Appui { x: number; leve?: number; angle?: number }

/** L'allure d'un acteur à un instant ; chaque réglage absent laisse la pose du modèle. */
export interface Allure {
  vue?: 'face' | 'profil' | 'dos';
  /** Tourné vers la gauche de l'écran, vers la droite sinon. */
  versLaGauche?: boolean;
  /** De face, de combien il se tourne vers son côté, de 0 à 1, ou vers l'autre, en négatif. */
  quart?: number;
  /** De combien son visage se tourne, de -1 à 1, quand il devance son corps ; à l'un ou l'autre bout, c'est celui de trois quarts, s'il en a un. */
  tete?: number;
  /** Sa marche : le `chemin` fait depuis le départ, aux unités de la figurine, l'`ampleur` de ses pas, de 0 à 1, et sa
   *  `vitesse`, en unités de la figurine par milliseconde : vif, il court. */
  marche?: { chemin: number; ampleur: number; vitesse?: number; pivote?: { profil: number }; depart?: Pick<Allure, 'appuis' | 'bassin'> };
  /** L'inclinaison du buste et celle de la tête, en radians, vers son côté. */
  penche?: number;
  hoche?: number;
  /** L’angle de la patte avant qui griffe, en radians. */
  griffe?: number;
  /** Écart de pli entre les antérieurs et les postérieurs pendant la chute. */
  retardDesHanches?: number;
  /** Poussée des jambes et des bras d'une bête qui se traîne au sol. */
  pousseeAuSol?: number;
  /** Extension des postérieurs et balancier de la queue, en radians. */
  detente?: number;
  queue?: number;
  /** De combien tout le corps ramassé tourne sur lui-même, en radians, vers son côté : une roulade. */
  roule?: number;
  /** De profil, la part de sa largeur qu'il montre encore quand il se retourne. */
  mince?: number;
  /** De face, où passent les plumes de son chapeau, derrière lui, depuis le milieu de sa tête. */
  plume?: number;
  /** De combien les genoux plient, de 0 à 1. */
  plie?: number;
  /** De profil, où ses pieds sont posés, celui du fond puis celui du premier plan : ses jambes plient pour les y tenir. */
  appuis?: readonly [Appui, Appui];
  /** De combien, de 0 à 1, talons et genoux trouvent d'eux-mêmes leur appui ; 0 à l'instant où une posture est prise à la marche. */
  assise?: number;
  /** De combien son bassin quitte sa place debout, vers son côté et vers le bas : son poids sur ses appuis. */
  bassin?: Point;
  /** De profil, son épaule droite qui recule, à -1, ou avance, à 1, et la gauche à l'opposé. */
  torse?: number;
  /** De combien sa cape et son dos traînent derrière son élan, de -1 à 1 ; l'ourlet de son manteau, qui le suit plus tard. */
  traine?: number;
  ourlet?: number;
  /** De combien ce qui pend à sa taille se soulève quand il retombe, de 0 à 1. */
  souleve?: number;
  /** Sa respiration, de 0 à 1. */
  souffle?: number;
  /** Ses mains, à gauche puis à droite du dessin ; sans elles, celles du modèle, arme au poing. */
  mains?: readonly [Main, Main];
  visage?: Mimique;
  /** Ce que porte sa tête nue : le haut du crâne à l'origine, un crâne large de 10 unités. */
  coiffe?: Objet;
}

/** Un os posé : le point du dessin qui va en `vers`, tourné de `tourne`, à la part `longueur` de l'os dessiné, d'angle `angle`. */
export interface Os { de: Point; vers: Point; tourne: number; longueur: number; angle: number }
export interface BrasPose { haut: Os; bas: Os; epaule: Point; coude: Point; main: Point }
/** Où va chaque point du dessin d'une jambe, et jusqu'où descend sa semelle. */
export interface JambePosee { ou: (p: Point) => Point; sol: number }

type Deplacement = (p: Point) => Point;
/** Un os de jambe posé : où il porte chaque point de son dessin, et de combien il le tourne. */
interface OsDeJambe { ou: Deplacement; angle: number }
export const entre = (a: number, b: number, t: number) => a + (b - a) * t;
/** Où va un point qui tourne de `angle` autour de `de`, porté en `vers`. */
const rotation = (angle: number, [x, y]: Point, [X, Y]: Point) => {
  const s = Math.sin(angle), k = Math.cos(angle);
  return ([u, v]: Point): Point => [X + (u - x) * k - (v - y) * s, Y + (u - x) * s + (v - y) * k];
};

/** La longueur d'un bras, aux proportions d'un corps : celle de son dessin, 0,41 fois la hauteur de l'épaule au moins, qu'un
 *  dessin de face raccourcit. */
export const longueurDuBras = ({ longueurs, epaule }: Bras): number => Math.max(longueurs[0] + longueurs[1], -epaule[1] * 0.41);

/** Le point à `devant` et `bas` longueurs de bras de l'épaule du bras `i`, le corps tourné de `quart`. */
export function portee(corps: Corps, i: 0 | 1, devant: number, bas: number, quart = 0): Point {
  const b = (quart === 1 && corps.deCote ? corps.deCote : corps).bras![i], l = longueurDuBras(b);
  if (quart === 1 && corps.deCote) { const [x, y] = epauleDeProfil(corps, i); return [x + l * devant, y + l * bas]; }
  return [b.epaule[0] * (1 - 0.3 * quart) + quart + l * devant, b.epaule[1] + l * bas];
}

/** Vrai de qui tient, de trois quarts, quelque chose de sa main du fond : une torche, un livre, une seconde lame. */
export const tientAuFond = (corps: Corps): boolean => !!corps.deCote?.pieces.some(({ nom }) => nom === 'arme-gauche');
/** Où il le tient pour qu'on le voie devant lui : l'avancée et la hauteur de la main, en longueurs de bras depuis l'épaule. */
export const AU_FOND = [0.84, -0.3] as const;

/** Le dessin de `corps` que montre l'`allure` : celui de trois quarts, s'il en a un, dès qu'il se présente de profil. */
export const vuA = (corps: Corps, { vue }: Allure): Corps => (vue === 'profil' && corps.deCote ? corps.deCote : corps);

/** De combien le bras `i` de `corps` balance vers l'avant à la phase `p` de sa marche, de -1 à 1 : à l'opposé de la jambe de son côté. De
 *  trois quarts, le bras du premier plan est celui de l'arme, `i` 1 ; tourné sans dessin à lui, c'est l'autre. */
export const balancier = (corps: Corps, { vue }: Allure, p: number, i: 0 | 1): number => Math.sin(p) * ((i === 1) === (vue === 'profil' && !!(corps.epaules ?? corps.deCote)) ? -1 : 1);

/** L'angle le plus couché que prend une arme pour dégager un visage. */
const LE_PLUS_BAS = 1.2;
/** L'`angle` d'une arme dressée dans la main `ou` d'un corps de trois quarts, couché juste assez pour ne pas barrer son visage ; la garde avant inclinaison du buste distingue une arme renversée derrière lui. */
export function angleDegage(corps: Corps, [x, y]: Point, angle: number, garde = angle): number {
  const { yeux = [], bouche } = corps.deCote?.visage ?? {};
  if (!bouche || garde < -0.5 || angle > Math.PI / 2) return angle;
  const haut = hautDuVisage(yeux, bouche), devant = Math.max(bouche[0] + bouche[2], ...haut.map(([X]) => X)), yeuxA = Math.min(...haut.map(([, Y]) => Y)), levres = y - bouche[1] - bouche[3] / 2;
  return y < yeuxA ? angle : Math.max(angle, Math.min(LE_PLUS_BAS, Math.max(Math.atan2(devant + 11 - x, y - yeuxA), levres > 0 ? Math.atan2(devant + 1 - x, levres) : 0)));
}

/** L'angle dont une arme tenue en `ou` se couche pour poser sur l'épaule de `corps`, son buste tourné de `torse`, son axe `dessus` elle. */
export function angleSurLEpaule(corps: Corps, [x, y]: Point, torse = 0, dessus = 5.5): number {
  const [ex, ey] = epauleDeProfil(corps, 1, torse);
  return Math.atan2(ex - 1.5 - x, y - ey + dessus);
}
/** De combien monte l'épaule d'un bras levé dans la `direction`, en radians depuis le haut, de trois quarts. */
export const epauleLevee = (corps: Corps, direction: number): number => (corps.epaules ? 0.075 * -corps.epaules[1][1] * Math.max(0, Math.cos(direction)) : 0);
/** Au-delà, l'épaule du fond est déjà cachée par le dos. */
const EFFACEE = 1.4;
/** L'épaule du bras `i` d'un corps vu de profil, le buste tourné de `torse`. */
export function epauleDeProfil(corps: Corps, i: 0 | 1, torse = 0): Point {
  const dessinees = corps.epaules ?? corps.deCote?.epaules;
  if (dessinees) return [dessinees[i][0] + (i ? torse : -Math.min(torse, EFFACEE)) * 0.05 * -dessinees[i][1], dessinees[i][1]];
  const { epaule } = corps.bras![i];
  return [(epaule[0] * (i ? 4.5 : 2)) / 9 + (i ? 1 : -1) * torse * 0.34 * corps.bras![1].epaule[0], epaule[1]];
}

/** Ce dont un coude s'écarte vers qui le regarde : quand le bras passe dans l'axe où il plie, il change de côté par là, sans sauter. */
const DEHORS = 0.5;
/** Le bras `i` dont la main va en `ou`, ou aussi près que sa longueur le permet : ses deux os sont égaux, et le coude plie
 *  vers le bas et le dehors, de profil vers l'arrière. */
function brasPose(b: Bras, i: 0 | 1, ou: Point, epaule: Point, profil: boolean, deCote = false, alArc: number | null = null): BrasPose {
  const l = longueurDuBras(b), but = Math.hypot(ou[0] - epaule[0], ou[1] - epaule[1]) || 1, d = Math.min(but, l * 0.995);
  /** La distance vraie de l'épaule à la main : de face, le bras avance aussi vers qui le regarde. */
  const D = Math.max(d, profil ? 0 : l * 0.9), z = Math.sqrt(D * D - d * d);
  const vers = [((ou[0] - epaule[0]) / but) * (d / D), ((ou[1] - epaule[1]) / but) * (d / D), z / D];
  /** De trois quarts, une main levée devant soi baisse le coude : le bras ne passe pas en travers du visage. */
  const levee = deCote && alArc === null ? adoucie(Math.max(0, Math.min(1, (epaule[1] - ou[1]) / l * 2.5))) * adoucie(Math.max(0, Math.min(1, (ou[0] - epaule[0]) / l * 2.5))) : 0;
  /** Qui tire une corde garde le coude derrière sa main, du carquois à la joue : plus haut qu'elle tant qu'elle est basse, jamais devant son visage ; il retombe quand elle l'a lâchée, par le dehors. */
  const tire = (alArc ?? 0) * adoucie(borne((0.95 - (ou[0] - epaule[0]) / l) / 0.5));
  const pole = profil ? [entre(-1 + 1.7 * levee, -1, tire), entre(0.4 + 0.6 * levee, entre(-0.45, 0.12, adoucie(borne(0.5 + (4 * (epaule[1] - ou[1])) / l))), tire), DEHORS * (1 + 0.6 * tire * borne((8 * (ou[0] - epaule[0])) / l)) + (alArc === null ? 0 : 1.3 * (1 - alArc))] : [i ? 0.5 : -0.5, 1, -0.3], le = pole[0] * vers[0] + pole[1] * vers[1] + pole[2] * vers[2];
  const coudeVers = pole.map((q, k) => q - le * vers[k]), n = Math.hypot(...coudeVers) || 1, h = Math.sqrt(Math.max(0, l * l - D * D)) / 2;
  const main: Point = [epaule[0] + vers[0] * D, epaule[1] + vers[1] * D];
  const coude: Point = [epaule[0] + (vers[0] * D) / 2 + (coudeVers[0] / n) * h, epaule[1] + (vers[1] * D) / 2 + (coudeVers[1] / n) * h];
  const os = (de: Point, p: Point, q: Point, k: 0 | 1): Os =>
    ({ de, vers: p, tourne: Math.atan2(q[1] - p[1], q[0] - p[0]), longueur: Math.hypot(q[0] - p[0], q[1] - p[1]) / b.longueurs[k], angle: b.angles[k] });
  return { haut: os(b.epaule, epaule, coude, 0), bas: os(b.coude, coude, main, 1), epaule, coude, main };
}

/** Les deux bras de `corps` à l'`allure`. */
export function brasPoses(donne: Corps, allure: Allure): [BrasPose, BrasPose] | null {
  const corps = vuA(donne, allure), { vue = 'face', quart = 0, torse, mains } = allure;
  if (!corps.bras || !mains) return null;
  const profil = vue === 'profil', deProfil = (i: 0 | 1): Point => { const [x, y] = epauleDeProfil(corps, i, torse), [X, Y] = mains[i].ou; return [x, y - epauleLevee(corps, Math.atan2(X - x, y - Y))]; }, epaule = (i: 0 | 1): Point => (profil ? deProfil(i) : [corps.bras![i].epaule[0] * (1 - 0.3 * Math.abs(quart)) + (vue === 'face' ? quart : -quart), corps.bras![i].epaule[1]]);
  return [brasPose(corps.bras[0], 0, mains[0].ou, epaule(0), profil, !!corps.epaules), brasPose(corps.bras[1], 1, mains[1].ou, epaule(1), profil, !!corps.epaules, mains[0].tient === 'arme' && corps.arme?.corde ? 1 - (mains[1].relache ?? 0) : null)];
}

/** De combien un `corps` en `marche` court, de 0, il va au pas, à 1, ses deux pieds quittent le sol à chaque foulée. */
export const course = (corps: Corps, marche: Allure['marche']): number => adoucie(borne(((marche?.vitesse ?? 0) / -corps.hanche - 0.0024) / 0.0016));
/** Le chemin d'un pas, en hauteurs de hanche, au pas puis à la course : court sous une robe et pour un corps large. */
export const pasDe = (corps: Corps, r: number): number => -corps.hanche * (corps.robe ? entre(0.6, 1.15, r) : corps.epaules && aCourtesJambes(corps) ? entre(0.54, 1.45, r) : trapu(corps) ? entre(0.66, 1.66, r) : entre(0.73, 1.72, r));
/** Ses appuis : l'ampleur du bond dépend de la hauteur des pattes, même si sa première pièce est une queue. */
export const hauteurDesPattes = (corps: Corps) => Math.max(...corps.pieces.filter((q) => /^(patte-(avant|arriere)|jambe-)/.test(q.nom)).map((q) => -q.pivot[1]), 8);

/** Distance entre deux appuis diagonaux, dans les unités du dessin. */
export const pasDeLaBete = (corps: Corps) => (corps.jambes ? 1.02 : 1.8) * hauteurDesPattes(corps);

/** La phase de la marche `chemin` de `corps`, un demi-tour par pas : le pied du premier plan se pose à un quart de tour. */
export function phaseDe(corps: Corps, marche: Allure['marche']): number {
  if (!marche || marche.ampleur <= 0) return 0;
  if (!corps.bras) return (Math.PI * marche.chemin) / pasDeLaBete(corps);
  const pieds = marche.depart?.appuis, profil = pieds ? corps.deCote ?? corps : corps;
  const origine = pieds ? (pieds[1].x >= pieds[0].x ? 0.5 : -0.5) : 0;
  return Math.PI * (origine + marche.chemin / pasDe(profil, course(profil, marche)));
}

/** La demi-longueur de dessin que prend un genou, puis une cheville, pour plier. */
const PLI_DU_GENOU = 2.8, PLI_DE_LA_CHEVILLE = 1.8;
/** Où va chaque point du dessin de `J` : ses os restent droits, et le dessin tourne autour de ses articulations sans s'amincir.
 *  Le genou qui plie sort sa rotule vers l'avant. */
function enPlis(J: Jambe, cuisse: OsDeJambe, tibia: OsDeJambe, plante: OsDeJambe): Deplacement {
  const [hx, hy] = J.hanche, [gx, gy] = J.genou, [cx, cy] = J.cheville, l = PLI_DU_GENOU * J.unite, k = PLI_DE_LA_CHEVILLE * J.unite;
  const axe = (y: number) => (y < gy ? gx + ((hx - gx) * (gy - y)) / (gy - hy) : y < cy ? gx + ((cx - gx) * (y - gy)) / (cy - gy) : cx);
  const plie = ([x, y]: Point, milieu: Point, demi: number, avant: OsDeJambe, apres: OsDeJambe, rotule: number): Point => {
    const t = (y - milieu[1] + demi) / (2 * demi), A = avant.ou([axe(milieu[1] - demi), milieu[1] - demi]), K = avant.ou(milieu), B = apres.ou([axe(milieu[1] + demi), milieu[1] + demi]);
    const ecart = Math.atan2(Math.sin(apres.angle - avant.angle), Math.cos(apres.angle - avant.angle)), a = avant.angle + ecart * adoucie(t), plein = 4 * t * (1 - t) * Math.abs(Math.sin(ecart / 2));
    const s = (x - axe(y)) * (1 + (x > axe(y) ? rotule : -0.3) * plein);
    return [(1 - t) ** 2 * A[0] + 2 * t * (1 - t) * K[0] + t * t * B[0] + s * Math.cos(a), (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * K[1] + t * t * B[1] + s * Math.sin(a)];
  };
  /** Le cou-de-pied tient à la plante : devant la cheville, rien ne plie. */
  const auPied = (p: Point): Point => {
    const [a, b] = [plie(p, J.cheville, k, tibia, plante, 0), plante.ou(p)], t = borne((p[0] - cx - 2.5 * J.unite) / (2.5 * J.unite)) * borne((p[1] - cy + k) / k);
    return [entre(a[0], b[0], t), entre(a[1], b[1], t)];
  };
  return (p) => (p[1] < gy - l ? cuisse.ou(p) : p[1] < gy + l ? plie(p, J.genou, l, cuisse, tibia, 0.5) : p[1] < cy - k ? tibia.ou(p) : p[1] < cy + k ? auPied(p) : plante.ou(p));
}

/** L'angle dont le talon de la jambe `J`, sa hanche à `H` du sol, se lève au plus : la cheville d'un long pied reste sous le genou qui plie. */
const auPlusLeve = ({ semelle, cheville }: Jambe, H: number): number => Math.asin(Math.min(1, (0.26 * H) / Math.max(1, semelle[1] - cheville[0])));
/** Celui du pied `i` de `corps`. */
export const talonLeve = (corps: Corps, i: 0 | 1): number => (corps.jambes ? auPlusLeve(jambesJouees(corps)[i], -corps.hanche) : Math.PI / 2);
/** Où passe en l'air, à `v` de sa foulée, le pied `i` d'un `corps` qui court, sa hanche descendue de `descend` : le talon monte derrière lui, le
 *  genou passe haut, puis la jambe se tend vers le sol, le pied d'équerre au tibia. */
function enVol(corps: Corps, i: 0 | 1, v: number, descend: number): Required<Appui> {
  const J = jambesJouees(corps)[i], court = corps.robe ? 0.8 : 1;
  const cuisse = (v < 0.72 ? 0.3 - 0.7 * Math.cos((Math.PI * v) / 0.72) : 1 - 0.55 * adoucie((v - 0.72) / 0.28)) * court, plie = (0.3 + 1.35 * Math.sin(Math.PI * v ** 0.85)) * court, tibia = cuisse - plie;
  const [a, b] = osDe(J), angle = Math.min(-tibia + 0.12, (talonLeve(corps, i) + 0.3) * (1 - 0.8 * adoucie(v))), plante = rotation(angle, J.cheville, J.cheville);
  const x = ecartDeHanche(corps, i) + a * Math.sin(cuisse) + b * Math.sin(tibia), y = J.hanche[1] + descend + a * Math.cos(cuisse) + b * Math.cos(tibia);
  return { x: x - J.cheville[0] + (J.semelle[0] + J.semelle[1]) / 2, leve: Math.max(0.13 * -corps.hanche * Math.sin(Math.PI * v), J.cheville[1] - Math.max(...J.semelle.map((X) => plante([X, J.sol])[1])) - y), angle };
}
/** La part d'une foulée que chaque pied passe au sol, au pas puis à la course. */
const AU_SOL = [0.6, 0.25] as const;
/** Ce qui sépare encore, de trois quarts, les deux pieds de qui marche presque sur une ligne, en part de leur écart debout. */
const SUR_UNE_LIGNE = 0.6;
/** La part de son vol où un pied perd la vitesse du sol qu'il quitte, et reprend celle du sol où il se pose. */
const ELAN_DU_PIED = 0.035;
/** Ce que posent les pieds de `corps` vu de profil, et où se tient son bassin : un pied au sol n'y glisse pas, l'autre passe
 *  d'un arc, et le bassin monte au pas sur la jambe qui porte, plonge puis s'envole à la course. */
function foulee(corps: Corps, { marche, plie = 0, bassin = [0, 0] }: Allure): { appuis: [Appui, Appui]; bassin: Point } {
  const H = -corps.hanche, m = marche?.ampleur ?? 0, r = course(corps, marche), p = phaseDe(corps, marche), sol = entre(AU_SOL[0], AU_SOL[1], r), avance = sol * pasDe(corps, r) * m;
  /** Vers 1 quand un pied porte à l'aplomb du corps. */
  const porte = Math.cos(2 * (p - Math.PI / 2 - Math.PI * sol)), bas = 1 - Math.sqrt(1 - Math.min(0.5, avance / H) ** 2), descend = bassin[1] + H * (m * entre(bas * (0.54 - 0.4 * porte), 0.105 + 0.095 * porte, r) + 0.3 * plie);
  const pied = (i: 0 | 1): Appui => {
    const u = tours(p + (i ? 0 : Math.PI) - Math.PI / 2), x0 = piedDebout(corps, i) * (corps.epaules ? entre(1, SUR_UNE_LIGNE, m * (1 - r)) : 1), leve = talonLeve(corps, i), pousse = entre(0.5, 0.85, r) * m;
    /** Où le sol emporte un pied, à `w` de son appui : à la course, il se pose presque sous le corps et le quitte loin derrière. */
    const auSol = (w: number): Appui => ({ x: x0 + avance * (1 - 0.18 * r - 2 * w), angle: Math.min(leve, w < 0.18 ? -0.2 * m * (1 - r) * (1 - w / 0.18) : pousse * Math.max(0, (w - 0.62) / 0.38) ** 2) });
    if (u < sol) return auSol(u / sol);
    const v = (u - sol) / (1 - sol), passe = Math.sin(Math.PI * v ** 0.8), suite = (2 * (1 - sol)) / sol, auPas = { x: x0 + avance * (2 * adoucie(v) - 1 - 0.18 * r - suite * v * (1 - v) * (1 - 2 * v)), leve: H * m * passe * 0.09, angle: Math.min(leve, entre(pousse, -0.2 * m * (1 - r), adoucie(v)) + (pousse / 0.38) * suite * v * (1 - v) ** 2) };
    if (r <= 0) return auPas;
    /** Il quitte le sol et le retrouve à la vitesse du sol, qu'il perd et reprend en l'air. */
    const lance = (e: number) => ((1 - sol) / sol) * ELAN_DU_PIED * (1 - Math.exp(-e / ELAN_DU_PIED)), file = v < 0.5 ? auSol(1 + lance(v)) : auSol(-lance(1 - v));
    const vol = enVol(corps, i, v, descend + droiture(corps)), part = adoucie(borne(Math.min(v, 1 - v) / 0.35)), decolle = Math.sin((Math.PI / 2) * borne(Math.min(v, 1 - v) / 0.35)), a = r * m;
    return { x: entre(auPas.x, entre(file.x, vol.x, part), a), leve: entre(auPas.leve, vol.leve * decolle, a), angle: entre(auPas.angle, entre(file.angle!, vol.angle, part), a) };
  };
  const depart = marche?.depart, pieds = depart?.appuis;
  if (!pieds) return { appuis: [pied(0), pied(1)], bassin: [bassin[0], descend] };
  /** Le pied avant porte dès le départ. Chacun rejoint son cycle en l’air, après avoir quitté le sol. */
  const chemin = marche!.chemin, pas = chemin / pasDe(corps, r), avant = pieds[1].x >= pieds[0].x ? 1 : 0;
  const lance = (i: 0 | 1): Appui => {
    const de = pieds[i], a = pied(i), quitte = Math.max(0, 2 * sol - (i === avant ? 0 : 1));
    const k = adoucie(borne((pas - quitte) / 0.4)), u = adoucie(borne(pas / 0.36));
    return { x: entre(de.x - chemin, a.x, k), leve: entre(de.leve ?? 0, a.leve ?? 0, u), angle: entre(de.angle ?? 0, a.angle ?? 0, u) };
  };
  const k = adoucie(borne(pas / 0.55)), [x, y] = depart.bassin ?? [0, 0];
  return { appuis: [lance(0), lance(1)], bassin: [entre(x, bassin[0], k), entre(y, descend, k)] };
}
/** Le pied arrière ouvre le pas, l'autre suit. Les appuis se prennent dans le repère du sol projeté. */
export function chasseEnArriere(corps: Corps, allure: Allure, depart: Allure, arrivee: Allure, [dx, dy]: Point, u: number, x0: number, x: number): void {
  const de = appuisDe(corps, depart)!, a = appuisDe(corps, arrivee)!, arriere = de[0].x < de[1].x ? 0 : 1;
  const sens = allure.versLaGauche ? -1 : 1, H = -corps.hanche, pas = Math.ceil(Math.hypot(dx, dy) / pasDe(corps, 0));
  const phase = u * pas, n = Math.floor(phase);
  const pied = (i: 0 | 1): Appui => {
    const vol = borne(2 * (phase - n) - (i === arriere ? 0 : 1)), k = (n + adoucie(vol)) / pas;
    return {
      x: entre(de[i].x + sens * x0, a[i].x, k) + sens * ((k - u) * dx - x),
      leve: entre(de[i].leve ?? 0, a[i].leve ?? 0, k) + (u - k) * dy + 0.1 * H * Math.sin(Math.PI * vol),
      angle: entre(de[i].angle ?? 0, a[i].angle ?? 0, k),
    };
  };
  allure.appuis = [pied(0), pied(1)];
  const [bx, by] = allure.bassin!;
  allure.bassin = [bx, by + 0.12 * H * Math.sin(Math.PI * u)];
}

/** Un angle en tours, de 0 à 1. */
const tours = (a: number): number => { const t = a / (2 * Math.PI); return t - Math.floor(t); };
/** Où sont les pieds et le bassin de `corps` vu de profil : à ses appuis, ou là où sa marche les mène. */
const tenue = (corps: Corps, allure: Allure): { appuis?: readonly [Appui, Appui]; bassin?: Point } => (allure.appuis || allure.vue !== 'profil' || !corps.jambes ? allure : foulee(corps, allure));

/** De quelle part de sa longueur s'étend une jambe qui en demande `part` : à `tend` de 0, celle d'un coureur, elle ne se bloque jamais droite. */
const etendue = (part: number, tend: number): number => entre(part < 0.9 ? part : 0.9 + 0.08 * Math.tanh((part - 0.9) / 0.08), Math.min(0.999, part), tend);
/** De combien une cheville plie au plus sous le tibia, en radians. */
const CHEVILLE_PLIEE = 0.8;
/** À quelle hauteur du sol porte un genou, en unités de la jambe. */
const GENOU_AU_SOL = 5.5;
/** De combien la cheville avance quand le pied se lève de `angle` sur ses orteils. */
const surLesOrteils = ({ cheville: [x, y], semelle, sol }: Jambe, angle: number): number => { const [l, h] = [Math.max(...semelle) - x, sol - y]; return l - l * Math.cos(angle) + h * Math.sin(angle); };
/** La jambe `J`, sa hanche en `hanche`, sa semelle posée à l'`appui` : son genou plie vers l'avant. */
function jambeSurAppui(J: Jambe, hanche: Point, { x, leve = 0, angle = 0 }: Appui, tend: number, assise: number, corrections = 0): JambePosee {
  const cheville = chevilleSur(J, { x, leve, angle }), [a, b] = osDe(J);
  const d = Math.max(Math.abs(a - b) + 0.1, (a + b) * etendue(Math.hypot(cheville[0] - hanche[0], cheville[1] - hanche[1]) / (a + b), tend));
  const cuisse0 = Math.atan2(cheville[1] - hanche[1], cheville[0] - hanche[0]) - Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  const auGenou = cuisse0 - Math.atan2(J.genou[1] - J.hanche[1], J.genou[0] - J.hanche[0]), cuisse = rotation(auGenou, J.hanche, hanche), genou = cuisse(J.genou);
  const auTibia = Math.atan2(cheville[1] - genou[1], cheville[0] - genou[0]) - Math.atan2(J.cheville[1] - J.genou[1], J.cheville[0] - J.genou[0]), tibia = rotation(auTibia, J.genou, genou);
  /** Seul le tibia sur l'appui initial commande le talon : le genou qui plie ensuite ne le relève pas une seconde fois. */
  if (!corrections) {
    const appui = assise * (1 - adoucie(leve / (0.08 * (a + b))));
    const manque = Math.min(auTibia - CHEVILLE_PLIEE, auPlusLeve(J, J.sol - J.hanche[1])) - angle;
    if (appui && manque > 0) {
      const talon = angle + appui * manque;
      return jambeSurAppui(J, hanche, { x: x + surLesOrteils(J, talon) - surLesOrteils(J, angle), leve, angle: talon }, tend, assise, corrections + 1);
    }
  }
  /** Un genou posé ne s'enfonce pas : le pied glisse sous lui. */
  const auSol = -(GENOU_AU_SOL - 8 * (1 / assise - 1)) * J.unite;
  if (corrections < 4 && assise && genou[1] - auSol > 0.05) {
    const cote = (os: number, h: number) => Math.sqrt(Math.max(0, os * os - h * h)), devant = cote(a, auSol - hanche[1]), glisse = hanche[0] - cote(b, cheville[1] - auSol) - cheville[0];
    return jambeSurAppui(J, hanche, { x: x + glisse + (glisse > 0 ? -devant : devant), leve, angle }, tend, assise, corrections + 1);
  }
  return { ou: enPlis(J, { ou: cuisse, angle: auGenou }, { ou: tibia, angle: auTibia }, { ou: rotation(angle, J.cheville, tibia(J.cheville)), angle }), sol: 0 };
}
/** Où va la cheville de `J` pour que sa semelle touche le sol à l'appui. */
function chevilleSur(J: Jambe, { x, leve = 0, angle = 0 }: Appui): Point {
  const plante = rotation(angle, J.cheville, J.cheville), bas = Math.max(...J.semelle.map((X) => plante([X, J.sol])[1]));
  return [x + J.cheville[0] - (J.semelle[0] + J.semelle[1]) / 2, J.cheville[1] - bas - leve];
}
/** La part de sa longueur dont une jambe s'écarte au plus de l'aplomb de sa hanche. */
const ECART_DE_JAMBE = 0.86;
/** Où est la cheville de la jambe `i` sous sa hanche, le pied à l'`appui`, et de combien elle s'étend, au plus `etend` fois sa longueur. */
const sousLaHanche = (corps: Corps, i: number, appui: Appui, etend = 1) => { const J = jambesJouees(corps)[i], [x, y] = chevilleSur(J, appui), [a, b] = osDe(J); return { x: x - ecartDeHanche(corps, i), y: y - J.hanche[1], long: (a + b) * etend, repli: Math.abs(a - b) + 0.1 }; };
/** La hauteur d'un bassin en `x` que porte la jambe `j`, tendue à la `part` de sa longueur. */
const tendue = (j: ReturnType<typeof sousLaHanche>, x: number, part: number) => j.y - Math.sqrt(Math.max(0, (j.long * part) ** 2 - (j.x - x) ** 2));
/** Debout, il se tient droit : de combien son bassin monte sur ses jambes, dessinées un peu pliées. */
const droiture = (corps: Corps): number => Math.min(0, ...([0, 1] as const).map((i) => tendue(sousLaHanche(corps, i, { x: piedDebout(corps, i) }), 0, 0.994)));
/** Ce dont le bassin de `corps` quitte sa place debout, entre ses deux pieds et assez bas pour qu'ils tiennent leurs appuis. */
export function bassinPose(donne: Corps, allure: Allure): Point {
  const corps = vuA(donne, allure), { appuis, bassin = [0, 0] } = tenue(corps, allure);
  if (!appuis || !corps.jambes) return bassin;
  /** Le pied d'où part une course retient à peine le bassin, celui qu'elle a quitté du sol ou qui frappe en l'air de moins en moins. */
  const court = course(corps, allure.marche), libre = (3 * court) / -corps.hanche, frappe = (leve: number) => (allure.marche ? 0 : 3 * adoucie(borne((leve / -corps.hanche - 0.3) / 0.25))), jambes = [0, 1].map((i) => sousLaHanche(corps, i, appuis[i], 1 + 0.06 * court + libre * (appuis[i].leve ?? 0) + frappe(appuis[i].leve ?? 0)));
  const [devant, derriere] = [Math.max(...jambes.map((j) => j.x - ECART_DE_JAMBE * j.long)), Math.min(...jambes.map((j) => j.x + ECART_DE_JAMBE * j.long))];
  const x = devant > derriere ? (devant + derriere) / 2 : Math.max(devant, Math.min(derriere, bassin[0]));
  /** Au plus bas, une jambe se replie sur elle-même : son tibia plus court que sa cuisse l'arrête avant. */
  const auPlusBas = Math.min(...jambes.map((j) => (Math.abs(j.x - x) < j.repli ? j.y - Math.sqrt(j.repli ** 2 - (j.x - x) ** 2) : Infinity)));
  /** Qui marche passe d'une jambe à l'autre sans à-coup. */
  const fond = 0.03 * -corps.hanche * (allure.marche?.ampleur ?? 0), auMoins = (a: number, b: number) => (a + b + Math.hypot(a - b, fond)) / 2;
  return [x, jambes.reduce((y, j) => auMoins(y, tendue(j, x, 0.998)), Math.min(bassin[1] + droiture(corps), auPlusBas))];
}
/** La longueur des deux os de `J`, sa cuisse puis son tibia. */
const osDe = (J: Jambe): [number, number] => [Math.hypot(J.genou[0] - J.hanche[0], J.genou[1] - J.hanche[1]), Math.hypot(J.cheville[0] - J.genou[0], J.cheville[1] - J.genou[1])];
/** L'aplomb de la hanche de la jambe `i`, du fond puis du premier plan. */
const ecartDeHanche = (corps: Corps, i: number): number => { if (corps.epaules) return (i ? -0.11 : 0.11) * corps.largeur; const [gauche, droite] = corps.jambes!; return trapu(corps) ? (i ? gauche : droite).hanche[0] * 0.3 : (i ? -1.4 : 1.8) * droite.unite; };

/** Où est, debout, le milieu de la semelle de la jambe `i` vue de profil, du fond puis du premier plan. */
export function piedDebout(donne: Corps, i: 0 | 1): number {
  const corps = donne.deCote ?? donne;
  if (!corps.jambes) return 0;
  const J = jambesJouees(corps)[i];
  return ecartDeHanche(corps, i) + (J.semelle[0] + J.semelle[1]) / 2 - J.hanche[0];
}

/** Les jambes de `corps` vues de profil, celle du fond puis celle du premier plan ; `null` pour un corps qui n'en articule pas.
 *  Un corps large marche sur ses deux jambes dessinées, un autre deux fois sur la même. */
export function jambesDeProfil(donne: Corps, allure: Allure): [loin: JambePosee, pres: JambePosee] | null {
  const corps = donne.deCote ?? donne;
  if (!corps.jambes) return null;
  const appuis = appuisDe(corps, allure)!, [bx, by] = bassinPose(corps, { ...allure, vue: 'profil' }), jambes = jambesJouees(corps);
  /** La cuisse d'une jambe levée haut sort de sous la ceinture. */
  const sous = (i: 0 | 1) => (allure.marche ? 0 : 0.1 * -corps.hanche * adoucie(borne(((appuis[i].leve ?? 0) / -corps.hanche - 0.3) / 0.2)));
  const jambe = (i: 0 | 1) => jambeSurAppui(jambes[i], [ecartDeHanche(corps, i) + bx, jambes[i].hanche[1] + by + sous(i)], appuis[i], allure.appuis ? 1 : 1 - course(corps, allure.marche), allure.assise ?? (allure.appuis ? 1 : 0));
  return [jambe(0), jambe(1)];
}
/** Les appuis d'un `corps` vu de profil à l'`allure` : les siens, ou ceux de sa marche. */
export const appuisDe = (donne: Corps, allure: Allure): readonly [Appui, Appui] | null => { const corps = donne.deCote ?? donne; return corps.jambes ? tenue(corps, { ...allure, vue: 'profil' }).appuis! : null; };
/** Vrai d'un corps aux jambes courtes : un nain, un halfling, un gobelin. */
export const aCourtesJambes = (corps: Corps): boolean => -corps.hanche < 34;
/** Vrai d'un corps trop large pour cacher une jambe derrière l'autre. */
export const trapu = (corps: Corps): boolean => !corps.robe && corps.largeur > 36;
/** Celles de `corps.jambes` que jouent `jambesDeProfil`, dans le même ordre. */
export const jambesJouees = (donne: Corps): [loin: Jambe, pres: Jambe] => { const corps = donne.deCote ?? donne, [g, d] = corps.jambes!; return trapu(corps) ? [d, g] : [d, d]; };

/** De combien le corps monte à chaque pas ; de profil, ses jambes le portent (`bassinPose`). */
export function hauteurDuCorps(corps: Corps, allure: Allure): number {
  if (!corps.bras) {
    const m = allure.marche?.ampleur ?? 0, suspension = adoucie((Math.abs(Math.sin(phaseDe(corps, allure.marche))) - 0.6) / 0.4);
    return Math.min(5, 0.23 * hauteurDesPattes(corps)) * m * suspension;
  }
  if (allure.vue === 'profil' && (corps.deCote ?? corps).jambes) return 0;
  return Math.abs(Math.sin(phaseDe(corps, allure.marche))) * 2.4 * (allure.marche?.ampleur ?? 0);
}

/** Ce que chaque pièce d'une bête tourne à l'`allure`, par le début de son nom : ses pattes au trot, le bas de chacune plié
 *  quand elle passe, sa tête, sa mâchoire et sa queue. */
export function anglesDeLaBete(corps: Corps, { marche, griffe = 0, retardDesHanches = 0, detente = 0, pousseeAuSol = 0, queue = 0, hoche = 0, visage, souffle = 0, plie = 0, bassin = [0, 0] }: Allure): (nom: string) => number {
  const m = marche?.ampleur ?? 0, p = phaseDe(corps, marche), elan = bassin[0] / hauteurDesPattes(corps);
  const couche = adoucie(borne((plie - 0.45) / 0.55));
  const sansCou = !corps.pieces.some((q) => q.nom === 'tete');
  return (nom) => {
    const pli = plie + (/arriere/.test(nom) ? -retardDesHanches : retardDesHanches);
    const loin = /-(loin|droite)(-|$)/.test(nom), f = p + (loin === /arriere|^bras/.test(nom) ? 0 : Math.PI) + (/arriere/.test(nom) ? 0.35 : 0);
    if (/^(jambe|pied)-/.test(nom)) {
      const jambe = nom.startsWith('jambe-');
      const appui = jambe ? entre((loin ? -0.19 : 0.26) * plie - elan * 0.54, loin ? 0.02 : -1.24, couche) : entre(0.44 * plie, loin ? -0.95 : 0.03, couche);
      if (!corps.jambes) return appui + (jambe ? -0.56 * 0.62 * Math.sin(f) : 0.32 * Math.sin(f) + 0.38 * Math.max(0, Math.cos(f + 0.35))) * m;
      const balancier = (loin ? 0.29 : -0.4) - 0.46 * Math.sin(f);
      const pousse = (jambe ? -0.22 : 0.29) * pousseeAuSol * (loin ? 0.64 : 1);
      return pousse + entre(appui, jambe ? balancier : -balancier - (loin ? 0.07 : 0) + 0.32 * Math.max(0, Math.cos(f + 0.6)), m);
    }
    if (/^patte-(avant|arriere)/.test(nom) && !/-bas/.test(nom)) {
      const arriere = /arriere/.test(nom);
      const foulee = sansCou || corps.jambes ? -0.62 * Math.sin(f) : -0.86 * Math.sin(f) + (arriere ? 0.11 : -0.11);
      const pas = foulee * m + (nom === 'patte-avant' ? griffe : 0);
      if (sansCou) return pas + (/arriere/.test(nom) ? -0.55 : -0.88) * couche;
      return pas + (arriere ? 1.17 * pli + 0.96 * elan + detente * (loin ? 0.62 : 1) : -1.36 * pli - 0.54 * elan - detente * (loin ? 0.6 : 0.24));
    }
    if (/^(patte-.*-bas|tibia-)/.test(nom)) return 0.7 * Math.max(0, Math.cos(f + 0.35)) * m + 0.44 * pli + (/arriere/.test(nom) ? -0.65 : 0.42) * detente;
    if (nom === 'buste') return 0.98 * Math.max(0, elan);
    if (/^bras-/.test(nom)) return (loin ? -0.16 : 0.33) * pousseeAuSol + (corps.jambes ? -0.41 * Math.sin(f - 0.28) : -0.24 * Math.sin(f)) * m + entre(-elan * (loin ? 0.42 : 1.5) + 0.56 * plie, loin ? 0.15 : -1.23, couche);
    if (/^aile/.test(nom)) return 0.12 * Math.sin(p - 0.3) * m + 0.38 * elan - 0.45 * plie;
    if (/^queue/.test(nom)) return (nom === 'queue' ? queue : queue * 0.45) + 0.52 * elan + (corps.jambes ? 0.1 : 0.16) * Math.sin(p + (nom === 'queue' ? 0 : -0.9)) * m + 0.05 * souffle;
    if (/^(cou|tete)(-|$)/.test(nom)) return hoche * (nom.includes('-') ? 0.36 : 0.54) + 0.05 * Math.sin(2 * p) * m;
    return /^machoire(-|$)/.test(nom) ? 0.45 * (visage?.ouvre ?? 0) : 0;
  };
}
