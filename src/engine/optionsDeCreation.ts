/**
 * Les options de création (`options-de-creation.json`) : ce qu'une entrée offre à qui la remplit, les rangées qu'une
 * rangée choisie fait vivre, et ce qu'elles posent au héros. DPG 19 l.95-105 ; HEPG 19 l.13-38 ; HEPG 20 l.5-30
 */
import { collectionDuCatalogue, ouvertParSaRegle, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { mutationById, mutationsFeuillesDeLaTable } from '../data/schemas/catalogue/mutations';
import { reserveVarieeSchema } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { conditionLockCtx } from './actorView';
import { blessuresPosees } from './characteristics';
import { totalDuDe } from './dice';
import { ELAN_NUL } from './elan';
import type { FabriqueDId } from './fabriqueDId';
import { evalCondition, type ConditionCtx } from './conditionsDuFlux';
import { groupsFor } from './groups';
import { attacherLaMutation } from './items/usure';
import { emptyArmour } from './items/charge';
import { tablesDeCiblesDe } from './corruption';
import { ciblesTombees } from './faitsDOp';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { tableOuverte } from './tables';
import { ecrireLaReserve, maximaDesReserves, valeurDeLaReserve } from './talentEffects';
import { CHAR_KEYS, type Combatant } from './types';

/** Une option de la création de personnage. */
export type OptionDeCreation = EntreeDuDataset<'optionsDeCreation'>;
/** Une rangée d'une option de création : l'âge qu'elle exige et ce qu'elle donne. */
export type RangeeDOption = OptionDeCreation['rangees'][number];
type AgeDOption = NonNullable<RangeeDOption['age']> & { min: number; max: number };

/** Une option prise : sa rangée choisie, et la mutation tombée de son `rollMutation`. */
export interface PriseDOption { option: OptionDeCreation; rangee: RangeeDOption; mutation?: string }

/** Une option prise, en ids. */
export interface ReferenceDOption { id: string; rangee: string; mutation?: string }

/** Ce que `when` d'une option de création lit avant l'assemblage du héros : son espèce et sa carrière. */
export function sujetDesOptions({ speciesId, careerId }: { speciesId: string; careerId: string }, cat: Catalogue): Combatant {
  const sujet = {
    id: speciesId, label: '', camp: 'groupe', species: speciesId, groups: groupsFor({ speciesId }, cat),
    ...(careerId ? { career: careerId, careerLevel: 1 } : {}),
    characteristics: tableTotale(CHAR_KEYS, () => 0), advantage: ELAN_NUL,
    conditions: [], weapons: [], armour: emptyArmour(), skills: [], talents: [], movement: 0,
  } satisfies Omit<Combatant, 'wounds'>;
  return { ...sujet, wounds: blessuresPosees(sujet, 0, 0, cat) };
}

/** Ce que lit la Condition d'une option : `sujet` seul, et le groupe qu'il fait à lui seul. */
const contexteDeLOption = (sujet: Combatant, cat: Catalogue): ConditionCtx => ({ ...conditionLockCtx(sujet, cat), party: [sujet] });

/** Les options offertes à `sujet` sous `cat` : ouvertes par leur règle, leur `when` tenu. */
export function optionsOffertes(sujet: Combatant, cat: Catalogue): OptionDeCreation[] {
  const ctx = contexteDeLOption(sujet, cat);
  return collectionDuCatalogue('optionsDeCreation', cat).filter((o) => ouvertParSaRegle(o, cat) && evalCondition(o.when, ctx, cat));
}

/** Le résultat de d100 que `sujet` ne doit pas dépasser pour prendre `option` ; `null` : elle se choisit. HEPG 19 l.13 */
export function seuilDAcces(option: OptionDeCreation, sujet: Combatant, cat: Catalogue): number | null {
  if (!option.acces || (option.acces.libreSous && regleActive(option.acces.libreSous.id, cat))) return null;
  const ctx = contexteDeLOption(sujet, cat);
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
  rangeesVecues(prise).flatMap((r) => r.aLaCreation ?? []).flatMap((b) => b.ops).flatMap((op) => (op.op === 'rollMutation' && op.table ? [op.table.id] : []))[0];

/** La prise que `ref` désigne parmi les options offertes à `sujet` ; `undefined` hors offre, à une rangée inconnue, sans la
 *  mutation que ses rangées vécues tirent, ou à une mutation hors de leur table. */
export function priseDeLOption({ id, rangee: rang, mutation }: ReferenceDOption, sujet: Combatant, cat: Catalogue): PriseDOption | undefined {
  const option = optionsOffertes(sujet, cat).find((o) => o.id === id);
  const rangee = option?.rangees.find((r) => r.id === rang);
  if (!option || !rangee) return undefined;
  const table = tableDeMutation({ option, rangee });
  const juste = table ? mutation !== undefined && mutationsFeuillesDeLaTable(table, cat).includes(mutation) : mutation === undefined;
  return juste ? { option, rangee, ...(mutation && { mutation }) } : undefined;
}

/** La référence de la prise `prise`. */
export const referenceDeLaPrise = ({ option, rangee, mutation }: PriseDOption): ReferenceDOption => ({ id: option.id, rangee: rangee.id, ...(mutation && { mutation }) });

/** Applique `ops` de `option` à `hero` ; un `rollMutation` y attache la mutation tombée `mutation`, rien sans elle. */
function poser(hero: Combatant, option: OptionDeCreation, ops: readonly GameOp[], mutation: string | undefined, idNeuf: FabriqueDId, cat: Catalogue): void {
  for (const op of ops) {
    if (op.op !== 'rollMutation') {
      applyOps(hero, [op], { idNeuf, auteurId: null, catalogue: cat, label: option.label, source: { kind: 'optionDeCreation', id: option.id } });
      continue;
    }
    if (!mutation) continue;
    const m = garanti(mutationById(mutation, cat), mutation, 'mutation de l’option');
    const cibles = ciblesTombees(tablesDeCiblesDe(m), (champ) => garanti<number>(undefined, champ, 'cible de la mutation de l’option'), cat);
    attacherLaMutation(hero, { ...m, ...(op.horsCompte && { horsCompte: op.horsCompte }) }, cibles, null, cat);
  }
}

/** Les ops d'une rangée que l'assemblage du héros n'a pas jouées (`appliquerLesOpsDeNaissance`). */
const opsApresLAssemblage = (rangee: RangeeDOption): GameOp[] => (rangee.ops ?? []).filter((op) => op.op !== 'charMod' && op.op !== 'grantTalent');

/** Joue sur `hero` les ops retenues par `garde` : l'octroi de chaque rangée choisie, puis la première branche tenue de
 *  chaque rangée vécue. */
function octroyer(hero: Combatant, prises: readonly PriseDOption[], garde: (op: GameOp) => boolean, idNeuf: FabriqueDId, cat: Catalogue): void {
  for (const { option, rangee, mutation } of prises) poser(hero, option, opsApresLAssemblage(rangee).filter(garde), mutation, idNeuf, cat);
  for (const { option, mutation, rangee } of prises.flatMap((prise) => rangeesVecues(prise).map((r) => ({ ...prise, rangee: r })))) {
    const branche = rangee.aLaCreation?.find((b) => !b.when || evalCondition(b.when, conditionLockCtx(hero, cat), cat));
    if (branche) poser(hero, option, branche.ops.filter(garde), mutation, idNeuf, cat);
  }
}

/** Pose au héros assemblé `hero` ce que ses options `prises` lui donnent et lui coûtent : les plafonds de réserve, ce que
 *  vaut l'absence de Points supplémentaires (`sansPoints`), l'octroi de la rangée choisie, puis la première branche tenue de
 *  chaque rangée vécue ; Chance et Détermination suivent la hausse de leur maximum et restent dessous. DPG 19 l.99 ; HEPG 19 l.23, l.27 ;
 *  HEPG 20 l.19-26 */
export function appliquerLesOptions(hero: Combatant, prises: readonly PriseDOption[], sansPoints: boolean, idNeuf: FabriqueDId, cat: Catalogue): void {
  if (!prises.length) return;
  for (const { rangee: { reserves }, option } of prises.flatMap((prise) => rangeesVecues(prise).map((rangee) => ({ ...prise, rangee })))) {
    if (reserves?.plafond !== undefined) for (const r of reserveVarieeSchema.options) ecrireLaReserve(hero, r, Math.min(0, reserves.plafond - valeurDeLaReserve(hero, r)), cat);
    if (sansPoints && reserves?.sansSupplementaire) poser(hero, option, reserves.sansSupplementaire, undefined, idNeuf, cat);
  }
  const avant = maximaDesReserves(hero, cat);
  octroyer(hero, prises, () => true, idNeuf, cat);
  for (const [champ, max] of Object.entries(maximaDesReserves(hero, cat)) as ['fortune' | 'resolve', number][]) hero[champ] = Math.min((hero[champ] ?? 0) + Math.max(0, max - (avant[champ] ?? 0)), max);
}

/** Pose au héros `hero`, assemblé d'une fiche qui écrit déjà ses réserves, ses Talents et ses Caractéristiques, le reste de
 *  ce que ses options `prises` lui donnent. */
export function reposerLesOptions(hero: Combatant, prises: readonly PriseDOption[], idNeuf: FabriqueDId, cat: Catalogue): void {
  octroyer(hero, prises, (op) => op.op !== 'gainResource', idNeuf, cat);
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
