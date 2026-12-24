/**
 * L'ALTITUDE d'une scène : ses courbes de niveau (`Scene.courbesDeNiveau`) sous le bâti. Le noyau joue la scène à plat ; seul
 * le dessin s'élève. Une maison garde un seul niveau, celui du terrain devant ses portes et celles de son bâtiment ; la rue
 * suit le terrain, ses terrasses et ses montées, et se raccorde à chaque seuil. MyEdO/game#7264
 */
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../geometry/contour';
import { boiteDe, indexDeBoites, type BoiteDuPlan } from '../../geometry/indexDeBoites';
import type { PorteDuBati } from './bati/portesDuBati';
import { reperesDuReleve } from './reperesDuReleve';
import { perronsDe } from './perrons';
import type { Scene } from './scene';
import { solsBatis, soutenementsDe, surLesSolsBatis, type SolBati, type Soutenement } from './terrasses';

type Point = { x: number; y: number };
type Courbe = Omit<NonNullable<Scene['courbesDeNiveau']>[number], 'id'>;

/** Le palier (m) qu'une porte tient à son niveau, et la portée (m) où la rue la rejoint ; de même un balcon ou une courtine,
 *  du mur d'une maison ou d'une tour. */
const PALIER_M = 0.8, RACCORD_M = 5.5;
/** La hauteur (m) au-dessus de la rue d'où un ouvrage tient aux murs et non plus au sol. */
export const EN_L_AIR_M = 1.5;
/** Le côté (m) d'une cellule d'index. */
const CELLULE_M = 16;
/** Sous cette distance (m), un point est sur une ligne. */
const SUR_LA_LIGNE_M = 1e-6;

export interface AltitudeDeLaScene {
  /** L'altitude (m) où se dessine ce qui se tient au point `x`, `z` du relevé, `h` mètres au-dessus de la rue (au sol, à
   *  défaut) : dans une maison, celle de son niveau. */
  a(x: number, z: number, h?: number): number;
  /** Celle de la rue, comme si aucune maison ne la couvrait. */
  rue(x: number, z: number): number;
  /** Celle de la rue là où rien n'est bâti sur le terrain, comme si aucune terrasse ni montée ne la couvrait. */
  nue(x: number, z: number): number;
  /** Les terrasses et les montées, au plan relevé, celle qui couvre les autres en tête, et les murs qui les tiennent. */
  solsBatis: readonly SolBati[];
  soutenements: readonly Soutenement[];
  /** Celle du niveau de l'emprise `id` ; d'une clôture, aucune. */
  deLEmprise(id: string): number | undefined;
  /** Les maisons, au plan relevé, chacune à son niveau. */
  maisons: readonly { id: string; contour: readonly Point[]; altitude: number }[];
  /** L'étendue du relevé hors de laquelle le sol est à zéro. */
  etendue: BoiteDuPlan;
}

/** La distance de `p` au contour fermé `contour`. */
function distanceAuContour(p: Point, contour: readonly Point[]): number {
  let d2 = Infinity;
  for (let i = 0; i < contour.length; i++) d2 = Math.min(d2, carreDeLaDistanceAuSegment(p, contour[i], contour[(i + 1) % contour.length]));
  return Math.max(SUR_LA_LIGNE_M, Math.sqrt(d2));
}

/** Le terrain nu au point `p` : entre la plus haute courbe qui l'entoure et celles qu'elle contient, à la proportion des
 *  distances ; zéro hors de toutes. */
function terrainNu(courbes: readonly Courbe[]): (p: Point) => number {
  const rangees = [...courbes].sort((a, b) => a.altitudeM - b.altitudeM).map((c) => ({ ...c, boite: boiteDe(c.contour) }));
  const contient = (c: Courbe, f: Courbe) => dansLeContour(f.contour[0], c.contour);
  const filles = rangees.map((c, i) => {
    const dedans = rangees.filter((f, j) => j > i && contient(c, f));
    return dedans.filter((f) => !dedans.some((e) => e !== f && e.altitudeM <= f.altitudeM && contient(e, f)));
  });
  return (p) => {
    let i = rangees.length - 1;
    for (; i >= 0; i--) {
      const { boite: b, contour } = rangees[i];
      if (p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1 && dansLeContour(p, contour)) break;
    }
    if (i < 0) return 0;
    let poids = 1 / distanceAuContour(p, rangees[i].contour), somme = rangees[i].altitudeM * poids;
    for (const f of filles[i]) {
      const w = 1 / distanceAuContour(p, f.contour);
      somme += f.altitudeM * w;
      poids += w;
    }
    return somme / poids;
  };
}

type Etagee = Pick<Scene, 'courbesDeNiveau' | 'terrasses' | 'montees' | 'emprises' | 'batiments' | 'metresPerTile' | 'origineDuReleve'>;
/** L'altitude de `scene`, dont `portes` sont celles du bâti ; `undefined` d'une scène plate. */
export function altitudeDeLaScene(scene: Etagee, portes: readonly PorteDuBati[]): AltitudeDeLaScene | undefined {
  if (!scene.courbesDeNiveau?.length && !scene.terrasses?.length) return undefined;
  const { enReleve } = reperesDuReleve(scene), auReleve = <T extends { contour: readonly Point[] }>(trace: T) => ({ ...trace, contour: trace.contour.map(enReleve) });
  const courbes = (scene.courbesDeNiveau ?? []).map(auReleve), nu = terrainNu(courbes);
  const traces = solsBatis((scene.terrasses ?? []).map(auReleve), (scene.montees ?? []).map(auReleve), (x, z) => nu({ x, y: z })), surTrace = surLesSolsBatis(traces);
  /** Le terrain et ce qu'on y a tracé. */
  const assise = (p: Point) => surTrace(p)?.altitude(p.x, p.y) ?? nu(p);
  // Une clôture suit le terrain ; le reste des emprises tient un niveau.
  const posees = (scene.emprises ?? []).filter((e) => e.batisseur?.type !== 'cloture').map(({ id, contour }) => auReleve({ id, contour }));

  const chef = new Map(posees.map(({ id }) => [id, id]));
  const chefDe = (id: string): string => {
    const c = chef.get(id)!;
    return c === id ? id : chefDe(c);
  };
  const lier = (a: string, b: string) => { if (chef.has(a) && chef.has(b)) chef.set(chefDe(a), chefDe(b)); };
  for (const { emprises: [premiere, ...suite] } of scene.batiments ?? []) for (const id of suite) lier(premiere, id);
  const seuils = portes.filter((p) => p.baseM === undefined && p.epaisseurM === undefined);
  for (const p of seuils) if (p.voisine) lier(p.emprise, p.voisine.emprise);

  const devant = new Map<string, number[]>(), ranger = (id: string, h: number) => {
    const cle = chefDe(id), liste = devant.get(cle);
    if (liste) liste.push(h);
    else devant.set(cle, [h]);
  };
  const devantLa = (p: Pick<PorteDuBati, 'x' | 'z' | 'nx' | 'nz'>) => ({ x: p.x + p.nx * PALIER_M / 2, y: p.z + p.nz * PALIER_M / 2 });
  for (const p of seuils) if (!p.voisine && chef.has(p.emprise)) ranger(p.emprise, assise(devantLa(p)));
  for (const { id, contour } of posees) if (!devant.has(chefDe(id))) ranger(id, contour.reduce((s, p) => s + assise(p), 0) / contour.length);
  const niveaux = new Map([...devant].map(([cle, hs]) => [cle, hs.reduce((a, b) => a + b, 0) / hs.length]));
  const maisons = posees.map((m) => ({ ...m, altitude: niveaux.get(chefDe(m.id))! }));
  const parId = new Map(maisons.map((m) => [m.id, m.altitude]));

  const maisonsAutour = indexDeBoites(maisons.map((m) => [boiteDe(m.contour), m] as const), CELLULE_M);
  const maisonSous = (p: Point) => {
    let dessus: (typeof maisons)[number] | undefined;
    maisonsAutour(p, p, (m) => dansLeContour(p, m.contour) && ((dessus = m), true));
    return dessus;
  };
  const surLaRue = seuils.filter((p) => !p.voisine).map((p) => ({ x: p.x, z: p.z, nx: p.nx, nz: p.nz, largeur: p.largeur, niveau: parId.get(p.emprise) ?? nu({ x: p.x, y: p.z }) }));
  const { sols: perrons, servis } = perronsDe(surLaRue, assise, (p) => !!maisonSous(p));
  const batis = [...perrons, ...traces], bati = surLesSolsBatis(batis);
  // Un sol tracé est au niveau des seuils qu'il porte, un perron rejoint les siens.
  const paliers = surLaRue.filter((p) => !servis.has(p) && !surTrace(devantLa(p))).map((p) => {
    const u = -p.nz * p.largeur / 2, v = p.nx * p.largeur / 2;
    return { bouts: [{ x: p.x - u, y: p.z - v }, { x: p.x + u, y: p.z + v }], altitude: p.niveau };
  });
  /** Le terrain `sol`, raccordé aux `lignes` à niveau. */
  const raccorde = (sol: (p: Point) => number, lignes: readonly { bouts: readonly Point[]; altitude: number }[]) => {
    const autour = indexDeBoites(lignes.map((s) => [boiteDe(s.bouts, RACCORD_M), s] as const), CELLULE_M);
    return (x: number, z: number) => {
      const p = { x, y: z }, terrain = sol(p);
      let somme = 0, poids = 0, proche = RACCORD_M;
      autour(p, p, ({ bouts: [a, b], altitude }) => {
        const d = Math.max(SUR_LA_LIGNE_M, Math.sqrt(carreDeLaDistanceAuSegment(p, a, b)));
        if (d >= RACCORD_M) return false;
        const w = ((RACCORD_M - d) / d) ** 2;
        somme += altitude * w;
        poids += w;
        proche = Math.min(proche, d);
        return false;
      });
      if (!poids) return terrain;
      const t = Math.max(0, proche - PALIER_M) / (RACCORD_M - PALIER_M), part = t * t * (3 - 2 * t);
      return terrain * part + somme / poids * (1 - part);
    };
  };
  const nue = raccorde(nu, paliers), rue = (x: number, z: number) => bati({ x, y: z })?.altitude(x, z) ?? nue(x, z);
  const enLAir = raccorde(nu, maisons.flatMap(({ contour, altitude }) => contour.map((p, i) => ({ bouts: [p, contour[(i + 1) % contour.length]], altitude }))));
  return {
    rue, nue, maisons, solsBatis: batis, soutenements: soutenementsDe(batis, nue, maisons.map((m) => m.contour)),
    a(x, z, h = 0) {
      const niveau = maisonSous({ x, y: z })?.altitude;
      if (niveau !== undefined) return niveau;
      const part = Math.min(1, Math.max(0, h / EN_L_AIR_M));
      return (part < 1 ? (1 - part) * rue(x, z) : 0) + (part ? part * enLAir(x, z) : 0);
    },
    deLEmprise: (id) => parId.get(id),
    etendue: boiteDe([...courbes.flatMap((c) => c.contour), ...batis.flatMap((b) => b.contour), ...maisons.flatMap((m) => m.altitude ? m.contour : [])], RACCORD_M),
  };
}
