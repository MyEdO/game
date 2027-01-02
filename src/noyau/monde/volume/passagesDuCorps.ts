/** CE QUI ARRÊTE UN CORPS dans une scène : ses décors, lus au catalogue, et les murs, battants, conduits et cages de son
 *  bâti (`partsDesCases.ts`). PUR. MyEdO/game#7142 */
import { EYE_H, RAYON_DE_L_OEIL_M } from '../relief';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { contourRecule, enveloppeConvexe } from '../../../geometry/contour';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { boiteDe, indexDeBoites, type BoiteDuPlan } from '../../../geometry/indexDeBoites';
import { battantDePorte, vantauxDePorte } from '../bati/charniere';
import type { Conduit } from '../bati/cheminees';
import type { EscalierDuBati } from '../bati/escaliersDuBati';
import type { PorteDuBati } from '../bati/portesDuBati';
import { decoupeDOffice } from '../batiment/trainsDeVie';
import { reperesDuReleve } from '../reperesDuReleve';
import { memoByRefDeps } from '../sceneMemo';
import { memoParValeur } from '../../../lib/memoParIdentite';
import { calculProgressif, type CalculProgressif } from './calculProgressif';
import type { Emprise, Scene, SceneEntity } from '../scene';
import type { PropData } from '../../../data/schemas/props.types';
import { aUnCorpsSolide } from '../sceneRules';
import { ancreDuDecor } from '../footprint';
import { piedDuDecor, solDEtage, solDuDecor } from '../poseDuDecor';
import { contourAuNiveau, passageEntreConduits, toucheLaVis, toucheLeBati, type ContourDeDecor, type DecorsDuBati } from './partsDesCases';
import { propMaterial } from './matieres';
import { decorEnVolume, volumesParPrimitive } from './propVolumes';

type Point = Emprise['contour'][number];

/** Les faces de chaque primitive des décors que `retenu` garde au niveau `z`, sur une couche de la scène ou un étage de
 *  maison ; les solides par défaut. */
function* primitivesDesDecors(scene: Scene, cat: Catalogue, z: number, retenu = (e: SceneEntity, _prop: PropData) => aUnCorpsSolide(scene, e, cat)) {
  const volumes = volumesParPrimitive();
  const mpc = sceneMetresPerTile(scene), enCouche = scene.layers.some((l) => l.z === z);
  for (const e of scene.entities) {
    if (e.kind !== 'prop' || (e.z ?? 0) !== z || (!enCouche && solDEtage(scene, e, cat) === undefined)) continue;
    const decor = decorEnVolume(e.decor?.id, e.facing, cat);
    if (!decor || !retenu(e, decor.prop)) continue;
    const { prop, cap } = decor;
    const ancrage = { ancre: ancreDuDecor(e, mpc, cat), facing: cap, biaisDeg: e.biaisDeg, echelle: e.echelle, baseHeightM: piedDuDecor(scene, e, cat) };
    yield {
      pose: e.id, prop, sol: solDuDecor(scene, e, cat),
      primitives: volumes(prop, ancrage, mpc),
    };
  }
}

/** Le départ de fumée de chaque foyer à conduit (`PropData.conduit`), au sol et aux étages des maisons : le contour et la cote de sa primitive la plus haute. */
function departsDeFumee(scene: Scene, cat: Catalogue): ContourDeDecor[] {
  return etagesDesDecors(scene, cat).flatMap((z) => [...primitivesDesDecors(scene, cat, z, (e, prop) => !!prop.conduit && aUnCorpsSolide(scene, e, cat))]).map(({ pose, sol, primitives }) => {
    const sommets = primitives.map((faces) => Math.max(...faces.flatMap(({ poly }) => poly.map((p) => p.h))));
    const haut = Math.max(...sommets);
    return Object.assign(enveloppeConvexe(primitives[sommets.indexOf(haut)].flatMap(({ poly }) => poly.map(({ x, y }) => ({ x, y })))), { decor: pose, solM: sol, sommetM: haut - sol });
  });
}

const parEtage = memoByRefDeps<Scene, (z: number) => CalculProgressif<ContourDeDecor[]>>();
const projection = (scene: Scene, cat: Catalogue, z: number, oeilM: number) =>
  parEtage(scene, [cat, oeilM], () => memoParValeur((niveau: number) =>
    calculProgressif(projeterLesDecors(scene, cat, niveau, oeilM))))(z);

/** Une étape par décor du rez. Fermer ce lecteur laisse le calcul partagé en suspens. */
export const preparerLesDecorsDuBati = (scene: Scene, cat: Catalogue) => projection(scene, cat, 0, EYE_H).preparer();

/** Contours de la vue au sol, retenus par scène. Chaque primitive solide est projetée séparément jusqu'à hauteur d'œil. */
export function contoursDesDecors(scene: Scene, cat: Catalogue, z: number, oeilM: number) {
  return projection(scene, cat, z, oeilM).lire();
}

/** Ce que lit `atelierDuMonde` du catalogue : les décors du sol, et la découpe d'office des maisons. */
export const decorsDuBati = (scene: Scene, cat: Catalogue): DecorsDuBati => ({
  auSol: contoursDesDecors(scene, cat, 0, EYE_H), foyers: departsDeFumee(scene, cat),
  decoupes: Object.fromEntries((scene.emprises ?? []).flatMap(({ id, batisseur: b }) => (b?.type === 'maisonMarchande' ? [[id, decoupeDOffice(b, cat)]] : []))),
});

/** Le rez et les étages de maison où un décor est posé (`solDEtage`). */
const etagesDesDecors = (scene: Scene, cat: Catalogue): number[] => [...new Set([0, ...scene.entities.flatMap((e) => solDEtage(scene, e, cat) === undefined ? [] : [e.z!])])];

/** Les décors du rez et des étages de maison qui couvrent ou cachent (`PropData.cover`, `PropData.opaque`), primitive par
 *  primitive, sur toute leur hauteur. */
export const prismesDesDecors = (scene: Scene, cat: Catalogue) => prismesParDecor(scene, cat, (_, prop) => !!prop.opaque || !!prop.cover);

function* prismesParDecor(scene: Scene, cat: Catalogue, retenu: (e: SceneEntity, prop: PropData) => boolean) {
  for (const z of etagesDesDecors(scene, cat)) for (const { primitives, ...decor } of primitivesDesDecors(scene, cat, z, retenu)) {
    const prismes = primitives.map((faces) => {
      const points = faces.flatMap(({ poly }) => poly), cotes = points.map((p) => p.h);
      return { contour: enveloppeConvexe(points), bas: Math.min(...cotes), haut: Math.max(...cotes) };
    });
    yield { ...decor, prismes };
  }
}

/** D'où (m) un décor pend au mur ou au plafond, compté du sol : au-dessus d'un plateau de table. */
const ACCROCHE_M = 1;
/** Le jeu (m) sous lequel deux pièces d'un décor accroché se lisent d'un seul tenant. */
const TENANT_M = 0.5;

/** Les prismes d'un décor accroché, réunis par tenants : deux vantaux de part et d'autre d'une baie en font deux. */
function tenants<P extends { contour: Point[] }>(prismes: readonly P[], jeu: number): P[][] {
  return prismes.reduce<P[][]>((tas, p) => {
    const b = boiteDe(p.contour, jeu);
    const touche = (t: P[]) => t.some((q) => { const c = boiteDe(q.contour); return b.x0 < c.x1 && c.x0 < b.x1 && b.y0 < c.y1 && c.y0 < b.y1; });
    return [...tas.filter((t) => !touche(t)), [p, ...tas.filter(touche).flat()]];
  }, []);
}

/** Ce que les décors du rez et des étages cachent derrière eux, en mètres du relevé : chaque primitive d'un meuble, l'enveloppe de
 *  chaque tenant d'un décor accroché ; le verre à part. */
export function ecransDesDecors(scene: Scene, cat: Catalogue): { decor: string; bas: number; haut: number; contour: Point[] }[] {
  const { enReleve } = reperesDuReleve(scene);
  return [...prismesParDecor(scene, cat, () => true)].flatMap(({ pose, prop, sol, prismes }) => {
    const pleins = prismes.filter((_, i) => propMaterial(prop.volume.primitives[i].material, cat).opacity === undefined);
    const ecrans = Math.min(...pleins.map((p) => p.bas)) - sol < ACCROCHE_M ? pleins : tenants(pleins, TENANT_M / sceneMetresPerTile(scene))
      .map((t) => ({ bas: Math.min(...t.map((p) => p.bas)), haut: Math.max(...t.map((p) => p.haut)), contour: enveloppeConvexe(t.flatMap((p) => p.contour)) }));
    return ecrans.map((e) => ({ decor: pose, bas: e.bas, haut: e.haut, contour: e.contour.map(enReleve) }));
  });
}

function* projeterLesDecors(scene: Scene, cat: Catalogue, z: number, oeilM: number) {
  const contours: ContourDeDecor[] = [];
  for (const { pose, sol, primitives } of primitivesDesDecors(scene, cat, z)) {
    const haut = sol + oeilM;
    for (const faces of primitives) {
      const points: Point[] = [];
      let sommet = -Infinity;
      for (const { poly } of faces) {
        for (const [i, a] of poly.entries()) {
          sommet = Math.max(sommet, a.h);
          if (a.h <= haut) points.push({ x: a.x, y: a.y });
          const b = poly[(i + 1) % poly.length];
          if ((a.h <= haut) === (b.h <= haut)) continue;
          const t = (haut - a.h) / (b.h - a.h);
          points.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
        }
      }
      if (points.length) contours.push(Object.assign(enveloppeConvexe(points), { decor: pose, solM: sol, sommetM: sommet - sol }));
    }
    yield;
  }
  return contours;
}

/** Les corps des décors solides, au sol et aux étages des maisons (`solDEtage`), en mètres du relevé : ce qu'un pas contourne
 *  (`espaceLibre`). */
export function* releverLesObstacles(scene: Scene, cat: Catalogue, oeilM: number) {
  const { enReleve } = reperesDuReleve(scene);
  const obstacles: { decor: string; bas: number; haut: number; contour: Point[] }[] = [];
  for (const z of etagesDesDecors(scene, cat)) {
    const niveau = projection(scene, cat, z, oeilM);
    for (const _ of niveau.preparer()) yield;
    for (const c of niveau.lire()) {
      obstacles.push({ decor: c.decor, bas: c.solM, haut: c.solM + c.sommetM, contour: c.map(enReleve) });
      if (obstacles.length % 8 === 0) yield;
    }
  }
  return obstacles;
}

export const obstaclesDesDecors = (scene: Scene, cat: Catalogue, oeilM: number) => calculProgressif(releverLesObstacles(scene, cat, oeilM)).lire();

/** Découpe chaque parement sur les deux montants du seuil, y compris côté mitoyen. */
function mursDeLaMaison(e: Emprise, seuils: readonly PorteDuBati[], enCases: (p: { x: number; z: number }) => Point, mpc: number) {
  const murs: Point[][] = [];
  function pan(a: Point, b: Point, cote: number) {
    const longueur = Math.hypot(b.x - a.x, b.y - a.y);
    const ux = (b.x - a.x) / longueur, uy = (b.y - a.y) / longueur;
    const point = (t: number) => ({ x: a.x + t * ux, y: a.y + t * uy });
    const baies = seuils.filter((p) => (p.emprise === e.id ? p.cote : p.voisine!.cote) === cote).map((p) => {
      const centre = enCases(p), t = (centre.x - a.x) * ux + (centre.y - a.y) * uy;
      const r = p.largeur / (2 * mpc);
      return { debut: t - r, fin: t + r };
    }).sort((u, v) => u.debut - v.debut);
    let t = 0;
    for (const { debut, fin } of baies) {
      if (debut >= longueur) break;
      if (debut > t) murs.push([point(t), point(debut)]);
      t = Math.max(t, fin);
    }
    if (t < longueur) murs.push([point(t), b]);
  }
  e.contour.forEach((a, i) => pan(a, e.contour[(i + 1) % e.contour.length], i));
  for (const boucle of contourRecule(e.contour, RETOUR_DE_POSE_M / mpc)) for (const bord of boucle) {
    if ('cote' in bord) pan(bord.debut, bord.fin, bord.cote);
    else murs.push([bord.debut, bord.fin]);
  }
  return murs;
}

type Battant = { p: PorteDuBati; ferme: Point[]; ouvert: Point[] };
/** Une maison de la couche au pied : son contour quand il est plein, et ses murs, vantaux et conduits quand on y entre. */
type MaisonAuPied = { emprise: string; plein?: Point[]; ouverte?: { points: Point[]; murs: Point[][]; battants: Battant[]; conduits: Conduit[] } };
const maisonsRetenues = memoByRefDeps<Scene, MaisonAuPied[]>();

/** Les maisons de `scene` sur la couche `z`, quelle que soit la hauteur de l'œil. */
const maisonsAuPied = (scene: Scene, z: number, portes: readonly PorteDuBati[], conduits: readonly Conduit[], enCases: (p: { x: number; z: number }) => Point, mpc: number) =>
  maisonsRetenues(scene, [z, portes, conduits], () => {
    const parEmprise = new Map<string, { seuils: PorteDuBati[]; conduits: Conduit[] }>();
    if (z === 0) {
      function ajouter(emprise: string, porte: PorteDuBati) {
        const maison = parEmprise.get(emprise);
        if (maison) maison.seuils.push(porte);
        else parEmprise.set(emprise, { seuils: [porte], conduits: [] });
      }
      for (const p of portes) {
        ajouter(p.emprise, p);
        if (p.voisine && p.voisine.emprise !== p.emprise) ajouter(p.voisine.emprise, p);
      }
      if (parEmprise.size) for (const c of conduits) parEmprise.get(c.emprise)?.conduits.push(c);
    }
    return (scene.emprises ?? []).map((reference): MaisonAuPied => {
      const emprise = reference.id;
      const contour = contourAuNiveau(reference, z, mpc);
      const maison = parEmprise.get(emprise);
      if (!maison) return { emprise, plein: contour };
      const { seuils, conduits } = maison;
      const e = contour === reference.contour ? reference : { ...reference, contour };
      const entrees = seuils.filter((p) => !p.leveeM);
      const plein = e.batisseur?.type === 'cloture' || !entrees.length;
      const murs = plein ? [] : mursDeLaMaison(e, entrees, enCases, mpc);
      const battants = seuils.filter((p) => p.emprise === e.id).flatMap((p) => vantauxDePorte(p).map((v) => ({
        p, ferme: battantDePorte(v, 0).map(enCases), ouvert: battantDePorte(v, 1).map(enCases),
      })));
      const points = contour.concat(battants.flatMap(({ ouvert, ferme }) => [...ouvert, ...ferme]));
      return { emprise, plein: plein ? contour : undefined, ouverte: { points, murs, battants, conduits } };
    });
  });

/** Ce qu'un trajet ne compte pas : la cage de la maison qu'il monte, les murs de celles dont un plan les porte (`espaceLibre`), et les décors. */
export interface HorsDuTrajet { cage?: string; murs?: ReadonlySet<string>; decors?: true }

type EstOuverte = (porte: PorteDuBati) => boolean;
type Passage = (depart: Point, arrivee: Point, hors?: HorsDuTrajet) => boolean;
/** Ce que le bâti met sur la route d'un corps de rayon `rayonM`, haut de `oeilM`. */
interface SurLaRoute { portes: readonly PorteDuBati[]; courtines: readonly (readonly Point[])[]; conduits: readonly Conduit[]; escaliers: readonly EscalierDuBati[]; rayonM: number }

/** Le passage de l'œil sur la couche `z`, ses battants dans l'état de `estOuverte`. */
export const passageDeLOeil = (scene: Scene, cat: Catalogue, z: number, oeilM: number, portes: readonly PorteDuBati[], estOuverte: EstOuverte): Passage =>
  passagesDuCorps(scene, cat, z, oeilM, { portes, courtines: [], conduits: [], escaliers: [], rayonM: RAYON_DE_L_OEIL_M })(estOuverte);

/** Décors pleins, murs ajourés au rez-de-chaussée et vantaux dans leur position courante, au passage d'un corps : son
 *  passage selon l'état des battants. */
export function passagesDuCorps(scene: Scene, cat: Catalogue, z: number, oeilM: number,
  { portes, courtines, conduits, escaliers, rayonM }: SurLaRoute): (estOuverte: EstOuverte) => Passage {
  const mpc = sceneMetresPerTile(scene), rayon = rayonM / mpc, r2 = rayon ** 2;
  const { enScene, enReleve } = reperesDuReleve(scene);
  const enCases = (p: { x: number; z: number }) => enScene({ x: p.x, y: p.z });
  type Maison = Omit<NonNullable<MaisonAuPied['ouverte']>, 'points'> & { emprise: string; cage?: EscalierDuBati };
  /** Un contour plein, celui de la maison `emprise` ou d'un décor, ou une maison où l'on entre. */
  type Obstacle = { plein: readonly Point[]; emprise?: string; decor?: true } | { plein?: undefined; maison: Maison };
  const cages = new Map<string, EscalierDuBati>();
  if (z === 0) for (const c of escaliers) if (!c.baseM) cages.set(c.emprise, c);
  function* obstacles(): Generator<readonly [BoiteDuPlan, Obstacle]> {
    for (const contour of contoursDesDecors(scene, cat, z, oeilM)) yield [boiteDe(contour, rayon), { plein: contour, decor: true }];
    for (const courtine of courtines) yield [boiteDe(courtine, rayon), { plein: courtine }];
    for (const { emprise, plein, ouverte } of maisonsAuPied(scene, z, portes, conduits, enCases, mpc)) {
      if (plein) yield [boiteDe(plein, rayon), { plein, emprise }];
      if (ouverte) yield [boiteDe(ouverte.points, rayon), { maison: { ...ouverte, emprise, cage: cages.get(emprise) } }];
    }
  }
  const unObstacle = indexDeBoites(obstacles(), 16 / mpc);
  return (estOuverte) => (depart, arrivee, hors) => !unObstacle(depart, arrivee, (o) => {
    if (o.plein) return !(o.decor && hors?.decors) && !(o.emprise && hors?.murs?.has(o.emprise)) && toucheLeBati(o.plein, r2, depart, arrivee);
    const m = o.maison;
    if (!hors?.murs?.has(m.emprise) && m.murs.some((mur) => toucheLeBati(mur, r2, depart, arrivee))) return true;
    if (m.battants.some(({ p, ouvert, ferme }) => {
      const leve = estOuverte(p);
      return !(leve && p.leveeM) && toucheLeBati(leve ? ouvert : ferme, r2, depart, arrivee);
    })) return true;
    if (!m.conduits.length && !m.cage) return false;
    const de = enReleve(depart), vers = enReleve(arrivee);
    return !!m.cage && m.cage.emprise !== hors?.cage && toucheLaVis(m.cage, de, vers, rayonM)
      || !passageEntreConduits(m.conduits, 0, oeilM, de, vers, rayonM);
  });
}
