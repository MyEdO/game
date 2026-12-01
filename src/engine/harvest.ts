/** ZI 13 l.265, l.280-316 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { tailleDuProfil } from '../data/schemas/catalogue/porteurs';
import { fromBrass, type Money, PA_PER_SC, PA_PER_CO } from './money';
import type { TraitsDesignes } from './statEntry';
import type { SizeCategory } from './size';
import type { TestDesigne } from './skills';
import { hasTraitKey } from './traits/dispatch';

export type HarvestProfile = NonNullable<EntreeDuDataset<'creatures'>['harvest']>;
export type Rarity = HarvestProfile['rarity'];
export type Danger = HarvestProfile['danger'];
export type Conservation = 'frais' | 'conserve' | 'faisande' | 'pourri';
export type HarvestSize = 'inf-moyenne' | 'moyenne' | 'grande' | 'enorme' | 'monstrueuse';

/** ZI 13 l.280-287 */
const RARITY_BASE: Record<Rarity, number> = {
  commune: 80,
  limitee: 10 * PA_PER_SC,
  rare: 1 * PA_PER_CO,
  exotique: 3 * PA_PER_CO,
  unique: 5 * PA_PER_CO,
};
/** ZI 13 l.294-299 */
const DANGER_MULT: Record<Danger, number> = { inoffensive: 0.5, inquietante: 1, menacante: 2, mortelle: 3 };
/** ZI 13 l.304-310 */
const SIZE_QTY: Record<HarvestSize, number> = { 'inf-moyenne': 1, moyenne: 2, grande: 4, enorme: 8, monstrueuse: 16 };
const SIZE_LADDER: HarvestSize[] = ['inf-moyenne', 'moyenne', 'grande', 'enorme', 'monstrueuse'];
/** ZI 13 l.402-405 */
const CONSERV_MULT: Record<Conservation, number> = { frais: 2, conserve: 1, faisande: 0.5, pourri: 0.125 };

/** ZI 13 l.319-385 */
export function harvestProfileFor(creatureId: string | undefined, cat: Catalogue = catalogueDuProcessus()): HarvestProfile | undefined {
  return entreeDe('creatures', creatureId, cat)?.harvest ?? undefined;
}

/** ZI 13 l.304-310 */
const HARVEST_SIZE_BY_CATEGORY: Record<SizeCategory, HarvestSize> = {
  minuscule: 'inf-moyenne',
  tresPetite: 'inf-moyenne',
  petite: 'inf-moyenne',
  moyenne: 'moyenne',
  grande: 'grande',
  enorme: 'enorme',
  monstrueuse: 'monstrueuse',
};

/** ZI 13 l.304-310, LDB 10 l.943 */
export function harvestSizeOf(
  creature: { traits?: TraitsDesignes; talents?: readonly { id: string }[] },
  cat: Catalogue = catalogueDuProcessus(),
): HarvestSize {
  return HARVEST_SIZE_BY_CATEGORY[tailleDuProfil(creature, cat)];
}

/** ZI 13 l.316 */
const SAVOIR_BETES: TestDesigne = { skill: { id: 'savoir', spec: 'betes-sauvages' } };
const SAVOIR_REMEDES: TestDesigne = { skill: { id: 'savoir', spec: 'remedes' } };
const METIER_EMPOISONNEUR: TestDesigne = { skill: { id: 'metier', spec: 'empoisonneur' } };
const SAVOIR_MAGIE: TestDesigne = { skill: { id: 'savoir', spec: 'magie' } };

/** ZI 13 l.316 */
const TEST_PAR_TRAIT: Readonly<Record<string, TestDesigne>> = { venin: METIER_EMPOISONNEUR, magique: SAVOIR_MAGIE };

/** ZI 13 l.316 */
export function testsDeRecolte(creature: { traits?: TraitsDesignes }): TestDesigne[] {
  return [SAVOIR_BETES, SAVOIR_REMEDES, ...Object.entries(TEST_PAR_TRAIT).flatMap(([trait, test]) => (hasTraitKey(creature.traits, trait) ? [test] : []))];
}

/** ZI 13 l.280-299 */
export function costPerEnc(p: HarvestProfile): Money {
  return fromBrass(RARITY_BASE[p.rarity] * DANGER_MULT[p.danger]);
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
): HarvestResult {
  const idx = SIZE_LADDER.indexOf(size) + Math.min(0, savoirDR);
  const enc = idx < 0 ? 0 : SIZE_QTY[SIZE_LADDER[idx]];
  const perEncBrass = RARITY_BASE[p.rarity] * DANGER_MULT[p.danger];
  // ZI 13 l.400
  const noValue = conservation === 'pourri' && p.rarity !== 'exotique' && p.rarity !== 'unique';
  const mult = noValue ? 0 : CONSERV_MULT[conservation];
  return { enc, perEnc: fromBrass(perEncBrass), total: fromBrass(enc * perEncBrass * mult) };
}
