import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDeLaCollection, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { shipSizeSchema } from '../data/schemas/grammaire/valeurs';
import type { Difficulty } from './types';
import type { ModLine } from './combat';
import type { CodexTarget } from './ruleRefs';
import { t } from '../i18n';

type ShipSize = (typeof shipSizeSchema.options)[number];

/** MDG 13 l.475-499 */
export type SeaHazardDef = Catalogue['sea-perils.json']['hazards'][number];

/** MDG 13 l.514-537 */
export type WhirlpoolDef = Catalogue['sea-perils.json']['tourbillons'][number];

export function findSeaHazard(id: string, cat: Catalogue = catalogueDuProcessus()): SeaHazardDef | undefined {
  const document = cat['sea-perils.json'];
  return document && entreeDeLaCollection(document.hazards, id, cat);
}

export function findWhirlpool(id: string, cat: Catalogue = catalogueDuProcessus()): WhirlpoolDef | undefined {
  const document = cat['sea-perils.json'];
  return document && entreeDeLaCollection(document.tourbillons, id, cat);
}

/** MDG 13 l.429-438 */
export function perilManagement(distanceM: number, cat: Catalogue): { spot: Difficulty; avoid: Difficulty } {
  const rows = [...(cat['sea-perils.json']?.gestionDesPerils ?? [])].sort((a, b) => a.distanceM - b.distanceM);
  const row = rows.find((r) => distanceM <= r.distanceM) ?? rows[rows.length - 1];
  if (!row) throw new Error('perilManagement : aucune ligne dans sea-perils.json › gestionDesPerils.');
  return { spot: row.spot, avoid: row.avoid };
}

/** MDG 13 l.473 */
export function strandingPenalty(shipEnc: number, cargoEnc: number): number {
  return -(Math.max(0, shipEnc) + Math.max(0, cargoEnc));
}

/** MDG 13 l.473 ; MSRC 07 l.99 */
export function strandingPenaltyLine(shipEnc: number, cargoEnc: number, ref: CodexTarget): ModLine | null {
  const value = strandingPenalty(shipEnc, cargoEnc);
  return value ? { label: t('tp.modStranding'), value, famille: 'circonstance', ref } : null;
}

/** MDG 13 l.497, l.499 */
export function strandingOccurs(hazard: SeaHazardDef, roll: number): boolean {
  return hazard.strandChancePct != null && roll <= hazard.strandChancePct;
}

export interface EntangleResult { entangled: boolean; manDR: number; mMod: number }

/** MDG 12 l.122-129 ; MDG 13 l.485-491 */
export function debrisEntangleFor(hazard: SeaHazardDef, shipSize: ShipSize, roll: number): EntangleResult {
  if (hazard.entangleChancePct == null || roll > hazard.entangleChancePct) return { entangled: false, manDR: 0, mMod: 0 };
  return { entangled: true, ...penaliteDEmpetrement(hazard, shipSize) };
}

/** Les pénalités de Man et de M d'un navire de Taille `taille` empêtré dans le péril `peril`. MDG 13 l.487-489 */
export function penaliteDEmpetrement(peril: SeaHazardDef, taille: ShipSize): { manDR: number; mMod: number } {
  const sizes = shipSizeSchema.options;
  const idx = sizes.indexOf(taille);
  for (const p of peril.entanglePenalties ?? []) {
    const min = p.minSize ? sizes.indexOf(p.minSize) : 0;
    const max = p.maxSize ? sizes.indexOf(p.maxSize) : sizes.length - 1;
    if (idx >= min && idx <= max) return { manDR: p.manDR, mMod: p.mMod };
  }
  return { manDR: 0, mMod: 0 };
}
