import { sceneMetresPerTile } from '../../../geometry/grid';
import {
  carreDeLaDistanceAuSegment,
  dansLeContour,
  enveloppeConvexe,
  seCoupent,
} from '../../../geometry/contour';
import type { Scene } from '../scene';
import type { DecorsDuBati } from '../volume/partsDesCases';
import { emprisesDuBati, normaleDehors, planAuNiveau, type Emprise3 } from './angles';
import { atelierDeBati, patine, type AtelierDeBati, type PieceDeBati, type PointDeBati, type UvDeBati } from './atelier';
import { combleHabitable } from './combleHabitable';
import { battantsOuverts } from './charniere';
import type { EscalierDuBati } from './escaliersDuBati';
import { boutsDeVolee, type PlanDuBatiment } from '../batiment/plan';
import { portesDuDedans } from '../batiment/batir';
import { parcoursGarde } from '../batiment/verifications';
import { accesAuxPassages } from '../batiment/volees';
import { contourDuFoyer, type DedansDeMaison, dimensionsDeGaine, implantationCheminee, passageDuConduit, type FoyerDuBati } from './implantationCheminee';
import type { PorteDuBati } from './portesDuBati';
import type { MaisonMarchande } from './comble';
import { appareilDe, couleur, type Plan } from './lot';
import { monterDesMoellons } from './moellons';
import { croisements, type Souche } from './toiture';
import { boucheLaVitre, releverLesVitres, type Vitre } from './vitres';

type Point = { x: number; y: number };

/** Contour en mètres du relevé (y = z), entre deux altitudes absolues. */
export interface Conduit {
  emprise: string;
  contour: Point[];
  bas: number;
  haut: number;
  /** La souche, du comble à sa bouche. */
  sortie?: true;
}

/** La teinte de la pierre d'un âtre. */
const PIERRE_D_ATRE = 0xf0d8ae;

function atre(a: AtelierDeBati, f: FoyerDuBati, hauteur: number) {
  const { largeur: w, profondeur: d } = f, { box, rod, face } = a;
  a.base(f.x, f.z, f.a);
  const socle = hauteur * 0.095, linteau = hauteur * 0.845, bouche = linteau - socle;
  box(0, socle / 2, 0, w, socle, d, 'stone', 0x91806d, 1.15);
  box(0, socle + bouche / 2, -0.385 * d, w * 0.88, bouche, d * 0.23, 'brick', 0x594139, 1.35);
  a.panel('brick', 0x2d2624, 0, socle, -0.265 * d, w * 0.56, bouche, w / 2, bouche / 1.2);
  for (const s of [-1, 1]) {
    const x = s * w * 0.357;
    for (const y of [socle + bouche * 0.065, linteau - bouche * 0.065])
      box(x, y, d * 0.035, w * 0.192, bouche * 0.13, d * 0.62, 'stone', 0xb09d80, 1.15);
  }
  box(0, (linteau + hauteur) / 2, -d * 0.035, w * 0.97, hauteur - linteau, d * 0.93, 'stone', 0xa9987f, 1.47);
  const dessous = (u: number, v: number): PointDeBati => [u * w, linteau, v * d];
  face('stone', 0x56493d, [dessous(-0.485, -0.5), dessous(0.485, -0.5), dessous(0.485, 0.43), dessous(-0.485, 0.43)]);
  box(0, socle, 0, w * 0.53, 0.012, d * 0.5, 'stone', 0x342c28);
  const ep = d * 0.113;
  for (const s of [-1, 1]) {
    const y = socle + ep * 0.5 + 0.006;
    rod([-w * 0.235, y, s * d * 0.117], [w * 0.19, y, s * d * 0.09], ep, ep, 0x553623, 'oak');
  }
  rod([-w * 0.17, socle + 1.5 * ep, d * 0.14], [w * 0.216, socle + 1.5 * ep, -d * 0.125], ep, ep, 0x724629, 'oak');
  a.feu(0, socle + 1.5 * ep, 0, 'flamme');
  for (const s of [-1, 1]) {
    const [x, , z] = a.pt(s * w * 0.357, 0, 0.015 * d), jambage = contourDuFoyer(x, z, f.a, w * 0.165, d * 0.59);
    monterDesMoellons(a, socle, jambage, linteau, jambage, PIERRE_D_ATRE);
    a.base(f.x, f.z, f.a);
  }
}

/** La hauteur (m) de la hotte qui serre dans sa gaine la fumée d'un foyer posé, et ce qu'elle laisse sous le plafond. */
const HOTTE_M = 1.3, SOUS_PLAFOND_M = 0.4;

/** Ce qu'un foyer dresse toujours au-dessus du sol (m), où que monte son conduit. */
const PIED_DU_FOYER_M = 0.5;

function trajet(s: Souche, f: FoyerDuBati, story: number, redresser = false) {
  const { emprise, x, z, largeur } = f;
  const g = dimensionsDeGaine(f);
  const gaine = contourDuFoyer(x, z, f.a, g.largeur, g.profondeur);
  const sortie = contourDuFoyer(...s.centre, s.a, s.w, s.d);
  const decalage = Math.round((f.a - s.a) / (Math.PI / 2));
  const sommet = sortie.map((_, i) => sortie[((i + decalage) % 4 + 4) % 4]);
  const ecart = Math.hypot(s.centre[0] - x, s.centre[1] - z);
  const c = Math.cos(s.a), sin = Math.sin(s.a);
  const plafond = (contour: Point[]) => {
    const coins = contour.map((q): Plan => {
      const dx = q.x - s.x, dz = q.y - s.z;
      return [dx * c + dz * sin, dz * c - dx * sin];
    });
    const plis = coins.flatMap((p, i) => croisements(p, coins[(i + 1) % 4], s.lignes));
    return Math.min(...[...coins, ...plis].map(([u, v]) => s.skin(u, v))) - 0.1;
  };
  const n = Math.min(24, Math.max(1, Math.ceil(ecart / 0.32)));
  const sections = [{ contour: sommet, y: s.low }];
  const chuteCourte = Math.min(1.1, 0.38 + ecart * 0.62, Math.max(0.18, s.low - s.h + 0.48));
  const chute = redresser ? Math.max(chuteCourte, Math.min(ecart, 1.8, s.low - 2.15)) : chuteCourte;
  for (let k = n - 1; k >= 0; k--) {
    const t = k / n;
    const contour = gaine.map((p, i) => ({
      x: p.x + (sommet[i].x - p.x) * t,
      y: p.y + (sommet[i].y - p.y) * t,
    }));
    const y = Math.min(plafond(contour), sections[0].y - chute / n);
    sections.unshift({ contour, y });
  }
  const depart = sections[0].y;
  const hotte = f.departM === undefined ? Math.min(2.07, 1.12 + largeur * 0.61, depart * 0.91)
    : Math.max(f.departM, Math.min(f.departM + HOTTE_M, depart, Math.max(f.departM + 0.4, (Math.floor(f.departM / story) + 1) * story - SOUS_PLAFOND_M)));
  const conduits: Conduit[] = [
    { emprise, contour: f.contour, bas: f.departM ?? 0, haut: hotte },
    { emprise, contour: gaine, bas: hotte, haut: depart },
  ];
  for (let i = 1; i < sections.length; i++) {
    const bas = sections[i - 1], haut = sections[i];
    conduits.push({ emprise, contour: enveloppeConvexe([...bas.contour, ...haut.contour]), bas: bas.y, haut: haut.y });
  }
  conduits.push({ emprise, contour: sommet, bas: s.low, haut: s.high, sortie: true });
  return { f, s, story, conduits, sections, gaine, hotte, depart, rapport: ecart / (s.low - depart) };
}

/** La maille (m) de la brique et de la pierre d'un conduit. */
const MAILLE_M = 1.63;
/** Maçonne au repère du foyer (`x`, `z`) une gaine à quatre pans, de `pied` à `tete`, sa pierre à plat sur chaque pan ; rend où en est la maille au premier coin de chaque tête. */
function macon(a: AtelierDeBati, x: number, z: number) {
  a.base(x, z);
  const point = (p: Point, y: number): PointDeBati => [p.x - x, y, p.y - z];
  return (bas: number, pied: Point[], haut: number, tete: Point[], mat: string, teinte: number, origines?: UvDeBati[]) =>
    pied.map((bout, i): UvDeBati => {
      const j = (i + 1) % 4, coin = pied[j], [u0, v0] = origines?.[i] ?? [0, 0];
      const longueur = Math.hypot(bout.x - coin.x, bout.y - coin.y), ux = (bout.x - coin.x) / longueur, uy = (bout.y - coin.y) / longueur;
      const maille = (p: Point, y: number): UvDeBati => {
        const u = (p.x - coin.x) * ux + (p.y - coin.y) * uy, recul = (p.y - coin.y) * ux - (p.x - coin.x) * uy;
        return [u0 + u / MAILLE_M, v0 + Math.hypot(y - bas, recul) / MAILLE_M];
      };
      const uv = [maille(coin, bas), maille(bout, bas), maille(tete[i], haut), maille(tete[j], haut)];
      a.face(mat, teinte, [point(coin, bas), point(bout, bas), point(tete[i], haut), point(tete[j], haut)], 1, 1, 0, 0, uv);
      return uv[3];
    });
}

/** Du centre d'un foyer au mur de pierre qui prend sa fumée, au plus. */
const PORTEE_DE_LA_HOTTE_M = 2;
/** L'écart (m) de deux foyers sous lequel une souche les sert tous deux. */
const FOYERS_VOISINS_M = 2.5;
/** Ce que le conduit d'une souche partagée court en travers, au plus, par mètre qu'il monte, avant que chaque groupe de foyers ne prenne la sienne. */
const PENTE_PARTAGEE = 4;
/** Le mur d'une forteresse, de sa rive à son parement intérieur. */
const PAREMENT_M = 0.45;

/** La hotte d'un foyer adossé au mur d'une forteresse : la gaine monte dans l'épaisseur du mur et s'ouvre dehors sous un larmier. */
function hotteAuMur(a: AtelierDeBati, plan: Emprise3, f: FoyerDuBati, { story, pierre }: MaisonMarchande, vitres: readonly Vitre[]): Conduit[] {
  const bas = f.departM!, niveau = Math.floor(bas / story), etage = planAuNiveau(plan, niveau);
  const mur = etage.anneau.map(([x, y]) => ({ x, y })), ici = { x: f.x, y: f.z };
  if (niveau < 0 || !dansLeContour(ici, mur)) return [];
  const cotes = mur.map((p, i) => carreDeLaDistanceAuSegment(ici, p, mur[(i + 1) % mur.length]));
  const cote = cotes.indexOf(Math.min(...cotes)), d = Math.sqrt(cotes[cote]);
  if (d > PORTEE_DE_LA_HOTTE_M) return [];
  const [nx, , nz] = normaleDehors(etage, cote), g = dimensionsDeGaine(f), pied = contourDuFoyer(f.x, f.z, f.a, g.largeur, g.profondeur);
  const recul = Math.max(0, d - PAREMENT_M), tete = pied.map((p) => ({ x: p.x + nx * recul, y: p.y + nz * recul }));
  const haut = Math.min(bas + 1.3, (niveau + 1) * story - 0.35);
  const conduit = { emprise: f.emprise, contour: enveloppeConvexe([...pied, ...tete]), bas, haut };
  if (vitres.some((v) => boucheLaVitre(v, conduit))) return [];
  a.rattacher(f.emprise, null, 'masse');
  monterDesMoellons(a, bas, pied, haut, tete, PIERRE_D_ATRE);
  a.base(f.x + nx * d, f.z + nz * d, Math.atan2(nx, nz));
  a.box(0, haut + 0.3, 0.12, 0.8, 0.12, 0.3, 'ashlar', couleur(pierre));
  for (const u of [-1, 1]) a.box(u * 0.17, haut + 0.06, 0.12, 0.12, 0.36, 0.26, 'ashlar', couleur(pierre));
  a.box(0, haut - 0.17, 0.12, 0.46, 0.1, 0.3, 'ashlar', couleur(pierre));
  a.panel('ashlar', patine(couleur(pierre), 0.2), 0, haut - 0.12, 0.01, 0.22, 0.36, 0.1, 0.1);
  return [conduit];
}

function raccorder(a: AtelierDeBati, { f, s, sections, gaine, hotte, depart }: ReturnType<typeof trajet>) {
  const { emprise, x, z, largeur, profondeur } = f;
  a.rattacher(emprise, null, 'masse');
  const linteau = hotte * 0.64, aBatir = f.departM === undefined;
  if (aBatir) atre(a, f, linteau);
  monterDesMoellons(a, aBatir ? linteau : f.departM!, aBatir ? contourDuFoyer(x, z, f.a, largeur * 0.88, profondeur * 0.8) : f.contour, hotte, gaine, PIERRE_D_ATRE);
  const maconner = macon(a, x, z);
  maconner(hotte, gaine, depart, gaine, 'brick', 0x995f4d);
  let maille: UvDeBati[] | undefined;
  for (let i = 1; i < sections.length; i++) {
    const bas = sections[i - 1], haut = sections[i];
    maille = maconner(bas.y, bas.contour, haut.y, haut.contour, s.finish, s.tint, maille);
  }
}

/** Le foyer d'un décor à conduit (`PropData.conduit`), de son départ de fumée : le rectangle qui l'enferme, à l'équerre de
 *  son plus long côté. */
function foyerDeDecor(emprise: string, depart: readonly Point[], departM: number): FoyerDuBati {
  const quart = Math.PI / 2;
  const cotes = depart.map((p, i) => {
    const q = depart[(i + 1) % depart.length], angle = Math.atan2(q.y - p.y, q.x - p.x);
    return { longueur: Math.hypot(q.x - p.x, q.y - p.y), a: angle - Math.round(angle / quart) * quart };
  });
  const long = Math.max(...cotes.map((c) => c.longueur)) - 1e-6;
  const a = cotes.filter((c) => c.longueur >= long).reduce((x, y) => Math.abs(y.a) < Math.abs(x.a) ? y : x).a;
  const c = Math.cos(a), s = Math.sin(a), us = depart.map((p) => p.x * c + p.y * s), vs = depart.map((p) => p.y * c - p.x * s);
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
  const u = (u0 + u1) / 2, v = (v0 + v1) / 2, x = u * c - v * s, z = u * s + v * c, largeur = u1 - u0, profondeur = v1 - v0;
  return { emprise, x, z, a, largeur, profondeur, contour: contourDuFoyer(x, z, a, largeur, profondeur), departM };
}

const milieuDesFoyers = (foyers: readonly FoyerDuBati[]): FoyerDuBati => ({
  ...foyers[0],
  x: foyers.reduce((t, f) => t + f.x, 0) / foyers.length,
  z: foyers.reduce((t, f) => t + f.z, 0) / foyers.length,
});

/** Dit si des conduits laissent atteindre tout le dedans de `plan`, les `portes` de sa maison et celles du dedans ouvertes. */
function gardeDuDedans(plan: PlanDuBatiment, portes: readonly PorteDuBati[]) {
  const emprises = new Set(plan.planchers.flatMap((c) => c.emprise ?? [])), [premiere] = emprises;
  return parcoursGarde(plan, battantsOuverts([...portes.filter((p) => emprises.has(p.emprise)), ...portesDuDedans(plan, premiere)]));
}

/** Les `foyers` d'une maison, réunis de proche en proche : ceux que `FOYERS_VOISINS_M` sépare au plus partagent une souche. */
function foyersVoisins(foyers: readonly FoyerDuBati[]): FoyerDuBati[][] {
  const groupes: FoyerDuBati[][] = [];
  for (const f of foyers) {
    const touches = groupes.filter((g) => g.some((o) => Math.hypot(o.x - f.x, o.z - f.z) <= FOYERS_VOISINS_M));
    for (const g of touches) groupes.splice(groupes.indexOf(g), 1);
    groupes.push([...touches.flat(), f]);
  }
  return groupes;
}

function* positions(s: Souche, plan: Emprise3, aFuir?: Point, foyer?: FoyerDuBati) {
  if (!foyer) yield s;
  const mur = plan.anneau.map(([x, y]) => ({ x, y }));
  const c = Math.cos(s.a), sin = Math.sin(s.a);
  const direction = foyer ? foyer.a + Math.PI / 2 : aFuir ? Math.atan2(s.centre[1] - aFuir.y, s.centre[0] - aFuir.x) : s.a;
  const pas = foyer ? 0.24 : 0.48;
  const rayon = foyer ? 2.4 : Math.max(...mur.map((p) => Math.hypot(p.x - s.centre[0], p.y - s.centre[1])));
  for (let anneau = foyer ? 0 : 1; anneau * pas <= rayon; anneau++) {
    const r = anneau * pas;
    const n = Math.max(1, Math.ceil(2 * Math.PI * r / pas));
    for (let i = 0; i < n; i++) {
      const t = direction + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 2 * Math.PI / n;
      const x = (foyer?.x ?? s.centre[0]) + r * Math.cos(t), z = (foyer?.z ?? s.centre[1]) + r * Math.sin(t);
      const dx = x - s.centre[0], dz = z - s.centre[1];
      if (foyer && mur.some((q, k) => seCoupent({ x: foyer.x, y: foyer.z }, { x, y: z }, q, mur[(k + 1) % mur.length]))) continue;
      const coins = contourDuFoyer(x, z, s.a, s.w + 0.28, s.d + 0.34);
      if (!coins.every((p) => dansLeContour(p, mur))
        || coins.some((p, j) => mur.some((q, k) => seCoupent(p, coins[(j + 1) % 4], q, mur[(k + 1) % mur.length])))) continue;
      const autre = s.positionner(s.X + c * dx + sin * dz, s.Z + c * dz - sin * dx);
      if (!s.lucarnes.some((touche) => touche(autre))) yield autre;
    }
  }
}

function redresserConduit(initial: ReturnType<typeof trajet>, plan: Emprise3,
  horsDesTours: Souche['horsDesTours'], libre: ReturnType<typeof passageDuConduit>) {
  if (initial.rapport <= 1 + 1e-6) return initial;
  let meilleur = initial;
  function examiner(s: Souche) {
    const chemin = trajet(s, initial.f, initial.story, true);
    if (chemin.rapport >= meilleur.rapport || !libre(chemin.conduits)) return;
    if (horsDesTours && !horsDesTours(s.dessiner().pieces)) return;
    meilleur = chemin;
  }
  for (const s of positions(initial.s, plan, undefined, initial.f)) {
    examiner(s);
    if (meilleur.rapport <= 1 + 1e-6) return meilleur;
  }
  examiner(initial.s);
  return meilleur;
}

export function poserLesCheminees(scene: Scene, decors: DecorsDuBati, souches: Souche[], pieces: PieceDeBati[],
  portes: readonly PorteDuBati[], escaliers: readonly EscalierDuBati[], interieurs: readonly PlanDuBatiment[]) {
  const conduits: Conduit[] = [], cheminees: { emprise: string; bouche: PointDeBati }[] = [];
  const atelier = atelierDeBati();
  if (!souches.length && !decors.foyers.length) return { conduits, cheminees, feux: atelier.feux };
  const plans = emprisesDuBati(scene);
  const vitres = releverLesVitres(pieces, plans);
  const origine = scene.origineDuReleve ?? { x: 0, z: 0 }, m = sceneMetresPerTile(scene);
  const auReleve = (contour: readonly Point[]) => contour.map((p) => ({ x: origine.x + p.x * m, y: origine.z + p.y * m }));
  const obstacles = decors.auSol.map(auReleve);
  const foyers = decors.foyers.map((d) => ({ contour: auReleve(d), departM: d.solM + d.sommetM }));
  const parMaison = new Map(escaliers.filter((e) => e.baseM === undefined).map((e) => [e.emprise, e]));
  const planDe = new Map(interieurs.flatMap((plan) => plan.planchers.flatMap((c) => c.emprise ? [[c.emprise, plan] as const] : [])));
  const emprises = new Map(scene.emprises?.map((e) => [e.id, e])), reliees = new Set<string>();
  const acces = new Map(interieurs.map((plan) => [plan, accesAuxPassages(plan, portes)]));
  const ajoutees: Souche[] = [];
  /** Pose la souche `s`, et dit à ses pièces et aux raccords bâtis `depuis` le pied qui les porte. */
  const poser = ({ emprise, x, z, low }: Souche, { pieces: dessinees, fumee }: ReturnType<Souche['dessiner']>, depuis: number) => {
    const raccords = atelier.pieces.slice(depuis), pied: PointDeBati = [x, raccords.length ? 0 : low, z];
    for (const p of [...dessinees, ...raccords]) p.piedDeCheminee ??= pied;
    pieces.push(...dessinees);
    cheminees.push({ emprise, bouche: fumee });
  };
  for (const [indice, initiale] of souches.entries()) {
    const id = initiale.emprise, { story } = emprises.get(id)!.batisseur as MaisonMarchande, plan = plans.get(id)!, vis = parMaison.get(id), interieur = planDe.get(id);
    const dedans: DedansDeMaison = { vis, plan: interieur, tourelles: escaliers.filter((e) => e.emprise === id && e.baseM !== undefined) };
    const rez = planAuNiveau(plan, 0), mur = rez.anneau.map(([x, y]) => ({ x, y })), degage = passageDuConduit(plan, dedans, vitres.get(id)), passage = interieur && acces.get(interieur);
    const libre: typeof degage = (conduits) => degage(conduits) && (passage?.(conduits) ?? true);
    let garde: ReturnType<typeof gardeDuDedans> | undefined;
    const entier: typeof degage = (conduits) => libre(conduits) && (!interieur || (garde ??= gardeDuDedans(interieur, portes))(conduits));
    const comble = (vis?.comble ?? interieur?.volees.some((v) => v.haut === plan.h)) ? combleHabitable(emprises.get(id)!, scene) : undefined;
    const proche = interieur?.volees.map((v) => boutsDeVolee(v).pied)[0], aFuir = vis ? { x: vis.x, y: vis.z } : proche;
    /** Les foyers dont le pied, d'une souche à l'autre, tient dans la maison. */
    const pieds = new Map<string, boolean>();
    const tientAuSol = ({ x, z, a, largeur, contour }: FoyerDuBati) => {
      const cle = `${x},${z},${a},${largeur}`;
      let tient = pieds.get(cle);
      if (tient === undefined) pieds.set(cle, tient = libre([{ emprise: id, contour, bas: 0, haut: PIED_DU_FOYER_M }]));
      return tient;
    };
    let assemblage: ReturnType<Souche['dessiner']> | undefined;
    const avant = atelier.pieces.length;
    const siens = reliees.has(id) ? [] : foyers.map(({ contour, departM }) => foyerDeDecor(id, contour, departM)).filter((f) => dansLeContour({ x: f.x, y: f.z }, mur));
    /** Relie `lies` à une seule souche par des conduits qui courent au plus de `pente`, et lui donne le rang de la première ou l'ajoute aux autres. */
    const relier = (lies: readonly FoyerDuBati[], pente = Infinity) => {
      for (const s of positions(initiale, plan, undefined, milieuDesFoyers(lies))) {
        const chemins = lies.map((f) => trajet(s, f, story));
        if (chemins.some((c) => c.depart < c.hotte || c.rapport > pente) || !entier(chemins.flatMap((c) => c.conduits))) continue;
        const dessin = s.dessiner();
        if (initiale.horsDesTours && !initiale.horsDesTours(dessin.pieces)) continue;
        const depuis = atelier.pieces.length;
        reliees.add(id);
        for (const chemin of chemins) {
          raccorder(atelier, chemin);
          conduits.push(...chemin.conduits);
        }
        if (assemblage) { ajoutees.push(s); poser(s, dessin, depuis); }
        else { souches[indice] = s; assemblage = dessin; }
        return true;
      }
      return false;
    };
    if (siens.length) {
      const groupes = foyersVoisins(siens);
      if (groupes.length === 1 || !relier(siens, PENTE_PARTAGEE)) for (const g of groupes) relier(g);
    }
    else for (const s of positions(initiale, plan, aFuir)) {
      const sommet = { emprise: id, contour: contourDuFoyer(...s.centre, s.a, s.w, s.d), bas: s.low, haut: s.high };
      if (!libre([sommet])) continue;
      let retenu: ReturnType<typeof trajet> | undefined;
      implantationCheminee(s, rez, portes, dedans, obstacles, comble, (f) => {
        if (!tientAuSol(f)) return false;
        const chemin = trajet(s, f, story);
        if (!entier(chemin.conduits)) return false;
        retenu = chemin;
        return true;
      });
      if (!retenu) continue;
      const droit = redresserConduit(retenu, plan, initiale.horsDesTours, libre), chemin = droit === retenu || entier(droit.conduits) ? droit : retenu;
      const dessin = chemin.s.dessiner();
      if (initiale.horsDesTours && !initiale.horsDesTours(dessin.pieces)) continue;
      souches[indice] = chemin.s;
      raccorder(atelier, chemin);
      conduits.push(...chemin.conduits);
      assemblage = dessin;
      break;
    }
    if (!assemblage) {
      assemblage = initiale.dessiner();
      if (initiale.horsDesTours && !initiale.horsDesTours(assemblage.pieces)) continue;
    }
    poser(souches[indice], assemblage, avant);
  }
  souches.push(...ajoutees);
  for (const { id, batisseur } of scene.emprises ?? []) {
    if (batisseur?.type !== 'maisonMarchande' || !appareilDe(batisseur.genre) || batisseur.genre === 'villas' || reliees.has(id)) continue;
    const plan = plans.get(id)!;
    for (const { contour, departM } of foyers) conduits.push(...hotteAuMur(atelier, plan, foyerDeDecor(id, contour, departM), batisseur, vitres.get(id) ?? []));
  }
  for (const p of atelier.pieces) pieces.push(p);
  return { conduits, cheminees, feux: atelier.feux };
}
