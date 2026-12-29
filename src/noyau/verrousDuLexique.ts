/** Les verrous du lexique : chaque nom du noyau s'y prend, à la compilation. */
import type { ClesDeLUnion, MotDuLexique, Mots, Segments, Verrou, VerrouDeLaMachinerie, VerrouDuLexique } from './lexique';
import type { ActionsDuNoyau, PasRelatif } from './actionsDuNoyau';
import type { MachinerieDuNoyau } from './machinerieDuNoyau';
import type { AxeDuChoix, ChoixDesFenetres } from './choixDesFenetres';
import type { TavernOpponent } from './tavernFlow';
import type { ModeDEvaluation, ModeDeMarche } from './merchantFlow';
import type { CharMode } from './creation/procedure';
import type { VoyageCadence } from './voyageCadence';
import type { CounterDeclaration } from './pendings/incantation';
import type { ActeDuCorps } from '../engine/healing';
import type { EntrainementOption, GenreDeDepot, bankWithdrawOutcome } from '../engine/activities';
import type { Combatant, EffectSourceKind, ItemKind, Main, Weapon } from '../engine/types';
import type { ReactionDeBouclier } from './pendings/test';
import type { IssueDEmpoignade } from '../engine/grapple';
import type { BattleState, NetState, ShootingStanceKey } from './etat';
import type { ModeDeTouche } from '../data/schemas/grammaire/valeurs/combat';
import type { BattleActionMode } from '../data/schemas/defs/combat/actions';
import type { CleDeRegistre } from './modalArbiter';
import type { ClueState } from './monde/clues';
import type { FlowKey, RollVerb } from './flowVerbs';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { GenreDeFlottant } from './effetsDeLAppel';
import type { CargoRaidOutcome } from '../engine/cargo';
import type { RiverPerilKind } from '../engine/riverNavigation';
import type { TargetingMode } from './targetingModes';
import type { massBattleResumeCombat } from './massBattleFlow';
import type { SeaVoyageState } from './voyageEnMer/etat';
import type { ActorAimKind, CombatEventKind } from './combatLog';
import type { FenetreDAttaque } from './fenetreDAttaque';
import type { FenetreDeDefense } from './fenetreDeDefense';
import type { RoleDAnimation } from './animation';
import type { GenreDeCascade } from './tablesPosees';
import type { RevealEntry } from './pendings/critique';
import type { EnemyAction } from './monde/ai/contrat';
import type { ZoneEnPose } from './targetingHolder';
import type { VerdictApprentissage } from '../engine/grimoire';
import type { OrientationOutcome } from '../engine/seaNavigation';
import type { SellRelation } from '../engine/seaVoyage';
import type { VainqueurOppose } from '../engine/tests';
import type { RecapTone } from '../engine/journal';
import type { AttackPlan, MovementResolution } from './combat/deplacement';
import type { Effect, effectTargetSchema } from '../data/schemas/defs-scenes/effets';
import type { Camp, Equipe, Relation } from '../engine/relations';
import type { IssueDeLaBataille } from '../engine/massBattle';
import type { Station } from './stations';
import type { EffectTargeting, Flow } from '../engine/flowCore';
import type { PendingBase, RollFlowSpec } from './fluxDeJet/contrat';
import type { MsgKey } from '../i18n';
import type { TavernGame, VainqueurDeTaverne } from '../engine/tavernGame';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { psychResolution } from '../engine/psychology';
import type { ChargeDAttaque } from './bus';
import type { TypeDAttaque } from './combat/hitModifiers';
import type { GroupeDArme, ManeuverDef, SkillData, TraitData, TrappingTypeId } from '../data';
import type { PorteeDAssaut } from '../data/schemas/grammaire/valeurs/enums';
import type { SpellAffinity } from '../engine/polariteDesOps';
import type { PursuitPayload } from './pursuitFlow';
import type { CourseEnPoints } from './poursuiteComplexe';
import type { CourseDObstacles } from './poursuiteParObstacles';
import type { EncounterDef } from './monde/scene';
import type { CibleDEffetDeScene } from './effets/cibles';
import type { Carrier } from './monde/carrier';
import type { EnchainementDuCoup } from './pendings/coup';
import type { SeatOccupant } from './monde/seating';
import type { AdvantageCamp } from '../engine/advantagePool';
import type { Tool } from './sceneEditLecture';
import type { ActionDArchitecture, OutilDeLEditeur } from './edition/session';
import type { ContexteDuPointeur } from './edition/pointeur';
import type { CibleDAugmentation } from '../engine/advancement';
import type { SequenceAbandon, SequenceBoard, SequenceCloseCtx, SequenceDef, SequenceRoundActors, SequenceState, SequenceVerdict } from './sequenceContract';
import type { sequenceCumulsDeLaManche } from './sequenceCore';

/** VERROU : tout verbe du noyau se nomme dans le lexique des verbes, toute machinerie dans le sien ; chaque domaine de
 *  verbe vidé de ses mots étrangers, et chaque id d'offre (`actions.json`), ne prend que des mots du lexique (#3614). */
const verrousDuLexique: [
  VerrouDuLexique<keyof ActionsDuNoyau>,
  VerrouDeLaMachinerie<keyof MachinerieDuNoyau>,
  Verrou<Mots<PasRelatif>, MotDuLexique>,
  Verrou<Mots<ChoixDesFenetres['destin']['issue']>, MotDuLexique>,
  Verrou<Mots<TavernOpponent['kind']>, MotDuLexique>,
  Verrou<Mots<AxeDuChoix>, MotDuLexique>,
  Verrou<Mots<ModeDeMarche>, MotDuLexique>,
  Verrou<Mots<CharMode>, MotDuLexique>,
  Verrou<Mots<VoyageCadence>, MotDuLexique>,
  Verrou<Mots<ModeDEvaluation>, MotDuLexique>,
  Verrou<Mots<CounterDeclaration>, MotDuLexique>,
  Verrou<Mots<ActeDuCorps>, MotDuLexique>,
  Verrou<Mots<GenreDeDepot>, MotDuLexique>,
  Verrou<Mots<Main>, MotDuLexique>,
  Verrou<Mots<ReactionDeBouclier>, MotDuLexique>,
  Verrou<Mots<IssueDEmpoignade>, MotDuLexique>,
  Verrou<Mots<ShootingStanceKey>, MotDuLexique>,
  Verrou<Mots<ModeDeTouche>, MotDuLexique>,
  Verrou<Mots<BattleActionMode>, MotDuLexique>,
  Verrou<Mots<NonNullable<BattleState['over']>>, MotDuLexique>,
  Verrou<Mots<CleDeRegistre>, MotDuLexique>,
  Verrou<Mots<ClueState['statut']>, MotDuLexique>,
  Verrou<Mots<FlowKey>, MotDuLexique>,
  Verrou<Mots<RollVerb>, MotDuLexique>,
  Verrou<Mots<IdsParEspace['actions.json']>, MotDuLexique>,
  Verrou<Mots<ReturnType<typeof bankWithdrawOutcome>>, MotDuLexique>,
  Verrou<Mots<GenreDeFlottant>, MotDuLexique>,
  Verrou<Mots<CargoRaidOutcome>, MotDuLexique>,
  Verrou<Mots<RiverPerilKind>, MotDuLexique>,
  Verrou<Mots<TargetingMode['id']>, MotDuLexique>,
  Verrou<Mots<NetState['connection']>, MotDuLexique>,
  Verrou<Mots<NonNullable<Parameters<typeof massBattleResumeCombat>[3]>>, MotDuLexique>,
  Verrou<Mots<NonNullable<SeaVoyageState['paceToday']>>, MotDuLexique>,
  Verrou<Mots<CombatEventKind>, MotDuLexique>,
  Verrou<Mots<NonNullable<FenetreDAttaque['issue']>['genre']>, MotDuLexique>,
  Verrou<Mots<NonNullable<FenetreDeDefense['issue']>['genre']>, MotDuLexique>,
  Verrou<Mots<RoleDAnimation>, MotDuLexique>,
  Verrou<Mots<GenreDeCascade>, MotDuLexique>,
  Verrou<Mots<RevealEntry['kind']>, MotDuLexique>,
  Verrou<Mots<ActorAimKind>, MotDuLexique>,
  Verrou<Mots<EnemyAction['kind']>, MotDuLexique>,
  Verrou<Mots<NetState['mode'] | NetState['presence'][number]>, MotDuLexique>,
  Verrou<Mots<Extract<EnemyAction, { kind: 'empoignade' }>['resolution']>, MotDuLexique>,
  Verrou<Mots<Extract<EnemyAction, { kind: 'depenseDeRessource' }>['resource' | 'via']>, MotDuLexique>,
  Verrou<Mots<ZoneEnPose['source']>, MotDuLexique>,
  Verrou<Mots<VerdictApprentissage>, MotDuLexique>,
  Verrou<Mots<OrientationOutcome>, MotDuLexique>,
  Verrou<Mots<SellRelation>, MotDuLexique>,
  Verrou<Mots<VainqueurOppose>, MotDuLexique>,
  Verrou<Mots<RecapTone>, MotDuLexique>,
  Verrou<Mots<MovementResolution['status'] | Extract<MovementResolution, { status: 'possible' }>['kind'] | Extract<MovementResolution, { status: 'bloque' }>['reason']>, MotDuLexique>,
  Verrou<Mots<AttackPlan['kind'] | NonNullable<BattleState['preview']>['kind']>, MotDuLexique>,
  Verrou<Mots<NonNullable<Extract<Effect, { type: 'castSpell' }>['mode']>>, MotDuLexique>,
  Verrou<Mots<Equipe | IssueDeLaBataille | Station['faction']>, MotDuLexique>,
  Verrou<Mots<Flow['kind'] | Exclude<ClesDeLUnion<Flow>, 'kind' | 'icon'>>, MotDuLexique>, // #3977
  Verrou<Mots<keyof NonNullable<RollFlowSpec<PendingBase>['caps']>>, MotDuLexique>,
  Verrou<Mots<Segments<Extract<MsgKey, `codex.op.${string}`>>>, MotDuLexique>,
  Verrou<Mots<VainqueurDeTaverne>, MotDuLexique>,
  Verrou<Mots<EffectSourceKind>, MotDuLexique>,
  Verrou<Mots<Extract<GameOp, { op: 'weaponRollMod' }>['phase']>, MotDuLexique>,
  Verrou<Mots<NonNullable<TavernGame['mode']> | NonNullable<ReturnType<typeof psychResolution>['mode']>>, MotDuLexique>,
  Verrou<Mots<ChargeDAttaque['defense']>, MotDuLexique>,
  Verrou<Mots<Weapon['type'] | TypeDAttaque | NonNullable<GroupeDArme['combat']>>, MotDuLexique>,
  Verrou<Mots<Exclude<ItemKind, 'armor' | 'ammo' | 'misc'> | Exclude<TrappingTypeId, 'ammunition' | 'armor' | 'trapping'> | Exclude<PorteeDAssaut, 'all'>>, MotDuLexique>, // #3977
  Verrou<Mots<Combatant['kind'] | Camp | Relation | SpellAffinity>, MotDuLexique>,
  Verrou<Mots<PursuitPayload['phase'] | CourseEnPoints['phase'] | CourseDObstacles['phase'] | NonNullable<EncounterDef['surprise']>>, MotDuLexique>,
  Verrou<Mots<CibleDEffetDeScene | (typeof effectTargetSchema)['options'][number] | Carrier['kind'] | EnchainementDuCoup['mode'] | SeatOccupant['kind']>, MotDuLexique>, // #3977
  Verrou<Mots<AdvantageCamp | NonNullable<NonNullable<TraitData['aura']>['affects']> | Extract<EffectTargeting, string> | Extract<EffectTargeting, { near: string }>['near']
    | Extract<EffectTargeting, { pick: string }>['pick'] | NonNullable<Extract<EffectTargeting, { pick: string }>['sizeAtMost']>>, MotDuLexique>, // #3977
  Verrou<Mots<NonNullable<ManeuverDef['modeDAvantage']> | ManeuverDef['ciblage']>, MotDuLexique>, // #3977
  Verrou<Mots<NonNullable<SkillData['combatSubstitute']>['role'] | NonNullable<SkillData['combatSubstitute']>['gate']>, MotDuLexique>, // #3977
  Verrou<Mots<Tool['mode'] | OutilDeLEditeur['mode'] | ActionDArchitecture | NonNullable<ContexteDuPointeur['architecture']>['action']>, MotDuLexique>, // #3977
  Verrou<Mots<EntrainementOption['kind'] | CibleDAugmentation['kind']>, MotDuLexique>, // #3977
  Verrou<Mots<keyof SequenceState | Exclude<ClesDeLUnion<SequenceVerdict<unknown>>, 'log'> | SequenceVerdict<unknown>['suite'] | keyof SequenceRoundActors
    | Exclude<keyof SequenceCloseCtx<unknown>, 'get' | 'seq' | 'rng'> | keyof SequenceDef | Exclude<keyof SequenceBoard, 'title' | 'unit'> | Exclude<keyof SequenceAbandon, 'label' | 'title'>
    | keyof ReturnType<typeof sequenceCumulsDeLaManche>>, MotDuLexique>, // #3977
] = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
void verrousDuLexique;
