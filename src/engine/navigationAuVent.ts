/** LE VENT EN MER et ce que la température du jour y coûte. MDG 63 l.43-65, l.89-140 ; MDG 56 l.53-71 ; MSRC 39 l.133 */
import type { z } from 'zod';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { directionDeLaRoseSchema } from '../data/schemas/grammaire/ventDeNavigation';
import type { windAspectSchema } from '../data/schemas/grammaire/valeurs/meteo';
import type { Id } from '../data/schemas/grammaire/ref';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { degreDuCiel, degresDeLAxe } from './ciel';

/** Direction du vent (rose des vents, MDG 63 l.89) — `dominant` = vents d'ouest sur la Mer des Griffes (MDG 63 l.92). */
export type WindDirection = Exclude<z.output<typeof directionDeLaRoseSchema>, 'dominant'>;
/** Vent relatif au cap (MDG 63 l.99-107). */
export type WindAspect = z.output<typeof windAspectSchema>;

/** Cellule du tableau EFFET DU VENT : % voiles / % autres, ou Encalminé / Affaler / Virement de bord. */
export type WindEffectCell = EntreeDuDataset<'vents'>['effet'][WindAspect];

/** La section du vent (`sea-navigation.json › vent`) : sa variation, sa rose, ses effets sur les voiles. MDG 63 l.89-130 */
export const sectionDuVent = (cat: Catalogue) => garanti(cat['sea-navigation.json'], 'sea-navigation.json', 'document').vent;

/** Les forces de vent, de la plus faible à la plus forte. MDG 63 l.108 */
export const windForces = memoParIdentite((cat: Catalogue): Id<'forceDeVent'>[] => degresDeLAxe('vent', cat).map((v) => v.id));

/** MDG 63 l.92 */
export const VENT_DOMINANT: WindDirection = 'ouest';
const OPPOSEE: Record<WindDirection, WindDirection> = { nord: 'sud', sud: 'nord', est: 'ouest', ouest: 'est' };
/** La direction opposée à `dir`. PUR. */
export const directionOpposee = (dir: WindDirection): WindDirection => OPPOSEE[dir];

/** Vent relatif pour un navire faisant route vers `heading` (MDG 63 l.98-106) : un vent du nord souffle
 *  DEPUIS le nord → cap au nord = vent de face ; cap au sud = vent arrière ; est/ouest = latéral. PUR. */
export function windAspect(heading: WindDirection, windFrom: WindDirection): WindAspect {
  if (heading === windFrom) return 'face';
  return directionOpposee(heading) === windFrom ? 'arriere' : 'lateral';
}

/** Gréement du navire modulant l'EFFET DU VENT : `clinfoc` = tableau ALTERNATIF de l'Amélioration Clinfoc
 *  (MDG 56 l.63-71) ; `greement` = Gréement de course (MSRC 39 l.133), DELTA sur le tableau STANDARD. */
export type SailRigging = 'none' | 'clinfoc' | 'greement';

/** MDG 63 l.110-122 ; MDG 56 l.53-71 ; MSRC 39 l.133 */
export function windEffect(force: string, aspect: WindAspect, rigging: SailRigging = 'none', cat: Catalogue): WindEffectCell {
  const vent = degreDuCiel('vent', force, cat);
  const std = vent.effet[aspect];
  if (rigging === 'greement') {
    if (std.encalmine || std.affaler || std.pctSail == null) return std;
    return { ...std, pctSail: std.pctSail + sectionDuVent(cat).effetDuVentGreementDelta[aspect] };
  }
  if (rigging !== 'clinfoc') return std;
  const c = vent.effetClinfoc[aspect];
  return { ...c, ...(c.pctOther == null && std.pctOther != null && !c.affaler && !c.encalmine ? { pctOther: std.pctOther } : {}) };
}

/** M effectif d'un navire sous le vent (MDG 63 l.110 : « ajoutés au M du bateau … avant d'appliquer tout autre
 *  modificateur ») : `null` = les voiles n'avancent pas (Encalminé, ou Affaler les voiles). `vent` : la colonne de
 *  la propulsion (`propulsions.json`), Encalminé et Affaler aux seules voiles ; sans elle, aucun effet. Arrondi au plus
 *  proche, plancher 0. MSRC 39 l.248. PUR. */
export function windAdjustedM(baseM: number, cell: WindEffectCell, vent: EntreeDuDataset<'propulsions'>['vent']): number | null {
  if (vent === 'voiles' && (cell.encalmine || cell.affaler)) return null;
  const pct = { voiles: cell.pctSail, autres: cell.pctOther, sans: 0 }[vent ?? 'sans'] ?? 0;
  return Math.max(0, Math.round(baseM * (1 + pct / 100)));
}

/** MDG 63 l.43-65 ; MDG 76 l.9 */
export function dailyWaterLitres(temp: string, cat: Catalogue = catalogueDuProcessus()): number {
  return degreDuCiel('temperature', temp, cat).litresParJour ?? regle('mer-eau-litres-mediane', cat);
}

/** MDG 61 l.68 ; MDG 63 l.43-65 */
export function seaExposureTestsPerDay(temp: string, cat: Catalogue): number {
  const def = degreDuCiel('temperature', temp, cat);
  if (!def.exposure || !def.testEveryHours) return 0;
  const journee = Math.max(...collectionDuCatalogue('propulsions', cat).map((p) => (p.vent ? p.periodeDeTravail ?? 0 : 0)));
  return Math.max(1, Math.round(journee / def.testEveryHours));
}
