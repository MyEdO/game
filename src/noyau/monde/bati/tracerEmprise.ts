/** Tracé en cases du plan de la scène. Seuls le repère du bâti et les sommets des pans sont en mètres. */
import { z } from 'zod';
import earcut from 'earcut';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../../data/schemas/catalogue/references';
import { champsDesValeursDeMaison, empriseSchema } from '../../../data/schemas/grammaire/bati';
import { libellesDesValeursDeMonument, type VolumeDeMonument } from '../../../data/schemas/grammaire/monument';
import { champsDuTerrain, refusDesCourbes, type ListeDuTerrain } from '../../../data/schemas/grammaire/terrain';
import {
  aireCommune,
  aireOrientee,
  carreDeLaDistanceAuSegment,
  contourDuNiveau,
  contourSeCroise,
  coupeSelonLEcart,
  dansLeContour,
} from '../../../geometry/contour';
import { planDuPan, tDuPlan } from '../../../geometry/planDePan';
import { t } from '../../../i18n';
import { hash32 } from '../../../lib/hash';
import type { Emprise } from '../scene';
import { emprisesDuBati } from './angles';
import { atelierDeBati } from './atelier';
import { liaisonsDePortails } from './clotures';
import type { MaisonMarchande } from './comble';
import { HAUTEUR_RAMPE } from './escaliersDuBati';
import { lotDe } from './lot';
import { versantsAPenteEgale } from './penteEgale';
import { poserVis, profilDeTour } from './visExterieure';

export type PointTrace = { x: number; y: number };
export type RepereTrace = { origineDuReleve: { x: number; z: number }; metresPerTile: number };
export type GuideTrace = 'libre' | 'axe' | 'parallele' | 'perpendiculaire' | 'diagonale';
export type SegmentTrace = [PointTrace, PointTrace];
type Sommet = PointTrace & { t: number };
type Repere = NonNullable<Emprise['repere']>;
const EPS = 1e-8;

/** Valide ce qu'on trace du terrain d'une ville, chaque genre toute la ville ensemble. */
export function verifierLesTraces(traces: Record<ListeDuTerrain, unknown>, cat: Catalogue) {
  const lus = parserSousCatalogue(z.strictObject(champsDuTerrain), traces, cat);
  if (!lus.success) throw lus.error;
  const refus = refusDesCourbes(lus.data.courbesDeNiveau ?? []);
  if (refus) throw new Error(refus);
}

export function lireEmprises(valeur: unknown, rep: RepereTrace, cat: Catalogue): Emprise[] {
  const lecture = parserSousCatalogue(empriseSchema.array(), valeur, cat);
  if (!lecture.success) throw lecture.error;
  const ids = new Set<string>();
  for (const e of lecture.data) {
    if (!e.id.trim()) throw new Error('Une emprise n’a pas d’identifiant.');
    if (ids.has(e.id)) throw new Error('Identifiant d’emprise en double : ' + e.id);
    if (e.batisseur?.type === 'maisonMarchande' && e.batisseur.tourelles?.length) verifierTourelles(e, rep);
    if ((e.batisseur?.type === 'maisonMarchande' && e.batisseur.retraitsDeNiveau?.length) || e.ajouts?.some((p) => p.type === 'portail'))
      verifierLargeurDesPortes(e, rep);
    ids.add(e.id);
  }
  liaisonsDePortails(lecture.data);
  return lecture.data;
}

const distance = (a: PointTrace, b: PointTrace) => Math.hypot(b.x - a.x, b.y - a.y);
const suivant = <T>(points: T[], i: number) => points[(i + 1) % points.length];
const sur = (p: PointTrace, a: PointTrace, b: PointTrace) => carreDeLaDistanceAuSegment(p, a, b) <= EPS ** 2;

function verifierPoint(p: PointTrace) {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) throw new Error('Les coordonnées du point sont invalides.');
}

function verifierContour(points: PointTrace[]) {
  if (points.length < 3) throw new Error('Placez au moins trois sommets.');
  points.forEach(verifierPoint);
  if (points.some((p, i) => distance(p, suivant(points, i)) < EPS)) throw new Error('Deux sommets sont confondus.');
  if (contourSeCroise(points)) throw new Error('Le tracé se croise.');
  if (Math.abs(aireOrientee(points)) < EPS) throw new Error('Le tracé ne délimite aucune surface.');
}

function verifierRepere(rep: RepereTrace) {
  if (![rep.origineDuReleve.x, rep.origineDuReleve.z, rep.metresPerTile].every(Number.isFinite) || rep.metresPerTile <= 0)
    throw new Error('Le repère ou l’échelle de la carte est invalide.');
}

function direction(a: PointTrace, b: PointTrace) {
  verifierPoint(a);
  verifierPoint(b);
  const l = distance(a, b);
  if (l < EPS) throw new Error('Choisissez deux points distincts pour la direction.');
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
}

export function guiderPoint(ancre: PointTrace, brut: PointTrace, mode: GuideTrace, reference?: SegmentTrace): PointTrace {
  verifierPoint(ancre);
  verifierPoint(brut);
  const dx = brut.x - ancre.x, dy = brut.y - ancre.y;
  if (mode === 'libre') return { ...brut };
  if (mode === 'axe') return Math.abs(dx) >= Math.abs(dy) ? { x: brut.x, y: ancre.y } : { x: ancre.x, y: brut.y };
  if (!reference) throw new Error('Sélectionnez un segment de référence.');
  const d = direction(...reference);
  let { x, y } = d;
  if (mode === 'perpendiculaire') {
    x = -d.y;
    y = d.x;
  } else if (mode === 'diagonale') {
    const longitudinal = dx * d.x + dy * d.y, transversal = dy * d.x - dx * d.y;
    const sens = longitudinal * transversal < 0 ? -1 : 1;
    x = (d.x - sens * d.y) * Math.SQRT1_2;
    y = (d.y + sens * d.x) * Math.SQRT1_2;
  }
  const t = dx * x + dy * y;
  return { x: ancre.x + t * x, y: ancre.y + t * y };
}

export function completerParallelogramme(a: PointTrace, b: PointTrace, c: PointTrace): PointTrace {
  const d = { x: a.x + c.x - b.x, y: a.y + c.y - b.y };
  verifierContour([a, b, c, d]);
  return d;
}

function maison(e: Emprise) {
  if (e.batisseur?.type !== 'maisonMarchande' || !e.repere) throw new Error('Sélectionnez une maison à contour éditable.');
  return { bati: e.batisseur, repere: e.repere };
}

export type TourelleDeToit = NonNullable<ReturnType<typeof maison>['bati']['tourelles']>[number];

export function trajetDeVis(e: Emprise, rep: RepereTrace): PointTrace[] {
  const { bati, repere } = maison(e);
  if (!bati.visExterieure) return [];
  const plan = emprisesDuBati({ ...rep, emprises: [e] }).get(e.id)!;
  const { trajet } = poserVis(atelierDeBati(), profilDeTour(plan, repere, bati), HAUTEUR_RAMPE);
  return trajet.map(([x, , z]) => ({
    x: (x - rep.origineDuReleve.x) / rep.metresPerTile,
    y: (z - rep.origineDuReleve.z) / rep.metresPerTile,
  }));
}

export function verifierTourelles(e: Emprise, rep: RepereTrace): void {
  const { tourelles } = maison(e).bati;
  if (!tourelles?.length) return;
  verifierRepere(rep);
  verifierContour(e.contour);
  const m = rep.metresPerTile;
  for (const [i, tour] of tourelles.entries()) {
    verifierPoint(tour);
    if (![tour.rayonM, tour.futM, tour.flecheM].every(Number.isFinite)
        || tour.rayonM < 0.5 || tour.futM < 1.5 || tour.flecheM < 0.5)
      throw new Error('Prévoyez au moins 0,5 m de rayon, 1,5 m de fût et 0,5 m de flèche pour la tourelle.');
    const rayon2 = (tour.rayonM / m) ** 2;
    if (!dansLeContour(tour, e.contour) && !e.contour.some((a, k) =>
      carreDeLaDistanceAuSegment(tour, a, suivant(e.contour, k)) < rayon2))
      throw new Error(`La tourelle ${i + 1} doit recouvrir une partie du bâtiment.`);
    for (let j = 0; j < i; j++) {
      const autre = tourelles[j];
      if (distance(tour, autre) * m < 1.2 * (tour.rayonM + autre.rayonM))
        throw new Error(`Les coiffes des tourelles ${j + 1} et ${i + 1} se chevauchent.`);
    }
  }
}

export function modifierTourelle(e: Emprise, rep: RepereTrace, rang: number, valeur?: TourelleDeToit): Emprise {
  const batisseur = { ...maison(e).bati };
  const tours = batisseur.tourelles?.slice() ?? [];
  if (!Number.isInteger(rang) || rang < 0 || rang > tours.length || (rang === tours.length && valeur === undefined))
    throw new Error('Sélectionnez une tourelle existante ou ajoutez-en une à la suite.');
  if (valeur === undefined) tours.splice(rang, 1);
  else tours[rang] = { ...valeur };
  if (tours.length) batisseur.tourelles = tours;
  else delete batisseur.tourelles;
  const modifiee = { ...e, batisseur };
  verifierTourelles(modifiee, rep);
  return modifiee;
}

function projection(r: Repere, { origineDuReleve: o, metresPerTile: m }: RepereTrace) {
  const c = Math.cos(r.a), s = Math.sin(r.a);
  return {
    carte: (u: number, v: number) => ({ x: (r.x - o.x + c * u - s * v) / m, y: (r.z - o.z + s * u + c * v) / m }),
    local: ({ x, y, t }: Sommet) => {
      const dx = o.x + m * x - r.x, dz = o.z + m * y - r.z;
      return { u: dx * c + dz * s, v: dz * c - dx * s, t };
    },
  };
}

export function segmentsDeToit(e: Emprise, rep: RepereTrace): SegmentTrace[] {
  if (e.batisseur?.type === 'monument' && e.repere) return volumesAuPlan(e.batisseur.volumes, projection(e.repere, rep).carte);
  if (e.batisseur?.type !== 'maisonMarchande') return [];
  verifierRepere(rep);
  const { repere, comble } = lotDe(e, rep);
  const { carte } = projection(repere, rep);
  return comble.lignes().map(({ a, b }) => [carte(a[0], a[2]), carte(b[0], b[2])]);
}

/** Le pourtour de chaque volume d'un monument. */
function volumesAuPlan(volumes: readonly VolumeDeMonument[], carte: (u: number, v: number) => PointTrace): SegmentTrace[] {
  return volumes.flatMap((v) => {
    const a = ((v.a ?? 0) * Math.PI) / 180, [c, s] = [Math.cos(a), Math.sin(a)], pose = ([x, z]: readonly [number, number]) => carte(v.x + c * x - s * z, v.z + s * x + c * z);
    const cadre = (w: number, z0: number, z1: number) => ([[-w / 2, z0], [w / 2, z0], [w / 2, z1], [-w / 2, z1]] as const).map(pose);
    const points = v.type === 'tour' ? Array.from({ length: v.pans }, (_, k) => pose([v.rayonM * Math.sin((k * 2 * Math.PI) / v.pans), v.rayonM * Math.cos((k * 2 * Math.PI) / v.pans)]))
      : v.type === 'arcades' ? cadre(v.travees * v.traveeM, 0, v.saillieM)
      : v.type === 'trompe' ? cadre(v.l / 8, 0, v.l)
      : v.type === 'portail' || v.type === 'etendard' ? cadre(v.w, 0, 1)
      : cadre(v.w, -v.d / 2, v.d / 2);
    return points.map((p, i): SegmentTrace => [p, suivant(points, i)]);
  });
}

/** Le faîte suit l’axe v et partage l’étendue transversale en deux. */
function cadrer(points: PointTrace[], rep: RepereTrace, angle?: number): Repere {
  const o = points[0], m = rep.metresPerTile;
  const long = points.reduce((k, p, i) => distance(p, suivant(points, i)) > distance(points[k], suivant(points, k)) ? i : k, 0);
  const d = direction(points[long], suivant(points, long));
  const a = angle ?? Math.atan2(d.x, -d.y), c = Math.cos(a), s = Math.sin(a);
  const us = points.map((p) => ((p.x - o.x) * c + (p.y - o.y) * s) * m);
  const vs = points.map((p) => ((p.y - o.y) * c - (p.x - o.x) * s) * m);
  const u = (Math.min(...us) + Math.max(...us)) / 2, v = (Math.min(...vs) + Math.max(...vs)) / 2;
  return {
    x: rep.origineDuReleve.x + m * o.x + u * c - v * s, z: rep.origineDuReleve.z + m * o.y + u * s + v * c,
    a, w: Math.max(...us) - Math.min(...us), d: Math.max(...vs) - Math.min(...vs),
  };
}

/** Ce qu'une emprise tracée reprend de son modèle : son style et son bâtisseur. */
export type ModeleDeTrace = Pick<Emprise, 'style' | 'batisseur'>;

export function creerEmprise(id: string, contour: PointTrace[], rep: RepereTrace, modele: ModeleDeTrace): Emprise {
  if (!id.trim()) throw new Error('Donnez un identifiant à l’emprise.');
  verifierRepere(rep);
  verifierContour(contour);
  const points = contour.map(({ x, y }) => ({ x, y }));
  if (aireOrientee(points) < 0) points.reverse();
  if (modele.batisseur?.type === 'cloture') {
    const batisseur = { ...modele.batisseur };
    delete batisseur.portailVers;
    return { id, style: { ...modele.style }, graine: hash32(id), contour: points, batisseur };
  }
  if (modele.batisseur?.type !== 'maisonMarchande') throw new Error('Sélectionnez une maison à contour éditable.');
  const batisseur = { type: modele.batisseur.type, ...valeursDe(modele.batisseur) };
  return { id, style: { ...modele.style }, graine: hash32(id), contour: points, repere: cadrer(points, rep), batisseur };
}

/** La maison `e` coupée en deux mitoyennes le long de `a`-`b`, d'un de ses murs à un autre : celle à droite du trait garde
 *  son id, son nom et sa graine, celle à gauche, au plan vu nord en haut, prend `id` ; chacune en reprend les valeurs. */
export function couperEmprise(e: Emprise, id: string, a: PointTrace, b: PointTrace, rep: RepereTrace): [Emprise, Emprise] {
  const { bati } = maison(e), { label, graine, style, contour, repere: _, batisseur: __, id: ___, ...reste } = e;
  if (Object.keys(reste).length || Object.keys(bati).some((cle) => cle !== 'type' && cle !== 'toit' && !(cle in champsDesValeursDeMaison)))
    throw new Error('Coupez la maison avant de l’orner : retirez d’abord ses ajouts et ses décalages.');
  const tour = aireOrientee(contour) < 0 ? [...contour].reverse() : contour, n = tour.length;
  const [i, j] = [a, b].map((p) => tour.findIndex((q, k) => sur(p, q, suivant(tour, k))));
  if (i < 0 || j < 0) throw new Error('La coupe va d’un mur de la maison à un autre.');
  const part = (p: PointTrace, k: number, q: PointTrace, l: number) => {
    const coins = Array.from({ length: (l - k + n) % n }, (_v, s) => tour[(k + 1 + s) % n]);
    return [p, ...coins, q].filter((s, r, tous) => distance(s, suivant(tous, r)) >= EPS);
  };
  const gauche = part(a, i, b, j), droite = part(b, j, a, i);
  for (const cote of [gauche, droite]) {
    verifierContour(cote);
    if (aireOrientee(cote) < 0) throw new Error('La coupe doit rester à l’intérieur de la maison.');
  }
  const modele: ModeleDeTrace = { style, batisseur: bati };
  return [{ ...creerEmprise(e.id, droite, rep, modele), graine, ...(label !== undefined && { label }) }, creerEmprise(id, gauche, rep, modele)];
}

/** La maison `e` changée en monument : sa masse de pierre et un toit en croupe, à ses mesures et à ses teintes. */
export function enMonument(e: Emprise): Emprise {
  const { bati: { h, rise, pierre, couleurDuToit }, repere } = maison(e), { id, label, style, lieu, graine, contour } = e;
  if (e.ajouts?.length) throw new Error('Retirez les ajouts de la maison avant de la changer en monument.');
  const { w, d } = repere, pose = { x: 0, z: 0 };
  const batisseur: Emprise['batisseur'] = {
    type: 'monument', h, pierre, couleurDuToit, parement: libellesDesValeursDeMonument.parement.neuve, bois: libellesDesValeursDeMonument.bois.neuve,
    volumes: [{ type: 'corps', ...pose, y: 0, w, d, h }, { type: 'croupe', ...pose, y: h, w, d, h: Math.max(rise, 1), faiteW: Math.max(w - d, 0.1 * w), faiteD: 0.1 * d }],
  };
  return { id, ...(label !== undefined && { label }), style, ...(lieu && { lieu }), graine, contour, repere, batisseur };
}

export type ValeursDeMaison = Pick<MaisonMarchande, keyof typeof champsDesValeursDeMaison>;

/** Les valeurs de la maison `b` (`champsDesValeursDeMaison`), dans l'ordre de ses clés : ce qu'un modèle copie,
 *  sans rien de son contour (`champsDuContour`). */
export function valeursDe(b: MaisonMarchande): ValeursDeMaison {
  return Object.fromEntries(Object.entries(b).filter(([cle]) => cle in champsDesValeursDeMaison)) as ValeursDeMaison;
}

/** Valeur maison, #7142. */
export const SURCROIT_DE_HAUTEUR_M = 0.32;

/** L'emprise `apres` où la hauteur d'une maison marchande suit ses niveaux (`floors × story + SURCROIT_DE_HAUTEUR_M`,
 *  arrondie au millimètre) si elle les suivait dans `avant` ; `apres` telle quelle sinon, et pour tout autre bâtisseur. */
export function hauteurAuxNiveaux(avant: Emprise, apres: Emprise): Emprise {
  const a = avant.batisseur, b = apres.batisseur;
  if (a?.type !== 'maisonMarchande' || b?.type !== 'maisonMarchande') return apres;
  if (Math.abs(a.h - (a.floors * a.story + SURCROIT_DE_HAUTEUR_M)) >= 1e-3) return apres;
  return { ...apres, batisseur: { ...b, h: +(b.floors * b.story + SURCROIT_DE_HAUTEUR_M).toFixed(3) } };
}

function triangles(points: PointTrace[]) {
  const indices = earcut(points.flatMap(({ x, y }) => [x, y]));
  return Array.from({ length: indices.length / 3 }, (_, i) => indices.slice(3 * i, 3 * i + 3).map((k) => points[k]));
}

/** Une intersection de surfaces est refusée. Sur un bord commun, contrôler aussi les jonctions en T. */
function verifierCouverture(contour: PointTrace[], pans: Sommet[][]) {
  const sol = triangles(contour);
  const aire = Math.abs(aireOrientee(contour));
  const tolerance = EPS * Math.max(1, aire);
  let couverture = 0;
  for (const [i, pan] of pans.entries()) {
    const surface = Math.abs(aireOrientee(pan));
    couverture += surface;
    if (Math.abs(surface - sol.reduce((s, triangle) => s + aireCommune(pan, triangle), 0)) > tolerance)
      throw new Error(`Le pan ${i + 1} dépasse les murs.`);
    const parties = triangles(pan);
    for (const [j, autre] of pans.entries()) {
      if (j === i) continue;
      if (j < i && parties.some((triangle) => aireCommune(autre, triangle) > tolerance))
        throw new Error(`Les pans ${i + 1} et ${j + 1} se superposent.`);
      for (const p of pan) autre.forEach((a, k) => {
        const b = suivant(autre, k);
        if (sur(p, a, b) && Math.abs(p.t - a.t - (b.t - a.t) * distance(a, p) / distance(a, b)) > EPS)
          throw new Error(`Les pans ${i + 1} et ${j + 1} se rejoignent à des hauteurs différentes.`);
      });
    }
  }
  if (Math.abs(couverture - aire) > tolerance) throw new Error('Les pans doivent couvrir toute la maison.');
}

export function tracerPans(e: Emprise, pans: Sommet[][], rep: RepereTrace): Emprise {
  verifierRepere(rep);
  verifierContour(e.contour);
  const { bati, repere } = maison(e);
  const { local } = projection(repere, rep);
  const versants = pans.map((pan, i) => {
    verifierContour(pan);
    if (pan.some(({ t }) => !Number.isFinite(t) || t < 0 || t > 1)) throw new Error('Les hauteurs doivent être comprises entre 0 et 1.');
    const sommets = pan.map(local);
    const plan = planDuPan(sommets);
    if (!plan || sommets.some(({ u, v, t }) => Math.abs(t - tDuPlan(plan, u, v)) * bati.rise > 1e-6))
      throw new Error(`Le pan ${i + 1} n’est pas plan. Séparez-le en plusieurs pans.`);
    return { sommets };
  });
  if (!pans.some((pan) => pan.some((p) => p.t === 1))) throw new Error('Placez au moins un sommet au faîte, à hauteur 1.');
  verifierCouverture(e.contour, pans);
  return { ...e, batisseur: { ...bati, toit: { pans: versants } } };
}

export function toitAutomatique(e: Emprise): Emprise {
  const batisseur = { ...maison(e).bati };
  delete batisseur.toit;
  return { ...e, batisseur };
}

function profilDuFaite(c: PointTrace[], a: PointTrace, b: PointTrace) {
  const d = direction(a, b);
  const ecart = (p: PointTrace) => d.x * (p.y - a.y) - d.y * (p.x - a.x);
  const ecarts = c.map(ecart), gauche = Math.max(...ecarts), droite = -Math.min(...ecarts);
  if (Math.min(gauche, droite) < EPS) return;
  const hauteur = (p: PointTrace): Sommet => {
    const h = ecart(p);
    return { ...p, t: Math.abs(h) < EPS ? 1 : Math.max(0, 1 - Math.abs(h) / (h > 0 ? gauche : droite)) };
  };
  return { hauteur, ecarts, ecart };
}

const FORMES_DE_TOIT = ['pignon', 'croupes'] as const;
type FormeDeToit = typeof FORMES_DE_TOIT[number];

/** Les pans du faîte `a`-`b` sur le contour `c`. */
function pansDuFaite(c: PointTrace[], a: PointTrace, b: PointTrace, forme: FormeDeToit): Sommet[][] {
  const profil = profilDuFaite(c, a, b);
  if (!profil) throw new Error(t('bati.faite.hors-de-la-maison'));
  const { hauteur, ecarts, ecart } = profil;
  if (forme === 'pignon') {
    const pans = coupeSelonLEcart(c, ecarts);
    if (pans.some((pan) => pan.filter((p) => Math.abs(ecart(p)) < EPS).length !== 2))
      throw new Error(t('bati.faite.pignon-impossible'));
    return pans.map((pan) => pan.map(hauteur));
  }
  const interieur = (p: PointTrace) => dansLeContour(p, c) && !c.some((q, i) => sur(p, q, suivant(c, i)));
  if (!interieur(a) || !interieur(b)) throw new Error(t('bati.faite.extremites-hors-des-murs'));
  const sens = Math.sign(aireOrientee(c));
  if (c.length !== 4 || c.some((p, i) => sens * aireOrientee([p, suivant(c, i), suivant(c, i + 1)]) < EPS)
    || ecarts.some((v) => Math.abs(v) < EPS) || ecarts.some((v, i) => v * suivant(ecarts, i + 1) >= 0))
    throw new Error(t('bati.faite.croupe-impossible'));
  // Les deux coins de chaque mur traversé rejoignent la même extrémité du faîte.
  const coins = c.map(hauteur);
  const bouts = c.map((_, i) => {
    const j = ecarts[i] * suivant(ecarts, i) < 0 ? i : (i + 3) % 4;
    return { ...(sens * ecarts[j] > 0 ? a : b), t: 1 };
  });
  return coins.map((p, i) => {
    const q = suivant(coins, i), u = bouts[i], v = suivant(bouts, i);
    return distance(u, v) < EPS ? [p, q, u] : [p, q, v, u];
  });
}

export function tracerToit(e: Emprise, a: PointTrace, b: PointTrace, rep: RepereTrace, forme: FormeDeToit): Emprise {
  verifierContour(e.contour);
  return tracerPans(e, pansDuFaite(e.contour, a, b, forme), rep);
}

/** Un versant par mur, tous de même pente, la hauteur du toit au plus haut faîte. */
export function toitAPenteEgale(e: Emprise, rep: RepereTrace, forme: FormeDeToit): Emprise {
  verifierContour(e.contour);
  const pans = versantsAPenteEgale(e.contour, forme === 'pignon'), haut = Math.max(...pans.flat().map((p) => p.t));
  return tracerPans(e, pans.map((pan) => pan.map((p) => ({ ...p, t: p.t === haut ? 1 : p.t / haut }))), rep);
}

type AjoutDeFacade = NonNullable<Emprise['ajouts']>[number];

function niveauDePiece(e: Emprise, piece: AjoutDeFacade) {
  const b = e.batisseur;
  return b?.type === 'maisonMarchande' && 'y' in piece
    ? Math.max(0, Math.min(b.floors - 1, Math.floor(piece.y / b.story))) : 0;
}

function contoursDecales(e: Emprise, m: number) {
  const retraits = e.batisseur?.type === 'maisonMarchande' ? e.batisseur.retraitsDeNiveau : undefined;
  const contours = new Map<number, PointTrace[]>();
  for (const { niveau } of retraits ?? [])
    if (!contours.has(niveau)) contours.set(niveau, contourDuNiveau(e.contour, retraits, niveau, m));
  return contours;
}

/** Une insertion coupe le côté précédent. Une suppression réunit ses deux côtés incidents. */
function changerLesCotes(e: Emprise, contour: PointTrace[], m: number) {
  const avant = e.contour, ajout = contour.length > avant.length;
  const [court, long] = ajout ? [avant, contour] : [contour, avant];
  const k = long.findIndex((_, i) => court.every((p, j) => distance(p, long[j < i ? j : j + 1]) < EPS));
  if (long.length !== court.length + 1 || k < 0) throw new Error('Ajoutez ou retirez un seul sommet à la fois.');
  const precedent = (k + long.length - 1) % long.length;
  const fusion = (k + court.length - 1) % court.length;
  const cotes = (i: number) => {
    if (ajout) return i === fusion ? [precedent, k] : [i < k ? i : i + 1];
    return [i === k ? fusion : i < k ? i : i - 1];
  };
  const liste = (rangs: number[]) => [...new Set(rangs.flatMap(cotes))].sort((a, b) => a - b);
  const resultat = { ...e, contour };
  if (e.batisseur?.type === 'maisonMarchande' && e.batisseur.visExterieure) {
    const vis = e.batisseur.visExterieure;
    if (ajout ? vis.cote === fusion : vis.cote === k || vis.cote === precedent)
      throw new Error('Déplacez ou retirez le palier de la vis extérieure avant de diviser ou réunir ce mur.');
    resultat.batisseur = { ...e.batisseur, visExterieure: { ...vis, cote: cotes(vis.cote)[0] } };
  }
  for (const champ of ['pansOuverts', 'cotesAveugles', 'sansAuvent'] as const) {
    const rangs = e[champ];
    if (!rangs) continue;
    if (!ajout && rangs.includes(k) !== rangs.includes(precedent))
      throw new Error('Ces deux murs ont des propriétés différentes. Harmonisez-les avant de les réunir.');
    resultat[champ] = liste(rangs);
  }
  if (e.devantsLibres) resultat.devantsLibres = { etroite: liste(e.devantsLibres.etroite), baie: liste(e.devantsLibres.baie) };
  if (resultat.batisseur?.type === 'maisonMarchande' && resultat.batisseur.aile) {
    const aile = resultat.batisseur.aile, portes = cotes(aile.porte);
    if (portes.length > 1) throw new Error('Ce sommet couperait le mur d’entrée de l’aile.');
    resultat.batisseur = { ...resultat.batisseur, aile: { ...aile, faces: liste(aile.faces), porte: portes[0] } };
  }
  if (resultat.batisseur?.type === 'maisonMarchande' && resultat.batisseur.retraitsDeNiveau) {
    const retraits = resultat.batisseur.retraitsDeNiveau;
    if (retraits.some((r) => r.biaisM && (ajout ? r.cote === fusion : r.cote === k || r.cote === precedent)))
      throw new Error('Retirez le biais de ce mur à chaque niveau avant de le diviser ou de le réunir.');
    if (!ajout) {
      for (const { niveau, cote, retraitM } of retraits) {
        if (cote !== k && cote !== precedent) continue;
        const autre = cote === k ? precedent : k;
        if (!retraits.some((r) => r.niveau === niveau && r.cote === autre && r.retraitM === retraitM))
          throw new Error('Harmonisez les décalages de ces deux murs à chaque niveau avant de les réunir.');
      }
    }
    const retraitsDeNiveau = retraits.flatMap((r) => !ajout && r.cote === k ? [] : cotes(r.cote).map((cote) => ({ ...r, cote })));
    resultat.batisseur = { ...resultat.batisseur, retraitsDeNiveau };
  }
  const initiaux = contoursDecales(e, m), modifies = contoursDecales(resultat, m);
  if (e.ajouts) resultat.ajouts = e.ajouts.map((piece) => {
    const i = piece.cote;
    if (i === undefined) return piece;
    const choix = cotes(i);
    if (ajout ? i !== fusion : i !== k && i !== precedent) return { ...piece, cote: choix[0] };
    const niveau = niveauDePiece(e, piece);
    const source = initiaux.get(niveau) ?? avant, cible = modifies.get(niveau) ?? contour;
    const a = source[i], b = suivant(source, i), d = direction(a, b);
    const centre = { x: (a.x + b.x) / 2 - piece.x * d.x / m, y: (a.y + b.y) / 2 - piece.x * d.y / m };
    const cote = choix.find((j) => sur(centre, cible[j], suivant(cible, j)));
    if (cote === undefined) throw new Error('Déplacez la garniture avant de modifier ce mur.');
    const p = cible[cote], q = suivant(cible, cote);
    return { ...piece, cote, x: m * (distance(p, q) / 2 - distance(p, centre)) };
  });
  return resultat;
}

/** Le faîte et la forme dont `tracerToit` rend les pans `pans` sur le contour `c`, à rotation et sens de parcours près. */
function traceDuToit(c: PointTrace[], pans: Sommet[][]): [...SegmentTrace, FormeDeToit] | undefined {
  const [a, b, ...autres] = pans.flat().filter((p, i, tous) => p.t === 1 && tous.findIndex((q) => distance(p, q) < EPS) === i);
  if (!b || autres.length) return;
  const memesSommets = (trace: Sommet[], pan: Sommet[]) => trace.length === pan.length
    && trace.every((q) => pan.some((p) => distance(p, q) < EPS && Math.abs(q.t - p.t) < EPS));
  const forme = FORMES_DE_TOIT.find((f) => {
    const traces = pansDuFaite(c, a, b, f);
    return Array.isArray(traces) && traces.length === pans.length && traces.every((trace) => pans.some((pan) => memesSommets(trace, pan)));
  });
  return forme && [a, b, forme];
}

/** Seule, l'emprise tient ses portes, et les fenêtres et volets de ses niveaux décalés. Retouchée depuis `avant`, dont elle
 *  garde l'ordre des ajouts, aucun d'eux ne sort davantage de son mur. */
export function verifierLargeurDesPortes(e: Emprise, rep: RepereTrace, avant?: Emprise): void {
  const mesurer = (source: Emprise) => {
    const contours = contoursDecales(source, rep.metresPerTile);
    return (source.ajouts ?? []).map((ajout) => {
      const decale = contours.get(niveauDePiece(source, ajout)), contour = decale ?? source.contour;
      if (ajout.cote === undefined) return { ajout, decale, debord: 0 };
      const demi = ajout.type === 'enseigneSuspendue' && ajout.montage !== 'applique' ? 0
        : 'w' in ajout ? ajout.w / 2 : 'largeur' in ajout ? ajout.largeur / 2 : 0;
      const longueur = rep.metresPerTile * distance(contour[ajout.cote], suivant(contour, ajout.cote));
      return { ajout, decale, debord: Math.max(0, Math.abs(ajout.x) + demi - longueur / 2) };
    });
  };
  const initiaux = avant && mesurer(avant);
  mesurer(e).forEach(({ ajout, decale, debord }, i) => {
    const fenetre = ajout.type === 'fenetre' || ajout.type === 'volet';
    if (debord <= (initiaux?.[i].debord ?? 0) + EPS) return;
    if (avant && avant.contour.length !== e.contour.length) throw new Error('Ce sommet couperait une porte ou une garniture.');
    if (ajout.type === 'porteDeFacade') throw new Error('Le mur est trop court pour conserver la porte.');
    if (ajout.type === 'portail') throw new Error('Le mur est trop court pour conserver le portail.');
    if (fenetre && (avant || decale)) throw new Error('Le mur est trop court pour conserver la fenêtre ou son volet.');
    if (avant) throw new Error('Le mur est trop court pour conserver sa garniture.');
  });
}

export function modifierContour(e: Emprise, contour: PointTrace[], rep: RepereTrace): Emprise {
  verifierRepere(rep);
  verifierContour(contour);
  if (aireOrientee(e.contour) * aireOrientee(contour) <= 0) throw new Error('Le contour ne doit pas se retourner.');
  const points = contour.map(({ x, y }) => ({ x, y }));
  if (e.batisseur?.type === 'cloture' || e.batisseur?.type === 'monument') return { ...e, contour: points };
  const memeNombre = e.contour.length === points.length;
  const modifiee = memeNombre ? { ...e, contour: points } : changerLesCotes(e, points, rep.metresPerTile);
  verifierLargeurDesPortes(modifiee, rep, e);
  const { bati, repere } = maison(e);
  modifiee.repere = cadrer(points, rep, repere.a);
  verifierTourelles(modifiee, rep);
  if (!bati.toit) return modifiee;
  const { carte } = projection(repere, rep);
  const initiaux = bati.toit.pans.map(({ sommets }) => sommets.map(({ u, v, t }) => ({ ...carte(u, v), t })));
  const trace = traceDuToit(e.contour, initiaux);
  if (trace) return tracerToit(modifiee, trace[0], trace[1], rep, trace[2]);
  const pans = initiaux.map((pan) => pan.map((p) => {
    const i = memeNombre ? e.contour.findIndex((q) => distance(p, q) < EPS) : -1;
    return i < 0 ? p : { ...points[i], t: p.t };
  }));
  return tracerPans(modifiee, pans, rep);
}
