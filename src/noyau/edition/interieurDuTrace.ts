/** Le dedans d'une maison tracée dans l'Atelier des villes : le plan que lisent la 3D et la marche, et ce qui y cloche. MyEdO/game#7260 */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { batimentSchema, type Batiment } from '../../data/schemas/grammaire/batiment';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { dansLeContour } from '../../geometry/contour';
import { boiteDe } from '../../geometry/indexDeBoites';
import { t } from '../../i18n';
import { contourDuMeuble, surelevationAuMur, surelevationMaximale } from './meublesDuTrace';
import { type BatiDUnMorceau, releverLeBati } from '../monde/bati/atelierDuMonde';
import { battantsOuverts } from '../monde/bati/charniere';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { emptyScene, type Emprise } from '../monde/scene';
import { ancreDuDecor } from '../monde/footprint';
import { memoByRefDeps } from '../monde/sceneMemo';
import { reperesDuReleve } from '../monde/reperesDuReleve';
import { EYE_H } from '../monde/relief';
import { contourAuNiveau } from '../monde/volume/partsDesCases';
import { decorsDuBati, obstaclesDesDecors } from '../monde/volume/passagesDuCorps';
import { signalementsDesMeubles } from '../monde/batiment/meubles';
import { PlanRefuse, type PlanDuBatiment } from '../monde/batiment/plan';
import { maisonsVoisines, signalementsDuBatiment } from '../monde/batiment/verifications';

/** Jusqu'où (m) une emprise voisine compte : ses murs bouchent portes et fenêtres. */
const VOISINAGE_M = 4;

export interface InterieurDuTrace {
  /** Absent d'une maison d'un seul niveau que rien ne décrit, ou refusée. */
  plan?: PlanDuBatiment;
  /** Le bâtiment et ses volées calculées. */
  batiment?: Batiment;
  /** Ce qui empêche de bâtir le plan, dont la première faute du bâtiment à son schéma. */
  refus?: string;
  signalements: string[];
  /** Les meubles que ses murs tiennent, à tout niveau, et ceux de la rue autour d'elle, leur contour au relevé, ce qui les signale, et jusqu'où se hausse celui qu'un mur porte, dehors ou dedans. */
  meubles: { id: string; nom: string; niveau: number; contour: { x: number; y: number }[]; signale: boolean; enFacade: boolean; dehors: boolean; surelevationMaxM?: number }[];
}

/** Le bâti relevé d'un bâtiment : un meuble qui ne touche ni au sol ni au feu le laisse tel quel. */
const releves = memoByRefDeps<Batiment, BatiDUnMorceau>();

const boite = (emprises: readonly Emprise[], mpc: number) => boiteDe(emprises.flatMap((e) => contourAuNiveau(e, 0, mpc)));

/** Le dedans du bâtiment `b`, parmi les emprises `emprises` et les `decors` du tracé. */
export function interieurDuTrace(emprises: readonly Emprise[], b: Batiment, decors: readonly DecorPose[], rep: RepereTrace, cat: Catalogue): InterieurDuTrace {
  const lecture = parserSousCatalogue(batimentSchema, b, cat);
  if (!lecture.success) return { refus: lecture.error.issues[0].message, signalements: [], meubles: [] };
  const { enScene } = reperesDuReleve(rep);
  /** Les caves, qui sortent parfois de sous la maison, en cases. */
  const caves = (lecture.data.pieces ?? []).filter((p) => p.niveau < 0).map((p) => p.contour.map(({ x, z }) => enScene({ x, y: z })));
  const siennes = emprises.filter((e) => b.emprises.includes(e.id)), ici = boiteDe([...siennes.flatMap((e) => contourAuNiveau(e, 0, rep.metresPerTile)), ...caves.flat()]), marge = VOISINAGE_M / rep.metresPerTile;
  const voisines = emprises.filter((e) => {
    const l = boite([e], rep.metresPerTile);
    return l.x0 < ici.x1 + marge && l.x1 > ici.x0 - marge && l.y0 < ici.y1 + marge && l.y1 > ici.y0 - marge;
  });
  const poses = decors.flatMap((d) => {
    const ancre = ancreDuDecor(d, rep.metresPerTile, cat);
    const enRue = siennes.map((e) => surelevationMaximale(d, e, rep, cat)).find((v) => v !== undefined);
    return enRue !== undefined || (ancre.x > ici.x0 - marge && ancre.x < ici.x1 + marge && ancre.y > ici.y0 - marge && ancre.y < ici.y1 + marge)
      ? [{ d, ancre, enRue }] : [];
  });
  const scene = { ...emptyScene('trace', 1, 1, cat), ...rep, emprises: voisines, batiments: [b], entities: poses.map(({ d }) => d) };
  const nom = (d?: DecorPose) => entreeDe('props', d?.decor?.id, cat)?.label ?? d!.id;
  try {
    const appuis = decorsDuBati(scene, cat);
    const { batiments, plans, sansAcces, conduits, portes, vitres } = releves(b, [cat, rep, JSON.stringify(appuis), ...voisines], () => releverLeBati(scene, appuis));
    const obstacles = obstaclesDesDecors(scene, cat, EYE_H), sien = ({ emprise }: { emprise: string }) => b.emprises.includes(emprise);
    const fautes = signalementsDesMeubles(scene, cat, { portes: portes.filter(sien), conduits, vitres, plans }, (id) => nom(decors.find((d) => d.id === id)));
    const rang = batiments.findIndex((x) => x.emprises.includes(siennes[0].id)), planchers = plans[rang]?.planchers ?? [];
    const meubles = poses.flatMap(({ d, ancre, enRue }) => {
      const niveau = d.z ?? 0, contours = [...siennes.map((e) => contourAuNiveau(e, niveau, rep.metresPerTile)), ...(niveau < 0 ? caves : [])];
      const enFacade = enRue !== undefined, dehors = !enFacade && !contours.some((c) => dansLeContour(ancre, c));
      if (dehors && (niveau || voisines.some((e) => e.batisseur && dansLeContour(ancre, contourAuNiveau(e, 0, rep.metresPerTile))))) return [];
      return [{ id: d.id, nom: nom(d), niveau, contour: contourDuMeuble(d, rep, cat), signale: fautes.some((f) => f.decor === d.id), enFacade, dehors, surelevationMaxM: enRue ?? surelevationAuMur(d, planchers, rep, cat) }];
    });
    const isoles = sansAcces.filter((s) => b.emprises.includes(s.emprise)).flatMap((s) => {
      const { batisseur } = siennes.find((e) => e.id === s.emprise)!;
      return s.niveaux.map((n) => batisseur?.type === 'maisonMarchande' && n >= batisseur.floors ? t('bati.signalement.comble-sans-escalier') : t('bati.signalement.etage-sans-escalier', { niveau: n }));
    });
    const dits = [...isoles, ...fautes.map(({ dit }) => dit)];
    if (rang < 0) return { signalements: dits, meubles };
    return { plan: plans[rang], batiment: batiments[rang], meubles, signalements: [...dits, ...signalementsDuBatiment(batiments[rang], plans[rang], [...battantsOuverts(portes), ...conduits, ...obstacles, ...maisonsVoisines(scene, b)])] };
  } catch (e) {
    if (e instanceof PlanRefuse) return { refus: e.message, signalements: [], meubles: [] };
    throw e;
  }
}
