/** Les places d'un secteur tracé : ce qui se tient au milieu des rues larges, des cours et des prés que rien ne garnit. PUR. MyEdO/game#7949 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { encombrementDuProp, SOUS_LA_RAMURE_M } from '../../data/schemas/props.types';
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';
import { hash32 } from '../../lib/hash';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { contourDuGabarit, milieuDe, type PoseDeMeuble, seGenent } from '../monde/batiment/mobilier';
import { cotesDe, type Point } from '../monde/batiment/plan';
import { reperesDuReleve } from '../monde/reperesDuReleve';
import type { Emprise, Scene } from '../monde/scene';
import { contourDuMeuble, poserLeMeuble } from './meublesDuTrace';

type IdDeDecor = NonNullable<DecorPose['decor']>['id'];

/** Ce qu'il faut de vide (m) au milieu d'une place : jusqu'au premier mur, au moins et au plus, et jusqu'au premier décor ; et d'où ce qui se tient déjà fait préférer autre chose. */
const PLACE = { mur: 5, loin: 16, decor: 6.5, quartier: 60 };
/** Ce que chaque pièce laisse (m) devant un mur, une montée ou une rive, et autour d'un autre décor. */
const A_UN_MUR_M = 2, A_UN_DECOR_M = 1.2;
/** Le pas (m) dont se cherche le milieu d'une place, et le côté (m) d'une cellule où se rangent murs et décors. */
const PAS_M = 1.5, CELLULE_M = 16;

const ecartAu = (p: Point, contour: readonly Point[]) => (dansLeContour(p, contour) ? 0 : Math.sqrt(Math.min(...cotesDe(contour).map(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b)))));

/** Le sol nu d'une ville, où peut s'ouvrir une place. */
export interface SolDeVille extends Pick<Scene, 'fleuve' | 'sols' | 'montees' | 'terrasses'> { emprises: readonly Emprise[]; decors: readonly DecorPose[] }

/**
 * Les décors neufs qui garnissent les places vides de `ville` dont le mur le plus proche est à l'une des `emprises`, chacun nommé par `idLibre` depuis
 * cette maison. Le groupe posé suit le genre de la maison, ou l'herbe sous lui, et ce que le quartier a le moins d'abord ; il laisse passer entre lui et les murs, les
 * montées, les bords des terrasses, le fleuve et les autres décors.
 */
export function garnirLesPlaces(emprises: readonly Emprise[], ville: SolDeVille, rep: RepereTrace, cat: Catalogue, idLibre: (maison: string, prop: IdDeDecor) => string): DecorPose[] {
  const { enReleve, enScene } = reperesDuReleve(rep), siennes = new Set(emprises), portee = PLACE.loin + PAS_M;
  const zone = boiteDe(emprises.flatMap((e) => e.contour.map(enReleve)), portee), autour = (p: Point, m: number) => [{ x: p.x - m, y: p.y - m }, { x: p.x + m, y: p.y + m }] as const;
  const touche = (c: readonly Point[]) => { const b = boiteDe(c); return b.x0 <= zone.x1 && b.x1 >= zone.x0 && b.y0 <= zone.y1 && b.y1 >= zone.y0; };
  const maisons = ville.emprises.map((e) => ({ e, contour: e.contour.map(enReleve) })).filter(({ contour }) => touche(contour));
  const murs = indexDeBoites(maisons.map((m) => [boiteDe(m.contour), m] as const), CELLULE_M);
  const dehors = ville.decors.filter((d) => !d.z && touche([enReleve(d.pos)])).map((d) => contourDuMeuble(d, rep, cat)).filter((c) => !murs(milieuDe(c), milieuDe(c), (m) => dansLeContour(milieuDe(c), m.contour)));
  const decors = indexDeBoites(dehors.map((c) => [boiteDe(c), c] as const), CELLULE_M), montees = (ville.montees ?? []).map((m) => m.contour.map(enReleve)).filter(touche);
  const rives = (ville.fleuve ?? []).slice(1).map((est, i) => { const o = ville.fleuve![i]; return [{ x: o.x, y: o.nord }, { x: est.x, y: est.nord }, { x: est.x, y: est.sud }, { x: o.x, y: o.sud }]; });
  const bords = (ville.terrasses ?? []).flatMap((t) => cotesDe(t.contour.map(enReleve))).map(({ a, b }) => [a, b]);
  const interdits = [...montees, ...bords.filter(touche), ...rives.filter(touche)], sols = [...(ville.sols ?? [])].reverse();
  const terrainSous = (p: Point) => { const q = enScene(p); return entreeDe('terrains', sols.find((s) => dansLeContour(q, s.contour))?.terrain.id, cat); }, solNaturel = cat['semences-de-scene.json']?.terrain.id;

  const milieux: { p: Point; vide: number; maison: Emprise; face: number }[] = [];
  for (let y = zone.y0; y <= zone.y1; y += PAS_M) for (let x = zone.x0; x <= zone.x1; x += PAS_M) {
    const p = { x, y }, [de, vers] = autour(p, PLACE.loin);
    let mur = Infinity, pres: (typeof maisons)[number] | undefined;
    if (murs(de, vers, (m) => { const d = ecartAu(p, m.contour); if (d < mur) { mur = d; pres = m; } return d < PLACE.mur; }) || mur > PLACE.loin || !siennes.has(pres!.e)) continue;
    let decor: number = PLACE.loin;
    if (decors(...autour(p, PLACE.decor), (c) => { decor = Math.min(decor, ecartAu(p, c)); return decor < PLACE.decor; })) continue;
    const { a, b } = cotesDe(pres!.contour).reduce((m, c) => (carreDeLaDistanceAuSegment(p, c.a, c.b) < carreDeLaDistanceAuSegment(p, m.a, m.b) ? c : m));
    const n = { x: a.y - b.y, y: b.x - a.x }, s = Math.sign((p.x - a.x) * n.x + (p.y - a.y) * n.y) || 1;
    milieux.push({ p, vide: Math.min(mur, decor), maison: pres!.e, face: Math.atan2(s * n.x, -s * n.y) * 180 / Math.PI });
  }
  milieux.sort((a, b) => b.vide - a.vide || a.p.y - b.p.y || a.p.x - b.p.x);

  const groupes = collectionDuCatalogue('groupesDePlace', cat), neufs: DecorPose[] = [], pris: Point[][] = [], poses = ville.decors.filter((d) => !d.z).map((d) => ({ prop: d.decor?.id, p: enReleve(d.pos) }));
  const tient = (q: readonly Point[], corps: readonly Point[]) => {
    const boite = boiteDe(q, A_UN_MUR_M), de = { x: boite.x0, y: boite.y0 }, vers = { x: boite.x1, y: boite.y1 };
    return !murs(de, vers, (m) => seGenent(m.contour, q, A_UN_MUR_M) || seGenent(m.contour, corps, 0)) && !interdits.some((c) => seGenent(c, q, A_UN_MUR_M)) && !decors(de, vers, (c) => seGenent(c, q, A_UN_DECOR_M));
  };
  for (const { p, maison, face } of milieux) {
    if (pris.some((c) => ecartAu(p, c) < PLACE.decor)) continue;
    const terrain = terrainSous(p), genre = maison.batisseur && 'genre' in maison.batisseur ? maison.batisseur.genre : undefined;
    const choix = terrain?.eau ? [] : terrain && terrain.id === solNaturel && genre !== 'villas' ? groupes.filter((g) => g.pre) : groupes.filter((g) => genre && g.genres?.includes(genre));
    const dAlentour = poses.filter((d) => Math.hypot(d.p.x - p.x, d.p.y - p.y) < PLACE.quartier);
    const rangs = new Map(choix.map((g, i) => [g, dAlentour.filter((d) => d.prop === g.pieces[0].decor.id).length + hash32('place', maison.id, i) / 2 ** 33]));
    for (const groupe of [...choix].sort((a, b) => rangs.get(a)! - rangs.get(b)!)) {
      const angle = face * Math.PI / 180, nx = Math.sin(angle), nz = -Math.cos(angle);
      const pieces = groupe.pieces.map(({ decor: { id: prop }, u, v, cap = 0 }) => {
        const pose: PoseDeMeuble = { x: p.x + nz * u + nx * v, z: p.y - nx * u + nz * v, lacet: (face + cap + 360) % 360, niveau: 0 };
        const donnee = entreeDe('props', prop, cat)!;
        return { prop, pose, corps: contourDuGabarit(encombrementDuProp(donnee), pose), pied: contourDuGabarit(encombrementDuProp(donnee, SOUS_LA_RAMURE_M), pose) };
      });
      if (!pieces.every(({ pied, corps }) => tient(pied, corps))) continue;
      for (const { prop, pose, pied } of pieces) { poses.push({ prop, p: { x: pose.x, y: pose.z } }); pris.push(pied); neufs.push(...poserLeMeuble([], idLibre(maison.id, prop), prop, pose, rep, cat)); }
      break;
    }
  }
  return neufs;
}
