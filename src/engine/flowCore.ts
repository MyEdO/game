/**
 * FLOW CORE — le NOYAU PUR (engine) de la couche de LOGIQUE authorée du jeu : conditions → effets →
 * branches, façon liste de blocs imbriqués (RPG Maker / ink), pas de graphe à fils. UNE structure
 * récursive, sérialisation STABLE (c'est le contrat édité dans l'éditeur ET sauvegardé dans les
 * scènes/sorts). Elle subsume, à terme, `Effect[]` (la séquence), les branches `test`/dialogue, et les
 * conditions de trigger — source UNIQUE de la logique de contenu (triggers, dialogues, interactions,
 * pièges, sorts custom).
 *
 * POURQUOI EN `engine/` (règle 3 — le moteur reste PUR) : la feuille `effet` est GÉNÉRIQUE (`Flow<E>`).
 * Le défaut `EffectOp` (appliquer des `GameOp`) ne dépend QUE du moteur ; la couche `state` instancie
 * `Flow<Effect>` (la feuille devient l'union `Effect` complète : transition/dialogue/combat…, qui EST
 * state). Le moteur (ops/miscast/domainAttributes/types/magic/weaponDamage) ne référence que ce noyau.
 *
 * Discipline (briques stables, pas de DSL ouvert) :
 *  - ENSEMBLE CLOS de Conditions et de nœuds — la puissance vient de la COMPOSITION, pas de la
 *    croissance de l'ensemble. Ajouter un nœud « juste pour un sort » = échec.
 *  - PAS de boucle (arbre, jamais cyclique) : ni `while`, ni saut arrière → contenu raisonnable,
 *    pas de risque de boucle infinie.
 *  - Les Conditions sont PURES (lisent l'état, ne le mutent pas) ; les effets sont les feuilles `effet`.
 *
 * Ce module porte le MODÈLE, l'évaluation PURE des Conditions et la MARCHE d'exécution (`executerFlow` :
 * `sequence` et `si`). Ce que la marche
 * délègue (appliquer une feuille, ouvrir une modale de Test, suspendre, reprendre) vit chez ses hôtes
 * du noyau (`runFlow`, `runCombatFlow`…).
 */
import { ARG_TEMPLATE } from './indiceDeLInstance';
import type { z } from 'zod';
import type { ArbreDeFlow, NoeudsCommuns } from '../data/schemas/grammaire/mecanique/fabrique';
import type { CoutDuChoix } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { EffetDeclencheMoteur, GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Condition } from '../data/schemas/grammaire/mecanique/conditions';
import type {
  JetDecidable,
  Opposition,
  flowTestSchema,
  flowTestDeSceneSchema,
  testFixeSchema,
  testDeSceneSchema,
} from '../data/schemas/grammaire/mecanique/tests';
import type { effectTargetingSchema, effectTriggerSchema } from '../data/schemas/grammaire/mecanique/declencheurs';
import type { PeriodeDHorloge } from '../data/schemas/grammaire/valeurs/durees';
import type { Offre } from '../data/schemas/grammaire/offre';
import type { acteReconnuSchema } from '../data/schemas/grammaire/motivation';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { catalogueDu } from './catalogueDu';
import type { RaisonDuRefus } from './raisonsDuRefus';
import { type ContexteDeTest, type EffectSource } from './types';
import { estOpAChoix } from './opAChoix';
import { estNomDOpACrochet } from './famillesDOps';
import { opDemandeUnDe } from './faitsDOp';
import type { Formula } from './ops/formules';
import { type Id } from '../data/schemas/grammaire/ref';
import type { StakeRef } from '../data';
import { gelerLaConstante } from '../lib/gelerProfond';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { type ConditionCtx, evalCondition, type Purse, type CompareSubject } from './conditionsDuFlux';

// Type SEUL (effacé à la compilation — aucun cycle runtime) : `StakeRef` est la forme canonique de la
// zone d'enjeu, et la redéclarer ici serait la 2ᵉ source du même vocabulaire que #1117 combat.

export { poserEnjeu } from './enjeuDuTest';

/** EFFECTOP — la feuille PURE (engine) d'un `Flow` : applique des `GameOp` (Blessures/soin/État/charMod/
 *  Corruption/buffs… — vocabulaire PARTAGÉ avec les sorts, `engine/ops`) à une cible. C'est le DÉFAUT de
 *  la feuille générique `Flow<E>` ; la couche `state` élargit `E` à son union `Effect` (transition/
 *  dialogue/combat…). `on` = qui : `party`/`hero`/`navire` (scène, défaut `party` ; `navire` = le navire de
 *  campagne, `noyau/navireOps.ts`), `participants` (scène, branche d'un Test : cuit par `avecLesParticipants`),
 *  `compagnonsTemoins` (effet déclenché : cuit par `figerLEvenement`), `ciblesDuSort` (geste offert par un Sort : la cible du Sort
 *  contre qui il se joue, `ciblesDuGesteOffert`) ou `caster`/`target` (contexte d'incantation, résolu par le
 *  flux de sort). */
export interface EffectOp {
  type: 'ops';
  ops: GameOp[];
  on?: 'groupe' | 'porteurs' | 'morts' | 'captifs' | 'heros' | 'navire' | 'membreAuHasard' | 'combattants' | 'combattantAuHasard' | 'participants' | 'compagnonsTemoins' | 'ciblesDuSort' | 'caster' | 'target' | CibleDeRole | CibleDeVolontaires;
  heroId?: string;
  /** Cible de scène explicite portant sur les membres hors scène. */
  portee?: 'compagnie';
  /** Échéance d'HORLOGE (minute `gameTime`) des effets DURABLES posés par ces ops — BAKÉE sur la feuille
   *  (durée d'un consommable résolue AU BOIRE, `bakeConsumableFlow`) pour SURVIVRE aux suspensions (une
   *  branche de `test` voyage sérialisée dans un pending/meta, jamais une closure). Lue par `leafOpsCtx`
   *  à CHAQUE point d'application d'un EffectOp → `ctx.defaultUntilTime`. Absente = durée du contexte. */
  untilTime?: number;
  /** Libellé de SOURCE des ActiveEffect posés (nom du consommable) — baké avec `untilTime` (même raison). */
  label?: string;
  /** Entité SOURCE des ActiveEffect posés (le consommable, l'origine d'une op `delayed`), bakée avec `label` (même raison). */
  source?: EffectSource;
  /** DURÉE en jours des effets durables, TIRÉE une fois à l'application de la feuille puis bakée en
   *  `untilTime` (exclusive de lui) par l'exécuteur qui la résout (handler de scène `ops`). MDG 79 l.84, l.94 */
  pendantJours?: Formula;
}

/** Cible d'une feuille de SCÈNE : le ou les marins ÉPINGLÉS au rôle d'équipage `role` (`Combatant.shipRole`),
 *  forme de `crewTargetSchema`. MDG 79 l.94 */
export interface CibleDeRole { role: { id: Id<'crewRole'> } }

/** Cible d'une feuille de SCÈNE : les héros qui choisissent d'en être, chacun à son siège, sous `volontaires`
 *  (la question posée). MDG 79 l.75 */
export interface CibleDeVolontaires { volontaires: string }

/** OpsCtx d'une FEUILLE EffectOp : le contexte de l'appelant SURCHARGÉ par les champs bakés de la feuille
 *  (`untilTime` → durée d'horloge, `label` et `source` → provenance). SOURCE UNIQUE — tous les exécuteurs d'EffectOp
 *  (handler de scène `ops`, `runCombatFlow`, `runPureFlowLines`, runner de consommable) DOIVENT l'appliquer,
 *  sinon une branche suspendue perdrait sa durée (charMod permanent au lieu de « 2d10 minutes »). */
export function leafOpsCtx<C extends { defaultUntilTime?: number; label?: string; source?: EffectSource }>(base: C, e: EffectOp): C {
  if (e.pendantJours != null) throw new Error(`EffectOp${e.label ? ` « ${e.label} »` : ''} : \`pendantJours\` non résolu — seul le handler de scène \`ops\` le tire et le bake en \`untilTime\`.`);
  if (e.untilTime == null && e.label == null && e.source == null) return base;
  return {
    ...base,
    ...(e.untilTime != null ? { defaultUntilTime: e.untilTime } : {}),
    ...(e.label != null ? { label: e.label } : {}),
    ...(e.source != null ? { source: e.source } : {}),
  };
}

export type { Condition } from '../data/schemas/grammaire/mecanique/conditions';

/** Les Conditions vraies d'un monde ou d'un site entiers, quel que soit le corps jugé. */
const KINDS_SANS_CORPS: ReadonlySet<Condition['kind']> = new Set<Condition['kind']>(['always', 'time', 'saison', 'pleinAir', 'calculDHumeur', 'milieu', 'phenomene', 'astreVisible', 'environnement', 'casterChaosDomain']);

/** Le côté `c` d'une comparaison se lit-il sur le lanceur, sans l'autre acteur ? */
const luDuLanceurSeul = (c: CompareSubject): boolean => typeof c === 'number' || ('who' in c && c.who === 'caster' && !('ecart' in c));

/** Ce que `cond` lit de la cible : son corps, à défaut sa case seule, ou rien, quand le lanceur et le lieu suffisent à la juger. */
export function cibleLue(cond: Condition): 'corps' | 'case' | undefined {
  switch (cond.kind) {
    case 'all': case 'any': {
      const lues = cond.of.map(cibleLue);
      return lues.includes('corps') ? 'corps' : lues.find((l) => l !== undefined);
    }
    case 'not': return cibleLue(cond.of);
    case 'eclairage': case 'terrain': return cond.who === 'caster' ? undefined : 'case';
    case 'regarde': return cond.who ? undefined : 'corps';
    case 'hasItem': return cond.portee === 'compagnie' && !cond.provenance ? undefined : 'corps'; // VDM 12 l.211
    case 'compare': return luDuLanceurSeul(cond.subject) && luDuLanceurSeul(cond.value) ? undefined : 'corps';
    case 'capability': case 'has': case 'visiblePassive': case 'personnageJoueur': case 'navire': case 'ouvrage': case 'immunitePsychologique': case 'profane': case 'nature': return cond.who === 'caster' ? undefined : 'corps';
    default: return KINDS_SANS_CORPS.has(cond.kind) ? undefined : 'corps';
  }
}

/** La table de `tables` qui se joue à la place de `tableId`, `undefined` si aucune : la remplaçante dont la Condition est
 *  vraie sous `ctx` (`remplace`), puis celle qui la remplace, jusqu'à épuisement, chacune une fois. Les tables `levees` ne remplacent rien.
 *  Lustria 87 l.7 ; Lustria 86 l.5 ; VDM 10 l.218, l.248 */
export function tableQuiRemplace(
  tables: readonly { readonly id: string; readonly remplace?: { readonly tables: readonly string[]; readonly when: Condition } }[],
  tableId: string, ctx: ConditionCtx, cat: Catalogue, levees: readonly string[] = [],
): string | undefined {
  const remplacante = tables.find(({ id, remplace }) => !levees.includes(id) && remplace?.tables.includes(tableId) && evalCondition(remplace.when, ctx, cat));
  return remplacante && (tableQuiRemplace(tables, remplacante.id, ctx, cat, [...levees, remplacante.id]) ?? remplacante.id);
}

/** Les Conditions fausses sous `ctx` qui tiennent `cond` fermée : chacune de ses conjointes, ou `cond` elle-même. HEPG 35 l.37 */
export function conditionsManquantes(cond: Condition, ctx: ConditionCtx, cat: Catalogue): Condition[] {
  if (cond.kind === 'all') return cond.of.flatMap((c) => conditionsManquantes(c, ctx, cat));
  return evalCondition(cond, ctx, cat) ? [] : [cond];
}

/** La raison de la fermeture de l'accès `acces` sous `ctx`, ou `null` : il est ouvert. Source unique du verdict d'un
 *  accès réservé (`Acces`), route, établissement, offre et Activité de voyage ; `when` posé exige `refus` (`refuserLAccesMuet`). PUR. */
export function refusDAcces(acces: Pick<Offre, 'when' | 'refus'>, ctx: ConditionCtx, cat: Catalogue = catalogueDu({ catalogue: ctx.monde?.cat })): Extract<RaisonDuRefus, { motif: 'accesReserve' }> | null {
  if (acces.when === undefined || evalCondition(acces.when, ctx, cat)) return null;
  const refus = garanti(acces.refus, 'refus', 'accès réservé');
  return { motif: 'accesReserve', texte: dataLabel((refus.cas?.find((c) => evalCondition(c.when, ctx, cat)) ?? refus).texte) };
}

/** Ce que la faction du groupe décide seule de la condition `cond` sous `ctx`, tout le reste pouvant changer ; `undefined` : elle n'en décide pas. */
function verdictDeLaFaction(cond: Condition, ctx: ConditionCtx): boolean | undefined {
  if (cond.kind === 'factionDuGroupe') return evalCondition(cond, ctx);
  if (cond.kind === 'not') { const v = verdictDeLaFaction(cond.of, ctx); return v === undefined ? undefined : !v; }
  if (cond.kind !== 'all' && cond.kind !== 'any') return undefined;
  const verdicts = cond.of.map((c) => verdictDeLaFaction(c, ctx)), decisif = cond.kind === 'any';
  return verdicts.includes(decisif) ? decisif : verdicts.includes(undefined) ? undefined : !decisif;
}

/** L'accès `acces` est-il fermé à la faction du groupe, quoi qu'elle fasse ? PUR. MyEdO/game#7875 */
export const fermeALaFaction = ({ when }: Pick<Offre, 'when'>, ctx: ConditionCtx): boolean => when !== undefined && verdictDeLaFaction(when, ctx) === false;

/** La condition `cond` demande-t-elle une faction au groupe ? Une faction qu'elle écarte n'en demande aucune. */
const demandeUneFaction = (cond: Condition): boolean =>
  (cond.kind === 'all' || cond.kind === 'any' ? cond.of.some(demandeUneFaction) : cond.kind === 'factionDuGroupe');

/** L'accès `acces` est-il propre à des factions ? PUR. MyEdO/game#7875 */
export const propreAUneFaction = ({ when }: Pick<Offre, 'when'>): boolean => when !== undefined && demandeUneFaction(when);

/** Construit le contexte d'évaluation depuis l'état de jeu (drapeaux/horloge/groupe/bourse) — source
 *  UNIQUE pour que tous les sites (triggers, `si`, choix de dialogue) lisent le MÊME état. */
export function conditionCtx(s: { flags: Record<string, boolean>; gameTime: number; party?: ConditionCtx['party']; money?: Purse; etats?: Record<string, string>; activites?: Readonly<Record<string, number>>; devoirs?: Readonly<Record<string, true>> }): ConditionCtx {
  return { flags: s.flags, gameTime: s.gameTime, party: s.party, money: s.money, etats: s.etats, ...(s.activites !== undefined ? { activites: s.activites } : {}), ...(s.devoirs !== undefined ? { devoirs: s.devoirs } : {}) };
}

/** Spécification d'un jet de compétence/caractéristique différé (→ modale) : la sortie de `flowTestSchema`
 *  (`data/schemas/grammaire/mecanique/tests.ts`), sans les branches (portées par le nœud Flow `test`), dont l'enjeu
 *  s'élargit aux formes du MOTEUR (`StakeRef` : valeurs calculées, enjeu dérivé du porteur). Sa décision
 *  comporte les Conditions que le moteur évalue (`JetDecidable`). */
export interface FlowTest extends Omit<z.output<typeof flowTestSchema>, 'stake' | 'opposed' | keyof JetDecidable>, JetDecidable {
  stake?: StakeRef;
  opposed?: Opposition;
  /** L'identifiant du héros choisi pour une action de scène. MyEdO/game#5251 */
  testeur?: z.output<typeof testDeSceneSchema>['testeur'];
  /** L'id de l'autre partie du Test, que nomme son émetteur (`JetDeTest.autrePartie`). LDB 43 l.204 */
  autrePartie?: string;
  /** Chaque héros vivant admis fait le Test (`runFlow`). EDOC 054 l.48 */
  chacun?: z.output<typeof flowTestDeSceneSchema>['chacun'];
  /** Les voies au choix : le Test se jette sur celle que les joueurs retiennent, la meilleure présélectionnée.
   *  EDOC 050 l.9 ; ZI 46 l.62 ; LDB 12 l.195 */
  ou?: z.output<typeof flowTestDeSceneSchema>['ou'];
  /** Le Savoir du lieu : la Compétence nue du Test se spécialise par les régions où l'on se tient. LDB 08 l.140 ; EDOC 050 l.9 */
  duLieu?: z.output<typeof flowTestDeSceneSchema>['duLieu'];
  /** La seconde Compétence que lit le même dé. LDB 12 l.202-208 */
  combined?: z.output<typeof testDeSceneSchema>['combined'];
  /** L'auteur du Flow jette le Test, dont les branches visent la cible ; sans lui, sa cible. CRB 071 l.408 ; HEPG 36 l.29 ; #7491 */
  jeteur?: 'auteur';
  /** Le dé que le Test vaut, sans jet ni relance, quand sa Condition est vraie. SWC 05 l.125 */
  deImpose?: { when: Condition; de: 100 };
  /** La cible montée peut faire jeter sa monture à sa place, ses branches visant la cible. VDM 39 l.162 */
  parLaMonture?: true;
  /** L'un des gens à bord du véhicule visé jette à sa place, ses branches visant le véhicule. MDG 21 l.39 */
  parLeBord?: true;
  /** La valeur que l'auteur qui jette le Test compte au moins (`skillBaseValue`). TT 11 l.248 */
  value?: number;
  /** Le Test se refait pour chacun des pions de cet État que la cible porte quand il s'ouvre, aucun sans pion. TOS 28 l.107 */
  parPion?: { id: Id<'etat'> };
  /** Tiré par le noyau sans fenêtre ni influence. LDB 23 l.116 ; CRB 048 l.90 */
  secret?: z.output<typeof testDeSceneSchema>['secret'];
  /** Les cases que le Test examine à la vue, dont l'éclairage pour chaque testeur pose ses sources. CRB 024 l.31 */
  regarde?: z.output<typeof testDeSceneSchema>['regarde'];
  /** Le Trait Psychologique auquel le Test résiste sous le contexte `psych`, et les Groupes de sa source : le moteur les
   *  pose. LDB 21 l.27 ; GMB 23 l.23 */
  psych?: string;
  psychGroups?: readonly string[];
  /** L'État que sa réussite retire au testeur : le moteur le pose (`avecLeContexteDEtat`). LDB 48 l.351 */
  etat?: string;
  /** L'interlocuteur du dialogue fait le Test. ADE II 21 l.496 */
  interlocuteur?: z.output<typeof testDeSceneSchema>['interlocuteur'];
  /** La créature qui fait le Test hors dialogue. DSLF 041 l.91 */
  tiers?: z.output<typeof testDeSceneSchema>['tiers'];
}

/** Le Test que son PORTEUR fixe (`testFixeSchema`, `porteurDeTestFixe`, `grammaire/mecanique/tests.ts`) : les champs `K`
 *  exigés, aucune décision. */
export type JetFixe<K extends 'skill' | 'difficulty' = never> = z.output<typeof testFixeSchema> & Required<Pick<z.output<typeof testFixeSchema>, K>>;

/**
 * Un nœud de Flow, GÉNÉRIQUE sur le type de sa FEUILLE `E` (défaut `EffectOp` — engine pur ; la couche
 * `state` instancie `Flow<Effect>`), du Test `T` de ses nœuds `test` et du coût d'Avantage `C` de ses
 * `choix`, et de la Condition `D` des nœuds `si`. `arbreDeFlow` (`grammaire/mecanique/fabrique.ts`) compose les
 * sorties de ces schémas dans chaque arbre (par exemple le Flow de scène, `FlowDeScene`). Huit formes, RÉCURSIVES, jamais cycliques :
 *  - `sequence` : exécute `etapes` dans l'ordre (forme Flow d'une liste d'effets) ;
 *  - `effet`    : une feuille — applique un effet `E` (action) ;
 *  - `si`       : évalue `condition` (PUR) → `alors` / `sinon` ;
 *  - `test`     : jet ALÉATOIRE interactif → `reussite` / `echec`, ou, combiné, `premiereSeule` / `secondeSeule` ;
 *  - `choix`    : DÉCISION du joueur (≠ `test` aléatoire, ≠ `si` état) → le `flow` de l'une de ses `options`,
 *    nommées par id, son coût payé. Primitive FONDAMENTALE des réactions de combat
 *    (Frappe Réactive « vous POUVEZ tenter », Déstabilisante « vous POUVEZ dépenser 2 Av ») et, à
 *    terme, des choix de dialogue/pièges. Son exécuteur (`resolveFlowChoice`) pousse une étape-choix
 *    GÉNÉRIQUE `choixDeclenche` (`pushCombatStep` + applier unique) — il n'invente pas de mécanisme ;
 *  - `repartition` : l'auteur du Flow désigne une cible, `count` + `parDR` fois, et `effects` se joue sur elle, ou, sans
 *    eux, les effets du sort sur sa Zone d'Effet autour d'elle ; seul un sort en porte, joué une fois par lancer. VDM 39 l.186 ; VDM 45 l.230 ;
 *  - `pourChaque` : un sous-Flow contre chaque adversaire Engagé, d'une manœuvre (`parAdversaireEngage`) ;
 *  - `repeter`  : `faire` joué `fois` fois, en passages ordinaires (`passagesDuFlow`), d'un Sort ou d'une rencontre (`repetitions`).
 */
export type Flow<E = EffectOp, T = FlowTest, C = CoutDuChoix, D = Condition> = ArbreDeFlow<E, T, C, D>;

/** Mot RÉSERVÉ de `scheduleRespawn.creature`, la créature DÉFUNTE elle-même (`noyau/combat/crochets › programmerLaReconstitution`). */
export const SELF_REF = 'self';
/** Une donnée (effets, passifs, variantes) lit-elle l'argument de son instance quelque part : par le gabarit `ARG_TEMPLATE`,
 *  ou par un Test `argGroup` ? Une option à source d'entrées (`parmi`) remplit le sien. */
export function litLArgumentDeLInstance(donnee: unknown): boolean {
  const texte = JSON.stringify(donnee ?? null, (_cle, v: unknown) => (v !== null && typeof v === 'object' && 'parmi' in v && 'flow' in v && 'id' in v ? null : v));
  return texte.includes(`"${ARG_TEMPLATE}"`) || texte.includes('"argGroup":true');
}

/** Le NŒUD `test` seul — la forme UNIQUE du jet en donnée (jet + conséquence des deux branches), telle
 *  qu'un porteur l'épingle hors d'un Flow complet (rangée de Critique, cycle de maladie). */
export type FlowTestNode<E = EffectOp, T = FlowTest, C = CoutDuChoix, D = Condition> = Extract<Flow<E, T, C, D>, { kind: 'test' }>;

/** Une option d'un nœud `choix`. */
export type OptionDeChoix<E = EffectOp, T = FlowTest, C = CoutDuChoix, D = Condition> = Extract<Flow<E, T, C, D>, { kind: 'choix' }>['options'][number];

/** Le nœud qui laisse l'auteur du Flow désigner une cible par effet. VDM 39 l.186 */
export type NoeudDeRepartition<E = EffectOp, T = FlowTest, C = CoutDuChoix, D = Condition> = Extract<Flow<E, T, C, D>, { kind: 'repartition' }>;

/** L'option qui se joue sans décision quand les autres se ferment ou se refusent : la dernière, toujours ouverte
 *  (`refuserLesOptions`, `grammaire/mecanique/fabrique.ts`). */
export const optionDOffice = <O>(options: readonly O[]): O => options[options.length - 1];

/** Le même `choix`, le `flow` de chaque option réécrit par `f`. */
export const parOption = <E, T, C, D>(noeud: Extract<ArbreDeFlow<E, T, C, D>, { kind: 'choix' }>, f: (flow: ArbreDeFlow<E, T, C, D>) => ArbreDeFlow<E, T, C, D>): ArbreDeFlow<E, T, C, D> =>
  ({ ...noeud, options: noeud.options.map((o) => (o.flow ? { ...o, flow: f(o.flow) } : o)) });

/** Flow vide (séquence sans étape) — neutre, sûr comme valeur par défaut d'un consommateur. Partagé
 *  par la donnée comme par l'état : gelé à sa définition (#2097). */
export const EMPTY_FLOW = gelerLaConstante<{ kind: 'sequence'; etapes: [] }>({ kind: 'sequence', etapes: [] });

/** DÉCLENCHEUR d'un effet déclenché : la sortie d'`effectTriggerSchema` (`data/schemas/grammaire/mecanique/declencheurs.ts`). */
export type EffectTrigger = z.output<typeof effectTriggerSchema>;

/** Les déclencheurs où `resolveFreeAttacks`, `jouerLesAttaquesDuDebutDeRound` au début du Round, ou `jouerLesAttaquesDeFin` à la fin du combat (`noyau/combat/finDeCombat.ts`), joue
 *  l'attaque gratuite d'un effet déclenché, dont le `trigger` les lit : à tout autre, le bus (`applyTriggeredEffects`) saute le Flow qui en porte une. #5676 */
export const DECLENCHEURS_D_ATTAQUE_GRATUITE = ['onHit', 'onCharged', 'onGainCondition', 'onRoundStart', 'onCombatEnd'] as const satisfies readonly EffectTrigger[];
/** Un déclencheur d'attaque gratuite, parmi `DECLENCHEURS_D_ATTAQUE_GRATUITE`. */
export type DeclencheurDAttaqueGratuite = (typeof DECLENCHEURS_D_ATTAQUE_GRATUITE)[number];

/** Les déclencheurs de l'issue d'un Test du porteur (`jouerLIssueDuTest`), les seuls à porter le Test joué. */
export const DECLENCHEURS_DE_L_ISSUE_D_UN_TEST = ['onOwnTestFailed', 'onOwnTestPassed'] as const satisfies readonly EffectTrigger[];

/** Les déclencheurs qui se tirent hors du combat : l'horloge (`noyau/clockHooks.ts`), le déplacement (`emettreLeDeplacement`), le voyage, la chasse, le gain de Corruption
 *  (`jouerLeGainDeCorruption`), le délit (`jouerLeDelit`), l'acte accompli (`jouerLAgression`, `jouerLePort`, `jouerLActivite`, `jouerLAugmentation`),
 *  l'issue d'un Test (`jouerLIssueDuTest`), l'issue décidée (`jouerLIssueChoisie`) et le champ de bataille traversé
 *  (`traverserLeChamp`). La grammaire y refuse l'op à dé et l'op à crochet. #5676 */
export const DECLENCHEURS_HORS_COMBAT = ['onHorloge', 'onWake', 'onDeplacement', 'onRencontre', 'onFinDuVoyage', 'onAvantDEntrer', 'onProieTrouvee', 'onGainDeCorruption', 'onCorruptionProvoquee', 'onDelit', 'onEtatPsychologique', 'onAgression', 'onPort', 'onActivite', 'onAugmentation', ...DECLENCHEURS_DE_L_ISSUE_D_UN_TEST, 'onIssueChoisie', 'onDeplacement'] as const satisfies readonly EffectTrigger[];

/** Ceux d'entre eux dont les ops n'ouvrent aucun dé : l'échéance d'horloge, elle, attend le sien (`clockHooks.jouerLEcheance`,
 *  clôture `echeancesDHorloge`). #7587 */
export const DECLENCHEURS_SANS_DE = ['onWake', 'onAgression', 'onPort', 'onActivite', 'onAugmentation'] as const satisfies readonly (typeof DECLENCHEURS_HORS_COMBAT)[number][];

/** CIBLE(S) d'un effet déclenché : la sortie d'`effectTargetingSchema` (`data/schemas/grammaire/mecanique/declencheurs.ts`). */
export type EffectTargeting = z.output<typeof effectTargetingSchema>;

/** Effet DÉCLENCHÉ : la sortie de `triggeredEffectSchema` (`data/schemas/grammaire/mecanique/declarationsRecursives.ts`), plus ce que le
 *  jeu lui pose. */
export type TriggeredEffect = EffetDeclencheMoteur & {
  /** ENTITÉ SOURCE — JAMAIS authorée : posée à l'ÉNUMÉRATION par `effectSourcesOf`
   *  (`src/noyau/triggeredEffects.ts`), qui seule sait de quelle entité l'effet est tiré. Voyage jusqu'à
   *  l'`OpsCtx` du dispatch → ancre les `ActiveEffect` posés sur leur fiche de règle. */
  source?: EffectSource;
  /** L'acte où le jeu reconnaît la Motivation du porteur, ou l'infraction à un commandement de son dieu
   *  (`effectSourcesOf`). LDB 17 l.81-83 ; LDB 40 l.25-31 */
  acte?: ActeReconnu;
  /** Le lanceur du Sort dont l'effet actif porte celui-ci (`sourcesDesEffetsActifs`). */
  lanceurId?: string;
};

/** Un acte reconnu : ce qu'il vise (`acteReconnuSchema`), sa clé dans `Combatant.actesReconnus`, la période où il ne paie
 *  qu'une fois, et `consenti` : il ne paie que si le porteur y a consenti (`Combatant.infractionsConsenties`).
 *  LDB 17 l.81-83 ; LDB 40 l.25-31 */
export type ActeReconnu = Omit<z.output<typeof acteReconnuSchema>, 'id' | 'label' | 'maison'> & { cle: string; uneFoisPar: PeriodeDHorloge; consenti?: true };

/** Enveloppe une liste d'effets-feuilles (`Effect[]`) en un Flow `sequence` de `effet` — pont de
 *  migration des consommateurs (`Trigger.effects`, `DialogueChoice.effects`) vers le Flow, sans réécrire
 *  la donnée. GÉNÉRIQUE sur la feuille (défaut `EffectOp`). */
export function flowFromEffects<E = EffectOp, T = FlowTest, C = CoutDuChoix>(effects: E[] | undefined): ArbreDeFlow<E, T, C, never, NoeudsCommuns> {
  return { kind: 'sequence', etapes: (effects ?? []).map((effet) => ({ kind: 'effet', effet })) };
}

/**
 * Aplatit un Flow SANS Test ni `si` non résolu en une liste d'effets-feuilles (les `si` sont évalués
 * contre `ctx`). Couvre `sequence`/`effet`/`si`. Un nœud `test`/`choix` lève — son exécution est interactive
 * (store). Utile pour les consommateurs purement séquentiels et pour tester la résolution des branches `si`. */
export function flattenFlow<E = EffectOp>(flow: Flow<E>, ctx: ConditionCtx, cat: Catalogue = catalogueDuProcessus()): E[] {
  switch (flow.kind) {
    case 'effet': return [flow.effet];
    case 'sequence': return flow.etapes.flatMap((s) => flattenFlow(s, ctx, cat));
    case 'si': {
      const branch = evalCondition(flow.condition, ctx, cat) ? flow.alors : flow.sinon;
      return branch ? flattenFlow(branch, ctx, cat) : [];
    }
    case 'test':
      throw new Error('flattenFlow: un nœud `test` est interactif — utiliser runFlow (store).');
    case 'choix':
    case 'repartition':
      throw new Error(`flattenFlow: un nœud \`${flow.kind}\` est interactif — utiliser runFlow (store).`);
    case 'pourChaque':
    case 'repeter':
      throw new Error(`flattenFlow: un nœud \`${flow.kind}\` ne se joue qu’au walker de combat — utiliser runCombatFlow.`);
    case 'quantite':
      throw new Error('flattenFlow: un nœud `quantite` est interactif — utiliser runCombatFlow.');
  }
}

/** Effets `effet` de PREMIER niveau d'un Flow (`sequence` plate) — édition en liste + assertions (≡ ancien `effects`). */
export function flowEffects<E = EffectOp>(flow: Flow<E>): E[] {
  return flow.kind === 'effet' ? [flow.effet] : flow.kind === 'sequence' ? flow.etapes.flatMap((s) => (s.kind === 'effet' ? [s.effet] : [])) : [];
}

/** La feuille est-elle un `EffectOp` (`{type:'ops'}`) ? Garde STRUCTURELLE — un `Flow<E>` générique peut
 *  porter d'autres feuilles (l'`Effect` complet côté state : transition/dialogue…), mais l'extraction
 *  d'ops ne concerne que les feuilles EffectOp. Source unique du narrowing pour les walkers ci-dessous. */
export function isEffectOp(e: unknown): e is EffectOp {
  return typeof e === 'object' && e !== null && (e as { type?: unknown }).type === 'ops';
}

/** GameOps des feuilles EffectOp d'un Flow de sort, filtrées par cible (`target`/`caster`). SOURCE
 *  UNIQUE de l'extraction des effets d'un sort depuis `SpellData.effects` : le cast flow applique un
 *  sous-Flow (target vs caster) via `runCombatFlow`, mais les badges UI (`spellSupport`) ont besoin de
 *  la liste d'ops. Visite récursive (les feuilles peuvent vivre sous si/test). `on` absent ⇒ `target`. */
export function spellOps<E = EffectOp>(flow: Flow<E> | undefined, on: 'target' | 'caster'): GameOp[] {
  return opsDuSort(flow, on, false);
}

/** OPS VISÉES d'un Flow de sort : celles de `spellOps`, sauf qu'un `test` joué dans la passe de cible
 *  (`passeDuNoeud`, la règle de `spellFlowFor`) n'apporte que sa branche `echec`, l'effet que la cible n'a pas
 *  résisté ; un `test` jeté par le lanceur garde ses deux branches. SOURCE UNIQUE de la POLARITÉ d'un sort
 *  (IA, ciblage joueur). #6035 */
export function spellOpsVisees<E = EffectOp>(flow: Flow<E> | undefined, on: 'target' | 'caster'): GameOp[] {
  return opsDuSort(flow, on, true);
}

/** La Condition refuse-t-elle tout adversaire du lanceur. */
export const refuseLAdversaire = (c: Condition): boolean =>
  c.kind === 'relation' ? c.who === 'target' && (c.is === 'allie' || c.is === 'soi')
    : c.kind === 'not' ? c.of.kind === 'relation' && c.of.who === 'target' && c.of.is === 'adversaire'
      : c.kind === 'all' && c.of.some(refuseLAdversaire);

/** Les ops du flux d'un sort qui s'appliquent à `on` ; `visees` ne suit que l'échec d'un Test de la cible, et joint aux ops de la cible celles du navire. */
export function opsDuSort<E>(flow: Flow<E> | undefined, on: 'target' | 'caster' | 'navire', visees: boolean): GameOp[] {
  const out: GameOp[] = [];
  const visiter = (f: Flow<E>): void => {
    walkFlow(f, (n) => {
      if (visees && n.kind === 'test' && n.test.jeteur === undefined && passeDuNoeud(n) === 'target') {
        visiter(n.echec);
        return 'ignorer';
      }
      if (n.kind !== 'effet') return;
      const e = n.effet;
      if (isEffectOp(e) && ((e.on ?? 'target') === on || (visees && e.on === 'navire' && on === 'target'))) out.push(...e.ops);
    });
  };
  if (flow) visiter(flow);
  return out;
}

/** TOUTES les ops EffectOp d'un Flow de sort (target + caster + navire) — pour qualifier la mécanisation d'un
 *  sort (`spellSupport`) sans privilégier une cible : un effet de lanceur (invocation, zone, vol de
 *  vie) compte autant qu'un effet de cible. */
export function spellEffectOps<E = EffectOp>(flow: Flow<E> | undefined): GameOp[] {
  return [...spellOps(flow, 'target'), ...spellOps(flow, 'caster'), ...opsDuSort(flow, 'navire', false)];
}

/** Sous-Flow d'un Flow de sort ne gardant que les nœuds adressant `on` (target/caster) — pour appliquer
 *  SÉPARÉMENT les effets de cible (par cible, missile/soutien) et ceux du lanceur (une fois). Un `effet` ops
 *  d'un AUTRE `on` devient un `sequence` vide (neutre) ; un `effet` non-ops est rattaché à la cible. Un nœud
 *  INTERACTIF (`test`, `choix`) se joue dans UNE seule passe, ENTIER (ses feuilles des deux `on`, que
 *  `runCombatFlow` adresse chacune à son porteur) : celle de la cible dès qu'il porte une feuille de
 *  cible ou n'en porte aucune, celle du lanceur sinon ; un `si` dont la Condition lit la cible (`litLaCible`), entier dans
 *  celle de la cible. Une `repartition` est de la passe du lanceur, jouée une fois ;
 *  sans effets propres, elle n'est d'aucune (`groupesDuSort`). Une décision ou un jet n'est ainsi jamais joué deux
 *  fois pour une même cible : la passe de cible se rejoue, elle, à chaque cible du lancement. */
export function spellFlowFor<E = EffectOp>(flow: Flow<E> | undefined, on: 'target' | 'caster'): Flow<E> {
  if (!flow) return { kind: 'sequence', etapes: [] };
  const vide: Flow<E> = { kind: 'sequence', etapes: [] };
  const keep = (f: Flow<E>): Flow<E> => {
    switch (f.kind) {
      case 'effet': return porteurDeFeuille(f) === on ? f : vide;
      case 'sequence': return { kind: 'sequence', etapes: f.etapes.map(keep) };
      case 'si':
        if (litLaCible(f.condition)) return on === 'target' ? f : vide;
        return { kind: 'si', condition: f.condition, alors: keep(f.alors), ...(f.sinon ? { sinon: keep(f.sinon) } : {}) };
      case 'test':
      case 'choix':
      case 'pourChaque':
      case 'quantite':
      case 'repeter':
        return passeDuNoeud(f) === on ? f : vide;
      case 'repartition': return on === 'caster' && f.effects ? f : vide;
    }
  };
  return keep(flow);
}

/** Passe qui joue une feuille de sort : celle du lanceur pour `on: caster`, celle de la cible sinon, navire compris (`coqueEnBataille`,
 *  `noyau/navireOps.ts`). HEPG 46 l.123, l.137 */
function porteurDeFeuille<E>(f: Extract<Flow<E>, { kind: 'effet' }>): 'target' | 'caster' {
  return isEffectOp(f.effet) && f.effet.on === 'caster' ? 'caster' : 'target';
}

/** Passe où se joue un nœud INTERACTIF d'un sort : celle de la cible dès qu'il porte une feuille de cible ou
 *  n'en porte aucune, celle du lanceur sinon (`spellFlowFor`). */
function passeDuNoeud<E>(f: Flow<E>): 'target' | 'caster' {
  let cible = false;
  let lanceur = false;
  walkFlow(f, (n) => {
    if (n.kind !== 'effet') return;
    if (porteurDeFeuille(n) === 'caster') lanceur = true;
    else cible = true;
  });
  return cible || !lanceur ? 'target' : 'caster';
}

/** Visite les feuilles d'une Condition, sous ses `all`, `any` et `not`. */
export function walkConditionLeaves(cond: Condition, cb: (feuille: Condition) => void): void {
  switch (cond.kind) {
    case 'all': case 'any': cond.of.forEach((c) => walkConditionLeaves(c, cb)); break;
    case 'not': walkConditionLeaves(cond.of, cb); break;
    default: cb(cond);
  }
}

/** La Condition nomme-t-elle la cible, ou l'objet visé sur elle, parmi ce qu'elle lit ? */
function litLaCible(condition: Condition): boolean {
  let lue = false;
  walkConditionLeaves(condition, (c) => {
    const acteurs = c.kind === 'compare' ? [c.subject, c.value] : c.kind === 'slThreshold' ? [c.value] : [c];
    lue ||= c.kind === 'objetVise' || acteurs.some((a) => typeof a === 'object' && 'who' in a && a.who === 'target');
  });
  return lue;
}

/** Le Flow ne joue-t-il qu'aux Rounds de combat : un `si` sous la Condition `roundDeCombat`, sans autre branche, ou un Test que garde cette
 *  Condition ? */
export const seJoueAuxRoundsDeCombat = <E = EffectOp>(flow: Flow<E>): boolean =>
  (flow.kind === 'si' ? flow.condition.kind === 'roundDeCombat' && !flow.sinon
    // lecture déclarée : la garde dit la cadence de l'effet, avant tout sujet du Test
    : flow.kind === 'test' && flow.test.when?.kind === 'roundDeCombat');

/** Un nœud à branches d'un Flow. */
export type NoeudABranches = Extract<Flow, { kind: 'si' | 'test' | 'choix' | 'repartition' | 'pourChaque' | 'quantite' | 'repeter' }>;
/** Une branche ouverte d'un nœud, à son poids ; `defavorable` : elle dessert l'auteur. */
export interface BrancheOuverte { flow: Flow | undefined; poids: number; defavorable?: boolean }
/** Une issue d'un Flow : son poids et les feuilles d'ops qu'elle joue, dans l'ordre. */
export interface IssueDeFlow { poids: number; feuilles: readonly { effet: EffectOp; defavorable: boolean }[] }

/** Les issues de `flow`, chaque nœud à branches ouvrant celles que `ouvrir` lui rend (au moins une) : sans contexte, tous
 *  ses chemins ; à la chance d'un combat, ce que l'IA en attend. PURE. #7491 */
export function issuesDuFlow(flow: Flow | undefined, ouvrir: (noeud: NoeudABranches) => readonly BrancheOuverte[], defavorable = false): IssueDeFlow[] {
  if (!flow) return [{ poids: 1, feuilles: [] }];
  if (flow.kind === 'effet') return [{ poids: 1, feuilles: isEffectOp(flow.effet) ? [{ effet: flow.effet, defavorable }] : [] }];
  if (flow.kind === 'sequence') {
    return flow.etapes.reduce<IssueDeFlow[]>((debuts, etape) => {
      const suites = issuesDuFlow(etape, ouvrir, defavorable);
      return debuts.flatMap((d) => suites.map((s) => ({ poids: d.poids * s.poids, feuilles: [...d.feuilles, ...s.feuilles] })));
    }, [{ poids: 1, feuilles: [] }]);
  }
  return ouvrir(flow).filter((b) => b.poids > 0)
    .flatMap((b) => issuesDuFlow(b.flow, ouvrir, b.defavorable ?? defavorable).map((i) => ({ ...i, poids: i.poids * b.poids })));
}

/** Le Flow contient-il un nœud INTERACTIF — `test` (jet), `choix`, `repartition` (décision joueur) ou `quantite` (nombre choisi) ? Si oui, son
 *  exécution doit passer par l'exécuteur interactif (`runFlow`/`runCombatFlow`), pas un aplatissage. */
export function flowHasTest<E = EffectOp>(flow: Flow<E>): boolean {
  switch (flow.kind) {
    case 'effet': return false;
    case 'sequence': return flow.etapes.some((s) => flowHasTest(s));
    case 'si': return flowHasTest(flow.alors) || (flow.sinon ? flowHasTest(flow.sinon) : false);
    case 'test': return true;
    case 'choix': return true;
    case 'repartition': return true;
    case 'pourChaque':
    case 'repeter': return flowHasTest(flow.faire);
    case 'quantite': return true;
  }
}

/** Le Flow porte-t-il, à quelque profondeur, une op qui satisfait `pred` ? */
export function flowPorteUneOp<E = EffectOp>(flow: Flow<E>, pred: (o: GameOp) => boolean): boolean {
  switch (flow.kind) {
    case 'effet': { const e = flow.effet; return isEffectOp(e) && e.ops.some(pred); }
    case 'sequence': return flow.etapes.some((s) => flowPorteUneOp(s, pred));
    case 'si': return flowPorteUneOp(flow.alors, pred) || (flow.sinon ? flowPorteUneOp(flow.sinon, pred) : false);
    case 'test': return branchesDuTest(flow).some(([, branche]) => flowPorteUneOp(branche, pred));
    case 'choix': return flow.options.some((o) => o.flow && flowPorteUneOp(o.flow, pred));
    case 'repartition': return !!flow.effects && flowPorteUneOp(flow.effects, pred);
    case 'pourChaque':
    case 'repeter': return flowPorteUneOp(flow.faire, pred);
    case 'quantite': return flowPorteUneOp(flow.puis, pred);
  }
}
/** L'op `o`, ou l'une de celles d'une rangée de son `rollTable`, se joue-t-elle par un crochet du combat (`estNomDOpACrochet`) ? */
export const joueUneOpACrochet = (o: GameOp): boolean =>
  estNomDOpACrochet(o.op) || (o.op === 'rollTable' && !!o.entries?.some((r) => r.ops.some(joueUneOpACrochet)));

/** Le Flow porte-t-il une op qui laisse un choix à sa cible (`estOpAChoix`), que seul un crochet du combat lui confie ? */
export const flowOffreUnChoixDOp = <E = EffectOp>(flow: Flow<E>): boolean => flowPorteUneOp(flow, estOpAChoix);

/**
 * Le Flow porte-t-il une op qui DEMANDE UN DÉ À LA PORTE (#1508, `opDemandeUnDe`) ?
 *
 * Ce que ça décide : une branche de Test qui en porte une NE PEUT PAS se jouer par le chemin PUR
 * (`runPureFlowLines` → `applyOps`), qui tirerait ses dés en silence — elle passe par le walker de
 * combat, dont le point d'application ANNONCE ses dés (`applyLeafOps`).
 */
export const flowHasOpADe = <E = EffectOp>(flow: Flow<E>, cat?: Catalogue): boolean => flowPorteUneOp(flow, (o) => opDemandeUnDe(o, cat));

/** Les branches d'un nœud `test`, chacune sous sa clé : ses deux issues, puis celles d'un Test combiné dont une seule lecture
 *  réussit. LDB 12 l.206 */
export const branchesDuTest = <F>(noeud: { reussite: F; echec: F; premiereSeule?: F; secondeSeule?: F }) =>
  (['reussite', 'echec', 'premiereSeule', 'secondeSeule'] as const).flatMap((cle) => { const branche = noeud[cle]; return branche === undefined ? [] : [[cle, branche] as const]; });

/** Constructeur d'un nœud `test` (jet → réussite/échec). Sucre pour les PRODUCTEURS de Flow (récolte,
 *  saut…) : un jet se POSE en nœud de Flow, jamais poussé dans une liste d'effets. */
export function testFlow<E = EffectOp, T = FlowTest, C = CoutDuChoix, D = Condition>(
  test: T, success: Flow<E, T, C, D>, fail: Flow<E, T, C, D>,
): FlowTestNode<E, T, C, D> {
  return { kind: 'test', test, reussite: success, echec: fail };
}

/** Champ COMPAGNON obligatoire de chaque forme de nœud (`Flow`) — le second critère de reconnaissance :
 *  un `kind` seul ne suffit pas (l'algèbre des `Condition` en porte un aussi, et rien n'interdit à une
 *  donnée future de nommer un champ `kind`). Un objet qui a LES DEUX est un nœud de Flow. */
const FLOW_SHAPE: { readonly [K in Flow['kind']]: Exclude<keyof Extract<Flow, { kind: K }>, 'kind'> } = { sequence: 'etapes', effet: 'effet', si: 'alors', test: 'reussite', choix: 'options', repartition: 'parDR', pourChaque: 'faire', quantite: 'puis', repeter: 'faire' };

/** Cette valeur EST-elle un nœud de Flow ? Reconnaissance par la FORME (kind + champ compagnon), jamais
 *  par l'endroit où on l'a trouvée. PURE. */
export function isFlowNode(v: unknown): v is Flow<unknown> {
  if (typeof v !== 'object' || v === null) return false;
  const kind = (v as { kind?: unknown }).kind;
  return typeof kind === 'string' && kind in FLOW_SHAPE && FLOW_SHAPE[kind as Flow['kind']] in (v as object);
}

/**
 * Flows PORTÉS par une feuille d'effet, trouvés PAR LA FORME — un effet peut en embarquer (l'échéance
 * d'un `delayedEffect`, la récompense d'une `petitePriere`), et rien dans le vocabulaire des effets ne
 * les DÉCLARE : ce sont des champs `Flow` ordinaires, sur n'importe quel type, à n'importe quelle
 * profondeur. Une liste nominative de types porteurs serait donc périmée au prochain effet écrit — et
 * ce qui échappe à ce parcours échappe à TOUTE validation d'arbre (jets muets compris).
 *
 * Le parcours descend dans les objets et tableaux de la feuille, s'arrête au PREMIER nœud rencontré
 * (l'arbre sous lui est celui de `walkFlow`, qui le reprendra), et se protège des cycles. PURE.
 */
export function carriedFlows<E>(effect: E): { flow: Flow<E>; chemin: CheminDeFlow }[] {
  const out: { flow: Flow<E>; chemin: CheminDeFlow }[] = [];
  const seen = new Set<object>();
  const walk = (v: unknown, chemin: CheminDeFlow) => {
    if (v == null || typeof v !== 'object' || seen.has(v as object)) return;
    seen.add(v as object);
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, [...chemin, i])); return; }
    if (isFlowNode(v)) { out.push({ flow: v as Flow<E>, chemin }); return; }
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(x, [...chemin, k]);
  };
  walk(effect, []);
  return out;
}
/** Chemin d'un nœud depuis la racine qu'on parcourt (clés et rangs), ex. `['etapes', 1, 'alors']`. */
export type CheminDeFlow = readonly (string | number)[];

/** Les Conditions que le nœud `n` juge lui-même : celle d'un `si`, celle de chaque option sans source, celle d'une répartition. */
export const conditionsDuNoeud = <E, T, C>(n: ArbreDeFlow<E, T, C>): Condition[] =>
  n.kind === 'si' ? [n.condition] : n.kind === 'choix' ? n.options.flatMap((o) => (o.parmi ? [] : o.when ?? [])) : n.kind === 'repartition' && n.parmi ? [n.parmi] : [];

/** Tout nœud de donnée (op, échelle, Condition) de l'arbre `noeud` que `retenue` retient, hors des sous-arbres que `ferme` ferme. */
export function* opsRetenues(noeud: unknown, retenue: (n: Record<string, unknown>) => boolean, ferme?: (n: Record<string, unknown>) => boolean): Generator<Record<string, unknown>> {
  if (Array.isArray(noeud)) { for (const e of noeud) yield* opsRetenues(e, retenue, ferme); return; }
  if (noeud == null || typeof noeud !== 'object') return;
  const n = noeud as Record<string, unknown>;
  if (ferme?.(n)) return;
  if (retenue(n)) yield n;
  for (const v of Object.values(n)) yield* opsRetenues(v, retenue, ferme);
}

/** Une feuille d'ops de `branche`, Tests imbriqués exclus, porte-t-elle sur le testeur l'op `op`, d'un État que `admis` retient ? */
function branchePorteSurLeTesteur(branche: unknown, op: 'condition' | 'removeCondition', horsDe: 'caster' | undefined, admis: (etat: string | undefined) => boolean = () => true): boolean {
  return !opsRetenues(branche, (n) => n.op === op && admis((n.id as { id?: string } | undefined)?.id), (n) => n.kind === 'test' || (horsDe !== undefined && n.type === 'ops' && n.on === horsDe)).next().done;
}

/** Le nœud `test` à l'État que sa réussite retire au testeur (`etat`) et à son contexte : celui que sa donnée déclare, sinon `empetre` quand son échec pose au testeur un État dont
 *  on se libère contre sa source (`recover.opposedBy`), `etat` quand il en pose un autre ou que sa réussite en retire un.
 *  DPG 19 l.103 ; VDM 69 l.237 ; LDB 16 l.66 ; LDB 48 l.351 */
export function avecLeContexteDEtat<N extends { test: { contexte?: ContexteDeTest; etat?: string }; reussite: unknown; echec: unknown }>(declare: N, cat: Catalogue = catalogueDuProcessus()): N {
  let etat: string | undefined;
  const retire = branchePorteSurLeTesteur(declare.reussite, 'removeCondition', undefined, (id) => { etat = id; return true; });
  const noeud = etat === undefined ? declare : { ...declare, test: { ...declare.test, etat } };
  if (noeud.test.contexte !== undefined) return noeud;
  if (branchePorteSurLeTesteur(noeud.echec, 'condition', 'caster', (id) => entreeDe('etats', id, cat)?.recover?.opposedBy === 'source')) return { ...noeud, test: { ...noeud.test, contexte: 'empetre' } };
  const vise = branchePorteSurLeTesteur(noeud.echec, 'condition', 'caster') || retire;
  return vise ? { ...noeud, test: { ...noeud.test, contexte: 'etat' } } : noeud;
}

/** Visite RÉCURSIVE de tous les nœuds d'un Flow (branches `si`/`test` comprises) — pour la validation
 *  (effets référencés, bornes des conditions horaires) sur l'arbre ENTIER, pas seulement le 1er niveau.
 *  `visit` reçoit aussi le CHEMIN du nœud depuis `flow`, pour qui doit nommer un nœud fautif.
 *  Le visiteur peut ignorer les enfants, arrêter tout le parcours, ou retenir une branche d'un `si`.
 *  Le résultat dit si le parcours est allé au bout. */
export function walkFlow<E = EffectOp, T = FlowTest, C = CoutDuChoix, D = Condition>(
  flow: ArbreDeFlow<E, T, C, D>,
  visit: (node: ArbreDeFlow<E, T, C, D>, chemin: CheminDeFlow) => void | 'ignorer' | 'stop' | 'alors' | 'sinon',
  chemin: CheminDeFlow = [],
): boolean {
  const suite = visit(flow, chemin);
  if (suite === 'stop') return false;
  if (suite === 'ignorer') return true;
  switch (flow.kind) {
    case 'sequence':
      for (const [i, etape] of flow.etapes.entries()) {
        if (!walkFlow(etape, visit, [...chemin, 'etapes', i])) return false;
      }
      return true;
    case 'si':
      if (suite !== 'sinon' && !walkFlow(flow.alors, visit, [...chemin, 'alors'])) return false;
      return suite === 'alors' || !flow.sinon || walkFlow(flow.sinon, visit, [...chemin, 'sinon']);
    case 'test':
      return branchesDuTest(flow).every(([cle, branche]) => walkFlow(branche, visit, [...chemin, cle]));
    case 'choix':
      return flow.options.every((o, i) => !o.flow || walkFlow(o.flow, visit, [...chemin, 'options', i, 'flow']));
    case 'repartition': return !flow.effects || walkFlow(flow.effects, visit, [...chemin, 'effects']);
    case 'pourChaque':
    case 'repeter':
      return walkFlow(flow.faire, visit, [...chemin, 'faire']);
    case 'quantite':
      return walkFlow(flow.puis, visit, [...chemin, 'puis']);
    case 'effet': return true;
    default:
      flow satisfies never;
      return true;
  }
}

/** Arrêt d'une exécution de Flow : `executerFlow` rend `arret` sans jouer le reste de sa pile. */
export interface ArretDeFlow<R> { readonly arret: R }

/** Ce qu'un hôte fait d'un nœud : rien (la marche poursuit), un Flow joué en TÊTE de la pile, ou l'arrêt. */
export type PasDeFlow<E, R> = Flow<E> | ArretDeFlow<R> | undefined;

/** Le reste de la pile, retiré d'elle : la CONTINUATION qu'un hôte qui suspend confie à sa reprise. */
export type ResteDuFlow<E> = () => Extract<Flow<E>, { kind: 'sequence' }>;

/** Ce qu'`executerFlow` délègue à son HÔTE ; la marche décide seule `sequence` et `si`. */
export interface HoteDeFlow<E, R> {
  /** Contexte des Conditions d'un `si`, lu au nœud : l'état vivant peut avoir bougé depuis le départ. */
  conditions(): ConditionCtx;
  feuille(noeud: Extract<Flow<E>, { kind: 'effet' }>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  test(noeud: FlowTestNode<E>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  choix(noeud: Extract<Flow<E>, { kind: 'choix' }>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  repartition(noeud: NoeudDeRepartition<E>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  /** Contre chaque adversaire Engagé : le seul combat le joue ; ailleurs, le nœud lève. #7491 */
  pourChaque?(noeud: Extract<Flow<E>, { kind: 'pourChaque' }>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  /** La quantité que choisit l'auteur : le seul combat la joue ; ailleurs, le nœud lève. #7491 */
  quantite?(noeud: Extract<Flow<E>, { kind: 'quantite' }>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  /** Les passages d'un corps répété : les walkers de combat et de scène les comptent ; ailleurs, le nœud lève. #6231 */
  repeter?(noeud: Extract<Flow<E>, { kind: 'repeter' }>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  /** Avant chaque DÉCISION (`si`, `test`, `choix`, `repartition`) ; le nœud, non consommé, n'est pas dans `reste()`. */
  avantDecision?(noeud: Flow<E>, reste: ResteDuFlow<E>): ArretDeFlow<R> | undefined;
  /** Valeur rendue quand la pile est épuisée. */
  fin(): R;
}

/** Le `repartition` d'un hôte qui ne joue pas le lancer d'un sort : la grammaire n'y admet pas ce nœud, il lève.
 *  `noyau/combat/triggeredTest.runCombatFlow` le joue. VDM 39 l.186 */
export const repartitionHorsDuLancer = (): never => {
  throw new Error('executerFlow: un nœud `repartition` ne se joue qu’au lancer d’un sort (runCombatFlow).');
};

/** EXÉCUTION d'un Flow, à PILE : `sequence` empile ses étapes, `si` sa branche ; le reste va à l'hôte. */
export function executerFlow<E, R>(flow: Flow<E>, hote: HoteDeFlow<E, R>, cat: Catalogue = catalogueDuProcessus()): R {
  const pile: Flow<E>[] = [flow];
  const reste: ResteDuFlow<E> = () => ({ kind: 'sequence', etapes: pile.splice(0) });
  for (let noeud = pile.shift(); noeud; noeud = pile.shift()) {
    let pas: PasDeFlow<E, R>;
    switch (noeud.kind) {
      case 'sequence': pile.unshift(...noeud.etapes); continue;
      case 'effet': pas = hote.feuille(noeud, reste); break;
      case 'si': pas = hote.avantDecision?.(noeud, reste) ?? (evalCondition(noeud.condition, hote.conditions(), cat) ? noeud.alors : noeud.sinon); break;
      case 'test': pas = hote.avantDecision?.(noeud, reste) ?? hote.test(avecLeContexteDEtat(noeud), reste); break;
      case 'choix': pas = hote.avantDecision?.(noeud, reste) ?? hote.choix(noeud, reste); break;
      case 'repartition': pas = hote.avantDecision?.(noeud, reste) ?? hote.repartition(noeud, reste); break;
      case 'pourChaque':
        if (!hote.pourChaque) throw new Error('executerFlow : « pourChaque » ne se joue qu’en combat.');
        pas = hote.pourChaque(noeud, reste); break;
      case 'quantite':
        if (!hote.quantite) throw new Error('executerFlow : « quantite » ne se joue qu’en combat.');
        pas = hote.quantite(noeud, reste); break;
      case 'repeter':
        if (!hote.repeter) throw new Error('executerFlow : « repeter » ne se joue qu’aux walkers de combat et de scène.');
        pas = hote.repeter(noeud, reste); break;
      default: return noeud satisfies never;
    }
    if (pas && 'arret' in pas) return pas.arret;
    if (pas) pile.unshift(pas);
  }
  return hote.fin();
}
