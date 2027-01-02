import type {
  Difficulty,
  EffectSource,
  LigneDeDR,
  TestDAgir,
} from '../../engine/types';
import type { CascadeSecondRead, CascadeStep } from './cascade';
import type { BuiltCascadeStep } from '../stepBrand';
import type { OpposedFreeze } from './gels';
import type { IdDeCompagnie } from '../designations';
import type { EscaladeEnAttente } from '../monde/climbMove';
import type { ModeDeMarche } from '../etalDuMarchand';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { OpsCtxGele } from '../../engine/ops/contexte';
import type { CibleMesuree } from '../../engine/tests';
import type { ModLine } from '../../engine/combat';
import type { PlayerText } from '../../i18n/playerText';
import type { AidantPossible, SupportDetail, TestDesigne } from '../../engine/skills';
import type { AidantDuTestEtendu } from './testEtendu';
import type { PorteurDuFlow } from './dialogue';
import type { RollBreakdown } from '../../engine/modeDeCombat';

/** La ligne d'un candidat à un cran de Soutien (`cranDuSoutien`) : sa valeur soutenue, sa ligne montée, et le Soutien
 *  qui l'a montée. #6561 */
export type LigneDuCran = {
  value: number;
  base: number;
  mods?: ModLine[];
  modsDR?: LigneDeDR[];
  support?: SupportDetail;
  /** La seconde lecture du Test combiné, soutenue au même cran ; `null` : ce candidat le jette en Test simple. LDB 12 l.206 ; LDB 10 l.354 */
  second?: CascadeSecondRead | null;
} & Omit<CibleMesuree, 'forcee' | 'drDAvantage'>;

/** Ce qu'un candidat porte au jet, quelle que soit l'équipe : sa Difficulté, son outil, ce qu'il teste. */
type FicheDuCandidat = {
  id: string;
  difficulty: Difficulty;
  /** Son outil (uid) et les lignes de DR que l'outil ajoute à son Test raté (`lignesDuTestRateALObjet`). LDB 60 l.22, l.50, l.58 */
  itemUid?: string;
  drSiRate?: LigneDeDR[];
  /** Ce qu'il teste, la voie qu'il prend parmi les Tests au choix. */
  teste?: TestDesigne;
};

/** Un membre qui peut jeter un Test de groupe, tel que la porte (`jetDeGroupe.candidatsDuTest`) l'a précalculé : sa chance
 *  et sa valeur seule, ses aidants éligibles, sa ligne à chaque cran de Soutien et, au Test étendu, celle de chaque aidant
 *  qui jette avec lui. Les participants que les joueurs retiennent (réglage `participants`) en composent le jet sans
 *  recalcul (`composerLeJet`). LDB 12 l.187-200 ; CRB 076 l.115 ; #6561 */
export type CandidatDuTest = FicheDuCandidat & {
  chance: number;
  valeur: number;
  eligibles: AidantPossible[];
  lignes: LigneDuCran[];
  aidants?: AidantDuTestEtendu[];
  /** Le nombre d'aidants au plus que la règle du Test admet (`OptionsDuGroupe.aidantsMax`), que la composition refuse au-delà. */
  aidantsMax?: number;
};

/** Le jet d'un Test de groupe que ses participants composent : la fiche de son jeteur, la ligne de son cran, son Soutien
 *  réécrit sur les aidants retenus, ou ceux qui jettent avec lui au Test étendu. #6561 */
export type JetDuGroupe = FicheDuCandidat & LigneDuCran & { aidants?: AidantDuTestEtendu[] };

/** Les branches d'un Test combiné dont une seule lecture réussit, la première ou la seconde (`suiteDuTest`, `noyau/testCombine.ts`). LDB 12 l.206 */
export interface BranchesPartielles { premiereSeule?: Flow; secondeSeule?: Flow }

/** Ce que joue le Test de scène de l'étape `testDeScene` une fois son dé validé : ses branches, le vocabulaire qu'elles
 *  parlent et ce que son issue fait d'autre. */
export interface TestDeScene extends BranchesPartielles {
  /** Les branches du Test, celles du nœud `test` du Flow. */
  onSuccess: Flow;
  onFailure: Flow;
  /** Le héros qui porte le Flow du Test (`runFlow`) et sa rangée : ses branches se jouent portées par lui. */
  porteur?: PorteurDuFlow;
  /** Test SUBI (`routeTriggeredTest`) : ses branches parlent `target`/`caster` et se jouent par `reprendreTestSubi`, sur le
   *  jeteur. Le contexte gelé de l'effet (`gelerOpsCtx`), `casterId` = le lanceur quand il DIFFÈRE du sujet. Un contexte par
   *  référence (`OPS_CTX_PAR_REFERENCE` : `hull`, `crew`) passe par `bandeTriggeredTest`, qui le tient au site. */
  subi?: Partial<OpsCtxGele> & { casterId?: string };
  /** Action de COMBAT « cumuler l'Avantage » : sur RÉUSSITE, +1 Avantage au combattant `combatantId`, plafonné à `cap` ;
   *  l'Action est consommée, réussi ou non. LDB 09 l.303-306 */
  combatAdvantage?: { combatantId: string; cap: number };
  escalade?: EscaladeEnAttente;
}
/** Le Test réussi que des gardes (`testDAgir.avantUnTest`) retiennent : son étape, et les gardes qui restent à passer. VDM 75 l.211 */
export interface TestRetenu { etape: CascadeStep; gardes: GardeDeTest[] }
/** L'étape d'un acteur qui attend le jet de son adversaire, et l'opposition à laquelle ce jet manque. LDB 12 l.160 */
export interface TestOpposeEnAttente { etape: BuiltCascadeStep; opposition: Omit<OpposedFreeze, 'aT'> }
/** Une garde qu'un effet met devant le Test de `porteur`, l'effet qui l'exige. VDM 75 l.86, l.211, l.391 */
export type GardeDeTest = Pick<TestDAgir, 'test'> & { porteur: string; label: string; source?: EffectSource };
/** La réaction de Porte-bouclier, `AA 86 l.79`. */
export type ReactionDeBouclier = 'degats' | 'repousser';

/** Ce que le Marchandage négocie : les prix d'un marchand (achat ou vente, LDB 59 l.43), ou un billet de passage
 *  (EDO 09 l.65), avec le titre de son étape (`ouvrirMarchandage`), où son application fige l'issue ; `compagnie` : celle qui prend le billet, `vendeur` : le preset de qui le vend. */
export type ContrepartieDeMarchandage = { titre: PlayerText } & (
  | { kind: 'marchand'; mode: ModeDeMarche }
  | { kind: 'billet'; compagnie: IdDeCompagnie; routeId: string; vehicule: string; depuis: string; vendeur?: string }
);

/** L'opposant d'un Marchandage, résolu à l'ouverture : son nom et sa valeur de Marchandage NUE (grandeur du départage,
 *  LDB 12 l.160). */
export interface OpposantDeMarchandage {
  label: PlayerText;
  valeur: number;
}

/** Le jet `detail` que `qui` a déjà fait. */
export interface JetSubi { qui: string; detail: RollBreakdown }
