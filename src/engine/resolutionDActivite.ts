/**
 * Lecture PURE de la résolution d'une Activité (`ActivityDef.resolution`) : ce que son jet donne à la boucle qui la tient, Étape de
 * voyage, journée de mer ou de site, Round de bataille, séance d'ouvrage. MyEdO/game#5483
 */
import type { FeuilleDeBoucle, FlowDeBoucle, ResolutionDActivite, TravailDeMer } from '../data/schemas/grammaire/resolutionDActivite';
import type { FaitDeBataille } from '../data/schemas/grammaire/valeurs/enums';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { stageOutcomeSchema } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { Condition } from '../data/schemas/grammaire/mecanique/conditions';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import {
  conditionsDuNoeud,
  isEffectOp,
  walkConditionLeaves,
  walkFlow,
  type CheminDeFlow,
  type EffectOp,
  type Flow,
} from './flowCore';
import { issueDeTest, type IssueDeTest } from './issueDeTest';
import { ECHEC_SANS_JET } from './tests';
import { evalCondition } from './conditionsDuFlux';
import { reecrireFlow } from './marcheDuFlux';

/** Une entrée du catalogue des Activités, vue de sa résolution. */
type AResoudre = { resolution?: ResolutionDActivite };

/** Issue de portée Étape d'une Activité de voyage, que la boucle de voyage agrège (`STAGE_OUTCOME_AGG`) :
 *  `suppressExposure` EDOC 053 l.15, `gatherInfo` l.27, `noSurprise` l.31, `mapMade` l.35,
 *  `reverseToken` EDOC 053 l.46, `countsAsRest` l.50, `campCare` l.54, `abri` Lustria 83 l.72, `rencontreInversee`
 *  Lustria 83 l.80, `routeTrouvee` DSLF 118 l.23, `pasDouble` DSLF 118 l.11,
 *  `campMonte`, `campReposant` DSLF 119 l.33, `repasCuit` DSLF 119 l.7-11, `reposAuCamp` DSLF 119 l.39. */
export type StageOutcome = (typeof stageOutcomeSchema.options)[number];

type FeuilleDe<T extends FeuilleDeBoucle['type']> = Extract<FeuilleDeBoucle, { type: T }>;

/** Ce que pèse une issue sur la Bataille de masse (ADE II 26-29) : `might`, la Puissance courante, plafonnée au départ (ADE II 29 l.26) ;
 *  `startMight`, celle de départ (ADE II 28 l.40, l.50) ; `allyTestMod`, les Tests de Puissance alliés pour toute la bataille (ADE II 28 l.25) ;
 *  `firstRoundBonus`, le premier Round (ADE II 28 l.15) ; `planningBonus`, la prochaine Planification (ADE II 28 l.19, l.44) ; à l'échelle
 *  `fixed`, `perDR` (ADE II 29 l.42), `perHit` ou `perKill` (ADE II 29 l.30, l.36). */
export type BattleOutcome = FeuilleDe<'peserSurLaBataille'>;
/** Ce qu'une issue pèse sur la Bataille de masse (`BattleOutcome.target`). */
export type BattleOutcomeTarget = BattleOutcome['target'];
/** Les cibles d'issue qu'un Test ultérieur dépense (`ActivityDef.testModFrom`). */
export type BattleTestModPool = Extract<BattleOutcomeTarget, 'allyTestMod' | 'firstRoundBonus' | 'planningBonus'>;

/** Le jet d'une Activité tel que sa résolution le lit : l'issue de son Test, son d100, `null` sans dé, et les faits de sa Scène de
 *  bataille. */
export interface JetDActivite { issue: IssueDeTest; roll: number | null; faits?: readonly FaitDeBataille[] }

/** Le Test de l'Activité ; `undefined` : elle n'en a pas, ou se joue par son `flow`. PUR. */
const testDe = ({ resolution }: AResoudre) => (resolution?.kind === 'test' ? resolution.test : undefined);

/** Le Test au choix de l'Activité, ses voies et ce que le même jet confronte aussi ; `undefined` sans lui. PUR. */
export const testDeclare = (def: AResoudre) => {
  const test = testDe(def);
  return test && !('libre' in test) ? test : undefined;
};

/** Le Test à compétence libre de l'Activité ; `undefined` sans lui. PUR. EDOC 053 l.46 */
export const testLibre = (def: AResoudre) => {
  const test = testDe(def);
  return test && 'libre' in test ? test : undefined;
};

const CONDITIONS_DU_JET: ReadonlySet<Condition['kind']> = new Set<Condition['kind']>(['always', 'slThreshold', 'maladresse', 'double', 'testReussi', 'deDuTest', 'faitDeBataille']);

/** La Condition ne lit-elle que le jet de l'Activité et les faits de sa Scène. PUR. */
function seLitAuJet(condition: Condition): boolean {
  let auJet = true;
  walkConditionLeaves(condition, (c) => { auJet &&= CONDITIONS_DU_JET.has(c.kind) && !(c.kind === 'slThreshold' && (c.de !== undefined || typeof c.value === 'object')); });
  return auJet;
}

/** Ce que porte un nœud et que seule la boucle lit : une de ses feuilles, ou une Condition sur le d100 ou la Scène. */
const propreALaBoucle = (n: FlowDeBoucle): boolean =>
  (n.kind === 'effet' ? !isEffectOp(n.effet) : conditionsDuNoeud(n).some((condition) => {
    let propre = false;
    walkConditionLeaves(condition, (c) => { propre ||= c.kind === 'deDuTest' || c.kind === 'faitDeBataille'; });
    return propre;
  }));

/** Les chemins des nœuds de `resolution` que sa boucle seule lit (`propreALaBoucle`), placés où elle ne les lit pas : hors des séquences et
 *  des `si` jugés au jet. PUR. */
export function horsDeSaBoucle(resolution: ResolutionDActivite): CheminDeFlow[] {
  const fautifs: CheminDeFlow[] = [];
  parcourirLesBranches(resolution, (n, chemin) => {
    if (n.kind === 'sequence' || n.kind === 'effet' || (n.kind === 'si' && seLitAuJet(n.condition))) return undefined;
    walkFlow(n, (sous, suite) => { if (propreALaBoucle(sous)) fautifs.push(suite); }, chemin);
    return 'ignorer';
  });
  return fautifs;
}

/** Le nœud ne porte rien que sa boucle seule lit : `runFlow` le joue. PUR. */
const seJoue = (f: FlowDeBoucle): f is Flow => walkFlow(f, (n) => (propreALaBoucle(n) ? 'stop' : undefined));

/** Ce que le jet donne à sa boucle. */
export interface IssueDActivite {
  /** Les ops du héros qui la tient, et celles du bateau de sa compagnie (Lustria 83 l.96). */
  ops: GameOp[];
  auNavire: GameOp[];
  /** L'issue de portée Étape. */
  etape?: StageOutcome;
  /** Ce qu'elle pèse sur la bataille, et les Scènes qu'elle lui impose. */
  bataille: BattleOutcome[];
  scenes: string[];
  /** Le reste, que `runFlow` joue : ce qui vise le groupe, lit l'état de la partie, ou demande un choix ou un second Test. */
  suites: Flow[];
}

/** L'issue du jet `jet` de l'Activité `def` : la branche de son Test, ses `si` jugés au jet. Sans Test, la branche unique. PUR. */
export function issueDActivite(def: AResoudre, jet: JetDActivite, cat: Catalogue = catalogueDuProcessus()): IssueDActivite {
  const out: IssueDActivite = { ops: [], auNavire: [], bataille: [], scenes: [], suites: [] };
  const lire = (n: FlowDeBoucle): void => {
    if (n.kind === 'sequence') return n.etapes.forEach(lire);
    if (n.kind === 'si' && seLitAuJet(n.condition)) {
      const suivi = auJet(n.condition, jet, cat) ? n.alors : n.sinon;
      return suivi && lire(suivi);
    }
    if (n.kind === 'effet') {
      const { effet } = n;
      switch (effet.type) {
        case 'compterALEtape': out.etape = effet.issue; return;
        case 'peserSurLaBataille': out.bataille.push(effet); return;
        case 'enchainerLesScenes': out.scenes.push(...effet.scenes); return;
        case 'ops':
          if (effet.on === 'heros') return void out.ops.push(...effet.ops);
          if (effet.on === 'navire') return void out.auNavire.push(...effet.ops);
      }
    }
    if (seJoue(n)) out.suites.push(n);
  };
  const branche = brancheDuJet(def, jet.issue);
  if (branche) lire(branche);
  return out;
}

/** La Condition `condition`, qui ne lit que le jet (`seLitAuJet`), tient-elle à lui ? PUR. */
const auJet = (condition: Condition, { issue, roll, faits = [] }: JetDActivite, cat: Catalogue): boolean =>
  evalCondition(condition, { flags: {}, gameTime: 0, issue, jetDActivite: { roll, faits } }, cat);

/** La branche que l'issue `issue` ouvre à l'Activité ; la seule, sans Test. PUR. */
function brancheDuJet({ resolution }: AResoudre, issue: IssueDeTest): FlowDeBoucle | undefined {
  return resolution?.kind === 'test' ? resolution[issue.reussi ? 'reussite' : 'echec'] : resolution;
}

/** Le Flow que le jet `jet` de l'ouvrage ou de l'artefact `def` fait jouer d'un trait : sa branche, ses `si` jugés au jet, et ce que
 *  subissent ses `createurs`, chacun à son tour ; `undefined` : rien. PUR. ADE II 21 l.104-115 ; VDM 75 l.280-282 */
export function flowDeLOuvrage(def: AResoudre, jet: JetDActivite, createurs: readonly string[], cat: Catalogue): Flow | undefined {
  const branche = brancheDuJet(def, jet.issue);
  if (!branche) return undefined;
  const joue = reecrireFlow(branche, (n): FlowDeBoucle => {
    if (n.kind === 'si' && seLitAuJet(n.condition)) return (auJet(n.condition, jet, cat) ? n.alors : n.sinon) ?? { kind: 'sequence', etapes: [] };
    if (n.kind !== 'effet' || n.effet.type !== 'surLesCreateurs') return n;
    const { ops } = n.effet;
    return { kind: 'sequence', etapes: createurs.map((heroId) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId, ops } })) };
  });
  const muet = walkFlow(joue, (n) => (n.kind === 'sequence' ? undefined : 'stop'));
  return !muet && seJoue(joue) ? joue : undefined;
}

/** L'issue d'une réussite sans marge, ce que la donnée annonce avant tout jet. PUR. */
export const issueAnnoncee = (def: AResoudre, cat: Catalogue = catalogueDuProcessus()): IssueDActivite =>
  issueDActivite(def, { issue: issueDeTest(ECHEC_SANS_JET, { gagne: true, net: 0 }, cat), roll: null }, cat);

/** Un DR que nul palier ne borne. */
const DR_DU_PIRE = -100;

/** L'issue du pire échec de l'Activité, hors Maladresse. PUR. DSLF 118 l.23, l.49 */
export const pireIssue = (def: AResoudre, cat: Catalogue = catalogueDuProcessus()): IssueDActivite =>
  issueDActivite(def, { issue: issueDeTest(ECHEC_SANS_JET, { gagne: false, net: DR_DU_PIRE }, cat), roll: null }, cat);

/** Le fait que dit le `sinon` d'un fait ; `null` : aucun ne le nomme. ADE II 29 l.99, l.116 */
const CONTRAIRE: Record<FaitDeBataille, FaitDeBataille | null> = {
  combatWon: 'combatLost', combatLost: 'combatWon', intervention: 'noIntervention', noIntervention: 'intervention', generalDown: null,
};

/** Une feuille d'une résolution, son chemin, et le fait de la Scène qui l'ouvre, le plus proche d'elle. */
export interface FeuilleDeResolution { effet: FeuilleDeBoucle | EffectOp; sur: CheminDeFlow; fait?: FaitDeBataille }

/** Les feuilles de `resolution`, à quelque profondeur ; aucune sans elle. PUR. */
export function feuillesDeLaResolution(resolution: ResolutionDActivite | undefined): FeuilleDeResolution[] {
  const feuilles: FeuilleDeResolution[] = [];
  const ouvertes: { fait: FaitDeBataille | null; branche: string }[] = [];
  parcourirLesBranches(resolution, (n, chemin) => {
    if (n.kind === 'si' && n.condition.kind === 'faitDeBataille') ouvertes.push(
      { fait: n.condition.fait, branche: [...chemin, 'alors'].join('.') }, { fait: CONTRAIRE[n.condition.fait], branche: [...chemin, 'sinon'].join('.') });
    if (n.kind !== 'effet') return;
    const fait = ouvertes.filter(({ branche }) => `${chemin.join('.')}.`.startsWith(`${branche}.`)).pop()?.fait;
    feuilles.push({ effet: n.effet, sur: [...chemin, 'effet'], ...(fait ? { fait } : {}) });
  });
  return feuilles;
}

/** Visite les branches de `resolution` (`walkFlow`), le chemin de chaque nœud pris à sa racine. PUR. */
function parcourirLesBranches(resolution: ResolutionDActivite | undefined, visit: (n: FlowDeBoucle, chemin: CheminDeFlow) => void | 'ignorer'): void {
  if (!resolution) return;
  const branches: readonly [CheminDeFlow, FlowDeBoucle][] = resolution.kind === 'test' ? [[['reussite'], resolution.reussite], [['echec'], resolution.echec]] : [[[], resolution]];
  for (const [sur, branche] of branches) walkFlow(branche, visit, sur);
}

const TRAVAUX_DE_MER = { commerceDOpportunite: true, cartographierLaMer: true, entrainerLEquipage: true, entretenirLeNavire: true } as const satisfies Record<TravailDeMer['type'], true>;

/** La feuille `effet` est-elle un travail de mer (`TRAVAUX_DE_MER`) ? PUR. */
export const estTravailDeMer = (effet: EffectOp | FeuilleDeBoucle): effet is TravailDeMer => effet.type in TRAVAUX_DE_MER;

/** Le travail de mer que joue l'Activité ; `undefined` : aucun. PUR. MDG 80 */
export const travailDeMer = ({ resolution }: AResoudre): TravailDeMer | undefined =>
  feuillesDeLaResolution(resolution).map(({ effet }) => effet).find(estTravailDeMer);
