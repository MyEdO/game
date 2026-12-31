import { activityResolverSchema, epreuveSousLEtatSchema, outcomeBandSchema } from '../../grammaire/issuesDActivite';
import { partDuConvoiSchema } from '../../grammaire/convoi';
import { natureDeCibleSchema, porteUneCibleADesigner } from '../../grammaire/cibleDesignee';
import { nommerChamps, nommerNoeud } from '../../grammaire/meta';
/**
 * Schéma de `activities.json` — catalogue UNIQUE des Activités (LDB 23, EDOC 053, MDG 15,
 * ADE II 28 Bataille de masse), miroir strict de `ActivityDef` (`src/engine/activities.ts`)
 * + `OutcomeBand`/`BattleOutcome`/`BattleCond`
 * (`.../activities.ts`) : aucun champ de l'interface n'est ABSENT du JSON.
 *
 * Une entrée est l'UNION d'une entrée À RÉSOLVEUR (Tests, bandes d'issues, résolveur) et d'une entrée D'OFFRE (`flow`,
 * `temps.activites`, `price` : la forme de l'offre, `grammaire/offre.ts`), qui ne partagent que l'identité,
 * l'affichage, `contexts`, `service`, `blocked`, `consultationLibre`, l'enjeu et sa règle, et l'accès (`when`/`refus`). `docs/plans/2026-12-01-lieu-unique.md`
 * § 7.4-7.5
 */
import { z } from 'zod';
import { adversairesDuSiteSchema, poursuiteDuPillageSchema } from '../../grammaire/sites';
import { CLES_ENVELOPPE, document } from '../../grammaire/document';
import { blocageDeLivraison, coeurSchema, enumNomme, jumelageSchema, methodeDeFourrageSchema } from '../../grammaire/valeurs/enums';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { foyerDeRegleSchema, enjeuParIssueSchema, stakeFormSchema } from '../../grammaire/valeurs/enjeu';
import { moneyPartialSchema } from '../../grammaire/valeurs/monnaie';
import { statutDesGainsSchema } from '../../grammaire/valeurs/recolte';
import { executeesDe } from '../../grammaire/mecanique/opsRecursives';
import { prixDActiviteSchema, quantiteDuTestSchema, stageOutcomeSchema } from '../../grammaire/mecanique/valeursDOp';
import { testFixeSchema } from '../../grammaire/mecanique/tests';
import { abimeDuBateauSchema, conditionAuxKinds } from '../../grammaire/mecanique/conditions';
import { activiteEnGeoleSchema, evasionSchema } from '../../grammaire/geole';
import { refuserLAccesMuet } from '../../grammaire/acces';
import { champsDuPrixEtDeLAcces, tempsDActiviteSchema } from '../../grammaire/offre';
import { sceneFlowSchema } from '../../defs-scenes/effets';
import { estOpDuMonde } from '../../../../engine/famillesDOps';
import { walkConditionLeaves } from '../../../../engine/flowCore';
import type { GameOp } from '../../grammaire/mecanique/typesDesOps';
import { recordDIds, ref, refOuSpec, refs } from '../../grammaire/ref';
import { voieDeGroupeSchema } from '../../grammaire/dressage';
import { campDEtapeSchema } from '../../grammaire/campDEtape';
import { ouvrageDActiviteSchema, soinDeLAchevementSchema } from '../../grammaire/ouvrage';
import { listeCle } from '../../grammaire/collection-cle';
import { siteDActiviteSchema } from '../../grammaire/etatMagique';
import { CONDITION_KINDS_CARTE, type ConditionCondCtx } from '../../grammaire/campagne';

type TestFixe = z.output<typeof testFixeSchema>;
/** Un Test au choix d'une Activité, FIXE : sa Compétence OU sa Caractéristique (#1657 B3-3). */
export type TestDOption = TestFixe & (
  | { skill: NonNullable<TestFixe['skill']>; characteristic?: undefined }
  | { skill?: undefined; characteristic: NonNullable<TestFixe['characteristic']> }
);
const designeSaVoie = (t: TestFixe): t is TestDOption => (t.skill === undefined) !== (t.characteristic === undefined);

/** Les champs propres à l'entrée d'offre. */
const CHAMPS_D_OFFRE = ['flow', 'temps', 'price', 'armeAuChoix', 'enCommun'] as const;
/** Les champs que l'entrée d'offre partage avec l'entrée à résolveur, hors enveloppe. */
const CHAMPS_PARTAGES = ['contexts', 'gatedByRule', 'service', 'blocked', 'consultationLibre', 'expert', 'rule', 'stake', 'stakeForm', 'when', 'refus', 'enGeole', 'pasApresLaBanque', 'where', 'designe'] as const;
const ADMIS_A_L_OFFRE: ReadonlySet<string> = new Set([...CLES_ENVELOPPE, 'variants', ...CHAMPS_PARTAGES, ...CHAMPS_D_OFFRE]);

/** L'entrée à résolveur : ni Flow ni temps d'offre ; le refine refuse ses autres champs d'offre. */
type EntreeAResolveur = { flow?: undefined; temps?: undefined };
/** L'entrée d'offre : son Flow et son temps ; le refine refuse ses champs d'entrée à résolveur. */
type EntreeDOffre = { flow: z.output<typeof sceneFlowSchema>; temps: z.output<typeof tempsDActiviteSchema> };

export const file = 'activities.json';
export const famille = 'entite';



const activityContextSchema = enumNomme({
  interlude: 'Entre deux aventures',
  voyage: 'Voyage (terre)',
  depart: 'Avant le départ (terre)',
  mer: 'Mer',
  bataille: 'Bataille — préparation',
  'bataille-round': 'Bataille — Scène de Round',
  auberge: 'Auberge (hub de ville)',
  convoi: 'Convoi',
});

const preparationDeBatailleSchema = enumNomme({ planned: 'Planification réussie', scouted: 'Repérage réussi' });
/** Nature d'une Scène de Round de Bataille de masse (ADE II 29). */
export const sceneKindSchema = enumNomme({
  test: 'Test',
  combat: 'Combat',
  threat: 'Menace',
  hold: 'Tenue',
  rally: 'Rassemblement',
});

const doc = document(
  'activities',
  famille,
  {
    contexts: z.array(activityContextSchema),
    /** HEPG 16 l.21 */
    gatedByRule: ref('regleOptionnelle').optional(),
    /** Le service de la ville où l'interlude la mène ; absent : aucun en particulier. */
    service: ref('serviceDeLieu').optional(),
    /** LDB 23 l.213, l.238 ; CRB 048 l.129, l.210 */
    designe: z.array(natureDeCibleSchema).min(1).optional(),
    /** Tests AU CHOIX (LDB 23 l.207 ; AA 85 l.48), chacun avec sa Difficulté. */
    tests: z.array(testFixeSchema).min(1).optional(),
    /** Difficulté du Test dont la donnée ne nomme pas le sujet (`freeSkill`, résolveur qui le dérive
     *  du héros) ; une option porte la sienne dans son `test`. */
    difficulty: difficultySchema.optional(),
    combined: z.boolean().optional(),
    // ── ActivityDef propre ──
    freeSkill: z.array(refOuSpec('skill')).min(1).optional(),
    /** LDB 12 l.170-185 */
    extended: nommerChamps(z.strictObject({ drPerStage: z.number().optional(), reussiteParEtape: z.literal(true).optional(),
      /** Un seul Test par trajet, réussi ou non, dont l'ouvrage s'achève à la dernière Étape. DSLF 119 l.25-27 */
      parTrajet: z.literal(true).optional(), acheve: executeesDe().optional(),
      /** Ce que vaut l'objet de l'achèvement, par Étape couverte, et son soin. DSLF 118 l.57 */
      valeurParEtape: moneyPartialSchema.optional(),
      soin: soinDeLAchevementSchema.optional(),
      /** Les Défauts de l'ouvrage au Test manqué. DSLF 119 l.27 */
      defauts: refs('quality', { min: 1 }).optional() })
      .refine((e) => [e.drPerStage, e.reussiteParEtape, e.parTrajet].filter((v) => v !== undefined).length === 1, { error: 'Un Test étendu d’Étape compte ses DR, une réussite par Étape, ou un seul Test par trajet.' })
      .refine((e) => e.defauts === undefined || (!!e.parTrajet && !!e.acheve), { error: 'Les Défauts sont ceux de l’ouvrage d’un seul Test par trajet.' })
      .refine((e) => (e.valeurParEtape === undefined && e.soin === undefined) || ((!!e.reussiteParEtape || !!e.parTrajet) && !!e.acheve && e.valeurParEtape !== undefined), { error: 'La valeur par Étape est celle de l’objet que donne une réussite à chaque Étape.' }),
    { drPerStage: { label: "DR par étape" }, reussiteParEtape: { label: 'une réussite à chaque Étape' }, parTrajet: { label: 'un seul Test par trajet' }, acheve: { label: "à l’achèvement" }, valeurParEtape: { label: 'valeur par Étape couverte' }, soin: { label: 'ouvrage soigné' }, defauts: { label: 'Défauts d’un ouvrage manqué' } }).optional(),
    ouvrage: ouvrageDActiviteSchema.optional(),
    /** MDG 80 l.33 */
    prixParMarin: moneyPartialSchema.optional(),
    camp: campDEtapeSchema.optional(),
    failExtenue: z.boolean().optional(),
    /** L'Activité ne se teste que sous cet État ; sans lui, elle réussit. DSLF 119 l.55 */
    testSiEtat: ref('etat').optional(),
    /** La Difficulté du Test de récupération de qui dort dehors, hors d'un camp reposant. DSLF 119 l.33 */
    recuperationAuCamp: difficultySchema.optional(),
    weatherMod: recordDIds('weatherCondition', z.number()).optional(),
    resolver: activityResolverSchema.optional(),
    /** LDB 09 l.560-562 */
    fourrage: methodeDeFourrageSchema.optional(),
    /** Ce que ses effets réparent, joués sur le bateau de la compagnie. Lustria 83 l.96 */
    repare: abimeDuBateauSchema.optional(),
    /** Les personnes que nourrit l'Activité, à la place de sa méthode à la règle (`rendementDuFourrage`). DSLF 118 l.7, l.15 */
    rendement: quantiteDuTestSchema.optional(),
    /** L'Activité à la place de laquelle elle se joue : ce qui vise l'une, une Condition, vaut pour elle (`evalCondition`). DSLF 116 l.5 */
    tientLieuDe: ref('activity').optional(),
    /** Ce qui multiplie le rendement à la réussite critique. DSLF 119 l.47 */
    facteurAuCritique: z.number().int().min(2).optional(),
    /** DSLF 116 l.13 */
    jumelage: jumelageSchema.optional(),
    /** Les voies de plus du Dressage, par Groupe de bêtes. ADE3 70 l.5 */
    voiesParGroupe: z.array(voieDeGroupeSchema).min(1).optional(),
    reussite: executeesDe().optional(),
    issues: z.array(outcomeBandSchema).optional(),
    where: z.array(z.string()).optional(),
    minInvest: moneyPartialSchema.optional(),
    /** Activités que coûte cette Activité d'interlude ; absent : une. CRB 048 l.131 */
    endeavours: z.number().int().min(0).optional(),
    /** Carrières pour qui cette Activité compte comme les Revenus (gain et devoirs du rang), ou toutes. CRB 048 l.131 ;
     *  LSS 41 l.9, l.53 */
    compteCommeRevenus: z.union([nommerNoeud(z.literal('toutes'), { label: 'Toutes les carrières' }), nommerNoeud(refs('career', { min: 1 }), { label: 'Carrières nommées' })]).optional(),
    /** Le Statut que le héros compte pour cette Activité à `income`, quand il passe le sien, ou toujours s'il s'impose
     *  (`impose`). Lustria 88 l.52 ; LSS 41 l.9 */
    statut: statutDesGainsSchema.optional(),
    /** L'expert que l'Activité d'interlude exige de connaître (`Combatant.expertConnu`) : `requis`, toujours ;
     *  `pourAvancee`, pour une Compétence avancée. CRB 048 l.80, l.216 ; CRB 046 l.21 */
    expert: enumNomme({ requis: 'l’exige', pourAvancee: 'l’exige pour une Compétence avancée' }).optional(),
    /** L'expert connu (`Combatant.expertConnu`) se consulte sans dépenser d'Activité. LDB 23 l.124 */
    consultationLibre: z.literal(true).optional(),
    /** L'Activité à `flow` ne le joue qu'avec le dernier des héros du groupe à qui elle est ouverte à la prendre cet interlude.
     *  LSS 42 l.116 */
    enCommun: z.literal(true).optional(),
    /** Les inventions que l'Activité planifie, par Trapping produite : ses composants. CRB 048 l.161-165 */
    recettes: recordDIds('trapping', refs('trapping', { min: 2 })).optional(),
    /** Difficulté imposée de l'Artisanat qui construit une invention planifiée. CRB 048 l.169 */
    difficulteDeConstruction: difficultySchema.optional(),
    /** Matériaux de la Construction par l'Artisanat, en multiple du prix cumulé des composants. CRB 048 l.169 */
    materiauxDeConstruction: z.number().int().min(1).optional(),
    /** Prix de la Construction par la Commission, en multiple du prix cumulé des composants. CRB 048 l.170 */
    commandeDeConstruction: z.number().int().min(1).optional(),
    stageOutcome: stageOutcomeSchema.optional(),
    fermeeParLEtat: ref('etat').optional(),
    /** Le Test que passe d'abord qui souffre de l'État `etat`, dont l'échec est celui de l'Activité. DSLF 119 l.55 */
    epreuveSousLEtat: epreuveSousLEtatSchema.optional(),
    /** La Difficulté de ses Tests pour des voyageurs sous une tente (`partyHasTent`). DSLF 111 l.33 */
    difficulteSousUneTente: difficultySchema.optional(),
    /** Ce qu'une personne de ce poste couvre d'une cargaison (`besoinsDeLaCargaison`, `noyau/convoi.ts`). LDB 75 l.17-23 */
    convoi: partDuConvoiSchema.optional(),
    // ── Bataille de masse (ADE II 26-29) ──
    assisted: z.boolean().optional(),
    requires: z.array(preparationDeBatailleSchema).optional(),
    /** Seul qui porte une arme à lame (`bladed`) peut la tenter. ADE II 29 l.209 */
    lame: z.literal(true).optional(),
    grantsFlag: z.string().optional(),
    /** Réservoir de modificateur d'armée CONSOMMÉ par le Test de cette Activité (miroir de
     *  `ActivityDef.testModFrom`) — Planification dépense `planningBonus` (ADE II 28 l.19/44). */
    testModFrom: z.enum(['allyTestMod', 'firstRoundBonus', 'planningBonus']).optional(),
    /** Difficulté DÉRIVÉE d'un écart de mesure d'armée (miroir de `ActivityDef.difficultyFrom`) —
     *  Discours inspirant : écart de Puissance arrondi à la dizaine (ADE II 28 l.15). */
    difficultyFrom: nommerChamps(z.strictObject({
      gap: z.enum(['armyMight']),
      roundTo: z.number().optional(),
    }), { gap: { label: "écart" }, roundTo: { label: "arrondi" } }).optional(),
    sceneKind: sceneKindSchema.optional(),
    rounds: z.number().optional(),
    contre: enumNomme({ troupe: 'La troupe', chef: 'Le chef' }).optional(),
    /** ADE3 24 l.26-30 */
    coeur: coeurSchema.optional(),
    /** Lustria 84 l.44 */
    defense: z.number().int().positive().optional(),
    poursuite: poursuiteDuPillageSchema.optional(),
    adversaires: adversairesDuSiteSchema.optional(),
    jours: z.number().int().min(1).optional(),
    hold: nommerChamps(z.strictObject({
      breakpoint: z.number(),
      maxRounds: z.number(),
      enemyBonusPerHold: z.number(),
    }), { breakpoint: { label: "seuil de rupture" }, maxRounds: { label: "Rounds maximum" }, enemyBonusPerHold: { label: "bonus ennemi par tenue" } }).optional(),
    threat: nommerChamps(z.strictObject({ penalty: z.number() }), { penalty: { label: "pénalité" } }).optional(),
    generalDownOn: z.enum(['success', 'stupefying']).optional(),
    classGate: nommerChamps(z.strictObject({
      classes: refs('classe'),
      outsidePenalty: z.number(),
      scope: z.enum(['current', 'ever']).optional(),
    }), { classes: { label: "classes" }, outsidePenalty: { label: "pénalité hors classe" }, scope: { label: "portée" } }).optional(),
    // `blocked` = dette bloquante d'une Activité curée dont l'issue n'a aucun support moteur
    // (`ActivityDef.blocked`) : retirée des catalogues jouables par `activitiesFor`.
    blocked: blocageDeLivraison.optional(),
    // ── ENJEU du jet (#1117 L3) — `activities` est le 5ᵉ dataset d'enjeux, porté par l'ENTITÉ
    //    elle-même (pas de fichier tiers) : une Activité qui LANCE dit ce que son jet met en jeu.
    /** Les effets annoncés par issue, ou le texte intégral des anciens catalogues et des citations. */
    stake: enjeuParIssueSchema.optional(),
    /** FORME DÉCLARÉE du `stake` (même contrat que `stakes.objet`). */
    stakeForm: stakeFormSchema.optional(),
    /** FOYER de la règle derrière le jet — l'entité qui la PORTE. Absent : le foyer est
     *  l'Activité elle-même (sa `desc` verbatim, catégorie Codex `activities`). */
    rule: foyerDeRegleSchema.optional(),
    enGeole: activiteEnGeoleSchema.optional(),
    /** Refusée à qui a fait une Opération bancaire pendant l'interlude. DSLF 040 l.17 */
    pasApresLaBanque: z.literal(true).optional(),
    /** Où le lanceur accomplit son Rituel. VDM 13 l.11 */
    sites: listeCle(siteDActiviteSchema, 'id').optional(),
    evasion: evasionSchema.optional(),
    /** Le héros choisit une arme de son sac, l'objet en jeu du Flow de l'entrée d'offre (`OpsCtx.objet`). ADE II 21 l.289 */
    armeAuChoix: z.literal(true).optional(),
    // ── OFFRE (`grammaire/offre.ts`) — l'entrée d'offre est jouée par son Flow, porté par le héros qui la prend.
    flow: sceneFlowSchema.optional(),
    temps: tempsDActiviteSchema.optional(),
    ...champsDuPrixEtDeLAcces,
    /** Jugée sur le héros qui prend l'Activité (`ccDuHeros`) : ce qu'il a (`has`) s'y lit aussi. HEPG 17 l.48 */
    when: conditionAuxKinds(new Set([...CONDITION_KINDS_CARTE, 'has']), (hors) => `Condition : « ${hors.join(' », « ')} » n’est pas évaluable sur le héros qui prend l’Activité : elle serait FAUSSE en silence.`).optional(),
    price: prixDActiviteSchema.optional(),
  },
  {
    gatedByRule: { label: 'Règle optionnelle requise', hint: 'Présente : l’Activité n’est proposée que si cette règle optionnelle est active' },
    contexts: {
      label: 'Contextes d’offre',
      hint: 'Situations (interlude, voyage, mer, bataille…) où l’Activité est proposée',
    },
    service: { label: 'Service où elle se mène', hint: 'Lieu de la ville où l’interlude montre l’Activité ; absent = aucun en particulier' },
    designe: { label: 'Cible à désigner', hint: 'Les natures de cible parmi lesquelles le héros désigne celle de l’Activité ; ses effets « à désigner » la reçoivent' },
    tests: { label: 'Tests au choix', hint: 'Le Test que tente l’acteur, au choix parmi ceux-ci, chacun avec sa Difficulté' },
    difficulty: { label: 'Difficulté', hint: 'Difficulté du Test dont la Compétence est libre ou dérivée du héros' },
    combined: {
      label: 'Test combiné',
      hint: 'UN jet confronté aux deux premiers Tests listés ; réussi seulement si les deux cibles sont atteintes',
    },
    freeSkill: {
      label: 'Compétence libre',
      hint: 'Compétences parmi lesquelles le joueur choisit celle pratiquée ; une Compétence sans Spécialisation les couvre toutes',
    },
    extended: { label: 'Test étendu', hint: 'DR requis = un montant par Étape, ou une réussite à chaque Étape' },
    prixParMarin: { label: 'Prix par marin formé' },
    ouvrage: { label: 'Ouvrage', hint: 'Son Test étendu se poursuit d’un interlude à l’autre' },
    camp: { label: 'Camp', hint: 'Les DR que le camp réussi offre en plus des siens, et la Compétence dont le succès soigne ; absent, chaque DR retire un Exténué ou soigne' },
    failExtenue: { label: 'Échec inflige Exténué' },
    testSiEtat: { label: 'Testée sous cet État', hint: 'Sans cet État, l’Activité réussit sans Test' },
    recuperationAuCamp: { label: 'Récupération au camp', hint: 'Difficulté du Test de récupération de qui dort dehors, sauf camp reposant' },
    weatherMod: { label: 'Modificateur météo', hint: 'Modificateur au Test, par météo' },
    resolver: { label: 'Résolveur dédié', hint: 'Logique de résolution dédiée, réutilisée plutôt que dupliquée' },
    fourrage: { label: 'Méthode de fourrage', hint: 'La méthode dont la règle donne le rendement ; exigée par le résolveur de fourrage' },
    repare: { label: 'Répare le bateau', hint: 'Ses effets vont au bateau de la compagnie ; l’Activité ne s’offre que si le voyage l’a abîmé ainsi' },
    rendement: { label: 'Rendement propre', hint: 'Les personnes que nourrit le Test réussi ; absent, le rendement de la méthode à la règle' },
    tientLieuDe: { label: 'Tient lieu de', hint: 'L’Activité à la place de laquelle elle se joue : ce qui aide ou gêne l’une vaut pour elle' },
    facteurAuCritique: { label: 'Rendement à la réussite critique', hint: 'Combien de fois le rendement ; absent, une fois' },
    jumelage: { label: 'Menée de front avec', hint: 'Un même voyageur peut mener de front deux Activités du même groupe hors des routes' },
    voiesParGroupe: { label: 'Voies par groupe de bêtes', hint: 'Compétence de plus pour apprendre une discipline aux bêtes d’un groupe' },
    reussite: { label: 'Effets de réussite' },
    issues: {
      label: 'Table d’issues',
      hint: 'Issues par bande de DR/résultat — prime sur les Effets de réussite simples',
    },
    where: {
      label: 'Lieux requis',
      hint: 'Lieux de la carte du monde où l’Activité est proposable ; absent = partout',
    },
    minInvest: { label: 'Mise minimale', hint: 'Montant minimal engagé (dépôt bancaire…)' },
    endeavours: { label: 'Coût en Activités', hint: 'Activités d’interlude que coûte cette Activité ; absent, une' },
    compteCommeRevenus: { label: 'Compte comme les Revenus', hint: 'Carrières pour qui cette Activité vaut les Revenus' },
    statut: { label: 'Statut compté', hint: 'Le Statut que le héros compte pour ses gains, quand il passe le sien ou s’impose' },
    expert: { label: 'Expert', hint: 'L’expert que le héros doit connaître pour pratiquer l’Activité' },
    consultationLibre: { label: 'Consultation libre', hint: 'L’expert connu se consulte sans dépenser d’Activité' },
    enCommun: { label: 'Prise en commun', hint: 'Elle n’a d’effet qu’une fois prise par tous les héros du groupe à qui elle est ouverte, pendant le même interlude' },
    recettes: { label: 'Recettes d’invention', hint: 'Par Trapping produite, ses composants' },
    difficulteDeConstruction: { label: 'Difficulté de la Construction', hint: 'Difficulté imposée de l’Artisanat qui construit une invention planifiée' },
    materiauxDeConstruction: { label: 'Matériaux de la Construction', hint: 'Multiple du prix cumulé des composants, payé par l’Artisanat' },
    commandeDeConstruction: { label: 'Commission de la Construction', hint: 'Multiple du prix cumulé des composants, payé à la Commission' },
    stageOutcome: { label: 'Issue par Étape', hint: 'Effet de portée Étape, pour les Activités de voyage' },
    fermeeParLEtat: { label: 'Fermée par l’État', hint: 'Qui en souffre pendant l’Étape ne peut pas l’entreprendre' },
    epreuveSousLEtat: { label: 'Test sous l’État', hint: 'Qui en souffre le réussit d’abord, ou manque l’Activité' },
    difficulteSousUneTente: { label: 'Difficulté sous une tente' },
    convoi: { label: 'Part du convoi', hint: 'Ce qu’une personne de ce poste couvre de la cargaison' },
    assisted: { label: 'Test à soutien', hint: 'Les assistants capables ajoutent un bonus au meneur du Test' },
    lame: { label: 'Exige une lame' },
    requires: { label: 'Préparations requises', hint: 'Préparations à satisfaire avant de proposer l’Activité' },
    grantsFlag: {
      label: 'Préparation octroyée',
      hint: 'Préparation accordée sur réussite, débloquant une autre Activité',
    },
    testModFrom: {
      label: 'Réservoir de modificateur consommé',
      hint: 'Réserve de modificateur d’armée dépensée par le Test de cette Activité',
    },
    difficultyFrom: {
      label: 'Difficulté dérivée',
      hint: 'Difficulté calculée depuis un écart de mesure d’armée, plutôt que fixe',
    },
    sceneKind: {
      label: 'Genre de Scène',
      hint: 'Nature de la Scène de Round (test/combat/menace/tenue de position/rassemblement)',
    },
    rounds: { label: 'Durée en Rounds', hint: 'Durée indicative de la Scène' },
    contre: { label: 'Contre', hint: 'Qui la Scène de combat oppose au groupe dans l’armée adverse : ses simples soldats, ou son chef' },
    coeur: { label: 'Cœur de règles', hint: 'Le cœur de règles sous lequel l’Activité est offerte, quand son livre ne le dit pas ; vide = celui de son livre' },
    defense: { label: 'Vague de défense du site', hint: 'À franchir avant la fouille. Les options de même rang sont des alternatives.' },
    poursuite: { label: 'Poursuite après un pillage' },
    adversaires: { label: 'Adversaires', hint: 'La garde ou les poursuivants que le groupe peut combattre au lieu de tenter le Test' },
    jours: { label: 'Durée en jours', hint: 'Les jours que l’Activité fait passer' },
    hold: {
      label: 'Tenue de position',
      hint: 'Seuil de rupture, Rounds max, bonus d’opposition cumulatif par Round tenu',
    },
    threat: {
      label: 'Pénalité de menace',
      hint: 'Pénalité infligée aux Tests des autres Scènes tant que la Scène Menace est active',
    },
    generalDownOn: {
      label: 'Chute du général',
      hint: 'Résultat de Test requis pour faire tomber le général/capitaine ennemi',
    },
    classGate: { label: 'Restriction de Classe', hint: 'Classes couvertes par l’Activité et pénalité hors Classe' },
    blocked: {
      label: 'Dette bloquante',
      hint: 'Sous-système non modélisé : l’Activité est retirée des catalogues jouables tant que non soldée',
    },
    stake: { label: 'Enjeu' },
    stakeForm: { label: 'Forme de l’enjeu' },
    rule: {
      label: 'Règle associée',
      hint: 'Entité qui porte la règle derrière le jet ; absent, c’est l’Activité elle-même',
    },
    pasApresLaBanque: { label: 'Pas après la banque', hint: 'Présente : refusée à qui a fait une Opération bancaire pendant l’interlude' },
    enGeole: { label: 'En prison', hint: 'Présente : un détenu peut entreprendre l’Activité' },
    sites: { label: 'Sites', hint: 'Où accomplir le Rituel : s’offre celui qui remplit sa condition ou change son NI' },
    evasion: { label: 'Évasion', hint: 'Le Test étendu qui sort un détenu de sa geôle, et ses issues' },
    armeAuChoix: { label: 'Arme au choix', hint: 'Présent : le héros choisit une arme de son sac, que vise l’enchaînement' },
    flow: { label: 'Enchaînement', hint: 'Ce que joue l’Activité, portée par le héros qui la pratique' },
    temps: { label: 'Temps', hint: 'Les Activités d’interlude que coûte l’Activité' },
    price: { label: 'Prix', hint: 'Ce que coûte l’Activité en bourse' },
    when: { label: 'Condition', hint: 'Ce qui ouvre l’Activité au héros' },
    refus: { label: 'Refus', hint: 'Ce que lit le joueur quand la condition la lui ferme' },
  },
  {
    codex: { keys: ['activities'] },
    edit: { dataset: 'activities' },
  },
  {
    exiges: ['source', 'icon'],
    espace: { marqueurs: ['sceneKind'] },
    variantes: ['tests', 'stake', 'flow', 'descRef', 'source', 'extended', 'rendement', 'facteurAuCritique', 'failExtenue', 'issues', 'stageOutcome', 'testSiEtat', 'recuperationAuCamp', 'maison'],
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        const a = v as { id: string; convoi?: unknown; resolver?: string; fourrage?: string; rendement?: object; facteurAuCritique?: number; contexts: string[]; prixParMarin?: object; sceneKind?: string; tests?: TestFixe[]; variants?: { tests?: TestFixe[]; stake?: unknown }[]; difficulty?: string; freeSkill?: unknown[]; failExtenue?: boolean; stake?: string | readonly unknown[]; stakeForm?: string; issues?: { ops?: GameOp[] }[] };
        if (a.contexts.includes('bataille-round') !== (a.sceneKind !== undefined)) {
          ctx.addIssue({ code: 'custom', path: ['sceneKind'], message: `${a.id} : une nature de scène est requise pour le contexte bataille-round et lui est réservée.` });
        }
        if (a.contexts.includes('convoi') !== (a.convoi !== undefined)) {
          ctx.addIssue({ code: 'custom', path: ['convoi'], message: `${a.id} : la part du convoi est requise pour le contexte convoi et lui est réservée.` });
        }
        if ((a.resolver === 'forage') !== (a.fourrage !== undefined)) {
          ctx.addIssue({ code: 'custom', path: ['fourrage'], message: `${a.id} : la méthode de fourrage est requise par le résolveur « forage » et lui est réservée.` });
        }
        if ((v as { repare?: string }).repare && (a.contexts.length !== 1 || !a.contexts.includes('voyage'))) {
          ctx.addIssue({ code: 'custom', path: ['repare'], message: `${a.id} : la réparation du bateau est une Activité de voyage.` });
        }
        if (a.facteurAuCritique !== undefined && !a.fourrage) ctx.addIssue({ code: 'custom', path: ['facteurAuCritique'], message: `${a.id} : la réussite critique multiplie un fourrage.` });
        if (a.rendement && !a.fourrage) ctx.addIssue({ code: 'custom', path: ['rendement'], message: `${a.id} : un rendement propre est celui d’une méthode de fourrage.` });
        if (a.resolver === 'shipMaintenance') {
          if (!a.tests?.length) ctx.addIssue({ code: 'custom', path: ['tests'], message: `${a.id} : l’Entretien du navire exige un Test` });
          if (a.contexts.length !== 1 || !a.contexts.includes('mer')) {
            ctx.addIssue({ code: 'custom', path: ['contexts'], message: `${a.id} : l’Entretien du navire relève du contexte mer` });
          }
          if (!a.stake) ctx.addIssue({ code: 'custom', path: ['stake'], message: `${a.id} : l’Entretien du navire exige un enjeu de Test` });
        }
        if ((a.resolver === 'crewTraining') !== (a.prixParMarin !== undefined)) {
          ctx.addIssue({ code: 'custom', path: ['prixParMarin'], message: `${a.id} : le prix par marin est requis par le résolveur « crewTraining » et lui est réservé.` });
        }
        if (a.resolver === 'crewTraining' && !a.difficulty) {
          ctx.addIssue({ code: 'custom', path: ['difficulty'], message: `${a.id} : le Test de la Compétence enseignée exige sa Difficulté.` });
        }
        if (a.resolver === 'crewTraining' && !a.tests?.[0]?.skill) {
          ctx.addIssue({ code: 'custom', path: ['tests'], message: `${a.id} : l’instructeur de l’équipage passe le Test d’une Compétence.` });
        }
        if ((v as { ouvrage?: object }).ouvrage) {
          if (!a.tests?.length) ctx.addIssue({ code: 'custom', path: ['tests'], message: `${a.id} : un ouvrage se mène par les Tests de l’Activité.` });
          if (a.resolver) ctx.addIssue({ code: 'custom', path: ['resolver'], message: `${a.id} : un ouvrage n’a pas de résolveur.` });
          if (a.contexts.length !== 1 || !a.contexts.includes('interlude')) ctx.addIssue({ code: 'custom', path: ['contexts'], message: `${a.id} : un ouvrage se mène en interlude.` });
        }
        if ((a.resolver === 'dissensionEmeute' || porteUneCibleADesigner(Reflect.get(v, 'flow'))) !== ((v as { designe?: unknown }).designe !== undefined)) {
          ctx.addIssue({ code: 'custom', path: ['designe'], message: `${a.id} : les natures de cible (« designe ») sont requises par un effet « à désigner » ou par la dissension, et leur sont réservées.` });
        }
        const variantes = a.variants ?? [];
        if (a.resolver !== 'crewTraining' && (a.tests || variantes.some((x) => x.tests)) && a.difficulty) {
          ctx.addIssue({ code: 'custom', path: ['difficulty'], message: `${a.id} : la Difficulté d’un Test au choix vit dans chacun de ses Tests (\`tests[].difficulty\`), pas à l’Activité` });
        }
        [{ tests: a.tests, chemin: [] as (string | number)[] }, ...variantes.map((x, k) => ({ tests: x.tests, chemin: ['variants', k] }))].forEach(({ tests, chemin }) => (tests ?? []).forEach((o, i) => {
          if (o.skill && o.characteristic)
            ctx.addIssue({ code: 'custom', path: [...chemin, 'tests', i, 'characteristic'], message: `${a.id} : un Test au choix nomme une Compétence OU une Caractéristique, pas les deux` });
        }));
        if (a.contexts.some((c) => c !== 'interlude')) (a.issues ?? []).forEach((b, i) => (b.ops ?? []).forEach((o, j) => {
          if (estOpDuMonde(o)) ctx.addIssue({ code: 'custom', path: ['issues', i, 'ops', j, 'op'], message: `${a.id} : « ${o.op} » est une op du monde : seule une Activité d’interlude la joue.` });
        }));
        if (a.freeSkill && a.contexts.includes('mer')) {
          ctx.addIssue({ code: 'custom', path: ['freeSkill'], message: `${a.id} : une Activité de contexte mer ne déclare pas de Compétence libre — le choix d’Activité en mer ne nomme aucune Compétence (MDG 80 l.3-37)` });
        }
        if (a.failExtenue && a.contexts.includes('mer')) {
          ctx.addIssue({ code: 'custom', path: ['failExtenue'], message: `${a.id} : une Activité de contexte mer ne déclare pas « Échec inflige Exténué » — l’Exténué d’échec est celui des Activités de voyage (EDOC 053 l.7), absent des Activités en mer (MDG 80 l.3-37)` });
        }
        const garde = v as { defense?: number; poursuite?: unknown; adversaires?: unknown };
        if (garde.adversaires && !garde.defense && !garde.poursuite) {
          ctx.addIssue({ code: 'custom', path: ['adversaires'], message: `${a.id} : des adversaires tiennent une défense ou une poursuite de site (« defense » ou « poursuite »).` });
        }
        if ((a.stake || variantes.some((x) => x.stake)) && !a.stakeForm) {
          ctx.addIssue({ code: 'custom', message: `${a.id} : enjeu sans forme déclarée (stakeForm)` });
        }
        if (a.stakeForm && !a.stake) {
          ctx.addIssue({ code: 'custom', message: `${a.id} : forme d’enjeu déclarée sans enjeu` });
        }
        const offre = v as { flow?: unknown; temps?: unknown; when?: ConditionCondCtx; refus?: { texte: string } };
        if (offre.when && a.contexts.includes('voyage')) walkConditionLeaves(offre.when, (feuille) => {
          if (feuille.kind !== 'talent' && (feuille.kind !== 'hasItem' || feuille.duTrajet !== undefined))
            ctx.addIssue({ code: 'custom', path: ['when'], message: `${a.id} : l’accès d’une Activité de voyage se lit sur les voyageurs — ce que porte le héros ou sa compagnie (« hasItem », sans trajet) ou un de ses Talents (« talent »), composé par « any », « all » et « not ».` });
        });
        if (offre.flow === undefined) {
          for (const cle of CHAMPS_D_OFFRE) if (cle in offre) ctx.addIssue({ code: 'custom', path: [cle], message: `${a.id} : « ${cle} » est un champ d’offre, réservé à l’entrée qui porte son enchaînement (« flow »).` });
          refuserLAccesMuet(offre, ctx, 'une Activité');
          return;
        }
        if (offre.temps === undefined) ctx.addIssue({ code: 'custom', path: ['temps'], message: `${a.id} : une entrée d’offre dit les Activités qu’elle coûte (« temps.activites »).` });
        for (const cle of Object.keys(offre)) if (!ADMIS_A_L_OFFRE.has(cle)) ctx.addIssue({ code: 'custom', path: [cle], message: `${a.id} : « ${cle} » appartient à l’entrée à résolveur ; une entrée d’offre se joue par son enchaînement.` });
        refuserLAccesMuet(offre, ctx, 'une Activité');
      }).refine((e): e is { tests?: TestDOption[] } => {
        const { tests, variants = [] } = e as { tests?: TestFixe[]; variants?: { tests?: TestFixe[] }[] };
        return [tests, ...variants.map((x) => x.tests)].every((liste) => (liste ?? []).every(designeSaVoie));
      }, { path: ['tests'], error: 'un Test au choix nomme sa Compétence ou sa Caractéristique.', when: (p) => p.issues.length === 0 })
        .refine((e): e is { tests?: TestDOption[] } & (EntreeAResolveur | EntreeDOffre) => Reflect.get(e, 'flow') === undefined || Reflect.get(e, 'temps') !== undefined, { path: ['temps'], error: 'une entrée d’offre dit les Activités qu’elle coûte.', when: (p) => p.issues.length === 0 }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;

export const cles = doc.cles;
export const VARIANT_RESOLVED_FIELDS = doc.variantes;
