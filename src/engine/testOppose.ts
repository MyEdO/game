/** Le Test opposé : son vainqueur, ses raisons, ses cibles au-delà de 100. */
import { RNG } from './dice';
import { DIFFICULTE_PAR_DEFAUT, Difficulty } from './types';
import { type TestPolicy, getTestPolicy } from './testPolicy';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import { enVerdict, type JetDeTest, rollTest, type TestResult, type Verdict } from './tests';

/** Vainqueur d'un Test opposé (LDB 12 l.160 ; CRB 024 l.81-83) : `egalite` = statu quo, aucun vainqueur. */
export type VainqueurOppose = 'attaquant' | 'defenseur' | 'egalite';

/** L'issue d'un Test opposé : le Test de chaque camp et le vainqueur. */
export interface OpposedResult {
  attacker: TestResult;
  defender: TestResult;
  winner: VainqueurOppose;
  /** `true` si et seulement si `winner === 'attaquant'`. */
  attackerWins: boolean;
  /** DR net du vainqueur (sert aux dégâts en combat). */
  netSL: number;
  /** Critère qui a TRANCHÉ, en ids STABLES (LDB 12 l.160 ; CRB 024 l.81-83) : `dr` = les issues diffèrent ; `valeur` =
   *  DR égaux, départage sur la valeur nue (`base`, à défaut la cible) ; `egalite` = rien n'a
   *  départagé (`winner === 'egalite'`) ; `initiateur` = issues égales au `5e`, l'initiateur l'emporte (CRB 024 l.83) ; `force` =
   *  victoire IMPOSÉE par une ressource/règle (Résilience LDB 17 l.68), aucun départage joué. Donnée d'AFFICHAGE en
   *  aval, aucun verdict n'en dépend. */
  decidedBy: 'dr' | 'valeur' | 'egalite' | 'initiateur' | 'force';
}

/**
 * Test opposé — LDB 12 l.160.
 * Les deux jets sortent de `rollTest`, qui ne pose AUCUNE valeur nue : sans `bases`, le départage à DR
 * égal se fait sur les CIBLES — et avec deux Difficultés DIFFÉRENTES, elles ne sont plus comparables
 * (`LDB 12 l.166` applique les modificateurs aux deux groupes). `bases` porte les nues des DEUX camps
 * (TOUT-OU-RIEN par construction) : c'est le SEUL canal par lequel une nue entre dans un jet roulé ici.
 */
export function opposedTest(
  jets: { attacker: JetDeTest; defender: JetDeTest },
  attackerValue: number,
  defenderValue: number,
  rng: RNG,
  attackerDifficulty: Difficulty = DIFFICULTE_PAR_DEFAUT,
  defenderDifficulty: Difficulty = DIFFICULTE_PAR_DEFAUT,
  /** Valeurs NUES des deux camps (`LDB 09 l.17`), grandeur du départage à DR égal (`LDB 12 l.160`). */
  bases: { attacker: number; defender: number } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): OpposedResult {
  const attacker = { ...rollTest(jets.attacker, attackerValue, attackerDifficulty, rng, 0, undefined, cat), ...(bases ? { base: bases.attacker } : {}) };
  const defender = { ...rollTest(jets.defender, defenderValue, defenderDifficulty, rng, 0, undefined, cat), ...(bases ? { base: bases.defender } : {}) };
  return resolveOpposed(attacker, defender, getTestPolicy(cat));
}

/** Compteur DEV des départages retombés sur les CIBLES faute de nue (#1153) — sonde partagée, patron
 *  `ANONYMES` de la ligne de jet : un test ou un écran de recette y prouve qu'un chemin oppose bien deux nues.
 *  Inerte en PROD. */
export const REPLIS_DEUX_CIBLES = { count: 0 };

/** Grandeurs COMPARABLES des deux jets pour le départage (LDB 12 l.160) : les valeurs NUES quand les
 *  DEUX côtés la portent, sinon les cibles des deux côtés. TOUT-OU-RIEN : opposer la valeur nue d'un
 *  camp à la cible modifiée de l'autre comparerait deux grandeurs différentes (c'est le défaut que ce
 *  départage corrige) — un jet sans `base` fait donc retomber les DEUX sur la cible.
 *  Ce repli n'est PAS neutre : les cibles portent Difficulté, modificateurs et ÉCRÊTAGE (aux bornes de
 *  la policy, deux cibles écrêtées à 99 s'égalisent) — il tranche sur une grandeur que le RAW ne
 *  désigne pas. C'est un MANQUE assumé des chemins non migrés, pas une règle : en DEV il se JOURNALISE
 *  là où il se produit, au lieu de passer pour un verdict. */
function openValues(attacker: TestResult, defender: TestResult): [number, number] {
  if (attacker.base == null || defender.base == null) {
    if (import.meta.env?.DEV) {
      REPLIS_DEUX_CIBLES.count += 1;
      console.error(`[resolveOpposed] départage sans valeur nue (attaquant ${attacker.base ?? '—'}, défenseur ${defender.base ?? '—'}) : repli sur les cibles ${attacker.target}/${defender.target} — poser la nue au PRODUCTEUR du jet (LDB 12 l.160).`);
    }
    return [attacker.target, defender.target];
  }
  return [attacker.base, defender.base];
}

/** LDB 12 l.160 ; CRB 024 l.81-83 ; arbitrage du 2026-12-06 sur #6162 (`+0` bat `−0`). `initiateur` : le camp qui a
 *  lancé le jet, lu au seul `5e` (CRB 024 l.83) ; `null` pour un Test opposé sans initiateur. CRB 033 l.29 ; M5 de #6968 */
export function resolveOpposed(
  attacker: TestResult, defender: TestResult, policy: TestPolicy = getTestPolicy(), initiateur: 'attaquant' | 'defenseur' | null = 'attaquant',
): OpposedResult {
  const netSL = Math.abs(attacker.sl - defender.sl);
  const issue = (winner: VainqueurOppose, decidedBy: OpposedResult['decidedBy']): OpposedResult =>
    ({ attacker, defender, winner, attackerWins: winner === 'attaquant', netSL, decidedBy });
  if (!!attacker.dOffice !== !!defender.dOffice) return issue((attacker.dOffice ? attacker.success : !defender.success) ? 'attaquant' : 'defenseur', 'force');
  const parLeDR = attacker.sl !== defender.sl ? issue(attacker.sl > defender.sl ? 'attaquant' : 'defenseur', 'dr') : null;
  if (policy.departage === 'initiateur') {
    if (parLeDR) return parLeDR;
    if (attacker.success !== defender.success) return issue(attacker.success ? 'attaquant' : 'defenseur', 'dr');
    return initiateur ? issue(initiateur, 'initiateur') : issue('egalite', 'egalite');
  }
  const [aVal, dVal] = openValues(attacker, defender);
  if (parLeDR) return parLeDR;
  if (aVal !== dVal) return issue(aVal > dVal ? 'attaquant' : 'defenseur', 'valeur');
  return issue('egalite', 'egalite');
}

/**
 * BRANCHE prise par le camp qui JETTE le Test opposé (le « défenseur » au sens de `resolveOpposed`) :
 * `true` = branche `success`, `false` = branche `fail`.
 *
 * `defenderMustWin` dit quel camp le RAW nomme « vous » — celui qui doit REMPORTER pour que la
 * conséquence tombe :
 *  - ABSENT (défaut) : le jeteur RÉSISTE, la conséquence est portée par `fail` (Assommante,
 *    `LDB 62 l.233` : « Si vous remportez le Test, votre adversaire gagne un État Sonné » — « vous » = l'opposant) ;
 *  - `true` : le jeteur doit L'EMPORTER, la conséquence est portée par `success` (Piège-lame,
 *    `LDB 62 l.278` : « Si vous l'emportez, votre adversaire laisse tomber la lame »).
 *  Au `5e`, ce camp est aussi l'initiateur de l'égalité d'issues (CRB 024 l.83, `resoudreOppositionDeCascade`).
 *
 * À égalité de DR et de valeur nue, `defenderMustWin` sélectionne la branche de statu quo. LDB 12 l.160.
 */
export function opposedBranchSuccess(o: OpposedResult, defenderMustWin?: boolean): Verdict {
  return enVerdict(o.winner === 'egalite' ? !defenderMustWin : o.winner !== 'attaquant');
}

/** RAISON du verdict d'un Test opposé, prête pour la LIGNE (Z5) du camp qui la porte — zone Z5c de
 *  `docs/ajouter-un-flux-de-jet.md`. Donnée d'AFFICHAGE en ids STABLES : le texte FR est rendu par la ligne de jet,
 *  aucun verdict n'en dépend. `own`/`other` = les grandeurs comparées au départage (`own` = celle de
 *  la ligne porteuse), renseignées pour `valeur` seulement. */
export interface VerdictReason {
  by: 'valeur' | 'egalite' | 'initiateur';
  own?: number;
  other?: number;
}

/** Ce que chaque ligne d'un Test opposé a à DIRE de son verdict (LDB 12 l.160) : `[attaquant,
 *  défenseur]`. Rien quand les DR ont tranché (`dr`) ou qu'une ressource a imposé la victoire
 *  (`force`) : le cas nominal ne se commente pas. `valeur` → la raison va au VAINQUEUR, avec les deux
 *  grandeurs comparées ; `egalite` → les deux lignes portent le statu quo, qu'aucune n'a emporté.
 *  Les grandeurs sortent de `openValues`, la MÊME source que le départage — jamais recomposées en aval. */
export function opposedReasons(opp: OpposedResult): [VerdictReason | undefined, VerdictReason | undefined] {
  if (opp.decidedBy === 'egalite') return [{ by: 'egalite' }, { by: 'egalite' }];
  if (opp.decidedBy === 'initiateur') return opp.winner === 'attaquant' ? [{ by: 'initiateur' }, undefined] : [undefined, { by: 'initiateur' }];
  if (opp.decidedBy !== 'valeur') return [undefined, undefined];
  const [aVal, dVal] = openValues(opp.attacker, opp.defender);
  return opp.winner === 'attaquant'
    ? [{ by: 'valeur', own: aVal, other: dVal }, undefined]
    : [undefined, { by: 'valeur', own: dVal, other: aVal }];
}
