/** ZI 46 l.15, l.30-64 */
import type { z } from 'zod';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { estUneDesCreatures, rareteDeLaCreature, tailleDuProfil } from '../data/schemas/catalogue/porteurs';
import {
  harvestSizeSchema,
  type conservationSchema,
  type etatDeRecolteSchema,
  type harvestDangerSchema,
  type harvestRaritySchema,
} from '../data/schemas/grammaire/valeurs/recolte';
import { MINUTES_PER_DAY } from './clock';
import { fromBrass, toBrass, type Money } from './money';
import type { TraitsDesignes } from './statEntry';
import type { TestDesigne } from './skills';
import { hasTraitKey } from './traits/dispatch';
import type { Combatant, Difficulty, ItemInstance } from './types';

/** La rareté d'une ressource récoltable. */
export type Rarity = z.infer<typeof harvestRaritySchema>;
/** La dangerosité d'une récolte. */
export type Dangerosite = z.infer<typeof harvestDangerSchema>;
/** Ce que vaut la récolte d'une créature. ZI 46 l.30-48 */
export interface HarvestProfile {
  readonly rarity: Rarity;
  readonly danger: Dangerosite;
}
/** La façon dont une pièce récoltée se conserve. */
export type Conservation = z.infer<typeof conservationSchema>;
/** L'état dans lequel une pièce se récolte. */
export type EtatDeRecolte = z.infer<typeof etatDeRecolteSchema>;
/** La Taille d'une carcasse, au tableau des récoltes. */
export type HarvestSize = z.infer<typeof harvestSizeSchema>;

const SIZE_LADDER = harvestSizeSchema.options;

/** ZI 46 l.52-58, LDB 10 l.939 */
export function harvestSizeOf(
  creature: { traits?: TraitsDesignes; talents?: readonly { id: string }[] },
  cat: Catalogue = catalogueDuProcessus(),
): HarvestSize {
  const taille = tailleDuProfil(creature, cat);
  return taille === 'minuscule' || taille === 'tresPetite' || taille === 'petite' ? 'inf-moyenne' : taille;
}

/** ZI 46 l.64 */
export function testsDeRecolte(creature: { traits?: TraitsDesignes }, cat: Catalogue = catalogueDuProcessus()): TestDesigne[] {
  return cat['recolte.json'].tests.flatMap(({ trait, ...skill }) => (!trait || hasTraitKey(creature.traits, trait.id) ? [{ skill }] : []));
}

/** Les Tests, au choix, qui conservent les pièces de `creature`. ZI 46 l.127-129 */
export function testsDeConservation(creature: { traits?: TraitsDesignes }, cat: Catalogue): (TestDesigne & { difficulty: Difficulty })[] {
  return cat['recolte.json'].conservation.tests.flatMap(({ trait, sauf, difficulty, ...skill }) =>
    ((!trait || hasTraitKey(creature.traits, trait.id)) && !(sauf && hasTraitKey(creature.traits, sauf.id)) ? [{ skill, difficulty }] : []));
}

type Recolte = NonNullable<ItemInstance['recolte']>;

/** L'état, à la minute `gameTime`, d'une pièce récoltée à la minute `le`, conservée ou non ; `maintenue`, elle garde à
 *  jamais celui d'une pièce qu'on vient de conserver. ZI 46 l.123-142 */
export function etatDeLaRecolte({ le, conservee, maintenue }: Omit<Recolte, 'etat'>, gameTime: number, cat: Catalogue): EtatDeRecolte {
  const { conservees, nonConservees } = cat['recolte.json'].evolution;
  if (maintenue) return conservees[0].etat;
  const paliers = conservee ? conservees : nonConservees;
  return (paliers.filter((p) => gameTime - le >= p.jours * MINUTES_PER_DAY).slice(-1)[0] ?? paliers[0]).etat;
}

/** Une pièce dans l'état `etat` n'a-t-elle encore rien perdu : premier palier de son évolution, conservée ou non ? ZI 46 l.123-142 */
export const estIntacte = (etat: EtatDeRecolte, cat: Catalogue): boolean =>
  Object.values(cat['recolte.json'].evolution).some((paliers) => paliers[0].etat === etat);

/** Accorde l'état de chaque pièce récoltée de `c` à la minute `gameTime` ; rend si `c` a changé. SEUL écrivain de
 *  `recolte.etat`. ZI 46 l.123-133 */
export function synchroniserLesPiecesRecoltees(c: Combatant, gameTime: number, cat: Catalogue): boolean {
  let change = false;
  for (const it of c.items ?? []) {
    if (!it.recolte) continue;
    const etat = etatDeLaRecolte(it.recolte, gameTime, cat);
    if (etat === it.recolte.etat) continue;
    it.recolte = { ...it.recolte, etat };
    change = true;
  }
  return change;
}

/** Ce que multiplie le prix d'une pièce de rareté `rarete` dans l'état `etat`. ZI 46 l.133-140 */
function facteurDEtat(rarete: Rarity, etat: EtatDeRecolte, cat: Catalogue): number {
  const { facteurParConservation, raretesVendables } = cat['recolte.json'];
  return etat !== 'perdu' && (raretesVendables[etat]?.includes(rarete) ?? true) ? facteurParConservation[etat] : 0;
}

/** La valeur de marché propre à l'objet `it`, à l'état de sa récolte ; `undefined` s'il n'en a pas. ZI 46 l.133-140 */
export function valeurDInstance(it: Pick<ItemInstance, 'valeurDeMarche' | 'recolte' | 'trappingId' | 'spec'>, cat: Catalogue): Money | undefined {
  const rarete = it.recolte && rareteDeLaPiece(it, cat);
  if (!it.valeurDeMarche || !it.recolte || !rarete) return it.valeurDeMarche;
  return fromBrass(Math.round(toBrass(it.valeurDeMarche) * facteurDEtat(rarete, it.recolte.etat, cat)));
}

/** ZI 46 l.30-48 */
const sousParEnc = (p: HarvestProfile, cat: Catalogue): number =>
  toBrass(cat['recolte.json'].valeurParRarete[p.rarity]) * cat['recolte.json'].facteurParDangerosite[p.danger];

/** ZI 46 l.30-48 */
export function costPerEnc(p: HarvestProfile, cat: Catalogue = catalogueDuProcessus()): Money {
  return fromBrass(sousParEnc(p, cat));
}

/** Ce qu'une récolte rapporte. */
export interface HarvestResult {
  /** Encombrement de pièces récoltées (après réduction au Savoir). */
  enc: number;
  /** Coût de base d'1 Enc, avant Conservation. */
  perEnc: Money;
  /** Valeur totale, Conservation incluse. */
  total: Money;
}

/** ZI 46 l.54-58, l.64, l.125-140 */
export function harvestYield(
  p: HarvestProfile,
  size: HarvestSize,
  savoirDR: number,
  conservation: Conservation,
  cat: Catalogue = catalogueDuProcessus(),
): HarvestResult {
  const { quantiteParTaille } = cat['recolte.json'];
  const idx = SIZE_LADDER.indexOf(size) + Math.min(0, savoirDR);
  const enc = idx < 0 ? 0 : quantiteParTaille[SIZE_LADDER[idx]];
  const perEncBrass = sousParEnc(p, cat);
  return { enc, perEnc: fromBrass(perEncBrass), total: fromBrass(enc * perEncBrass * facteurDEtat(p.rarity, conservation, cat)) };
}

/** La créature dont vient la pièce `it` ; `undefined` d'un autre objet. ZI 46 l.25-64 */
function creatureDeLaPiece(it: Pick<ItemInstance, 'trappingId' | 'spec'>, cat: Catalogue): EntreeDuDataset<'creatures'> | undefined {
  return entreeDe('trappings', it.trappingId, cat)?.specsSource === 'creatures' ? entreeDe('creatures', it.spec, cat) : undefined;
}

/** La rareté de récolte de la créature dont vient la pièce `it` ; `undefined` d'un autre objet. ZI 46 l.66-120 */
export function rareteDeLaPiece(it: Pick<ItemInstance, 'trappingId' | 'spec'>, cat: Catalogue): Rarity | undefined {
  const creature = creatureDeLaPiece(it, cat);
  return (creature && rareteDeLaCreature(creature, cat)) ?? undefined;
}

/** La pièce `it` vient-elle d'une des `creatures`, ou d'une créature de leur genre ? ZI 48 l.9 */
export function pieceDUneDesCreatures(it: Pick<ItemInstance, 'trappingId' | 'spec'>, creatures: readonly string[], cat: Catalogue): boolean {
  return estUneDesCreatures(creatureDeLaPiece(it, cat)?.id, creatures, cat);
}
