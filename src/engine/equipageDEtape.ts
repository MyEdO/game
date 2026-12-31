/** Les rôles d’une étape de voyage : qui les tient, et ce que donne l’ensemble. */
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { stacks } from './pionsDEtat';
import type { IssueDeTest } from './issueDeTest';
import type { Combatant, ContexteDeTest, Difficulty } from './types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { stageOutcomeSchema } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { refusDAcces } from './flowCore';
import { classesDeCarriere } from './groups';
import type { ModLine } from './combat';
import { cleDuTeste, peutTenter, refusNePeutTenter, testValue } from './skills';
import type { TestDesigne, VoieDuTest } from './skills';
import { maxBy } from './pick';
import type { RefusNonTentable } from './raisonsDuRefus';
import { dataLabel } from '../data/schemas/dataLabel';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { easeDifficulty, clampTarget, cibleDuTest, type CeQueTeste, type CibleMesuree } from './tests';
import { getTestPolicy } from './testPolicy';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { DIFFICULTE_PAR_DEFAUT } from './types';
import type { EntreeDe, EntreeVivante } from '../data/schemas/datasets';
import type * as activitiesDef from '../data/schemas/defs/regles/activities';
import type { TestDOption } from '../data/schemas/defs/regles/activities';

/** Issue de portée Étape d'une Activité de voyage, interprétée par la boucle de voyage :
 *  `suppressExposure` EDOC 053 l.15, `gatherInfo` l.27, `noSurprise` l.31, `mapMade` l.35,
 *  `reverseToken` EDOC 053 l.46, `countsAsRest` l.50, `campCare` l.54, `abri` Lustria 83 l.72, `rencontreInversee`
 *  Lustria 83 l.80, `routeTrouvee` DSLF 118 l.23, `pasDouble` DSLF 118 l.11,
 *  `campMonte`, `campReposant` DSLF 119 l.33, `repasCuit` DSLF 119 l.7-11, `reposAuCamp` DSLF 119 l.39. */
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
  // Voyage (EDOC 048-054) · Mer (MDG)
  | 'forage' | 'seaChart' | 'opportunityTrade' | 'crewTraining' | 'shipMaintenance';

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

/**
 * Définition d'une Activité (donnée éditable). Un Test au choix (`tests`, chacun avec sa Difficulté,
 * éventuellement ÉTENDU) dont l'issue s'exprime, par ordre de préférence, en vocabulaire EXISTANT :
 *  - `reussite: GameOp[]` pour tout effet mécanique sur les Personnages (heal/removeCondition/giveTrapping…) ;
 *  - `issues: OutcomeBand[]` pour les tables « DR → résultat » (bandes, Maladresse, verbatim) ;
 *  - `stageOutcome` pour les effets de portée Étape (voyage) que `GameOp` n'exprime pas ;
 *  - `resolver` (nom) pour réutiliser une logique existante (`'forage'`, `'masterWeapon'`, `'mecenat'`…).
 */
export type ActivityDef = EntreeVivante<EntreeDe<typeof activitiesDef>>;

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

/** Issue STRUCTURÉE d'une Activité de voyage tenue par l'acteur DÉSIGNÉ au poste (`applyTravelActivityResult`)
 *  — PURE : l'appelant applique `ops`/`stageOutcome`/`extenue` au state. EDOC 053 l.5. */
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
  /** L'issue du jet, telle que la lisent ses `consequences` jouées au bilan de l'Étape. */
  issue?: IssueDeTest;
  /** Les conséquences des bandes `issues` du jet, que l'appelant joue. DSLF 118 */
  consequences?: Flow[];
  /** Issue de portée Étape, interprétée par la boucle de voyage. */
  stageOutcome?: StageOutcome;
  /** Échec du Test d'Activité → État Exténué pour CET acteur (EDOC 053 l.7). */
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
 *  PROPRE (`tests[].difficulty`, AA 85 l.44-48), les modificateurs que son sujet seul reçoit (`surLaCible`), et sa valeur
 *  quand le Test la pose hors `testValue` (valeur de combat de l'arme visée, ACE 93 l.21 ; Focalisation,
 *  VDM 10 l.129) — même contrat que la `valeur` posée d'une ligne de jet (`rollLine`). */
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

/** Ce que l'appelant ajoute à la spec d'une Activité : le modificateur commun, les Étapes de son Test étendu, la compétence
 *  choisie, les voies au lieu de celles de la donnée, les modificateurs nommés, le contexte du Test. */
interface OptionsDActivite {
  skillMod?: number; stages?: number; freeSkill?: RefDesignee; voies?: readonly VoieDActivite[];
  mods?: readonly ModLine[] | ((test: TestDesigne) => readonly ModLine[]); contexte?: ContexteDeTest;
}

/** La spec de l'Activité `def` tenue par `actor` sur chacune des voies qu'il peut tenter, celle de la meilleure CIBLE d'abord
 *  (premier maximum), les autres dans l'ordre de la donnée ; la première voie et son refus nommé quand il n'en tente aucune
 *  (LDB 09 l.30 ; LDB 16 l.113). Vide : une Activité à compétence LIBRE sans
 *  compétence choisie n'est PAS TENUE, ni Test, ni issue, ni Exténué (EDOC 053 l.7). PUR. LDB 12 l.195 */
export function travelActivitySpecs(actor: Combatant, def: ActivityDef, opts: OptionsDActivite = {}, cat: Catalogue = catalogueDuProcessus()): TravelActivitySpec[] {
  const drTarget = def.extended && opts.stages != null ? (def.extended.parTrajet ? 1 : (def.extended.drPerStage ?? 1) * opts.stages) : undefined;
  if (!activiteTenue(def, opts.freeSkill)) return [];
  const skillMod = opts.skillMod ?? 0;
  const voies: readonly VoieDActivite[] = opts.voies
    ?? (def.freeSkill ? [{ test: { skill: opts.freeSkill! } }] : (def.tests ?? []).map((o: TestDOption) => ({ test: designeDe(o), difficulty: o.difficulty })));
  // Activité SANS Test (Récupérer) : pas d'étape-jet. DSLF 119 l.55
  if (!voies.length || (def.testSiEtat && !stacks(actor, def.testSiEtat.id))) return [{ activityId: def.id, actorId: actor.id, value: 0, target: null, skillMod, drTarget }];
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

/** Les voies du Test de l'Activité `def` pour des voyageurs sous une tente (`difficulteSousUneTente`) ; `undefined`, celles de la donnée. PUR. DSLF 111 l.33 */
export const voiesSousUneTente = ({ tests = [], difficulteSousUneTente: difficulty }: Pick<ActivityDef, 'tests' | 'difficulteSousUneTente'>, sousTente: boolean): VoieDActivite[] | undefined =>
  (difficulty && sousTente ? tests.map((o: TestDOption) => ({ test: designeDe(o), difficulty })) : undefined);

/** La Compétence `ref` est-elle offerte par la liste `freeSkill` de l'Activité (EDOC 053 l.46) ? PUR. */
function competenceOfferte(def: Pick<ActivityDef, 'freeSkill'>, ref: RefDesignee): boolean {
  return (def.freeSkill ?? []).some((r) => refCouvre(r, ref));
}

/** Une Activité est TENUE quand, à compétence LIBRE, la Compétence pratiquée est nommée et offerte par
 *  sa liste (`competenceOfferte`, EDOC 053 l.46) — sinon ni Test, ni issue. SOURCE UNIQUE du prédicat, lue
 *  par `travelActivitySpec` et `postingTenu`. PUR. */
export function activiteTenue(def: Pick<ActivityDef, 'freeSkill'>, freeSkill: RefDesignee | undefined): boolean {
  return !def.freeSkill || (!!freeSkill && competenceOfferte(def, freeSkill));
}

/** Compétences offertes au choix d'une Activité à compétence LIBRE (Pratiquer une Compétence,
 *  EDOC 053 l.46), dans sa liste `freeSkill` : celles de la fiche de l'acteur, puis les Compétences de BASE du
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
 *  remplit pas, lu sur lui et, à portée de compagnie, sur ses `compagnons`, lui compris, puis la meilleure compétence du poste qu'il ne peut pas tenter, ou — compétence LIBRE — aucune compétence à pratiquer qu'il puisse
 *  tenter (LDB 09 l.30 ; #2588). `undefined` = candidat ouvert. PUR. */
export function refusCandidatActivite(actor: Combatant, def: ActivityDef, cat: Catalogue = catalogueDuProcessus(), compagnons: readonly Combatant[] = [actor]): RefusNonTentable | NonNullable<ReturnType<typeof refusDAcces>> | undefined {
  const ferme = refusDAcces(def, { flags: {}, gameTime: 0, party: [actor], compagnie: { porteurs: compagnons, bourse: {}, lieuxDits: [] } }, cat);
  if (ferme) return ferme;
  if (!def.freeSkill) return travelActivitySpec(actor, def, {}, cat)?.refus;
  return competencesAPratiquer(actor, def, cat).some((c) => !c.refus) ? undefined : refusNePeutTenter(actor, { action: dataLabel(def.label) });
}
