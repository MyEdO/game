/** ZI 13 l.265, l.280-316 */
import type { z } from 'zod';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { genresDeLaCreature, rareteDeLaCreature, tailleDuProfil } from '../data/schemas/catalogue/porteurs';
import { harvestSizeSchema, type conservationSchema, type harvestDangerSchema, type harvestRaritySchema } from '../data/schemas/grammaire/valeurs';
import { fromBrass, toBrass, type Money } from './money';
import type { TraitsDesignes } from './statEntry';
import type { TestDesigne } from './skills';
import { hasTraitKey } from './traits/dispatch';
import type { ItemInstance } from './types';

export type Rarity = z.infer<typeof harvestRaritySchema>;
export type Dangerosite = z.infer<typeof harvestDangerSchema>;
/** Ce que vaut la récolte d'une créature. ZI 13 l.280-299 */
export interface HarvestProfile {
  readonly rarity: Rarity;
  readonly danger: Dangerosite;
}
export type Conservation = z.infer<typeof conservationSchema>;
export type HarvestSize = z.infer<typeof harvestSizeSchema>;

const SIZE_LADDER = harvestSizeSchema.options;

/** ZI 13 l.304-310, LDB 10 l.943 */
export function harvestSizeOf(
  creature: { traits?: TraitsDesignes; talents?: readonly { id: string }[] },
  cat: Catalogue = catalogueDuProcessus(),
): HarvestSize {
  const taille = tailleDuProfil(creature, cat);
  return taille === 'minuscule' || taille === 'tresPetite' || taille === 'petite' ? 'inf-moyenne' : taille;
}

/** ZI 13 l.316 */
export function testsDeRecolte(creature: { traits?: TraitsDesignes }, cat: Catalogue = catalogueDuProcessus()): TestDesigne[] {
  return cat['recolte.json'].tests.flatMap(({ trait, ...skill }) => (!trait || hasTraitKey(creature.traits, trait.id) ? [{ skill }] : []));
}

/** ZI 13 l.280-299 */
const sousParEnc = (p: HarvestProfile, cat: Catalogue): number =>
  toBrass(cat['recolte.json'].valeurParRarete[p.rarity]) * cat['recolte.json'].facteurParDangerosite[p.danger];

/** ZI 13 l.280-299 */
export function costPerEnc(p: HarvestProfile, cat: Catalogue = catalogueDuProcessus()): Money {
  return fromBrass(sousParEnc(p, cat));
}

export interface HarvestResult {
  /** Encombrement de pièces récoltées (après réduction au Savoir). */
  enc: number;
  /** Coût de base d'1 Enc, avant Conservation. */
  perEnc: Money;
  /** Valeur totale, Conservation incluse. */
  total: Money;
}

/** ZI 13 l.306-310, l.316, l.390-405 */
export function harvestYield(
  p: HarvestProfile,
  size: HarvestSize,
  savoirDR: number,
  conservation: Conservation = 'frais',
  cat: Catalogue = catalogueDuProcessus(),
): HarvestResult {
  const { quantiteParTaille, facteurParConservation, raretesVendables } = cat['recolte.json'];
  const idx = SIZE_LADDER.indexOf(size) + Math.min(0, savoirDR);
  const enc = idx < 0 ? 0 : quantiteParTaille[SIZE_LADDER[idx]];
  const perEncBrass = sousParEnc(p, cat);
  const vendable = raretesVendables[conservation]?.includes(p.rarity) ?? true;
  return { enc, perEnc: fromBrass(perEncBrass), total: fromBrass(vendable ? enc * perEncBrass * facteurParConservation[conservation] : 0) };
}

/** La créature dont vient la pièce `it` ; `undefined` d'un autre objet. ZI 13 l.276-316 */
function creatureDeLaPiece(it: Pick<ItemInstance, 'trappingId' | 'spec'>, cat: Catalogue): EntreeDuDataset<'creatures'> | undefined {
  return entreeDe('trappings', it.trappingId, cat)?.specsSource === 'creatures' ? entreeDe('creatures', it.spec, cat) : undefined;
}

/** La rareté de récolte de la créature dont vient la pièce `it` ; `undefined` d'un autre objet. ZI 13 l.319-385 */
export function rareteDeLaPiece(it: Pick<ItemInstance, 'trappingId' | 'spec'>, cat: Catalogue): Rarity | undefined {
  const creature = creatureDeLaPiece(it, cat);
  return (creature && rareteDeLaCreature(creature, cat)) ?? undefined;
}

/** La pièce `it` vient-elle d'une des `creatures`, ou d'une créature de leur genre ? ZI 13 l.761 */
export function pieceDUneDesCreatures(it: Pick<ItemInstance, 'trappingId' | 'spec'>, creatures: readonly string[], cat: Catalogue): boolean {
  const creature = creatureDeLaPiece(it, cat);
  return !!creature && [creature, ...genresDeLaCreature(creature, cat)].some(({ id }) => creatures.includes(id));
}
