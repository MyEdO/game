/** Le contexte d'une application d'ops : `OpsCtx`, son gel, ses quantités, ses durées et la pose d'un porteur. */

import type { GameOp, OpPassive } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { type Catalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { typesDuSort } from '../typesDeDegats';
import type { LimitesDuSoin } from '../healing';
import type { z } from 'zod';
import type { FormuleParDR, senseSchema } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import {
  type ActiveEffect,
  type AireDEffet,
  type Combatant,
  type Difficulty,
  type EffectSource,
  type GravureDeRune,
  type HitLocation,
  type ItemInstance,
  type Main,
  type TestDAgir,
  type Weapon,
  type WeaponEnchant,
  effectRef,
} from '../types';
import { type Applique, type FaitDAvantage, type FaitDObjet, type MitigationDesBlessures, nomDeSource } from '../faits';
import type { EntreeDuJournal, SourceDuFait } from '../journal';
import type { DerivationDeTouche } from '../modeDeCombat';
import type { Cuvee } from '../brassage';
import type { JetPourToucher } from '../items/armure';
import type { IssueDeTest } from '../issueDeTest';
import type { ChaosAlign, ExposureLevel, SuiteDeCorruption } from '../corruption';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { FabriqueDId } from '../fabriqueDId';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import type { ContexteDeNaissanceDObjet } from '../items/naissance';
import { type NatureDInfluence, effetDurableSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { type Duration, jusquALaFinDuProchainTourDe } from '../duration';
import { type CeQueTeste, DIFFICULTY_LADDER, type TestResult } from '../tests';
import type { NomDIndividu } from '../psych/ciblage';
import type { ChoixDOp, OpAChoix } from '../opAChoix';
import type { MatiereDObjet } from '../../data/schemas/grammaire/valeurs/armure';
import type { CibleEnVue, PsychAffliction } from '../psychology';
import { type ActorView } from '../conditionsDuFlux';
import { type Flow, type FlowTestNode, type TriggeredEffect } from '../flowCore';
import { reecrireFlow, reecrireLesOps } from '../marcheDuFlux';
import type { OuvreurDeTemps } from '../disease';
import type { Formula } from './formules';
import type { ChangementDuLieu } from '../magicEnvironment';
import { MINUTES_PER_DAY, minutesJusquALAube, minutesParSemaine } from '../clock';
import { catalogueDu } from '../catalogueDu';
import { caracDuCombattant, quantiteParDR, referentDuLancer, resolveFormula, slBonus } from '../formule';
import { garanti } from '../../lib/garanti';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { passiveMods } from '../trauma';
import { hasTrait } from '../traits/dispatch';
import { effetsAgissants, memeSource } from '../suspension';
import type { TraitInstance } from '../statEntry';
import { t } from '../../i18n';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import type { CodexTarget } from '../ruleRefs';
import { dosageDe } from '../size';
import { sourceDeLEtat } from '../poseDesEtats';
import { TIME_COST } from '../timeCost';
import type { TestAuChoix } from '../../data/schemas/grammaire/mecanique/tests';
import { voiesDuTestAuChoix } from '../voiesDuTest';

/** Les Types des Dégâts que l'op `o` fait perdre sous `ctx` : celui qu'elle nomme, ceux de son Sort, celui de l'État qui la
 *  joue, et ceux du coup dont elle joue la Blessure critique. LDB 85 l.298 ; CRB 115 l.202 */
export const typesDeLaPerte = (o: Extract<GameOp, { op: 'wounds' }>, ctx: OpsCtx, cat: Catalogue): string[] => [
  ...(o.typeDeDegats ? [o.typeDeDegats.id] : []),
  ...typesDuSort(ctx.sourceSpellId, undefined, cat),
  ...(ctx.source?.kind === 'etat' ? [entreeDe('etats', ctx.source.id, cat)?.typeDeDegats?.id ?? []].flat() : []),
  ...(ctx.origineDuCoup === 'critique' ? ctx.typesDesDegats ?? [] : []),
];

/** Ce qui borne le soin de l'op `o` sous `ctx` (`LimitesDuSoin`). LDB 85 l.298, l.421 ; CRB 115 l.202, l.366 */
export const limitesDuSoin = ({ saufLeFeu }: { saufLeFeu?: true }, ctx: Pick<OpsCtx, 'attackKind' | 'source'>): LimitesDuSoin =>
  ({ voie: ctx, ...(saufLeFeu ? { saufLeFeu } : {}) });

/** Les ops qui soignent : Blessures, Blessures critiques, plaies, maladies. */
const OPS_DE_SOIN = ['heal', 'aideMedicale', 'preventInfection', 'cureCriticalWound', 'cureDisease', 'reduceDiseaseDays'] as const;
/** `o` soigne-t-elle (`OPS_DE_SOIN`) ? */
export const estUnSoin = (o: GameOp): o is Extract<GameOp, { op: (typeof OPS_DE_SOIN)[number] }> => OPS_DE_SOIN.some((op) => op === o.op);

/** Sens PAIRÉ (œil/oreille, LDB 18) — vocabulaire PARTAGÉ par `senseLoss` (perte de l'organe) et la
 *  restriction `skillMod.sense` (le Test SOLLICITE ce sens : Surdité ne pénalise que les Tests de
 *  Perception basés sur l'ouïe, pas ceux basés sur la vue/l'odorat — LDB 18). */
export type PairedSense = z.output<typeof senseSchema>;

/** Mot RÉSERVÉ de `summon.creature` : le Serviteur du dieu du lanceur (`serviteurDe`). LDB 40 l.84, l.91 */
export const SERVITEUR_DIVIN = 'serviteur-divin';

/** Aggravation d'une météo imposée : le dé de chaque matin, son seuil, et les axes qu'il impose. MDG 79 l.167 */
export type AggravationMeteo = NonNullable<Extract<GameOp, { op: 'meteoImposee' }>['aggravation']>;

/** La perte de Blessures d'une op `wounds` ou d'une touche sans jet propre, remise au crochet `OpsCtx.onPerteHorsCoup` : ses Blessures, déjà réduites, la
 *  Localisation de ses Critiques (`OpsCtx.location`, sinon le Corps), son auteur et sa mitigation. CRB 038 l.9 ; CRB 042 l.41 */
export interface PerteHorsCoup {
  blessures: number;
  lieu: HitLocation;
  auteur: string | null;
  mitigation: MitigationDesBlessures | null;
  critiqueAZero?: boolean;
  source?: SourceDuFait;
  /** Les Types de ses Dégâts. LDB 85 l.298 ; CRB 115 l.23 */
  types?: readonly string[];
  /** L'emplacement de coque qu'elle frappe, où porte le Critique qui en naît. DPG 30 l.151 */
  emplacement?: DerivationDeTouche['emplacement'];
  /** La perte vient d'une touche sans jet propre, donc d'une attaque : son arme, ses Dégâts avant encaisse, le jet que lit
   *  l'armure ; `onHit` quand les effets de touche de l'arme suivent ; `dejaJugee` quand elle naît d'un effet de touche, le
   *  coup ayant déjà passé la sauvegarde et le Destin de la cible. LDB 63 l.30 ; AA 45 l.15 ; LDB 62 l.252 ; LDB 85 l.98 */
  touche?: { arme: Weapon; degats: number; jet: JetPourToucher; onHit?: { issue?: IssueDeTest }; dejaJugee?: true };
}

/** La source d'une Exposition corruptrice : son niveau avant tout abri de la cible, l'entité et l'auteur de l'op qui
 *  l'impose, la Puissance du Chaos dont elle vient. ADE3 70 l.45 ; HEPG 48 l.29 */
export interface SourceDExposition {
  niveau: ExposureLevel;
  /** Les Points en plus que coûte un échec. Salzenmund 24 l.28 */
  surEchec?: number;
  /** La mutation qu'impose l'échec du Test de seuil. SYL 35 l.97 */
  mutation?: Id<'mutation'>;
  entite?: EffectSource;
  auteurId: string | null;
  /** Le Sort dont le lancer expose. HEPG 40 */
  sort?: string;
  align?: ChaosAlign;
  /** Le nom de ce qui expose, celui du lot d'ops (`OpsCtx.label`). */
  origine?: string;
}

/** Une op que joue l'occupant d'un objet. ADE II 21 l.177 */
export type OpDeLOccupant = Extract<GameOp, { op: 'empriseDeLOccupant' | 'sortDeLOccupant' }>;

/** Ce qu'une op `scheduleRespawn` a tiré : son échéance, le nombre de revenants, leurs Blessures quand elle les dit. */
export interface ReconstitutionTiree { echeance: { jours: number } | { rounds: number }; nombre: number; blessures?: number }

/** Ce qu'une liste d'ops lit de la partie, de sa source, du jet et du coup qui la jouent. */
export interface OpsCtx {
  /** Le catalogue de la partie (#5069), lu par `catalogueDu`. */
  catalogue?: Catalogue;
  /** Forge les uids des objets donnés, des armes invoquées et des enchantements (#2907). */
  idNeuf: FabriqueDId;
  /** Résout les références d'objet à la création d'un don ou d'une arme invoquée. #4257 */
  resolveTrapping?: TrappingResolver;
  /** Le trajet où les ops s'appliquent, sa route et son jour, que reçoit pour sujet et pour date l'objet donné qui déclare
   *  une source de lieux (`ContexteDeNaissanceDObjet.trajet`). EDOC 053 l.35 ; MDG 80 l.27 ; MyEdO/game#7023 */
  trajet?: ContexteDeNaissanceDObjet['trajet'];
  /** Référent des formules « (Bonus de X) » (le lanceur d'un sort) ; défaut : la cible. */
  caster?: Combatant;
  /** L'autre combattant de l'événement qui a déclenché le Flow, lu par une Condition `victime` ; la cible du Sort, à la passe
   *  de son lanceur. CRB 115 l.134 ; VDM 51 l.310 */
  victime?: Combatant;
  /** L'auteur des bascules hors de combat que ces ops causent et des États qu'elles posent : le lanceur, l'assaillant
   *  d'une Blessure critique, la source de l'État qui joue ces ops ou fait lutter ; `null` : sans auteur. #5347 */
  auteurId: string | null;
  /** Équipage d'une COQUE (`crewIds` résolus en Combattants) — pour les ops de navire : `removeShipPoste`
   *  démancipe le chef de pièce. Passé par `appliquerCritiqueDeNavire`. */
  crew?: Combatant[];
  /** COQUE dont le Critique est en cours de résolution — sa `ship.longueurM` donne la Taille
   *  (`MDG 55 l.17-24`, via `hullShipSize`) que lisent les tables indexées par bateau (op `fall` : hauteur de chute,
   *  `MDG 70 l.33`). Passée par la porte du coup à l'équipage (`applyCrewHit` en direct, `hullId` de
   *  l'étape pour la voie cascade). Absente = anomalie nommée par l'op, jamais une hauteur de 0. */
  hull?: Combatant;
  /** SORT ou PRIÈRE en cours d'incantation : tout `ActiveEffect` POSÉ par cet `applyOps` en est marqué
   *  (`ActiveEffect.spell`). LDB 46 l.122, l.161-165 ; LDB 40 l.16-19 */
  sourceSpell?: {
    spellId: string; ni?: number; casterId: string; label: string;
    /** Le Domaine où le Sort est lancé (`domaineDuLancement`). HEPG 35 l.29 */
    domaine?: string;
    /** ZONE D'EFFET du sort, DÉJÀ RÉSOLUE par ses lecteurs uniques (`magic.zdeDiameterMeters`,
     *  Surincantation comprise — la géométrie qu'une ZdE a dans le livre, LDB 47 l.28 — dont
     *  `combat/lancer.sourceDuSort` tire le rayon). Les auras de garde (Dôme, Bouclier
     *  anti-flèches) la LISENT ici au lieu de la re-déclarer : la zone d'un sort s'authore à UN endroit,
     *  sa ligne « Cible ». Absente = le sort n'a pas de ZdE chiffrable. */
    zde?: { diametreM: number; rayonM: number };
  };
  /** id STABLE du sort ou de la Prière en cours d'incantation, posé sur tout `ActiveEffect` durable de ce lancement
   *  (`ActiveEffect.sourceSpellId`). Posé par `applyCast` à CHAQUE lancement. */
  sourceSpellId?: string;
  /** Le sort que le porteur vient de dissiper (`onSortDissipe`), que vise un `castPenalty` `dissipe`. DPG 34 l.225 */
  sortDissipe?: string;
  /** Identité du LANCER en cours, sous option de Surincantation : ce que ses ops posent plusieurs fois se somme
   *  (`parLancement`). LDB 47 l.17 */
  lancement?: string;
  /** La divinité de la Prière dont la Colère des dieux pose ces ops (`diviniteDeLaPriere`), lue par `deityBan` et
   *  `deitySkillMod` ; absente, le culte du lanceur (`priestCult`). LDB 40 l.64 ; Lustria 86 l.82 ; #6733 */
  divinite?: string;
  /** Le Sort dont l'incantation a déclenché le contrecoup qui pose ces ops, lu par `oublierLeSort` et par `suppressTalents`
   *  à `talentDuSort`. CRB 070 l.193, l.208 */
  sortDuContrecoup?: string;
  /** L'uid du grimoire où le Sort du contrecoup est lu, celui que brûle `oublierLeSort` à `page` ou que détruit `detruireLObjet`. VDM 10 l.262 ; VDM 76 l.43-44 */
  grimoire?: string;
  /** L'aire où valent les ops marquées `dansLAire`. CRB 070 l.173 */
  aire?: AireDEffet;
  /** La forme que retient le lanceur (`formesAuChoix`), par l'id de son arme ou de sa créature ; absente : la première offerte. */
  formeChoisie?: string;
  /** EXPOSITION corruptrice (op `corruptionExposure`) de `cible` à `source`, tout abri laissé au crochet — fourni par
   *  `noyau/corruptionFlow.crochetsDeCorruption`. Sans crochet, l'op lève. */
  onCorruptionExposure?: (cible: Combatant, source: SourceDExposition, nature: NatureDInfluence, difficulty: Difficulty | undefined, sortie: Applique) => void;
  /** La mutation que `cible` choisit parmi `ids` (op `rollMutation.parmi`), fourni par `noyau/corruptionFlow.crochetsDeCorruption` ; sans lui, la première. */
  onMutationAuChoix?: (cible: Combatant, ids: readonly Id<'mutation'>[]) => void;
  /** Libellé de la source (sort/table) — ActiveEffect.label + journal ; se LIT par `nomDeSource`. */
  label?: string;
  /** ENTITÉ SOURCE des ops en cours (sort, talent, trait, objet, maladie, mutation…) — marquée sur TOUT
   *  `ActiveEffect` posé par cet `applyOps` (`ActiveEffect.source`). Ancrage de règle GÉNÉRAL : c'est
   *  elle qui donne sa fiche Codex à une pastille d'effet, quel que soit le TYPE de source (arbitrage
   *  user 2026-07-18 — « les GameOps sont rattachés à quelque chose »). `sourceSpellId` reste le canal
   *  SPÉCIFIQUE des sorts (anti-spam de buff côté IA) : les deux cohabitent, aucun n'est redondant. */
  source?: EffectSource;
  /** La cause de l'événement qui déclenche ces ops (`TriggerCtx.cause`), lue par la Condition `parCeSort`. EDOC 104 l.52 */
  causeDeLEvenement?: EffectSource;
  /** L'uid de l'objet en jeu, ou de chaque pièce d'un même lot, parmi les objets de la cible, que visent `poserDesQualites`
   *  et `taillerLObjet` ; dans une même liste d'ops, ceux que des `giveTrapping` qui se suivent viennent de donner, d'une
   *  rangée tirée comprise (`onDon`). ADE II 21 l.23-36, l.150-181, l.306-335, l.432-436 */
  objet?: string | readonly string[];
  /** La cuvée que donne `giveTrapping` sous `cuvee`. VDM 75 l.280, l.318 */
  cuvee?: Cuvee;
  /** Le graveur de la rune que pose `poserDesQualites`, et sa phrase. DPG 34 l.271 */
  gravure?: GravureDeRune;
  /** Reçoit le lot que donne une liste d'ops imbriquée. ADE II 21 l.23-36 */
  onDon?: (uids: readonly string[]) => void;
  /** Le tirage en cours ne donne que des objets non identifiés, et n'en dit rien d'autre. ADE II 21 l.41, l.154 */
  nonIdentifie?: true;
  /** Le tirage en cours ne rend aucune munition (`poserDesQualites.enMunitions`). ADE II 21 l.248 */
  sansMunitions?: true;
  /** id STABLE de l'effet en cours (langue-indépendant) — marqué sur TOUT `ActiveEffect` posé par cet
   *  `applyOps` (`ActiveEffect.effectId`), même mécanisme que `sourceSpell`/`sourceSpellId` ci-dessus.
   *  Sert l'identité de retrait/détection (`transform`/`endTransform`, chansons de marin…) — JAMAIS le `label`
   *  (affichage, non stable/traductible). */
  effectId?: string;
  /** Une op de la liste en cours, ou d'une liste qui l'englobe, est un `attrMod` de Blessures `auTotal` :
   *  chaque `charMod` posé ici est marqué `ActiveEffect.blessuresAuTotal` (#3060). Dérivé par `applyOps`
   *  et transmis aux descentes ; jamais posé par un site d'application. */
  blessuresAuTotal?: true;
  /** Durée (en Rounds) des `charMod` sans durée propre — celle du sort. */
  defaultDurationRounds?: number;
  /** N° du Round de combat où l'op s'applique ; absent hors combat. */
  round?: number;
  /** Les ops d'une Condition en fin de Round (`fireStatusEffects`) : une op `wounds` n'ôte que ce qui dépasse la plus forte
   *  perte déjà subie (`Combatant.perteDeFinDeRound`). CRB 042 l.11, l.13 */
  pertesDeFinDeRound?: true;
  /** Les ops s'appliquent pendant le Turn de leur auteur (`auteurId`) : la durée « jusqu'à la fin de son prochain Turn »
   *  compte alors ce Turn. CRB 021 l.63 */
  tourDeLAuteur?: boolean;
  /** Les ops s'appliquent à l'ouverture du Tour du porteur (`onTurnStart`) : le tour qu'elles font perdre (`loseTurn`) est
   *  celui qui s'ouvre, pris par `onTourPerdu` quand leur Test se joue après l'ouverture. HEPG 42 l.127 */
  tourQuiSOuvre?: true;
  /** Prend sur le Tour ouvert de `c` ce que `loseTurn` vient de lui ôter. */
  onTourPerdu?: (c: Combatant) => void;
  /** Échéance d'HORLOGE (minutes `gameTime`) des effets actifs d'un sort à durée en
   *  minutes/heures/jours (LDB 47) : devient une durée `{scale:'clock'}` (cf. `durationFromCtx`),
   *  purgée par l'horloge (`purgeClockEffects`). Exclusif de `defaultDurationRounds`. */
  defaultUntilTime?: number;
  /** Durée héritée d'une source ni en Rounds ni d'horloge (`sortDeLEffet`) : jusqu'à un Turn, à des Pénitences, ou pour l'aventure. Exclusive des deux autres. */
  defaultDuree?: Extract<Duration, { scale: 'tours' | 'adventure' | 'penitences' }>;
  /** Le Test qu'une barrière de zone oppose à un déplacement : la zone, le corps qui l'éprouve et celui qui se déplace, le trajet (départ
   *  compris), le rang du point où l'échec l'arrête, et les barrières déjà éprouvées ; ou le Test d'entrée de la zone `zone`, dont l'échec y
   *  inscrit `entrant` (`BattleZone.pris`). VDM 27 l.122-129 ; LDB 42 l.116 ; LDB 49 l.31 */
  franchissement?: { mobile: string; trajet: { x: number; y: number; z?: number }[]; arret: number; eprouvees: string[] } | { entrant: string; zone: string };
  /** Horloge de jeu (minutes) — base des `castPenalty` à durée en minutes/jours. */
  now?: number;
  /** Le porteur passe ce moment au feu d'un camp, hors de toute scène, que lit la Condition `regarde`. VDM 61 l.22 */
  auFeuDuCamp?: true;
  /** L'issue du Test courant : son DR alimente les échelles « par +N DR » (`PerSL`) des ops, sa Maladresse la Condition
   *  `maladresse`. LDB 12 l.127 */
  issue?: IssueDeTest;
  /** DR du Test d'Incantation du lancer, lu par `PerSL.de: 'incantation'` et le terme `{ dr: 'incantation' }`. LRCC 23 l.235 */
  drDIncantation?: number;
  /** Le jet du Test que l'auteur du Flow a jeté (`FlowTest.jeteur`), dans sa branche : son DR se lit par `PerSL.de: 'auteur'`
   *  et le terme `{ dr: 'auteur' }`, et sa réussite s'oppose au Test opposé qu'elle contient. #7491 */
  jetDeLAuteur?: TestResult & { teste: CeQueTeste };
  /** Le coup d'où naît la Blessure critique dont ces ops sont les effets est magique (`vientDeMagie`). VDM 83 l.155 */
  magique?: true;
  /** Les Types des Dégâts (`damage-types.json`) du coup d'où naît la Blessure critique dont ces ops sont les effets, ou de la
   *  perte dont l'événement `onWoundLoss` se joue : lus par la Condition `typeDesDegats`. LDB 85 l.298 ; CRB 115 l.23 */
  typesDesDegats?: readonly string[];
  /** DR du surplus alloués à l'option du Sort (`AllocationDeSurincantation.option`), lus par `de: 'option'` ; 0 sans allocation.
   *  LDB 47 l.17 ; LDB 42 l.13 */
  drDOption?: number;
  /** PAS de +2 DR de Surincantation alloués à l'axe Durée, quel que soit le coût du pas (`ctxDuLancer`) — alimente
   *  `rollTable.extraRollsPerStep` (LDB 47 l.13-17, EDOC 100 l.5, EDOC 103 l.9-15). */
  overcastDurationSteps?: number;
  /** DR alloués à la colonne « Dégât en plus », versés au Projectile que le Flow émet (`missileOvercastDamageBonus`). VDM 10 l.198 */
  overcastDamageSteps?: number;
  /** Jets sur le Tableau RÉELLEMENT choisis par le lanceur (EDOC 103 l.15 : « vous POUVEZ » — décidable,
   *  jamais forcé), borné à `overcastDurationSteps`. Absent = tous les pas alloués (défaut, IA). */
  chosenTableRolls?: number;
  /** Le nom d'un individu de la partie (`nomDIndividu`, `noyau/monde/sceneNpc.ts`), lu par l'`envers` d'un Trait
   *  psychologique accordé (`enversDeLaCible`). VDM 63 l.78 */
  nomDIndividu?: NomDIndividu;
  /** Confie à la cible le choix que l'op lui laisse ; faux, l'op prend le premier. EDOC 100 l.20 ;
   *  ADE II 21 l.109, l.113, l.247 */
  onChoixDOp?: (cible: Combatant, op: OpAChoix, options: readonly ChoixDOp[], ctx: OpsCtx) => boolean;
  /** Marqueur de RÉ-ENTRANCE de l'issue d'un Test (`jouerLIssueDuTest`) : posé sur le flowCtx des effets qu'elle déclenche
   *  (MSRC 53-56 — Crampes). Threadé jusqu'à un nœud Flow `test` (le FM de palier 2) routé en cascade : son étape est
   *  tamponnée `meta.issueTue`, sa propre issue ne se joue pas (garde qui survit à la cadence asynchrone du héros). */
  issueTue?: boolean;
  /** Blessures RÉELLEMENT infligées par le lancement courant (Projectile magique) — base du Vol de
   *  vie (op `lifeSteal`). Posé par la résolution missile avant d'appliquer les ops du lanceur. */
  woundsDealt?: number;
  /** Dégâts du coup qui cause l'effet (`AttackResult.damage`), que lit la Formula `{degatsDuCoup}`. EDOC 047 l.38 */
  degatsDuCoup?: number;
  /** Blessures que la cible de l'op `wounds` reçoit, réduites et avant le plafond de ses PB (`woundsDealt`) —
   *  lues par la Condition `compare` (`{ field: 'blessuresRecues' }`). LDB 51 l.17 */
  blessuresRecues?: number;
  /** Ce que les Talents du lanceur ajoutent au Miracle courant (`bonusDeMiracle`) est déjà compté sur cette cible. LDB 10 l.552 ; CRB 021 l.316 */
  miracleCompte?: true;
  /** Les défenses de la `victime` contre l'attaque dont ces ops sont les effets : les Blessures qu'un objet retranche, le Bonus
   *  d'Endurance compté une seconde fois. ADE II 21 l.479 ; LSS 42 l.65 */
  defenses?: { absorption?: number; amorti?: number };
  /** Les dés tombés à la porte pour CES ops, par clé (`cleDeDe`), tels que `demandesDeDes` les a annoncés : chaque dé posé
   *  remplace son tirage. Indexés sur le rang de l'op dans ce tableau, ils ne descendent pas aux ops imbriquées (`imbrique`).
   *  #1508 */
  des?: ReadonlyMap<string, number>;
  /** Valeur du jet courant d'une op `rollThreshold` — résout les Formula `{rolled}` des ops de palier. */
  rolled?: number;
  /** INDICE de l'attaque naturelle d'une MANŒUVRE en cours (« Morsure +10 ») — résout les Formula
   *  `{indiceOf}` (Dégâts authorés en GameOp). Posé par le résolveur de manœuvre. */
  indice?: number;
  /** Nombre de PIONS de l'État qui déclenche un `effects: onRoundEnd` — résout les Formula `{stacks:'self'}`
   *  (Empoisonné « 1 PB/pion », En Flammes « +1/pion »). Posé par le bus à la diffusion d'un effet d'État. */
  stacks?: number;
  /** Écart d'Avantage avec les adversaires Engagés — résout `{engagedAdvantageGap:true}` ET la Condition
   *  `engagedAdvantageGap` (Instable). Calculé sur la `battle` par le dispatcher de combat. */
  engagedAdvantageGap?: number;
  /** Avance d'Avantage SIGNÉE sur tous les adversaires Engagés — résout la Condition `engagedAdvantageLead`
   *  (Absorption : `> 0` = strictement supérieur à tous). Calculée sur la `battle` par le dispatcher. */
  engagedAdvantageLead?: number;
  /** Localisation de la touche courante (dé inversé) — lue par la Condition Flow `location` (Assommante). */
  location?: HitLocation;
  /** L'emplacement de coque touché (`AttackResult.emplacement`). EER 014 l.49 */
  emplacement?: string;
  /** Les ops visent un bras tiré parmi ceux de la cible (`brasPresents`) : la porte en doit le dé (`CLE_DU_MEMBRE`), et il tient
   *  lieu de `location`. CRB 038 l.160 */
  membreAleatoire?: 'bras';
  /** Ce qui fait durer la retenue qu'un gantelet verrouillé pose pendant ces ops (`lierLaRetenue`). AA 55 l.15 */
  causeDeRetenue?: ActiveEffect['tantQue'];
  /** KIND de l'attaque courante (`creatureAttackKind` : 'morsure'/'cornes'/…) — lu par la Condition Flow
   *  `attackKind` (Vampirique : Vol de vie sur Morsure seulement). */
  attackKind?: string;
  /** CRB 038 l.92 */
  origineDuCoup?: ActiveEffect['origineDuCoup'];
  critiqueId?: string;
  /** L'occurrence de la Blessure critique dont ces ops sont les effets, que le feu n'a pas causée : la Régénération ôte ce
   *  qu'elles posent (`regenererLesCritiques`). LDB 85 l.296-298 ; CRB 115 l.202 */
  regenerable?: string;
  /** Matière de l'arme qui touche le porteur (`onHitTaken`, `onAttacked`) — lue par la Condition Flow `armeAdverse`. */
  matiereAdverse?: MatiereDObjet;
  /** L'attaque qui touche le porteur est un contact du corps (`onHitTaken`, `onAttacked`) — lue par la Condition Flow `armeAdverse`. */
  contactDuCorps?: boolean;
  /** Groupe de l'arme du coup (`onHitTaken`, `onAttacked`, `onCrit`) — lu par la Condition Flow `armeDuGroupe`. */
  groupeAdverse?: string;
  /** Main de l'arme qui touche le porteur (`onHitTaken`, `onAttacked`) — lue par `wounds { apFrom: 'membreAttaquant' }`. LRCC 23 l.245 */
  mainAdverse?: Main;
  /** CAUSE de l'effarouchement courant ('noise'/'magic', LDB 85 l.197) — lue par la Condition Flow
   *  `startleCause` (exemption Dressé : Guerre ignore les bruits, Magie ignore la magie). */
  startleCause?: 'noise' | 'magic';
  /** L'instance d'affliction psychologique dont l'effet est joué — lue par `endPsych { instance }`. Posée par
   *  le dispatcher des états psy (`noyau/triggeredEffects.ts`). */
  affliction?: PsychAffliction;
  /** Verdict de cette instance sur sa Cible en vue — résout la Condition `cibleEnVue`. Précalculé par le
   *  dispatcher de combat. */
  cibleEnVue?: CibleEnVue;

  /** Les alliés au contact du porteur — résolvent la Condition `allieAuContact`. Précalculés par le dispatcher de combat. */
  alliesAuContact?: ActorView[];
  /** Le porteur, actif, a-t-il bougé ou agi pendant son tour — précalculé par le dispatcher de combat sur la `battle`.
   *  Résout la Condition `aBougeOuAgi`. */
  aBougeOuAgi?: boolean;
  /** L'effet se joue-t-il hors de tout Tour, à l'ouverture du combat ou entre deux Rounds : la réserve d'un véhicule qui sort de
   *  sa plage sûre y attend le début du Round. EW 18 l.13-15 */
  horsDuTour?: true;
  /** L'événement met-il en jeu l'élan du porteur (`onGainCondition` : `FaitsDeLaPose` ; `onToucheMalgreLaDefense`).
   *  Résout la Condition `elanEnJeu`. CRB 021 l.518 ; CRB 021 l.522 */
  elanEnJeu?: boolean;
  /** Le lancer dont ces ops sont les effets est-il une Incantation Critique : résout la Condition `incantationCritique`.
   *  LDB 46 l.26-32 ; LRCC 23 l.257 */
  incantationCritique?: boolean;
  /** Gain de Corruption de `cible` AVEC seuil → mutation (`noyau/corruptionFlow.crochetsDeCorruption`) ;
   *  sans hook, l'op `corruption` incrémente simplement le compteur. */
  onCorruption?: (cible: Combatant, n: number, suite: SuiteDeCorruption, sortie: Applique) => void;
  /** Perte de Blessures hors d'un coup, ou touche sans jet propre (`PerteHorsCoup.touche`) (`noyau/combat/perteHorsCoup.crochetsDeBlessure`), suivie de ses Blessures critiques ;
   *  rend les Blessures perdues. Absent, `perteSansCritique`. LDB 18 l.17 ; CRB 038 l.9 */
  onPerteHorsCoup?: (cible: Combatant, perte: PerteHorsCoup, sortie: Applique) => number;
  /** Branché par la couche state (`noyau/combat/sortSurCible.crochetDuProjectile`) : TOUCHE `cible` du Projectile magique d'une op `wounds`
   *  à `projectile`, à `lieu`, des Dégâts `degats` avant DR et Bonus de Force Mentale ; rend les Blessures reçues. Sans crochet (moteur
   *  pur), l'op reste inerte. LDB 46 l.104 */
  onProjectile?: (cible: Combatant, op: Extract<GameOp, { op: 'wounds' }>, touche: { degats: number; lieu: HitLocation }, ctx: OpsCtx, sortie: Applique) => number;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : qui reçoit les Dégâts à la place de `cible`, et ce
   *  qu'il ajoute à son Bonus d'Endurance contre eux ; `null` si personne. LDB 43 l.107 ; CRB 067 l.288 */
  martyrDe?: (cible: Combatant) => { pretre: Combatant; ajoutAuBE: number } | null;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : INFLIGE la Blessure critique de l'op
   *  `blessureCritique`. Sans crochet (moteur pur), l'op reste inerte. CRB 037 l.45 */
  onBlessureCritique?: (cible: Combatant, blessure: Extract<GameOp, { op: 'blessureCritique' }>, sortie: Applique, sort: SortDeLIllusion) => void;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : JOUE l'op `dissiper` sur `cible`
   *  et la fin de ce qu'elle ôte. Sans crochet (moteur pur), l'op reste inerte. RM 48 l.49-51 */
  onDissiper?: (cible: Combatant, op: Extract<GameOp, { op: 'dissiper' }>, sortie: Applique, auteur: Combatant | undefined) => void;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : OUVRE à la porte le Test que la règle
   *  `source` impose à `cible`, nommé `label`. CRB 037 l.45 ; VDM 25 l.29 */
  onTestImpose?: (cible: Combatant, epreuve: FlowTestNode, source: EffectSource, label?: string) => void;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : OUVRE le dé de la pièce d'armure de
   *  `cible` que le fait `menacee` d'une op dit. Sans crochet (moteur pur), la pièce reste intacte. ADE3 27 l.21 */
  onPieceMenacee?: (cible: Combatant, fait: FaitDObjet) => void;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : OUVRE à la porte le dé du temps d'une
   *  maladie contractée ou prolongée ; sans lui, l'op `contractDisease` lève. LDB 20 l.10-14 */
  onTempsDeMaladie?: OuvreurDeTemps;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : la chute de `metres` compte-t-elle comme
   *  délibérée ? `true` : son Test est ouvert à la porte et la joue, l'op `fall` s'arrête là. CRB 021 l.109 */
  onChute?: (cible: Combatant, metres: number) => boolean;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : POSE `cible` sur la surface sous ce qui la
   *  porte et rend la hauteur perdue, en mètres. Sans crochet (moteur pur), 0. AA 77 l.33 */
  onPerteDAppui?: (cible: Combatant) => number;
  /** GAIN d'Avantage de l'op `gainAdvantage`, fourni par le noyau (`noyau/combat/advantagePool.ts`
   *  `campGain` : seul point de gain en combat, AA 84 l.11-13, LDB 10 l.362). Absent : `engine/elan.gagnerLElan`. */
  onGainAdvantage?: (c: Combatant, n: number) => FaitDAvantage | null;
  /** Branché par la couche state (`campAdvantageHooks`) : DÉBITE `n` (ou tout) de l'Avantage de `c` par la porte du camp
   *  (`campSpend`), la réserve sous l'Avantage de groupe. Sans crochet (moteur pur), l'élan de la fiche. AA 84 l.36 ; CRB 116 l.15 */
  onSpendAdvantage?: (c: Combatant, n: number | 'tout') => FaitDAvantage | null;
  /** Branché par la couche state en combat : reçoit l'objet de l'inventaire qu'un combattant LÂCHE (op `disarm`), déjà
   *  retiré de lui (`laisserTomber`), pour le déposer au sol à sa case. Sans crochet (moteur pur, hors combat), l'arme
   *  quitte la main et reste à son porteur (`lacherLArme`). */
  onLacher?: (c: Combatant, objet: ItemInstance) => void;
  /** Branché par la couche state (`noyau/combat/coup.crochetDeZone`) : POSE la zone d'une op `zone` qui porte sa durée
   *  (`durationRounds`, déjà tirée en `rounds`) sur `cible`, ou au point `centreDeZone`. Sans crochet (moteur pur), l'op
   *  reste inerte. */
  onZone?: (op: Extract<GameOp, { op: 'zone' }>, rounds: number, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branchés par la couche state (`noyau/combat/crochets.crochetsDInvocation`) : JOUENT l'op `summon`, ou programment l'op
   *  `scheduleRespawn` à son délai, à son nombre et à ses Blessures (`ReconstitutionTiree`), pour l'invocateur, `caster` sinon `cible`. Sans
   *  crochet (moteur pur), l'op reste inerte. #5698 */
  onInvocation?: (op: Extract<GameOp, { op: 'summon' }>, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  onReconstitution?: (op: Extract<GameOp, { op: 'scheduleRespawn' }>, tirage: ReconstitutionTiree, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/crochets.crochetsDInvocation`) : fait désigner à `caster` la cible de ses invoqués, `cible`
   *  quand elle est un autre que lui (op `donnerUnOrdre`). Sans crochet (moteur pur), l'op reste inerte. LDB 49 l.85 */
  onOrdre?: (op: Extract<GameOp, { op: 'donnerUnOrdre' }>, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/contrecoupDuSort.crochetDImparfaite`) : JOUE l'op `incantationImparfaite` sur `cible`. Sans crochet
   *  (moteur pur), l'op reste inerte. ADE II 21 l.162 */
  onImparfaite?: (op: Extract<GameOp, { op: 'incantationImparfaite' }>, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/passive.crochetDeLOups`) : TIRE le Tableau des Oups ! pour `cible`, au d100 `jetDuTest` du
   *  Test manqué. Sans crochet (moteur pur), l'op reste inerte. HEPG 30 l.17 */
  onOups?: (cible: Combatant, jetDuTest: number) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/crochets.crochetDeLaFrayeur`) : fait ÉPROUVER à `cible` la Peur ou la Terreur d'Indice
   *  `indice` que lui inspire le lot `ctx` de l'auteur `auteurId`, ou l'auteur lui-même à `source` (op `beginPsych`). Sans crochet
   *  (moteur pur), l'op reste inerte. LDB 21 l.25, l.54-56 ; VDM 63 l.303 */
  onFrayeur?: (cible: Combatant, frayeur: { kind: string; indice: number; source?: Extract<GameOp, { op: 'beginPsych' }>['source'] }, auteurId: string, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/effets/ops.crochetDeLOccupant`) : JOUE les ops de l'occupant des objets de `cible` qui
   *  portent la Qualité `ctx.source`. Sans crochet (moteur pur), l'op reste inerte. ADE II 21 l.177 */
  onOccupant?: (op: OpDeLOccupant, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : MET LE FEU à la coque `coque`, `n` États d'une
   *  op `condition` dont l'État en devient un autre sur une coque (`EtatData.surUneCoque`). Sans crochet (moteur pur), rien.
   *  MDG 68 l.24 ; EER 014 l.68 */
  onCoqueEnFlammes?: (coque: Combatant, n: number, ctx: OpsCtx) => Applique;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : RAMÈNE à la surface la coque en plongée `coque`
   *  (op `remonterEnSurface`). Sans crochet (moteur pur), rien. DPG 30 l.115 */
  onRemontee?: (coque: Combatant) => Applique;
  /** Branché par la couche state (`noyau/combat/poussee.crochetDePoussee`) : REPOUSSE `cible` de `metres` (DR compris) et
   *  rend la distance parcourue en mètres et ce qu'elle heurte. Sans crochet (moteur pur), l'op reste inerte. #5698 */
  onPoussee?: (op: Extract<GameOp, { op: 'push' }>, metres: number, cible: Combatant, ctx: OpsCtx) => {
    parcourus: number; heurte: 'obstacle' | 'occupant' | null;
  };
  /** Branché par la couche state (`noyau/combat/crochets.crochetDeTeleportation`) : OUVRE le choix de la case où `cible` se
   *  téléporte, à `metres` au plus (DR compris), et rend si elle se téléporte. Sans crochet (moteur pur), l'op reste
   *  inerte. #5698 */
  onTeleportation?: (op: Extract<GameOp, { op: 'teleport' }>, metres: number, cible: Combatant, ctx: OpsCtx) => boolean;
  /** Branché par la couche state (`noyau/meteoDuLieu.crochetDuCiel`) : le ciel du lieu prend `minutes` durant la météo de l'op ; rend si
   *  elle est posée, un axe au choix la remettant à son auteur. TOS 28 l.164 */
  onMeteo?: (cible: Combatant, op: Extract<GameOp, { op: 'meteoImposee' }>, minutes: number, ctx: OpsCtx) => boolean;
  /** Branché par la couche state (`noyau/lienDeLaBete.crochetDuLien`) : LIE la bête possédée `cible`, ou lui fait perdre un
   *  Trait appris, ou crée le familier de `cible`, ou libère la bête de charge d'avant `cible`, et rend ce qui s'écrit au journal. Sans crochet (moteur pur), l'op reste inerte. #7465 */
  onBetePossedee?: (cible: Combatant, op: Extract<GameOp, { op: 'lierLaBete' | 'naitreLeFamilier' | 'desapprendreLeTrait' | 'allegeance' }>, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/revelation.crochetDeRevelation`) : rend ce que `op` révèle de `cible` au lanceur, `quantite`
   *  étant son rayon en mètres ou son nombre d'indices. Sans crochet (moteur pur), l'op ne dit rien. #6255 */
  onRevelation?: (cible: Combatant, op: RevelationAuLanceur, quantite: number, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/etatsPosesDesLieux.crochetDeLEtatDuLieu`) : pose au lieu de la compagnie de `cible` la terre de `op`, pour `n` saisons ou
   *  années, et rend ce qui s'écrit au journal. Sans crochet (moteur pur), l'op reste inerte. #6255 */
  onEtatDuLieu?: (op: Extract<GameOp, { op: 'poserLEtatDuLieu' }>, n: number, cible: Combatant) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/magieDuLieu.crochetDuPhenomene`) : change à demeure la magie du lieu du groupe, dans `minutes` minutes, et rend
   *  le refus d'un groupe sans lieu, vide sinon. Sans crochet (moteur pur), l'op reste inerte. VDM 12 l.56-68 */
  onPhenomeneADemeure?: (op: ChangementDuLieu, minutes: number, porteur: Combatant) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/enfants.crochetDeLaConception`) : l'enfant que conçoit `parent`, qui vient de consentir, avec
   *  qui a consenti au même lancer. Sans crochet (moteur pur), le consentement tient sans effet. LDB 43 l.50 */
  onConception?: (parent: Combatant) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/entreeDansLAura.crochetDuBruit`) : `emetteur` fait un bruit fort. Sans crochet (moteur pur), l'op reste
   *  inerte. LDB 48 l.217 */
  onBruit?: (emetteur: Combatant) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/feuDuDecor.crochetDuFeu`) : allume ou éteint les feux du décor, et sous `portes` ceux que l'on y tient, de `casesDeZone`, sinon de
   *  `centreDeZone` ou de la case de `cible`, et rend ce qui s'écrit au journal. Sans crochet (moteur pur), l'op reste inerte. VDM 63 l.13-21 */
  onFeuDuDecor?: (op: Extract<GameOp, { op: 'feuDuDecor' }>, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/decorAgrandi.crochetDuDecorAgrandi`) : agrandit le décor `cible`, et rend ce qui s'écrit au
   *  journal. Sans crochet (moteur pur), l'op reste inerte. VDM 39 l.106 */
  onDecorAgrandi?: (op: Extract<GameOp, { op: 'agrandirLeDecor' }>, cible: Combatant) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/porteDuDecor.crochetDeLaPorte`) : défait `nombre` verrous de la porte ou du contenant `cible`, ou
   *  referme sa porte, et rend ce qui s'écrit au journal. Sans crochet (moteur pur), l'op reste inerte. LDB 47 l.107, l.265 */
  onPorteDuDecor?: (op: Extract<GameOp, { op: 'porteDuDecor' }>, cible: Combatant, nombre: number) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/pieges.crochetDesPieges`) : montre au camp de `cible` les pièges que son Test lui fait voir, ou ôte celui
   *  qu'elle désarme, et rend ce qui s'écrit au journal. Sans crochet (moteur pur), l'op reste inerte. CRB 027 l.126-138 */
  onPiegeAlentour?: (op: Extract<GameOp, { op: 'piegeAlentour' }>, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/poseDuSort.crochetDeZoneDeplacee`) : fait choisir à `cible` la case où vont les zones de son
   *  Sort, celui de la source du contexte, ou les fait entendre à `entendueAM` sur place. Sans crochet (moteur pur), l'op reste inerte. LDB 48 l.100 ; LRCC 23 l.269 ; CRB 070 l.365 */
  onZoneDeplacee?: (cible: Combatant, ctx: OpsCtx, entendueAM?: number) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/retraitDuJeu.crochetDuRetraitDuJeu`) : sort `cible` de la rencontre, que l'effet déjà posé
   *  y ramène. Sans crochet (moteur pur), seul l'effet se pose. VDM 57 l.148 */
  onRetraitDuJeu?: (cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/sortDetourne.crochetDuSortDetourne`) : détourne le Sort que `cible` vient de réussir vers `caster`.
   *  Sans crochet (moteur pur), l'op reste inerte. VDM 96 l.101-112 */
  onSortDetourne?: (op: Extract<GameOp, { op: 'detournerLeSort' }>, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/crochets.crochetDuCavalier`) : joue le Flow d'`aLAutreEnSelle` sur le cavalier ou la monture de `cible`, ou
   *  jette `cible` de sa monture. Sans crochet (moteur pur), l'op reste inerte. VDM 69 l.31 */
  onCavalier?: (op: Extract<GameOp, { op: 'aLAutreEnSelle' | 'desarconner' }>, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Point où se pose la zone d'une op `zone`, ou autour duquel arrivent les créatures d'une op `summon`, quand ce n'est pas la
   *  case de sa cible : le point d'arrivée d'une arme lancée qui manque (LDB 14 l.140 ; #4202), la zone visée du Sort
   *  (LDB 50 l.94, l.106). */
  centreDeZone?: { x: number; y: number; z?: number };
  /** Les cases que couvre la Zone d'Effet du Sort. LDB 47 l.28 */
  casesDeZone?: readonly { x: number; y: number; z?: number }[];
  /** Ids des combattants que le lancer laisse désigner (nœud `repartition`) : ceux que le Sort touche ou, sans zone ni
   *  nombre de cibles, ceux à sa portée (`noyau/combat/apresLeLancer.ciblesDesignables`). VDM 39 l.186 ; Lustria 78 l.77, l.105 */
  ciblesDesignables?: readonly string[];
  /** Ids des combattants que le lancer a atteints, que garde un geste offert (`ActiveEffect.gesteOffert.cibles`) et que compte
   *  la Condition `touches`. LDB 49 l.43 ; ADE3 64 l.21 */
  ciblesDuSort?: readonly string[];
  /** ARME du coup courant — quand un `op:'wounds' { weaponHit:true }` résout les Blessures comme un coup
   *  d'arme (`woundsFromHit` : qualités + armure à `location` + BE). Posé par le routeur d'attaque (S4) et
   *  par les effets d'AIRE d'une arme (munitions). Absent → l'op reste en mode Formula. */
  weapon?: Weapon;
  /** Le jet pour toucher de ce coup d'arme, que lit l'armure de la cible, ou le Test d'Incantation du lancer, qui place le Projectile que
   *  son Flow émet. LDB 63 l.84 ; CRB 087 l.48 ; LDB 46 l.104 */
  jet?: JetPourToucher;
  /** L'arme TENUE que vise le coup courant (l'arme de parade du désarmé, CRB 021 l.195) : l'op `disarm` la fait perdre au
   *  lieu de résoudre la main depuis `location`. */
  armeVisee?: Weapon;
  /** Uid de l'objet que `caster` vient d'utiliser (`onObjetUtilise`), porté par la cible ou pièce d'un de ses postes. DPG 34 l.431 */
  objetUtilise?: string;
}

/**
 * Durée d'un effet actif posé au cours d'une incantation, dérivée du contexte. Échelles mutuellement
 * exclusives (cf. `engine/duration.ts`) : horloge (minutes/heures/jours, LDB 47) prime ; sinon Rounds ;
 * sinon permanent (effet sans durée déclarée, retiré explicitement) — aucune sentinelle de repli.
 */
export function durationFromCtx(ctx: Pick<OpsCtx, 'defaultUntilTime' | 'defaultDurationRounds' | 'defaultDuree'>): Duration {
  if (ctx.defaultDuree) return ctx.defaultDuree;
  if (ctx.defaultUntilTime != null) return { scale: 'clock', until: ctx.defaultUntilTime };
  if (ctx.defaultDurationRounds != null) return { scale: 'rounds', left: ctx.defaultDurationRounds };
  return { scale: 'permanent' };
}

/** Ce que lit `durationFromCtx` pour rendre la durée `d`. LDB 46 l.122 */
export const ctxDeLaDuree = (d: Duration): Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime' | 'defaultDuree'> =>
  d.scale === 'rounds' ? { defaultDurationRounds: d.left } : d.scale === 'clock' ? { defaultUntilTime: d.until } : d.scale === 'permanent' ? {} : { defaultDuree: { ...d } };

/** Ce qu'une Blessure critique illusoire garde du Sort qui la donne : ses Rounds, son nom, son identité. RM 48 l.405 */
export type SortDeLIllusion = Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime' | 'sourceSpell' | 'sourceSpellId' | 'label'>;
/** La part de ce contexte que garde la Blessure critique illusoire. */
export const sortDeLIllusion = ({ defaultDurationRounds, defaultUntilTime, sourceSpell, sourceSpellId, label }: OpsCtx): SortDeLIllusion => ({
  ...(defaultDurationRounds === undefined ? {} : { defaultDurationRounds }), ...(defaultUntilTime === undefined ? {} : { defaultUntilTime }),
  ...(sourceSpell ? { sourceSpell } : {}), ...(sourceSpellId ? { sourceSpellId } : {}), ...(label ? { label } : {}),
});

/** Ce qu'un `reveler` fait dire à la partie ; ce que la cible porte se lit sur elle. */
export type RevelationAuLanceur = Omit<Extract<GameOp, { op: 'reveler' }>, 'quoi'> & { quoi: Exclude<Extract<GameOp, { op: 'reveler' }>['quoi'], 'maladies' | 'objetsMagiques'> };

/** Champs de DURÉE qu'une op peut porter — consommés à la pose par `durationFromOp`. */
interface OpDuree { durationRounds?: Formula; durationMinutes?: Formula; durationHours?: Formula; durationDays?: Formula; durationWeeks?: Formula; jusquALAube?: true; penitences?: number }

/** L'op porte-t-elle une durée d'HORLOGE intrinsèque ? */
export function aUneHorloge(o: OpDuree): boolean {
  return o.durationMinutes != null || o.durationHours != null || o.durationDays != null || o.durationWeeks != null || !!o.jusquALAube;
}

/** Minutes d'HORLOGE intrinsèques de l'op, résolues UNE fois dans `ctx` ; `undefined` sans champ
 *  d'horloge. */
export function minutesDHorloge(o: OpDuree, sujets: SujetsDeFormule, ctx: OpsCtx): number | undefined {
  if (!aUneHorloge(o)) return undefined;
  if (o.jusquALAube) return minutesJusquALAube(garanti(ctx.now, 'jusquALAube', 'heure de jeu'), catalogueDu(ctx));
  return formuleDuCtx(o.durationMinutes ?? 0, sujets, ctx) + formuleDuCtx(o.durationHours ?? 0, sujets, ctx) * 60
    + formuleDuCtx(o.durationDays ?? 0, sujets, ctx) * MINUTES_PER_DAY
    + formuleDuCtx(o.durationWeeks ?? 0, sujets, ctx) * minutesParSemaine(catalogueDu(ctx));
}

/** Résout `f` dans le contexte `ctx` de l'op qui la porte : TOUS les termes de contexte (`rolled`, `indiceOf`,
 *  `stacks`, `engagedAdvantageGap`, `woundsDealt`, `degatsDuCoup`, `sl`) y valent leur valeur courante — un terme qu'un
 *  site omettrait vaudrait 0 en silence. `ctx` est lu à l'appel : `woundsDealt` est vivant pendant la
 *  boucle d'`applyOps`. */
export function formuleDuCtx(f: Formula, sujets: SujetsDeFormule, ctx: OpsCtx): number {
  const cat = catalogueDu(ctx);
  return resolveFormula(f, { ...referentDuLancer(sujets.ref, sujets.cible, cat), degatsDuCoup: () => ctx.degatsDuCoup ?? 0, niDuSort: () => entreeDe('spells', ctx.sourceSpellId, cat)?.cn ?? 0, ...(ctx.hull ? { reserve: caracDuCombattant(ctx.hull, cat).reserve } : {}) }, ctx.rolled, ctx.indice, ctx.stacks, ctx.engagedAdvantageGap, ctx.woundsDealt, ctx, cat);
}

/** Les sujets d'une Formule d'op : son référent (`ref`, le lanceur à défaut la cible) et la cible de l'op (`surLaCible`). */
export interface SujetsDeFormule { ref: Combatant; cible: Combatant }

/** La quantité par DR `q` d'une op, dans son contexte (`quantiteParDR`). */
export const quantiteDuCtx = (q: FormuleParDR | undefined, sujets: SujetsDeFormule, ctx: OpsCtx): number =>
  quantiteParDR(q, ctx, referentDuLancer(sujets.ref, sujets.cible, catalogueDu(ctx)), catalogueDu(ctx));

/** Le nombre d'une op dans son contexte : sa base et ce que ses DR y ajoutent (`quantiteDuCtx`), `max` au plus. LDB 47 l.17 ; VDM 27 l.88 */
export const nombreParDR = ({ count = 0, parDR, max }: { count?: Formula; parDR?: FormuleParDR; max?: Formula }, sujets: SujetsDeFormule, ctx: OpsCtx): number =>
  Math.min(max === undefined ? Infinity : formuleDuCtx(max, sujets, ctx), formuleDuCtx(count, sujets, ctx) + quantiteDuCtx(parDR, sujets, ctx));

/** La distance d'une poussée ou d'une téléportation : ses mètres, plus ceux de chaque palier de DR. LDB 47 l.477, l.513 */
export function distanceDuCtx(o: Extract<GameOp, { op: 'push' | 'teleport' }>, sujets: SujetsDeFormule, ctx: OpsCtx): number {
  return Math.max(0, formuleDuCtx(o.metres, sujets, ctx)) + quantiteDuCtx(o.parDR, sujets, ctx);
}

/** Durée INTRINSÈQUE portée par l'op (Rounds, Pénitences, sinon horloge depuis `ctx.now`), à défaut celle du
 *  contexte — mêmes échelles exclusives que `durationFromCtx` (LDB 47). Un minimum de durée vit dans
 *  la FORMULE de l'entrée (`{minimum, of}`), jamais au site d'appel. */
export function durationFromOp(o: OpDuree, ctx: OpsCtx, sujets: SujetsDeFormule): Duration {
  if (o.durationRounds != null) return { scale: 'rounds', left: formuleDuCtx(o.durationRounds, sujets, ctx) };
  if (o.penitences != null) return { scale: 'penitences', left: o.penitences };
  const minutes = minutesDHorloge(o, sujets, ctx);
  if (minutes != null) return { scale: 'clock', until: garanti(ctx.now, 'échéance', 'heure de jeu') + minutes };
  return durationFromCtx(ctx);
}

/** La durée `d` d'une rangée, tirée UNE fois pour toutes ses ops, dans les champs que lit `durationFromCtx`. CRB 070 l.177 */
export function dureeDuCtx(d: OpDuree, sujet: Combatant, ctx: OpsCtx): Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'> {
  const duree = durationFromOp(d, ctx, { ref: sujet, cible: sujet });
  return duree.scale === 'rounds' ? { defaultDurationRounds: duree.left } : duree.scale === 'clock' ? { defaultUntilTime: duree.until } : {};
}

/** La durée que l'op `o` déclare en donnée : jusqu'à la fin du prochain Tour de l'auteur des ops (`OpsCtx.tourDeLAuteur`),
 *  ses Rounds, ses heures, ses jours, ses Pénitences, sinon `sansEcheance`. CRB 047 l.89 ; CRB 021 l.63 ; CRB 021 l.199 ;
 *  CRB 021 l.592 ; LDB 40 l.82-83 */
export function dureeDeclaree(o: OpDuree & { jusquALaFinDuProchainTour?: true }, ctx: OpsCtx, sujets: SujetsDeFormule, sansEcheance: Duration): Duration {
  if (o.jusquALaFinDuProchainTour) return jusquALaFinDuProchainTourDe(garanti(ctx.auteurId, 'échéance', 'auteur de l’op'), !!ctx.tourDeLAuteur);
  return o.durationRounds != null || o.penitences != null || aUneHorloge(o) ? durationFromOp(o, ctx, sujets) : sansEcheance;
}

/** L'op telle qu'elle vit en PASSIF : ses champs de durée sont consommés à la pose (l'`ActiveEffect`
 *  porteur EST la durée), comme le canal de l'État porté (`data/schemas/grammaire/mecanique/`). */
export function sansDuree<T extends OpDuree>(o: T): T extends unknown ? Omit<T, keyof OpDuree> : never {
  const passif = { ...o };
  delete passif.durationRounds;
  delete passif.durationMinutes;
  delete passif.durationHours;
  delete passif.durationDays;
  delete passif.durationWeeks;
  delete passif.jusquALAube;
  delete passif.penitences;
  return passif as unknown as T extends unknown ? Omit<T, keyof OpDuree> : never;
}

/** Le Test, de Force Mentale ou de la Compétence nommée, qui ouvre à `attaquant` l'attaque de `cible` (`attackWardFM`), la plus dure de
 *  ses gardes ; `undefined` sans garde. Lu par le joueur et par l'IA. LDB 41 l.142 ; ADE II 21 l.238 ; CRB 066 l.151 */
export function gardeParFM(attaquant: Combatant, cible: Combatant, cat: Catalogue = catalogueDuProcessus()): Pick<Extract<OpPassive, { op: 'attackWardFM' }>, 'difficulty' | 'skill'> | undefined {
  return passiveMods(cible, cat)
    .flatMap(({ op }) => (op.op === 'attackWardFM' && (!op.trait || hasTrait(attaquant, op.trait.id, cat)) ? [op] : []))
    .sort((a, b) => DIFFICULTY_LADDER.indexOf(b.difficulty) - DIFFICULTY_LADDER.indexOf(a.difficulty))[0];
}

/** Le rang de la plus facile des voies du Test `test`. LDB 12 l.196 */
export const rangDeLaPlusFacile = (test: TestAuChoix): number => Math.min(...voiesDuTestAuChoix(test).map((v) => DIFFICULTY_LADDER.indexOf(v.difficulty)));

/** Le Test que `acteur` réussit avant un acte hostile contre `cible` (`testDAgir.contre`), le plus dur ; `undefined` sans lui.
 *  TOS 28 l.13, l.190 */
export function testAvantLHostilite(acteur: Combatant, cible: Combatant): ({ effet: ActiveEffect } & TestDAgir) | undefined {
  const gardes = (porteur: Combatant, autre: Combatant, reciproque: boolean) => effetsAgissants(porteur).flatMap((effet) =>
    (effet.testDAgir?.contre === autre.id && (!reciproque || effet.testDAgir.reciproque) ? [{ effet, ...effet.testDAgir }] : []));
  return [...gardes(acteur, cible, false), ...gardes(cible, acteur, true)].sort((a, b) => rangDeLaPlusFacile(b.test) - rangDeLaPlusFacile(a.test))[0];
}

/** La charge d'une instance de Trait telle qu'un fait la porte : sans sa provenance, ses conférés ni son état d'instance. */
export function chargeDuTrait({ src: _provenance, confere: _conferes, uid: _uid, etatDArme: _etat, usure: _usure, ...charge }: TraitInstance) {
  return charge;
}

/** Message UNIQUE du refus « récurrence à l'horloge » — rendu au PARSE (`data/schemas/grammaire/mecanique/`)
 *  et à l'application (`applyOps`), mot pour mot. */
export function messageRecurrenceHorloge(id: string): string {
  return t('op.err.recurrenceHorloge', { id });
}

/** La durée de ce que l'op `o` porte, la sienne ou celle de sa source : la grammaire en exige une (`refusSansDuree`,
 *  `data/schemas/grammaire/mecanique/regimes.ts`). #1695 ; #6723 */
export function dureePortee(o: OpDuree & { op: string }, ctx: OpsCtx, sujets: SujetsDeFormule): Duration {
  const duree = durationFromOp(o, ctx, sujets);
  return garanti(duree.scale === 'permanent' ? undefined : duree, o.op, 'durée de l’op ou de sa source');
}

/** Ce que l'effet garde du lancement qui le pose, dont la dissipation et `duMemeLancement` le reconnaissent. */
export const traceDuLancement = (ctx: OpsCtx): Pick<ActiveEffect, 'spell' | 'sourceSpellId' | 'lancement'> => ({
  ...(ctx.sourceSpell ? { spell: ctx.sourceSpell } : {}), ...(ctx.sourceSpellId ? { sourceSpellId: ctx.sourceSpellId } : {}), ...(ctx.lancement ? { lancement: ctx.lancement } : {}),
});

/** `e` est-il l'œuvre du lancement de `ctx` ? Une option de Surincantation s'y ajoute. LDB 47 l.17 */
export const duMemeLancement = (e: ActiveEffect, ctx: OpsCtx): boolean => e.lancement === ctx.lancement && e.sourceSpellId === ctx.sourceSpellId;

/** La perte de tour `perte` une fois l'un de ses tours passé, `undefined` au dernier. VDM 27 l.110 */
export const unTourDeMoins = <P extends { tours?: number }>({ tours = 1, ...perte }: P): P | undefined =>
  (tours > 1 ? { ...perte, ...(tours > 2 ? { tours: tours - 1 } : {}) } as P : undefined);

/** La chute de `metres` que joue la fin de l'effet qui soulève. VDM 27 l.65 */
export const chuteDe = (metres: number): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'fall', hauteur: { metres } }] } });

/** Pose sur `c` l'effet actif `effet`, au nom de la source du contexte, pour la durée `duration`. */
export function poserLEffet(c: Combatant, ctx: OpsCtx, duration: Duration, effet: Omit<ActiveEffect, 'label' | 'bonus' | 'duration'>): void {
  (c.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration, ...effet });
}

/** Pose un effet actif PORTEUR : ops RÉCURRENTES (`opsPerRound`, re-jouées chaque fin de Round par `endOfRound`),
 *  Flow d'expiration (`flowAtExpiry`), effets déclenchés (`effects`), passifs (`passive`), geste (`gesteOffert`) ou manœuvre (`manoeuvreOfferte`) offerts au porteur. Durée : celle que l'op PORTE (`duration`), sinon celle du sort (`ctx`), Surincantation
 *  de Durée incluse. L'effet garde de ce contexte ce que le re-jeu relaie : l'origine du coup et le DR d'Incantation. VDM 63 l.267 */
export function poserUnPorteur(target: Combatant, porte: Pick<ActiveEffect, 'opsPerRound' | 'flowAtExpiry' | 'objetUid' | 'surDissipation' | 'effects' | 'roundsDepuisLaPose' | 'casesDeZone' | 'gesteOffert' | 'retireDuJeu' | 'manoeuvreOfferte' | 'gardeDesCommandements' | 'effectId' | 'corruptionContenue' | 'passive' | 'spell' | 'sourceSpellId' | 'tantQueEtat'> & { label?: string }, ctx: OpsCtx, duration?: Duration): void {
  target.activeEffects = target.activeEffects ?? [];
  const { effectId } = porte;
  target.activeEffects.push({
    label: effectId === undefined ? nomDeSource(ctx) : ctx.label ?? libelleDeValeur(effetDurableSchema, effectId), bonus: 0,
    duration: duration ?? durationFromCtx(ctx),
    ...(ctx.origineDuCoup ? { origineDuCoup: ctx.origineDuCoup } : {}),
    ...(ctx.drDIncantation !== undefined ? { drDIncantation: ctx.drDIncantation } : {}),
    ...porte,
  });
}

/** Joue `reprise` sur `c` au terme de la Durée du contexte. VDM 33 l.270-274 */
export const reprendreAuTerme = (c: Combatant, reprise: GameOp, ctx: OpsCtx): void =>
  poserUnPorteur(c, { flowAtExpiry: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [reprise] } } }, ctx);

/**
 * PROVENANCE d'effets déclenchés qu'une op FOND dans un objet (`augmentWeapon`/`grantWeapon` :
 * l'enchantement d'un sort, le poison d'un consommable, l'arme invoquée) — les effets gardent
 * l'ENTITÉ qui les a posés (`ctx.source`), au lieu d'hériter de celle de l'ARME porteuse au moment
 * du dispatch (`effectSourcesOf`, qui ne tague QUE ce qui n'a pas déjà de source).
 *
 * Sans elle, la Morsure de l'hiver enduite sur une épée se présente comme l'ÉPÉE : la pastille
 * d'effet ouvrirait la fiche de l'arme, et l'enjeu du Test qu'elle exige dirait « ce qui se joue :
 * Épée » au lieu du sort (#1262 V2 L6d). Immuable (clone partiel) ; sans `source`, inchangés — un
 * effet EN PROPRE de l'objet (Déchireur de sociabilité) reste, lui, attribué à l'objet, ce qui est juste.
 */
export function stampSource(effects: TriggeredEffect[], source?: EffectSource): TriggeredEffect[] {
  if (!source) return effects;
  return effects.map((e) => (e.source ? e : { ...e, source }));
}

/** Ajoute une dose à l'enchant que l'origine `origine` a posé sur `item`, quand un effet à la touche de cet enchant résiste à
 *  la menace que dose le cœur de `cat` : chacun de ces Tests y gagne une dose. Rend cet enchant, rien sinon.
 *  CRB 040 l.11 */
export function ajouterUneDose(item: ItemInstance, origine: CodexTarget | undefined, cat: Catalogue): WeaponEnchant | undefined {
  const menace = dosageDe(cat)?.menace;
  if (!menace || !origine) return undefined;
  for (const enchant of item.enchants ?? []) {
    let dose = false;
    const onHitEffects = enchant.onHitEffects?.map((e) => (!memeSource(effectRef(e), origine) ? e : { ...e, flow: reecrireFlow(e.flow, (n) => {
      if (n.kind !== 'test' || n.test.menace !== menace) return n;
      dose = true;
      return { ...n, test: { ...n.test, doses: (n.test.doses ?? 1) + 1 } };
    }) }));
    if (!dose) continue;
    enchant.onHitEffects = onHitEffects;
    return enchant;
  }
  return undefined;
}

/**
 * ZONE d'une AURA DE GARDE (Dôme, Bouclier anti-flèches) ou de ce que révèle un sort (LDB 43 l.28) — elle n'est PAS un paramètre de l'op : elle
 * est déclarée UNE fois, par la ligne « Cible » du sort qui la pose (ZdE en DIAMÈTRE, LDB 47 l.28), et
 * arrive ici DÉJÀ RÉSOLUE (`OpsCtx.sourceSpell.zde`). Aucune arithmétique de zone dans l'op.
 *
 * `porteur` : la cible de CET `applyOps` est le lanceur, donc celui qui ÉRIGE la zone — les autres n'y
 * sont que couverts, et leur ligne de journal le dit courtément (au lieu de répéter la zone à chacun).
 *
 * FAIL-FAST : une aura posée hors d'un sort à ZdE n'a AUCUNE zone où se mesurer ; la deviner (un rayon
 * par défaut) rendrait une protection que personne n'a déclarée.
 */
export function rayonDeGarde(ctx: OpsCtx, op: string): number {
  const zde = ctx.sourceSpell?.zde;
  if (!zde) {
    throw new Error(`op « ${op} » : aucune Zone d'Effet à lire — la zone d'une aura de garde vient de la `
      + "ligne « Cible » du sort qui la pose (LDB 47 l.28), et ce contexte n'en porte pas.");
  }
  return zde.rayonM;
}

// PARTITION TOTALE des champs d'`OpsCtx` pour le canal op → applier (#1508) — quatre seaux, et un
// champ d'`OpsCtx` appartient à EXACTEMENT un.
//
// Une feuille d'ops DIFFÉRÉE (ses dés ouverts à la porte) se reprend PLUS TARD, depuis une étape
// SÉRIALISÉE : son contexte traverse une sauvegarde et le réseau. Reconstruire « les quelques champs
// dont on se souvient » en perdrait le reste (`{woundsDealt}` d'EDO 78-82 tomberait à 0). La totalité est
// tenue AU TYPE (`_OpsCtxPartitionTotale` ci-dessous) : ajouter un champ à `OpsCtx` sans le classer ici
// ne compile pas — aucune liste à la main ne peut dériver en silence.
/** GELÉS : primitifs/données pures, portés VERBATIM par le `meta` de l'étape (sérialisables, coop). */
export const OPS_CTX_GELES = [
  'sourceSpell', 'sourceSpellId', 'sortDissipe', 'lancement', 'divinite', 'sortDuContrecoup', 'grimoire', 'aire', 'formeChoisie', 'label', 'source', 'objet', 'cuvee', 'gravure', 'sansMunitions', 'nonIdentifie', 'causeDeLEvenement', 'effectId', 'blessuresAuTotal', 'auteurId',
  'defaultDurationRounds', 'defaultUntilTime', 'defaultDuree', 'now', 'auFeuDuCamp', 'round', 'issue', 'drDIncantation', 'jetDeLAuteur', 'drDOption', 'overcastDurationSteps', 'overcastDamageSteps', 'chosenTableRolls',
  'issueTue', 'woundsDealt', 'degatsDuCoup', 'blessuresRecues', 'miracleCompte', 'defenses', 'rolled', 'indice', 'stacks', 'engagedAdvantageGap',
  'engagedAdvantageLead', 'location', 'emplacement', 'membreAleatoire', 'causeDeRetenue', 'attackKind', 'origineDuCoup', 'magique', 'typesDesDegats', 'critiqueId', 'regenerable', 'matiereAdverse', 'contactDuCorps', 'groupeAdverse', 'mainAdverse', 'startleCause', 'affliction', 'cibleEnVue',
  'aBougeOuAgi', 'horsDuTour', 'elanEnJeu', 'incantationCritique', 'alliesAuContact', 'weapon', 'jet', 'centreDeZone', 'casesDeZone', 'ciblesDesignables', 'ciblesDuSort', 'tourDeLAuteur', 'tourQuiSOuvre', 'armeVisee', 'objetUtilise', 'trajet', 'pertesDeFinDeRound', 'franchissement',
] as const;
/** PAR RÉFÉRENCE : des Combattants — leur ID voyage, l'état les redonne (`actorIn`/`coqueParId`). */
export const OPS_CTX_PAR_REFERENCE = ['caster', 'victime', 'hull', 'crew'] as const;
/** REBÂTIS à la reprise par un chemin NOMMÉ (`noyau/effets/ops.ctxRepris`) : la fabrique d'ids et le catalogue de la partie,
 *  le nom des individus, le résolveur d'objets et les hooks de Corruption (`noyau/corruptionFlow.crochetsDeCorruption`), de perte hors coup, d'Avantage
 *  et du sol, qui reçoivent leur cible en argument, et les dés eux-mêmes (relus sur les étapes
 *  sœurs — jamais recopiés). */
export const OPS_CTX_REBATIS = ['onMeteo', 'martyrDe', 'onTourPerdu', 'idNeuf', 'catalogue', 'resolveTrapping', 'onCorruption', 'onCorruptionExposure', 'onMutationAuChoix', 'onProjectile', 'onPerteHorsCoup', 'onBlessureCritique', 'onDissiper', 'onRevelation', 'onZoneDeplacee', 'onRetraitDuJeu', 'onSortDetourne', 'onEtatDuLieu', 'onPhenomeneADemeure', 'onConception', 'onBruit', 'onFeuDuDecor', 'onDecorAgrandi', 'onPorteDuDecor', 'onPiegeAlentour', 'onTestImpose', 'onPieceMenacee', 'onChute', 'onPerteDAppui', 'onCoqueEnFlammes', 'onRemontee', 'onTempsDeMaladie', 'onGainAdvantage', 'onSpendAdvantage', 'onLacher', 'onZone', 'onInvocation', 'onReconstitution', 'onOrdre', 'onImparfaite', 'onOups', 'onFrayeur', 'onPoussee', 'onTeleportation', 'onChoixDOp', 'onBetePossedee', 'onCavalier', 'onDon', 'nomDIndividu', 'des', 'onOccupant'] as const;

type CleClassee =
  | (typeof OPS_CTX_GELES)[number] | (typeof OPS_CTX_PAR_REFERENCE)[number]
  | (typeof OPS_CTX_REBATIS)[number];
/** Les champs d'`OpsCtx` qu'AUCUN seau ne réclame — `never` tant que la partition est totale. */
export type CleOpsCtxNonClassee = Exclude<keyof OpsCtx, CleClassee>;
/** TOTALITÉ AU TYPE : si `CleOpsCtxNonClassee` cesse d'être `never` (champ ajouté à `OpsCtx` sans seau),
 *  ce type devient `false` et `tsc` échoue ICI, en nommant le champ. */
export type _OpsCtxPartitionTotale = [CleOpsCtxNonClassee] extends [never] ? true
  : ['CHAMP D_OpsCtx NON CLASSÉ — le classer dans OPS_CTX_GELES / _PAR_REFERENCE / _REBATIS', CleOpsCtxNonClassee];
const _partitionTotale: _OpsCtxPartitionTotale = true;
void _partitionTotale;

/** Le contexte d'ops d'un Flow, sans sa fabrique d'ids : son auteur, quand il ne le dit pas, est l'acteur
 *  du Flow qui le joue (`auteurDuFlow`). #5347 */
export type ContexteDOps = Omit<OpsCtx, 'idNeuf' | 'auteurId'> & Partial<Pick<OpsCtx, 'auteurId'>>;
/** L'auteur des ops d'un Flow joué par `acteur` : celui que son contexte nomme (`null` compris), sinon l'acteur. #5347 */
export const auteurDuFlow = (oc: ContexteDOps | undefined, acteur: Combatant | undefined): string | null =>
  oc?.auteurId !== undefined ? oc.auteurId : acteur?.id ?? null;
/** L'auteur des ops d'un effet de `porteur` : la source de l'État qui le porte, sinon le porteur. #5347 */
export const auteurDeLEffet = (porteur: Combatant, source: EffectSource | undefined): string | null =>
  source?.kind === 'etat' ? sourceDeLEtat(porteur, source.id) : porteur.id;

/** Le CONTEXTE GELÉ d'une feuille différée — la part d'`OpsCtx` qui voyage telle quelle. */
export type OpsCtxGele = Pick<OpsCtx, (typeof OPS_CTX_GELES)[number]>;

/** GÈLE la part sérialisable d'un `OpsCtx` (champs `undefined` omis — un `meta` snapshoté en JSON ne
 *  porte pas de trous). Lecture UNIQUE de `OPS_CTX_GELES` : rien à tenir à jour ailleurs. */
export function gelerOpsCtx(ctx: OpsCtx): OpsCtxGele {
  const out: Record<string, unknown> = {};
  for (const k of OPS_CTX_GELES) if (ctx[k] !== undefined) out[k] = ctx[k];
  return out as OpsCtxGele;
}

/** La minute de jeu où finit la durée `duree` d'une op sur un objet, comptée du contexte ; `undefined`, à demeure. */
export const minuteDeFin = (duree: Duration, { now }: Pick<OpsCtx, 'now'>): number | undefined =>
  (duree.scale === 'clock' ? duree.until : duree.scale === 'rounds' ? garanti(now, 'échéance', 'heure de jeu') + duree.left * TIME_COST.combatRound : undefined);

/** L'entité qui joue les ops du contexte `ctx` : sa `source`, sinon le sort `sourceSpellId` ; aucune sans l'une ni l'autre. */
export const sourceDuCtx = (ctx: Pick<OpsCtx, 'source' | 'sourceSpellId'>): EffectSource | undefined =>
  ctx.source ?? (ctx.sourceSpellId ? { kind: 'sort', id: ctx.sourceSpellId } : undefined);

/** Attribue à l'entité du contexte `ctx` les effets actifs de `c` posés depuis `avant` : identité et NI du Sort (Dissipation,
 *  `sourceSpell`), id et lancer de tout lancement (`sourceSpellId`, `lancement`), id stable de l'effet en cours (`effectId`),
 *  Blessure critique (`critiqueId`, `regenerable`) et source. LDB 46 */
export function attribuerLesEffetsPoses(c: Combatant, avant: ReadonlySet<ActiveEffect>, ctx: Pick<OpsCtx, 'sourceSpell' | 'sourceSpellId' | 'lancement' | 'effectId' | 'critiqueId' | 'regenerable' | 'source'>): void {
  const source = structuredClone(ctx.source); // #2097
  for (const e of c.activeEffects ?? []) {
    if (avant.has(e)) continue;
    if (ctx.critiqueId && !e.critiqueId) e.critiqueId = ctx.critiqueId;
    if (ctx.regenerable && !e.regenerable) e.regenerable = ctx.regenerable;
    // CRB 071 l.87
    if (ctx.sourceSpell && !e.spell && !(e.attrMods && e.duration.scale === 'permanent')) e.spell = ctx.sourceSpell;
    if (ctx.sourceSpellId && !e.sourceSpellId) e.sourceSpellId = ctx.sourceSpellId;
    if (ctx.lancement && !e.lancement) e.lancement = ctx.lancement;
    if (ctx.effectId && !e.effectId) e.effectId = ctx.effectId;
    if (source && !e.source) e.source = source;
  }
}

/** `effects`, ce que leurs ops lisent du lancement figé à la pose : leurs Blessures au DR du Test d'Incantation, les heures des
 *  effets qu'ils posent. HEPG 42 l.107, l.139 */
export const auDRDIncantation = (effects: TriggeredEffect[], sujets: Parameters<typeof formuleDuCtx>[1], ctx: OpsCtx): TriggeredEffect[] => effects.map((e) => ({ ...e, flow: reecrireLesOps(e.flow, (o) => {
  if (o.op === 'effetsDeclenches') return { ...o, ...(o.durationHours === undefined ? {} : { durationHours: formuleDuCtx(o.durationHours, sujets, ctx) }), effects: auDRDIncantation(o.effects, sujets, ctx) };
  if (o.op !== 'wounds' || o.parDR?.de !== 'incantation') return o;
  const { parDR, ...reste } = o;
  return { ...reste, amount: formuleDuCtx(o.amount, sujets, ctx) + slBonus(ctx, parDR) };
}) }));

/** La face du dé `cle` que la porte a posée pour les ops de `ctx`. #7587 */
export const deTombe = (ctx: Pick<OpsCtx, 'des'>, cle: string): number => garanti(ctx.des?.get(cle), cle, 'dé tombé à la porte');
