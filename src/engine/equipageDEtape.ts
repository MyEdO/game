/** Les rôles d’une étape de voyage : qui les tient, et ce que donne l’ensemble. */
import { voiesDuTestAuChoix, voieLaPlusSure } from './voiesDuTest';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { stacks } from './pionsDEtat';
import type { IssueDeTest } from './issueDeTest';
import type { Combatant, ContexteDeTest, Difficulty } from './types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { testDeclare, testLibre, type StageOutcome } from './resolutionDActivite';
import { refusDAcces } from './flowCore';
import type { ModLine } from './combat';
import { cleDuTeste, peutTenter, refusNePeutTenter, testValue } from './skills';
import type { TestDesigne, VoieDuTest } from './skills';
import type { RefusNonTentable } from './raisonsDuRefus';
import { dataLabel } from '../data/schemas/dataLabel';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { clampTarget, cibleDuTest, type CeQueTeste, type CibleMesuree, cibleDe } from './tests';
import { getTestPolicy } from './testPolicy';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { DIFFICULTE_PAR_DEFAUT } from './types';
import type { EntreeDe, EntreeVivante } from '../data/schemas/datasets';
import type * as activitiesDef from '../data/schemas/defs/regles/activities';


/** Les voies que `def` déclare à son Test, dans l'ordre de la donnée ; aucune sans Test. PUR. */
export function voiesDeclarees(def: Pick<ActivityDef, 'resolution'>) {
  const test = testDeclare(def);
  return test ? voiesDuTestAuChoix(test) : [];
}

/** Difficulté que `def` déclare pour le Test `test` : celle de la voie qui le couvre (`refCouvre` — une
 *  voie sans Spécialisation couvre toutes les siennes), sinon celle de son Test à compétence libre. PUR. */
function difficulteDeclaree(def: Pick<ActivityDef, 'resolution'>, test: TestDesigne): Difficulty | undefined {
  return voiesDeclarees(def).find(({ test: v }) => (test.skill ? !!v.skill && refCouvre(v.skill, test.skill) : v.characteristic === test.characteristic))?.difficulty ?? testLibre(def)?.difficulty;
}

/** Les Tests au choix d'une Activité, désignés, dans l'ordre de la donnée. PUR. */
export function testsDeLActivite(def: Pick<ActivityDef, 'resolution'>): TestDesigne[] {
  return voiesDeclarees(def).map(({ test }) => test);
}

/** Définition d'une Activité (donnée éditable) : l'entrée d'offre se joue par son `flow`, celle d'une boucle (Étape, journée de mer ou de
 *  site, Round de bataille, séance d'ouvrage) par sa `resolution` (`resolutionDActivite.ts`). */
export type ActivityDef = EntreeVivante<EntreeDe<typeof activitiesDef>>;

/** Issue STRUCTURÉE d'une Activité de voyage tenue par l'acteur DÉSIGNÉ au poste (`applyTravelActivityResult`)
 *  — PURE : l'appelant applique `ops`/`stageOutcome` au state. EDOC 053 l.5. */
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
  /** Les ops que l'issue vaut à l'acteur, et celles qu'elle vaut au bateau de sa compagnie. */
  ops: GameOp[];
  auNavire: GameOp[];
  /** L'issue du jet, telle que la lisent ses `consequences` jouées au bilan de l'Étape. */
  issue?: IssueDeTest;
  /** Ce que l'issue fait jouer à la compagnie, que l'appelant joue. DSLF 118 */
  consequences?: Flow[];
  /** Issue de portée Étape, interprétée par la boucle de voyage. */
  stageOutcome?: StageOutcome;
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
 *  PROPRE (`voiesDeclarees`, AA 85 l.44-48), les modificateurs que son sujet seul reçoit (`surLaCible`), et sa valeur
 *  quand le Test la pose hors `testValue` (valeur de combat de l'arme visée, ACE 93 l.21 ; Focalisation,
 *  VDM 10 l.129) — même contrat que la `valeur` posée d'une ligne de jet (`rollLine`). */
export interface VoieDActivite extends Pick<VoieDuTest, 'valeur' | 'surLaCible'> { test: TestDesigne; difficulty?: Difficulty }

/** SPEC influençable d'une Activité tenue par un acteur sur une voie, SANS lancer le dé — PRÉ-JET UNIQUE des
 *  contextes (voyage, mer, site, interlude) : la voie (`travelActivitySpecs`), sa valeur, sa Difficulté, les modificateurs nommés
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
    /** Difficulté de la voie. */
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

/** La spec de l'Activité `def` tenue par `actor` sur chacune des voies qu'il peut tenter, la plus sûre d'abord
 *  (`voieLaPlusSure`), les autres dans l'ordre de la donnée ; la première voie et son refus nommé quand il n'en tente aucune
 *  (LDB 09 l.30 ; LDB 16 l.113). Vide : une Activité à compétence LIBRE sans
 *  compétence choisie n'est PAS TENUE, ni Test, ni issue, ni Exténué (EDOC 053 l.7). PUR. LDB 12 l.195 */
export function travelActivitySpecs(actor: Combatant, def: ActivityDef, opts: OptionsDActivite = {}, cat: Catalogue = catalogueDuProcessus()): TravelActivitySpec[] {
  const drTarget = def.extended && opts.stages != null ? (def.extended.parTrajet ? 1 : (def.extended.drPerStage ?? 1) * opts.stages) : undefined;
  if (!activiteTenue(def, opts.freeSkill)) return [];
  const skillMod = opts.skillMod ?? 0;
  const voies: readonly VoieDActivite[] = opts.voies
    ?? (testLibre(def) ? [{ test: { skill: opts.freeSkill! } }] : voiesDeclarees(def));
  // Activité SANS Test (Récupérer) : pas d'étape-jet. DSLF 119 l.55
  if (!voies.length || (def.testSiEtat && !stacks(actor, def.testSiEtat.id, cat))) return [{ activityId: def.id, actorId: actor.id, value: 0, target: null, skillMod, drTarget }];
  const policy = getTestPolicy(cat);
  const lire = (voie: VoieDActivite, refus?: RefusNonTentable) => {
    const { test } = voie;
    const value = voie.valeur ?? testValue(actor, test, undefined, cat);
    const difficulty = voie.difficulty ?? difficulteDeclaree(def, test) ?? DIFFICULTE_PAR_DEFAUT;
    const mods = [...(typeof opts.mods === 'function' ? opts.mods(test) : opts.mods ?? []), ...(voie.surLaCible ?? [])];
    const brute = cibleDuTest(value, difficulty, skillMod + mods.reduce((s, m) => s + m.value, 0), policy);
    return { chance: brute.valeur, spec: {
      activityId: def.id, actorId: actor.id, test, value, ...(voie.valeur === undefined ? {} : { valeurPosee: true as const }), difficulty, mods,
      ...clampTarget(brute, policy, cat), skillMod, drTarget, ...(refus ? { refus } : {}),
    } };
  };
  const lues = voies.filter(({ test }) => peutTenter(actor, { ...test, contexte: opts.contexte }, cat)).map((voie) => lire(voie));
  const meilleure = voieLaPlusSure(lues, ({ chance, spec }) => ({ acteur: actor, chance, cible: cibleDe(spec), jet: { teste: spec.test, contexte: opts.contexte } }), cat);
  if (!meilleure) return [lire(voies[0], refusNePeutTenter(actor, voies[0].test, cat)).spec];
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
export const voiesSousUneTente = (def: Pick<ActivityDef, 'resolution' | 'difficulteSousUneTente'>, sousTente: boolean): VoieDActivite[] | undefined =>
  (def.difficulteSousUneTente && sousTente ? testsDeLActivite(def).map((test) => ({ test, difficulty: def.difficulteSousUneTente })) : undefined);

/** La Compétence `ref` est-elle offerte par le Test à compétence libre de l'Activité (EDOC 053 l.46) ? PUR. */
function competenceOfferte(def: Pick<ActivityDef, 'resolution'>, ref: RefDesignee): boolean {
  return (testLibre(def)?.libre ?? []).some((r) => refCouvre(r, ref));
}

/** Une Activité est TENUE quand, à compétence LIBRE, la Compétence pratiquée est nommée et offerte par
 *  sa liste (`competenceOfferte`, EDOC 053 l.46) — sinon ni Test, ni issue. SOURCE UNIQUE du prédicat, lue
 *  par `travelActivitySpec` et `postingTenu`. PUR. */
export function activiteTenue(def: Pick<ActivityDef, 'resolution'>, freeSkill: RefDesignee | undefined): boolean {
  return !testLibre(def) || (!!freeSkill && competenceOfferte(def, freeSkill));
}

/** Compétences offertes au choix d'une Activité à compétence LIBRE (Pratiquer une Compétence,
 *  EDOC 053 l.46), dans sa liste `libre` : celles de la fiche de l'acteur, puis les Compétences de BASE du
 *  catalogue absentes de sa fiche — une Compétence GROUPÉE par chacune de ses Spécialisations
 *  (`specPoolOf`), jamais nue (LDB 09 l.25, l.30, l.36, l.44, l.46) —, chacune FERMÉE avec son refus
 *  nommé s'il ne peut pas la tenter (`peutTenter` ; #2588). PUR. */
export function competencesAPratiquer(actor: Combatant, def: Pick<ActivityDef, 'resolution'>, cat: Catalogue = catalogueDuProcessus()): { ref: RefDesignee; refus?: RefusNonTentable }[] {
  const surFiche = (id: string, spec?: string): boolean => actor.skills.some((s) => refCouvre({ id, spec }, s));
  const refs: RefDesignee[] = [
    ...actor.skills.map((s) => ({ id: s.id, ...(s.spec ? { spec: s.spec } : {}) })),
    ...collectionDuCatalogue('skills', cat).filter((sd) => sd.acces === 'base').flatMap((sd): RefDesignee[] => {
      const specs = poolDeSpecs(sd, cat);
      if (!specs.length) return surFiche(sd.id) ? [] : [{ id: sd.id }];
      return specs.filter((spec) => !surFiche(sd.id, spec)).map((spec) => ({ id: sd.id, spec }));
    }),
  ];
  return refs.filter((ref) => competenceOfferte(def, ref)).map((ref) => (peutTenter(actor, { skill: ref }, cat) ? { ref } : { ref, refus: refusNePeutTenter(actor, { skill: ref }, cat) }));
}

/** Refus d'un candidat à une Activité de voyage, au PREMIER niveau du choix : l'accès réservé (`when`) que le héros ne
 *  remplit pas, lu sur lui et, à portée de compagnie, sur ses `compagnons`, lui compris, puis la meilleure compétence du poste qu'il ne peut pas tenter, ou — compétence LIBRE — aucune compétence à pratiquer qu'il puisse
 *  tenter (LDB 09 l.30 ; #2588). `undefined` = candidat ouvert. PUR. */
export function refusCandidatActivite(actor: Combatant, def: ActivityDef, cat: Catalogue = catalogueDuProcessus(), compagnons: readonly Combatant[] = [actor]): RefusNonTentable | NonNullable<ReturnType<typeof refusDAcces>> | undefined {
  const ferme = refusDAcces(def, { flags: {}, gameTime: 0, party: [actor], compagnie: { porteurs: compagnons, bourse: {}, lieuxDits: [] } }, cat);
  if (ferme) return ferme;
  if (!testLibre(def)) return travelActivitySpec(actor, def, {}, cat)?.refus;
  return competencesAPratiquer(actor, def, cat).some((c) => !c.refus) ? undefined : refusNePeutTenter(actor, { action: dataLabel(def.label) }, cat);
}
