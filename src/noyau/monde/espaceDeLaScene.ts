/**
 * L'ESPACE D'UNE SCÈNE (MyEdO/game#7456, conception D5) : où un corps tient et par où il passe, dedans et dehors, sans
 * case. Il lit le bâti que la 3D dessine, relevé (`releverLeBati`), déposé par l'hôte qui l'a calculé (`deposerLeBati`), ou
 * calculé ici. Points et caps au plan de la scène, cotes en mètres ; `Pt.z` est l'étage du plan, 0 dehors, fractionnaire
 * sur une volée.
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { abscisseSurLeSegment, carreDeLaDistanceAuSegment, dansLeContour, seCoupent } from '../../geometry/contour';
import { sceneMetresPerTile } from '../../geometry/grid';
import { boiteDe, indexDeBoites, type BoiteDuPlan } from '../../geometry/indexDeBoites';
import { altitudeDeLaScene } from './altitude';
import { releverLeBati, type BatiDUnMorceau } from './bati/atelierDuMonde';
import { battantDePorte, distanceAuDebattement, vantauxDePorte } from './bati/charniere';
import { combleHabitable, MARGE_SOUS_TOIT_M } from './bati/combleHabitable';
import { coteDuPalier, type EscalierDuBati, HAUTEUR_RAMPE, longueurDeLaVis, sortieDe } from './bati/escaliersDuBati';
import type { PorteDuBati } from './bati/portesDuBati';
import { espaceLibre, type MilieuDesBatiments, PIED_A_PLAT_M, pleinDe } from './batiment/espaceLibre';
import { bande, boutsDeVolee, estUneFosse, HAUTEUR_DE_TETE_M, passagesDuPlan, type PlanDuBatiment, surLePlancher, type VoleeDuPlan } from './batiment/plan';
import {
  auLargeDe,
  type CorpsPose,
  ebauchesDesCoins,
  type Ebauche,
  type EbauchesParCellule,
  grapheDesChemins,
  type Pied,
  semerLesEbauches,
  type SourceDEbauches,
} from './cheminsLibres';
import { ENJAMBEE_M, EYE_H, RAYON_DE_L_OEIL_M } from './relief';
import type { CheminsDepuis, Pt, TraverseCapability } from './path';
import { calculProgressif, type CalculProgressif } from './volume/calculProgressif';
import { regardDans, type Silhouette, type Voile, type VueDUnPoint } from './regard';
import { reperesDuReleve } from './reperesDuReleve';
import { hauteurDe, heightAt, type Scene } from './scene';
import { porteBatieOuverte } from './gestesDePorte';
import { surfaceDAtterrissage } from './escalade';
import { memoByRefDeps } from './sceneMemo';
import { aUnCorpsSolide } from './sceneRules';
import { contourAuNiveau, FROLEMENT_DE_LA_VIS_M, toucheLeBati } from './volume/partsDesCases';
import { contoursDesDecors, decorsDuBati, type HorsDuTrajet, passagesDuCorps, releverLesObstacles } from './volume/passagesDuCorps';

type Point = { x: number; y: number };
export type BatiDeLaScene = Omit<BatiDUnMorceau, 'lots'>;

/** La plus haute marche (m) franchie à pied hors d'un escalier. */
const FRANCHISSEMENT_MAX_M = 0.43;
/** Ce que la marche s'étend (m) au-delà des emprises et du fleuve. */
const MARGE_DES_BORNES_M = 160;
/** Le pas (m) dont le sol se relit sous un trajet droit. */
const PAS_DU_SOL_M = 0.25;
/** Le côté (m) d'une cellule d'index. */
const CELLULE_M = 16;
/** Ce que les piles d'un pont débordent (m) de sa voie. */
const PILE_M = 2;
/** Une cote au-dessus de tout ouvrage. */
const CIEL_M = 1e6;
/** Ce qu'un corps garde (m) au-delà de son rayon devant une baie. */
const RECUL_M = 0.24;
/** Les points du pourtour d'un corps qui jugent du bord d'un ouvrage. */
const POURTOUR = Array.from({ length: 16 }, (_, i) => ({ x: Math.cos(i * Math.PI / 8), y: Math.sin(i * Math.PI / 8) }));
/** L'écart (unité de la scène) auquel se cherche le point où un corps qui glisse s'arrête. */
const FINESSE_D_UN_ARRET = 1e-4;
/** La part de montée d'un point de volée ne touche ni l'un ni l'autre de ses étages. */
const SUR_LA_VOLEE = 1e-6;

const decorsRetenus = memoByRefDeps<Scene['entities'], Scene['entities']>();
/** Les décors de `scene` qui arrêtent un corps ou couvrent un regard. */
export const decorsDe = (scene: Scene, cat: Catalogue) => decorsRetenus(scene.entities, [cat], () => scene.entities.filter((e) => {
  if (e.kind !== 'prop') return false;
  const decor = entreeDe('props', e.decor?.id, cat);
  return aUnCorpsSolide(scene, e, cat) || !!decor?.opaque || !!decor?.cover;
}));
/** Ce dont le bâti et la marche d'une scène dépendent, par identité. */
const appuis = (scene: Scene, cat: Catalogue): readonly unknown[] => [
  scene.batiments, scene.quais, scene.pontons, scene.fleuve, scene.courbesDeNiveau, scene.terrasses, scene.montees, scene.layers, scene.origineDuReleve?.x, scene.origineDuReleve?.z, scene.metresPerTile, cat, ...decorsDe(scene, cat),
];
const batis = memoByRefDeps<object, BatiDeLaScene>(), socles = memoByRefDeps<object, CalculProgressif<Socle>>();
const cleDe = (scene: Scene): object => scene.emprises ?? scene.layers;

/** Pose le bâti de `scene` calculé ailleurs, que l'espace lira au lieu de le refaire. */
export function deposerLeBati(scene: Scene, cat: Catalogue, bati: BatiDeLaScene): void {
  batis(cleDe(scene), appuis(scene, cat), () => bati);
}
/** Le bâti de `scene`, déposé ou calculé. */
export const batiDeLaScene = (scene: Scene, cat: Catalogue): BatiDeLaScene =>
  batis(cleDe(scene), appuis(scene, cat), () => releverLeBati(scene, decorsDuBati(scene, cat)));

/** Les marches basses des vis extérieures, chacune un segment au sol et les deux limons qui la joignent à la précédente. */
function marchesDesVis(escaliers: readonly EscalierDuBati[], oeilM: number): [Point, Point][] {
  const marches: [Point, Point][] = [];
  for (const { visExterieure: vis } of escaliers) {
    if (!vis) continue;
    const { trajet, demiLargeur } = vis;
    let precedente: [Point, Point] | undefined;
    for (let i = 1; i + 1 < trajet.length && trajet[i][1] <= trajet[0][1] + oeilM + MARGE_SOUS_TOIT_M; i++) {
      const [x, , z] = trajet[i], dx = trajet[i + 1][0] - x, dz = trajet[i + 1][2] - z;
      const k = demiLargeur / Math.hypot(dx, dz);
      const marche: [Point, Point] = [{ x: x - k * dz, y: z + k * dx }, { x: x + k * dz, y: z - k * dx }];
      if (precedente) marches.push([precedente[0], marche[0]], [precedente[1], marche[1]]);
      marches.push(marche);
      precedente = marche;
    }
  }
  return marches;
}

/** Un corps en marche heurte-t-il un des segments ? Il peut s'éloigner de celui qu'il touche déjà. */
function segmentsHeurtes(segments: readonly [Point, Point][], rayonM: number) {
  const r2 = rayonM ** 2, unSegment = indexDeBoites(segments.map((s) => [boiteDe(s, rayonM), s] as const), CELLULE_M);
  return (de: Point, vers: Point) => unSegment(de, vers, ([a, b]) => {
    const avant = carreDeLaDistanceAuSegment(de, a, b), apres = carreDeLaDistanceAuSegment(vers, a, b);
    if (avant < r2 && apres > avant && (!avant || !seCoupent(de, vers, a, b))) return false;
    return apres < r2 || seCoupent(de, vers, a, b) || carreDeLaDistanceAuSegment(a, de, vers) < r2 || carreDeLaDistanceAuSegment(b, de, vers) < r2;
  });
}

/** Tout ce que couvre un bâtiment, tourelles et volées comprises. */
const boiteDuPlan = ({ planchers, volees }: PlanDuBatiment, marge = 0) =>
  boiteDe([...planchers.flatMap((c) => [c.contour, ...(c.tourelles ?? [])].flat()), ...volees.flatMap((v) => v.troncons.flatMap((t) => t.contour))], marge);

const hauteurSurLOuvrage = (p: Point, { hauteur, rampe: r }: ReturnType<typeof batiDeLaScene>['solsFluviaux'][number]) =>
  r ? hauteur + (r.hauteur - hauteur) * abscisseSurLeSegment(p, r.de, r.a) : hauteur;

type Socle = ReturnType<typeof socleDeLaScene> extends Generator<void, infer T> ? T : never;
/** Ce qui ne dépend ni du corps ni des portes. */
function* socleDeLaScene(scene: Scene, cat: Catalogue) {
  const bati = batiDeLaScene(scene, cat), { plans, solsFluviaux } = bati, reperes = reperesDuReleve(scene), { enReleve, enScene } = reperes;
  const { w, h } = scene.dimensions, fleuve = scene.fleuve ?? [], emprises = scene.emprises ?? [], demi = 0.5;
  const plateau = [{ x: -demi, y: -demi }, { x: w - demi, y: h - demi }].map(enReleve);
  /** Une scène tracée au relevé se marche au-delà de ses cases. */
  const bornes = scene.origineDuReleve ? boiteDe([...plateau, ...emprises.flatMap((e) => e.contour.map(enReleve)), ...fleuve.flatMap(({ x, nord, sud }) => [{ x, y: nord }, { x, y: sud }])], MARGE_DES_BORNES_M) : boiteDe(plateau);
  const unOuvrage = indexDeBoites(solsFluviaux.map((s) => [boiteDe(s.contour), s] as const), CELLULE_M);
  const traces = (scene.sols ?? []).map(({ terrain, contour }, rang) => ({ rang, marche: !!entreeDe('terrains', terrain.id, cat)?.walkable, contour: contour.map(enReleve), boite: boiteDe(contour.map(enReleve)) }));
  /** Les sols tracés qui ne se marchent pas, et ceux qui les couvrent. */
  const noyes = traces.filter((s) => !s.marche);
  const couvrants = traces.filter((s) => s.marche && noyes.some(({ rang, boite: b }) => rang < s.rang && b.x0 <= s.boite.x1 && b.x1 >= s.boite.x0 && b.y0 <= s.boite.y1 && b.y1 >= s.boite.y0));
  const unSolTrace = indexDeBoites([...noyes, ...couvrants].map((s) => [s.boite, s] as const), CELLULE_M);
  const uneRive = indexDeBoites([...noyes, ...couvrants].flatMap(({ contour }) => contour.map((p, i): [Point, Point] => [p, contour[(i + 1) % contour.length]])).map((c) => [boiteDe(c), c] as const), CELLULE_M);
  /** Le trajet passe-t-il à `marge` mètres au plus du bord d'un sol tracé noyé, ou d'un sol qui le couvre ? */
  const presDUneRive = (de: Point, vers: Point, marge: number) => uneRive({ x: Math.min(de.x, vers.x) - marge, y: Math.min(de.y, vers.y) - marge }, { x: Math.max(de.x, vers.x) + marge, y: Math.max(de.y, vers.y) + marge },
    ([a, b]) => seCoupent(de, vers, a, b) || Math.min(carreDeLaDistanceAuSegment(de, a, b), carreDeLaDistanceAuSegment(vers, a, b), carreDeLaDistanceAuSegment(a, de, vers), carreDeLaDistanceAuSegment(b, de, vers)) <= marge ** 2);
  const relief = !!scene.layers.find((l) => l.z === 0)?.height?.some(Boolean);
  /** Les murs de terrasse qu'un pas n'enjambe pas. */
  const soutenements = (altitudeDeLaScene(scene, bati.portes)?.soutenements ?? [])
    .filter(({ hauts, bas }) => Math.max(hauts[0] - bas[0], hauts[1] - bas[1]) > ENJAMBEE_M).map(({ a, b }): [Point, Point] => [a, b]);

  function dansLeLit({ x, y }: Point, marge: number) {
    let ouest = 0, est = fleuve.length - 1;
    if (est < 1 || !(x >= fleuve[0].x && x <= fleuve[est].x)) return false;
    while (est - ouest > 1) {
      const i = (ouest + est) >> 1;
      if (fleuve[i].x >= x) est = i; else ouest = i;
    }
    const p = fleuve[ouest], q = fleuve[est], t = (x - p.x) / (q.x - p.x);
    return y > p.nord + (q.nord - p.nord) * t - marge && y < p.sud + (q.sud - p.sud) * t + marge;
  }
  /** Le dernier sol tracé sous `p` est-il de ceux qui ne se marchent pas ? */
  function dansUnSolNoye(p: Point): boolean {
    let dessus: typeof traces[number] | undefined;
    unSolTrace(p, p, (s) => {
      if (s.rang > (dessus?.rang ?? -1) && dansLeContour(p, s.contour)) dessus = s;
      return false;
    });
    return !!dessus && !dessus.marche;
  }
  /** Un corps de rayon `rayonM` posé en `p` touche-t-il l'eau, du fleuve ou d'un sol tracé ? */
  const toucheLEau = (p: Point, rayonM: number) => dansLeLit(p, rayonM) || dansUnSolNoye(p)
    || (rayonM > 0 && presDUneRive(p, p, rayonM) && POURTOUR.some(({ x, y }) => dansUnSolNoye({ x: p.x + rayonM * x, y: p.y + rayonM * y })));
  const terreEn = (p: Point) => { const c = enScene(p); return relief ? heightAt(scene, Math.round(c.x), Math.round(c.y)) : 0; };
  /** La hauteur de l'ouvrage du fleuve sous `p`, le plus proche de la cote `depuis`, le plus bas sans elle. Un corps passe à terre
   *  sous un tablier plus haut que lui. */
  function ouvrageSous(p: Point, depuis = -Infinity): number | undefined {
    let sous: number | undefined;
    const retenir = (h: number) => { if (sous === undefined || (depuis === -Infinity ? h < sous : Math.abs(h - depuis) < Math.abs(sous - depuis))) sous = h; };
    unOuvrage(p, p, (s) => {
      if (dansLeContour(p, s.contour)) retenir(hauteurSurLOuvrage(p, s));
      return false;
    });
    return sous;
  }
  /** La cote du tablier où tient un pied à la cote `h`, si l'on passe dessous. */
  function tablierAu(p: Point, h: number): number | undefined {
    const ouvrage = ouvrageSous(p, h);
    return ouvrage !== undefined && Math.abs(ouvrage - h) <= ENJAMBEE_M && ouvrage - terreEn(p) >= HAUTEUR_DE_TETE_M ? ouvrage : undefined;
  }
  /** Le plus haut ouvrage au-dessus d'une terre où l'on passe : le premier étage du dehors. */
  const tablierSur = (p: Point) => toucheLEau(p, 0) ? undefined : tablierAu(p, ouvrageSous(p, CIEL_M) ?? 0);
  const unPont = indexDeBoites(solsFluviaux.filter((s) => s.rampe).map((s) => [boiteDe(s.contour, PILE_M), s] as const), CELLULE_M);
  /** Un pont porte-t-il là, ou ses piles ? */
  const presDUnPont = (p: Point) => unPont(p, p, () => true);
  /** Le trajet s'approche-t-il d'un sol qui n'est pas la terre plate ? */
  const accidente = (de: Point, vers: Point, marge: number) => relief || unOuvrage(de, vers, () => true)
    || presDUneRive(de, vers, marge)
    || fleuve.some((q, i) => {
      const p = fleuve[i - 1];
      return !!p && Math.max(de.x, vers.x) >= p.x && Math.min(de.x, vers.x) <= q.x
        && Math.max(de.y, vers.y) > Math.min(p.nord, q.nord) - marge && Math.min(de.y, vers.y) < Math.max(p.sud, q.sud) + marge;
    });
  const fosses = plans.flatMap((plan) => plan.planchers.filter(estUneFosse));
  /** Le sol hors des bâtiments au pied d'un corps de rayon `rayonM`, depuis la cote quittée `depuis`. Un pied sur un
   *  ouvrage du fleuve en prend la hauteur ; côté eau, le corps s'arrête à son rayon du bord. */
  function dehors(p: Point, rayonM: number, depuis?: number): number | null {
    if (p.x < bornes.x0 || p.y < bornes.y0 || p.x > bornes.x1 || p.y > bornes.y1) return null;
    const ouvrage = ouvrageSous(p, depuis), terre = toucheLEau(p, rayonM) || fosses.some((c) => dansLeContour(p, c.contour)) ? null : terreEn(p);
    const surTerre = terre !== null && (ouvrage === undefined || (ouvrage - terre >= HAUTEUR_DE_TETE_M && Math.abs(terre - (depuis ?? terre)) <= Math.abs(ouvrage - (depuis ?? terre))));
    if (!surTerre && (ouvrage === undefined || POURTOUR.some(({ x, y }) => { const q = { x: p.x + rayonM * x, y: p.y + rayonM * y }; return dansLeLit(q, 0) && ouvrageSous(q, ouvrage) === undefined; }))) return null;
    const sol = surTerre ? terre : ouvrage!;
    return depuis === undefined || Math.abs(sol - depuis) <= FRANCHISSEMENT_MAX_M ? sol : null;
  }

  const combles = new Map<string, ReturnType<typeof combleHabitable>>();
  const combleDe = (id: string) => combles.has(id) ? combles.get(id) : combles.set(id, combleHabitable(emprises.find((e) => e.id === id)!, scene)).get(id);
  const vis = bati.escaliers.map((e) => {
    const r = (e.rayon - FROLEMENT_DE_LA_VIS_M) / Math.cos(Math.PI / 12);
    return { bas: coteDuPalier(e, 0), haut: coteDuPalier(e, e.niveaux - 1) + HAUTEUR_RAMPE,
      contour: Array.from({ length: 12 }, (_, i) => ({ x: e.x + r * Math.cos(i * Math.PI / 6), y: e.z + r * Math.sin(i * Math.PI / 6) })) };
  });

  /** Les meubles des étages ; ceux du rez arrêtent le corps par `passagesDuCorps`. */
  const meubles = (yield* releverLesObstacles(scene, cat, EYE_H)).filter((o) => o.bas > ENJAMBEE_M);

  const volees = plans.flatMap((plan) => plan.volees.map((v) => ({ plan, v })));
  const unPlan = indexDeBoites(plans.map((plan) => [boiteDuPlan(plan), plan] as const), CELLULE_M);
  const uneVolee = indexDeBoites(volees.map((o) => [boiteDe(o.v.troncons.flatMap((t) => t.contour)), o] as const), CELLULE_M);
  /** L'étage du bas de la volée. */
  const niveauDuPied = ({ plan, v }: typeof volees[number]) => plan.planchers.find((c) => c.sol === v.bas)?.niveau ?? 0;
  const surLaVolee = (p: Point, { v }: { v: VoleeDuPlan }) => v.troncons.filter((t) => dansLeContour(p, t.contour))
    .map(({ a, b, bas, haut }) => bas + (haut - bas) * abscisseSurLeSegment(p, a, b));
  const plancherAu = (p: Point, vaut: (c: typeof plans[number]['planchers'][number]) => boolean) => {
    let trouve: typeof plans[number]['planchers'][number] | undefined;
    const ici = (c: typeof plans[number]['planchers'][number]) => vaut(c) && surLePlancher(p, c);
    unPlan(p, p, ({ planchers }) => !!(trouve = planchers.find((c) => c.releve && ici(c)) ?? planchers.find(ici)));
    return trouve;
  };
  /** La cote du sol sous un point de la scène, à son étage ; `null` s'il n'en a pas. */
  function coteDe({ x, y, z = 0 }: Pt): number | null {
    const p = enReleve({ x, y });
    if (Number.isInteger(z)) return plancherAu(p, (c) => c.niveau === z)?.sol ?? (z ? z === 1 ? tablierSur(p) ?? null : null : dehors(p, RAYON_DE_L_OEIL_M));
    let cote: number | null = null;
    uneVolee(p, p, (o) => {
      if (niveauDuPied(o) !== Math.floor(z) || !surLaVolee(p, o).length) return false;
      cote = o.v.bas + (o.v.haut - o.v.bas) * (z - Math.floor(z));
      return true;
    });
    return cote;
  }
  /** Le point de la scène au pied posé en `p` (relevé) à la cote `h`. */
  function pointAu({ x, y, h }: Pied): Required<Pt> {
    const plan = enScene({ x, y }), plancher = plancherAu({ x, y }, (c) => Math.abs(c.sol - h) < PIED_A_PLAT_M && !c.trous.some((t) => dansLeContour({ x, y }, t)));
    let z = plancher?.niveau ?? (Math.abs((tablierSur({ x, y }) ?? Infinity) - h) < PIED_A_PLAT_M ? 1 : 0);
    if (!plancher) uneVolee({ x, y }, { x, y }, (o) => {
      if (!surLaVolee({ x, y }, o).some((s) => Math.abs(s - h) < PIED_A_PLAT_M)) return false;
      z = niveauDuPied(o) + Math.min(1 - SUR_LA_VOLEE, Math.max(SUR_LA_VOLEE, (h - o.v.bas) / (o.v.haut - o.v.bas)));
      return true;
    });
    return { ...plan, z };
  }

  /** La cote du plus haut sol sous `p`, à la cote `h` au plus ; `null` s'il n'y en a pas. */
  function solSous(p: Point, h: number): number | null {
    const cotes: number[] = [];
    let dedans = false;
    unPlan(p, p, (plan) => {
      for (const c of plan.planchers) {
        if (!surLePlancher(p, c)) continue;
        if (c.niveau === 0 || estUneFosse(c)) dedans = true;
        if (!c.trous.some((t) => dansLeContour(p, t))) cotes.push(c.sol);
      }
      return false;
    });
    uneVolee(p, p, (o) => { cotes.push(...surLaVolee(p, o)); return false; });
    cotes.push(...[dedans ? null : dehors(p, RAYON_DE_L_OEIL_M), ouvrageSous(p, h)].filter((c) => c != null));
    const dessous = cotes.filter((c) => c < h + PIED_A_PLAT_M);
    return dessous.length ? Math.max(...dessous) : null;
  }

  const portesDuRez = bati.portes.filter((p) => p.baseM === undefined);
  const auPlan = new Set(plans.flatMap((p) => p.planchers.flatMap((c) => c.emprise ?? [])));
  const ebauches = new Map<number, EbauchesParCellule>();
  /** Où peuvent naître les nœuds d'un corps de rayon `rayonM`, quelles que soient les portes ouvertes. */
  function ebauchesDe(rayonM: number) {
    const recul = rayonM + RECUL_M, marge = 4 * recul;
    const coins = (c: readonly Point[], h?: number) => ebauchesDesCoins(c, rayonM, h);
    const auxCoins = (contours: Iterable<readonly Point[]>) => Array.from(contours, (c): SourceDEbauches => [boiteDe(c, marge), () => coins(c)]);
    function* deLaPorte(p: typeof portesDuRez[number]): Generator<Ebauche> {
      if (!p.leveeM) for (const v of vantauxDePorte(p)) { const [a, b] = battantDePorte(v, 1); yield* coins(bande({ x: a.x, y: a.z }, { x: b.x, y: b.z }, 0.01)); }
      if (!auPlan.has(p.emprise)) for (const s of [recul, -recul]) yield { x: p.x + s * p.nx, y: p.z + s * p.nz };
    }
    const lier = (a: Ebauche, b: Ebauche, passageM?: number) => { a.liens!.push({ vers: b, passageM }); b.liens!.push({ vers: a, passageM }); };
    const unObstacle = indexDeBoites([...bati.conduits, ...vis, ...meubles].map((o) => [boiteDe(o.contour.slice(0, 1)), o] as const), CELLULE_M);
    function* duPlan(plan: typeof plans[number]): Generator<Ebauche> {
      const { x0, y0, x1, y1 } = boiteDuPlan(plan), obstacles: typeof vis = [];
      unObstacle({ x: x0, y: y0 }, { x: x1, y: y1 }, (o) => { obstacles.push(o); return false; });
      for (const c of plan.planchers) {
        const autour = [...c.trous, ...plan.volees.filter((v) => v.bas === c.sol).flatMap((v) => v.troncons.map((t) => t.contour)),
          ...obstacles.filter((o) => o.bas < c.sol + EYE_H && o.haut > c.sol && surLePlancher(o.contour[0], c)).map((o) => o.contour)];
        const parois = c.releve ? plan.planchers.filter((q) => q.niveau === c.niveau).flatMap((q) => q.parois) : c.parois;
        for (const contour of [...parois.flatMap((paroi) => pleinDe(paroi, c.sol, () => true)), ...autour]) yield* coins(contour, c.sol);
      }
      for (const v of plan.volees) {
        const { chaine, cotes } = passagesDuPlan({ ...plan, planchers: [], volees: [v] }, recul)[0], fin = chaine.length - 1;
        // La première et la dernière marche sont à plat : le palier s'en rejoint de toutes parts.
        const suite = chaine.map((p, i): Ebauche => ({ ...p, h: cotes[i], ...(i > 1 && i < fin - 1 && { marche: true }), liens: [] }));
        for (let i = 1; i <= fin; i++) lier(suite[i - 1], suite[i]);
        const { pied, tete } = boutsDeVolee(v), bouts = [{ ...pied, h: v.bas, liens: [] }, { ...tete, h: v.haut, liens: [] }];
        lier(suite[1], bouts[0]);
        lier(suite[fin - 1], bouts[1]);
        yield* bouts;
        yield* suite;
      }
      for (const { baie, chaine, cotes } of passagesDuPlan({ ...plan, volees: [] }, recul)) if (baie) for (const [i, p] of chaine.entries()) yield { ...p, h: cotes[i] };
    }
    /** Les paliers d'une tour, chacun lié au suivant ; un corps plus large que la vis n'y tient pas. */
    function paliersDe(v: EscalierDuBati): Ebauche[] {
      const paliers = Array.from({ length: v.niveaux }, (_, i): Ebauche => ({ ...sortieDe(v), h: coteDuPalier(v, i), liens: [] }));
      for (let i = 1; i < paliers.length; i++) lier(paliers[i - 1], paliers[i], longueurDeLaVis(v));
      if (!v.visExterieure) return paliers;
      const { trajet } = v.visExterieure;
      const [bas, haut] = [trajet[0], trajet[trajet.length - 1]].map(([x, h, y]): Ebauche => ({ x, y, h, liens: [] }));
      lier(bas, haut, trajet.slice(1).reduce((s, [x, , y], i) => s + Math.hypot(x - trajet[i][0], y - trajet[i][2]), 0));
      return [...paliers, bas, haut];
    }
    return ebauches.get(rayonM) ?? ebauches.set(rayonM, semerLesEbauches([
      ...auxCoins(emprises.map((e) => contourAuNiveau(e, 0, sceneMetresPerTile(scene)).map(enReleve))),
      ...auxCoins(contoursDesDecors(scene, cat, 0, EYE_H).map((c) => c.map(enReleve))),
      ...auxCoins(bati.courtines),
      ...auxCoins([...marchesDesVis(bati.escaliers, EYE_H), ...soutenements].map(([a, b]) => bande(a, b, 0.01))),
      ...auxCoins([...solsFluviaux, ...noyes].map((s) => s.contour)),
      ...couvrants.map((s): SourceDEbauches => [s.boite, () => ebauchesDesCoins(s.contour, rayonM, undefined, true)]),
      ...solsFluviaux.map((s): SourceDEbauches => [boiteDe(s.contour), () => [...ebauchesDesCoins(s.contour, rayonM, s.hauteur, true), ...(s.rampe ? [s.rampe.de] : [])].map((p) => ({ ...p, h: hauteurSurLOuvrage(p, s) }))]),
      ...fleuve.map(({ x, nord, sud }): SourceDEbauches => {
        const rives = [{ x, y: nord - rayonM - 0.01 }, { x, y: sud + rayonM + 0.01 }];
        return [boiteDe(rives), () => rives];
      }),
      ...portesDuRez.map((p): SourceDEbauches => [boiteDe([{ x: p.x, y: p.z }], p.largeur + marge), () => deLaPorte(p)]),
      ...plans.map((p): SourceDEbauches => [boiteDuPlan(p, marge), () => duPlan(p)]),
      ...bati.escaliers.filter((v) => v.baseM === undefined).map((v): SourceDEbauches => { const paliers = paliersDe(v); return [boiteDe(paliers), () => paliers]; }),
    ])).get(rayonM)!;
  }
  const corps = new Map<string, { passages: ReturnType<typeof passagesDuCorps>; surLesVis: ReturnType<typeof segmentsHeurtes>; surLesSoutenements: ReturnType<typeof segmentsHeurtes> }>();
  /** Ce qu'un corps de rayon `rayonM`, haut de `oeilM`, rencontre au rez hors des plans. */
  function encombres(rayonM: number, oeilM: number) {
    const cle = `${rayonM},${oeilM}`;
    return corps.get(cle) ?? corps.set(cle, {
      passages: passagesDuCorps(scene, cat, 0, oeilM, { portes: portesDuRez, courtines: bati.courtines.map((c) => c.map(enScene)), conduits: bati.conduits, escaliers: bati.escaliers, rayonM }),
      surLesVis: segmentsHeurtes(marchesDesVis(bati.escaliers, oeilM), rayonM),
      surLesSoutenements: segmentsHeurtes(soutenements, rayonM),
    }).get(cle)!;
  }
  const { pieceA } = espaceLibre(plans, { ouverte: () => false });

  let ouvertes: ReadonlySet<string> = new Set();
  /** Les portes ouvertes dans `s`, un ensemble neuf à chaque porte qui bouge. */
  function ouvertesDans(s: Scene): ReadonlySet<string> {
    const ids = bati.portes.filter((p) => porteBatieOuverte(s, p)).map((p) => p.id);
    return ids.length === ouvertes.size && ids.every((id) => ouvertes.has(id)) ? ouvertes : ouvertes = new Set(ids);
  }
  /** Un plancher, une volée, une paroi pleine ou un battant sépare-t-il deux pieds, les portes dans l'état `ouverte` ?
   *  LDB 13 l.114 */
  function separe(a: Pied, b: Pied, ouverte: (porte: string) => boolean): boolean {
    const [bas, haut] = a.h <= b.h ? [a, b] : [b, a];
    const entre = (cote: number) => cote > bas.h + ENJAMBEE_M && cote < haut.h + PIED_A_PLAT_M;
    if (plancherAu(bas, (c) => entre(c.sol) && !c.trous.some((t) => dansLeContour(bas, t)))
      || uneVolee(bas, bas, (o) => surLaVolee(bas, o).some(entre))
      || unOuvrage(bas, bas, (s) => dansLeContour(bas, s.contour) && entre(hauteurSurLOuvrage(bas, s)))) return true;
    const passeAuRez = encombres(0, EYE_H).passages((p) => ouverte(p.id));
    return [a.h, b.h].every((y) => unPlan(a, b, ({ planchers }) => planchers.some((c) => c.parois.some((paroi) =>
      paroi.nature !== 'gardeCorps' && paroi.bas < y + EYE_H && paroi.haut > y + ENJAMBEE_M
      && pleinDe(paroi, y, ouverte).some((plein) => toucheLeBati(plein, 0, a, b)))))
      || (Math.abs(y) < ENJAMBEE_M && !passeAuRez(enScene(a), enScene(b), { murs: auPlan, decors: true })));
  }
  const regard = calculProgressif(regardDans(scene, cat, bati, vis));
  return { bati, reperes, bornes, regard, pieceA, accidente, dehors, combleDe, vis, meubles, coteDe, pointAu, solSous, auPlan, encombres, ebauchesDe, ouvertesDans, separe, tablierAu, presDUnPont,
    espaces: new WeakMap<ReadonlySet<string>, Espace>() };
}

/** Deux capacités de traversée de même clé passent les mêmes obstacles. */
export const cleDeTraversee = ({ climb, climbFullSpeed, solides }: TraverseCapability = {}): string => `${climb ? 1 : 0}${climbFullSpeed ? 1 : 0}${solides ? 1 : 0}`;

/** Un corps que l'on contourne : sa place et son rayon. */
export interface CorpsEnPlace { p: Pt; rayonM: number }

/** La marche d'un corps de rayon `rayonM`, haut de `oeilM`, les portes de `ouvertes` ouvertes. Ce que `traverse` passe
 *  (`TraverseCapability`) : les soutènements (`climb`), tout plein (`solides`) ; nul ne s'y arrête (`debout`). */
function marcheDe({ bati, bornes, reperes: { enScene, enReleve }, accidente, dehors, combleDe, vis, meubles, coteDe, pointAu, solSous, auPlan, encombres, ebauchesDe, tablierAu, presDUnPont }: Socle, ouvertes: ReadonlySet<string>, rayonM: number, oeilM: number, { solides, climb, climbFullSpeed }: TraverseCapability) {
  const { plans, conduits } = bati, { passages, surLesVis, surLesSoutenements } = encombres(rayonM, oeilM), passage = passages((p) => ouvertes.has(p.id));
  const horsDesVis = (de: Point, vers: Point, hors?: HorsDuTrajet) => passage(enScene(de), enScene(vers), hors) && !surLesVis(de, vers);
  const passeAuRez = (de: Point, vers: Point, hors?: HorsDuTrajet) => horsDesVis(de, vers, hors) && !surLesSoutenements(de, vers);
  const milieu: MilieuDesBatiments = {
    rayonM, ouverte: (id) => ouvertes.has(id), obstacles: [...conduits, ...vis, ...meubles], comble: ({ emprise }) => combleDe(emprise!),
    dehors: (p, y) => dehors(p, rayonM, y), tablier: tablierAu, passeAuRez: (de, vers, y) => tablierAu(vers, y) !== undefined || passeAuRez(de, vers, { murs: auPlan }),
  };
  const libre = espaceLibre(plans, milieu), grimpe = climb && climbFullSpeed;
  /** Où passe le corps qui marche ; `libre`, où il se tient. */
  const enMarche = solides || grimpe
    ? espaceLibre(plans, { ...milieu, traversant: solides, ...(grimpe && { passeAuRez: (de, vers, y) => tablierAu(vers, y) !== undefined || horsDesVis(de, vers, { murs: auPlan }) }) }) : libre;
  const aPlat = (p: Point, h: number) => { const s = libre.sol(p, h); return s !== null && Math.abs(s - h) < PIED_A_PLAT_M; };
  /** Le corps va-t-il droit de `a` à `b`, sur un sol de même cote ? */
  function droit(a: Point, b: Point, h: number): boolean {
    if (!enMarche.passe(a, b, h) || !aPlat(b, h)) return false;
    const pres = accidente(a, b, rayonM);
    if (!pres && !libre.touche(a, b)) return true;
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / PAS_DU_SOL_M);
    for (let i = 1; i < n; i++) {
      const p = { x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n };
      if ((pres || libre.touche(p)) && !aPlat(p, h)) return false;
    }
    return true;
  }
  const monter = (a: Pied, b: Pied) => { const h = enMarche.aller(a, b, a.h); return h !== null && Math.abs(h - b.h) < PIED_A_PLAT_M; };
  let graphe: ReturnType<typeof grapheDesChemins> | undefined;
  const chemins = () => graphe ??= grapheDesChemins({
    rayonM, monter, enPente: (a, b) => presDUnPont(a) && presDUnPont(b),
    droit: (a, b) => Math.abs(a.h - b.h) < PIED_A_PLAT_M ? droit(a, b, a.h) : accidente(a, b, rayonM) && monter(a, b),
    tenir(p, h) {
      const cote = h ?? dehors(p, rayonM), sol = cote === null ? null : libre.sol(p, cote);
      return cote === null || sol === null || Math.abs(sol - cote) > ENJAMBEE_M / 2 || !libre.passe(p, p, sol) ? null : { x: p.x, y: p.y, h: sol };
    },
  }, ebauchesDe(rayonM));
  const piedDe = (p: Pt): Pied | null => {
    const h = coteDe(p);
    return h === null ? null : { ...enReleve(p), h, ...(!Number.isInteger(p.z ?? 0) && { marche: true as const }) };
  };

  /** Le bout du trajet droit de `de` à `vers`, à l'étage où il mène ; `null` si quelque chose l'arrête. */
  function trajet(de: Pt, vers: Point): Pt | null {
    const a = piedDe(de), b = enReleve(vers);
    if (!a) return null;
    const h = !a.marche && droit(a, b, a.h) ? a.h : enMarche.aller(a, b, a.h);
    return h === null || (enMarche !== libre && !libre.passe(b, b, h)) ? null : { ...vers, z: pointAu({ ...b, h }).z };
  }
  const corpsPoses = (corps: readonly CorpsEnPlace[]) => corps.flatMap((c): CorpsPose[] => { const q = piedDe(c.p); return q ? [{ ...q, rayonM: c.rayonM }] : []; });
  const debout = (a: Pied) => libre.sol(a, a.h) !== null && libre.passe(a, a, a.h);
  /** Le corps tient-il debout en `p`, à l'écart des `corps` ? */
  function tient(p: Pt, corps: readonly CorpsEnPlace[] = []): boolean {
    const a = piedDe(p);
    return !!a && debout(a) && corpsPoses(corps).every((c) => auLargeDe(c, c.rayonM + rayonM, a, a));
  }
  /** Jusqu'où le corps glisse droit de `de` vers `vers`, et ce qui l'arrête : le bâti, ou l'un des `corps`, dont il peut
   *  s'écarter s'il le touche déjà ; au bord d'un sol, sa `chute` au premier point du reste de sa course où il se reçoit
   *  (`tomber`), à l'écart des `corps`, sinon le bord le retient sans heurt. LDB 15 l.80 */
  function glisser(de: Pt, vers: Point, corps: readonly CorpsEnPlace[] = []): { p: Pt; heurte: 'obstacle' | 'occupant' | null; chute?: { p: Pt; metres: number } } {
    const a = piedDe(de), autres = corpsPoses(corps).map((c) => ({ ...c, portee: a ? Math.min(c.rayonM + rayonM, Math.hypot(c.x - a.x, c.y - a.y)) : 0 }));
    const essai = (part: number): { p?: Pt; heurte: 'obstacle' | 'occupant' | null } => {
      const p = trajet(de, { x: de.x + (vers.x - de.x) * part, y: de.y + (vers.y - de.y) * part }), b = p && piedDe(p);
      if (!a || !p || !b) return { heurte: 'obstacle' };
      return autres.every((c) => auLargeDe(c, c.portee, a, b)) ? { p, heurte: null } : { heurte: 'occupant' };
    };
    const entier = essai(1);
    if (entier.p) return { p: entier.p, heurte: null };
    let [arret, heurte, libreA, arreteA] = [de, entier.heurte, 0, 1];
    while ((arreteA - libreA) * Math.hypot(vers.x - de.x, vers.y - de.y) > FINESSE_D_UN_ARRET) {
      const part = (libreA + arreteA) / 2, { p, heurte: h } = essai(part);
      if (p) [arret, libreA] = [p, part];
      else [heurte, arreteA] = [h, part];
    }
    return heurte === 'obstacle' ? auBordDUnSol(arret, vers, corps) : { p: arret, heurte };
  }
  /** Ce qu'il advient du corps arrêté en `bord` sur sa course vers `vers`, que nul occupant n'arrête (`glisser`). */
  function auBordDUnSol(bord: Pt, vers: Point, corps: readonly CorpsEnPlace[]): ReturnType<typeof glisser> {
    const a = piedDe(bord), reste = enReleve(vers);
    if (!a) return { p: bord, heurte: 'obstacle' };
    const n = Math.max(1, Math.ceil(Math.hypot(reste.x - a.x, reste.y - a.y) / PAS_DU_SOL_M));
    for (let i = 1; i <= n; i++) {
      const part = i / n, p = { x: bord.x + (vers.x - bord.x) * part, y: bord.y + (vers.y - bord.y) * part }, q = enReleve(p);
      const { x0, y0, x1, y1 } = bornes, sol = dehors(q, rayonM);
      if (!libre.passe(a, q, a.h) || q.x < x0 || q.y < y0 || q.x > x1 || q.y > y1 || (sol !== null && sol > a.h + ENJAMBEE_M)) return { p: bord, heurte: 'obstacle' };
      const chute = tomber(bord, p);
      if (typeof chute !== 'string') return { p: bord, heurte: null, ...(tient(chute.p, corps) && { chute }) };
    }
    return { p: bord, heurte: null };
  }
  /** Où tombe, et de combien de mètres au centimètre, le corps qui quitte `de` droit vers `vers` ; sinon ce qui l'en empêche : rien où se
   *  recevoir, un plein sur le trajet, ou un sol à une enjambée. */
  function tomber(de: Pt, vers: Point): { p: Pt; metres: number } | 'aucune-surface' | 'muree' | 'marche' {
    const a = piedDe(de), b = enReleve(vers), bas = a && solSous(b, a.h);
    if (!a || bas === null || !debout({ ...b, h: bas })) return 'aucune-surface';
    if (!libre.passe(a, b, a.h)) return 'muree';
    return a.h - bas <= ENJAMBEE_M ? 'marche' : { p: { ...vers, z: pointAu({ ...b, h: bas }).z }, metres: Math.round((a.h - bas) * 100) / 100 };
  }
  /** Les plus courts chemins de `depart`, à l'écart des `corps` et dans le `budget` (m au sol). */
  function cheminsDepuis(depart: Pt, { corps = [], budget }: { corps?: readonly CorpsEnPlace[]; budget?: number } = {}): CheminsLibres {
    const pied = piedDe(depart), recherche = pied && chemins().cheminsDepuis([pied], { corps: corpsPoses(corps), budget });
    function* chercher(but: Pt): Generator<void, CheminLibre | null> {
      const arrivee = piedDe(but);
      if (!recherche || !arrivee || !debout(arrivee)) return null;
      const chemin = yield* recherche.vers(arrivee);
      return chemin && { points: [depart, ...chemin.pieds.slice(1, -1).map(pointAu), but], cout: chemin.cout };
    }
    const aller = (but: Pt) => {
      const pas = chercher(but);
      let fin = pas.next();
      while (!fin.done) fin = pas.next();
      return fin.value;
    };
    return {
      depart, chercher, vers: (but) => aller(but)?.points ?? null, cout: (but) => aller(but)?.cout ?? null,
      portee: () => recherche?.portee().map(({ pied: p, cout, de }) => ({ p: pointAu(p), cout, ...(de && { de: pointAu(de) }) })) ?? [],
    };
  }
  /** Les mètres au sol du plus proche des `buts` à un point, à l'écart des `corps` ; `null` s'il n'y en a pas de chemin. */
  function metresVers(buts: readonly Pt[], corps: readonly CorpsEnPlace[] = []): (p: Pt) => number | null {
    const recherche = chemins().cheminsDepuis(buts.flatMap((b) => piedDe(b) ?? []), { corps: corpsPoses(corps) });
    return (p) => { const pied = piedDe(p); return pied && debout(pied) ? recherche.coutVers(pied) : null; };
  }
  return {
    trajet, tient, glisser, tomber, cheminsDepuis, metresVers,
    /** La cote où se pose en `p` un pied quitté à la cote `y`. */
    sol: (p: Point, y: number) => libre.sol(enReleve(p), y),
    /** Le pas de `de`, quitté à la cote `y`, à `vers`, ramené dans l'axe de la volée qu'il suit ; `null` arrêté. */
    avancer(de: Point, vers: Point, y: number): { p: Point; y: number } | null {
      const pas = libre.avancer(enReleve(de), enReleve(vers), y);
      return pas && { p: enScene(pas.p), y: pas.y };
    },
    /** Un plan de bâtiment ou un pont porte-t-il là, ou tout près ? */
    dansUnPlan: (p: Point) => libre.touche(enReleve(p)) || presDUnPont(enReleve(p)),
    /** Hors des plans, au rez : le sol depuis la cote `depuis`, et ce qui laisse passer. */
    auRez: {
      sol: (p: Point, depuis?: number) => dehors(enReleve(p), rayonM, depuis),
      passe: (de: Point, vers: Point, hors?: HorsDuTrajet) => passeAuRez(enReleve(de), enReleve(vers), hors),
    },
  };
}
export type MarcheDansLEspace = ReturnType<typeof marcheDe>;
export interface CheminLibre { points: Pt[]; cout: number }
export interface CheminsLibres extends CheminsDepuis {
  /** Les mètres au sol jusqu'à `but`, ou `null` s'il ne s'atteint pas. */
  cout(but: Pt): number | null;
  /** Le chemin de `depart` à `but`, cherché par à-coups. */
  chercher(but: Pt): Generator<void, CheminLibre | null>;
  /** Les points que le budget atteint, leurs mètres, et le point d'où l'on arrive à chacun. */
  portee(): { p: Pt; cout: number; de?: Pt }[];
}

/** Un point de la scène, la cote (m) du pied qui s'y pose, 0 absente (`positionPosee`), et le côté où le corps s'y serre
 *  (`serreEn`). */
export type PiedPose = Pt & { h?: number; cote?: number };

export interface Espace {
  bati: BatiDeLaScene;
  /** Où la marche s'arrête, au plan de la scène. */
  bornes: BoiteDuPlan;
  coteDe(p: Pt): number | null;
  /** Le point de la scène à la cote `h` : son étage est l'inverse de `coteDe`. */
  pointA(p: Point, h: number): Pt;
  /** La cote du plus haut sol sous `p`, à la cote `h` au plus ; `null` s'il n'y en a pas. */
  solSous(p: Point, h: number): number | null;
  /** Un plancher, une paroi pleine ou une porte fermée sépare-t-il deux corps posés ? */
  separe(a: PiedPose, b: PiedPose): boolean;
  /** Prépare les obstacles partagés par tous les états des portes. */
  preparerLeRegard(): Generator<number>;
  /** Ce qui cache à l'œil `oeil`, à la cote `h`, la silhouette `cible` : fumées et corps compris ; `sansStructure`, le bâti
   *  arrête sans couvrir. LDB 13 l.114 ; AA 76 l.15 */
  regard(oeil: PiedPose, cible: PiedPose & Pick<Silhouette, 'cotes' | 'rayonM'>, sur?: { corps?: readonly CorpsEnPlace[]; voiles?: readonly Voile[]; sansStructure?: boolean }): VueDUnPoint;
  /** Les portes qu'un corps posé touche à `porteeM` mètres au plus. */
  portesAPortee(p: PiedPose, porteeM: number): PorteDuBati[];
  /** Aucun des `corps` n'est-il sur la course de la porte ? */
  courseLibre(porte: PorteDuBati, corps: readonly CorpsEnPlace[]): boolean;
  /** Pour chaque porte `retenue` à `distanceM` mètres de `p` au plus, les places de part et d'autre d'où un corps de rayon
   *  `rayonM` l'actionne : à `porteeM` d'elle, hors de sa course. `p` en est, s'il l'actionne de là. */
  abordsDesPortes(p: PiedPose, sur: { retenue: (porte: PorteDuBati) => boolean; distanceM: number; rayonM: number; porteeM: number }): { porte: PorteDuBati; cotes: [Pt[], Pt[]] }[];
  /** Le bâtiment, le niveau et la pièce où se tient `p`. */
  pieceA(p: Pt): { batiment: string; niveau: number; piece?: string } | undefined;
  pour(rayonM: number, oeilM?: number, traverse?: TraverseCapability): MarcheDansLEspace;
}

/** Les seize caps où se cherchent les places autour d'une porte. */
const CAPS_DE_LA_PORTE = Array.from({ length: 16 }, (_, i) => ({ x: Math.cos(i * Math.PI / 8), y: Math.sin(i * Math.PI / 8) }));

const espacesDesScenes = memoByRefDeps<Scene, Espace>();
const calculDuSocle = (scene: Scene, cat: Catalogue) =>
  socles(cleDe(scene), [...appuis(scene, cat), scene.sols], () => calculProgressif(socleDeLaScene(scene, cat)));

/** Prépare l’espace commun à tous les états des portes, jusqu’aux obstacles des étages. */
export const preparerLeSocle = (scene: Scene, cat: Catalogue) => calculDuSocle(scene, cat).preparer();

/** L'espace de `scene`, ses portes dans l'état de ses drapeaux, ou les seules `portesOuvertes` ouvertes (`PorteDuBati.id`). */
export function espaceDeLaScene(scene: Scene, cat: Catalogue = catalogueDuProcessus(), etat?: { portesOuvertes: ReadonlySet<string> }): Espace {
  const socleDe = () => calculDuSocle(scene, cat).lire();
  if (etat) return espaceDuSocle(socleDe(), etat.portesOuvertes);
  return espacesDesScenes(scene, [cat], () => { const socle = socleDe(); return espaceDuSocle(socle, socle.ouvertesDans(scene)); });
}

function espaceDuSocle(socle: Socle, portesOuvertes: ReadonlySet<string>): Espace {
  const retenu = socle.espaces.get(portesOuvertes);
  if (retenu) return retenu;
  const { bati, reperes: { enReleve, enScene }, coteDe, pointAu, separe } = socle, marches = new Map<string, MarcheDansLEspace>();
  const [p, q] = [{ x: socle.bornes.x0, y: socle.bornes.y0 }, { x: socle.bornes.x1, y: socle.bornes.y1 }].map(enScene);
  const pied = (c: PiedPose): Pied => ({ ...enReleve(c), h: c.h ?? 0 }), piedDe = (c: PiedPose) => c.h ?? coteDe(c) ?? 0;
  const espace: Espace = {
    bati, coteDe, bornes: { x0: p.x, y0: p.y, x1: q.x, y1: q.y }, pointA: (c, h) => pointAu({ ...enReleve(c), h }), solSous: (c, h) => socle.solSous(enReleve(c), h),
    pieceA(c) { const h = coteDe(c); return h === null ? undefined : socle.pieceA(enReleve(c), h); },
    separe: (a, b) => separe(pied(a), pied(b), (id) => portesOuvertes.has(id)),
    preparerLeRegard: socle.regard.preparer,
    regard: (oeil, { cotes, rayonM, ...cible }, { corps = [], voiles = [], sansStructure } = {}) => socle.regard.lire()(pied(oeil), { ...enReleve(cible), cotes, rayonM }, (id) => portesOuvertes.has(id), {
      corps: corps.map((c) => ({ ...enReleve(c.p), h: piedDe(c.p), rayonM: c.rayonM })),
      voiles: voiles.map((v) => ({ ...v, cordes: (a, b) => v.cordes(enScene(a), enScene(b)) })), sansStructure,
    }),
    portesAPortee(c, porteeM) {
      const de = pied({ ...c, h: piedDe(c) });
      return bati.portes.filter((porte) => {
        const { id, x, z, nx, nz, baseM = 0 } = porte;
        if (Math.abs(de.h - baseM) > ENJAMBEE_M || Math.hypot(x - de.x, z - de.y) > porteeM + porte.largeur / 2) return false;
        const [a, b] = battantDePorte(porte, 0).map((g) => ({ x: g.x, y: g.z }));
        if (carreDeLaDistanceAuSegment(de, a, b) > porteeM ** 2) return false;
        const devant = (Math.sign((de.x - x) * nx + (de.y - z) * nz) || 1) * RAYON_DE_L_OEIL_M;
        return !separe(de, { x: x + devant * nx, y: z + devant * nz, h: de.h }, (autre) => autre !== id && portesOuvertes.has(autre));
      });
    },
    courseLibre(porte, corps) {
      const { baseM = 0, hauteur, leveeM } = porte;
      if (leveeM && !portesOuvertes.has(porte.id)) return true;
      const distances = vantauxDePorte(porte).map(distanceAuDebattement);
      return !corps.some(({ p: c, rayonM }) => {
        const h = coteDe(c) ?? 0;
        return h + EYE_H > baseM && h < baseM + hauteur && distances.some((distance) => distance(enReleve(c)) < rayonM - 1e-8);
      });
    },
    abordsDesPortes(c, { retenue, distanceM, rayonM, porteeM }) {
      const de = enReleve(c);
      return bati.portes.flatMap((porte) => {
        const { x, z, nx, nz, baseM = 0, largeur } = porte;
        if (Math.hypot(x - de.x, z - de.y) > distanceM + largeur || !retenue(porte)) return [];
        const cotes: [Pt[], Pt[]] = [[], []];
        const autour = [largeur + rayonM + PAS_DU_SOL_M, 2 * rayonM].flatMap((r) => CAPS_DE_LA_PORTE.map((d) => pointAu({ x: x + r * d.x, y: z + r * d.y, h: baseM })));
        for (const place of [c, ...autour]) {
          if (!espace.portesAPortee(place, porteeM).includes(porte) || !espace.courseLibre(porte, [{ p: place, rayonM }])) continue;
          const q = enReleve(place);
          cotes[(q.x - x) * nx + (q.y - z) * nz < 0 ? 0 : 1].push(place);
        }
        return [{ porte, cotes }];
      });
    },
    pour(rayonM, oeilM = EYE_H, traverse = {}) {
      const cle = `${rayonM},${oeilM},${cleDeTraversee(traverse)}`;
      return marches.get(cle) ?? marches.set(cle, marcheDe(socle, portesOuvertes, rayonM, oeilM, traverse)).get(cle)!;
    },
  };
  socle.espaces.set(portesOuvertes, espace);
  return espace;
}

/** La cote (m) où se pose un pied en `p`, sur une scène sans cases. */
export const coteDuPied = (scene: Scene, p: PiedPose, cat: Catalogue = catalogueDuProcessus()): number => p.h ?? espaceDeLaScene(scene, cat).coteDe(p) ?? 0;

/** La cote (m) du sol sous le pied `p`, sur une scène à cases ou sans. */
export const coteDuSol = (scene: Scene, p: PiedPose, cat: Catalogue = catalogueDuProcessus()): number => (scene.deplacement === 'libre' ? coteDuPied(scene, p, cat) : hauteurDe(scene, p));

/** Où tombe en `p` ce qui vole de la cote de `depuis` : l'étage de cette cote s'il va jusque-là, sinon le sol dessous. */
export function pointDeChute(scene: Scene | null, p: Point, depuis: PiedPose, cat: Catalogue = catalogueDuProcessus()): Pt {
  if (!scene) return p;
  if (scene.deplacement === 'libre') return espaceDeLaScene(scene, cat).pointA(p, coteDuPied(scene, depuis, cat));
  const appui = surfaceDAtterrissage(scene, p.x, p.y, hauteurDe(scene, depuis), undefined, undefined, cat);
  return appui.kind === 'surface' && appui.to.z ? appui.to : p;
}

/** Le rectangle où tient tout ce qui se pose, au plan de la scène : la carte, ou ce que la marche couvre (`Espace.bornes`). */
export function bornesDeLaScene(scene: Scene, cat: Catalogue = catalogueDuProcessus()): { x?: number; y?: number; w: number; h: number } {
  if (scene.deplacement !== 'libre') return scene.dimensions;
  const { x0, y0, x1, y1 } = espaceDeLaScene(scene, cat).bornes;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Deux points sont-ils au même niveau : la même couche sur une grille, une enjambée d'écart au plus au déplacement libre ? */
export function memeNiveau(scene: Scene | null, a: PiedPose, b: PiedPose, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (scene?.deplacement !== 'libre') return (a.z ?? 0) === (b.z ?? 0);
  const { coteDe } = espaceDeLaScene(scene, cat), [ha, hb] = [a, b].map((p) => p.h ?? coteDe(p));
  return ha !== null && hb !== null && Math.abs(ha - hb) <= ENJAMBEE_M;
}
