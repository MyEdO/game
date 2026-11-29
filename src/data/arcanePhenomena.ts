import arcaneJson from './arcane-phenomena.json';
import { datasetDe } from './schemas/datasets';
import type * as arcaneDef from './schemas/defs/arcane-phenomena';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import {
  findArcanePhenomenonById as phenomeneSousCatalogue,
  findArcaneTableById as tableSousCatalogue,
  findSaturationLevelById as saturationSousCatalogue,
  findWindSaturationEffects as effetsDuVentSousCatalogue,
  type ArcanePhenomenon,
  type ArcaneTable,
  type SaturationLevel,
  type WindSaturationEffects,
} from './schemas/catalogue/arcanePhenomena';

export type {
  ArcaneData, ArcanePhenomenon, ArcaneTable, ArcaneTableRow, PhenomenonScope,
  PhenomenonTest, PhenomenonTestMod, SaturationLevel, WindSaturationEffects,
} from './schemas/catalogue/arcanePhenomena';

/** Le document VIVANT, lu ici seul : `data/overrides.ts` l'importe pour le seam. */
export const arcanePhenomenaData = datasetDe<typeof arcaneDef>(arcaneJson);
/** Paliers de Saturation environnementale, dans l'ordre du document. */
export const saturationLevels: SaturationLevel[] = arcanePhenomenaData.saturationLevels;
/** La rangée d'Effets de Saturation de chaque Vent. */
export const windSaturationEffects: WindSaturationEffects[] = arcanePhenomenaData.windSaturationEffects;
/** Tous les phénomènes arcaniques du chapitre. */
export const arcanePhenomena: ArcanePhenomenon[] = arcanePhenomenaData.phenomena;
/** Les tables du chapitre (Corruption chaotique/nécromantique, Flux magique). */
export const arcaneTables: ArcaneTable[] = arcanePhenomenaData.tables;

export const findSaturationLevelById = (id: string | null | undefined): SaturationLevel | undefined =>
  saturationSousCatalogue(id, catalogueDuProcessus());

export const findArcanePhenomenonById = (id: string | null | undefined): ArcanePhenomenon | undefined =>
  phenomeneSousCatalogue(id, catalogueDuProcessus());

export const findArcaneTableById = (id: string): ArcaneTable => tableSousCatalogue(id, catalogueDuProcessus());

export const findWindSaturationEffects = (id: string | null | undefined): WindSaturationEffects | undefined =>
  effetsDuVentSousCatalogue(id, catalogueDuProcessus());
