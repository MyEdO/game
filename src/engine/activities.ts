/**
 * Activités « Entre deux aventures » — calculs PURS.
 *  - Artisanat : LDB 23 l.74-102
 *  - Apprentissage particulier : LDB 23 l.66-72
 *  - Opérations bancaires : LDB 23 l.164-176
 *  - Revenus : LDB 08 l.105-120 (`gainDeStatut`, `engine/money`)
 */
import { totalDuDe, type LancerUnDe } from './dice';
import { Money, fromBrass, toBrass, priceToMoney, gainDeStatut, enPieces, PA_PER_SC, type StatusTier } from './money';
import type {
  CharKey,
  Combatant,
  ContexteDeTest,
  Difficulty,
  ItemInstance,
  SkillInstance,
  Availability,
  OuvrageEnCours,
} from './types';
import type { Formula } from './ops/formules';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { uniteAchetableSchema } from '../data/schemas/grammaire/offreDuMarchand';
import type { Prix, stageOutcomeSchema } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { evalCondition, reecrireFlow, refusDAcces, walkConditionLeaves, walkFlow, type Flow, type FlowTest } from './flowCore';
import { classesDeCarriere } from './groups';
import type { ModLine } from './combat';
import { bestSkilledOption, cleDuTeste, contexteDesEtats, peutTenter, refusNePeutTenter, testeDeLaCle, testValue } from './skills';
import type { TestDesigne, VoieDuTest } from './skills';
import { maxBy } from './pick';
import type { RefusNonTentable } from './journal';
import type { Equipe } from './relations';
import { dataLabel } from '../data/schemas/dataLabel';
import { refCouvre, type RefDesignee, memeSpecialisation } from '../data/schemas/grammaire/ref';
import {
  easeDifficulty,
  estJete,
  clampTarget,
  cibleDuTest,
  palierDuJet,
  seuilModule,
  ECHEC_SANS_JET,
  type CeQueTeste,
  type CibleMesuree,
  type EchecSansJet,
  type JetPose,
  DIFFICULTY_LADDER,
  isDoubleRoll,
} from './tests';
import { issueDeTest, type IssueDeTest } from './issueDeTest';
import { estDansLaBande } from './tables';
import { getTestPolicy } from './testPolicy';
import type { TrappingData } from '../data/schemas/trappings.types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, entreeDeLEdition, ouvertParSaRegle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { levelsForCareer, ligneDuHeros } from '../data/schemas/catalogue/porteurs';
import {
  capacitesMagiques,
  genreDArtefactDe,
  groupeDeLArme,
  matieresDeLObjet,
  matieresDOuvrage,
  qualityInstance,
  trappingsEnVente,
  findTrappingEnVente,
} from '../data/schemas/catalogue/objets';
import {
  talentSlotsUpTo,
  designationsFor,
  skillSlots,
  refKey,
  slotCovers,
  parseRefKey,
  refusDeLaPrise,
} from './careerSlots';
import { contexteDeCarriere, coutDuTalent, coutDeLAugmentation, inCareerChar, secretFerme, type CibleDAugmentation } from './advancement';
import { cleDeProgression, modeleDe } from './modeleDeProgression';
import { competenceEnCarriere, talentEnCarriere, talentsVendusParListe } from './talentEffects';
import { CHAR_KEYS, DIFFICULTE_PAR_DEFAUT, sommeDesModificateursDR } from './types';
import { drDesEffets } from './conditions';
import { drDuPorteur } from './apportsDeLaFiche';
import { isTradable } from './disponibilite';
import { forageYield, weatherCondition, type Fourrage, type ProfilDeVoyage, type Weather } from './travelStages';
import { sortDeLaFiche } from './lecture';
import { conservationSchema } from '../data/schemas/grammaire/valeurs/recolte';
import { type PreparationId } from '../data/schemas/grammaire/valeurs/enums';
import { pieceDUneDesCreatures, rareteDeLaPiece, type EtatDeRecolte } from './harvest';
import type { FabriqueDId } from './fabriqueDId';
import { contexteDeNaissanceDObjet } from './items/naissance';
import { itemFromTrappingRef } from './items/gabarit';
import { prisesDesObjets, unitesDeLObjet } from './items/inventaire';
import type { TrappingRef } from '../data/schemas/grammaire/reference';
import { baremeDArtisanat, coteDeLOuvrage, drDeLaGamme } from './ouvrages';
import { craftAtoutCount, matieresEmployees, prixDeLaFiche, type OrigineDeLaMatiere } from './qualities/craftEconomy';
import { catalogEntryOf, clesDeLObjet, unitIdsOfKind } from './articles';
import { facteurDePrixALaNaissance, type SizeCategory } from './size';
import type { EntreeDe, EntreeVivante } from '../data/schemas/datasets';
import type * as activitiesDef from '../data/schemas/defs/regles/activities';
import type { TestDOption } from '../data/schemas/defs/regles/activities';
import { garanti } from '../lib/garanti';
import { parLibelle } from '../lib/ordre.mjs';

// ─────────────────────────────────────────────────────────────────────────────────────────────
// CATALOGUE d'ACTIVITÉS data-driven (`src/data/activities.json`) — FOYER UNIQUE des Activités, tous
// contextes confondus : « Entre deux aventures » (LDB 23), « Activités de voyage » (EDOC 8),
// « Activités en mer » (MDG 15). Remplace l'énumération en dur (union `kind` + `switch`).
// ─────────────────────────────────────────────────────────────────────────────────────────────

/** Contexte où une Activité est proposable. `bataille` = Activité de PRÉPARATION avant la bataille de
 *  masse (ADE II 8 l.71-110 : Discours/Planification/Infiltration/Repérage/Sabotage/Rassembler des
 *  forces) ; `bataille-round` = Scène cinématique d'un Round de bataille (l.137-225 : Charge/Motivation/
 *  Ligne de mire/Survol/Duel/Tenez votre position/… + Rassemblement l.122) ; `auberge` = Activité jouée
 *  HORS voyage, au comptoir d'une auberge du hub de ville (#352 : `recueillir-informations` s'y ouvre
 *  à la demande, un jet indépendant d'une Étape). */
export type ActivityContext = 'interlude' | 'voyage' | 'depart' | 'mer' | 'bataille' | 'bataille-round' | 'auberge' | 'convoi';

/** Cible d'une issue d'Activité/Scène de bataille (ADE II 8) qui porte sur l'ARMÉE, non sur le héros
 *  acteur : `might` = delta de Puissance COURANTE (heal/wounds sur le Combattant-armée, plafonné au
 *  départ, l.135) ; `startMight` = delta de Puissance de DÉPART (`wounds.max`, Rassembler l.96 / Sabotage
 *  l.106 : renfort/affaiblissement avant la bataille) ; `allyTestMod` = modificateur PERMANENT aux Tests
 *  de Puissance alliés (Planification +10/+20, l.81) ; `firstRoundBonus` = bonus au Test de Puissance du
 *  1er Round seul (Discours, l.71) ; `planningBonus` = bonus au Test de Planification à venir
 *  (Repérage/Infiltration, l.75/100). L'échelle suit `echelle` : `fixed` (plat) ; `perDR`×DR (Motivation
 *  l.151) ; `perHit`×touches / `perKill`×ennemis neutralisés (Charge/Pluie de flèches, l.139/145). */
export type BattleOutcomeTarget = 'might' | 'startMight' | 'allyTestMod' | 'firstRoundBonus' | 'planningBonus';
/** Cibles d'issue qui sont des RÉSERVOIRS de modificateur de Test, donc CONSOMMABLES par le Test d'une
 *  Activité qui les déclare en `testModFrom` (les deltas de Puissance, eux, ne se dépensent pas). */
export type BattleTestModPool = Extract<BattleOutcomeTarget, 'allyTestMod' | 'firstRoundBonus' | 'planningBonus'>;
/** Une préparation qu'une Activité de bataille exige réussie. ADE II 8 l.73, l.104 */
export type PrerequisDeBataille = NonNullable<ActivityDef['requires']>[number];
/** MESURE d'armée dont l'ÉCART (allié − ennemi) peut porter une difficulté dérivée (`difficultyFrom`).
 *  `armyMight` = Puissance courante des deux armées (ADE II 8 l.71). Une mesure de plus s'ajoute ici et
 *  dans son résolveur, jamais un mot-clef par Activité. */
export type BattleMeasure = 'armyMight';
export type BattleOutcome = NonNullable<OutcomeBand['battle']>[number];

/** Issue de portée Étape d'une Activité de voyage, interprétée par la boucle de voyage :
 *  `suppressExposure` EDOC 08 l.141, `gatherInfo` l.153, `noSurprise` l.157, `mapMade` l.161,
 *  `reverseToken` l.172, `countsAsRest` l.176, `campCare` l.180, `abri` Lustria 83 l.72, `rencontreInversee`
 *  Lustria 83 l.80, `routeTrouvee` DSLF 118 l.23, `pasDouble` DSLF 118 l.11,
 *  `campMonte` DSLF 119 l.33, `reposAuCamp` DSLF 119 l.39. */
export type StageOutcome = (typeof stageOutcomeSchema.options)[number];

/**
 * VOCABULAIRE FERMÉ des résolveurs BESPOKE d'Activité. Chaque membre a un PROPRIÉTAIRE déclaré
 * (`RESOLVER_OWNER`) = la famille de flux qui le consomme ; c'est ce propriétaire, pas ce type, qui
 * dit où vit sa branche. Une Activité de plus à résolveur EXISTANT est une pure entrée de
 * `activities.json` ; un résolveur NOUVEAU = une ligne ici + une ligne dans `RESOLVER_OWNER` + sa
 * branche chez le propriétaire + la ligne miroir de `activityResolverSchema`
 * (`src/data/schemas/defs/regles/activities.ts`). Garde de consommation :
 * `src/data/activity-resolver-dispatch.test.ts`.
 */
export type ActivityResolver =
  // Interlude — socle (LDB 23, ACE Annexe I)
  | 'income' | 'learnTalent' | 'identify' | 'entrainement' | 'mecenat'
  // Interlude — bespoke
  | 'ritualFocus' | 'masterWeapon' | 'identifyByResearch' | 'memorizeDiscount' | 'combatTraining'
  | 'punchausen' | 'knowledgeResearch' | 'reputation' | 'dissensionScout'
  | 'dissensionEmeute' | 'invention' | 'dressageAnimal' | 'reparationDArmure'
  // Interlude — Activités que joue un verbe hors du catalogue (CRB 048)
  | 'passageDeNiveau' | 'changementDeCarriere' | 'commande' | 'rachatDeFaveur'
  // Interlude — Test étendu ouvert à part (DSLF 095)
  | 'evasion'
  // Interlude — l'amende d'un détenu, sans Test (DSLF 090)
  | 'amende'
  // Voyage (EDOC 8) · Mer (MDG)
  | 'forage' | 'seaChart' | 'opportunityTrade' | 'crewTraining' | 'shipMaintenance';

/** Familles de flux qui POSSÈDENT des résolveurs — un propriétaire = un dispatch, un seul. Un
 *  contexte d'Activité sans famille ici (`bataille`, `bataille-round`, `auberge`) n'a AUCUN résolveur
 *  à offrir : c'est l'absence, pas une famille vide (`OWNERS_BY_CONTEXT`, `CodexEdit`). */
export type ResolverOwner = 'interlude' | 'mer' | 'voyage';

/**
 * PROPRIÉTAIRE de chaque résolveur, MESURÉ sur ses consommateurs (#1318 V6) :
 *  - `interlude` → `runActivityResolver`/`openCatalogActivity` (`src/noyau/interlude/catalogue.ts`) et les
 *    volets dédiés d'`InterludeScreen` (`entrainement`, `mecenat` : gate amont / volet, pas de branche
 *    dans le dispatch) ;
 *  - `mer` → `src/noyau/seaActivities.ts` (+ `SeaActivitiesModal`) ; `voyage` → `travelPostes.ts`.
 * La bataille de masse n'est PAS une famille : ses Scènes se résolvent par `sceneKind`
 * (appliers des genres d'étape de `massBattleFlow.TABLES`), le Rassemblement par `rallyHealAmount` (ADE II 8 l.122).
 * Table TOTALE (`satisfies Record<ActivityResolver, …>`) : un résolveur ajouté sans propriétaire
 * ne compile pas.
 */
export const RESOLVER_OWNER = {
  income: 'interlude', learnTalent: 'interlude', identify: 'interlude',
  entrainement: 'interlude', mecenat: 'interlude', ritualFocus: 'interlude', masterWeapon: 'interlude',
  identifyByResearch: 'interlude', memorizeDiscount: 'interlude', combatTraining: 'interlude',
  punchausen: 'interlude', knowledgeResearch: 'interlude', reputation: 'interlude',
  dissensionScout: 'interlude', dissensionEmeute: 'interlude',
  invention: 'interlude', dressageAnimal: 'interlude', reparationDArmure: 'interlude',
  passageDeNiveau: 'interlude', changementDeCarriere: 'interlude', commande: 'interlude', rachatDeFaveur: 'interlude',
  evasion: 'interlude',
  amende: 'interlude',
  seaChart: 'mer', opportunityTrade: 'mer', crewTraining: 'mer', shipMaintenance: 'mer',
  forage: 'voyage',
} as const satisfies Record<ActivityResolver, ResolverOwner>;

/** Membres d'`ActivityResolver` possédés par une famille donnée (type). */
export type ResolverOf<O extends ResolverOwner> =
  { [K in ActivityResolver]: typeof RESOLVER_OWNER[K] extends O ? K : never }[ActivityResolver];

/** Les membres d'`ActivityResolver` à l'EXÉCUTION (listes déroulantes du Codex, gardes) — DÉRIVÉS de
 *  `RESOLVER_OWNER`, jamais une seconde liste à tenir à jour. */
export const ACTIVITY_RESOLVERS: readonly ActivityResolver[] = Object.keys(RESOLVER_OWNER) as ActivityResolver[];

/** Bande d'ISSUE par Degrés de Réussite d'une Activité (tables « DR → résultat », ACE 12 l.31-65) :
 *  bornes de DR INCLUSIVES ; `on` distingue ±0 (« +0 à +1 » = succès / « −0 à −1 » = échec, comme les
 *  tables RAW) et porte la Maladresse ; `ops` = effet mécanique (GameOp, langue UNIQUE des effets) ;
 *  `resolver` = logique bespoke nommée (cf. dispatch d'interlude) ; `payoutPct` = rendu monétaire en pour cent :
 *  d'un retrait de dépôt (Mécénat : 120/100/50/0), ou des Revenus de la bande (LDB 08 l.110-118 ; CRB 048 l.153) ; `note` = texte de résultat VERBATIM de la source. */
export type OutcomeBand = NonNullable<ActivityDef['issues']>[number];

/** Condition d'issue de bataille évaluée sur la résolution d'une Scène/Activité (compteurs de combat +
 *  succès/DR). Voir `BattleResolution` (noyau/massBattleFlow). */
export type BattleCond =
  | 'generalDown' | 'intervention' | 'noIntervention' | 'combatWon' | 'combatLost';

/** Bandes d'issue applicables à un jet résolu : sur Maladresse, les seules bandes `on:'maladresse'` quand l'Activité en
 *  déclare, sinon celles de l'échec. ACE 12 l.15. Une réussite sur un double ouvre aussi les bandes `on:'critique'`. LDB 12 l.127. Une bande sans `on`
 *  matche par DR seul. Une bande `palier` matche le palier du jet (`palierDuJet`), une bande `jet` son d100 exact ;
 *  `roll` `null` : une issue sans dé (`EchecSansJet`, Scène de combat), qu'aucune bande `jet` ne matche. PUR. */
export function matchOutcomes(
  def: ActivityDef, { issue, roll }: { issue: IssueDeTest; roll: number | null } | BattleResolution, cat: Catalogue = catalogueDuProcessus(),
): OutcomeBand[] {
  const bands = def.issues ?? [];
  if (issue.maladresse) {
    const fb = bands.filter((b) => b.on === 'maladresse');
    if (fb.length) return fb;
  }
  const palier = palierDuJet(issue.sl, roll, cat);
  const critique = issue.reussi && roll !== null && isDoubleRoll(roll);
  return bands.filter((b) => (b.on === 'critique' ? critique && estDansLaBande({ ...b, on: 'reussite' }, issue) : estDansLaBande(b, issue))
    && (b.palier == null || b.palier === palier) && (b.jet == null || b.jet === roll));
}

/** Résolution d'une Scène/Activité de BATAILLE (ADE II 8) : issue du Test/Combat + compteurs qui
 *  alimentent les échelles (`perHit`/`perKill`/`perDR`) et les conditions (`when`). `hits`/`kills` =
 *  touches portées / ennemis neutralisés d'une Scène de COMBAT (l.139/145) ; `generalDown` = le
 *  capitaine/général ennemi est tombé (l.208/217) ; `intervention` = un AUTRE PJ a frappé (Duel l.225) ;
 *  `combat` = la résolution vient d'une Scène de COMBAT tactique (distingue `combatWon`/`combatLost`). */
export interface BattleResolution {
  /** L'issue du Test ; sans Test simple (Scène de COMBAT, tenue opposée), un verdict et un DR, sans Maladresse à dire. */
  issue: IssueDeTest | { readonly reussi: boolean; readonly sl: number; readonly maladresse?: undefined };
  /** Le d100 du Test ; `null` pour une Scène de COMBAT. */
  roll: number | null;
  hits: number;
  kills: number;
  generalDown: boolean;
  intervention: boolean;
  combat: boolean;
}

/** Une condition SUPPLÉMENTAIRE `when` est-elle satisfaite par la résolution ? (les gates `on`/`drMin`/
 *  `drMax` sont déjà appliqués par `matchOutcomes`). PURE. */
export function battleCondMet(cond: BattleCond | undefined, r: BattleResolution): boolean {
  switch (cond) {
    case undefined: return true;
    case 'generalDown': return r.generalDown;
    case 'intervention': return r.intervention;
    case 'noIntervention': return !r.intervention;
    case 'combatWon': return r.combat && r.issue.reussi;
    case 'combatLost': return r.combat && !r.issue.reussi;
  }
}

/** Montant SIGNÉ d'une issue de bataille pour une résolution (l'échelle multiplie le compteur adéquat). PURE. */
export function battleOutcomeAmount(o: BattleOutcome, r: BattleResolution): number {
  switch (o.echelle) {
    case 'fixed': return o.amount;
    case 'perDR': return o.amount * Math.max(0, r.issue.sl);
    case 'perHit': return o.amount * Math.max(0, r.hits);
    case 'perKill': return o.amount * Math.max(0, r.kills);
  }
}

/** Le camp que vise une issue de bataille : le sien, sinon l'ennemi pour la Puissance courante, l'allié pour tout le reste. PURE. */
export function campDeLIssue(o: BattleOutcome): Equipe {
  return o.side ?? (o.target === 'might' ? 'ennemi' : 'allie');
}

/** Bandes d'issue de bataille applicables : `matchOutcomes` (gates `on`/DR) PUIS le gate `when` (compteurs
 *  de combat). PURE — le résolveur applique ensuite `battle`/`chains` des bandes retenues. */
export function matchBattleOutcomes(def: ActivityDef, r: BattleResolution, cat: Catalogue = catalogueDuProcessus()): OutcomeBand[] {
  return matchOutcomes(def, r, cat).filter((b) => battleCondMet(b.when, r));
}

/** Gate GÉOGRAPHIQUE : l'Activité est-elle proposable au lieu courant (`MapPlace.id`, null = hors carte) ?
 *  Sans `where`, partout ; avec, il faut ÊTRE au lieu (les Activités d'ACE Annexe I sont « à Altdorf »). */
export function activityAvailableAt(def: ActivityDef, placeId: string | null): boolean {
  return !def.where?.length || (placeId != null && def.where.includes(placeId));
}


/** Ce que désigne le Test d'une option : sa Compétence, sinon sa Caractéristique. PUR. */
export function designeDe(test: TestDOption): TestDesigne {
  return test.skill ? { skill: test.skill } : { characteristic: test.characteristic };
}

/** Difficulté que `def` déclare pour le Test `test` : celle de l'option qui le couvre (`refCouvre` — une
 *  option sans Spécialisation couvre toutes les siennes), sinon celle de l'Activité. Sert la voie qu'un
 *  résolveur DÉRIVE du héros (Savoir de la recherche, arme de l'entraînement). PUR. */
export function difficulteDeclaree(def: Pick<ActivityDef, 'tests' | 'difficulty'>, test: TestDesigne): Difficulty | undefined {
  const option = def.tests?.find((o) => (test.skill ? !!o.skill && refCouvre(o.skill, test.skill) : o.characteristic === test.characteristic));
  return option ? option.difficulty : def.difficulty;
}

/** Les Tests au choix d'une Activité, désignés, dans l'ordre de la donnée. PUR. */
export function testsDeLActivite(def: Pick<ActivityDef, 'tests'>): TestDesigne[] {
  return (def.tests ?? []).map(designeDe);
}

/** Les voies d'une Activité au Test combiné (`ActivityDef.combined`) : chacun de ses Tests au choix `tests`, avec le dernier, que toutes lisent. PUR. ADE II 08 l.75 ; LDB 12 l.202-206 */
export function voiesCombinees<T>(tests: readonly T[]): (readonly [T, T])[] {
  const commun = tests[tests.length - 1];
  return commun === undefined ? [] : tests.slice(0, -1).map((test) => [test, commun] as const);
}

/**
 * Définition d'une Activité (donnée éditable). Un Test au choix (`tests`, chacun avec sa Difficulté,
 * éventuellement ÉTENDU) dont l'issue s'exprime, par ordre de préférence, en vocabulaire EXISTANT :
 *  - `reussite: GameOp[]` pour tout effet mécanique sur les Personnages (heal/removeCondition/giveTrapping…) ;
 *  - `issues: OutcomeBand[]` pour les tables « DR → résultat » (bandes, Maladresse, verbatim) ;
 *  - `stageOutcome` pour les effets de portée Étape (voyage) que `GameOp` n'exprime pas ;
 *  - `resolver` (nom) pour réutiliser une logique existante (`'forage'`, `'masterWeapon'`, `'mecenat'`…).
 */
export type ActivityDef = EntreeVivante<EntreeDe<typeof activitiesDef>>;

/** Résolveurs qui DÉRIVENT leur compétence du héros au moment d'ouvrir le jet (`openCatalogActivity`,
 *  `src/noyau/interlude/catalogue.ts`) : leurs `tests` en donnée, s'il y en a, ne fixent pas la voie ; elle LANCE quand elle déclare la
 *  Difficulté du Test (`difficulty`). SOURCE UNIQUE consommée par
 *  `activityRolls` — une Activité de plus dans ce cas = une ligne ici. */
const SKILL_DERIVING_RESOLVERS = new Set<ActivityResolver>(['income', 'learnTalent', 'reputation', 'reparationDArmure']);

/** L'Activité LANCE-t-elle un Test ? Entrée d'offre : un nœud `test` dans son Flow, ou l'Effet `chasser` qui les enchaîne ; entrée à résolveur : `tests`/`freeSkill`
 *  déclarés, ou résolveur qui dérive sa compétence du héros sous une Difficulté déclarée. Une Activité sans Test (Récupérer,
 *  Entraînement, Raise Reputation CRB 048 l.188, Scènes de COMBAT tactique d'une bataille) n'a rien à mettre en jeu — pas de
 *  zone d'enjeu muette. PURE. */
export function activityRolls(def: Pick<ActivityDef, 'tests' | 'freeSkill' | 'resolver' | 'difficulty' | 'flow'>): boolean {
  if (def.flow) return !walkFlow(def.flow, (n) => (n.kind === 'test' || (n.kind === 'effet' && n.effet.type === 'chasser') ? 'stop' : undefined));
  if (def.tests?.length || def.freeSkill) return true;
  const r = def.resolver;
  return !!r && SKILL_DERIVING_RESOLVERS.has(r) && def.difficulty !== undefined;
}

/** Ligne de mod du modificateur de SITUATION d'un Test d'Activité (Menace `ADE II 8 l.219`,
 *  Planification l.75) — SOURCE UNIQUE, partagée par le CALCUL de la cible (`massBattleFlow`,
 *  `rollFlowSpecs`) et par son RENDU : trois littéraux du même fait
 *  divergeaient sinon. Aucun mod ⇒ aucune ligne (jamais un « Modificateur +0 » inventé). PURE. */
export function activityModLines(mod: number | undefined, modLabel: string | undefined): ModLine[] {
  return mod ? [{ label: modLabel ?? 'Modificateur', value: mod, famille: 'jet' as const }] : [];
}

/** Difficulté EFFECTIVE d'une Activité pour le héros — gate de Classe GÉNÉRIQUE : hors les Classes
 *  couvertes (au sens du `scope` déclaré, `classesDeCarriere`), la Difficulté durcit de
 *  `classGate.outsidePenalty` crans (sens `easeDifficulty` : négatif = plus dur). Sans `classGate`
 *  (ou Classe couverte), la Difficulté déclarée (`base`) reste inchangée. PURE. */
export function classGatedDifficulty(
  def: { difficulty?: Difficulty; classGate?: { classes: string[]; outsidePenalty: number; scope?: 'current' | 'ever' } },
  hero: Pick<Combatant, 'career' | 'careerLevel' | 'careerHistory'>,
  cat: Catalogue = catalogueDuProcessus(),
): Difficulty {
  const base = def.difficulty ?? DIFFICULTE_PAR_DEFAUT;
  const gate = def.classGate;
  if (!gate) return base;
  const siennes = classesDeCarriere(hero, gate.scope === 'ever' ? 'toujours' : undefined, cat);
  if (gate.classes.some((c) => siennes.has(c))) return base;
  return easeDifficulty(base, -gate.outsidePenalty);
}

/** L'entrée `d` de `difficultyBy` durcit-elle le Test pour la seule Classe de l'acteur ? */
function durcitHorsClasse(d: NonNullable<FlowTest['difficultyBy']>[number]): boolean {
  const lues = new Set<string>();
  walkConditionLeaves(d.when, (c) => { lues.add(c.kind); });
  return lues.size === 1 && lues.has('classeDeCarriere') && 'crans' in d && d.crans < 0;
}

/** La Classe du héros `hero` durcit-elle l'Activité `def`, par son `classGate` ou par un Test de son Flow ? PURE.
 *  DSLF 060 l.37 */
export function subitLeMalusDeClasse(def: ActivityDef, hero: Combatant, cat: Catalogue): boolean {
  if (classGatedDifficulty(def, hero, cat) !== (def.difficulty ?? DIFFICULTE_PAR_DEFAUT)) return true;
  let subi = false;
  if (def.flow) walkFlow(def.flow, (n) => {
    // lecture déclarée : la donnée de l'Activité, dont le malus de Classe se lit avant la décision du Test
    if (n.kind === 'test') subi ||= (n.test.difficultyBy ?? []).some((d) => durcitHorsClasse(d) && evalCondition(d.when, { flags: {}, gameTime: 0, party: [hero] }, cat));
  });
  return subi;
}

/** L'Activité `def` sans son malus de Classe : ni `classGate`, ni Difficulté d'un Test de son Flow que la Classe durcit
 *  (`durcitHorsClasse`). PURE. DSLF 060 l.37 */
export function sansMalusDeClasse(def: ActivityDef): ActivityDef {
  const { classGate: _, ...sans } = def;
  return !sans.flow ? sans : { ...sans, flow: reecrireFlow(sans.flow, (n) => {
    if (n.kind !== 'test') return n;
    // lecture déclarée : la donnée de l'Activité, dont le malus de Classe se retire avant la décision du Test
    const { difficultyBy = [], ...test } = n.test;
    return { ...n, test: { ...test, difficultyBy: difficultyBy.filter((d) => !durcitHorsClasse(d)) } };
  }) };
}

/** Plafond des revenus d'une semaine par Statut (« le maximum de vos revenus standards », Réputation
 *  LDB 23 l.228-234) : la grille de `gainDeStatut` à ses bornes hautes, sans tirage. PURE. */
export function statusIncomeMax(tier: StatusTier, standing: number): Money {
  const { de, unite } = gainDeStatut(tier, standing);
  return fromBrass(toBrass(enPieces(unite, de.n * de.sides + (de.plus ?? 0))));
}

/** Activité par `id` STABLE. */
export const activityById = (id: string, cat: Catalogue = catalogueDuProcessus()): ActivityDef | undefined => entreeDe('activities', id, cat);
/** Activités proposables dans un contexte donné (interlude / voyage / mer) — porte UNIQUE des
 *  catalogues jouables : les Activités à dette `blocked`, ou que leur règle ferme (`ouvertParSaRegle`), en sont retirées. */
export function activitiesFor(context: ActivityContext, cat: Catalogue = catalogueDuProcessus()): ActivityDef[] {
  return collectionDuCatalogue('activities', cat).filter((a) => a.contexts.includes(context) && !a.blocked && ouvertParSaRegle(a, cat));
}

/** Les Activités de voyage (`activitiesFor`) qu'offre l'un des `profils` : celles qu'il nomme, toutes s'il n'en nomme aucune, hors
 *  celles dont l'issue vaut au bilan (`issueDuBilan`) ;
 *  hors celles que le temps `temps` de l'Étape ferme, ou les seules qu'il admet. PUR. EDOC 08 l.131 ; LSS 36 l.7, l.39 ;
 *  Lustria 83 l.60, l.68 */
export function activitesDeVoyage(profils: readonly Pick<ProfilDeVoyage, 'activites'>[], cat: Catalogue, temps?: Weather): ActivityDef[] {
  const { activitesFermees: fermees = [], activitesSeules: seules } = temps === undefined ? {} : weatherCondition(temps, cat);
  const nommee = (ids: readonly string[], id: string): boolean => ids.includes(id);
  return activitiesFor('voyage', cat).filter((def) => profils.some(({ activites }) => (activites ? nommee(activites, def.id) : !issueDuBilan(def))) && !nommee(fermees, def.id) && (!seules || nommee(seules, def.id)));
}

/** Issue STRUCTURÉE d'une Activité de voyage tenue par l'acteur DÉSIGNÉ au poste (`applyTravelActivityResult`)
 *  — PURE : l'appelant applique `ops`/`stageOutcome`/`extenue` au state. EDOC 8 l.131. */
export interface TravelActivityResult {
  activityId: string;
  /** Héros qui tient le poste (toujours l'acteur désigné). */
  actorId: string;
  /** Valeur de compétence (base, avant Difficulté/mod) — pour la ligne de jet du bilan. */
  value?: number;
  roll?: number;
  target?: number;
  sl: number;
  success: boolean;
  /** Effets mécaniques (GameOp) à passer à `applyOps` : `reussite` sur réussite, puis les bandes `issues` du jet. */
  ops: GameOp[];
  /** Les conséquences des bandes `issues` du jet, que l'appelant joue. DSLF 118 */
  consequences?: Flow[];
  /** Issue de portée Étape, interprétée par la boucle de voyage. */
  stageOutcome?: StageOutcome;
  /** Échec du Test d'Activité → État Exténué pour CET acteur (EDOC 8 l.133). */
  extenue: boolean;
  /** Résolveur BESPOKE à invoquer côté appelant (ex. `'forage'` → `forageYield`, au fourrage de l'Activité, `fourrageDe`). */
  resolver?: ActivityResolver;
  /** Cible d'un Test ÉTENDU : `drPerStage` × Étapes, ou une réussite par Étape (`reussiteParEtape`). */
  drTarget?: number;
  /** Ce que le camp réussi donne au-delà de ses DR (`ActivityDef.camp`) : ses DR offerts, et si son Test soigne. LSS 36 l.27 ;
   *  Lustria 83 l.88 */
  camp?: { drOffert: number; soigne: boolean };
  /** Le gibier que visait le poste (`StagePosting.gibier`). DSLF 121 l.15 */
  gibier?: string;
  /** Les bêtes de chasse qui ont aidé le Test, par id (`betesDeChasse`). DSLF 126 l.61 */
  betes?: string[];
}

/** VOIE d'un Test d'Activité : ce que le Test désigne (Compétence ou Caractéristique), sa Difficulté
 *  PROPRE (`tests[].difficulty`, AA 12 l.45-49), les modificateurs que son sujet seul reçoit (`surLaCible`), et sa valeur
 *  quand le Test la pose hors `testValue` (valeur de combat de l'arme visée, ACE 12 l.21 ; Focalisation,
 *  VDM 02 l.129) — même contrat que la `valeur` posée d'une ligne de jet (`rollLine`). */
export interface VoieDActivite extends Pick<VoieDuTest, 'valeur' | 'surLaCible'> { test: TestDesigne; difficulty?: Difficulty }

/** SPEC influençable d'une Activité tenue par un acteur sur une voie, SANS lancer le dé — PRÉ-JET UNIQUE des
 *  contextes (voyage, mer, site, interlude) : la voie (`travelActivitySpecs`), sa valeur, sa Difficulté effective
 *  (`classGatedDifficulty`), les modificateurs nommés
 *  de l'appelant, les mêmes à toute voie ou ceux de chacune, et la CIBLE effective (Difficulté + `skillMod` +
 *  modificateurs, bornée — comme `rollTest`). L'issue s'obtient ensuite par `applyTravelActivityResult`. Une Activité
 *  SANS Test (Récupérer) a `target: null`, sans compétence. PUR. */
export type TravelActivitySpec = {
  activityId: string;
  actorId: string;
  value: number;
  skillMod: number;
  drTarget?: number;
} & (
  | { target: null; test?: never; refus?: never }
  | Omit<CibleMesuree, 'forcee' | 'drDAvantage'> & {
    /** Test de la voie. */
    test: TestDesigne;
    /** La voie pose sa valeur hors `testValue` (`VoieDActivite.valeur`). */
    valeurPosee?: true;
    /** Difficulté effective de la voie (gate de Classe appliqué). */
    difficulty: Difficulty;
    /** Modificateurs NOMMÉS sur la cible, ceux de l'appelant. */
    mods: ModLine[];
    /** L'acteur ne peut tenter AUCUNE voie de l'Activité (`peutTenter`, LDB 09 l.30 ; LDB 16 l.113) :
     *  refus NOMMÉ de la première voie — la ligne naît `ECHEC_SANS_JET` (#2588 Q1). */
    refus?: RefusNonTentable;
  }
);

/** La spec d'une Activité à Test. */
export type SpecAuTest = Extract<TravelActivitySpec, { test: TestDesigne }>;

/** Les specs d'une Activité que l'acteur tient par un Test qu'il peut tenter ; aucune sans. PUR. */
export const specsAuTest = (specs: readonly TravelActivitySpec[]): SpecAuTest[] => specs.filter((s): s is SpecAuTest => s.target !== null && !s.refus);

/** Ce que l'appelant ajoute à la spec d'une Activité : le modificateur commun, les Étapes de son Test étendu, la compétence
 *  choisie, les voies au lieu de celles de la donnée, les modificateurs nommés, le contexte du Test. */
interface OptionsDActivite {
  skillMod?: number; stages?: number; freeSkill?: RefDesignee; voies?: readonly VoieDActivite[];
  mods?: readonly ModLine[] | ((test: TestDesigne) => readonly ModLine[]); contexte?: ContexteDeTest;
}

/** La spec de l'Activité `def` tenue par `actor` sur chacune des voies qu'il peut tenter, celle de la meilleure CIBLE d'abord
 *  (premier maximum), les autres dans l'ordre de la donnée ; la première voie et son refus nommé quand il n'en tente aucune
 *  (LDB 09 l.30 ; LDB 16 l.113). Vide : une Activité à compétence LIBRE sans
 *  compétence choisie n'est PAS TENUE, ni Test, ni issue, ni Exténué (EDOC 8 l.133). PUR. LDB 12 l.195 */
export function travelActivitySpecs(actor: Combatant, def: ActivityDef, opts: OptionsDActivite = {}, cat: Catalogue = catalogueDuProcessus()): TravelActivitySpec[] {
  const drTarget = def.extended && opts.stages != null ? (def.extended.parTrajet ? 1 : (def.extended.drPerStage ?? 1) * opts.stages) : undefined;
  if (!activiteTenue(def, opts.freeSkill)) return [];
  const skillMod = opts.skillMod ?? 0;
  const voies: readonly VoieDActivite[] = opts.voies
    ?? (def.freeSkill ? [{ test: { skill: opts.freeSkill! } }] : (def.tests ?? []).map((o: TestDOption) => ({ test: designeDe(o), difficulty: o.difficulty })));
  // Activité SANS Test (Récupérer) : pas d'étape-jet.
  if (!voies.length) return [{ activityId: def.id, actorId: actor.id, value: 0, target: null, skillMod, drTarget }];
  const policy = getTestPolicy(cat);
  const lire = (voie: VoieDActivite, refus?: RefusNonTentable) => {
    const { test } = voie;
    const value = voie.valeur ?? testValue(actor, test, undefined, cat);
    const difficulty = classGatedDifficulty({ difficulty: voie.difficulty ?? difficulteDeclaree(def, test), classGate: def.classGate }, actor, cat);
    const mods = [...(typeof opts.mods === 'function' ? opts.mods(test) : opts.mods ?? []), ...(voie.surLaCible ?? [])];
    const brute = cibleDuTest(value, difficulty, skillMod + mods.reduce((s, m) => s + m.value, 0), policy);
    return { cible: brute.valeur, spec: {
      activityId: def.id, actorId: actor.id, test, value, ...(voie.valeur === undefined ? {} : { valeurPosee: true as const }), difficulty, mods,
      ...clampTarget(brute, policy, cat), skillMod, drTarget, ...(refus ? { refus } : {}),
    } };
  };
  const lues = voies.filter(({ test }) => peutTenter(actor, { ...test, contexte: opts.contexte }, cat)).map((voie) => lire(voie));
  const meilleure = maxBy(lues, (l) => l.cible)?.item;
  if (!meilleure) return [lire(voies[0], refusNePeutTenter(actor, voies[0].test)).spec];
  return [meilleure, ...lues.filter((l) => l !== meilleure)].map(({ spec }) => spec);
}

/** La spec de l'Activité `def` tenue par `actor` (`travelActivitySpecs`) : celle du Test `teste` qu'il a jeté, sinon celle de sa
 *  meilleure voie ; `null` : l'Activité n'est pas tenue. PUR. */
export function travelActivitySpec(actor: Combatant, def: ActivityDef, { teste, ...opts }: OptionsDActivite & { teste?: CeQueTeste } = {}, cat: Catalogue = catalogueDuProcessus()): TravelActivitySpec | null {
  const specs = travelActivitySpecs(actor, def, opts, cat);
  const cle = teste && !('puissance' in teste) ? cleDuTeste(teste) : undefined;
  return specs.find(({ test }) => test && cleDuTeste(test) === cle) ?? specs[0] ?? null;
}

/** Les voies du Test de l'Activité `def` qui vise le gibier `gibier` : les siennes, leur Difficulté décalée des crans qui
 *  séparent `DIFFICULTE_PAR_DEFAUT` de celle du gibier, `facilite` crans plus facile ; `undefined`, celles de la donnée, sans gibier. PUR.
 *  DSLF 121 l.15 ; DSLF 124 l.30-39 */
export function voiesDuGibier(def: Pick<ActivityDef, 'tests'>, gibier: string | undefined, cat: Catalogue, facilite = 0): VoieDActivite[] | undefined {
  if (gibier === undefined) return undefined;
  const { difficulty } = garanti(entreeDe('trappings', gibier, cat)?.gibier, gibier, 'gibier');
  const crans = DIFFICULTY_LADDER.indexOf(DIFFICULTE_PAR_DEFAUT) - DIFFICULTY_LADDER.indexOf(difficulty) + facilite;
  return (def.tests ?? []).map((o: TestDOption) => ({ test: designeDe(o), difficulty: easeDifficulty(o.difficulty ?? DIFFICULTE_PAR_DEFAUT, crans) }));
}

/** Les voies du Test de l'Activité `def` pour des voyageurs sous une tente (`difficulteSousUneTente`) ; `undefined`, celles de la donnée. PUR. DSLF 111 l.33 */
export const voiesSousUneTente = ({ tests = [], difficulteSousUneTente: difficulty }: Pick<ActivityDef, 'tests' | 'difficulteSousUneTente'>, sousTente: boolean): VoieDActivite[] | undefined =>
  (difficulty && sousTente ? tests.map((o: TestDOption) => ({ test: designeDe(o), difficulty })) : undefined);

/** La Compétence `ref` est-elle offerte par la liste `freeSkill` de l'Activité (EDOC 8 l.172) ? PUR. */
function competenceOfferte(def: Pick<ActivityDef, 'freeSkill'>, ref: RefDesignee): boolean {
  return (def.freeSkill ?? []).some((r) => refCouvre(r, ref));
}

/** Compétences offertes au choix d'une Activité à compétence LIBRE (Pratiquer une Compétence,
 *  EDOC 8 l.172), dans sa liste `freeSkill` : celles de la fiche de l'acteur, puis les Compétences de BASE du
 *  catalogue absentes de sa fiche — une Compétence GROUPÉE par chacune de ses Spécialisations
 *  (`specPoolOf`), jamais nue (LDB 09 l.25, l.30, l.36, l.44, l.46) —, chacune FERMÉE avec son refus
 *  nommé s'il ne peut pas la tenter (`peutTenter` ; #2588). PUR. */
export function competencesAPratiquer(actor: Combatant, def: Pick<ActivityDef, 'freeSkill'>, cat: Catalogue = catalogueDuProcessus()): { ref: RefDesignee; refus?: RefusNonTentable }[] {
  const surFiche = (id: string, spec?: string): boolean => actor.skills.some((s) => refCouvre({ id, spec }, s));
  const refs: RefDesignee[] = [
    ...actor.skills.map((s) => ({ id: s.id, ...(s.spec ? { spec: s.spec } : {}) })),
    ...collectionDuCatalogue('skills', cat).filter((sd) => sd.acces === 'base').flatMap((sd): RefDesignee[] => {
      const specs = poolDeSpecs(sd, cat);
      if (!specs.length) return surFiche(sd.id) ? [] : [{ id: sd.id }];
      return specs.filter((spec) => !surFiche(sd.id, spec)).map((spec) => ({ id: sd.id, spec }));
    }),
  ];
  return refs.filter((ref) => competenceOfferte(def, ref)).map((ref) => (peutTenter(actor, { skill: ref }, cat) ? { ref } : { ref, refus: refusNePeutTenter(actor, { skill: ref }) }));
}

/** Refus d'un candidat à une Activité de voyage, au PREMIER niveau du choix : l'accès réservé (`when`) que le héros ne
 *  remplit pas, lu sur lui seul, puis la meilleure compétence du poste qu'il ne peut pas tenter, ou — compétence LIBRE — aucune compétence à pratiquer qu'il puisse
 *  tenter (LDB 09 l.30 ; #2588). `undefined` = candidat ouvert. PUR. */
export function refusCandidatActivite(actor: Combatant, def: ActivityDef, cat: Catalogue = catalogueDuProcessus()): RefusNonTentable | NonNullable<ReturnType<typeof refusDAcces>> | undefined {
  const ferme = refusDAcces(def, { flags: {}, gameTime: 0, party: [actor] }, cat);
  if (ferme) return ferme;
  if (!def.freeSkill) return travelActivitySpec(actor, def, {}, cat)?.refus;
  return competencesAPratiquer(actor, def, cat).some((c) => !c.refus) ? undefined : refusNePeutTenter(actor, { action: dataLabel(def.label) });
}

/** Issue d'une Activité de voyage à partir d'un JET DÉJÀ résolu par la cascade : `success`/`sl` viennent
 *  de l'étape. `roll==null` (Activité sans Test) → issue directe (Récupérer), sauf spec FERMÉE (`refus`).
 *  Les ops des bandes `issues` que `matchOutcomes` retient pour le jet suivent celles d'`reussite` ; leurs conséquences sont rendues.
 *  Un Test que le héros ne peut pas tenter (`EchecSansJet`) est un échec : ni dé ni cible, conséquence
 *  d'échec (LDB 09 l.30 ; #2588 Q1). PUR. */
export function applyTravelActivityResult(
  spec: TravelActivitySpec,
  def: ActivityDef,
  roll: JetPose | EchecSansJet | null,
  cat: Catalogue = catalogueDuProcessus(),
): TravelActivityResult {
  const out: TravelActivityResult = {
    activityId: def.id, actorId: spec.actorId, sl: 0, success: true, ops: [], extenue: false,
    stageOutcome: def.stageOutcome, resolver: def.resolver, drTarget: spec.drTarget,
    ...(def.camp ? { camp: { drOffert: def.camp.drOffert, soigne: !!spec.test?.skill && refCouvre(def.camp.soinPar, spec.test.skill) } } : {}),
  };
  const jet = roll ?? (spec.refus != null ? ECHEC_SANS_JET : null);
  if (!jet) { out.ops = def.reussite ?? []; return out; } // Activité sans Test
  out.value = spec.value;
  if (estJete(jet)) {
    out.roll = jet.roll;
    out.target = jet.target;
  }
  const issue = issueDeTest(jet, { requis: 0 }, cat);
  out.sl = issue.sl;
  out.success = issue.reussi;
  const bandes = matchOutcomes(def, { issue, roll: jet.roll ?? null }, cat);
  out.ops = [...(issue.reussi ? (def.reussite ?? []) : []), ...bandes.flatMap((o) => o.ops ?? [])];
  const consequences = bandes.flatMap((o) => o.consequence ?? []);
  if (consequences.length) out.consequences = consequences;
  out.stageOutcome = bandes.find((o) => o.stageOutcome)?.stageOutcome ?? def.stageOutcome;
  out.extenue = !issue.reussi && !!def.failExtenue;
  return out;
}

// ── Postes d'une Étape : héros → 1 Activité, ou deux jumelles (`StagePosting.jumeau`) ; un poste a 0..N titulaires ──

/** Agrégation d'une issue d'Activité quand 0..N héros tiennent le poste (EDOC 8 l.131) :
 *  - `gate` : un SEUL succès suffit à tout le groupe (Plein air, Aux aguets, Trouver un abri, Récupérer au camp) ;
 *  - `spend` : DR à répartir sur chaque succès, porteur conservé (Monter un camp) ;
 *  - `extended` : Test ÉTENDU, chaque jet compte, réussi ou non (Établir des cartes, EDOC 8 l.161 ; LDB 12 l.170-185) ;
 *  - `revers` : un SEUL échec qui la porte la vaut à tout le groupe (guet raté, Lustria 83 l.80) ;
 *  - `meilleur` : la meilleure issue de l'Étape vaut seule, réussie ou non (Naviguer, DSLF 118 l.23 ; Camper, DSLF 119 l.33) ;
 *  - `unanime` : elle ne vaut que si tous les voyageurs la tiennent, réussie ou non (Hâte, DSLF 118 l.11). */
export type StageOutcomeAgg = 'gate' | 'spend' | 'extended' | 'revers' | 'meilleur' | 'unanime';

/** Mode d'agrégation de chaque issue d'Activité ; `null` : l'issue revient à chaque titulaire, à la résolution de son
 *  poste. EDOC 08 l.153, l.172, l.176 */
export const STAGE_OUTCOME_AGG: Record<StageOutcome, StageOutcomeAgg | null> = {
  suppressExposure: 'gate',
  noSurprise: 'gate',
  abri: 'gate',
  campCare: 'spend',
  mapMade: 'extended',
  rencontreInversee: 'revers',
  routeTrouvee: 'meilleur',
  pasDouble: 'unanime',
  campMonte: 'meilleur',
  reposAuCamp: 'gate',
  countsAsRest: null,
  reverseToken: null,
  gatherInfo: null,
};

/** L'agrégation d'une issue que le bilan de l'Étape retient une fois pour tous ses voyageurs, au lieu de la donner à son titulaire ;
 *  `undefined` pour toute autre. PUR. DSLF 118 l.11, l.23 */
export const issueDuBilan = ({ stageOutcome }: { stageOutcome?: StageOutcome }): 'meilleur' | 'unanime' | undefined => {
  const mode = stageOutcome && STAGE_OUTCOME_AGG[stageOutcome];
  return mode === 'meilleur' || mode === 'unanime' ? mode : undefined;
};

/** Poste tenu par un héros : l'Activité, et ce qui la précise, la compétence choisie (Pratiquer une Compétence) ou le
 *  `gibier` visé, un id d'objet (chasse ; petit gibier sans). Rôle de marche PERSISTANT (`Combatant.travelRole`) comme
 *  poste d'une Étape (`TravelPlan.postes`). Son `jumeau` est l'Activité qu'il mène de front (`ActivityDef.jumelage`). DSLF 116 l.13 ; DSLF 121 l.13-15 */
export interface StagePosting { activityId: string; freeSkill?: RefDesignee; gibier?: string; jumeau?: Omit<StagePosting, 'jumeau'> }

/** Les Activités que tient le poste `poste`, chacune seule : la sienne, puis celle de son `jumeau`. PUR. DSLF 116 l.13 */
export const activitesDuPoste = ({ jumeau, ...seul }: StagePosting): Omit<StagePosting, 'jumeau'>[] => (jumeau ? [seul, jumeau] : [seul]);

/** Un même voyageur peut-il mener `a` et `b` de front. PUR. DSLF 116 l.13 */
export const seJumellent = (a: Pick<ActivityDef, 'id' | 'jumelage'>, b: Pick<ActivityDef, 'id' | 'jumelage'>): boolean =>
  a.id !== b.id && a.jumelage !== undefined && a.jumelage === b.jumelage;

/** Le fourrage de l'Activité `def` : sa méthode et son rendement. PUR. */
export const fourrageDe = ({ id, fourrage, rendement, facteurAuCritique }: Pick<ActivityDef, 'id' | 'fourrage' | 'rendement' | 'facteurAuCritique'>): Fourrage =>
  ({ fourrage: garanti(fourrage, id, 'méthode de fourrage'), rendement, facteurAuCritique });

/** L'Activité `def` vise-t-elle un gibier : son fourrage est une chasse. PUR. DSLF 121 l.13-15 */
export const viseUnGibier = (def: Pick<ActivityDef, 'fourrage'>): boolean => def.fourrage === 'chasse';

/** Une bête de chasse aide-t-elle au Test de l'Activité `def` qui vise le gibier `gibier`, petit gibier sans : une chasse
 *  (`viseUnGibier`), hors d'un gibier qui se pêche. PUR. DSLF 126 l.61 ; DSLF 127 l.43 */
export const chasseAvecDesBetes = (def: Pick<ActivityDef, 'fourrage'>, gibier: string | undefined, cat: Catalogue): boolean =>
  viseUnGibier(def) && !entreeDe('trappings', gibier, cat)?.gibier?.peche;

/** Un jet d'un Test ÉTENDU d'Étape : son auteur, son Activité et son issue. */
export type JetDEtendu = Pick<TravelActivityResult, 'actorId' | 'activityId' | 'success' | 'sl'> & Required<Pick<TravelActivityResult, 'roll'>>;

/** Les DR qu'un résultat réussi donne à répartir : son auteur, son DR, et le camp qui les offre (`ActivityDef.camp`). */
export type DrARepartir = Pick<TravelActivityResult, 'actorId' | 'sl' | 'camp'>;

/** Issues d'Étape agrégées pour l'appelant : portes de groupe, DR à répartir et jets d'un Test étendu. */
export interface StageAggregation {
  /** Portes OUVERTES (≥ 1 succès, ou ≥ 1 échec d'un `revers`) — ex. `suppressExposure`, `noSurprise`. */
  gates: StageOutcome[];
  /** DR à répartir par résultat réussi, dans l'ordre des tests — ex. `campCare` —, un camp de DR nul compris (`camp`). */
  aRepartir: Partial<Record<StageOutcome, DrARepartir[]>>;
  /** Jets d'un Test ÉTENDU par issue, dans l'ordre, réussis ou non, chacun avec son auteur et son Activité — ex.
   *  `mapMade` ; cumulés par `extendedTestSteps` (LDB 12 l.170-185). */
  etendus: Partial<Record<StageOutcome, JetDEtendu[]>>;
  /** Le résultat retenu de chaque issue de bilan (`issueDuBilan`) : le meilleur, ou le premier de ceux que tous tiennent. */
  retenus: Partial<Record<StageOutcome, TravelActivityResult>>;
}

/** Agrège les issues des Activités d'une Étape selon `STAGE_OUTCOME_AGG`, tenues par ses `voyageurs` (leurs ids). Hors Test étendu
 *  et issue de bilan, un échec n'apporte pas l'issue (mais a déjà donné l'Exténué via `result.extenue`). PUR. */
export function aggregateActivityOutcomes(results: TravelActivityResult[], voyageurs: readonly string[] = []): StageAggregation {
  const gates = new Set<StageOutcome>();
  const aRepartir: StageAggregation['aRepartir'] = {};
  const etendus: StageAggregation['etendus'] = {};
  const retenus: StageAggregation['retenus'] = {};
  for (const r of results) {
    if (!r.stageOutcome) continue;
    const mode = STAGE_OUTCOME_AGG[r.stageOutcome];
    if (mode === 'extended') {
      if (r.roll != null) (etendus[r.stageOutcome] ??= []).push({ actorId: r.actorId, activityId: r.activityId, success: r.success, sl: r.sl, roll: r.roll });
      continue;
    }
    if (mode === 'meilleur') {
      const tenu = retenus[r.stageOutcome];
      if (!tenu || (r.success === tenu.success ? r.sl > tenu.sl : r.success)) retenus[r.stageOutcome] = r;
      continue;
    }
    if (mode === 'unanime') {
      const tenants = new Set(results.flatMap((x) => (x.stageOutcome === r.stageOutcome ? [x.actorId] : [])));
      if (voyageurs.length && voyageurs.every((id) => tenants.has(id))) retenus[r.stageOutcome] ??= r;
      continue;
    }
    if (mode === 'revers') {
      if (!r.success) gates.add(r.stageOutcome);
      continue;
    }
    if (!r.success) continue;
    switch (mode) {
      case 'gate': gates.add(r.stageOutcome); break;
      case 'spend':
        if (r.sl > 0 || r.camp) (aRepartir[r.stageOutcome] ??= []).push({ actorId: r.actorId, sl: r.sl, ...(r.camp ? { camp: r.camp } : {}) });
        break;
    }
  }
  return { gates: [...gates], aRepartir, etendus, retenus };
}

/** Ce que vaut à l'Étape l'Activité `def` que nul ne tient : la conséquence de sa bande d'échec au plus bas DR ; aucune sans. PUR.
 *  DSLF 118 l.23, l.49 */
export const pireConsequence = (def: Pick<ActivityDef, 'issues'>): Flow | undefined =>
  maxBy((def.issues ?? []).filter((b) => b.on === 'echec' && b.consequence), (b) => -(b.drMax ?? Infinity))?.item.consequence;

/** Un guet réussi veille-t-il parmi les `results` de l'Étape ? EDOC 08 l.157 ; LSS 36 l.21 */
export const guetVeille = (results: TravelActivityResult[]): boolean => aggregateActivityOutcomes(results).gates.includes('noSurprise');

/** L'une des Activités aux issues `results` a trouvé un abri aux voyageurs de l'Étape. PUR. Lustria 83 l.72 */
export const abriTrouve = (results: TravelActivityResult[]): boolean => aggregateActivityOutcomes(results).gates.includes('abri');

// ── Rôle de marche PERSISTANT : « les mêmes tiennent toujours le même poste » ────────────────────

/** Parmi les `activites` offertes (`activitesDeVoyage`) à Test fixe (hors compétence libre, sans Test, ou issue de bilan, `issueDuBilan`), la meilleure que
 *  `hero` peut TENTER (`bestSkilledOption`, first-max) et dont l'accès lui est ouvert (`refusCandidatActivite`), avec sa
 *  valeur ; `null` si aucune n'est tentable. LDB 09 l.30. PUR. */
export const meilleureActivite = (hero: Combatant, activites: readonly ActivityDef[], cat: Catalogue) =>
  bestSkilledOption(hero, activites.filter((d) => !d.freeSkill && !issueDuBilan(d) && d.tests?.length && refusCandidatActivite(hero, d, cat)?.motif !== 'accesReserve'), testsDeLActivite, cat);

/** La cible qu'atteint `hero` au Test de l'Activité `def` : le plus haut dé qui la réussit (`seuilModule`), les modificateurs
 *  de DR de ses effets, de ses États et de ses passifs comptés (`drDesEffets`, `drDuPorteur`) ; 0 quand il ne peut pas la
 *  tenter, 100 sans Test. PUR. CRB 024 l.58-63 ; CRB 042 l.13 */
export function cibleAtteinte(hero: Combatant, def: ActivityDef, cat: Catalogue): number {
  const spec = travelActivitySpec(hero, def, {}, cat);
  if (!spec || spec.refus) return 0;
  if (spec.target == null) return 100;
  const dr = sommeDesModificateursDR([...drDesEffets(hero, contexteDesEtats(hero, spec.test, undefined, cat), cat), ...drDuPorteur(hero, { teste: spec.test }, false, {}, cat).toute]);
  return seuilModule(cibleDuTest(spec.value, spec.difficulty, spec.skillMod, getTestPolicy(cat)), { solde: 0, dr }, undefined, cat);
}

/** La cible du Test sous laquelle un héros ne prend pas d'office une Activité dont l'échec l'épuise pour de bon : autant
 *  de chances de réussir que d'échouer. Lustria 83 l.68 ; valeur maison MyEdO/game#7616 */
export const CIBLE_DU_ROLE_EPUISANT = 50;

/** L'échec de l'Activité `def` coûte-t-il à qui la tente : un État, ou les effets d'un palier d'échec. PUR. */
const echecCouteux = (def: ActivityDef): boolean => !!def.failExtenue || !!def.issues?.some((o) => o.on === 'echec' && !!o.ops?.length);

/** L'échec de l'Activité `def` coûte-t-il un État que le repos laisse à qui la tente : chaque profil de voyage qui la nomme
 *  porte le passif `etatTenace`. PUR. Lustria 83 l.66 ; LSS 36 l.9 */
function epuisePourDeBon(def: ActivityDef, cat: Catalogue): boolean {
  const siens = collectionDuCatalogue('profilsDeVoyage', cat).filter((p) => p.activites?.some((id) => id === def.id));
  return echecCouteux(def) && siens.length > 0 && siens.every((p) => p.passive?.some((op) => op.op === 'etatTenace'));
}

/** Rôle de marche INFÉRÉ d'un héros, ses vivres couvrant la route : sa `meilleureActivite`, aucune quand son échec l'épuise
 *  pour de bon (`epuisePourDeBon`) et que sa cible est sous `CIBLE_DU_ROLE_EPUISANT`. Défaut quand le joueur n'a pas épinglé
 *  de `travelRole`. EDOC 8 l.131 ; Lustria 83 l.66-68. PUR. */
export function defaultTravelRole(hero: Combatant, activites: readonly ActivityDef[], cat: Catalogue): string | null {
  const m = meilleureActivite(hero, activites, cat);
  const renonce = m && epuisePourDeBon(m.option, cat) && cibleAtteinte(hero, m.option, cat) < CIBLE_DU_ROLE_EPUISANT;
  return m && !renonce ? m.option.id : null;
}

/** Les bouches que nourrit la moindre réussite de l'Activité `def` qui en nourrit : de justesse, sinon à 1 DR ; 0 hors d'un
 *  fourrage. PUR. LDB 09 l.562-564 ; DSLF 118 l.7, l.15 */
const bouchesNourries = (def: Pick<ActivityDef, 'id' | 'fourrage' | 'rendement'> | undefined, cat: Catalogue): number => {
  if (!def?.fourrage) return 0;
  const f = fourrageDe(def);
  return forageYield({ success: true, sl: 0 }, f, cat) || forageYield({ success: true, sl: 1 }, f, cat);
};

/** La cible du Test sous laquelle un héros n'est pas envoyé d'office fourrager. Valeur maison MyEdO/game#7616 */
export const CIBLE_A_TENTER = 30;

/** La cible du Test sous laquelle nul n'est envoyé d'office tenter une Activité de site dont l'échec coûte
 *  (`echecCouteux`). Valeur maison MyEdO/game#7616 */
export const CIBLE_AU_SITE = 20;

/** Une compagnie sur place envoie-t-elle d'office `hero` à l'Activité de site `def`, qu'il réussit à `cible` : sans rien à
 *  y perdre, à la moindre chance ; sinon, à `CIBLE_AU_SITE` au moins. PUR. MyEdO/game#7616 */
export const seTenteAuSite = (def: ActivityDef, cible: number): boolean => cible >= (echecCouteux(def) ? CIBLE_AU_SITE : 1);

/** Le fourrage inféré de ceux de `heros` qui partent chercher à manger : du mieux placé au moins bien, sa meilleure
 *  Activité de fourrage (`meilleureActivite`, la plus nourrissante à valeur égale) à `CIBLE_A_TENTER` au moins,
 *  jusqu'à nourrir `bouches` (`bouchesNourries`). Valeur maison MyEdO/game#7616. PUR. */
function fourrageursInferes(heros: readonly Combatant[], activites: readonly ActivityDef[], bouches: number, cat: Catalogue): Map<string, string> {
  if (bouches <= 0) return new Map();
  const fourrages = activites.filter((d) => d.fourrage).sort((a, b) => bouchesNourries(b, cat) - bouchesNourries(a, cat));
  const candidats = heros.flatMap((h) => {
    const m = meilleureActivite(h, fourrages, cat);
    const cible = m ? cibleAtteinte(h, m.option, cat) : 0;
    return m && cible >= CIBLE_A_TENTER ? [{ id: h.id, option: m.option, cible }] : [];
  }).sort((a, b) => b.cible - a.cible);
  const partent = new Map<string, string>();
  let reste = bouches;
  for (const { id, option } of candidats) {
    if (reste <= 0) break;
    partent.set(id, option.id);
    reste -= bouchesNourries(option, cat);
  }
  return partent;
}

/** Ceux de `heros` qui tiennent d'office une Activité dont la meilleure issue vaut pour tous (`issueDuBilan`), hors de celles que
 *  `tenues` nomme : chacune à qui la réussit le mieux (`cibleAtteinte`), une par héros. PUR. DSLF 118 l.23 */
export function guidesInferes(heros: readonly Combatant[], activites: readonly ActivityDef[], tenues: ReadonlySet<string>, cat: Catalogue): Map<string, string> {
  const guides = new Map<string, string>();
  for (const def of activites) {
    if (issueDuBilan(def) !== 'meilleur' || tenues.has(def.id)) continue;
    const guide = maxBy(heros.filter((h) => !guides.has(h.id) && !refusCandidatActivite(h, def, cat)), (h) => cibleAtteinte(h, def, cat))?.item;
    if (guide) guides.set(guide.id, def.id);
  }
  return guides;
}

/** Une Activité est TENUE quand, à compétence LIBRE, la Compétence pratiquée est nommée et offerte par
 *  sa liste (`competenceOfferte`, EDOC 8 l.172) — sinon ni Test, ni issue. SOURCE UNIQUE du prédicat, lue
 *  par `travelActivitySpec` et `postingTenu`. PUR. */
function activiteTenue(def: Pick<ActivityDef, 'freeSkill'>, freeSkill: RefDesignee | undefined): boolean {
  return !def.freeSkill || (!!freeSkill && competenceOfferte(def, freeSkill));
}

/** Un poste est TENU s'il nomme une Activité connue, tenue (`activiteTenue`), et, s'il vise un gibier, une chasse
 *  (`viseUnGibier`) et un objet qui en est un ; son jumeau aussi, d'une Activité qui se mène de front avec la sienne
 *  (`seJumellent`). PUR. DSLF 116 l.13 */
export function postingTenu(posting: StagePosting, cat: Catalogue = catalogueDuProcessus()): boolean {
  const def = activityById(posting.activityId, cat);
  const jumeau = posting.jumeau && activityById(posting.jumeau.activityId, cat);
  return !!def && activiteTenue(def, posting.freeSkill)
    && (!posting.jumeau || (!!jumeau && seJumellent(def, jumeau) && postingTenu(posting.jumeau, cat)))
    && (posting.gibier === undefined || (viseUnGibier(def) && !!entreeDe('trappings', posting.gibier, cat)?.gibier));
}

/** Poste ÉPINGLÉ d'un héros (`Combatant.travelRole`) s'il est tenu (`postingTenu`), parmi les `activites` offertes
 *  (`activitesDeVoyage`) et ouvert au héros (`refusCandidatActivite`) : un épinglage non tenu, non offert ou à l'accès fermé
 *  n'en est pas un, ni au roster ni à l'Étape ; de deux Activités de front, celle qui reste ouverte se tient seule. PUR. */
export function posteEpingle(hero: Combatant, activites: readonly ActivityDef[], cat: Catalogue): StagePosting | undefined {
  const poste = hero.travelRole;
  if (!poste || !postingTenu(poste, cat)) return undefined;
  const [seul, jumeau] = activitesDuPoste(poste).filter(({ activityId }) => {
    const def = activites.find((a) => a.id === activityId);
    return def && refusCandidatActivite(hero, def, cat)?.motif !== 'accesReserve';
  });
  return seul && (jumeau ? { ...seul, jumeau } : seul);
}

/** Assignation d'Étape initialisée depuis les RÔLES persistants, parmi les `activites` offertes : chaque héros tient son `travelRole`,
 *  ou son rôle inféré : guider les autres (`guidesInferes`), un fourrage tant que `bouches` restent à nourrir, celles que nourrissent les rôles tenus déduites
 *  (`fourrageursInferes`), sinon le sien au mieux (`defaultTravelRole`). C'est la copie de départ d'un trajet (surchargeable par
 *  poste/par Étape) — un voyage normal = 0 clic d'assignation. PUR. */
export function stageAssignmentFromRoles(party: Combatant[], activites: readonly ActivityDef[], cat: Catalogue, bouches = 0): Record<string, StagePosting> {
  const out: Record<string, StagePosting> = {};
  const epingles = new Map(party.flatMap((h) => {
    const poste = posteEpingle(h, activites, cat);
    return poste ? [[h.id, poste] as const] : [];
  }));
  const tenus = [...epingles.values()].flatMap(activitesDuPoste).map((p) => p.activityId);
  const tenues = bouches && tenus.reduce((n, id) => n + bouchesNourries(activityById(id, cat), cat), 0);
  const libres = party.filter((h) => !epingles.has(h.id));
  const guides = guidesInferes(libres, activites, new Set(tenus), cat);
  const fourrageurs = fourrageursInferes(libres.filter((h) => !guides.has(h.id)), activites, bouches - tenues, cat);
  for (const hero of party) {
    const pin = epingles.get(hero.id);
    const inferred = pin ? null : guides.get(hero.id) ?? fourrageurs.get(hero.id) ?? defaultTravelRole(hero, activites, cat);
    const posting = pin ?? (inferred ? { activityId: inferred } : null);
    if (posting && postingTenu(posting, cat)) out[hero.id] = posting;
  }
  return out;
}

/** Ce qu'enseigne un tuteur : un Talent à `talent` PX, ou une Augmentation d'Entraînement. */
type DemandeAuTuteur = { talent: number } | { entrainement: Pick<EntrainementOption, 'advanced' | 'xpCost'> };

/** Le nom de la valeur liée que définit le prix d'un tuteur (`prixDuTuteur`). */
const VALEUR_DU_TUTEUR = 'tuteur';

/** Le prix du tuteur de `hero` pour `demande`, en sous de cuivre, payé par le héros : une valeur liée que son dé définit,
 *  tirée à la porte. LDB 23 l.72, l.136 ; CRB 048 l.216, l.226 */
export function prixDuTuteur(hero: Combatant, demande: DemandeAuTuteur): Prix {
  const { apprentissage, entrainement } = modeleDe(hero);
  const de: Formula = 'talent' in demande
    ? { times: { of: { dice: { n: apprentissage.tuteur.des * tranchesDuTuteur(apprentissage.tuteur.parTranche, demande.talent), sides: apprentissage.tuteur.faces } }, facteur: PA_PER_SC } }
    : {
      times: {
        of: { sum: [demande.entrainement.xpCost, ...(entrainement.tuteur.des > 0 ? [{ dice: { n: entrainement.tuteur.des, sides: entrainement.tuteur.faces } }] : [])] },
        facteur: demande.entrainement.advanced ? entrainement.avancee : 1,
      },
    };
  return { montant: { brass: { tire: VALEUR_DU_TUTEUR, de } }, payeur: 'heros' };
}

/** Tranches de `parTranche` PX d'un Talent à `xpCost` PX (`null` : une seule). LDB 23 l.72 ; CRB 048 l.226 */
const tranchesDuTuteur = (parTranche: number | null, xpCost: number): number => (parTranche === null ? 1 : Math.max(1, Math.ceil(xpCost / parTranche)));

export type EntrainementOption = EntrainementCommun & (
  | { kind: 'caracteristique'; id: CharKey; spec?: undefined }
  | { kind: 'competence'; id: string; spec?: string }
);
interface EntrainementCommun {
  label: string;
  /** Compétence Avancée, que le tuteur fait payer davantage (`prixDuTuteur`) — toujours false pour une
   *  Caractéristique. LDB 23 l.136 ; CRB 048 l.216 */
  advanced: boolean;
  /** Augmentations déjà acquises (0 si la Compétence n'est pas encore connue). */
  advances: number;
  /** Coût en PX de la PROCHAINE Augmentation, coût hors carrière (`coutDeLAugmentation`). */
  xpCost: number;
  /** Le prix du tuteur (`prixDuTuteur`). */
  tuteur: Prix;
}

/** La clé d'une option d'Entraînement : l'id de la Compétence et sa spécialisation, ou la Caractéristique, que nul id de
 *  Compétence ne recouvre (`refKey`). */
export const cleDEntrainement = (o: Pick<EntrainementOption, 'id' | 'spec'>): string => refKey(o.id, o.spec);

/** Le libellé d'une option d'Entraînement, lu de sa clé (`cleDEntrainement`), la voie de Test qu'elle désigne
 *  (`testeDeLaCle`). */
export const libelleDEntrainement = (o: Pick<EntrainementOption, 'id' | 'spec'>, cat: Catalogue = catalogueDuProcessus()): string =>
  testSkillLabel(testeDeLaCle(cleDEntrainement(o)), cat);

/** Options d'Entraînement : Compétences et Caractéristiques HORS carrière seulement — celles DE carrière s'achètent
 *  par l'Avancement normal (`buySkillAdvance`/`buyCharAdvance`), sans tuteur à payer ; une Compétence à
 *  Spécialisations liste UNE option par spec ; une Augmentation que `coutDeLAugmentation` ne chiffre pas n'est pas offerte.
 *  LDB 09 l.42 ; LDB 23 l.132-136 ; CRB 048 l.216 */
export function entrainementOptions(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): EntrainementOption[] {
  const { skillSlots: sSlots, careerChars, designations } = contexteDeCarriere(hero, hero.career ?? '', hero.careerLevel ?? 1, cat);
  /** Le chiffrage et le tuteur de l'option hors carrière `cible` déjà acquise `advances` points, ou rien sans
   *  chiffrage. */
  const chiffree = (cible: CibleDAugmentation, advanced: boolean, advances: number) => {
    const c = coutDeLAugmentation(hero, cible, false, undefined, cat);
    if (!c.ok) return [];
    return [{ advanced, advances, xpCost: c.cout, tuteur: prixDuTuteur(hero, { entrainement: { advanced, xpCost: c.cout } }) }];
  };

  const chars: EntrainementOption[] = CHAR_KEYS
    .filter((k) => !inCareerChar(careerChars, k))
    .flatMap((k) => chiffree({ kind: 'caracteristique', char: k }, false, hero.charAdvances?.[k] ?? 0).map((c) => ({
      kind: 'caracteristique' as const, id: k, label: libelleDEntrainement({ id: k }, cat), ...c,
    })));

  const skillOptions: EntrainementOption[] = [];
  for (const s of collectionDuCatalogue('skills', cat)) {
    const specs = poolDeSpecs(s, cat); // options OFFERTES au joueur (Entraînement)
    for (const spec of specs.length ? specs : [undefined]) {
      if (competenceEnCarriere(hero, sSlots, designations, s.id, spec, cat).statut != null) continue; // de carrière → Avancement normal
      const known = hero.skills.find((k) => k.id === s.id && memeSpecialisation(k.spec, spec));
      for (const c of chiffree({ kind: 'competence', competence: { id: s.id, spec } }, s.acces === 'avancee', known?.advances ?? 0)) {
        skillOptions.push({ kind: 'competence' as const, id: s.id, spec, label: libelleDEntrainement({ id: s.id, spec }, cat), ...c });
      }
    }
  }
  return [...chars, ...skillOptions.sort((a, b) => parLibelle(a.label, b.label))];
}

/** Les trois dépôts d'une Opération bancaire (LDB 23 l.168-170). */
export type GenreDeDepot = 'investir' | 'planque' | 'mecenat';
/** Les dépôts tenus en banque ou en planque, que le retrait peut perdre. */
type DepotRetirable = Exclude<GenreDeDepot, 'mecenat'>;

/** Seuil de perte d'un dépôt au retrait : l'Indice borné à 1-10 pour un investissement (LDB 23 l.168),
 *  10 pour une planque (LDB 23 l.170), sauf `rate` positionné (MDG 15 l.291 : 50 pour la Planque liée à
 *  une Carte marine). */
export function seuilDePerteBancaire(kind: DepotRetirable, rate: number): number {
  if (kind === 'investir') return Math.max(1, Math.min(10, rate));
  return rate > 0 ? rate : 10;
}

/** Retrait bancaire (LDB 23 l.168-170) : `roll` = le 1d100 du retrait, perdu à `seuilDePerteBancaire` ou moins. */
export function bankWithdrawOutcome(kind: DepotRetirable, rate: number, roll: number): 'perdu' | 'recu' {
  return roll <= seuilDePerteBancaire(kind, rate) ? 'perdu' : 'recu';
}

/** Pourcentage d'intérêts d'un dépôt `kind` à l'Indice `rate`. LDB 23 l.168, l.170 */
export function tauxDInteretBancaire(kind: DepotRetirable, rate: number): number {
  return kind === 'planque' ? 0 : Math.max(1, Math.min(10, rate));
}

/** Somme d'un dépôt récupéré avec ses intérêts (`tauxDInteretBancaire`). LDB 23 l.168, l.170 */
export function bankPayout(kind: DepotRetirable, amountBrass: number, rate: number): number {
  return amountBrass + Math.floor((amountBrass * tauxDInteretBancaire(kind, rate)) / 100);
}

// ── Catalogues des Activités (pour des sélecteurs UI alimentés par la DONNÉE — fini la saisie
//    du libellé exact). Tout reste cité ; les arbitrages « jeu sans MJ » sont documentés. ──────

/** Les Compétences (≥ 1 avance) du héros `c` que couvre un Test de l'Activité `def` (`tests`), dans l'ordre de sa fiche.
 *  LDB 23 l.76 ; CRB 048 l.100 */
export function metiersAppris(c: Combatant, def: Pick<ActivityDef, 'tests'>): SkillInstance[] {
  return c.skills.filter((s) => (s.advances ?? 0) > 0 && testsDeLActivite(def).some((t) => !!t.skill && refCouvre(t.skill, s)));
}

type FormesDeLObjet = Pick<TrappingData, 'preparation' | 'preparations' | 'subType' | 'weaponGroup'>;
/** Une forme de préparation (`regles.json`, `preparations`), et l'un de ses Métiers. ZI 13 l.442-467 */
type FormeDePreparation = NonNullable<NonNullable<EntreeDuDataset<'regles'>['preparations']>['potion']>;
type VoieDePreparation = NonNullable<FormeDePreparation['voies']>[number];

/** Ce que la règle dit de la forme `forme`, `undefined` hors de sa table. ZI 13 l.442-467 */
export const formeDePreparation = (forme: PreparationId, cat: Catalogue): FormeDePreparation | undefined =>
  garanti(entreeDe('regles', 'preparation-alchimique', cat)?.preparations, 'preparation-alchimique', 'formes des préparations')[forme];

/** Les formes que déclare l'objet `t`, aux règles de chacune. ZI 13 l.442-467 */
const formesDeLObjet = (t: FormesDeLObjet, cat: Catalogue): FormeDePreparation[] =>
  [...(t.preparation ? [t.preparation] : []), ...(t.preparations ?? []).map((p) => p.id)].flatMap((id) => formeDePreparation(id, cat) ?? []);

/** Les Métiers qui font l'ouvrage `t` et le modificateur de leur Test : ceux de ses formes de préparation, sinon ceux de son
 *  Groupe ; `undefined` : tout Métier. LDB 23 l.76 ; ZI 13 l.446, l.456, l.467 */
export function metiersDeLOuvrage(t: FormesDeLObjet | undefined, cat: Catalogue): VoieDePreparation[] | undefined {
  if (!t) return undefined;
  const voies = formesDeLObjet(t, cat).flatMap((f) => f.voies ?? []).filter((v) => !v.subType || v.subType.id === t.subType?.id);
  return voies.length ? voies : entreeDe('weaponGroups', groupeDeLArme(t, cat), cat)?.metiers?.map((metier) => ({ metier }));
}

/** Le composant essentiel d'un ouvrage, en pièces de créature ou en exemplaires d'un objet (HEPG 09 l.186), aux seuls états `etats` quand il en exige. ZI 13 l.446-465, l.760 */
export type ComposantEssentiel = OrigineDeLaMatiere & { unites: number; etats?: readonly EtatDeRecolte[] };

/** Les composants que fournit qui commande l'ouvrage `t` ; une préparation s'achète toute faite. ZI 13 l.760 */
export const composantsACommander = (t: Pick<TrappingData, 'fabrication' | 'preparation'>): ComposantEssentiel[] =>
  (t.preparation || !t.fabrication?.composant ? [] : [{ ...t.fabrication.composant, etats: ETATS_UTILISABLES }]);
/** Les états d'une pièce qui sert encore à un ouvrage. ZI 13 l.387-397 */
const ETATS_UTILISABLES: readonly EtatDeRecolte[] = conservationSchema.options;

/** Les matières de l'ouvrage `t` parmi ses Qualités visées (`matieresEmployees`). ZI 13 l.762-772, l.807-817 */
function matieresDeLOuvrage(t: ObjetDOuvrage, visees: readonly string[], cat: Catalogue) {
  const retenues = new Set<string>(matieresDeLObjet(t, cat));
  const ajoutees = visees.filter((id) => retenues.has(id) || !entreeDe('qualities', id, cat)?.matiere).map((id) => ({ id }));
  return matieresEmployees({ trappingId: t.id, enc: typeof t.enc === 'number' ? t.enc : 0, qualities: [...t.qualities.map(qualityInstance), ...ajoutees] }, cat);
}
type ObjetDOuvrage = Pick<TrappingData, 'id' | 'categorie' | 'subType' | 'weaponGroup' | 'matiere' | 'enc' | 'qualities'>;

/** Les composants qu'exige l'ouvrage `t` aux Qualités `visees` : celui de sa fiche, puis ses matières. ZI 13 l.760-772, l.807-817 */
export function composantsDeLOuvrage(t: ObjetDOuvrage & FormesDeLObjet & Pick<TrappingData, 'fabrication'>, visees: readonly string[], cat: Catalogue): ComposantEssentiel[] {
  const formes = formesDeLObjet(t, cat);
  const etats = formes.length ? ETATS_UTILISABLES.filter((e) => e !== 'perdu' && formes.some((f) => f.jours[e] !== undefined)) : ETATS_UTILISABLES;
  return [
    ...(t.fabrication?.composant ? [{ ...t.fabrication.composant, etats }] : []),
    ...matieresDeLOuvrage(t, visees, cat).map(({ prix: _prix, ...matiere }) => ({ ...matiere, etats: ETATS_UTILISABLES })),
  ];
}

/** Les unités des pièces de `h` que consomment les `composants` d'un ouvrage, ou le premier dont il ne porte pas assez.
 *  SEULE lecture des composants dans un sac. ZI 13 l.760 */
export function prisesDesComposants(h: Pick<Combatant, 'id' | 'items'>, composants: readonly ComposantEssentiel[], cat: Catalogue): { prises: Record<string, number> } | { manque: ComposantEssentiel } {
  const prises: Record<string, number> = {};
  for (const composant of composants) {
    const restants = (h.items ?? []).map((i) => ({ ...i, qty: unitesDeLObjet(i) - (prises[i.uid] ?? 0) }));
    const lot = prisesDesObjets([{ id: h.id, items: restants }], (i) => i.qty !== 0 && !i.destroyed && (composant.objet ? i.trappingId === composant.objet.id : pieceDUneDesCreatures(i, composant.creatures, cat)) && (!i.recolte || !composant.etats || composant.etats.includes(i.recolte.etat)), composant.unites)[h.id] ?? {};
    if (Object.values(lot).reduce((n, m) => n + m, 0) < composant.unites) return { manque: composant };
    for (const [uid, m] of Object.entries(lot)) prises[uid] = (prises[uid] ?? 0) + m;
  }
  return { prises };
}

/** Les crans dont l'objet `it` allège le Savoir (Magie) d'une séance : ceux de sa fiche, ou ceux de la rareté de récolte
 *  d'une pièce de créature ; `undefined` : il n'y sert pas. ADE II 04 l.98 ; ZI 13 l.286 ; HEPG 45 l.169 */
export function cransDeLIngredient(it: ItemInstance, cat: Catalogue): number | undefined {
  const { crans, parSeance } = creationDArtefact(cat).ingredient;
  if (it.destroyed || unitesDeLObjet(it) < parSeance) return undefined;
  const rarete = rareteDeLaPiece(it, cat);
  const fiche: Pick<TrappingData, 'ingredientDArtefact'> | undefined = entreeDe('trappings', it.trappingId, cat);
  return fiche?.ingredientDArtefact ?? (rarete && crans[rarete]);
}

/** Prix listé en sous de cuivre (`priceToMoney` = SOURCE UNIQUE de la conversion, marques comprises). */
const listedBrass = (p: TrappingData['price']): number => toBrass(priceToMoney(p));

/** Ce que coûtent les matériaux d'un ouvrage au prix `brass`, en sous de cuivre. LDB 23 l.76 ; CRB 048 l.100 */
const partDuPrix = (brass: number, cat: Catalogue): number => Math.floor((brass * baremeDArtisanat(cat).partDuPrix) / 100);

/** Dérivation Artisanat d'un équipement : gamme de prix, Disponibilité jouable et matériaux
 *  (« un quart du prix de l'équipement », LDB 23 l.76), au prix de la version de Taille où il naît (facteur `facteurDePrix`,
 *  ADE II 02 l.748), et les Atouts de Fabrication que porte la fiche (`atouts`, LDB 23 l.95). `null` = objet NON FABRICABLE : sans
 *  Disponibilité, le barème (`baremeDArtisanat`) n'a pas de Difficulté à donner et le RAW ne fournit aucune classe de
 *  repli (LDB 59 l.15, `isTradable`) — l'appelant refuse en le disant, il ne devine pas. */
export function craftSpecOf(t: Pick<TrappingData, 'price' | 'availability'> & Partial<Pick<TrappingData, 'qualities'>>, facteurDePrix = 1, cat: Catalogue = catalogueDuProcessus()): {
  tier: StatusTier; avail: Availability; priceBrass: number; materialsBrass: number; atouts: number;
} | null {
  const avail = t.availability;
  if (!isTradable(avail)) return null;
  const price = prixDeLaFiche(t, 1, cat) ?? fromBrass(0);
  const priceBrass = toBrass(prixDeLaFiche(t, facteurDePrix, cat) ?? fromBrass(0));
  return {
    tier: price.gold > 0 ? 'or' : price.silver > 0 ? 'argent' : 'bronze',
    avail,
    priceBrass,
    materialsBrass: Math.max(1, partDuPrix(priceBrass, cat)),
    atouts: craftAtoutCount({ qualities: t.qualities ?? [] }, cat),
  };
}

/** Les valeurs de la création d'un artefact (fiche `creation-d-artefact`). ADE II 04 l.92-115 */
export const creationDArtefact = (cat: Catalogue = catalogueDuProcessus()) =>
  garanti(entreeDe('regles', 'creation-d-artefact', cat)?.creationDArtefact, 'creation-d-artefact', 'création d’un artefact');

/** Ce que désigne un ouvrage d'Artisanat : son objet, ses Atouts et Défauts, le Sort qu'il porte, et ses
 *  matériaux `offerts` ou non. LDB 23 l.76-95 ; ADE3 11 l.19 */
export interface OuvrageVise { atouts: readonly string[]; defauts: readonly string[]; sort?: string; offerts?: boolean }

/** Les Atouts `atouts` font-ils de l'ouvrage `t` un artefact : il en est un par sa fiche, ou par une capacité magique ?
 *  ADE II 04 l.25-36, l.92-94 */
export const estUnArtefact = (t: Pick<TrappingData, 'artefact'> | undefined, atouts: readonly string[], cat: Catalogue): boolean =>
  !!t?.artefact || capacitesMagiques(cat).some((q) => atouts.includes(q));

type OpDeLOuvrage = Extract<GameOp, { op: 'ouvrageEnCours' }>;
type CauseDuRefus = 'aucun' | 'dejaAmeliore' | 'horsDeSaCible';

/** Pourquoi l'op `o` ne change rien à l'objet `objet` d'un ouvrage ; `null` : elle joue. HEPG 45 l.87, l.99, l.123, l.195 */
function refusDeLObjet(objet: NonNullable<OuvrageEnCours['objet']>, o: OpDeLOuvrage, cat: Catalogue): CauseDuRefus | null {
  if (o.rouvre) return objet.sort === 'pris' ? null : 'horsDeSaCible';
  if (objet.sort === 'pris') return 'dejaAmeliore';
  const t = entreeDe('trappings', objet.id, cat);
  if (o.categories && !(t && o.categories.some((c) => c === t.categorie))) return 'horsDeSaCible';
  return objet.sort === 'rouvert' || estUnArtefact(t, objet.atouts, cat) === (o.sur === 'magique') ? null : 'horsDeSaCible';
}

/** Le premier engagé des ouvrages de `h` que change l'op `o`, ou la cause qu'elle n'en change aucun. PUR. HEPG 45 l.87-215 */
export function ouvrageAAmeliorer(h: Pick<Combatant, 'ouvrages'>, o: OpDeLOuvrage, cat: Catalogue): { uid: string } | { cause: CauseDuRefus } {
  const juges = (h.ouvrages ?? []).flatMap(({ uid, objet }) => (objet ? [{ uid, cause: refusDeLObjet(objet, o, cat) }] : []));
  const admis = juges.find((j) => !j.cause);
  return admis ? { uid: admis.uid } : { cause: juges[0]?.cause ?? 'aucun' };
}

/** L'ouvrage `ouvrage` sous l'op `o`, que `ouvrageAAmeliorer` a choisi. PUR. HEPG 45 l.87-215 */
export function ouvrageAmeliore(ouvrage: OuvrageEnCours, o: OpDeLOuvrage): OuvrageEnCours {
  const { objet } = ouvrage;
  if (!objet) return ouvrage;
  if (o.rouvre) return { ...ouvrage, objet: { ...objet, sort: 'rouvert' } };
  return {
    ...ouvrage, ...(o.drDivise ? { cible: Math.ceil(ouvrage.cible / o.drDivise) } : {}),
    objet: {
      ...objet, sort: 'pris',
      atouts: [...new Set([...objet.atouts, ...(o.qualities ?? [])])],
      ...(o.enc ? { enc: (objet.enc ?? 0) + o.enc } : {}),
      ...(o.sansAleas ? { sansAleas: true } : {}),
    },
  };
}

/** L'ouvrage `t` porte-t-il un Sort que choisit son créateur ? ADE II 04 l.400 */
export const porteUnSort = (t: Pick<TrappingData, 'specsSource'> | undefined): boolean => t?.specsSource === 'sorts';

/** L'artefact `t` vise-t-il un Groupe que choisit son créateur ? ADE II 04 l.468 */
export const viseUnGroupe = (t: Pick<TrappingData, 'specsSource' | 'artefact'> | undefined): boolean => !!t?.artefact && t.specsSource === 'creaturesVisees';

/** L'objet que rend la création de l'ouvrage `ref` par ou pour `h` : l'objet du catalogue, et d'un artefact les unités qu'elle
 *  produit, celles de sa fiche ou de son genre. ADE II 04 l.28, l.497 */
export function objetDeLOuvrage(ref: Extract<TrappingRef, { id: string; type?: never }>, h: Combatant, idNeuf: FabriqueDId, cat: Catalogue): ItemInstance | null {
  const objet = itemFromTrappingRef(ref, idNeuf, undefined, contexteDeNaissanceDObjet(h, cat), cat);
  const t = entreeDe('trappings', ref.id, cat);
  const unites = t && estUnArtefact(t, (ref.qualities ?? []).map((q) => q.id), cat) ? t.fabrication?.unites ?? genreDArtefactDe(t, cat)?.unites : undefined;
  return objet && unites !== undefined ? { ...objet, qty: unites } : objet;
}

/** L'ouvrage `t` à ce qu'il vise, coté pour l'artisan de Taille `artisan` (`craftSpecOf`, `coteDeLOuvrage`) ; `null` : non
 *  fabricable. D'un artefact (`estUnArtefact`), les DR sont ceux de la fiche, et le prix, celui de l'objet ou le NI du Sort
 *  en couronnes, est multiplié par le coût de son genre ; ses capacités magiques et ses matières ne comptent pas parmi les Atouts
 *  d'objet, et le prix d'une matière s'ajoute au sien.
 *  Un prix, une Disponibilité que sa fiche n'imprime pas sont ceux de son objet ordinaire (`fabrication.modele`) ; les DR d'un artefact, ceux de sa fiche d'abord.
 *  Le Sort est celui de sa fiche (`sortDeLaFiche`), ou celui que choisit son créateur (`porteUnSort`), sans lequel il n'a pas encore de prix (`null`).
 *  Des matériaux offerts (`offerts`) ne coûtent rien, sauf ceux d'un artefact. LDB 23 l.76-95 ; ADE II 04 l.25-36, l.94 ; ADE3 11 l.19 ; ZI 13 l.807-817, l.854, l.883 */
export function ouvrageDArtisanat(
  t: ObjetDOuvrage & Partial<Pick<TrappingData, 'qualities'>> & Pick<TrappingData, 'price' | 'availability' | 'shield' | 'sizeFor' | 'artefact' | 'specsSource' | 'lecture' | 'fabrication'>, { atouts, defauts, sort, offerts }: OuvrageVise,
  artisan?: SizeCategory, cat: Catalogue = catalogueDuProcessus(),
) {
  const genre = genreDArtefactDe(t, cat);
  const capacites = genre ? atouts.filter((id) => capacitesMagiques(cat, genre.id).some((x) => x === id)) : [];
  const artefact = !!t.artefact || capacites.length > 0;
  const cout = artefact ? genre?.cout : undefined;
  const parNI = cout?.base === 'ni';
  const porte = porteUnSort(t) ? sort : sortDeLaFiche(t);
  const niDuSort = entreeDe('spells', porte, cat)?.cn ?? null;
  const ni = porteUnSort(t) || porte ? niDuSort === null ? null : Math.max(niDuSort, cout?.niMin ?? 0) : cout?.ni ?? null;
  const modele = entreeDe('trappings', t.fabrication?.modele?.id, cat);
  const fiche = {
    price: parNI ? { gold: ni ?? 0, silver: 0, brass: 0 } : t.price ?? modele?.price ?? null,
    qualities: t.qualities,
    availability: t.availability ?? modele?.availability ?? (artefact ? genre?.availability : undefined) ?? null,
  };
  const facteur = (parNI ? 1 : facteurDePrixALaNaissance(t, artisan, cat)) * (cout ? cout.facteur * (cout.parCapacite ? Math.max(1, capacites.length) : 1) : 1);
  const cote = craftSpecOf(fiche, facteur, cat);
  const matieres = matieresDeLOuvrage(t, [...atouts, ...defauts], cat).reduce((n, m) => n + m.prix, 0);
  const spec = cote && { ...cote, priceBrass: cote.priceBrass + matieres, materialsBrass: cote.materialsBrass + partDuPrix(matieres, cat) };
  const bareme = baremeDArtisanat(cat);
  const horsDesDR = [...capacites, ...matieresDOuvrage(cat)];
  return spec && {
    ...spec,
    ...(parNI && ni === null ? { priceBrass: null, materialsBrass: null } : {}),
    ...(offerts && !artefact ? { materialsBrass: 0 } : {}),
    dr: coteDeLOuvrage(artefact ? t.fabrication?.dr ?? creationDArtefact(cat).dr : drDeLaGamme(spec.tier, cat), [
      ...defauts.map(() => ({ moitie: true as const })),
      ...Array.from({ length: spec.atouts + atouts.filter((id) => !horsDesDR.some((x) => x === id)).length }, () => ({ dr: bareme.drParAtout })),
    ]),
    difficulty: bareme.difficulties[spec.avail],
  };
}

export interface CraftOption {
  /** `id` du trapping (`TrappingData.id`) — réf passée à `engagerLOuvrage`/`orderItem`. */
  id: string;
  label: string;
  /** CATÉGORIE de catalogue (`TrappingData.categorie` : melee/ranged/armor/trapping…) — groupe le sélecteur. */
  categorie: string;
  tier: StatusTier;
  avail: Availability;
  /** `null` : le prix attend le Sort que portera l'ouvrage (`porteUnSort`). */
  priceBrass: number | null;
  materialsBrass: number | null;
  /** Cible du Test étendu aux Atouts et Défauts visés. */
  dr: number;
  difficulty: Difficulty;
}

/** Catalogue d'Artisanat : « créer de l'équipement du Chapitre 11 » (LDB 23 l.76) = tout
 *  équipement de la base à prix chiffré ET dans le commerce ordinaire (`craftSpecOf` → null sinon) ;
 *  les Métiers de chacun : `metiersDeLOuvrage`. Trié par famille puis prix croissant. Lit `trappingsEnVente`. Chaque ouvrage est coté à la
 *  version de Taille où il naît chez l'artisan de Taille `artisan`, aux Atouts et Défauts visés, ses matériaux `offerts`
 *  ou non (`ouvrageDArtisanat`). ADE II 02 l.748 ; ADE II 04 l.94 ; ADE3 11 l.19 */
export function craftCatalog(cat: Catalogue = catalogueDuProcessus(), artisan?: SizeCategory, vise: Omit<OuvrageVise, 'offerts'> = { atouts: [], defauts: [] }, offerts: (id: string) => boolean = () => false): CraftOption[] {
  return trappingsEnVente(cat)
    .filter((t) => t.artefact || listedBrass(t.price) > 0)
    .flatMap((t) => {
      const ouvrage = ouvrageDArtisanat(t, { ...vise, offerts: offerts(t.id) }, artisan, cat);
      return ouvrage ? [{ id: t.id, label: t.label, categorie: t.categorie, ...ouvrage }] : [];
    })
    .sort((a, b) => (a.categorie === b.categorie ? (a.priceBrass ?? 0) - (b.priceBrass ?? 0) : parLibelle(a.categorie, b.categorie)));
}

export interface LearnOption {
  /** `id` STABLE du Talent, et sa spécialisation, que porte `cleDuTalentAApprendre`. */
  id: string;
  spec?: string;
  label: string;
  /** Coût PX de la PROCHAINE acquisition (`coutDuTalent`). */
  xpCost: number;
  /** Le prix du tuteur (`prixDuTuteur`). */
  tuteur: Prix;
}

/** Talents apprenables par Apprentissage hors carrière : ni offerts par la Carrière jusqu'au Niveau atteint (eux
 *  s'achètent par l'Avancement), ni vendus par une liste (`talentsVendusParListe`), ni fermés au héros (`refusDeLaPrise`), ni d'un secret du métier (`secretFerme`), ni déjà pris quand le modèle n'enseigne que le premier
 *  niveau, ni source de magie à spécialisation (`combat.castingKind`) ; un Talent à spécialisation en compte une option par spécialisation du pool.
 *  LDB 23 l.68 ; CRB 048 l.224 */
export function learnableTalents(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): LearnOption[] {
  const apprendre = learnOptionWith(hero, cat);
  return collectionDuCatalogue('talents', cat).flatMap((t) => specsAApprendre(t, cat).flatMap((spec) => apprendre(t, spec) ?? [])).sort((a, b) => parLibelle(a.label, b.label));
}

/** La clé d'une option d'Apprentissage : la référence du Talent et de sa spécialisation (`refKey`), que lisent `echecsDApprentissage`
 *  et le choix `interlude.talent`. */
export const cleDuTalentAApprendre = (o: Pick<LearnOption, 'id' | 'spec'>): string => refKey(o.id, o.spec);

/** L'option de `learnableTalents` de clé `cle` (`cleDuTalentAApprendre`), ou `undefined` (Talent inconnu ou non apprenable). */
export function learnOptionOf(hero: Combatant, cle: string, cat: Catalogue = catalogueDuProcessus()): LearnOption | undefined {
  const { id, spec } = parseRefKey(cle);
  const t = entreeDe('talents', id, cat);
  return t && specsAApprendre(t, cat).includes(spec) ? learnOptionWith(hero, cat)(t, spec) : undefined;
}

/** Les spécialisations du Talent `t` que l'Apprentissage enseigne, `undefined` d'un Talent qui n'en a pas ; aucune d'une
 *  source de magie à spécialisation (`combat.castingKind`). LDB 23 l.68 ; LDB 46 l.177 */
export function specsAApprendre(t: EntreeDuDataset<'talents'>, cat: Catalogue): (string | undefined)[] {
  const specs = poolDeSpecs(t, cat);
  return !specs.length ? [undefined] : t.combat?.castingKind ? [] : specs;
}

/** Ce qu'un tuteur de la geôle enseigne : le Talent, ou la Compétence, que tient à l'un de ses niveaux une carrière qui s'y
 *  pratique (`enGeole`) ; jamais une Caractéristique. DSLF 094 l.9, l.11 */
export function enseignementDeLaGeole(cat: Catalogue = catalogueDuProcessus()): (cible: LearnOption | EntrainementOption) => boolean {
  const niveaux = collectionDuCatalogue('careers', cat).filter((c) => c.enGeole).map((c) => levelsForCareer(c.id, cat));
  const talents = niveaux.flatMap((l) => talentSlotsUpTo(l, Infinity, cat));
  const competences = niveaux.flatMap((l) => skillSlots(l, Infinity, cat));
  return (cible) => ('kind' in cible
    ? cible.kind === 'competence' && competences.some((slot) => slotCovers(slot, cible.id, cible.spec, cat))
    : talents.some((slot) => slotCovers(slot, cible.id, cible.spec, cat)));
}

function learnOptionWith(hero: Combatant, cat: Catalogue): (t: EntreeDuDataset<'talents'>, spec: string | undefined) => LearnOption | undefined {
  const slots = talentSlotsUpTo(ligneDuHeros(hero, hero.career ?? '', cat), hero.careerLevel ?? 1, cat);
  const desig = designationsFor(hero, hero.career ?? '', cat);
  const edition = cleDeProgression(hero);
  const vendus = talentsVendusParListe(cat);
  return (t, spec) => {
    if (vendus.has(t.id)) return undefined;
    if (!entreeDeLEdition(t, collectionDuCatalogue('talents', cat), edition, cat)) return undefined;
    if (talentEnCarriere(hero, slots, desig, t.id, spec, undefined, cat) != null) return undefined; // de carrière → Avancement
    if (refusDeLaPrise(hero, { id: t.id, spec }, cat) || secretFerme(hero, 'talent', t.id, cat)) return undefined;
    if (modeleDe(hero).apprentissage.premierNiveauSeul && hero.talents.some((x) => x.talentId === t.id)) return undefined;
    const xpCost = coutDuTalent(hero, t.id, spec, cat);
    return { id: t.id, ...(spec === undefined ? {} : { spec }), label: refLabel('talents', { id: t.id, spec }, undefined, cat), xpCost, tuteur: prixDuTuteur(hero, { talent: xpCost }) };
  };
}

/** Ce qui interdit « Passer commande » sur un équipement, ou `null` s'il est commandable. Porte
 *  d'entrée = la MARCHANDISE CHIFFRÉE que le commerce ordinaire ne tient pas : l'Activité sert à
 *  « acquérir des objets peu communs ou hautement spécialisés qui ne sont jamais simplement “en
 *  stock” dans les boutiques de l'Empire » (LDB 23 l.180).
 *  - `'hors-commerce'` : un objet qui ne se vend pas (`horsCommerce`, HEPG 09 l.17-21) ;
 *  - `'sans-prix'` : rien à payer à la commande, donc rien à commander (« Les licences de Guilde ne
 *    s'achètent pas », LDB 68 l.25), prix qui n'est qu'une revente (`valeurDeRevente`) compris ;
 *  - `'stock-ordinaire'` : Commune/Limitée/Rare — celles-là se tiennent en stock (LDB 59 l.17-19),
 *    elles passent par le marchand, sauf l'ouvrage dont qui commande fournit le composant (`composantsACommander`, ZI 13 l.760).
 *  Restent donc les Exotiques (« seulement disponibles si le MJ le dit, ou si vous passez commande »,
 *  LDB 59 l.21) ET les objets chiffrés hors des quatre classes, que `isTradable` exclut justement du
 *  stock ordinaire — cas imprimé : le bâton enchanté, qui « nécessite l'Activité Passer commande et
 *  coûte 15 CO » (VDM 12 l.42) sans porter de Disponibilité. */
export function orderBlockOf(t: Pick<TrappingData, 'price' | 'availability' | 'valeurDeRevente' | 'fabrication' | 'preparation' | 'horsCommerce'>): 'hors-commerce' | 'sans-prix' | 'stock-ordinaire' | null {
  if (t.horsCommerce) return 'hors-commerce';
  if (t.valeurDeRevente || listedBrass(t.price) <= 0) return 'sans-prix';
  if (isTradable(t.availability) && t.availability !== 'exotique' && !composantsACommander(t).length) return 'stock-ordinaire';
  return null;
}

/** L'article `cle` (`refKey`) que « Passer commande » juge : un objet en vente (`trappingsEnVente`), sous l'une de ses clés
 *  (`clesDeLObjet`), ou une unité vendue, bête, véhicule, navire ou engin de siège (`catalogEntryOf`) ; `undefined` hors du commerce.
 *  LDB 23 l.178-184 ; VDM 12 l.42 ; ADE3 69 l.13 */
export function articleACommander(cle: string, cat: Catalogue = catalogueDuProcessus()): Pick<TrappingData, 'label' | 'price' | 'availability' | 'fabrication' | 'preparation' | 'horsCommerce' | 'qualities'> | undefined {
  const objet = findTrappingEnVente(parseRefKey(cle).id, cat);
  const entree = catalogEntryOf(cle, cat);
  if (objet && entree) return clesDeLObjet(objet, cat).includes(cle) ? { ...objet, label: entree.label } : undefined;
  return entree?.unit && { label: entree.label, price: priceToMoney(entree.price), availability: entree.availability, qualities: [] };
}

/** Catalogue de « Passer commande » (LDB 23 l.178-184), payé à la commande — porte d'entrée `orderBlockOf` (partagée avec
 *  `orderItem`), sur les objets en vente et les unités vendues (`articleACommander`). */
export function orderCatalog(cat: Catalogue = catalogueDuProcessus()): { id: string; label: string; priceBrass: number }[] {
  return [...trappingsEnVente(cat).flatMap((t) => clesDeLObjet(t, cat)), ...uniteAchetableSchema.options.flatMap((kind) => unitIdsOfKind(kind, cat))]
    .flatMap((id) => {
      const a = articleACommander(id, cat);
      return a && orderBlockOf(a) === null ? [{ id, label: a.label, priceBrass: toBrass(prixDeLaFiche(a, 1, cat) ?? fromBrass(0)) }] : [];
    })
    .sort((a, b) => a.priceBrass - b.priceBrass);
}

/** Les objets en vente qu'aucun marchand ne tient en stock (`orderBlockOf`), à leur prix. DSLF 040 l.9-11 */
export const objetsIntrouvables = (cat: Catalogue): { id: string; label: string; priceBrass: number }[] =>
  trappingsEnVente(cat).flatMap((t) => (orderBlockOf(t) === null ? [{ id: t.id, label: t.label, priceBrass: listedBrass(t.price) }] : []));

/** La part `pct` pour cent de `de` pièces de `unite` que tire `lancer`, arrondie à l'inférieur ; un compte certain ne se tire
 *  pas. LDB 08 l.105-120 ; CRB 048 l.145-153 */
export const partDuGain = ({ de, unite }: ReturnType<typeof gainDeStatut>, lancer: LancerUnDe, pct = 100): Money =>
  fromBrass(Math.floor((toBrass(enPieces(unite, de.n ? lancer(de) : totalDuDe(de, 0))) * pct) / 100));

/** Revenus d'une semaine de travail par Statut, `pct` pour cent du tirage (`partDuGain`). LDB 08 l.105-120 ; CRB 048 l.145-153 */
export const statusIncome = (tier: StatusTier, standing: number, lancer: LancerUnDe, pct?: number): Money => partDuGain(gainDeStatut(tier, standing), lancer, pct);
