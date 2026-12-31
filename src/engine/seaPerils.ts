import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDeLaCollection, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { shipSizeSchema } from '../data/schemas/grammaire/valeurs/plan';
import type { Difficulty } from './types';
import type { ModLine } from './combat';
import type { CibleEnVue } from './ruleRefs';
import { t } from '../i18n';

type ShipSize = (typeof shipSizeSchema.options)[number];

/** MDG 67 l.11-35 */
export type SeaHazardDef = Catalogue['sea-perils.json']['hazards'][number];

/** MDG 67 l.55-78 */
export type WhirlpoolDef = Catalogue['sea-perils.json']['tourbillons'][number];

/** Le danger de mer `id` du catalogue `cat`. */
export function findSeaHazard(id: string, cat: Catalogue = catalogueDuProcessus()): SeaHazardDef | undefined {
  const document = cat['sea-perils.json'];
  return document && entreeDeLaCollection(document.hazards, id, cat);
}

/** MDG 67 l.37-47 */
export type StraitDef = Catalogue['sea-perils.json']['detroits'][number];

/** Le détroit `id` du catalogue `cat`. */
export function findStrait(id: string, cat: Catalogue = catalogueDuProcessus()): StraitDef | undefined {
  const document = cat['sea-perils.json'];
  return document && entreeDeLaCollection(document.detroits, id, cat);
}

/** Le tourbillon `id` du catalogue `cat`. */
export function findWhirlpool(id: string, cat: Catalogue = catalogueDuProcessus()): WhirlpoolDef | undefined {
  const document = cat['sea-perils.json'];
  return document && entreeDeLaCollection(document.tourbillons, id, cat);
}

/** MDG 66 l.9-17 */
export function perilManagement(distanceM: number, cat: Catalogue): { spot: Difficulty; avoid: Difficulty } {
  const rows = [...(cat['sea-perils.json']?.gestionDesPerils ?? [])].sort((a, b) => a.distanceM - b.distanceM);
  const row = rows.find((r) => distanceM <= r.distanceM) ?? rows[rows.length - 1];
  if (!row) throw new Error('perilManagement : aucune ligne dans sea-perils.json › gestionDesPerils.');
  return { spot: row.spot, avoid: row.avoid };
}

/** MDG 67 l.9 */
export function strandingPenalty(shipEnc: number, cargoEnc: number): number {
  return -(Math.max(0, shipEnc) + Math.max(0, cargoEnc));
}

/** MDG 67 l.9 ; MSRC 29 l.55 */
export function strandingPenaltyLine(shipEnc: number, cargoEnc: number, ref: CibleEnVue): ModLine | null {
  const value = strandingPenalty(shipEnc, cargoEnc);
  return value ? { label: t('tp.modStranding'), value, famille: 'circonstance', ref } : null;
}

/** Les pénalités de Man et de M d'un navire de Taille `taille` empêtré dans le péril `peril`. MDG 67 l.23-25 */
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
