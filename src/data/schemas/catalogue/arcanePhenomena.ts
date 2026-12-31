import type { Catalogue } from './catalogue';

/** Le document `arcane-phenomena.json` (VDM 84-93), au type de son schéma. */
export type ArcaneData = Catalogue['arcane-phenomena.json'];
export type SaturationLevel = ArcaneData['saturationLevels'][number];
export type WindSaturationEffects = ArcaneData['windSaturationEffects'][number];
export type ArcanePhenomenon = ArcaneData['phenomena'][number];
export type ArcaneTable = ArcaneData['tables'][number];
/** Rangée d'une table du chapitre — fourchette `[min,max]` (lookup `findTableEntry`). */
export type ArcaneTableRow = ArcaneTable['entries'][number];
export type PhenomenonTestMod = NonNullable<ArcanePhenomenon['testMods']>[number];
/** Tests qu'un phénomène peut modifier — surensemble de `WindTest` (`engine/domainAttributes.ts`). */
export type PhenomenonTest = PhenomenonTestMod['tests'][number];
export type PhenomenonScope = NonNullable<PhenomenonTestMod['scope']>;

/** Palier de Saturation par `id` STABLE — `undefined` si la zone n'en déclare aucun. */
export function findSaturationLevelById(id: string | null | undefined, cat: Catalogue): SaturationLevel | undefined {
  return id ? cat['arcane-phenomena.json']?.saturationLevels.find((l) => l.id === id) : undefined;
}

/** Phénomène par `id` STABLE — `undefined` si l'id n'est pas au registre. */
export function findArcanePhenomenonById(id: string | null | undefined, cat: Catalogue): ArcanePhenomenon | undefined {
  return id ? cat['arcane-phenomena.json']?.phenomena.find((p) => p.id === id) : undefined;
}

/** Table du chapitre par `id` STABLE — FAIL-FAST (id inconnu = bug de données/authoring). */
export function findArcaneTableById(id: string, cat: Catalogue): ArcaneTable {
  const t = cat['arcane-phenomena.json']?.tables.find((t) => t.id === id);
  if (!t) throw new Error(`findArcaneTableById : table « ${id} » introuvable (arcane-phenomena.json)`);
  return t;
}

/** Effets de Saturation du Vent d'un Domaine — `undefined` pour un Domaine sans Vent (Sorcellerie…). */
export function findWindSaturationEffects(domainId: string | null | undefined, cat: Catalogue): WindSaturationEffects | undefined {
  return domainId ? cat['arcane-phenomena.json']?.windSaturationEffects.find((w) => w.domain.id === domainId) : undefined;
}
