/**
 * Combat de masse / Puissance de Bataille — ADE II 8 « Le théâtre de la guerre » (l.13-321).
 *
 * Règles FACULTATIVES de bataille à grande échelle qui restent centrées sur les Personnages : deux
 * camps opposés portent un Attribut de PUISSANCE (0-100 — « la taille de leur armée entière, et la
 * maîtrise relative de leurs soldats », l.17-19), réduit à chaque Round de bataille par un « Test
 * spectaculaire de Puissance » NON opposé. Les Personnages influent sur l'issue via des Scènes
 * cinématiques (quelques Rounds de Combat OU un Test de Compétence) et un Discours inspirant.
 *
 * Moteur PUR (aucun import de couche supérieure, règle 3) + data-driven : les tables de bataille vivent dans
 * `mass-battle.json`. Les activités de préparation et les scènes cinématiques sont des `ActivityDef`
 * (contextes 'bataille'/'bataille-round') dans `activities.json` — mécanique unifiée avec les Activités
 * d'interlude/voyage (bandes d'issue `outcomes` + `battle`). Aucune valeur inventée (règle 1).
 */
import type { Equipe } from './relations';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { rollTest, difficultyFromModifier, type JetDeTest, type TestResult } from './tests';
import { getTestPolicy } from './testPolicy';
import { type Difficulty } from './types';
import { RNG } from './dice';
import { deDeLaTableTiree, findTableEntry, findTierEntry, type DeDeTable } from './tables';
import { evalCondition, type ActorView } from './flowCore';

/** ADE II 08 l.311-322 */
export type HazardRow = EntreeDuDataset<'massBattleHazards'>;

export const MIGHT_MIN = 0;
export const MIGHT_MAX = 100;

/** Puissance ARRONDIE et bornée à [0, 100] (l.24 : « une valeur comprise entre 0 et 100 »). */
export function clampMight(m: number): number {
  return Math.max(MIGHT_MIN, Math.min(MIGHT_MAX, Math.round(m)));
}

// ── Estimation de la Puissance de départ ─────────────────────────────────────────────────────────

/** Puissance de départ par la table de FORCE RELATIVE (l.24-33) : « Estimez la force du camp des
 *  Personnages par rapport à celle de leurs adversaires » → couple {allié, ennemi}. */
export function mightFromRelation(id: string, cat: Catalogue = catalogueDuProcessus()): Record<Equipe, number> {
  const row = garanti(entreeDe('massBattlePowerEstimate', id, cat) ?? entreeDe('massBattlePowerEstimate', 'egale', cat), id, 'estimation de Puissance');
  return { allie: row.allie, ennemi: row.ennemi };
}

/** Normalise deux Puissances BRUTES (l.34) : « Ensuite, retirez 10 aux deux armées jusqu'à ce que la
 *  Puissance soit comprise entre 0 et 100. » `decided` = « Si la différence de Puissance entre les deux
 *  Armées est supérieure à 100, l'issue du combat est déjà décidée. » (mesurée sur l'écart BRUT). */
export function normalizeMights(rawAlly: number, rawEnemy: number): Record<Equipe, number> & { decided: boolean } {
  const decided = Math.abs(rawAlly - rawEnemy) > 100;
  let a = rawAlly;
  let b = rawEnemy;
  while (a > MIGHT_MAX || b > MIGHT_MAX) { a -= 10; b -= 10; }
  return { allie: clampMight(a), ennemi: clampMight(b), decided };
}

/** Puissance de départ de deux camps, de la vue de leurs membres debout (l.24-34) : la base de l.34, plus l'écart de la
 *  rangée de force relative à la rangée de force égale, plus chaque aspect (`mightModifiers`) qui tient, puis
 *  `normalizeMights`. La rangée se lit au palier du rapport des effectifs du camp fort sur le faible, en pourcentage ;
 *  le camp faible la lit en miroir. Un aspect se juge sur chaque membre, vue en cible et en lanceur
 *  (`conditionLockCtx`), quantifié par `who`, et compte une fois par camp. */
export function puissancesDeDepart(
  allies: readonly ActorView[],
  ennemis: readonly ActorView[],
  cat: Catalogue = catalogueDuProcessus(),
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
      const tient = (v: ActorView) => evalCondition(m.when, { flags: {}, gameTime: 0, target: v, caster: v }, cat);
      return m.who === 'all' ? membres.every(tient) : membres.some(tient);
    })
    .reduce((n, m) => n + m.mod, 0);
  const puissanceFort = base + ligne.allie - egale.allie + aspects(fort);
  const puissanceFaible = base + ligne.ennemi - egale.ennemi + aspects(faible);
  return fort === allies ? normalizeMights(puissanceFort, puissanceFaible) : normalizeMights(puissanceFaible, puissanceFort);
}

// ── Test spectaculaire de Puissance (l.120) ──────────────────────────────────────────────────────
//
// Lecture de la coquille OCR l.120 (« … et sur le score de Puissance actuelle la Puissance de leur
// adversaire de 10 + DR (5 minimum) ») : la phrase mutilée décrit un Test NON opposé où chaque armée
// jette sa Puissance courante (d100 ≤ Puissance) et RÉDUIT la Puissance adverse de « 10 + DR (5
// minimum) ». Les deux attaques sont résolues EN MÊME TEMPS (« Chaque attaque est résolue en même
// temps sur le score de Puissance actuelle des armées »). Reconstitution confirmée par la boucle du
// chapitre (l.19) et par l'issue (l.124 : « l'armée avec la Puissance la plus élevée gagne »).

/** Réduction de Puissance infligée à l'adversaire (l.120) : « 10 + DR (5 minimum) ». Un DR négatif
 *  (Test raté) réduit la casse jusqu'au plancher de 5. */
export function mightReduction(sl: number): number {
  return Math.max(5, 10 + sl);
}

/** Un Test spectaculaire de Puissance NON opposé (l.120) : d100 ≤ Puissance courante, modifié par les
 *  bonus/malus de bataille (Planification/Discours/aléas). `modifier` = somme des modificateurs. */
export function rollMightTest(armee: string, might: number, modifier: number, rng: RNG, cat: Catalogue = catalogueDuProcessus()): TestResult {
  return rollTest(jetDePuissance(armee), might, 'intermediaire', rng, modifier, getTestPolicy(cat), cat);
}

/** Le jet de l'armée d'id `armee` : il teste sa Puissance (l.120). */
export const jetDePuissance = (armee: string): JetDeTest => ({ porteur: armee, teste: { puissance: true } });

/** Issue de l'affrontement d'un Round : les deux Tests + les pertes de Puissance infligées de part et
 *  d'autre. Les pertes sont ensuite APPLIQUÉES aux Combattants-armées par l'op `wounds` (côté flux), pas
 *  ici : ce résolveur reste PUR et ne connaît pas les Blessures. */
export interface ClashResult {
  allyTest: TestResult;
  enemyTest: TestResult;
  /** Puissance perdue par l'ennemi (= `mightReduction` du DR allié). */
  enemyLoss: number;
  /** Puissance perdue par l'allié (= `mightReduction` du DR ennemi). */
  allyLoss: number;
}

/** Résout l'affrontement d'un Round de bataille (l.120) : chaque armée teste sa Puissance courante et
 *  réduit celle de l'adverse de 10 + DR (min 5), simultanément (les deux DR sont figés AVANT réduction).
 *  Ne retourne QUE les pertes ; le flux les applique en Blessures sur chaque Combattant-armée. */
export function resolveClash(
  armees: { allie: string; ennemi: string },
  puissanceAlliee: number,
  puissanceEnnemie: number,
  opts: { modificateurAllie?: number; modificateurEnnemi?: number; rng: RNG },
  cat: Catalogue = catalogueDuProcessus(),
): ClashResult {
  const rng = opts.rng;
  const allyTest = rollMightTest(armees.allie, puissanceAlliee, opts.modificateurAllie ?? 0, rng, cat);
  const enemyTest = rollMightTest(armees.ennemi, puissanceEnnemie, opts.modificateurEnnemi ?? 0, rng, cat);
  return {
    allyTest,
    enemyTest,
    enemyLoss: mightReduction(allyTest.sl),
    allyLoss: mightReduction(enemyTest.sl),
  };
}

// ── Difficulté DÉRIVÉE d'un écart d'armées (Discours inspirant, l.69-71) ─────────────────────────

/** Arrondi au PAS déclaré par l'entrée (`difficultyFrom.roundTo`) — 10 = « arrondie à la dizaine la
 *  plus proche » (l.71). Pas ≤ 0 → valeur inchangée. */
export function roundToStep(n: number, step: number): number {
  return step > 0 ? Math.round(n / step) * step : n;
}

/** Difficulté d'un Test DÉRIVÉE d'un ÉCART de mesure d'armée (l.71) : « une Difficulté déterminée par la
 *  différence de Puissance entre les armées, arrondie à la dizaine la plus proche ». L'écart arrondi EST
 *  le modificateur — favorable (allié devant) → plus facile ; défavorable → plus dur. En cas de Succès du
 *  Discours → +10 au Test de Puissance du premier Round (`INSPIRE_BONUS`). PUR. */
export function gapDifficulty(gap: number, roundTo = 1): Difficulty {
  return difficultyFromModifier(roundToStep(gap, roundTo));
}

/** Bonus au Test de Puissance du premier Round de bataille en cas de Discours inspirant réussi (l.71). */
export const INSPIRE_BONUS = 10;

// ── « Tenez votre position » — Point de rupture (l.161-163) ──────────────────────────────────────

/** Paramètre d'une Scène « Tenez votre position » (l.161-163) — porté par `ActivityDef.hold` (donnée). */
export interface BattleHold { breakpoint: number; maxRounds: number; enemyBonusPerHold: number }

/** État PERSISTANT (entre Rounds de bataille) d'une Scène « Tenez votre position » (l.161-163) : le
 *  Point de rupture (`breakpoint`, DR cumulés de l'ennemi), le nombre de Rounds tenus, et si la position
 *  a déjà cédé (déroute — l'ennemi a percé). Générique : porté par `MassBattleState.sceneState`. */
export interface HoldState {
  /** Somme cumulée des DR de l'ennemi au Test opposé (« On nomme le nombre cumulé des DR : Point de rupture »). */
  breakpoint: number;
  /** Nombre de Rounds où la position a été TENUE (Point de rupture < seuil). */
  held: number;
  /** La position a-t-elle cédé ? (Point de rupture ≥ seuil, ou `maxRounds` atteint → déroute.) */
  broken: boolean;
}

/** État de tenue vierge (avant le 1ᵉʳ Round de la Scène). */
export function initHoldState(): HoldState {
  return { breakpoint: 0, held: 0, broken: false };
}

/** Issue d'un Round de « Tenez votre position » (l.161-163). */
export interface HoldResolution {
  /** Nouvel état persistant (à réécrire dans `sceneState`). */
  next: HoldState;
  /** La position a-t-elle TENU ce Round (breakpoint encore < seuil, hors déroute) ? */
  held: boolean;
  /** DR net de l'ennemi ce Round (positif = l'ennemi progresse et fait monter le Point de rupture). */
  enemySL: number;
  /** Bonus cumulatif d'opposition que l'ennemi APPLIQUERA au Round suivant (« +10 pour les Rounds
   *  successifs ») — dérivé du nombre de Rounds déjà tenus. */
  nextEnemyBonus: number;
}

/** Bonus cumulatif d'opposition de l'ennemi au Round `heldSoFar+1` d'une Scène « Tenez votre position »
 *  (l.163 : « obtient un bonus cumulatif de +10 pour les Rounds successifs ») : +`enemyBonusPerHold`
 *  par Round DÉJÀ tenu. Pur — le flux le passe en modificateur du Test opposé de l'ennemi. */
export function holdEnemyBonus(hold: BattleHold, heldSoFar: number): number {
  return Math.max(0, heldSoFar) * hold.enemyBonusPerHold;
}

/** Résout un Round de « Tenez votre position » (l.161-163) à partir du DR net de l'ENNEMI au Test opposé
 *  de ce Round (positif = l'ennemi l'emporte). Accumule le Point de rupture (jamais sous 0), décide de la
 *  tenue (breakpoint < seuil ET Rounds restants), et calcule le bonus d'opposition du Round suivant. La
 *  réduction −2 de la Puissance ennemie « pour chaque Round tenu » est portée par l'issue `on:'success'`
 *  de la Scène (gated par la tenue via le flux) — pas ici (le résolveur reste PUR et sans Puissance). */
export function resolveHoldRound(prev: HoldState, hold: BattleHold, enemySL: number): HoldResolution {
  const breakpoint = Math.max(0, prev.breakpoint + enemySL);
  const roundsElapsed = prev.held + 1;
  const broken = breakpoint >= hold.breakpoint || roundsElapsed >= hold.maxRounds;
  // Tenu ce Round si le Point de rupture n'a pas atteint le seuil (l.163 : « avant que le Point de rupture
  // n'atteigne 10 »). Une déroute par nombre de Rounds n'est PAS une tenue supplémentaire.
  const held = breakpoint < hold.breakpoint;
  const nextHeld = held ? prev.held + 1 : prev.held;
  return {
    next: { breakpoint, held: nextHeld, broken },
    held,
    enemySL,
    nextEnemyBonus: holdEnemyBonus(hold, nextHeld),
  };
}

// ── Rassemblement (l.122) ────────────────────────────────────────────────────────────────────────

/** Blessures guéries par le Rassemblement (l.122) : « un Test de Résistance Intermédiaire (+0) pour
 *  guérir un nombre de Blessures égal au DR + le Bonus d'Endurance ». Sur Succès uniquement (l'appelant
 *  gate) ; DR négatif borné à 0. */
export function rallyHealAmount(sl: number, enduranceBonus: number): number {
  return Math.max(0, sl) + Math.max(0, enduranceBonus);
}

// ── Issue de la bataille (l.124) ─────────────────────────────────────────────────────────────────

/** L'issue d'une bataille de masse : le camp qui l'emporte, ou l'égalité. */
export type IssueDeLaBataille = Equipe | 'egalite';

/** ADE II 08 l.124 */
export function battleOutcome(puissanceAlliee: number, puissanceEnnemie: number): IssueDeLaBataille {
  if (puissanceAlliee === puissanceEnnemie) return 'egalite';
  return puissanceAlliee > puissanceEnnemie ? 'allie' : 'ennemi';
}

/** Une armée réduite à 0 est DÉTRUITE — la bataille se conclut immédiatement (l.19/124). */
export function isDestroyed(might: number): boolean {
  return might <= MIGHT_MIN;
}

// ── Aléa de bataille (l.307-322) ─────────────────────────────────────────────────────────────────

/** Facteur environnemental tiré/choisi (l.309-311) — « vous pouvez faire un jet sur la table
 *  ci-dessous, ou simplement choisir l'un des résultats ». */
export function battleHazard(roll: number, cat: Catalogue = catalogueDuProcessus()): HazardRow {
  return findTableEntry(collectionDuCatalogue('massBattleHazards', cat), roll);
}

/** ADE II 08 l.311 */
export function deDAleaDeBataille(cat: Catalogue): DeDeTable | undefined {
  const doc = cat['mass-battle.json'];
  return doc && deDeLaTableTiree(doc.hazards);
}

/** Spec d'amorçage d'une bataille (scénario de test / recette `__wfrp`). */
export type MassBattleSpec = import('zod').z.infer<typeof import('../data/schemas/defs-scenes/effets').massBattleSpecSchema>;

/** Une Scène de bataille est-elle un COMBAT tactique, qui engage tout le groupe dans une rencontre ? ADE II 08 l.137-145, l.219-225 */
export const estUneSceneDeCombat = (scene: Pick<EntreeDuDataset<'activities'>, 'sceneKind'>): boolean => scene.sceneKind === 'combat' || scene.sceneKind === 'threat';

/** Les Scènes de combat que les Scènes `ids`, et celles qu'elles imposent à leur issue, engagent sans que `rencontres` leur
 *  en désigne une. ADE II 08 l.217, l.219-225 */
export function scenesSansRencontre(ids: readonly string[], rencontres: MassBattleSpec['sceneEncounters'], cat: Catalogue): string[] {
  // Lue par l'id d'une Activité, une chaîne : la table des rencontres s'élargit à ses clés.
  const designees: Partial<Record<string, { id: string }>> = rencontres ?? {};
  const vues = new Set(ids);
  for (const id of vues) for (const issue of entreeDe('activities', id, cat)?.outcomes ?? []) for (const imposee of issue.chains ?? []) vues.add(imposee);
  return [...vues].filter((id) => {
    const scene = entreeDe('activities', id, cat);
    return scene !== undefined && estUneSceneDeCombat(scene) && !designees[id];
  });
}
