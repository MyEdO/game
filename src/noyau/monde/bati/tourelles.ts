import { sceneMetresPerTile } from '../../../geometry/grid';
import { hash32, seedStream } from '../../../lib/hash';
import { shade } from '../../../lib/ombrage';
import type { Emprise, Scene } from '../scene';
import {
  appliquer,
  boite,
  disjointe,
  emprisesDuBati,
  EPS,
  massesDe,
  normale,
  scal,
  sous,
  versantsParEmprise,
  type Boite,
  type Masse,
  type OpDAngle,
  type PlanDeCoupe,
} from './angles';
import { matiereParee, parer, patine, type AtelierDeBati, type PieceDeBati, type PointDeBati } from './atelier';
import type { EscalierDeTour } from './escaliersDuBati';
import { appareilDe, couleur, G, N, type Plan, W } from './lot';
import { enTerrasse } from './comble';
import type { Menuiserie } from './menuiserie';
import { poserLaFigure } from './pilierNoble';
import type { Point } from '../batiment/plan';
import type { TourelleDeToit } from './tracerEmprise';
import type { Toiture } from './toiture';

type Releve = Pick<Scene, 'metresPerTile' | 'origineDuReleve'>;
const pas = Math.PI / 4;
const SUIE = 0x14110f;
const apotheme = Math.cos(pas / 2);
const profil: Plan[] = [[0, 1.2], [0.16, 0.92], [0.58, 0.41], [0.92, 0.048]];
const conduit: Plan[] = [[0, 1], [0.46, 0.79], [1, 0.62]];
const secteurs = 32;
const calotte = Array.from({ length: 13 }, (_, i): Plan => {
  const t = Math.acos(0.115) * i / 12;
  return [0.68 * Math.sin(t), 1.2 * Math.cos(t)];
});
const lanternon: Plan[] = [
  calotte[calotte.length - 1], [0.691, 0.184], [0.709, 0.16], [0.813, 0.16],
  [0.823, 0.204], [0.862, 0.104], [0.937, 0.025], [0.95, 0.037], [0.963, 0.023], [1, 0.002],
];
/** Les murs d'un fût : la matière et la teinte de leur garni, la teinte de leurs chaînes d'angle s'ils sont de pierre. */
interface MurDuFut { garni: string; teinte: number; taille?: number }
/** Le côté (m) du dé d'une figure pour un mètre de rayon de la tourelle qu'elle coiffe. */
const FIGURE_PAR_RAYON = 0.55;
/** Le lacet (degrés) d'une figure que rien n'oriente. */
const SUD = 180;
type Troncon = { boite: Boite; op: OpDAngle };

const doublureM = 0.045;
/** L'épaisseur d'une coupole ouverte, en part de son rayon, et la teinte de son enduit. */
const JEU_DU_DEDANS = 0.03, ENDUIT_DU_DEDANS = 0xe7d5b9;
const courbes = { poivriere: profil, coupole: calotte, cheminee: conduit };
const courbeDeCoiffe = (t: TourelleDeToit) => courbes[t.coiffe ?? 'poivriere'];
const sousFaceM = (t: TourelleDeToit) => (t.coiffe ?? 'poivriere') === 'poivriere' ? t.futM - doublureM : t.futM;

export function rayonSousCoiffe(t: TourelleDeToit, hauteurM: number): number {
  if (hauteurM <= t.futM) return t.radiusM;
  const fraction = (hauteurM - sousFaceM(t)) / t.flecheM;
  const courbe = courbeDeCoiffe(t);
  for (let i = 1; i < courbe.length; i++) {
    const [y, r] = courbe[i - 1], [Y, R] = courbe[i];
    if (fraction <= Y) return t.radiusM * Math.min(1, r + (R - r) * (fraction - y) / (Y - y));
  }
  return 0;
}

function centre(scene: Releve, tour: TourelleDeToit): Plan {
  const m = sceneMetresPerTile(scene), o = scene.origineDuReleve!;
  return [o.x + tour.x * m, o.z + tour.y * m];
}

/** Anneau extérieur du fût, en mètres du relevé. */
export function octogoneDeTourelle(e: Emprise, scene: Releve, tour: TourelleDeToit): Plan[] {
  const [x, z] = centre(scene, tour);
  return Array.from({ length: 8 }, (_, j): Plan => {
    const a = e.repere!.a + (j - 0.5) * pas;
    return [x + tour.radiusM * Math.cos(a), z + tour.radiusM * Math.sin(a)];
  });
}

/** De combien (m) l'enduit du dedans d'un fût de rayon `r` se retire de ses pans. */
const retraitDuFut = (r: number) => Math.min(0.24, 2 * r * Math.sin(pas / 2) * 0.34);
/** Le rapport du rayon de cet enduit à celui du fût. */
const ratioDuDedans = (r: number) => 1 - retraitDuFut(r) / (r * apotheme);

/** Ce que les coupoles de `e` ouvertes sur la salle ôtent à son plafond. */
export const coupolesOuvertes = (e: Emprise, scene: Releve): Point[][] =>
  (e.batisseur?.type === 'maisonMarchande' ? e.batisseur.tourelles ?? [] : []).filter((t) => t.ouverte)
    .map((t) => octogoneDeTourelle(e, scene, { ...t, radiusM: t.radiusM * ratioDuDedans(t.radiusM) }).map(([x, y]) => ({ x, y })));

/** La porte d'une tourelle, de plain-pied avec sa terrasse. */
export const PORTE_DE_TOURELLE = { largeurM: 0.8, hauteurM: 2.1 };
/** Les tourelles où l'on entre depuis la terrasse de `e` : leur mur en mètres du relevé, le pan de leur porte, tourné vers le milieu de la terrasse, et la hauteur de leur fût. */
export function tourellesDePlainPied(e: Emprise, scene: Scene) {
  const b = e.batisseur;
  if (b?.type !== 'maisonMarchande' || !enTerrasse(b)) return [];
  const { anneau } = emprisesDuBati({ ...scene, emprises: [e] }).get(e.id)!, milieu = [0, 1].map((k) => anneau.reduce((s, p) => s + p[k] / anneau.length, 0));
  return (b.tourelles ?? []).map((tour) => {
    const [x, z] = centre(scene, tour), vers = normales(8, e.repere!.a).map(([u, v]) => (milieu[0] - x) * u + (milieu[1] - z) * v);
    return { contour: octogoneDeTourelle(e, scene, tour).map(([px, py]) => ({ x: px, y: py })), porte: vers.indexOf(Math.max(...vers)), futM: tour.futM };
  });
}

function normales(n: number, angle: number): Plan[] {
  return Array.from({ length: n }, (_, j): Plan => {
    const a = angle + j * 2 * Math.PI / n;
    return [Math.cos(a), Math.sin(a)];
  });
}

function axesDeCoiffe(e: Emprise, tour: TourelleDeToit) {
  const angle = e.repere!.a;
  return tour.coiffe === 'coupole' ? normales(secteurs, angle - pas / 2 + Math.PI / secteurs) : normales(8, angle);
}

/** Hauteurs depuis le plancher des combles, au repère du relevé. Le dernier anneau ferme la coiffe sous le lanternon. */
export function interieurDeTourelle(e: Emprise, scene: Releve, tour: TourelleDeToit) {
  const [x, z] = centre(scene, tour), axes = axesDeCoiffe(e, tour), courbe = courbeDeCoiffe(tour);
  const a = tour.radiusM * Math.cos(Math.PI / axes.length);
  const hauteur = (y: number) => sousFaceM(tour) + y * tour.flecheM;
  const sommet = hauteur(courbe[courbe.length - 1][0]);
  const contour = octogoneDeTourelle(e, scene, tour).map(([x, y]) => ({ x, y }));
  return {
    contour, sommet,
    hauteurLibre(px: number, pz: number) {
      let distance = 0;
      for (const [u, v] of axes) distance = Math.max(distance, (px - x) * u + (pz - z) * v);
      const rayon = distance / a;
      for (let i = 1; i < courbe.length; i++) {
        const [y, r] = courbe[i - 1], [Y, R] = courbe[i];
        if (rayon >= R) return hauteur(y + (Y - y) * (r - rayon) / (r - R));
      }
      return sommet;
    },
  };
}

function troncon(axes: Plan[], x: number, z: number, bas: number, haut: number, r: number, R: number): Troncon {
  const k = Math.cos(Math.PI / axes.length), rayon = Math.max(r, R);
  const pente = k * (r - R) / (haut - bas);
  const plans = axes.map(([u, v]): PlanDeCoupe => [u, pente, v, u * x + v * z + k * r + pente * bas]);
  return {
    boite: { lo: [x - rayon, bas, z - rayon], hi: [x + rayon, haut, z + rayon] },
    op: { oter: [[0, -1, 0, -bas], [0, 1, 0, haut], ...plans] },
  };
}

function coupesUtiles(p: PieceDeBati, troncons: readonly Troncon[]) {
  const b = boite(p.faces.map((f) => f.pts));
  return troncons.filter((t) => !disjointe(b, t.boite)).map((t) => t.op);
}

function volume(e: Emprise, scene: Releve, h: number, tour: TourelleDeToit) {
  const [x, z] = centre(scene, tour), couronne = h + tour.futM;
  const axes = normales(8, e.repere!.a);
  const ops = [troncon(axes, x, z, h, couronne, tour.radiusM, tour.radiusM)];
  function suivre(courbe: Plan[], directions: Plan[]) {
    for (let i = 1; i < courbe.length; i++) {
      const [y, r] = courbe[i - 1], [Y, R] = courbe[i];
      ops.push(troncon(directions, x, z, couronne + y * tour.flecheM, couronne + Y * tour.flecheM, r * tour.radiusM, R * tour.radiusM));
    }
  }
  suivre(courbeDeCoiffe(tour), axesDeCoiffe(e, tour));
  if (tour.coiffe === 'coupole') suivre(lanternon, normales(8, pas / 2));
  return { x, z, axes, ops };
}

/** Les bouches des grandes cheminées rondes de `e`, au repère du relevé. */
export function bouchesDesTourelles(e: Emprise, scene: Releve): PointDeBati[] {
  const b = e.batisseur;
  if (b?.type !== 'maisonMarchande') return [];
  return (b.tourelles ?? []).filter((t) => t.coiffe === 'cheminee').map((t) => {
    const [x, z] = centre(scene, t);
    return [x, b.h + t.futM + t.flecheM, z];
  });
}

/** Une souche, son solin et sa source de fumée se posent ensemble si la tourelle les laisse intacts. */
export function toitureDuLogis(e: Emprise, scene: Releve, toiture: Toiture): Toiture {
  const b = e.batisseur;
  if (b?.type !== 'maisonMarchande' || !b.tourelles?.length) return toiture;
  const coiffes = b.tourelles.map((t) => ({ centre: centre(scene, t), rayon: 1.2 * t.radiusM }));
  const ops = b.cheminee ? b.tourelles.flatMap((t) => volume(e, scene, b.h, t).ops) : [];
  return {
    ...toiture,
    finishRoof(lot) {
      return toiture.finishRoof({ ...lot, coiffes });
    },
    flue(...args: Parameters<Toiture['flue']>) {
      const souche = toiture.flue(...args);
      souche.horsDesTours = (pieces) => !pieces.some((p) => coupesUtiles(p, ops).some((op) => appliquer(p, [op]).otees.length));
      return souche;
    },
  };
}

function coupesDuLogis(p: PieceDeBati, volumes: Masse[]) {
  const b = boite(p.faces.map((f) => f.pts));
  return volumes.filter((m) => !disjointe(b, m.convexe)).map((m) => ({ oter: m.plans }));
}

function horsDuLogis(pieces: readonly PieceDeBati[], volumes: Masse[]) {
  return pieces.flatMap((p) => {
    const ops = coupesDuLogis(p, volumes);
    return ops.length ? appliquer(p, ops).fragments : [p];
  });
}

function doublageDuFut(a: AtelierDeBati, pans: PieceDeBati[], garni: string, volumes: Masse[], x: number, z: number, ratio: number, sol?: number) {
  const debut = a.pieces.length;
  a.base(x, z);
  const dedans = ([u, y, v]: PointDeBati, k = ratio): PointDeBati => [(u - x) * k, y, (v - z) * k];
  for (const p of pans) {
    if (p.faces.length > 1 || p.faces[0].mat !== garni) continue;
    const { pts, uv } = p.faces[0];
    a.face('torchis', ENDUIT_DU_DEDANS, pts.map((q) => dedans(q)).reverse(), 1, 1, 0, 0, [...uv].reverse());
    for (const [j, u] of pts.entries()) {
      const v = pts[(j + 1) % pts.length];
      if (Math.hypot(u[0] - v[0], u[2] - v[2]) < 0.001) continue;
      const auPalier = sol !== undefined && Math.abs(u[1] - sol) < EPS && Math.abs(v[1] - sol) < EPS;
      const surRampant = volumes.some(({ plans }) => plans.some((plan) =>
        plan[1] > 0 && Math.abs(scal(plan, u) - plan[3]) < EPS && Math.abs(scal(plan, v) - plan[3]) < EPS)
        && plans.every((plan) => Math.max(scal(plan, u), scal(plan, v)) <= plan[3] + EPS));
      if (!auPalier && !surRampant) continue;
      if (!auPalier) a.face('oak', W, [dedans(u, 1), dedans(v, 1), dedans(v), dedans(u)], 0.13, Math.hypot(...sous(u, v)) / 2);
      const gauche = dedans(u), droite = dedans(v);
      if (auPalier) {
        gauche[1] -= 0.053;
        droite[1] -= 0.053;
      }
      a.rod(gauche, droite, 0.105, 0.105, W, 'oak');
    }
  }
  return a.pieces.slice(debut);
}

function dormant(a: AtelierDeBati, r: number, appui: number, naissance: number, retrait: number, ratio: number, echelle: number) {
  const teinte = 0x865637, ep = 0.075 * echelle, saillie = 0.036 * echelle;
  const R = r * ratio, avant = -retrait - saillie;
  const point = (j: number, rayon: number, z: number): PointDeBati => {
    const hauteur = z <= -retrait ? r + (rayon - R) : rayon;
    return [rayon * Math.cos(j * Math.PI / 7), naissance + hauteur * Math.sin(j * Math.PI / 7), z];
  };
  for (const s of [-1, 1]) {
    const hauteur = naissance - appui;
    a.face('oak', teinte, [[s * r, appui, -0.02 * echelle], [s * r, naissance, -0.02 * echelle],
      [s * R, naissance, avant], [s * R, appui, avant]], hauteur / 2, retrait / 2);
    a.box(s * (R + ep / 2), appui + hauteur / 2, avant + saillie / 2, ep, hauteur, saillie, 'oak', teinte);
  }
  for (let j = 0; j < 7; j++) {
    const segment = (r0: number, z0: number, r1: number, z1: number) =>
      a.face('oak', teinte, [point(j, r0, z0), point(j + 1, r0, z0), point(j + 1, r1, z1), point(j, r1, z1)], 0.11, 0.05);
    segment(r, -0.025 * echelle, R, avant);
    segment(R, avant, R + ep, avant);
    segment(R + ep, avant, R + ep, -retrait);
  }
  a.box(0, appui - 0.017 * echelle, -retrait / 2 - saillie, 2 * R + 2.8 * ep, 0.067 * echelle, retrait + 2 * saillie, 'oak', 0xb17c48);
}

/** Un pan du fût, large de `largeur` : de pans de bois garnis d'enduit, ou de pierre sous ses chaînes d'angle quand `mur.taille`. */
function panDuFut(a: AtelierDeBati, menuiserie: Menuiserie, h: number, hauteur: number, largeur: number, mur: MurDuFut, graine: number, combles: Masse[], retrait: number, ratio: number, sol?: number, sansFenetres?: boolean, porte?: boolean) {
  const { box, rod, panel, face } = a, { garni, teinte } = mur, [chaine, tonDeChaine] = mur.taille === undefined ? ['oak', W] as const : ['ashlar', mur.taille] as const;
  const demi = largeur / 2, bois = Math.min(0.115, largeur * 0.14);
  const remplissage = (x: number, y: number, l: number, H: number) => panel(garni, teinte, x, y, 0, l, H, l / 2, H / 2);
  function* baies() {
    if (sol !== undefined) {
      const haut = Math.min(sol + 2.26, h + hauteur - bois - 0.11);
      for (const seuil of [0.75, 0.95, 1.15, 1.35]) {
        const appui = sol + seuil;
        if (haut - appui < 0.55) break;
        yield { haut, appui };
      }
      return;
    }
    const appuiInitial = h + hauteur * 0.30;
    const sommet = h + Math.min(hauteur * 0.86, hauteur - bois - 0.11);
    for (const proportion of [0.52, 0.43, 0.35, 0.28, 0.22, 0.17, 0.12, 0]) {
      const haut = proportion === 0.52 ? h + hauteur * 0.82 : sommet;
      const appui = proportion === 0.52 ? appuiInitial : haut - Math.max(0.55, hauteur * proportion);
      yield { haut, appui };
      if (hauteur * proportion <= 0.55) break;
    }
  }
  function baieEntiere() {
    for (const { haut, appui } of baies()) {
      const r = Math.min(0.44, largeur * 0.285, (haut - appui) * (sol === undefined ? 0.35 : 0.44));
      const milieu = (haut + appui) / 2, echelle = Math.min(1, (largeur - 2 * r) / 0.435);
      const debut = a.pieces.length;
      menuiserie.fenetreCintree(0, milieu, -0.118, 2 * r / echelle, (haut - appui) / echelle, 0x68442d, graine, undefined);
      const fenetre = a.pieces.slice(debut);
      if (echelle < 1) {
        const origine = a.pt(0, milieu, 0);
        for (const p of fenetre) for (const f of p.faces) for (const q of f.pts)
          for (let k = 0; k < 3; k++) q[k] = origine[k] + (q[k] - origine[k]) * echelle;
      }
      dormant(a, r, appui, haut - r, retrait, ratio, echelle);
      if (!a.pieces.slice(debut).some((p) => coupesDuLogis(p, combles).some((op) => appliquer(p, [op]).otees.length)))
        return { debut, appui, naissance: haut - r, r };
    }
  }
  if (porte) {
    const debut = a.pieces.length, { largeurM, hauteurM } = PORTE_DE_TOURELLE, joue = (largeur - largeurM) / 2, pierre = mur.taille ?? teinte;
    for (const s of [-1, 1]) {
      remplissage(s * (largeurM + joue) / 2, h, joue, hauteurM);
      box(s * (largeurM / 2 + 0.03), h + hauteurM / 2, -retrait / 2, 0.06, hauteurM, retrait + 0.08, chaine, pierre);
    }
    remplissage(0, h + hauteurM, largeur, hauteur - hauteurM);
    box(0, h + hauteurM + 0.1, -retrait / 2, largeurM + 0.24, 0.2, retrait + 0.12, chaine, pierre);
    box(0, h + hauteur - bois / 2, 0, largeur, bois, bois * 1.4, chaine, tonDeChaine);
    return a.pieces.slice(debut);
  }
  const baie = sansFenetres ? undefined : baieEntiere();
  const appui = baie?.appui ?? h + hauteur * 0.30;
  const montants = a.pieces.length;
  box(-demi, h + hauteur / 2, 0, bois, hauteur, bois * 1.25, chaine, tonDeChaine);
  for (const y of [h + bois / 2, appui - bois / 2, h + hauteur - bois / 2])
    box(0, y, 0, largeur, bois, bois * 1.4, chaine, tonDeChaine);
  if (!baie) {
    remplissage(0, h, largeur, hauteur);
    return a.pieces.slice(montants);
  }
  const { debut, naissance, r } = baie;
  remplissage(0, h, largeur, appui - h);
  for (const s of [-1, 1]) {
    remplissage(s * (demi + r) / 2, appui, demi - r, h + hauteur - appui);
    if (mur.taille === undefined) rod([0, h + bois, 0.012], [s * (demi - bois / 2), appui - bois, 0.012], bois * 0.65, bois, W);
  }
  const arc = (j: number): PointDeBati => [r * Math.cos(j * Math.PI / 7), naissance + r * Math.sin(j * Math.PI / 7), 0];
  for (let j = 0; j < 7; j++) {
    const p = arc(j), q = arc(j + 1);
    face(garni, teinte, [q, p, [p[0], h + hauteur, 0], [q[0], h + hauteur, 0]], 1, 1, 0, 0,
      [q, p, [p[0], h + hauteur], [q[0], h + hauteur]].map(([u, y]) => [u / 2, y / 2]));
  }
  return a.pieces.slice(debut);
}

/** La coupole, et son dedans enduit de la teinte `dedans` quand elle s'ouvre sur la salle. */
function coupole(atelier: AtelierDeBati, angle: number, couronne: number, r: number, fleche: number, metal?: string, dedans?: number) {
  const { face, cyl, rod } = atelier;
  const plaques = metal ? [0.96, 0.92, 1, 1.05, 0.89].map((k) => couleur(shade(metal, k))) : [0x4d6152, 0x46594c, 0x4a5d50, 0x536656, 0x5c5a43];
  const [creux, arete] = metal ? [0.5, 1.2].map((k) => couleur(shade(metal, k))) : [0x33423a, 0x768a72];
  const azimut = (j: number) => angle - pas / 2 + j * 2 * Math.PI / secteurs;
  const point = (a: number, [y, rayon]: Plan, relief = 0): PointDeBati => [
    r * rayon * Math.cos(a) * (1 + relief), couronne + fleche * y * (1 + relief), r * rayon * Math.sin(a) * (1 + relief),
  ];
  // ulric.js — dome
  for (let j = 0; j < secteurs; j++) {
    const a = azimut(j), b = azimut(j + 1);
    const sommet = calotte[calotte.length - 1];
    face('iron', 0x52444a, [point(b, sommet), point(a, sommet), [0, couronne + fleche * sommet[0], 0]]);
    if (j % 4 === 0) {
      const bord = (k: number) => point(azimut(j + k), calotte[0]);
      for (let k = 1; k < 4; k++) face('iron', 0x52444a, [bord(0), bord(k), bord(k + 1)]);
    }
    for (let i = 1; i < calotte.length; i++) {
      const bas = calotte[i - 1], haut = calotte[i];
      face('iron', plaques[(j + 3 * i) % plaques.length], [point(b, bas), point(a, bas), point(a, haut), point(b, haut)],
        0.29, 0.29, j * 0.29, i * 0.29);
      if (dedans !== undefined) face('torchis', dedans, [point(a, bas, -JEU_DU_DEDANS), point(b, bas, -JEU_DU_DEDANS), point(b, haut, -JEU_DU_DEDANS), point(a, haut, -JEU_DU_DEDANS)], 0.6, 0.6, j * 0.6, i * 0.6);
      if (j % 2 !== 0) continue;
      const saillie = (p: Plan) => point(a, p, Math.min(0.02, 1.2 / p[1] - 1));
      for (const s of [-1, 1]) {
        const pied = (p: Plan) => point(a + s * 0.022, p, -0.003);
        const pts = [pied(bas), saillie(bas), saillie(haut), pied(haut)];
        face('iron', s < 0 ? creux : arete, s < 0 ? pts.reverse() : pts, 0.18, 0.44);
      }
    }
  }
  for (let i = 1; i < lanternon.length; i++) {
    const [y, rayon] = lanternon[i - 1], [Y, R] = lanternon[i];
    const bas = couronne + y * fleche, haut = couronne + Y * fleche;
    if (i === 3) {
      const largeur = r * 0.026;
      for (let j = 0; j < 8; j++) {
        const x = r * 0.138 * Math.cos(j * pas), z = r * 0.138 * Math.sin(j * pas);
        rod([x, bas, z], [x, haut, z], largeur, largeur, 0xb29b78, 'iron');
      }
    } else cyl(0, bas, 0, r * rayon, haut - bas, 'iron', i >= 7 ? G : 0x574855, r * R, 8);
  }
}

interface PalierDeTour { tour: EscalierDeTour; sol: number; hauteurRampe: number }

function balustrade(a: AtelierDeBati, { tour, sol, hauteurRampe }: PalierDeTour) {
  const { contour } = tour;
  a.base(0, 0);
  for (const [j, p] of contour.entries()) {
    const q = contour[(j + 1) % contour.length];
    const n = Math.min(24, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 0.62));
    for (let k = 0; k < n; k++) {
      const x = p.x + (q.x - p.x) * k / n, z = p.y + (q.y - p.y) * k / n;
      const ep = k ? 0.052 : 0.092;
      a.box(x, sol + hauteurRampe / 2, z, ep, hauteurRampe, ep, 'oak', W);
    }
    for (const y of [sol - 0.075, sol + hauteurRampe / 2, sol + hauteurRampe]) {
      a.rod([p.x, y, p.y], [q.x, y, q.y], y < sol ? 0.15 : 0.074, 0.082, W, 'oak');
    }
  }
}

export function poserLesTourelles(scene: Scene, pieces: PieceDeBati[], atelier: AtelierDeBati, menuiserie: Menuiserie, paliers: readonly PalierDeTour[]): PieceDeBati[] {
  const maisons = (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'maisonMarchande' && e.batisseur.tourelles?.length);
  if (!maisons.length) return pieces;
  const emprises = emprisesDuBati({ ...scene, emprises: maisons });
  const versants = versantsParEmprise(pieces);
  const coupes = new Map<string, Troncon[]>(), ajouts: PieceDeBati[] = [];
  const ajouter = (posees: readonly PieceDeBati[]) => { for (const p of posees) ajouts.push(p); };
  const { base, rod } = atelier;
  for (const e of maisons) {
    const b = e.batisseur;
    if (b?.type !== 'maisonMarchande' || !b.tourelles) continue;
    const contour = emprises.get(e.id)!, h = b.h;
    const murs = massesDe({ ...contour, h: h + 0.01 }, []);
    const combles = massesDe({ ...contour, h: h - 0.01 }, versants.get(e.id) ?? []).slice(murs.length);
    const ops: Troncon[] = [], dePlainPied = tourellesDePlainPied(e, scene);
    coupes.set(e.id, ops);
    const { face, cyl } = parer(atelier, b.parement);
    const pierre = couleur(b.pierre), appareil = b.ossatureBois ? undefined : appareilDe(b.genre);
    const mur: MurDuFut = appareil ? { garni: appareil, teinte: pierre, taille: couleur(shade(b.pierre, 1.08)) } : { garni: 'mortar', teinte: couleur(b.enduit) };
    for (const [indice, tour] of b.tourelles.entries()) {
      const palier = paliers.find((p) => p.tour.emprise === e.id && p.tour.indice === indice);
      const { radiusM: r, futM, flecheM } = tour;
      const { x, z, axes, ops: decoupes } = volume(e, scene, h, tour);
      const couronne = h + futM;
      const anneau = octogoneDeTourelle(e, scene, tour);
      const sommet = (j: number, y: number, rayon: number): PointDeBati => {
        const [u, v] = anneau[j % 8];
        return [(u - x) * rayon / r, y, (v - z) * rayon / r];
      };
      const bande = (y: number, Y: number, bas: number, haut: number, mat: string, teinte: number, fil?: number) => {
        const l = 2 * Math.sin(pas / 2) / 2.4, v = Math.hypot(Y - y, haut - bas) / 2.4;
        for (let j = 0; j < 8; j++) {
          face(mat, teinte, [sommet(j + 1, y, bas), sommet(j, y, bas), sommet(j, Y, haut), sommet(j + 1, Y, haut)],
            1, 1, 0, 0, [[-bas * l / 2, 0], [bas * l / 2, 0], [haut * l / 2, v], [-haut * l / 2, v]]);
          if (fil !== undefined) {
            const f = atelier.pieces[atelier.pieces.length - 1].faces[0];
            f.pts.reverse();
            f.uv = [[-haut * l / 2, fil + v], [haut * l / 2, fil + v], [bas * l / 2, fil], [-bas * l / 2, fil]];
          }
        }
      };

      atelier.rattacher(e.id, null, 'masse');
      base(x, z);
      const debut = atelier.pieces.length;
      if (!tour.ouverte) {
        const retombee = Math.min(1.7, r * 1.16, h * 0.45);
        const assises = [[0, 1], [0.09, 1.07], [0.15, 1.07], [0.19, 0.94], [0.34, 0.91],
          [0.39, 0.83], [0.72, 0.53], [0.79, 0.53], [0.84, 0.4], [1, 0.22], [1, 0]];
        for (let i = 1; i < assises.length; i++) {
          const [y, bas] = assises[i], [Y, haut] = assises[i - 1];
          bande(h - retombee * y, h - retombee * Y, r * bas, r * haut, i === 6 ? 'fieldstone' : 'stone', pierre);
        }
        for (let j = 0; j < 8; j++) {
          const p = sommet(j, h, r), q = sommet(j + 1, h, r);
          face('worn', 0xb28b62, [[0, h, 0], q, p], 1, 1, 0, 0, [[0, 0], [q[0] / 2.8, q[2] / 2.8], [p[0] / 2.8, p[2] / 2.8]]);
        }
      }
      ajouter(horsDuLogis(atelier.pieces.slice(debut), murs));

      ops.push(...decoupes);
      const sol = palier?.sol;
      const passage = sol === undefined ? combles : combles.map((m): Masse => ({
        ...m, plans: [...m.plans, [0, 1, 0, sol]],
      }));
      if (tour.coiffe === 'cheminee') {
        const conduitM = atelier.pieces.length;
        base(x, z);
        const cordon = (y: number, rayon: number, haut: number, saillie: number) => {
          const R = rayon + saillie;
          bande(y, y, rayon, R, 'stone', pierre);
          bande(y, y + haut, R, R, 'stone', pierre);
          bande(y + haut, y + haut * 1.5, R, rayon - 0.01, 'stone', pierre);
        };
        bande(h, couronne, r, r, 'fieldstone', pierre);
        bande(h, couronne, r * 0.93, r * 0.93, 'stone', SUIE, 0);
        const suie = [1, 0.84, 0.6].map((k) => couleur(shade(b.pierre, k)));
        for (let i = 1; i < conduit.length; i++) {
          const [y, bas] = conduit[i - 1], [Y, haut] = conduit[i];
          bande(couronne + y * flecheM, couronne + Y * flecheM, r * bas, r * haut, 'fieldstone', suie[i]);
          bande(couronne + y * flecheM, couronne + Y * flecheM, r * bas * 0.93, r * haut * 0.93, 'stone', SUIE, 0);
          cordon(couronne + y * flecheM - 0.12, r * bas, 0.2, 0.09);
        }
        if (tour.couleurDeCoiffe) {
          // Une jupe de métal à côtes rejette la pluie du pied du conduit sur le toit.
          const metal = couleur(tour.couleurDeCoiffe), pied = couronne - 0.16, col = couronne + 0.3 * flecheM, evase = r * 1.22, serre = r * 0.98;
          bande(pied, col, evase, serre, 'iron', metal);
          bande(pied, pied, r, evase, 'iron', patine(metal, 0.5));
          for (const [y, R] of [[pied + 0.05, evase], [col, serre]]) bande(y - 0.07, y + 0.07, R + 0.045, R + 0.035, 'iron', patine(metal, 0.8));
          for (let j = 0; j < 8; j++) for (const part of [0, 0.5]) {
            const au = (y: number, R: number): PointDeBati => { const [p, q] = [sommet(j, y, R), sommet(j + 1, y, R)]; return [p[0] + (q[0] - p[0]) * part, y, p[2] + (q[2] - p[2]) * part]; };
            atelier.rod(au(pied, evase), au(col, serre), 0.07, 0.07, patine(metal, 0.85), 'iron');
          }
        }
        const levre = r * conduit[conduit.length - 1][1], sommetM = couronne + flecheM, bord = 0.13 * r + 0.06;
        bande(sommetM - 0.42, sommetM - 0.2, levre, levre + bord, 'stone', suie[1]);
        bande(sommetM - 0.2, sommetM, levre + bord, levre + bord, 'stone', suie[1]);
        bande(sommetM, sommetM, levre + bord, levre * 0.78, 'stone', suie[2]);
        bande(sommetM - 0.5, sommetM, levre * 0.78, levre * 0.78, 'stone', SUIE, 0);
        for (let j = 0; j < 8; j++)
          face('stone', SUIE, [[0, sommetM - 0.5, 0], sommet(j + 1, sommetM - 0.5, levre * 0.78), sommet(j, sommetM - 0.5, levre * 0.78)]);
        ajouter(horsDuLogis(atelier.pieces.slice(conduitM), passage));
        continue;
      }
      const largeurPan = 2 * r * Math.sin(pas / 2);
      const retrait = retraitDuFut(r), ratio = ratioDuDedans(r);
      const pans = axes.flatMap(([u, v], j) => {
        base(x + r * apotheme * u, z + r * apotheme * v, Math.atan2(-u, v));
        return panDuFut(parer(atelier, b.parement), menuiserie, h, futM, largeurPan, mur, e.graine + j, combles, retrait, ratio, sol, b.sansFenetres, j === dePlainPied[indice]?.porte);
      });
      const visibles = horsDuLogis(pans, passage).filter((p) => {
        if (p.forme === 'lame') return true;
        const face = p.faces[0], n = normale(face.pts);
        return p.faces.some((f) => f.pts.some((q) => Math.abs(scal(n, sous(q, face.pts[0]))) > EPS));
      });
      ajouter([...visibles, ...doublageDuFut(atelier, visibles, matiereParee(mur.garni, b.parement), passage, x, z, ratio, sol)]);
      if (palier) {
        const p = palier.tour.contour[0];
        if (palier.sol >= couronne || Math.hypot(p.x - x, p.y - z) < r - 0.001) {
          const debutGarde = atelier.pieces.length;
          balustrade(atelier, palier);
          ajouter(atelier.pieces.slice(debutGarde));
        }
      }
      const coiffe = atelier.pieces.length;
      base(x, z);
      bande(couronne, couronne, r * ratio, r, tour.ouverte ? 'ashlar' : 'oak', tour.ouverte ? pierre : W);
      bande(couronne - 0.09, couronne, r, 1.2 * r, mur.taille === undefined ? 'oak' : 'ashlar', mur.taille ?? W);
      if (tour.couronnement) {
        base(x, z, Math.PI * ((tour.lacetDeLaFigure ?? SUD) / 180 - 1));
        poserLaFigure(atelier, tour.couronnement, couronne + flecheM, FIGURE_PAR_RAYON * r, pierre);
        base(x, z);
      }
      if (tour.coiffe === 'coupole') {
        coupole(atelier, e.repere!.a, couronne, r, flecheM, tour.couleurDeCoiffe, tour.ouverte ? ENDUIT_DU_DEDANS : undefined);
        ajouter(horsDuLogis(atelier.pieces.slice(coiffe), passage));
        continue;
      }
      const couverture = tour.couleurDeCoiffe ?? b.couleurDuToit;
      const tons = [0.8, 0.88, 0.94, 1, 1.05, 1.12, 1.22].map((k) => couleur(shade(couverture, k)));
      const fond = couleur(shade(couverture, 0.46)), chant = couleur(shade(couverture, 0.55));
      const graine = hash32(e.graine, tour.x, tour.y);
      let rang = 0, fil = 0;
      const bardeaux = (y: number, Y: number, bas: number, haut: number) => {
        const rangs = Math.min(32, Math.max(1, Math.round(Math.hypot(Y - y, bas - haut) / 0.37)));
        const hauteur = (Y - y) / rangs, retrait = (bas - haut) / rangs;
        for (let k = 0; k < rangs; k++, rang++) {
          const pied = y + hauteur * k, tete = pied + hauteur;
          const R = bas - retrait * k, S = R - retrait;
          const n = Math.min(32, Math.max(1, Math.round(2 * R * Math.sin(pas / 2) / 0.34)));
          const decalage = n > 1 && rang % 2 ? 0.5 : 0;
          const ressaut = Math.min(0.054, R * 0.095, hauteur * 0.2);
          for (let j = 0; j < 8; j++) {
            const p = sommet(j + 1, 0, 1), q = sommet(j, 0, 1);
            const point = (u: number, H: number, rayon: number): PointDeBati =>
              [(p[0] + (q[0] - p[0]) * u) * rayon, H, (p[2] + (q[2] - p[2]) * u) * rayon];
            const hasard = seedStream(hash32(graine, rang, j));
            for (let tuile = 0; tuile < n + decalage; tuile++) {
              const u = (Math.max(0, tuile - decalage) + 0.022) / n;
              const v = (Math.min(n, tuile + 1 - decalage) - 0.022) / n;
              const coin = (v - u) * (0.12 + hasard() * 0.09);
              const debord = 0.055 + hasard() * 0.085;
              const saillie = ressaut * (0.8 + hasard() * 0.35);
              const basTuile = pied - hauteur * debord, rayon = R + saillie + (retrait + saillie - 0.004) * debord;
              const gauche = point(u + coin, basTuile, rayon), droite = point(v - coin, basTuile, rayon);
              const ton = tons[Math.floor(hasard() * tons.length)];
              const U = hasard(), V = hasard(), du = 0.14 * n * (v - u), coupe = du * coin / (v - u);
              face('roof', ton, [gauche, droite, point(v, pied, R + saillie),
                point(v, tete, S + 0.004), point(u, tete, S + 0.004), point(u, pied, R + saillie)],
                1, 1, 0, 0, [[U + coupe, V], [U + du - coupe, V], [U + du, V + 0.016],
                  [U + du, V + 0.16], [U, V + 0.16], [U, V + 0.016]]);
              face('roof', chant, [droite, gauche, point(u + coin, basTuile, rayon - saillie),
                point(v - coin, basTuile, rayon - saillie)], du, 0.02);
            }
          }
        }
      };
      for (let i = 1; i < profil.length; i++) {
        const y = couronne + profil[i - 1][0] * flecheM, Y = couronne + profil[i][0] * flecheM;
        const bas = profil[i - 1][1] * r, haut = profil[i][1] * r;
        bande(y, Y, bas, haut, 'roof', fond);
        bande(y - doublureM, Y - doublureM, bas, haut, 'worn', 0x594634, fil);
        fil += Math.hypot(Y - y, haut - bas) / 2.4;
        bardeaux(y, Y, bas, haut);
        const largeur = Math.min(0.023, r * 0.022);
        for (let j = 0; j < 8; j++)
          rod(sommet(j, y, bas + largeur * 0.4), sommet(j, Y, haut + largeur * 0.4), largeur, largeur, 0x594c40, 'iron');
      }
      const pointe = couronne + 0.92 * flecheM, epi = 0.08 * flecheM;
      const tige = Math.min(0.022, r * 0.016, epi * 0.07);
      cyl(0, pointe, 0, r * 0.048, epi * 0.16, 'iron', N, tige * 1.4, 8);
      cyl(0, pointe + epi * 0.16, 0, tige, epi * 0.39, 'iron', N, tige, 8);
      cyl(0, pointe + epi * 0.42, 0, tige, epi * 0.1, 'iron', 0x997449, tige * 2.4, 8);
      cyl(0, pointe + epi * 0.52, 0, tige * 2.4, epi * 0.1, 'iron', 0x997449, tige, 8);
      cyl(0, pointe + epi * 0.62, 0, tige, epi * 0.38, 'iron', N, 0.002, 8);
      ajouter(horsDuLogis(atelier.pieces.slice(coiffe), passage));
    }
  }
  const resultat: PieceDeBati[] = [];
  for (const p of pieces) {
    const ops = coupes.get(p.emprise);
    if (!ops || !p.faces.some((f) => f.pts.some((q) => q[1] > emprises.get(p.emprise)!.h))) resultat.push(p);
    else {
      const utiles = coupesUtiles(p, ops);
      if (utiles.length) resultat.push(...appliquer(p, utiles).fragments);
      else resultat.push(p);
    }
  }
  return resultat.concat(ajouts);
}
