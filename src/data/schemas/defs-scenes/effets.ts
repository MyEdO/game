import { moveEntitySchema, retirerGabaritSchema } from './entites';
import { nommerChamps, nommerNoeud, nomDeNoeud } from '../grammaire/meta';
/**
 * EFFETS DE SCÈNE — les variantes de l'union `Effect` en zod, plus le `Flow` de scène (`Flow<Effect>`).
 * Avec la feuille `ops` (`EffectOp`, possédée par le moteur), l'union porte le compte de membres
 * du doc généré `docs/campagne-effects.md`. C'est la DÉFINITION : l'union `Effect`
 * ci-dessous compose ses variantes par `z.infer` ; seules les cinq variantes qui portent un `Flow`
 * (`delayedEffect`, `petitePriere`, `setObjective`, `confierUneActivite`, `seFaireAider`) gardent un corps manuscrit, parce qu'`Effect` et `Flow<Effect>` sont MUTUELLEMENT récursifs et
 * qu'une récursion mutuelle en deux `discriminatedUnion` inférés ne compile pas (TS7022) : le
 * montage qui tient est `z.ZodType<T> = z.lazy(…)`, où le type manuscrit est l'ANNOTATION.
 *
 * Le `flowSchema` de la grammaire (`grammaire/mecanique/declarationsRecursives.ts`) reste `Flow<EffectOp>` : sa feuille
 * `do` est la seule op mécanique. `sceneFlowSchema` ci-dessous est le MÊME arbre, produit par la
 * fabrique `arbreDeFlow` de la grammaire, paramétré sur l'union `Effect` complète
 * (transition/dialogue/combat…) et sur `conditionSchema` : aucune structure n'est recopiée. Sa feuille `ops` est
 * celle de la famille `REGIMES_DE_SCENE`, que le handler `ops` du noyau joue. #5650 #5663
 */
import { changerDeBlocSchema } from './alliance';
import { clearObjectiveSchema, poserAmbitionSchema, revelerLesObjectifsSchema } from './objectifs';
import { cibleDesigneeSchema, type CibleDesignee } from '../grammaire/cibleDesignee';
import { z } from 'zod';
import { ouverts } from '../grammaire/descente';
import { champsDeLIntrigue, controleDeLaMethode, META_DE_L_INTRIGUE, type DefinitionDIntrigue } from '../grammaire/intrigue';
import { conditionCondCtxSchema } from '../grammaire/campagne';
import { champAdapteDe, champsProse, proseNommee } from '../grammaire/prose';
import { arbreDeFlow } from '../grammaire/mecanique/fabrique';
import { conditionSchema } from '../grammaire/mecanique/conditions';
import { coutChiffreSchema, executantSchema, montantSansTirageSchema } from '../grammaire/mecanique/valeursDOp';
import { effectOpDeSceneSchema, extendedTestSchema } from '../grammaire/mecanique/opsRecursives';
import { testDeSceneSchema, PARTICIPANTS_HORS_DU_TEST } from '../grammaire/mecanique/tests';
import { designerHerosSchema, documentSchema, poserEtatSchema, revealClueSchema } from '../grammaire/campagne';
import { ref } from '../grammaire/ref';
import { LIEUX_DU_PROJET } from '../grammaire/route';
import { idDeLieuSchema } from '../grammaire/lieu';
import type { IdDeLieu } from '../../../lib/idDeLieu';
import { tenantDeFactionSchema } from '../grammaire/faction';
import { type EffectOp, type Flow as CoreFlow } from '../../../engine/flowCore';
import type { ScheduleSpec } from '../../../engine/clock';
import { dataLabel } from '../dataLabel';
import type { PlayerText } from '../../../i18n/playerText';
import {
  ambitionLostSchema,
  batirSchema,
  castSpellSchema,
  chasserSchema,
  corruptionExposureSchema,
  developperSchema,
  discreditClueSchema,
  endDialogueSchema,
  engagerAGagesSchema,
  engendrerSchema,
  exposureNightSchema,
  fallSchema,
  forceDoorSchema,
  franchirLaGardeSchema,
  givePossessionSchema,
  giveSinSchema,
  giveTrappingSchema,
  grantFavorSchema,
  inflictDiseaseSchema,
  inflictHungerSchema,
  inflictNightmaresSchema,
  inflictPsychologySchema,
  inflictThirstSchema,
  inflictTraumaSchema,
  interludeSchema,
  intriguerSchema,
  journalSchema,
  learnSpellSchema,
  leverLaRuineSchema,
  leverLeBlocusSchema,
  medicalAidSchema,
  offrirDesRecruesSchema,
  openCharacterCreatorSchema,
  openMerchantSchema,
  openPortSchema,
  openTavernGamesSchema,
  openWorldMapSchema,
  ouvrirLEtablissementSchema,
  playSfxSchema,
  recolterSchema,
  restoreFortuneSchema,
  restSchema,
  scheduleMeta,
  scheduleShape,
  sessionEndSchema,
  setDoorSchema,
  setFlagSchema,
  setLightSchema,
  startCombatSchema,
  startDialogueSchema,
  startMassBattleSchema,
  startPursuitSchema,
  transitionBackSchema,
  transitionSchema,
  waterExposureSchema,
  zoneBlastSchema,
  changerLeCoffreSchema,
} from './variantesDEffet';
import type { EffetDInterlude } from './effetsDInterlude';
import { adjustVesselSchema, leaveVesselSchema, setVesselSchema } from './effets-du-navire';
import { setTimeSchema } from './horloge';
import { EFFETS_D_INTERLUDE } from './effetsDInterlude';

// ── Les variantes RÉCURSIVES (elles portent un `Flow<Effect>`) ──────────────────────────────

/** Effet PROGRAMMÉ (Lot 0, étendu #668) : `flow` est appliqué quand l'horloge atteint l'échéance,
 *  résolue par `scheduleAt` (`engine/clock`) selon la `ScheduleSpec` fournie — priorité `atDate`
 *  (date impériale absolue) > `afterDays` (« J+N », à `atHour:atMinute`, défaut minuit) >
 *  `afterMinutes` (compte à rebours relatif : mèche de bombe) > `atHour`/`atMinute` seuls (prochaine
 *  occurrence de cette heure du jour). Annulé si `cancelFlag` est posé avant l'échéance
 *  (désamorçage). Déclenché au FRANCHISSEMENT dans `avancerLeTemps` (le temps avance par actions
 *  discrètes : un événement programmé entre deux pas se déclenche dès le pas qui le dépasse).
 *  `auProchainInterlude`, à la place de l'échéance : `flow` attend l'ouverture de l'interlude suivant
 *  (`EtatDeJeu.pendingOrders`). MyEdO/game#7489 */
export const delayedEffectSchema = z.strictObject({
  type: z.literal('delayedEffect'),
  get flow() {
    return sceneFlowSchema;
  },
  cancelFlag: z.string().optional(),
  auProchainInterlude: z.literal(true).optional(),
  ...scheduleShape,
}).refine((v) => !v.auProchainInterlude || !Object.keys(scheduleShape).some((k) => k in v), { path: ['auProchainInterlude'], message: 'Un effet différé attend l’interlude suivant ou une échéance d’horloge, pas les deux.' });

/** LDB 25 l.20-22 */
export const petitePriereSchema = z.strictObject({
  type: z.literal('petitePriere'),
  heroId: z.string().optional(),
  get reward() {
    return sceneFlowSchema;
  },
});

/** Activité d'interlude menée pour le héros employeur, le porteur du Flow sinon le meneur : `executant` en jette le Test, ses
 *  conséquences vont à l'employeur, qui n'y dépense aucune Activité (`jouerLActiviteConfiee`). `revers`, joué après elles
 *  au même jet : ses Conditions en lisent le DR (`slThreshold`) et la Maladresse (`maladresse`). HOW 02 l.17 ;
 *  HOW 09 l.7-11 ; MyEdO/game#7489 */
export const confierUneActiviteSchema = z.strictObject({
  type: z.literal('confierUneActivite'),
  activite: ref('activity'),
  executant: executantSchema,
  /** La cible que l'exécutant observe ou monte contre elle, pour une Activité qui en `designe` une. */
  target: cibleDesigneeSchema.optional(),
  get revers() {
    return sceneFlowSchema.optional();
  },
});

/** Aide payée à l'interlude : l'employé de la carrière `carriere` aide le héros employeur, le porteur du Flow sinon le
 *  meneur, qui joue `aide` selon la Conscience professionnelle de l'employé (`ouvrirLeTravailPaye`). HOW 02 l.17 ;
 *  AA 74 l.186-206 ; MyEdO/game#7472 */
export const seFaireAiderSchema = z.strictObject({
  type: z.literal('seFaireAider'),
  carriere: ref('career'),
  get aide() {
    return sceneFlowSchema;
  },
});

/** Effet PROGRAMMÉ (Lot 0, étendu #668) — l'une des CINQ variantes dont le corps reste manuscrit :
 *  elle porte un `Flow`, donc elle est MUTUELLEMENT récursive avec l'union `Effect`, et ce
 *  corps est l'ANNOTATION de `delayedEffectSchema`. */
export type DelayedEffect = { type: 'delayedEffect'; flow: FlowDeScene; cancelFlag?: string; auProchainInterlude?: true } & ScheduleSpec;

/** « Petites Prières » — seconde variante récursive (son `reward` est un `Flow`) ; ANNOTE
 *  `petitePriereSchema`. */
export type PetitePriere = { type: 'petitePriere'; heroId?: string; reward: FlowDeScene };

/** Objectif posé — troisième variante récursive (son `auSolde` est un `Flow`) ; ANNOTE `setObjectiveSchema`, chaque
 *  champ à la sortie de son sous-schéma. MyEdO/game#7093 */
export type SetObjective = {
  type: 'setObjective';
  id: string;
  titre: string;
  when?: z.output<typeof conditionCondCtxSchema>;
  poseur?: z.output<typeof tenantDeFactionSchema>;
  montantAuSolde?: z.output<typeof montantSansTirageSchema>;
  auSolde?: FlowDeScene;
  pendantJours?: number;
  mandat?: { target: string; lieu: IdDeLieu };
  vers?: { lieu: { id: IdDeLieu }; who?: string };
  enRetrait?: true;
  secret?: true;
  intrigue?: DefinitionDIntrigue & { demasque?: FlowDeScene };
} & ScheduleSpec & z.output<z.ZodObject<ReturnType<typeof champsProse> & ReturnType<typeof champAdapteDe>>>;

/** Activité confiée — quatrième variante récursive (son `revers` est un `Flow`) ; ANNOTE `confierUneActiviteSchema`. */
export type ConfierUneActivite = { type: 'confierUneActivite'; activite: { id: string }; executant: z.output<typeof executantSchema>; target?: CibleDesignee; revers?: FlowDeScene };

/** Aide payée — cinquième variante récursive (son `aide` est un `Flow`) ; ANNOTE `seFaireAiderSchema`. */
export type SeFaireAider = { type: 'seFaireAider'; carriere: { id: string }; aide: FlowDeScene };

/** Flow JOUABLE de la couche monde : feuille `Effect` complète, Test et coût du moteur (`FlowTest`, enjeu de
 *  catalogue ; `$indice`). Un `FlowDeScene` en est une instance ; l'inverse n'est pas vrai. */
export type Flow = CoreFlow<Effect>;
/** Le Test d'un document de scène : la sortie de `testDeSceneSchema`. */
export type TestDeScene = z.output<typeof testDeSceneSchema>;
/** Le Flow d'un document de scène : la sortie de `sceneFlowSchema`. */
export type FlowDeScene = z.output<typeof sceneFlowSchema>;

// ── Les deux unions récursives ──────────────────────────────────────────────────────────────────

/** L'Effet `extendedTest`. */
export type TestEtendu = z.infer<typeof extendedTestSchema>;

/**
 * Union des variantes d'effet de scène + la feuille `ops`. Chaque variante est le
 * `z.infer` de son schéma ci-dessus, hors `DelayedEffect`/`PetitePriere`/`SetObjective`/`ConfierUneActivite`/`SeFaireAider` (manuscrites). `EffectOp` (`type:'ops'`) est le membre POSSÉDÉ par le moteur
 * (feuille par défaut du `Flow<E>` générique).
 */
export type Effect =
  | z.infer<typeof setFlagSchema>
  | z.infer<typeof poserEtatSchema>
  | z.infer<typeof designerHerosSchema>
  | SetObjective
  | z.infer<typeof clearObjectiveSchema>
  | z.infer<typeof revelerLesObjectifsSchema>
  | z.infer<typeof poserAmbitionSchema>
  | z.infer<typeof giveTrappingSchema>
  | z.infer<typeof givePossessionSchema>
  | z.infer<typeof startCombatSchema>
  | z.infer<typeof changerDeBlocSchema>
  | z.infer<typeof startMassBattleSchema>
  | z.infer<typeof transitionSchema>
  | z.infer<typeof transitionBackSchema>
  | z.infer<typeof startDialogueSchema>
  | z.infer<typeof journalSchema>
  | z.infer<typeof documentSchema>
  | z.infer<typeof revealClueSchema>
  | z.infer<typeof discreditClueSchema>
  | TestEtendu
  | z.infer<typeof forceDoorSchema>
  | z.infer<typeof setTimeSchema>
  | DelayedEffect
  | z.infer<typeof openMerchantSchema>
  | z.infer<typeof ouvrirLEtablissementSchema>
  | z.infer<typeof offrirDesRecruesSchema>
  | z.infer<typeof developperSchema>
  | z.infer<typeof batirSchema>
  | z.infer<typeof recolterSchema>
  | z.infer<typeof chasserSchema>
  | z.infer<typeof openPortSchema>
  | z.infer<typeof medicalAidSchema>
  | z.infer<typeof restoreFortuneSchema>
  | z.infer<typeof restSchema>
  | z.infer<typeof inflictNightmaresSchema>
  | z.infer<typeof ambitionLostSchema>
  | z.infer<typeof inflictPsychologySchema>
  | z.infer<typeof inflictDiseaseSchema>
  | z.infer<typeof inflictHungerSchema>
  | z.infer<typeof inflictThirstSchema>
  | z.infer<typeof exposureNightSchema>
  | z.infer<typeof inflictTraumaSchema>
  | EffectOp
  | z.infer<typeof zoneBlastSchema>
  | z.infer<typeof fallSchema>
  | z.infer<typeof setLightSchema>
  | z.infer<typeof setDoorSchema>
  | z.infer<typeof moveEntitySchema>
  | z.infer<typeof retirerGabaritSchema>
  | z.infer<typeof playSfxSchema>
  | z.infer<typeof giveSinSchema>
  | z.infer<typeof corruptionExposureSchema>
  | z.infer<typeof waterExposureSchema>
  | z.infer<typeof learnSpellSchema>
  | z.infer<typeof castSpellSchema>
  | PetitePriere
  | z.infer<typeof sessionEndSchema>
  | z.infer<typeof openCharacterCreatorSchema>
  | z.infer<typeof interludeSchema>
  | ConfierUneActivite
  | SeFaireAider
  | z.infer<typeof grantFavorSchema>
  | z.infer<typeof leverLaRuineSchema>
  | z.infer<typeof leverLeBlocusSchema>
  | z.infer<typeof changerLeCoffreSchema>
  | z.infer<typeof franchirLaGardeSchema>
  | z.infer<typeof engendrerSchema>
  | z.infer<typeof intriguerSchema>
  | z.infer<typeof engagerAGagesSchema>
  | z.infer<typeof startPursuitSchema>
  | z.infer<typeof openTavernGamesSchema>
  | z.infer<typeof openWorldMapSchema>
  | z.infer<typeof setVesselSchema>
  | z.infer<typeof adjustVesselSchema>
  | z.infer<typeof leaveVesselSchema>
  | EffetDInterlude
  | z.infer<typeof endDialogueSchema>;

/** `Effect` — l'union des variantes. ANNOTÉE par le type manuscrit : la récursion mutuelle avec
 *  `sceneFlowSchema` n'est inférable ni dans un sens ni dans l'autre.
 *
 *  Ce schéma valide les DEUX racines authorées — `src/scenes` ET `src/data` (`effets.test.ts`) : il
 *  dit la FORME d'un Effet, pas le vocabulaire d'une scène. La cible d'une op de navire ou d'attaques subies se juge à
 *  sa feuille (`effectOpDeSceneSchema`) ; le reste de ce qu'un Effet de SCÈNE peut viser se juge à la scène
 *  (`validateScene` → `EFFECT_HANDLERS.ops.refs`, `noyau/effets/effetsDuCorps.ts`). #5663 */
export const effectSchema: z.ZodType<Effect> = z.lazy(() =>
  z.discriminatedUnion('type', [
    setFlagSchema,
    poserEtatSchema,
    designerHerosSchema,
    setObjectiveSchema,
    clearObjectiveSchema,
    revelerLesObjectifsSchema,
    poserAmbitionSchema,
    giveTrappingSchema,
    givePossessionSchema,
    startCombatSchema,
    changerDeBlocSchema,
    startMassBattleSchema,
    transitionSchema,
    transitionBackSchema,
    startDialogueSchema,
    journalSchema,
    documentSchema,
    revealClueSchema,
    discreditClueSchema,
    extendedTestSchema,
    forceDoorSchema,
    setTimeSchema,
    delayedEffectSchema,
    openMerchantSchema,
    ouvrirLEtablissementSchema,
    offrirDesRecruesSchema,
    developperSchema,
    batirSchema,
    recolterSchema,
    chasserSchema,
    openPortSchema,
    medicalAidSchema,
    restoreFortuneSchema,
    restSchema,
    inflictNightmaresSchema,
    ambitionLostSchema,
    inflictPsychologySchema,
    inflictDiseaseSchema,
    inflictHungerSchema,
    inflictThirstSchema,
    exposureNightSchema,
    inflictTraumaSchema,
    // La feuille `type:'ops'` (`EffectOp`, `engine/flowCore.ts`) est un membre de l'union `Effect` : celle de la famille
    // mécanique de scène, jamais une seconde définition.
    effectOpDeSceneSchema,
    zoneBlastSchema,
    fallSchema,
    setLightSchema,
    setDoorSchema,
    moveEntitySchema,
    retirerGabaritSchema,
    playSfxSchema,
    giveSinSchema,
    corruptionExposureSchema,
    waterExposureSchema,
    learnSpellSchema,
    castSpellSchema,
    petitePriereSchema,
    sessionEndSchema,
    openCharacterCreatorSchema,
    interludeSchema,
    confierUneActiviteSchema,
    seFaireAiderSchema,
    grantFavorSchema,
    leverLaRuineSchema,
    leverLeBlocusSchema,
    changerLeCoffreSchema,
    franchirLaGardeSchema,
    engendrerSchema,
    intriguerSchema,
    engagerAGagesSchema,
    startPursuitSchema,
    openTavernGamesSchema,
    openWorldMapSchema,
    setVesselSchema,
    adjustVesselSchema,
    leaveVesselSchema,
    ...EFFETS_D_INTERLUDE,
    endDialogueSchema,
  ]),
);

/** L'arbre `arbreDeFlow` (`grammaire/mecanique/fabrique.ts`) de feuille l'union `Effect`, de Test `testDeSceneSchema`
 *  et de coût de `choix` littéral (le template `$indice` n'a pas de porteur en scène) : sa sortie est
 *  `FlowDeScene`. */
export const sceneFlowSchema = arbreDeFlow(effectSchema, conditionSchema, coutChiffreSchema, testDeSceneSchema);

/** Pose ou met à jour un OBJECTIF de la pile (`EtatDeJeu.objectives`, #238), porté par la compagnie du porteur du Flow
 *  (`porteurDuFlow`), par la partie pour le groupe : re-poser la même clé (porteur, `id`) met à jour sa prose (`desc`).
 *  Dit au journal. Échéance optionnelle (même `ScheduleSpec` que `delayedEffect`) : `Objective.deadline`, minute
 *  absolue, passée l'objectif échoue (`relireLesConditionsDEtat`). `poseur`, la faction dont la compagnie paie, résolue en
 *  celle qui se tient au lieu de la compagnie du porteur (`compagnieDeLaFactionAuLieu`), l'Effet refusé sans elle, et
 *  `montantAuSolde`, ce qu'elle paie au solde atteint, résolus et figés sur l'objectif quand l'Effet s'applique ;
 *  `pendantJours`, la tenue de `quand` avant le solde (`Objective.tenue`), refusée sans `quand`.
 *  CRB 101 l.5 (maison) ; MyEdO/game#7017 ; MyEdO/game#7115 ; MyEdO/game#7216 */
export const setObjectiveSchema = proseNommee(nommerChamps(z.strictObject({
  type: z.literal('setObjective'),
  id: z.string().min(1, 'id vide.'),
  /** Le nom de l'affaire, court, qu'affiche le rail du carnet ; le récit est `desc`. MyEdO/game#7024 */
  titre: z.string().min(1, 'titre vide.'),
  ...scheduleShape,
  /** Soldé dès que vraie, relue à la fin de chaque verbe (`relireLesConditionsDEtat`, #5213). */
  when: conditionCondCtxSchema.optional(),
  poseur: tenantDeFactionSchema.optional(),
  montantAuSolde: montantSansTirageSchema.optional(),
  /** Joué au solde atteint, au contexte de son porteur (`solderLesObjectifs`). MyEdO/game#7093 */
  auSolde: sceneFlowSchema.optional(),
  /** Jours pendant lesquels `quand` doit rester vrai à chaque relecture avant le solde (`Objective.tenue`). MyEdO/game#7216 */
  pendantJours: z.number().positive().optional(),
  /** Le recherché `cible` et le lieu `lieu` de son mandat (`Objective.mandat`), que l'offre d'une prime pose
   *  (`offresDesMandats`, `noyau/mandats.ts`). MyEdO/game#7467 */
  mandat: nommerChamps(z.strictObject({ target: z.string(), lieu: idDeLieuSchema }), { target: { label: 'recherché', texte: { regime: 'technique' } }, lieu: { label: 'lieu du mandat', texte: { regime: 'technique' } } }).optional(),
  /** Où il mène (`Objective.vers`) : un lieu de la carte, et le personnage de sa scène à y voir. MyEdO/game#7827 */
  vers: nommerChamps(z.strictObject({ lieu: ref(LIEUX_DU_PROJET), who: z.string().optional() }), { lieu: { label: 'lieu' }, who: { label: 'qui y voir', texte: { regime: 'technique' } } }).optional(),
  /** Il attend derrière ceux qui sont déjà ouverts (`Objective.enRetrait`). MyEdO/game#7898 */
  enRetrait: z.literal(true).optional(),
  /** Vu du seul siège du héros qui porte le Flow, à qui il appartient alors (`Objective.secret`). MyEdO/game#5278 */
  secret: z.literal(true).optional(),
  /** L'intrigue que l'objectif mène (`Objective.intrigue`). HEPG 51 ; MyEdO/game#7489 */
  intrigue: nommerChamps(z.strictObject({ ...champsDeLIntrigue, demasque: sceneFlowSchema.optional() }).check(controleDeLaMethode), {
    ...META_DE_L_INTRIGUE, demasque: { label: 'Démasqué', hint: 'Joué sur l’intrigant, l’objectif échoué' },
  }).optional(),
}).refine((v) => v.pendantJours === undefined || v.when !== undefined, { path: ['pendantJours'], message: '« pendantJours » tient la condition de solde : sans « when », rien à tenir.' }), { type: { label: "type"  }, id: { label: "identifiant" , texte: { regime: "technique"} }, titre: { label: "titre" , texte: { regime: "designation"} }, ...scheduleMeta, when: { label: "condition de solde" }, poseur: { label: "poseur" }, montantAuSolde: { label: "montant au solde" }, auSolde: { label: "au solde" }, pendantJours: { label: "pendant (jours)" }, mandat: { label: "mandat" }, vers: { label: "où il mène" }, enRetrait: { label: "en retrait", hint: "Derrière ceux qui sont déjà ouverts" }, secret: { label: "secret", hint: "Vu du seul joueur du héros qui le reçoit, jusqu’à sa révélation" }, intrigue: { label: "intrigue" } }), 'setObjective.desc');

/** Refuse, au champ `champ`, toute feuille d'une liste d'effets jouée hors de tout Test qui vise ses participants. */
export function refuserLesParticipantsHorsDuTest(effets: readonly Effect[], ctx: z.RefinementCtx, champ: string): void {
  effets.forEach((e, i) => {
    if (e.type === 'ops' && e.on === 'participants') ctx.addIssue({ code: 'custom', path: [champ, i, 'on'], message: PARTICIPANTS_HORS_DU_TEST });
  });
}

function nommerEffet<N extends z.ZodType>(noeud: N, label: string): N {
  return nommerNoeud(noeud, { label, nom: `effet ${label}` });
}

nommerEffet(journalSchema, "Journal");
nommerEffet(documentSchema, "Document");
nommerEffet(revealClueSchema, "Révéler un indice");
nommerEffet(discreditClueSchema, "Écarter un indice");
nommerEffet(startDialogueSchema, "Ouvrir un dialogue");
nommerEffet(endDialogueSchema, "Fermer le dialogue");
nommerEffet(setFlagSchema, "Définir un indicateur");
nommerEffet(poserEtatSchema, "Poser un état de campagne");
nommerEffet(designerHerosSchema, "Désigner un héros");
nommerEffet(setObjectiveSchema, "Objectif courant");
nommerEffet(clearObjectiveSchema, "Retirer un objectif");
nommerEffet(revelerLesObjectifsSchema, "Révéler les objectifs secrets");
nommerEffet(poserAmbitionSchema, "Poser une Ambition");
nommerEffet(setLightSchema, "Lumière de scène");
nommerEffet(setDoorSchema, "Porte");
nommerEffet(moveEntitySchema, "Déplacer une entité");
nommerEffet(retirerGabaritSchema, "Retirer un gabarit de créature");
nommerEffet(playSfxSchema, "Son ponctuel");
nommerEffet(giveTrappingSchema, "Donner un objet");
nommerEffet(givePossessionSchema, "Donner une possession");
nommerEffet(learnSpellSchema, "Apprendre un sort");
nommerEffet(petitePriereSchema, "Petites Prières");
nommerEffet(sessionEndSchema, "Fin de séance");
nommerEffet(openCharacterCreatorSchema, "Créer un personnage");
nommerEffet(restoreFortuneSchema, "Regagner la Chance");
nommerEffet(grantFavorSchema, "Accorder une Faveur");
nommerEffet(leverLaRuineSchema, "Lever la ruine d’une colonie");
nommerEffet(leverLeBlocusSchema, "Lever le blocus d’un port");
nommerEffet(changerLeCoffreSchema, "Changer la réserve de la compagnie");
nommerEffet(franchirLaGardeSchema, "Franchir la garde d’un site");
nommerEffet(engendrerSchema, "Tirer un générateur");
nommerEffet(intriguerSchema, "Intriguer");
nommerEffet(engagerAGagesSchema, "Engager à gages");
nommerEffet(effectOpDeSceneSchema, "Effets mécaniques");
nommerEffet(zoneBlastSchema, "Souffle de zone");
nommerEffet(fallSchema, "Chute");
nommerEffet(inflictDiseaseSchema, "Infliger une maladie");
nommerEffet(inflictHungerSchema, "Imposer la Faim");
nommerEffet(inflictThirstSchema, "Imposer la Soif");
nommerEffet(exposureNightSchema, "Exposition au froid ou à la chaleur");
nommerEffet(inflictTraumaSchema, "Infliger une Blessure Critique");
nommerEffet(inflictNightmaresSchema, "Infliger des cauchemars");
nommerEffet(ambitionLostSchema, "Ambition anéantie");
nommerEffet(inflictPsychologySchema, "Peur ou Terreur");
nommerEffet(corruptionExposureSchema, "Influence corruptrice");
nommerEffet(giveSinSchema, "Points de Péché");
nommerEffet(waterExposureSchema, "Exposition à l’eau souillée");
nommerEffet(restSchema, "Repos");
nommerEffet(interludeSchema, "Entre deux aventures");
nommerEffet(confierUneActiviteSchema, "Confier une Activité");
nommerEffet(seFaireAiderSchema, "Se faire aider à une Activité");
nommerEffet(setTimeSchema, "Régler l’heure");
nommerEffet(delayedEffectSchema, "Effet différé");
nommerEffet(transitionSchema, "Transition de scène");
nommerEffet(transitionBackSchema, "Retour à la scène précédente");
nommerEffet(openWorldMapSchema, "Ouvrir la carte du monde");
nommerEffet(setVesselSchema, "Doter le groupe d’un navire");
nommerEffet(adjustVesselSchema, "Ajuster le navire");
nommerEffet(leaveVesselSchema, "Quitter le navire");
nommerEffet(startCombatSchema, "Démarrer un combat");
nommerEffet(changerDeBlocSchema, "Nouer ou rompre une alliance");
nommerEffet(startPursuitSchema, "Poursuite terrestre");
nommerEffet(startMassBattleSchema, "Combat de masse");
nommerEffet(openMerchantSchema, "Ouvrir une boutique");
nommerEffet(ouvrirLEtablissementSchema, "Ouvrir un établissement du lieu");
nommerEffet(offrirDesRecruesSchema, "Offrir des recrues");
nommerEffet(developperSchema, "Développer un établissement");
nommerEffet(batirSchema, "Bâtir un établissement au lieu du groupe");
nommerEffet(recolterSchema, "Récolter des herbes");
nommerEffet(chasserSchema, "Chasser entre deux aventures");
nommerEffet(openPortSchema, "Ouvrir un port");
nommerEffet(openTavernGamesSchema, "Jeux de taverne");
nommerEffet(medicalAidSchema, "Acte de soin payant");
nommerEffet(castSpellSchema, "Incanter un sort ou une prière");
nommerEffet(extendedTestSchema, "Test Étendu");
nommerEffet(forceDoorSchema, "Enfoncer une porte");
export function libelleEffet(type: Effect['type']): PlayerText {
  const noms = [...new Set(ouverts([effectSchema], { type }).map(nomDeNoeud).map(n => n?.label).filter((n): n is string => !!n))];
  if (noms.length !== 1) throw new Error('effet sans nom : ' + type);
  return dataLabel(noms[0]);
}

nommerChamps(confierUneActiviteSchema, { type: { label: "type" }, activite: { label: "Activité" }, executant: { label: "exécutant" }, target: { label: "cible désignée" }, revers: { label: "revers" } });
nommerChamps(seFaireAiderSchema, { type: { label: "type" }, carriere: { label: "carrière" }, aide: { label: "aide" } });
nommerChamps(delayedEffectSchema, { type: { label: "type"  }, flow: { label: "enchaînement", transparent: true }, cancelFlag: { label: "drapeau d’annulation" , texte: { regime: "technique"} }, auProchainInterlude: { label: "à l’ouverture de l’interlude suivant" }, ...scheduleMeta });
nommerChamps(petitePriereSchema, { type: { label: "type"  }, heroId: { label: "héros" , texte: { regime: "technique"} }, reward: { label: "récompense" } });
