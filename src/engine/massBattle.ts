/**
 * Le combat de masse (ADE II 26 l.11-13, ADE II 27 l.3-42, ADE II 28 l.3-54, ADE II 29 l.3-212) : les armées et leur Puissance, la tenue d'une position, l'aléa, l'issue.
 * PUR et piloté par la donnée : les tables de bataille vivent dans `mass-battle.json`, les préparations et les Scènes sont
 * des `ActivityDef` (contextes 'bataille' et 'bataille-round') d'`activities.json`.
 */
import { feuillesDeLaResolution } from './resolutionDActivite';
import type { Equipe } from './relations';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { difficultyFromModifier } from './tests';
import type { Difficulty } from './types';
import { deDeLaTableTiree, findTableEntry, findTierEntry, type DeDeTable } from './tables';
import { evalCondition, type ActorView } from './conditionsDuFlux';
import { auQuantificateur } from './quantificateurDuGroupe';

/** ADE II 29 l.202-213 */
export type HazardRow = EntreeDuDataset<'massBattleHazards'>;

/** Le plancher de la Puissance d'une armée. */
export const MIGHT_MIN = 0;
/** Le plafond de la Puissance d'une armée. */
export const MIGHT_MAX = 100;

/** ADE II 27 l.10 */
export function clampMight(m: number): number {
  return Math.max(MIGHT_MIN, Math.min(MIGHT_MAX, Math.round(m)));
}

/** Deux Puissances ramenées dans leurs bornes ; `decided` se juge sur l'écart brut. ADE II 27 l.20 */
export function normalizeMights(rawAlly: number, rawEnemy: number): Record<Equipe, number> & { decided: boolean } {
  const decided = Math.abs(rawAlly - rawEnemy) > 100;
  let a = rawAlly;
  let b = rawEnemy;
  while (a > MIGHT_MAX || b > MIGHT_MAX) { a -= 10; b -= 10; }
  return { allie: clampMight(a), ennemi: clampMight(b), decided };
}

/** La Puissance de départ de deux camps, lue sur leurs membres debout : l'effectif donne la rangée de force relative, au
 *  palier du rapport en pourcentage, que le camp faible lit en miroir ; chaque aspect (`mightModifiers`) se juge membre par
 *  membre, vue en cible et en lanceur (`conditionLockCtx`), sous son quantificateur `who` ou sa `part`, et compte une fois
 *  par camp ; `apports`, celui des machines de guerre. ADE II 27 l.10-20, ADE II 29 l.195 */
export function puissancesDeDepart(
  allies: readonly ActorView[],
  ennemis: readonly ActorView[],
  cat: Catalogue = catalogueDuProcessus(),
  apports: Readonly<Record<Equipe, number>> = { allie: 0, ennemi: 0 },
): Record<Equipe, number> & { decided: boolean } {
  const base = garanti(cat['mass-battle.json'], 'mass-battle.json', 'document mass-battle.json').puissanceDeBase;
  const lignes = collectionDuCatalogue('massBattlePowerEstimate', cat);
  const egale = garanti(lignes.find((l) => l.allie === l.ennemi), 'allie = ennemi', 'rangée de force égale');
  const paliers = lignes.flatMap((l) => (l.seuil === undefined ? [] : [{ ...l, seuil: l.seuil }]));
  const [fort, faible] = allies.length >= ennemis.length ? [allies, ennemis] : [ennemis, allies];
  const rapport = Math.floor((100 * fort.length) / faible.length);
  const ligne = garanti(findTierEntry(paliers, rapport), rapport, 'palier de force relative');
  const aspects = (membres: readonly ActorView[]): number => collectionDuCatalogue('massBattleMightModifiers', cat)
    .filter((m) => {
      const lues = new Map<ActorView, boolean>();
      const remplit = (v: ActorView): boolean => {
        const lue = lues.get(v) ?? evalCondition(m.when, { flags: {}, gameTime: 0, target: v, caster: v }, cat);
        lues.set(v, lue);
        return lue;
      };
      return m.part === undefined ? auQuantificateur(m.who, membres, remplit) : 100 * membres.filter(remplit).length >= m.part * membres.length;
    })
    .reduce((n, m) => n + m.mod, 0);
  const [apportFort, apportFaible] = fort === allies ? [apports.allie, apports.ennemi] : [apports.ennemi, apports.allie];
  const puissanceFort = base + ligne.allie - egale.allie + aspects(fort) + apportFort;
  const puissanceFaible = base + ligne.ennemi - egale.ennemi + aspects(faible) + apportFaible;
  return fort === allies ? normalizeMights(puissanceFort, puissanceFaible) : normalizeMights(puissanceFaible, puissanceFort);
}

/** ADE II 29 l.11 */
export function mightReduction(sl: number): number {
  return Math.max(5, 10 + sl);
}

/** `n` arrondi au pas `step` (`difficultyFrom.roundTo`), inchangé sans pas. */
export function roundToStep(n: number, step: number): number {
  return step > 0 ? Math.round(n / step) * step : n;
}

/** La Difficulté que donne l'écart `gap` entre les armées, l'écart arrondi pour modificateur. ADE II 28 l.15 */
export function gapDifficulty(gap: number, roundTo = 1): Difficulty {
  return difficultyFromModifier(roundToStep(gap, roundTo));
}

/** Ce que déclare une Scène qui se tient (`ActivityDef.hold`). ADE II 29 l.52-54 */
export interface BattleHold { breakpoint: number; maxRounds: number; enemyBonusPerHold: number }

/** L'état d'une Scène qui se tient, gardé d'un Round de bataille à l'autre (`MassBattleState.sceneState`). ADE II 29 l.52-54 */
export interface HoldState {
  /** Le Point de rupture. */
  breakpoint: number;
  /** Les Rounds tenus. */
  held: number;
  /** La position a cédé. */
  broken: boolean;
}

/** L'état d'une tenue qui commence. */
export function initHoldState(): HoldState {
  return { breakpoint: 0, held: 0, broken: false };
}

/** L'issue d'un Round de tenue. ADE II 29 l.52-54 */
export interface HoldResolution {
  next: HoldState;
  /** La position a tenu ce Round. */
  held: boolean;
  /** Le DR net de l'ennemi ce Round. */
  enemySL: number;
  /** Le bonus de l'ennemi au Round suivant (`holdEnemyBonus`). */
  nextEnemyBonus: number;
}

/** Le bonus de l'ennemi à son Test opposé après `heldSoFar` Rounds tenus. ADE II 29 l.54 */
export function holdEnemyBonus(hold: BattleHold, heldSoFar: number): number {
  return Math.max(0, heldSoFar) * hold.enemyBonusPerHold;
}

/** Résout un Round de tenue sur le DR net `enemySL` de l'ennemi ; la Puissance qu'il y perd est l'issue de la Scène. ADE II 29 l.52-54 */
export function resolveHoldRound(prev: HoldState, hold: BattleHold, enemySL: number): HoldResolution {
  const breakpoint = Math.max(0, prev.breakpoint + enemySL);
  const roundsElapsed = prev.held + 1;
  const broken = breakpoint >= hold.breakpoint || roundsElapsed >= hold.maxRounds;
  const held = breakpoint < hold.breakpoint;
  const nextHeld = held ? prev.held + 1 : prev.held;
  return {
    next: { breakpoint, held: nextHeld, broken },
    held,
    enemySL,
    nextEnemyBonus: holdEnemyBonus(hold, nextHeld),
  };
}

/** ADE II 29 l.13 */
export function rallyHealAmount(sl: number, enduranceBonus: number): number {
  return Math.max(0, sl) + Math.max(0, enduranceBonus);
}

/** L'issue d'une bataille de masse : le camp qui l'emporte, ou l'égalité. */
export type IssueDeLaBataille = Equipe | 'egalite';

/** ADE II 29 l.15 */
export function battleOutcome(puissanceAlliee: number, puissanceEnnemie: number): IssueDeLaBataille {
  if (puissanceAlliee === puissanceEnnemie) return 'egalite';
  return puissanceAlliee > puissanceEnnemie ? 'allie' : 'ennemi';
}

/** ADE II 27 l.5, ADE II 29 l.15 */
export function isDestroyed(might: number): boolean {
  return might <= MIGHT_MIN;
}

/** ADE II 29 l.200-213 */
export function battleHazard(roll: number, cat: Catalogue = catalogueDuProcessus()): HazardRow {
  return findTableEntry(collectionDuCatalogue('massBattleHazards', cat), roll);
}

/** ADE II 29 l.202 */
export function deDAleaDeBataille(cat: Catalogue): DeDeTable | undefined {
  const doc = cat['mass-battle.json'];
  return doc && deDeLaTableTiree(doc.hazards);
}

/** Spec d'amorçage d'une bataille (scénario de test / recette `__wfrp`). */
export type MassBattleSpec = import('zod').z.infer<typeof import('../data/schemas/defs-scenes/variantesDEffet').massBattleSpecSchema>;

/** Une Scène de bataille est-elle un COMBAT tactique, qui engage tout le groupe dans une rencontre ? ADE II 29 l.28-36, l.110-116 */
export const estUneSceneDeCombat = (scene: Pick<EntreeDuDataset<'activities'>, 'sceneKind'>): boolean => scene.sceneKind === 'combat' || scene.sceneKind === 'threat';

/** Les Scènes de combat que les Scènes `ids`, et celles qu'elles imposent à leur issue, engagent sans que `rencontres` leur
 *  en désigne une. ADE II 29 l.108, l.110-116 */
export function scenesSansRencontre(ids: readonly string[], rencontres: MassBattleSpec['sceneEncounters'], cat: Catalogue): string[] {
  // Lue par l'id d'une Activité, une chaîne : la table des rencontres s'élargit à ses clés.
  const designees: Partial<Record<string, { id: string }>> = rencontres ?? {};
  const vues = new Set(ids);
  for (const id of vues) for (const { effet } of feuillesDeLaResolution(entreeDe('activities', id, cat)?.resolution)) if (effet.type === 'enchainerLesScenes') for (const imposee of effet.scenes) vues.add(imposee);
  return [...vues].filter((id) => {
    const scene = entreeDe('activities', id, cat);
    return scene !== undefined && estUneSceneDeCombat(scene) && !designees[id];
  });
}
