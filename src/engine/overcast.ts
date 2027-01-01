/**
 * Surincantation — SOURCE UNIQUE du « que fait un pas de surplus » selon le type de magie, dérivé de
 * la donnée (`spell.famille`). Arcane : `LDB 47 l.13-17` ; Miracle : `LDB 42 l.7-13` ; Bénédiction :
 * `LDB 41 l.21-27`. La règle « Surincantation » de `regles.json` nomme la table en vigueur (`VDM 10 l.194-215` ;
 * `CRB 070 l.73-91`) et son plafond (`CRB 070 l.75`).
 *
 * Pur (consommé par les réglages `surincantation…` de `jetRegler`, la validation de l'incantation, overcastTargetCandidates et la fenêtre d'incantation).
 */

import type { SpellData } from '../data';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PerSL } from './ops/formules';
import { opsRetenues, type TriggeredEffect } from './flowCore';
import { murDuSort, type SpellRange, type SpellTarget } from './spellRange';
import type { SpellDuration } from './spellDuration';
import type * as surincantation from '../data/schemas/defs/magie/surincantation';
import type { Combatant } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { rangeesDe, type RangeeDe } from '../data/schemas/rangees';
import { garanti } from '../lib/garanti';
import { politiqueDIncantation } from './politiqueDIncantation';
import { valeurSansTirage } from './formule';
import { findTierEntry } from './tables';

/** Famille de lancement dont la table de surincantation se lit. */
export type OvercastSource = 'arcane' | 'blessing' | 'miracle';
/** Axe sur lequel un pas de surincantation se dépense. */
export type OvercastAxis = 'range' | 'zone' | 'duration' | 'targets' | 'damage' | 'option';
/** Un axe où le lieu peut verser ses DR : tous sauf l'échelle propre au Sort. VDM 85 l.103 */
export type AxeDeLaTempete = Exclude<OvercastAxis, 'option'>;

/** Les pas alloués à chaque axe. */
export type AllocationDeSurincantation = Record<OvercastAxis, number>;
/** L'allocation qui ne dépense aucun pas. */
export const SANS_SURINCANTATION: AllocationDeSurincantation = { range: 0, zone: 0, duration: 0, targets: 0, damage: 0, option: 0 };

/** Type de surincantation d'un sort, DÉRIVÉ de sa famille (spells.json) : `beni` → Bénédiction (FIXE),
 *  `invocation` → Miracle (×initial, sans ZdE), tout le reste (arcane/mineure/chaos/domaines) → Arcane. */
export function overcastSourceOf(spell: { famille?: string }): OvercastSource {
  if (spell.famille === 'beni') return 'blessing';
  if (spell.famille === 'invocation') return 'miracle';
  return 'arcane';
}

/** Axes surincantables d'une source : la Zone d'Effet est réservée à l'arcane (`LDB 41 l.21-27`, `LDB 42 l.9-11`) ; l'axe
 *  Dégâts au Projectile magique sous une table (`VDM 10 l.198` ; `CRB 070 l.77`). L'ordre est celui d'affichage de la
 *  modale. */
function overcastAxes(source: OvercastSource, missile: boolean, cat: Catalogue): OvercastAxis[] {
  return [
    'range',
    ...(source === 'arcane' ? ['zone' as const] : []),
    'duration', 'targets',
    ...(missile && tableDeSurincantation(source, cat) ? ['damage' as const] : []),
    'option',
  ];
}

/** Ce que le prédicat des axes lit d'un sort. */
export interface OvercastSpell {
  famille?: string;
  range?: SpellRange | null;
  target?: SpellTarget | null;
  duration?: SpellDuration | null;
  effects?: SpellData['effects'];
  surincantation?: SpellData['surincantation'];
  damageParDR?: PerSL;
}

/** Ce qu'un Sort sous option garde : les valeurs imprimées que ses options changent et, une fois lancé, l'identité du
 *  lancer ; absents sans option prise, et les effets d'attribut de ses options (`effetsDesAttributs`). LDB 47 l.15 ; TOS 28 l.5 */
export interface AuxValeursInitiales {
  initiales?: Required<Pick<OvercastSpell, 'range' | 'target' | 'duration'>>;
  attributs?: readonly TriggeredEffect[];
  /** L'identité du lancer (`OpsCtx.lancement`). */
  lancement?: string;
}

/** Les échelles et les paliers que l'option du Sort paie (`de: 'option'`), ceux des tables qu'il tire compris. */
export function clausesDOption(spell: Pick<OvercastSpell, 'effects' | 'damageParDR'>, cat: Catalogue): Record<string, unknown>[] {
  const tables = [...opsRetenues(spell.effects, (n) => n.op === 'rollTable' && n.table !== undefined)]
    .map((o) => entreeDe('effectTables', (o.table as { id: string }).id, cat)?.entries);
  const lues = [spell.damageParDR, spell.effects, tables];
  return [
    ...opsRetenues(lues, (n) => n.de === 'option'),
    ...[...opsRetenues(lues, (n) => (n.of as { dr?: unknown } | undefined)?.dr === 'option')].map((n) => ({ every: n.parTranche ?? 1 })),
  ];
}

/** Les DR qui achètent un cran de l'option du Sort dans `surplus` DR, croissants : les multiples de l'intervalle de son
 *  échelle, les valeurs de ses paliers. LDB 47 l.17 ; LDB 42 l.13 ; CRB 070 l.75-77 */
export function cransDOption(spell: OvercastSpell, surplus: number, cat: Catalogue = catalogueDuProcessus()): number[] {
  const crans = clausesDOption(spell, cat).flatMap((c) => typeof c.every === 'number'
    ? Array.from({ length: Math.floor(surplus / c.every) }, (_, i) => (i + 1) * (c.every as number))
    : [c.value as number]);
  return [...new Set(crans)].filter((dr) => dr <= surplus).sort((a, b) => a - b);
}

/**
 * Axes de Surincantation PERMIS pour CE sort — prédicat UNIQUE, lu par la modale, par
 * les réglages `incantation.surincantation…` et par le plan de l'IA. `LDB 47 l.15`, `l.27`, `l.28` ; `LDB 42 l.9-11` ;
 * `LDB 41 l.21-27` ; `VDM 10 l.198-199` ; `CRB 070 l.77-79`, `l.555` ; `CRB 071 l.63` ; `CRB 072 l.154`. Un Sort lu au grimoire : `castOvercastAxes`. Sous option, un axe que la valeur initiale ferme reste
 * fermé (LDB 47 l.15), sauf sous une table (`VDM 10 l.203`). Aucun pour une rune frappée (`DPG 34 l.443`).
 */
export function overcastAxesFor(spell: OvercastSpell & AuxValeursInitiales, missile: boolean, cat: Catalogue = catalogueDuProcessus()): OvercastAxis[] {
  if (spell.famille === 'mineure' && politiqueDIncantation('magieMineureSimple', cat)) return [];
  if (spell.famille === 'runique') return [];
  const source = overcastSourceOf(spell);
  // Un mur dont le sort dit le prix de la longueur l'allonge par son option. LDB 48 l.284
  const mur = murDuSort(spell);
  const murAllonge = !!mur && !mur.longueurParDR && !spell.surincantation?.some((g) => g.options?.some((o) => o.ajoute?.longueurM !== undefined));
  const ouvre = ({ range, target, duration }: Pick<OvercastSpell, 'range' | 'target' | 'duration'>): Record<Exclude<OvercastAxis, 'damage' | 'option'>, boolean> => ({
    range: (range?.kind === 'distance' && !range.maximum) || (range?.kind === 'touch' && source === 'blessing'),
    zone: (target?.kind === 'area' && !target.maximum) || murAllonge,
    duration: duration?.kind === 'rounds' || duration?.kind === 'clock',
    targets: range?.kind !== 'self' && (target?.kind === 'count' ? !target.maximum : target?.kind === 'decor' && !!target.entreLesCibles), // Lustria 53 l.162
  });
  const lus = [ouvre(spell), ...(spell.initiales && !tableDeSurincantation(source, cat) ? [ouvre(spell.initiales)] : [])];
  return overcastAxes(source, missile, cat).filter((a) =>
    a === 'damage' || (a === 'option' ? clausesDOption(spell, cat).length > 0 : lus.every((permis) => permis[a])));
}

/** Ce que coûte un pas sans table, et ce qu'il ajoute à une Bénédiction. LDB 47 l.15 ; LDB 41 l.21-25 */
const beneficeDeSurincantation = (cat: Catalogue) => garanti(regleDeSurincantation(cat).beneficeDeSurincantation, 'surincantation', 'bénéfice de Surincantation');

type RangeeDeSurincantation = RangeeDe<typeof surincantation>;

/** La règle « Surincantation » en vigueur. LDB 47 l.13-17 ; VDM 10 l.194-215 ; CRB 070 l.73-91 */
const regleDeSurincantation = (cat: Catalogue) => garanti(entreeDe('regles', 'surincantation', cat), 'surincantation', 'règle de Surincantation');

/** Les rangées de la table de Surincantation en vigueur pour une source, `undefined` quand chaque pas ajoute la valeur
 *  initiale. Les Bénédictions (LDB 41) et les Miracles (LDB 42) ont leur propre règle, jamais une table. */
function tableDeSurincantation(source: OvercastSource, cat: Catalogue): readonly RangeeDeSurincantation[] | undefined {
  const table = source === 'arcane' ? regleDeSurincantation(cat).table : undefined;
  return table && rangeesDe<typeof surincantation>(garanti(cat['surincantation.json'], table.id, 'tables de Surincantation'), table.id);
}

/** Ce que `dr` DR dépensés sur la colonne `colonne` donnent à la table en vigueur : la rangée atteinte (`findTierEntry`),
 *  ou `sansRangee` sous le plus petit palier ; `undefined` sans table. */
function colonneDeLaTable(source: OvercastSource, colonne: 'targets' | 'damage' | 'range' | 'zone' | 'duration', dr: number, sansRangee: number, cat: Catalogue): number | undefined {
  const table = tableDeSurincantation(source, cat);
  return table && (findTierEntry(table, dr)?.[colonne] ?? sansRangee);
}

/** Le surplus de Surincantation de `caster`, en DR : ceux de `sl` au-dessus du NI `ni`, sous le plafond de la règle pour
 *  l'arcane. LDB 47 l.13-17 ; VDM 10 l.196 ; CRB 070 l.75 */
export function surplusDeSurincantation(source: OvercastSource, sl: number, ni: number, caster: Combatant, cat: Catalogue): number {
  const surplus = Math.max(0, sl - ni);
  const plafond = source === 'arcane' ? regleDeSurincantation(cat).plafond : undefined;
  return plafond === undefined ? surplus : Math.min(surplus, valeurSansTirage(plafond, caster, cat));
}

/**
 * Coût en DR d'UN pas de Surincantation pour la source donnée — POINT DE LECTURE UNIQUE
 * (modale, tout affichage). `VDM 10 l.196-201` ; `CRB 070 l.75` : DR par DR. Sans table : `LDB 47 l.15`, `LDB 41 l.21`.
 */
export function overcastStepCost(source: OvercastSource, cat: Catalogue = catalogueDuProcessus()): number {
  return tableDeSurincantation(source, cat) ? 1 : beneficeDeSurincantation(cat).dr;
}

/** Les DR encore à dépenser sur `surplus` : ce qui reste après les pas alloués aux axes (`coutDuPas` chacun), l'échelle
 *  du Sort (`option`, déjà en DR) et chaque prise d'une option à prix fixe. LDB 47 l.15-17 ; VDM 10 l.196 */
export function drRestantsDeSurincantation(
  coutDuPas: number, surplus: number, alloues: Partial<Record<OvercastAxis, number>>, options: readonly { dr: number }[] = [],
): number {
  const { option = 0, ...axes } = alloues;
  const pas = Object.values(axes).reduce((n, k) => n + k, 0);
  return surplus - pas * coutDuPas - option - options.reduce((n, o) => n + o.dr, 0);
}

/** `valeur` d'un axe multipliée par la Surincantation (`mult` : `multiplicateurDeZone`, `overcastDurationParts`). Quand une
 *  option a changé la valeur, chaque pas ajoute l'`initiale` (LDB 47 l.15) ou une table multiplie celle de l'option
 *  (`VDM 10 l.203`). */
export function valeurSurincantee(source: OvercastSource, valeur: number, mult: number, cat: Catalogue = catalogueDuProcessus(), initiale?: number): number {
  return initiale === undefined || tableDeSurincantation(source, cat) ? valeur * mult : valeur + initiale * (mult - 1);
}

/** Cibles SUPPLÉMENTAIRES débloquées par `steps` pas alloués à l'axe Cible. Arcane/Miracle : ×initial
 *  (chaque pas ajoute la valeur de Cible initiale du sort) ; Bénédiction : +1 par pas (FIXE). Sous une table,
 *  `steps` = DR dépensés sur sa colonne « Cible additionnelle ». */
export function extraTargetCapacity(source: OvercastSource, steps: number, initialTargets: number, cat: Catalogue = catalogueDuProcessus()): number {
  return colonneDeLaTable(source, 'targets', steps, 0, cat)
    ?? (source === 'blessing' ? steps : steps * Math.max(1, initialTargets));
}

/** Multiplicateur de la valeur de Zone d'Effet que nomme la Cible du sort (`area.metres` : diamètre, rayon, largeur ou
 *  longueur d'une ligne) après `steps` pas alloués à l'axe Zone (arcane seulement).
 *  LDB 47 l.15 : chaque pas ajoute la ZdE initiale (×(1+n)) ; sous une table, sa colonne « ZdE étendue ». */
export function multiplicateurDeZone(source: OvercastSource, steps: number, cat: Catalogue = catalogueDuProcessus()): number {
  return colonneDeLaTable(source, 'zone', steps, 1, cat) ?? 1 + steps;
}

/** Décomposition de la Durée surincantée pour l'application : `rounds = base × mult + bonusRounds`.
 *  Arcane/Miracle : mult = 1 + pas, bonus = 0 (×initial — le multiplicateur joue aussi sur une durée
 *  d'HORLOGE). Bénédiction : mult = 1, bonus = 6 Rounds × pas (FIXE, donc rounds-only). SOURCE UNIQUE
 *  de la règle de durée — `applyCast` la consomme. */
export function overcastDurationParts(source: OvercastSource, steps: number, cat: Catalogue = catalogueDuProcessus()): { mult: number; bonusRounds: number } {
  const mult = colonneDeLaTable(source, 'duration', steps, 1, cat);
  if (mult !== undefined) return { mult, bonusRounds: 0 };
  return source === 'blessing' ? { mult: 1, bonusRounds: beneficeDeSurincantation(cat).roundsDUneBenediction * steps } : { mult: 1 + steps, bonusRounds: 0 };
}

/** Les jets supplémentaires sur le Tableau du sort que donnent `steps` pas alloués à la Durée : un pour chaque +2 DR.
 *  EDOC 103 l.15 */
export const jetsSurLeTableauPermis = (source: OvercastSource, steps: number, cat: Catalogue = catalogueDuProcessus()): number =>
  Math.floor(steps * overcastStepCost(source, cat) / 2);

/** Portée EFFECTIVE (mètres) après `steps` pas de Portée. Arcane/Miracle : base × (1 + pas), ou base + `initiale` × pas
 *  quand une option a changé la base (`valeurSurincantee`) ;
 *  Bénédiction : base + 6 m × pas (FIXE — étend même une portée Contact, 0 m, LDB 41 l.27). */
export function effectiveRangeMetres(source: OvercastSource, baseMetres: number, steps: number, cat: Catalogue = catalogueDuProcessus(), initiale?: number): number {
  if (source === 'blessing') return baseMetres + beneficeDeSurincantation(cat).metresDUneBenediction * steps;
  const mult = colonneDeLaTable(source, 'range', steps, 1, cat) ?? 1 + steps;
  return valeurSurincantee(source, baseMetres, mult, cat, initiale);
}

/** Dégât SUPPLÉMENTAIRE d'un Projectile magique après `steps` DR alloués à la colonne « Dégât en plus » de la table en
 *  vigueur ; `null` sans table : le DR s'ajoute directement (`LDB 46 l.104`). `VDM 10 l.198` ; `CRB 070 l.77-91` */
export function missileOvercastDamageBonus(source: OvercastSource, steps: number, cat: Catalogue = catalogueDuProcessus()): number | null {
  return colonneDeLaTable(source, 'damage', steps, 0, cat) ?? null;
}

/** Le sort porte-t-il un jet sur Tableau COUPLÉ à la Surincantation de Durée (EDOC 103 l.15) ? Détection
 *  PAR LA DONNÉE (`rollTable.extraRollsPerStep` dans son Flow), jamais par id de sort — pilote l'affichage
 *  du choix « Jets sur le Tableau » (déclinable) dans la modale d'incantation. */
export function spellHasOvercastTableRoll(ops: GameOp[]): boolean {
  return ops.some((o) => o.op === 'rollTable' && !!o.extraRollsPerStep);
}
