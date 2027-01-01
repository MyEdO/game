import type { opJaugeDe } from './opJauge';
import type { z } from 'zod';
import type { EffectOp, Flow } from '../../../../engine/flowCore';
import type { modDesActivitesSchema, modDesBlessuresPassifSchema, modDeMouvementPassifSchema } from '../modsDuPorteur';
import type {
  ChampReserveDeclare,
  ChampAChoixDeclare,
  FormeDePayload,
  PayloadDeclare,
  ciblePsyExecutee,
  posePsyExecutee,
  FORMES_DE_LA_JAUGE_DU_GROUPE,
  suspensionDeTalentsPassiveSchema,
  CoutDuChoix,
} from './valeursDOp';
import type { DeclarationsDOps, DeclarationsDuNavire } from './declarationsRecursives';
import type { effetDOperations } from './feuilleDOperations';
import type { LienDesHerosVises, LienDuNavire, PASSIFS_D_OP, FLOW_D_OP, FLOW_DE_SCENE_D_OP, DECLENCHE_D_OP, DECLENCHE_D_UN_EFFET_ACTIF } from './renvoisDesOps';
import type { LienRecursif, conditionSchema } from './conditions';
import type { Regimes, NomsDesClasses, OpsRefusees, REGIMES_DE_SCENE, REGIMES_DE_MANOEUVRE, REGIMES_DES_EFFETS_DECLENCHES } from './regimes';
import type {
  OpAQuantiteFigee,
  QUANTITES_FIGEES,
  ArbreDeFlow,
  NoeudsCommuns,
  NoeudsDeScene,
  DeclarationAuRegime,
  NoeudsDe,
  effetDeclencheSur,
} from './fabrique';
import type { inversionPassiveSchema, flowTestAJeteurSchema, flowTestAVoiesSchema, flowTestDeSceneSchema, Opposition } from './tests';
import type { AuPeche, REGIMES_DU_WALKER } from './familles';

type CleDUnChamp<O extends string, C> = `${O}.${C & string}`;
export type RegimeDuChamp<R, K> = K extends keyof R ? R[K] : undefined;

type ChampAdmis<V, R, K> = V extends ChampReserveDeclare
  ? 'admis' extends RegimeDuChamp<R, K> ? true : false
  : true;

type NoeudDUnChampDeclare<V, R, K> =
  V extends ChampReserveDeclare<infer N> ? N :
  V extends ChampAChoixDeclare
    ? 'specOuChoixFacultatifs' extends RegimeDuChamp<R, K> ? ReturnType<V['ouvrir']> : ReturnType<V['fermer']>
    : V;

type FormeFermee<O extends string, S extends FormeDePayload, R> = {
  [C in keyof S as ChampAdmis<S[C], R, CleDUnChamp<O, C>> extends true ? C : never]:
  NoeudDUnChampDeclare<S[C], R, CleDUnChamp<O, C>>;
};
export type SchemaDuPayload<O extends string, D, R> =
  D extends PayloadDeclare<infer S> ? z.ZodObject<FormeFermee<O, S, R>> : D;

type ChampsDeToutesLesBranches<S> = S extends unknown ? keyof S : never;
type AlternativesStrictes<S, T = S> = S extends T ? S & { [K in Exclude<ChampsDeToutesLesBranches<T>, keyof S>]?: never } : never;

type SortiesDOps<R> = {
  [K in keyof DeclarationsDOps]: AlternativesStrictes<z.output<SchemaDuPayload<K, DeclarationsDOps[K], R>>>;
};

type ChampDOp<V, A extends boolean> =
  V extends LienRecursif[] ? (A extends true ? GameOpAuteur : GameOp)[] :
  V extends LienDesHerosVises[] ? (A extends true ? GameOpDesHerosVisesAuteur : GameOp)[] :
  V extends LienDuNavire[] ? (A extends true ? GameOpDeSceneAuteur : GameOp)[] :
  V extends typeof PASSIFS_D_OP ? (A extends true ? PassifAuteur : OpPassive)[] :
  V extends typeof FLOW_D_OP ? (A extends true ? FlowAuteur : Flow<EffectOp>) :
  V extends typeof FLOW_DE_SCENE_D_OP ? (A extends true ? FlowDeSceneAuteur : Flow<EffectOp>) :
  V extends typeof DECLENCHE_D_OP[] ? (A extends true ? EffetDeclencheAuteur : EffetDeclencheMoteur)[] :
  V extends typeof DECLENCHE_D_UN_EFFET_ACTIF[] ? (A extends true ? EffetDeclencheDUnEffetActifAuteur : EffetDeclencheMoteur)[] :
  V extends { ops: LienRecursif[] | LienDuNavire[] }[] ? FermerOp<V[number], A>[] :
  V extends { puis: LienDesHerosVises[] } | { ops: LienDesHerosVises[] } | { echec: LienRecursif[] } | { effects: typeof FLOW_D_OP } | { atteint: typeof FLOW_D_OP } | { mouvements: { id: string } } ? FermerOp<V, A> :
  'deuxSens' extends keyof V ? FermerOp<V, A> :
  'auxRoundsAjoutes' extends keyof V ? FermerOp<V, A> :
  'mouvements' extends keyof V ? FermerOp<V, A> : V;

type FermerOp<S, A extends boolean> = { [K in keyof S]: ChampDOp<S[K], A> };
type OpAvecCibleExecutee<S> = { [K in keyof S]: K extends 'target' ? z.output<typeof ciblePsyExecutee> | undefined : S[K] };
type OpPosePsy = z.output<typeof posePsyExecutee>;

type ChargeDOp = SortiesDOps<Regimes>[Exclude<keyof DeclarationsDOps, 'beginPsych' | 'grantPsychTrait' | 'removePsychTrait'>];
type ChargePsyExecutee = OpPosePsy | OpAvecCibleExecutee<SortiesDOps<Regimes>['grantPsychTrait' | 'removePsychTrait']>;

type OpJaugeDuConteneur = AlternativesStrictes<z.output<ReturnType<typeof opJaugeDe<undefined>>> | z.output<(typeof FORMES_DE_LA_JAUGE_DU_GROUPE)[number]>>;

/** Sortie des charges strictes et des formes de Cible construites à l’exécution, et l'op `jauge` d'une feuille du navire ou du groupe. */
export type GameOp = FermerOp<ChargeDOp, false> | OpJaugeDuConteneur | ChargePsyExecutee | ModPassifDesActivites | SuspensionDeTalentsPassive | InversionPassive;

type ModDesBlessures = Extract<SortiesDOps<Regimes>['attrMod'], { attr: 'wounds' }>;
export type ChargePassiveDesBlessures = z.output<typeof modDesBlessuresPassifSchema>;
type ModPassifDesBlessures = ChargePassiveDesBlessures & { auTotal?: never };
type ModPassifDesActivites = z.output<typeof modDesActivitesSchema> & { auTotal?: never; pourLaProchaineAventure?: never };
export type ModDeMouvementPassif = z.output<typeof modDeMouvementPassifSchema>;
/** L'op `O` d'une liste passive : ses quantités en nombre (`QUANTITES_FIGEES`). */
export type AQuantiteFigee<O> = O extends { op: infer N extends OpAQuantiteFigee }
  ? { [K in keyof O]: K extends keyof (typeof QUANTITES_FIGEES)[N] ? Extract<O[K], number | undefined> : O[K] }
  : O;
export type SuspensionDeTalentsPassive = z.output<typeof suspensionDeTalentsPassiveSchema> & { durationDays?: never; penitences?: never; sansEcheance?: never };
/** Les champs que seule porte l'inversion exécutée. */
type ChampsDuJetonExecute = Exclude<keyof SortiesDOps<Regimes>['grantReverseToken'], keyof z.output<typeof inversionPassiveSchema>>;
export type PassifDInversion = z.output<typeof inversionPassiveSchema>;
export type InversionPassive = PassifDInversion & { [K in ChampsDuJetonExecute]?: never };
type ChargesAScission = ModDesBlessures | SortiesDOps<Regimes>['moveMod' | 'suppressTalents' | 'grantReverseToken'];
/** Les charges que seule une feuille de scène joue, un sort aussi pour la météo : aucun passif (`gameOpPassif`) ni aucune
 *  liste d'auteur hors de leurs familles (`GameOpAuteur`) ne les porte. #5663 ; TOS 28 l.164 */
type ChargesDeScene = { op: NomsDesClasses['opsDuNavire' | 'critiquesDeCoque' | 'meteos' | 'attaquesSubies'] };
/** Les charges qu'aucune liste passive ne porte, à tout régime (`construire`) : celles de scène, l'op différée et la
 *  zone. #5663 #5676 */
export type ChargesHorsDesPassifs = ChargesDeScene | { op: NomsDesClasses['opsDifferees' | 'zones' | 'reparations' | 'alterations'] };
export type OpPassive = AQuantiteFigee<FermerOp<Exclude<ChargeDOp, ChargesAScission | ChargesHorsDesPassifs>, false>> | ChargePsyExecutee | ModPassifDesBlessures | ModPassifDesActivites | ModDeMouvementPassif | SuspensionDeTalentsPassive | InversionPassive;

/** L'op d'auteur de la feuille de scène, des Flows que `runFlow` joue et des listes qu'une feuille du navire joue en
 *  place : toutes les charges, hors des marqueurs de combat qu'aucune famille d'auteur n'admet. Hors d'elles
 *  (`GameOpAuteur`), une op de navire ni `attaquesSubies` ne s'écrit. #5663 #5676 */
type GameOpDeToutesLesCharges = Exclude<FermerOp<SortiesDOps<Record<never, never>>[keyof DeclarationsDOps], true>, { op: NomsDesClasses['marqueursDeCombat'] }>;
type ListesDuNavire = FermerOp<{ [K in keyof DeclarationsDuNavire]: AlternativesStrictes<z.output<DeclarationsDuNavire[K]>> }[keyof DeclarationsDuNavire], true>;
export type GameOpDeSceneAuteur = Exclude<GameOpDeToutesLesCharges, { op: keyof DeclarationsDuNavire | OpsRefusees<typeof REGIMES_DE_SCENE> }> | ListesDuNavire | OpJaugeDuConteneur;
/** L'op d'auteur des listes jouées une fois par héros visé (`REGIMES_DES_HEROS_VISES`) : ni charge de scène, ni op du
 *  groupe, ni différée, qu'aucune liste d'auteur hors d'elles ne joue (la différée d'un consommable :
 *  `FlowDeConsommableAuteur`), ni téléportation ni rebond, que seul le sort joue (sa famille, `mecaniqueDe`), ni `oups`, que
 *  seule la manœuvre joue (`REGIMES_DE_MANOEUVRE`), ni l'altération d'un objet, que seul le Sort qui le vise joue. #5663 #5676 #5698 #6255 */
export type GameOpDesHerosVisesAuteur = Exclude<GameOpDeToutesLesCharges, ChargesDeScene | { op: NomsDesClasses['opsDuGroupe' | 'opsDifferees' | 'teleportations' | 'rebonds' | 'oupsDeLAuteur' | 'alterations'] }>;
/** L'op d'auteur de toute autre liste hors des familles de scène : aucune op du monde. #5676 */
export type GameOpAuteur = Exclude<GameOpDesHerosVisesAuteur, { op: NomsDesClasses['opsDesHerosVises' | 'reparations'] }>;
/** Ce que la liste passive d'une `aura` admet de plus. TOS 28 l.133 ; LDB 40 l.80 */
export const REGIMES_DE_L_AURA = { 'grantPsychTrait.envers': 'admis', 'grantPsychTrait.auChoix': 'admis' } as const satisfies Regimes;
/** La liste passive de la famille fermée (`passifsDe()`), aucune classe à chemin restreint, ou celle d'une `aura`. */
export type PassifAuteur = AQuantiteFigee<Exclude<GameOpAuteur, ChargesAScission | { op: OpsRefusees<Record<never, never>> | 'grantPsychTrait' }>> | FermerOp<SortiesDOps<typeof REGIMES_DE_L_AURA>['grantPsychTrait'], true> | ChargePassiveDesBlessures | ModDeMouvementPassif | z.output<typeof inversionPassiveSchema>;
type SchemaDeFeuilleAuteur = ReturnType<typeof effetDOperations<z.ZodType<GameOpAuteur>>>;
type FeuilleAuteur = z.output<SchemaDeFeuilleAuteur>;
/** Le Flow d'auteur hors des familles de scène, au Test et aux nœuds les plus larges qu'une op y porte : ceux du walker de combat (`DU_WALKER`). LDB 43 l.289 */
export type FlowAuteur = ArbreDeFlow<FeuilleAuteur, z.output<typeof flowTestAJeteurSchema>, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsDe<typeof REGIMES_DU_WALKER>>;
type OpDiffereeAuteur = Extract<GameOpDeToutesLesCharges, { op: 'delayed' }>;
type FeuilleDeConsommableAuteur = z.output<ReturnType<typeof effetDOperations<z.ZodType<GameOpDesHerosVisesAuteur | OpDiffereeAuteur>>>>;
type OpDeManoeuvreAuteur = GameOpAuteur | Extract<GameOpDeToutesLesCharges, { op: 'teleport' | 'oups' | 'shipCritical' }> | z.output<SchemaDuPayload<'grantFreeAttack', DeclarationsDOps['grantFreeAttack'], typeof REGIMES_DE_MANOEUVRE>> | z.output<DeclarationAuRegime<'rollTable', DeclarationsDOps['rollTable'], typeof REGIMES_DE_MANOEUVRE>>
  | z.output<SchemaDuPayload<'avancerLaCoque', DeclarationsDOps['avancerLaCoque'], typeof REGIMES_DE_MANOEUVRE>>;
type FeuilleDeManoeuvreAuteur = z.output<ReturnType<typeof effetDOperations<z.ZodType<OpDeManoeuvreAuteur>>>>;
export type FlowDeManoeuvreAuteur = ArbreDeFlow<FeuilleDeManoeuvreAuteur, z.output<typeof flowTestAJeteurSchema>, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsDe<typeof REGIMES_DE_MANOEUVRE>>;
export type FlowDeConsommableAuteur = ArbreDeFlow<FeuilleDeConsommableAuteur, z.output<typeof flowTestAVoiesSchema>, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsCommuns>;
type FeuilleDeSceneAuteur = z.output<ReturnType<typeof effetDOperations<z.ZodType<GameOpDeSceneAuteur>>>>;
/** Le Test de flux d'une famille du monde ou de la scène, la sortie la plus large de l'arbre (`arbreDeFlow`). */
export type TestDeFluxLePlusLarge = Omit<z.output<typeof flowTestDeSceneSchema>, 'opposed'> & Pick<z.output<typeof flowTestAJeteurSchema>, 'jeteur' | 'deImpose' | 'parLaMonture' | 'parLeBord' | 'contre' | 'value' | 'parPion'> & { opposed?: Opposition };
export type FlowDeSceneAuteur = ArbreDeFlow<FeuilleDeSceneAuteur, TestDeFluxLePlusLarge, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsDeScene>;
/** Le Flow d'auteur d'un effet déclenché que `figerLEvenement` relève : son `testMod` et son `grantPsychTrait` y lisent les Groupes adverses. GMB 23 l.23 ; HEPG 49 l.45 */
type OpDeclencheeAuteur = Exclude<GameOpAuteur, { op: OpFigee | 'jauge' | 'rollTable' }> | FermerOp<SortiesDOps<Pick<typeof REGIMES_DES_EFFETS_DECLENCHES, 'testMod.groupesAdverses' | 'grantPsychTrait.groupeAdverse' | 'grantPsychTrait.remplacant'>>[OpFigee], true> | Extract<GameOpDeToutesLesCharges, { op: NomsDesClasses['opsDuNavire'] }> | Exclude<ListesDuNavire, { op: 'rollTable' }> | z.output<DeclarationAuRegime<'rollTable', DeclarationsDOps['rollTable'], typeof REGIMES_DES_EFFETS_DECLENCHES>> | OpJaugeDuConteneur;
type OpFigee = 'testMod' | 'grantPsychTrait';
type FeuilleDeclencheeAuteur = z.output<ReturnType<typeof effetDOperations<z.ZodType<OpDeclencheeAuteur>>>>;
type FlowDeclencheAuteur = ArbreDeFlow<FeuilleDeclencheeAuteur, z.output<typeof flowTestAJeteurSchema>, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsDe<typeof REGIMES_DES_EFFETS_DECLENCHES>>;
export type SchemaDEffetDeclencheAuteur = ReturnType<typeof effetDeclencheSur<z.ZodType<FlowDeclencheAuteur>>>;
export type SchemaDEffetDeclencheHorsSourcesAuteur = ReturnType<typeof effetDeclencheSur<z.ZodType<FlowAuteur>>>;
export type EffetDeclencheAuteur = z.output<SchemaDEffetDeclencheAuteur>;
/** L'effet déclenché que porte un effet actif (op `effetsDeclenches`), ses ops ouvertes à celles du monde. DSLF 022 l.48 */
type OpDUnEffetActifAuteur = OpDeclencheeAuteur | Extract<GameOpDesHerosVisesAuteur, { op: NomsDesClasses['opsDesHerosVises'] }>;
type FeuilleDUnEffetActifAuteur = z.output<ReturnType<typeof effetDOperations<z.ZodType<OpDUnEffetActifAuteur>>>>;
type FlowDUnEffetActifAuteur = ArbreDeFlow<FeuilleDUnEffetActifAuteur, z.output<typeof flowTestAJeteurSchema>, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsDe<typeof REGIMES_DES_EFFETS_DECLENCHES>>;
export type EffetDeclencheDUnEffetActifAuteur = z.output<ReturnType<typeof effetDeclencheSur<z.ZodType<FlowDUnEffetActifAuteur>>>>;
/** L'effet déclenché que pose une op au dialecte du Péché (`EFFETS_POSES_AU_PECHE`), ses ops à ce dialecte. LDB 40 l.82 */
type FeuilleDeclencheeAuPeche = z.output<ReturnType<typeof effetDOperations<z.ZodType<AuPeche<OpDeclencheeAuteur>>>>>;
type FlowDeclencheAuPeche = ArbreDeFlow<FeuilleDeclencheeAuPeche, z.output<typeof flowTestAJeteurSchema>, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsDe<typeof REGIMES_DES_EFFETS_DECLENCHES>>;
export type EffetDeclencheAuPeche = z.output<ReturnType<typeof effetDeclencheSur<z.ZodType<FlowDeclencheAuPeche>>>>;
export type EffetDeclencheMoteur = z.output<ReturnType<typeof effetDeclencheSur<z.ZodType<Flow<EffectOp>>>>>;
