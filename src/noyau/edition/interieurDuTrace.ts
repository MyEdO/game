/** Le dedans d'une maison tracée dans l'Atelier des villes : le plan que lisent la 3D et la marche, et ce qui y cloche. MyEdO/game#7260 */
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { batimentSchema, type Batiment } from '../../data/schemas/grammaire/batiment';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { dansLeContour } from '../../geometry/contour';
import { t } from '../../i18n';
import { contourDuMeuble } from './meublesDuTrace';
import { atelierDuMonde } from '../monde/bati/atelierDuMonde';
import { battantsOuverts } from '../monde/bati/charniere';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { emptyScene, type Emprise } from '../monde/scene';
import { ancreDuDecor } from '../monde/footprint';
import { EYE_H } from '../monde/relief';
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
  /** Les meubles que ses murs tiennent, à tout niveau, leur contour au relevé et ce qui les signale. */
  meubles: { id: string; nom: string; niveau: number; contour: { x: number; y: number }[]; signale: boolean }[];
}

const boite = (emprises: readonly Emprise[]) => {
  const xs = emprises.flatMap((e) => e.contour.map((p) => p.x)), ys = emprises.flatMap((e) => e.contour.map((p) => p.y));
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

/** Le dedans du bâtiment `b`, parmi les emprises `emprises` et les `decors` du tracé. */
export function interieurDuTrace(emprises: readonly Emprise[], b: Batiment, decors: readonly DecorPose[], rep: RepereTrace, cat: Catalogue): InterieurDuTrace {
  const lecture = parserSousCatalogue(batimentSchema, b, cat);
  if (!lecture.success) return { refus: lecture.error.issues[0].message, signalements: [], meubles: [] };
  const siennes = emprises.filter((e) => b.emprises.includes(e.id)), ici = boite(siennes), marge = VOISINAGE_M / rep.metresPerTile;
  const voisines = emprises.filter((e) => {
    const l = boite([e]);
    return l.x0 < ici.x1 + marge && l.x1 > ici.x0 - marge && l.y0 < ici.y1 + marge && l.y1 > ici.y0 - marge;
  });
  const poses = decors.flatMap((d) => {
    const ancre = ancreDuDecor(d, rep.metresPerTile, cat);
    return ancre.x > ici.x0 - marge && ancre.x < ici.x1 + marge && ancre.y > ici.y0 - marge && ancre.y < ici.y1 + marge ? [{ d, ancre }] : [];
  });
  const scene = { ...emptyScene('trace', 1, 1, cat), ...rep, emprises: voisines, batiments: [b], entities: poses.map(({ d }) => d) };
  const nom = (d?: DecorPose) => entreeDe('props', d?.decor?.id, cat)?.label ?? d!.id;
  try {
    const auBati = decorsDuBati(scene, cat);
    const { batiments, plans, sansAcces, conduits, portes } = atelierDuMonde(scene, auBati);
    const obstacles = obstaclesDesDecors(scene, cat, EYE_H), sien = ({ emprise }: { emprise: string }) => b.emprises.includes(emprise);
    const fautes = signalementsDesMeubles({ portes: portes.filter(sien), conduits }, { foyers: auBati.foyers, meubles: obstacles }, (id) => nom(decors.find((d) => d.id === id)));
    const meubles = poses.filter(({ ancre }) => siennes.some((e) => dansLeContour(ancre, e.contour)))
      .map(({ d }) => ({ id: d.id, nom: nom(d), niveau: d.z ?? 0, contour: contourDuMeuble(d, rep, cat), signale: fautes.some((f) => f.decor === d.id) }));
    const rang = batiments.findIndex((x) => x.emprises.includes(siennes[0].id));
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
