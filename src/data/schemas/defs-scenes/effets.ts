import { libelleDeValeur, metaDesChamps, nommerChamps, nommerNoeud, nomDeNoeud } from '../grammaire/meta';
/**
 * EFFETS DE SCÈNE — les variantes de l'union `Effect` en zod, plus le `Flow` de scène (`Flow<Effect>`).
 * Avec la feuille `ops` (`EffectOp`, possédée par le moteur), l'union porte le compte de membres
 * du doc généré `docs/campagne-effects.md`. C'est la DÉFINITION : l'union `Effect`
 * ci-dessous compose ses variantes par `z.infer` ; seules les cinq variantes qui portent un `Flow`
 * (`delayedEffect`, `petitePriere`, `setObjective`, `confierUneActivite`, `seFaireAider`) gardent un corps manuscrit, parce qu'`Effect` et `Flow<Effect>` sont MUTUELLEMENT récursifs et
 * qu'une récursion mutuelle en deux `discriminatedUnion` inférés ne compile pas (TS7022) : le
 * montage qui tient est `z.ZodType<T> = z.lazy(…)`, où le type manuscrit est l'ANNOTATION.
 *
 * Le `flowSchema` de la grammaire (`grammaire/mecanique/opsRecursives.ts`) reste `Flow<EffectOp>` : sa feuille
 * `do` est la seule op mécanique. `sceneFlowSchema` ci-dessous est le MÊME arbre, produit par la
 * fabrique `arbreDeFlow` de la grammaire, paramétré sur l'union `Effect` complète
 * (transition/dialogue/combat…) et sur `conditionSchema` : aucune structure n'est recopiée. Sa feuille `ops` est
 * celle de la famille `REGIMES_DE_SCENE`, que le handler `ops` du noyau joue. #5650 #5663
 */
import { champsDeCible, cibleDesigneeSchema, cibleUnique, CIBLE_UNIQUE, META_DE_CIBLE, type CibleDesignee } from '../grammaire/cibleDesignee';
import { z } from 'zod';
import { tableTotale } from '../../../lib/tableTotale';
import { AVAILABILITIES } from '../../../engine/types';
import { scenesSansRencontre } from '../../../engine/massBattle';
import { avecApparenceDObjetDonne, objetDonneSpecialisableSchema } from '../grammaire/valeurs/objets';
import { favorLevelSchema } from '../grammaire/valeurs/recolte';
import { jourDuCalendrierSchema } from '../grammaire/valeurs/plages';
import { roleDansLaPoursuiteSchema } from '../grammaire/valeurs/poursuite';
import { ouverts } from '../grammaire/descente';
import { controlerSousPortee, listeCle } from '../grammaire/collection-cle';
import { estObjet } from '../../../lib/objet.mjs';
import { listeSansCle } from '../grammaire/liste-sans-cle';
import { champsDeLIntrigue, controleDeLaMethode, META_DE_L_INTRIGUE, type DefinitionDIntrigue } from '../grammaire/intrigue';
import { conditionCondCtxSchema } from '../grammaire/campagne';
import { champAdapteDe, champsProse, proseNommee } from '../grammaire/prose';
import {
  availabilitySchema,
  enumNomme,
  exposureLevelSchema,
  natureDInfluenceSchema,
  qualiteDeReposSchema,
  sujetDeNouvelleSchema,
} from '../grammaire/valeurs/enums';
import { cell2Schema } from '../grammaire/valeurs/plan';
import { desDesEtapesSchema, difficultySchema } from '../grammaire/valeurs/difficulte';
import { hitLocationSchema } from '../grammaire/valeurs/armure';
import { moneyPartialSchema } from '../grammaire/valeurs/monnaie';
import { arbreDeFlow } from '../grammaire/mecanique/fabrique';
import { conditionSchema } from '../grammaire/mecanique/conditions';
import {
  controleDesMethodesDIntrigue,
  rangeeDeMethodeSchema,
  controleDuVivreDeCale,
  coutChiffreSchema,
  executantSchema,
  compagnieDeLaPartieSchema,
  montantSansTirageSchema,
  porteeDeCotisationSchema,
  refuserLeVivreDuNavire,
} from '../grammaire/mecanique/valeursDOp';
import { effectOpDeSceneSchema, executeesDe, extendedTestSchema } from '../grammaire/mecanique/opsRecursives';
import { testDeSceneSchema, PARTICIPANTS_HORS_DU_TEST } from '../grammaire/mecanique/tests';
import { designerHerosSchema, documentSchema, poserEtatSchema, revealClueSchema } from '../grammaire/campagne';
import {
  idDActeur,
  idDe,
  raffinementDeCatalogue,
  recordDIds,
  ref,
  refs,
  refOuSpec,
  refTypee,
  affinerAvecCatalogues,
  specDe,
} from '../grammaire/ref';
import { entreeDe } from '../catalogue/catalogue';
import { fautesDesDesImposes } from '../catalogue/effectTables';
import { typeDePossessionSchema } from '../grammaire/reference';
import { graviteSchema } from '../grammaire/justice';
import { LIEUX_DU_PROJET } from '../grammaire/route';
import {
  customStatblockSchema,
  DIALOGUES_DE_LA_SCENE,
  ENTITES_DE_LA_SCENE,
  MARCHANDS_DE_LA_SCENE,
  offreDeTaverneSchema,
  PERSONNAGES_DE_LA_SCENE,
  ptSchema,
  RENCONTRES_DE_LA_SCENE,
  SCENES_DU_PROJET,
} from './communs';
import { wallSideSchema } from '../grammaire/arete';
import { idDeLieuSchema, idDEtablissementSchema, refDeLieuSchema } from '../grammaire/lieu';
import type { IdDeLieu } from '../../../lib/idDeLieu';
import { tenantDeFactionSchema } from '../grammaire/faction';
import { waterAppliesToSchema } from '../defs/voyage/water-exposure';
import { participantsHorsDeLeurTest, type EffectOp, type Flow as CoreFlow } from '../../../engine/flowCore';
import type { ScheduleSpec } from '../../../engine/clock';
import type { ActeDuCorps } from '../../../engine/healing';
import { dataLabel } from '../dataLabel';
import type { PlayerText } from '../../../i18n/playerText';

// ── Vocabulaire des effets ──────────────────────────────────────────────────────────────────────

/** `DayPhaseId` (`engine/clock.ts`) — phases d'AFFICHAGE de la journée. */
export const dayPhaseIdSchema = z.enum(['aube', 'matin', 'midi', 'apresmidi', 'crepuscule', 'soir', 'nuit']);
/** Cible d'un effet de scène : tout le groupe, ou UN héros (`heroId`, défaut le premier). */
export const effectTargetSchema = z.enum(['groupe', 'heros']);
/** Statbloc custom d'éditeur d'un vivant : le snapshot EST son identité. */
const statblocDeVivantSchema = nommerChamps(z.strictObject({ custom: customStatblockSchema }), { custom: { label: "profil personnalisé" } });
/** Source de `LivingRef` (`engine/possession.ts`) : le bestiaire (édition Codex vivante) OU un statbloc custom. */
export const livingRefSchema: z.ZodType<{ id: string } | z.infer<typeof statblocDeVivantSchema>> = z.union([ref('creature'), statblocDeVivantSchema]);
/** `WaterExposureMode` (`src/data/index.ts`) — `MSRC 16` : boire, ou être immergé. MÊME vocabulaire
 *  que `waterExposure.modificateurs[].appliesTo` : la const NOMMÉE du def de règle est partagée (#1694). */
export const waterExposureModeSchema = waterAppliesToSchema;
/** `CrewHire` (`engine/crewMorale.ts`) — un rôle d'équipage salarié et son effectif. */
export const crewHireSchema = nommerChamps(z.strictObject({ role: idDe('crewRole', undefined, { nue: true }), count: z.number() }), { role: { label: "rôle" , texte: { regime: "technique"} }, count: { label: "nombre" } });
/** LDB 15 l.94. */
export const pursuitPolicySchema = nommerChamps(z.strictObject({
  sacrifice: z.enum(['jamais', 'toujours', 'si-ecart']).optional(),
  /** LDB 15 l.94. */
  ecartM: z.number().optional(),
  arret: z.enum(['le-plus-lent', 'aucun']).optional(),
  /** LDB 15 l.94. */
  prioritaires: z.array(z.string()).optional(),
}), { sacrifice: { label: "sacrifice"  }, ecartM: { label: "écart de Mouvement" }, arret: { label: "arrêt"  }, prioritaires: { label: "cibles prioritaires" , texte: { regime: "technique"} } });
/** ADE II 8. */
const scenesDeBatailleSchema: z.ZodType<string[], string[]> = refs('sceneDeBataille');

export const massBattleSpecSchema = proseNommee(nommerChamps(affinerAvecCatalogues(z.strictObject({
  nomDesAllies: z.string().optional(),
  nomDesEnnemis: z.string().optional(),
  puissanceAlliee: z.number(),
  puissanceEnnemie: z.number(),
  /** ADE II 8 l.124. */
  plannedRounds: z.number().optional(),
  /** ADE II 8 l.128. */
  scenes: scenesDeBatailleSchema.optional(),
  /** ADE II 8 l.128. */
  situations: z.array(scenesDeBatailleSchema).optional(),
  situationSize: z.number().optional(),
  /** Rencontres de la scène à démarrer pour les Scènes de COMBAT/MENACE (par id de Scène). */
  sceneEncounters: recordDIds('sceneDeBataille', ref(RENCONTRES_DE_LA_SCENE)).optional(),
  /** ADE II 8 l.81. */
  modificateurAllie: z.number().optional(),
}), (lire) => {
  const cat = lire.catalogueLu('activities.json');
  // #6861
  return ({ scenes, situations, sceneEncounters }, ctx) => {
    for (const [chemin, ids] of [[['scenes'], scenes ?? []], ...(situations ?? []).map((s, i) => [['situations', i], s] as const)] as const)
      for (const id of scenesSansRencontre(ids, sceneEncounters, cat()))
        ctx.addIssue({ code: 'custom', path: [...chemin], message: `La Scène de combat « ${id} », offerte ou imposée par une Scène offerte, n’a aucune rencontre désignée (« sceneEncounters »).` });
  };
}), { nomDesAllies: { label: "nom des alliés" , texte: { regime: "designation"} }, nomDesEnnemis: { label: "nom des ennemis" , texte: { regime: "designation"} }, puissanceAlliee: { label: "puissance alliée" }, puissanceEnnemie: { label: "puissance ennemie" }, plannedRounds: { label: "Rounds prévus" }, scenes: { label: "Scènes" , texte: { regime: "technique"} }, situations: { label: "situations" , texte: { regime: "technique"} }, situationSize: { label: "taille de situation" }, sceneEncounters: { label: "rencontres de scène" , texte: { regime: "technique"} }, modificateurAllie: { label: "modificateur allié" } }), 'massBattle.terrain');

/** `ScheduleSpec` (`engine/clock.ts`) — échéance d'horloge, résolue par `scheduleAt` (source unique
 *  de `delayedEffect` ET `setObjective`). Étalée en SHAPE : `DelayedEffect` (manuscrit, ci-dessous) la
 *  porte en INTERSECTION `& ScheduleSpec`. */
export const scheduleMeta = { afterMinutes: { label: 'délai en minutes' }, afterDays: { label: 'délai en jours' }, atDate: { label: 'date' }, atHour: { label: 'heure' }, atMinute: { label: 'minute' } };
export const scheduleShape = {
  afterMinutes: z.number().optional(),
  /** Dans N jours (à partir d'AUJOURD'HUI), à l'heure `atHour:atMinute` (défaut minuit). */
  afterDays: z.number().optional(),
  /** Date impériale ABSOLUE (année défaut = année courante de la partie). */
  atDate: nommerChamps(z
    .strictObject({
      annee: z.number().optional(),
      jour: jourDuCalendrierSchema,
      heure: z.number().optional(),
      minute: z.number().optional(),
    }), { annee: { label: "année" }, jour: { label: "jour" }, heure: { label: "heure" }, minute: { label: "minute" } })
    .optional(),
  atHour: z.number().optional(),
  atMinute: z.number().optional(),
} as const;

// ── Les variantes ───────────────────────────────────────────────────────────────────────────────

export const setFlagSchema = nommerChamps(z.strictObject({ type: z.literal('setFlag'), flag: z.string(), value: z.boolean().optional(), ...champsDeCible }).refine(cibleUnique, CIBLE_UNIQUE), { type: { label: "type"  }, flag: { label: "drapeau" , hint: 'Suivi de « : » et de la clé de la cible désignée, quand il en porte une', texte: { regime: "technique"} }, value: { label: "valeur" }, ...META_DE_CIBLE });

/** Pose les étapes que son porteur n'a pas franchies de l'Ambition `ambitionId` du catalogue du paquet
 *  (`narratif.ambitions`), chacune un objectif de la pile : une Ambition personnelle au héros `heroId`, par défaut le porteur du Flow, sinon le premier ; une Ambition
 *  de groupe au porteur du Flow de ce héros (`porteurDuFlow`), la partie pour le groupe. `ambitionQuittee`, qu'elle précise ou
 *  remplace, sort de la pile sans échec. MyEdO/game#7019 ; MyEdO/game#7020 ; MyEdO/game#7827 */
export const poserAmbitionSchema = nommerChamps(z.strictObject({ type: z.literal('poserAmbition'), ambitionId: z.string(), ambitionQuittee: z.string().optional(), heroId: z.string().optional() }), { type: { label: "type"  }, ambitionId: { label: "Ambition" , texte: { regime: "technique"} }, ambitionQuittee: { label: "Ambition qu’elle remplace" , texte: { regime: "technique"} }, heroId: { label: "héros" , texte: { regime: "technique"} } });

/** Solde un objectif du porteur du Flow (`porteurDuFlow`), la partie pour le groupe : celui d'`id`, ou tous les siens si
 *  absent ; ceux d'un autre porteur restent. MyEdO/game#7017 ; MyEdO/game#7105 */
export const clearObjectiveSchema = nommerChamps(z.strictObject({ type: z.literal('clearObjective'), id: z.string().optional() }), { type: { label: "type"  }, id: { label: "identifiant" , texte: { regime: "technique"} } });

/** Donne un objet à un héros (défaut : le premier). `objet` désigne un objet à stats de la campagne
 *  (`narratif.objets`) ou du catalogue ; `custom` = objet HORS-base (nom libre — trinket/quête) sans
 *  stats. L'objet arrive NON équipé. Champs MAGIQUES optionnels (butin/quête) : `qualities` AJOUTÉES
 *  (Atout/Défaut), `identified: false` : l'objet arrive non identifié (ADE II 04 l.43-52), `teinte` = recoloration. */
export const giveTrappingSchema = nommerChamps(avecApparenceDObjetDonne(z.strictObject({
  type: z.literal('giveTrapping'),
  objet: objetDonneSpecialisableSchema.optional(),
  /** Unités du lot donné (`ItemInstance.qty`). */
  count: z.number().int().positive().optional(),
  custom: z.string().optional(),
  /** ADE II 04 l.420 ; VDM 12 l.63-65 */
  langue: specDe('skill', 'langue').optional(),
  heroId: z.string().optional(),
  qualities: z.array(idDe('quality', undefined, { nue: true })).optional(),
  identified: z.literal(false).optional(),
  qualitesSues: z.array(idDe('quality', undefined, { nue: true })).optional(),
  teinte: ref('material', undefined, 'objet').optional(),
  appearance: ref('apparence').optional(),
  /** Le contenu qu'écrit l'auteur d'un grimoire (`ItemInstance.sortsEcrits`). VDM 12 l.643-651 */
  sortsEcrits: refs('spell', { min: 1 }).optional(),
  /** Aura détectée / Détection déjà tentée / jour de la
   *  dernière Évaluation ratée — posés par la fenêtre de loot AVANT attribution, propagés sur
   *  l'ItemInstance à la remise. LDB 10 l.332-336 */
  magicKnown: z.boolean().optional(),
  detectTriedBy: z.array(z.string()).optional(),
  appraiseTriedDay: z.number().optional(),
  /** Valeur de marché propre posée sur l'instance (ex. pièces de monstre récoltées, `ZI`). */
  price: moneyPartialSchema.optional(),
  /** ZI 13 l.387-393 */
  recolte: enumNomme({ fraiche: 'Fraîche', conservee: 'Conservée' }).optional(),
})), { type: { label: "type"  }, objet: { label: "objet" }, count: { label: "quantité" }, custom: { label: "profil personnalisé" , texte: { regime: "designation"} }, langue: { label: "langue de l’écrit", texte: { regime: 'technique' }, hint: "Langue de CET exemplaire quand ce n’est pas celle de sa fiche" }, heroId: { label: "héros" , texte: { regime: "technique"} }, qualities: { label: "qualités" , texte: { regime: "technique"} }, identified: { label: "identifié", hint: "Ne se pose qu’à « faux » : l’objet arrive non identifié ; retirer le champ le donne identifié" }, qualitesSues: { label: "qualités sues", hint: "Celles que le groupe connaît d’un objet non identifié", texte: { regime: "technique"} }, appearance: { label: "apparence" }, sortsEcrits: { label: "Sorts du grimoire", hint: "Absent : le contenu se tire à la naissance du livre", texte: { regime: "technique" } }, teinte: { label: "teinte", texte: { regime: 'technique', usage: 'couleurs de la palette de rendu' } }, magicKnown: { label: "magie connue" }, detectTriedBy: { label: "détection tentée par", texte: { regime: "technique"} }, appraiseTriedDay: { label: "jour de la dernière évaluation" }, price: { label: "prix" }, recolte: { label: "récoltée sur une dépouille", hint: "Son âge court du don" } });

/** La chance, en pour cent, que décide un d100 d'un don (`givePossession`). ADE3 69 l.7-11 */
const chanceDuDonSchema = z.number().int().min(1).max(99);

/** Donne une POSSESSION (bête/serviteur/véhicule/navire — le SOCLE POSSESSIONS #615, registre
 *  `GameState.possessions`) à un héros propriétaire (défaut : le héros qui porte le Flow, sinon le premier — même patron
 *  que `giveTrapping.heroId`, §4.3). `ref` : une référence typée du bestiaire ou du catalogue `vehicles.json`, OU le
 *  statbloc custom de `LivingRef` ; `parmi` : les possessions parmi lesquelles la composition de l'Activité choisit `ref`
 *  (`flowDeLActivite`), ou qu'un dé tire (`auHasard`). `chance` : le don n'a lieu qu'à `chance` % ou moins. `jeune` : la
 *  bête est jeune, ou l'est à `chance` % ou moins. ADE3 69 l.5-11 `auLieu` : la possession reste au lieu du groupe.
 *  `fretEnRabais` : chaque Encombrement du fret du lieu dépensé réduit le prix du navire choisi de `parUnite` (`prixDeLaComposition`). Lustria 88 l.33 */
export const givePossessionSchema = nommerChamps(z.strictObject({
  type: z.literal('givePossession'),
  nature: enumNomme({ bete: 'Bête', serviteur: 'Serviteur', vehicule: 'Véhicule', navire: 'Navire' }),
  ref: z.union([nommerNoeud(refTypee(typeDePossessionSchema), { label: 'Créature ou véhicule' }), statblocDeVivantSchema]).optional(),
  parmi: listeCle(nommerNoeud(refTypee(typeDePossessionSchema), { label: 'Créature ou véhicule' }), 'id', { min: { taille: 1, message: 'aucune possession : le don en offre au moins une.' } }).optional(),
  auHasard: z.literal(true).optional(),
  chance: chanceDuDonSchema.optional(),
  jeune: z.union([
    nommerNoeud(z.literal(true), { nom: 'toujours', label: 'toujours jeune' }),
    nommerChamps(z.strictObject({ chance: chanceDuDonSchema }), { chance: { label: 'chance, en pour cent' } }, { label: 'jeune au dé' }),
  ]).optional(),
  heroId: z.string().optional(),
  auLieu: z.literal(true).optional(),
  fretEnRabais: nommerChamps(z.strictObject({ cargo: ref('cargo'), parUnite: moneyPartialSchema }), { cargo: { label: "fret" }, parUnite: { label: "rabais par Encombrement" } }).optional(),
}).superRefine((v, ctx) => {
  if ((v.ref === undefined) === (v.parmi === undefined)) ctx.addIssue({ code: 'custom', message: 'givePossession : exactement l’un de `ref` ou `parmi`', path: v.ref ? ['parmi'] : ['ref'] });
  if (v.auHasard && v.parmi === undefined) ctx.addIssue({ code: 'custom', message: 'givePossession : `auHasard` tire une possession de `parmi`', path: ['auHasard'] });
  if (v.jeune !== undefined && v.nature !== 'bete') ctx.addIssue({ code: 'custom', message: 'givePossession : `jeune` ne se dit que d’une bête', path: ['jeune'] });
  if (v.fretEnRabais !== undefined && (v.parmi === undefined || v.auHasard || v.nature !== 'navire')) ctx.addIssue({ code: 'custom', message: 'givePossession : `fretEnRabais` réduit le prix du navire que choisit la composition (`parmi`)', path: ['fretEnRabais'] });
}), { type: { label: "type"  }, nature: { label: "nature"  }, ref: { label: "référence" }, parmi: { label: "au choix parmi" }, auHasard: { label: "tirée au hasard" }, chance: { label: "chance, en pour cent" }, jeune: { label: "jeune" }, heroId: { label: "héros" , texte: { regime: "technique"} }, auLieu: { label: "au lieu du groupe" }, fretEnRabais: { label: "fret en rabais" } });

/** La rencontre d'un `startCombat` : jamais une rencontre à `adversaire`, que seule l'entrée en scène lance, en nommant son
 *  camp adverse. #5252 */
const rencontreDeStartCombat = controlerSousPortee(ref(RENCONTRES_DE_LA_SCENE), RENCONTRES_DE_LA_SCENE, (valeur, entree) => {
  const id = typeof valeur.id === 'string' ? valeur.id : undefined;
  const rencontre = id === undefined ? undefined : entree(id);
  return estObjet(rencontre) && rencontre.adversaire !== undefined
    ? [{ path: ['id'], message: `la rencontre « ${id} » attend un camp adverse (adversaire) : elle s’ouvre à l’entrée en scène, qui le nomme, jamais par un effet « startCombat ».` }]
    : [];
});

export const startCombatSchema = nommerChamps(z.strictObject({ type: z.literal('startCombat'), encounter: rencontreDeStartCombat }), { type: { label: "type"  }, encounter: { label: "rencontre" , texte: { regime: "technique"} } });

/** Combat de masse / Puissance de Bataille : ouvre l'écran de bataille sur le
 *  `MassBattleSpec` AUTHORÉ (armées, Rounds prévus, situations de Scènes par Round, rencontres des
 *  Scènes de combat, modificateur permanent). Appliqué par le store `amorcerLaBataille` (noyau/massBattleFlow). ADE II 8 */
export const startMassBattleSchema = nommerChamps(z.strictObject({ type: z.literal('startMassBattle'), battle: massBattleSpecSchema }), { type: { label: "type"  }, battle: { label: "bataille" } });

export const transitionSchema = nommerChamps(z.strictObject({ type: z.literal('transition'), scene: ref(SCENES_DU_PROJET), entry: z.string().optional() }), { type: { label: "type"  }, scene: { label: "scène" , texte: { regime: "technique"} }, entry: { label: "entrée" , texte: { regime: "technique"} } });

/** Retour à la scène précédente (sortie d'intérieur), à la case d'entrée. */
export const transitionBackSchema = nommerChamps(z.strictObject({ type: z.literal('transitionBack') }), { type: { label: "type"  } });

/** Ouvre le dialogue scripté `dialogue`. `speakerId` (optionnel) désigne une `SceneEntity` de la
 *  scène courante → son PORTRAIT et son NOM (label) pour toute la session de dialogue, tant qu'un
 *  nœud ne porte pas son propre `speakerId` (cf. `DialogueNode.speakerId`). */
export const startDialogueSchema = nommerChamps(z.strictObject({
  type: z.literal('startDialogue'),
  dialogue: ref(DIALOGUES_DE_LA_SCENE),
  speakerId: ref(PERSONNAGES_DE_LA_SCENE).optional(),
}), { type: { label: "type"  }, dialogue: { label: "dialogue" , texte: { regime: "technique"} }, speakerId: { label: "locuteur" , texte: { regime: "technique"} } });

/** Ligne de journal : `descRef` (verbatim) ⊕ `adapteDe` (`grammaire/prose.ts`) ; sous `nouvelles`, dans une partie à tours de campagne, ce que son
 *  porteur apprend du monde sur ces sujets, une nouvelle, et une de plus par DR sous `uneParDR`. LDB 23 l.110-126 ; CRB 048 l.180-182 ; MyEdO/game#7875 */
export const journalSchema = proseNommee(nommerChamps(z.strictObject({
  type: z.literal('journal'),
  nouvelles: listeSansCle(z.array(sujetDeNouvelleSchema).min(1)).optional(),
  uneParDR: z.literal(true).optional(),
}), { type: { label: "type"  }, nouvelles: { label: 'nouvelles apprises' }, uneParDR: { label: 'une nouvelle de plus par DR' } }), 'journal.desc');

/** Écarte un indice comme fausse piste (barré, relisible au carnet) — mécanique MAISON (#670). */
export const discreditClueSchema = nommerChamps(z.strictObject({ type: z.literal('discreditClue'), indiceId: z.string() }), { type: { label: "type"  }, indiceId: { label: "indice" , texte: { regime: "technique"} } });

/** Enfoncer une PORTE/objet à PLUSIEURS (`EDO Appendice 2`) : objet (BE = Bonus d'Endurance, B =
 *  Blessures) ; chaque héros frappe (Bagarre, dégâts = DR + BF − BE). `flag` posé quand l'objet cède. */
export const forceDoorSchema = nommerChamps(z.strictObject({
  type: z.literal('forceDoor'),
  label: z.string(),
  doorBE: z.number(),
  doorB: z.number(),
  flag: z.string().optional(),
}), { type: { label: "type"  }, label: { label: "libellé" , texte: { regime: "designation"} }, doorBE: { label: "Bonus d’Endurance de la porte" }, doorB: { label: "Blessures de la porte" }, flag: { label: "drapeau" , texte: { regime: "technique"} } });

/** Règle l'horloge par SAUT EN AVANT (le temps ne recule jamais) : soit sur une `phase` de la
 *  journée (« passe à l'aube/…/nuit »), soit sur une heure précise (`hour`[`:minute`]) — jamais les
 *  deux, jamais aucune des deux. Le XOR est porté ici : `minute` n'a de sens qu'avec `hour`. */
export const setTimeSchema = nommerChamps(z
  .strictObject({
    type: z.literal('setTime'),
    phase: dayPhaseIdSchema.optional(),
    heure: z.number().optional(),
    minute: z.number().optional(),
  })
  .superRefine((v, ctx) => {
    const parPhase = v.phase !== undefined;
    const parHeure = v.heure !== undefined;
    if (parPhase === parHeure) {
      ctx.addIssue({
        code: 'custom',
        message: "setTime : exactement l'un de `phase` ou `hour` (jamais les deux, jamais aucun)",
        path: parPhase ? ['heure'] : ['phase'],
      });
    }
    if (v.minute !== undefined && !parHeure) {
      ctx.addIssue({ code: 'custom', message: 'setTime : `minute` ne se pose qu\'avec `hour`', path: ['minute'] });
    }
  }), { type: { label: "type"  }, phase: { label: "phase"  }, heure: { label: "heure" }, minute: { label: "minute" } });

/** Ouvre la boutique d'un marchand de la scène (`MARCHANDS_DE_LA_SCENE`) — permet d'inclure le Marchand dans un
 *  dialogue (ex. choix « Montrez-moi vos marchandises »). #2 */
export const openMerchantSchema = nommerChamps(z.strictObject({ type: z.literal('openMerchant'), entityId: ref(MARCHANDS_DE_LA_SCENE) }), { type: { label: "type"  }, entityId: { label: "entité" , texte: { regime: "technique"} } });

/** Ouvre l'écran `ecran` de l'établissement `etablissement` du lieu où se tient la compagnie `compagnie`, par défaut celle
 *  du groupe (`servicesDuLieu`). L'offre d'un établissement l'écrit sans `etablissement` ni `compagnie`, que sa prise
 *  remplit (`avecLEtablissement`) ; ailleurs, `etablissement` est exigé (`EFFECT_HANDLERS.ouvrirLEtablissement.refs`).
 *  `difficulty` : celle du Test de Ragot de l'écran `rumeurs` (TAV 21-23).
 *  `docs/plans/2026-12-01-lieu-unique.md` § 7.4 ; #5477 */
export const ouvrirLEtablissementSchema = nommerChamps(z.strictObject({
  type: z.literal('ouvrirLEtablissement'),
  ecran: enumNomme({ repos: 'Repos', rumeurs: 'Rumeurs', boutique: 'Boutique', marche: 'Marché', port: 'Port' }),
  etablissement: ref(idDEtablissementSchema).optional(),
  compagnie: compagnieDeLaPartieSchema.optional(),
  difficulty: difficultySchema.optional(),
}).superRefine(({ ecran, difficulty }, ctx) => {
  if (difficulty !== undefined && ecran !== 'rumeurs') ctx.addIssue({ code: 'custom', path: ['difficulty'], message: 'ouvrirLEtablissement : « difficulty » est celle du Test de Ragot, à l’écran « rumeurs » seul.' });
}), { type: { label: "type"  }, ecran: { label: "écran" }, etablissement: { label: "établissement" , texte: { regime: "technique"} }, compagnie: { label: "compagnie" }, difficulty: { label: "difficulté", hint: "Celle du Test de Ragot, à l’écran « Rumeurs » ; absente, celle de l’Activité" } });

/** Présente au groupe, au lieu où il se tient, les recrues du profil `profil` que le jeu déclare (`ProfilsDeCompagnie`),
 *  réunies sous le nom `label`, qu'il engage à gages (`offrirDesRecrues`, `noyau/piloteDesCompagnies.ts`). LDB 75 l.5 ;
 *  MyEdO/game#5215 */
export const offrirDesRecruesSchema = nommerChamps(z.strictObject({
  type: z.literal('offrirDesRecrues'),
  profil: z.string(),
  label: z.string(),
}), { type: { label: "type"  }, profil: { label: "profil" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} } });

/** Ce que des héros investissent dans l'Entreprise que bâtit ou développe un Effet : leurs apports, en sous de cuivre, par
 *  héros, le créancier qui prête le reste du coût du niveau, et la Compétence de l'atelier qu'il ouvre
 *  (`entrepriseInvestie`, `noyau/entreprises.ts`). Seule la
 *  composition de l'interlude le pose (`flowDeLActivite`), sur l'Effet qu'elle réécrit. ADE3 06 l.24 ; ADE3 08 l.7 ;
 *  ADE3 11 l.19 */
const entrepriseDeLEffetSchema = nommerChamps(z.strictObject({
  apports: z.record(z.string().min(1), z.number().int().min(0)),
  creancier: z.string().min(1).optional(),
  skill: refOuSpec('skill').optional(),
}), { apports: { label: "apports", texte: { regime: "technique" } }, creancier: { label: "créancier", texte: { regime: "designation" } }, skill: { label: "Compétence de l’atelier", texte: { regime: "technique" } } });

/** Monte d'un niveau l'établissement `cible`, sur le prérequis du niveau suivant de sa sorte, sans rien payer : l'offre qui
 *  le développe en a payé le coût (`placeServices`). L'Activité qui développe une Entreprise l'écrit sans `cible`, que sa
 *  prise remplit avec les apports de sa composition (`entreprise`, `flowDeLActivite`) et la Source que relève au choix le
 *  niveau atteint (`releve`) ; celle qui développe l'établissement de la sorte `sorte` que tient son preneur l'écrit sans
 *  `cible` non plus ; ailleurs, `cible` est exigée (`EFFECT_HANDLERS.developper.refs`).
 *  `docs/plans/2026-12-01-lieu-unique.md` § 3.3, § 3.6 ; ADE3 06 l.46 ; ADE3 08 l.5 ; DSLF 059 l.13 */
export const developperSchema = nommerChamps(z.strictObject({
  type: z.literal('developper'),
  target: refDeLieuSchema.optional(),
  sorte: ref('serviceDeLieu').optional(),
  entreprise: entrepriseDeLEffetSchema.optional(),
  releve: nommerChamps(z.strictObject({ source: z.string().min(1) }), { source: { label: "Source de revenu", texte: { regime: "technique" } } }).optional(),
}).superRefine((v, ctx) => {
  if (v.sorte && v.target) ctx.addIssue({ code: 'custom', message: 'developper : `cible` ou `sorte`, jamais les deux', path: ['sorte'] });
  if (v.entreprise && !v.target) ctx.addIssue({ code: 'custom', message: 'developper : `entreprise` ne se pose qu’avec la `cible` que la prise remplit', path: ['entreprise'] });
  if (v.releve && !v.target) ctx.addIssue({ code: 'custom', message: 'developper : `releve` ne se pose qu’avec la `cible` que la prise remplit', path: ['releve'] });
}), { type: { label: "type"  }, target: { label: "établissement" }, sorte: { label: "sorte de l’établissement du héros" }, entreprise: { label: "Entreprise" }, releve: { label: "Source relevée" } });

/** Bâtit au lieu où se tient le groupe un établissement neuf de la sorte `sorte`, au niveau `niveau` (1 sans lui), avec sa Bénédiction
 *  `benediction` et sa divinité `dieu`, sur le prérequis de ce niveau, sans rien payer : la composition de l'interlude en a payé le coût
 *  (`prixDeLaComposition`). Une Activité l'écrit sur les `sortes` que sa composition offre (`sortesABatir`), qui le réécrit
 *  sur la sorte, la Bénédiction et la divinité choisies, et les apports de l'Entreprise qu'il fonde (`entreprise`, `flowDeLActivite`) :
 *  exactement l'un des deux. Lustria 86 l.82 ; Lustria 88 l.39-41 ; ADE3 06 l.20, l.24 ; #6733 ; Salzenmund 65 l.57-66 */
export const batirSchema = nommerChamps(z.strictObject({
  type: z.literal('batir'),
  sortes: refs('serviceDeLieu', { min: 1 }).optional(),
  sorte: ref('serviceDeLieu').optional(),
  niveau: z.number().int().min(1).optional(),
  benediction: ref('spell').optional(),
  dieu: ref('god').optional(),
  entreprise: entrepriseDeLEffetSchema.optional(),
}).superRefine((v, ctx) => {
  if ((v.sortes === undefined) === (v.sorte === undefined)) ctx.addIssue({ code: 'custom', message: 'batir : exactement l’un de `sortes` ou `sorte`', path: v.sorte ? ['sortes'] : ['sorte'] });
  if (v.entreprise && !v.sorte) ctx.addIssue({ code: 'custom', message: 'batir : `entreprise` ne se pose qu’avec la `sorte` que la composition choisit', path: ['entreprise'] });
  if (v.niveau !== undefined && !v.sorte) ctx.addIssue({ code: 'custom', message: 'batir : `niveau` ne se pose qu’avec la `sorte`', path: ['niveau'] });
}), { type: { label: "type"  }, sortes: { label: "sortes", texte: { regime: "technique" } }, sorte: { label: "sorte" }, niveau: { label: "niveau" }, benediction: { label: "Bénédiction" }, dieu: { label: "divinité" }, entreprise: { label: "Entreprise" } });

/** MSRC 04 l.57-70 */
export const recolterSchema = nommerChamps(z.strictObject({
  type: z.literal('recolter'),
  /** MSRC 04 l.65-70 */
  coutEnDR: nommerChamps(
    z.strictObject(tableTotale(AVAILABILITIES, () => z.int().min(1))),
    tableTotale(AVAILABILITIES, (d) => ({ label: libelleDeValeur(availabilitySchema, d) })),
  ),
}), { type: { label: "type"  }, coutEnDR: { label: "coût en DR par Disponibilité" } });

/** Le porteur du Flow enchaîne jusqu'à `tests` Tests de l'Activité `activite`, chacun sur le gibier qu'il choisit avant lui,
 *  et leurs prises s'ajoutent. `terresGardees` : la chasse se fait sur les terres gardées d'un seigneur ; elle n'offre que le petit
 *  gibier et le gibier noble (`gibier.noble`), celui-ci plus facile de `crans`, chaque prise est un délit, et sa `ronde` se
 *  tire après chaque Test tant que le chasseur en répond. DSLF 121 l.13-17 ; DSLF 132 l.87 ; MyEdO/game#7466 */
export const chasserSchema = nommerChamps(z.strictObject({
  type: z.literal('chasser'), activite: ref('activity'), tests: z.int().min(1),
  terresGardees: nommerChamps(z.strictObject({
    crans: z.int().min(1), delit: graviteSchema, delitNoble: graviteSchema, ronde: ref('table', undefined, 'tiree'),
  }), {
    crans: { label: "crans de facilité du gibier noble" }, delit: { label: "délit au petit gibier" }, delitNoble: { label: "délit au gibier noble" },
    ronde: { label: "table de la ronde", hint: "Elle solde le délit quand le chasseur est pris" },
  }).optional(),
}), { type: { label: "type" }, activite: { label: "Activité de chasse" }, tests: { label: "Tests au plus" }, terresGardees: { label: "terres gardées" } });

/** Ouvre le PORT d'un lieu de la carte du monde — SCRIPTÉ (arrivée mise en scène, cinématique
 *  de quête) sur le MÊME chemin que l'accostage en mer (`openPortAt`, noyau/voyageEnMer/journee) : avec profil
 *  de port → relâche à terre en attente de décision (`pendingShoreLeave`) ; sans profil → transition
 *  directe. `lieu` = un lieu de la carte du projet (`LIEUX_DU_PROJET`). MDG 15 l.126-128 */
export const openPortSchema = nommerChamps(z.strictObject({ type: z.literal('openPort'), lieu: ref(LIEUX_DU_PROJET) }), { type: { label: "type"  }, lieu: { label: "lieu" , texte: { regime: "technique"} } });

/** Les actes payants de l'infirmerie, dans l'ordre où elle les présente ; l'acte d'un État nomme son id (`retireParSoins`). */
const acteDeSoinSchema = z.union([enumNomme({
  blessures: 'Soigner les Blessures',
  traumatisme: 'Soigner la déchirure', chirurgie: 'Opérer', reeducation: 'Rééduquer un membre',
  infection: 'Traiter une infection de plaie', maladie: 'Guérir une maladie', incision: 'Inciser',
  aideMedicale: 'Donner l’Aide Médicale',
} satisfies Record<Exclude<ActeDuCorps, 'bandage' | 'remede'>, string>), idDe('etat')]);

/** LDB 75 l.19 */
export const medicalAidSchema = nommerChamps(z.strictObject({
  type: z.literal('medicalAid'),
  acts: z
    .array(nommerChamps(z.strictObject({ act: acteDeSoinSchema, montant: montantSansTirageSchema.optional() }), { act: { label: "acte", texte: { regime: "technique" } }, montant: { label: "tarif" } }))
    .optional(),
  entityId: ref(PERSONNAGES_DE_LA_SCENE),
  portee: porteeDeCotisationSchema.optional(),
}), { type: { label: "type"  }, acts: { label: "actes" }, entityId: { label: "entité" , texte: { regime: "technique"} }, portee: { label: "cotisation des actes" } });

/** LDB 17 l.41 */
export const restoreFortuneSchema = nommerChamps(z.strictObject({ type: z.literal('restoreFortune') }), { type: { label: "type"  } });

/** LDB 18 l.296 ; LDB 66 ; LDB 21 l.95 */
export const restSchema = nommerChamps(z.strictObject({
  type: z.literal('rest'),
  jours: z.number().optional(),
  lodging: z.enum(['auberge', 'maison', 'camp']).optional(),
  qualiteDuRepos: qualiteDeReposSchema.optional(),
}), { type: { label: "type"  }, jours: { label: "jours" }, lodging: { label: "couchage"  }, qualiteDuRepos: { label: "qualité"  } });

/** LDB 21 l.95 */
export const inflictNightmaresSchema = nommerChamps(z.strictObject({ type: z.literal('inflictNightmares'), heroId: z.string().optional() }), { type: { label: "type"  }, heroId: { label: "héros" , texte: { regime: "technique"} } });

/** Une Ambition d'un héros devient irréalisable : `ambitionId`, s'il la porte, échoue et ne s'offre plus à lui ; absente, une
 *  qu'il tient pour lui. ADE II 09 l.21 */
export const ambitionLostSchema = nommerChamps(z.strictObject({ type: z.literal('ambitionLost'), ambitionId: z.string().optional(), heroId: z.string().optional() }), { type: { label: "type"  }, ambitionId: { label: "Ambition" , texte: { regime: "technique"} }, heroId: { label: "héros" , texte: { regime: "technique"} } });

/** LDB 21 l.25-27, l.54-56 */
export const inflictPsychologySchema = nommerChamps(z.strictObject({
  type: z.literal('inflictPsychology'),
  kind: z.enum(['peur', 'terreur']),
  indice: z.number(),
  label: z.string(),
  target: effectTargetSchema.optional(),
  heroId: z.string().optional(),
}), { type: { label: "type"  }, kind: { label: "type"  }, indice: { label: "indice" }, label: { label: "libellé" , texte: { regime: "designation"} }, target: { label: "cible"  }, heroId: { label: "héros" , texte: { regime: "technique"} } });

/** Inflige une Maladie à un héros (défaut : le premier) — nourriture avariée, contact infecté,
 *  morsure… L'auteur choisit la maladie (diseaseDefs()) ; incubation/durée sont tirées à la contraction. LDB 20 */
export const inflictDiseaseSchema = nommerChamps(z.strictObject({
  type: z.literal('inflictDisease'),
  disease: idDe('maladie', undefined, { nue: true }),
  heroId: z.string().optional(),
}), { type: { label: "type"  }, disease: { label: "maladie" , texte: { regime: "technique"} }, heroId: { label: "héros" , texte: { regime: "technique"} } });

/** LDB 18 l.338-343 */
export const inflictHungerSchema = nommerChamps(z.strictObject({
  type: z.literal('inflictHunger'),
  jours: z.number().optional(),
  target: effectTargetSchema.optional(),
  heroId: z.string().optional(),
}), { type: { label: "type"  }, jours: { label: "jours" }, target: { label: "cible"  }, heroId: { label: "héros" , texte: { regime: "technique"} } });

/** LDB 18 l.338-343 */
export const inflictThirstSchema = nommerChamps(z.strictObject({
  type: z.literal('inflictThirst'),
  jours: z.number().optional(),
  target: effectTargetSchema.optional(),
  heroId: z.string().optional(),
}), { type: { label: "type"  }, jours: { label: "jours" }, target: { label: "cible"  }, heroId: { label: "héros" , texte: { regime: "technique"} } });

/** LDB 18 l.326-334 */
export const exposureNightSchema = nommerChamps(z.strictObject({
  type: z.literal('exposureNight'),
  kind: z.enum(['froid', 'chaleur']),
  count: z.number().optional(),
  target: effectTargetSchema.optional(),
  heroId: z.string().optional(),
}), { type: { label: "type"  }, kind: { label: "type"  }, count: { label: "nombre" }, target: { label: "cible"  }, heroId: { label: "héros" , texte: { regime: "technique"} } });

export const inflictTraumaSchema = nommerChamps(z.strictObject({
  type: z.literal('inflictTrauma'),
  trauma: ref('trauma'),
  localisation: hitLocationSchema,
  heroId: z.string().optional(),
}), { type: { label: "type"  }, trauma: { label: "séquelle" }, localisation: { label: "localisation"  }, heroId: { label: "héros" , texte: { regime: "technique"} } });

/** Souffle de ZONE (Lot 3) centré sur une case : tous les combattants à `radius` cases (Chebyshev)
 *  — en combat par position, hors combat le groupe (à partyPos) — subissent les `ops` (vocabulaire
 *  unique `GameOp`, appliquées par `applyOps` cible par cible). Bombe, grenade, piège de zone…
 *  Dégâts BRUTS par défaut (`op:'wounds'` ignore BE+PA) ; mitiger = `{ignoreTB:false, ignoreAP:false}` ;
 *  sans mitigation, `enDegats: true` les offre au Martyr. LDB 43 l.107 */
export const zoneBlastSchema = nommerChamps(z.strictObject({
  type: z.literal('zoneBlast'),
  center: cell2Schema,
  radius: z.number(),
  ops: executeesDe(),
}), { type: { label: "type"  }, center: { label: "centre" }, radius: { label: "rayon" }, ops: { label: "opérations" } });

/** LDB 15 l.80-84 */
export const fallSchema = nommerChamps(z.strictObject({
  type: z.literal('fall'),
  target: effectTargetSchema,
  heroId: z.string().optional(),
  metres: z.number(),
  to: ptSchema.optional(),
}), { type: { label: "type"  }, target: { label: "cible"  }, heroId: { label: "héros" , texte: { regime: "technique"} }, metres: { label: "mètres" }, to: { label: "destination" } });

/** Mise en scène (Lot L) : règle le niveau de LUMIÈRE de la scène (0 = noir, 1 = plein jour) — « les
 *  lumières baissent, le rideau se lève ». Lu par le rendu (overlay d'assombrissement). Générique :
 *  tout intérieur (donjon, salle, théâtre). null implicite = auto (horloge/ambiance) tant qu'aucun setLight. */
export const setLightSchema = nommerChamps(z.strictObject({ type: z.literal('setLight'), niveau: z.number() }), { type: { label: "type"  }, niveau: { label: "niveau" } });

/** Porte dynamique (brouillard de guerre) : ouvre/ferme la porte de l'arête (x,y,side), et/ou RÉVÈLE
 *  une porte secrète (`setDoorRevealed`, `EDO 08 l.404`) — `revealed` s'applique AVANT `open` —, et/ou
 *  pose la marque de TENTATIVE de sa découverte (`attempted`, `setDoorTentee` ; arbitrage #700,
 *  2026-09-29). Une porte fermée bloque vue ET passage. Pour un levier/piège/scripted authored. */
export const setDoorSchema = nommerChamps(z.strictObject({
  type: z.literal('setDoor'),
  x: z.number(),
  y: z.number(),
  side: wallSideSchema,
  z: z.number().optional(),
  open: z.boolean().optional(),
  revealed: z.boolean().optional(),
  attempted: z.boolean().optional(),
}).superRefine((v, ctx) => {
  if (v.open === undefined && v.revealed === undefined && v.attempted === undefined) {
    ctx.addIssue({ code: 'custom', path: ['open'], message: "setDoor : au moins l'un de `open`, `revealed` ou `attempted`" });
  }
}), { type: { label: "type"  }, x: { label: "abscisse" }, y: { label: "ordonnée" }, side: { label: "côté"  }, z: { label: "étage" }, open: { label: "ouvert" }, revealed: { label: "révélé" }, attempted: { label: "tentative effectuée" } });

/** Repositionne (ANIMÉ) ou RETIRE une entité de scène posée — mise en scène scriptée (#701 : fuite,
 *  entrée, disparition d'un figurant). `to` = case cible (repositionnement) ; `remove` = l'entité
 *  quitte la scène (après `to` si fourni = fuite-puis-disparition). Entité introuvable = no-op. */
export const moveEntitySchema = nommerChamps(z.strictObject({
  type: z.literal('moveEntity'),
  id: ref(ENTITES_DE_LA_SCENE),
  to: ptSchema.optional(),
  remove: z.boolean().optional(),
}), { type: { label: "type"  }, id: { label: "identifiant" , texte: { regime: "technique"} }, to: { label: "destination" }, remove: { label: "retirer" } });

/** Le son joué, au registre audio : FORME DE SORTIE déclarée nue (patron `sortSchema`). */
const sonJoueSchema: z.ZodType<string, string> = idDe('son');
/** Son PONCTUEL (cloche de minuit, cri hors-champ…) — id du registre audio (#701). */
export const playSfxSchema = nommerChamps(z.strictObject({ type: z.literal('playSfx'), id: sonJoueSchema }), { type: { label: "type"  }, id: { label: "identifiant" , texte: { regime: "technique"} } });

/** LDB 40 l.25-29, l.36, l.46 */
export const giveSinSchema = nommerChamps(z.strictObject({
  type: z.literal('giveSin'),
  amount: z.number().optional(),
  heroId: z.string().optional(),
}), { type: { label: "type"  }, amount: { label: "quantité" }, heroId: { label: "héros" , texte: { regime: "technique"} } });

/** LDB 19 l.25-75 */
export const corruptionExposureSchema = nommerChamps(z.strictObject({
  type: z.literal('corruptionExposure'),
  niveau: exposureLevelSchema,
  nature: natureDInfluenceSchema,
  heroId: z.string().optional(),
}), { type: { label: "type"  }, niveau: { label: "niveau"  }, nature: { label: "nature de l’Influence" }, heroId: { label: "héros" , texte: { regime: "technique"} } });

/** Exposition HYDRIQUE (`MSRC 16` p.91 — « Maladies transmises par l'eau ») : Test de **Résistance
 *  Intermédiaire (+0)** modifié (tableau 1 « Source d'eau » = `source`, choix d'auteur de la zone
 *  d'eau ; tableau 2 « Blessures et États » DÉRIVÉ du héros, immersion seule) ; raté → d100 « +10
 *  pour chaque DR négatif » → maladie CONTRACTÉE directement (le Test d'exposition EST le test —
 *  jamais un second Test de Contraction). `mode` : `ingestion` (boire de l'eau non bouillie, l.5) /
 *  `immersion` (chute/nage, blessures ouvertes, l.7-9). Cible : `party` ou `hero` (+`heroId`). */
export const waterExposureSchema = nommerChamps(z.strictObject({
  type: z.literal('waterExposure'),
  mode: waterExposureModeSchema,
  source: z.string().optional(),
  target: effectTargetSchema.optional(),
  heroId: z.string().optional(),
}), { type: { label: "type"  }, mode: { label: "mode"  }, source: { label: "source" , texte: { regime: "technique"} }, target: { label: "cible"  }, heroId: { label: "héros" , texte: { regime: "technique"} } });

const sortSchema = ref(idDe('spell', undefined, { nue: true }));

/** LDB 46 l.14-20 */
export const learnSpellSchema = nommerChamps(z.strictObject({
  type: z.literal('learnSpell'),
  spell: sortSchema,
  heroId: z.string().optional(),
}), { type: { label: "type"  }, spell: { label: "sort" }, heroId: { label: "héros" , texte: { regime: "technique"} } });

/** Incantation SCRIPTÉE (#98) : rituel scénique, piège magique, PNJ qui lance à un beat précis (dialogue,
 *  trigger, effet différé). `casterId`/`targetId` = id STABLE d'un combattant (`idDActeur`, #5403) — un combattant EN COMBAT
 *  (`Combatant.id === SceneEntity.id`) ou un héros du GROUPE hors combat (`actorIn`, noyau/combatOrParty) ;
 *  `casterId` désigne aussi, hors rencontre, un personnage de la scène à fiche, hébergé le temps de son
 *  incantation (`EtatDeJeu.pnjsHeberges`), sans bataille ouverte. `targetId` absent = le lanceur (soi/zone). `mode:'jet'`
 *  (défaut) route par le flux d'incantation STANDARD (`castSpell`, cadence-aware ; modale influençable
 *  si le lanceur est piloté par un humain — jamais un jet silencieux). `mode:'forcerLaReussite'` = arbitrage
 *  D'AUTEUR explicite (rituel garanti, sans jet) : le sort réussit à DR = NI et son Flow se joue par le
 *  walker d'acteur, choix et paliers compris (`combat/lancement.lancerLeSortGaranti`) — dérogation VOULUE,
 *  jamais un défaut. */
export const castSpellSchema = nommerChamps(z.strictObject({
  type: z.literal('castSpell'),
  casterId: idDActeur(PERSONNAGES_DE_LA_SCENE),
  spell: sortSchema,
  targetId: idDActeur(PERSONNAGES_DE_LA_SCENE).optional(),
  mode: z.enum(['jet', 'forcerLaReussite']).optional(),
}), { type: { label: "type"  }, casterId: { label: "lanceur" , texte: { regime: "technique"} }, spell: { label: "sort" }, targetId: { label: "cible" , texte: { regime: "technique"} }, mode: { label: "mode"  } });

/** LDB 05 l.793-841 ; LDB 17 l.81 */
export const sessionEndSchema = nommerChamps(z.strictObject({ type: z.literal('sessionEnd') }), { type: { label: "type"  } });

/** CRÉATION DE PERSONNAGE (#83) : ouvre l'assistant de création EXISTANT pour un NOUVEAU héros
 *  (comme le bouton « + » de l'écran Groupe) — un remplaçant scénarisé, un compagnon rejoignant le groupe.
 *  Navigue vers l'écran `creator` (`setEditingHero(null)` + `setScreen('creator')`). */
export const openCharacterCreatorSchema = nommerChamps(z.strictObject({ type: z.literal('openCharacterCreator') }), { type: { label: "type"  } });

/** LDB 22 l.5 ; LDB 23 l.5-19 */
export const interludeSchema = nommerChamps(z.strictObject({ type: z.literal('interlude'), semaines: z.number().optional() }), { type: { label: "type"  }, semaines: { label: "semaines" } });

/** Qui s'engage sans avance ni gages. MyEdO/game#7939 */
const sansGages = { sansGages: z.literal(true).optional() };
const SANS_GAGES = { sansGages: { label: 'sans gages', hint: 'Il suit pour sa part du butin, ou payé par un autre : ni avance ni gages' } };

/** Engage à gages la personne `personne`, l'expert que connaît le preneur (`expert`, `Combatant.expertConnu`) ou le
 *  personnage `entite` de la scène, à son nom, son sexe et son parcours de carrière, et qui la quitte (MyEdO/game#7827), à gages
 *  ou, `sansGages`, sans avance ni gages (MyEdO/game#7939), dans la
 *  compagnie `compagnie`, par défaut celle du porteur du Flow (`porteurDuFlow`), sinon celle du groupe : une semaine d'avance, sa carrière sous l'édition de la partie, un nom
 *  de son espèce ou celui de l'expert ; elle quitte l'établissement que `lieu` désigne. L'offre d'un
 *  établissement l'écrit sans `lieu` ni `compagnie`, que sa prise remplit (`avecLEtablissement`). LDB 75 l.5-7 ;
 *  CRB 101 l.13 ; MyEdO/game#7489 */
export const engagerAGagesSchema = nommerChamps(z.strictObject({
  type: z.literal('engagerAGages'),
  personne: z.union([
    nommerNoeud(nommerChamps(z.strictObject({ ...executantSchema.shape, ...sansGages }), { ...metaDesChamps(executantSchema, { exigees: true }), ...SANS_GAGES }), { label: 'personne' }),
    nommerNoeud(z.literal('expert'), { label: 'expert connu' }),
    nommerNoeud(nommerChamps(z.strictObject({ entite: ref(PERSONNAGES_DE_LA_SCENE), nom: z.string().min(1).optional(), ...sansGages }), { entite: { label: 'personnage', texte: { regime: 'technique' } }, nom: { label: 'nom', hint: 'Le nom sous lequel il s’engage, quand la scène le montre sans', texte: { regime: 'designation' } }, ...SANS_GAGES }), { label: 'personnage de la scène' }),
  ]),
  lieu: refDeLieuSchema.optional(),
  compagnie: compagnieDeLaPartieSchema.optional(),
}), { type: { label: "type" }, personne: { label: "personne", hint: "« expert » : celui que connaît le héros qui joue l’effet" }, lieu: { label: "lieu", hint: "L’établissement que la personne quitte" }, compagnie: { label: "compagnie" } });

/** Lève la ruine annoncée du lieu `lieu` (`EtatDeJeu.ruinesAnnoncees`) : l'aventure qui l'a conjurée. Lustria 87 l.15 */
export const leverLaRuineSchema = nommerChamps(z.strictObject({ type: z.literal('leverLaRuine'), lieu: ref(LIEUX_DU_PROJET) }), { type: { label: "type" }, lieu: { label: "lieu", texte: { regime: "technique" } } });

/** Franchit la garde ou les poursuivants d'un site que tient l'Activité `activite`, vaincus. Lustria 84 l.44-51, 85 l.27-51 ;
 *  MyEdO/game#7442 */
export const franchirLaGardeSchema = nommerChamps(z.strictObject({ type: z.literal('franchirLaGarde'), activite: ref('activity') }), { type: { label: "type" }, activite: { label: "défense ou poursuite" } });

/** Lève le blocus du lieu `lieu` (`EtatDeJeu.blocus`) : l'aventure qui l'a repoussé. Lustria 87 l.75 */
export const leverLeBlocusSchema = nommerChamps(z.strictObject({ type: z.literal('leverLeBlocus'), lieu: ref(LIEUX_DU_PROJET) }), { type: { label: "type" }, lieu: { label: "lieu", texte: { regime: "technique" } } });

/** Change de `nombre` exemplaires de `objet` le coffre (`Compagnie.coffre`) de la compagnie du porteur du Flow, sinon de celle du groupe ; négatif, il
 *  se refuse si elle ne les a pas. MyEdO/game#5215 */
export const changerLeCoffreSchema = nommerChamps(z.strictObject({ type: z.literal('changerLeCoffre'), objet: ref('trapping'), nombre: z.number().int().refine((n) => n !== 0, { message: 'changerLeCoffre : un nombre non nul.' }) }), { type: { label: "type" }, objet: { label: "objet" }, nombre: { label: "nombre", hint: "Négatif : retiré du coffre" } });

/** Un Effet `engendrer` désigne ce que rend son générateur, et rien d'autre : un personnage pour un PNJ, un lieu, facultatif,
 *  pour un établissement, un compagnon pour un tirage qui lie deux héros ; ses dés imposés sont ceux d'étapes du générateur,
 *  dans l'étendue de leur table ; les étapes qu'il relance (`relance`), celles d'un générateur d'établissement.
 *  MyEdO/game#7489 */
const controleDeLaSortieEngendree = raffinementDeCatalogue<{ generateur: { id: string }; entityId?: unknown; lieu?: unknown; avec?: unknown; des?: Readonly<Record<string, number>>; relance?: readonly string[] }>((lire) => {
  const cat = lire.catalogueLu('generateur', 'table', 'especesAleatoires', 'carrieresAleatoires', 'species');
  return ({ generateur, entityId, lieu, avec, des, relance }, ctx) => {
    const gen = entreeDe('generateurs', generateur.id, cat());
    if (!gen) return;
    const dire = (path: string[], message: string) => ctx.addIssue({ code: 'custom', path, message: `engendrer : « ${gen.id} » ${message}` });
    const { genre } = gen.sortie;
    const lie = genre === 'heros' && gen.sortie.avec === true;
    if (genre === 'pnj' && entityId === undefined) dire(['entityId'], 'rend un PNJ, « entityId » nomme le personnage qui le devient');
    if (genre !== 'pnj' && entityId !== undefined) dire(['entityId'], 'ne rend pas un PNJ, « entityId » est refusé');
    if (genre !== 'etablissement' && lieu !== undefined) dire(['lieu'], 'ne rend pas un établissement, « lieu » est refusé');
    if (lie && avec === undefined) dire(['avec'], 'lie deux héros, « avec » nomme le compagnon');
    if (!lie && avec !== undefined) dire(['avec'], 'ne lie pas deux héros, « avec » est refusé');
    if (genre !== 'etablissement' && relance !== undefined) dire(['relance'], 'ne rend pas un établissement, « relance » est refusé');
    for (const [i, id] of (relance ?? []).entries()) if (!gen.etapes.some((e) => e.id === id)) dire(['relance', String(i)], `n’a pas d’étape « ${id} »`);
    for (const { chemin, message } of fautesDesDesImposes(gen, des ?? {}, cat())) ctx.addIssue({ code: 'custom', path: ['des', ...chemin], message });
  };
});

/** Tire les étapes du générateur `generateur` (`generateurs.json`), une à une à la porte des jets, hors celles que `des`
 *  impose, et en écrit la sortie : le personnage `entityId` de la scène devient le PNJ tiré ; une affaire se pose en
 *  objectif, d'id celui du générateur ; un établissement réécrit celui que `lieu` désigne, ou s'ajoute au lieu, par défaut
 *  celui du groupe ; un tirage de héros se garde sur la fiche du porteur, lié au compagnon `avec`. `relance` garde le tirage
 *  de l'établissement et n'en rejette que ces étapes ; l'offre d'un établissement l'écrit sans `lieu`, que sa prise remplit
 *  (`avecLEtablissement`). MyEdO/game#7489 */
export const engendrerSchema = nommerChamps(z.strictObject({
  type: z.literal('engendrer'),
  generateur: ref('generateur'),
  entityId: ref(PERSONNAGES_DE_LA_SCENE).optional(),
  lieu: refDeLieuSchema.optional(),
  avec: z.string().min(1).optional(),
  des: desDesEtapesSchema.optional(),
  relance: z.array(z.string().min(1)).min(1).optional(),
}).check(controleDeLaSortieEngendree), {
  type: { label: "type" }, generateur: { label: "générateur", texte: { regime: "technique" } },
  entityId: { label: "personnage", texte: { regime: "technique" }, hint: "Celui que le générateur réécrit, pour une sortie « PNJ »" },
  lieu: { label: "lieu", hint: "Pour une sortie « Établissement » : le lieu qui le reçoit, ou celui de ses établissements qui le devient ; absent, le lieu du groupe" },
  avec: { label: "compagnon", texte: { regime: "technique" }, hint: "Pour une sortie « Héros » qui lie deux personnages : l’id de l’autre" },
  des: { label: "dés imposés", texte: { regime: "technique" }, hint: "Le dé naturel des étapes que l’auteur fixe ; les autres se tirent" },
  relance: { label: "étapes relancées", texte: { regime: "technique" }, hint: "Pour un établissement déjà tiré : les seules étapes qui se tirent de nouveau, les autres gardent leur dé" },
});

/** Joue l'acte `acte` d'une intrigue ouverte de la compagnie du porteur : celle de l'objectif `objectif`, sinon celle que le
 *  joueur choisit parmi celles qui l'admettent (`noyau/intrigueFlow.ts`). HEPG 51 ; MyEdO/game#7489 */
export const intriguerSchema = nommerChamps(z.strictObject({
  type: z.literal('intriguer'),
  acte: rangeeDeMethodeSchema,
  objectif: z.string().min(1).optional(),
}).check(controleDesMethodesDIntrigue), {
  type: { label: 'type' }, acte: { label: 'acte' },
  objectif: { label: 'objectif', texte: { regime: 'technique' }, hint: 'Celui dont l’intrigue se joue ; vide, le joueur choisit' },
});

/** LDB 23 l.139-153 */
export const grantFavorSchema = proseNommee(nommerChamps(z.strictObject({
  type: z.literal('grantFavor'),
  heroId: z.string().optional(),
  niveau: favorLevelSchema,
  owedTo: z.string(),
}), { type: { label: "type"  }, heroId: { label: "héros" , texte: { regime: "technique"} }, niveau: { label: "niveau"  }, owedTo: { label: "bénéficiaire" , texte: { regime: "designation"} } }), 'grantFavor.desc');

/** `rattrapes` : les ops que subit chaque héros poursuivi que ses poursuivants rejoignent, à la place d'une rencontre.
 *  LDB 15 l.88-108 ; Salzenmund 65 l.66 */
export const startPursuitSchema = nommerChamps(z.strictObject({
  type: z.literal('startPursuit'),
  partyRole: roleDansLaPoursuiteSchema.optional(),
  distance: z.number(),
  escapeAt: z.number().optional(),
  skill: refOuSpec('skill'),
  foes: listeSansCle(z.array(livingRefSchema)),
  encounter: ref(RENCONTRES_DE_LA_SCENE).optional(),
  rattrapes: executeesDe().optional(),
  policy: pursuitPolicySchema.optional(),
}).refine((e) => !e.rattrapes || (e.partyRole !== 'pursuing' && !e.encounter), { path: ['rattrapes'], message: '« rattrapes » vise des héros poursuivis, sans rencontre qui s’ouvre.' }), { type: { label: "type"  }, partyRole: { label: "rôle du groupe"  }, distance: { label: "distance" }, escapeAt: { label: "distance de fuite" }, skill: { label: "Compétence" }, foes: { label: "adversaires" }, encounter: { label: "rencontre" , texte: { regime: "technique"} }, rattrapes: { label: "ce que subit un héros rejoint" }, policy: { label: "décisions de poursuite" } });

/** Ouvre les JEUX DE TAVERNE (`NADJ 16`, option `jeux-de-taverne`) — à poser sur un choix de dialogue
 *  d'aubergiste (« Une partie ? ») ou une entité de taverne. Sans effet si l'option est éteinte. */
export const openTavernGamesSchema = nommerChamps(z.strictObject({ type: z.literal('openTavernGames'), jeu: offreDeTaverneSchema.optional() }), { type: { label: "type"  }, jeu: { label: "jeu", texte: { regime: "technique" }, hint: "Le seul jeu offert, à sa mise de départ ; absent, tous" } });

/** Ouvre la CARTE DU MONDE (#T2) — à poser sur la porte/route d'un lieu (« partir en voyage »).
 *  Sans effet si le projet n'a pas de carte ou en combat. */
export const openWorldMapSchema = nommerChamps(z.strictObject({ type: z.literal('openWorldMap') }), { type: { label: "type"  } });

/** Dote le groupe d'un NAVIRE DE CAMPAGNE (`state.vessel`, `MDG 13-15`) — à poser quand le groupe
 *  reçoit/achète un bateau (don d'un patron, chantier). `navire` désigne une entrée de `vehicles.json`
 *  (facette `ship`) ; Moral et Blessures de coque INITIAUX authorés (coque neuve = pas de `blessures`).
 *  Le navire survit aux jours et aux combats (le voyage maritime et le Port en repartent). */
export const setVesselSchema = nommerChamps(z.strictObject({
  type: z.literal('setVessel'),
  navire: ref(idDe('navire', undefined, { nue: true })),
  label: z.string().optional(),
  morale: z.number().optional(),
  hullCurrent: z.number().optional(),
  hullMax: z.number().optional(),
  saboteurDR: z.number().optional(),
  waterLitres: z.number().optional(),
  vivre: ref('trapping').optional(),
  provisions: z.number().int().min(0).optional(),
  crew: z.array(crewHireSchema).optional(),
}).superRefine(refuserLeVivreDuNavire).check(controleDuVivreDeCale), { type: { label: "type"  }, navire: { label: "navire" }, label: { label: "libellé" , texte: { regime: "designation"} }, morale: { label: "moral" }, hullCurrent: { label: "coque actuelle" }, hullMax: { label: "coque maximale" }, saboteurDR: { label: "DR de sabotage" }, waterLitres: { label: "eau en litres" }, vivre: { label: "vivre de la cale", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, provisions: { label: "rations (jours-homme)" }, crew: { label: "équipage" } });

/** AJUSTE le navire de campagne EXISTANT (#233) — patch des SEULS champs fournis, contrairement à
 *  `setVessel` (remplacement total : effacerait Humeur de Manann/dégâts/Moral accumulés). À poser
 *  sur un événement narratif qui touche PARTIELLEMENT le navire (ex. démasquage d'un saboteur qui
 *  remet `saboteurDR` à 0 sans réinitialiser le reste). Sans navire de campagne → no-op journalisé. */
export const adjustVesselSchema = nommerChamps(z.strictObject({
  type: z.literal('adjustVessel'),
  label: z.string().optional(),
  morale: z.number().optional(),
  hullCurrent: z.number().optional(),
  hullMax: z.number().optional(),
  saboteurDR: z.number().optional(),
  waterLitres: z.number().optional(),
  vivre: ref('trapping').optional(),
  provisions: z.number().int().min(0).optional(),
  crew: z.array(crewHireSchema).optional(),
}).refine(({ type: _type, label, crew, ...valeurs }) => !!label?.trim() || !!crew?.length || Object.values(valeurs).some((v) => v !== undefined),
  { message: 'Un ajustement du navire porte au moins un champ à ajuster.' }).superRefine(refuserLeVivreDuNavire).check(controleDuVivreDeCale), { type: { label: "type"  }, label: { label: "libellé" , texte: { regime: "designation"} }, morale: { label: "moral" }, hullCurrent: { label: "coque actuelle" }, hullMax: { label: "coque maximale" }, saboteurDR: { label: "DR de sabotage" }, waterLitres: { label: "eau en litres" }, vivre: { label: "vivre de la cale", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, provisions: { label: "rations (jours-homme)" }, crew: { label: "équipage" } });

export const endDialogueSchema = nommerChamps(z.strictObject({ type: z.literal('endDialogue') }), { type: { label: "type"  } });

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

/** LDB 25 l.22-24 */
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
 *  AA 09 l.450-471 ; MyEdO/game#7472 */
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
  | z.infer<typeof poserAmbitionSchema>
  | z.infer<typeof giveTrappingSchema>
  | z.infer<typeof givePossessionSchema>
  | z.infer<typeof startCombatSchema>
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
  | z.infer<typeof endDialogueSchema>;

/** `Effect` — l'union des variantes. ANNOTÉE par le type manuscrit : la récursion mutuelle avec
 *  `sceneFlowSchema` n'est inférable ni dans un sens ni dans l'autre.
 *
 *  Ce schéma valide les DEUX racines authorées — `src/scenes` ET `src/data` (`effets.test.ts`) : il
 *  dit la FORME d'un Effet, pas le vocabulaire d'une scène. La cible d'une op de navire ou d'attaques subies se juge à
 *  sa feuille (`effectOpDeSceneSchema`) ; le reste de ce qu'un Effet de SCÈNE peut viser se juge à la scène
 *  (`validateScene` → `EFFECT_HANDLERS.ops.refs`, `noyau/effets/effets.ts`). #5663 */
export const effectSchema: z.ZodType<Effect> = z.lazy(() =>
  z.discriminatedUnion('type', [
    setFlagSchema,
    poserEtatSchema,
    designerHerosSchema,
    setObjectiveSchema,
    clearObjectiveSchema,
    poserAmbitionSchema,
    giveTrappingSchema,
    givePossessionSchema,
    startCombatSchema,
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
    endDialogueSchema,
  ]),
);

/** L'arbre `arbreDeFlow` (`grammaire/mecanique/fabrique.ts`) de feuille l'union `Effect`, de Test `testDeSceneSchema`
 *  et de coût de `choix` littéral (le template `$indice` n'a pas de porteur en scène) : sa sortie est
 *  `FlowDeScene`. */
export const sceneFlowSchema = arbreDeFlow(effectSchema, conditionSchema, coutChiffreSchema, testDeSceneSchema).superRefine((flow, ctx) => {
  for (const chemin of participantsHorsDeLeurTest(flow)) ctx.addIssue({ code: 'custom', path: [...chemin, 'effet', 'on'], message: PARTICIPANTS_HORS_DU_TEST });
});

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
  id: z.string(),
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
  /** L'intrigue que l'objectif mène (`Objective.intrigue`). HEPG 51 ; MyEdO/game#7489 */
  intrigue: nommerChamps(z.strictObject({ ...champsDeLIntrigue, demasque: sceneFlowSchema.optional() }).check(controleDeLaMethode), {
    ...META_DE_L_INTRIGUE, demasque: { label: 'Démasqué', hint: 'Joué sur l’intrigant, l’objectif échoué' },
  }).optional(),
}).refine((v) => v.pendantJours === undefined || v.when !== undefined, { path: ['pendantJours'], message: '« pendantJours » tient la condition de solde : sans « when », rien à tenir.' }), { type: { label: "type"  }, id: { label: "identifiant" , texte: { regime: "technique"} }, titre: { label: "titre" , texte: { regime: "designation"} }, ...scheduleMeta, when: { label: "condition de solde" }, poseur: { label: "poseur" }, montantAuSolde: { label: "montant au solde" }, auSolde: { label: "au solde" }, pendantJours: { label: "pendant (jours)" }, mandat: { label: "mandat" }, vers: { label: "où il mène" }, enRetrait: { label: "en retrait", hint: "Derrière ceux qui sont déjà ouverts" }, intrigue: { label: "intrigue" } }), 'setObjective.desc');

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
nommerEffet(poserAmbitionSchema, "Poser une Ambition");
nommerEffet(setLightSchema, "Lumière de scène");
nommerEffet(setDoorSchema, "Porte");
nommerEffet(moveEntitySchema, "Déplacer une entité");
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
nommerEffet(startCombatSchema, "Démarrer un combat");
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
