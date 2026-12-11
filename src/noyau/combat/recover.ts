/**
 * Test de RÉCUPÉRATION par ACTION d'un État et son application (LDB 16 l.66, l.84) — SOURCE UNIQUE lue de la
 * DONNÉE (`EtatData.recover`), lue par l'étape `liberation` (`seRemettreDeLEtat`, combatSlice) et son applier
 * (combatFlow).
 */
import { nomDe } from '../../engine/nom';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty, type EffectSource } from '../../engine/types';
import { testValue, skillBaseValue, type TestDesigne } from '../../engine/skills';
import type { JetDeTest } from '../../engine/tests';
import { designeGaranti } from '../ligneDeJet';
import { isOutOfAction, recoveredStacks, sourceDeLEtat, stacks } from '../../engine/conditions';
import { applyOps, type GameOp } from '../../engine/ops';
import type { Applique } from '../../engine/faits';
import type { PlayerText } from '../../i18n/playerText';
import { dataLabel } from '../../data/schemas/dataLabel';
import { battleRng } from '../battleRng';
import type { Get } from '../flowTypes';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';

/** Le Test de l'entrave : Force contre Force. LDB 16 l.66 */
const FORCE: TestDesigne = { characteristic: 'force' };

/** L'entrave d'un Test de récupération OPPOSÉ : sa valeur, sa nue, son libellé — posés ENSEMBLE. */
export interface RecoverOpposition {
  /** Force d'entrave opposée : `escapeStrength` FIGÉE en priorité, sinon Force de la source vivante. */
  value: number;
  /** Valeur NUE de l'entrave, pour le départage (`LDB 12 l.160`) : Force nue de la source vivante, ou
   *  la valeur FIGÉE elle-même (`escapeStrength` n'a aucun porteur — `charOf` résout sur la
   *  Caractéristique effective, `engine/ops.resolveFormula`). */
  base: number;
  /** Le combattant source de l'État (`sourceId`), ou, sans source au combat, l'État lui-même. */
  label: PlayerText;
  /** Difficulté du jet de l'entrave, lue sur l'État (`recover.opposedDifficulty`, `LDB 12 l.166`). */
  difficulty: Difficulty;
  /** Le jet de l'entrave (#4848) : la source vivante, ou personne pour une valeur figée. LDB 16 l.66 */
  jet: JetDeTest & { teste: TestDesigne };
}

export interface RecoverResolution {
  /** Ce que teste l'acteur (#4848) : la Compétence ou la Caractéristique de `recover`. */
  teste: TestDesigne;
  difficulty: Difficulty;
  /** Test OPPOSÉ (Empêtré contre l'entrave) ; absente : Test simple (En flammes). */
  opposition?: RecoverOpposition;
  /** Seuil de DR d'un Test NON opposé, `escapeThreshold` FIGÉE sur l'entrée d'État ; exclut `opposition`. ZI 02 l.176 */
  requireSL?: number;
  /** Aggravation sur ÉCHEC, `entangleOnFail` FIGÉE sur l'entrée d'État. ZI 02 l.176 */
  entangleOnFail?: boolean;
  /** Dégâts de débattement, `struggleDamage` FIGÉE sur l'entrée d'État. ZI 02 l.178 */
  struggleDamage?: number;
}

/**
 * Résout les paramètres du Test de récupération d'un État pour `actor` — depuis `EtatData.recover`.
 * `opposedBy:'source'` (Empêtré) : `escapeThreshold` figé (ZI 02 l.176) en PRIORITÉ ; sinon `escapeStrength` figé (vaut même source absente, ex. FM du
 * lanceur d'un Enchevêtrement) → Test opposé ; sinon Force de la source VIVANTE → Test opposé ; sinon Test
 * simple. Renvoie `null` si l'État ne déclare pas de `recover` (non récupérable par Action).
 */
export function resolveRecoverTest(
  actor: Combatant,
  state: string,
  battle: { combatants: Combatant[] } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): RecoverResolution | null {
  const etat = entreeDe('etats', state, cat);
  if (!etat?.recover) return null;
  const rec = etat.recover;
  let opposition: RecoverOpposition | undefined, requireSL: number | undefined;
  let entangleOnFail: boolean | undefined, struggleDamage: number | undefined;
  if (rec.opposedBy === 'source') {
    const cond = actor.conditions.find((c) => c.id === state);
    const source = cond?.sourceId && battle ? battle.combatants.find((c) => c.id === cond.sourceId) : undefined;
    const src = source && !isOutOfAction(source, cat) ? source : undefined;
    if (cond?.escapeThreshold != null) { requireSL = cond.escapeThreshold; }
    else if (cond?.escapeStrength != null) opposition = { value: cond.escapeStrength, base: cond.escapeStrength, label: source ? nomDe(source) : dataLabel(etat.label), difficulty: rec.opposedDifficulty ?? DIFFICULTE_PAR_DEFAUT, jet: { porteur: null, teste: FORCE } };
    else if (src) opposition = { value: testValue(src, FORCE, undefined, cat), base: skillBaseValue(src, FORCE, cat), label: nomDe(src), difficulty: rec.opposedDifficulty ?? DIFFICULTE_PAR_DEFAUT, jet: { porteur: src.id, teste: FORCE } };
    entangleOnFail = cond?.entangleOnFail;
    struggleDamage = cond?.struggleDamage;
  }
  return { teste: designeGaranti(rec, state), difficulty: rec.difficulty ?? DIFFICULTE_PAR_DEFAUT, opposition, requireSL, entangleOnFail, struggleDamage };
}

/** L'issue d'une tentative de récupération, joueur ou IA, et ce que l'État figé y attache. */
type TentativeDeRecuperation = Pick<RecoverResolution, 'entangleOnFail' | 'struggleDamage'> & { success: boolean; netSL: number };

/** La tentative `tentative` de `porteur` sur l'État `etat`, au nom du geste `geste`. LDB 16 l.66, l.84 ; ZI 02 l.176, l.178 */
export function appliquerLaRecuperation(get: Get, porteur: Combatant, etat: string, tentative: TentativeDeRecuperation, geste: EffectSource | undefined): Applique {
  const { catalogue, forgerUnId } = get();
  const retires = recoveredStacks(tentative.netSL, stacks(porteur, etat, catalogue), tentative.success);
  const ops: GameOp[] = [
    ...(tentative.struggleDamage != null ? [{ op: 'wounds' as const, amount: tentative.struggleDamage, ignoreTB: false }] : []),
    ...(retires > 0 ? [{ op: 'removeCondition' as const, id: { id: etat }, value: retires }] : []),
    ...(!tentative.success && tentative.entangleOnFail ? [{ op: 'condition' as const, id: { id: etat }, value: 1 }] : []),
  ];
  return ops.length ? applyOps(porteur, ops, { idNeuf: forgerUnId, rng: battleRng(), caster: porteur, auteurId: sourceDeLEtat(porteur, etat), catalogue, source: geste }) : [];
}
