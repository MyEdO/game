/** LE VENT EN MER et ce que la température du jour y coûte. MDG 13 l.202-224, l.249-305 ; MDG 12 l.248-266 ; MSRC 12 l.137 */
import type { z } from 'zod';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { directionDeLaRoseSchema } from '../data/schemas/grammaire/ventDeNavigation';
import type { windAspectSchema } from '../data/schemas/grammaire/valeurs/meteo';
import type { Id } from '../data/schemas/grammaire/ref';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { degreDuCiel, degresDeLAxe } from './ciel';

/** Direction du vent (rose des vents, l.250) — `dominant` = vents d'ouest sur la Mer des Griffes (l.253). */
export type WindDirection = Exclude<z.output<typeof directionDeLaRoseSchema>, 'dominant'>;
/** Vent relatif au cap (l.262-270). */
export type WindAspect = z.output<typeof windAspectSchema>;

/** Cellule du tableau EFFET DU VENT : % voiles / % autres, ou Encalminé / Affaler / Virement de bord. */
export type WindEffectCell = EntreeDuDataset<'vents'>['effet'][WindAspect];

/** La section du vent (`sea-navigation.json › vent`) : sa variation, sa rose, ses effets sur les voiles. MDG 13 l.249-293 */
export const sectionDuVent = (cat: Catalogue) => garanti(cat['sea-navigation.json'], 'sea-navigation.json', 'document').vent;

/** Les forces de vent, de la plus faible à la plus forte. MDG 13 l.271 */
export const windForces = memoParIdentite((cat: Catalogue): Id<'forceDeVent'>[] => degresDeLAxe('vent', cat).map((v) => v.id));

/** MDG 13 l.252-254 */
export const VENT_DOMINANT: WindDirection = 'ouest';
const OPPOSEE: Record<WindDirection, WindDirection> = { nord: 'sud', sud: 'nord', est: 'ouest', ouest: 'est' };
/** La direction opposée à `dir`. PUR. */
export const directionOpposee = (dir: WindDirection): WindDirection => OPPOSEE[dir];

/** Vent relatif pour un navire faisant route vers `heading` (l.262-270) : un vent du nord souffle
 *  DEPUIS le nord → cap au nord = vent de face ; cap au sud = vent arrière ; est/ouest = latéral. PUR. */
export function windAspect(heading: WindDirection, windFrom: WindDirection): WindAspect {
  if (heading === windFrom) return 'face';
  return directionOpposee(heading) === windFrom ? 'arriere' : 'lateral';
}

/** Gréement du navire modulant l'EFFET DU VENT : `clinfoc` = tableau ALTERNATIF de l'Amélioration Clinfoc
 *  (MDG 12 l.258-266) ; `greement` = Gréement de course (MSRC 12 l.137), DELTA sur le tableau STANDARD. */
export type SailRigging = 'none' | 'clinfoc' | 'greement';

/** MDG 13 l.273-285 ; MDG 12 l.248-266 ; MSRC 12 l.137 */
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

/** M effectif d'un navire sous le vent (l.274 : « ajoutés au M du bateau … avant d'appliquer tout autre
 *  modificateur ») : `null` = les voiles n'avancent pas (Encalminé, ou Affaler les voiles). `vent` : la colonne de
 *  la propulsion (`propulsions.json`), Encalminé et Affaler aux seules voiles ; sans elle, aucun effet. Arrondi au plus
 *  proche, plancher 0. MSRC 12 l.255. PUR. */
export function windAdjustedM(baseM: number, cell: WindEffectCell, vent: EntreeDuDataset<'propulsions'>['vent']): number | null {
  if (vent === 'voiles' && (cell.encalmine || cell.affaler)) return null;
  const pct = { voiles: cell.pctSail, autres: cell.pctOther, sans: 0 }[vent ?? 'sans'] ?? 0;
  return Math.max(0, Math.round(baseM * (1 + pct / 100)));
}

/** MDG 13 l.202-224 ; MDG 14 l.242 */
export function dailyWaterLitres(temp: string, cat: Catalogue = catalogueDuProcessus()): number {
  return degreDuCiel('temperature', temp, cat).litresParJour ?? regle('mer-eau-litres-mediane', cat);
}

/** MDG 13 l.107/202-224 */
export function seaExposureTestsPerDay(temp: string, cat: Catalogue): number {
  const def = degreDuCiel('temperature', temp, cat);
  if (!def.exposure || !def.testEveryHours) return 0;
  const journee = Math.max(...collectionDuCatalogue('propulsions', cat).map((p) => (p.vent ? p.periodeDeTravail ?? 0 : 0)));
  return Math.max(1, Math.round(journee / def.testEveryHours));
}
