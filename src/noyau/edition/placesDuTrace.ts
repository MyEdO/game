/** Les places d'un secteur tracé : ce qui se tient au milieu des rues larges, des cours et des prés que rien ne garnit. PUR. MyEdO/game#7949 */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { GenreDeMaison } from '../../data/schemas/grammaire/bati';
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
/** Un décor d'un groupe : sa place (m) depuis le milieu, `u` le long du mur voisin et `v` en s'en éloignant, et son cap (degrés), 0 dos au mur. */
type Piece = readonly [prop: IdDeDecor, u: number, v: number, cap?: number];
type Groupe = readonly Piece[];

const PUITS: Groupe = [['puits', 0, 0], ['abreuvoir', 0.2, 2, 4], ['tonneau', -1.7, 0.6]];
const CHARROI: Groupe = [['charrette-chargee', 0, 0, 6], ['caisse', -0.6, -1.7, 12], ['caisse-a-claire-voie', 0.6, -1.6, -8], ['pile-de-sacs', 0.2, 1.7, 5]];
/** Ce qui garnit une place, selon le genre de la maison la plus proche. */
const GROUPES: Readonly<Record<GenreDeMaison, readonly Groupe[]>> = {
  artisan: [
    [['charrette', 0, 0, 8], ['tas-de-bois', -0.4, -1.9], ['caisse', 1.2, -1.6, 15]],
    [['scie-chevalet', 0, 0], ['tas-de-bois', -2, -0.4, 90], ['tronc-couche', 0.3, 1.3, 8]],
    PUITS,
    [['table-a-treteaux', -0.5, 0], ['table-a-treteaux', 0.5, 0], ['banc', 0, 0.9, 180], ['banc', 0, -0.9], ['tonneau', 1.8, -0.5]],
  ],
  marchand: [
    CHARROI, [['etal-de-drapier', 0, 0], ['ballots-de-hardes', 2.8, 0.2, 90], ['caisse', -2.6, -0.4, 10]], PUITS,
    [['haquet-de-barils', 0, 0, 90], ['tonneaux-pile', -0.8, -1.8], ['diable-de-debardeur', 0.9, -1.6, 20]],
  ],
  place: [
    [['fontaine', 0, 0], ['banc-de-pierre', 0, 2.2, 180], ['banc-de-pierre', 0, -2.2], ['banc-de-pierre', 2.2, 0, 270], ['banc-de-pierre', -2.2, 0, 90]],
    [['etal-de-primeurs', 0, 0], ['caisse-a-claire-voie', 2.6, -0.3, 10], ['tonneau', -2.6, -0.3]], PUITS,
    [['lampadaire-a-deux-lanternes', 0, 0], ['banc-a-dossier', -0.6, 1.1], ['banc-a-dossier', 0.6, 1.1], ['banc-a-dossier', 0, -1.1, 180]],
    [['etal-de-potier', 0, 0], ['caisse', 2.7, 0, 12], ['pile-de-sacs', -3, -0.2, 90]],
  ],
  quais: [
    [['fleau-a-ballots', 0, 0], ['cargaison-bachee', -0.4, 1.9, 4], ['pile-de-sacs', 0.2, -1.8]],
    [['sechoir-a-poisson', 0, 0], ['filet', 0.2, 1.6, 180], ['caisse-a-claire-voie', 2.6, 0.3, 14]], CHARROI,
    [['cargaison-bachee', 0, 0], ['tonneaux-pile', -0.6, -1.4], ['rouleau-de-cordage', 1.2, -1.3, 30], ['diable-de-debardeur', 1.9, 0.2, -20]],
  ],
  villas: [
    [['fontaine', 0, 0], ['haie-de-buis', 0, 2.2], ['haie-de-buis', 0, -2.2], ['if-taille', 2.3, 2.1], ['if-taille', -2.3, 2.1], ['if-taille', 2.3, -2.1], ['if-taille', -2.3, -2.1]],
    [['massif-de-fleurs', 0, 0], ['massif-de-fleurs', 0, 0.95], ['banc-de-pierre', 0, -1.6], ['if-taille', 1.9, 0.4], ['if-taille', -1.9, 0.4]],
    [['statue', 0, 0], ['haie-de-buis', 1.8, 0, 90], ['haie-de-buis', -1.8, 0, 90], ['massif-de-fleurs', 0, 1.6]],
  ],
  bastion: [
    [['quintaine', 0, 0], ['ratelier-de-hallebardes', 0, -2.4], ['banc', 2.4, -1.4, 270]],
    [['mannequin', -1.5, 0], ['mannequin', 0, 0], ['mannequin', 1.5, 0], ['ratelier-d-arbaletes', 0, 2.6, 180]],
    [['pile-de-boulets', 0, 0], ['pile-de-boulets', 1.5, 0], ['barils-de-poudre', 0.6, -1.6]],
    [['brasero', 0, 0], ['banc', 0, 1.4, 180], ['banc', 0, -1.4], ['tonneau', 1.7, 0.2]], CHARROI,
  ],
  roc: [
    [['lampadaire-a-deux-lanternes', 0, 0], ['banc-de-pierre', 0, 1.3], ['banc-de-pierre', 0, -1.3, 180]], PUITS,
    [['statue', 0, 0], ['banc-de-pierre', 1.9, 0, 90], ['banc-de-pierre', -1.9, 0, 270]], [['fontaine', 0, 0], ['banc-de-pierre', 0, 2.2], ['banc-de-pierre', 0, -2.2, 180]],
  ],
  dawi: [
    [['statue-d-ancetre-nain', 0, 0], ['siege-de-pierre-nain', -1.4, 1.2, 30], ['siege-de-pierre-nain', 1.4, 1.2, -30]],
    [['table-ronde-naine', 0, 0], ['siege-de-pierre-nain', 0, 1.3, 180], ['siege-de-pierre-nain', 1.3, 0, 270], ['siege-de-pierre-nain', -1.3, 0, 90]],
    [['haquet-de-barils', 0, 0, 90], ['barils-en-chantier', -0.2, -1.8]],
  ],
  taudis: [
    [['feu-camp', 0, 0], ['tronc-couche', 0, 1.6], ['caisse-eventree', -1.7, 0.2, 20]],
    [['tas-d-ordures', 0, 0], ['tonneau-creve', 1.7, 0.2, 40], ['baquets-de-ruelle', -0.2, -1.4]],
    [['linge-tendu', 0, 0], ['baquets-de-ruelle', 0, 1.1, 8], ['caisse-eventree', 1.9, 0.4, 25]],
  ],
};
/** Ce qui garnit un pré, dont l'herbe ne porte ni étal ni charroi. */
const AU_PRE: readonly Groupe[] = [
  [['tilleul', 0, 0], ['banc', 0, 1.5], ['banc', 0, -1.5, 180]],
  [['pommier', 0, 0], ['tas-foin', 1.5, 1.7], ['banc', -1.2, 0.8, 300]],
  [['tas-foin', 0, 0], ['charrette', 0.4, 1.9, 5]],
  [['buisson', 0, 0], ['bruyere', 1.7, 0.4], ['rocher', -1.6, 0.6], ['tronc-couche', 0.2, -1.6, 12]],
];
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

  const neufs: DecorPose[] = [], pris: Point[][] = [], poses = ville.decors.filter((d) => !d.z).map((d) => ({ prop: d.decor?.id, p: enReleve(d.pos) }));
  const tient = (q: readonly Point[], corps: readonly Point[]) => {
    const boite = boiteDe(q, A_UN_MUR_M), de = { x: boite.x0, y: boite.y0 }, vers = { x: boite.x1, y: boite.y1 };
    return !murs(de, vers, (m) => seGenent(m.contour, q, A_UN_MUR_M) || seGenent(m.contour, corps, 0)) && !interdits.some((c) => seGenent(c, q, A_UN_MUR_M)) && !decors(de, vers, (c) => seGenent(c, q, A_UN_DECOR_M));
  };
  for (const { p, maison, face } of milieux) {
    if (pris.some((c) => ecartAu(p, c) < PLACE.decor)) continue;
    const terrain = terrainSous(p), genre = maison.batisseur && 'genre' in maison.batisseur ? maison.batisseur.genre : undefined;
    const choix = terrain?.eau ? [] : terrain && terrain.id === solNaturel && genre !== 'villas' ? AU_PRE : genre ? GROUPES[genre] : [];
    const dAlentour = poses.filter((d) => Math.hypot(d.p.x - p.x, d.p.y - p.y) < PLACE.quartier);
    const rangs = new Map(choix.map((g, i) => [g, dAlentour.filter((d) => d.prop === g[0][0]).length + hash32('place', maison.id, i) / 2 ** 33]));
    for (const groupe of [...choix].sort((a, b) => rangs.get(a)! - rangs.get(b)!)) {
      const angle = face * Math.PI / 180, nx = Math.sin(angle), nz = -Math.cos(angle);
      const pieces = groupe.map(([prop, u, v, cap = 0]) => {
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
