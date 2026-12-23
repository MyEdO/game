/**
 * Les options de création (`options-de-creation.json`) : ce qu'une entrée offre à qui la remplit, les rangées qu'une
 * rangée choisie fait vivre, et ce qu'elles posent au héros. DPG 19 l.95-105 ; HEPG 19 l.13-38 ; HEPG 20 l.5-30
 */
import { collectionDuCatalogue, ouvertParSaRegle, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { mutationById } from '../data/schemas/catalogue/mutations';
import { reserveVarieeSchema } from '../data/schemas/grammaire/mecanique';
import { garanti } from '../lib/garanti';
import { conditionLockCtx } from './actorView';
import { RNG_FERME, totalDuDe } from './dice';
import type { FabriqueDId } from './fabriqueDId';
import { evalCondition } from './flowCore';
import { attacherLaMutation } from './items';
import type { Applique } from './faits';
import { applyOps, type GameOp } from './ops';
import { tableOuverte } from './tables';
import { maximaDesReserves, valeurDeLaReserve, varierLaReserve } from './talentEffects';
import type { Combatant } from './types';

export type OptionDeCreation = EntreeDuDataset<'optionsDeCreation'>;
export type RangeeDOption = OptionDeCreation['rangees'][number];
type AgeDOption = NonNullable<RangeeDOption['age']> & { min: number; max: number };

/** Une option prise : sa rangée choisie, et la mutation tombée de son `rollMutation`. */
export interface PriseDOption { option: OptionDeCreation; rangee: RangeeDOption; mutation?: string }

/** Les options offertes à `sujet` sous `cat` : ouvertes par leur règle, leur `when` tenu. */
export function optionsOffertes(sujet: Combatant, cat: Catalogue): OptionDeCreation[] {
  const ctx = conditionLockCtx(sujet, cat);
  return collectionDuCatalogue('optionsDeCreation', cat).filter((o) => ouvertParSaRegle(o, cat) && evalCondition(o.when, ctx, cat));
}

/** Le résultat de d100 que `sujet` ne doit pas dépasser pour prendre `option` ; `null` : elle se choisit. HEPG 19 l.13 */
export function seuilDAcces(option: OptionDeCreation, sujet: Combatant, cat: Catalogue): number | null {
  if (!option.acces || (option.acces.libreSous && regleActive(option.acces.libreSous.id, cat))) return null;
  const ctx = conditionLockCtx(sujet, cat);
  return option.acces.chances.find((c) => !c.when || evalCondition(c.when, ctx, cat))?.pct ?? 0;
}

/** Les rangées que vit qui prend `rangee` : elle seule, ou avec toutes les plus récentes quand elles se cumulent.
 *  HEPG 20 l.9, l.19 */
export const rangeesVecues = ({ option, rangee }: Pick<PriseDOption, 'option' | 'rangee'>): RangeeDOption[] =>
  (option.cumul ? option.rangees.slice(0, option.rangees.indexOf(rangee) + 1) : [rangee]);

/** Les Points supplémentaires qui restent à répartir sur les `extra` de l'espèce. HEPG 20 l.22, l.26 */
export function pointsSupplementaires(extra: number, prises: readonly PriseDOption[]): number {
  return prises.flatMap(rangeesVecues).reduce((n, { reserves }) => (reserves?.plafond === 0 ? 0 : Math.min(n, reserves?.supplementairesAuPlus ?? n)), extra);
}

/** L'âge qu'exige une option prise, ses bornes ouvertes (`tableOuverte`) ; `undefined` : celui de l'espèce. */
export const ageDesOptions = (prises: readonly PriseDOption[]): AgeDOption | undefined => tableOuverte(prises.flatMap(({ rangee }) => rangee.age ?? []))[0];

/** L'âge au jet naturel `jet` des dés de `age`. HEPG 20 l.21-26 */
export const ageAuJet = (age: AgeDOption, jet: number): number => (age.de ? totalDuDe(age.de, jet) : age.min);

/** La table de mutation que tirent les rangées vécues de `prise`. HEPG 19 l.27 */
export const tableDeMutation = (prise: Pick<PriseDOption, 'option' | 'rangee'>): string | undefined =>
  rangeesVecues(prise).flatMap((r) => r.aLaCreation ?? []).flatMap((b) => b.ops).flatMap((op) => (op.op === 'rollMutation' ? [op.table.id] : []))[0];

/** Applique `ops` de `option` à `hero` ; un `rollMutation` y attache la mutation tombée `mutation`, rien sans elle. */
function poser(hero: Combatant, option: OptionDeCreation, ops: readonly GameOp[], mutation: string | undefined, idNeuf: FabriqueDId, cat: Catalogue): Applique {
  return ops.flatMap((op) => {
    if (op.op !== 'rollMutation') return applyOps(hero, [op], { rng: RNG_FERME, idNeuf, auteurId: null, catalogue: cat, label: option.label });
    if (!mutation) return [];
    const a: Applique = [];
    attacherLaMutation(hero, { ...garanti(mutationById(mutation, cat), mutation, 'mutation de l’option'), ...(op.horsCompte && { horsCompte: op.horsCompte }) }, RNG_FERME, a, cat);
    return a;
  });
}

/** Les ops d'une rangée que l'assemblage du héros n'a pas jouées (`appliquerLesOpsDeNaissance`). */
const opsApresLAssemblage = (rangee: RangeeDOption): GameOp[] => (rangee.ops ?? []).filter((op) => op.op !== 'charMod' && op.op !== 'grantTalent');

/** Pose au héros assemblé `hero` ce que ses options `prises` lui donnent et lui coûtent : les plafonds de réserve, ce que
 *  vaut l'absence de Points supplémentaires (`sansPoints`), l'octroi de la rangée choisie, puis la première branche tenue de
 *  chaque rangée vécue ; Chance et Détermination restent sous leur maximum. DPG 19 l.99 ; HEPG 19 l.23, l.27 ;
 *  HEPG 20 l.19-26 */
export function appliquerLesOptions(hero: Combatant, prises: readonly PriseDOption[], sansPoints: boolean, idNeuf: FabriqueDId, cat: Catalogue): void {
  if (!prises.length) return;
  const vecues = prises.flatMap((prise) => rangeesVecues(prise).map((rangee) => ({ ...prise, rangee })));
  for (const { rangee: { reserves }, option } of vecues) {
    if (reserves?.plafond !== undefined) for (const r of reserveVarieeSchema.options) varierLaReserve(hero, r, Math.min(0, reserves.plafond - valeurDeLaReserve(hero, r)));
    if (sansPoints && reserves?.sansSupplementaire) poser(hero, option, reserves.sansSupplementaire, undefined, idNeuf, cat);
  }
  for (const { option, rangee, mutation } of prises) poser(hero, option, opsApresLAssemblage(rangee), mutation, idNeuf, cat);
  for (const { option, rangee, mutation } of vecues) {
    const branche = rangee.aLaCreation?.find((b) => !b.when || evalCondition(b.when, conditionLockCtx(hero, cat), cat));
    if (branche) poser(hero, option, branche.ops, mutation, idNeuf, cat);
  }
  for (const [champ, max] of Object.entries(maximaDesReserves(hero, cat)) as ['fortune' | 'resolve', number][]) hero[champ] = Math.min(hero[champ] ?? 0, max);
}

/** `hero` porte-t-il déjà ce que `option` octroie ? */
const porteLOption = (hero: Combatant, option: OptionDeCreation): boolean => option.rangees.some((r) => (r.ops ?? []).some((op) =>
  (op.op === 'grantTrait' && !!hero.traits?.some((t) => t.id === op.trait.id)) || (op.op === 'grantTalent' && !!hero.talents?.some((t) => t.talentId === op.talent.id))));

/** Les rangées que `hero` peut prendre à la place d'un Point de Destin accordé en récompense : celles des options `enJeu`
 *  qu'il remplit et ne porte pas, dont il a l'âge. DPG 19 l.105 */
export function optionsContreUnDestin(hero: Combatant, cat: Catalogue): Pick<PriseDOption, 'option' | 'rangee'>[] {
  return optionsOffertes(hero, cat).filter((o) => o.enJeu && !porteLOption(hero, o)).flatMap((option) =>
    option.rangees.filter((r) => !r.age || (hero.details?.age ?? 0) >= tableOuverte([r.age])[0].min).map((rangee) => ({ option, rangee })));
}
