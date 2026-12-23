/**
 * Surincantation — SOURCE UNIQUE du « que fait un pas de surplus » selon le type de magie, dérivé de
 * la donnée (`spell.family`). Arcane : `LDB 47 l.13-17` ; Miracle : `LDB 42 l.7-13` ; Bénédiction :
 * `LDB 41 l.21-27`. La règle « Surincantation » de `regles.json` nomme la table en vigueur (`VDM 02 l.194-215` ;
 * `CRB 070 l.73-91`) et son plafond (`CRB 070 l.75`).
 *
 * Pur (consommé par les réglages `incantation.surincantation…`, jetValider('incantation'), overcastTargetCandidates et CastModal).
 */

import type { GameOp, PerSL } from './ops';
import { opsRetenues } from './flowCore';
import type { SpellRange, SpellTarget } from './spellRange';
import type { SpellDuration } from './spellDuration';
import type * as surincantation from '../data/schemas/defs/surincantation';
import type { Combatant } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { rangeesDe, type RangeeDe } from '../data/schemas/rangees';
import { garanti } from '../lib/garanti';
import { politiqueDIncantation } from './politiqueDIncantation';
import { valeurSansTirage } from './formule';
import { findTierEntry } from './tables';

export type OvercastSource = 'arcane' | 'blessing' | 'miracle';
export type OvercastAxis = 'range' | 'zone' | 'duration' | 'targets' | 'damage' | 'option';

/** Les pas alloués à chaque axe. */
export type AllocationDeSurincantation = Record<OvercastAxis, number>;
export const SANS_SURINCANTATION: AllocationDeSurincantation = { range: 0, zone: 0, duration: 0, targets: 0, damage: 0, option: 0 };

/** +6 m / +6 Rounds : l'incrément FIXE des Bénédictions (LDB 41 l.23-25). */
const BLESSING_STEP = 6;

/** Type de surincantation d'un sort, DÉRIVÉ de sa famille (spells.json) : `beni` → Bénédiction (FIXE),
 *  `invocation` → Miracle (×initial, sans ZdE), tout le reste (arcane/mineure/chaos/domaines) → Arcane. */
export function overcastSourceOf(spell: { family?: string }): OvercastSource {
  if (spell.family === 'beni') return 'blessing';
  if (spell.family === 'invocation') return 'miracle';
  return 'arcane';
}

/** Axes surincantables d'une source : la Zone d'Effet est réservée à l'arcane (`LDB 41 l.21-27`, `LDB 42 l.9-11`) ; l'axe
 *  Dégâts au Projectile magique sous une table (`VDM 02 l.198` ; `CRB 070 l.77`). L'ordre est celui d'affichage de la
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
  family?: string;
  range?: SpellRange | null;
  target?: SpellTarget | null;
  duration?: SpellDuration | null;
  effects?: unknown;
  damagePerSL?: PerSL;
}

/** Les échelles et les paliers que l'option du Sort paie (`de: 'option'`), ceux des tables qu'il tire compris. */
export function clausesDOption(spell: Pick<OvercastSpell, 'effects' | 'damagePerSL'>, cat: Catalogue): Record<string, unknown>[] {
  const tables = [...opsRetenues(spell.effects, (n) => n.op === 'rollTable' && n.table !== undefined)]
    .map((o) => entreeDe('effectTables', (o.table as { id: string }).id, cat)?.entries);
  return [...opsRetenues([spell.damagePerSL, spell.effects, tables], (n) => n.de === 'option')];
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
 * réglage `cast.surincantation*` et par le plan de l'IA. `LDB 47 l.15`, `l.27`, `l.28` ; `LDB 42 l.9-11` ;
 * `LDB 41 l.21-27` ; `VDM 02 l.198-199` ; `CRB 070 l.77-79` ; `CRB 071 l.63`. Un Sort lu au grimoire : `castOvercastAxes`.
 */
export function overcastAxesFor(spell: OvercastSpell, missile: boolean, cat: Catalogue = catalogueDuProcessus()): OvercastAxis[] {
  if (spell.family === 'mineure' && politiqueDIncantation('magieMineureSimple', cat)) return [];
  const source = overcastSourceOf(spell);
  const vous = spell.range?.kind === 'self' || spell.target?.kind === 'self';
  const permis: Record<OvercastAxis, boolean> = {
    range: spell.range?.kind === 'distance' || (spell.range?.kind === 'touch' && source === 'blessing'),
    zone: spell.target?.kind === 'area',
    duration: spell.duration?.kind === 'rounds' || spell.duration?.kind === 'clock',
    targets: !vous && spell.target?.kind === 'count' && !spell.target.maximum,
    damage: true,
    option: clausesDOption(spell, cat).length > 0,
  };
  return overcastAxes(source, missile, cat).filter((a) => permis[a]);
}

type RangeeDeSurincantation = RangeeDe<typeof surincantation>;

/** La règle « Surincantation » en vigueur. LDB 47 l.13-17 ; VDM 02 l.194-215 ; CRB 070 l.73-91 */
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
 *  l'arcane. LDB 47 l.13-17 ; VDM 02 l.196 ; CRB 070 l.75 */
export function surplusDeSurincantation(source: OvercastSource, sl: number, ni: number, caster: Combatant, cat: Catalogue): number {
  const surplus = Math.max(0, sl - ni);
  const plafond = source === 'arcane' ? regleDeSurincantation(cat).plafond : undefined;
  return plafond === undefined ? surplus : Math.min(surplus, valeurSansTirage(plafond, caster, cat));
}

/**
 * Le budget en pas que paie `surplus` DR (`castOvercastSurplus`, `magic.ts`, seul site qui lit le NI effectif du jet).
 * LDB 47 l.13-17 ; LDB 41 l.21 ; LDB 42 l.13 ; VDM 02 l.196 ; CRB 070 l.75
 *
 * Le surplus se mesure AVANT toute cible : la Résistance à la Magie réduit le DR du Sort CONTRE une cible
 * (`spellSLFor`), elle n'entre pas dans ce budget. L'asymétrie avec le gate de NI par cible (#1007) est un choix,
 * réf #1023.
 */
export function overcastBudget(source: OvercastSource, surplus: number, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.floor(surplus / overcastStepCost(source, cat));
}

/**
 * Coût en DR d'UN pas de Surincantation pour la source donnée — POINT DE LECTURE UNIQUE
 * (modale, tout affichage). `VDM 02 l.196-201` ; `CRB 070 l.75` : DR par DR. LDB : +2 DR par pas.
 */
export function overcastStepCost(source: OvercastSource, cat: Catalogue = catalogueDuProcessus()): number {
  return tableDeSurincantation(source, cat) ? 1 : 2;
}

/** Cibles SUPPLÉMENTAIRES débloquées par `steps` pas alloués à l'axe Cible. Arcane/Miracle : ×initial
 *  (chaque pas ajoute la valeur de Cible initiale du sort) ; Bénédiction : +1 par pas (FIXE). Sous une table,
 *  `steps` = DR dépensés sur sa colonne « Cible additionnelle ». */
export function extraTargetCapacity(source: OvercastSource, steps: number, initialTargets: number, cat: Catalogue = catalogueDuProcessus()): number {
  return colonneDeLaTable(source, 'targets', steps, 0, cat)
    ?? (source === 'blessing' ? steps : steps * Math.max(1, initialTargets));
}

/** Multiplicateur de la valeur de Zone d'Effet que nomme la Cible du sort (`area.meters` : diamètre, rayon, largeur ou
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
  return source === 'blessing' ? { mult: 1, bonusRounds: BLESSING_STEP * steps } : { mult: 1 + steps, bonusRounds: 0 };
}

/** Portée EFFECTIVE (mètres) après `steps` pas de Portée. Arcane/Miracle : base × (1 + pas) ;
 *  Bénédiction : base + 6 m × pas (FIXE — étend même une portée Contact, 0 m, LDB 41 l.27). */
export function effectiveRangeMetres(source: OvercastSource, baseMetres: number, steps: number, cat: Catalogue = catalogueDuProcessus()): number {
  const mult = colonneDeLaTable(source, 'range', steps, 1, cat);
  if (mult !== undefined) return baseMetres * mult;
  return source === 'blessing' ? baseMetres + BLESSING_STEP * steps : baseMetres * (1 + steps);
}

/** Dégât SUPPLÉMENTAIRE d'un Projectile magique après `steps` DR alloués à la colonne « Dégât en plus » de la table en
 *  vigueur ; `null` sans table : le DR s'ajoute directement (`LDB 46 l.101`). `VDM 02 l.198` ; `CRB 070 l.77-91` */
export function missileOvercastDamageBonus(source: OvercastSource, steps: number, cat: Catalogue = catalogueDuProcessus()): number | null {
  return colonneDeLaTable(source, 'damage', steps, 0, cat) ?? null;
}

/** Le sort porte-t-il un jet sur Tableau COUPLÉ à la Surincantation de Durée (EDOC 13 l.276) ? Détection
 *  PAR LA DONNÉE (`rollTable.extraRollsPerStep` dans son Flow), jamais par id de sort — pilote l'affichage
 *  du choix « Jets sur le Tableau » (déclinable) dans la modale d'incantation. */
export function spellHasOvercastTableRoll(ops: GameOp[]): boolean {
  return ops.some((o) => o.op === 'rollTable' && !!o.extraRollsPerStep);
}
