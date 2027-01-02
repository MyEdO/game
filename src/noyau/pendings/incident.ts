import type { Weapon } from '../../engine/types';
import type { SuiteDeCorruption } from '../../engine/corruption';

/** Charge SÉRIALISABLE d'une étape de garde (`etapesATable.gardeDeDeuxJets`) : la déclaration de l'étape doublée, à table
 *  ou à dé nu, sans dé posé, et les deux jets tirés au montage. MSRC 61 l.181 ; CRB 021 l.141 */
export type PendingDeuxJets =
  | { etape: import('../etapesATable').TableSpec; jets: import('../etapesATable').DeuxJets }
  | { etape: import('../etapesSansTest').DieStepSpec; jets: import('../etapesATable').DeuxDes };
/** Charge SÉRIALISABLE d'une étape de dés d'une ligne de DR (`cascade.devancerDesDes`) : le Test jeté `etape`, sa ligne de
 *  rang `ligne`, à sa rangée `rangee` d'une bande. EDO 21 l.25 */
export interface PendingTestRetenu { etape: import('./cascade').CascadeStep; ligne: number; rangee?: string }
/** La colonne du Tableau de Corruption de chaque nature de mutation qu'une source désigne. EDOC 095 l.13 */
export type ColonnesDeMutation = NonNullable<NonNullable<import('../../data').CareerData['mutationALEntreeDeNiveau']>['colonnes']>;
/** Contexte SÉRIALISABLE des tirages CHAÎNÉS d'une mutation de Corruption (#942 L5, LDB 19 l.73-83) :
 *  nature (corps ou esprit) → Tableau de Corruption → sous-table éventuelle (« Tête bestiale », EDOC 084).
 *  `tableId` = la table de CETTE étape (absent sur l'étape de nature). */
export interface PendingMutationStep extends SuiteDeCorruption {
  heroId: string;
  /** La colonne de la table de chaque nature qu'elle désigne (`applyMutation`). EDOC 095 l.13 */
  colonnes?: ColonnesDeMutation;
  tableId?: string;
  /** La mutation atteinte et le dé de sa rangée, aucun quand elle vient sans dé, quand ses Cibles se tirent avant l'attache.
   *  EDOC 084 l.166, l.183 ; SYL 35 l.97 */
  ligne?: { id: string; roll?: number };
  /** Les Cibles déjà tirées pour cette mutation (`tablesDeCiblesDe`). EDOC 084 l.166, l.183 */
  cibles?: string[];
}
/** Contexte SÉRIALISABLE d'un tirage d'Incantation Imparfaite / Colère des dieux resté À POSER
 *  (#942 L6, LDB 46 / LDB 40) : la sévérité DÉCIDE la table (`miscastTableId`). Le +10 par Point de Péché est le
 *  modificateur VIVANT de la table (`TableStepDef.modVivant`, lu à l'instant du jet), sauf la Colère d'un Test dont l'issue a
 *  pu changer le Péché (`peche`), et l'expiation de LDB 40 l.46 décrémente la valeur
 *  VIVANTE au dénouement. */
export interface PendingMiscastStep {
  casterId: string;
  severity: import('../../engine/miscast').MiscastSeverity;
  /** Le Sort incanté ou focalisé : son Domaine résout les rangées à `domainTable`, ses ops le nomment
   *  (`OpsCtx.sortDuContrecoup`). VDM 10 l.239 ; CRB 070 l.193, l.208 */
  sort?: string;
  /** L'uid du grimoire où ce Sort est lu (`SortJoue.grimoire`). VDM 10 l.262 ; VDM 76 l.36 */
  grimoire?: string;
  /** Le Sort que le lanceur subit au lieu de tirer sur la table (`SpellData.imparfaite`). TOS 28 l.33 */
  sortSubi?: { id: string };
  /** Modificateur du jet, sauf des relances. CRB 070 l.63, l.184 */
  mod?: number;
  /** La table du Domaine, tirée à la place de la Mineure et de la Majeure (`contrecoup.imparfaites`). TT 11 l.23 */
  table?: string;
  /** Le DR du Test dont naît l'Imparfaite. TT 11 l.71 */
  dr?: number;
  /** Le naturel imposé : l'excès au-delà de 100 d'une mineure reporté sur la majeure. CRB 070 l.184 */
  jetImpose?: number;
  /** Le lanceur garde ce tirage, qu'une relance gratuite lui offrait de refaire (`imparfaiteARelancer`). HEPG 40 l.11 */
  tirageGarde?: true;
  /** Points de Corruption que chaque jet coûte au lanceur (`contrecoup.corruptionParTirage`). LDB 49 l.5 */
  corruptionParTirage?: number;
  /** Points de Corruption que le jet n'inflige pas au lanceur, sur ceux du jet d'abord, puis sur ceux de la rangée (`epargne`). TOS 27 l.33 */
  epargneDeCorruption?: number;
  /** Ceux qui subissent le tirage, le même pour tous ; absent : le lanceur seul. EDOC 100 l.7 */
  sujets?: string[];
  suppressReveal?: boolean;
  /** Le dé effectif à partir duquel l'étape, née d'une relance bornée, se relance sur la même table (`relance.relancerDes`). LDB 46 l.56 */
  relancerDes?: number;
  /** Les tables dont une relance de la lignée a levé le remplacement (`relance.sansRemplacement`), par id. EERC 022 l.48-60 */
  sansRemplacement?: readonly string[];
  /** Le jet le plus haut que le composant du lancement réduit, le jet gardé sur la table suivante. CRB 072 l.81 */
  composantJusqua?: number;
  /** La réduction du résultat est tranchée, ou sans prise sur ce jet : une relance, ou une majeure dégradée. CRB 021 l.342 */
  reductionTranchee?: true;
  /** CIBLES de l'incantation qui a déclenché le tirage : elles reçoivent les `targetOps` de la ligne
   *  (« vos cibles », LDB 40 l.64). Absent : tirage sans incantation ciblée. */
  targetIds?: string[];
  /** La divinité de la Prière dont l'incantation a déclenché la Colère (`diviniteDeLaPriere`), lue par ses ops
   *  (`OpsCtx.divinite`). Absente : le culte du lanceur. LDB 40 l.64 ; #6733 */
  divinite?: string;
  /** Les Points de Péché d'avant le Test de Prière qui appelle cette Colère ; absents : ceux du lanceur au tirage. LDB 40 l.46 */
  peche?: number;
  /** L'écrit à achever où le Sort `sort` s'inscrivait : l'Imparfaite ignorée l'inscrit, subie elle le détruit. VDM 74 l.27 */
  inscription?: { uid: string; sort: { id: string } };
}
/** Le choix d'un défenseur qui a obtenu un Critique en parant avec une arme Piège-lame face à une arme à lame : le Coup
 *  Critique, ou piéger la lame. LDB 62 l.276-278 ; LDB 14 l.3 ; CRB 086 l.270-272 */
export interface PendingBladeTrap {
  defenderId: string; // le défenseur piégeur
  attackerId: string; // l'adversaire dont la lame est visée
  weapon: Weapon; // la lame de l'attaquant
  parryWeaponUid: string; // l'arme Piège-lame du défenseur — résolue en NOM à l'affichage
  /** DR du Test de Corps à corps (défense) — ajouté au Test de Force. LDB 62 l.278 ; CRB 086 l.272 */
  defSL: number;
  /** d100 du jet de défense critique (localisation du Coup Critique si refusé). */
  roll: number;
}
