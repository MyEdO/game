/** LE VENT DU JOUR d'une descente : les étapes et les tables de l'aube, et le vent qu'elles ont tiré. MSRC 28 l.5-17 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import type { RiverWindDirId } from '../data/schemas/defs/voyage/river-navigation';
import { navigationFluviale } from '../engine/riverNavigation';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { Get } from './flowTypes';
import type { BuiltCascadeStep } from './stepBrand';
import { etapeDuVentVariable } from './ventVariable';
import type { TableStepDef } from './tableDEtape';
import type { RiverVoyageState } from './etatDeLaDescente';
import { displayStep } from './etapesSansTest';
import { pousseSi } from './bandes';
import { tableStep } from './etapesATable';

export const VENT_DU_FLEUVE = 'fleuve-vent';
export const FORCE_DU_VENT = 'fleuve-vent-force';
export const DIRECTION_DU_VENT = 'fleuve-vent-direction';

/** Les étapes de l'aube : la force et la direction du vent au départ, la mise à jour de sa force les jours suivants, puis
 *  l'ouverture de la journée. MSRC 28 l.5 */
export function etapesDuVent(get: Get): BuiltCascadeStep[] {
  const { travelPlan, catalogue } = get();
  const { windTickThreshold, windTicksPerDay } = navigationFluviale(catalogue);
  const steps: BuiltCascadeStep[] = [];
  if (travelPlan?.river?.windForce === undefined) {
    for (const [id, label] of [[FORCE_DU_VENT, t('step.ciel.vent')], [DIRECTION_DU_VENT, t('step.windDirection')]] as const) {
      pousseSi(steps, tableStep({ id, kind: id, worldOwner: true, icon: 'nautique/vent', label, table: { tableId: id }, stake: stakeRef('voyage', VENT_DU_FLEUVE, undefined, catalogue) }));
    }
  } else steps.push(etapeDuVentVariable(windTickThreshold, windTicksPerDay));
  steps.push(displayStep({ id: VENT_DU_FLEUVE, kind: VENT_DU_FLEUVE, worldOwner: true, icon: 'nautique/vent', label: t('fleuve.titreDeLaJournee') }));
  return steps;
}

/** Les tables du vent sur le fleuve. MSRC 28 l.7-17 */
export const tablesDuVent = memoParIdentite((cat: Catalogue) => {
  if (!cat['river-navigation.json']) return new Map<string, TableStepDef>();
  const { windForces, windDirections } = navigationFluviale(cat);
  const table = (label: PlayerText, die: TableStepDef['die'], entries: readonly { id: string; label: string; min: number; max: number }[]): TableStepDef => ({
    label, die, rows: entries.map(({ id, min, max }) => ({ id, min, max })), lines: (de) => [dataLabel(findTableEntry(entries, de).label)],
  });
  return new Map([
    [FORCE_DU_VENT, table(t('step.ciel.vent'), deDeLaTableTiree(windForces), windForces.entries)],
    [DIRECTION_DU_VENT, table(t('step.windDirection'), deDeLaTableTiree(windDirections), windDirections.entries)],
  ]);
});

/** Le vent du jour de la descente `river`, que son aube a tiré. MSRC 28 l.5 */
export const ventDuJour = (river: Pick<RiverVoyageState, 'windForce' | 'windDir'>): { force: string; direction: RiverWindDirId } =>
  ({ force: garanti(river.windForce, 'windForce', 'force du vent du jour'), direction: garanti(river.windDir, 'windDir', 'direction du vent du jour') });
