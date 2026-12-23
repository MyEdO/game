/**
 * Surincantation — SOURCE UNIQUE du « que fait un pas de surplus » selon le type de magie, dérivé de
 * la donnée (`spell.family`). Arcane : `LDB 47 l.13-17` ; Miracle : `LDB 42 l.7-13` ; Bénédiction :
 * `LDB 41 l.21-27` ; `magie-vdm-incantation` : `VDM 02 l.194-215`.
 *
 * Pur (consommé par les réglages `incantation.surincantation…`, jetValider('incantation'), overcastTargetCandidates et la fenêtre d'incantation).
 */

import type { GameOp, PerSL } from './ops';
import { opsRetenues } from './flowCore';
import type { SpellRange, SpellTarget } from './spellRange';
import type { SpellDuration } from './spellDuration';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { findTierEntry } from './tables';

export type OvercastSource = 'arcane' | 'blessing' | 'miracle';
export type OvercastAxis = 'range' | 'zone' | 'duration' | 'targets' | 'damage' | 'option';

/** +6 m / +6 Rounds : l'incrément FIXE des Bénédictions (LDB 41 l.23-25). */
const BLESSING_STEP = 6;

/** Type de surincantation d'un sort, DÉRIVÉ de sa famille (spells.json) : `beni` → Bénédiction (FIXE),
 *  `invocation` → Miracle (×initial, sans ZdE), tout le reste (arcane/mineure/chaos/domaines) → Arcane. */
export function overcastSourceOf(spell: { family?: string }): OvercastSource {
  if (spell.family === 'beni') return 'blessing';
  if (spell.family === 'invocation') return 'miracle';
  return 'arcane';
}

/** Axes surincantables d'une source : la Zone d'Effet est réservée à l'arcane (`LDB 41 l.21-27`,
 *  `LDB 42 l.9-11`) ; l'axe Dégâts au Projectile magique sous `VDM 02 l.198` (`LDB 46 l.101`). L'ordre
 *  est celui d'affichage de la modale. */
function overcastAxes(source: OvercastSource, missile: boolean, cat: Catalogue): OvercastAxis[] {
  const base: OvercastAxis[] = source === 'arcane'
    ? ['range', 'zone', 'duration', 'targets']
    : ['range', 'duration', 'targets'];
  return [...base, ...(missile && overcastModel(source, cat) === 'vdm' ? ['damage' as const] : []), 'option'];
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

/** Ce qu'un Sort sous option garde : les valeurs imprimées que ses options changent et, une fois lancé, l'identité du
 *  lancer ; absents sans option prise. LDB 47 l.15 */
export interface AuxValeursInitiales {
  initiales?: Required<Pick<OvercastSpell, 'range' | 'target' | 'duration'>>;
  /** L'identité du lancer (`OpsCtx.lancement`). */
  lancement?: string;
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
 * les réglages `incantation.surincantation…` et par le plan de l'IA. `LDB 47 l.15`, `l.27`, `l.28` ; `LDB 42 l.9-11` ;
 * `LDB 41 l.21-27` ; `VDM 02 l.198-199` ; `CRB 070 l.77-79`. Sous option, un axe que la valeur initiale ferme reste
 * fermé (LDB 47 l.15), sauf sous le Tableau de `VDM 02 l.203`.
 */
export function overcastAxesFor(spell: OvercastSpell & AuxValeursInitiales, missile: boolean, cat: Catalogue = catalogueDuProcessus()): OvercastAxis[] {
  const source = overcastSourceOf(spell);
  const ouvre = ({ range, target, duration }: Pick<OvercastSpell, 'range' | 'target' | 'duration'>): Record<Exclude<OvercastAxis, 'damage' | 'option'>, boolean> => ({
    range: range?.kind === 'distance' || (range?.kind === 'touch' && source === 'blessing'),
    zone: target?.kind === 'area',
    duration: duration?.kind === 'rounds' || duration?.kind === 'clock',
    targets: range?.kind !== 'self' && target?.kind === 'count',
  });
  const lus = [ouvre(spell), ...(spell.initiales && overcastModel(source, cat) === 'ldb' ? [ouvre(spell.initiales)] : [])];
  return overcastAxes(source, missile, cat).filter((a) =>
    a === 'damage' || (a === 'option' ? clausesDOption(spell, cat).length > 0 : lus.every((permis) => permis[a])));
}

/**
 * Modèle de Surincantation en vigueur pour une source — POINT DE LECTURE UNIQUE du delta
 * `VDM 02 l.194-215` (règle optionnelle `magie-vdm-incantation`). Les Bénédictions (LDB 41) et les
 * Miracles (LDB 42) ne sont pas des Tests d'Incantation : VDM ne les révise pas.
 */
function overcastModel(source: OvercastSource, cat: Catalogue): 'ldb' | 'vdm' {
  return source === 'arcane' && regle('magie-vdm-incantation', cat) === true ? 'vdm' : 'ldb';
}

/** Rangée atteinte par `dr` DR dépensés sur une colonne (`findTierEntry`) ; `undefined` en dessous
 *  du plus petit palier. */
const vdmRow = (dr: number, cat: Catalogue) => findTierEntry(cat['surincantation.json']?.entries ?? [], dr);

/**
 * Le budget en pas que paie `surplus` DR (`castOvercastSurplus`, `magic.ts`, seul site qui lit le NI effectif du jet).
 * LDB 47 l.13-17 ; LDB 41 l.21 ; LDB 42 l.13 ; VDM 02 l.196
 *
 * Le surplus se mesure AVANT toute cible : la Résistance à la Magie réduit le DR du Sort CONTRE une cible
 * (`spellSLFor`), elle n'entre pas dans ce budget. L'asymétrie avec le gate de NI par cible (#1007) est un choix,
 * réf #1023.
 */
export function overcastBudget(source: OvercastSource, surplus: number, cat: Catalogue = catalogueDuProcessus()): number {
  return overcastModel(source, cat) === 'vdm' ? surplus : Math.floor(surplus / 2);
}

/**
 * Coût en DR d'UN pas de Surincantation pour la source donnée — POINT DE LECTURE UNIQUE
 * (modale, tout affichage). `VDM 02 l.196-201` : DR par DR, sans division. LDB : +2 DR par pas.
 */
export function overcastStepCost(source: OvercastSource, cat: Catalogue = catalogueDuProcessus()): number {
  return overcastModel(source, cat) === 'vdm' ? 1 : 2;
}

/** Les DR encore à dépenser sur `surplus` : ce qui reste après les pas alloués aux axes (`overcastStepCost` chacun), l'échelle
 *  du Sort (`option`, déjà en DR) et chaque prise d'une option à prix fixe. LDB 47 l.15-17 ; VDM 02 l.196 */
export function drRestantsDeSurincantation(
  source: OvercastSource, surplus: number, alloues: Partial<Record<OvercastAxis, number>>, options: readonly { dr: number }[] = [], cat: Catalogue = catalogueDuProcessus(),
): number {
  const { option = 0, ...axes } = alloues;
  const pas = Object.values(axes).reduce((n, k) => n + k, 0);
  return surplus - pas * overcastStepCost(source, cat) - option - options.reduce((n, o) => n + o.dr, 0);
}

/** `valeur` d'un axe multipliée par la Surincantation (`mult` : `multiplicateurDeZone`, `overcastDurationParts`). Quand une
 *  option a changé la valeur, chaque pas ajoute l'`initiale` (LDB 47 l.15) ou le Tableau multiplie celle de l'option
 *  (`VDM 02 l.203`). */
export function valeurSurincantee(source: OvercastSource, valeur: number, mult: number, cat: Catalogue = catalogueDuProcessus(), initiale?: number): number {
  return initiale === undefined || overcastModel(source, cat) === 'vdm' ? valeur * mult : valeur + initiale * (mult - 1);
}

/** Cibles SUPPLÉMENTAIRES débloquées par `steps` pas alloués à l'axe Cible. Arcane/Miracle : ×initial
 *  (chaque pas ajoute la valeur de Cible initiale du sort) ; Bénédiction : +1 par pas (FIXE). Sous VDM,
 *  `steps` = DR dépensés sur la colonne « Cible additionnelle » du Tableau de Surincantation. */
export function extraTargetCapacity(source: OvercastSource, steps: number, initialTargets: number, cat: Catalogue = catalogueDuProcessus()): number {
  if (overcastModel(source, cat) === 'vdm') return vdmRow(steps, cat)?.targets ?? 0;
  return source === 'blessing' ? steps : steps * Math.max(1, initialTargets);
}

/** Multiplicateur de la valeur de Zone d'Effet que nomme la Cible du sort (`area.meters` : diamètre, rayon, largeur ou
 *  longueur d'une ligne) après `steps` pas alloués à l'axe Zone (arcane seulement).
 *  LDB 47 l.15 : chaque pas ajoute la ZdE initiale (×(1+n)) ; VDM : colonne « ZdE étendue » du Tableau. */
export function multiplicateurDeZone(source: OvercastSource, steps: number, cat: Catalogue = catalogueDuProcessus()): number {
  if (overcastModel(source, cat) === 'vdm') return vdmRow(steps, cat)?.zone ?? 1;
  return 1 + steps;
}

/** Décomposition de la Durée surincantée pour l'application : `rounds = base × mult + bonusRounds`.
 *  Arcane/Miracle : mult = 1 + pas, bonus = 0 (×initial — le multiplicateur joue aussi sur une durée
 *  d'HORLOGE). Bénédiction : mult = 1, bonus = 6 Rounds × pas (FIXE, donc rounds-only). SOURCE UNIQUE
 *  de la règle de durée — `applyCast` la consomme. */
export function overcastDurationParts(source: OvercastSource, steps: number, cat: Catalogue = catalogueDuProcessus()): { mult: number; bonusRounds: number } {
  if (overcastModel(source, cat) === 'vdm') return { mult: vdmRow(steps, cat)?.duration ?? 1, bonusRounds: 0 };
  return source === 'blessing' ? { mult: 1, bonusRounds: BLESSING_STEP * steps } : { mult: 1 + steps, bonusRounds: 0 };
}

/** Portée EFFECTIVE (mètres) après `steps` pas de Portée. Arcane/Miracle : base × (1 + pas), ou base + `initiale` × pas
 *  quand une option a changé la base (`valeurSurincantee`) ;
 *  Bénédiction : base + 6 m × pas (FIXE — étend même une portée Contact, 0 m, LDB 41 l.27). */
export function effectiveRangeMetres(source: OvercastSource, baseMetres: number, steps: number, cat: Catalogue = catalogueDuProcessus(), initiale?: number): number {
  if (source === 'blessing') return baseMetres + BLESSING_STEP * steps;
  const mult = overcastModel(source, cat) === 'vdm' ? vdmRow(steps, cat)?.range ?? 1 : 1 + steps;
  return valeurSurincantee(source, baseMetres, mult, cat, initiale);
}

/** Dégât SUPPLÉMENTAIRE après `steps` DR alloués à la colonne « Dégât en plus » du Tableau de
 *  Surincantation — restreint aux Projectiles magiques (`VDM 02 l.198`) : seul le point de lecture
 *  du Projectile (`missileDamageSL`) appelle cette fonction. Sous le LDB, cet axe n'existe pas
 *  (le DR s'ajoute directement, `LDB 46 l.101`) : renvoie 0. */
export function missileOvercastDamageBonus(source: OvercastSource, steps: number, cat: Catalogue = catalogueDuProcessus()): number {
  return overcastModel(source, cat) === 'vdm' ? (vdmRow(steps, cat)?.damage ?? 0) : 0;
}

/** Le sort porte-t-il un jet sur Tableau COUPLÉ à la Surincantation de Durée (EDOC 13 l.276) ? Détection
 *  PAR LA DONNÉE (`rollTable.extraRollsPerStep` dans son Flow), jamais par id de sort — pilote l'affichage
 *  du choix « Jets sur le Tableau » (déclinable) dans la modale d'incantation. */
export function spellHasOvercastTableRoll(ops: GameOp[]): boolean {
  return ops.some((o) => o.op === 'rollTable' && !!o.extraRollsPerStep);
}
