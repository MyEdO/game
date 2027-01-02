/**
 * L'ESCALIER D'UNE MAISON SANS PLAN (MyEdO/game#7142) : une volée par étage le long d'un mur, droite, sinon tournante, et une
 * échelle sous trappe au comble. Rien ne s'écrit : le bâtiment rendu porte les passages qu'on aurait tracés, et le même plan
 * (`plan.ts`) les bâtit et y fait marcher.
 */
import { carreDeLaDistanceAuSegment, carreDeLEcart, contourRecule } from '../../../geometry/contour';
import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import type { Conduit } from '../bati/cheminees';
import type { Comble } from '../bati/combleHabitable';
import { battantsOuverts, distanceAuDebattement, vantauxDePorte } from '../bati/charniere';
import type { PorteDuBati } from '../bati/portesDuBati';
import type { Vitre } from '../bati/vitres';
import { CONTREMARCHE_M, RAYON_DE_L_OEIL_M } from '../relief';
import { espaceLibre } from './espaceLibre';
import {
  type BalconDuCorps,
  boutsDeVolee,
  boutsDuTrajet,
  type CorpsDuNiveau,
  dansUn,
  DEVANT_UNE_VOLEE_M,
  entrePoints,
  HAUTEUR_DE_TETE_M,
  PART_D_UN_RECOIN,
  planDuBatiment,
  passagesDuPlan,
  type PlanDuBatiment,
  type Point,
  tremiesDe,
  tronconsDeVolee,
} from './plan';

type Segment = { a: Point; b: Point };
type Volee = Extract<NonNullable<Batiment['passages']>[number], { type: 'volee' }>;

export interface MaisonADesservir {
  /** Le bâtiment, ce qu'il dit déjà de son dedans compris, et ses niveaux. */
  base: Batiment;
  corps: readonly CorpsDuNiveau[];
  balcons: readonly BalconDuCorps[];
  portes: readonly PorteDuBati[];
  /** L'emprise où monter. */
  emprise: string;
  vitres: readonly Vitre[];
  /** Les murs sans vue, par rang de côté. */
  aveugles: readonly number[];
  /** Les aplombs des souches de cheminée. */
  souches: readonly Point[];
  comble?: Comble;
  /** Les maisons voisines dont un mur avance dans celle-ci. */
  voisines?: readonly Plein[];
  tournante: boolean;
  /** Ses volées se serrent près de la porte et l'une contre l'autre : la cage d'une maison que plusieurs foyers se partagent. */
  serree: boolean;
  /** Les tourelles à gravir depuis le comble, et combien le sont d'une arrivée donnée. */
  tourelles?: { attendues: number; servies: (arrivee: Point, tremies: readonly Point[][]) => number };
}

/** Ce que coûte un mètre entre le pied d'une volée et celui de la volée du dessous, entre leurs têtes, et, d'une cage serrée, entre la porte et le premier pied. */
const LOIN_DU_DESSOUS = { pied: 0.35, tete: 0.15 }, LOIN_SERREE = 1.5;
const LARGEUR_M = 0.85, LARGEUR_D_ECHELLE_M = 0.75;
/** Les girons (m) essayés dans l'ordre : l'aisé, puis le raide des petites maisons. */
const GIRONS_M = [0.22, 0.17] as const, GIRONS_D_ECHELLE_M = [0.143, 0.11, 0.06] as const;
/** Le jour (m) entre une volée et le mur qu'elle longe. */
const JOUR_M = 0.03;
const MAILLE_M = 0.3;
/** La hauteur (m) sous une volée à partir de laquelle une porte s'ouvre et se passe. */
const PASSAGE_SOUS_LIMON_M = 2.3;
/** Le jeu (m) d'un corps au sortir d'un palier. */
const JEU_D_UN_PALIER_M = 0.05;
/** Les volées éprouvées sur un même niveau avant d'y renoncer. */
const ESSAIS = 18;
/** Les échelles comparées pour desservir des tourelles. */
const ECHELLES_COMPAREES = 200;
/** Celles éprouvées pour toute la maison. */
const ESSAIS_DE_LA_MAISON = 300;

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const vers = (p: Point, u: Point, d: number, n: Point = u, e = 0): Point => ({ x: p.x + u.x * d + n.x * e, y: p.y + u.y * d + n.y * e });
const unitaire = (a: Point, b: Point): Point => { const l = distance(a, b); return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }; };
const segments = (trajet: readonly Point[]): Segment[] => trajet.slice(1).map((b, i) => ({ a: trajet[i], b }));
const enPlan = ({ trajet }: Volee): Point[] => trajet.map(({ x, z }) => ({ x, y: z }));
/** Ce qu'une volée de `a` à `b` gêne le conduit qui descend de la souche `s`. */
const genePourLaSouche = (s: Point, a: Point, b: Point) => 2 * Math.max(0, 1.6 - Math.sqrt(carreDeLaDistanceAuSegment(s, a, b)));

interface Candidate { trajet: Point[]; largeur: number; note: number }

/** Le dedans d'un niveau : les bords de sa face intérieure, le vide à leur gauche. */
const salleDe = (c: CorpsDuNiveau) => contourRecule(c.contour, RETOUR_DE_POSE_M).flat();

type Espace = ReturnType<typeof espaceLibre>;
const VOISINES = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]] as const;
const aPlat = (espace: Espace, p: Point, q: Point, y: number) => { const h = espace.aller(p, q, y); return h !== null && Math.abs(h - y) < 0.05; };

interface Bond { i: number; j: number; reste: number; venu?: Bond }
/** Les points où un corps va depuis `de` sur le plancher de cote `y`, par bonds d'une maille, les plus proches de `but`
 *  d'abord ; il s'arrête où `finir` rend le bout de son chemin. */
function parcourir(espace: Espace, de: Point, y: number, but: Point, finir: (p: Point) => Point | undefined): { chemin?: Point[]; points: Point[] } {
  const point = (i: number, j: number): Point => ({ x: de.x + i * MAILLE_M, y: de.y + j * MAILLE_M });
  const vus = new Set(['0,0']), file: Bond[] = [{ i: 0, j: 0, reste: distance(de, but) }], points: Point[] = [];
  while (file.length && vus.size < 3000) {
    let k = 0;
    for (let n = 1; n < file.length; n++) if (file[n].reste < file[k].reste) k = n;
    const bond = file.splice(k, 1)[0], { i, j } = bond, ici = point(i, j), bout = finir(ici);
    if (bout) {
      const chemin = [bout];
      for (let b: Bond | undefined = bond; b; b = b.venu) chemin.push(point(b.i, b.j));
      return { chemin, points };
    }
    points.push(ici);
    for (const [di, dj] of VOISINES) {
      const cle = `${i + di},${j + dj}`, q = point(i + di, j + dj);
      if (vus.has(cle) || !aPlat(espace, ici, q, y)) continue;
      vus.add(cle);
      file.push({ i: i + di, j: j + dj, reste: distance(q, but), venu: bond });
    }
  }
  return { points };
}
/** Le chemin d'un corps de l'un des `departs` à `a` sur le plancher de cote `y`, s'il y va. */
function rejoint(espace: Espace, departs: readonly Point[], a: Point, y: number): Point[] | undefined {
  if (!departs.length) return;
  const proche = departs.reduce((p, q) => distance(q, a) < distance(p, a) ? q : p);
  const droit = departs.find((de) => aPlat(espace, a, de, y));
  return droit ? [droit, a] : parcourir(espace, a, y, proche, (p) => departs.find((de) => distance(p, de) < 1.5 && aPlat(espace, p, de, y))).chemin;
}

type Plein = Pick<Conduit, 'contour' | 'bas' | 'haut'>;
/** Le jeu (m) qu'un corps garde de part et d'autre entre un vantail ouvert, un conduit et un escalier. */
const JEU_M = 0.08, JEU_D_UN_CONDUIT_M = 0.2;
/** Où (m) un corps se tient de part et d'autre d'une baie. */
const DEVANT_UNE_BAIE_M = 0.6;
/** Les pleins élargis de `jeu`, chaque sommet écarté du milieu. */
const elargis = (pleins: readonly Plein[], jeu = JEU_M): Plein[] => pleins.map((o) => {
  const m = { x: o.contour.reduce((s, p) => s + p.x, 0) / o.contour.length, y: o.contour.reduce((s, p) => s + p.y, 0) / o.contour.length };
  return { ...o, contour: o.contour.map((p) => entrePoints(m, p, 1 + jeu / distance(m, p))) };
});

/** Où l'on se tient, passé la porte de façade `p`, dans la maison qui la tient, ou derrière elle (`sens` -1). */
const passeLaPorte = (p: PorteDuBati, sens: number, d = RETOUR_DE_POSE_M + DEVANT_UNE_VOLEE_M + 0.1): Point => ({ x: p.x - sens * p.nx * d, y: p.z - sens * p.nz * d });

/** Des conduits laissent-ils un corps aller des portes de façade, vantaux ouverts, au pied de chaque volée du rez, de l'arrivée
 *  d'une volée au pied de celles du même palier, et d'un passage à l'autre de chaque pièce, où il irait sans eux ? */
export function accesAuxPassages(plan: PlanDuBatiment, toutes: readonly PorteDuBati[]): (conduits: readonly Conduit[]) => boolean {
  const emprises = new Set(plan.planchers.flatMap((c) => c.emprise ?? [])), portes = toutes.filter((p) => emprises.has(p.emprise) || (p.voisine && emprises.has(p.voisine.emprise)));
  const entrees = portes.map((p) => passeLaPorte(p, emprises.has(p.emprise) ? 1 : -1)), ouverts = battantsOuverts(portes.filter((p) => emprises.has(p.emprise)));
  const liaisons = plan.volees.flatMap((v) => {
    const { pied } = boutsDeVolee(v), y = v.bas;
    return [...(y === 0 ? [entrees] : []), ...plan.volees.filter((w) => w.haut === y).map((w) => [boutsDeVolee(w).tete])].map((departs) => ({ departs, pied, y }));
  });
  // D'une pièce, chaque passage se rejoint depuis le premier.
  const passages = passagesDuPlan(plan, DEVANT_UNE_BAIE_M);
  for (const { sol, pieces } of plan.planchers) for (const { contour } of pieces) {
    const [de, ...autres] = passages.flatMap(({ chaine, cotes }) => chaine.filter((p, i) => cotes[i] === sol && dansUn(p, [contour])));
    if (de) liaisons.push(...(autres.length ? autres : [de]).map((pied) => ({ departs: [de], pied, y: sol })));
  }
  const parmi = (conduits: readonly Plein[]) => espaceLibre([plan], { ouverte: () => true, obstacles: [...elargis(ouverts), ...conduits] });
  const sansConduit = () => {
    const espace = parmi([]);
    return liaisons.flatMap((l) => { const chemin = rejoint(espace, l.departs, l.pied, l.y); return chemin ? [{ ...l, chemin }] : []; });
  };
  let chemins: ReturnType<typeof sansConduit> | undefined;
  const dits = new Map<string, boolean>();
  return (conduits) => {
    if (!liaisons.length || !conduits.length) return true;
    const cle = JSON.stringify(conduits);
    let dit = dits.get(cle);
    if (dit === undefined) {
      chemins ??= sansConduit();
      const larges = elargis(conduits, JEU_D_UN_CONDUIT_M), seuls = espaceLibre([], { ouverte: () => true, obstacles: larges });
      let avec: Espace | undefined;
      dit = chemins.every(({ departs, pied, y, chemin }) => segments(chemin).every(({ a, b }) => seuls.passe(a, b, y))
        || !!rejoint(avec ??= parmi(larges), departs, pied, y));
      dits.set(cle, dit);
    }
    return dit;
  };
}

/** Les volées d'une maison, joignables sa porte grande ouverte et à l'écart de ses `voisines` quand il se peut. Où l'unique vantail prend la place de l'escalier, il pivote sur
 *  son autre montant (`gondOppose`). */
export function desservir({ voisines = [], ...maison }: MaisonADesservir): { passages: Volee[]; manque: number[]; gondOppose?: PorteDuBati } {
  if (voisines.length) {
    const alEcart = desservirParLaPorte(maison, voisines);
    if (!alEcart.manque.length) return alEcart;
  }
  return desservirParLaPorte(maison, []);
}

function desservirParLaPorte(maison: Omit<MaisonADesservir, 'voisines'>, voisines: readonly Plein[]): ReturnType<typeof desservir> {
  const servir = (portes: readonly PorteDuBati[]) => desservirEntre({ ...maison, portes }, [...elargis(battantsOuverts(portes.filter((p) => p.emprise === maison.emprise))), ...voisines]);
  const telle = servir(maison.portes), siennes = maison.portes.filter((p) => p.emprise === maison.emprise), [seule] = siennes;
  if (!telle.manque.length || siennes.length !== 1 || seule.leveeM || seule.seuil?.deuxVantaux) return telle;
  const { gondADroite, ...a } = seule, retournee: PorteDuBati = gondADroite ? a : { ...a, gondADroite: true };
  const autre = servir(maison.portes.map((p) => (p === seule ? retournee : p)));
  return autre.manque.length < telle.manque.length ? { ...autre, gondOppose: seule } : telle;
}

function desservirEntre(maison: MaisonADesservir, ouverts: readonly Plein[]): { passages: Volee[]; manque: number[] } {
  const { base, emprise: id, balcons, vitres, aveugles, souches, comble, tourelles } = maison;
  const corps = maison.corps.filter((c) => c.emprise === id).sort((c, d) => c.niveau - d.niveau), salles = corps.map(salleDe);
  const portes = maison.portes.filter((p) => p.emprise === id || p.voisine?.emprise === id);
  const seuils = portes.map((p) => {
    const sens = p.emprise === id ? 1 : -1, a = passeLaPorte(p, sens, 0);
    return { a, b: passeLaPorte(p, sens), passage: { a, b: passeLaPorte(p, sens, 0.9) } };
  });
  /** Le pas, passé la porte d'un balcon, qu'une volée ni sa trémie ne prennent. */
  const devantLesBalcons = balcons.filter((b) => b.emprise === id).flatMap(({ niveau, baie }) => {
    const sol = corps.find((c) => c.niveau === niveau);
    if (!sol) return [];
    const mur = salleDe(sol).map(({ debut: a, fin: b }) => ({ a, b })).reduce((m, n) => carreDeLaDistanceAuSegment(baie, n.a, n.b) < carreDeLaDistanceAuSegment(baie, m.a, m.b) ? n : m), u = unitaire(mur.a, mur.b);
    return [{ niveau, a: baie, b: vers(baie, { x: -u.y, y: u.x }, RETOUR_DE_POSE_M + DEVANT_UNE_VOLEE_M) }];
  });
  const vantaux = portes.filter((p) => p.emprise === id).flatMap(vantauxDePorte).map(distanceAuDebattement);
  const monteeDe = (i: number) => corps[i + 1].sol - corps[i].sol;
  const marchesDe = (i: number) => Math.ceil(monteeDe(i) / CONTREMARCHE_M);

  /** La volée tient-elle entre les murs, hors des portes et du plancher percé ? */
  function tient(i: number, { trajet, largeur }: Pick<Candidate, 'trajet' | 'largeur'>, tremies: readonly Point[][]): boolean {
    const r = largeur / 2 + JOUR_M - 0.01, { pied, tete } = boutsDuTrajet(trajet), axes = segments(trajet);
    for (const mur of salles[i]) {
      const m = { a: mur.debut, b: mur.fin };
      if (axes.some((s) => carreDeLEcart(s, m) < r ** 2) || carreDeLaDistanceAuSegment(pied, m.a, m.b) < RAYON_DE_L_OEIL_M ** 2) return false;
    }
    const axeHaut = axes[axes.length - 1];
    for (const mur of salles[i + 1]) {
      const m = { a: mur.debut, b: mur.fin };
      if (!corps[i + 1].comble && carreDeLEcart(axeHaut, m) < r ** 2 || carreDeLEcart({ a: trajet[trajet.length - 1], b: tete }, m) < RAYON_DE_L_OEIL_M ** 2) return false;
    }
    if (!dansUn(trajet[0], [corps[i].contour]) || !dansUn(trajet[trajet.length - 1], [corps[i + 1].contour]) || !dansUn(tete, [corps[i + 1].contour])) return false;
    if (tremies.some((t) => t.some((a, k) => axes.some((s) => carreDeLEcart(s, { a, b: t[(k + 1) % t.length] }) < (largeur / 2 + 0.05) ** 2)))) return false;
    if (tremies.some((t) => dansUn(pied, [t]) || dansUn(trajet[0], [t]) || t.some((a, k) => carreDeLaDistanceAuSegment(pied, a, t[(k + 1) % t.length]) < RAYON_DE_L_OEIL_M ** 2))) return false;
    if (devantLesBalcons.some((d) => (d.niveau === corps[i].niveau || d.niveau === corps[i + 1].niveau) && axes.some((t) => carreDeLEcart(t, d) < (r + RAYON_DE_L_OEIL_M) ** 2))) return false;
    if (i > 0) return true;
    const basses = tronconsDeVolee(trajet, largeur, corps[i].sol, corps[i + 1].sol).flatMap(({ a, b, bas, haut }): Segment[] => {
      const reste = corps[i].sol + PASSAGE_SOUS_LIMON_M - bas;
      return reste <= 0 ? [] : [{ a, b: haut - bas > reste ? entrePoints(a, b, reste / (haut - bas)) : b }];
    });
    return basses.every((t) => seuils.every(({ passage }) => carreDeLEcart(t, passage) >= (r + RAYON_DE_L_OEIL_M) ** 2)
      && vantaux.every((debattement) => [0, 0.2, 0.4, 0.6, 0.8, 1].every((k) => debattement(entrePoints(t.a, t.b, k)) >= r + 0.05)))
      && vantaux.every((debattement) => debattement(pied) >= RAYON_DE_L_OEIL_M);
  }

  /** Ce que la volée gâte : fenêtres barrées, aplomb d'une cheminée, distance à la volée du dessous. */
  function note(i: number, { trajet, largeur }: Pick<Candidate, 'trajet' | 'largeur'>, precedente?: readonly Point[]) {
    let cout = 0;
    for (const t of tronconsDeVolee(trajet, largeur, corps[i].sol, corps[i + 1].sol)) {
      const l = distance(t.a, t.b), u = unitaire(t.a, t.b);
      for (const v of vitres) {
        const m = { x: (v.a.x + v.b.x) / 2, y: (v.a.y + v.b.y) / 2 };
        if (carreDeLaDistanceAuSegment(m, t.a, t.b) > (largeur / 2 + 0.6) ** 2) continue;
        const [g, d] = [v.a, v.b].map((p) => Math.min(l, Math.max(0, (p.x - t.a.x) * u.x + (p.y - t.a.y) * u.y))).sort((p, q) => p - q);
        const cote = (s: number) => t.bas + (t.haut - t.bas) * s / l;
        if (cote(d) + 0.9 > v.bas && cote(g) - 0.3 < v.haut) cout += d - g;
      }
      for (const s of souches) cout += genePourLaSouche(s, t.a, t.b);
    }
    const pied = trajet[0], tete = trajet[trajet.length - 1];
    if (maison.serree) cout += LOIN_SERREE * (precedente ? Math.max(...[pied, tete].map((p) => Math.sqrt(Math.min(...segments(precedente).map(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b)))))) : Math.min(...seuils.map((s) => distance(pied, s.b))));
    else if (precedente) cout += LOIN_DU_DESSOUS.pied * distance(pied, precedente[0]) + LOIN_DU_DESSOUS.tete * distance(tete, precedente[precedente.length - 1]);
    return -cout;
  }

  /** Les volées droites de largeur `largeur`, puis tournantes, le long des murs du niveau `i` ; une échelle ne tourne pas. */
  function* lelongDesMurs(i: number, giron: number, largeur: number, precedente?: readonly Point[]): Generator<Candidate[]> {
    const r = largeur / 2, d = r + JOUR_M, marches = marchesDe(i), course = marches * giron;
    const enRetrait = corps[i + 1].contour.some((p, k) => distance(p, corps[i].contour[k] ?? p) > 0.05);
    const murs = (enRetrait ? [salles[i], salles[i + 1]] : [salles[i]]).flat().map((m) => ({ a: m.debut, l: distance(m.debut, m.fin), u: unitaire(m.debut, m.fin), aveugle: 'cote' in m && aveugles.includes(m.cote) })).filter((m) => m.l > 1.2);
    const positions = (l: number, longueur: number) => {
      const min = RAYON_DE_L_OEIL_M + DEVANT_UNE_VOLEE_M + 0.005, max = l - longueur - min;
      if (max < min) return [];
      const n = Math.ceil((max - min) / 0.35);
      return Array.from({ length: n + 1 }, (_, k) => min + (n ? (max - min) * k / n : 0));
    };
    const evaluer = (candidates: { trajet: Point[]; aveugle: boolean }[]) => candidates.map(({ trajet, aveugle }): Candidate =>
      ({ trajet, largeur, note: note(i, { trajet, largeur }, precedente) + (aveugle ? 0.3 : 0) }));
    const droites = murs.flatMap(({ a, l, u, aveugle }) => {
      const n = { x: -u.y, y: u.x };
      return positions(l, course).flatMap((t) => {
        const p = vers(a, u, t, n, d), q = vers(a, u, t + course, n, d);
        return [{ trajet: [p, q], aveugle }, { trajet: [q, p], aveugle }];
      });
    });
    if (!maison.tournante || largeur < LARGEUR_M) yield evaluer(droites);
    if (largeur < LARGEUR_M) return;
    // Demi-tour : deux volées côte à côte, un palier au bout.
    const demi = Math.ceil(marches / 2) * giron + r, voie = largeur + 0.05;
    const demiTours = murs.flatMap(({ a, l, u, aveugle }) => {
      const n = { x: -u.y, y: u.x };
      return [...positions(l + 2 * RAYON_DE_L_OEIL_M, demi + r)].flatMap((t) => [1, -1].flatMap((sens) => {
        const s = (x: number, e: number) => vers(a, u, sens > 0 ? t + x : l - t - x, n, e);
        return [[d, d + voie], [d + voie, d]].map(([e, f]) => ({ trajet: [s(0, e), s(demi, e), s(demi, f), s(0, f)], aveugle }));
      }));
    });
    // Quart tournant : le palier dans l'angle de deux murs.
    const quarts = murs.flatMap((m, k) => {
      const suivant = murs[(k + 1) % murs.length], sinus = m.u.x * suivant.u.y - m.u.y * suivant.u.x;
      if (distance(vers(m.a, m.u, m.l), suivant.a) > 0.05 || sinus < 0.5) return [];
      const n = { x: -m.u.y, y: m.u.x }, cosinus = m.u.x * suivant.u.x + m.u.y * suivant.u.y;
      const angle = vers(suivant.a, m.u, -d * (1 + cosinus) / sinus, n, d);
      return [0.25, 0.4, 0.5, 0.6, 0.75].flatMap((part) => {
        const premiere = Math.round(marches * part) * giron + r, seconde = (marches - Math.round(marches * part)) * giron + r;
        const trajet = [vers(angle, m.u, -premiere), angle, vers(angle, suivant.u, seconde)], aveugle = m.aveugle && suivant.aveugle;
        return [{ trajet, aveugle }, { trajet: [...trajet].reverse(), aveugle }];
      });
    });
    yield evaluer([...demiTours, ...quarts]);
  }

  /** Les échelles, là où l'on se tient debout à l'arrivée ; les plus proches d'un mur d'abord. */
  function echelles(i: number, giron: number): Candidate[] {
    const salle = salles[i].map((m) => ({ a: m.debut, b: m.fin })), montee = monteeDe(i), course = marchesDe(i) * giron, toit = corps[i + 1].comble && comble;
    const libre = (p: Point) => toit ? toit.hauteurLibre(p.x, p.y) : Infinity;
    const auMur2 = (p: Point) => Math.min(...salle.map(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b)));
    const directions: Point[] = [];
    for (const { a, b } of [...salle, ...(toit?.faites ?? [])]) {
      if (distance(a, b) < 1.2) continue;
      const u = unitaire(a, b);
      for (const v of [u, { x: -u.y, y: u.x }]) if (!directions.some((w) => Math.abs(w.x * v.y - w.y * v.x) < 0.05)) directions.push(v, { x: -v.x, y: -v.y });
    }
    return debout(i).flatMap(({ tete, mur2 }) => directions.flatMap((u): Candidate[] => {
      const arrivee = vers(tete, u, DEVANT_UNE_VOLEE_M), haut = libre(arrivee);
      if (haut < HAUTEUR_DE_TETE_M || [0.15, 0.3, 0.45, 0.6].some((k) => libre(vers(tete, u, -course * k)) + montee * k < HAUTEUR_DE_TETE_M)) return [];
      const pied = vers(tete, u, -course);
      const cheminees = souches.reduce((t, s) => t + genePourLaSouche(s, pied, tete), 0);
      return [{ trajet: [pied, tete], largeur: LARGEUR_D_ECHELLE_M, note: 0.3 * Math.min(0.6, haut - HAUTEUR_DE_TETE_M) - 0.4 * Math.sqrt(Math.max(mur2, auMur2(pied))) - cheminees }];
    }));

    /** Les points du niveau où un corps tient debout à l'étage du dessus, le long des faîtes et sur une grille. */
    function debout(niveau: number) {
      const xs = salle.map((m) => m.a.x), ys = salle.map((m) => m.a.y), tetes: Point[] = [];
      const pas = Math.max(0.4, Math.sqrt((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) / 400));
      for (const { a, b } of toit?.faites ?? []) {
        const n = Math.ceil(distance(a, b) / 0.3);
        for (let k = 0; k <= n; k++) tetes.push(entrePoints(a, b, k / n));
      }
      for (let x = Math.min(...xs) + pas; x < Math.max(...xs); x += pas) for (let y = Math.min(...ys) + pas; y < Math.max(...ys); y += pas) tetes.push({ x, y });
      return tetes.filter((p) => dansUn(p, [corps[niveau].contour]) && libre(p) >= HAUTEUR_DE_TETE_M).map((tete) => ({ tete, mur2: auMur2(tete) }));
    }
  }
  const parGiron = new Map<string, Candidate[]>();
  const echellesDe = (i: number, giron: number) => {
    const cle = `${i}|${giron}`;
    return parGiron.get(cle) ?? parGiron.set(cle, echelles(i, giron)).get(cle)!;
  };
  function* candidatesDe(i: number, precedente?: readonly Point[]): Generator<Candidate[]> {
    if (!corps[i + 1].comble) for (const giron of GIRONS_M) yield* lelongDesMurs(i, giron, LARGEUR_M, precedente);
    for (const giron of GIRONS_D_ECHELLE_M) {
      if (!corps[i + 1].comble) yield* lelongDesMurs(i, giron, LARGEUR_D_ECHELLE_M, precedente);
      yield echellesDe(i, giron);
    }
  }

  let meilleure: Volee[] = [], essais = 0, servies = -1;
  const lire = (passages: Volee[], rayonM?: number) => {
    const plan = planDuBatiment({ ...base, passages: [...base.passages ?? [], ...passages] }, maison.corps, maison.portes, balcons);
    return { plan, espace: espaceLibre([plan], { ouverte: () => true, obstacles: ouverts, comble: (c) => c.emprise === id ? comble : undefined, rayonM }) };
  };
  /** D'où l'on part sur le niveau des `k` premières volées : l'arrivée de la dernière, ou les portes. */
  const departsApres = (passages: readonly Volee[]) => passages.length ? [boutsDuTrajet(enPlan(passages[passages.length - 1])).tete] : seuils.map((s) => s.b);
  /** La dernière volée se gravit, et son pied se rejoint. */
  function convient(passages: Volee[]): PlanDuBatiment | 'isolee' | undefined {
    const { plan, espace } = lire(passages);
    for (const [k, v] of passages.entries()) {
      const trajet = enPlan(v), { pied, tete } = boutsDuTrajet(trajet), points = [pied, ...trajet, tete];
      let y: number | null = corps[k].sol;
      for (let n = 1; n < points.length && y !== null; n++) y = espace.aller(points[n - 1], points[n], y);
      if (y === null || Math.abs(y - corps[k + 1].sol) > 0.05) return;
    }
    const precedentes = passages.slice(0, -1), { pied } = boutsDuTrajet(enPlan(passages[precedentes.length]));
    return rejoint(espace, departsApres(precedentes), pied, corps[precedentes.length].sol) ? plan : 'isolee';
  }
  /** De l'arrivée de la dernière volée, et de ce qui mène à son pied, gagne-t-on plus qu'un recoin du plancher ? */
  function auLarge(passages: Volee[]): boolean {
    const { espace } = lire(passages, RAYON_DE_L_OEIL_M + JEU_D_UN_PALIER_M), i = passages.length;
    return [{ c: corps[i], departs: departsApres(passages) }, { c: corps[i - 1], departs: departsApres(passages.slice(0, -1)) }].every(({ c, departs }) => {
      const xs = c.contour.map((p) => p.x), ys = c.contour.map((p) => p.y);
      let places = 0;
      for (let x = Math.min(...xs); x < Math.max(...xs); x += MAILLE_M) for (let y = Math.min(...ys); y < Math.max(...ys); y += MAILLE_M) if (dansUn({ x, y }, [c.contour]) && aPlat(espace, { x, y }, { x, y }, c.sol)) places++;
      return departs.every((de) => {
        let n = 0;
        return !!parcourir(espace, de, c.sol, de, (p) => ++n >= PART_D_UN_RECOIN * places ? p : undefined).chemin;
      });
    });
  }
  /** Combien de tourelles se gagnent de chaque échelle, parmi les meilleures, celles qui en servent le plus d'abord. */
  function versLesTourelles(i: number, candidates: readonly Candidate[], tremies: readonly Point[][], { attendues, servies: compter }: NonNullable<MaisonADesservir['tourelles']>): ReadonlyMap<Candidate, number> {
    const rangs = new Map<Candidate, number>();
    let pleines = 0;
    for (const c of candidates) {
      if (pleines === ESSAIS || rangs.size === ECHELLES_COMPAREES) break;
      if (!tient(i, c, tremies)) continue;
      const n = compter(boutsDuTrajet(c.trajet).tete, tremiesDe({ troncons: tronconsDeVolee(c.trajet, c.largeur, corps[i].sol, corps[i + 1].sol), largeur: c.largeur }, corps[i + 1].sol));
      rangs.set(c, n);
      if (n === attendues) pleines++;
    }
    return new Map([...rangs].sort(([, p], [, q]) => q - p));
  }
  function monter(passages: Volee[], plan?: PlanDuBatiment): boolean {
    const i = passages.length, tremies = plan ? plan.volees.filter((v) => v.haut === corps[i].sol).flatMap((v) => tremiesDe(v, v.haut)) : [];
    if (i === corps.length - 1 && tourelles) {
      const n = i ? tourelles.servies(boutsDuTrajet(enPlan(passages[i - 1])).tete, tremies) : 0;
      if (n > servies) [meilleure, servies] = [passages, n];
      return n === tourelles.attendues;
    }
    if (i > meilleure.length) meilleure = passages;
    if (i === corps.length - 1) return true;
    const precedente = i ? enPlan(passages[i - 1]) : undefined;
    // Où l'on va sur ce niveau avant d'y poser une volée ; relevé après un premier pied isolé.
    let atteints: Point[] | undefined;
    for (const candidates of candidatesDe(i, precedente)) {
      let restants = ESSAIS;
      const etroites: { suite: Volee[]; suivant: PlanDuBatiment }[] = [];
      candidates.sort((p, q) => q.note - p.note);
      const gagnees = tourelles && i === corps.length - 2 ? versLesTourelles(i, candidates, tremies, tourelles) : undefined;
      for (const c of gagnees?.keys() ?? candidates) {
        if (gagnees && gagnees.get(c)! <= servies) break;
        if (!tient(i, c, tremies)) continue;
        const { pied } = boutsDuTrajet(c.trajet);
        if (atteints && !atteints.some((p) => distance(p, pied) < 2 * MAILLE_M)) continue;
        if (!restants-- || essais++ > ESSAIS_DE_LA_MAISON) break;
        const volee: Volee = { type: 'volee', id: base.emprises.length > 1 ? `${id}-escalier-${i}` : `escalier-${i}`, niveau: corps[i].niveau, trajet: c.trajet.map(({ x, y }) => ({ x, z: y })), largeurM: c.largeur, ...(corps[i + 1].comble && { trappe: true as const }) };
        const suite = [...passages, volee], suivant = convient(suite);
        if (suivant === 'isolee') {
          const { espace } = lire(passages);
          atteints ??= departsApres(passages).flatMap((p) => parcourir(espace, p, corps[i].sol, p, () => undefined).points);
        } else if (suivant && !auLarge(suite)) etroites.push({ suite, suivant });
        else if (suivant && monter(suite, suivant)) return true;
        // Une tourelle que nulle échelle ne sert ne fait pas reprendre les étages du dessous.
        if (servies >= 0 && i < corps.length - 2) return true;
      }
      for (const { suite, suivant } of etroites) if (monter(suite, suivant) || (servies >= 0 && i < corps.length - 2)) return true;
    }
    return false;
  }
  if (seuils.length) monter([]);
  return { passages: meilleure, manque: corps.slice(meilleure.length + 1).map((c) => c.niveau) };
}
