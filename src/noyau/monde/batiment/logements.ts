/** Les logements d'une maison que personne n'a décrite, leur sol et combien y vivent. PUR. MyEdO/game#8164 */
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { dansLeContour } from '../../../geometry/contour';
import { aire, niveauxHabitables } from './decoupe';
import { passagesDuPlan, type PlanDuBatiment, type Point } from './plan';
import { estUnLogis, type Tenue, trainDuBati } from './trainsDeVie';

/** Un logement : ses niveaux, ses pièces, ses `sols` au relevé (m), un par pièce ou un par niveau d'un seul tenant, leur aire, atelier compris, et combien y vivent. */
export interface Logement { id: string; label: string; niveaux: number[]; pieces: string[]; sols: { niveau: number; contour: Point[] }[]; aireM2: number; personnes: number }
interface Sol { niveau: number; contour: Point[]; piece?: NonNullable<Batiment['pieces']>[number] }

/** Le plus petit sol (m²) où vit quelqu'un. */
const LOGEMENT_MINIMAL_M2 = 6;
/** Où l'on se tient (m) derrière une porte de la rue. */
const DERRIERE_LA_PORTE_M = 0.6;
const solDe = (sols: readonly Sol[]) => sols.reduce((s, { contour }) => s + aire(contour), 0);

/** Les logements du bâtiment d'office `b`, une maison tenue par `tenue` : un par local, ou un seul. */
export function logementsDe(b: Batiment & { plan: PlanDuBatiment }, tenue: Tenue, cat: Catalogue): Logement[] {
  const { parTeteM2 } = trainDuBati(tenue, cat), [emprise] = b.emprises, niveaux = niveauxHabitables(b.plan), dites = new Map(b.pieces?.map((p) => [p.id, p]));
  const sols = niveaux.flatMap(({ niveau, contour, pieces }): Sol[] => (pieces.length ? pieces.map((p) => ({ niveau, contour: p.contour, piece: dites.get(p.id)! })) : [{ niveau, contour }]));
  const rue = passagesDuPlan(b.plan, DERRIERE_LA_PORTE_M).flatMap(({ baie, chaine }) => (baie?.paroi === 'facade' && baie.niveau === 0 ? chaine : []));
  /** Le sol où l'on vit parmi `siens` : tout, hors l'atelier d'un métier, dont le logis tient la moitié quand la maison n'a que lui. */
  const habite = (siens: readonly Sol[]) => {
    if (estUnLogis(tenue, cat)) return solDe(siens);
    return niveaux.length < 2 ? solDe(siens) / 2 : solDe(siens.filter(({ niveau, contour, piece }) => niveau > 0 || (piece && !rue.some((p) => dansLeContour(p, contour)))));
  };
  const logement = (id: string, label: string, siens: readonly Sol[]): Logement => {
    const sol = habite(siens);
    return {
      id, label, niveaux: [...new Set(siens.map((s) => s.niveau))], pieces: siens.flatMap((s) => s.piece?.id ?? []), sols: siens.map(({ niveau, contour }) => ({ niveau, contour })), aireM2: solDe(siens),
      personnes: parTeteM2 ? Math.max(Math.floor(sol / parTeteM2), sol >= LOGEMENT_MINIMAL_M2 ? 1 : 0) : 0,
    };
  };
  const { locaux = [] } = b;
  return locaux.length ? locaux.map(({ id, label }) => logement(locaux.length > 1 ? `${emprise}|${id}` : emprise, label, sols.filter((s) => s.piece?.local?.id === id))) : [logement(emprise, 'Logement', sols)];
}
