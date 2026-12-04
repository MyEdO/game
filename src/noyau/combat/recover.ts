/**
 * Paramètres du Test de RÉCUPÉRATION par ACTION d'un État (LDB 16 : Empêtré « se libérer » l.66 ;
 * En flammes « se rouler » l.84) — SOURCE UNIQUE lue de la DONNÉE (`EtatData.recover`), partagée par
 * l'IA (résolution inline, combatFlow) ET le flux joueur (`pendingStateRecovery`, combatSlice). Remplace
 * les branches par-nom `if state === empetre … else athletisme` dupliquées des deux côtés.
 */
import { nomDe } from '../../engine/nom';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from '../../engine/types';
import { testValue, skillBaseValue, type TestDesigne } from '../../engine/skills';
import type { JetDeTest } from '../../engine/tests';
import { designeGaranti } from '../ligneDeJet';
import { isOutOfAction } from '../../engine/conditions';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';

/** L'entrave d'un Test de récupération OPPOSÉ : sa valeur, sa nue, son libellé — posés ENSEMBLE. */
/** Le Test de l'entrave : Force contre Force. LDB 16 l.66 */
const FORCE: TestDesigne = { characteristic: 'force' };

export interface RecoverOpposition {
  /** Force d'entrave opposée : `escapeStrength` FIGÉE en priorité, sinon Force de la source vivante. */
  value: number;
  /** Valeur NUE de l'entrave, pour le départage (`LDB 12 l.160`) : Force nue de la source vivante, ou
   *  la valeur FIGÉE elle-même (`escapeStrength` n'a aucun porteur — `charOf` résout sur la
   *  Caractéristique effective, `engine/ops.resolveFormula`). */
  base: number;
  /** Le combattant source de l'État (`sourceId`), ou, sans source au combat, l'État lui-même. */
  label: string;
  /** Difficulté du jet de l'entrave, lue sur l'État (`recover.opposedDifficulty`, `LDB 12 l.166`). */
  difficulty: Difficulty;
  /** Le jet de l'entrave (#4848) : la source vivante, ou personne pour une valeur figée. LDB 16 l.66 */
  jet: JetDeTest;
}

export interface RecoverResolution {
  /** Libellé du Test (Compétence ou Caractéristique) — affiché en popin/journal. */
  skillLabel: string;
  /** Ce que teste l'acteur (#4848) : la Compétence ou la Caractéristique de `recover`. */
  teste: TestDesigne;
  /** Valeur de Test de l'acteur (Compétence `skill` ou Caractéristique `characteristic`). */
  skillValue: number;
  /** Valeur NUE de l'acteur (`LDB 09 l.17`), grandeur du départage à DR égal (`LDB 12 l.160`). */
  skillBase: number;
  difficulty: Difficulty;
  /** Test OPPOSÉ (Empêtré contre l'entrave) ; absente : Test simple (En flammes). */
  opposition?: RecoverOpposition;
  /** Seuil de DR exigé sur un Test NON opposé (Filets, Zoo Impérial p.29) — `escapeThreshold` FIGÉE sur
   *  l'entrée d'État. Prioritaire sur `opposition` (mutuellement exclusifs). */
  requireSl?: number;
  /** Aggravation sur ÉCHEC (Filets, Zoo Impérial p.29 : « si la cible ne parvient pas à se dépêtrer, elle
   *  gagne un État Empêtré supplémentaire ») — `entangleOnFail` FIGÉE sur l'entrée d'État. */
  entangleOnFail?: boolean;
  /** Dégâts ignorant l'armure, à infliger à CHAQUE tentative de libération (réussie ou ratée) — Filets
   *  BARBELÉS, Zoo Impérial p.29 : `struggleDamage` FIGÉE sur l'entrée d'État. */
  struggleDamage?: number;
}

/**
 * Résout les paramètres du Test de récupération d'un État pour `actor` — depuis `EtatData.recover`.
 * `opposedBy:'source'` (Empêtré) : `escapeThreshold` figé (Filets, Zoo Impérial p.29 : Test NON opposé,
 * DR ≥ Indice du filet) en PRIORITÉ ; sinon `escapeStrength` figé (vaut même source absente, ex. FM du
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
  const skillValue = testValue(actor, rec, undefined, cat);
  const skillBase = skillBaseValue(actor, rec, cat);
  const skillLabel = testSkillLabel(rec, cat) ?? 'Test';
  let opposition: RecoverOpposition | undefined, requireSl: number | undefined;
  let entangleOnFail: boolean | undefined, struggleDamage: number | undefined;
  if (rec.opposedBy === 'source') {
    const cond = actor.conditions.find((c) => c.id === state);
    const source = cond?.sourceId && battle ? battle.combatants.find((c) => c.id === cond.sourceId) : undefined;
    const src = source && !isOutOfAction(source, cat) ? source : undefined;
    if (cond?.escapeThreshold != null) { requireSl = cond.escapeThreshold; }
    else if (cond?.escapeStrength != null) opposition = { value: cond.escapeStrength, base: cond.escapeStrength, label: source ? nomDe(source) : etat.label, difficulty: rec.opposedDifficulty ?? DIFFICULTE_PAR_DEFAUT, jet: { porteur: null, teste: FORCE } };
    else if (src) opposition = { value: testValue(src, FORCE, undefined, cat), base: skillBaseValue(src, FORCE, cat), label: nomDe(src), difficulty: rec.opposedDifficulty ?? DIFFICULTE_PAR_DEFAUT, jet: { porteur: src.id, teste: FORCE } };
    entangleOnFail = cond?.entangleOnFail;
    struggleDamage = cond?.struggleDamage;
  }
  return { teste: designeGaranti(rec, state), skillValue, skillBase, skillLabel, difficulty: rec.difficulty ?? DIFFICULTE_PAR_DEFAUT, opposition, requireSl, entangleOnFail, struggleDamage };
}
