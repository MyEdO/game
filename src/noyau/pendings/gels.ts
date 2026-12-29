import type { IconId } from '../../data/schemas/icons';
import type { Difficulty, HitLocation, Weapon, EffectSource, LigneDeDR } from '../../engine/types';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { JetPourToucher } from '../../engine/items/armure';
import type { Pt } from '../monde/path';
import type { Dir8 } from '../../geometry/dir8';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../../engine/ops/contexte';
import type { IssuesSelonLaTaille } from '../../engine/size';
import type { TestResult, CeQueTeste } from '../../engine/tests';
import type { RollMask } from '../../engine/combat';
import type { ManoeuvreComposee } from '../../engine/creatureAttacks';
import type { IssueDeTest } from '../../engine/issueDeTest';
import type { IncantationDuProjectile } from '../../engine/magic';
import type { PlayerText } from '../../i18n/playerText';
import type { IncantationEnCours } from './incantation';
import type { AttaqueDue } from './attaque';
import type { QueueDuCoup } from './suiteDuCoup';
import type { ChargeDeChoc } from './fuite';

/** Jet ATTAQUANT FIGÉ d'une étape `testDeclenche` OPPOSÉE (Assommante : Force du porteur vs Résistance
 *  de la victime). Pré-jeté par `resolveFlowTest`, il voyage dans le `meta` (TestResult = pur-donnée,
 *  sérialisable/coop) et reste FIGÉ pendant que le défenseur (héros) influence SON jet ; chaque
 *  (re)résolution recalcule l'issue via `resolveOpposed(jetDéfenseur, aT)` — calque exact de `recover`. */
export interface OpposedFreeze {
  /** Jet COMPLET de l'attaquant (porteur), figé. */
  aT: TestResult;
  /** Le jet figé de l'attaquant envers chaque membre qui peut jeter ce Test de groupe, au même dé : `aT` devient celui du
   *  jeteur choisi (`poserLeJetDuGroupe`). Absent, le jeteur n'y change rien. LDB 21 l.19 ; #7489 */
  selonLeJeteur?: Readonly<Record<string, TestResult>>;
  /** Id de l'attaquant, porteur du jet figé (`JetDeTest.porteur`), quand il a une fiche — porte l'en-tête A→B
   *  (`VsHeader`). Absent pour un adversaire ABSTRAIT (table sans Combatant, ex. jeux de taverne contre la maison). */
  attackerId?: string;
  /** L'issue du Test figé se joue à la clôture de l'étape, après celle du jeteur : son producteur le déclare une fois.
   *  LDB 12 l.160 */
  issueDuFige?: true;
  /** Nom de l'attaquant (affichage de la ligne d'opposition) — tout producteur a un adversaire nommé. */
  attackerName: PlayerText;
  /** CE QUE TESTE l'attaquant, en STRUCTURE (Compétence, Caractéristique, ou Puissance d'une armée) : le libellé
   *  de sa ligne en est DÉRIVÉ par le rendu (`testSkillLabel`), jamais composé par le flux qui fige le jet —
   *  un flux déclare, le renderer écrit. */
  test?: CeQueTeste;
  /** Libellé AUTHORÉ du côté attaquant, quand aucune structure ne peut le porter : une alternative
   *  écrite en donnée (`FlowTest.opposed.attackerLabel`, « Force/Athlétisme ») ou le nom de la
   *  manœuvre affrontée. Lu en second, quand `test` ne rend rien. */
  attackerLabel?: string;
  /** Seul le siège MJ lit l'opposition (`FlowTest.opposed.auMJ`). LDB 43 l.299 */
  auMJ?: true;
  /** Bonus de DR ajouté au jet du DÉFENSEUR avant l'opposition (Piège-lame, LDB 62 l.280) — `FlowTest.
   *  opposed.bonusSL` figé : chaque (re)résolution oppose `def.sl + bonusSL` à `aT`. Absent/0 = Assommante. */
  bonusSL?: number;
  /** Les lignes de DR ajoutées au jet figé de l'attaquant, déjà comptées dans `aT` (`FlowTest.opposed.drBonusDeLAttaquant`). SWC 05 l.125 */
  modsDR?: LigneDeDR[];
  /** Difficulté DÉCLARÉE de l'opposition (LDB 12 l.166) — celle du pré-jet de l'attaquant, que sa ligne
   *  LIT ; le défenseur jette la sienne, résolue (`resoudreFlowTest`). Absente pour un freeze réhydraté
   *  sans elle. */
  difficulty?: Difficulty;
  /** Le DÉFENSEUR (le jeteur de CE Test) est le camp que le RAW nomme « vous », celui qui doit
   *  REMPORTER pour que la conséquence tombe (Piège-lame, LDB 62 l.280) — `FlowTest.opposed.
   *  defenderMustWin` figé. Absent : le jeteur RÉSISTE (Assommante, l.235). Lu aux SEULS cas d'égalité :
   *  parfaite (`opposedBranchSuccess`, LDB 12 l.160), et d'issues au `5e`, où il est l'initiateur (CRB 024 l.83). */
  defenderMustWin?: boolean;
  /** Test opposé SANS initiateur : à DR et issue égaux, ni camp ne l'emporte (`resolveOpposed`, `initiateur` nul), et le
   *  jet est un statu quo. CRB 033 l.29 ; M5 de #6968 */
  sansInitiateur?: boolean;
  /** Ce que la Taille impose à un Test opposé de Force (`issuesSelonLaTaille`), absent à Tailles égales. LDB 85 l.378 ;
   *  CRB 115 l.242 */
  selonLaTaille?: IssuesSelonLaTaille;
  /** Le masque de la ligne de l'attaquant une fois révélée (`'value'` : sa cible reste cachée, son dé et son DR se
   *  montrent) ; absent : la ligne entière se montre. */
  masque?: RollMask;
  /** Test opposé ÉTENDU (`FlowTest.opposed.drCible`) : le nœud que rejoue le Round suivant, et les cumuls des deux camps avant ce
   *  Round. LDB 12 l.160-174 */
  etendu?: { noeud: Extract<Flow, { kind: 'test' }>; cumuls: CumulsOpposes };
}

/** Les DR nets que chaque camp d'un Test opposé étendu a cumulés. LDB 12 l.160-174 */
export interface CumulsOpposes { attaquant: number; defenseur: number }

/** Ce qu'une RANGÉE lit du freeze pour trancher son issue (`stepOpposedFreeze` → `opposedCascadeRoll`) :
 *  le jet figé et les paramètres de verdict. L'identité/affichage de l'attaquant n'y entre pas. */
export type OpposedRowFreeze = Pick<OpposedFreeze, 'aT' | 'bonusSL' | 'defenderMustWin' | 'sansInitiateur' | 'selonLaTaille'>;
/** Contexte SÉRIALISABLE d'une DÉFENSE de manœuvre de ZONE (Souffle/Vomi/Regard/Étreinte/Langue, LDB 85)
 *  porté par une étape de cascade `defenseDeManoeuvre` : le héros ciblé JETTE sa réaction (Esquive/Initiative/
 *  Parade) opposée au jet d'attaquant FIGÉ (dans `meta.opposed.aT`), influençable (Chance/Résilience). À la
 *  validation, l'applier RE-oppose et applique les effets de la manœuvre figée (`def.effects`)
 *  avec la marge nette + `indice`/`spent` — SOURCE partagée avec le chemin silencieux (`applyManeuverEffects`).
 *  Tout est donnée sérialisable → snapshoté/transmis en coop, jamais de closure. */
export interface ManeuverDefenseFreeze {
  /** Créature attaquante (référent des effets/formules). */
  attackerId: string;
  /** La manœuvre telle que l'attaque la résout (composée avec son Type pour un Souffle, `souffleDuType`). */
  def: ManoeuvreComposee;
  /** Indice de la manœuvre (Dégâts = 4 + BF pour une arme naturelle, LDB 85). */
  indice: number;
  /** Avantage dépensé (marge des manœuvres à Avantage VARIABLE, ex. Regard +1 DR/Av, LDB 85 l.290). */
  spent: number;
  /** L'Incantation du Projectile magique que la manœuvre délivre (Sort Souffle). LDB 47 l.509 ; LDB 51 l.17 */
  projectile?: IncantationDuProjectile;
}
/** La touche d'une arme en jet, figée pour ceux qu'elle prend : l'arme effective, son jet pour toucher, la Localisation,
 *  l'issue du tir et la qualité au nom de laquelle elle blesse. EW 19 l.66 */
export interface ToucheDuJet {
  attaquantId: string;
  arme: Weapon;
  jet: JetPourToucher;
  location: HitLocation;
  qualite: string;
  issue: IssueDeTest;
}
/** Le Souffle d'un Sort dont l'étape `souffleDeSort` jette le Test : la cible au centre de sa zone, la manœuvre et l'Indice
 *  qu'il délivre (comme `ManeuverDefenseFreeze`), l'Incantation qui le porte. LDB 47 l.509 ; LDB 51 l.17 ; LDB 85 l.318 */
export interface SouffleDeSort extends Pick<ManeuverDefenseFreeze, 'def' | 'indice'> {
  passe: LaissezPasser;
  cible: string;
  projectile: IncantationDuProjectile;
}
/** L'incantation que retient un Test de contact, et ce qui l'a admise. LDB 46 l.105 */
export type LancerRetenu = IncantationEnCours & { passe: LaissezPasser };
/** Ce que l'adversaire d'un fuyard fait de son Attaque gratuite : la porter, y renoncer, ou y renoncer pour le poursuivre de
 *  plus près. LDB 15 l.63 ; AA 10 l.434 */
export type IssueDuCoupDeFuite = 'frapper' | 'laisser' | 'poursuivre';
/** Ce que devient un coup que la porte d'infraction ne laisse pas partir : il attend un choix ou un Test, ou il est perdu. LDB 40 l.25-31 ; LDB 41 l.76 */
export type SortDuCoup = 'attend' | 'perdu';
/** Le coup qu'un Test joué avant lui retient (étapes `protection`, `mainEnsanglantee` et `pointage`), par site de reprise : l'attaque
 *  déclarée `pa` ; le jet de l'attaque des deux armes ouverte (`CascadeStepMeta.coup`) ; une attaque de la série subie, les Tests `franchis` à sa reprise ; un Tir rapide de l'IA, les tireurs
 *  `faits` ; la 2ᵉ frappe de la machine au jet imposé `jet`, `premiere` le reste de l'après-coup de la 1ʳᵉ ; un projectile
 *  de la volée `queue` ; l'attaque gratuite `op` ; la frappe passive du défenseur, à l'après-coup `queue` ; le coup dans le dos de `fuyardId` ; la saisie au vol
 *  de l'arme `arme` que perd `porteurId` ; le guidage à `point` de l'impact de `zoneId` ; le départ du vortex `zoneId` vers `cap` ; le choix `choix` de qui dirige la zone `zoneId` ; le sort jeté
 *  (`CascadeStepMeta.incantation`), à la case `pose` de sa zone ; le renversement des créatures du chemin de `charge`. LDB 48 l.147 ; VDM 02 l.78 ; ADE II 04 l.287 ; LDB 41 l.142 ; AA 07 l.117 ; MDG 15 l.145 ; LDB 11 l.97-103 ; LDB 10 l.767-773 */
export type CoupRetenu =
  | { mode: 'declaration'; pa: AttaqueDue; title: string; icon: IconId; franchis?: ('protection')[] }
  | { mode: 'deuxArmes' }
  | { mode: 'serie'; franchis: ('protection' | 'main')[] }
  | { mode: 'tirRapide'; cibleId: string; faits: string[]; franchis: ('protection' | 'main')[] }
  | { mode: 'secondeFrappe'; offWeaponUid: string; jet: number; premiere: QueueDuCoup }
  | { mode: 'volee'; cibleId: string; queue: QueueDuCoup }
  | { mode: 'gratuite'; op: Extract<GameOp, { op: 'grantFreeAttack' }>; fa: FreeAttackFreeze; source?: EffectSource; jetDeLAuteur?: OpsCtx['jetDeLAuteur'] }
  | { mode: 'reaction'; queue: QueueDuCoup }
  | { mode: 'fuite'; fuyardId: string }
  | { mode: 'saisie'; porteurId: string; arme: Weapon }
  | { mode: 'impact'; zoneId: string; point: Pt }
  | { mode: 'vortex'; zoneId: string; cap: Dir8 }
  | { mode: 'vortexDirige'; zoneId: string; choix: string }
  | { mode: 'incantation'; pose?: Pt }
  | { mode: 'renversement'; charge: ChargeDeChoc };
/** Contexte SÉRIALISABLE d'une ATTAQUE GRATUITE de talent (op `grantFreeAttack`) porté par une étape de
 *  cascade : la CIBLE de la frappe (`targetId` — un TIERS : le chargeur pour Frappe réactive), le plafond
 *  /Round (`cap` = niveau du talent) et la `key` d'imputation (`freeAttacksThisRound`). Reconstruit l'`exec`
 *  impur de l'applier (la frappe est ouverte via `runCombatFlow` + `accorderLAttaqueGratuite`). */
export interface FreeAttackFreeze {
  targetId: string;
  cap: number;
  key: string;
  /** Le coup que l'attaque gratuite suit dans le même geste : l'arme qui l'a porté et sa touche. CRB 036 l.214 ;
   *  CRB 086 l.246 ; LDB 10 l.72 */
  apresLeCoup?: { armeUid?: string; touche: boolean };
  /** La prise que l'attaquant lâche sur la cible une fois la frappe appliquée (`SuiteDeCoup.lacherLaCible`). LDB 85 l.213 ;
   *  CRB 115 l.328 */
  lacherLaCible?: true;
  /** La cible, que l'auteur de la manœuvre a désignée, est à la portée de sa désignation. HEPG 30 l.33 */
  designee?: true;
  /** L'attaque répond à l'État que l'acteur vient de gagner : son choix est toujours une étape, qui se joue après le coup
   *  en cours, et l'acteur la porte même hors de combat, à chaque gain. DPG 21 l.97, l.99 */
  auGain?: true;
}
/** Les frappes qu'accorde une manœuvre : leur clé d'imputation, et leur désignation. #7491 */
export type FrappesDeManoeuvre = Pick<FreeAttackFreeze, 'key' | 'designee'>;
/** Contexte SÉRIALISABLE de la conséquence d'un Piège-lame (op `breakBlade`, ou `applyBladeTrap` sans Test) porté par une
 *  étape de cascade : l'attaquant désarmé (`attackerId`), la lame visée (`weaponUid`, uid universel) et le régime de la
 *  Qualité (`mode`). Tout est primitif → mirroir dans `meta.piegeALame` pour la voie cascade. LDB 62 l.280 ; CRB 086 l.272 */
export interface BladeTrapFreeze {
  attackerId: string;
  weaponUid: string;
  /** Le régime de la Qualité (`hasBladeTrap`) ; sous `arrachement`, les choix que le défenseur a faits avant la mutation :
   *  saisir la lame au vol (`saisie`), et la brisure que son Test de Force a obtenue (`brisure`). CRB 086 l.272 */
  mode: { regime: 'opposeDeForce' } | { regime: 'arrachement'; saisie: boolean; brisure: boolean };
}
