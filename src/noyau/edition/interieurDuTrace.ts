/** Le dedans d'une maison tracée dans l'Atelier des villes : le plan que lisent la 3D et la marche, et ce qui y cloche. MyEdO/game#7260 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { batimentSchema, type Batiment } from '../../data/schemas/grammaire/batiment';
import { t } from '../../i18n';
import { atelierDuMonde } from '../monde/bati/atelierDuMonde';
import { battantsOuverts } from '../monde/bati/charniere';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { emptyScene, type Emprise } from '../monde/scene';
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
}

const boite = (emprises: readonly Emprise[]) => {
  const xs = emprises.flatMap((e) => e.contour.map((p) => p.x)), ys = emprises.flatMap((e) => e.contour.map((p) => p.y));
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

/** Le dedans du bâtiment `b`, parmi les emprises `emprises` du tracé. */
export function interieurDuTrace(emprises: readonly Emprise[], b: Batiment, rep: RepereTrace, cat: Catalogue): InterieurDuTrace {
  const lecture = parserSousCatalogue(batimentSchema, b, cat);
  if (!lecture.success) return { refus: lecture.error.issues[0].message, signalements: [] };
  const siennes = emprises.filter((e) => b.emprises.includes(e.id)), ici = boite(siennes), marge = VOISINAGE_M / rep.metresPerTile;
  const voisines = emprises.filter((e) => {
    const l = boite([e]);
    return l.x0 < ici.x1 + marge && l.x1 > ici.x0 - marge && l.y0 < ici.y1 + marge && l.y1 > ici.y0 - marge;
  });
  const scene = { ...emptyScene('trace', 1, 1, cat), ...rep, emprises: voisines, batiments: [b] };
  try {
    const { batiments, plans, sansAcces, conduits, portes } = atelierDuMonde(scene, { auSol: [], foyers: [] });
    const rang = batiments.findIndex((x) => x.emprises.includes(siennes[0].id));
    const isoles = sansAcces.filter((s) => b.emprises.includes(s.emprise)).flatMap((s) => {
      const { batisseur } = siennes.find((e) => e.id === s.emprise)!;
      return s.niveaux.map((n) => batisseur?.type === 'maisonMarchande' && n >= batisseur.floors ? t('bati.signalement.comble-sans-escalier') : t('bati.signalement.etage-sans-escalier', { niveau: n }));
    });
    if (rang < 0) return { signalements: isoles };
    return { plan: plans[rang], batiment: batiments[rang], signalements: [...isoles, ...signalementsDuBatiment(batiments[rang], plans[rang], [...battantsOuverts(portes), ...conduits, ...maisonsVoisines(scene, b)])] };
  } catch (e) {
    if (e instanceof PlanRefuse) return { refus: e.message, signalements: [] };
    throw e;
  }
}
