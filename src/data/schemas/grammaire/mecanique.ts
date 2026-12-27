import { ARG_TEMPLATE, INDICE_TEMPLATE } from '../../../engine/indiceDeLInstance';
import { CHAMP_DU_DR } from '../../../engine/formule';
import { libelleDeValeur, nommerChamps, nommerNoeud, metaDesChamps, variante, type MetaDesChamps } from './meta';
/**
 * MÉCANIQUE de la grammaire de document (#1466 L1a) — l'algèbre exécutable portée en donnée :
 * `GameOp`, `Condition`, `FlowTest`, `EffectOp`, `Flow`, `TriggeredEffect`, et les entrées de
 * table qui embarquent des ops (voyage, critiques de coque). Le registre `OP_DEFS` type le payload
 * op par op et porte la sortie TypeScript.
 */
import { z } from 'zod';
import { estObjet } from '../../../lib/objet.mjs';
import { tableTotale } from '../../../lib/tableTotale';
import {
  avecApparenceDObjetDonne,
  blessureNommeeSchema,
  effetDurableSchema,
  etatPoseAuLieuSchema,
  ouvrageSchema,
  echelonDeStatutSchema,
  familleDEnginSchema,
  favorLevelSchema,
  armourBypassCategorieSchema,
  moneyPartialSchema,
  acteDeRisqueSchema,
  objetDonneSchema,
  objetDonneSpecialisableSchema,
  sortTireSchema,
  OBJETS_DU_PROJET,
  polariteSchema,
  environnementDeSceneSchema,
  castingKindSchema,
  tablesDeCiblesSchema,
  type TableDeCibles,
  sexeSchema,
  delaiDeMaladieSchema,
  settlementSchema,
} from './valeurs';
import { proseNommee } from './prose';
import { geoleSchema, graviteSchema, issueDuDelitSchema } from './justice';
import { issueDeDefautSchema } from './fabrication';
import { departDuContactSchema, relationDuContactSchema, serviceDuContactSchema } from './contacts';
import { relationSchema, tenantDeFactionSchema } from './faction';
import { facteurDeLaJaugeSchema, refuserLeFacteurInconnu } from './jauge';
import { champsDeCible, cibleUnique, CIBLE_UNIQUE, META_DE_CIBLE } from './cibleDesignee';
import { idDeRegionSchema, refDeLieuSchema } from './lieu';
import { ptSchema } from '../defs-scenes/communs';
import { declarerEnfants, defDe } from './descente';
import { controlerSousPortee, listeCle, ouvrirPortees, restreindreSousPortee, type ControleSousPortee } from './collection-cle';
import { listeSansCle } from './liste-sans-cle';
import { verrouSchema } from './arete';
import { marquerProduit } from './interne/produits';
import { outillageSchema } from './outillage';
import { structureDuDomaine } from './interne/domaine';
import { categorieAPool, trousDeLEnjeu } from '../catalogue/enjeux';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../catalogue/catalogue';
import { sourcesDuCatalogue } from '../../../engine/croissances';
import { issueDeTable } from '../catalogue/effectTables';
import {
  differeesDeRangeeInertes,
  estNomDAttaquesSubies,
  estNomDAttaqueGratuite,
  estNomDeMarqueurDeCombat,
  estNomDeZone,
  estNomDAlteration,
  estNomDOpDesHerosVises,
  estNomDOpDifferee,
  estNomDOpDuGroupe,
  estNomDOpDuNavire,
  estNomDeMeteo,
  estNomDOpDuWalkerDeCombat,
  estNomDOups,
  estNomDePoussee,
  estNomDeRebond,
  estNomDeTeleportation,
  estOpDuMonde,
  messageRecurrenceHorloge,
  opsJoueesEnPlace,
  SERVITEUR_DIVIN,
  type Formula,
  type NomDeMarqueurDeCombat,
  type NomDOpDesHerosVises,
  type NomDOpDuGroupe,
  type NomDOpDuNavire,
  type OpParcourue,
  type NomDOpDuWalkerDeCombat,
} from '../../../engine/ops';
import { opDemandeUnDe } from '../../../engine/faitsDOp';
import { formatDice, totalDuDe, type DiceSpec } from '../../../engine/dice';
import { facesDuDe } from '../../../engine/tables';
import { NARRATIVE_MARKERS } from '../../../engine/conditions';
import {
  DECLENCHEURS_D_ATTAQUE_GRATUITE,
  DECLENCHEURS_DE_L_ISSUE_D_UN_TEST,
  DECLENCHEURS_HORS_COMBAT,
  DECLENCHEURS_SANS_DE,
  flowHasFreeAttack,
  flowHasImpureOp,
  flowHasOpADe,
  flowHasTest,
  flowJeteParLAuteur,
  flowPorteUneOp,
  isEffectOp,
  isFlowNode,
  opsRetenues,
  PASSAGES_AU_PLUS,
  participantsHorsDeLeurTest,
  walkFlow,
  type CheminDeFlow,
  type EffectOp,
  type Flow,
  type FlowTestNode,
  SELF_REF,
} from '../../../engine/flowCore';
import {
  acteDeDeverrouillageSchema,
  armeAdverseSchema,
  magieDeLArmeSchema,
  marqueurDeGroupeSchema,
  attackKindSchema,
  mutationKindSchema,
  chaosAlignSchema,
  charKeySchema,
  cibleEtendueSchema,
  contexteDeTestSchema,
  issueDuTestSchema,
  momentDeLUsageSchema,
  combatFeatureSchema,
  consumableDurationSchema,
  deDeTirageSchema,
  diceSpecSchema,
  difficultySchema,
  dir8Schema,
  dureeEnJoursSchema,
  effetSigneSchema,
  sinPointsSchema,
  idDIconeSchema,
  lesionEnConvalescenceSchema,
  enumNomme,
  stakeFormSchema,
  trappingCategorieSchema,
  genreDExpositionSchema,
  exposureLevelSchema,
  formulaSchema,
  formuleNommee,
  formulaSinSchema,
  castingNumberModDe,
  deDuParse,
  ecartsDeCouverture,
  formuleLieeOuRelueSchema,
  formuleLieeSchema,
  formuleAuDRSchema,
  matiereViseeSchema,
  formuleSansActeurSchema,
  formuleSansTirageSchema,
  periodeDHorlogeSchema,
  genreDArmeSchema,
  hitLocationSchema,
  mainSchema,
  gatingDeStatutSchema,
  motCleDAttaqueSchema,
  campDeLInvocationSchema,
  conduiteDuCombattantSchema,
  messageDeTermeDeJet,
  maisonSchema,
  moneySchema,
  axeDuCielSchema,
  meteoImposeeSchema,
  statutSchema,
  termeDeJet,
  ouReserve,
  periodeDeDoseSchema,
  plageSchema,
  attaqueAIssueSchema,
  palierDuJetSchema,
  porteeDAssautSchema,
  preparationSchema,
  reachSchema,
  ruleValueSchema,
  natureDInfluenceSchema,
  sizeCategorySchema,
  spellDurationSchema,
  graviteDeFractureSchema,
  graviteDuTirageSchema,
  sourceRefSchema,
  symptomSeveritySchema,
  drLuSchema,
  perSLSchema,
  tirageSchema,
  type FormuleAuPeche,
  matiereDObjetSchema,
} from './valeurs';
import { lireLesCiblesPsy, qualityRefSchema, refuserLaFourchette, traitInstanceSchema, traitInvoqueSchema, type TraitPose } from './reference';
import {
  affinerAvecCatalogues,
  idDe,
  marquerOpAtteinte,
  messageDeFormes,
  raffinementDeCatalogue,
  ref,
  refs,
  refOuSpec,
  relireChargeSansReperes,
  specDe,
  specFermeeDe,
  tirageSurTable,
  type RefDesignee,
  type RegimeDePorteur,
  type TypeEntite,
} from './ref';
import {
  CHAMPS_D_ECHEANCE,
  ECHEANCE_UNIQUE,
  META_DU_MILIEU,
  META_D_ECHEANCE,
  champsDuMilieu,
  champsDuModExecute,
  metaDuModDeMouvement,
  modDAttributExecuteSchema,
  modDAttributPassifSchema,
  modDesActivitesSchema,
  modDesBlessuresPassifSchema,
  modDeMouvementPassifSchema,
  perteDeCaracteristiqueSchema,
  premierEviteSchema,
  sorteDAcquisSchema,
  uneSeuleEcheance,
} from './modsDuPorteur';
import { nombreDHommesSchema, posteDuLieuSchema, troupeDeCreaturesSchema } from './effectif';
import { CIBLE_D_APPARTENANCE, DECLARABLE_PAR_UN_PORTEUR, RACINE_D_APPARENCE, SANS_CONVALESCENCE } from './sousListes';
import { META_PROSE, proseAdressable } from './prose';
import { customStatblockSchema, PERSONNAGES_DE_LA_SCENE } from '../defs-scenes/communs';

/** Régime d'une liste d'ops, posé par sa fabrique (`passifsDe`, `executeesDe`) et lu par IDENTITÉ : une
 *  liste construite à la main n'en a aucun. */
export type RegimeDeListe = 'passive' | 'executee';
const REGIMES_DES_LISTES = new WeakMap<object, RegimeDeListe>();

/** Le régime d'une liste d'ops, `undefined` hors de `passifsDe` et `executeesDe`. */
export function regimeDeListe(noeud: unknown): RegimeDeListe | undefined {
  return typeof noeud === 'object' && noeud !== null ? REGIMES_DES_LISTES.get(noeud) : undefined;
}

/** `ArmourBypass` — PA ignorés : un nombre de points, ou une catégorie d'armure ; `paNonMetalliquesSchema`, un nombre de
 *  PA non métalliques (DPG 21 l.91). Source du type moteur (`src/engine/types.ts`). */
export const armourBypassSchema = z.union([z.number(), armourBypassCategorieSchema]);
const paNonMetalliquesSchema = variante('Points non métalliques', nommerChamps(z.strictObject({ nonMetal: z.number().int().min(1) }), { nonMetal: { label: 'points de PA non métalliques' } }));
export type ArmourBypass = z.infer<typeof armourBypassSchema> | z.infer<typeof paNonMetalliquesSchema>;

/** `StageOutcome` (`src/engine/activities.ts`) : l'issue d'étape d'une Activité de voyage. EDOC 08 l.141-180 ;
 *  Lustria 83 l.72 */
export const stageOutcomeSchema = enumNomme({
  suppressExposure: 'le groupe dispensé d’Exposition', gatherInfo: 'une rumeur recueillie', noSurprise: 'le groupe aux aguets', mapMade: 'une carte établie',
  reverseToken: 'une Compétence pratiquée', countsAsRest: 'une Étape de repos', campCare: 'un camp monté', abri: 'un abri trouvé',
  rencontreInversee: 'la Rencontre au dé inversé',
});

/** Localisation dont l'op `wounds` déduit les PA. LDB 16 l.84 ; LRCC 23 l.245 */
const apFromSchema = enumNomme(
  { corps: 'le Corps', least: 'la Localisation la moins protégée', membreAttaquant: 'le membre qui a porté l’attaque', jambe: 'une jambe au hasard' },
  { membreAttaquant: 'LRCC 23 l.245 : tête (morsure, cornes), bras de la main de l’arme ou des mains nues ; maison : jambe droite (piétinement), bras directeur sans main, Corps pour les autres attaques (#6026).' },
);

/** Les familles d'engin d'une désignation de poste, dans l'ordre du repli. MDG 13 l.763, l.765 */
const famillesDEnginSchema = z.array(familleDEnginSchema).min(1);
const FAMILLES_DENGIN = { label: "familles d'engin, dans l'ordre du repli" };

/** Réserve qu'une dépense débite ou qu'un producteur fait varier (`varierLaReserve`, op `gainResource`) : la Chance et le Destin tels quels, la
 *  Détermination, la Résilience et sa perte par le modèle de l'édition ; la Détermination regagnée ne passe pas son maximum. LDB 17 ; CRB 025 l.30 ; CRB 116 l.35 */
export const reserveVarieeSchema = enumNomme({ fortune: 'Chance', fate: 'Destin', determination: 'Détermination', resilience: 'Résilience', perteDeResilience: 'Résilience' });

const reserveDuChoixSchema = enumNomme({ avantage: 'Avantage', fortune: 'Chance', determination: 'Détermination', fate: 'Destin' });
const METAS_DU_COUT = { en: { label: 'en' }, points: { label: 'points' } };
/** Coût d'un nœud `choix`, que son décideur paie de l'Avantage de son camp, de sa Chance, de sa Détermination ou de son Destin. LDB 14 l.219 ; LDB 17 ; EDOC 13 l.339, l.430 */
export const coutChiffreSchema = nommerChamps(z.strictObject({ en: reserveDuChoixSchema, points: z.number() }), METAS_DU_COUT);
export type CoutChiffre = z.output<typeof coutChiffreSchema>;
/** Le même en donnée d'auteur, ses points pouvant être l'Indice de l'instance porteuse (`avecLArgument`, `engine/flowCore.ts`). */
export const coutDuChoixSchema = nommerChamps(z.strictObject({ en: reserveDuChoixSchema, points: ouReserve(z.number(), INDICE_TEMPLATE) }), METAS_DU_COUT);
export type CoutDuChoix = z.output<typeof coutDuChoixSchema>;
/** Prix d'une manœuvre ou du tir d'une pièce, pris à la réserve du véhicule. EW 16 l.17-31 ; EW 19 l.7 */
export const coutEnReserveSchema = nommerChamps(z.strictObject({ en: ref('jauge', undefined, 'vehicule'), points: z.number().int().positive() }), METAS_DU_COUT);
/** Un coût que le décideur d'un choix, cible comprise, prend sur sa seule réserve. EDOC 13 l.339, l.430 */
export const deSaReserve = (cout: Pick<CoutDuChoix, 'en'> | undefined): boolean => cout?.en === 'determination' || cout?.en === 'fate';

/** Moment où le Destin se dépense (`FateSaveSource`) : sous un coup mortel, à l'hémorragie mortelle, à la mort lente, ou
 *  avant les Dégâts d'une attaque qui touche. LDB 17 l.29-32 ; CRB 025 l.25-27 */
export const momentDuDestinSchema = enumNomme({
  hit: 'coup mortel', immediate: 'hémorragie mortelle', slow: 'mort lente', avantLesDegats: 'avant les Dégâts',
});

/** Sens d'arrondi de la fraction de l'op `lifeSteal`. */
const arrondiSchema = enumNomme({ floor: 'inférieur', ceil: 'supérieur' });

/** État que nomme une op `condition`/`removeCondition` : une entrée d'`etats.json` ou un marqueur narratif
 *  (`NARRATIVE_MARKERS`, `engine/conditions.ts`). #1463 LD.1, #2995 */
export const refDEtatSchema = ref(ouReserve(idDe('etat'), enumNomme(Object.fromEntries(NARRATIVE_MARKERS.map((m) => [m.id, m.label])))));

/** Fenêtre de Détermination d'un État porté en passif (`ResolveWindow`, `engine/ops.ts`). */
export const fenetreDeDeterminationSchema = z.union([
  variante('Sans fenêtre', z.literal('none')),
  nommerChamps(z.strictObject({ scale: z.literal('rounds'), left: formuleSansTirageSchema }), { scale: { label: 'échelle' }, left: { label: 'Rounds', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } }),
  nommerChamps(z.strictObject({ scale: z.literal('clock'), minutes: formuleSansTirageSchema }), { scale: { label: 'échelle' }, minutes: { label: 'minutes', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } }),
]);

/** Champs de l'op `condition` qu'un État PORTÉ (#1695) ne peut PAS tenir — LISTE CLOSE, alignée sur ce
 *  que la branche `carried` d'`applyOps` transporte réellement (`id`/`value`/`resolveWindow`, et la
 *  durée de l'op, en Rounds ou d'horloge, que l'effet porteur prend) : la fin de rencontre, la récurrence
 *  (l'effet porteur la tient), les VERROUS
 *  (la source EST le verrou), et les champs de LUTTE, figés par `poserLEtat` à la pose — que la
 *  réconciliation appelle NU. */
export const CHAMPS_EXCLUS_DE_CARRIED = [
  'finDeRencontre', 'perRound', 'lockedUntil', 'unlockBy',
  'escapeStrength', 'escapeThreshold', 'entangleOnFail', 'struggleDamage', 'difficulte', 'argDifficulty', 'grapple',
] as const;

/** Refus du payload `condition` : `perRound` + durée d'HORLOGE, mot pour mot comme `applyOps` le lève
 *  (`messageRecurrenceHorloge`, `engine/ops.ts`) ; `carried` + tout `CHAMPS_EXCLUS_DE_CARRIED` (#1695,
 *  LDB 48 l.495) ; `pionDistinct` sans verrou. */
function refusDeLaPoseDEtat(v: Readonly<Record<string, unknown>> & { id: { id: string } }, ctx: z.RefinementCtx): void {
  const id = v.id.id;
  if (v.jusquALAube === true) {
    for (const champ of ['durationRounds', 'durationMinutes', 'durationHours', 'finDeRencontre'] as const) {
      if (v[champ] != null) ctx.addIssue({ code: 'custom', path: [champ], message: `État « ${id} » : « jusquALAube » est une durée, EXCLUSIVE de « ${champ} ».` });
    }
  }
  if (v.perRound === true && (v.durationMinutes != null || v.durationHours != null || v.jusquALAube === true)) {
    ctx.addIssue({ code: 'custom', path: ['perRound'], message: messageRecurrenceHorloge(id) });
  }
  if (v.pionDistinct === true && v.lockedUntil == null && v.unlockBy == null) {
    ctx.addIssue({ code: 'custom', path: ['pionDistinct'], message: `État « ${id} » : « pionDistinct » dit le verrou du seul pion posé : il demande « lockedUntil » ou « unlockBy ».` });
  }
  if (v.finDeRencontre === true) {
    for (const champ of ['durationRounds', 'durationMinutes', 'durationHours', 'perRound'] as const) {
      if (v[champ] == null) continue;
      ctx.addIssue({ code: 'custom', path: [champ], message: `État « ${id} » : « finDeRencontre » est une durée, EXCLUSIVE de « ${champ} ».` });
    }
  }
  if (v.carried === true) {
    for (const champ of CHAMPS_EXCLUS_DE_CARRIED) {
      if (v[champ] == null) continue;
      ctx.addIssue({
        code: 'custom',
        path: [champ],
        message: `État « ${id} » : « carried » (porté par l'effet actif de la source, #1695) est EXCLUSIF de « ${champ} » `
          + "— un État porté ne tient ni fin de rencontre, ni récurrence, ni verrou, ni champ de lutte en propre : sa durée est celle de l'effet porteur "
          + '(`durationFromOp`), sa source EST son verrou (un `unlockBy` y serait inerte, `releaseConditionLocks`), et le canal '
          + 'passif ne transporte que `id`/`value`/`resolveWindow` — le reste serait PERDU à la pose. Retirer l’un des deux champs.',
      });
    }
  }
}

const nommeUnDRDuLancer = (n: Record<string, unknown>): boolean => [n.sl, n.de].some((dr) => typeof dr === 'string' && dr in CHAMP_DU_DR);

/** Les nœuds de `ops` (échelle, terme de formule, palier) dont aucun Test imbriqué ne donne le DR : ceux qui nomment un DR du
 *  lancer, et, hors d'un Test (`sousTest` : `ops` est la branche de l'un), ceux qui lisent le Test courant. */
export const lecturesDuDR = (ops: unknown, sousTest = false): Record<string, unknown>[] => [
  ...opsRetenues(ops, nommeUnDRDuLancer),
  ...(sousTest ? [] : opsRetenues(ops, (n) => !nommeUnDRDuLancer(n) && (typeof n.every === 'number' || n.sl === true || n.kind === 'slThreshold'), (n) => n.kind === 'test')),
];

const litLIncantation = (n: Record<string, unknown>): boolean => n.de === 'incantation' || n.sl === 'incantation';

/** Refuse, sous `champ`, toute lecture d'un DR que rien ne relaie ; ceux du lancer le sont à `duLancer`. LDB 48 l.286 ; VDM 08 l.374 */
export const refuserLesLecturesDuDR = (ctx: z.RefinementCtx, champ: string, ops: unknown, sousTest = false, duLancer = false): void => {
  for (const n of lecturesDuDR(ops, sousTest)) if (!duLancer || !nommeUnDRDuLancer(n))
    ctx.addIssue({ code: 'custom', path: [champ], message: `« ${champ} » : aucun Test ne donne ce DR ici, écrire une valeur fixe à la place de ${JSON.stringify(n)}.` });
};

/** Refuse, dans les ops de `champ` rejouées chaque Round, toute lecture d'un autre DR que celui de l'Incantation, que le
 *  re-jeu ne relaie à aucun Flow d'expiration (`atExpiry`), ou de l'option quand `relaieLOption`. VDM 10 l.518 ; LDB 46 l.101 */
const refusDuDRPerduAuRound = <C extends string>(champ: C, relaieLOption = false) => (v: { readonly [K in C]?: unknown }, ctx: z.RefinementCtx): void => {
  const directes = new Set(opsRetenues(v[champ], () => true, (n) => n.op === 'atExpiry'));
  for (const n of lecturesDuDR(v[champ])) {
    if (directes.has(n) && (litLIncantation(n) || (relaieLOption && n.de === 'option'))) continue;
    const correction = !directes.has(n) ? 'une valeur fixe' : n.sl === true ? '« sl: incantation »' : '« de: incantation »';
    ctx.addIssue({ code: 'custom', path: [champ], message: `un effet rejoué chaque Round ne garde que le DR du Test d’Incantation : écrire ${correction} à la place de ${JSON.stringify(n)}.` });
  }
};

/** Refuse sous `champ` une op d'`ops` à dé (`opDemandeUnDe`) : elles se jouent sans ouvrir de dé à la porte. #7587 */
export function refuserLesDes(ops: readonly unknown[] | undefined, ctx: z.RefinementCtx, champ: string): void {
  (ops as readonly GameOp[] | undefined)?.forEach((o, i) => {
    if (opDemandeUnDe(o)) ctx.addIssue({ code: 'custom', path: [champ, i], message: `op « ${o.op} » à dé : elle se joue ici sans ouvrir de dé à la porte.` });
  });
}

/** Qui se teste avant un acte hostile, op `testDAgir`. TOS 28 l.13, l.190 */
const contreQuiSeTesterSchema = enumNomme({ auteur: 'le porteur contre l’auteur', lunLAutre: 'l’un contre l’autre' });

/** Ce que l'op `loseTurn` retire ; absent = les deux. */
export const loseTurnWhatSchema = enumNomme({ action: 'son Action', movement: 'son Mouvement' });

/** Ce que devient l'Action que l'op `loseTurn` retire : prise pour un autre geste, ou perdue (absent). VDM 02 l.139 */
export const loseTurnCauseSchema = enumNomme({ prise: 'Action prise', perdue: 'Action perdue' });

/** Unité d'un modificateur donné en DR ; absente, il est en pourcentage. CRB 065 l.48 */
const uniteDeDRSchema = enumNomme({ dr: 'en DR' });

/** Les jets que relance l'op `relanceTenue`. TT 11 l.96, l.100, l.104, l.294 */
export const jetRelanceSchema = enumNomme({ attaque: 'une attaque', defense: 'une défense', incantation: 'une Incantation', imparfaite: 'une Imparfaite' });
/** Compétences du dieu que frappe l'op `deitySkillMod`. LDB 40 l.61, l.70 */
const deitySkillPickSchema = enumNomme({ all: 'toutes', random: 'une au hasard' });

/** Refus d'une op `deitySkillMod` sans durée, ou à deux durées. */
const MESSAGE_DUREE_DE_DIVINITE = 'durée EXCLUSIVE : « durationHours » (heures) OU « durationDays » (jours) — exactement une des deux.';

/** Le sens où l'on franchit le bord d'une `zone`. LDB 49 l.31 */
export const franchissementDeZoneSchema = enumNomme({ entree: 'en y entrant', sortie: 'en en sortant' });

/** Les objets d'une cible qu'un sort peut viser ; `deValeur` : ceux qui ont un prix. LDB 48 l.423 ; VDM 05 l.314, l.409 ; VDM 08 l.482 ; CRB 071 l.444 ; VDM 11 l.507 ; LDB 47 l.230 ;
 *  DSLF 018 l.49 */
export const cibleObjetSchema = nommerChamps(z.strictObject({
  dans: enumNomme({ tenus: 'tenu ou porté', possessions: 'parmi ses possessions' }),
  nature: enumNomme({ aliment: 'aliment', liquide: 'liquide' }).optional(),
  matiere: matiereViseeSchema.optional(),
  magique: z.literal(false).optional(),
  deValeur: z.literal(true).optional(),
  encMax: formuleAuDRSchema.optional(),
  unePartie: z.literal(true).optional(),
  nombre: enumNomme({ tous: 'tous' }).optional(),
  sol: z.literal(true).optional(),
  decor: z.literal(true).optional(),
  groupe: ref('weaponGroup').optional(),
}), {
  dans: { label: 'Où' },
  nature: { label: 'Nature' },
  deValeur: { label: 'De valeur', hint: 'Seulement ce qui a un prix' },
  nombre: { label: 'Nombre', hint: 'Vide : un seul, au choix du lanceur' },
  matiere: { label: 'Matière' },
  magique: { label: 'Magique', hint: 'Non : jamais un objet magique' },
  encMax: { label: 'Encombrement maximal' },
  unePartie: { label: 'Une seule partie du corps', hint: 'Une armure visée ne couvre qu’une partie du corps' },
  sol: { label: 'Au sol aussi', hint: 'Le lanceur qui se prend pour cible vise aussi un objet posé au sol, à portée' },
  decor: { label: 'Un décor aussi', hint: 'Le lanceur qui se prend pour cible vise aussi un décor de la scène, à portée' },
  groupe: { label: 'Groupe', texte: { regime: 'technique' } },
});

/** Ce que retient le bord d'une zone de scène : qui veut entrer, et sous `deuxSens` qui veut sortir. LDB 48 l.387-393 */
export const barriereDeSceneSchema = structureDuDomaine(nommerChamps(z.strictObject({
  deuxSens: z.literal(true).optional(),
  test: z.lazy(() => testDeSceneSansVoiesSchema).optional(),
  reussite: z.lazy(() => executeesDe()).optional(),
}).refine((b) => b.reussite === undefined || b.test !== undefined, { path: ['reussite'], message: '« reussite » est la branche du Test de la barrière : écrire « test ».' }), {
  deuxSens: { label: "retient aussi qui veut sortir" }, test: { label: "Test pour la franchir", hint: "Vide : infranchissable" }, reussite: { label: "si le Test réussit" },
}),
  { raison: 'la barrière d’une zone de scène : la scène seule la compose', ticket: 6255 });

/** Le cap d'une `push` quand l'op ne le fixe pas. LDB 47 l.479 ; VDM 11 l.273-274 ; TOS 19 l.60 */
const directionDePousseeSchema = enumNomme({ auChoix: 'au choix du lanceur', auHasard: 'au hasard', versLePlusProche: 'vers le personnage le plus proche', lanceur: 'vers l’auteur', auChoixAChaqueFois: 'au choix, à chaque fois', courant: 'dans le sens du courant' });

/** Forme d'une `zone`. */
export const zoneShapeSchema = enumNomme({ disc: 'disque', wall: 'mur' });

/** Une échelle dont chaque palier ajoute une quantité lue une fois le Test joué. LDB 50 l.94 */
const perSLEnFormuleSchema = nommerChamps(z.strictObject({ ...perSLSchema.shape, amount: formuleAuDRSchema }), { ...metaDesChamps(perSLSchema, { exigees: true }), amount: { label: 'quantité', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } });

/** La part du tour que prend un geste offert, hors l'Action, son défaut. LDB 13 l.106 ; LDB 15 l.35 */
const coutDuGesteOffertSchema = enumNomme({ mouvement: 'Mouvement', gratuit: 'Gratuit' });

/** Le terme d'un retrait du jeu qui n'est ni en Rounds ni en heures. VDM 07 l.260 ; VDM 09 l.385 */
const termeDuRetraitSchema = enumNomme({ finDuTour: 'La fin de son tour', prochaineIncantation: 'L’incantation suivante du même Sort' });

/** La quantité qu'un Test accorde : une part à la réussite, une part par DR (`PerSL`). LDB 15 l.82 ; CRB 032 l.43 ; LDB 09 l.265 ;
 *  CRB 039 l.201 ; LDB 09 l.562-564 ; CRB 030 l.25, l.27 */
export const quantiteDuTestSchema = structureDuDomaine(nommerChamps(z.strictObject({ aLaReussite: z.number().int().nonnegative(), perSL: perSLSchema }), {
  aLaReussite: { label: 'À la réussite', hint: 'La part que la réussite du Test accorde' },
  perSL: { label: 'Par DR', hint: 'La part que chaque DR accorde' },
}), { raison: 'la réduction d’une chute volontaire, les protégés du soin et le rendement du fourrage : seul le def des règles le compose', ticket: 6943 });

/** Le terrain d'un `testMod` que nomme l'argument de l'instance du Trait. CRB 115 l.292 */
const terrainDeLArgument = structureDuDomaine(nommerChamps(z.strictObject({ choix: z.literal(true) }), {
  choix: { label: 'terrain de l’argument' },
}), { raison: 'le terrain d’un Trait se lit à son argument, que seul le passif d’un Trait porte', ticket: 5977 });

/** La distance d'un saut au Mouvement : le Mouvement en mètres à la réussite, `perSL` au-delà, jusqu'à `plafond` fois le
 *  Mouvement ; et les Mouvements qui changent sa Difficulté d'un cran. CRB 032 l.23, l.39 */
export const sautAuMouvementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  perSL: perSLSchema,
  plafond: z.number().int().min(1),
  plusDurJusqua: z.number().int().nonnegative(),
  plusFacileDes: z.number().int().positive(),
}), {
  perSL: { label: 'Par DR', hint: 'Les mètres que chaque DR ajoute au Mouvement' },
  plafond: { label: 'Plafond', hint: 'La plus longue distance, en Mouvements' },
  plusDurJusqua: { label: 'Plus difficile jusqu’à', hint: 'Le Mouvement jusqu’auquel le Test est plus difficile d’un cran' },
  plusFacileDes: { label: 'Plus facile dès', hint: 'Le Mouvement à partir duquel le Test est plus facile d’un cran' },
}), { raison: 'la distance et la Difficulté du saut selon le Mouvement : seul le def des règles le compose', ticket: 6790 });

/** Le retrait de l'État par un Test de soin, de soi ou d'autrui. LDB 09 l.261 ; LDB 16 l.76, l.107 ; LDB 62 l.250 ; LDB 74 l.41 ;
 *  AA 07 l.9 ; CRB 042 l.57, l.105 ; TOS 19 l.60 */
export const retireParSoinsSchema = structureDuDomaine(nommerChamps(z.strictObject({
  libelle: z.string(),
  difficulty: difficultySchema,
  perSL: perSLSchema.optional(),
  intBonus: z.literal(true).optional(),
  bandage: z.literal(true).optional(),
  soinAuxAnimaux: z.literal(true).optional(),
  blessures: z.number().int().positive().optional(),
}), {
  libelle: { label: 'nom de l’acte', texte: { regime: 'designation' } },
  difficulty: { label: 'difficulté', hint: 'Celle que la source de l’État lui a posée prime' },
  perSL: { label: 'pions en plus, par DR', hint: 'Absent : un pion de plus par DR' },
  intBonus: { label: 'Bonus d’Intelligence + DR', hint: 'Le Test retire le Bonus d’Intelligence du soigneur + DR pions, sans le premier' },
  bandage: { label: 'Bandages', hint: 'Les Bandages engagés retirent un pion de plus ; la Dextérité sous Bandages en retire un' },
  soinAuxAnimaux: { label: 'Soin aux animaux', hint: 'Au cœur 4e, Soin aux animaux retire un pion' },
  blessures: { label: 'Blessures par pion retiré', hint: 'Que le retrait inflige au patient' },
}), { raison: 'le retrait d’un État par un Test de soin : seul le def des États le compose', ticket: 6165 });
/** Les modificateurs des Tests fondés sur la Sociabilité d'un porteur de Psychologie envers un membre perçu de sa Cible.
 *  CRB 041 l.17 ; CRB 115 l.15 */
export const socialEnversLaCibleSchema = structureDuDomaine(nommerChamps(z.strictObject({
  desavantage: z.literal(true).optional(),
  drSiActive: z.number().optional(),
}), {
  desavantage: { label: 'Désavantage du Trait possédé' },
  drSiActive: { label: 'DR de l’affliction active' },
}), { raison: 'les Tests de Sociabilité d’un porteur de Psychologie envers sa Cible : seul le def des Psychologies le compose', ticket: 6165 });
/** La Psychologie que cause une créature agressive à qui est plus petit qu'elle d'au moins `ecartMin` crans de Taille, et
 *  son Indice : l'écart, ou un nombre. LDB 85 l.381-383 ; CRB 115 l.234 */
export const psychParTailleSchema = structureDuDomaine(nommerChamps(z.strictObject({
  psych: ref('psychology'),
  ecartMin: z.number().int().min(1),
  indice: z.union([z.literal('ecart'), z.number().int().min(0)]),
}), {
  psych: { label: 'Psychologie causée' },
  ecartMin: { label: 'écart de Taille minimal' },
  indice: { label: 'Indice', hint: '« ecart » : l’écart de Taille' },
}), { raison: 'la Psychologie causée par la Taille : seules les capacités des Traits la composent', ticket: 6165 });
/** La Caractéristique `par` sur laquelle le porteur fait tout Test fondé sur la Caractéristique `de`, Compétences
 *  comprises (`effectiveSkillCharKey`). CRB 115 l.70 */
export const substitutionDeCaracteristiqueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  de: charKeySchema,
  par: charKeySchema,
}), {
  de: { label: 'Caractéristique remplacée' },
  par: { label: 'Caractéristique testée' },
}), { raison: 'la Caractéristique substituée aux Tests d’un porteur : seules les capacités des Traits la composent', ticket: 6165 });
/** Les Caractéristiques dont le porteur réussit d'office tout Test, Compétences comprises (`reussiteDOfficeDe`), au DR `dr`
 *  (absent : +0). LDB 85 l.142 ; CRB 115 l.70 */
export const reussiteDOfficeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  caracteristiques: listeSansCle(z.array(charKeySchema).min(1)),
  dr: z.number().int().min(0).optional(),
}), {
  caracteristiques: { label: 'Caractéristiques réussies d’office' },
  dr: { label: 'DR de la réussite', hint: 'Absent : +0 DR' },
}), { raison: 'la réussite d’office aux Tests d’un porteur : seules les capacités des Traits la composent', ticket: 7422 });
/** La quantité `formule` gagnée à chaque tranche de `every` DR (`quantiteParDR`, `engine/formule.ts`) : les mètres d'une
 *  distance, d'un mur, d'un rayon ou d'une chute, le nombre d'un récit, les cibles d'une répartition, les niveaux d'un Talent. LDB 47 l.17, l.479, l.519 ; VDM 06 l.427, l.518 */
const formuleParDRSchema = nommerChamps(z.strictObject({ every: z.number().min(1), formule: formuleSansTirageSchema, de: drLuSchema.optional() }), {
  every: { label: 'intervalle' }, formule: { label: 'quantité', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, de: { label: 'DR lu' },
});
export type FormuleParDR = z.output<typeof formuleParDRSchema>;
/** Une dimension en mètres, ce que chaque tranche de DR y ajoute et son plus : la forme de `fall.hauteur`, sans dé. VDM 04 l.329, l.359 */
const dimensionAuDRSchema = nommerChamps(z.strictObject({ metres: formuleAuDRSchema, perSL: formuleParDRSchema.optional(), max: formuleSansTirageSchema.optional() }), {
  metres: { label: 'mètres', hint: 'Négatifs : vers le bas', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, perSL: { label: 'mètres par DR' }, max: { label: 'au plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
});
export type DimensionAuDR = z.output<typeof dimensionAuDRSchema>;

const metaDAura = { rangeChar: { label: 'Caractéristique de portée' }, rangeMeters: { label: 'Portée fixe (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, affects: { label: 'Cibles affectées' }, cibleVivante: { label: 'Cibles vivantes', hint: 'N’affecte que des créatures vivantes : ni Mort-vivant, ni objet inanimé' }, groupes: { label: 'Groupes affectés', hint: 'Absents : tous', texte: { regime: 'technique' } }, porteurCompris: { label: 'Porteur compris' }, sourceUnique: { label: 'Une seule source' }, horsDesEtats: { label: 'Suspendue par tout État du porteur' }, passive: { label: 'Passifs', texte: { regime: 'technique', usage: 'opérations mécaniques résolues par la grammaire' } } } as const;
const ciblesDAura = { ennemis: 'les ennemis', allies: 'les alliés', tous: 'tous les autres', maitre: 'le maître lié', engages: 'les adversaires Engagés avec lui', cavalier: 'son cavalier' };
/** Les champs de toute AURA de combat : `TraitData.aura`, `TalentData.aura` (`champsDAura`) et l'op `aura`. `maitre` : le
 *  propriétaire lié de la bête porteuse ; `engages` : LDB 48 l.530 ; `cavalier` : LDB 48 l.605 ; `porteurCompris` : le porteur la reçoit aussi. `sourceUnique` : qui la reçoit de plusieurs
 *  porteurs ne la reçoit que d'un ; `horsDesEtats` la suspend tant que son porteur subit un État. À zéro mètre, elle ne touche que sa
 *  case. LDB 85 l.262 ; LRCC 23 l.411 ; ADE3 71 l.15 ; VDM 13 l.469 ; DPG 34 l.265 ;
 *  CRB 115 l.96 ; DPG 21 l.117 ; DPG 26 l.23 ; TNP 23 l.25-31 */
const corpsDAura = {
  rangeChar: charKeySchema.optional(),
  rangeMeters: formuleSansTirageSchema.optional(),
  affects: enumNomme(ciblesDAura).optional(),
  porteurCompris: z.literal(true).optional(),
  cibleVivante: z.literal(true).optional(),
  groupes: refs('groupe', { min: 1 }).optional(),
  sourceUnique: z.literal(true).optional(),
  horsDesEtats: z.literal(true).optional(),
};
/** LDB 85 l.262 ; ADE3 71 l.15 ; DPG 34 l.265, l.407 */
const exigerUnePorteeDAura = z.superRefine((a: Record<string, unknown>, ctx) => {
  if (typeof a.rangeMeters === 'number' && a.rangeMeters < 0) ctx.addIssue({ code: 'custom', path: ['rangeMeters'], message: '>=0' });
  if ([a.rangeChar !== undefined, a.rangeMeters !== undefined, a.rayonRunique !== undefined, a.affects === 'servants'].filter(Boolean).length !== 1)
    ctx.addIssue({ code: 'custom', path: ['rangeMeters'], message: 'aura : exactement l’une de ses portées, `rangeChar` (mètres du Bonus), `rangeMeters` (mètres fixes), `rayonRunique` (fois le rayon du genre runique) ou les `servants` de la pièce.' });
});
export const champsDAura = <P extends z.ZodType>(passive: P) => marquerProduit(nommerChamps(z.strictObject({ ...corpsDAura, passive }).check(exigerUnePorteeDAura), metaDAura), 'champsDAura', 'aura');

/** Polarité d'une source d'un Test (`SensDuJeton`) : un jeton `grantReverseToken` ou une rangée de règle. CRB 024 l.50-54 */
export const sensDuJetonSchema = enumNomme({ avantage: 'Avantage', desavantage: 'Désavantage' });

/** SENS engagé par un Test (`FlowTest.sense` — Perception : vue ou ouïe), ou que touche une séquelle (op `senseLoss`). */
const sensPairs = { vue: 'la vue', ouie: "l'ouïe" };
export const senseSchema = enumNomme({ ...sensPairs, odorat: "l'odorat", gout: 'le goût', toucher: 'le toucher' });

const tableDeCiblesSchema = nommerChamps(ref(tablesDeCiblesSchema), { id: { label: 'table' } });
/** Les Groupes que chaque table de Cibles de `cat` peut tirer : ses rangées. */
const GROUPES_TIRABLES: Readonly<Record<TableDeCibles, (cat: Catalogue) => readonly string[]>> = {
  obsessions: (cat) => collectionDuCatalogue('obsessions', cat).map((e) => e.id),
  'creature-aleatoire': (cat) => entreeDe('effectTables', 'creature-aleatoire', cat)?.entries.flatMap((e) => e.id ?? []) ?? [],
};
/** Le premier Groupe que la table de Cibles `table` peut rendre et que `specAuCatalogue` refuse à l'entrée `id`. */
const groupeTirableRefuse = (table: TableDeCibles, id: string, specAuCatalogue: (id: string, spec: string) => boolean, cat: Catalogue): string | undefined =>
  GROUPES_TIRABLES[table](cat).find((g) => !specAuCatalogue(id, g));
/** Tirage d'une Cible (`grantTrait.cible`, `poserDesQualites.cible`) : `pick` tirages sur une table de Cibles. */
const tirageDeCibleSchema = tirageSurTable(tableDeCiblesSchema);
export type TirageDeCible = z.infer<typeof tirageDeCibleSchema>;

/**
 * La déclaration d’une référence à spécialisation porte son catalogue. Le régime est fixé par
 * la clé `<op>.<champ>` dans la famille qui construit le payload.
 */
class ChampAChoixDeclare<T extends TypeEntite = TypeEntite> {
  protected declare readonly marqueNominale: true;
  constructor(readonly cible: T) {}

  ouvrir(regime: RegimeDePorteur) {
    return refOuSpec<T, Record<never, never>>(this.cible, undefined, regime);
  }

  fermer() {
    return refOuSpec(this.cible);
  }
}

export function aChoix<T extends TypeEntite>(cible: T): ChampAChoixDeclare<T> {
  return new ChampAChoixDeclare(cible);
}

/**
 * CHAMP RÉSERVÉ d'un payload d'op : admis par la seule famille dont le porteur le demande (régime `admis`),
 * OMIS partout ailleurs — le `z.strictObject` du payload le refuse alors. Sœur de `ChampAChoixDeclare`,
 * même clé `<op>.<champ>` calculée depuis la POSITION de la déclaration.
 */
class ChampReserveDeclare<N extends z.ZodOptional = z.ZodOptional> {
  protected declare readonly marqueReserve: true;
  constructor(readonly noeud: N) {}
}

/** Déclare un champ réservé au porteur, de forme `noeud`, à sa place dans un payload d'op. */
export function reserve<N extends z.ZodOptional>(noeud: N): ChampReserveDeclare<N> {
  return new ChampReserveDeclare(noeud);
}

/** Payload déclaré par ses champs (au moins un champ à choix ou réservé) : la famille le ferme en `z.strictObject`. */
type FormeDePayload = Readonly<Record<string, z.ZodType | ChampAChoixDeclare | ChampReserveDeclare>>;

/** Contrainte ENTRE champs d'un payload déclaré, posée sur l'objet que la famille ferme. */
type AffinageDePayload = z.core.$ZodCheck<Record<string, unknown>>;

class PayloadDeclare<C extends FormeDePayload = FormeDePayload> {
  constructor(readonly champs: C, readonly meta: MetaDesChamps<FormeDePayload>, readonly affinage?: AffinageDePayload) {}
}
function declarerPayload<C extends FormeDePayload>(champs: C, meta: MetaDesChamps<C>, affinage?: AffinageDePayload): PayloadDeclare<C> {
  return new PayloadDeclare(champs, meta, affinage);
}


/** Prose du retrait du jeu (`banish`) : LDB 85 l.98, l.199. */
export const banishNarrationSchema = enumNomme({ chaos: 'banni aux Royaumes du Chaos', unravel: 'se délite' }, { chaos: 'LDB 85 l.98', unravel: 'LDB 85 l.199' });

/** Une Cible n'est portée que par un type CIBLÉ, et celle d'une op est un Groupe que ce type admet
 *  (`psychology.json`, `cibles`). LDB 21 l.17-19, l.75 ; #3045 */
function refuserLaCibleHorsCiblage(
  type: string, cible: unknown, ctx: z.RefinementCtx, { estCibleType, varianteAdmise }: ReturnType<typeof lireLesCiblesPsy>,
): void {
  if (cible === undefined) return;
  if (!estCibleType(type)) {
    ctx.addIssue({ code: 'custom', path: ['cible'], message: `« ${type} » ne vise aucune Cible : « cible » est refusée.` });
  } else if (!varianteAdmise(type, 'groupe')) {
    ctx.addIssue({ code: 'custom', path: ['cible'], message: `« ${type} » ne vise pas un Groupe : voir ses « cibles » (psychology.json).` });
  }
}

/** MDG 14 l.245-252 */
export const controleDuVivreDeCale = raffinementDeCatalogue<{ vivre?: { id: string } }>((lire) => {
  const cat = lire.catalogueLu('sea-navigation.json');
  return ({ vivre }, ctx) => {
    if (!vivre) return;
    const vivres = cat()['sea-navigation.json']?.longsVoyages.vivresDeCale ?? [];
    if (!vivres.some(({ id }) => id === vivre.id)) {
      ctx.addIssue({
        code: 'custom',
        path: ['vivre'],
        message: `« ${vivre.id} » n'est pas un vivre de la cale (sea-navigation.json, longsVoyages.vivresDeCale : ${vivres.map(({ id }) => id).join(', ')}).`,
      });
    }
  };
});

/** MDG 14 l.245-252 */
export function refuserLeVivreDuNavire(o: { vivre?: { id: string }; provisions?: number }, ctx: z.RefinementCtx): void {
  if (o.vivre && o.provisions == null) ctx.addIssue({ code: 'custom', path: ['provisions'], message: `« provisions » manque : le vivre « ${o.vivre.id} » reçoit un nombre de rations (jours-homme).` });
  if (!o.vivre && o.provisions != null) ctx.addIssue({ code: 'custom', path: ['vivre'], message: `« vivre » manque : les ${o.provisions} rations visent un vivre de la cale.` });
}

/** Une rangée d'une méthode d'intrigue que désigne une intrigue ; jugée contre sa méthode (`controleDeLaMethode`), ou contre
 *  toutes (`controleDesMethodesDIntrigue`). HEPG 51 */
export const rangeeDeMethodeSchema = nommerChamps(z.strictObject({ id: z.string().min(1) }), { id: { label: 'Rangée de la méthode', texte: { regime: 'technique' } } });

/** Refuse un acte, une adhésion ou une complexité qu'aucune méthode d'intrigue du catalogue ne porte. HEPG 51 */
export const controleDesMethodesDIntrigue = raffinementDeCatalogue<{ readonly acte?: { readonly id: string }; readonly adhesion?: { readonly id: string }; readonly complexite?: { readonly id: string } }>((lire) => {
  const cat = lire.catalogueLu('methodeDIntrigue');
  return (v, ctx) => {
    const methodes = collectionDuCatalogue('methodesDIntrigue', cat());
    for (const [champ, collection] of [['acte', 'actes'], ['adhesion', 'adhesions'], ['complexite', 'complexites']] as const) {
      const id = v[champ]?.id;
      if (id !== undefined && !methodes.some((m) => m[collection].some((x) => x.id === id))) ctx.addIssue({ code: 'custom', path: [champ], message: `« ${id} » n’est d’aucune méthode d’intrigue (${collection})` });
    }
  };
});

/** Le SUJET d'un jet : ce qu'il teste, Compétence ou Caractéristique (LDB 12 l.7, l.131). */
export const sujetDuJetSchema = nommerChamps(z.strictObject({
  skill: refOuSpec('skill').optional(),
  characteristic: charKeySchema.optional(),
}), { skill: { label: 'Compétence' }, characteristic: { label: 'caractéristique' } });
export type SujetDuJet = z.infer<typeof sujetDuJetSchema>;

/** Un Soutien à chacun des Tests `tests` ; une Compétence sans Spécialisation vaut pour toutes (`refCouvre`) ; `bonus` : ce
 *  qu'il vaut, au lieu de celui de tout aidant (`assistBonus`). ADE3 71 l.11 ; VDM 13 l.493 ; ADE3 11 l.21-23 */
export const soutienSchema = nommerChamps(z.strictObject({
  tests: listeSansCle(z.array(nommerChamps(sujetDuJetSchema.pick({ skill: true }).required(), { skill: { label: 'Compétence' } })).min(1)),
  bonus: z.number().int().positive().optional(),
}), { tests: { label: 'Tests soutenus' }, bonus: { label: 'Soutien' } });

/** Une marque lue sur un établissement : posée, et son compte au moins `min` quand il est nommé. DSLF 060 */
const marqueLueSchema = nommerChamps(z.strictObject({ id: z.string().min(1), min: z.number().int().min(1).optional() }), { id: { label: 'marque', texte: { regime: 'technique' } }, min: { label: 'compte au moins' } });

/** Refuse la rangée `rangee` d'aucune table d'effets (`tables.json`). */
function refuserLaRangeeInconnue(rangee: string, cat: Catalogue, ctx: z.RefinementCtx): void {
  if (collectionDuCatalogue('effectTables', cat).some((table) => table.entries.some((r) => r.id === rangee))) return;
  ctx.addIssue({ code: 'custom', path: ['rangee'], message: `« ${rangee} » n’est la rangée d’aucune table.` });
}

/** Refuse la marque `marque` qu'aucune des `sortes` ne déclare (`lieux-services.json`, `marques`). */
function refuserLaMarqueInconnue(sortes: readonly string[], marque: string, cat: Catalogue, ctx: z.RefinementCtx, path: (string | number)[]): void {
  if (sortes.some((id) => entreeDe('lieuxServices', id, cat)?.marques?.some((m) => m.id === marque))) return;
  ctx.addIssue({ code: 'custom', path, message: `« ${marque} » n’est une marque d’aucune des sortes ${sortes.join(', ')}.` });
}

/** Ce qui se joue entre une Entreprise et son concurrent (op `rivalite`). ADE3 09 l.31 (maison) */
const gesteDeRivaliteSchema = enumNomme({ ouvrir: 'un concurrent s’installe ou grandit', debaucher: 'ses gens débauchés', menacer: 'ses gens intimidés', frapper: 'ses gens battus', subir: 'un employé perdu à cause de lui' });

/** Le concurrent d'une Entreprise, dans sa ville : ouvert, ou ayant des gens qu'elle, bâtie, peut engager (`rivalDe`,
 *  `aDesGens`). ADE3 09 l.31 */
const etatDuRivalSchema = enumNomme({ ouvert: 'ouvert', peuple: 'qui a des gens à prendre' });

/** Refuse une `sorte` sans ce qu'elle déclare (`dElle`), ou l'inverse : l'op qui n'a ni l'une ni l'autre vise l'Entreprise du
 *  héros. */
function refuserSansSaSorte(sorte: unknown, dElle: unknown, ctx: z.RefinementCtx, champ: string): void {
  if ((sorte === undefined) !== (dElle === undefined)) ctx.addIssue({ code: 'custom', path: [champ], message: `\`${champ}\` et \`sorte\` vont ensemble : sans eux, l’op vise l’Entreprise du héros.` });
}

/** Refuse la sorte `sorte` dont un héros ne peut être membre : elle ne fixe aucun quota (`lieux-services.json`,
 *  `quotaParNiveau`). DSLF 061 l.11 */
function refuserSansQuota(sorte: string, cat: Catalogue, ctx: z.RefinementCtx): void {
  if (!entreeDe('lieuxServices', sorte, cat)?.quotaParNiveau) ctx.addIssue({ code: 'custom', path: ['sorte', 'id'], message: `la sorte « ${sorte} » ne fixe aucun quota.` });
}

/** Les champs d'une Source de revenu neuve : son id, son nom, ses Tests de gain, sans Difficulté (celle des Revenus vaut),
 *  et son Statut ; repris par les Sources des niveaux (`grammaire/etablissement.ts`). ADE3 06 l.40 */
export const champsDeSourceNeuve = {
  id: z.string().min(1),
  label: z.string().min(1),
  tests: z.lazy(() => z.array(testFixeSchema).min(1).refine((tests) => tests.every((test) => test.difficulty === undefined), { message: 'une Source ne porte pas de Difficulté : celle des Revenus vaut' })),
  statut: statutSchema,
};
/** Une Source de revenu neuve (`champsDeSourceNeuve`). ADE3 14 l.37 */
export const sourceNeuveSchema = nommerChamps(z.strictObject(champsDeSourceNeuve), { id: { label: 'identifiant', texte: { regime: 'technique' } }, label: { label: 'nom', texte: { regime: 'designation' } }, tests: { label: 'Tests de gain' }, statut: { label: 'Statut' } });
/** Une Source de revenu d'une sorte d'Entreprise, nommée par son id (`apporte.sources`, `lieux-services.json`).
 *  ADE3 15 l.27 ; ADE3 19 l.29 */
export const sourceNommeeSchema = nommerChamps(affinerAvecCatalogues(z.strictObject({ id: z.string().min(1) }), (lire) => {
  const catalogue = lire.catalogueLu('serviceDeLieu');
  return (o, ctx) => {
    if (!sourcesDuCatalogue(catalogue()).some((src) => src.id === o.id)) ctx.addIssue({ code: 'custom', path: ['id'], message: `« ${o.id} » n’est la Source d’aucune sorte d’Entreprise.` });
  };
}), { id: { label: 'Source', texte: { regime: 'technique' } } });
/** La portée ENTREPRISE d'une op de Revenus de la période : les Revenus pris par une Source de l'Entreprise du héros visé
 *  (`parLEntreprise`), de tous ses investisseurs (`investisseurs`, l'op posée sur l'Entreprise, `Entreprise.periode`), par
 *  la Source la plus prise ou par la Source nommée (`sourceVisee`), jusqu'à la fin de la prochaine aventure
 *  (`pourLaProchaineAventure`). ADE3 09 l.15, l.31, l.35, l.67 ; ADE3 19 l.29 */
const champsDuModExecuteDeRevenus = {
  pourLaProchaineAventure: enumNomme({ jusquALaFin: 'jusqu’à la fin de la prochaine aventure' }).optional(),
};
const champsDeLaPorteeDeLEntreprise = {
  parLEntreprise: z.literal(true).optional(),
  investisseurs: z.literal(true).optional(),
  sourceVisee: z.union([variante('Source la plus prise', enumNomme({ laPlusPrise: 'la Source la plus prise' })), sourceNommeeSchema]).optional(),
  ...champsDuModExecuteDeRevenus,
};
const metaDeLaPorteeDeLEntreprise = {
  parLEntreprise: { label: 'par une Source de son Entreprise' }, investisseurs: { label: 'tous ses investisseurs' },
  sourceVisee: { label: 'Source visée' }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' },
} as const;
/** Une portée d'Entreprise se compose : ses investisseurs, la Source visée et la durée lui appartiennent, et le groupe
 *  ne s'y mêle pas. */
const porteeDeLEntrepriseJugee = (v: { parLEntreprise?: true; investisseurs?: true; sourceVisee?: unknown; pourLaProchaineAventure?: string; groupe?: true }, ctx: z.RefinementCtx): void => {
  if ((v.investisseurs || v.sourceVisee) && !v.parLEntreprise) ctx.addIssue({ code: 'custom', message: '`investisseurs` et `sourceVisee` exigent `parLEntreprise`.' });
  if (v.pourLaProchaineAventure && !v.investisseurs) ctx.addIssue({ code: 'custom', message: '`pourLaProchaineAventure` d’une op de Revenus exige `investisseurs` : seule l’Entreprise porte la période au-delà de la clôture.' });
  if (v.groupe && v.parLEntreprise) ctx.addIssue({ code: 'custom', message: '`groupe` exclut la portée d’une Entreprise.' });
};
/** Une op jouée au début de la prochaine aventure, reportée à la clôture de l'intermède (`reporterALaProchaineAventure`). */
const champDuDebutDAventure = { pourLaProchaineAventure: enumNomme({ pendant: 'au début de la prochaine aventure' }).optional() };
const metaDuDebutDAventure = { pourLaProchaineAventure: { label: 'pour la prochaine aventure' } };
/** Ce que le porteur retranche d'une touche subie : tout (LDB 85 l.134), des Dégâts, des Blessures une fois comptées, ou une
 *  part des Blessures qu'inflige un membre d'un Groupe. ADE II 04 l.468, l.481, l.483 */
const champsDeLAttenuation = { op: z.literal('mitigateIncoming') };
const metaDeLAttenuation = { op: { label: 'opération' }, mode: { label: 'mode' } } as const;
/** Ce contre quoi une atténuation joue : l'un de ces Types, aucun de ceux-là, le magique ou le reste, et d'où vient le coup.
 *  LDB 85 l.134 ; DPG 34 l.149, l.201 ; VDM 04 l.495 ; VDM 06 l.315, l.484 */
const porteeDeLAttenuationSchema = nommerChamps(z.strictObject({
  types: refs('damageType', { min: 1 }).optional(),
  saufTypes: refs('damageType', { min: 1 }).optional(),
  magique: z.boolean().optional(),
  provenance: enumNomme({ coup: 'porté par une arme', distanceOuSort: 'à distance ou par un Sort', autre: 'ni attaque d’arme ni Sort' }).optional(),
}).refine((v) => Object.values(v).some((x) => x !== undefined), 'une portée nomme au moins un critère'), {
  types: { label: 'Types de Dégâts', hint: 'Absents : tout Type', texte: { regime: 'technique' } }, saufTypes: { label: 'sauf ces Types', texte: { regime: 'technique' } },
  magique: { label: 'Dégâts magiques', hint: 'Absent : magiques ou non' }, provenance: { label: 'provenance', hint: 'Absente : toute provenance' },
});
/** Le JET : ce qu'il teste et sa Difficulté (LDB 12 l.7, l.137) — forme partagée, sans refine. */
export const jetSchema = nommerChamps(z.strictObject({
  ...sujetDuJetSchema.shape,
  difficulty: difficultySchema.optional(),
}), { ...metaDesChamps(sujetDuJetSchema, { exigees: true }), difficulty: { label: 'difficulté' } });

/** Le Test que demande un passif : amortir un coup d'arme. VDM 11 l.288 */
const testDUnPassifSchema = nommerChamps(jetSchema.required({ difficulty: true }).superRefine((v, ctx) => {
  nommerCeQueTesteLeJet(v, ctx);
}), metaDesChamps(jetSchema, { exigees: true }));
const champContre = { contre: porteeDeLAttenuationSchema.optional() };
const metaDuContre = { contre: { label: 'contre ce qui blesse', hint: 'Absent : tout' } } as const;
const attenuationSubieSchema = z.discriminatedUnion('mode', [
  variante('Annuler', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('nullify'), ...champContre,
  }), { ...metaDeLAttenuation, ...metaDuContre })),
  variante('Dégâts en moins', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('degats'), amount: formuleAuDRSchema, coupNulSansBlessure: z.literal(true).optional(), ...champContre,
    test: testDUnPassifSchema.optional(), renvoi: z.literal(true).optional(),
  }).superRefine((o, ctx) => {
    if (o.amount === 0) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'un montant nul ne change rien' });
    refuserLesLecturesDuDR(ctx, 'amount', o.amount, !!o.test);
    if (o.test && o.contre?.provenance !== 'coup') ctx.addIssue({ code: 'custom', path: ['contre'], message: 'un Test n’amortit que ce que porte une arme : « provenance: coup »' });
    if (o.renvoi && !o.test) ctx.addIssue({ code: 'custom', path: ['renvoi'], message: 'seul un coup amorti par un Test se renvoie' });
  }), {
    ...metaDeLAttenuation, amount: { label: 'Dégâts en moins', hint: 'Négatif : en plus' }, coupNulSansBlessure: { label: 'un coup à 0 Dégât ne blesse pas' }, ...metaDuContre,
    test: { label: 'au prix d’un Test', hint: 'Absent : d’office' }, renvoi: { label: 'un coup à 0 Dégât est renvoyé' },
  })),
  /** VDM 04 l.495 */
  variante('Le DR seul', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('drSeul'), ...champContre,
  }), { ...metaDeLAttenuation, ...metaDuContre })),
  /** LDB 48 l.262 ; CRB 071 l.153 */
  variante('Sauvegarde', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('sauvegarde'), trait: traitInstanceSchema, contre: porteeDeLAttenuationSchema,
  }).superRefine((o, ctx) => {
    refuserLaFourchette(o.trait, ctx, ['trait']);
    if (o.trait.value === undefined) ctx.addIssue({ code: 'custom', path: ['trait', 'value'], message: `Sauvegarde : le Trait « ${o.trait.id} » porte son Indice (LDB 85 l.278).` });
  }), { ...metaDeLAttenuation, trait: { label: 'Trait' }, contre: { label: 'contre ce qui blesse' } })),
  variante('Blessures en moins', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('blessures'), dice: diceSpecSchema,
  }), { ...metaDeLAttenuation, dice: { label: 'Blessures en moins' } })),
  /** DPG 34 l.173 */
  variante('Blessures plafonnées', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('plafond'), blessures: z.int().min(1),
  }), { ...metaDeLAttenuation, blessures: { label: 'Blessures au plus, à chaque fois' } })),
  variante('Blessures divisées', nommerChamps(z.strictObject({
    ...champsDeLAttenuation, mode: z.literal('diviser'), par: z.int().min(2), groupe: ref(ouReserve(idDe('groupe', CIBLE_D_APPARTENANCE, { nue: true }), ARG_TEMPLATE)),
  }), { ...metaDeLAttenuation, par: { label: 'Blessures divisées par' }, groupe: { label: 'infligées par' } })),
]);
/** Le Test qui perce ce qui cache un corps (ops `inapercu`, `percer`) ; `contre` : le DR d'Incantation à battre, ou le même
 *  Test joué par l'auteur ; `talent` : seul son possesseur le joue. CRB 071 l.565-571 ; LDB 48 l.625-637 ; VDM 04 l.434 */
export const testDeReperageSchema = nommerChamps(z.strictObject({
  ...sujetDuJetSchema.shape,
  difficulty: difficultySchema,
  contre: enumNomme({ incantation: 'le Test d’Incantation', lanceur: 'le même Test du lanceur' }).optional(),
  talent: ref('talent').optional(),
}).superRefine((v, ctx) => {
  nommerCeQueTesteLeJet(v, ctx);
  designeUneVoie(v, ctx);
}), { ...metaDesChamps(sujetDuJetSchema, { exigees: true }), difficulty: { label: 'difficulté' }, contre: { label: 'opposé à' }, talent: { label: 'réservé au Talent' } });
/** Le canal passif garde le diagnostic d’un marquage de Blessures au total au niveau du champ. */
function cleRefuseeDuModPassif(valeur: unknown): CleRefusee | undefined {
  if (!estObjet(valeur) || valeur.attr !== 'wounds') return undefined;
  return {
    cle: 'auTotal',
    message: '« auTotal » n’agit que sur une liste d’opérations EXÉCUTÉE (consommable, manœuvre, sort) : '
      + 'une liste passive ne marque pas ses modificateurs de Caractéristique. Retirer « auTotal ».',
  };
}

/** Passif : le porteur inverse les Tests que visent ses champs, sans rien consommer ; ou l'incantation d'un ennemi.
 *  LDB 12 l.42 ; CRB 024 l.50-54 ; DPG 34 l.237, l.249, l.337, l.349 */
const inversionPassiveSchema = nommerChamps(z.strictObject({
  op: z.literal('grantReverseToken'), ...sujetDuJetSchema.shape,
  contexte: contexteDeTestSchema.optional(),
  menace: z.lazy(() => menaceSchema).optional(),
  groupes: refs('groupe', { min: 1, sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
  incantationAdverse: enumNomme({ contreLePorteur: 'lancée contre le porteur', enVue: 'lancée en vue du porteur' }).optional(),
}).refine((o) => !o.incantationAdverse || Object.keys(o).length === 2, { message: '`incantationAdverse` désigne à lui seul le Test inversé', path: ['incantationAdverse'] }), {
  op: { label: 'opération' }, skill: { label: 'Compétence' }, characteristic: { label: 'Caractéristique du Test' }, contexte: { label: 'contexte du Test' },
  menace: { label: 'menace résistée', texte: { regime: 'technique' } }, groupes: { label: 'envers les groupes', texte: { regime: 'technique' } }, incantationAdverse: { label: 'incantation d’un ennemi' },
});
const metaDeLaSuspensionDeTalents = { op: { label: "opération" }, talents: { label: "Talents suspendus", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } } as const;
const nomDOpTourImpose = { op: z.literal('tourImpose') };
const nomDOpSuppressTalents = { op: z.literal('suppressTalents') };
/** Passif (symptôme) : la suspension dure tant que la source émet, sans durée. CRB 039 l.187 */
const suspensionDeTalentsPassiveSchema = structureDuDomaine(nommerChamps(z.strictObject({ ...nomDOpSuppressTalents, talents: listeSansCle(z.array(ref('talent')).min(1)) }), metaDeLaSuspensionDeTalents),
  { raison: 'seul le passif d’un symptôme suspend des Talents sans durée (régime `suspensionsPassives`) : `passiveMods` lit `effectiveTalents`, aucun lecteur général ne peut la lire', ticket: 7310 });
/** L'échéance en Pénitences achevées de ce qu'une op pose (`Duration`, échelle `penitences`). LDB 40 l.81, l.85-86 */
const champDEcheanceEnPenitences = { penitences: z.number().int().min(1).optional() };
const metaDEcheanceEnPenitences = { penitences: { label: 'durée en Pénitences achevées' } } as const;
const metaDesJoursDeSuspension = { durationDays: { label: 'durée en jours', hint: 'Absente : la durée de l’effet', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } } as const;
/** Exécuté : la suspension des Talents nommés, de tous (LDB 51 l.49), ou de celui qui a servi à lancer le Sort (`OpsCtx.sortDuContrecoup`), pour des
 *  jours, jusqu'à N Pénitences, sans échéance, ou la durée du contexte. LDB 40 l.80, l.86, l.88 ; CRB 070 l.193 */
const suspensionDeTalentsExecuteeSchema = z.union([
  nommerChamps(
    z.strictObject({
      ...nomDOpSuppressTalents, durationDays: formulaSchema.optional(), ...champDEcheanceEnPenitences, sansEcheance: z.literal(true).optional(),
      talents: z.union([nommerNoeud(z.literal('tous'), { label: 'tous ses Talents' }), nommerNoeud(listeSansCle(z.array(ref('talent')).min(1)), { label: 'ces Talents' })]),
    }).refine((o) => [o.durationDays, o.penitences, o.sansEcheance].filter((d) => d !== undefined).length <= 1, { path: ['durationDays'], message: 'Une suspension de Talents a une seule échéance, ou `sansEcheance`.' }),
    { ...metaDeLaSuspensionDeTalents, ...metaDesJoursDeSuspension, ...metaDEcheanceEnPenitences, sansEcheance: { label: 'sans échéance' } },
  ),
  nommerChamps(
    z.strictObject({ ...nomDOpSuppressTalents, talentDuSort: z.literal(true), durationDays: formulaSchema.optional() }),
    { op: { label: 'opération' }, talentDuSort: { label: 'Talent du Sort lancé' }, ...metaDesJoursDeSuspension },
  ),
]);
/** Exécuté (sort) : formule et échelle par DR, résolues en nombre à la pose (`applyOps`). LRCC 23 l.467 `sansCumul` : il prend
 *  la place de celui que la même source a posé. VDM 11 l.376 */
const modDeMouvementExecuteSchema = nommerChamps(
  z.strictObject({ op: z.literal('moveMod'), mod: formuleSansTirageSchema, perSL: perSLSchema.optional(), max: z.number().int().positive().optional(), sansCumul: z.literal(true).optional() }),
  { ...metaDuModDeMouvement, mod: { label: 'Mouvement (±)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, perSL: { label: 'par DR' }, max: { label: 'Mouvement au plus' }, sansCumul: { label: 'remplace celui de la même source' } },
);

/** Ce que l'op `reveler` dit d'une personne, d'un mort et d'un objet. ADE II 02 l.829 ; VDM 04 l.533 ; VDM 05 l.350 ; VDM 09 l.465 ; LDB 47 l.53 ; RM 48 l.51 */
export const champsRevelesSchema = enumNomme({
  corruption: 'la Corruption', motivation: 'la Motivation', destinee: 'la Destinée', intention: 'l’intention', cause: 'la cause de la mort', date: 'la date de la mort', espece: 'l’espèce',
  ambitions: 'les Ambitions', sante: 'la santé', attributPhysique: 'l’Attribut physique le plus élevé', traits: 'des Traits', sorts: 'les Sorts en cours', malefices: 'les maléfices',
  magie: 'les Vents qui l’imprègnent', mutations: 'les mutations', metal: 'le métal porté', auteur: 'l’auteur de l’effet', danger: 'le poison ou le piège',
  sorcier: 's’il lance des Sorts', specialisation: 'sa meilleure Focalisation',
});
/** La nature des lieux que dit l'op `reveler`. LDB 48 l.702 ; VDM 06 l.506 ; DSLF 018 l.33 */
export const natureDesLieuxSchema = enumNomme({ naturels: 'reliefs, forêts et eaux', telluriques: 'lignes de force et cercles de pierres', receleurs: 'receleur le plus proche' });
/** De quoi se dit un champ de `champsRevelesSchema` : un mort, un objet, sinon une personne. */
const SUJET_DU_CHAMP: Partial<Record<z.infer<typeof champsRevelesSchema>, 'mort' | 'objet'>> = { cause: 'mort', date: 'mort', espece: 'mort', danger: 'objet' };
/** Les objets d'une op sur les biens de sa cible : ceux que `cibleObjet` retient, un seul au choix de la cible sans `nombre`, sinon l'instance
 *  désignée. LDB 47 l.97 ; VDM 10 l.465 */
const CHAMPS_D_OBJET_AU_CHOIX = { cibleObjet: cibleObjetSchema.optional(), objet: z.string().min(1).optional() };
const META_D_OBJET_AU_CHOIX = {
  cibleObjet: { label: 'objets de la cible', hint: 'Vide : celui que vise le sort' },
  objet: { label: 'instance désignée', texte: { regime: 'technique' } },
} as const;
/** La durée d'horloge propre à une op qui altère un objet ; absente, celle du contexte. */
const CHAMPS_DE_DUREE_D_OBJET = { durationMinutes: formulaSchema.optional(), durationHours: formulaSchema.optional(), durationDays: formulaSchema.optional() };
const META_DE_DUREE_D_OBJET = {
  durationMinutes: { label: 'durée en minutes', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  durationHours: { label: 'durée en heures', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  durationDays: { label: 'durée en jours', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
} as const;

/** Le nombre de jets que sert un modificateur : sans valeur, chacun de sa portée. VDM 07 l.439 */
const AU_PROCHAIN = { prochain: 'au seul prochain jet de sa portée' } as const;
const usageDeModificateurSchema = enumNomme(AU_PROCHAIN);
/** Les usages d'un `testMod` : au prochain Test, ou à celui que son porteur choisit avant de le jeter. PDTC 27 l.363 ; DSLF 018 l.51 ; DSLF 019 l.21 */
export const usageDeTestModSchema = enumNomme({ ...AU_PROCHAIN, auChoix: 'à un jet de sa portée, au choix du porteur' });

/** La portée commune des passifs `issueDuTest` et `deuxJets` : une Compétence, une Caractéristique, un contexte, une
 *  Condition jugée au Test. */
const champsDePorteeDuTest = {
  skills: listeSansCle(z.array(ref('skill')).min(1)).optional(),
  characteristic: charKeySchema.optional(),
  contexte: contexteDeTestSchema.optional(),
  quand: z.lazy((): z.ZodType<ConditionDuTest> => conditionDuTestSchema).optional(),
};
const META_DE_PORTEE_DU_TEST = {
  skills: { label: 'Compétences visées', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } }, characteristic: { label: 'caractéristique' },
  contexte: { label: 'contexte du Test', hint: 'Absent : tout Test' }, quand: { label: 'quand', hint: 'Absent : à tout Test de sa portée' },
} as const;

/** Les bornes d'un `testMod` : les Groupes s'y nomment ou s'y lisent à l'événement, `psych` n'y borne que le contexte `psych`,
 *  un terrain que le DR. LDB 09 l.126 ; CRB 115 l.292 ; DSLF 060 l.49 ; GMB 23 l.23 ; HEPG 16 l.42 */
const verifierLeModDeTest = z.superRefine<Record<string, unknown>>((o, ctx) => {
  const refuser = (champ: string, message: string) => ctx.addIssue({ code: 'custom', path: [champ], message });
  if (o.groupes && o.groupesAdverses) refuser('groupesAdverses', '`groupes` nomme les Groupes visés, `groupesAdverses` les lit à l’événement : l’un ou l’autre');
  if (o.usage === 'auChoix' && o.unite !== undefined && o.unite !== 'dr') refuser('usage', '`auChoix` se joue en pourcentage ou en DR');
  for (const champ of ['sense', 'groupes', 'groupesAdverses', 'diseases'])
    if (o.usage && o[champ]) refuser(champ, `le jet qui éteint un \`usage\` ne porte pas \`${champ}\``);
  if (o.surReussite && (o.unite !== 'dr' || o.usage)) refuser('surReussite', '`surReussite` ajoute des DR à tout Test réussi de sa portée : `unite: "dr"`, sans `usage`');
  if (o.jusqua && o.unite !== 'cran') refuser('jusqua', '`jusqua` borne un `testMod` en crans');
  if (o.duBras && o.unite !== 'dr') refuser('duBras', '`duBras` borne un `testMod` en DR');
  if (o.terrain && o.unite !== 'dr') refuser('terrain', '`terrain` borne un `testMod` en DR');
  if (!uneSeuleEcheance(o as Parameters<typeof uneSeuleEcheance>[0])) ctx.addIssue({ code: 'custom', ...ECHEANCE_UNIQUE });
  if (o.durationDays !== undefined && (o.durationRounds !== undefined || o.durationMinutes !== undefined || o.jusquALaFinDuProchainTour)) refuser('durationDays', ECHEANCE_UNIQUE.message);
  if (o.psych && o.contexte !== 'psych') refuser('psych', '`psych` borne un `testMod` de contexte `psych`');
  if (o.domains && o.contexte !== 'incantation' && o.contexte !== 'dissipation') refuser('domains', '`domains` borne un `testMod` de contexte `incantation` ou `dissipation`');
  if (o.siVise && (o.contexte !== 'dissipation' || o.unite !== 'dr')) refuser('siVise', '`siVise` borne un `testMod` en DR de contexte `dissipation`');
  if (o.saufContexte && o.contexte) refuser('saufContexte', '`contexte` et `saufContexte` s’excluent');
  if (o.saufContexte && o.unite !== 'dr') refuser('unite', '`saufContexte` borne un `testMod` en DR');
});

const ciblePsyDeGroupe = ref(idDe('groupe', undefined, { nue: true }));
const ciblePsyIndividuelle = nommerChamps(z.strictObject({ personnage: z.string() }), {
  personnage: { label: 'personnage', texte: { regime: 'technique', usage: 'identifiant du personnage ciblé' } },
});
/** Ce qu'un passif d'arme exige de la cible du coup, sans la nommer. DPG 34 l.59, l.401 */
export const cibleSelonLePorteurSchema = enumNomme({ plusGrand: 'une cible plus grande que le porteur', enVol: 'une cible qui vole' });
/** Ce qu'un passif d'arme exige de la cible du coup : une Cible (un Groupe, ou celle que nomme l'argument), ou ce qu'elle est
 *  devant le porteur. SEULE lecture : `viseParLePassif` (`engine/enversDuPassif.ts`). ADE II 04 l.245 ; DPG 34 l.53, l.59, l.401 */
const enversDuPassifDArmeSchema = z.union([
  variante('Selon le porteur', cibleSelonLePorteurSchema),
  ref(ouReserve(idDe('groupe', CIBLE_D_APPARTENANCE), ARG_TEMPLATE)),
]);
export type EnversDuPassifDArme = z.output<typeof enversDuPassifDArmeSchema>;
/** La Cible d'un Trait psy, un Groupe ou un personnage (`RefDeCible`). */
export const ciblePsyExecutee = z.union([ciblePsyDeGroupe, ciblePsyIndividuelle]);

const champsDePosePsy = {
  op: z.literal('beginPsych'),
  type: ref(idDe('psychology', undefined, { nue: true })),
  indice: formulaSchema.optional(),
  active: z.boolean().optional(),
};

const metaDePosePsy = {
  op: { label: 'opération' },
  type: { label: 'état psychologique', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } },
  indice: { label: 'Indice', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  active: { label: 'subi' },
} as const;

export const sourceDeLaPosePsy = enumNomme({ caster: 'le lanceur' });

const posePsyExecutee = nommerChamps(z.strictObject({
  ...champsDePosePsy,
  cible: ciblePsyExecutee.optional(),
  source: sourceDeLaPosePsy.optional(),
  sourceId: z.string().optional(),
  cause: ref('action').optional(),
  ...CHAMPS_D_ECHEANCE,
  calmeDR: formulaSchema.optional(),
  surmontee: z.boolean().optional(),
  lastTestRound: z.number().optional(),
  fromTest: z.boolean().optional(),
}), {
  ...metaDePosePsy,
  cible: { label: 'cible' },
  source: { label: 'causé par' },
  sourceId: { label: 'source de l’état', texte: { regime: 'technique', usage: 'identifiant de la source à l’exécution' } },
  cause: { label: 'action qui l’a causé' },
  ...META_D_ECHEANCE,
  calmeDR: { label: 'DR de calme' },
  surmontee: { label: 'surmontée' },
  lastTestRound: { label: 'Round du dernier Test' },
  fromTest: { label: 'issu d’un Test' },
});

type LiensChampsDOps<O, V, P, F, D, FS = F> = {
  op: () => z.ZodType<O>;
  /** Les ops d'un conteneur imbriqué joué une fois par héros visé (`delayed.ops`, programmées en feuille de scène par
   *  cible ; ops des dévots d'un `tirageDeDivinite`) : ouvert aux ops du monde jouées sur les héros visés
   *  (`REGIMES_DES_HEROS_VISES`), quelle que soit la famille qui le porte. #5650 #5676 */
  opDesHerosVises: () => z.ZodType<V>;
  /** La liste d'une op différée, dont la durée est celle de ce que ses ops portent. */
  opDifferee: () => z.ZodType<V>;
  passifs: () => z.ZodType<P>;
  /** Les passifs qu'une op `aura` projette : un Trait psychologique y vise son porteur (`traitsPsyProjetes`). TOS 28 l.133 */
  passifsDAura: () => z.ZodType<P>;
  flow: () => z.ZodType<F>;
  /** Le Flow d'un conteneur imbriqué joué par `runFlow` : celui de la famille de scène (`REGIMES_DE_SCENE`). #5650 #5663 */
  flowJoueEnScene: () => z.ZodType<FS>;
  /** Le Flow d'une op que joue le walker de combat (`applyLeafOps`), ouvert aux ops de ses crochets. EDOC 13 l.321 ; VDM 11 l.263 */
  flowDuWalker: () => z.ZodType<F>;
  /** Le Flow de la traversée d'une zone, dont la durée est celle de ce que ses ops posent (`dureeEtSortDeLaZone`, `noyau/monde/zones.ts`). VDM 10 l.449-455 */
  flowDeTraversee: () => z.ZodType<F>;
  declenche: () => z.ZodType<D>;
  /** L'effet déclenché que porte un effet actif : la Condition `cibleEnVue` y lit la cible que retient son Sort. PDTC 27 l.63 */
  declencheDUnEffetActif: () => z.ZodType<D>;
};

type CleRefusee = { cle: string; message: string };
const diagnosticsDeCharge = z.registry<{
  branche?: (valeur: unknown) => number | undefined;
  cleRefusee?: (valeur: unknown) => CleRefusee | undefined;
}>();

function brancheDeRollTable(valeur: unknown): 0 | 1 | undefined {
  if (!estObjet(valeur)) return undefined;
  const inline = valeur.entries !== undefined;
  if (inline === (valeur.table !== undefined)) return undefined;
  return inline ? 0 : 1;
}

/** La cotisation explicite de tout l'effectif, groupe et réserve. MyEdO/game#5251 */
export const porteeDeCotisationSchema = enumNomme({ compagnie: 'Compagnie' });
export const provenanceDObjetSchema = enumNomme({ target: 'de la cible' });
export type PorteeDeCotisation = z.output<typeof porteeDeCotisationSchema>;
const metaDeLaCotisation = { portee: { label: 'Cotisation de la compagnie' } };

const metaDuMontant = { brass: { label: 'sous de cuivre', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } } as const;
/** Un montant en sous de cuivre, l'unité de compte de `engine/money.ts`. */
const montantSchema = nommerChamps(z.strictObject({ brass: formulaSchema }), metaDuMontant);
/** Un montant lu avant tout jet : sa formule n'admet aucun terme de jet (`formuleSansTirageSchema`). */
export const montantSansTirageSchema = nommerChamps(z.strictObject({ brass: formuleSansTirageSchema }), metaDuMontant);

/** Qui paie un prix : les bourses du groupe, celle d'un seul héros (le décideur d'un `choix`, sinon le meneur), ou celles
 *  de toute la compagnie (`resoudreLePrix`). MyEdO/game#5468 */
export const payeurSchema = enumNomme({ groupe: 'Groupe', heros: 'Héros', compagnie: 'Compagnie' });

/** Des objets d'un prix : `count` unités du trapping `objet`, ou `enc` points d'Encombrement de la marchandise `fret`
 *  pris au fret du lieu où se tient le groupe (`EtatDeJeu.fretDesLieux`). `docs/plans/2026-12-01-lieu-unique.md` § 7.4 ;
 *  Lustria 86 l.40 */
export const objetsDuPrixSchema = listeSansCle(z.array(z.union([
  nommerChamps(z.strictObject({ objet: objetDonneSchema, count: z.number().int().min(1) }), { objet: { label: 'objet' }, count: { label: 'nombre' } }),
  nommerChamps(z.strictObject({ fret: ref('cargo'), enc: z.number().int().min(1) }), { fret: { label: 'fret' }, enc: { label: 'Encombrement' } }),
])).min(1));

const metaDesChampsDuPrix = { montant: { label: 'montant' }, objets: { label: 'objets' }, payeur: { label: 'payeur' } } as const;
/** Le prix d'un service payé hors de la portée d'un Flow qui lie : son montant, sans tirage, les objets qu'il prend s'il en
 *  prend, et qui le paie. MyEdO/game#5468 */
export const prixSchema = nommerChamps(z.strictObject({ montant: montantSansTirageSchema, objets: objetsDuPrixSchema.optional(), payeur: payeurSchema }), metaDesChampsDuPrix);
export type PrixSansTirage = z.output<typeof prixSchema>;
/** Le PNJ qui exécute une tâche payée : son profil du Bestiaire, sa carrière, le Niveau qu'il y a atteint. */
export const executantSchema = nommerNoeud(nommerChamps(z.strictObject({ profil: ref('creature'), carriere: ref('career'), niveau: z.number().int().min(1).max(4) }), { profil: { label: 'profil' }, carriere: { label: 'carrière' }, niveau: { label: 'niveau' } }), { label: 'personne' });
/** L'expert qu'un héros connaît (`Combatant.expertConnu`) : la personne (`executantSchema`), son nom, son sexe, et l'id du
 *  héros qu'elle est une fois engagée (`engage`) ; `trompeur`, le beau parleur. LDB 23 l.118, l.126 ; CRB 048 l.88 ; MyEdO/game#7489 */
export const expertConnuSchema = nommerChamps(z.strictObject({ ...executantSchema.shape, nom: z.string().min(1), sexe: sexeSchema, engage: z.string().min(1).optional(), trompeur: z.literal(true).optional() }), {
  ...metaDesChamps(executantSchema, { exigees: true }), nom: { label: 'nom', texte: { regime: 'designation' } }, sexe: { label: 'sexe' }, engage: { label: 'héros engagé', texte: { regime: 'technique' } }, trompeur: { label: 'beau parleur' },
});
export type ExpertConnu = z.output<typeof expertConnuSchema>;
/** Le montant d'un prix lu sur l'Entreprise du héros qui le paie, ou sur l'établissement de la sorte `sorte` qu'il tient
 *  (`bienDuHeros`) : `pct` pour cent de son coût de référence (`cout`), de l'intérêt de son niveau (`interet`), ou du
 *  dernier coût payé pour l'établissement (`dernierCout`). ADE3 09 l.39 ; ADE3 10 l.31 ; ADE3 17 l.33 ; DSLF 060 l.11, l.15 */
const montantDeLEntrepriseSchema = nommerChamps(z.strictObject({
  deLEntreprise: nommerChamps(z.strictObject({
    base: enumNomme({ cout: 'coût de référence', interet: 'intérêt du niveau de l’Entreprise', dernierCout: 'dernier coût payé' }),
    pct: z.number().int().min(1).max(1000),
    sorte: ref('serviceDeLieu').optional(),
  }).refine((m) => m.base === 'cout' || (m.base === 'dernierCout') === (m.sorte !== undefined), { path: ['base'], message: 'L’intérêt se lit sur l’Entreprise, le dernier coût sur un établissement de `sorte`.' }),
  { base: { label: 'base' }, pct: { label: 'part de la base (%)' }, sorte: { label: 'sorte de l’établissement du payeur' } }),
}), { deLEntreprise: { label: 'lu sur l’Entreprise du payeur' } });
/** Le prix d'un nœud `choix` : son montant peut définir la valeur liée tirée au départ du Flow (`formuleLieeSchema`), ou se
 *  lire sur l'Entreprise du héros qui le paie (`deLEntreprise`, payeur `heros`) ; un montant refusé l'est par le message
 *  de la forme que sa clé désigne. `potDeVin` : son payeur le négocie
 *  (`potDeVinNegocie`), et la `rangee` d'intégrité du corrompu le multiplie à la gravité de son délit (`foisLeRevenu`, `defs/tables.ts`). MDG 15 l.245-247 ; MyEdO/game#5489 ;
 *  ADE3 09 l.39 ; LDB 11 l.63 ; DSLF 096 l.13-18 */
export const prixDuChoixSchema = nommerChamps(z.strictObject({
  montant: z.union([nommerChamps(z.strictObject({ brass: formuleLieeSchema }), metaDuMontant), montantDeLEntrepriseSchema], {
    error: (iss) => (iss as { errors?: readonly (readonly { message: string }[])[] }).errors?.[estObjet(iss.input) && 'deLEntreprise' in iss.input ? 1 : 0]?.[0]?.message,
  }).optional(),
  objets: objetsDuPrixSchema.optional(),
  payeur: payeurSchema,
  potDeVin: z.union([
    nommerNoeud(z.literal(true), { label: 'au prix dit' }),
    nommerNoeud(nommerChamps(z.strictObject({ rangee: z.string().min(1) }), { rangee: { label: 'intégrité du corrompu', texte: { regime: 'technique' } } }), { label: 'selon l’intégrité du corrompu' }),
  ]).optional(),
}).refine((p) => p.montant !== undefined || p.objets !== undefined, { path: ['montant'], message: 'Un prix a un montant, des objets, ou les deux.' })
  .refine((p) => !p.montant || !('deLEntreprise' in p.montant) || p.payeur === 'heros', { path: ['payeur'], message: 'Un montant lu sur l’Entreprise exige le payeur `heros`.' })
  .refine((p) => p.potDeVin === undefined || p.montant !== undefined, { path: ['potDeVin'], message: 'Un pot-de-vin se négocie sur un montant.' }), { ...metaDesChampsDuPrix, potDeVin: { label: 'pot-de-vin, que le Suborneur négocie' } });
/** Le prix d'une Activité : sans tirage, ou lu sur l'établissement du héros qui la prend. DSLF 059 l.13 ; DSLF 060 l.11 */
export const prixDActiviteSchema = z.union([
  nommerNoeud(prixSchema, { label: 'Un montant' }),
  nommerNoeud(structureDuDomaine(nommerChamps(z.strictObject({ montant: montantDeLEntrepriseSchema, payeur: z.literal('heros') }), { montant: { label: 'montant' }, payeur: { label: 'payeur' } }),
    { raison: 'le prix lu sur l’établissement du héros : seules les Activités (`activities.json`) le composent hors d’un nœud `choix`', ticket: 5482 }), { label: 'Une part de ce qu’a coûté l’établissement' }),
]);
/** Le prix d'un nœud `choix`. */
export type PrixDuChoix = z.output<typeof prixDuChoixSchema>;
/** Le montant d'un prix de nœud `choix`. */
export type MontantDuChoix = NonNullable<PrixDuChoix['montant']>;
/** La part lue sur l'Entreprise du payeur, ou sur son établissement de la sorte nommée. */
export type PartDeLEntreprise = z.output<typeof montantDeLEntrepriseSchema>['deLEntreprise'];
/** Un prix, lié ou non (`FormuleLiee` ⊇ `FormuleSansTirage`), à montant en sous de cuivre. */
export type Prix = Omit<PrixDuChoix, 'montant'> & { montant: Extract<MontantDuChoix, { brass: unknown }> };

const nomDOpJauge = { op: z.literal('jauge') };
const nomDOpCargaison = { op: z.literal('cargaison') };
const nomDOpEquipage = { op: z.literal('equipage') };
const nomDOpPerilDeMer = { op: z.literal('perilDeMer') };
const nomDOpMarcheDuPort = { op: z.literal('marcheDuPort') };
const nomDOpProvisions = { op: z.literal('provisions') };
const nomDOpDeitySkillMod = { op: z.literal('deitySkillMod') };
/** Un décalage de crans d'une qualité de Contact (op `contactEvolue`). DSLF 053 */
const cransDeQualite = z.number().int().refine((n) => n !== 0, 'un décalage nul ne change rien');
const nomDOpLeverLEffetDurable = { op: z.literal('leverLEffetDurable') };
const nomDOpSkillDRBonus = { op: z.literal('skillDRBonus') };
/** Ce qu'une op `issueDeSeance` décide : les issues offertes, leur moment, le DR d'une réussite. */
const champsDIssueDeSeance = { op: z.literal('issueDeSeance'), issues: z.array(issueDuTestSchema).min(1), moment: momentDeLUsageSchema, dr: formuleSansTirageSchema.optional() };
const metaDIssueDeSeance = { op: { label: 'opération' }, issues: { label: 'issues au choix' }, moment: { label: 'moment' }, dr: { label: 'DR de la réussite', hint: 'Absent : +0 DR, ou ce qui manque à un Test étendu' } };
const nomDOpRollTable = { op: z.literal('rollTable') };
const nomDOpGrantWeapon = { op: z.literal('grantWeapon') };

/** Le héros que désigne un état de campagne de forme `heros` (`{ etat }`) : sélecteur de héros (`partySelectorSchema`) et
 *  tenant désigné (`tenantDesigneSchema`). */
export const herosDeLEtatSchema = nommerChamps(z.strictObject({ etat: z.string().min(1, 'Sélecteur « etat » : nommez l’état de campagne qui désigne le héros.') }), { etat: { label: "héros désigné par l’état" , texte: { regime: "technique"} } });

/** Le tenant qu'une op du monde ou une Condition de campagne désigne : une faction du catalogue, le héros d'un état de
 *  campagne de forme `heros`, la compagnie du groupe, sa faction, ou un PNJ de la scène. MSRC 13 l.185 ; #5473 */
export const tenantDesigneSchema = z.union([
  nommerNoeud(tenantDeFactionSchema, { label: 'Une faction' }),
  nommerNoeud(nommerChamps(z.strictObject({ heros: herosDeLEtatSchema }), { heros: { label: 'héros' } }), { label: 'Le héros d’un état de campagne' }),
  nommerNoeud(nommerChamps(z.strictObject({ compagnie: z.literal('groupe') }), { compagnie: { label: 'compagnie' } }), { label: 'La compagnie du groupe' }),
  nommerNoeud(nommerChamps(z.strictObject({ factionDuGroupe: z.literal(true) }), { factionDuGroupe: { label: 'faction du groupe' } }), { label: 'La faction de la compagnie du groupe' }),
  nommerNoeud(nommerChamps(z.strictObject({ pnj: ref(PERSONNAGES_DE_LA_SCENE) }), { pnj: { label: 'PNJ' } }), { label: 'Un PNJ de la scène' }),
]);
export type TenantDesigne = z.output<typeof tenantDesigneSchema>;

/** La compagnie de la partie que désigne une op du monde, refusée si la partie ne l'a pas (`refusDeLaCompagnieDeLOp`), ou
 *  que la prise d'une offre écrit (`avecLEtablissement`) : son id, forgé en partie (`forgerUnId('compagnie')`), hors de
 *  tout catalogue. #5753 */
export const compagnieDeLaPartieSchema = ref(z.string());

/** Une formule, ou l'Indice de l'instance porteuse (`INDICE_TEMPLATE`), substitué par `avecLArgument` (`engine/flowCore`). */
const formuleOuIndice = ouReserve(formuleNommee, nommerNoeud(enumNomme({ [INDICE_TEMPLATE]: 'valeur de l’indice' }), { label: 'valeur de l’indice' }));

/** Un nombre, ou les Points de Péché du lanceur, liés à son lancer (`lierLePeche`, `engine/miscast.ts`). MDG 10 l.284 ; MDG 11 l.162 */
const nombreOuPecheSchema = z.union([nommerNoeud(z.number().int(), { label: 'nombre' }), sinPointsSchema]);

/** La variation de l'op `jauge` : signée, ou `versZero`, contre le signe du score ; `moins` s'en retranche.
 *  MDG 10 l.284 ; MDG 11 l.169 */
const variationDeJaugeSchema = nommerChamps(z.strictObject({
  sign: z.union([...effetSigneSchema.shape.sign.options, enumNomme({ versZero: 'contre le signe du score' })]),
  dice: effetSigneSchema.shape.dice,
  moins: nombreOuPecheSchema.optional(),
}), { sign: { label: 'signe' }, dice: { label: 'dés' }, moins: { label: 'retranché' } });

/** L'op `jauge`, d'une jauge que tient `porteur`, de toute jauge sans lui. MDG 14 l.143-178 ; MDG 15 l.97-124 ; HEPG 09 l.143-150 */
const opJaugeDe = <P extends 'personnage' | undefined = undefined>(porteur?: P) => z.union([
  marquerProduit(nommerChamps(z.strictObject({ ...nomDOpJauge, jauge: ref('jauge', undefined, porteur), delta: z.union([variante('Dés signés', variationDeJaugeSchema), formuleNommee]) }), { op: { label: "opération"  }, jauge: { label: "jauge" }, delta: { label: "variation" } }), 'opJaugeDe', 'variation'),
  marquerProduit(nommerChamps(z.strictObject({ ...nomDOpJauge, jauge: ref('jauge', undefined, porteur), score: z.number().int(), tenue: z.literal(true).optional() }), { op: { label: "opération"  }, jauge: { label: "jauge" }, score: { label: "score atteint" }, tenue: { label: "tenu le temps de la feuille" } }), 'opJaugeDe', 'score'),
  marquerProduit(nommerChamps(z.strictObject({ ...nomDOpJauge, jauge: ref('jauge', undefined, porteur), facteur: facteurDeLaJaugeSchema }).check(raffinementDeCatalogue((lire) => {
    const cat = lire.catalogueLu('jauge');
    return (o, ctx) => refuserLeFacteurInconnu(o.jauge.id, o.facteur.id, cat(), ctx, ['facteur', 'id']);
  })), { op: { label: "opération"  }, jauge: { label: "jauge" }, facteur: { label: "facteur" , texte: { regime: "technique"} } }), 'opJaugeDe', 'facteur'),
], {
  error: (iss) => {
    const v = (iss.input ?? {}) as { delta?: unknown; facteur?: unknown; score?: unknown };
    return [v.delta, v.facteur, v.score].filter((x) => x !== undefined).length !== 1
      ? 'Jauge EXCLUSIVE : « delta » (variation tirée), « facteur » (facteur de la jauge) OU « score » (score atteint) — exactement un des trois.'
      : messageDeFormes(iss);
  },
});

/** Ce que l'op `corruptionExposure` abrite : chaque gain de Corruption lié à `align` (tout gain sans elle) appelle ce Test, dont
 *  la réussite l'annule ; `aggravee`, son échec y ajoute ses DR d'échec. HEPG 48 l.33 */
export const paradeDeCorruptionSchema = nommerChamps(z.strictObject({
  align: chaosAlignSchema.optional(),
  skill: ref('skill'),
  difficulty: difficultySchema,
  aggravee: z.literal(true).optional(),
}), { align: { label: 'Puissance du Chaos', hint: 'Vide : tout gain de Corruption' }, skill: { label: 'Compétence', texte: { regime: 'technique' } }, difficulty: { label: 'difficulté' }, aggravee: { label: 'l’échec ajoute ses DR' } });
export type ParadeDeCorruption = z.output<typeof paradeDeCorruptionSchema>;

/**
 * Payload STRICT par op (`src/engine/ops.ts`, union `GameOp`). Chaque entrée est un contrat POSITIF
 * vérifié sur toutes les occurrences réelles de l'op dans les 2 racines authorées. Une entrée est un
 * nœud zod, ou la FORME de ses champs quand l'un d'eux est un champ à choix (`aChoix`). Toute op
 * IMBRIQUÉE dans un payload (`z.lazy`) pointe la famille FERMÉE : seules les ops à la racine d'un
 * porteur lisent ses régimes (`mecaniqueDe`).
 */
const DECLARATIONS_D_OPS = {
  /** `saufGroupes` : elle arrête tout tir, hors de ceux des armes de ces Groupes ; sans eux, les seuls projectiles organiques. DSLF 079 l.61 */
  arrowWard: nommerChamps(z.strictObject({ op: z.literal('arrowWard'), saufGroupes: refs('weaponGroup', { min: 1 }).optional() }), { op: { label: "opération" }, saufGroupes: { label: 'tout tir, sauf ceux des Groupes', hint: 'Vide : les seuls projectiles organiques', texte: { regime: 'technique' } } }),
  /** `trait` : la garde ne vaut que contre un attaquant qui le porte. LDB 41 l.142 ; ADE II 04 l.240 */
  attackWardFM: nommerChamps(z.strictObject({ op: z.literal('attackWardFM'), difficulty: difficultySchema, trait: ref('trait').optional(), skill: ref('skill').optional() }), { skill: { label: 'Compétence testée', hint: 'Absente : la Force Mentale' }, op: { label: "opération" }, difficulty: { label: 'difficulté' }, trait: { label: 'Trait de l’attaquant' } }),
  /** Jamais plus de `n` Activités entre deux aventures, les Activités dues en sus. HEPG 20 l.24 */
  plafondDActivites: nommerChamps(z.strictObject({ op: z.literal('plafondDActivites'), n: z.number().int().min(0) }), { op: { label: 'opération' }, n: { label: 'Activités au plus', hint: 'Les Activités dues ne comptent pas' } }),
  /** La part de son prix en PX qu'un achat d'Apprentissage perd : les Talents nommés, les Sorts. HEPG 19 l.23-25 */
  remiseEnPx: nommerChamps(z.strictObject({ op: z.literal('remiseEnPx'), pct: z.number().int().min(1).max(100), sorts: z.literal(true).optional(), talents: refs('talent', { min: 1 }).optional() })
    .refine((o) => o.sorts || o.talents, 'Nommer les Sorts, des Talents, ou les deux.'), { op: { label: 'opération' }, pct: { label: 'remise (%)' }, sorts: { label: 'sur les Sorts' }, talents: { label: 'sur les Talents', texte: { regime: 'technique' } } }),
  /** L'Avantage que le porteur compte sans l'avoir gagné : face à une créature Instable (`engagedAdvantageGap`), ou, sous
   *  `attaque`, à ses Tests de cette portée (`avantageCompteAuTest`), `auProchainTour` jusqu'à la fin de son prochain Tour.
   *  ADE II 04 l.241 ; TT 11 l.358, l.418, l.438 */
  avantageCompte: nommerChamps(z.strictObject({ op: z.literal('avantageCompte'), amount: z.number(), envers: enversDuPassifDArmeSchema.optional(), attaque: porteeDAssautSchema.optional(), auProchainTour: z.literal(true).optional() })
    .refine((o) => !(o.envers && o.attaque), { path: ['envers'], message: '« envers » vise la créature Instable, « attaque » les Tests du porteur : l’un ou l’autre.' }),
  { envers: { label: "créature visée", hint: "Vide : toute créature" }, attaque: { label: 'Tests d’attaque du porteur', hint: 'Vide : face à une créature Instable' }, auProchainTour: { label: 'jusqu’à la fin de son prochain Tour', hint: 'Absent : la durée de la source' }, op: { label: "opération" }, amount: { label: 'Avantage compté en plus' } }),
  /** Une Action de plus à qui la porte, au Round `round` du combat, sinon au prochain Tour de qui la reçoit (`actionDePlusOfferte`).
   *  ADE II 04 l.238 ; LDB 50 l.81. `quoi: 'mouvement'` : les `metres` que porte au moins son Mouvement (`mountMovement`). VDM 09 l.501
   *  `immediate` : une Action sans Mouvement, jouée avant que le tour avance (`BattleState.actionsImmediates`), VDM 04 l.349 ;
   *  `avantDeMourir` : à la mort du porteur, avant qu'elle se constate. VDM 09 l.501 */
  actionSupplementaire: nommerChamps(z.strictObject({ op: z.literal('actionSupplementaire'), quoi: z.literal('mouvement').optional(), metres: z.number().positive().optional(), round: z.number().int().positive().optional(), immediate: z.literal(true).optional(), avantDeMourir: z.literal(true).optional() })
    .refine((o) => (o.quoi === 'mouvement') === (o.metres !== undefined), { error: 'Un Mouvement accordé porte ses « metres », et lui seul.', path: ['metres'] })
    .refine((o) => !o.immediate || (!o.quoi && o.round === undefined), { error: 'Une Action immédiate n’attend ni Round ni Mouvement.', path: ['immediate'] })
    .refine((o) => !o.avantDeMourir || o.immediate, { error: 'L’Action d’un mourant est immédiate.', path: ['avantDeMourir'] }), { immediate: { label: 'aussitôt', hint: 'Avant que le tour avance, sans Mouvement' }, avantDeMourir: { label: 'avant de mourir' },  op: { label: "opération" }, quoi: { label: 'ce qui est accordé', hint: 'Absent : une Action' }, metres: { label: 'mètres du Mouvement' }, round: { label: 'Round du combat', hint: 'Absent : le prochain Tour du porteur' } }),
  /** Les paliers d'Encombrement du porteur (`palierAtteint`) : `mod` de plus, ou jamais Surchargé (`aucun`). LDB 48 ; VDM 05 */
  paliersDeCharge: nommerChamps(z.strictObject({ op: z.literal('paliersDeCharge'), mod: z.number().int().positive().optional(), aucun: z.literal(true).optional() })
    .refine((o) => (o.mod === undefined) !== (o.aucun === undefined), { message: 'paliersDeCharge : exactement l’un de `mod` ou `aucun`.' }), { op: { label: "opération" }, mod: { label: 'paliers de plus' }, aucun: { label: 'jamais Surchargé' } }),
  breakBlade: nommerChamps(z.strictObject({ op: z.literal('breakBlade') }), { op: { label: "opération" } }),
  /** LDB 41 l.170 ; CRB 066 l.175 */
  critTwice: nommerChamps(z.strictObject({ op: z.literal('critTwice'), auProchain: z.literal(true).optional() }), { op: { label: "opération" }, auProchain: { label: 'la prochaine Blessure critique seulement', hint: 'Absent : toutes, tant que dure l’effet' } }),
  /** L'objet de l'événement est détruit : l'arme adverse du Test, `magique` pour la seule arme magique, ou l'objet que le porteur
   *  utilise. DPG 34 l.85, l.431 */
  detruireLObjet: nommerChamps(z.strictObject({
    op: z.literal('detruireLObjet'),
    vise: enumNomme({ armeVisee: 'l’arme employée au Test', objetUtilise: 'l’objet utilisé' }),
    magique: z.literal(true).optional(),
  }), { op: { label: "opération" }, vise: { label: "objet détruit" }, magique: { label: "seulement s’il est magique" } }),
  /** CRB 021 l.195 : `saisie`, l’auteur saisit au vol l’arme perdue, dans sa main libre sinon son inventaire. */
  disarm: nommerChamps(z.strictObject({ op: z.literal('disarm'), saisie: z.literal(true).optional(), loc: hitLocationSchema.optional() }), { op: { label: "opération" }, saisie: { label: "saisie au vol par l’auteur" }, loc: { label: 'membre visé', hint: 'Absent : celui du coup' } }),
  handGate: nommerChamps(z.strictObject({ op: z.literal('handGate'), dernierSaignement: z.literal(true).optional() }), { op: { label: "opération" }, dernierSaignement: { label: 'lié au dernier pion Hémorragique' } }),
  ignoreAnimosity: nommerChamps(z.strictObject({ op: z.literal('ignoreAnimosity'), psychologies: refs('psychology', { min: 1 }).optional() }), { op: { label: "opération" }, psychologies: { label: 'psychologies ignorées', hint: 'Absent : Animosité et Préjugé', texte: { regime: "technique" } } }),
  interruptFocus: nommerChamps(z.strictObject({ op: z.literal('interruptFocus'), sansContrecoup: z.literal(true).optional() }), { op: { label: "opération" }, sansContrecoup: { label: 'sans Incantation Imparfaite' } }),
  tenirEnSelle: nommerChamps(z.strictObject({ op: z.literal('tenirEnSelle') }), { op: { label: "opération" } }),
  ralentirLaCharge: nommerChamps(z.strictObject({ op: z.literal('ralentirLaCharge') }), { op: { label: "opération" } }),
  quitterLaRencontre: nommerChamps(z.strictObject({ op: z.literal('quitterLaRencontre') }), { op: { label: "opération" } }),
  /** EDOC 07 l.328 */
  prendreLaSelle: nommerChamps(z.strictObject({ op: z.literal('prendreLaSelle') }), { op: { label: "opération" } }),
  /** EDOC 07 l.180-182 */
  prendreLePiedDansLEtrier: nommerChamps(z.strictObject({ op: z.literal('prendreLePiedDansLEtrier'), auPas: z.literal(true).optional() }), { op: { label: "opération" }, auPas: { label: 'monture au pas' } }),
  /** Jouée par `applyMiscast` (`crochetDImparfaite`) sur la table de la partie (`miscastTableId`). ADE II 04 l.162 ; LDB 40 l.54 ; EDOC 13 l.339 ; TOS 27 l.19 */
  incantationImparfaite: nommerChamps(z.strictObject({ op: z.literal('incantationImparfaite'), gravite: graviteDuTirageSchema }), { op: { label: "opération" }, gravite: { label: 'gravité' } }),
  /** Le Tableau des Oups !, tiré pour l'arme en main sur le jet manqué de l'auteur (`crochetDeLOups`). HEPG 30 l.17 */
  oups: nommerChamps(z.strictObject({ op: z.literal('oups') }), { op: { label: "opération" } }),
  martyr: nommerChamps(z.strictObject({ op: z.literal('martyr'), ajoutAuBE: formulaSchema }), { op: { label: "opération" }, ajoutAuBE: { label: "ajout au Bonus d'Endurance du prêtre", texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } }),
  reduceToZero: nommerChamps(z.strictObject({ op: z.literal('reduceToZero') }), { op: { label: "opération" } }),
  /** La première des `familles` que la coque porte, tirée parmi ses postes. MDG 13 l.765 */
  removeShipPoste: nommerChamps(z.strictObject({ op: z.literal('removeShipPoste'), familles: famillesDEnginSchema }), { op: { label: "opération" }, familles: FAMILLES_DENGIN }),
  suppressPsych: nommerChamps(z.strictObject({ op: z.literal('suppressPsych') }), { op: { label: "opération" } }),
  /** DPG 34 l.201 */
  weatherWard: nommerChamps(z.strictObject({ op: z.literal('weatherWard'), volet: genreDExpositionSchema.optional() }), { op: { label: "opération" }, volet: { label: 'exposition', hint: 'Absente : au froid comme à la chaleur' } }),
  /** Le cavalier visé quitte sa selle, à la case libre la plus proche (`dismount`). VDM 11 l.263 */
  desarconner: nommerChamps(z.strictObject({ op: z.literal('desarconner') }), { op: { label: "opération" } }),
  /** Ni le Surnombre ni l'attaque de flanc ou de dos ne modifient les attaques que reçoit le porteur. DPG 26 l.34 */
  assiseFerme: nommerChamps(z.strictObject({ op: z.literal('assiseFerme') }), { op: { label: "opération" } }),
  deathWard: nommerChamps(z.strictObject({ op: z.literal('deathWard') }), { op: { label: "opération" } }),
  /** La Disponibilité d'un article au Troc du porteur, décalée d'un cran, dans l'échelle : −1, plus courante, celle du premier
   *  article qu'il acquiert ; 1, plus rare, celle du premier bien qu'il cède (`cransDuTroc`). ADE3 34 l.47 */
  disponibiliteAuTroc: nommerChamps(z.strictObject({ op: z.literal('disponibiliteAuTroc'), crans: z.union([z.literal(-1), z.literal(1)]) }), { op: { label: "opération" }, crans: { label: 'crans de Disponibilité', hint: '−1 : un article à acquérir, plus courant ; 1 : un bien à céder, plus rare' } }),
  /** La plus forte perte de Blessures que chaque adversaire Engagé et plus fort inflige au porteur en une attaque s'ajoute au
   *  prochain coup du porteur qui le blesse (`engine/reportDesBlessures.ts`). DSLF 024 l.11 */
  reportDesBlessures: nommerChamps(z.strictObject({ op: z.literal('reportDesBlessures') }), { op: { label: "opération" } }),
  /** La prochaine Blessure critique que subit le porteur est la rangée du « 00 » de son tableau. VDM 07 l.368 */
  critiqueFatal: nommerChamps(z.strictObject({ op: z.literal('critiqueFatal') }), { op: { label: "opération" } }),
  /** La cible est tenue à `metres` du sol, chaque pose du même lancer s'ajoutant jusqu'à `max`, et tombe quand l'effet s'achève.
   *  `tantQueEtat` : la cible est relâchée quand elle n'a plus cet État ; `attireA` : au début du Round suivant, elle est tenue à tant de
   *  mètres au-dessus du lanceur, et le suit. VDM 04 l.316 */
  soulever: nommerChamps(z.strictObject({ op: z.literal('soulever'), metres: z.number().positive(), max: z.number().positive().optional(), tantQueEtat: ref('etat').optional(), attireA: z.number().positive().optional() }), { op: { label: "opération" }, metres: { label: "mètres" }, max: { label: "hauteur maximale (m)" }, tantQueEtat: { label: "tant qu’elle a l’État" }, attireA: { label: "tenue au-dessus du lanceur (m)", hint: "Au début du Round suivant ; elle se déplace avec lui" } }),
  /** CRB 036 l.183 ; CRB 074 l.83 ; EDOC 13 l.574 */
  sansDefense: nommerChamps(z.strictObject({ op: z.literal('sansDefense') }), { op: { label: "opération" } }),
  /** Les États que le porteur ne reçoit pas (`immuniseALEtat`). EERC 008 l.41 ; ZI 13 l.573, l.687 ; AA 06 l.519 */
  conditionWard: nommerChamps(z.strictObject({ op: z.literal('conditionWard'), etats: refs('etat', { min: 1 }) }), { op: { label: "opération" }, etats: { label: "États refusés", texte: { regime: "technique" } } }),
  /** Les Localisations que le porteur n'a pas : le coup d'arme qui y tombe rate (`localisationsAbsentes`). EERC 030 l.39 ; EDOC 12 l.102 */
  localisationAbsente: nommerChamps(z.strictObject({ op: z.literal('localisationAbsente'), localisations: listeSansCle(z.array(hitLocationSchema).min(1)) }), { op: { label: "opération" }, localisations: { label: "Localisations absentes" } }),

  attackKeyword: nommerChamps(z.strictObject({
    op: z.literal('attackKeyword'),
    keyword: motCleDAttaqueSchema,
  }), { op: { label: "opération" }, keyword: { label: "mot-clé" } }),
  crewTestMod: nommerChamps(z.strictObject({
    op: z.literal('crewTestMod'),
    mod: z.number(),
  }), { op: { label: "opération" }, mod: { label: "modificateur" } }),
  /** Une pièce perd 1 PA, ou tous ses PA (`entiere`, CCF 06 l.21) : du cuir porté, ou l'objet nommé, l'exemplaire porteur de l'effet même rangé. `epargne` : l'effet
   *  durable de l'exemplaire qui se lève à la place. `loc: 'toutes'` : un Point d'Armure à chaque
   *  Localisation, dans la matière dite. LDB 47 l.238 ; TOS 20 l.9 ; VDM 11 l.507 */
  damageArmour: nommerChamps(z.strictObject({
    op: z.literal('damageArmour'),
    material: z.literal('cuir').optional(),
    /** Les PA portés que l'op détruit, chacun tiré au dé parmi ceux qui restent. HEPG 42 l.35 */
    auHasard: formulaSchema.optional(),
    /** Les pièces de cette sorte à la Localisation touchée, détruites. TOS 28 l.57 */
    bypass: enumNomme({ metal: 'le métal', nonMagic: 'le non-magique' }).optional(),
    loc: z.union([hitLocationSchema, enumNomme({ toutes: 'toutes' })]).optional(),
    atHitLocation: z.literal(true).optional(),
    objet: ref('trapping').optional(),
    epargne: effetDurableSchema.optional(),
    entiere: z.literal(true).optional(),
  }).superRefine((o, ctx) => {
    const vises = [o.material, o.loc, o.atHitLocation, o.objet, o.auHasard, o.bypass].filter((v) => v !== undefined).length;
    if (o.loc === 'toutes' ? vises !== 2 || o.material === undefined : vises !== 1) ctx.addIssue({ code: 'custom', path: ['material'], message: 'damageArmour vise une matière (`material`), une Localisation (`loc`), celle de la touche (`atHitLocation`), l’objet porté (`objet`), des Points d’Armure au hasard (`auHasard`) ou les pièces d’une sorte à la Localisation touchée (`bypass`) : exactement l’un d’eux, ou une matière à toutes les Localisations.' });
    if (o.epargne !== undefined && o.objet === undefined) ctx.addIssue({ code: 'custom', path: ['epargne'], message: 'Seul un objet désigné (`objet`) porte l’effet durable qui l’épargne.' });
    if (o.entiere && o.objet === undefined) ctx.addIssue({ code: 'custom', path: ['entiere'], message: 'Seul un objet désigné (`objet`) perd tous ses Points d’Armure.' });
  }), { op: { label: "opération" }, material: { label: "matière" }, bypass: { label: "armure touchée, détruite" }, auHasard: { label: "PA détruits au hasard", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, loc: { label: "localisation" }, atHitLocation: { label: "à la localisation touchée" }, objet: { label: "objet porté" }, epargne: { label: "épargné par", hint: "L’effet durable de l’objet qui se lève à la place du Point d’Armure" }, entiere: { label: "tous ses Points d’Armure" } }),
  endTransform: nommerChamps(z.strictObject({
    op: z.literal('endTransform'),
    tag: z.string(),
  }), { op: { label: "opération" }, tag: { label: "marqueur de transformation", texte: { regime: "technique" } } }),
  ignoreStatePenalties: nommerChamps(z.strictObject({
    op: z.literal('ignoreStatePenalties'),
    count: z.number().optional(),
    /** ADE II 04 l.226 */
    etats: refs('etat', { min: 1 }).optional(),
    enCombat: z.literal(true).optional(),
    /** RM 48 l.167 */
    saufMagiques: z.literal(true).optional(),
    /** Tout malus aux Tests d'Intelligence, de Force Mentale et de Sociabilité, de toute source (`malusTu`). LDB 48 l.329 */
    pensees: z.literal(true).optional(),
    /** Tous les effets des États et des Maladies, et non les seules pénalités des États. TT 11 l.310 */
    toutEffet: z.literal(true).optional(),
    /** Les Tests où ces États sont ignorés, d'une Compétence ou d'un contexte ; absents : partout. HEPG 46 l.72 */
    skills: refs('skill', { min: 1 }).optional(),
    contexte: contexteDeTestSchema.optional(),
    /** Les jauges dont les paliers sont ignorés. HEPG 47 l.75 */
    jauges: refs('jauge', { min: 1 }).optional(),
  }).refine((o) => !o.saufMagiques || o.etats !== undefined, { path: ['saufMagiques'], message: 'Seuls des États nommés (`etats`) se comptent sans leurs pions magiques.' })
    .refine((o) => !o.pensees || (o.etats === undefined && o.count === undefined), { path: ['pensees'], message: 'Les malus de l’esprit se taisent tous : ni `etats` ni `count`.' })
    .refine((o) => !o.toutEffet || (o.count === undefined && !o.etats && !o.enCombat), { path: ['toutEffet'], message: 'Ignorer tout effet vaut pour tous les États, à tout moment.' })
    .refine((o) => (!o.skills && !o.contexte) || !!o.etats, { path: ['etats'], message: 'un Test visé nomme les États qu’il ignore' })
    .refine((o) => !o.jauges || Object.keys(o).length === 2, { path: ['jauges'], message: 'les jauges ignorées se disent seules' }), { op: { label: "opération" }, toutEffet: { label: 'tout effet des États et des Maladies', hint: 'Absent : les seules pénalités des États' }, count: { label: "nombre d’États" }, etats: { label: 'États ignorés', texte: { regime: 'technique' } }, enCombat: { label: 'pendant un combat seulement' }, saufMagiques: { label: 'sauf ceux de la magie' }, pensees: { label: 'tout malus de l’esprit' }, skills: { label: 'aux Tests de', texte: { regime: 'technique' } }, contexte: { label: 'aux Tests' }, jauges: { label: 'jauges ignorées', texte: { regime: 'technique' } } }),
  senseLoss: nommerChamps(z.strictObject({
    op: z.literal('senseLoss'),
    sense: senseSchema,
    /** Le sens entier, et non l'un de ses deux organes. CRB 038 l.264-268 ; TOS 21 l.23 */
    entier: z.literal(true).optional(),
  }).refine((o) => o.entier || o.sense in sensPairs, { path: ['entier'], message: 'Un sens sans organe pair se perd en entier.' }), { op: { label: "opération" }, sense: { label: "sens" }, entier: { label: 'en entier' } }),
  statusMod: nommerChamps(z.strictObject({
    op: z.literal('statusMod'),
    amount: formuleSansTirageSchema,
    perSL: perSLSchema.optional(),
    /** Le Statut ne change que devant l'un de ces groupes. DPG 19 l.101 */
    groupes: refs('groupe', { min: 1, sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    plancher: statutSchema.optional(),
    durationDays: formulaSchema.optional(),
    /** Le héros visé et le sens, relever ou rabaisser, se choisissent à la composition de l'Activité, qui les écrit
     *  (`flowDeLActivite`). DSLF 040 l.37 */
    aComposer: z.literal(true).optional(),
    ...champsDuModExecute,
  }).refine((o) => o.durationDays == null || o.pourLaProchaineAventure !== 'jusquALaFin', { path: ['durationDays'], message: 'Une seule durée pour le modificateur de Standing.' }), {
    op: { label: 'opération' }, amount: { label: 'Standing (±)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, perSL: { label: 'par DR' },
    groupes: { label: 'devant', hint: 'Absent : devant tous. Devant un groupe seulement, les Revenus et les gages n’en tiennent pas compte', texte: { regime: 'technique' } },
    plancher: { label: 'Statut au moins égal à' },
    durationDays: { label: 'durée en jours', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    pourLaProchaineAventure: { label: 'pour la prochaine aventure' }, aComposer: { label: 'héros et sens au choix' },
  }),

  attrMod: modDAttributExecuteSchema,
  /** Passif d'une arme, ou, sous `subi`, de qui est frappé : les touches que lui porte un membre de ces Groupes, au jet
   *  d'attaque que `mod` et `equals` retiennent (`critiqueSubi`). LDB 62 l.248 ; TT 11 l.200 */
  critOnRoll: nommerChamps(z.strictObject({
    op: z.literal('critOnRoll'),
    mod: z.number(),
    equals: z.number(),
    subi: refs('groupe', { min: 1 }).optional(),
  }), { subi: { label: "aux coups que lui portent", hint: "Absent : aux coups de l’arme", texte: { regime: "technique" } }, op: { label: "opération" }, mod: { label: "diviseur du jet" }, equals: { label: "reste attendu" } }),
  cureCriticalWound: nommerChamps(z.strictObject({
    op: z.literal('cureCriticalWound'),
    count: z.number().optional(),
    countPerSL: perSLSchema.optional(),
    /** Membres perdus et États compris, hors celles du feu. LDB 85 l.292-298 ; CRB 115 l.202 */
    regeneration: z.literal(true).optional(),
    /** Ses seules séquelles de cette fiche. PDTC 27 l.234 */
    sequelle: ref('trauma').optional(),
  }), { op: { label: "opération" }, sequelle: { label: "la seule séquelle" }, count: { label: "nombre de Blessures critiques" }, countPerSL: { label: "nombre par DR" }, regeneration: { label: "régénération", hint: 'Rend les membres perdus et ôte les États de la Blessure critique, sauf si le feu l’a causée' } }),
  /** Ce qu'un Sort change à un ouvrage d'Artisanat en cours du porteur (`ouvrageAAmeliorer`), un ouvrage `sur` non magique ou
   *  magique, un Sort par ouvrage ; `rouvre` : un autre Sort s'y ajoute, à celui qui en a reçu un. HEPG 45 l.87-215 */
  ouvrageEnCours: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('ouvrageEnCours'),
    sur: enumNomme({ ordinaire: 'un ouvrage non magique', magique: 'un ouvrage magique' }).optional(),
    categories: listeSansCle(z.array(trappingCategorieSchema).min(1)).optional(),
    qualites: refs('quality', { min: 1 }).optional(),
    drDivise: z.number().int().min(2).optional(),
    enc: z.number().int().optional(),
    sansAleas: z.literal(true).optional(),
    rouvre: z.literal(true).optional(),
  }).refine((o) => !o.rouvre || Object.keys(o).length === 2, { path: ['rouvre'], message: '« rouvre » laisse un autre Sort agir sur l’ouvrage : seul dans son op.' })
    .refine((o) => !!o.rouvre === (o.sur === undefined), { path: ['sur'], message: 'nommez l’ouvrage que vise l’op (« sur »), ou « rouvre ».' }), {
    op: { label: "opération" }, sur: { label: "visant" }, categories: { label: "catégories d’objet" }, qualites: { label: "qualités gagnées", texte: { regime: "technique" } }, drDivise: { label: "DR exigés divisés par" }, enc: { label: "Encombrement (±)" }, sansAleas: { label: "ni Défaut, ni Particularité, ni Malédiction" }, rouvre: { label: "un autre Sort s’y ajoute" },
  }), 'declarationsDOpsRecursives', 'ouvrageEnCours'),
  /** RM 48 l.35 */
  abregerLaFracture: nommerChamps(z.strictObject({
    op: z.literal('abregerLaFracture'),
    dice: diceSpecSchema,
    dicePerSL: perSLSchema.optional(),
  }), { op: { label: "opération" }, dice: { label: "dés de jours" }, dicePerSL: { label: "dés par DR" } }),
  /** Une fracture à la Localisation touchée, sans Blessure critique. RM 48 l.273 */
  fracturer: nommerChamps(z.strictObject({
    op: z.literal('fracturer'),
    gravite: graviteDeFractureSchema,
  }), { op: { label: "opération" }, gravite: { label: "gravité" } }),
  /** Les Sorts permanents et les Prières que la cible porte. `domaines` : les seuls Sorts lancés
   *  dans l'un de ces Domaines, et ceux du Chaos sous `chaos`. `essai` : l'auteur tente la dissipation de chacun, hors Action.
   *  RM 48 l.49-51 ; HEPG 42 l.93, l.95, l.151 ; VDM 02 l.196 */
  dissiper: nommerChamps(z.strictObject({
    op: z.literal('dissiper'),
    sorts: enumNomme({ tous: 'tous', hostiles: 'ceux qui lui nuisent' }).optional(),
    prieres: z.literal(true).optional(),
    domaines: refs('domain', { min: 1 }).optional(),
    chaos: z.literal(true).optional(),
    essai: z.literal(true).optional(),
  }).refine((o) => o.sorts || !(o.domaines || o.chaos || o.essai), { path: ['sorts'], message: '« domaines », « chaos » et « essai » précisent les « sorts » dissipés.' })
    .refine((o) => o.sorts || o.prieres, { message: 'une dissipation nomme ce qu’elle ôte : « sorts » ou « prieres ».' }),
  { op: { label: "opération" }, sorts: { label: 'Sorts' }, prieres: { label: 'Bénédictions et Miracles' }, domaines: { label: 'Domaines des Sorts', texte: { regime: "technique" } }, chaos: { label: 'Sorts du Chaos' }, essai: { label: 'par une tentative gratuite de l’auteur' } }),
  /** `severite` : ce que le jet du Tableau des Critiques ajoute, ou le prix en CO de l'objet que la composition de l'Activité
   *  a choisi (`giveTrapping.aComposer`), figé par `flowDeLActivite`. `entree` : la Blessure que la règle nomme, sans jet.
   *  CRB 037 l.45 ; AA 12 l.57 ; ZI 13 l.489 ; AA 10 l.397 */
  blessureCritique: nommerChamps(z.strictObject({
    op: z.literal('blessureCritique'),
    lieu: enumNomme({ jambe: 'à la jambe', membre: 'à un bras ou une jambe', corps: 'au corps', tete: 'à la tête', aleatoire: 'à une Localisation aléatoire' }),
    /** La Blessure ne brise aucun os. PDTC 27 l.113 */
    sansFracture: z.literal(true).optional(),
    severite: z.union([z.number().int(), enumNomme({ prixDeLObjet: 'le prix de l’objet composé, en couronnes d’or' })]).optional(),
    entree: blessureNommeeSchema.optional(),
    /** Le porteur la croit subie le temps du Sort : ni Blessures, ni ces États, ni séquelle. RM 48 l.403-405 */
    illusoire: nommerChamps(z.strictObject({ sauf: listeSansCle(z.array(ref('etat')).min(1)), mortelle: ref('etat') }), { sauf: { label: "États que l’illusion ne donne pas", texte: { regime: "technique" } }, mortelle: { label: "État d’une Blessure mortelle", texte: { regime: "technique" } } }).optional(),
  }).refine((o) => !o.entree || (o.lieu === 'jambe' && o.severite === undefined), { path: ['entree'], message: 'Une Blessure nommée touche la jambe, sans jet.' }), { op: { label: "opération" }, lieu: { label: "Localisation" }, sansFracture: { label: "sans os brisé" }, severite: { label: "modificateur du Tableau des Critiques" }, entree: { label: "Blessure nommée", hint: "Absente : tirée au Tableau des Critiques" }, illusoire: { label: "illusoire" } }),
  cureDisease: nommerChamps(z.strictObject({
    op: z.literal('cureDisease'),
    count: z.number().optional(),
    countPerSL: perSLSchema.optional(),
    disease: ref('maladie').optional(),
    saufMagiques: z.literal(true).optional(),
  }), { op: { label: "opération" }, count: { label: "nombre de maladies" }, countPerSL: { label: "nombre par DR" }, disease: { label: "maladie", texte: { regime: "technique"} }, saufMagiques: { label: "contractées naturellement" } }),
  /** Ceux qui frappent, leur riposte et ce que la frappe a de particulier sont réservés aux effets d'une manœuvre ou d'un Sort, dont
   *  la file (`poursuivreLesFrappes`, `noyau/combatFlow.ts`) les joue. #7491 */
  grantFreeAttack: declarerPayload({
    op: z.literal('grantFreeAttack'),
    weapon: z.union([
      variante('Arme portée', enumNomme({ held: 'arme tenue', mainHand: 'arme de la main principale', autreMain: 'arme de l’autre main', traitArme: 'arme du Trait Arme' })),
      variante('Arme du catalogue', nommerChamps(z.strictObject({ objet: ref('trapping') }), { objet: { label: 'arme' } })),
      variante('Choc du véhicule', enumNomme({ choc: 'le véhicule de l’auteur, au DR net de son Test' })),
    ]),
    when: enumNomme({ available: 'proposée', immediate: 'immédiate' }),
    coutEnAvantage: z.number().optional(),
    /** DPG 21 l.99 */
    coutEnChance: z.number().int().min(1).optional(),
    avantageOuMouvement: z.boolean().optional(),
    perChargerOncePerRound: z.boolean().optional(),
    /** La cible est le plus proche membre du Groupe, ami compris, que le frappeur rejoint. TOS 21 l.25 */
    versLePlusProche: ref('groupe').optional(),
    frappeurs: reserve(enumNomme({ aBord: 'ceux qui servent le véhicule de l’auteur', attelage: 'les bêtes qui tirent le véhicule de l’auteur' }).optional()),
    sansAction: reserve(z.literal(true).optional()),
    contre: reserve(enumNomme({ sonBord: 'le véhicule de l’auteur ou l’un de ceux qui le servent' }).optional()),
    bonusDegats: reserve(formuleSansTirageSchema.optional()),
    enCharge: reserve(z.literal(true).optional()),
    surLeJetDeLAuteur: reserve(z.literal(true).optional()),
    /** Une attaque contre chacun de ceux que `m` mètres séparent du frappeur, amis compris. TOS 28 l.73 */
    aLaRonde: reserve(z.number().min(0).optional()),
    /** Sur la Caractéristique seule, sans Compétence, Trait ni Talent. TOS 28 l.73 */
    nue: reserve(z.literal(true).optional()),
    qualites: reserve(refs('quality', { min: 1 }).optional()),
    label: z.string().optional(),
  }, {
    op: { label: "opération" },
    weapon: { label: "arme" },
    when: { label: "moment" },
    coutEnAvantage: { label: "coût en Avantage" },
    coutEnChance: { label: "coût en Points de Chance" },
    avantageOuMouvement: { label: "Avantage ou Mouvement" },
    perChargerOncePerRound: { label: "une fois par chargeur et par Round" },
    versLePlusProche: { label: "vers le plus proche" },
    frappeurs: { label: "frappeurs" },
    sansAction: { label: "prend l’Action, à qui n’a pas agi ce Round" },
    contre: { label: "contre" },
    bonusDegats: { label: "Dégâts en plus", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    enCharge: { label: "comme en Charge" },
    surLeJetDeLAuteur: { label: "sur le jet de l’auteur" },
    aLaRonde: { label: "contre chacun à la ronde (m)" },
    nue: { label: "à la Caractéristique nue", hint: "Sans Compétence, Trait ni Talent" },
    qualites: { label: "Qualités en plus", texte: { regime: "technique" } },
    label: { label: "libellé", texte: { regime: "designation" } },
  }),
  mitigateIncoming: attenuationSubieSchema,
  /** Un Sort hostile qui vise le porteur échoue sur 1d100 inférieur ou égal à `chance`. ADE II 04 l.479 */
  echecDuSortHostile: nommerChamps(z.strictObject({
    op: z.literal('echecDuSortHostile'),
    chance: z.int().min(1).max(99),
  }), { op: { label: "opération" }, chance: { label: "chance sur 100" } }),
  /** L'objet se brise à la place de la pièce d'armure portée qui allait être endommagée. ADE II 04 l.480 */
  briseALaPlaceDeLArmure: nommerChamps(z.strictObject({ op: z.literal('briseALaPlaceDeLArmure') }), { op: { label: "opération" } }),
  /** L'objet veille : un Test de sa Compétence `skill`, à `valeur`, contre qui se faufile, et l'alerte qu'il donne empêche
   *  la Surprise de son camp ; il ne voit que les créatures vivantes de Taille `tailleMin` ou plus. Sans Test, projetée par une
   *  aura ou une zone, elle signale quiconque y entre, et dit combien ils sont (`nombre`). ADE II 04 l.500 ; DPG 34 l.271, l.295 ; HEPG 37 l.45 */
  sentinelle: nommerChamps(z.strictObject({
    op: z.literal('sentinelle'),
    skill: ref('skill').optional(),
    valeur: z.number().int().min(1).optional(),
    tailleMin: sizeCategorySchema,
    bruyante: z.literal(true).optional(),
    nombre: z.literal(true).optional(),
  }).refine((o) => (o.skill === undefined) === (o.valeur === undefined), { message: '`skill` et `valeur` font ensemble le Test de veille', path: ['valeur'] })
    .refine((o) => !(o.bruyante || o.nombre) || !o.skill, { message: '`bruyante`, `nombre` : la veille sans Test, elle seule', path: ['skill'] }), { op: { label: "opération" }, bruyante: { label: 'à grand bruit' }, nombre: { label: 'dit combien ils sont' }, skill: { label: "Compétence de veille", hint: 'Absente : aucun Test' }, valeur: { label: "valeur" }, tailleMin: { label: "Taille vue, au moins" } }),
  /** L'occupant de l'objet tente de prendre la main : un Test de sa Compétence `skill`, à `valeur` ; réussi, il l'a pendant `heures`,
   *  pour `sorts` Sorts au plus (`ItemInstance.emprise`, `noyau/combat/occupant.ts`). ADE II 04 l.179 */
  empriseDeLOccupant: nommerChamps(z.strictObject({
    op: z.literal('empriseDeLOccupant'),
    skill: ref('skill'),
    valeur: z.number().int().min(1),
    difficulty: difficultySchema,
    heures: z.number().int().min(1),
    sorts: z.number().int().min(1),
    bruit: z.string(),
  }), { op: { label: "opération" }, skill: { label: "Compétence de l’occupant" }, valeur: { label: "valeur" }, difficulty: { label: "difficulté" }, heures: { label: "durée en heures" }, sorts: { label: "Sorts qu’il peut essayer" }, bruit: { label: "bruit entendu", texte: { regime: "designation" } } }),
  /** L'occupant qui a la main essaie, à la `valeur` de sa Force Mentale, le premier Sort de `parmi` qui a une cible. ADE II 04 l.179 */
  sortDeLOccupant: nommerChamps(z.strictObject({
    op: z.literal('sortDeLOccupant'),
    valeur: z.number().int().min(1),
    parmi: listeSansCle(z.array(nommerChamps(z.strictObject({
      sort: ref('spell'),
      cible: enumNomme({ adversaire: 'un adversaire du porteur', adversaireBlesse: 'un adversaire blessé du porteur' }),
    }), { sort: { label: "Sort" }, cible: { label: "cible" } })).min(1)),
  }), { op: { label: "opération" }, valeur: { label: "Force Mentale de l’occupant" }, parmi: { label: "Sorts, par préférence" } }),
  /** Le porteur est immunisé à ces Traits Psychologiques : ceux du groupe que nomme la spécialisation de son Talent, d’où
   *  qu’ils viennent sans spécialisation ; ceux qu’inspire le `groupe` nommé. ADE II 04 l.484 ; CRB 021 l.258 ; ZI 13 l.916 */
  immunitePsy: nommerChamps(z.strictObject({
    op: z.literal('immunitePsy'),
    psych: refs('psychology', { min: 1 }),
    groupe: ref('groupe').optional(),
  }), { op: { label: "opération" }, psych: { label: "Traits Psychologiques", texte: { regime: "technique" } }, groupe: { label: "Groupe qui les inspire" } }),
  /** ZI 13 l.934 ; `creatures` absent, à tous (VDM 11 l.275) ; `saufTalent` : qui possède ce Talent l'ignore. VDM 11 l.275 */
  peurInspiree: nommerChamps(z.strictObject({
    op: z.literal('peurInspiree'),
    indice: z.number().int().positive(),
    creatures: refs('creature', { min: 1 }).optional(),
    /** LDB 43 l.129 */
    groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    saufTalent: refOuSpec('talent').optional(),
    /** CRB 067 l.69 */
    malgreLImmunite: z.literal(true).optional(),
  }), { op: { label: "opération" }, malgreLImmunite: { label: 'même qui y est immunisé' }, indice: { label: "Indice" }, creatures: { label: "Créatures effrayées", hint: 'Une d’elles, ou une créature de leur genre ; sans créature ni Groupe : toutes', texte: { regime: 'technique' } }, groupes: { label: "Groupes effrayés", texte: { regime: 'technique' } }, saufTalent: { label: "sauf le Talent" } }),
  /** L'Initiative de combat du porteur change de `amount` quand un adversaire du `groupe` est du combat (`initiativeEnCombat`).
   *  SHP 06 l.23 */
  initiativeContre: nommerChamps(z.strictObject({ op: z.literal('initiativeContre'), groupe: ref('groupe'), amount: z.number() }), { op: { label: "opération" }, groupe: { label: "groupe de l’adversaire", texte: { regime: "technique" } }, amount: { label: "quantité" } }),
  /** ZI 13 l.944 */
  tailleEnForceOpposee: nommerChamps(z.strictObject({
    op: z.literal('tailleEnForceOpposee'),
    crans: z.number().int().refine((n) => n !== 0, 'au moins un cran'),
  }), { op: { label: "opération" }, crans: { label: "catégories de Taille" } }),
  premierEvite: premierEviteSchema,
  /** Lu par `effetDuVentSur` (`noyau/shipCrew.ts`). MDG 11 l.225 ; MDG 02 l.252 ; LDB 42 l.60 */
  vent: nommerChamps(z.strictObject({
    op: z.literal('vent'),
    force: ref('seaWind').optional(),
    cran: z.number().int().refine((n) => n !== 0, 'au moins un cran').optional(),
    favorable: z.literal(true).optional(),
  }).refine((v) => v.force !== undefined || v.cran !== undefined || v.favorable !== undefined, { message: 'vent VIDE : nommer « force », « cran » ou « favorable ».' }), { op: { label: "opération" }, force: { label: "force imposée" }, cran: { label: "crans de force" }, favorable: { label: "jamais contraire" } }),
  /** Lu par `apercoit` (`engine/perception.ts`) ; d'un objet de la cible (`objet`, que retient `cibleObjet`), par qui prend ses biens (`objetsAPrix`).
   *  LDB 48 l.625-637 ; VDM 12 l.556 ; LDB 42 l.203 */
  inapercu: nommerChamps(z.strictObject({
    op: z.literal('inapercu'),
    forme: enumNomme({ invisible: 'Invisible', leurre: 'Pris pour autre chose', ordinaire: 'Ordinaire aux sens magiques', sansTache: 'Sans cicatrice, difformité ni mutation visibles' }),
    groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    reperage: testDeReperageSchema.optional(),
    ...CHAMPS_D_OBJET_AU_CHOIX,
  }).refine((o) => !(o.cibleObjet || o.objet) || (o.forme === 'invisible' && !o.reperage && !o.groupes), { path: ['cibleObjet'], message: 'Un objet inaperçu est « invisible », sans Test qui le repère.' }), {
    op: { label: "opération" }, forme: { label: "forme" }, groupes: { label: "aux yeux de ces Groupes", texte: { regime: 'technique' } }, reperage: { label: "Test qui le repère" }, ...META_D_OBJET_AU_CHOIX, cibleObjet: { label: 'un objet de la cible', hint: 'Vide : la cible elle-même' },
  }),
  /** Lu par `apercoit` et `vapeursPercees` (`engine/perception.ts`). VDM 04 l.434 ; VDM 08 l.259-272 ; MDG 06 l.261 ; DPG 34 l.183 */
  percer: nommerChamps(z.strictObject({
    op: z.literal('percer'),
    quoi: listeSansCle(z.array(enumNomme({ invisible: 'les corps invisibles', illusion: 'les illusions', fumee: 'le brouillard, la brume et la fumée', vapeurMagique: 'toute vapeur, magique comprise' })).min(1)),
    groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    test: testDeReperageSchema.optional(),
  }), { op: { label: "opération" }, quoi: { label: "voit à travers" }, groupes: { label: "seulement ces Groupes", texte: { regime: 'technique' } }, test: { label: "au prix d’un Test" } }),
  /** Le geste d'inspecter un être en vue par les sens magiques, lu par `gestesDuSensDeLaMagie` (`engine/gesteOffert.ts`) : `test` réussi, le premier
   *  de `champs` se dit, les suivants dès `seuil` DR ; un seul essai par être et par heure. LDB 46 l.5-15 ; LDB 10 l.917-923 ; ISS 14 l.43 */
  sensDeLaMagie: nommerChamps(z.strictObject({
    op: z.literal('sensDeLaMagie'),
    champs: listeSansCle(z.array(champsRevelesSchema).min(1)),
    vents: refs('domain', { min: 1 }).optional(),
    test: testDeReperageSchema,
    seuil: z.number().int().positive().optional(),
    cout: coutDuGesteOffertSchema.optional(),
  }).refine((o) => (o.seuil !== undefined) === (o.champs.length > 1), { path: ['seuil'], message: 'sensDeLaMagie : `seuil` est le DR qui dit les champs après le premier.' }), {
    op: { label: "opération" }, champs: { label: "ce qui s’en dit" }, vents: { label: "ces Vents seulement", texte: { regime: 'technique' } }, test: { label: "Test" },
    seuil: { label: "DR qui dit la suite" }, cout: { label: "part du tour", hint: "Vide : l’Action" },
  }),
  /** Lu par `yeuxDe` (`noyau/visionState.ts`). VDM 11 l.523-533 ; LDB 42 l.150-157, l.217-228 */
  regardDepuis: nommerChamps(z.strictObject({
    op: z.literal('regardDepuis'),
    corps: enumNomme({ lanceur: 'le lanceur', invocation: 'ce que le sort a invoqué', cibles: 'ceux que le sort atteint' }),
    exclusif: z.literal(true).optional(),
  }), { op: { label: "opération" }, corps: { label: "par les yeux de" }, exclusif: { label: "et plus par les siens" } }),
  /** Lu par `tempsSuspendu` (`engine/suspension.ts`). LDB 42 l.94 ; ADE3 47 l.57 */
  tempsSuspendu: nommerChamps(z.strictObject({ op: z.literal('tempsSuspendu') }), { op: { label: "opération" } }),
  /** VDM 08 l.259-272 */
  revele: nommerChamps(z.strictObject({ op: z.literal('revele') }), { op: { label: "opération" } }),
  teamCommander: nommerChamps(z.strictObject({
    op: z.literal('teamCommander'),
    commanderId: z.string(),
  }), { op: { label: "opération" }, commanderId: { label: "identifiant du commandant", texte: { regime: "technique" } } }),
  /** L'arme oppose le Corps à corps à tout tir en Ligne de Vue, armes sans opposition comprises (`pareToutTir`,
   *  `engine/qualities/dispatch.ts`). HEPG 30 l.51 */
  parerLesTirs: nommerChamps(z.strictObject({ op: z.literal('parerLesTirs') }), { op: { label: "opération" } }),
  /** Les Blessures que l'arme inflige se comptent `facteur` fois, puis `plus` s'y ajoute si le coup blesse. ADE II 04 l.245 ;
   *  LSS 09 l.45 */
  multiplieLesBlessures: nommerChamps(z.strictObject({
    op: z.literal('multiplieLesBlessures'),
    facteur: z.number().int().min(2),
    plus: z.number().int().positive().optional(),
    envers: enversDuPassifDArmeSchema.optional(),
  }), { op: { label: "opération" }, facteur: { label: "facteur" }, plus: { label: "Blessures en plus", hint: "Si le coup blesse" }, envers: { label: "cible visée", hint: "Vide : toute cible" } }),
  /** Les Qualités que gagne l'arme employée : celle qui porte l'op, ou toute arme `genre` de qui reçoit le passif. EER 010 l.539 ;
   *  DPG 21 l.91 */
  confereDesQualites: nommerChamps(z.strictObject({
    op: z.literal('confereDesQualites'),
    qualites: listeSansCle(z.array(qualityRefSchema).min(1)),
    genre: genreDArmeSchema.optional(),
    envers: enversDuPassifDArmeSchema.optional(),
    /** DPG 21 l.91 */
    armureSiDeja: paNonMetalliquesSchema.optional(),
  }), { op: { label: "opération" }, armureSiDeja: { label: "armure ignorée en plus par l’arme qui les a déjà" }, qualites: { label: "Qualités conférées" }, genre: { label: "type d’arme", hint: "Vide : toute arme" }, envers: { label: "cible visée", hint: "Vide : toute cible" } }),
  weaponDamageMod: nommerChamps(z.strictObject({
    op: z.literal('weaponDamageMod'),
    mode: enumNomme({ maxUnits: 'maximum avec le dé des unités' }).optional(),
    plusUnits: z.boolean().optional(),
    /** DPG 34 l.125 */
    plusPA: genreDArmeSchema.optional(),
    negateAtouts: z.boolean().optional(),
    chargeGated: z.boolean().optional(),
    /** CRB 086 l.304 ; LDB 62 l.327 */
    armureDoublee: z.boolean().optional(),
    /** CRB 086 l.304 ; LDB 62 l.327 */
    sansMinimumDeBlessure: z.boolean().optional(),
    /** CRB 086 l.212 */
    sansDR: z.boolean().optional(),
    /** ADE II 04 l.284 */
    flat: z.number().optional(),
    /** DPG 34 l.53, l.59 */
    envers: enversDuPassifDArmeSchema.optional(),
  }), {
    op: { label: "opération" },
    mode: { label: "mode" },
    plusUnits: { label: "ajouter le dé des unités" },
    plusPA: { label: 'ajouter les PA du porteur', hint: 'Ceux de sa Localisation la mieux protégée, à ses attaques de ce type' },
    negateAtouts: { label: "annuler les Atouts de Dégâts" },
    chargeGated: { label: "exiger une Charge" },
    armureDoublee: { label: "PA doublés contre l’arme" },
    sansMinimumDeBlessure: { label: "sans minimum de 1 Blessure" },
    sansDR: { label: "DR hors des Dégâts" },
    flat: { label: "Dégâts fixes" },
    envers: { label: "cible visée", hint: "Vide : toute cible" },
  }),
  weaponRollMod: nommerChamps(z.strictObject({
    op: z.literal('weaponRollMod'),
    phase: enumNomme({
      attaque: 'attaque',
      attaqueReussie: 'attaque réussie',
      paradeDuDefenseur: 'parade du défenseur',
      paradeAdverse: 'parade adverse',
      defenseAdverse: 'défense adverse',
      testRate: 'Test raté',
      initiative: 'Initiative de combat',
      /** ADE II 04 l.224 */
      caracteristiqueDInitiative: 'Caractéristique d’Initiative en combat',
      /** ADE II 04 l.168 */
      toutTest: 'tout Test fait avec l’objet',
      /** ADE II 04 l.248 ; DPG 34 l.103 ; LSS 05 l.61 */
      critique: 'Blessure critique infligée',
    }),
    /** DPG 34 l.103 ; LSS 10 l.55 */
    inversion: z.literal(true).optional(),
    /** DPG 34 l.109 */
    reussiteANul: z.literal(true).optional(),
    drMod: z.number().optional(),
    flatMod: z.number().optional(),
    /** ADE II 04 l.168 */
    presence: nommerChamps(z.strictObject({
      seul: z.boolean(),
      hors: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }),
    }), {
      seul: { label: 'seul', hint: 'Décoché, en présence d’autres personnes' },
      hors: { label: 'sans compter', texte: { regime: 'technique' } },
    }).optional(),
    /** DPG 34 l.53, l.401 */
    envers: enversDuPassifDArmeSchema.optional(),
  }).refine((o) => !o.presence || o.phase === 'toutTest', { message: '`presence` borne la seule phase `toutTest`', path: ['presence'] })
    .refine((o) => o.phase !== 'toutTest' || o.flatMod === undefined, { message: 'la phase `toutTest` se compte en DR', path: ['flatMod'] })
    .refine((o) => o.envers === undefined || ((o.phase === 'attaque' || o.phase === 'critique') && o.drMod === undefined), { message: '`envers` borne le jet des seules phases `attaque` et `critique`', path: ['envers'] })
    .refine((o) => !o.inversion || (['attaque', 'paradeDuDefenseur', 'critique'].includes(o.phase) && o.drMod === undefined && o.flatMod === undefined), { message: '`inversion` vaut seule, sur le jet d’attaque, de parade ou de Blessure critique', path: ['inversion'] })
    .refine((o) => !o.reussiteANul || (o.phase === 'testRate' && o.drMod === undefined && o.flatMod === undefined), { message: '`reussiteANul` vaut seul, à la phase `testRate`', path: ['reussiteANul'] })
    .refine((o) => o.phase !== 'critique' || o.inversion, { message: 'la phase `critique` ne connaît que l’`inversion`', path: ['phase'] }),
  { op: { label: "opération" }, phase: { label: "phase" }, inversion: { label: "chiffres du jet inversés" }, reussiteANul: { label: 'réussite à 0 DR', hint: 'Le Test de Corps à corps raté avec l’arme compte comme réussi' }, drMod: { label: "modificateur de DR" }, flatMod: { label: "modificateur au jet" }, presence: { label: "personnes présentes", hint: "Lues quand le porteur fait le Test" }, envers: { label: "cible visée", hint: "Vide : toute cible" } }),

  /** LDB 47 l.17 */
  narrative: proseNommee(nommerChamps(z.strictObject({
    op: z.literal('narrative'),
    nombre: formulaSchema.optional(),
    perSL: formuleParDRSchema.optional(),
    max: formuleSansTirageSchema.optional(),
  }), {
    op: { label: 'opération' },
    nombre: { label: 'nombre', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    perSL: { label: 'par DR' },
    max: { label: 'au plus', hint: 'Borne le nombre que donnent la base et les DR', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  }), 'narrative.text'),
  banish: nommerChamps(z.strictObject({ op: z.literal('banish'), narration: banishNarrationSchema.optional(), onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional() }), { op: { label: "opération"  }, narration: { label: "narration"  }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} } }),
  corruption: nommerChamps(z.strictObject({
    op: z.literal('corruption'),
    amount: formulaSchema,
    perSL: perSLSchema.optional(),
    align: chaosAlignSchema.optional(),
    /** La mutation qui suit ce gain est de cette nature, sans jet corps ou esprit. EDOC 13 l.469 */
    natureDeLaMutation: mutationKindSchema.optional(),
  }), { op: { label: "opération"  }, amount: { label: "quantité" }, perSL: { label: "par DR" }, align: { label: "Puissance du Chaos"  }, natureDeLaMutation: { label: "nature de la mutation qui suit" } }),
  /** `min` et `max` : le plancher et le plafond de la valeur obtenue, résolus en delta à la pose (`modEntreBornes`,
   *  `engine/characteristics.ts`), réservés au `passive` de mutation (`min`) et aux effets d'un Sort. EDO 11 l.190 ;
   *  LDB 51 l.33 ; VDM 11 l.418 `sansCumul` : le modificateur prend la place de celui que la
 *  même source porte déjà (`applyActiveEffect`). DPG 21 l.127 */
  charMod: declarerPayload({
    op: z.literal('charMod'),
    characteristic: charKeySchema,
    mod: formulaSchema,
    min: reserve(z.number().optional()),
    max: reserve(z.number().optional()),
    durationRounds: formulaSchema.optional(),
    durationMinutes: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
    pourLaProchaineAventure: champsDuModExecute.pourLaProchaineAventure,
    sansCumul: z.literal(true).optional(),
  }, { sansCumul: { label: 'remplace celui de la même source' }, op: { label: "opération" }, characteristic: { label: "caractéristique" }, mod: { label: "modificateur", texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, min: { label: "minimum" }, max: { label: "maximum" }, durationRounds: { label: 'durée en Rounds' }, durationMinutes: { label: 'durée en minutes' }, durationHours: { label: 'durée en heures' }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  corruptionExposure: nommerChamps(z.strictObject({
    op: z.literal('corruptionExposure'),
    level: exposureLevelSchema.optional(),
    nature: natureDInfluenceSchema.optional(),
    difficulty: difficultySchema.optional(),
    align: chaosAlignSchema.optional(),
    easeSteps: z.number().optional(),
    parade: paradeDeCorruptionSchema.optional(),
    /** Salzenmund 24 l.28 */
    surEchec: z.number().int().positive().optional(),
    /** La mutation que l'échec du Test de seuil impose, à la place des tables. SYL 35 l.97 */
    mutation: ref('mutation').optional(),
  }).superRefine((o, ctx) => {
    if (o.parade && Object.keys(o).length > 2) ctx.addIssue({ code: 'custom', path: ['parade'], message: '« parade » abrite des gains à venir : elle n’expose à rien et exclut les autres champs.' });
    // LDB 19 l.29 ; valeur maison MyEdO/game#7875
    if (!o.parade && o.easeSteps === undefined) for (const champ of ['level', 'nature'] as const) if (!o[champ]) ctx.addIssue({ code: 'custom', path: [champ], message: `une Exposition dit « ${champ} » : ni le joueur ni le jeu n’en décident.` });
  }), { op: { label: "opération"  }, level: { label: "niveau"  }, nature: { label: "nature de l’Influence" }, difficulty: { label: "difficulté" }, align: { label: "Puissance du Chaos" }, easeSteps: { label: "crans de facilité" }, surEchec: { label: "Points de Corruption en plus sur un échec" }, mutation: { label: "mutation imposée au seuil" }, parade: { label: "parade des gains", hint: "Le Test que la cible fait à chaque gain de Corruption, et dont la réussite l’annule" } }),
  /** Sans `disease`, le symptôme est octroyé le temps de sa durée (`ActiveEffect.grantedSymptom`) : son entrée ne porte rien
   *  que seule une maladie compte (capacité de maladie, passif visible, cycle à jours actifs). CRB 040 l.7 ; CRB 031 l.92-94 */
  grantSymptom: declarerPayload({
    op: z.literal('grantSymptom'),
    disease: ref('maladie').optional(),
    symptom: ref('symptome'),
    severity: symptomSeveritySchema.optional(),
    durationMinutes: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
  }, { op: { label: "opération"  }, disease: { label: "maladie", texte: { regime: "technique"} }, symptom: { label: "symptôme" , texte: { regime: "technique"} }, severity: { label: "gravité"  }, durationMinutes: { label: "durée en minutes", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, durationHours: { label: "durée en heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }, raffinementDeCatalogue((lire) => {
    const cat = lire.catalogueLu('symptome');
    return (o, ctx) => {
      const id = (o.symptom as { id: string }).id;
      if (o.disease !== undefined) {
        if (o.durationMinutes !== undefined || o.durationHours !== undefined) ctx.addIssue({ code: 'custom', path: ['disease'], message: `Symptôme « ${id} » : celui d’une maladie dure ce qu’elle dure, sans durée propre.` });
        return;
      }
      const sd = entreeDe('symptoms', id, cat());
      const caps = sd?.capabilities;
      const propresALaMaladie = [
        ...(['contagious', 'persistentActive'] as const).filter((cap) => caps?.[cap]),
        ...(sd?.persistance ? ['persistance'] : []),
        ...(sd?.perteLocalisee ? ['perteLocalisee'] : []),
        ...(sd?.visiblePassive?.length ? ['visiblePassive'] : []),
        ...(porteUneOpSansMaladie([sd?.onTick, sd?.aLaFin]) ? ['une opération sur sa maladie'] : []),
        ...(sd?.onTick?.afterDays !== undefined || sd?.onTick?.once !== undefined ? ['onTick.afterDays/once'] : []),
      ];
      if (propresALaMaladie.length) ctx.addIssue({ code: 'custom', path: ['symptom'], message: `Symptôme « ${id} » octroyé sans maladie : il porte ce que seule une maladie compte (${propresALaMaladie.join(', ')}).` });
    };
  })),
  /** Pose la séquelle `trauma` à la Localisation du coup, hors Blessure critique. RM 31 l.33 */
  poserLaSequelle: nommerChamps(z.strictObject({ op: z.literal('poserLaSequelle'), trauma: ref('trauma') }), { op: { label: "opération" }, trauma: { label: "séquelle", texte: { regime: "technique" } } }),
  /** LDB 18 l.233-286. */
  amputer: nommerChamps(z.strictObject({
    op: z.literal('amputer'),
    sequels: refs('trauma', { sousListe: SANS_CONVALESCENCE }),
    partieDeJambe: enumNomme({ pied: 'pied', jambe: 'jambe' }).optional(),
    deuxJambes: z.literal(true).optional(),
    partieDuBras: enumNomme({ main: 'Main', bras: 'Bras' }).optional(),
    loc: hitLocationSchema.optional(),
    unites: formulaSchema.optional(),
    unitesPerSL: perSLSchema.optional(),
    /** Une perte que l'effet porte et emporte avec lui. RM 48 l.403-405 ; CRB 070 l.198 ; VDM 09 l.414 */
    passagere: z.literal(true).optional(),
    /** VDM 09 l.416 */
    durationDays: formulaSchema.optional(),
  }).refine((o) => o.durationDays === undefined || o.passagere, { path: ['durationDays'], message: '« durationDays » borne une perte passagère : écrire « passagere ».' }).refine((o) => !o.deuxJambes || o.partieDeJambe === 'jambe', {
    path: ['deuxJambes'], message: 'La perte bilatérale porte sur les jambes.',
  }), { op: { label: "opération" }, partieDeJambe: { label: 'partie perdue' }, deuxJambes: { label: 'les deux jambes' }, partieDuBras: { label: "partie du membre perdue" }, sequels: { label: "séquelles" , texte: { regime: "technique"} }, loc: { label: "localisation"  }, unites: { label: "unités" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, unitesPerSL: { label: "unités par DR" }, passagere: { label: "le temps de l’effet" }, durationDays: { label: "durée en jours", hint: "Vide : le temps de l’effet", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** MDG 13 l.684 ; LRCC 23 l.197 */
  fall: nommerChamps(z.strictObject({
    op: z.literal('fall'),
    hauteur: z.union([
      nommerChamps(z.strictObject({ table: ref(idDe('fallHeightTable', undefined, { nue: true })) }), { table: { label: "table" } }),
      nommerChamps(z.strictObject({ metres: formulaSchema, /** VDM 04 l.339 */ perSL: formuleParDRSchema.optional(), max: formuleSansTirageSchema.optional() }), { metres: { label: "mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, perSL: { label: 'mètres par DR' }, max: { label: 'au plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } }),
    ]),
  }), { op: { label: "opération" }, hauteur: { label: "hauteur" } }),
  /** `perdues` : les seules Blessures que l'Exposition de ce genre a coûtées (`blessuresDExposition`). MSRC 04 l.213. `saufLeFeu` : aucune de
   *  celles que le feu a prises (`blessuresDeFeu`). LDB 85 l.298 ; CRB 115 l.202 */
  heal: nommerChamps(z.strictObject({ op: z.literal('heal'), amount: formulaSchema, perSL: perSLSchema.optional(), perdues: genreDExpositionSchema.optional(), saufLeFeu: z.literal(true).optional() }), { op: { label: "opération"  }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, perSL: { label: "par DR" }, perdues: { label: "Blessures perdues par Exposition" }, saufLeFeu: { label: "sauf celles du feu" } }),
  /** Le héros visé guérit toutes ses Blessures par soin naturel (`applyHealWounds`). LDB 22 l.95 ; LDB 51 l.212 ;
   *  EDOC 08 l.198. `releve` : relève aussi un mort, qui porte cet effet durable le temps de la source. HEPG 42 l.19 */
  guerisonComplete: nommerChamps(z.strictObject({ op: z.literal('guerisonComplete'), releve: effetDurableSchema.optional(), ...champDuDebutDAventure }), { op: { label: "opération" }, releve: { label: "effet porté par le mort relevé" }, ...metaDuDebutDAventure }),
  wounds: nommerChamps(z.strictObject({
    op: z.literal('wounds'),
    amount: formulaSchema,
    perSL: perSLSchema.optional(),
    onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
    ignoreTB: z.boolean().optional(),
    ignoreAP: z.boolean().optional(),
    bypassArmour: armourBypassSchema.optional(),
    apFrom: apFromSchema.optional(),
    /** La Localisation touchée, que l'op nomme. LSS 38 l.23, l.98-100 */
    localisation: hitLocationSchema.optional(),
    /** La Localisation touchée se tire au d100 (`hitLocationByShape`). LDB 13 l.137-145 ; Lustria 83 l.115 */
    localisationAuHasard: z.literal(true).optional(),
    min: z.number().optional(),
    extraAP: z.number().optional(),
    weaponHit: z.boolean().optional(),
    /** La touche est un Projectile magique du Sort qui joue l'op : ses Dégâts reçoivent DR et Bonus de Force Mentale, et se réduisent des PA et du BE. LDB 46 l.101 ; VDM 10 l.518 */
    projectile: z.literal(true).optional(),
    /** La perte qui mène à 0 Blessure ouvre la Blessure critique, et non la seule perte au-delà. CRB 042 l.41 */
    critiqueAZero: z.boolean().optional(),
    /** CRB 042 l.53 */
    jusquAZero: z.boolean().optional(),
    /** LDB 85 l.174 ; ADE II 04 l.366 ; HEPG 09 l.82 */
    typeDeDegats: ref('damageType').optional(),
    /** Des Dégâts qui ignorent le Bonus d'Endurance (`estUnDegat`). LDB 43 l.107, l.115 ; CRB 067 l.288 */
    degats: z.literal(true).optional(),
  }).refine((o) => !(o.degats && o.ignoreTB === false), { path: ['degats'], message: 'Une op qui déduit le Bonus d’Endurance est déjà un Dégât.' })
    .refine((o) => [o.localisationAuHasard, o.localisation, o.apFrom].filter((x) => x !== undefined).length <= 1, { path: ['localisation'], message: 'Une seule Localisation : nommée, tirée au hasard, ou celle dont on lit les PA.' })
    .refine((o) => !o.projectile || [o.weaponHit, o.apFrom, o.perSL, o.min, o.extraAP, o.critiqueAZero, o.jusquAZero, o.typeDeDegats, o.degats].every((x) => x === undefined), { path: ['projectile'], message: 'Un Projectile magique ne porte que ses Dégâts, ce qu’il ignore, sa Localisation et ses Groupes.' }), { op: { label: "opération"  }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, perSL: { label: "par DR" }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} }, ignoreTB: { label: "ignore le Bonus d’Endurance" }, ignoreAP: { label: "ignore les PA" }, bypassArmour: { label: "armure percée" }, apFrom: { label: "PA lus à" }, localisation: { label: "Localisation touchée" }, localisationAuHasard: { label: "Localisation tirée au hasard" }, min: { label: "minimum" }, extraAP: { label: "PA additionnels" }, weaponHit: { label: "coup d’arme" }, projectile: { label: "Projectile magique", hint: "DR et Bonus de Force Mentale s’ajoutent aux Dégâts, que l’Endurance et les PA réduisent" }, critiqueAZero: { label: "Critique dès 0 Blessure", hint: "La perte qui mène à 0 Blessure ouvre la Blessure critique" }, jusquAZero: { label: "s’arrête à 0 Blessure" }, typeDeDegats: { label: "Type de Dégâts", hint: "L’armure qui résiste à ce Type ou l’atténue en tient compte" }, degats: { label: "Dégâts qui ignorent le BE", hint: "Un Martyr les reçoit à la place de la cible" } }),
  ap: nommerChamps(z.strictObject({
    op: z.literal('ap'),
    loc: hitLocationSchema.optional(),
    amount: formulaSchema,
    noDeviation: z.boolean().optional(),
    /** Aux seules Localisations que l’armure du porteur couvre à la pose. DPG 34 l.451 */
    surLArmure: z.literal(true).optional(),
    /** PA qui ne valent que contre ce type d'attaque (« contre les Attaques de Corps à corps », LDB 48 l.134). */
    attackType: genreDArmeSchema.optional(),
    /** CRB 071 l.229 */
    matiere: matiereDObjetSchema.optional(),
    /** HEPG 42 l.49 */
    nonCumules: z.literal(true).optional(),
    ...CHAMPS_D_ECHEANCE,
  }).refine(uneSeuleEcheance, ECHEANCE_UNIQUE).refine((o) => !o.surLArmure || o.loc === undefined, { path: ['surLArmure'], message: 'Les PA de l’armure portée vont à toutes ses Localisations.' }), { ...META_D_ECHEANCE, op: { label: "opération"  }, surLArmure: { label: "à l’armure portée" }, loc: { label: "localisation"  }, amount: { label: "PA (±)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, noDeviation: { label: "sans déviation" }, matiere: { label: 'contre une arme de cette matière' }, attackType: { label: "contre les attaques" }, nonCumules: { label: "non cumulés aux PA portés", hint: "Le plus haut des deux vaut à chaque Localisation" } }),
  /** CRB 071 l.408 */
  retirerLIvresse: nommerChamps(z.strictObject({ op: z.literal('retirerLIvresse') }), { op: { label: "opération" } }),
  /** `penitenceAchevee` — une Pénitence que la cible achève (`acheverUnePenitence`). LDB 40 l.78-88, l.100 */
  penitenceAchevee: nommerChamps(z.strictObject({ op: z.literal('penitenceAchevee') }), { op: { label: "opération" } }),
  /** `augmentationsPerdues` — toutes les Augmentations de la cible en `skill`. LDB 40 l.88 */
  augmentationsPerdues: nommerChamps(z.strictObject({ op: z.literal('augmentationsPerdues'), skill: ref('skill') }), { op: { label: "opération" }, skill: { label: "Compétence" } }),
  /** `difficulteEnversLesFideles` — passif : tout Test du porteur envers un fidèle de son dieu a cette Difficulté, sans rien
   *  qui l'améliore (`difficulteEnversLesFideles`, `engine/magic.ts`). LDB 40 l.86, l.88 */
  difficulteEnversLesFideles: nommerChamps(z.strictObject({ op: z.literal('difficulteEnversLesFideles'), difficulty: difficultySchema }), { op: { label: "opération" }, difficulty: { label: "Difficulté" } }),
  sinMod: nommerChamps(z.strictObject({ op: z.literal('sinMod'), amount: z.number() }), { op: { label: "opération"  }, amount: { label: "Points de Péché (±)" } }),
  gainResource: nommerChamps(z.strictObject({
    op: z.literal('gainResource'),
    resource: reserveVarieeSchema,
    amount: z.number(),
    perSL: perSLSchema.optional(),
    temporary: z.boolean().optional(),
    ...champDuDebutDAventure,
    /** Rendus, non dépensés, au début du prochain Tour de qui les gagne ; aucun ne se gagne hors d'une rencontre. CRB 071 l.219 */
    jusquAuDebutDuProchainTour: z.literal(true).optional(),
    /** Rendus, non dépensés, à la fin de la rencontre ; aucun ne se gagne hors d'elle. CRB 074 l.69 */
    finDeRencontre: z.literal(true).optional(),
  }).superRefine((o, ctx) => {
    const echeances = (['temporary', 'jusquAuDebutDuProchainTour', 'finDeRencontre'] as const).filter((e) => o[e]);
    if (echeances.length > 1) ctx.addIssue({ code: 'custom', path: [echeances[1]], message: 'Des Points accordés n’ont qu’une échéance.' });
    if (echeances.length && o.resource !== 'fortune' && o.resource !== 'fate' && o.resource !== 'determination') ctx.addIssue({ code: 'custom', path: [echeances[0]], message: 'Seuls des Points de Chance, de Destin ou de Détermination s’accordent le temps d’un effet.' });
    if (o.resource === 'resilience' && o.amount < 0) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Une perte de Résilience se paie par sa réserve `perteDeResilience`.' });
  }), { op: { label: "opération"  }, resource: { label: "ressource" }, amount: { label: "points" }, perSL: { label: "par DR" }, temporary: { label: "le temps du Sort" }, jusquAuDebutDuProchainTour: { label: "jusqu’au début de son prochain Tour" }, finDeRencontre: { label: "jusqu’à la fin de la rencontre" }, ...metaDuDebutDAventure }),
  sbBonus: nommerChamps(z.strictObject({ op: z.literal('sbBonus'), amount: z.number() }), { op: { label: "opération"  }, amount: { label: "Bonus de Force (±)" } }),
  moveScale: nommerChamps(z.strictObject({ op: z.literal('moveScale'), num: z.number().min(0), den: z.number().min(1), durationRounds: formulaSchema.optional(), jusquALaFinDuTourDuPorteur: z.literal(true).optional() }), { op: { label: "opération"  }, num: { label: "numérateur" }, den: { label: "dénominateur" }, durationRounds: { label: 'durée en Rounds', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, jusquALaFinDuTourDuPorteur: { label: 'jusqu’à la fin du Tour du porteur' } }),
  /** DPG 30 l.115 */
  remonterEnSurface: nommerChamps(z.strictObject({ op: z.literal('remonterEnSurface') }), { op: { label: "opération" } }),
  /** EER 014 l.66 */
  fuiteDeCargaison: nommerChamps(z.strictObject({ op: z.literal('fuiteDeCargaison'), encParRound: z.number().int().min(1) }), { op: { label: "opération" }, encParRound: { label: "Encombrement perdu par Round" } }),
  /** EER 014 l.103 */
  plafondDeVol: nommerChamps(z.strictObject({ op: z.literal('plafondDeVol'), num: z.number().min(1), den: z.number().min(1) }), { op: { label: "opération" }, num: { label: "numérateur de la part ôtée" }, den: { label: "dénominateur de la part ôtée" } }),
  maxWeaponHands: nommerChamps(z.strictObject({ op: z.literal('maxWeaponHands'), hands: z.number().min(0), membreInutilisable: enumNomme({ main: 'Main', bras: 'Bras' }).optional(), durationRounds: formulaSchema.optional() }), { op: { label: "opération"  }, membreInutilisable: { label: 'membre inutilisable' }, hands: { label: "mains" }, durationRounds: { label: 'durée en Rounds', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  moveMod: modDeMouvementExecuteSchema,
  grantNaturalWeapon: nommerChamps(z.strictObject({
    op: z.literal('grantNaturalWeapon'),
    label: z.string(),
    damage: formulaSchema,
    plusBF: z.boolean().optional(),
    bare: z.boolean().optional(),
    qualities: refs('quality').optional(),
    attackKind: attackKindSchema.optional(),
    subType: ref('weaponGroup').optional(),
    /** La valeur du Test d'attaque que le porteur compte au moins avec elle (`Weapon.valeurAuMoins`). TT 11 l.382 */
    valeur: z.number().int().positive().optional(),
  }), { valeur: { label: "valeur au Test d’attaque", hint: "Celle que le porteur compte au moins ; absente : la sienne" }, op: { label: "opération"  }, label: { label: "libellé" , texte: { regime: "designation"} }, damage: { label: "dégâts" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, plusBF: { label: "ajouter le Bonus de Force" }, bare: { label: "à mains nues" }, qualities: { label: "qualités" , texte: { regime: "technique"} }, attackKind: { label: "type d’attaque" }, subType: { label: "sous-type" , texte: { regime: "technique"} } }),
  /** `feu` : ISS 12 l.10-28 ; `perceLesTenebres` : VDM 07 l.341-354 */
  light: nommerChamps(z.strictObject({ op: z.literal('light'), radiusM: formuleSansTirageSchema, dirigee: z.literal(true).optional(), feu: z.literal(true).optional(), perceLesTenebres: z.literal(true).optional(), tone: ref('lightTone').optional() }), { op: { label: "opération"  }, feu: { label: "flamme nue", hint: "Le vent et les sorts l’éteignent" }, perceLesTenebres: { label: "perce les ténèbres", hint: "Aucune zone de ténèbres n’obscurcit son rayon" }, radiusM: { label: "rayon (m)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, dirigee: { label: "lumière dirigée", hint: "Elle n’éblouit pas son porteur" }, tone: { label: "ton" , texte: { regime: "technique"} } }),
  /** `altitude` — passif : le porteur se tient à `m` mètres au-dessus du sol (`placeCombatant`), ou à la hauteur du lanceur (`comme`). VDM 06 l.391 ; VDM 04 l.316 */
  altitude: nommerChamps(z.strictObject({ op: z.literal('altitude'), m: formulaSchema.optional(), comme: enumNomme({ lanceur: 'le lanceur' }).optional() })
    .refine((o) => (o.m === undefined) !== (o.comme === undefined), { path: ['m'], message: 'altitude : une hauteur « m », ou « comme » qui.' }), { op: { label: "opération" }, comme: { label: "à la hauteur de" }, m: { label: "hauteur (m)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** `visionNocturne` — passif : sous une lumière non nulle, le porteur voit clairement à `porteeM` mètres et étend de
   *  `extensionM` mètres le rayon de toute source de lumière, répété par Niveau ; `facteur` multiplie ce que ses autres
   *  sources lui en donnent. `LDB 11 l.176` ; `CRB 021 l.432` ; MSRC 17 l.149 */
  visionNocturne: nommerChamps(z.strictObject({ op: z.literal('visionNocturne'), porteeM: z.number().min(0).optional(), extensionM: z.number().min(0).optional(), facteur: z.number().int().min(2).optional() })
    .refine((o) => (o.facteur === undefined ? o.porteeM !== undefined && o.extensionM !== undefined : o.porteeM === undefined && o.extensionM === undefined), { path: ['facteur'], message: 'visionNocturne : une portée et une extension, ou un `facteur` seul.' }), { facteur: { label: 'portées multipliées par', hint: 'Sans portée à soi : multiplie la Vision nocturne déjà possédée' }, op: { label: "opération" }, porteeM: { label: "portée claire (m)" }, extensionM: { label: "extension des lumières (m)" } }),
  /** `visionLointaine` : passif, le porteur voit jusqu'à `porteeM` mètres sous une lumière ambiante pleine (`spectateurDe`).
   *  MDG 06 l.265 ; DPG 34 l.195 */
  visionLointaine: nommerChamps(z.strictObject({ op: z.literal('visionLointaine'), porteeM: z.number().min(1) }), { op: { label: "opération" }, porteeM: { label: "portée (m)" } }),
  /** `traverserLesObstacles` : passif, à la Marche, le porteur passe les obstacles solides (`moveEnv`). DPG 34 l.255 */
  traverserLesObstacles: nommerChamps(z.strictObject({ op: z.literal('traverserLesObstacles') }), { op: { label: "opération" } }),
  /** `ralentitLAssaut` : passif, qui Charge le porteur perd `metres` mètres de Course (`budgetDeCharge`). DPG 34 l.325 */
  ralentitLAssaut: nommerChamps(z.strictObject({ op: z.literal('ralentitLAssaut'), metres: z.number().min(1) }), { op: { label: "opération" }, metres: { label: "distance ôtée (m)" } }),
  /** `invisibleJusquAuTir` : passif d'une pièce, invisible à ses ennemis jusqu'à son tir (`pieceInvisible`). DPG 34 l.425 */
  invisibleJusquAuTir: nommerChamps(z.strictObject({ op: z.literal('invisibleJusquAuTir') }), { op: { label: "opération" } }),
  /** `testInterdit` : passif, le porteur ne peut tenter aucun Test de `skill` (`peutTenter`). DPG 34 l.301 ; DSLF 019 l.19 */
  testInterdit: nommerChamps(z.strictObject({ op: z.literal('testInterdit'), skill: refOuSpec('skill'), ...CHAMPS_D_ECHEANCE }), { op: { label: "opération" }, skill: { label: "Compétence" }, ...META_D_ECHEANCE }),
  /** `demasquerLeFaux` : passif, le porteur reconnaît la marchandise altérée et la fausse monnaie (`demasqueLeFaux`).
   *  DPG 34 l.189 */
  demasquerLeFaux: nommerChamps(z.strictObject({ op: z.literal('demasquerLeFaux') }), { op: { label: "opération" } }),
  /** `chatieLesProfanateurs` : passif, le porteur qui dépouille un mort ou lance un Sort du Domaine `domaine` prend l'État
   *  `etat` (`chatierLeProfanateur`). DPG 34 l.313 */
  chatieLesProfanateurs: nommerChamps(z.strictObject({ op: z.literal('chatieLesProfanateurs'), etat: refDEtatSchema, domaine: ref('domain') }), { op: { label: "opération" }, etat: { label: "État" }, domaine: { label: "Domaine" } }),
  /** `maximum` : la cible perd autant de Blessures maximum que l'auteur en gagne. TOS 28 l.172 */
  lifeSteal: nommerChamps(z.strictObject({ op: z.literal('lifeSteal'), num: z.number().min(1), den: z.number().min(1), round: arrondiSchema.optional(), maximum: z.literal(true).optional() }), { maximum: { label: 'prend aussi le maximum' }, op: { label: "opération"  }, num: { label: "numérateur" }, den: { label: "dénominateur" }, round: { label: "arrondi" } }),
  /** `auChoix` : le cap se choisit au lancer, ou à la pose de l'effet déclenché ; `auChoixAChaqueFois` : quand l'op se joue, ou la
   *  cible reste sur place. LDB 47 l.479 ; VDM 06 l.427 ; VDM 07 l.465, l.491 ; HEPG 42 l.137 ; TOS 28 l.107 */
  push: nommerChamps(z.strictObject({
    op: z.literal('push'),
    meters: formulaSchema,
    perSL: formuleParDRSchema.optional(),
    /** `lanceur` : vers l'auteur ; `auHasard` : un cap tiré ; `versLePlusProche` : vers le personnage le plus proche ;
     *  `courant` : celui de la zone où se tient la cible (`BattleZone.courant`). VDM 11 l.273-274 ; ADE II 08 l.319 */
    direction: z.union([directionDePousseeSchema, dir8Schema]).optional(),
    /** Un adversaire au contact du décor poussé le retient par un Test de cette Caractéristique, opposé à la Force Mentale du lanceur.
     *  LDB 47 l.400 ; CRB 070 l.541 */
    retenuPar: charKeySchema.optional(),
    decor: z.string().min(1).optional(),
    /** CRB 070 l.559 */
    renverse: z.literal(true).optional(),
    impact: nommerChamps(z.strictObject({
      degats: z.union([z.literal('distance'), formulaSchema]),
      personnages: z.literal(true).optional(),
      /** VDM 11 l.273 */
      attaque: z.literal(true).optional(),
    }), { degats: { label: "Dégâts", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire, ou la distance parcourue" } }, personnages: { label: "contre un personnage" }, attaque: { label: "attaque le personnage heurté" } }).optional(),
  }), { op: { label: "opération"  }, meters: { label: "distance (m)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, perSL: { label: "par DR" }, direction: { label: "direction" }, retenuPar: { label: "retenu à la", hint: "Le Test d’un adversaire au contact du décor, opposé à la Force Mentale" }, decor: { label: "décor désigné", texte: { regime: "technique" } }, renverse: { label: 'renverse qui il heurte', hint: 'De sa Taille ou moins : À Terre, sans Dégâts' }, impact: { label: "impact" } }),
  /** LDB 47 l.340 ; CRB 070 l.467 */
  chain: nommerChamps(z.strictObject({
    op: z.literal('chain'),
    si: z.lazy(() => conditionSurLaVue('Rebond')),
    maxBounces: formuleSansTirageSchema,
    hopMeters: formuleSansTirageSchema,
    dansLaPortee: z.literal(true).optional(),
    /** LDB 48 l.43 */
    enLigne: z.literal(true).optional(),
    degatsParSaut: z.number().int().optional(),
    ciblesParDR: perSLSchema.optional(),
  }), { op: { label: "opération"  }, si: { label: "rebondit si", hint: "Lue sur la cible qui vient d’être touchée" }, dansLaPortee: { label: "dans la portée du Sort", hint: "La cible du rebond est aussi à la portée initiale du Sort, depuis le lanceur" }, enLigne: { label: "en ligne droite", hint: "La touche suivante est la cible d’après sur la ligne du lanceur à la première, sans minimum de Blessures" }, degatsParSaut: { label: "Dégâts par saut", hint: "Ce que chaque saut ajoute aux Dégâts du précédent" }, ciblesParDR: { label: "rebonds en plus, par DR" }, maxBounces: { label: "rebonds max" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, hopMeters: { label: "saut (m)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  armourPierce: nommerChamps(z.strictObject({ op: z.literal('armourPierce'), amount: z.number().min(0), bypass: z.union([armourBypassSchema, paNonMetalliquesSchema]).optional(), /** ACE 05 l.708 */ ignoreBE: z.literal(true).optional() }), { op: { label: "opération"  }, amount: { label: "PA retirés" }, bypass: { label: "armure ignorée" }, ignoreBE: { label: "Bonus d’Endurance ignoré" } }),
  condition: nommerChamps(z.strictObject({
    op: z.literal('condition'),
    id: refDEtatSchema,
    value: formulaSchema.optional(),
    valuePerSL: perSLSchema.optional(),
    /** L'État que donne une vapeur magique au regard qui ne la perce pas. MDG 06 l.261 ; DPG 34 l.183 */
    vapeur: z.literal(true).optional(),
    perRound: z.boolean().optional(),
    durationRounds: formulaSchema.optional(),
    durationMinutes: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
    /** LDB 43 l.70 */
    jusquALAube: z.literal(true).optional(),
    finDeRencontre: z.literal(true).optional(),
    onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
    onlyIfCondition: refDEtatSchema.optional(),
    unlessCondition: refDEtatSchema.optional(),
    escapeStrength: formuleOuIndice.optional(),
    escapeThreshold: formulaSchema.optional(),
    entangleOnFail: z.boolean().optional(),
    struggleDamage: formulaSchema.optional(),
    difficulte: difficultySchema.optional(),
    argDifficulty: z.boolean().optional(),
    /** La partie de la coque que ces pions touchent. MDG 13 l.588 */
    emplacement: ref('localisationDeCoque').optional(),
    pionDistinct: z.literal(true).optional(),
    /** Rien ne se pose tant que la cible porte un pion de cet État venu de la même source. CRB 071 l.77 */
    uniqueParSource: z.literal(true).optional(),
    deverrouillerSeulement: z.literal(true).optional(),
    lockedUntil: z.lazy(() => conditionSurLaVue('Verrou d’État')).optional(),
    resolveWindow: fenetreDeDeterminationSchema.optional(),
    unlockBy: acteDeDeverrouillageSchema.optional(),
    grapple: z.boolean().optional(),
    carried: z.literal(true).optional(),
    /** Un État porté par un effet et dont la fin ne laisse pas de suite (`posesDeSortie`). RM 48 l.405 */
    sansSuite: z.literal(true).optional(),
    /** ADE3 12 l.35 ; Lustria 88 l.17 */
    ...champDuDebutDAventure,
  }).superRefine(refusDeLaPoseDEtat), { op: { label: "opération"  }, ...metaDuDebutDAventure, id: { label: "État" }, emplacement: { label: "partie de la coque" }, value: { label: "pions" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, valuePerSL: { label: "pions par DR" }, vapeur: { label: "par une vapeur magique" }, perRound: { label: "chaque Round" }, durationRounds: { label: 'durée en Rounds', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationMinutes: { label: 'durée en minutes', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationHours: { label: 'durée en heures', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, jusquALAube: { label: 'jusqu’à l’aube' }, finDeRencontre: { label: "jusqu’à la fin de la rencontre" }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} }, onlyIfCondition: { label: "si la cible porte" }, unlessCondition: { label: "sauf si la cible porte" }, escapeStrength: { label: "Force d’évasion" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, escapeThreshold: { label: "DR d’évasion" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, entangleOnFail: { label: "aggravé sur échec" }, struggleDamage: { label: "dégâts de lutte" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, difficulte: { label: "difficulté d’élimination" }, argDifficulty: { label: "difficulté de l’argument" }, pionDistinct: { label: "verrou ou échéance du seul pion posé" }, uniqueParSource: { label: 'un seul à la fois de la même source' }, deverrouillerSeulement: { label: "déverrouiller sans retirer" }, lockedUntil: { label: "verrouillé tant que" }, resolveWindow: { label: "fenêtre de Détermination" }, unlockBy: { label: "retiré seulement par" }, grapple: { label: "Empoignade" }, carried: { label: "porté par l’effet" }, sansSuite: { label: "sa fin ne laisse pas de suite" } }),
  removeCondition: nommerChamps(z.strictObject({
    op: z.literal('removeCondition'),
    id: refDEtatSchema.optional(),
    value: formulaSchema.optional(),
    valuePerSL: perSLSchema.optional(),
    all: z.boolean().optional(),
    /** Chaque pion retiré devient un pion de cet État. RM 48 l.285-287 */
    devient: refDEtatSchema.optional(),
    /** CRB 066 l.183 */
    sauf: refs('etat', { min: 1 }).optional(),
    /** Retire aussi les pions sous verrou : l'acte que nomme le verrou est ce Test, ou le verrou cède. CRB 065 l.56 ; LDB 40 l.72 */
    verrouCompris: z.literal(true).optional(),
    /** Rompt la prise qui lie la cible à l'auteur ; l'État part de qui n'a plus d'autre prise. LDB 14 l.161 ; VDM 10 l.342 */
    grapple: z.literal(true).optional(),
    /** LDB 22 l.95 */
    ...champDuDebutDAventure,
  }), { op: { label: "opération"  }, ...metaDuDebutDAventure, id: { label: "État" }, value: { label: "pions" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, valuePerSL: { label: "pions par DR" }, all: { label: "tous les pions" }, devient: { label: "devient l’État" }, sauf: { label: 'États épargnés', texte: { regime: 'technique' } }, verrouCompris: { label: "verrou compris" }, grapple: { label: "lâche prise" } }),
  /** Sans `table`, la nature se tire d'abord au tableau de l'espèce de la cible (`tableDeMutationTiree`). LDB 19 l.76-83 ; EDOC 13 l.430 */
  rollMutation: nommerChamps(z.strictObject({ op: z.literal('rollMutation'), table: ref('mutationTable').optional(), duration: z.literal('permanent').optional(), horsCompte: z.literal(true).optional() }), { horsCompte: { label: 'hors compte', hint: 'Ses effets jouent, sans être une Mutation pour aucune règle' }, op: { label: "opération"  }, table: { label: "table de Corruption", hint: 'Absente : corps ou esprit, tiré selon l’espèce', texte: { regime: "technique"} }, duration: { label: "permanente" } }),
  /** `money` — mouvement de la bourse PERSONNELLE de la cible. La charge porte son NOM (`montant`),
   *  comme toute autre action du vocabulaire (`px.amount`, `givePossession.ref`) : elle n'est jamais
   *  étalée parmi les clés de l'op (garde `src/data/monnaie-forme-unique.test.ts`, sonde A). La seule
   *  dénomination chiffrable est `brass`, l'unité de compte de `engine/money.ts`. `groupe` en fait une op du MONDE
   *  (`estOpDeLaBourseDuGroupe`) : champ réservé, admis par `REGIMES_DU_MONDE`. */
  money: declarerPayload({ op: z.literal('money'), montant: montantSchema, dicePerSL: perSLSchema.optional(), groupe: reserve(z.union([z.literal(true), porteeDeCotisationSchema]).optional()), jusquAuTerme: z.literal(true).optional(), ...champDuDebutDAventure }, { op: { label: "opération"  }, montant: { label: "montant" }, dicePerSL: { label: 'dés par DR' }, jusquAuTerme: { label: 'reprise au terme de la Durée' }, groupe: { label: "bourse du groupe" }, ...metaDuDebutDAventure }),
  /** `px` — PX crédités aux héros visés, la moitié à leurs Hommes de main (op du monde, `crediterLesPx` du noyau).
   *  CRB 047 l.9 ; LDB 51 l.232-249 ; CRB 076 l.127-138 ; PDT 13 l.5 ; LDB 75 l.11 */
  px: nommerChamps(z.strictObject({ op: z.literal('px'), amount: formulaSchema }), { op: { label: "opération" }, amount: { label: "PX" , texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** CRB 047 l.41 */
  rabaisDIntermede: nommerChamps(z.strictObject({ op: z.literal('rabaisDIntermede') }), { op: { label: "opération" } }),
  /** `encGarde` : l'Encombrement total que le porteur garde quand il abandonne ses objets les plus lourds
   *  (`objetsADelester`, `engine/items.ts`) ; `objet`, l'instance désignée, dont une unité part ;
   *  `cibleObjet`, tous les objets détruits d'un coup, hors l'armure portée. `encMax` : le tirage ne
   *  porte que sur les objets de cet Encombrement au plus. `aLaTire` : tiré des poches (`objetsDesPoches`), et reçu par
   *  l'auteur au lieu d'être perdu. TT 11 l.248 ; CRB 047 l.69 ; Lustria 83 l.120 ; VDM 05 l.411 ; SYL 09 l.143 ; VDM 11 l.507 */
  objetPerdu: nommerChamps(z.strictObject({
    op: z.literal('objetPerdu'),
    tirage: enumNomme({ plusPrecieux: 'le plus précieux', moinsPrecieux: 'le moins précieux qu’il ne porte pas', auHasard: 'au hasard', plusLourds: 'les plus lourds', reclames: 'ceux qu’un peuple réclame', auChoix: 'au choix de l’auteur', designe: 'l’objet désigné', vise: 'celui que vise le sort, détruit' }),
    encGarde: z.number().int().min(0).optional(),
    encMax: z.number().int().min(0).optional(),
    /** Le seul objet déjà dans cet état. ISS 10 l.35 */
    enEtat: ref('etatDObjet').optional(),
    peuple: ref('groupe').optional(),
    magiques: z.literal(true).optional(),
    /** Les objets de prix gardés hors du monde, qui doivent lui être rendus. DSLF 018 l.51 */
    gardes: z.literal(true).optional(),
    aLaTire: z.literal(true).optional(),
    objet: z.string().min(1).optional(),
    /** HEPG 45 l.55 */
    valeurMin: z.number().int().min(1).optional(),
    cibleObjet: cibleObjetSchema.optional(),
  }).refine((o) => (o.tirage === 'moinsPrecieux') === (o.valeurMin !== undefined), { path: ['valeurMin'], message: '`valeurMin` va avec le tirage `moinsPrecieux`, et lui seul.' })
    .refine((o) => !o.aLaTire || (!o.magiques && ['auChoix', 'designe'].includes(o.tirage)), { path: ['aLaTire'], message: '`aLaTire` va avec les tirages `auChoix` et `designe`, sans `magiques`.' })
    .refine((o) => (o.tirage === 'designe') === (o.objet !== undefined), { path: ['objet'], message: '`objet` va avec le tirage `designe`, et lui seul.' })
    .refine((o) => o.cibleObjet === undefined || o.tirage === 'vise', { path: ['cibleObjet'], message: '`cibleObjet` va avec le tirage `vise`, et lui seul.' })
    .refine((o) => o.enEtat === undefined || (o.tirage === 'vise' && !o.cibleObjet), { path: ['enEtat'], message: '`enEtat` va avec le tirage `vise`, sans `cibleObjet`.' })
    .refine((o) => !o.gardes || (o.tirage === 'auHasard' && !o.magiques), { path: ['gardes'], message: '`gardes` va avec le tirage `auHasard`, sans `magiques`.' })
    .refine((o) => !o.magiques || ['plusPrecieux', 'auHasard', 'auChoix'].includes(o.tirage), { path: ['magiques'], message: '`magiques` borne les seuls tirages `plusPrecieux`, `auHasard` et `auChoix`.' })
    .refine((o) => (o.tirage === 'plusLourds') === (o.encGarde !== undefined), { path: ['encGarde'], message: '`encGarde` va avec le tirage `plusLourds`, et lui seul.' })
    .refine((o) => o.encMax === undefined || o.tirage === 'auHasard', { path: ['encMax'], message: '`encMax` va avec le tirage `auHasard`, et lui seul.' })
    .refine((o) => (o.tirage === 'reclames') === (o.peuple !== undefined), { path: ['peuple'], message: '`peuple` va avec le tirage `reclames`, et lui seul.' }),
  { op: { label: "opération" }, tirage: { label: "objet perdu" }, encGarde: { label: "Encombrement gardé" }, encMax: { label: "Encombrement maximal de l’objet" }, enEtat: { label: "s’il est déjà" }, peuple: { label: "peuple qui réclame" }, magiques: { label: 'parmi ses objets magiques' }, gardes: { label: 'parmi ses objets gardés hors du monde' }, valeurMin: { label: 'valeur minimale (sous de cuivre)' }, aLaTire: { label: 'volé dans ses poches', hint: 'Ni en main ni revêtu, sa bourse comprise ; l’auteur le reçoit' }, objet: { label: 'instance désignée', texte: { regime: 'technique' } }, cibleObjet: { label: 'tous ceux que ce filtre retient', hint: 'Vide : l’objet que vise le Sort ; l’armure portée est épargnée' } }),
  /** `poserDesQualites` — les Qualités posées sur l'objet en jeu (`OpsCtx.objet`), l'argument de la seule Qualité posé
   *  (`arg`) ou TIRÉ (`cible`, une pose par tirage, comme `grantTrait.cible`) ; ou, sous `auChoix`, celle de cette polarité
   *  que le porteur choisit parmi celles d'un ouvrage d'Artisanat (`qualitesDArtisanat`) qu'il n'a pas. `enMunitions` : sur
   *  `nombre` munitions neuves de la première sorte qui charge cet objet, s'il en est une.
   *  ADE II 04 l.109, l.113, l.118-133, l.150-183, l.250 */
  poserDesQualites: nommerChamps(affinerAvecCatalogues(z.strictObject({
    op: z.literal('poserDesQualites'),
    qualites: listeSansCle(z.array(qualityRefSchema).min(1)).optional(),
    cible: tirageDeCibleSchema.optional(),
    auChoix: polariteSchema.optional(),
    /** DPG 33 l.49 */
    defaut: z.literal('latent').optional(),
    jours: formulaSchema.optional(),
    enMunitions: nommerChamps(z.strictObject({ nombre: formulaSchema, objets: refs('trapping', { min: 1 }) }), { nombre: { label: "nombre", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, objets: { label: "munitions", texte: { regime: "technique" } } }).optional(),
  })
    .refine((o) => (o.qualites === undefined) !== (o.auChoix === undefined), { message: 'poserDesQualites : exactement l’une de `qualites` ou `auChoix`.' }), (lire) => {
    const { specAuCatalogue } = lire.specialisations('quality');
    const cat = lire.catalogueLu('quality', 'obsessions.json', 'tables.json');
    return ({ qualites, cible }, ctx) => {
      if (!cible) return;
      const [q, ...autres] = qualites ?? [];
      if (!q || autres.length || q.arg !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['cible'], message: 'La Cible tirée est l’argument d’une seule Qualité, posée sans argument.' });
        return;
      }
      const refuse = groupeTirableRefuse(cible.table.id, q.id, specAuCatalogue, cat());
      if (refuse) ctx.addIssue({ code: 'custom', path: ['cible'], message: `Qualité « ${q.id} » : la table de Cibles « ${cible.table.id} » tire un Groupe absent de sa source d’arguments (« ${refuse} »…).` });
    };
  }), { op: { label: "opération" }, qualites: { label: "Qualités posées" }, cible: { label: "Cible tirée" }, auChoix: { label: "Qualité au choix" }, defaut: { label: "défaut de la rune posée" }, enMunitions: { label: "en munitions" }, jours: { label: "durée en jours", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** `revelerLeDefaut` — l'issue du défaut caché de la rune (`OpsCtx.source`) qu'a l'objet en jeu (`OpsCtx.objet`). DPG 33 l.51-60 */
  revelerLeDefaut: nommerChamps(z.strictObject({ op: z.literal('revelerLeDefaut'), issue: issueDeDefautSchema }), { op: { label: "opération" }, issue: { label: "issue du défaut" } }),
  /** `taillerLObjet` — la Taille pour laquelle est fait l'objet en jeu (`OpsCtx.objet`), ou chaque armure du porteur qui
   *  n'est pas à la sienne (`armures`). ADE II 04 l.306, l.322-337 */
  taillerLObjet: nommerChamps(z.strictObject({ op: z.literal('taillerLObjet'), pour: sizeCategorySchema.optional(), armures: z.literal(true).optional(), retire: refs('quality', { min: 1 }).optional() }), {
    op: { label: "opération" }, pour: { label: "Taille", hint: "Absente : celle du porteur" }, armures: { label: "ses armures", hint: "Chaque armure du porteur qui n’est pas à sa Taille, au lieu de l’objet en jeu" }, retire: { label: "Qualités retirées", texte: { regime: "technique" } },
  }),
  /** `confisquer` — la bourse de la cible et son objet le plus précieux, ou tout ce qu'elle possède (`tout`) ;
   *  `magiquesParPenitence` : ses objets magiques sont retenus (`ActiveEffect.objetsRetenus`), un rendu par Pénitence achevée.
   *  DSLF 085 l.9 ; DSLF 090 l.33 ; LDB 40 l.81 */
  confisquer: nommerChamps(z.strictObject({ op: z.literal('confisquer'), tout: z.literal(true).optional(), magiquesParPenitence: z.literal(true).optional() })
    .refine((o) => !o.magiquesParPenitence || !!o.tout, { path: ['magiquesParPenitence'], message: '`magiquesParPenitence` rend ce que `tout` a pris.' }),
  { op: { label: "opération" }, tout: { label: "tous ses biens" }, magiquesParPenitence: { label: "un objet magique rendu par Pénitence" } }),
  /** `ecouler` — l'objet `objet` de la cible (`ItemInstance.uid`), que la composition de l'Activité écrit
   *  (`flowDeLActivite`), part contre `pourcent` pour cent de sa valeur (`valeurDeLObjet`). `clientele` : des seuls objets qui
   *  ont la leur, là où le lieu compte au moins cette Taille, à la Difficulté qu'elle dit. DSLF 040 l.11 ; VDM 03 l.683-707 */
  ecouler: declarerPayload({ op: z.literal('ecouler'), pourcent: formulaSchema, clientele: settlementSchema.optional(), objet: reserve(z.string().optional()) }, { op: { label: "opération" }, clientele: { label: "à sa clientèle", hint: "Dès cette Taille du lieu" }, pourcent: { label: "part de la valeur (%)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, objet: { label: "objet", texte: { regime: "technique" } } }),
  /** `dette` — la cible doit `montant` sous de cuivre : sa bourse en paie ce qu'elle peut, le reste lui est réclamé à la
   *  clôture de chaque intermède (`ActiveEffect.dette`, `devisDeCloture`). DSLF 040 l.19 */
  dette: nommerChamps(z.strictObject({ op: z.literal('dette'), montant: formulaSchema }), { op: { label: "opération" }, montant: { label: "montant (sous de cuivre)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** `identiteDEmprunt` — le Statut `statut` de l'identité que choisit la composition de l'Activité, qui l'écrit avec la
   *  région où elle s'établit (`flowDeLActivite`) : le porteur peut le compter aux Tests sociaux (`identitesDEmprunt`,
   *  `engine/social.ts`). DSLF 040 l.29 ; LDB 10 l.568-570 */
  identiteDEmprunt: declarerPayload({ op: z.literal('identiteDEmprunt'), statut: reserve(statutSchema.optional()), region: reserve(idDeRegionSchema.optional()), pourLaProchaineAventure: champsDuModExecute.pourLaProchaineAventure }, { op: { label: "opération" }, statut: { label: "Statut de l’identité" }, region: { label: "région", texte: { regime: "technique" } }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Ops du MONDE de la JUSTICE (`OPS_DE_LA_JUSTICE`, `engine/faitsDOp.ts`), jouées sur chaque héros visé
   *  (`noyau/justiceFlow.ts`). `delit` — il répond d'un délit de cette gravité (`Combatant.casier`), le pire gardé ;
   *  `flagrant`, commis au grand jour ; `contrebande`, de contrebande (`avecLeDelit`). DSLF 084 l.37-41 ; DSLF 090 ; MyEdO/game#7473 */
  delit: nommerChamps(z.strictObject({ op: z.literal('delit'), gravite: graviteSchema.optional(), flagrant: z.literal(true).optional(), contrebande: z.literal(true).optional() }), { op: { label: "opération" }, gravite: { label: "gravité" }, flagrant: { label: "au grand jour" }, contrebande: { label: "de contrebande" } }),
  /** `delitSolde` — il ne répond plus de son délit, à l'`issue` dite : `coupable`, compté à ses condamnations ;
   *  `acquitte`, nul lieu ne le tient plus hors la loi. DSLF 085 l.11 ; DSLF 088 l.19 ; DSLF 097 l.9 */
  delitSolde: nommerChamps(z.strictObject({ op: z.literal('delitSolde'), issue: issueDuDelitSchema }), { op: { label: "opération" }, issue: { label: "issue" } }),
  /** `horsLaLoi` — déclaré hors-la-loi au lieu où il se trouve. DSLF 090 l.27 ; DSLF 095 l.17 ; DSLF 097 l.17 */
  horsLaLoi: nommerChamps(z.strictObject({ op: z.literal('horsLaLoi') }), { op: { label: "opération" } }),
  /** `liberer` — sorti de sa geôle, rendu à sa compagnie ; `auTerme`, si sa détention est échue, et sauf une autre à purger. DSLF 095 l.15 */
  liberer: nommerChamps(z.strictObject({ op: z.literal('liberer'), auTerme: z.literal(true).optional() }), { op: { label: "opération" }, auTerme: { label: "si sa détention est échue" } }),
  /** `mandat` — recherché contre une prime : `vivant`, et `mort` s'il peut être rendu mort, à toucher au lieu du tableau
   *  d'annonces le plus proche par les routes, pour le délit dont il répond ; `poseur`, la faction qui paie, sans délit ; `placarde`, un avis affiché à
   *  tous ; sans tableau joignable, ou sans délit ni poseur, rien. DSLF 102 l.9, l.21-25 ; DSLF 104 l.67-90 ; MyEdO/game#7467 */
  mandat: nommerChamps(z.strictObject({ op: z.literal('mandat'), vivant: montantSansTirageSchema, mort: montantSansTirageSchema.optional(), poseur: ref('faction').optional(), placarde: z.literal(true).optional() }), { op: { label: "opération" }, vivant: { label: "prime, vivant" }, mort: { label: "prime, mort", hint: 'Absente : dû vivant' }, poseur: { label: "poseur", hint: 'Absent : le tribunal' }, placarde: { label: "placardé", hint: 'Avis affiché à tous, que la guilde de la ville réserve aux siens ; absent, un mandat remis au chasseur' } }),
  /** `pister` — sa compagnie avance d'un pas la chasse qu'elle joue ce tour contre un recherché caché (`Compagnie.cachee`) :
   *  elle apprend sa cachette, puis l'en débusque (`noyau/chasse.ts`). DSLF 104 l.7-13 ; MyEdO/game#7467 */
  pister: nommerChamps(z.strictObject({ op: z.literal('pister') }), { op: { label: "opération" } }),
  /** `alliePerdu` — op du MONDE : un allié du héros visé (`alliesDuHeros`, `noyau/compagnies.ts`) quitte la partie avec sa bourse
   *  et ses biens ; de plusieurs, le joueur désigne lequel. Lustria 83 l.116 ; MyEdO/game#7441 */
  alliePerdu: nommerChamps(z.strictObject({ op: z.literal('alliePerdu') }), { op: { label: "opération" } }),
  /** `leverDesCompagnies` — op du MONDE : `count` compagnies de la faction `faction`, plus son échelle `countPerSL`, levées au
   *  réglage du tour de campagne (`ReglageDuTour.levees`), sous leur plafond ; cachées, à l'entour du lieu du héros visé.
   *  Rien sans levée de cette faction. DSLF 104 l.69 ; MyEdO/game#7467 */
  leverDesCompagnies: nommerChamps(z.strictObject({ op: z.literal('leverDesCompagnies'), faction: ref('faction'), count: z.number().int().min(1), countPerSL: perSLSchema.optional() }), { op: { label: "opération" }, faction: { label: "faction" }, count: { label: "nombre" }, countPerSL: { label: "nombre par DR" } }),
  /** Ops du MONDE des CONTACTS (`OPS_DES_CONTACTS`, `engine/faitsDOp.ts`), jouées sur chaque héros visé
   *  (`noyau/contacts.ts`). `etablirUnContact` — il établit un Contact de chaque sorte de `sortes` là où il se trouve, ses
   *  qualités tirées, ou resserre d'un cran la relation de celui qu'il y a ; la composition d'une Activité n'en garde
   *  qu'une (`flowDeLActivite`). DSLF 050 l.5-11 ; DSLF 052 l.7-9 */
  etablirUnContact: nommerChamps(z.strictObject({ op: z.literal('etablirUnContact'), sortes: refs('contact', { min: 1 }) }), { op: { label: "opération" }, sortes: { label: "sortes", texte: { regime: "technique" } } }),
  /** Ops du MONDE des AMBITIONS (`OPS_DES_AMBITIONS`, `engine/faitsDOp.ts`), jouées sur chaque héros visé
   *  (`noyau/combatEffects.ts`). `accorderUneAmbition` — le porteur que font les sortes `sortes` du héros reçoit une place
   *  de plus, à remplir au carnet d'une Ambition de l'une d'elles (`Jeu.placesDAmbition`). LSS 41 l.73 ; LSS 42 l.118 */
  accorderUneAmbition: nommerChamps(z.strictObject({ op: z.literal('accorderUneAmbition'), sortes: refs('sorteDAmbition', { min: 1 }) }), { op: { label: "opération" }, sortes: { label: "sortes d’Ambition", texte: { regime: "technique" } } }),
  /** `accomplirUneAmbition` — la plus ancienne Ambition en cours du héros parmi les sortes `sortes` s'accomplit, sans que ses
   *  étapes soient vraies ; `partout`, chez chacun de ceux qui la portent. LSS 41 l.105, l.133 */
  accomplirUneAmbition: nommerChamps(z.strictObject({ op: z.literal('accomplirUneAmbition'), sortes: refs('sorteDAmbition', { min: 1 }), partout: z.literal(true).optional() }), { op: { label: "opération" }, sortes: { label: "sortes d’Ambition", texte: { regime: "technique" } }, partout: { label: "chez tous ceux qui la portent" } }),
  /** `contactEvolue` — le Contact dont l'évolution se joue (`InterludeState.contactEnJeu`), ou, à `auHasard`, l'un des
   *  siens tiré : son `service` et sa `relation` décalés de tant de crans, son `absence` en jours, son `depart`.
   *  DSLF 053 l.11-29 ; LDB 22 l.20, l.79 */
  contactEvolue: nommerChamps(z.strictObject({
    op: z.literal('contactEvolue'), auHasard: z.literal(true).optional(), service: cransDeQualite.optional(), relation: cransDeQualite.optional(), absence: formulaSchema.optional(), depart: departDuContactSchema.optional(),
  }).refine((o) => o.service !== undefined || o.relation !== undefined || o.absence !== undefined || o.depart !== undefined, { message: 'contactEvolue : nommez ce qui change.' }), {
    op: { label: "opération" }, auHasard: { label: "l’un de ses Contacts, au hasard" }, service: { label: "crans de service" }, relation: { label: "crans de relation" },
    absence: { label: "jours d’absence", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, depart: { label: "départ" },
  }),
  /** `rangeeDeTable` — op du MONDE : la rangée que lit la valeur `valeur` dans la table `table`, sans dé, jouée pour chaque
   *  héros visé (`jouerLaRangee`). */
  rangeeDeTable: nommerChamps(z.strictObject({ op: z.literal('rangeeDeTable'), table: ref('table', undefined, 'parValeur'), valeur: z.number().int().min(1) }), { op: { label: "opération" }, table: { label: "table", texte: { regime: "technique" } }, valeur: { label: "valeur lue" } }),
  /** `payerEnObjets` — paiement en objets du groupe, tout ou rien : `count` unités du trapping `objet` prises dans les
   *  inventaires des héros (`payerEnObjets`, `noyau/bourseFlow.ts`). */
  payerEnObjets: nommerChamps(z.strictObject({ op: z.literal('payerEnObjets'), objet: objetDonneSchema, count: z.number().int().min(1), portee: porteeDeCotisationSchema.optional() }), { op: { label: "opération"  }, objet: { label: "objet" }, count: { label: "nombre" }, ...metaDeLaCotisation }),
  /** `apporterDuFret` — `enc` points d'Encombrement de la marchandise `cargo` apportés au fret du lieu où se tient le groupe
   *  (`EtatDeJeu.fretDesLieux`, `noyau/etatsDesLieux.ts`) ; refusée sans position. Lustria 86 l.40 ; Lustria 88 l.15-19 */
  apporterDuFret: nommerChamps(z.strictObject({ op: z.literal('apporterDuFret'), cargo: ref('cargo'), enc: formuleSansTirageSchema }), { op: { label: "opération" }, cargo: { label: "marchandise" }, enc: { label: "Encombrement", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** `echangerDuRavitaillement` — `n` (signé, non nul : un import, une vente) ajouté à l'échange de ravitaillement du lieu
   *  où se tient le groupe (`EtatDeJeu.ravitaillementEchange`, `noyau/etatsDesLieux.ts`) ; refusée sans position.
   *  Lustria 86 l.37, l.40 */
  echangerDuRavitaillement: nommerChamps(z.strictObject({ op: z.literal('echangerDuRavitaillement'), n: z.number().int().refine((n) => n !== 0, 'un échange de ravitaillement nul ne change rien') }), { op: { label: "opération" }, n: { label: "fermes (signé)" } }),
  /** Ops du MONDE des LIEUX (`OPS_DES_LIEUX`, `engine/faitsDOp.ts`), jouées au lieu où se tient le groupe ; refusées sans
   *  position. `detruireDesStructures` — `n` établissements bâtis des `sortes` détruits, choisis par la règle
   *  `choix-des-destructions` ; une sorte qui se détruit à la place (`detruiteALaPlace`) s'y substitue au choix du joueur,
   *  une par structure, toutes d'une seule (`unique`) ou jamais (`aucune`) (`noyau/developpement.ts`). Lustria 86 l.48 ;
   *  Lustria 87 l.11, l.15-47 */
  detruireDesStructures: nommerChamps(z.strictObject({
    op: z.literal('detruireDesStructures'), n: z.number().int().min(1), sortes: refs('serviceDeLieu', { min: 1 }),
    substitution: enumNomme({ unique: 'Une seule à la place de toutes', aucune: 'Aucune à la place' }).optional(),
  }), { op: { label: "opération" }, n: { label: "structures" }, sortes: { label: "sortes", texte: { regime: "technique" } }, substitution: { label: "substitution" } }),
  /** `ravitaillementEnPlus` — le premier établissement bâti des `sortes` au lieu du groupe, dans l'ordre de bâtisse, dont
   *  le niveau apporte du ravitaillement et qui n'en apporte pas déjà en plus, en apporte 1 en plus
   *  (`PlaceService.ravitaillementEnPlus`) ; sans tel établissement, rien. Lustria 87 l.127 */
  ravitaillementEnPlus: nommerChamps(z.strictObject({ op: z.literal('ravitaillementEnPlus'), sortes: refs('serviceDeLieu', { min: 1 }) }), { op: { label: "opération" }, sortes: { label: "sortes", texte: { regime: "technique" } } }),
  /** `sinistreDesCoques` — chaque coque à quai au lieu du groupe (le navire de campagne en escale, les navires possédés au
   *  lieu) est détruite sur un d100 ≤ `chance`. Lustria 87 l.35 */
  sinistreDesCoques: nommerChamps(z.strictObject({ op: z.literal('sinistreDesCoques'), chance: z.number().int().min(1).max(100) }), { op: { label: "opération" }, chance: { label: "chance (%)" } }),
  /** `annoncerLaRuine` — la ruine du lieu du groupe, qui tombe à l'ouverture du prochain interlude (`EtatDeJeu.ruinesAnnoncees`).
   *  Lustria 87 l.15 */
  annoncerLaRuine: nommerChamps(z.strictObject({ op: z.literal('annoncerLaRuine') }), { op: { label: "opération" } }),
  /** `bloquerLePort` — le blocus du lieu du groupe (`EtatDeJeu.blocus`). Lustria 87 l.75 */
  bloquerLePort: nommerChamps(z.strictObject({ op: z.literal('bloquerLePort') }), { op: { label: "opération" } }),
  /** `renforcerLeGuet` — le Guet du lieu du groupe renforcé (`EtatDeJeu.guetRenforce`). DSLF 084 l.18 */
  renforcerLeGuet: nommerChamps(z.strictObject({ op: z.literal('renforcerLeGuet') }), { op: { label: "opération" } }),
  /** `lotsIllicites` — op du MONDE : les lots illicites du groupe (`statuerSurLesLotsIllicites`, `noyau/carriers.ts`), saisis ou
   *  pourvus de papiers pour leur nature. Salzenmund 69 l.46 */
  lotsIllicites: nommerChamps(z.strictObject({ op: z.literal('lotsIllicites'), sort: enumNomme({ saisis: 'Saisis', enRegle: 'Mis en règle' }) }), { op: { label: "opération" }, sort: { label: "sort" } }),
  /** `jungleQuiAvance` — les Déforestations dues au lieu du groupe avant toute Construction (`EtatDeJeu.jungle`) portées à
   *  `deforestations`. Lustria 87 l.91 */
  jungleQuiAvance: nommerChamps(z.strictObject({ op: z.literal('jungleQuiAvance'), deforestations: z.number().int().min(1) }), { op: { label: "opération" }, deforestations: { label: "Déforestations dues" } }),
  /** `defricher` — une Déforestation due de moins au lieu du groupe (`EtatDeJeu.jungle`). Lustria 87 l.91 */
  defricher: nommerChamps(z.strictObject({ op: z.literal('defricher') }), { op: { label: "opération" } }),
  /** `tirageCommun` — op du MONDE : une rangée de la table `table` tirée UNE fois (dé à la porte), ses ops jouées sur
   *  chaque porteur du groupe, cible `porteurs`, ou jouée pour le seul héros que nomme `cible` (`noyau/opsDuMonde.ts`) ;
   *  sans `table`, la table des Événements de ce héros (`tableDuHeros`). Lustria 87 l.51 ; ADE3 18 l.31 ; DSLF 060 l.27 */
  tirageCommun: nommerChamps(z.strictObject({ op: z.literal('tirageCommun'), table: ref('table', undefined, 'tiree').optional(), cible: enumNomme({ heros: 'le héros visé', autreHeros: 'un autre héros, tiré au dé' }).optional() }).refine((o) => o.table || o.cible, { path: ['table'], message: 'tirageCommun : sans `table`, `cible` nomme le héros dont la table des Événements se tire.' }), { op: { label: "opération" }, table: { label: "table", hint: "Absente : la table des Événements du héros visé", texte: { regime: "technique" } }, cible: { label: "cible" } }),
  /** Ops du MONDE de la tenue (`OPS_DE_LA_TENUE`, `engine/faitsDOp.ts`) : jouées sur la carte et les attitudes de l'état
   *  (`noyau/tenueFlow.ts`). MSRC 13 l.185 ; #5473 */
  changerDeTenant: nommerChamps(z.strictObject({ op: z.literal('changerDeTenant'), lieu: refDeLieuSchema, tenant: tenantDesigneSchema.nullable() }), { op: { label: "opération" }, lieu: { label: "lieu" }, tenant: { label: "tenant" } }),
  presenceDeFaction: nommerChamps(z.strictObject({ op: z.literal('presenceDeFaction'), lieu: refDeLieuSchema, faction: ref('faction'), presente: z.boolean() }), { op: { label: "opération" }, lieu: { label: "lieu" }, faction: { label: "faction" }, presente: { label: "présente" } }),
  poserAttitude: nommerChamps(z.strictObject({ op: z.literal('poserAttitude'), faction: ref('faction'), relation: relationSchema }), { op: { label: "opération" }, faction: { label: "faction" }, relation: { label: "relation" } }),
  /** La faction de la compagnie `compagnie` (absente : la compagnie du groupe) ; `null` : elle quitte la sienne. #5474 ;
   *  #5753 */
  changerDeFaction: nommerChamps(z.strictObject({ op: z.literal('changerDeFaction'), compagnie: compagnieDeLaPartieSchema.optional(), faction: ref('faction').nullable() }), { op: { label: "opération" }, compagnie: { label: "compagnie" }, faction: { label: "faction" } }),
  /** Op du MONDE du déplacement (`estOpDeDeplacement`, `engine/faitsDOp.ts`) : la position de la compagnie `compagnie`
   *  (absente : la compagnie du groupe), `null` hors des lieux (`noyau/lieuFlow.ts`). #5474 ; #5753 */
  deplacerCompagnie: nommerChamps(z.strictObject({ op: z.literal('deplacerCompagnie'), compagnie: compagnieDeLaPartieSchema.optional(), vers: refDeLieuSchema.nullable() }), { op: { label: "opération" }, compagnie: { label: "compagnie" }, vers: { label: "vers" } }),
  // Ops d'INTERMÈDE (`OPS_D_INTERMEDE`, `engine/faitsDOp.ts`) : jouées sur l'état de l'intermède en cours
  // (`noyau/opsDuMonde.ts`), pour le héros visé ou, à `groupe`, pour tous les participants. LDB 22
  /** `prixDesMateriauxPct` : le prix des matériaux de l'Artisanat et des réparations. CRB 046 l.57, l.85, l.89 ;
   *  LDB 22 l.56, l.64 ; LSS 41 l.101 */
  modificateurDuMarche: nommerChamps(z.strictObject({
    op: z.literal('modificateurDuMarche'),
    prixDesAlimentsPct: z.number().int().positive().optional(),
    prixDesMateriauxPct: z.number().int().min(-100).refine((n) => n !== 0, 'une variation nulle ne change rien').optional(),
    disponibiliteNonExotique: z.literal(true).optional(),
    aLaRegionDuTirage: z.literal(true).optional(),
  }).refine((o) => o.prixDesAlimentsPct !== undefined || o.prixDesMateriauxPct !== undefined || o.disponibiliteNonExotique, {
    message: 'modificateurDuMarche : nommer les prix des aliments ou des matériaux, ou la Disponibilité.',
  }), { op: { label: 'opération' }, prixDesAlimentsPct: { label: 'hausse du prix des aliments (%)' }, prixDesMateriauxPct: { label: 'variation du prix des matériaux (%)' }, disponibiliteNonExotique: { label: 'améliorer la Disponibilité non exotique d’un cran' }, aLaRegionDuTirage: { label: 'dans la région de l’événement' } }),
  perteDeBourse: nommerChamps(z.strictObject({ op: z.literal('perteDeBourse'), pct: z.number().int().min(1).max(100), groupe: z.literal(true).optional() }), { op: { label: "opération" }, pct: { label: "part de la bourse perdue (%)" }, groupe: { label: "tout le groupe" } }),
  /** `competences` : les seuls héros dont une Compétence de gain en est. LSS 41 l.97 */
  revenusDIntermede: nommerChamps(z.strictObject({ op: z.literal('revenusDIntermede'), pct: z.number().int().optional(), standing: z.number().int().optional(), meilleurDeDeux: z.literal(true).optional(), activitesComptees: refs('activity', { min: 1 }).optional(), classes: refs('classe', { min: 1 }).optional(), carrieres: refs('career', { min: 1 }).optional(), competences: refs('skill', { min: 1 }).optional(), groupe: z.literal(true).optional(), fois: z.number().int().min(1).optional(), fausseMonnaie: z.literal(true).optional(), ...champsDeLaPorteeDeLEntreprise })
    .refine((v) => !v.fois || (v.investisseurs && !v.pourLaProchaineAventure), { path: ['fois'], message: '`fois` compte les Revenus de tous les investisseurs (`investisseurs`), sans autre échéance.' })
    .refine((v) => v.pct !== undefined || v.standing !== undefined || v.meilleurDeDeux || v.activitesComptees !== undefined, { message: 'revenusDIntermede VIDE : nommer « pct » (variation du gain), « standing » (Standing compté au gain), « meilleurDeDeux » (deux tirages, le plus haut) ou « activitesComptees » (Activités que les Revenus valent aussi).' })
    .superRefine(porteeDeLEntrepriseJugee), { op: { label: "opération" }, pct: { label: "variation des Revenus (%)" }, standing: { label: "Standing ajouté au calcul du gain" }, meilleurDeDeux: { label: "deux tirages, le plus haut gardé" }, activitesComptees: { label: "Activités que les Revenus valent aussi", texte: { regime: "technique" } }, classes: { label: "Classes visées", texte: { regime: "technique" } }, carrieres: { label: "Carrières visées", texte: { regime: "technique" } }, competences: { label: "Compétences de gain visées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" }, fois: { label: "les prochains Revenus, au nombre de" }, fausseMonnaie: { label: "due à la fausse monnaie" }, ...metaDeLaPorteeDeLEntreprise }),
  /** `uneFois` : les Revenus par une Source de l'Entreprise refusés après le premier pris cet interlude
   *  (`refusDeRevenus`) ; `horsCarrieres` et `horsActivites`, les carrières et les Activités à Revenus laissées libres ;
   *  `auLieu` : tenu par le héros dans la ville où il se tient, au-delà de l'intermède, jusqu'à ses Revenus dans une autre
   *  (`Combatant.revenusInterditsAux`).
   *  ADE3 12 l.39 ; LSS 41 l.9, l.33 ; Salzenmund 71 l.96 */
  revenusInterdits: nommerChamps(z.strictObject({ op: z.literal('revenusInterdits'), classes: refs('classe', { min: 1 }).optional(), horsCarrieres: refs('career', { min: 1 }).optional(), horsActivites: refs('activity', { min: 1 }).optional(), groupe: z.literal(true).optional(), uneFois: z.literal(true).optional(), auLieu: z.literal(true).optional(), ...champsDeLaPorteeDeLEntreprise })
    .refine((v) => !v.uneFois || v.parLEntreprise, { path: ['uneFois'], message: '`uneFois` exige `parLEntreprise`.' })
    .refine((v) => !v.auLieu || !(v.classes || v.horsCarrieres || v.horsActivites || v.groupe || v.parLEntreprise), { path: ['auLieu'], message: '`auLieu` vise le héros seul : ni `classes`, ni `horsCarrieres`, ni `horsActivites`, ni `groupe`, ni `parLEntreprise`.' })
    .superRefine(porteeDeLEntrepriseJugee), { op: { label: "opération" }, classes: { label: "Classes visées", texte: { regime: "technique" } }, horsCarrieres: { label: "Carrières épargnées", texte: { regime: "technique" } }, horsActivites: { label: "Activités épargnées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" }, uneFois: { label: "après un premier pris" }, auLieu: { label: "dans la ville où il se tient" }, ...metaDeLaPorteeDeLEntreprise }),
  /** Les Revenus que le héros visé doit prendre pendant la période, s'il le peut, par une Source de son Entreprise à
   *  `parLEntreprise` ; à `toutes`, chacune des Activités qui lui restent (`obligationDeRevenus`). ADE3 09 l.31, l.55 ;
   *  ADE3 11 l.29 ; LSS 41 l.9 */
  revenusObliges: nommerChamps(z.strictObject({ op: z.literal('revenusObliges'), classes: refs('classe', { min: 1 }).optional(), groupe: z.literal(true).optional(), parLEntreprise: z.literal(true).optional(), toutes: z.literal(true).optional() }), { op: { label: "opération" }, classes: { label: "Classes visées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" }, parLEntreprise: { label: "par une Source de son Entreprise" }, toutes: { label: "toutes ses Activités" } }),
  /** Aucun créancier ne finance le développement d'une Entreprise pendant la période (`refusDuFinancement`). ADE3 09 l.51 */
  financementInterdit: nommerChamps(z.strictObject({ op: z.literal('financementInterdit'), groupe: z.literal(true).optional() }), { op: { label: "opération" }, groupe: { label: "tout le groupe" } }),
  /** Ops de PÉRIODE DE L'ENTREPRISE (`OPS_DE_PERIODE_DE_L_ENTREPRISE`, `engine/faitsDOp.ts`) : posées sur l'Entreprise du héros
   *  visé (`Entreprise.periode`). Tous les avantages de son niveau suivant, sans en changer l'intérêt (`niveauxDe`).
   *  ADE3 09 l.115 */
  niveauProvisoire: nommerChamps(z.strictObject({ op: z.literal('niveauProvisoire'), ...champsDuModExecuteDeRevenus }), { op: { label: "opération" }, pourLaProchaineAventure: { label: "pour la prochaine aventure" } }),
  /** Aucun intérêt dû par l'Entreprise à la clôture de la période (`interetDu`). ADE3 09 l.135 */
  interetOffert: nommerChamps(z.strictObject({ op: z.literal('interetOffert') }), { op: { label: "opération" } }),
  depotsDIntermede: nommerChamps(z.strictObject({ op: z.literal('depotsDIntermede'), pct: z.number().int(), groupe: z.literal(true).optional(), fausseMonnaie: z.literal(true).optional() }), { op: { label: "opération" }, pct: { label: "variation des sommes déposées (%)" }, groupe: { label: "tout le groupe" }, fausseMonnaie: { label: "due à la fausse monnaie" } }),
  /** Op de la BÊTE (`OPS_DE_LA_BETE`, `engine/faitsDOp.ts`) : `issue`, ce que devient la bête sur un Échec, `deces` la cause d'une bête `morte` ; `skill` sans
   *  Spécialisation prend celle de la bête (`specialisationDeLaBete`) ; `convalescence`, une Réussite laisse la bête au
   *  lieu du groupe, rendue à l'intermède suivant (`rendreLesBetesGueries`). LDB 22 l.24, l.103 ; LDB 09 l.200 ; LSS 41 l.45 */
  incidentDeBete: nommerChamps(z.strictObject({
    op: z.literal('incidentDeBete'),
    cible: enumNomme({ monture: 'monture', animal: 'animal possédé' }),
    ...sujetDuJetSchema.pick({ skill: true }).required().shape,
    difficulty: difficultySchema,
    issue: enumNomme({ perdue: 'perdue', morte: 'morte' }),
    deces: enumNomme({ maladie: 'maladie' }).optional(),
    convalescence: z.literal(true).optional(),
  }).refine((o) => (o.issue === 'morte') === (o.deces !== undefined), { path: ['deces'], message: 'incidentDeBete : une bête « morte » dit la cause de sa mort (`deces`), une bête perdue n’en a pas.' }), { op: { label: "opération" }, cible: { label: "bête visée" }, skill: { label: "Compétence du Test" }, difficulty: { label: "Difficulté" }, issue: { label: "issue sur un Échec" }, deces: { label: "cause de la mort sur un Échec" }, convalescence: { label: "gardée au lieu jusqu’à l’intermède suivant" } }),
  /** Op de la BÊTE (`OPS_DE_LA_BETE`, `engine/faitsDOp.ts`) : la séquelle `incident` posée sur la bête liée, sans Test du
   *  cavalier. EDOC 07 l.157-174 */
  sequelleDeMonte: nommerChamps(z.strictObject({ op: z.literal('sequelleDeMonte'), incident: ref('incidentDeMonte') }), { op: { label: "opération" }, incident: { label: "Incident de monte", texte: { regime: "technique" } } }),
  activitesDIntermede: nommerChamps(z.strictObject({ op: z.literal('activitesDIntermede'), delta: z.number().int(), groupe: z.literal(true).optional() }), { op: { label: "opération" }, delta: { label: "variation des Activités" }, groupe: { label: "tout le groupe" } }),
  /** `objetSousLeButin` : sous ce butin (sous de cuivre), l'objet le plus précieux du héros est pris aussi. LDB 22 l.107 */
  planquePillee: nommerChamps(z.strictObject({ op: z.literal('planquePillee'), objetSousLeButin: z.number().int().min(1).optional() }), { op: { label: "opération" }, objetSousLeButin: { label: "objet le plus précieux pris sous ce butin (sous de cuivre)" } }),
  /** L'objet en jeu (`OpsCtx.objet`) paraît valoir `facteur` fois sa valeur à un acheteur, pour sa durée propre ou celle du
   *  contexte ; `reperage` : le Test du marchand qui s'y soustrait. ISS 13 l.37-39 */
  prixFeint: nommerChamps(z.strictObject({ op: z.literal('prixFeint'), facteur: formulaSchema, reperage: testDeReperageSchema.optional(), ...CHAMPS_DE_DUREE_D_OBJET }), {
    op: { label: "opération" }, facteur: { label: "facteur de prix", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, reperage: { label: "Test du marchand qui le repère" }, ...META_DE_DUREE_D_OBJET,
  }),
  /** L'objet en jeu (`OpsCtx.objet`) et ce qu'il contient quittent le monde (`ItemInstance.horsDuMonde`), pour la durée propre de
   *  l'op ou celle du contexte ; à la `fin`, perdus ou rendus. Son porteur l'en retire, ou le seul sort qui l'y a rangé (`reprise`), par sa
   *  forme `reprendre`. VDM 08 l.476-484 ; ISS 11 l.29-31 ; DSLF 018 l.49-51 */
  horsDuMonde: nommerChamps(z.strictObject({
    op: z.literal('horsDuMonde'), fin: enumNomme({ rendu: 'rendu' }).optional(), reprise: enumNomme({ sort: 'par le même sort' }).optional(), reprendre: z.literal(true).optional(), ...CHAMPS_DE_DUREE_D_OBJET,
  }).refine((o) => !o.reprendre || Object.keys(o).length === 2, { path: ['reprendre'], message: '« reprendre » rend tout ce que le sort garde : aucun autre champ.' }), {
    op: { label: "opération" }, fin: { label: "à l’échéance", hint: "Vide : perdu" }, reprise: { label: "retiré", hint: "Vide : par un geste du porteur" }, reprendre: { label: "rend tout ce que ce sort garde" }, ...META_DE_DUREE_D_OBJET,
  }),
  /** Un objet des possessions de la cible, seul de son lot, sort de son contenant et vient dans sa main (`prendreEnMain`), sans Action :
   *  celui que `cibleObjet` retient, au choix de la cible. `de: 'cible'` : des possessions de l'autre (`OpsCtx.victime`), à `porteeM` mètres au
   *  plus (`ciblesDuGesteOffert`). `de: 'sol'` : passif, la main du porteur atteint à `porteeM` mètres, et soulève `encMax` d'Encombrement au
   *  plus (`allongeDeLaPrise`). LDB 47 l.146 ; CRB 070 l.363 ; DSLF 018 l.23 */
  prendreEnMain: nommerChamps(z.strictObject({
    op: z.literal('prendreEnMain'), de: enumNomme({ sol: 'ce qui est posé alentour', cible: 'les possessions de l’autre' }).optional(),
    encMax: formuleSansTirageSchema.optional(), porteeM: formuleSansTirageSchema.optional(), ...CHAMPS_D_OBJET_AU_CHOIX,
  }).refine((o) => (o.de === 'sol' ? o.porteeM !== undefined && o.encMax !== undefined && !o.cibleObjet : o.encMax === undefined && (o.de === 'cible' || o.porteeM === undefined)), { path: ['de'], message: 'prendreEnMain : `sol` exige `porteeM` et `encMax` ; `cible` admet `porteeM`, et borne l’objet par `cibleObjet`.' }), {
    op: { label: "opération" }, de: { label: 'pris parmi', hint: 'Vide : ses propres possessions' }, encMax: { label: 'Encombrement soulevé', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    porteeM: { label: 'portée (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, ...META_D_OBJET_AU_CHOIX,
  }),
  /** L'état (`ItemInstance.etat`) de l'objet en jeu (`OpsCtx.objet`), ou de ceux que `cibleObjet` retient chez la cible : `nombre` unités au
   *  plus, tout le lot sans lui. Un état passager (`etats-d-objet.json`) vaut la durée du contexte ; les autres restent. LDB 47 l.97 ; ISS 14 l.19 ; RM 48 l.119, l.179 ; VDM 10 l.465 ; ADE3 64 l.11 */
  poserLEtatDeLObjet: nommerChamps(z.strictObject({
    op: z.literal('poserLEtatDeLObjet'), etat: ref('etatDObjet'), nombre: formulaSchema.optional(), ...CHAMPS_D_OBJET_AU_CHOIX,
  }), {
    op: { label: "opération" }, etat: { label: "état" }, nombre: { label: "unités", hint: "Vide : tout le lot", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, ...META_D_OBJET_AU_CHOIX,
  }),
  /** L'objet en jeu (`OpsCtx.objet`), ou ceux que `cibleObjet` retient chez la cible, change de nature ou de nombre : une unité du lot
   *  devient `objet`, ou la fiche `matierePremiere` au poids et au prix de l'objet fondu ; `memeObjet` multiplie tout le lot par
   *  `quantite` ; `matiere` en fait sa version métallique (`enVersionMetallique`) pour la durée du contexte, son origine gardée (`WeaponEnchant.origine`). ISS 10 l.31-35 ; LDB 47 l.230 ; CRB 071 l.444 ; VDM 05 l.314 ; ISS 11 l.45 ; ADE3 64 l.11 */
  transformerLObjet: nommerChamps(z.strictObject({
    op: z.literal('transformerLObjet'),
    en: z.union([
      variante('Un autre objet', nommerChamps(z.strictObject({ objet: ref('trapping') }), { objet: { label: "objet", texte: { regime: "technique" } } })),
      variante('Une matière première', nommerChamps(z.strictObject({ matierePremiere: ref('trapping') }), { matierePremiere: { label: "matière première", texte: { regime: "technique" } } })),
      variante('Le même objet, en nombre', nommerChamps(z.strictObject({ memeObjet: z.literal(true) }), { memeObjet: { label: "le même objet" } })),
      variante('Sa version métallique, le temps du Sort', nommerChamps(z.strictObject({ matiere: enumNomme({ metal: 'métal' }) }), { matiere: { label: "matière" } })),
    ]),
    quantite: formulaSchema.optional(), ...CHAMPS_D_OBJET_AU_CHOIX,
  }), {
    op: { label: "opération" }, en: { label: "devient" }, quantite: { label: "quantité", hint: "Vide : autant", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, ...META_D_OBJET_AU_CHOIX,
  }),
  /** La cible fait un bruit fort : crochet `onBruit` (`crochetDuBruit`). LDB 48 l.219 */
  bruit: nommerChamps(z.strictObject({ op: z.literal('bruit') }), { op: { label: 'opération' } }),
  /** Allume ou éteint les feux du décor (`props.light.feu`) des cases du sort, sinon de son point ou de la case de la cible
   *  (`noyau/feuDuDecor.ts`) ; `max` : ceux dont la lumière porte à ce rayon au plus ; `portes` : les flammes nues tenues aussi ;
   *  `inextinguible` : le feu qui brûle est tenu pour la durée du sort (`BattleZone.feuTenu`), ou s'éteint même tenu ;
   *  `consumer` : les Influences corruptrices d'Exposition `influence` au plus brûlent, portées, posées ou de la scène.
   *  LDB 48 l.296 ; VDM 10 l.262-270, l.421-433 ; ISS 12 l.10-28 */
  feuDuDecor: nommerChamps(z.strictObject({
    op: z.literal('feuDuDecor'),
    geste: enumNomme({ allumer: 'allumer', eteindre: 'éteindre', consumer: 'consumer la corruption' }),
    influence: exposureLevelSchema.optional(),
    max: z.number().min(1).optional(),
    portes: z.literal(true).optional(),
    inextinguible: z.literal(true).optional(),
  }).refine((o) => !o.portes || o.geste === 'eteindre', { path: ['portes'], message: '« portes » éteint les feux que l’on porte : écrire « geste: eteindre ».' })
    .refine((o) => (o.influence !== undefined) === (o.geste === 'consumer') && (o.geste !== 'consumer' || (o.max === undefined && !o.inextinguible)), { path: ['influence'], message: '« influence » et « geste: consumer » vont ensemble, sans « max » ni « inextinguible ».' }), { op: { label: "opération" }, geste: { label: "geste" }, influence: { label: "Influence corruptrice au plus", hint: "Consumer : le plus haut degré d’Exposition qui brûle" }, max: { label: "rayon de lumière au plus (m)", hint: "Vide : tous les feux" }, portes: { label: "et ceux que l’on porte" }, inextinguible: { label: "feu inextinguible", hint: "Allumer : le feu qui brûle est tenu le temps du sort ; éteindre : même un feu tenu" } }),
  /** Le décor visé prend `facteur` fois sa hauteur naturelle, jamais moins que la sienne (`noyau/decorAgrandi.ts`). VDM 06 l.347 */
  agrandirLeDecor: nommerChamps(z.strictObject({ op: z.literal('agrandirLeDecor'), facteur: z.number().min(1) }), { op: { label: "opération" }, facteur: { label: "fois sa hauteur naturelle" } }),
  /** La porte ou le contenant visé (`noyau/porteDuDecor.ts`) : `deverrouiller` défait `nombre` de ses verrous mis, plus `perSL`, un seul
   *  sans eux, des `genres` dits, le plus dur d'abord, et `saufMagique` laisse les magiques ; `fermer` referme la porte ouverte.
   *  LDB 42 l.181 ; LDB 47 l.107, l.267 ; CRB 067 l.161 ; CRB 070 l.311-315 */
  porteDuDecor: nommerChamps(z.strictObject({
    op: z.literal('porteDuDecor'),
    geste: enumNomme({ deverrouiller: 'déverrouiller', fermer: 'fermer' }),
    nombre: formulaSchema.optional(),
    perSL: formuleParDRSchema.optional(),
    genres: listeSansCle(z.array(verrouSchema.shape.genre).min(1)).optional(),
    saufMagique: z.literal(true).optional(),
  }).refine((o) => o.geste === 'deverrouiller' || (o.nombre === undefined && !o.perSL && !o.genres && !o.saufMagique), { path: ['geste'], message: '« fermer » referme la porte entière : retirer « nombre », « perSL », « genres » et « saufMagique ».' }), {
    op: { label: "opération" }, geste: { label: "geste" }, nombre: { label: "verrous défaits", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, perSL: { label: "de plus par DR" }, genres: { label: "genres de verrou", hint: "Vide : tous" }, saufMagique: { label: "sauf les verrous magiques" },
  }),
  /** Dit au siège du lanceur, ou à qui nomme `a`, un fait vrai de l'état (`revelation.ts`) : ce que `champs` nomme de la cible, d'un mort ou de l'objet visé, le
   *  secret de cet objet, ce que répond la cible ou la personne connue `connu`, présente ou non, les êtres d'un rayon et ce que `champs` dit d'eux, ses objets, ses lieux ou ses passages, un indice, le temps à venir, ou une direction ;
   *  `enVue` : les seuls êtres que voit le groupe ; `nombre` : les indices, les Traits, les jours de temps, les mois où sont tombés les morts. VDM 05 l.350 ;
   *  VDM 04 l.290, l.533 ; LDB 50 l.23 ; LDB 43 l.291 ; LDB 47 l.53, l.241-247 ; LDB 48 l.702 ; RM 48 l.315, l.345 ; ADE II 02 l.829 ; VDM 06 l.506 ;
   *  VDM 07 l.353, l.442 ; VDM 09 l.465 ; ISS 12 l.33-35 ; PDTC 27 l.303 ; DSLF 018 l.33 */
  reveler: nommerChamps(z.strictObject({
    op: z.literal('reveler'),
    quoi: enumNomme({
      personne: 'ce que cache la cible', maladies: 'ses maladies', objetsMagiques: 'ses objets magiques', parole: 'ce que dit la cible', presences: 'les êtres alentour', objet: 'l’objet visé', objets: 'les objets alentour', lieux: 'les lieux alentour', passages: 'les portes dissimulées alentour',
      indice: 'un indice inconnu', direction: 'une direction', mort: 'une mort', meteo: 'le temps à venir',
    }),
    champs: listeSansCle(z.array(champsRevelesSchema).min(1)).optional(),
    a: enumNomme({ cible: 'la cible', groupe: 'tout le groupe' }).optional(),
    vers: enumNomme({ nord: 'le Nord', cible: 'la cible', objetPerdu: 'un objet perdu ou volé' }).optional(),
    objet: z.string().min(1).optional(),
    connu: z.string().min(1).optional(),
    cibleObjet: cibleObjetSchema.optional(),
    nature: natureDesLieuxSchema.optional(),
    parmi: z.lazy(() => conditionSchema).optional(),
    enVue: z.literal(true).optional(),
    radiusMeters: formulaSchema.optional(),
    nombre: formulaSchema.optional(),
    perSL: formuleParDRSchema.optional(),
    sensMagique: z.literal(true).optional(),
    vents: refs('domain', { min: 1 }).optional(),
    durationRounds: CHAMPS_D_ECHEANCE.durationRounds,
  }).superRefine((o, ctx) => {
    type Quoi = typeof o.quoi;
    const exige = (champ: Exclude<keyof typeof o, 'op' | 'quoi'>, requis: readonly Quoi[], admis: readonly Quoi[] = []): void => {
      if (o[champ] !== undefined ? ![...requis, ...admis].includes(o.quoi) : requis.includes(o.quoi)) ctx.addIssue({ code: 'custom', path: [champ], message: `reveler : \`${champ}\` va avec ${[...requis, ...admis].map((q) => `\`${q}\``).join(', ')}, et rien d’autre.` });
    };
    exige('champs', ['personne', 'mort'], ['presences', 'objet']);
    exige('a', [], ['personne']);
    exige('connu', [], ['parole']);
    exige('sensMagique', [], ['personne']);
    exige('vents', [], ['personne']);
    exige('vers', ['direction']);
    exige('objet', [], ['objet', 'direction']);
    exige('cibleObjet', ['objets']);
    exige('nature', ['lieux']);
    exige('radiusMeters', ['presences', 'objets', 'lieux', 'passages'], ['mort']);
    exige('parmi', [], ['presences']);
    exige('enVue', [], ['presences']);
    exige('nombre', ['meteo'], ['indice', 'mort', 'personne', 'objet']);
    exige('durationRounds', [], ['objets']);
    if (o.perSL && o.radiusMeters === undefined && o.nombre === undefined) ctx.addIssue({ code: 'custom', path: ['perSL'], message: 'reveler : `perSL` accroît `radiusMeters` ou `nombre` : écrire l’un ou l’autre.' });
    const sujet = o.quoi === 'mort' || o.quoi === 'objet' ? o.quoi : undefined;
    if (o.champs?.some((c) => SUJET_DU_CHAMP[c] !== sujet)) ctx.addIssue({ code: 'custom', path: ['champs'], message: 'reveler : la cause, la date et l’espèce se disent d’une `mort`, le danger d’un `objet`, les autres champs d’une `personne`.' });
    if ((o.vers === 'objetPerdu') !== (o.quoi === 'direction' && o.objet !== undefined)) ctx.addIssue({ code: 'custom', path: ['objet'], message: 'reveler : la direction d’un `objetPerdu` nomme l’`objet`, et aucune autre.' });
    if (o.quoi === 'personne' && o.nombre !== undefined && !o.champs?.includes('traits')) ctx.addIssue({ code: 'custom', path: ['nombre'], message: 'reveler : le `nombre` dit d’une `personne` compte ses `traits`.' });
    if (o.quoi === 'objet' && o.nombre !== undefined && !o.champs) ctx.addIssue({ code: 'custom', path: ['nombre'], message: 'reveler : le `nombre` dit d’un `objet` compte ce que ses `champs` en disent.' });
    if (o.quoi === 'mort' && o.nombre !== undefined && o.radiusMeters === undefined) ctx.addIssue({ code: 'custom', path: ['nombre'], message: 'reveler : les mois d’une `mort` bornent celles d’un rayon : écrire `radiusMeters`.' });
  }), {
    op: { label: "opération" }, quoi: { label: "révèle" }, champs: { label: "ce qui s’en dit" }, a: { label: "dit à", hint: "Vide : au lanceur" }, vers: { label: "vers" },
    objet: { label: "objet désigné", hint: "Vide : celui que vise le sort", texte: { regime: "technique" } }, connu: { label: "personne connue désignée", hint: "Vide : la cible", texte: { regime: "technique" } }, cibleObjet: { label: "objets cherchés" }, nature: { label: "nature des lieux" },
    parmi: { label: "seulement si", hint: "Jugée sur chaque être du rayon" }, enVue: { label: "seulement en vue du groupe" },
    perSL: { label: "par DR", hint: "Accroît le rayon, à défaut le nombre ; d’une mort, les mois" },
    sensMagique: { label: "par les sens magiques", hint: "Rien ne se dit d’un être qui leur semble ordinaire" }, vents: { label: "ces Vents seulement", texte: { regime: "technique" } },
    radiusMeters: { label: "rayon en mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    nombre: { label: "nombre", hint: "Indices, absent : un seul ; Traits ou dangers, absent : tous ; aucun à zéro ; jours de temps à venir ; mois où sont tombés les morts", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    durationRounds: META_D_ECHEANCE.durationRounds,
  }),
  /** Le parent visé consent à l'union : au second consentement du même lancer, le couple conçoit un enfant s'il le peut
   *  (`noyau/enfants.ts`). LDB 43 l.50 ; CRB 067 l.258 */
  concevoir: nommerChamps(z.strictObject({ op: z.literal('concevoir') }), { op: { label: "opération" } }),
  /** L'état posé au lieu du groupe (`EtatDeJeu.etatsPosesDesLieux`), que lisent les récoltes, l'eau et la table des auberges (`noyau/etatsPosesDesLieux.ts`),
   *  jusqu'à la fin de la `n`-ième saison qui suit celle du jour, ou `n` jours ou années plus loin. RM 48 l.67 ; LDB 48 l.712 ; LDB 49 l.20 ; CRB 072 l.91 ; ADE3 64 l.21 */
  poserLEtatDuLieu: nommerChamps(z.strictObject({
    op: z.literal('poserLEtatDuLieu'), etatDuLieu: etatPoseAuLieuSchema,
    duree: nommerChamps(z.strictObject({ n: formulaSchema, unite: enumNomme({ jours: 'jours', saisons: 'saisons', annees: 'années' }) }), { n: { label: "nombre", hint: "En saisons, 0 : jusqu’à la fin de la saison en cours", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, unite: { label: "unité" } }),
  }), { op: { label: "opération" }, etatDuLieu: { label: "état" }, duree: { label: "durée" } }),
  /** L'objet en jeu (`OpsCtx.objet`), à défaut un objet que choisit le héros visé à l'intermède (`choixDUnObjet`,
   *  `noyau/opsDIntermede.ts`) : endommagé ou détruit, il est remis en état ; sinon il gagne `qualite`, ou l'Indice
   *  qu'elle nomme. LSS 41 l.113 ; VDM 05 l.488 ; ISS 09 l.47 */
  reparerUnObjet: nommerChamps(z.strictObject({ op: z.literal('reparerUnObjet'), qualite: qualityRefSchema.optional() }), { op: { label: "opération" }, qualite: { label: "qualité gagnée par un objet intact" } }),
  /** Une somme selon l'Échelon du héros (`parEchelon`, une somme par Échelon nommé), remise sur-le-champ ou, à
   *  `aLaCloture`, au début de la prochaine aventure (après Money to Burn). CRB 047 l.13, l.33 */
  argentParEchelon: nommerChamps(z.strictObject({
    op: z.literal('argentParEchelon'),
    parEchelon: z.array(nommerChamps(z.strictObject({ echelon: echelonDeStatutSchema, montant: moneyPartialSchema }), { echelon: { label: "Échelon" }, montant: { label: "somme" } })).min(1)
      .refine((xs) => new Set(xs.map((x) => x.echelon)).size === xs.length, { message: 'argentParEchelon : un Échelon nommé deux fois.' }),
    aLaCloture: z.literal(true).optional(),
  }), { op: { label: "opération" }, parEchelon: { label: "somme par Échelon" }, aLaCloture: { label: "remise au début de la prochaine aventure" } }),
  /** CRB 046 l.53, l.65 */
  coutDActivite: nommerChamps(z.strictObject({ op: z.literal('coutDActivite'), activites: refs('activity', { min: 1 }), delta: z.number().int(), groupe: z.literal(true).optional() }), { op: { label: "opération" }, activites: { label: "Activités visées", texte: { regime: "technique" } }, delta: { label: "variation du coût en Activités" }, groupe: { label: "tout le groupe" } }),
  /** `parLEntreprise` : l'offre ne se prend que par une Source de l'Entreprise du héros ; `malgreLaDette` : le
   *  développement qu'elle offre ne se refuse pas sous la dette (`refusDeDevelopperLEntreprise`). CRB 047 l.45, l.49, l.57 ;
   *  ADE3 09 l.71, l.103, l.119. `auFamilier` : l'offre va au familier que vise la composition du héros, et ses Activités
   *  se lisent à l'espèce de celui-ci (`activitesDuFamilier`). VDM 02 l.783-790. `parTalent` : l'offre ne vaut que pour l'ouvrage qu'un Talent mène sans
   *  atelier (`OuvrageEnCours.objet.concoction`). CRB 021 l.149 */
  activiteOfferte: nommerChamps(z.strictObject({ op: z.literal('activiteOfferte'), activites: refs('activity', { min: 1 }).optional(), auFamilier: z.literal(true).optional(), parLEntreprise: z.literal(true).optional(), malgreLaDette: z.literal(true).optional(), parTalent: z.literal(true).optional() })
    .refine((o) => (o.activites === undefined) === (o.auFamilier === true), { message: 'activiteOfferte : `activites` au héros, ou `auFamilier`, dont l’espèce dit les Activités.' })
    .refine((o) => !o.auFamilier || !(o.parLEntreprise || o.malgreLaDette || o.parTalent), { message: 'activiteOfferte : un familier n’a ni Entreprise ni ouvrage.' }), { op: { label: "opération" }, activites: { label: "Activités au choix", texte: { regime: "technique" } }, auFamilier: { label: "au familier visé" }, parLEntreprise: { label: "par une Source de son Entreprise" }, malgreLaDette: { label: "malgré la dette" }, parTalent: { label: "pour l’ouvrage qu’un Talent mène sans atelier" } }),
  /** Sans `activites`, toute Activité ; `pctDuTuteur` sans `competences` ni `talents`, tout tuteur ; `pctDuCout`, la
   *  dépense de la Réputation (`coutDeReputation`). CRB 046 l.13, l.29 ; LDB 22 l.16, l.99, l.111, l.135 ; DSLF 060 l.35-39 ;
   *  MyEdO/game#7489 */
  modificateurDActivite: nommerChamps(z.strictObject({
    op: z.literal('modificateurDActivite'),
    activites: refs('activity', { min: 1 }).optional(),
    mod: z.number().int().optional(),
    dr: z.number().int().optional(),
    pctDuTuteur: z.number().int().optional(),
    pctDuCout: z.number().int().optional(),
    competences: refs('skill', { min: 1 }).optional(),
    talents: refs('talent', { min: 1 }).optional(),
    classes: refs('classe', { min: 1 }).optional(),
    /** CRB 046 l.21 : l'Activité ne demande pas l'expert qu'elle exige (`ActivityDef.expert`). */
    sansExpert: z.literal(true).optional(),
    /** L'Activité se prend sans sa Classe : ni refus (`classGate`), ni Difficulté qu'elle durcit. DSLF 060 l.37 */
    sansMalusDeClasse: z.literal(true).optional(),
    /** Un maître accueille l'artisan à son atelier (`atelierAccessible`). DPG 33 l.7 */
    atelierOffert: z.literal(true).optional(),
    /** Consommé par la première Activité prise qu'il touche. DSLF 060 l.37, l.39 */
    uneFois: z.literal(true).optional(),
    groupe: z.literal(true).optional(),
  }).refine((v) => v.mod !== undefined || v.dr !== undefined || v.pctDuTuteur !== undefined || v.pctDuCout !== undefined || v.sansExpert !== undefined || v.sansMalusDeClasse !== undefined || v.atelierOffert !== undefined, { message: 'modificateurDActivite VIDE : nommer « mod » (au Test), « dr » (DR du Test), « pctDuTuteur » (prix du tuteur), « pctDuCout » (dépense de la Réputation), « sansExpert » (expert non exigé), « sansMalusDeClasse » (Classe non exigée) ou « atelierOffert » (atelier d’un maître).' }),
  { op: { label: "opération" }, activites: { label: "Activités visées", hint: "Absentes : toute Activité", texte: { regime: "technique" } }, mod: { label: "modificateur des Tests" }, dr: { label: "DR ajoutés aux Tests" }, pctDuTuteur: { label: "variation du prix du tuteur (%)" }, pctDuCout: { label: "variation de la dépense de Réputation (%)" }, sansExpert: { label: "sans l’expert exigé" }, sansMalusDeClasse: { label: "sans la Classe exigée" }, atelierOffert: { label: "à l’atelier d’un maître" }, uneFois: { label: "une seule fois" }, competences: { label: "Compétences du tuteur", texte: { regime: "technique" } }, talents: { label: "Talents du tuteur", texte: { regime: "technique" } }, classes: { label: "Classes visées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" } }),
  /** CRB 046 l.81 ; LDB 22 l.32 */
  depotsRestreints: nommerChamps(z.strictObject({ op: z.literal('depotsRestreints'), genres: z.array(enumNomme({ investir: 'investissement', planque: 'planque', mecenat: 'mécénat' })).min(1), classes: refs('classe', { min: 1 }).optional(), groupe: z.literal(true).optional() }), { op: { label: "opération" }, genres: { label: "seuls dépôts permis" }, classes: { label: "Classes visées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" } }),
  /** CRB 047 l.85 */
  activitesDuGroupe: nommerChamps(z.strictObject({ op: z.literal('activitesDuGroupe'), n: z.number().int().min(1) }), { op: { label: "opération" }, n: { label: "Activités dépensées par le groupe" } }),
  /** Le modificateur du prochain jet de Météo d'Étape du trajet terrestre (`TravelPlan.prochaineMeteo`). EDOC 08 l.230 */
  meteoDuProchainJet: nommerChamps(z.strictObject({ op: z.literal('meteoDuProchainJet'), mod: z.number().int() }), { op: { label: "opération" }, mod: { label: "modificateur du prochain jet de Météo" } }),
  /** Le nombre d'Étapes du trajet en cours des voyageurs du porteur (`EtatDEtape.etapes`) change de `n`, au minimum 1, une
   *  baisse sur les seules Étapes qui restent à ouvrir. EDOC 08 l.27 ; Lustria 83 l.17, l.122, l.127 ; LSS 34 l.9 ; LSS 37 l.22 */
  etapes: nommerChamps(z.strictObject({ op: z.literal('etapes'), n: z.number().int().refine((n) => n !== 0, 'un changement de zéro Étape ne change rien.') }), { op: { label: "opération" }, n: { label: "Étapes ajoutées (négatif : retirées)" } }),
  /** Les rations des voyageurs du porteur se perdent, hors celles que le fourrage leur donne à l'Étape en cours, et leur
   *  Faim se teste à la fin de chaque Étape du trajet (`EtatDEtape.vivresGates`). Lustria 83 l.119 */
  vivresGates: nommerChamps(z.strictObject({ op: z.literal('vivresGates') }), { op: { label: "opération" } }),
  /** Chaque héros choisit une Activité de voyage supplémentaire à l'Étape terrestre en cours (`TravelPlan.stage`). EDOC 08 l.195 */
  activiteDeVoyageSupplementaire: nommerChamps(z.strictObject({ op: z.literal('activiteDeVoyageSupplementaire') }), { op: { label: "opération" } }),
  /** Le groupe tombe dans l'embuscade de la route du trajet terrestre en cours (`MapRouteTrace.ambush`). EDOC 08 l.227 */
  embuscadeDeRoute: nommerChamps(z.strictObject({ op: z.literal('embuscadeDeRoute'), surpris: z.boolean() }), { op: { label: "opération" }, surpris: { label: "groupe surpris" } }),
  /** Le lieu fragile où se tient le héros visé est mis en jeu par `acte` (`risquerLeLieu`), son score d'abord relevé de `plus`.
   *  LSS 35 l.65 ; LSS 38 l.98-118 */
  perilDuLieu: nommerChamps(z.strictObject({ op: z.literal('perilDuLieu'), acte: acteDeRisqueSchema, plus: z.number().int().min(1).optional() }),
    { op: { label: "opération" }, acte: { label: "acte" }, plus: { label: "score ajouté" } }),
  /** Le bateau de la descente en cours subit ce péril, survenu. SYL 09 l.137-139 */
  perilDuBateau: nommerChamps(z.strictObject({ op: z.literal('perilDuBateau'), peril: ref('riverPeril') }), { op: { label: "opération" }, peril: { label: "péril", texte: { regime: "technique" } } }),
  /** Le trajet terrestre en cours prend un jour de retard : l'horloge, l'Exposition et la contagion d'un jour de route.
   *  LDB 51 l.215 */
  jourDeRetard: nommerChamps(z.strictObject({ op: z.literal('jourDeRetard') }), { op: { label: "opération" } }),
  /** Une bête en selle d'un héros vivant, tirée au dé du monde, s'enfuit (`EtatDEtape.montureEnFuite`), ou une bête au Trait
   *  `auTrait` qui suit le héros porteur du Flow, sous le temps de l'Étape. EDOC 08 l.233 ; Lustria 83 l.56 */
  montureEnFuite: nommerChamps(z.strictObject({ op: z.literal('montureEnFuite'), auTrait: ref('trait').optional() }), { op: { label: "opération" }, auTrait: { label: "une bête à ce Trait du héros qui a fait le Test" } }),
  /** La bête en fuite est retrouvée. EDOC 08 l.233 */
  montureRetrouvee: nommerChamps(z.strictObject({ op: z.literal('montureRetrouvee') }), { op: { label: "opération" } }),
  /** La bête en fuite est perdue. EDOC 08 l.233 */
  monturePerdue: nommerChamps(z.strictObject({ op: z.literal('monturePerdue') }), { op: { label: "opération" } }),
  /** Le héros visé fait un Test d'Exposition sous la Météo de l'Étape terrestre en cours. EDOC 08 l.90, l.233 ; LDB 18 l.326-334 */
  testDExposition: nommerChamps(z.strictObject({ op: z.literal('testDExposition') }), { op: { label: "opération" } }),
  /** Le héros visé suffoque sous l'eau tant que l'État `etat` l'y tient, et lutte Round après Round. LDB 18 l.344-346 ; SYL 09 l.145 */
  noyade: nommerChamps(z.strictObject({ op: z.literal('noyade'), etat: refDEtatSchema }), { op: { label: "opération" }, etat: { label: "État qui retient" } }),

  failliteBancaire: nommerChamps(z.strictObject({ op: z.literal('failliteBancaire') }), { op: { label: "opération" } }),
  /** Une Faveur de niveau `level` que sa rangée vaut au héros visé : due AU héros, ou PAR lui (`sens: 'due'`), au lieu
   *  où se tient le groupe ; `mecene` : due par lui au mécène de ce lieu, qu'elle lui donne (`EtatDeJeu.mecenes`), sans
   *  rien poser hors d'un lieu ou au lieu qui en a déjà un ; `envers` : due par lui à un membre de cette carrière. LDB 22 l.12 ;
   *  LDB 23 l.100 ; CRB 047 l.85 ; CRB 048 l.123 ; Lustria 86 l.38 ; Lustria 87 l.31 */
  faveurAcquise: nommerChamps(z.strictObject({ op: z.literal('faveurAcquise'), level: favorLevelSchema, sens: z.literal('due').optional(), mecene: z.literal(true).optional(), envers: ref('career').optional() })
    .refine((o) => !o.mecene || o.sens === 'due', { message: 'faveurAcquise : la Faveur du mécène est due par le héros (`sens: due`).' })
    .refine((o) => !o.envers || (o.sens === 'due' && !o.mecene), { message: 'faveurAcquise : la Faveur envers une carrière est due par le héros (`sens: due`), jamais au mécène.' }),
  { op: { label: "opération" }, level: { label: "niveau de la Faveur" }, sens: { label: "due par le héros" }, mecene: { label: "au mécène du lieu" }, envers: { label: "à un membre de la carrière" } }),
  /** La Faveur due par le héros visé que son créancier rappelle, acquittée (`acquitterLaFaveur`) : la plus haute des
   *  `niveaux`, ex aequo la plus ancienne, sous `continent` contractée sur le continent du lieu (`faveursDe`) ; sans
   *  telle Faveur, rien. Lustria 87 l.83 */
  faveurAcquittee: nommerChamps(z.strictObject({ op: z.literal('faveurAcquittee'), niveaux: z.array(favorLevelSchema).min(1), continent: z.literal(true).optional() }), { op: { label: "opération" }, niveaux: { label: "niveaux" }, continent: { label: "sur le continent du lieu" } }),
  /** Le héros visé peut, une fois par interlude pour tout le groupe, inverser dizaines et unités de son jet d'intermède sur
   *  la table `table` (`inversionOfferte`). Lustria 86 l.100 */
  inversionDuJet: nommerChamps(z.strictObject({ op: z.literal('inversionDuJet'), table: ref('table', undefined, 'tiree') }), { op: { label: "opération" }, table: { label: "table", texte: { regime: "technique" } } }),
  /** Le héros visé ne subit pas les devoirs du rang cet interlude : ni la rétrogradation (LDB 23 l.33), ni le Test de
   *  gain (CRB 048 l.19) (`devisDeCloture`). Lustria 86 l.100 */
  devoirsDuPouvoirLeves: nommerChamps(z.strictObject({ op: z.literal('devoirsDuPouvoirLeves') }), { op: { label: "opération" } }),
  /** Le héros visé finance une expédition de `mise` couronnes d'or, en attente (`EtatDeJeu.pendingOrders`) jusqu'à
   *  l'ouverture de l'interlude suivant, où 1d100 + la mise se tire sur la table `table` ; `bornes` : celles de la mise que
   *  choisit la composition de l'Activité, qui la pose (`flowDeLActivite`). Lustria 88 l.76-78 */
  financerUneExpedition: nommerChamps(z.strictObject({
    op: z.literal('financerUneExpedition'),
    table: ref('table', undefined, 'tiree'),
    mise: z.number().int().min(1).optional(),
    bornes: nommerChamps(z.strictObject({ min: z.number().int().min(1), max: z.number().int().min(1) }), { min: { label: "mise minimale (CO)" }, max: { label: "mise maximale (CO)" } }).optional(),
  }).refine((o) => (o.mise === undefined) !== (o.bornes === undefined), { message: 'financerUneExpedition : exactement l’une de `mise` (posée par la composition) ou `bornes` (en donnée).' }),
  { op: { label: "opération" }, table: { label: "table", texte: { regime: "technique" } }, mise: { label: "mise (CO)" }, bornes: { label: "bornes de la mise" } }),
  /** L'objet en jeu (`PorteurDuFlow.objet`) est repris au héros visé et attend (`EtatDeJeu.pendingOrders`) `pct` pour cent
   *  du temps de création de son genre (`artefacts.json`, `semaines`), en semaines entières. ADE II 04 l.111 */
  retarderLOuvrage: nommerChamps(z.strictObject({ op: z.literal('retarderLOuvrage'), pct: z.number().int().min(1) }), { op: { label: "opération" }, pct: { label: "retard (%)" } }),
  /** L'objet en jeu (`PorteurDuFlow.objet`) est perdu pour le héros visé ; sous `auxFraisDeLArtisan`, l'ouvrage qu'il a
   *  commandé (`commanderUnOuvrage`) se remet au travail : même délai, mêmes artisans. ADE II 04 l.114-115 */
  recommencerLOuvrage: nommerChamps(z.strictObject({ op: z.literal('recommencerLOuvrage'), auxFraisDeLArtisan: z.literal(true).optional() }), { op: { label: "opération" }, auxFraisDeLArtisan: { label: "l’artisan recommence une commande à ses frais" } }),
  /** L'ouvrage qui porte le Flow (`PorteurDuFlow.ouvrage`) avance de `dr` DR et naît à sa cible ; sous `defaut`, il prend un
   *  défaut, une seule fois. DPG 33 l.49 */
  avancerLOuvrage: nommerChamps(z.strictObject({ op: z.literal('avancerLOuvrage'), dr: z.number().int().min(1), defaut: z.literal(true).optional() }), { op: { label: "opération" }, dr: { label: "DR gagnés" }, defaut: { label: "contre un défaut, une seule fois par ouvrage" } }),
  /** Le héros visé commande un artefact, en attente (`EtatDeJeu.pendingOrders`) `facteurDeDelai` fois le temps de création
   *  de son genre (`artefacts.json`, `semaines`) : les `artisans` y tiennent les Tests du produit fini, chacun le `profil`
   *  du Bestiaire porté au `niveau` de sa `carriere` (`porterAuParcours`). `qualites` : celles que la commande ajoute aux
   *  capacités choisies ; `ouvrage` : la Possession, le Sort ou le Groupe choisi et toutes ses Qualités, que pose la composition de l'Activité
   *  (`flowDeLActivite`). ADE II 04 l.58, l.79, l.83 */
  commanderUnOuvrage: nommerChamps(z.strictObject({
    op: z.literal('commanderUnOuvrage'),
    facteurDeDelai: z.number().int().min(1),
    artisans: nommerChamps(z.strictObject({ savant: executantSchema, artisan: executantSchema }), { savant: { label: "qui tient le Savoir (Magie)" }, artisan: { label: "qui tient le Métier" } }),
    qualites: listeSansCle(z.array(qualityRefSchema).min(1)).optional(),
    ouvrage: refOuSpec('trapping', { qualites: nommerNoeud(listeSansCle(z.array(qualityRefSchema).min(1)), { nom: 'Qualités' }) }).optional(),
  }).refine((o) => (o.qualites === undefined) !== (o.ouvrage === undefined), { message: 'commanderUnOuvrage : exactement l’une de `qualites` (en donnée) ou `ouvrage` (posé par la composition).' }),
  { op: { label: "opération" }, facteurDeDelai: { label: "multiple du temps de création" }, artisans: { label: "artisans" }, qualites: { label: "Qualités ajoutées aux capacités" }, ouvrage: { label: "ouvrage commandé" } }),
  /** Le héros visé rembourse `montant` sous de cuivre de la dette de son Entreprise, que la composition de l'Activité pose
   *  (`flowDeLActivite`) et que sa prise a payé : la dette diminuée, effacée soldée, le remboursement investi
   *  (`entrepriseRemboursee`). ADE3 07 l.15 ; ADE3 12 l.19 */
  rembourser: nommerChamps(z.strictObject({ op: z.literal('rembourser'), montant: z.number().int().min(1).optional() }), { op: { label: "opération" }, montant: { label: "montant (sous de cuivre)" } }),
  /** Ops de l'ENTREPRISE (`OPS_DE_L_ENTREPRISE`, `engine/faitsDOp.ts`) : jouées sur l'Entreprise de chaque héros visé
   *  (`entrepriseDuHeros`). L'intérêt suivant de sa dette multiplié par `facteur` jusqu'au premier payé. ADE3 07 l.27 */
  interetMajore: nommerChamps(z.strictObject({ op: z.literal('interetMajore'), facteur: z.number().int().min(2) }), { op: { label: "opération" }, facteur: { label: "facteur" } }),
  /** L'Entreprise saisie par son créancier : son établissement retiré, sa dette éteinte avec elle. ADE3 07 l.29 */
  entrepriseSaisie: nommerChamps(z.strictObject({ op: z.literal('entrepriseSaisie') }), { op: { label: "opération" } }),
  /** Une Faveur de niveau `level` due au créancier de la dette de l'Entreprise (`accorderLaFaveur`). ADE3 07 l.27-29 */
  faveurAuCreancier: nommerChamps(z.strictObject({ op: z.literal('faveurAuCreancier'), level: favorLevelSchema }), { op: { label: "opération" }, level: { label: "niveau" } }),
  /** L'intérêt de sa dette multiplié par `facteur` tant qu'elle court (`DetteDEntreprise.facteur`). ADE3 09 l.23 */
  interetMultiplie: nommerChamps(z.strictObject({ op: z.literal('interetMultiplie'), facteur: z.number().int().min(2) }), { op: { label: "opération" }, facteur: { label: "facteur" } }),
  /** Le dernier niveau atteint perdu, par l'Entreprise du héros, ou par l'établissement de la sorte `sorte` qu'il tient dans la
   *  ville du groupe (`etablissementDuHeros`) ; `suspenduSousDette` : une dette courant, ses avantages seuls perdus jusqu'à ce
   *  qu'elle soit soldée (`DetteDEntreprise.niveauSuspendu`) ; `tous` : l'établissement de `sorte` perd tous ses niveaux.
   *  ADE3 09 l.11, l.79 ; DSLF 059 l.25 ; DSLF 060 l.51 */
  niveauPerdu: nommerChamps(z.strictObject({ op: z.literal('niveauPerdu'), suspenduSousDette: z.literal(true).optional(), sorte: ref('serviceDeLieu').optional(), tous: z.literal(true).optional() }).refine((o) => !o.sorte || !o.suspenduSousDette, { path: ['suspenduSousDette'], message: 'niveauPerdu : seule une Entreprise a une dette, `sorte` désigne un autre établissement.' }).refine((o) => !o.tous || o.sorte, { path: ['tous'], message: 'niveauPerdu : `tous` vise un établissement de `sorte`.' }), { op: { label: "opération" }, suspenduSousDette: { label: "suspendu tant que la dette court" }, sorte: { label: "sorte de l’établissement du héros" }, tous: { label: "tous ses niveaux" } }),
  /** Pose sur l'établissement de la sorte `sorte` que tient le héros visé (`bienDuHeros`) sa marque `marque`, sinon sur son
   *  Entreprise une recrue de son premier poste, pour la durée que
   *  la sorte lui donne ou `reste` unités de sa borne, sans abréger ce qui en reste, ou accroît son compte de `compte` (`dr` :
   *  du DR du Test dont l'op est la branche), dans la limite des places de l'établissement ; sans un tel établissement, rien.
   *  Chaque engagé d'un poste tire sa Conscience professionnelle (`tirerLesConsciences`, `noyau/personnel.ts`).
   *  DSLF 060 ; Salzenmund 65 l.72 ; ADE3 09 l.75 ; AA 09 l.450-471 */
  marquer: nommerChamps(affinerAvecCatalogues(z.strictObject({
    op: z.literal('marquer'), sorte: ref('serviceDeLieu').optional(), marque: z.string().min(1).optional(),
    compte: z.union([variante('DR du Test', enumNomme({ dr: 'le DR du Test' })), nommerNoeud(formuleLieeSchema, { label: 'Quantité' })]).optional(),
    reste: formuleLieeSchema.optional(),
  }), (lire) => {
    const cat = lire.catalogueLu('serviceDeLieu');
    return (o, ctx) => {
      refuserSansSaSorte(o.sorte, o.marque, ctx, 'marque');
      if (!o.sorte || o.marque === undefined) return;
      refuserLaMarqueInconnue([o.sorte.id], o.marque, cat(), ctx, ['marque']);
      if (o.reste !== undefined && !entreeDe('lieuxServices', o.sorte.id, cat())?.marques?.find((m) => m.id === o.marque)?.duree) ctx.addIssue({ code: 'custom', path: ['reste'], message: `« ${o.marque} » n’a pas de durée à fixer.` });
    };
  }), { op: { label: "opération" }, sorte: { label: "sorte de l’établissement du héros" }, marque: { label: "marque", texte: { regime: "technique" } }, compte: { label: "ajouté à son compte" }, reste: { label: "durée posée" } }),
  /** Lève les marques `marques` du même établissement, sinon les gens de tous les postes de son Entreprise, ou `n` unités de
   *  leur compte, prises marque après marque ; `chance` : chaque unité s'en sauve à son d100 (`demarquer`,
   *  `noyau/marques.ts`) ; `auHasard` : une seule de celles qu'il porte, tirée au dé du monde ; `oisifs` : les seuls gens qui
   *  ne sont pas à l'œuvre ; `renvoi` : leur employeur les congédie (`conge`). DSLF 060 ; Salzenmund 65 l.101, l.105, l.113,
   *  l.119-123 ; ADE3 09 l.59 ; AA 09 l.462 */
  demarquer: nommerChamps(affinerAvecCatalogues(z.strictObject({
    op: z.literal('demarquer'), sorte: ref('serviceDeLieu').optional(), marques: z.array(z.string().min(1)).min(1).optional(),
    n: formuleLieeOuRelueSchema.optional(), chance: z.number().int().min(1).max(99).optional(), auHasard: z.literal(true).optional(),
    oisifs: z.literal(true).optional(), renvoi: z.literal(true).optional(),
  }), (lire) => {
    const cat = lire.catalogueLu('serviceDeLieu');
    return (o, ctx) => {
      refuserSansSaSorte(o.sorte, o.marques, ctx, 'marques');
      if (o.sorte) o.marques?.forEach((marque, i) => refuserLaMarqueInconnue([o.sorte!.id], marque, cat(), ctx, ['marques', i]));
    };
  }), { op: { label: "opération" }, sorte: { label: "sorte de l’établissement du héros" }, marques: { label: "marques", texte: { regime: "technique" } }, n: { label: "unités levées" }, chance: { label: "chance de chaque unité (%)" }, auHasard: { label: "une seule, au hasard" }, oisifs: { label: "les seuls oisifs" }, renvoi: { label: "congédiés" } }),
  /** Les gens de l'établissement `etablissement` que leur Conscience professionnelle rend oisifs faute d'un ordre travaillent
   *  jusqu'à la clôture de l'interlude (`EtatDeLEtablissement.ordre`). AA 09 l.467 */
  mettreAuTravail: nommerChamps(z.strictObject({ op: z.literal('mettreAuTravail'), etablissement: refDeLieuSchema }), { op: { label: "opération" }, etablissement: { label: "établissement" } }),
  /** Un geste entre l'Entreprise du héros visé et son concurrent en ville (`rivalDe`) : il s'y installe, ou y gagne un niveau
   *  (`ouvrir`) ; un de ses gens par DR du Test passe à l'Entreprise (`debaucher`) ; chaque DR en fait fuir un dixième (`menacer`), ou
   *  un cinquième (`frapper`), et lui coûte un niveau quand il n'a personne ; un employé de l'Entreprise, tiré au dé, s'en va, chez
   *  lui s'il lui manque (`subir`).
   *  `noyau/rivaux.ts`. ADE3 09 l.31 (maison) */
  rivalite: nommerChamps(z.strictObject({ op: z.literal('rivalite'), geste: gesteDeRivaliteSchema }), { op: { label: "opération" }, geste: { label: "geste" } }),
  /** Le héros visé devient membre de l'établissement `etablissement` de la sorte `sorte`, que la composition de l'Activité
   *  pose (`flowDeLActivite`), et quitte celui dont il l'était. DSLF 061 l.11 */
  adherer: nommerChamps(affinerAvecCatalogues(z.strictObject({ op: z.literal('adherer'), sorte: ref('serviceDeLieu'), etablissement: refDeLieuSchema.optional() }), (lire) => {
    const cat = lire.catalogueLu('serviceDeLieu');
    return (o, ctx) => refuserSansQuota(o.sorte.id, cat(), ctx);
  }), { op: { label: "opération" }, sorte: { label: "sorte de l’établissement rejoint" }, etablissement: { label: "établissement" } }),
  /** Le quota que doit le héros visé à l'établissement de la sorte `sorte` dont il est membre dans la ville du groupe, tenu
   *  pour payé. MCLB 06 l.88 */
  quotaAcquitte: nommerChamps(affinerAvecCatalogues(z.strictObject({ op: z.literal('quotaAcquitte'), sorte: ref('serviceDeLieu') }), (lire) => {
    const cat = lire.catalogueLu('serviceDeLieu');
    return (o, ctx) => refuserSansQuota(o.sorte.id, cat(), ctx);
  }), { op: { label: "opération" }, sorte: { label: "sorte de l’établissement" } }),
  /** Les Ambitions en cours de la sorte `sorte` que porte le héros visé, perdues (Effet `ambitionLost`). HEPG 17 l.46 */
  abandonnerLAmbition: nommerChamps(z.strictObject({ op: z.literal('abandonnerLAmbition'), sorte: ref('sorteDAmbition') }), { op: { label: "opération" }, sorte: { label: "sorte d’Ambition" } }),
  /** La dette réduite de `pct` pour cent, soldée à zéro (`entrepriseDesendettee`). ADE3 09 l.79, l.95 */
  detteReduite: nommerChamps(z.strictObject({ op: z.literal('detteReduite'), pct: z.number().int().min(1).max(100) }), { op: { label: "opération" }, pct: { label: "part de la dette (%)" } }),
  /** L'Entreprise rachetée : retirée avec sa dette, le double de son coût de référence (`coutDeReference`) partagé
   *  entre ses investisseurs ; ou l'établissement de la sorte `sorte` que tient le héros visé (`bienDuHeros`), détruit contre
   *  le double du dernier coût payé pour lui. ADE3 09 l.139 ; DSLF 060 l.53 */
  entrepriseRachetee: nommerChamps(z.strictObject({ op: z.literal('entrepriseRachetee'), sorte: ref('serviceDeLieu').optional() }), { op: { label: "opération" }, sorte: { label: "sorte de l’établissement du héros" } }),
  /** Un bien de l'Entreprise du héros visé (`noyau/biensDEntreprise.ts`) : le plus cher, volé ; un tiré au dé parmi ses
   *  pièces et ses gens, abîmé de la première des `qualites`, ou amélioré de la première qu'il n'a pas ; ou un acquis au choix
   *  du héros. ADE3 09 l.19, l.27, l.91, l.131 */
  bienDeLEntreprise: nommerChamps(z.strictObject({
    op: z.literal('bienDeLEntreprise'),
    geste: enumNomme({ voler: 'le plus cher volé', degrader: 'un bien ou un des gens abîmé', ameliorer: 'un bien ou un des gens amélioré', acquerir: 'un bien acquis' }),
    qualites: refs('quality', { min: 1 }).optional(),
  }).refine((o) => (o.qualites !== undefined) === (o.geste === 'degrader' || o.geste === 'ameliorer'), { path: ['qualites'], message: 'bienDeLEntreprise : `qualites` se nomme pour abîmer ou améliorer, et là seulement.' }),
  { op: { label: "opération" }, geste: { label: "geste" }, qualites: { label: "Qualités", texte: { regime: "technique" } } }),
  /** La faveur du dieu du temple de l'Entreprise au héros visé, pour la prochaine aventure : la Compétence `skill` de Base et le
   *  Talent `talent` de ce dieu à qui ne l'a d'aucun ; un Miracle du dieu, au choix, à qui l'a de lui ; rien à qui l'a d'un
   *  autre. ADE3 13 l.31 */
  graceDuCulte: nommerChamps(z.strictObject({ op: z.literal('graceDuCulte'), skill: ref('skill'), talent: ref('talent') }), { op: { label: "opération" }, skill: { label: "Compétence" }, talent: { label: "Talent" } }),
  /** Une Spécialisation, au choix du héros visé, de l'une des Compétences `skills`, ajoutée à celles de sa Carrière par l'effet
   *  durable `effet`. ADE3 18 l.19 */
  competenceAuChoix: nommerChamps(z.strictObject({ op: z.literal('competenceAuChoix'), skills: refs('skill', { min: 1 }), effet: effetDurableSchema }), { op: { label: "opération" }, skills: { label: "Compétences", texte: { regime: "technique" } }, effet: { label: "effet durable" } }),
  /** La dette vendue à un autre créancier de la sorte, tiré au dé du monde. ADE3 09 l.63 */
  creancierChange: nommerChamps(z.strictObject({ op: z.literal('creancierChange') }), { op: { label: "opération" } }),
  /** L'Événement `rang` de la sorte de l'Entreprise (`evenements`), joué comme une rangée de table. ADE3 06 l.48 ;
   *  ADE3 09 l.83, l.87 */
  evenementDeLaSorte: nommerChamps(z.strictObject({ op: z.literal('evenementDeLaSorte'), rang: z.union([z.literal(1), z.literal(2)]) }), { op: { label: "opération" }, rang: { label: "rang" } }),
  /** Le Statut des Sources de l'Entreprise, ou de celle au choix du héros visé (`sourceVisee`), changé de `standing`
   *  jusqu'à `jusqua` (`Entreprise.relevesDeStatut`). ADE3 09 l.43, l.107, l.127 */
  statutDeSource: nommerChamps(z.strictObject({
    op: z.literal('statutDeSource'), standing: z.number().int().refine((n) => n !== 0, { message: 'statutDeSource : un `standing` nul ne change rien.' }),
    sourceVisee: z.union([variante('Source au choix', enumNomme({ auChoix: 'la Source au choix du héros' })), sourceNommeeSchema]).optional(),
    jusqua: enumNomme({ cloture: 'jusqu’à la clôture de l’interlude', aventure: 'jusqu’à la fin de la prochaine aventure', durable: 'durablement' }),
  }), { op: { label: "opération" }, standing: { label: "Standing" }, sourceVisee: { label: "Source visée" }, jusqua: { label: "jusqu’à" } }),
  /** Une Source neuve (`Entreprise.sourcesInventees`) : sur une Compétence de gain au choix du héros visé qu'aucune Source
   *  n'emploie, durable ; la Source `source`, pour tous les investisseurs ; ou, à `deNiveauSuivant`, une Source au choix
   *  du héros visé parmi celles du niveau suivant qui diffèrent des siennes, pour lui seul. Les deux dernières meurent à
   *  `jusqua`. ADE3 09 l.123 ; ADE3 14 l.37 ; ADE3 17 l.37 */
  sourceInventee: nommerChamps(z.strictObject({
    op: z.literal('sourceInventee'),
    source: sourceNeuveSchema.optional(),
    deNiveauSuivant: z.literal(true).optional(),
    jusqua: enumNomme({ cloture: 'jusqu’à la clôture de l’interlude', aventure: 'jusqu’à la fin de la prochaine aventure' }).optional(),
  }).refine((o) => !(o.source && o.deNiveauSuivant), { message: 'sourceInventee : `source` ou `deNiveauSuivant`, pas les deux.' })
    .refine((o) => (o.jusqua !== undefined) === (o.source !== undefined || o.deNiveauSuivant !== undefined), { path: ['jusqua'], message: 'sourceInventee : une Source fixe ou du niveau suivant porte sa borne `jusqua` ; l’Innovation est durable.' }),
  { op: { label: "opération" }, source: { label: "Source" }, deNiveauSuivant: { label: "du niveau suivant, pour le héros visé" }, jusqua: { label: "jusqu’à" } }),
  /** Une suite de l'Événement sur l'Entreprise du héros visé (`Entreprise.suites`) : la rangée `rangee` jouée à
   *  l'ouverture de l'interlude suivant ou de chacun jusqu'à sa levée (`quand`), pour lui ou, sauf `duTireur`, pour un autre
   *  investisseur qui y prend part ; ou après chaque tirage futur de la table `apres` par un de ses investisseurs. ADE3 11 l.27 ; ADE3 12 l.39 ;
   *  ADE3 15 l.27 ; ADE3 16 l.29 ; ADE3 18 l.31 ; ADE3 19 l.33 */
  suiteDEvenement: nommerChamps(affinerAvecCatalogues(z.strictObject({
    op: z.literal('suiteDEvenement'),
    rangee: z.string().min(1),
    quand: enumNomme({ interludeSuivant: 'à l’ouverture de l’interlude suivant', chaqueInterlude: 'à l’ouverture de chaque interlude' }).optional(),
    apres: ref('table', undefined, 'tiree').optional(),
    duTireur: z.literal(true).optional(),
  }).refine((o) => (o.quand === undefined) !== (o.apres === undefined), { message: 'suiteDEvenement : exactement l’un de `quand` et `apres`.' })
    .refine((o) => !o.duTireur || o.quand === 'interludeSuivant', { path: ['duTireur'], message: 'suiteDEvenement : `duTireur` vaut pour une suite de l’interlude suivant.' }), (lire) => {
    const catalogue = lire.catalogueLu('table');
    return (o, ctx) => refuserLaRangeeInconnue(o.rangee, catalogue(), ctx);
  }), { op: { label: "opération" }, rangee: { label: "rangée", texte: { regime: "technique" } }, quand: { label: "quand" }, apres: { label: "après chaque tirage de la table", texte: { regime: "technique" } }, duTireur: { label: "pour le seul tireur" } }),
  /** Lève la suite de l'Entreprise du héros visé dont la rangée est `rangee` (`suiteDEvenement`). ADE3 09 l.31 ; ADE3 18 l.31 */
  suiteLevee: nommerChamps(affinerAvecCatalogues(z.strictObject({ op: z.literal('suiteLevee'), rangee: z.string().min(1) }), (lire) => {
    const catalogue = lire.catalogueLu('table');
    return (o, ctx) => refuserLaRangeeInconnue(o.rangee, catalogue(), ctx);
  }), { op: { label: "opération" }, rangee: { label: "rangée", texte: { regime: "technique" } } }),
  /** Une Faveur due par le héros visé, ou au créancier de la dette de son Entreprise par l'un de ses investisseurs, au
   *  choix du héros, descend d'un niveau ; une Faveur Mineure est acquittée (`rabaisserLaFaveur`). ADE3 16 l.31 */
  faveurRabaissee: nommerChamps(z.strictObject({ op: z.literal('faveurRabaissee') }), { op: { label: "opération" } }),
  /** Le modificateur `mod` posé aux Tests de gain par les Sources de l'Entreprise (`Entreprise.modDeGain`). ADE3 09 l.67 */
  modDeGain: nommerChamps(z.strictObject({ op: z.literal('modDeGain'), mod: z.number().int() }), { op: { label: "opération" }, mod: { label: "modificateur" } }),
  /** `jauge` : celle d'un personnage ; une famille au régime `opsDuNavire` admet aussi celle d'un navire (`OPS_AU_REGIME_DU_NAVIRE`), une au régime `quantites` celle d'un véhicule (`JAUGE_DE_L_EFFET`). */
  jauge: opJaugeDe('personnage'),
  // Ops de NAVIRE (`OPS_DU_NAVIRE`, `engine/faitsDOp.ts`) : résolues sur la cible `navire` d'un EffectOp.
  /** `shipCritical` — MDG 15 l.143 ; `equipageEpargne` : MDG 15 l.49-51 */
  shipCritical: nommerChamps(z.strictObject({ op: z.literal('shipCritical'), location: z.union([variante('Localisation nommée', ref('localisationDeCoque')), variante('Tirée au hasard', z.literal('aleatoire'))]), rangee: nommerChamps(z.strictObject({ par: z.string(), remplace: z.string().optional() }), { par: { label: 'rangée qui joue', texte: { regime: 'technique' } }, remplace: { label: 'rangée qu’elle remplace', texte: { regime: 'technique' } } }).optional(), count: formulaSchema, equipageEpargne: z.literal(true).optional() }).refine((v) => !v.rangee || v.location !== 'aleatoire', { message: 'une rangée désignée se lit à une localisation nommée.' }), { op: { label: "opération"  }, location: { label: "localisation" }, rangee: { label: 'rangée' }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, equipageEpargne: { label: "équipage épargné" } }),
  /** `navireMod` — MDG 15 l.152, l.154, l.171, l.172 */
  navireMod: nommerChamps(z.strictObject({
    op: z.literal('navireMod'),
    m: z.number().int().optional(),
    manDR: z.number().int().optional(),
    evite: refs('seaHazard', { min: 1 }).optional(),
    jusqua: z.union([variante('Échéance de bord', enumNomme({ carenage: 'jusqu’au carénage', evenementDeBord: 'jusqu’au prochain événement de bord' })), nommerChamps(z.strictObject({ jours: formulaSchema }), { jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } })]),
  }).refine((v) => v.m !== undefined || v.manDR !== undefined || v.evite !== undefined, { message: 'navireMod VIDE : nommer « m » (Mouvement), « manDR » (DR de Manœuvre) ou « evite » (périls évités).' }).refine((v) => !(v.evite && v.jusqua === 'evenementDeBord'), { message: 'navireMod : « evite » jusqu’au prochain événement de bord ne voit aucun péril, levé avant la conséquence qui le heurte ; borner en « jours » ou au « carenage ».' }), { op: { label: "opération"  }, m: { label: "Mouvement" }, manDR: { label: "DR de Manœuvre" }, evite: { label: "périls évités" , texte: { regime: "technique"} }, jusqua: { label: "jusqu’à" } }),
  /** `meteoImposee` — au navire (`on: 'navire'`), ou au ciel du lieu, dont `temps` est le temps à terre ; `auChoix` : les axes que
   *  compose l'auteur, l'un après l'autre. MDG 15 l.153, l.156, l.158, l.166, l.170, l.248, l.256 ; TOS 28 l.164 */
  meteoImposee: nommerChamps(z.strictObject({
    op: z.literal('meteoImposee'),
    jours: formulaSchema.optional(),
    heures: formulaSchema.optional(),
    temps: ref('weatherCondition').optional(),
    meteo: meteoImposeeSchema.optional(),
    auChoix: listeSansCle(z.array(axeDuCielSchema).min(1)).optional(),
    ventInverse: z.literal(true).optional(),
    aggravation: nommerChamps(z.strictObject({ de: tirageSchema, seuil: z.number().int(), meteo: meteoImposeeSchema }), { de: { label: "dé de chaque matin" }, seuil: { label: "seuil" }, meteo: { label: "météo aggravée" } }).optional(),
  }).refine((v) => v.meteo !== undefined || v.ventInverse !== undefined || v.temps !== undefined || v.auChoix !== undefined, { message: 'meteoImposee VIDE : nommer « temps », « meteo » (axes imposés), « auChoix » ou « ventInverse ».' }).refine((v) => (v.jours === undefined) !== (v.heures === undefined), { path: ['heures'], message: 'meteoImposee : exactement l’une de « jours » ou « heures ».' }), { op: { label: "opération"  }, heures: { label: "heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, temps: { label: "temps à terre" }, auChoix: { label: "au choix de l’auteur" }, jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, meteo: { label: "météo imposée" }, ventInverse: { label: "vent inversé" }, aggravation: { label: "aggravation" } }),
  /** `cargaison` — MDG 13 l.592 ; MDG 15 l.163, l.169, l.250, l.33-36, l.145, l.149 */
  cargaison: z.union([
    nommerChamps(z.strictObject({ ...nomDOpCargaison, enc: formulaSchema }), { op: { label: "opération"  }, enc: { label: "Encombrement" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
    nommerChamps(z.strictObject({ ...nomDOpCargaison, perteAuDechargement: formulaSchema }), { op: { label: "opération"  }, perteAuDechargement: { label: "perte au déchargement" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
    nommerChamps(z.strictObject({ ...nomDOpCargaison, perduePct: z.number().int().min(1).max(100) }), { op: { label: "opération"  }, perduePct: { label: "part perdue (%)" } }),
    nommerChamps(z.strictObject({ ...nomDOpCargaison, perdueEnc: formulaSchema, auFeu: z.literal(true).optional() }), { auFeu: { label: "par le feu", hint: "Épargne les marchandises qui résistent au feu" }, op: { label: "opération"  }, perdueEnc: { label: "Encombrement perdu" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { enc?: unknown; perteAuDechargement?: unknown; perduePct?: unknown; perdueEnc?: unknown };
      return [v.enc, v.perteAuDechargement, v.perduePct, v.perdueEnc].filter((x) => x !== undefined).length !== 1
        ? 'Cargaison EXCLUSIVE : « enc » (cargaison trouvée), « perteAuDechargement » (Enc perdus au prochain déchargement), « perduePct » (part de la cale perdue) OU « perdueEnc » (Enc de la cale perdus) — exactement un des quatre.'
        : undefined;
    },
  }),
  /** `equipage` : variation de l'effectif (`delta`) OU part des PNJ perdus (`perdusPct`), exclusifs.
   *  MDG 15 l.161, l.165, l.257, l.33-35 */
  equipage: z.union([
    nommerChamps(z.strictObject({
      ...nomDOpEquipage,
      delta: formulaSchema,
      role: ref('crewRole').optional(),
      sansSolde: z.union([variante('Jusqu’au prochain port', z.literal('jusquAuPort')), ...dureeEnJoursSchema.options]).optional(),
    }), { op: { label: "opération"  }, delta: { label: "variation" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, role: { label: "rôle" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} }, sansSolde: { label: "sans solde" } }),
    nommerChamps(z.strictObject({ ...nomDOpEquipage, perdusPct: z.number().int().min(1).max(100) }), { op: { label: "opération"  }, perdusPct: { label: "part perdue (%)" } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { delta?: unknown; perdusPct?: unknown };
      return (v.delta === undefined) === (v.perdusPct === undefined)
        ? 'Équipage EXCLUSIF : « delta » (variation de l’effectif) OU « perdusPct » (part des PNJ perdus) — exactement un des deux.'
        : undefined;
    },
  }),
  /** `perilDeMer` : le navire heurte un péril (`collision`), entre dans un tourbillon (`tourbillon`), ou le M du Détroit ou du
   *  Tourbillon à portée tombe à 0 (`apaise`), exclusifs. MDG 15 l.137, l.140, l.151 ; MDG 10 l.238-242 */
  perilDeMer: z.union([
    nommerChamps(z.strictObject({ ...nomDOpPerilDeMer, collision: ref('seaHazard') }), { op: { label: "opération"  }, collision: { label: "péril heurté" , texte: { regime: "technique"} } }),
    nommerChamps(z.strictObject({ ...nomDOpPerilDeMer, tourbillon: ref('tourbillon') }), { op: { label: "opération"  }, tourbillon: { label: "tourbillon" , texte: { regime: "technique"} } }),
    nommerChamps(z.strictObject({ ...nomDOpPerilDeMer, apaise: z.literal(true) }), { op: { label: "opération"  }, apaise: { label: "apaise le courant" } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { collision?: unknown; tourbillon?: unknown; apaise?: unknown };
      return [v.collision, v.tourbillon, v.apaise].filter((x) => x !== undefined).length !== 1
        ? 'Péril EXCLUSIF : « collision » (péril heurté), « tourbillon » OU « apaise » — exactement un des trois.'
        : undefined;
    },
  }),
  /** `attaquesSubies` — MDG 15 l.145, l.149 */
  attaquesSubies: nommerChamps(z.strictObject({
    op: z.literal('attaquesSubies'),
    assaillant: nommerChamps(z.strictObject({ statblock: customStatblockSchema }), { statblock: { label: "profil personnalisé" } }),
    nombre: tirageSchema,
  }), { op: { label: "opération"  }, assaillant: { label: "assaillant" }, nombre: { label: "nombre d’attaques" , texte: { regime: "technique"} } }),
  /** `commission` — MDG 15 l.260 */
  commission: nommerChamps(z.strictObject({
    op: z.literal('commission'),
    montant: montantSchema,
  }), { op: { label: "opération"  }, montant: { label: "montant à la livraison" } }),
  /** `constructeurDEscale` — MDG 15 l.254 */
  constructeurDEscale: nommerChamps(z.strictObject({
    op: z.literal('constructeurDEscale'),
    competence: z.number().int().min(1),
    duree: formulaSchema,
  }), { op: { label: "opération"  }, competence: { label: "Métier (Constructeur de navires)" }, duree: { label: "durée de chaque réparation ou Amélioration (jours)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  /** `rationsDEscale` — MDG 15 l.261 */
  rationsDEscale: nommerChamps(z.strictObject({
    op: z.literal('rationsDEscale'),
    montant: montantSchema,
  }), { op: { label: "opération"  }, montant: { label: "prix d’une ration-jour de vivres frais" } }),
  /** `marcheDuPort` : bascule des colonnes (`colonnes`), lot offert (`offre`) OU Demande accrue ailleurs (`demande`,
   *  `jours`), exclusifs. MDG 15 l.252, l.255, l.258, l.262 */
  marcheDuPort: z.union([
    nommerChamps(z.strictObject({ ...nomDOpMarcheDuPort, colonnes: enumNomme({ penurie: 'Pénurie', saturation: 'Saturation de produits' }) }), { op: { label: "opération"  }, colonnes: { label: "colonnes de l’Index" } }),
    nommerChamps(z.strictObject({
      ...nomDOpMarcheDuPort,
      offre: nommerChamps(z.strictObject({ enc: formulaSchema, remisePct: z.number().int().min(1).max(99) }), { enc: { label: "Encombrement offert" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, remisePct: { label: "remise (%)" } }),
    }), { op: { label: "opération"  }, offre: { label: "offre" } }),
    nommerChamps(z.strictObject({ ...nomDOpMarcheDuPort, demande: z.number().int(), jours: formulaSchema }), { op: { label: "opération"  }, demande: { label: "Demande" }, jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { colonnes?: unknown; offre?: unknown; demande?: unknown };
      return [v.colonnes, v.offre, v.demande].filter((x) => x !== undefined).length !== 1
        ? 'Marché EXCLUSIF : « colonnes » (bascule de l’Index), « offre » (lot offert à l’achat) OU « demande » (Demande accrue dans un autre port, avec « jours ») — exactement un des trois.'
        : undefined;
    },
  }),
  /** MDG 14 l.242/245-252 ; MDG 15 l.147/155/175 */
  provisions: z.union([
    nommerChamps(z.strictObject({ ...nomDOpProvisions, jours: formulaSchema, vivre: ref('trapping') }).check(controleDuVivreDeCale), { op: { label: "opération"  }, jours: { label: "jours de vivres" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, vivre: { label: "vivre de la cale", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } }),
    nommerChamps(z.strictObject({ ...nomDOpProvisions, gateesPct: z.number().int().min(1).max(100) }), { op: { label: "opération"  }, gateesPct: { label: "part gâtée (%)" } }),
    nommerChamps(z.strictObject({ ...nomDOpProvisions, rations: formulaSchema, vivre: ref('trapping') }).check(controleDuVivreDeCale), { op: { label: "opération"  }, rations: { label: "rations" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, vivre: { label: "vivre de la cale", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } }),
    nommerChamps(z.strictObject({ ...nomDOpProvisions, /** `pleins` : tous les tonneaux vides du bord. MDG 02 l.213 */ eauTonneaux: z.union([formulaSchema, z.literal('pleins')]) }), { op: { label: "opération"  }, eauTonneaux: { label: "tonneaux d’eau", neuve: 1 , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { jours?: unknown; gateesPct?: unknown; rations?: unknown; eauTonneaux?: unknown; vivre?: unknown };
      if ([v.jours, v.gateesPct, v.rations, v.eauTonneaux].filter((x) => x !== undefined).length !== 1) {
        return 'Provisions EXCLUSIVES : « jours » (vivres gagnés), « gateesPct » (part gâtée), « rations » (rations d’un vivre) OU « eauTonneaux » (tonneaux d’eau) — exactement un des quatre.';
      }
      return (v.jours !== undefined || v.rations !== undefined) && v.vivre === undefined
        ? 'Provisions : « jours » et « rations » nomment leur « vivre » (un vivre de la cale, sea-navigation.json longsVoyages.vivresDeCale).'
        : undefined;
    },
  }),
  healCaster: nommerChamps(z.strictObject({ op: z.literal('healCaster'), amount: formulaSchema }), { op: { label: "opération"  }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  gainAdvantage: nommerChamps(z.strictObject({ op: z.literal('gainAdvantage'), amount: formulaSchema, /** DPG 34 l.407 */ tantQuAuPoste: z.literal(true).optional() }), { op: { label: "opération"  }, tantQuAuPoste: { label: 'perdu en quittant la pièce', hint: 'Ou en devenant Engagé' }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  /** CRB 071 l.87 */
  gainFocus: nommerChamps(z.strictObject({ op: z.literal('gainFocus'), amount: formulaSchema }), { op: { label: "opération"  }, amount: { label: "DR gagnés" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  topUpAdvantage: nommerChamps(z.strictObject({ op: z.literal('topUpAdvantage'), amount: formuleOuIndice, feedOpposingPool: z.boolean().optional() }), { op: { label: "opération"  }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, feedOpposingPool: { label: "réserve adverse" } }),
  spendAdvantage: nommerChamps(z.strictObject({ op: z.literal('spendAdvantage'), amount: z.number().optional() }), { op: { label: "opération"  }, amount: { label: "quantité" } }),
  /** Aucun Sort du Domaine `domaine` ne vise plus le corps. Sans `domaine`, le corps d'un mort est perdu, à jamais ou `jours` jours :
   *  aucun Sort ne le vise ni ne le relève, et rien ne le reconstitue. LDB 42 l.78, l.94, l.110 ; LDB 48 l.546 ; CRB 067 l.77, l.93, l.107 ; CRB 071 l.139 ;
   *  HEPG 42 l.151, l.213 */
  consacrerLeCorps: nommerChamps(z.strictObject({ op: z.literal('consacrerLeCorps'), domaine: ref('domain').optional(), jours: z.number().int().positive().optional() })
    .refine((o) => !o.domaine || o.jours === undefined, { path: ['jours'], message: '`jours` borne la perte du corps, sans `domaine`.' }), { op: { label: "opération" }, domaine: { label: "Domaine écarté", hint: 'Vide : le corps est perdu pour tout Sort' }, jours: { label: "jours" } }),
  /** `survie` : ce que le Point de Destin laisse à la place de la mort, au lieu de sortir de la rencontre. LRCC 23 l.301 */
  kill: nommerChamps(z.strictObject({
    op: z.literal('kill'),
    survie: nommerChamps(z.strictObject({ caracteristique: charKeySchema, valeur: z.number().int().positive(), blessures: z.number().int().min(0) }), {
      caracteristique: { label: 'Caractéristique' }, valeur: { label: 'valeur au profil' }, blessures: { label: 'Blessures restantes' },
    }).optional(),
  }), { op: { label: "opération"  }, survie: { label: 'sauvé par le Destin' } }),
  /** Le mort tué depuis `depuis` au plus revient à lui, `blessures` rendues ; un décapité reste mort. VDM 06 l.270 */
  ranimer: nommerChamps(z.strictObject({ op: z.literal('ranimer'), depuis: nommerChamps(z.strictObject({ minutes: z.number().int().positive() }), { minutes: { label: 'minutes' } }), blessures: formulaSchema }), {
    op: { label: "opération" }, depuis: { label: 'tué depuis au plus' }, blessures: { label: 'Blessures rendues', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
  }),
  /** LDB 09 l.260 */
  preventInfection: nommerChamps(z.strictObject({ op: z.literal('preventInfection') }), { op: { label: "opération"  } }),
  /** Retire `jours` jours à la convalescence de la plus longue lésion de l'une des sortes `lesions`. MSRC 04 l.116 */
  convalescenceAbregee: nommerChamps(z.strictObject({ op: z.literal('convalescenceAbregee'), lesions: listeSansCle(z.array(lesionEnConvalescenceSchema).min(1)), jours: z.number().int().positive() }), { op: { label: "opération" }, lesions: { label: "lésions" }, jours: { label: "jours" } }),
  /** Ce que le porteur gagne à la guérison de la journée en cours : la Difficulté du Test de récupération, une journée de
   *  repos de plus. MSRC 04 l.279, l.303 */
  guerisonDuJour: nommerChamps(z.strictObject({ op: z.literal('guerisonDuJour'), difficulte: difficultySchema.optional(), repos: z.literal(true).optional() })
    .refine((o) => o.difficulte !== undefined || o.repos !== undefined, { message: 'La guérison de la journée change sa Difficulté ou son repos.' }), { op: { label: "opération" }, difficulte: { label: "Difficulté du Test de récupération" }, repos: { label: "journée de repos" } }),
  /** LDB 18 l.311 */
  aideMedicale: nommerChamps(z.strictObject({ op: z.literal('aideMedicale') }), { op: { label: "opération"  } }),
  /** LDB 18 l.342 ; TAV 16 l.89 */
  nourrir: nommerChamps(z.strictObject({ op: z.literal('nourrir'), enCas: z.literal(true).optional() }), { op: { label: "opération"  }, enCas: { label: "en-cas" } }),
  /** `retire` : le dernier échec posé se retranche. LDB 18 l.330, l.334 ; SWC 06 l.109 ; TOS 21 l.7 */
  echecDExposition: nommerChamps(z.strictObject({ op: z.literal('echecDExposition'), volet: genreDExpositionSchema, retire: z.literal(true).optional() }), { op: { label: "opération"  }, volet: { label: "volet" }, retire: { label: "retranché", hint: "Le dernier Test d’Exposition raté ne compte plus" } }),
  /** LDB 85 l.325, l.447 */
  damageWornGear: nommerChamps(z.strictObject({ op: z.literal('damageWornGear') }), { op: { label: "opération"  } }),
  /** `ceRound` : ce Round seul, l'actif perdant ce qui lui reste de son tour ; absent, le prochain tour. EERC 022 l.59 */
  loseTurn: nommerChamps(z.strictObject({ op: z.literal('loseTurn'), what: loseTurnWhatSchema.optional(), cause: loseTurnCauseSchema.optional(), ceRound: z.literal(true).optional(), nombre: z.number().int().positive().optional() }), { op: { label: "opération"  }, what: { label: "objet"  }, cause: { label: "cause"  }, ceRound: { label: "ce Round seulement" }, nombre: { label: "tours", hint: "S’ajoutent à ceux que le porteur perd déjà ; vide : son prochain tour" } }),
  noBreath: nommerChamps(z.strictObject({ op: z.literal('noBreath') }), { op: { label: "opération"  } }),
  noHunger: nommerChamps(z.strictObject({ op: z.literal('noHunger') }), { op: { label: "opération"  } }),
  /** LDB 10 l.139 */
  subsisterAvecPeu: nommerChamps(z.strictObject({ op: z.literal('subsisterAvecPeu') }), { op: { label: "opération"  } }),
  /** CRB 021 l.618-620 */
  nourriParLeFourrage: nommerChamps(z.strictObject({ op: z.literal('nourriParLeFourrage') }), { op: { label: "opération"  } }),
  /** Passif d'une aura : l'émetteur soutient qui la reçoit sur chacun de ces Tests (`assiste`, `engine/skills.ts`) ; une
   *  Compétence sans Spécialisation vaut pour toutes (`refCouvre`) ; `bonus` : son Soutien, au lieu de celui de tout aidant
   *  (`assistBonus`). ADE3 71 l.11 ; VDM 13 l.493 */
  assistance: nommerChamps(z.strictObject({ op: z.literal('assistance'), ...soutienSchema.shape }),
    { op: { label: 'opération' }, ...metaDesChamps(soutienSchema, { exigees: true }) }),
  /** Passif : le porteur teste sa Compétence `skill` à la place de chacun de ces Tests (`competenceEmployee`,
   *  `engine/skills.ts`) ; `psych` : celui d'une Caractéristique pour ce seul Trait Psychologique ; `etat` : celui qui retire
   *  cet État ; `characteristic` : une Caractéristique s'impose à la place, tant que le porteur a cet État. VDM 13 l.469-485 ; LDB 48 l.353 */
  competenceALaPlace: nommerChamps(z.strictObject({
    op: z.literal('competenceALaPlace'),
    skill: refOuSpec('skill').optional(),
    characteristic: charKeySchema.optional(),
    /** Les seuls Tests que l'auteur du Sort tente face au porteur : c'est lui qui emploie la Compétence. HEPG 37 l.101 */
    contreLePorteur: z.literal(true).optional(),
    tests: listeSansCle(z.array(nommerChamps(z.strictObject({ ...sujetDuJetSchema.shape, psych: ref('psychology').optional(), etat: ref('etat').optional() })
      .refine((t) => (t.skill === undefined) !== (t.characteristic === undefined), 'Un Test remplacé nomme une Compétence ou une Caractéristique, l’une des deux.'),
    { ...metaDesChamps(sujetDuJetSchema, { exigees: true }), psych: { label: 'Trait Psychologique', hint: 'Absent : tout Test' }, etat: { label: 'État à retirer', hint: 'Absent : tout Test' } })).min(1)),
  }).refine((o) => (o.skill === undefined) !== (o.characteristic === undefined), 'Une Compétence ou une Caractéristique se teste à la place, l’une des deux.')
    .refine((o) => o.characteristic === undefined || (o.tests.length === 1 && o.tests[0].etat !== undefined), { path: ['tests'], message: 'Une Caractéristique ne s’impose qu’au Test qui retire un État (`etat`), tant que le porteur l’a.' }),
  { op: { label: 'opération' }, skill: { label: 'Compétence employée' }, characteristic: { label: 'Caractéristique imposée' }, contreLePorteur: { label: 'par l’auteur du Sort, face au porteur', hint: 'Absent : par le porteur, à tout Test' }, tests: { label: 'Tests remplacés' } }),
  /** LDB 10 l.864, l.915 ; CRB 021 l.270, l.324 */
  nourrirLesSiens: nommerChamps(z.strictObject({
    op: z.literal('nourrirLesSiens'), autres: formuleSansTirageSchema, milieux: refs('milieu', { min: 1 }), outils: refs('trapping', { min: 1 }), enRoute: z.literal(true).optional(),
  }), {
    op: { label: "opération" }, autres: { label: "autres personnes nourries", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    milieux: { label: "milieux", texte: { regime: "technique" } }, outils: { label: "outils, l’un d’eux", texte: { regime: "technique" } }, enRoute: { label: "en route seulement, hors marche forcée" },
  }),
  /** `grantTrait` — le Trait OCTROYÉ est un Trait posé (`traitInstanceSchema`), son Indice lu sur le lanceur
   *  (LDB 47 l.441). Sa Cible est
   *  posée (`trait.arg`) ou TIRÉE (`cible`, `pick` tirages sur une table de Cibles) : EDOC 12 l.217, l.234.
   *  `indicePerSL` s'ajoute à l'Indice au DR du jet : LDB 47 l.420. */
  grantTrait: declarerPayload({
    op: z.literal('grantTrait'),
    trait: traitInstanceSchema,
    /** L'Indice du Trait est celui de l'instance porteuse (`opAvecLArgument`, `engine/flowCore`). RM 05 l.237 */
    indice: enumNomme({ [INDICE_TEMPLATE]: 'valeur de l’indice' }).optional(),
    choix: reserve(z.literal(true).optional()),
    /** DPG 34 l.33 */
    sAjoute: reserve(z.literal(true).optional()),
    /** Tant qu'il dure, seul cet octroi du Trait déclenche ses effets. TT 11 l.176 */
    remplace: z.literal(true).optional(),
    cible: tirageDeCibleSchema.optional(),
    indicePerSL: perSLSchema.optional(),
    onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
    durationRounds: formulaSchema.optional(),
    durationMinutes: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
    pourLaProchaineAventure: champsDuModExecute.pourLaProchaineAventure,
  }, { op: { label: "opération" }, trait: { label: "Trait" }, indice: { label: "Indice du porteur" }, choix: { label: "Choisir la spécialisation" }, sAjoute: { label: "s’ajoute", hint: "L’Indice s’ajoute à la Peur que le porteur inspire déjà" }, remplace: { label: "à la place du sien", hint: "Le même Trait déjà porté se tait tant que celui-ci dure" }, cible: { label: "Cible tirée" }, indicePerSL: { label: "Indice par DR" }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} }, durationRounds: { label: "durée en Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationMinutes: { label: "durée en minutes" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationHours: { label: "durée en heures" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }, raffinementDeCatalogue((lire) => {
    const { specAuCatalogue } = lire.specialisations('trait');
    const cat = lire.catalogueLu('trait', 'obsessions.json', 'tables.json');
    const lireLeTrait = (id: string) => entreeDe('traits', id, cat());
    return (o, ctx) => {
      const { id, arg } = o.trait as TraitPose;
      refuserLaFourchette(o.trait as TraitPose, ctx, ['trait']);
      const cible = o.cible as TirageDeCible | undefined;
      if (o.sAjoute && lireLeTrait(id)?.capabilities?.psychType !== 'peur') {
        ctx.addIssue({ code: 'custom', path: ['sAjoute'], message: `Trait « ${id} » : seul l’Indice de la Peur s’ajoute à celui que le porteur a déjà.` });
      }
      if (o.choix && (!lireLeTrait(id)?.capabilities?.spellcaster || arg !== undefined || cible)) {
        ctx.addIssue({ code: 'custom', path: ['choix'], message: `Trait « ${id} » : le choix exige un Trait de lanceur de sorts, sans argument déjà posé ni Cible tirée.` });
      }
      if (!cible) return;
      if (arg !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['cible'], message: `Trait « ${id} » : sa Cible est posée (« trait.arg ») ou tirée (« cible »), jamais les deux.` });
      }
      const refuse = groupeTirableRefuse(cible.table.id, id, specAuCatalogue, cat());
      if (refuse) {
        ctx.addIssue({ code: 'custom', path: ['cible'], message: `Trait « ${id} » : la table de Cibles « ${cible.table.id} » tire un Groupe absent du catalogue de spécialisations de ce Trait (« ${refuse} »…).` });
      }
    };
  })),
  /** Pose d'AUTEUR d'un état psychologique ; celle d'une Peur ou d'une Terreur la fait éprouver à sa source (`OpsCtx.onFrayeur`). LDB 21 l.25, l.54-56 */
  beginPsych: nommerChamps(affinerAvecCatalogues(z.strictObject({
    ...champsDePosePsy,
    cible: ciblePsyDeGroupe.optional(),
    /** Le lanceur lui-même, sinon le Sort (`OpsCtx.onFrayeur`). VDM 10 l.556 */
    source: sourceDeLaPosePsy.optional(),
  }), (lire) => {
    const ciblage = lireLesCiblesPsy(lire);
    const psy = lire.catalogueLu('psychology');
    return (o, ctx) => {
      refuserLaCibleHorsCiblage(o.type.id, o.cible, ctx, ciblage);
      const resolution = entreeDe('psychologies', o.type.id, psy())?.resolution;
      // LDB 21 l.25, l.54-56 ; R1 de #6901
      if (o.indice === undefined && (resolution === 'etendu' || resolution === 'terreur')) {
        ctx.addIssue({ code: 'custom', path: ['indice'], message: `« ${o.type.id} » se résout contre son Indice : « indice » est requis.` });
      }
      if (o.active !== undefined && resolution === 'terreur') {
        ctx.addIssue({ code: 'custom', path: ['active'], message: `« ${o.type.id} » se joue par son Test : « active » ne la pose pas telle quelle.` });
      }
      if (o.source !== undefined && resolution !== 'etendu' && resolution !== 'terreur') {
        ctx.addIssue({ code: 'custom', path: ['source'], message: `« ${o.type.id} » ne s'éprouve contre aucune source : « source » n'y a pas d'objet.` });
      }
    };
  }), { ...metaDePosePsy, cible: { label: 'Cible', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } }, source: { label: 'causé par' } }),
  /** Fin des états d'un TYPE, de ceux d'un type qu'une action d'une source a causés (`sourceId` et `cause`, posés à
   *  l'exécution), ou de l'INSTANCE dont l'effet porte l'op (`instance`, réservé à la famille de `defs/psychology.ts` :
   *  ailleurs aucune instance ne voyage dans le contexte). LDB 09 l.204, l.287 */
  endPsych: declarerPayload({
    op: z.literal('endPsych'),
    type: ref(idDe('psychology', undefined, { nue: true })).optional(),
    sourceId: reserve(z.string().optional()),
    cause: reserve(ref('action').optional()),
    instance: reserve(z.literal('courante').optional()),
  }, { op: { label: "opération" }, type: { label: "état psychologique", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, sourceId: { label: "source de l’état", texte: { regime: "technique", usage: "identifiant de la source à l’exécution" } }, cause: { label: "action qui l’a causé" }, instance: { label: "l’instance en cours" } }, z.superRefine((o, ctx) => {
    if ((o.type === undefined) === (o.instance === undefined)) ctx.addIssue({ code: 'custom', message: 'fin d’état psychologique : « type » (un état du catalogue) OU « instance » (celle de l’effet qui porte l’op), exactement l’un des deux.' });
    if ((o.sourceId === undefined) !== (o.cause === undefined) || (o.sourceId !== undefined && o.type === undefined)) ctx.addIssue({ code: 'custom', message: 'fin d’état psychologique : « sourceId » et « cause » visent ensemble les états d’un « type ».' });
  })),
  /** `envers` (sorts, Qualités, rangées d'une table d'accueil), `resistanceSiAmis` et les durées (sorts), et `auChoix`, le
   *  Trait que choisit la cible, ou l'auteur qui désigne aussi `envers` qui, sont réservés : une mutation ou une maladie, qui
   *  pose son Trait sans `applyOps`, les refuse au parse. Projeté par une aura, `envers: 'porteur'` vise qui la porte. VDM 10 l.327-330 ; GMB 33 l.27-31 ; TOS 28 l.133-136 ; LDB 40 l.83 */
  grantPsychTrait: declarerPayload({
    op: z.literal('grantPsychTrait'),
    psychType: ref(idDe('psychology', undefined, { nue: true })).optional(),
    cible: ciblePsyDeGroupe.optional(),
    auChoix: reserve(listeSansCle(z.array(nommerChamps(z.strictObject({ psychType: ref(idDe('psychology', undefined, { nue: true })), cible: ciblePsyDeGroupe.optional() }), { psychType: { label: "Trait psychologique", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, cible: { label: "Cible", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } })).min(2)).optional()),
    envers: reserve(enumNomme({ personneChoisie: 'une personne choisie', porteur: 'le porteur de l’effet' }).optional()),
    /** `figerLEvenement` en fait la `cible`. HEPG 49 l.45 */
    groupeAdverse: reserve(z.literal(true).optional()),
    /** HEPG 49 l.45 */
    remplacant: reserve(ref(idDe('psychology', undefined, { nue: true })).optional()),
    resistanceSiAmis: reserve(z.lazy(() => flowTestSchema).optional()),
    durationRounds: reserve(formulaSchema.optional()),
    durationHours: reserve(formulaSchema.optional()),
    durationWeeks: reserve(formulaSchema.optional()),
  }, { op: { label: "opération" }, psychType: { label: "Trait psychologique", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, durationRounds: { label: "durée en Rounds", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, cible: { label: "Cible", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, auChoix: { label: "au choix" }, envers: { label: "envers une personne" }, groupeAdverse: { label: "envers le Groupe adverse", hint: "Le Groupe que portent le plus d’adversaires debout, lu à l’événement" }, remplacant: { label: "Trait de remplacement", hint: "Donné à la place du premier quand la cible l’a déjà envers cette Cible", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, resistanceSiAmis: { label: "résistance si amis" }, durationHours: { label: "durée en heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, durationWeeks: { label: "durée en semaines", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }, raffinementDeCatalogue((lire) => {
    const ciblage = lireLesCiblesPsy(lire);
    return (o, ctx) => {
      if ((o.psychType === undefined) === (o.auChoix === undefined) || (o.auChoix !== undefined && o.cible !== undefined)) {
        ctx.addIssue({ code: 'custom', message: 'octroi d’un Trait psychologique : un « psychType » et sa Cible, OU les Traits « auChoix », exactement l’un des deux.' });
        return;
      }
      if (o.durationHours !== undefined && o.durationWeeks !== undefined) ctx.addIssue({ code: 'custom', path: ['durationWeeks'], message: 'Une durée de Trait psychologique s’exprime en heures ou en semaines.' });
      if (o.resistanceSiAmis !== undefined && o.envers !== 'personneChoisie') ctx.addIssue({ code: 'custom', path: ['resistanceSiAmis'], message: '« resistanceSiAmis » suit la personne choisie : « envers » la désigne.' });
      for (const { psychType, cible } of (o.auChoix ?? []) as { psychType: { id: string }; cible?: unknown }[]) {
        refuserLaCibleHorsCiblage(psychType.id, cible, ctx, ciblage);
        if (o.envers !== undefined && cible !== undefined) ctx.addIssue({ code: 'custom', path: ['envers'], message: '« envers » et « cible » sont exclusifs : la Cible est un Groupe posé, ou une personne.' });
      }
      if (o.psychType === undefined) return;
      const type = (o.psychType as { id: string }).id;
      refuserLaCibleHorsCiblage(type, o.cible, ctx, ciblage);
      if (o.envers !== undefined && o.cible !== undefined) ctx.addIssue({ code: 'custom', path: ['envers'], message: '« envers » et « cible » sont exclusifs : la Cible est un Groupe posé, ou une personne.' });
      if (o.groupeAdverse && (o.envers !== undefined || o.cible !== undefined)) ctx.addIssue({ code: 'custom', path: ['groupeAdverse'], message: '« groupeAdverse », « envers » et « cible » sont exclusifs : la Cible se lit à l’événement, ou se pose.' });
      for (const [champ, vise] of [['groupeAdverse', o.groupeAdverse ? type : undefined], ['remplacant', (o.remplacant as { id: string } | undefined)?.id]] as const)
        if (vise !== undefined && !ciblage.varianteAdmise(vise, 'groupe')) ctx.addIssue({ code: 'custom', path: [champ], message: `« ${vise} » ne vise pas un Groupe : voir ses « cibles » (psychology.json).` });
      if (o.envers !== undefined && !ciblage.varianteAdmise(type, 'individu')) ctx.addIssue({ code: 'custom', path: ['envers'], message: `« ${type} » ne vise pas un individu : voir ses « cibles » (psychology.json).` });
    };
  })),
  removePsychTrait: nommerChamps(affinerAvecCatalogues(z.strictObject({ op: z.literal('removePsychTrait'), psychType: ref(idDe('psychology', undefined, { nue: true })).optional(), cible: ciblePsyDeGroupe.optional() }), (lire) => {
    const ciblage = lireLesCiblesPsy(lire);
    return (o, ctx) => {
      if (o.cible !== undefined && !o.psychType) ctx.addIssue({ code: 'custom', path: ['cible'], message: '« cible » vise une instance d’un Trait : « psychType » est requis.' });
      else if (o.psychType) refuserLaCibleHorsCiblage(o.psychType.id, o.cible, ctx, ciblage);
    };
  }), { op: { label: "opération" }, psychType: { label: "Trait psychologique", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, cible: { label: "Cible", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } }),
  removeTrait: nommerChamps(z.strictObject({ op: z.literal('removeTrait'), trait: ref('trait') }), { op: { label: "opération"  }, trait: { label: "Trait" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} } }),
  /** La bête possédée visée naît en Personnage et apprend le Trait du lien. ADE3 68 l.5-41 ; ADE3 70 l.11-23 */
  lierLaBete: nommerChamps(z.strictObject({ op: z.literal('lierLaBete'), trait: ref('trait') }), { op: { label: "opération"  }, trait: { label: "Trait" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} } }),
  /** Le lanceur visé crée un familier, qui naît en Personnage : sa fiche du bestiaire, le Domaine de sa création et les Traits que lui donne
   *  le Rituel (`creation`), que le Rituel écrit sur l'op, comme le Domaine d'un objet de `giveTrapping`. VDM 02 l.507-533 ;
   *  VDM 13 l.384-424 */
  naitreLeFamilier: nommerChamps(z.strictObject({
    op: z.literal('naitreLeFamilier'),
    creation: nommerChamps(z.strictObject({
      creature: ref('creature'),
      domaine: ref('domain'),
      traits: listeSansCle(z.array(traitInstanceSchema)),
    }).superRefine((o, ctx) => o.traits.forEach((x, i) => {
      if (x.value !== undefined && typeof x.value !== 'number') ctx.addIssue({ code: 'custom', path: ['traits', i, 'value'], message: 'Un Trait de familier créé porte un Indice chiffré.' });
    })), {
      creature: { label: 'familier', hint: 'Fiche du familier créé' },
      domaine: { label: 'Domaine', hint: 'Domaine du créateur : sa Focalisation et son Talent d’empreinte' },
      traits: { label: 'Traits du Rituel', hint: 'Sous une Taille du Rituel, les Blessures suivent la table des Tailles du Livre de base (valeur maison)' },
    }).optional(),
  }), { op: { label: 'opération' }, creation: { label: 'création', hint: 'Absente : le Rituel la fixe' } }),
  /** La bête possédée visée perd un Trait appris, et l'harmonie qui le lui avait appris. ADE3 70 l.19 */
  desapprendreLeTrait: nommerChamps(z.strictObject({ op: z.literal('desapprendreLeTrait'), trait: ref('trait') }), { op: { label: "opération"  }, trait: { label: "Trait" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} } }),
  /** `indiceMod` — l'Indice du Trait que le porteur a déjà change de `amount`, tiré à la pose, sans passer à la baisse sous
   *  `min` (0 sans lui) ni, à la hausse, au-dessus de `max`. LDB 85 l.98 ; Lustria 78 l.105 */
  indiceMod: declarerPayload({
    op: z.literal('indiceMod'),
    trait: ref('trait'),
    amount: formulaSchema,
    max: z.number().int().positive().optional(),
    min: z.number().int().positive().optional(),
    durationRounds: formulaSchema.optional(),
  }, {
    op: { label: 'opération' }, trait: { label: 'Trait' }, amount: { label: 'montant' }, max: { label: 'plafond de l’Indice', hint: 'Borne une hausse ; absent : aucune' },
    min: { label: 'plancher de l’Indice', hint: 'Borne une baisse ; absent : 0' },
    durationRounds: META_D_ECHEANCE.durationRounds,
  }, raffinementDeCatalogue((lire) => {
    const cat = lire.catalogueLu('trait');
    return (o, ctx) => {
      const { id } = o.trait as { id: string };
      const trait = entreeDe('traits', id, cat());
      if (trait && !trait.indice) ctx.addIssue({ code: 'custom', path: ['trait'], message: `Trait « ${id} » : il ne déclare pas d’Indice à changer.` });
    };
  })),
  /** `domeWard` — le dôme OCTROIE un Trait à ceux qu'il couvre (`LDB 47 l.410`) : le Trait octroyé
   *  (`traitInstanceSchema`). AUCUNE zone : elle est déjà écrite par la ligne « Cible » du sort (ZdE,
   *  `LDB 47 l.28`) — l'op la LIT. */
  domeWard: nommerChamps(z.strictObject({ op: z.literal('domeWard'), trait: traitInstanceSchema }).superRefine((o, ctx) => {
    refuserLaFourchette(o.trait, ctx, ['trait']);
    if (o.trait.value === undefined) ctx.addIssue({ code: 'custom', path: ['trait', 'value'], message: `Dôme : le Trait octroyé « ${o.trait.id} » porte son Indice (LDB 47 l.410).` });
  }), { op: { label: "opération"  }, trait: { label: "Trait" } }),
  // CRB 038 l.154
  suffocate: nommerChamps(z.strictObject({ op: z.literal('suffocate'), durationRounds: formulaSchema.optional() }), {
    op: { label: "opération" }, durationRounds: META_D_ECHEANCE.durationRounds,
  }),
  /** `offTerrainMod` — passif POSITIONNEL : hors de son terrain d'ÉLECTION, le porteur subit un M
   *  IMPOSÉ (`mSet`, Créature marine MDG 16 l.17 « son M tombe à 1 » ; Aquatique MSRC 15 l.150 → 0),
   *  un malus de DR à TOUS ses Tests (`testDR`) et/ou la suffocation (`suffocates`). Le terrain se
   *  désigne par `ref('terrain')` : un terrain inconnu est refusé AU PARSE. */
  offTerrainMod: nommerChamps(z.strictObject({
    op: z.literal('offTerrainMod'),
    terrain: ref('terrain'),
    mSet: z.number().optional(),
    testDR: z.number().optional(),
    suffocates: z.boolean().optional(),
    /** Il ne s'ouvre que sur une étendue de cette largeur au moins (m). LDB 42 l.33 */
    etendueMinM: z.number().positive().optional(),
  }), { op: { label: "opération"  }, terrain: { label: "terrain" , texte: { regime: "technique"} }, etendueMinM: { label: 'large d’au moins (m)' }, mSet: { label: "Mouvement imposé" }, testDR: { label: "DR de Test" }, suffocates: { label: "asphyxie" } }),
  /** `desertionALaRelache` — passif : à la relâche accordée, chaque membre d'équipage tire 1d100 et ne revient pas à
   *  `seuil` ou moins. MDG 14 l.196, l.202 */
  desertionALaRelache: nommerChamps(z.strictObject({
    op: z.literal('desertionALaRelache'), seuil: z.number().int().min(1).max(100),
  }), { op: { label: 'opération' }, seuil: { label: 'part au d100, à ce jet ou moins' } }),
  /** `etatTenace` — passif : le repos ne retire pas l'État `etat` au porteur (`pionsRetirables`), ni rien d'autre que sa
   *  source sous `verrou` (`raisonVerrouEtat`) ; `test` : une fois par nuit, sa réussite le rend au repos (`nuitDuDormeur`). LSS 36 l.9 ;
   *  LSS 38 l.15 ; MDG 11 l.205 */
  etatTenace: nommerChamps(z.strictObject({ op: z.literal('etatTenace'), etat: ref('etat'), test: testDeReperageSchema.optional(), verrou: z.literal(true).optional() }), { op: { label: 'opération' }, etat: { label: 'État' }, test: { label: 'sauf Test réussi' }, verrou: { label: 'ne se retire d’aucune façon' } }),
  /** `marcheSousEtat` — passif : l'État `etat`, pris de plein gré pour tenir dans un passage, ne réduit pas la marche du
   *  porteur (`partSousLesEtats`). LSS 38 l.15, l.25 */
  marcheSousEtat: nommerChamps(z.strictObject({ op: z.literal('marcheSousEtat'), etat: ref('etat') }), { op: { label: 'opération' }, etat: { label: 'État' } }),
  /** `esquiveInterdite` — passif : le porteur ne peut pas esquiver (`sansEsquive`). LSS 38 l.17, l.27 */
  esquiveInterdite: nommerChamps(z.strictObject({ op: z.literal('esquiveInterdite') }), { op: { label: 'opération' } }),
  /** `refusDeServir` — passif d'un palier de jauge de lieu : les hommes de ces `postes` du lieu ne prennent ni les armes ni les
   *  outils. EERC 109 l.28 */
  refusDeServir: nommerChamps(z.strictObject({
    op: z.literal('refusDeServir'), postes: z.array(posteDuLieuSchema).min(1),
  }), { op: { label: 'opération' }, postes: { label: 'postes' } }),
  /** `jetDeTraitDivise` — passif : le dé que lance le Trait `trait` (op `rollThreshold`) vaut ⌊dé / `parTranche`⌋ pour les
   *  ops de ses seuils, que le dé lui-même départage. TT 10 l.167 */
  jetDeTraitDivise: nommerChamps(z.strictObject({
    op: z.literal('jetDeTraitDivise'),
    trait: ref('trait'),
    parTranche: z.number().int().min(2),
  }), { op: { label: "opération" }, trait: { label: "Trait", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, parTranche: { label: "diviseur du dé" } }),
  /** `issueDeSeance` — passif : une fois par séance, le porteur décide l'issue d'un Test contre la menace de l'instance
   *  (la spécialisation d'un Talent) ou de ce contexte (`issuesOffertes`, `engine/issueDeSeance.ts`). LDB 10 l.1016-1020 ;
   *  CRB 021 l.514 ; HEPG 17 l.21 */
  issueDeSeance: z.union([
    nommerChamps(z.strictObject({ ...champsDIssueDeSeance, menaceDeLInstance: z.literal(true) }), { ...metaDIssueDeSeance, menaceDeLInstance: { label: 'contre la menace de la spécialisation' } }),
    nommerChamps(z.strictObject({ ...champsDIssueDeSeance, contexte: contexteDeTestSchema }), { ...metaDIssueDeSeance, contexte: { label: 'contexte du Test' } }),
  ], { error: () => 'portée EXCLUSIVE : « menaceDeLInstance » (la menace de la spécialisation) OU « contexte » (le contexte du Test) — exactement une des deux.' }),
  /** `traitSuspendu` — passif : le Trait `trait` du porteur ne joue pas (`traitSuspendu`, `engine/suspension.ts`). TNP 23 l.25 */
  traitSuspendu: nommerChamps(z.strictObject({ op: z.literal('traitSuspendu'), trait: ref('trait') }),
    { op: { label: 'opération' }, trait: { label: 'Trait', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } } }),
  /** `severiteSubie` — passif : ce que le porteur ajoute au Tableau des Critiques qu'il subit (`severiteDuPorteur`,
   *  `engine/critical.ts`). RM 48 l.183, l.381 */
  severiteSubie: nommerChamps(z.strictObject({ op: z.literal('severiteSubie'), amount: z.number().int() }),
    { op: { label: 'opération' }, amount: { label: 'ajout au Tableau des Critiques' } }),
  /** `issueDuTest` — passif : ce que devient l'issue du Test de sa portée, son dé inchangé (`issuesDuTest`,
   *  `engine/conditions.ts`) : une réussite au DR `plancher` au moins, ou le palier que prennent sa réussite et son échec.
   *  LDB 43 l.162, l.204 ; VDM 09 l.362 ; DSLF 019 l.53 ; `diseases` : ses seuls Tests de Contraction de ces maladies, dont une
   *  réussite d'office laisse le porteur indemne (`contractionSansObjet`, `engine/disease.ts`). CRB 070 l.475 */
  issueDuTest: nommerChamps(z.strictObject({
    op: z.literal('issueDuTest'),
    ...champsDePorteeDuTest,
    saufContexte: contexteDeTestSchema.optional(),
    diseases: refs('maladie', { min: 1 }).optional(),
    attaque: attaqueAIssueSchema.optional(),
    plancher: z.number().int().optional(),
    reussite: palierDuJetSchema.optional(),
    echec: palierDuJetSchema.optional(),
    usage: z.literal('auChoix').optional(),
    ...CHAMPS_D_ECHEANCE, durationHours: formulaSchema.optional(),
  }).refine((o) => o.plancher !== undefined || o.reussite !== undefined || o.echec !== undefined, { message: 'issueDuTest VIDE : nommer « plancher », « reussite » ou « echec ».' })
    .refine((o) => !(o.contexte && o.saufContexte), { path: ['saufContexte'], message: 'issueDuTest : `contexte` et `saufContexte` s’excluent.' })
    .refine((o) => o.plancher === undefined || o.echec === undefined, { path: ['echec'], message: 'issueDuTest : sous un `plancher`, le Test ne rate plus.' })
    .refine(uneSeuleEcheance, ECHEANCE_UNIQUE), {
    op: { label: 'opération' }, ...META_DE_PORTEE_DU_TEST, saufContexte: { label: 'sauf dans ce contexte' }, attaque: { label: 'Tests d’attaque seuls' }, plancher: { label: 'réussite d’office, au DR minimal' }, reussite: { label: 'palier d’une réussite' },
    echec: { label: 'palier d’un échec' }, diseases: { label: 'maladies visées', texte: { regime: 'technique', usage: 'références mécaniques résolues au catalogue' } }, ...META_D_ECHEANCE, durationHours: { label: 'durée en heures', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, usage: { label: 'au choix du porteur', hint: 'Absent : à chaque Test de sa portée' },
  }),
  /** `deuxJets` — passif : le Test de sa portée se jette deux fois, le moins bon dé gardé (`jeterLeD100`,
   *  `engine/tests.ts`). VDM 07 l.422 */
  deuxJets: nommerChamps(z.strictObject({ op: z.literal('deuxJets'), ...champsDePorteeDuTest }), { op: { label: 'opération' }, ...META_DE_PORTEE_DU_TEST }),
  /** `psychDevient` — passif : le Trait psychologique `de` du porteur se joue comme `vers` (`effectivePsychTraits`). RM 48 l.19 */
  psychDevient: nommerChamps(z.strictObject({ op: z.literal('psychDevient'), de: ref('psychology'), vers: ref('psychology') }), {
    op: { label: 'opération' },
    de: { label: 'Trait psychologique', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } },
    vers: { label: 'devient', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } },
  }),
  /** `gainMultiplie` — passif : chaque gain de l'État `etat` en pose `facteur` fois les pions (`pionsDuGain`), ou, sous `soin`, chaque
   *  regain de Blessures en rend `facteur` fois autant (`applyHealWounds`). RM 48 l.380 ; VDM 02 l.290 */
  gainMultiplie: nommerChamps(z.strictObject({ op: z.literal('gainMultiplie'), etat: ref('etat').optional(), soin: z.literal(true).optional(), facteur: z.number().int().min(2) })
    .refine((o) => (o.etat === undefined) !== (o.soin === undefined), { path: ['etat'], message: 'gainMultiplie : un État ou le soin, l’un des deux.' }), {
    op: { label: 'opération' }, soin: { label: 'Blessures regagnées' }, etat: { label: 'État gagné', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } }, facteur: { label: 'gain multiplié par' },
  }),
  /** `jaugeSurete` — passif : le maximum de la plage sûre de `jauge` varie de `amount`, chaque pion compté d'un État `perStack` (`sureteDe`). EW 17 l.28 */
  jaugeSurete: nommerChamps(z.strictObject({ op: z.literal('jaugeSurete'), jauge: ref('jauge', undefined, 'vehicule'), amount: z.number().int() }), {
    op: { label: 'opération' }, jauge: { label: 'jauge' }, amount: { label: 'variation du maximum sûr' },
  }),
  /** `reserveFermee` — passif : le porteur ne gagne aucun point de cette réserve (`varierLaReserve`). RM 48 l.313 */
  reserveFermee: nommerChamps(z.strictObject({ op: z.literal('reserveFermee'), reserve: reserveVarieeSchema }),
    { op: { label: 'opération' }, reserve: { label: 'réserve fermée' } }),
  /** `reserveDeChance` — passif : les porteurs du même Sort puisent leur Chance dans une réserve commune, partagée entre les
   *  vivants à sa fin (`noyau/reserveCommune.ts`). LDB 48 l.157 ; CRB 071 l.253 */
  reserveDeChance: nommerChamps(z.strictObject({ op: z.literal('reserveDeChance'), partage: z.literal('commune') }), { op: { label: 'opération' }, partage: { label: 'réserve commune' } }),
  /** `relanceImposee` — passif : le lanceur du Sort paie d'un Point de Chance la relance d'un Test du porteur, une fois par jet
   *  (`noyau/relanceImposee.ts`) ; sous `jusqua`, la relance est d'office. LDB 48 l.197 ; CRB 072 l.130 */
  relanceImposee: nommerChamps(z.strictObject({ op: z.literal('relanceImposee'), jusqua: z.int().min(1).optional() }), { op: { label: 'opération' }, jusqua: { label: 'dé le plus haut relancé', hint: 'Présent : tout dé jusqu’à lui se relance sans payeur, tant que le porteur est sans Chance' } }),
  /** `restriction` — passif : ce que l'effet ôte à son porteur (`conditionGating`, `engine/conditions.ts`). LDB 48 l.35 ;
   *  LDB 51 l.49 ; VDM 04 l.495 ; LRCC 23 l.279 */
  restriction: nommerChamps(z.strictObject({ op: z.literal('restriction'), gating: gatingDeStatutSchema }), { op: { label: 'opération' }, gating: { label: 'ce qui est interdit' } }),
  /** `allegeance` — le porteur passe au camp du lanceur (`campOf`) tant que l'effet dure ; `conduite` : le lanceur joue son
   *  tour, ou il agit de lui-même (`aiDriven`, `siegeDe`) ; `prudent` : il refuse l'ordre qui le mettrait en grand danger (`refusDuPrudent`) ; `portage` : une bête à la fois, qu'il
   *  emmène au sortir de la rencontre jusqu'au terme du voyage (`emmenerLesBetesDeCharge`, `noyau/lienDeLaBete.ts`). VDM 08 l.548 ; LDB 47 l.61 ; LDB 48 l.68 ; ADE3 34 l.29 */
  allegeance: nommerChamps(z.strictObject({ op: z.literal('allegeance'), conduite: conduiteDuCombattantSchema, prudent: z.literal(true).optional(), portage: z.literal(true).optional() }), { op: { label: 'opération' }, conduite: { label: 'conduite' }, prudent: { label: 'refuse un ordre très dangereux' }, portage: { label: 'porte la charge du voyage' } }),
  /** `tourImpose` — passif : ce que l'effet impose au tour du porteur. `attaquer` : le plus proche, ou la `designee`
   *  (`ActiveEffect.cibleDesignee`), seule cible ouverte (`cibleImposee`, `noyau/refusDuTour.ts`) ; `errer`, `rejoindre` : son Mouvement, joué à l'ouverture de son tour
   *  (`jouerLeMouvementImpose`, `noyau/combatFlow.ts`). AA 06 l.531 ; PDTC 27 l.15, l.192, l.267, l.383 ; VDM 08 l.345-346 ;
   *  VDM 11 l.278-279 */
  tourImpose: z.union([
    nommerNoeud(nommerChamps(z.strictObject({ ...nomDOpTourImpose, geste: z.literal('attaquer'), parmi: enumNomme({ adversaires: 'le plus proche de ses adversaires', tous: 'la plus proche des créatures, alliées comprises', allies: 'le plus proche de ses alliés', designee: 'celle que son invocateur désigne' }), durationRounds: formulaSchema.optional() }), { op: { label: 'opération' }, geste: { label: 'geste' }, parmi: { label: 'cible' }, durationRounds: { label: 'durée en Rounds', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } }), { label: 'attaquer' }),
    nommerNoeud(nommerChamps(z.strictObject({ ...nomDOpTourImpose, geste: z.literal('errer') }), { op: { label: 'opération' }, geste: { label: 'geste' } }), { label: 'errer au hasard' }),
    nommerNoeud(nommerChamps(z.strictObject({ ...nomDOpTourImpose, geste: z.literal('rejoindre'), qui: enumNomme({ plusProche: 'la créature la plus proche', lanceur: 'le lanceur', objet: 'qui tient l’objet du Sort', point: 'le point où se tient le Sort' }), durationRounds: formulaSchema.optional() }), { op: { label: 'opération' }, geste: { label: 'geste' }, qui: { label: 'qui' }, durationRounds: { label: 'durée en Rounds' } }), { label: 'rejoindre quelqu’un' }),
  ]),
  /** `detourneDeLAuteur` — passif : le porteur n'attaque plus l'auteur de l'op, la cible du Sort s'il en est l'auteur, ou la personne `connu` (`detourneDe`, `engine/engagement.ts`) ;
   *  `effet` : l'effet durable qu'il porte alors ;
   *  `jusquALaChute` : l'auteur redevient sa cible quand tombe l'adversaire sur qui il s'est reporté ;
   *  `avertit` : son premier geste contre lui est refusé, les suivants non (`avertirLeDetourne`). LDB 09 l.219 ; RM 48 l.257-259, l.373 ;
   *  `manoeuvre` : il ne le vise plus de cette manœuvre, les autres lui restent. ZI 13 l.664 */
  detourneDeLAuteur: nommerChamps(z.strictObject({ op: z.literal('detourneDeLAuteur'), connu: z.string().min(1).optional(), effet: effetDurableSchema.optional(), jusquALaChute: z.literal(true).optional(), avertit: z.literal(true).optional(), sansEcheance: z.literal(true).optional(), manoeuvre: ref('maneuver').optional(), finDeRencontre: z.literal(true).optional() }), {
    op: { label: 'opération' }, connu: { label: 'personne connue désignée', hint: 'Vide : l’auteur', texte: { regime: 'technique' } }, effet: { label: 'effet durable' }, jusquALaChute: { label: 'prend fin quand tombe sa nouvelle cible' }, avertit: { label: 'l’en avertit une fois, puis le laisse faire' }, sansEcheance: { label: 'jusqu’à ce qu’il soit levé' }, manoeuvre: { label: 'par cette seule manœuvre' }, finDeRencontre: { label: 'prend fin avec la rencontre' },
  }),
  /** `retraitDiffere` — passif : le porteur garde l'État `etat` la première fois qu'il devrait le perdre après chaque gain
   *  (`retirerLEtat`). CRB 115 l.62 ; ZI 13 l.607 */
  retraitDiffere: nommerChamps(z.strictObject({ op: z.literal('retraitDiffere'), etat: ref('etat') }), { op: { label: 'opération' }, etat: { label: 'État' } }),
  /** `statutDouble` — passif : la ligne de Statut de ses Tests, bonus ou pénalité, compte double (`modificateursDeStatut`,
   *  `engine/skills.ts`). ADE3 17 l.19 */
  statutDouble: nommerChamps(z.strictObject({ op: z.literal('statutDouble') }), { op: { label: "opération" } }),
  /** `reussiteDOffice` — passif : le porteur réussit d'office, opposé ou non, un Test des Compétences `skills`, ou qui s'oppose
   *  à celui d'une Compétence de `contre`, qu'il a raté ou n'a pas encore lancé, sans usage compté (`issuesOffertes`,
   *  `engine/issueDeSeance.ts`). ADE3 16 l.19 ; DSLF 024 l.27 ; PDTC 35 l.23
   *  `prochainTest` : posée, elle ne vaut que pour le premier Test qu'elle couvre, réussi avec son `dr`, une fois (`prochainTestDOffice`) :
   *  de ses `skills`, hors de `sauf`, ou du contexte `ouContexte`. HEPG 47 l.175, l.181 */
  reussiteDOffice: nommerChamps(z.strictObject({
    op: z.literal('reussiteDOffice'), skills: refs('skill', { min: 1 }).optional(), contre: refs('skill', { min: 1 }).optional(),
    quand: z.lazy((): z.ZodType<ConditionDuTest> => conditionDuTestSchema).optional(),
    prochainTest: nommerChamps(z.strictObject({ dr: formulaSchema, sauf: listeSansCle(z.array(refOuSpec('skill')).min(1)).optional(), ouContexte: contexteDeTestSchema.optional() }), {
      dr: { label: 'DR de la réussite', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
      sauf: { label: 'sauf ces Compétences' }, ouContexte: { label: 'ou un Test de ce contexte' },
    }).optional(),
  }).refine((o) => o.skills || o.contre, { path: ['skills'], message: 'Une réussite d’office nomme les Compétences qu’elle teste, ou celles auxquelles elle s’oppose.' })
    .refine((o) => !o.prochainTest || (o.skills && !o.contre && !o.quand), { path: ['prochainTest'], message: 'Le prochain Test réussi d’office se dit par ses Compétences (`skills`) seules.' }), {
    op: { label: "opération" }, skills: { label: "Compétences", hint: 'Absentes : toutes', texte: { regime: "technique" } },
    contre: { label: 'contre les Compétences', hint: 'Celles du Test adverse', texte: { regime: 'technique' } }, quand: { label: 'quand', hint: 'Absent : à tout Test de sa portée' }, prochainTest: { label: 'au prochain Test seulement' },
  }),
  /** `decalageDeMeteo` — passif : ce que le porteur ajoute à chaque dé des tables de météo, en mer comme à terre
   *  (`decalageDeMeteoDesVoyageurs`, `noyau/compagnies.ts`). HEPG 46 l.73 */
  decalageDeMeteo: nommerChamps(z.strictObject({ op: z.literal('decalageDeMeteo'), mod: z.number().int() }), { op: { label: "opération" }, mod: { label: "décalage du dé" } }),
  /** `determinationAuTestEtendu` — passif : le porteur peut dépenser sa Détermination pour ignorer les pénalités de ses Blessures
   *  critiques à un Test étendu (`refusDeDepenserLaDetermination`, `noyau/determinationDuJet.ts`). HEPG 45 l.73 */
  determinationAuTestEtendu: nommerChamps(z.strictObject({ op: z.literal('determinationAuTestEtendu') }), { op: { label: "opération" } }),
  /** `disponibilite` — passif : ce modificateur s'ajoute aux Tests de Disponibilité que fait le groupe du porteur
   *  (`noyau/merchantFlow.ts`). ADE3 16 l.19 */
  disponibilite: nommerChamps(z.strictObject({ op: z.literal('disponibilite'), mod: z.number().int() }), { op: { label: "opération" }, mod: { label: "modificateur" } }),
  /** `statutAuxTests` — passif : le Statut du porteur compte `echelons` Échelons de plus, au plus haut, aux Tests sociaux des
   *  `competences` (`statutAuTest`, `engine/social.ts`). Salzenmund 65 l.90 */
  statutAuxTests: nommerChamps(z.strictObject({
    op: z.literal('statutAuxTests'), competences: refs('skill', { min: 1 }), echelons: z.number().int().min(1),
  }), { op: { label: "opération" }, competences: { label: "Compétences", texte: { regime: "technique" } }, echelons: { label: "Échelons de plus" } }),
  /** `plus` : ce que le dé ajoute au modificateur, à la pose de l'effet qui le porte (`effetDurable`). TT 11 l.292 */
  skillMod: nommerChamps(z.strictObject({ op: z.literal('skillMod'), skill: refOuSpec('skill'), mod: z.number(), plus: formulaSchema.optional(), sense: senseSchema.optional(), ...champsDuModExecute }), { op: { label: "opération"  }, skill: { label: "Compétence" }, mod: { label: "modificateur" }, plus: { label: "dé ajouté au modificateur", texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, sense: { label: "sens"  }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Durée EXCLUSIVE, en heures OU en jours (`engine/ops.ts`, union `deitySkillMod`). */
  deitySkillMod: z.union([
    nommerChamps(z.strictObject({ ...nomDOpDeitySkillMod, pick: deitySkillPickSchema, mod: z.number(), unite: uniteDeDRSchema.optional(), durationHours: formulaSchema }), { op: { label: "opération" }, pick: { label: "Compétences frappées" }, mod: { label: "modificateur" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
    nommerChamps(z.strictObject({ ...nomDOpDeitySkillMod, pick: deitySkillPickSchema, mod: z.number(), unite: uniteDeDRSchema.optional(), durationDays: formulaSchema }), { op: { label: "opération" }, pick: { label: "Compétences frappées" }, mod: { label: "modificateur" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, durationDays: { label: 'durée en jours', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  ], { error: () => MESSAGE_DUREE_DE_DIVINITE }),
  /** Cible EXCLUSIVE, `skill` OU `testType` (`engine/ops.ts`, union `skillDRBonus`). `durationRounds`, `durationHours` : CRB 070 l.165, l.177 */
  skillDRBonus: z.union([
    nommerChamps(z.strictObject({ ...nomDOpSkillDRBonus, skill: refOuSpec('skill'), domaine: ref('domain').optional(), milieux: refs('milieu', { min: 1 }).optional(), indiceMin: z.number().int().positive().optional(), contexte: contexteDeTestSchema.optional(), bonus: formuleSansTirageSchema, surReussite: z.literal(true).optional(), ...champsDuModExecute, durationRounds: formulaSchema.optional(), durationHours: formulaSchema.optional() }).refine((o) => uneSeuleEcheance(o) && (!o.pourLaProchaineAventure || (o.durationRounds === undefined && o.durationHours === undefined)), { path: ['durationHours'], message: 'Une seule durée pour le modificateur de DR.' }), { op: { label: "opération"  }, skill: { label: "Compétence" }, domaine: { label: "Domaine du sort" }, milieux: { label: "terrain, l’un d’eux", texte: { regime: "technique" } }, indiceMin: { label: "Indice minimal du Trait porteur" }, contexte: { label: 'contexte du Test', hint: 'Absent : tout Test' }, surReussite: { label: 'sur un Test réussi seulement' }, bonus: { label: "bonus" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationRounds: META_D_ECHEANCE.durationRounds, durationHours: { label: 'durée en heures', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
    nommerChamps(z.strictObject({ ...nomDOpSkillDRBonus, testType: z.union([nommerNoeud(ref('crewTestType'), { label: 'Un type de Test d’équipage' }), nommerNoeud(enumNomme({ tous: 'Tous les Tests d’équipage' }), { label: 'Tous les Tests d’équipage' })]), bonus: formuleSansTirageSchema }), { op: { label: "opération"  }, testType: { label: "type de Test" , texte: { regime: "technique"} }, bonus: { label: "bonus" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { skill?: unknown; testType?: unknown; bonus?: unknown };
      return (v.skill === undefined) === (v.testType === undefined)
        ? 'cible EXCLUSIVE : « skill » (Compétence) OU « testType » (type de Test d’équipage, crew-test-types.json) — exactement une des deux.'
        : messageDeTermeDeJet(v.bonus);
    },
  }),
  /** `durationRounds` : LRCC 23 l.183 ; MyEdO/game#5888 */
  charDRBonus: nommerChamps(z.strictObject({
    op: z.literal('charDRBonus'), characteristic: charKeySchema, bonus: formuleSansTirageSchema,
    durationRounds: formulaSchema.optional(), durationDays: formulaSchema.optional(), testBrut: z.literal(true).optional(),
    /** Prend fin hors de l'aire qui l'a posé (`OpsCtx.aire`). CRB 070 l.173 */
    dansLAire: z.literal(true).optional(),
    /** MDG 09 l.232 ; EER 039 l.19 */
    surReussite: z.literal(true).optional(),
    ...champsDuModExecute,
  }).refine((o) => o.durationDays == null || (o.durationRounds == null && !o.pourLaProchaineAventure), {
    path: ['durationDays'], message: 'Une seule durée pour le modificateur de DR.',
  }), {
    op: { label: 'opération' }, characteristic: { label: 'caractéristique' },
    bonus: { label: 'bonus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    durationRounds: META_D_ECHEANCE.durationRounds,
    dansLAire: { label: 'tant que la cible reste dans l’aire' },
    durationDays: { label: 'durée en jours', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    testBrut: { label: 'Test de Caractéristique seule' },
    surReussite: { label: 'sur un Test réussi seulement' },
    pourLaProchaineAventure: { label: 'pour la prochaine aventure' },
  }),
  /** Aucun point de Chance dépensé, ou, avec `characteristic`, aucun aux Tests de cette Caractéristique (sa Compétence
   *  comprise). Lustria 83 l.126 ; CRB 047 l.77 */
  chanceInterdite: nommerChamps(z.strictObject({ op: z.literal('chanceInterdite'), characteristic: charKeySchema.optional(), ...champsDuModExecute }), { op: { label: "opération" }, characteristic: { label: "caractéristique" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Le porteur use de la Compétence `skill` comme d'une Compétence de base (`possesses`), avec `augmentations`
   *  Augmentations quand il ne la porte pas (`augmentationsDe`). `skill.choix` : la Spécialisation que nomme l'argument de
   *  l'instance du Trait. `contexte` : aux seuls Tests de ce contexte. `desSortsAppris` : dans la seule Spécialisation du Domaine de
   *  chaque Sort connu d'un Domaine qu'il ne pratique pas. `contreLePorteur` : c'est l'auteur du Sort qui en use, aux Tests
   *  qu'il fait face au porteur. Lustria 86 l.82 ; CRB 115 l.33, l.280 ; CRB 021 l.688, l.744 ; TT 11 l.148 */
  competenceDeBase: declarerPayload({ op: z.literal('competenceDeBase'), skill: aChoix('skill'), augmentations: z.number().int().positive().optional(), contexte: contexteDeTestSchema.optional(), desSortsAppris: z.literal(true).optional(), contreLePorteur: z.literal(true).optional(), ...champsDuModExecute }, { op: { label: "opération" }, skill: { label: "Compétence" }, augmentations: { label: "Augmentations" }, contexte: { label: "contexte du Test" }, desSortsAppris: { label: "du Vent des Sorts appris" }, contreLePorteur: { label: 'pour l’auteur du Sort, face au porteur', hint: 'Absent : pour le porteur, à tout Test' }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Le porteur lance le sort `spell` sans le Talent de sa famille (`sortsDisponibles`, `prayerTalentMissing`), avec `mod`
   *  à ses Tests de lancement quand il le connaît hors de cet effet (`castPenaltyMod`), prié sous la divinité `dieu`
   *  (`diviniteDeLaPriere`) ; sans `spell`, la Bénédiction de l'établissement dont le séjour ou l'avantage le pose et sa divinité
   *  (`jouerLesSejours`, `avantagesDe`), ou son Miracle sous `duMiracle`, ou, `auChoix`, un Sort de n'importe quel Domaine. `canal` : un Vent de plus par lequel il le focalise, à son choix (`canauxOuverts`).
   *  Lustria 86 l.82 ; ADE3 13 l.25-27 ; #6733 ; EDOC 13 l.416 */
  sortOuvert: nommerChamps(z.strictObject({ op: z.literal('sortOuvert'), spell: ref('spell').optional(), mod: z.number().int().optional(), dieu: ref('god').optional(), duMiracle: z.literal(true).optional(), auChoix: z.literal(true).optional(), canal: ref('domain').optional(), ...champsDuModExecute }).refine((o) => [o.duMiracle, o.spell, o.auChoix].filter((v) => v !== undefined).length <= 1, { path: ['duMiracle'], message: 'sortOuvert : le Miracle de l’établissement, `spell`, ou le choix du porteur, un seul des trois.' }), { op: { label: "opération" }, duMiracle: { label: 'le Miracle de l’établissement' }, auChoix: { label: 'au choix du porteur', hint: 'Un Sort de n’importe quel Domaine' }, spell: { label: "sort" }, mod: { label: "modificateur s’il est connu" }, dieu: { label: "divinité" }, canal: { label: "Vent admis", hint: "Le porteur peut aussi focaliser ce sort par la Focalisation de ce Vent" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Le point de Détermination dépensé à retirer l'État `etat` en retire tous les pions (`retireEtatParDetermination`).
   *  Lustria 86 l.90 */
  retraitParDetermination: nommerChamps(z.strictObject({ op: z.literal('retraitParDetermination'), etat: ref('etat'), ...champsDuModExecute }), { op: { label: "opération" }, etat: { label: "État" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Le porteur ne prononce aucun mot : ni Sort, ni Prière, ni ordre (`sansVoix`, `engine/voix.ts`) ; `finDeRencontre` : au plus
   *  jusqu'à la fin de la rencontre. ZI 13 l.906 ; LDB 40 l.17 */
  sansVoix: nommerChamps(z.strictObject({ op: z.literal('sansVoix'), durationRounds: formulaSchema.optional(), finDeRencontre: z.literal(true).optional() }), { op: { label: "opération" }, durationRounds: META_D_ECHEANCE.durationRounds, finDeRencontre: { label: 'jusqu’à la fin de la rencontre' } }),
  /** Ce que l'aura fait du son : aucun ne s'en échappe, aucun n'y entre, aucun n'y naît ; lu par `sonParvient` (`engine/voix.ts`).
   *  VDM 08 l.301-303 */
  sonEtouffe: nommerChamps(z.strictObject({ op: z.literal('sonEtouffe'), sens: enumNomme({ sortie: 'aucun son ne s’en échappe', entree: 'aucun son n’y entre', interieur: 'aucun son n’y est produit' }) }), { op: { label: "opération" }, sens: { label: "sens" } }),
  /** Aucun pion de l'État `etat` ne se retire du porteur tant que l'effet dure (`raisonVerrouEtat`). ZI 13 l.631, l.973 */
  etatRetenu: nommerChamps(z.strictObject({ op: z.literal('etatRetenu'), etat: ref('etat'), durationRounds: formulaSchema.optional() }), { op: { label: "opération" }, etat: { label: "État" }, durationRounds: META_D_ECHEANCE.durationRounds }),
  /** Des pièces de créature du porteur, `enc` unités au plus, restent à jamais à leur état Conservé (`maintenirLesPieces`,
   *  `engine/items.ts`). ZI 13 l.408 */
  piecesMaintenues: nommerChamps(z.strictObject({ op: z.literal('piecesMaintenues'), enc: z.number().int().positive() }), { op: { label: "opération" }, enc: { label: 'points d’Encombrement', hint: 'Le plus que le porteur garde ainsi, les pièces les plus précieuses d’abord' } }),
  /** Le porteur entre au premier Niveau de la première Carrière de `carrieres` propre à l'édition de la partie
   *  (`entreeDeLEdition`), sans PX, quelles que soient sa Classe et l'achèvement de la sienne ; au Niveau `plusHaut.niveau`
   *  quand il passe le premier et que le porteur a les PX `plusHaut.px`, qu'il dépense. LSS 42 l.122-128 */
  entrerEnCarriere: nommerChamps(z.strictObject({
    op: z.literal('entrerEnCarriere'), carrieres: refs('career', { min: 1 }),
    plusHaut: nommerChamps(z.strictObject({ niveau: formuleSansTirageSchema, px: z.int().positive() }), { niveau: { label: 'Niveau d’entrée' }, px: { label: 'PX dépensés' } }).optional(),
  }), { op: { label: "opération" }, carrieres: { label: 'Carrières, une par édition', texte: { regime: 'technique' } }, plusHaut: { label: 'entrée à un Niveau supérieur' } }),
  /** Quelqu'un reconnaît ce que le porteur a fait en jeu : le Niveau suivant de sa Carrière, quand elle est de l'une des
   *  `classes`, ou le premier de la Carrière de `carrieres` propre à l'édition de la partie, s'ouvre à lui
   *  (`passagesOuverts`) ; il le prend à son coût. MyEdO/game#7827 */
  ouvrirLePassage: nommerChamps(z.strictObject({
    op: z.literal('ouvrirLePassage'), carrieres: refs('career', { min: 1 }).optional(), classes: refs('classe', { min: 1 }).optional(),
  }).refine((o) => !o.carrieres || !o.classes, { path: ['classes'], message: 'La Carrière où entrer, ou les Classes reconnues.' }), {
    op: { label: 'opération' }, carrieres: { label: 'Carrière où entrer, une par édition', texte: { regime: 'technique' } }, classes: { label: 'Classes reconnues', texte: { regime: 'technique' } },
  }),
  /** Le groupe du porteur, héros et compagnons, se nourrit et s'abreuve sans entamer ses vivres (`vivresAssures`,
   *  `noyau/upkeep.ts`) ; en expédition, `etapes` Étapes seulement ; `eauSeule`, il s'abreuve seulement, `durationDays`
   *  jours. Lustria 88 l.68 ; LSS 36 l.15 */
  vivresAssures: nommerChamps(z.strictObject({ op: z.literal('vivresAssures'), etapes: z.int().positive().optional(), eauSeule: z.literal(true).optional(), durationDays: formulaSchema.optional(), ...champsDuModExecute })
    .refine((o) => o.durationDays == null || !o.pourLaProchaineAventure, { path: ['durationDays'], message: 'Une seule durée pour les vivres assurés.' })
    .refine((o) => !o.eauSeule || o.etapes == null, { path: ['etapes'], message: 'L’eau seule se compte en jours, pas en Étapes.' }), {
    op: { label: "opération" }, etapes: { label: 'Étapes d’une expédition couvertes' }, eauSeule: { label: 'l’eau seulement' },
    durationDays: { label: 'durée en jours', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    pourLaProchaineAventure: { label: 'pour la prochaine aventure' },
  }),
  /** Op du MONDE jouée sur chaque héros visé (`noyau/opsDuMonde.ts`) : il connaît l'expert `personne`, à défaut celui de la
   *  rangée tirée sur la table des experts, à la place du précédent (`Combatant.expertConnu`), beau parleur sous `trompeur`. LDB 23 l.118-126 ;
   *  CRB 048 l.88-90 ; LSS 41 l.85 */
  expertTrouve: nommerChamps(z.strictObject({ op: z.literal('expertTrouve'), personne: executantSchema.optional(), trompeur: z.literal(true).optional() }), { op: { label: "opération" }, personne: { label: 'personne', hint: 'Vide : tirée sur la table des experts, à la taille du lieu' }, trompeur: { label: 'beau parleur', hint: 'Rien ne le dit au joueur' } }),
  /** Op du MONDE jouée pour chaque héros visé (`noyau/cibleDesignee.ts`) : il apprend de la cible ce que nomme `revele`, ou un
   *  mensonge du même genre sous `faux`, que rien ne dit au joueur. LDB 23 l.218 ; CRB 048 l.212 */
  renseignerSurLaCible: declarerPayload({
    op: z.literal('renseignerSurLaCible'),
    revele: enumNomme({ identite: 'qui elle est', force: 'sa force', faiblesse: 'sa faiblesse' }),
    faux: z.literal(true).optional(), ...champsDeCible,
  }, { op: { label: "opération" }, revele: { label: 'ce qu’elle révèle', hint: 'D’une personne : son métier ou sa nature, sa meilleure Caractéristique, la plus basse. D’un lieu : ses établissements, les factions présentes, qui le tient' }, faux: { label: 'mensonge', hint: 'Rien ne le dit au joueur' }, ...META_DE_CIBLE }),
  /** Op du MONDE (`noyau/pretDeTalent.ts`) : le héros visé prête un rang du Talent `talent` pour la prochaine aventure à un
   *  Personnage par DR, que multiplie son auditoire (`combat.auditoire`). AA 12 l.41 ; LDB 10 l.421 */
  preterUnTalent: declarerPayload({ op: z.literal('preterUnTalent'), talent: ref('talent') }, { op: { label: "opération" }, talent: { label: 'Talent prêté' } }),
  /** Lève du porteur l'effet durable `effet`, le seul qui désigne `surLeSort` quand il est dit, celui de sa `cible` quand elle en nomme une, ou tout effet et tout État que l'objet `origine` lui a posés, hors les États
   *  `sauf`, ou tout effet que le Sort `sort` lui a posé. CRB 047 l.89 ; ZI 13 l.520 ; CRB 042 l.95 ; RM 48 l.261, l.273 */
  leverLEffetDurable: z.union([
    nommerChamps(z.strictObject({ ...nomDOpLeverLEffetDurable, effet: effetDurableSchema, surLeSort: ref('spell').optional(), ...champsDeCible }).refine(cibleUnique, CIBLE_UNIQUE), { op: { label: "opération" }, effet: { label: "effet durable" }, surLeSort: { label: 'Sort que l’effet désigne', texte: { regime: 'technique' } }, ...META_DE_CIBLE }),
    nommerChamps(z.strictObject({ ...nomDOpLeverLEffetDurable, origine: ref(ouReserve(idDe('trapping', undefined, { nue: true }), ARG_TEMPLATE)), sauf: listeSansCle(z.array(ref('etat')).min(1)).optional() }), { op: { label: "opération" }, origine: { label: "objet d’origine", texte: { regime: "technique" } }, sauf: { label: "États qui restent", texte: { regime: "technique" } } }),
    nommerChamps(z.strictObject({ ...nomDOpLeverLEffetDurable, sort: ref('spell') }), { op: { label: "opération" }, sort: { label: "Sort d’origine", texte: { regime: "technique" } } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { effet?: unknown; origine?: unknown; sort?: unknown };
      return [v.effet, v.origine, v.sort].filter((x) => x !== undefined).length === 1 ? undefined : 'La levée vise un effet durable (« effet »), tout effet d’un objet (« origine ») OU tout effet d’un Sort (« sort ») — exactement un des trois.';
    },
  }),
  /** Les effets que l'objet `origine` a posés au porteur finissent tous ensemble, `heures` après l'échéance du premier posé.
   *  ZI 13 l.642 */
  prolongerLEffet: nommerChamps(z.strictObject({ op: z.literal('prolongerLEffet'), origine: ref(idDe('trapping', undefined, { nue: true })), heures: formulaSchema }), { op: { label: "opération" }, origine: { label: "objet d’origine", texte: { regime: "technique" } }, heures: { label: "heures ajoutées", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** Le champ Chance du porteur ne remonte pas au-dessus de `plafond`, jusqu'à l'événement `jusqua`. CRB 070 l.206 ; CRB 065 l.67 */
  regainDeFortune: nommerChamps(z.strictObject({
    op: z.literal('regainDeFortune'),
    plafond: z.number().int().min(0),
    jusqua: enumNomme({ intermedeOuTrahison: 'au prochain intermède, ou à l’attaque d’un allié', prochainRegain: 'au prochain regain' }),
  }), { op: { label: "opération" }, plafond: { label: "points regagnés au plus" }, jusqua: { label: "jusqu’à" } }),
  /** Chaque point de Chance dépensé par le porteur lui donne 1 Point de Corruption, jusqu'à la fin de la séance. CRB 070 l.203 */
  fortuneCorruptrice: nommerChamps(z.strictObject({ op: z.literal('fortuneCorruptrice') }), { op: { label: "opération" } }),
  /** Le porteur oublie un Sort qu'il connaît : celui qu'il lançait (`OpsCtx.sortDuContrecoup`), `sort`, ou l'un des siens tiré
   *  au sort (`auHasard`), à jamais ou pendant `durationDays`. CRB 070 l.208 ; EDOC 13 l.507 ; TT 11 l.80 */
  oublierLeSort: nommerChamps(z.strictObject({ op: z.literal('oublierLeSort'), sort: ref('spell').optional(), auHasard: z.literal(true).optional(), ecrits: z.literal(true).optional(), durationDays: formulaSchema.optional() })
    .refine((o) => !o.auHasard || (!o.sort && !o.ecrits), { path: ['auHasard'], message: 'Un Sort tiré au sort (« auHasard ») ne se nomme pas (« sort ») et n’efface aucun écrit (« ecrits »)' })
    .refine((o) => o.durationDays === undefined || !o.ecrits, { path: ['durationDays'], message: 'Un écrit effacé (« ecrits ») l’est sans terme.' }), {
    op: { label: "opération" }, sort: { label: 'Sort', hint: 'Absent : le Sort lancé' }, auHasard: { label: 'l’un des siens, au hasard' }, ecrits: { label: 'écrits compris', hint: 'Les écrits du porteur où ce Sort est inscrit sont détruits' },
    durationDays: { ...META_DE_DUREE_D_OBJET.durationDays, hint: 'Absente : à jamais' },
  }),
  /** Tout ce que l'objet `origine`, le Sort `sort` ou chacun des objets `magiques` du porteur a posé sur lui se tait pour la
   *  durée du contexte (`suspendSource`), et il n'incante plus ce Sort. `auChoix` : un seul de ses objets magiques, des Sorts
   *  qu'il porte ou de ceux qu'il connaît, au choix de l'auteur ; `armure` : les pièces qu'il porte ne le protègent plus (`armureOtee`).
   *  MSRC 04 l.211 ; HEPG 42 l.79, l.95 ; VDM 10 l.453 */
  suspendreLObjet: nommerChamps(z.strictObject({ op: z.literal('suspendreLObjet'), origine: ref('trapping').optional(), sort: ref('spell').optional(), magiques: z.literal(true).optional(), qualites: refs('quality', { min: 1 }).optional(), auChoix: z.literal(true).optional(), armure: z.literal(true).optional() })
    .refine((o) => o.magiques || !o.qualites, { path: ['qualites'], message: '« qualites » borne les objets magiques (« magiques »).' })
    .refine((o) => [o.origine, o.sort, o.magiques, o.auChoix, o.armure].filter(Boolean).length === 1, { message: 'une suspension nomme son objet (« origine »), son sort (« sort »), vise les objets magiques (« magiques ») ou l’armure (« armure »), ou laisse le choix à son auteur (« auChoix »).' }),
  { op: { label: "opération" }, origine: { label: "objet d’origine", texte: { regime: "technique" } }, sort: { label: 'sort suspendu', texte: { regime: "technique" } }, magiques: { label: 'ses objets magiques' }, qualites: { label: 'de l’une de ces qualités', texte: { regime: "technique" } }, auChoix: { label: 'un objet magique ou un sort, au choix de l’auteur' }, armure: { label: 'l’armure qu’il porte' } }),
  /** Les zones du Sort qui offre le geste vont à la case que choisit son lanceur, à portée du Sort. LDB 48 l.100 ; LRCC 23 l.269 ;
   *  VDM 07 l.402 */
  deplacerLaZone: nommerChamps(z.strictObject({ op: z.literal('deplacerLaZone') }), { op: { label: "opération" } }),
  /** Le geste offert par l'origine est résolu : il ne se rejoue pas pendant la durée du contexte. MSRC 04 l.211 */
  fermerLeGesteOffert: nommerChamps(z.strictObject({ op: z.literal('fermerLeGesteOffert') }), { op: { label: "opération" } }),
  /** La première Maladresse que le porteur subirait est ignorée, puis l'effet tombe. CRB 047 l.21 */
  maladresseIgnoree: nommerChamps(z.strictObject({ op: z.literal('maladresseIgnoree'), ...champsDuModExecute }), { op: { label: "opération" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Le premier coup qui touche le porteur compte deux fois son Bonus d'Endurance, puis l'effet tombe. LSS 42 l.65 */
  premierCoupAmorti: nommerChamps(z.strictObject({ op: z.literal('premierCoupAmorti'), durationHours: formulaSchema }), { op: { label: "opération" }, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** Une ligne de Statut négative d'un Test du porteur tombe à 0 (`modificateursDeStatut`, `engine/skills.ts`). ADE3 17 l.33 */
  penalitesDeStatutIgnorees: nommerChamps(z.strictObject({ op: z.literal('penalitesDeStatutIgnorees'), ...champsDuModExecute }), { op: { label: "opération" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  charDamage: perteDeCaracteristiqueSchema,
  /** Le porteur relance, sans rien dépenser, un jet de chacun de ces genres, une fois par jet ; le second résultat tient.
   *  `competences` : le seul Test de ces Compétences. TT 11 l.96, l.100, l.104, l.294 */
  relanceTenue: nommerChamps(z.strictObject({
    op: z.literal('relanceTenue'), jets: z.array(jetRelanceSchema).min(1),
    competences: refs('skill', { min: 1 }).optional(), surReussiteSeulement: z.literal(true).optional(),
  }), {
    op: { label: 'opération' }, jets: { label: 'jets relancés' }, competences: { label: 'Compétences relancées', texte: { regime: 'technique' } },
    surReussiteSeulement: { label: 'après une réussite seulement' },
  }),
  /** Le porteur compte pour sa magie des combattants que la scène n'a pas (`castBonus`, `contrecoup.imparfaites.foule`) : `nombre`
   *  membres du Groupe `groupe`, ajoutés tels quels au jet d'Imparfaite sous `brutAuxImparfaites` ; ou, sous `isole`, aucun de ceux
   *  qu'elle a. Sur un objet, `nombre` se tire une fois par exemplaire (`opAvecLArgument`). TT 11 l.92, l.112, l.276 */
  fouleComptee: nommerChamps(z.strictObject({
    op: z.literal('fouleComptee'), groupe: ref('groupe', undefined, CIBLE_D_APPARTENANCE).optional(), nombre: formulaSchema.optional(),
    brutAuxImparfaites: z.literal(true).optional(), isole: z.literal(true).optional(),
  }).refine((o) => (o.isole ? !o.groupe && o.nombre === undefined && !o.brutAuxImparfaites : !!o.groupe && o.nombre !== undefined), { path: ['isole'], message: 'L’isolé ne compte personne ; sinon, le Groupe et le nombre comptés.' }), {
    op: { label: 'opération' }, groupe: { label: 'Groupe' }, nombre: { label: 'membres comptés en plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    brutAuxImparfaites: { label: 'nombre ajouté tel quel aux Imparfaites', hint: 'Vide : ils y comptent comme des présents' }, isole: { label: 'toujours isolé' },
  }),
  /** Le porteur perd un Talent, ou des Augmentations d'une Compétence : une à son choix, ou, `aNu`, toutes. `auHasard` : tiré
   *  parmi tout ce que `parmi` nomme ; sinon il le choisit dans la première sorte qui en a, `horsCarriere` hors de sa Carrière
   *  actuelle. `perSL` : un acquis par DR. Rien à perdre : `aDefaut`. `ouvreALAuteur` : l'auteur pourra l'acheter, ou l'a aussitôt s'il
   *  n'est pas un héros. Un Talent qu'une option de création octroie ne se perd pas. TOS 28 l.115-117 ; EDOC 13 l.295 */
  perdreUnAcquis: nommerChamps(z.strictObject({
    op: z.literal('perdreUnAcquis'),
    parmi: listeSansCle(z.array(sorteDAcquisSchema).min(1)),
    auHasard: z.literal(true).optional(),
    perSL: perSLSchema.optional(),
    aNu: z.literal(true).optional(),
    horsCarriere: z.literal(true).optional(),
    aDefaut: nommerChamps(perteDeCaracteristiqueSchema.superRefine((_v, ctx) => marquerOpAtteinte(ctx)), metaDesChamps(perteDeCaracteristiqueSchema, { exigees: true })).optional(),
    ouvreALAuteur: z.literal(true).optional(),
    /** L'acquis désigné, une fois le choix fait ou le dé tombé. */
    talent: refOuSpec('talent').optional(),
    competence: refOuSpec('skill').optional(),
  }).refine((o) => !o.perSL || o.auHasard, { path: ['perSL'], message: '« perSL » ôte plusieurs acquis tirés (« auHasard »)' })
    .refine((o) => !o.talent || !o.competence, { path: ['competence'], message: 'Un seul acquis se désigne : un Talent ou une Compétence' }), {
    op: { label: 'opération' }, parmi: { label: 'parmi' }, auHasard: { label: 'au hasard' }, perSL: { label: 'par DR' }, aNu: { label: 'Compétence ramenée à sa Caractéristique' },
    horsCarriere: { label: 'hors de la Carrière actuelle' }, aDefaut: { label: 'à défaut' }, ouvreALAuteur: { label: 'l’auteur peut l’apprendre' }, talent: { label: 'Talent désigné' }, competence: { label: 'Compétence désignée' },
  }),
  /** Les DR d'une Focalisation réussie qui canalise l'un des `domaines` sont doublés. TOS 28 l.65 ; MDG 02 l.186 */
  drDeFocalisationDouble: nommerChamps(z.strictObject({ op: z.literal('drDeFocalisationDouble'), domaines: refs('domain', { min: 1 }) }), { op: { label: 'opération' }, domaines: { label: 'Vents canalisés', texte: { regime: 'technique' } } }),
  /** Le porteur et l'auteur de l'effet se donnent leurs Traits psychologiques, le temps de l'effet. TOS 28 l.190 */
  partagerLesTraitsPsy: nommerChamps(z.strictObject({ op: z.literal('partagerLesTraitsPsy') }), { op: { label: 'opération' } }),
  /** `localisationVisee` — passif : le porteur vise sans pénalité une Localisation de la cible du Sort, que la pose fige en son id. PDTC 27 l.63 */
  localisationVisee: nommerChamps(z.strictObject({ op: z.literal('localisationVisee'), cibleDuSort: z.union([variante('La cible du Sort', z.literal(true)), variante('Son id', z.string())]) }), { op: { label: "opération" }, cibleDuSort: { label: "celui que le Sort vise", texte: { regime: "technique" } } }),
  /** Les Caractéristiques de base `characteristics` du porteur prennent la valeur de celles de l'auteur de l'effet. LSS 55 l.59.
   *  `contre` : celles du porteur valent celles de la cible du Sort, le temps du Sort, aux seuls Tests qui l'opposent à elle. DSLF 022 l.37 */
  copierCaracteristique: nommerChamps(z.strictObject({ op: z.literal('copierCaracteristique'), caracteristiques: listeSansCle(z.array(charKeySchema).min(1)), contre: enumNomme({ cibleDuSort: 'la cible du Sort' }).optional() }), { op: { label: "opération" }, caracteristiques: { label: "caractéristiques" }, contre: { label: "face à", hint: "Absent : celles de l’auteur, pour de bon" } }),
  /** LDB 09 l.481 ; CRB 028 l.222 */
  mouvementOuAction: nommerChamps(z.strictObject({ op: z.literal('mouvementOuAction') }), { op: { label: "opération" } }),
  /** VDM 12 l.48 ; CRB 099 l.15 */
  castingNumberMod: nommerChamps(z.strictObject({ op: z.literal('castingNumberMod'), modificateur: castingNumberModDe(ouReserve(idDe('domain', undefined, { nue: true }), ARG_TEMPLATE)) }), { op: { label: "opération" }, modificateur: { label: "modificateur de Niveau d’Incantation" } }),
  /** ADE II 04 l.448 */
  multiplieLesSorts: nommerChamps(z.strictObject({
    op: z.literal('multiplieLesSorts'), axe: enumNomme({ portee: 'Portée', duree: 'Durée' }), facteur: z.number().int().min(2),
  }), { op: { label: "opération" }, axe: { label: "axe multiplié" }, facteur: { label: "facteur" } }),
  /** Lu par `applyMiscast` (`noyau/combatFlow.ts`). ADE II 04 l.450 */
  imparfaiteMineureIgnoree: nommerChamps(z.strictObject({ op: z.literal('imparfaiteMineureIgnoree') }), { op: { label: "opération" } }),
  /** Lu par `voieDuContreSort` (`engine/magic.ts`). DPG 34 l.219, l.361 */
  dissipeParForceMentale: nommerChamps(z.strictObject({ op: z.literal('dissipeParForceMentale') }), { op: { label: "opération" } }),
  /** Lu par `voieDuContreSort` (`engine/magic.ts`). DPG 34 l.361 */
  dissipationSansPortee: nommerChamps(z.strictObject({ op: z.literal('dissipationSansPortee') }), { op: { label: "opération" } }),
  /** Le porteur décide avant le jet que son dé compte comme `de`. DPG 34 l.219, l.437 */
  imposeLeDe: nommerChamps(z.strictObject({
    op: z.literal('imposeLeDe'), de: z.int().min(1).max(100),
    test: enumNomme({ dissipation: 'Test de dissipation', tirCritique: 'Attaque à distance, Critique à la Localisation choisie si elle réussit' }),
  }), { op: { label: "opération" }, de: { label: "dé imposé" }, test: { label: "Test visé" } }),
  /** Lu par `proposerDAnnulerLaMaladresse` (`noyau/combatFlow.ts`). DPG 34 l.383 */
  maladresseEvitable: nommerChamps(z.strictObject({ op: z.literal('maladresseEvitable') }), { op: { label: "opération" } }),
  /** Ce que la magie ne coûte plus au porteur : l'interruption de sa Focalisation (`checkFocusInterruption`), ou les Points de
   *  Corruption qui viennent d'un Sort (`recoitLaCorruption`). HEPG 46 l.71 ; HEPG 47 l.73 */
  magieSure: nommerChamps(z.strictObject({ op: z.literal('magieSure'), contre: enumNomme({ interruption: 'l’interruption de la Focalisation', corruption: 'la Corruption des Sorts' }) }), { op: { label: "opération" }, contre: { label: 'à l’abri de' } }),
  /** Lu par `exposeAuxVents` (`noyau/combatOrParty.ts`). ADE II 04 l.181 */
  ventsSurLesSorts: nommerChamps(z.strictObject({ op: z.literal('ventsSurLesSorts'), radiusMeters: z.number().positive() }), { op: { label: "opération" }, radiusMeters: { label: "rayon en mètres" } }),
  /** Le lanceur d'un Sort échoué perd jusqu'à `plafond` Blessures, une par DR ajouté à son Test (réglage d'incantation du même nom).
   *  ADE II 04 l.452 */
  blessuresContreDR: nommerChamps(z.strictObject({ op: z.literal('blessuresContreDR'), plafond: z.number().int().min(1) }), { op: { label: "opération" }, plafond: { label: "Blessures au plus" } }),
  /** `domaines` et `familles` nomment les Sorts affaiblis ; sans eux, tous. HEPG 09 l.184
   *  `auTest` : le modificateur frappe le Test qui lance le Sort (`lignesDeResistance`), jamais une Prière. `plusForte` : une seule
   *  fois, quel que soit le nombre de cibles qui le portent ; `nuisible` : pour chaque porteur que vise un Sort nuisible. LDB 85 l.302 ; LDB 10 l.1026 ;
   *  CRB 115 l.174 ; CRB 021 l.394 ; EER 084 l.453 */
  incomingSpellDRMod: nommerChamps(z.strictObject({
    op: z.literal('incomingSpellDRMod'),
    amount: formuleSansTirageSchema,
    domaines: refs('domain', { min: 1 }).optional(),
    familles: z.array(castingKindSchema).min(1).optional(),
    auTest: enumNomme({ plusForte: 'La plus forte seule', nuisible: 'Chacune, d’un Sort nuisible', chacune: 'Chacune, de tout Sort' }).optional(),
  }), {
    op: { label: "opération" },
    amount: { label: "quantité", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    domaines: { label: 'Domaines affaiblis', texte: { regime: "technique" } },
    familles: { label: 'familles de sorts affaiblies' },
    auTest: { label: 'au Test d’Incantation', hint: 'Absent : contre chaque cible, par point ou par Indice' },
  }),
  castPenalty: nommerChamps(z.strictObject({
    op: z.literal('castPenalty'),
    skill: refOuSpec('skill').optional(),
    mod: z.number().optional(),
    blocked: z.boolean().optional(),
    maxZeroDR: z.boolean().optional(),
    /** Avec `blocked` : ni Contre-sort ni dissipation. ADE3 56 l.137 ; MDG 07 l.250 */
    dissipation: z.boolean().optional(),
    sort: enumNomme({ ouvert: 'sort ouvert par un effet', dissipe: 'sort que le porteur vient de dissiper' }).optional(),
    sorts: refs('spell', { min: 1 }).optional(),
    /** Tout double de ses Tests d'Incantation et de Focalisation tire une Imparfaite, que rien ne prévient ; il n'incante plus de
     *  Critique. HEPG 42 l.123-125 */
    doublesImparfaits: enumNomme({ mineure: 'Mineure', majeure: 'Majeure' }).optional(),
    /** Ses Tests de cette sorte échouent sur un double. HEPG 42 l.123-125 */
    doublesRates: enumNomme({ dissipation: 'pour dissiper', horsMagie: 'de ses Actions sans magie' }).optional(),
    /** Avec `mod` : les Tests qui se servent de ce Domaine. LDB 48 l.197 */
    domaine: ref('domain').optional(),
    ...champsDuModExecute,
    rounds: formulaSchema.optional(),
    minutes: formulaSchema.optional(),
    hours: formulaSchema.optional(),
    days: formulaSchema.optional(),
    weeks: formulaSchema.optional(),
  }).refine((o) => o.days === undefined || o.weeks === undefined, { path: ['weeks'], message: 'Une durée de contrecoup s’exprime en jours ou en semaines.' })
    .refine((o) => o.domaine === undefined || (o.mod !== undefined && !o.blocked && !o.maxZeroDR), { path: ['domaine'], message: 'Un Domaine borne un modificateur (« mod »), jamais une interdiction ni un plafond.' }), { op: { label: "opération"  }, skill: { label: "Compétence" }, mod: { label: "modificateur" }, blocked: { label: "bloqué" }, maxZeroDR: { label: "plafond de zéro DR" }, dissipation: { label: "dissipation comprise" }, sort: { label: "sorts visés" }, sorts: { label: "sorts nommés", texte: { regime: "technique" } }, doublesImparfaits: { label: "Incantation Imparfaite sur tout double" }, doublesRates: { label: "Tests ratés sur un double" }, domaine: { label: "Domaine du sort" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' }, rounds: { label: "Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, minutes: { label: "minutes" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, hours: { label: "heures" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, days: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, weeks: { label: "semaines", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** `duLieu` : la spécialisation est le Savoir des régions où se tient le porteur, tant qu'il y est ; `remise` : les PX ôtés
   *  à l'Augmentation que sa Carrière lui donnait déjà. LDB 10 l.70, l.467, l.745, l.891 ; CRB 021 l.566 */
  grantCareerSkill: declarerPayload({ op: z.literal('grantCareerSkill'), skill: aChoix('skill'), duLieu: z.literal(true).optional(), remise: z.number().int().min(1).optional() }, { op: { label: "opération" }, skill: { label: "Compétence" }, duLieu: { label: "du lieu", hint: "La spécialisation est le Savoir des régions où se tient le porteur" }, remise: { label: "remise en PX", hint: "Quand la Carrière donne déjà la Compétence" } }),
  grantCareerTalent: declarerPayload({ op: z.literal('grantCareerTalent'), talent: aChoix('talent') }, { op: { label: "opération" }, talent: { label: 'Talent' } }),
  ouvrirDesTalents: nommerChamps(z.strictObject({
    op: z.literal('ouvrirDesTalents'), talents: listeSansCle(z.array(refOuSpec('talent')).min(1)), pxParConnu: z.number().int().positive(), inclus: z.number().int().nonnegative(),
  }), { op: { label: "opération" }, talents: { label: 'Talents' }, pxParConnu: { label: 'PX par Talent connu' }, inclus: { label: 'Talents déjà comptés' } }),
  /** `enPlus` : ce nombre de niveaux du Talent est gagné, possédé ou non, sans compter à son Maxi, le plus haut lancer seul.
   *  LDB 42 l.136 ; LDB 40 l.19 ; LDB 46 l.119 ; LSS 41 l.77 */
  grantTalent: declarerPayload({ op: z.literal('grantTalent'), talent: aChoix('talent'), sAjoute: reserve(z.literal(true).optional()), jusquALaFinDuTourDuPorteur: z.literal(true).optional(), durationRounds: formulaSchema.optional(), enPlus: formulaSchema.optional(), perSL: formuleParDRSchema.optional(), ...champsDuModExecute }, { op: { label: "opération" }, talent: { label: 'Talent' }, sAjoute: { label: 's’ajoute', hint: 'Un Niveau de plus que ceux que le porteur a déjà, au-delà du Maxi, octroyé à qui n’a pas le Talent ; chaque exemplaire compte' }, jusquALaFinDuTourDuPorteur: { label: 'jusqu’à la fin du Tour du porteur' }, durationRounds: META_D_ECHEANCE.durationRounds, enPlus: { label: 'niveaux gagnés', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, perSL: { label: 'niveaux de plus par DR' }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  suppressTalents: suspensionDeTalentsExecuteeSchema,
  deityBan: nommerChamps(z.strictObject({ op: z.literal('deityBan'), durationDays: formulaSchema }), { op: { label: "opération" }, durationDays: { label: 'durée en jours', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  prayerForAction: nommerChamps(z.strictObject({ op: z.literal('prayerForAction'), durationRounds: formulaSchema }), { op: { label: "opération" }, durationRounds: { label: 'durée en Rounds', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** Passif : la Fuite du porteur ne donne ni Avantage ni attaque gratuite à ses adversaires (`fuirDevant`). AA 06 l.507 */
  fuiteSansRiposte: nommerChamps(z.strictObject({ op: z.literal('fuiteSansRiposte') }), { op: { label: "opération" } }),
  forbidFlee: nommerChamps(z.strictObject({ op: z.literal('forbidFlee') }), { op: { label: "opération" } }),
  /** CRB 070 l.448 ; CRB 115 l.46 */
  frappeEnDernier: nommerChamps(z.strictObject({ op: z.literal('frappeEnDernier'), tantQue: ref('etat'), drAdverse: z.number().int() }), { op: { label: "opération" }, tantQue: { label: "tant que porte", hint: "L’État dont le retrait lève l’effet" }, drAdverse: { label: "DR des défenseurs", hint: "Ce que gagne l’adversaire qui se défend contre les attaques de la cible" } }),
  /** Sans `sens`, une inversion offerte au joueur (LDB 23 l.209/218) ; avec `sens`, une source d'Avantage ou de
   *  Désavantage appliquée d'office par la porte des jets (CRB 024 l.50-54). */
  grantReverseToken: nommerChamps(z.strictObject({
    op: z.literal('grantReverseToken'), ...sujetDuJetSchema.shape,
    contexte: contexteDeTestSchema.optional(), illimite: z.literal(true).optional(),
    sens: sensDuJetonSchema.optional(),
    /** Le dé compte comme `comptePour` au lieu de s’inverser. DPG 34 l.447 */
    comptePour: z.int().min(1).max(100).optional(),
    // CRB 038 l.179+181+185
    movementOnly: z.literal(true).optional(),
    durationRounds: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
    jusquALaFinDuTourDuPorteur: z.literal(true).optional(),
    activite: ref('activity').optional(),
    entreDeuxAventures: z.literal(true).optional(),
    sort: ref('spell').optional(),
    deLaBenediction: z.literal(true).optional(),
    competenceDeGain: z.literal(true).optional(),
    cessible: z.literal(true).optional(),
    /** Les points de Chance que coûte l'inversion d'un Test raté, et de lui seul. ZI 13 l.656 */
    coutEnChance: z.number().int().min(1).optional(),
    ...champsDeCible,
    ...champsDuModExecute,
  }).refine((o) => !(o.jusquALaFinDuTourDuPorteur && o.durationRounds != null)
    && (!(o.jusquALaFinDuTourDuPorteur || o.durationRounds != null) || (!o.entreDeuxAventures && !o.pourLaProchaineAventure))
    && (!o.jusquALaFinDuTourDuPorteur || !!o.sens || o.comptePour !== undefined), {
    path: ['durationRounds'], message: 'Un jeton temporaire porte une seule échéance ; à la fin du Tour, il porte un Avantage, un Désavantage ou un dé compté.',
  }).refine((o) => o.durationHours === undefined || !(o.durationRounds != null || o.jusquALaFinDuTourDuPorteur || o.entreDeuxAventures || o.pourLaProchaineAventure), {
    path: ['durationHours'], message: 'Un jeton à durée en heures ne porte pas d’autre échéance.',
  }).refine((o) => o.comptePour === undefined || !(o.sens || o.pourLaProchaineAventure || o.entreDeuxAventures), { path: ['comptePour'], message: 'Un dé compté est offert au joueur, le temps de l’effet qui le donne.' })
    .refine((o) => !(o.sort && o.deLaBenediction), { path: ['deLaBenediction'], message: 'Le jeton vise un sort nommé ou la Bénédiction de l’établissement choisi, pas les deux.' })
    .refine((o) => !(o.skill && o.competenceDeGain), { path: ['competenceDeGain'], message: 'Le jeton vise une Compétence nommée ou la Compétence de gain, pas les deux.' })
    .refine((o) => !(o.cessible && o.sens), { path: ['cessible'], message: 'Seule une inversion se cède à un allié.' })
    .refine((o) => o.coutEnChance === undefined || !(o.sens || o.comptePour !== undefined), { path: ['coutEnChance'], message: 'Seule une inversion se paie de Chance.' })
    .refine(cibleUnique, CIBLE_UNIQUE), { op: { label: "opération"  }, skill: { label: "Compétence" }, characteristic: { label: "Caractéristique du Test" }, contexte: { label: "contexte du Test" }, comptePour: { label: "dé compté", hint: "Absent : le dé s’inverse" }, illimite: { label: "jamais consommé" }, sens: { label: "Avantage ou Désavantage" }, movementOnly: { label: "Déplacement uniquement" },
    durationRounds: META_D_ECHEANCE.durationRounds, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, jusquALaFinDuTourDuPorteur: { label: "Jusqu’à la fin du Tour du porteur" }, activite: { label: "Activité dont les Tests sont visés" }, entreDeuxAventures: { label: "entre deux aventures seulement" }, sort: { label: "sort dont le Test de lancement est visé" }, deLaBenediction: { label: "Bénédiction de l’établissement choisi" }, competenceDeGain: { label: "Compétence de gain du porteur" }, cessible: { label: "sert aussi le Test d’un allié" }, coutEnChance: { label: "points de Chance par Test raté inversé" }, ...META_DE_CIBLE, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  exposeDisease: nommerChamps(z.strictObject({
    op: z.literal('exposeDisease'),
    disease: ref(ouReserve(idDe('maladie', undefined, { nue: true }), ARG_TEMPLATE)),
    difficultyShift: z.number().optional(),
    incubation: z.literal('instant').optional(),
  }), { op: { label: "opération"  }, disease: { label: "maladie", texte: { regime: "technique"} }, difficultyShift: { label: "décalage de difficulté" }, incubation: { label: "incubation"  } }),
  // LDB 20 l.27, l.200 ; EDOC 08 l.92, l.122
  contractDisease: nommerChamps(z.strictObject({
    op: z.literal('contractDisease'),
    disease: ref('maladie').optional(),
    /** L'auteur contracte la première maladie du porteur, que l'op ne nomme pas. HEPG 37 l.87 */
    parLAuteur: z.literal(true).optional(),
    incubation: z.union([nommerNoeud(enumNomme({ instant: 'instantanée' }), { label: 'instantanée' }), delaiDeMaladieSchema]).optional(),
    duration: delaiDeMaladieSchema.optional(),
    contraction: z.literal(false).optional(),
  }).superRefine((o, ctx) => {
    if (o.contraction === false && o.incubation !== undefined) ctx.addIssue({ code: 'custom', path: ['incubation'], message: 'Une maladie que l’opération ne contracte pas n’a pas d’incubation.' });
    if (o.contraction !== false && o.disease === undefined && !o.parLAuteur) ctx.addIssue({ code: 'custom', path: ['disease'], message: 'Une maladie contractée se nomme, ou est celle du porteur que l’auteur contracte (« parLAuteur »).' });
    if (o.parLAuteur && o.disease !== undefined) ctx.addIssue({ code: 'custom', path: ['disease'], message: '« parLAuteur » contracte la maladie du porteur : elle ne se nomme pas.' });
  }), {
    op: { label: "opération"  },
    disease: { label: "maladie", texte: { regime: "technique"}, hint: "Absente : la maladie dont le symptôme joue cette opération" },
    parLAuteur: { label: "celle du porteur, contractée par l’auteur" },
    incubation: { label: "incubation", hint: "Absente : celle de la maladie" },
    duration: { label: "durée", hint: "Absente : celle de la maladie ; sans contraction, ce qui prolonge la maladie portée" },
    contraction: { label: "contraction", hint: "Faux : seule la maladie déjà portée se prolonge" },
  }),
  reduceDiseaseDays: nommerChamps(z.strictObject({
    op: z.literal('reduceDiseaseDays'),
    days: z.number().nonnegative().optional(),
    dice: diceSpecSchema.optional(),
    disease: ref('maladie').optional(),
    oncePerDisease: z.boolean().optional(),
    daysPerSL: perSLSchema.optional(),
  }), { op: { label: "opération"  }, days: { label: "jours" }, dice: { label: "dés" }, disease: { label: "maladie", texte: { regime: "technique"} }, oncePerDisease: { label: "une fois par maladie" }, daysPerSL: { label: "jours par DR" } }),
  diseaseTestMod: nommerChamps(z.strictObject({ op: z.literal('diseaseTestMod'), diseases: refs('maladie').optional(), transmise: nommerChamps(z.strictObject({ groupe: ref('groupe').optional(), trait: ref('trait').optional() }), { groupe: { label: "groupe" }, trait: { label: "Trait" } }).optional(), amount: z.number() }), { transmise: { label: "transmise par une créature", hint: "Absent : quelle que soit sa source" }, op: { label: "opération"  }, diseases: { label: "maladies" , texte: { regime: "technique"} }, amount: { label: "quantité" } }),
  suppressSymptom: nommerChamps(z.strictObject({
    op: z.literal('suppressSymptom'), symptom: ref(ouReserve(idDe('symptome', undefined, { nue: true }), ARG_TEMPLATE)),
    durationRounds: formulaSchema.optional(),
    /** FOH 48 l.23 */
    retourParPalier: z.literal(true).optional(),
  }).refine((o) => !o.retourParPalier || o.durationRounds !== undefined, { path: ['retourParPalier'], message: 'Un symptôme qui revient degré par degré se suspend un nombre de Rounds (durationRounds).' }), {
    op: { label: "opération" }, symptom: { label: "symptôme", texte: { regime: "technique" } },
    durationRounds: { label: 'durée en Rounds', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    retourParPalier: { label: 'revient d’un degré par Round' },
  }),
  /** FOH 48 l.29 */
  remedeDeMaladie: nommerChamps(z.strictObject({
    op: z.literal('remedeDeMaladie'), disease: ref('maladie'),
    evite: enumNomme({ prolongation: 'durer au-delà de sa Durée', suites: 'les suites de ses prolongations' }),
  }), { op: { label: "opération" }, disease: { label: "maladie", texte: { regime: "technique" } }, evite: { label: "épargne" } }),
  /** FOH 48 l.33 */
  muerLaMaladie: nommerChamps(z.strictObject({
    op: z.literal('muerLaMaladie'), disease: ref('maladie'), into: ref('maladie'),
  }), { op: { label: "opération" }, disease: { label: "maladie", texte: { regime: "technique" } }, into: { label: "devient", texte: { regime: "technique" } } }),
  giveTrapping: nommerChamps(avecApparenceDObjetDonne(affinerAvecCatalogues(z.strictObject({
    op: z.literal('giveTrapping'),
    apparence: ref('apparence').optional(),
    objet: objetDonneSpecialisableSchema.optional(),
    /** ADE II 04 l.41 */
    identified: z.literal(false).optional(),
    sortTire: sortTireSchema.optional(),
    cible: tableDeCiblesSchema.optional(),
    custom: z.string().optional(),
    count: formulaSchema.optional(),
    perSL: perSLSchema.optional(),
    /** Le nombre compte les unités d'une munition, et non ses lots (`packSize`). LSS 42 l.79 */
    aLUnite: z.literal(true).optional(),
    /** L'objet vient de la cible du Flow (`ItemInstance.provenance`). EDOC 13 l.493 */
    provenance: z.literal('target').optional(),
    /** Le nombre donné vaut ⌊(`count` + `perSL`) / `parTranche`⌋, 1 au moins. DSLF 121 l.15 ; MyEdO/game#7466 */
    parTranche: z.number().int().positive().optional(),
    price: nommerChamps(z.strictObject({ gold: formulaSchema, silver: formulaSchema, brass: formulaSchema }), { gold: { label: "couronnes d’or" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, silver: { label: "pistoles d’argent" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, brass: { label: "sous de cuivre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }).optional(),
    qualities: refs('quality').optional(),
    aComposer: z.union([
      variante('Objet du commerce sous un plafond, avec ses Atouts', nommerChamps(z.strictObject({ plafond: formuleSansActeurSchema }), { plafond: { label: "prix maximal en couronnes d’or" } })),
      // DSLF 040 l.11
      variante('Objet introuvable au marché, payé à la remise', nommerChamps(z.strictObject({ foisSonPrix: z.number().int().min(1) }), { foisSonPrix: { label: "multiple de son prix" } })),
    ]).optional(),
    aChoisir: z.literal(true).optional(),
    jusquAuTerme: z.literal(true).optional(),
    /** Une copie, que refuse le marchand dont c'est la marchandise (`refusDeLaReplique`). VDM 05 l.502-508 */
    replique: z.literal(true).optional(),
  }).refine((o) => !o.aChoisir || (!o.objet && o.custom === undefined && !o.aComposer), { path: ['aChoisir'], message: 'giveTrapping : l’objet à choisir se retient sous une option « parmi », la donnée n’en nomme aucun.' }).refine((o) => !o.aComposer || (!o.objet && o.custom === undefined && !o.qualities), { path: ['aComposer'], message: 'giveTrapping : l’objet à composer se choisit avec l’Activité, la donnée n’en nomme aucun.' }), (lire) => {
    const { specAuCatalogue } = lire.specialisations('trapping');
    const cat = lire.catalogueLu('trapping', 'obsessions.json', 'tables.json');
    return ({ objet, sortTire, cible }, ctx) => {
      if (!cible) return;
      if (!objet || objet.spec !== undefined || sortTire) {
        ctx.addIssue({ code: 'custom', path: ['cible'], message: 'La Cible tirée est la spécialisation d’un objet donné sans spécialisation ni Sort tiré.' });
        return;
      }
      const refuse = groupeTirableRefuse(cible.id, objet.id, specAuCatalogue, cat());
      if (refuse) ctx.addIssue({ code: 'custom', path: ['cible'], message: `Objet « ${objet.id} » : la table de Cibles « ${cible.id} » tire un Groupe absent de ses spécialisations (« ${refuse} »…).` });
    };
  })), { op: { label: "opération"  }, apparence: { label: "apparence" }, objet: { label: "objet" }, identified: { label: "identifié", hint: "Ne se pose qu’à « faux » : l’objet arrive non identifié" }, sortTire: { label: "Sort tiré que porte l’objet" }, cible: { label: "Cible tirée que porte l’objet" }, custom: { label: "profil personnalisé" , texte: { regime: "designation"} }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, perSL: { label: "par DR" }, aLUnite: { label: 'compté à l’unité' }, provenance: { label: "pris à la cible" }, parTranche: { label: "un objet par tranche de" }, price: { label: "prix" }, qualities: { label: "Atouts ajoutés" , texte: { regime: "technique"} }, aComposer: { label: "à composer avec l’Activité" }, aChoisir: { label: 'objet choisi sous une option' }, jusquAuTerme: { label: 'repris au terme de la Durée' }, replique: { label: 'une réplique qu’un artisan reconnaît' } }),
  /** L'auteur choisit un adversaire en vue, puis lesquels de ses invoqués de ce Sort l'attaquent (`crochetsDInvocation`) : `nombre` au
   *  plus, tous sans lui ; sur un autre que l'auteur, il est la cible. `uneFois` : l'attaque donnée, l'invoqué disparaît. LDB 49 l.85 ;
   *  LDB 50 l.43 ; ADE3 64 l.29 ; CRB 073 l.31 */
  donnerUnOrdre: nommerChamps(z.strictObject({ op: z.literal('donnerUnOrdre'), nombre: formuleSansTirageSchema.optional(), uneFois: z.literal(true).optional() }), {
    op: { label: 'opération' }, nombre: { label: 'invoqués au plus', hint: 'Absent : tous', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    uneFois: { label: 'disparaît, son attaque donnée' },
  }),
  /** `aDistance` : l'invocation se tient à tant de mètres du lanceur ; `envers` : l'état psychologique qu'elle éprouve envers
   *  lui ; la créature réservée est le Serviteur du dieu offensé (`GodData.serviteur`).
   *  `poste` : les invoqués sont des gens de ce poste de l'établissement du héros (`MarqueDeSorte.poste`), un de moins par
   *  homme qui y manque ; un mort en quitte le poste (`noyau/summonFlow.ts`). DSLF 059 l.33 ; DSLF 060 l.49 ;
   *  LDB 40 l.76, l.87, l.96 */
  summon: nommerChamps(affinerAvecCatalogues(z.strictObject({
    op: z.literal('summon'),
    creature: ref(ouReserve(idDe('creature'), enumNomme({ [SERVITEUR_DIVIN]: 'Serviteur de sa divinité' }))),
    count: formulaSchema,
    poste: nommerChamps(z.strictObject({ sorte: ref('serviceDeLieu'), id: z.string().min(1) }), { sorte: { label: 'sorte de l’établissement du héros' }, id: { label: 'poste', texte: { regime: 'technique' } } }).optional(),
    countPerSL: perSLEnFormuleSchema.optional(),
    /** LDB 50 l.94, l.106 */
    etats: refs('etat', { min: 1 }).optional(),
    /** Les Caractéristiques que la créature tient du lanceur, à la place des siennes. VDM 04 l.481 ; VDM 10 l.314, l.398 */
    caracteristiques: z.partialRecord(charKeySchema, formuleSansTirageSchema).optional(),
    /** VDM 08 l.447 */
    mouvement: z.literal(true).optional(),
    addTraits: listeSansCle(z.array(traitInvoqueSchema)).optional(),
    size: sizeCategorySchema.optional(),
    camp: campDeLInvocationSchema.optional(),
    /** `soi` : l'invoqué agit de lui-même (`Combatant.aiControlled`) ; absent, son camp dit qui le joue. PDTC 27 l.137 ; EDOC 13 l.443 */
    conduite: conduiteDuCombattantSchema.optional(),
    /** Ce qui retient la créature : `metres` au plus de sa place d'arrivée, du lanceur, ou du feu d'où elle sort. `sursis` : elle le
     *  passe, et il lui reste ces Rounds, comptés sur elle ; sans lui, elle ne le passe pas (`laisseDe`). `retour` : sa fin de Tour la
     *  ramène auprès du lanceur. RM 48 l.435 ; VDM 09 l.434 ; VDM 10 l.314, l.400 */
    laisse: nommerChamps(z.strictObject({
      metres: formuleSansTirageSchema,
      autour: enumNomme({ arrivee: 'sa place d’arrivée', lanceur: 'le lanceur', feu: 'le feu au contact du lanceur' }),
      sursis: formuleSansTirageSchema.optional(),
      retour: z.literal(true).optional(),
    }), {
      metres: { label: 'distance (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
      autour: { label: 'autour de' },
      sursis: { label: 'Rounds hors de sa distance', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
      retour: { label: 'ramenée au lanceur en fin de Tour' },
    }).optional(),
    /** VDM 11 l.504 ; VDM 04 l.481 */
    empoigne: z.literal(true).optional(),
    despawnIfCasterDown: z.boolean().optional(),
    aDistance: formulaSchema.optional(),
    envers: ref(idDe('psychology', undefined, { nue: true })).optional(),
    /** Elle surgit de la cible de l'op, que le lanceur soit là ou non. EDOC 13 l.443 */
    surLaCible: z.literal(true).optional(),
    /** Deux créatures de ce Sort n'attaquent pas la même cible dans un Round (`detourneDe`). VDM 10 l.400 */
    ciblesDistinctes: z.literal(true).optional(),
    /** Ses Traits sans effet le temps du Sort, qu'elle lui survit. EDOC 13 l.321 */
    traitsSuspendus: refs('trait', { min: 1 }).optional(),
    /** Elle ne repart pas avec le Sort. HEPG 46 l.173 */
    demeure: z.literal(true).optional(),
  }), (lire) => {
    const cat = lire.catalogueLu('serviceDeLieu');
    const ciblage = lireLesCiblesPsy(lire);
    return ({ poste, envers }, ctx) => {
      if (envers && !ciblage.varianteAdmise(envers.id, 'individu')) ctx.addIssue({ code: 'custom', path: ['envers'], message: `« ${envers.id} » ne vise pas un individu : voir ses « cibles » (psychology.json).` });
      if (poste && !entreeDe('lieuxServices', poste.sorte.id, cat())?.marques?.some((m) => m.id === poste.id && m.poste)) ctx.addIssue({ code: 'custom', path: ['poste', 'id'], message: `« ${poste.id} » n’est pas un poste de la sorte ${poste.sorte.id}.` });
    };
  }), { op: { label: "opération"  }, demeure: { label: 'reste après le Sort' }, aDistance: { label: "distance du lanceur en mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, envers: { label: "état psychologique envers le lanceur", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, creature: { label: "créature" }, poste: { label: "gens du poste" }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, countPerSL: { label: "nombre par DR" }, etats: { label: "États à l’arrivée", texte: { regime: "technique" } }, caracteristiques: { label: "Caractéristiques tirées du lanceur" }, mouvement: { label: "Mouvement du lanceur" }, addTraits: { label: "traits ajoutés" }, size: { label: "Taille"  }, camp: { label: "camp" }, conduite: { label: "conduite" }, laisse: { label: "distance à ne pas passer" }, empoigne: { label: "empoigner sa cible à l’arrivée" }, despawnIfCasterDown: { label: "disparaître avec le lanceur" }, surLaCible: { label: "surgit de la cible" }, ciblesDistinctes: { label: "une cible chacune dans le Round" }, traitsSuspendus: { label: "Traits suspendus le temps du sort", hint: "La créature reste une fois le sort achevé", texte: { regime: "technique" } } }),
  /** Le véhicule de l'auteur, ou la coque elle-même, avance de son allure, le long de son cap, ou joue le tracé que paie sa réserve
   *  (`avancerLaCoque`, `noyau/conduiteDeCoque.ts`) ; `vers` le vire et le mène jusqu'à la cible, `reste` finit cette avance : une
   *  manœuvre sur la route du véhicule les porte (`defs/maneuvers.ts`) ; `direction` le lance tout droit, de toute sa réserve, au
   *  cap de ce rang (1 : nord, puis dans le sens horaire). SWC 05 l.101-105, l.141 ; EW 17 l.20 ; EW 18 l.31-35 */
  avancerLaCoque: declarerPayload({
    op: z.literal('avancerLaCoque'),
    vers: reserve(enumNomme({ contact: 'au contact de la cible', flanc: 'au flanc de la cible' }).optional()),
    reste: reserve(z.literal(true).optional()),
    direction: formulaSchema.optional(),
  }, { op: { label: "opération" }, vers: { label: "jusqu’à" }, reste: { label: "finir l’avance commencée" }, direction: { label: "course folle : rang du cap", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } },
  z.refine((o) => [o.vers, o.reste, o.direction].filter((x) => x !== undefined).length <= 1, 'avancerLaCoque : « vers » commence une avance, « reste » la finit, « direction » la subit : un seul.')),
  /** L'auteur change à la conduite de son véhicule UNE chose parmi celles que l'op admet, ou, à `allure: 'changer'`, son cap et
   *  son allure ensemble (`conduire`, `noyau/conduiteDeCoque.ts`). SWC 05 l.105-111 */
  conduire: nommerChamps(z.strictObject({
    op: z.literal('conduire'),
    virage: z.union([z.literal(90), z.literal(180)]).optional(),
    allure: enumNomme({ accelerer: 'Accélérer', changer: 'La régler, en plus du cap' }).optional(),
    arret: z.literal(true).optional(),
    ecart: z.literal(true).optional(),
  }).refine((o) => o.virage !== undefined || o.allure !== undefined || !!o.arret || !!o.ecart, 'conduire : au moins un changement (« virage », « allure », « arret » ou « ecart »)'),
  { op: { label: "opération" }, virage: { label: "virage (degrés au plus)" }, allure: { label: "allure" }, arret: { label: "arrêt" }, ecart: { label: "écart" } }),
  /** Le véhicule de l'auteur, ou la coque elle-même, subit avec ceux qu'il porte une rangée de `problemes-vehicule.json`,
   *  nommée ou tirée (`subirUnProbleme`, `noyau/problemeDeVehicule.ts`). SWC 05 l.95, l.171-174 ; EDOC 07 l.253-264 */
  subirUnProbleme: nommerChamps(z.strictObject({
    op: z.literal('subirUnProbleme'),
    id: ref('problemeDeVehicule').optional(),
    tirage: z.literal(true).optional(),
    /** EDOC 07 l.284 */
    nonMaitrise: z.literal(true).optional(),
  }).refine((o) => (o.id === undefined) === !!o.tirage, 'subirUnProbleme : un problème nommé (« id ») ou tiré (« tirage »), l’un ou l’autre.')
    .refine((o) => !o.nonMaitrise || !!o.id, 'subirUnProbleme : « nonMaitrise » joue la suite d’un problème nommé (« id »).'),
  { op: { label: "opération" }, id: { label: "problème" }, tirage: { label: "tiré à la table" }, nonMaitrise: { label: "la suite, faute de reprise" } }),
  scheduleRespawn: nommerChamps(z.strictObject({
    op: z.literal('scheduleRespawn'),
    creature: ref(ouReserve(idDe('creature'), SELF_REF)),
    delayDays: formulaSchema.optional(),
    delayRounds: formulaSchema.optional(),
    count: formulaSchema.optional(),
    blessures: nommerChamps(z.strictObject({ de: deDeTirageSchema, desParDR: z.number().int().positive().optional() }), { de: { label: "dé" }, desParDR: { label: "dés en plus par DR" } }).optional(),
    /** Le feu qui tient la place jusqu'au retour : son `etat` prend qui s'y tient ou le traverse. SWC 06 l.89 */
    foyer: nommerChamps(z.strictObject({ radiusMeters: z.number().positive(), etat: ref('etat'), rendu: ref('rendu').optional() }), { radiusMeters: { label: "rayon (m)" }, etat: { label: "État infligé" }, rendu: { label: "rendu" } }).optional(),
    camp: campDeLInvocationSchema.optional(),
    cancelFlag: z.string().optional(),
  }).refine((o) => (o.delayDays === undefined) !== (o.delayRounds === undefined), { message: 'Le délai se dit en jours ou en Rounds, l’un des deux.' }).refine((o) => !o.foyer || o.delayRounds !== undefined, { path: ['foyer'], message: 'Un foyer brûle un délai en Rounds.' }), { op: { label: "opération"  }, creature: { label: "créature" }, delayDays: { label: "délai en jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, delayRounds: { label: "délai en Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, blessures: { label: "Blessures au retour" }, foyer: { label: "foyer jusqu’au retour" }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, camp: { label: "camp" }, cancelFlag: { label: "drapeau d’annulation" , texte: { regime: "technique"} } }),
  /** `entiere` : une Caractéristique que la forme n'a pas est nulle, et ses Compétences remplacent les Talents et Compétences
   *  du porteur (VDM 11 l.459). LDB 48 l.23-25 ; VDM 11 l.464-466 ; CRB 071 l.27 */
  polymorph: nommerChamps(z.strictObject({
    op: z.literal('polymorph'),
    creatures: refs('creature', { min: 1 }),
    remplace: z.array(charKeySchema).min(1),
    mouvement: z.literal(true).optional(),
    entiere: z.literal(true).optional(),
    sansTraits: listeSansCle(z.array(traitInstanceSchema).min(1)).optional(),
    facultatifs: nommerChamps(z.strictObject({ dr: z.number().int().min(1), sansTraits: listeSansCle(z.array(traitInstanceSchema).min(1)).optional() }), {
      dr: { label: "coût en DR" }, sansTraits: { label: "Traits exclus" },
    }).optional(),
  }), {
    op: { label: "opération"  }, creatures: { label: "formes", hint: "Le lanceur en choisit une", texte: { regime: "technique" } }, remplace: { label: "caractéristiques remplacées" }, mouvement: { label: "Mouvement remplacé" }, entiere: { label: "remplace le profil entier", hint: "Les Talents et les Compétences aussi" },
    sansTraits: { label: "Traits exclus" }, facultatifs: { label: "Traits facultatifs", hint: "Chacun se prend une fois, au prix de Surincantation" },
  }),
  testMod: declarerPayload({
    op: z.literal('testMod'),
    amount: formulaSchema,
    perSL: perSLSchema.optional(),
    characteristic: charKeySchema.optional(),
    movementOnly: z.boolean().optional(),
    sense: senseSchema.optional(),
    diseases: refs('maladie').optional(),
    skills: listeSansCle(z.array(ref(ouReserve(idDe('skill'), ARG_TEMPLATE)))).optional(),
    exceptSkills: listeSansCle(z.array(ref('skill'))).optional(),
    attaque: porteeDAssautSchema.optional(),
    unite: enumNomme({ dr: 'en DR', desavantage: 'en Désavantage', avantage: 'en Avantage', /** ADE II 04 l.160 */ cran: 'en crans de Difficulté' }).optional(),
    /** La Difficulté que ses crans ne passent pas (`cransPassifs`). ISS 15 l.19 */
    jusqua: difficultySchema.optional(),
    /** Le Sort dissipé vise le porteur. VDM 05 l.269 */
    siVise: z.literal(true).optional(),
    duBras: z.literal(true).optional(),
    weaponHand: mainSchema.optional(),
    contexte: contexteDeTestSchema.optional(),
    psych: refs('psychology', { min: 1 }).optional(),
    /** Les Tests envers un membre de l'un de ces groupes : l'interlocuteur du Test (`vsGroups`), ou sous le contexte
     *  `psych` la source du Trait Psychologique (`psychGroups`). DSLF 060 l.49 ; GMB 23 l.23 */
    groupes: refs('groupe', { min: 1, sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    /** Les Tests qui résistent à cette menace (`FlowTest.menace`). MSRC 04 l.128 ; RM 48 l.183 */
    menace: z.lazy(() => menaceSchema).optional(),
    /** Le terrain où il vaut, réservé au passif d'un Trait : celui de l'op, ou celui que nomme l'argument de l'instance
     *  (`choix`, `traitPassiveMods`). CRB 115 l.292 */
    terrain: reserve(z.union([
      variante('Un terrain', ref('terrainDElection')),
      variante('Celui de l’argument du Trait', terrainDeLArgument),
    ]).optional()),
    /** Ceux des adversaires en présence à l'événement, figés en `groupes` (`figerLEvenement`). GMB 23 l.23 */
    groupesAdverses: reserve(z.literal(true).optional()),
    /** Les incantations dans l'un de ces Domaines (`domaineDuLancement`), ou les dissipations d'un Sort de l'un d'eux
     *  (`domaineAssocie`). HEPG 16 l.42 ; VDM 04 l.416 */
    domains: z.array(ouReserve(idDe('domain'), ARG_TEMPLATE)).min(1).optional(),
    /** Tout Test hors de ce contexte. HEPG 16 l.42 */
    saufContexte: contexteDeTestSchema.optional(),
    /** La Condition jugée au Test, sur le testeur et l'autre partie (`contexteDuTesteur`, `engine/skills.ts`). VDM 08 l.548 ;
     *  ADE3 34 l.55 */
    quand: z.lazy((): z.ZodType<ConditionDuTest> => conditionDuTestSchema).optional(),
    /** Il s'éteint au premier Test de sa portée que son porteur jette (`prochainsConsommes`), ou à celui où il le joue
     *  (`modificateurAuChoix`, `engine/conditions.ts`).
     *  VDM 05 l.435 ; VDM 07 l.341, l.439 */
    usage: usageDeTestModSchema.optional(),
    /** Les DR d'un Test réussi seulement. ADE3 34 l.55 */
    surReussite: z.literal(true).optional(),
    /** L'effet durable qui le porte : une seule pose à la fois. MSRC 04 l.211 */
    effet: effetDurableSchema.optional(),
    durationMinutes: formulaSchema.optional(),
    durationDays: formulaSchema.optional(),
    ...champsDuModExecute,
    ...CHAMPS_D_ECHEANCE,
  }, { ...META_D_ECHEANCE, durationMinutes: { label: 'durée en minutes', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, contexte: { label: "contexte du Test", hint: "Absent : tout Test" }, siVise: { label: "contre un Sort qui vise le porteur" }, surReussite: { label: 'sur un Test réussi seulement' }, psych: { label: "Traits Psychologiques résistés", hint: "Absent : tout Trait Psychologique", texte: { regime: "technique" } }, op: { label: "opération"  }, amount: { label: "quantité", texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, characteristic: { label: "caractéristique" }, movementOnly: { label: "Mouvement uniquement" }, perSL: { label: "par DR" }, sense: { label: "sens"  }, diseases: { label: "maladies" , texte: { regime: "technique"} }, skills: { label: "Compétences visées" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} }, exceptSkills: { label: "Compétences exclues" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} }, attaque: { label: "Tests d’attaque seuls" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, jusqua: { label: "sans dépasser la Difficulté" }, terrain: { label: "dans le terrain" }, groupes: { label: "envers les groupes", texte: { regime: "technique" } }, groupesAdverses: { label: "envers les Groupes des adversaires en présence" }, domains: { label: "Domaines du lancement", hint: "Absents : tout Domaine", texte: { regime: "technique" } }, saufContexte: { label: "sauf dans le contexte", hint: "Exclusif du contexte" }, menace: { label: "menace résistée", hint: "Absente : tout Test", texte: { regime: "technique" } }, quand: { label: "quand", hint: "Absent : à tout Test de sa portée" }, usage: { label: "usage", hint: "Absent : à chaque Test de sa portée" }, effet: { label: "effet durable" }, durationDays: { label: "durée en jours", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' }, duBras: { label: "Tests du bras" }, weaponHand: { label: "main de l’arme"  } }, verifierLeModDeTest),
  incomingAttackMod: nommerChamps(z.strictObject({
    op: z.literal('incomingAttackMod'),
    mode: porteeDAssautSchema,
    amount: z.number(),
    unite: enumNomme({ dr: 'en DR', avantage: 'en Avantage', /** DPG 34 l.343 */ desavantage: 'en Désavantage' }).optional(),
    flankRear: z.boolean().optional(),
    rangee: enumNomme({ couvert: 'couvert de la cible' }).optional(),
    saufAttaquant: refDEtatSchema.optional(),
    /** HEPG 42 l.69 */
    bouclierSansEffet: z.literal(true).optional(),
    localisationAuChoix: z.literal(true).optional(),
    /** CRB 041 l.25 ; LRCC 23 l.279 */
    vs: enumNomme({ source: 'la source de l’affliction', adverseDuDehors: 'un adversaire que la même zone ne couvre pas' }).optional(),
    /** VDM 07 l.439 */
    usage: usageDeModificateurSchema.optional(),
    /** DPG 34 l.231 */
    incantation: z.literal(true).optional(),
    ...champsDuMilieu,
  }), { ...META_DU_MILIEU, op: { label: "opération" }, mode: { label: "portée de l’assaut" }, amount: { label: "quantité" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, flankRear: { label: "par le flanc ou par derrière" }, rangee: { label: "rangée de la table d’attaque", hint: "Comptée une fois avec la même rangée du Test" }, saufAttaquant: { label: "sauf contre un attaquant qui porte" }, bouclierSansEffet: { label: "bouclier de la cible sans effet", hint: "Il oppose encore l’attaque, sans PA ni Défensive" }, localisationAuChoix: { label: "Localisation au choix de l’attaquant", hint: "Sans la pénalité d’une Localisation visée" }, vs: { label: "attaquant admis", hint: "Absent : tout attaquant" }, usage: { label: "usage", hint: "Absent : à chaque attaque" }, incantation: { label: "au Test d’Incantation aussi", hint: "Celui d’un Sort qui vise le porteur" } }),
  incomingTestMod: nommerChamps(z.strictObject({
    op: z.literal('incomingTestMod'),
    skills: listeSansCle(z.array(refOuSpec('skill')).min(1)).optional(),
    amount: z.number(),
    unite: enumNomme({ dr: 'en DR' }).optional(),
    contexte: contexteDeTestSchema.optional(),
    ...champsDuMilieu,
  }), { ...META_DU_MILIEU, op: { label: "opération" }, skills: { label: "Compétences de l’adversaire", hint: "Absentes : tout Test" }, amount: { label: "quantité" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, contexte: { label: "contexte du Test", hint: "Absent : tout Test" } }),
  castWard: nommerChamps(z.strictObject({
    op: z.literal('castWard'),
    radius: formulaSchema,
    mod: z.number(),
    /** Les seuls Sorts que la garde gêne. HEPG 37 l.71 */
    sorts: refs('spell', { min: 1 }).optional(),
    perSL: formuleParDRSchema.optional(),
  }), { op: { label: "opération" }, radius: { label: "rayon" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, mod: { label: "modificateur" }, sorts: { label: "Sorts gênés", hint: "Absent : tous", texte: { regime: "technique" } }, perSL: { label: "rayon par DR" } }),
  /** Un phénomène arcanique posé, ou ceux dont le bonus d'Incantation et de Focalisation est neutralisé : pour les Tests du
   *  porteur, ou `auLieu` pour ceux de quiconque s'y trouve. HEPG 42 l.51-53, l.81 ; TOS 27 l.44 */
  phenomene: nommerChamps(z.strictObject({
    op: z.literal('phenomene'),
    pose: ref('phenomeneArcanique', {
      dr: nommerNoeud(formulaSchema.optional(), { nom: 'DR retenu' }),
      winds: nommerNoeud(refs('domain', { min: 1 }).optional(), { nom: 'Vents du phénomène', texte: { regime: 'technique' } }),
    }).optional(),
    neutralise: refs('phenomeneArcanique', { min: 1 }).optional(),
    auLieu: z.literal(true).optional(),
    durationRounds: formulaSchema.optional(),
  }).refine((o) => (o.pose === undefined) !== (o.neutralise === undefined), 'pose un phénomène, ou en neutralise'), {
    op: { label: "opération" }, pose: { label: "phénomène posé" }, neutralise: { label: "phénomènes neutralisés", texte: { regime: "technique" } },
    auLieu: { label: "pour tout le lieu", hint: "Absent : pour les Tests de son porteur" }, durationRounds: META_D_ECHEANCE.durationRounds,
  }),
  incomingAdvantage: nommerChamps(z.strictObject({
    op: z.literal('incomingAdvantage'),
    mode: porteeDAssautSchema,
    amount: z.number(),
  }), { op: { label: "opération" }, mode: { label: "portée de l’assaut" }, amount: { label: "quantité" } }),
};

/** Une op lue pour ses renvois de table : `rollTable` à table référencée, ou à rangées en ligne. */
type OpARenvois = { op: string; table?: { id: string }; entries?: readonly { ops: readonly OpARenvois[] }[] };
/** Les tables que renvoient les `rollTable` des ops `ops`, rangées en ligne comprises. */
const renvoisDesOps = (ops: readonly OpARenvois[]): string[] =>
  ops.flatMap((o) => (o.op !== 'rollTable' ? [] : o.table ? [o.table.id] : renvoisDesOps((o.entries ?? []).flatMap((r) => r.ops))));
/** Le tirage de la table `depart` ne finit-il jamais ? Une table finit quand l'une de ses rangées ne renvoie (`rollTable`)
 *  qu'à des tables qui finissent, une rangée sans renvoi comprise ; une relance sur la table même finit donc dès qu'une
 *  autre rangée s'arrête. Le tirage ne finit pas quand une table qu'il atteint ne finit pas ; une table absente, que la
 *  référence refuse, n'en décide pas. #6551 */
function neFinitPas(depart: string, cat: Catalogue): boolean {
  const atteintes = new Map<string, string[][]>();
  const pile = [depart];
  while (pile.length) {
    const id = pile.pop()!;
    if (atteintes.has(id)) continue;
    const table = entreeDe('effectTables', id, cat);
    const rangees = table ? table.entries.map((r) => renvoisDesOps(r.ops as readonly OpARenvois[])) : [[]];
    atteintes.set(id, rangees);
    pile.push(...rangees.flat());
  }
  const finissent = new Set<string>();
  for (let change = true; change;) {
    change = false;
    for (const [id, rangees] of atteintes) {
      if (!finissent.has(id) && rangees.some((renvois) => renvois.every((cible) => finissent.has(cible)))) {
        finissent.add(id);
        change = true;
      }
    }
  }
  return [...atteintes.keys()].some((id) => !finissent.has(id));
}

/** Ce que le DR du Test ajoute au dé d'un tirage : l'ampleur d'un DR négatif, ou le DR signé. RM 48 l.433 */
const drAjouteSchema = enumNomme({ negatif: 'l’ampleur d’un DR négatif', signe: 'le DR, en plus ou en moins' });

const tableDeTirageReferencee = nommerChamps(affinerAvecCatalogues(z.strictObject({
  ...nomDOpRollTable,
  mod: z.number().optional(),
  drAjoute: drAjouteSchema.optional(),
  extraRollsPerStep: z.number().optional(),
  table: ref('table', undefined, 'tiree'),
  memoriser: enumNomme({ destinee: 'Destinée' }).optional(),
  /** Le dé tombé se divise, arrondi au supérieur, avant le modificateur. ADE II 04 l.293 */
  diviseur: z.number().int().min(2).optional(),
  sansMunitions: z.literal(true).optional(),
  /** Les objets que donne le tirage arrivent non identifiés. ADE II 04 l.41, l.154 */
  nonIdentifie: z.literal(true).optional(),
  /** Un tirage tombé sur l'une des `rangees` se rejoue une fois, son modificateur augmenté de `mod`, ADE II 04 l.112 ; ou
   *  `auChoix` : qui le subit peut rejouer tout tirage une fois, le second tient, DSLF 022 l.5 */
  relance: z.union([
    nommerNoeud(nommerChamps(z.strictObject({ rangees: z.array(z.string()).min(1), mod: z.number() }), { rangees: { label: 'rangées relancées', texte: { regime: 'technique' } }, mod: { label: 'modificateur ajouté' } }), { label: 'sur des rangées' }),
    nommerNoeud(nommerChamps(z.strictObject({ auChoix: z.literal(true) }), { auChoix: { label: 'au choix' } }), { label: 'au choix' }),
  ]).optional(),
}), (lire) => {
  const catalogue = lire.catalogueLu('table');
  return (o, ctx) => {
    const table = entreeDe('effectTables', o.table.id, catalogue());
    if (!table) return;
    // #5650
    if (table.entries.some((r) => r.consequence !== undefined || r.ops.some(estOpDuMonde))) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: '« rollTable » ne joue que les opérations de ses rangées : cette table porte une op du monde ou une conséquence.',
    });
    if (neFinitPas(o.table.id, catalogue())) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: '« rollTable » renvoie à une table dont aucune rangée n’arrête les renvois : le tirage ne finirait pas.',
    });
    if (o.memoriser && !issueDeTable(table)) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: 'La mémorisation exige une table avec un enjeu et des rangées identifiées.',
    });
    if (o.relance && 'rangees' in o.relance && !issueDeTable(table)) ctx.addIssue({
      code: 'custom', path: ['table', 'id'], message: 'La relance exige une table avec un enjeu et des rangées identifiées.',
    });
    for (const [i, id] of (o.relance && 'rangees' in o.relance ? o.relance.rangees : []).entries()) if (!table.entries.some((r) => r.id === id)) ctx.addIssue({
      code: 'custom', path: ['relance', 'rangees', i], message: `La table « ${o.table.id} » n’a pas de rangée « ${id} ».`,
    });
  };
}), {
  op: { label: 'opération' },
  mod: { label: 'modificateur' },
  drAjoute: { label: 'DR ajouté au dé' },
  extraRollsPerStep: { label: 'jets supplémentaires par cran' },
  table: { label: 'table', texte: { regime: 'technique' } },
  memoriser: { label: 'Mémoriser le résultat' },
  diviseur: { label: 'diviseur du dé' },
  sansMunitions: { label: 'Sans les munitions' },
  nonIdentifie: { label: 'objets non identifiés' },
  relance: { label: 'relance' },
});

/** Champs communs aux deux registres de l'arme invoquée (op `grantWeapon`), neufs à chaque registre, sauf son nom d'op. */
const champsDeLArmeInvoquee = () => ({
  ...nomDOpGrantWeapon,
  damage: formulaSchema,
  damagePlus: z.number().optional(),
  plusBF: z.boolean().optional(),
  qualities: refs('quality').optional(),
  hands: z.union([z.literal(1), z.literal(2)]).optional(),
  teinte: ref('material', undefined, 'objet').optional(),
  form: objetDonneSchema.optional(),
});
const metaDeLArmeInvoquee = { op: { label: "opération"  }, damage: { label: "dégâts" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, damagePlus: { label: "dégâts supplémentaires" }, plusBF: { label: "ajouter le Bonus de Force" }, qualities: { label: "qualités" , texte: { regime: "technique"} }, subType: { label: "sous-type" , texte: { regime: "technique"} }, hands: { label: "mains" }, onHitEffects: { label: "à la touche" }, teinte: { label: "teinte" }, form: { label: "forme" , texte: { regime: "technique"} } } as const;

/** La forme fixe de campagne d'une arme invoquée doit déclarer une forme, et exclut le choix de la forme. */
const controleDeLaFormeInvoquee: ControleSousPortee = (valeur, entree) => {
  if (!estObjet(valeur.form) || typeof valeur.form.id !== 'string') return [];
  const modele = entree(valeur.form.id);
  if (!estObjet(modele)) return [];
  if (valeur.chooseForm === true) return [{ path: ['form', 'id'], message: 'Une forme fixe de campagne est incompatible avec le choix de la forme.' }];
  return estObjet(modele.shape) ? [] : [{ path: ['form', 'id'], message: 'L’objet de campagne choisi doit déclarer une forme.' }];
};

/** Refuse les rangées en ligne qui ne couvrent pas d'un seul tenant leur dé, décalé de `mod` ; les DR négatifs ajoutés
 *  (`drAjoute`) et le Péché portent la dernière au-delà de ses faces. */
const exigerLaCouvertureDuDe = ({ die, mod: modifie = 0, drAjoute, entries }: { die: DiceSpec; mod?: z.output<typeof nombreOuPecheSchema>; drAjoute?: z.infer<typeof drAjouteSchema>; entries: { min: number; max: number }[] }, ctx: z.RefinementCtx): void => {
  const de = deDuParse({ die });
  if (!de) return;
  const mod = typeof modifie === 'number' ? modifie : 0;
  const faces = facesDuDe(de) + mod;
  const ecarts = ecartsDeCouverture(entries, totalDuDe(de, de.n) + mod, drAjoute === 'negatif' || typeof modifie !== 'number' ? Math.max(faces, ...entries.map((r) => r.max)) : faces, (r) => `la rangée ${r.min}–${r.max}`);
  if (ecarts.length) ctx.addIssue({ code: 'custom', path: ['entries'], message: `Les rangées ne couvrent pas le ${formatDice(die)} d'un seul tenant : ${ecarts.join(' ; ')}.` });
};

/** L'op `rollTable`, ses rangées en ligne d'ops `opDeRangee`. */
const rollTableDe = <O,>(opDeRangee: z.ZodType<O>) => z.union([
    marquerProduit(nommerChamps(z.strictObject({
      ...nomDOpRollTable,
      die: deDeTirageSchema,
      mod: nombreOuPecheSchema.optional(),
      drAjoute: drAjouteSchema.optional(),
      extraRollsPerStep: z.number().optional(),
      entries: z.array(marquerProduit(nommerChamps(z.strictObject({ min: z.number(), max: z.number(), ops: executeesDe(opDeRangee) }), { min: { label: "minimum" }, max: { label: "maximum" }, ops: { label: "opérations" } }), 'declarationsDOpsRecursives', 'rollTable.entries[]')),
    }).superRefine(exigerLaCouvertureDuDe), { op: { label: "opération"  }, die: { label: "dé de tirage" , texte: { regime: "technique"} }, mod: { label: "modificateur" }, drAjoute: { label: "DR ajouté au dé" }, extraRollsPerStep: { label: "jets supplémentaires par cran" }, entries: { label: "rangées" } }), 'declarationsDOpsRecursives', 'rollTable.inline'),
    tableDeTirageReferencee,
  ], {
    error: (iss) => brancheDeRollTable(iss.input) === undefined
      ? 'table EXCLUSIVE : « entries » (rangées inline) OU « table » (tables.json) — exactement une des deux.'
      : messageDeFormes(iss),
  }).register(diagnosticsDeCharge, { branche: brancheDeRollTable });

/** L'op `effetsDeclenches`, ses effets déclenchés `declenche`. */
const effetsDeclenchesDe = <D,>(declenche: z.ZodType<D>) => marquerProduit(nommerChamps(z.strictObject({ op: z.literal('effetsDeclenches'), effects: z.array(declenche).min(1), effet: effetDurableSchema.optional(), commeLEffet: effetDurableSchema.optional(), durationRounds: formulaSchema.optional(), durationHours: formulaSchema.optional(), jusquALaFinDuTourDuPorteur: z.literal(true).optional(), sansEcheance: z.literal(true).optional(), degatsParRound: z.number().int().min(1).optional(), ...champDEcheanceEnPenitences, ...champsDuModExecute })
  .refine((o) => [o.durationRounds, o.durationHours, o.jusquALaFinDuTourDuPorteur, o.sansEcheance, o.penitences, o.pourLaProchaineAventure].filter((e) => e !== undefined).length <= 1, { path: ['sansEcheance'], message: 'Des effets déclenchés portent une seule échéance.' }), { op: { label: "opération" }, effects: { label: "effets déclenchés" }, effet: { label: "effet durable" }, commeLEffet: { label: "au Sort et à l’échéance de" }, durationRounds: META_D_ECHEANCE.durationRounds, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, jusquALaFinDuTourDuPorteur: { label: "Jusqu’à la fin du Tour du porteur" }, sansEcheance: { label: "jusqu’à ce qu’on les lève" }, degatsParRound: { label: "Dégâts de plus à chaque Round écoulé" }, ...metaDEcheanceEnPenitences, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }), 'declarationsDOpsRecursives', 'effetsDeclenches');

/** L'op `delayed`, ses ops différées `opsDifferees`, programmées en feuille de scène (`scheduleDelayedOps`) ; `interruptible` : un
 *  combat, une Blessure ou un départ, du lanceur ou de la cible, les perd (`ScheduledEffect.interruptible`). LDB 43 l.20 */
const delayedDe = <O,>(opsDifferees: z.ZodType<O>) => marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('delayed'),
    afterMinutes: formulaSchema.optional(),
    afterHours: formulaSchema.optional(),
    afterDays: formulaSchema.optional(),
    forMinutes: formulaSchema.optional(),
    forHours: formulaSchema.optional(),
    forDays: formulaSchema.optional(),
    interruptible: z.literal(true).optional(),
    ops: executeesDe(opsDifferees),
  }), { op: { label: "opération"  }, afterMinutes: { label: "délai en minutes" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, afterHours: { label: "délai en heures" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, afterDays: { label: "délai en jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, forMinutes: { label: "durée en minutes" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, forHours: { label: "durée en heures" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, forDays: { label: "durée en jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, interruptible: { label: "rompu par un combat, une Blessure ou un départ" }, ops: { label: "opérations" } }), 'declarationsDOpsRecursives', 'delayed');

/** Les charges dont le schéma appelle une racine mécanique. Le lien est fermé à la famille générale. */
const declarationsDOpsRecursives = <O, V, P, F, D, FS>(liens: LiensChampsDOps<O, V, P, F, D, FS>) => ({
  aggravateSymptom: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('aggravateSymptom'),
    disease: ref('maladie').optional(),
    symptom: ref('symptome'),
    severity: symptomSeveritySchema,
    otherwise: executeesDe(liens.op()).optional(),
  }), { op: { label: "opération"  }, disease: { label: "maladie", hint: "Absente : la maladie qui porte le symptôme", texte: { regime: "technique"} }, symptom: { label: "symptôme" , texte: { regime: "technique"} }, severity: { label: "gravité"  }, otherwise: { label: "sinon" } }), 'declarationsDOpsRecursives', 'aggravateSymptom'),
  attenuateSymptom: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('attenuateSymptom'),
    disease: ref('maladie'),
    symptom: ref('symptome'),
    otherwise: executeesDe(liens.op()).optional(),
  }), { op: { label: "opération"  }, disease: { label: "maladie", texte: { regime: "technique"} }, symptom: { label: "symptôme" , texte: { regime: "technique"} }, otherwise: { label: "sinon" } }), 'declarationsDOpsRecursives', 'attenuateSymptom'),
  /** `infestation` — MDG 15 l.145, l.149 ; MDG 14 l.98-104 */
  infestation: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('infestation'),
    test: z.lazy(() => testFixeDEquipageSchema),
    ...cibleEtendueSchema.shape,
    chaqueNuit: liens.flowJoueEnScene(),
    /** MDG 15 l.145, l.149 */
    surDRNegatif: liens.flowJoueEnScene().optional(),
  }), { op: { label: "opération"  }, test: { label: "Test d’équipage" }, ...metaDesChamps(cibleEtendueSchema, { exigees: true }), chaqueNuit: { label: "chaque nuit" }, surDRNegatif: { label: "sur une étape à DR négatif" } }), 'declarationsDOpsRecursives', 'infestation'),
  /** `combatEnMer` — MDG 15 l.136, l.138, l.146 */
  combatEnMer: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('combatEnMer'),
    adversaire: ref('creature', {
      nombre: nombreDHommesSchema,
      optionals: nommerNoeud(listeSansCle(z.array(traitInstanceSchema).min(1)).optional(), { nom: 'Traits facultatifs' }),
    }),
    repousseAPct: z.number().int().min(1).max(99).optional(),
    victoire: liens.flowJoueEnScene().optional(),
  }), { op: { label: "opération"  }, adversaire: { label: "adversaire" }, repousseAPct: { label: "repoussé à (% des Blessures)" }, victoire: { label: "sur la victoire" } }), 'declarationsDOpsRecursives', 'combatEnMer'),
  /** Le groupe fuit `nombre` poursuivants à pied sur la route du trajet terrestre en cours (`startGroundPursuit`) ; ceux
   *  qu'ils rattrapent tombent dans l'embuscade de la route, à défaut `rattrape` se joue à chacun, son porteur. LSS 35 l.77 ; LDB 15 l.88-94 */
  poursuiteDeRoute: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('poursuiteDeRoute'),
    distance: z.number().int().min(1),
    perSL: perSLSchema.optional(),
    competence: refOuSpec('skill'),
    poursuivants: ref('creature', { nombre: nommerNoeud(z.number().int().min(1), { nom: 'effectif' }) }),
    rattrape: liens.flowJoueEnScene(),
  }), { op: { label: "opération" }, distance: { label: "Distance de départ" }, perSL: { label: "Distance par DR" }, competence: { label: "Compétence de la course" }, poursuivants: { label: "poursuivants" }, rattrape: { label: "à chaque rattrapé, sans embuscade sur la route" } }), 'declarationsDOpsRecursives', 'poursuiteDeRoute'),
  /** `navireHostile` — MDG 15 l.142, l.148 ; `tributLivre` : MDG 14 l.170 */
  navireHostile: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('navireHostile'),
    navire: ref('vehicle'),
    equipage: troupeDeCreaturesSchema,
    chef: ref('creature').optional(),
    grandsCanons: z.number().int().min(1).optional(),
    exigence: z.literal('fouille').optional(),
    tributLivre: liens.flowJoueEnScene().optional(),
  }), { op: { label: "opération"  }, navire: { label: "navire" , texte: { regime: "technique"} }, equipage: { label: "équipage" }, chef: { label: "chef" , texte: { regime: "technique"} }, grandsCanons: { label: "grands canons" }, exigence: { label: "exigence" }, tributLivre: { label: "sur le tribut livré" } }), 'declarationsDOpsRecursives', 'navireHostile'),
  /** LDB 09 l.475 ; CRB 028 l.212 ; `ivre` : CRB 031 l.89, l.98 ; `reussi` : CRB 028 l.212-214 ; `boissons` : LSS 42 l.52-73 ; `table`, tirée à la place du
   *  Tableau d'Ivresse : HEPG 09 l.139 */
  intoxicate: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('intoxicate'),
    tantQuIvre: executeesDe(liens.op()).optional(),
    ivre: z.literal(true).optional(),
    table: ref('table', undefined, 'tiree').optional(),
    reussi: z.literal(true).optional(),
    boissons: refs('quality', { min: 1 }).optional(),
    durationMinutes: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
    ...champDuDebutDAventure,
  }).refine((o) => o.ivre || (o.durationMinutes === undefined && o.durationHours === undefined), { message: 'une durée d’`intoxicate` borne son Ivre d’emblée (`ivre`)' })
    .refine((o) => !(o.ivre && o.reussi), { message: 'un Ivre d’emblée (`ivre`) ne suit aucun Test d’alcool (`reussi`)', path: ['reussi'] }), { op: { label: "opération"  }, tantQuIvre: { label: "tant qu’ivre" }, table: { label: "tableau tiré", hint: "Absent : le Tableau d’Ivresse", texte: { regime: "technique" } }, ivre: { label: "Ivre d’emblée, sans Test d’alcool" }, ...metaDuDebutDAventure, reussi: { label: "verre bu au Test d’alcool réussi" }, boissons: { label: "particularités de la boisson", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, durationMinutes: { label: "durée en minutes", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, durationHours: { label: "durée en heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }), 'declarationsDOpsRecursives', 'intoxicate'),
  transform: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('transform'),
    tag: z.string(),
    ops: executeesDe(liens.op()),
    creature: ref('creature').optional(),
  }), { op: { label: "opération"  }, tag: { label: "marque" , texte: { regime: "technique"} }, ops: { label: "opérations" }, creature: { label: "forme transformée" , texte: { regime: "technique"} } }), 'declarationsDOpsRecursives', 'transform'),
  /** Table en ligne ou référencée. Une table référencée dont l'enjeu et toutes les rangées sont identifiés passe par la porte. */
  rollTable: rollTableDe(liens.op()),
  perRound: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('perRound'), ops: executeesDe(liens.op()) }).superRefine(refusDuDRPerduAuRound('ops')).superRefine((v, ctx) => refuserLesDes(v.ops, ctx, 'ops')), { op: { label: "opération"  }, ops: { label: "opérations" } }), 'declarationsDOpsRecursives', 'perRound'),
  /** Le Flow que joue la fin d'un effet : au terme de la durée du contexte, ou de `durationRounds` Rounds ; `effet` : l'effet
   *  durable qui le porte, que `leverLEffetDurable` lève avant ce terme, une seule pose à la fois ; `surDissipation` : à la
   *  seule Dissipation du Sort. LDB 16 l.74 ; LDB 48 l.649 */
  atExpiry: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('atExpiry'), flow: liens.flowDuWalker(), durationRounds: formulaSchema.optional(), effet: effetDurableSchema.optional(), surDissipation: z.literal(true).optional() }).refine((o) => !(o.surDissipation && o.durationRounds !== undefined), { path: ['durationRounds'], message: 'Une fin de dissipation n’a pas d’échéance.' }).superRefine((v, ctx) => refuserLesLecturesDuDR(ctx, 'flow', v.flow)), { op: { label: "opération" }, flow: { label: "à l’expiration" }, durationRounds: META_D_ECHEANCE.durationRounds, effet: { label: "effet durable" }, surDissipation: { label: "seulement s’il est dissipé" } }), 'declarationsDOpsRecursives', 'atExpiry'),
  /** Le geste que l'effet offre à son porteur tant qu'il dure : `flow`, joué à son gré pour sa part du tour (`cout`, l'Action à
   *  défaut), sur lui-même ou sur l'adversaire en vue qu'il choisit (`viseUnAdversaire`), ou l'être en vue, parmi ceux que retient `parmi`, une fois par heure chacun (`viseUnEtre`) ; résolu, il ne se rejoue pas pendant
   *  `minutes`, que dure ce qu'il pose. Rien de ce qu'il pose ne survit à l'effet ; `cumul` : le Test du geste est étendu, en
   *  combat pour sa part du tour, hors combat pour ses `minutes` ; son DR s'ajoute au total que garde l'effet, et le total qui atteint `cible`, tirée à la
   *  pose, joue `atteint` et ferme le geste (RM 48 l.83) ; `effet` : l'effet durable que `leverLEffetDurable` lève ;
   *  `sequelle` : il ne s'offre qu'à qui la porte. MSRC 04 l.211 ; ZI 13 l.973 ; LDB 47 l.192 ; LDB 48 l.100 ; VDM 10 l.398 ; PDTC 27 l.234. Porté par une coque, il s'offre à son équipage, une fois par Round. MDG 02 l.205 */
  gesteOffert: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('gesteOffert'), flow: liens.flowDuWalker(), cout: coutDuGesteOffertSchema.optional(), viseUnAdversaire: z.literal(true).optional(), viseUnEtre: z.literal(true).optional(), parmi: z.lazy(() => conditionSchema).optional(),
    minutes: z.number().int().positive().optional(), sansEcheance: z.literal(true).optional(), sequelle: ref('trauma').optional(),
    cumul: marquerProduit(nommerChamps(z.strictObject({ cible: formulaSchema, atteint: liens.flowDuWalker() }), { cible: { label: "DR à atteindre", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, atteint: { label: "une fois atteint" } }), 'declarationsDOpsRecursives', 'gesteOffert.cumul').optional(),
    durationRounds: formulaSchema.optional(), effet: effetDurableSchema.optional(),
  }).refine((o) => !(o.sansEcheance && o.durationRounds !== undefined), { path: ['durationRounds'], message: 'Un geste offert a une seule échéance.' })
    .refine((o) => !(o.viseUnEtre && o.viseUnAdversaire) && (!o.parmi || o.viseUnEtre), { path: ['parmi'], message: 'Un geste offert vise un adversaire ou un être en vue, et `parmi` retient ces êtres.' })
    .refine((o) => !o.cumul || (!o.viseUnAdversaire && flowHasTest(o.flow as Flow)), { path: ['cumul'], message: 'Le cumul d’un geste offert exige un Test et aucun adversaire.' }).superRefine((v, ctx) => refuserLesLecturesDuDR(ctx, 'flow', v.flow)), {
    op: { label: "opération" }, flow: { label: "geste offert" }, cout: { label: "part du tour", hint: "Vide : l’Action" },
    viseUnAdversaire: { label: "vise un adversaire", hint: "Le porteur choisit l’adversaire en vue qui le subit" }, viseUnEtre: { label: "vise un être en vue", hint: "De l’un ou l’autre camp, une fois par heure chacun" }, parmi: { label: "seulement si", hint: "Jugée sur chaque être en vue" },
    minutes: { label: "durée en minutes", hint: "Durée de ce qu’il pose, pendant laquelle il ne se rejoue pas" }, sansEcheance: { label: "à volonté", hint: "Ouvert tant que dure l’effet, et rejoué aussitôt" }, sequelle: { label: "tant qu’il garde la séquelle" },
    cumul: { label: "Test étendu", hint: "Les DR de chaque geste s’ajoutent jusqu’à la cible ; avec des minutes, hors combat seulement" },
    durationRounds: META_D_ECHEANCE.durationRounds, effet: { label: "effet durable" },
  }), 'declarationsDOpsRecursives', 'gesteOffert'),
  /** Le porteur quitte le jeu jusqu'à une seule échéance : ses Rounds, ses heures, ou `jusqua` ; il revient à sa place, puis `retour` se
   *  joue sur lui. `siLanceurMort` : ce qu'il subit à la place quand la mort du lanceur le rend. VDM 06 l.405 ; VDM 07 l.260 ;
   *  VDM 09 l.385-391 */
  retirerDuJeu: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('retirerDuJeu'), durationRounds: formulaSchema.optional(), durationHours: formulaSchema.optional(), jusqua: termeDuRetraitSchema.optional(),
    retour: liens.flowDuWalker().optional(), siLanceurMort: liens.flowDuWalker().optional(),
  }).refine((o) => [o.durationRounds, o.durationHours, o.jusqua].filter((x) => x !== undefined).length === 1, { path: ['jusqua'], message: 'Un retrait du jeu a une seule échéance : ses Rounds, ses heures ou « jusqua ».' })
    .refine((o) => o.siLanceurMort === undefined || o.jusqua === 'prochaineIncantation', { path: ['siLanceurMort'], message: '« siLanceurMort » accompagne un retrait tenu jusqu’à l’incantation suivante.' }), {
    op: { label: "opération" }, durationRounds: META_D_ECHEANCE.durationRounds, durationHours: META_DE_DUREE_D_OBJET.durationHours,
    jusqua: { label: "jusqu’à" }, retour: { label: "à son retour" }, siLanceurMort: { label: "à la mort du lanceur" },
  }), 'declarationsDOpsRecursives', 'retirerDuJeu'),
  /** Le porteur joue une fois la manœuvre `manoeuvre` sans dépenser d'Avantage (`freeAttackCost`) ; l'effet s'achève avec
   *  elle, puis le Flow se joue sur lui (`jouerLaManoeuvre`). ZI 13 l.621 */
  manoeuvreOfferte: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('manoeuvreOfferte'), manoeuvre: ref('maneuver'), flow: liens.flow() }), { op: { label: "opération" }, manoeuvre: { label: "manœuvre" }, flow: { label: "après la manœuvre" } }), 'declarationsDOpsRecursives', 'manoeuvreOfferte'),
  /** Le Flow joué sur le cavalier de la monture visée, ou sur la monture du cavalier visé ; sans effet sans l'autre. VDM 11 l.263, l.376 */
  aLAutreEnSelle: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('aLAutreEnSelle'), qui: enumNomme({ cavalier: 'son cavalier', monture: 'sa monture' }), flow: liens.flowDuWalker() }), { op: { label: "opération" }, qui: { label: "sur qui" }, flow: { label: "effet" } }), 'declarationsDOpsRecursives', 'aLAutreEnSelle'),
  /** CRB 048 l.76, l.96 : `competences`, la relance ne vaut que pour un Test de ces Compétences ; PDTC 35 l.13 : `attaque`,
   *  que pour une attaque ; HEPG 09 l.158 : `psychologies`, contre ces Traits Psychologiques seulement. LDB 41 l.64 ; CRB 066 l.101 : `surEchecSeulement`, après un échec seulement, une attaque réussie
   *  qui manque comprise. LDB 23 l.118 ; CRB 048 l.90 : `trompeuse`, le conseil d'un beau parleur, le pire de deux dés
   *  (`opReroll`). PDTC 35 l.13 ; EDOC 13 l.481 ; HEPG 09 l.158 : `cadence`, la relance se rouvre au lieu de s'éteindre ; `cout`, ce que le
   *  porteur subit après chaque relance (`payerLaRelance`). DSLF 022 l.11 : `tables`, le tirage commun qu'il garde ou relance (`relanceDeTable`).
   *  DSLF 079 l.69 : `nombre`, la réserve de relances ; `enVoyage`, les Tests d'Activité de voyage de la compagnie du porteur. HEPG 40 :
   *  `domaines`, un jet du lancer d'un
   *  Sort de ces Domaines : sa Focalisation, son Incantation, son Imparfaite, sa Corruption, son surmenage ; `max`, ce que
   *  le porteur en garde d'une même source ; `aPorteeDeBras`, perdue hors de portée de bras de l'endroit où elle est posée.
   *  HEPG 42 l.65 : `contreLui`, offerte à qui l'attaque, sans qu'elle se consomme. */
  freeReroll: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('freeReroll'), competences: z.array(ouReserve(idDe('skill'), ARG_TEMPLATE)).min(1).optional(), attaque: z.literal(true).optional(), psychologies: refs('psychology', { min: 1 }).optional(),
    surEchecSeulement: z.literal(true).optional(), trompeuse: z.literal(true).optional(), cadence: enumNomme({ round: 'une fois par Round', illimitee: 'à chaque Test' }).optional(), cout: liens.flow().optional(),
    domaines: refs('domain', { min: 1 }).optional(), max: formuleSansTirageSchema.optional(), aPorteeDeBras: z.literal(true).optional(), contreLui: enumNomme({ distance: 'à distance' }).optional(), tables: refs('table', { min: 1, sousListe: 'tiree' }).optional(),
    nombre: formulaSchema.optional(), enVoyage: z.literal(true).optional(), ...champsDuModExecute,
  }).superRefine((v, ctx) => {
    if (v.cadence && v.nombre !== undefined) ctx.addIssue({ code: 'custom', path: ['nombre'], message: 'Une relance qui se rouvre à cadence ne se compte pas.' });
    if (v.cout) refuserLesLecturesDuDR(ctx, 'cout', v.cout);
    if (v.tables && (v.competences || v.attaque || v.psychologies || v.surEchecSeulement || v.trompeuse || v.cadence || v.cout || v.nombre !== undefined || v.enVoyage)) ctx.addIssue({ code: 'custom', path: ['tables'], message: 'Une relance de tables ne vaut pour aucun Test : ni Compétence, ni cadence, ni coût, ni nombre.' });
  }), {
    op: { label: "opération" }, competences: { label: "Compétences relancées", texte: { regime: "technique" } }, attaque: { label: 'attaques seules' }, psychologies: { label: "psychologies résistées", hint: "Absent : tout Test", texte: { regime: "technique" } }, surEchecSeulement: { label: 'après un échec seulement' },
    trompeuse: { label: 'trompeuse', hint: 'Deux dés, le pire gardé ; rien ne la distingue en jeu' }, cadence: { label: 'cadence', hint: 'Absente : une seule relance' }, cout: { label: 'subi après chaque relance' },
    nombre: { label: 'nombre de relances', hint: 'Absent : une seule' }, enVoyage: { label: 'Activités de voyage seules', hint: 'Toute la compagnie du porteur y puise' },
    tables: { label: 'tables relancées', hint: 'Tout tirage sur elles se refait une fois, le second tient ; aucun Test', texte: { regime: 'technique' } },
    contreLui: { label: 'à qui l’attaque', hint: 'Toute attaque à distance qui le manque se relance, tant que l’effet dure' }, domaines: { label: 'Domaines du Sort lancé', texte: { regime: 'technique' } }, max: { label: 'relances en réserve, au plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, aPorteeDeBras: { label: 'perdue en s’éloignant' },
    pourLaProchaineAventure: { label: 'pour la prochaine aventure' },
  }), 'declarationsDOpsRecursives', 'freeReroll'),
  /** Les effets déclenchés que le porteur porte pour la durée du contexte, ou jusqu'à l'échéance que l'op dit (VDM 10 l.518 ;
   *  VDM 11 l.280) ; `effet` : l'effet durable qui les porte, que `leverLEffetDurable` lève, une seule pose à la fois ;
   *  `commeLEffet` : le Sort et l'échéance de cet effet qu'il porte déjà. LRCC 23 l.245 ; DSLF 059 l.29 ; HEPG 42 l.137-139 */
  effetsDeclenches: effetsDeclenchesDe(liens.declencheDUnEffetActif()),
  /** `gardeDesCommandements` — le Test que le porteur passe avant tout geste qui trahit un commandement de la divinité du
   *  lanceur, et ce que l'échec lui coûte en plus du geste. LDB 41 l.76 ; CRB 066 l.77 */
  gardeDesCommandements: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('gardeDesCommandements'), flow: liens.flow().refine((f: unknown) => (f as { kind: string }).kind === 'test', 'la garde s’ouvre par un Test') }).superRefine((v, ctx) => refuserLesLecturesDuDR(ctx, 'flow', v.flow)), { op: { label: "opération" }, flow: { label: "avant de trahir un commandement" } }), 'declarationsDOpsRecursives', 'gardeDesCommandements'),
  /** `rayonRunique` : son rayon est autant de fois celui du genre runique de la Qualité (`runique.rayonMeters`, doublé sur
   *  `supportsAuRayonDouble`). LRCC 23 l.411 ; DPG 21 l.91 ; DPG 34 l.265, l.355 */
  aura: declarerPayload({
    op: z.literal('aura'), ...corpsDAura, passive: liens.passifsDAura(),
    /** DPG 34 l.407, l.413, l.419 */
    affects: enumNomme({ ...ciblesDAura, servants: 'les servants de la pièce' }).optional(),
    rayonRunique: reserve(z.number().int().positive().optional()),
    groupes: listeSansCle(z.array(ouReserve(idDe('groupe', CIBLE_D_APPARTENANCE), ARG_TEMPLATE))).optional(),
    siEngage: z.literal(true).optional(),
  }, {
    op: { label: 'opération' }, ...metaDAura, rayonRunique: { label: 'fois le rayon du genre runique' },
    siEngage: { label: 'si le porteur est Engagé' },
  }, exigerUnePorteeDAura),
  /** Passifs que le porteur ne tient que là où, ou tant que, `si` est vraie. LRCC 23 l.429 ; VDM 06 l.391 ; LDB 48 l.595-603 ; VDM 08 l.259-272 */
  tantQue: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('tantQue'),
    si: z.lazy(() => conditionAuxKinds(KINDS_DU_TANT_QUE, (hors) => `tantQue : la Condition « ${hors.join(' », « ')} » ne se juge ni sur le lieu du porteur ni sur ses effets durables. Admises : ${[...KINDS_DU_TANT_QUE].join(', ')}.`)),
    passive: liens.passifs(),
  }).superRefine((v, ctx) => {
    if ((v.passive as { op: string }[]).some((o) => o.op === 'tantQue')) ctx.addIssue({ code: 'custom', path: ['passive'], message: 'tantQue : deux Conditions se réunissent par `all`, jamais par un `tantQue` dans un autre.' });
  }), { op: { label: "opération" }, si: { label: "tant que" }, passive: { label: "passifs" } }), 'declarationsDOpsRecursives', 'tantQue'),
  /** `tirageDeDivinite` — op du MONDE : un dieu tiré UNE fois parmi `dieux` (dé demandé à la porte, `DES_DUNE_OP_DU_MONDE`,
   *  `engine/faitsDOp.ts`), puis `ops` jouées sur chaque héros visé voué à ce dieu (`priestCult`). CRB 046 l.9 */
  tirageDeDivinite: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('tirageDeDivinite'), dieux: refs('god', { min: 1 }), ops: executeesDe(liens.opDesHerosVises()) }), { op: { label: "opération"  }, dieux: { label: "dieux tirables", texte: { regime: "technique" } }, ops: { label: "opérations des dévots" } }), 'declarationsDOpsRecursives', 'tirageDeDivinite'),
  /** `parChance` — op du MONDE : un d100 tiré UNE fois (dé demandé à la porte, `DES_DUNE_OP_DU_MONDE`,
   *  `engine/faitsDOp.ts`) ; à `chance` ou moins, `ops` jouées sur chaque héros visé. Lustria 87 l.83 */
  parChance: marquerProduit(nommerChamps(z.strictObject({ op: z.literal('parChance'), chance: z.number().int().min(1).max(99), ops: executeesDe(liens.opDesHerosVises()), sinon: executeesDe(liens.opDesHerosVises()).optional() }), { op: { label: "opération" }, chance: { label: "chance (%)" }, ops: { label: "opérations" }, sinon: { label: "sinon" } }), 'declarationsDOpsRecursives', 'parChance'),
  /** `emprisonner` — op du MONDE de la justice : chaque héros visé est gardé à la geôle la plus proche (`EtatDeJeu.detenus`),
   *  pour `jours`, jusqu'au paiement de l'`amende`, ou sans terme ; au terme, les ops `puis`. Détenu dont la détention court encore,
   *  il purge celle-ci à la suite ; échue, il change de geôle. DSLF 085 l.11 ; DSLF 090 ; DSLF 092 l.21 */
  emprisonner: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('emprisonner'),
    geole: geoleSchema,
    terme: z.union([
      variante('Une durée', marquerProduit(nommerChamps(z.strictObject({ jours: formulaSchema, puis: executeesDe(liens.opDesHerosVises()) }), { jours: { label: "jours", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, puis: { label: "au terme" } }), 'declarationsDOpsRecursives', 'emprisonner.duree')),
      variante('Une amende', marquerProduit(nommerChamps(z.strictObject({ amende: montantSchema }), { amende: { label: "amende due" } }), 'declarationsDOpsRecursives', 'emprisonner.amende')),
    ]).optional(),
  }), { op: { label: "opération" }, geole: { label: "geôle" }, terme: { label: "jusqu’à", hint: "Absent : à vie" } }), 'declarationsDOpsRecursives', 'emprisonner'),
  delayed: delayedDe(liens.opDifferee()),
  /** LDB 47 l.517 ; LDB 48 l.679, l.725 ; CRB 071 l.319, l.563 */
  teleport: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('teleport'),
    meters: formulaSchema,
    perSL: formuleParDRSchema.optional(),
    terrain: z.literal(true).optional(),
    /** Les cases d'arrivée se comptent de la case du lanceur, pas de celle du téléporté. TT 11 l.418 */
    depuisLeLanceur: z.literal(true).optional(),
    auRoundSuivant: z.literal(true).optional(),
    /** Le Test par lequel une cible adverse, arrivée, change sa destination d'un mètre par DR, au cap de son choix. LRCC 23 l.117 */
    devie: z.lazy(() => flowTestSchema).optional(),
    /** La hauteur que le trajet survole ; un obstacle plus haut, un plancher ou un toit l'arrête (`trajetDegage`). VDM 08 l.486 */
    survolM: formuleSansTirageSchema.optional(),
    surLOccupant: marquerProduit(nommerChamps(z.strictObject({ recul: z.number().min(0), etats: refs('etat', { min: 1 }) }), { recul: { label: "recul (m)" }, etats: { label: "États", texte: { regime: "technique" } } }), 'declarationsDOpsRecursives', 'teleport.surLOccupant').optional(),
    surLesEngages: marquerProduit(nommerChamps(z.strictObject({ depart: z.literal(true).optional(), arrivee: z.literal(true).optional(), etats: refs('etat', { min: 1 }) }), { depart: { label: "au départ" }, arrivee: { label: "à l’arrivée" }, etats: { label: "États", texte: { regime: "technique" } } })
      .refine((v) => v.depart || v.arrivee, { message: '« surLesEngages » dit « depart », « arrivee » ou les deux' }), 'declarationsDOpsRecursives', 'teleport.surLesEngages').optional(),
    /** Le Test de qui se tient à `rayon` mètres du départ ou de l'arrivée, le téléporté excepté. TOS 28 l.206 */
    auxDeuxBouts: marquerProduit(nommerChamps(z.strictObject({ rayon: formuleSansTirageSchema, test: z.lazy(() => flowTestSchema), echec: executeesDe(liens.op()) }), { rayon: { label: 'rayon (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, test: { label: 'Test' }, echec: { label: 'opérations de l’échec' } }), 'declarationsDOpsRecursives', 'teleport.auxDeuxBouts').optional(),
  }).refine((v) => !v.surLOccupant || v.auRoundSuivant, { path: ['surLOccupant'], message: '« surLOccupant » exige « auRoundSuivant » : une arrivée immédiate vise une case libre' }), { op: { label: "opération"  }, meters: { label: "distance (m)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, perSL: { label: "par DR" }, terrain: { label: "gêné par le terrain" }, depuisLeLanceur: { label: "à cette distance du lanceur", hint: "Absent : du téléporté" }, auRoundSuivant: { label: "arrive au Round suivant" }, devie: { label: "Test de la cible adverse", hint: "Réussi, elle change sa destination de DR mètres" }, survolM: { label: "hauteur survolée (m)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, surLOccupant: { label: "sur qui occupe l’arrivée" }, surLesEngages: { label: "sur les ennemis Engagés" }, auxDeuxBouts: { label: "autour du départ et de l’arrivée" } }), 'declarationsDOpsRecursives', 'teleport'),
  /** Le Test qui ouvre au porteur son tour, l'un des `tests` au choix, ou, avec `contre`, tout acte hostile envers l'auteur de
   *  l'op (`auteur`), et de l'auteur envers lui (`lunLAutre`). Raté, `echec` s'applique au porteur, un tour perdu au sien ; sans
   *  elle, il choisit au tour entre son Action et son Mouvement, et renonce à l'acte. LDB 71 l.35 ; VDM 08 l.328, l.344 ;
   *  TOS 28 l.13, l.89, l.190 */
  testDAgir: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('testDAgir'),
    tests: listeSansCle(z.array(marquerProduit(nommerChamps(z.strictObject({ ...sujetDuJetSchema.shape, difficulty: difficultySchema }).superRefine((v, ctx) => {
      nommerCeQueTesteLeJet(v, ctx);
      designeUneVoie(v, ctx);
    }), { ...metaDesChamps(sujetDuJetSchema, { exigees: true }), difficulty: { label: 'difficulté' } }), 'declarationsDOpsRecursives', 'testDAgir.tests')).min(1)),
    contre: contreQuiSeTesterSchema.optional(),
    echec: executeesDe(liens.op()).optional(),
    durationRounds: formulaSchema.optional(),
  }), {
    op: { label: 'opération' }, tests: { label: 'Tests au choix' },
    contre: { label: 'avant un acte hostile', hint: 'Absent : au début du tour' },
    echec: { label: 'opérations de l’échec', hint: 'Absentes : l’Action ou le Mouvement, au choix' }, durationRounds: META_D_ECHEANCE.durationRounds,
  }), 'declarationsDOpsRecursives', 'testDAgir'),
  /** `vortex` : la zone se déplace, à sa pose puis à la fin du tour du lanceur, et ce qu'elle balaie subit les effets et les
   *  Dégâts du sort (`noyau/combat/vortex.ts`), pour la Durée `duree`, à défaut celle du sort. VDM 02 l.70-97 ; VDM 05 l.387
   *  `expulse` : elle projette hors d'elle, à sa pose, ceux qu'elle couvre. VDM 10 l.520 ; `duLanceur` : joué une fois par Round au
   *  nom de son lanceur, autour d'elle ; `quiLaVoit` : joué chaque Round sur qui la voit. EDOC 13 l.321-325 ; VDM 08 l.374 ; VDM 09 l.303 ;
   *  `passive` : projeté sur ceux qu'elle couvre (`aurasDuCombat`). VDM 02 l.349-351 ; `passiveDesPris` : sur ceux d'entre eux
   *  qui ont raté le Test de `onCross` (`BattleZone.pris`). LDB 49 l.31 ; `franchitAuDelaDe` : VDM 06 l.329-340 ;
   *  `vueMaxM` : à travers elle, la vue s'arrête à cette distance (`lineOfSight`). LDB 47 l.150-162 ; `lumiere` : elle éclaire, ou noircit ses
   *  cases (`entreesDeLaVue`). LDB 47 l.150-162 ; VDM 08 l.365-374 */
  zone: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('zone'),
    shape: zoneShapeSchema,
    radiusMeters: formuleSansTirageSchema.optional(),
    lengthMeters: formuleSansTirageSchema.optional(),
    lengthPerSL: formuleParDRSchema.optional(),
    /** Un mur de zone : sa hauteur, sa largeur et son sens. VDM 04 l.359 ; LDB 47 l.471 */
    hauteurM: dimensionAuDRSchema.optional(),
    largeurM: formuleSansTirageSchema.optional(),
    dansLAxe: z.literal(true).optional(),
    /** Ce que vaut la zone sous les coups et le feu : abattue, elle se dissipe. VDM 04 l.363 ; VDM 06 l.335 */
    structure: ref('structure').optional(),
    /** Sans échéance quand la Condition tient, le groupe étant le camp du lanceur. VDM 04 l.361 */
    permanentSi: z.lazy(() => conditionSchema).optional(),
    /** `durationHours` : elle dure ce temps, et non celui du sort. ISS 12 l.27 */
    durationHours: formuleSansTirageSchema.optional(),
    /** Qui est à couvert total de son milieu n'en subit rien au Round. VDM 10 l.280 */
    abri: enumNomme({ couvertureTotale: 'la couverture totale' }).optional(),
    /** Les zones de vapeur qu'elle touche se dissipent. ISS 12 l.27 */
    chasse: enumNomme({ vapeurs: 'les vapeurs' }).optional(),
    /** Combien de zones le lancer pose, une à une. LDB 47 l.160 */
    nombre: formuleSansTirageSchema.optional(),
    blocksLoS: z.boolean().optional(),
    vapeur: z.literal(true).optional(),
    onCross: liens.flowDeTraversee().optional(),
    franchit: franchissementDeZoneSchema.optional(),
    franchitAuDelaDe: enumNomme({ moitieDuMouvement: 'la moitié de son Mouvement' }).optional(),
    perRound: liens.flow().optional(),
    duLanceur: liens.flowDuWalker().optional(),
    quiLaVoit: liens.flow().optional(),
    expulse: z.literal(true).optional(),
    barriere: marquerProduit(nommerChamps(z.strictObject({
      si: z.lazy(() => conditionSurLaVue('Barrière de zone')).optional(),
      deuxSens: z.literal(true).optional(),
      test: z.lazy(() => flowTestSchema).optional(),
      reussite: liens.flow().optional(),
    }).refine((b) => b.reussite === undefined || b.test !== undefined, { path: ['reussite'], message: '« reussite » est la branche du Test de la barrière : écrire « test ».' }), {
      si: { label: "ne tient que si", hint: "Vide : elle tient tous ceux que la zone concerne" }, deuxSens: { label: "retient aussi qui veut sortir" },
      test: { label: "Test pour la franchir", hint: "Vide : infranchissable" }, reussite: { label: "si le Test réussit" },
    }), 'declarationsDOpsRecursives', 'zone.barriere').optional(),
    qui: z.lazy(() => conditionSurLaVue('Zone')).optional(),
    noCorruption: z.boolean().optional(),
    lumiere: z.union([
      variante('Ténèbres', z.literal('tenebres')),
      variante('Lumière', marquerProduit(nommerChamps(z.strictObject({ radiusMeters: formuleSansTirageSchema, tone: ref('lightTone').optional() }), { radiusMeters: { label: "rayon (m)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, tone: { label: "ton", texte: { regime: "technique" } } }), 'declarationsDOpsRecursives', 'zone.lumiere')),
    ]).optional(),
    passive: liens.passifs().optional(),
    /** Ce qu'elle fait du sol de ses cases : son terrain, son élévation en mètres. VDM 04 l.262, l.329 */
    sol: marquerProduit(nommerChamps(z.strictObject({ terrain: ref('terrain').optional(), hauteurM: dimensionAuDRSchema.optional(), permanent: z.literal(true).optional(), /** VDM 07 l.402 */ sur: ref('terrain').optional(), apresRounds: z.number().int().min(1).optional() })
      .refine((s) => s.terrain !== undefined || s.hauteurM !== undefined, { message: '« sol » change le terrain ou la hauteur : écrire « terrain » ou « hauteurM ».' })
      .refine((s) => (s.sur === undefined || s.terrain !== undefined) && (s.apresRounds === undefined || s.permanent), { path: ['apresRounds'], message: '« sur » change un terrain : écrire « terrain » ; « apresRounds » pose un sol qui reste : écrire « permanent ».' }), {
      terrain: { label: 'terrain' }, sur: { label: 'à la place du seul terrain', hint: 'Vide : tout terrain' }, apresRounds: { label: 'après, en Rounds au même endroit', hint: 'Vide : aussitôt' }, hauteurM: { label: 'élévation', hint: 'Négative : une fosse' }, permanent: { label: 'reste après la zone' },
    }), 'declarationsDOpsRecursives', 'zone.sol').optional(),
    passiveDesPris: liens.passifs().optional(),
    vueMaxM: formuleSansTirageSchema.optional(),
    /** Le tourbillon qu'elle fait de la mer : ce qu'il fait au Round à qui y navigue ou y nage. MDG 13 l.514-537 */
    tourbillon: ref('tourbillon').optional(),
    durationRounds: formulaSchema.optional(),
    rendu: ref('rendu').optional(),
    /** Les crans de Visibilité (positif : on y voit mieux) et de force du vent que lisent ceux qui s'en tiennent à `metres`
     *  (`cielAlentour`, `noyau/meteoDuLieu.ts`). HEPG 46 l.135 */
    cielAlentour: marquerProduit(nommerChamps(z.strictObject({ metres: z.number().positive(), visibilite: z.number().int().optional(), vent: z.number().int().optional() }), {
      metres: { label: 'à moins de (m)' }, visibilite: { label: 'crans de Visibilité', hint: 'Positif : on y voit mieux' }, vent: { label: 'crans de force du vent' },
    }), 'declarationsDOpsRecursives', 'zone.cielAlentour').optional(),
    /** Une seconde zone, la même, s'ouvre devant le lanceur : qui entre dans l'une ressort par l'autre. TOS 28 l.31 */
    jumelle: z.literal(true).optional(),
    vortex: marquerProduit(nommerChamps(z.strictObject({
      mouvements: ref('table').optional(),
      /** Son lanceur le mène à la fin de son Tour : `metres` au cap qu'il choisit. HEPG 46 l.133, l.243 */
      dirige: marquerProduit(nommerChamps(z.strictObject({ metres: z.union([deDeTirageSchema, formuleSansTirageSchema]) }), {
        metres: { label: 'mètres', hint: 'Zéro : il tient sur place tant que son lanceur peut agir', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
      }), 'declarationsDOpsRecursives', 'zone.vortex.dirige').optional(),
      duree: spellDurationSchema.optional(),
      nombre: z.number().int().min(2).optional(),
      /** Posé où le Sort est lancé, il ne se déplace qu'à la fin du tour. HEPG 42 l.225 */
      auPoint: z.literal(true).optional(),
      coeur: marquerProduit(nommerChamps(z.strictObject({ diametre: formuleSansTirageSchema, effets: liens.flow() }), { diametre: { label: "diamètre en mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, effets: { label: "effets sur la cible touchée" } }), 'declarationsDOpsRecursives', 'zone.vortex.coeur').optional(),
      petits: marquerProduit(nommerChamps(z.strictObject({
        nombre: formuleParDRSchema,
        max: z.number().int().min(1),
        jusquA: z.number().min(0),
        diametre: formuleSansTirageSchema,
        degats: z.number(),
        effets: liens.flow(),
      }), {
        nombre: { label: "nombre par DR" }, max: { label: "nombre au plus" }, jusquA: { label: "après un déplacement d’au plus (m)" },
        diametre: { label: "diamètre en mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
        degats: { label: "Dégâts (projectile magique)" }, effets: { label: "effets sur la cible touchée" },
      }), 'declarationsDOpsRecursives', 'zone.vortex.petits').optional(),
      maison: maisonSchema.optional(),
    }).refine((v) => v.mouvements !== undefined || (v.dirige !== undefined && !v.nombre && !v.duree && !v.coeur && !v.petits), 'Nommer le Tableau de mouvements, ou les seuls mètres dont le lanceur dirige la zone.')
      .refine((v) => !v.dirige || v.auPoint, { path: ['auPoint'], message: 'Une zone que son lanceur dirige est posée où le Sort est lancé : écrire « auPoint: true ».' }), {
      mouvements: { label: "Tableau de mouvements", texte: { regime: "technique" } }, dirige: { label: "dirigé par le lanceur" }, duree: { label: "Durée des effets", hint: "Absente : celle du sort" },
      nombre: { label: "nombre de vortex" }, auPoint: { label: "posé où le Sort est lancé", hint: "Absent : il part au contact du lanceur, dans la direction de sa trajectoire" }, coeur: { label: "cœur" }, petits: { label: "vortex plus petits" }, maison: { label: "Arbitrage maison", texte: { regime: "technique" } },
    }), 'declarationsDOpsRecursives', 'zone.vortex').optional(),
  }).superRefine(refusDuDRPerduAuRound('perRound')).superRefine(refusDuDRPerduAuRound('quiLaVoit', true)).superRefine(refusDuDRPerduAuRound('duLanceur', true)).superRefine((v, ctx) => {
    if (v.vortex && v.shape !== 'disc') ctx.addIssue({ code: 'custom', path: ['shape'], message: 'un vortex est un disque qui se déplace : écrire « shape: disc ».' });
  }).superRefine((v, ctx) => refuserLesLecturesDuDR(ctx, 'onCross', v.onCross, false, true))
    .refine((v) => v.franchit === undefined || v.onCross !== undefined, { path: ['franchit'], message: '« franchit » dit le sens de « onCross » : l’écrire.' })
    .refine((v) => v.franchitAuDelaDe === undefined || v.onCross !== undefined, { path: ['franchitAuDelaDe'], message: '« franchitAuDelaDe » dit de quel pas « onCross » prend : l’écrire.' })
    .refine((v) => v.passiveDesPris === undefined || (v.onCross != null && flowHasTest(v.onCross as Flow)), { path: ['passiveDesPris'], message: '« passiveDesPris » pèse sur qui rate le Test de « onCross » : l’écrire.' })
    .refine((v) => v.shape !== 'wall' || v.lengthMeters !== undefined, { path: ['lengthMeters'], message: '« wall » exige sa longueur' })
    .refine((v) => v.shape === 'wall' || (v.hauteurM === undefined && v.largeurM === undefined && !v.dansLAxe), { path: ['shape'], message: '« hauteurM », « largeurM » et « dansLAxe » mesurent un mur : écrire « shape: wall ».' })
    .refine((v) => !v.qui || v.sol?.hauteurM === undefined, { path: ['sol', 'hauteurM'], message: 'un sol réservé à ceux que la zone concerne n’a pas d’élévation : retirer « hauteurM » ou « qui ».' }), { op: { label: "opération"  }, shape: { label: "forme"  }, durationRounds: { label: "durée en Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, rendu: { label: "rendu" }, radiusMeters: { label: "rayon en mètres" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, lengthMeters: { label: "longueur en mètres" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, lengthPerSL: { label: "longueur par DR" }, hauteurM: { label: "hauteur du mur" }, largeurM: { label: "largeur du mur en mètres", hint: "Vide : un mètre", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, dansLAxe: { label: "dans l’axe du lanceur", hint: "Vide : en travers" }, structure: { label: "vaut la structure" }, permanentSi: { label: "sans échéance si" }, durationHours: { label: "durée en heures", hint: "Vide : celle du sort", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, abri: { label: "on s’en protège par" }, chasse: { label: "dissipe" }, nombre: { label: "nombre de zones", hint: "Vide : une", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, blocksLoS: { label: "bloquer la vue" }, vapeur: { label: "vapeur", hint: "Un regard peut la percer" }, onCross: { label: "à la traversée" }, franchit: { label: "seulement", hint: "Vide : à tout passage dans la zone" }, franchitAuDelaDe: { label: "si l’on y passe de plus de", hint: "Vide : quelle que soit l’allure" }, perRound: { label: "par Round" }, duLanceur: { label: "par Round, au nom du lanceur" }, quiLaVoit: { label: "par Round, sur qui la voit" }, expulse: { label: "projeter hors de la zone" }, barriere: { label: "barrière" }, qui: { label: "ne concerne que", hint: "Vide : tout le monde" }, noCorruption: { label: "sans Corruption" }, cielAlentour: { label: "temps qu’il fait alentour" }, jumelle: { label: "jumelle devant le lanceur", hint: "Qui entre dans l’une ressort par l’autre" }, lumiere: { label: "lumière", hint: "Une source à son centre, ou des ténèbres qu’aucune lumière ne perce" }, passive: { label: "tant qu’on y est" }, sol: { label: "change le sol" }, passiveDesPris: { label: "tant qu’on y est, Test d’entrée raté" }, vueMaxM: { label: "vue au plus (m)", hint: "À travers elle, on ne voit pas plus loin", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, tourbillon: { label: "tourbillon", hint: "Il aspire les navires vers son centre", texte: { regime: "technique" } }, vortex: { label: "vortex", hint: "La zone se déplace et le sort touche ce qu’elle balaie" } }), 'declarationsDOpsRecursives', 'zone'),
  /** Un effet durable nommé `effet` (id stable) posé sur le porteur, que la Condition `effetDurable` lit : sans échéance
   *  jusqu'à ce que `leverLEffetDurable` le lève, sinon pour `durationRounds` Rounds ou jusqu'à la fin du prochain Turn de
   *  l'auteur des ops (`jusquALaFinDuProchainTour`) ; le même effet de même échéance est remplacé. `finDeRencontre` : il
   *  ne sort pas de la rencontre, comme toute échéance au Turn. `finDeScene` : il ne sort pas de la scène. `surPlace` : il
   *  n'agit que sur la case où il fut posé. `dansLAire` : il prend fin hors de l'aire de son Sort. `passive` : ce que le porteur en tient tant qu'il dure. `objet` : il se pose sur l'exemplaire qu'a le
   *  porteur, sans échéance ni passif (`ItemInstance.effetsDurables`). `surLeSort` : le Sort que l'effet désigne ; chaque Sort a le sien.
   *  CRB 047 l.89 ; TOS 20 l.9 ; DPG 26 l.31 ; CRB 021 l.63 ; CRB 021 l.199 ; LDB 10 l.364 ; Salzenmund 65 l.90 ; HEPG 44 l.195 ;
   *  HEPG 46 l.243 ; HEPG 47 l.59 */
  effetDurable: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('effetDurable'), effet: effetDurableSchema, ...CHAMPS_D_ECHEANCE, ...champDEcheanceEnPenitences, durationMinutes: formulaSchema.optional(), durationHours: formulaSchema.optional(), finDeRencontre: z.literal(true).optional(), finDeScene: z.literal(true).optional(), surPlace: z.literal(true).optional(), dansLAire: z.literal(true).optional(), surLeSort: ref('spell').optional(), passive: liens.passifs().optional(), objet: ref('trapping').optional(), remetEnEtat: z.literal(true).optional(),
    /** La mutation que l'effet porte, détachée avec lui. SKC 23 l.67 */
    mutation: ref('mutation').optional(), ...champsDuModExecute, ...champsDeCible,
  }).refine(uneSeuleEcheance, ECHEANCE_UNIQUE).refine(cibleUnique, CIBLE_UNIQUE).refine((o) => (o.objet ? Object.keys(o).every((k) => ['op', 'effet', 'objet', 'remetEnEtat'].includes(k)) : !o.remetEnEtat), { path: ['objet'], message: 'L’effet durable d’un objet n’a ni échéance ni passif, et seul un objet se remet en état.' }), {
    op: { label: "opération" }, effet: { label: "effet durable" }, ...META_DE_CIBLE, mutation: { label: "mutation portée", texte: { regime: "technique" } }, ...META_D_ECHEANCE, ...metaDEcheanceEnPenitences, durationMinutes: { label: 'durée en minutes', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, finDeRencontre: { label: 'jusqu’à la fin de la rencontre' }, finDeScene: { label: 'jusqu’à la sortie de la scène' }, dansLAire: { label: 'tant que la cible reste dans l’aire' }, surLeSort: { label: 'Sort que l’effet désigne', texte: { regime: 'technique' } }, remetEnEtat: { label: 'remet l’objet en état', hint: 'Il lui rend ses Dégâts subis, sauf irréparables' }, surPlace: { label: 'sur place', hint: 'Il n’agit que tant que le porteur reste sur la case où il fut posé' }, passive: { label: "passifs" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' }, objet: { label: "sur l’objet", hint: "L’effet s’attache à l’exemplaire que possède la cible, et le suit" },
  }), 'declarationsDOpsRecursives', 'effetDurable'),
  augmentWeapon: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('augmentWeapon'),
    arme: ref('trapping').optional(),
    addQualities: z.array(ouReserve(idDe('quality'), ARG_TEMPLATE)).optional(),
    damage: formulaSchema.optional(),
    /** Une Qualité de cette liste que l'arme n'a pas, au choix du porteur (`onChoixDOp`). ADE II 04 l.249 */
    auChoix: refs('quality', { min: 2 }).optional(),
    /** ZI 13 l.477 ; LDB 42 l.145 */
    ...CHAMPS_D_ECHEANCE,
    damageBonus: formulaSchema.optional(),
    /** Ce que le jet du Tableau des Critiques ajoute aux Blessures critiques que l'arme inflige. HEPG 30 l.45 ; PDTC 35 l.59 */
    severiteDesCritiques: formulaSchema.optional(),
    bypass: armourBypassSchema.optional(),
    requiresWeapon: refs('apparence', { sousListe: RACINE_D_APPARENCE }).optional(),
    /** RM 48 l.103 */
    magie: magieDeLArmeSchema.optional(),
    /** VDM 05 l.326 */
    matiere: matiereViseeSchema.optional(),
    removeQualities: z.array(ouReserve(idDe('quality'), ARG_TEMPLATE)).optional(),
    removeType: polariteSchema.optional(),
    /** VDM 05 l.326 */
    empirerLesDefauts: z.literal(true).optional(),
    suppressEnchants: z.boolean().optional(),
    passive: liens.passifs().optional(),
    onHitEffects: effetsDArmeDe(liens.declenche()).optional(),
    /** L'instance désignée, tenue ou non ; absente, l'arme tenue. VDM 05 l.411 */
    objet: z.string().min(1).optional(),
    fragile: z.literal(true).optional(),
  }).refine(uneSeuleEcheance, ECHEANCE_UNIQUE), { op: { label: "opération"  }, arme: { label: "arme visée", hint: "Absente : l’arme tenue, ou toute arme du porteur pour un passif", texte: { regime: "technique" } }, objet: { label: 'instance désignée', texte: { regime: 'technique' } }, fragile: { label: 'brisé au premier Dégât' }, addQualities: { label: "qualités ajoutées" , texte: { regime: "technique"} }, auChoix: { label: "une qualité au choix" , texte: { regime: "technique"} }, damage: { label: "dégâts", hint: "Avec le Bonus de Force, à la place de ceux de l’arme", texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, ...META_D_ECHEANCE, severiteDesCritiques: { label: "sévérité des critiques infligées", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, damageBonus: { label: "bonus de dégâts" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, bypass: { label: "armure ignorée"  }, requiresWeapon: { label: "formes requises", texte: { regime: "technique" } }, magie: { label: "magie de l’arme" }, matiere: { label: "matière de l’arme" }, removeQualities: { label: "qualités retirées" , texte: { regime: "technique"} }, removeType: { label: "type retiré"  }, empirerLesDefauts: { label: "Défauts empirés" }, suppressEnchants: { label: "supprimer les enchantements" }, passive: { label: "passifs" }, onHitEffects: { label: "à la touche" } }), 'declarationsDOpsRecursives', 'augmentWeapon'),
  /** Le Groupe `subType` de l'arme invoquée fixe son registre : de mêlée (allonge, forme au choix) ou à distance
   *  (Portée exigée, résolue en mètres à la pose). LRCC 23 l.69 */
  grantWeapon: controlerSousPortee(z.union([
    nommerChamps(marquerProduit(z.strictObject({
      ...nomDOpGrantWeapon,
      label: z.string(),
      chooseForm: z.literal(true),
      /** CRB 070 l.415 */
      profilDeLaForme: z.literal(true),
      formesDe: sourceRefSchema,
      qualities: refs('quality').optional(),
      teinte: ref('material', undefined, 'objet').optional(),
      onHitEffects: effetsDArmeDe(liens.declenche(), () => ({ genre: 'melee' })).optional(),
    }), 'declarationsDOpsRecursives', 'grantWeapon.profil'), {
      op: metaDeLArmeInvoquee.op, qualities: metaDeLArmeInvoquee.qualities, teinte: metaDeLArmeInvoquee.teinte, onHitEffects: metaDeLArmeInvoquee.onHitEffects,
      label: { label: "libellé" , texte: { regime: "designation"} }, chooseForm: { label: "choisir la forme" },
      profilDeLaForme: { label: "profil de la forme", hint: "Dégâts, Allonge et Qualités de l’arme choisie" }, formesDe: { label: "armes proposées", hint: "Celles de mêlée que décrit cette page" },
    }),
    nommerChamps(marquerProduit(z.strictObject({
      ...champsDeLArmeInvoquee(),
      label: z.string(),
      subType: ref('weaponGroup', undefined, 'melee').optional(),
      reach: reachSchema.optional(),
      onHitEffects: effetsDArmeDe(liens.declenche(), () => ({ genre: 'melee' })).optional(),
      chooseForm: z.boolean().optional(),
    }), 'declarationsDOpsRecursives', 'grantWeapon.melee'), { ...metaDeLArmeInvoquee, label: { label: "libellé" , texte: { regime: "designation"} }, reach: { label: "allonge"  }, chooseForm: { label: "choisir la forme" } }),
    nommerChamps(marquerProduit(z.strictObject({
      ...champsDeLArmeInvoquee(),
      label: z.string(),
      subType: ref('weaponGroup', undefined, 'distance'),
      range: formuleSansTirageSchema,
      onHitEffects: effetsDArmeDe(liens.declenche(), () => ({ genre: 'distance' })).optional(),
    }), 'declarationsDOpsRecursives', 'grantWeapon.distance'), { ...metaDeLArmeInvoquee, label: { label: "libellé" , texte: { regime: "designation"} }, range: { label: "portée (m)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  ], { error: () => 'arme invoquée : un Groupe à distance (« subType ») exige sa Portée (« range »), un Groupe de mêlée ou l’absence de Groupe n’en porte pas.' }), OBJETS_DU_PROJET, controleDeLaFormeInvoquee),
  rollThreshold: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('rollThreshold'),
    sides: z.number(),
    thresholds: z.array(marquerProduit(nommerChamps(z.strictObject({ atLeast: formuleSansTirageSchema, ops: executeesDe(liens.op()) }).superRefine((v, ctx) => refuserLesDes(v.ops, ctx, 'ops')), { atLeast: { label: "minimum", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, ops: { label: "opérations" } }), 'declarationsDOpsRecursives', 'rollThreshold.thresholds[]')),
  }), { op: { label: "opération"  }, sides: { label: "faces" }, thresholds: { label: "seuils" } }), 'declarationsDOpsRecursives', 'rollThreshold'),
});

declare const PASSIFS_D_OP: unique symbol;
declare const FLOW_D_OP: unique symbol;
declare const FLOW_DE_SCENE_D_OP: unique symbol;
declare const LIEN_DES_HEROS_VISES: unique symbol;
type LienDesHerosVises = typeof LIEN_DES_HEROS_VISES;
declare const LIEN_DU_NAVIRE: unique symbol;
type LienDuNavire = typeof LIEN_DU_NAVIRE;
type DeclarationsDuNavire = ReturnType<typeof listesDuNavire<LienDuNavire>>;
declare const DECLENCHE_D_OP: unique symbol;

type DeclarationsDOps = typeof DECLARATIONS_D_OPS
  & ReturnType<typeof declarationsDOpsRecursives<LienRecursif, LienDesHerosVises, typeof PASSIFS_D_OP, typeof FLOW_D_OP, typeof DECLENCHE_D_OP, typeof FLOW_DE_SCENE_D_OP>>;

type CleDUnChamp<O extends string, C> = `${O}.${C & string}`;
type RegimeDuChamp<R, K> = K extends keyof R ? R[K] : undefined;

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
type SchemaDuPayload<O extends string, D, R> =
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
  V extends { ops: LienRecursif[] | LienDuNavire[] }[] ? FermerOp<V[number], A>[] :
  V extends { puis: LienDesHerosVises[] } | { echec: LienRecursif[] } | { effets: typeof FLOW_D_OP } | { atteint: typeof FLOW_D_OP } | { mouvements: { id: string } } ? FermerOp<V, A> :
  'deuxSens' extends keyof V ? FermerOp<V, A> :
  'mouvements' extends keyof V ? FermerOp<V, A> : V;

type FermerOp<S, A extends boolean> = { [K in keyof S]: ChampDOp<S[K], A> };
type OpAvecCibleExecutee<S> = { [K in keyof S]: K extends 'cible' ? z.output<typeof ciblePsyExecutee> | undefined : S[K] };
type OpPosePsy = z.output<typeof posePsyExecutee>;

type ChargeDOp = SortiesDOps<Regimes>[Exclude<keyof DeclarationsDOps, 'beginPsych' | 'grantPsychTrait' | 'removePsychTrait'>];
type ChargePsyExecutee = OpPosePsy | OpAvecCibleExecutee<SortiesDOps<Regimes>['grantPsychTrait' | 'removePsychTrait']>;

type OpJaugeDuNavire = AlternativesStrictes<z.output<ReturnType<typeof opJaugeDe<undefined>>>>;

/** Sortie des charges strictes et des formes de Cible construites à l’exécution, et l'op `jauge` d'une feuille du navire. */
export type GameOp = FermerOp<ChargeDOp, false> | OpJaugeDuNavire | ChargePsyExecutee | ModPassifDesActivites | SuspensionDeTalentsPassive | InversionPassive;

type ModDesBlessures = Extract<SortiesDOps<Regimes>['attrMod'], { attr: 'wounds' }>;
type ChargePassiveDesBlessures = z.output<typeof modDesBlessuresPassifSchema>;
type ModPassifDesBlessures = ChargePassiveDesBlessures & { auTotal?: never };
type ModPassifDesActivites = z.output<typeof modDesActivitesSchema> & { auTotal?: never; pourLaProchaineAventure?: never };
type ModDeMouvementPassif = z.output<typeof modDeMouvementPassifSchema>;
/** L'op `O` d'une liste passive : ses quantités en nombre (`QUANTITES_FIGEES`). */
type AQuantiteFigee<O> = O extends { op: infer N extends OpAQuantiteFigee }
  ? { [K in keyof O]: K extends keyof (typeof QUANTITES_FIGEES)[N] ? Extract<O[K], number | undefined> : O[K] }
  : O;
type SuspensionDeTalentsPassive = z.output<typeof suspensionDeTalentsPassiveSchema> & { durationDays?: never; penitences?: never; sansEcheance?: never };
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
type ChargesHorsDesPassifs = ChargesDeScene | { op: NomsDesClasses['opsDifferees' | 'zones' | 'reparations' | 'alterations'] };
export type OpPassive = AQuantiteFigee<FermerOp<Exclude<ChargeDOp, ChargesAScission | ChargesHorsDesPassifs>, false>> | ChargePsyExecutee | ModPassifDesBlessures | ModPassifDesActivites | ModDeMouvementPassif | SuspensionDeTalentsPassive | InversionPassive;

/** L'op d'auteur de la feuille de scène, des Flows que `runFlow` joue et des listes qu'une feuille du navire joue en
 *  place : toutes les charges, hors des marqueurs de combat qu'aucune famille d'auteur n'admet. Hors d'elles
 *  (`GameOpAuteur`), une op de navire ni `attaquesSubies` ne s'écrit. #5663 #5676 */
type GameOpDeToutesLesCharges = Exclude<FermerOp<SortiesDOps<Record<never, never>>[keyof DeclarationsDOps], true>, { op: NomsDesClasses['marqueursDeCombat'] }>;
type ListesDuNavire = FermerOp<{ [K in keyof DeclarationsDuNavire]: AlternativesStrictes<z.output<DeclarationsDuNavire[K]>> }[keyof DeclarationsDuNavire], true>;
type GameOpDeSceneAuteur = Exclude<GameOpDeToutesLesCharges, { op: keyof DeclarationsDuNavire | OpsRefusees<typeof REGIMES_DE_SCENE> }> | ListesDuNavire | OpJaugeDuNavire;
/** L'op d'auteur des listes jouées une fois par héros visé (`REGIMES_DES_HEROS_VISES`) : ni charge de scène, ni op du
 *  groupe, ni différée, qu'aucune liste d'auteur hors d'elles ne joue (la différée d'un consommable :
 *  `FlowDeConsommableAuteur`), ni téléportation ni rebond, que seul le sort joue (sa famille, `mecaniqueDe`), ni `oups`, que
 *  seule la manœuvre joue (`REGIMES_DE_MANOEUVRE`), ni l'altération d'un objet, que seul le Sort qui le vise joue. #5663 #5676 #5698 #6255 */
type GameOpDesHerosVisesAuteur = Exclude<GameOpDeToutesLesCharges, ChargesDeScene | { op: NomsDesClasses['opsDuGroupe' | 'opsDifferees' | 'teleportations' | 'rebonds' | 'oupsDeLAuteur' | 'alterations'] }>;
/** L'op d'auteur de toute autre liste hors des familles de scène : aucune op du monde. #5676 */
type GameOpAuteur = Exclude<GameOpDesHerosVisesAuteur, { op: NomsDesClasses['opsDesHerosVises' | 'reparations'] }>;
/** Ce que la liste passive d'une `aura` admet de plus. TOS 28 l.133 ; LDB 40 l.83 */
const REGIMES_DE_L_AURA = { 'grantPsychTrait.envers': 'admis', 'grantPsychTrait.auChoix': 'admis' } as const satisfies Regimes;
/** La liste passive de la famille fermée (`passifsDe()`), aucune classe à chemin restreint, ou celle d'une `aura`. */
type PassifAuteur = AQuantiteFigee<Exclude<GameOpAuteur, ChargesAScission | { op: OpsRefusees<Record<never, never>> | 'grantPsychTrait' }>> | FermerOp<SortiesDOps<typeof REGIMES_DE_L_AURA>['grantPsychTrait'], true> | ChargePassiveDesBlessures | ModDeMouvementPassif | z.output<typeof inversionPassiveSchema>;
type SchemaDeFeuilleAuteur = ReturnType<typeof effetDOperations<z.ZodType<GameOpAuteur>>>;
type FeuilleAuteur = z.output<SchemaDeFeuilleAuteur>;
/** Le Flow d'auteur hors des familles de scène, au Test le plus large qu'une op y porte : celui que son auteur jette (`DU_WALKER`). LDB 43 l.289 */
type FlowAuteur = ArbreDeFlow<FeuilleAuteur, z.output<typeof flowTestAJeteurSchema>, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsCommuns>;
type OpDiffereeAuteur = Extract<GameOpDeToutesLesCharges, { op: 'delayed' }>;
type FeuilleDeConsommableAuteur = z.output<ReturnType<typeof effetDOperations<z.ZodType<GameOpDesHerosVisesAuteur | OpDiffereeAuteur>>>>;
type OpDeManoeuvreAuteur = GameOpAuteur | Extract<GameOpDeToutesLesCharges, { op: 'teleport' | 'oups' }> | z.output<SchemaDuPayload<'grantFreeAttack', DeclarationsDOps['grantFreeAttack'], typeof REGIMES_DE_MANOEUVRE>> | z.output<DeclarationAuRegime<'rollTable', DeclarationsDOps['rollTable'], typeof REGIMES_DE_MANOEUVRE>>
  | z.output<SchemaDuPayload<'avancerLaCoque', DeclarationsDOps['avancerLaCoque'], typeof REGIMES_DE_MANOEUVRE>>;
type FeuilleDeManoeuvreAuteur = z.output<ReturnType<typeof effetDOperations<z.ZodType<OpDeManoeuvreAuteur>>>>;
type FlowDeManoeuvreAuteur = ArbreDeFlow<FeuilleDeManoeuvreAuteur, z.output<typeof flowTestAJeteurSchema>, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsDe<typeof REGIMES_DE_MANOEUVRE>>;
type FlowDeConsommableAuteur = ArbreDeFlow<FeuilleDeConsommableAuteur, z.output<typeof flowTestAVoiesSchema>, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsCommuns>;
type FeuilleDeSceneAuteur = z.output<ReturnType<typeof effetDOperations<z.ZodType<GameOpDeSceneAuteur>>>>;
/** Le Test de flux d'une famille du monde ou de la scène, la sortie la plus large de l'arbre (`arbreDeFlow`). */
type TestDeFluxLePlusLarge = Omit<z.output<typeof flowTestDeSceneSchema>, 'opposed'> & Pick<z.output<typeof flowTestAJeteurSchema>, 'jeteur' | 'deImpose' | 'parLaMonture' | 'contre' | 'valeur' | 'parPion'> & { opposed?: Opposition };
type FlowDeSceneAuteur = ArbreDeFlow<FeuilleDeSceneAuteur, TestDeFluxLePlusLarge, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsCommuns>;
/** Le Flow d'auteur d'un effet déclenché que `figerLEvenement` relève : son `testMod` et son `grantPsychTrait` y lisent les Groupes adverses. GMB 23 l.23 ; HEPG 49 l.45 */
type OpDeclencheeAuteur = Exclude<GameOpAuteur, { op: OpFigee | 'jauge' | 'rollTable' }> | FermerOp<SortiesDOps<Pick<typeof REGIMES_DES_EFFETS_DECLENCHES, 'testMod.groupesAdverses' | 'grantPsychTrait.groupeAdverse' | 'grantPsychTrait.remplacant'>>[OpFigee], true> | Extract<GameOpDeToutesLesCharges, { op: NomsDesClasses['opsDuNavire'] }> | Exclude<ListesDuNavire, { op: 'rollTable' }> | z.output<DeclarationAuRegime<'rollTable', DeclarationsDOps['rollTable'], typeof REGIMES_DES_EFFETS_DECLENCHES>> | OpJaugeDuNavire;
type OpFigee = 'testMod' | 'grantPsychTrait';
type FeuilleDeclencheeAuteur = z.output<ReturnType<typeof effetDOperations<z.ZodType<OpDeclencheeAuteur>>>>;
type FlowDeclencheAuteur = ArbreDeFlow<FeuilleDeclencheeAuteur, z.output<typeof flowTestAJeteurSchema>, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsDe<typeof REGIMES_DES_EFFETS_DECLENCHES>>;
type SchemaDEffetDeclencheAuteur = ReturnType<typeof effetDeclencheSur<z.ZodType<FlowDeclencheAuteur>>>;
type SchemaDEffetDeclencheHorsSourcesAuteur = ReturnType<typeof effetDeclencheSur<z.ZodType<FlowAuteur>>>;
type EffetDeclencheAuteur = z.output<SchemaDEffetDeclencheAuteur>;
/** L'effet déclenché que pose une op au dialecte du Péché (`EFFETS_POSES_AU_PECHE`), ses ops à ce dialecte. LDB 40 l.85 */
type FeuilleDeclencheeAuPeche = z.output<ReturnType<typeof effetDOperations<z.ZodType<AuPeche<OpDeclencheeAuteur>>>>>;
type FlowDeclencheAuPeche = ArbreDeFlow<FeuilleDeclencheeAuPeche, z.output<typeof flowTestAJeteurSchema>, CoutDuChoix, z.output<typeof conditionSchema>, NoeudsDe<typeof REGIMES_DES_EFFETS_DECLENCHES>>;
type EffetDeclencheAuPeche = z.output<ReturnType<typeof effetDeclencheSur<z.ZodType<FlowDeclencheAuPeche>>>>;
export type EffetDeclencheMoteur = z.output<ReturnType<typeof effetDeclencheSur<z.ZodType<Flow<EffectOp>>>>>;

const CATALOGUE_DES_DECLARATIONS_D_OPS = {
  ...DECLARATIONS_D_OPS,
  ...declarationsDOpsRecursives({
    op: () => z.lazy((): z.ZodType<GameOpAuteur> => gameOpSchema),
    opDesHerosVises: () => z.lazy((): z.ZodType<GameOpDesHerosVisesAuteur> => DES_HEROS_VISES.gameOp),
    opDifferee: () => z.lazy((): z.ZodType<GameOpDesHerosVisesAuteur> => DIFFEREES.gameOp),
    passifs: () => passifsDe(undefined, OBJETS_DU_PROJET),
    passifsDAura: (): z.ZodType<PassifAuteur[]> => listePassive(REGIMES_DE_L_AURA, OBJETS_DU_PROJET),
    flow: () => z.lazy((): z.ZodType<FlowAuteur> => flowSchema),
    flowJoueEnScene: () => z.lazy((): z.ZodType<FlowDeSceneAuteur> => DE_SCENE.flow),
    flowDuWalker: () => z.lazy((): z.ZodType<FlowAuteur> => DU_WALKER.flow),
    flowDeTraversee: () => z.lazy((): z.ZodType<FlowAuteur> => DE_TRAVERSEE.flow),
    declenche: () => z.lazy((): z.ZodType<EffetDeclencheAuteur> => triggeredEffectSchema),
    declencheDUnEffetActif: () => z.lazy((): z.ZodType<EffetDeclencheAuteur> => D_UN_EFFET_ACTIF.triggeredEffect as z.ZodType<EffetDeclencheAuteur>),
  }),
};

type ChampsAChoixDe<K extends string, D> = D extends PayloadDeclare<infer F>
  ? { [C in keyof F & string]: F[C] extends ChampAChoixDeclare ? `${K}.${C}` : never }[keyof F & string]
  : never;

/** `<op>.<champ>` de chaque champ à choix, DÉRIVÉ des déclarations du catalogue. */
export type ChampAChoix = { [K in keyof DeclarationsDOps & string]: ChampsAChoixDe<K, DeclarationsDOps[K]> }[keyof DeclarationsDOps & string];

type ChampsReservesDe<K extends string, D> = D extends PayloadDeclare<infer F>
  ? { [C in keyof F & string]: F[C] extends ChampReserveDeclare ? `${K}.${C}` : never }[keyof F & string]
  : never;

/** `<op>.<champ>` de chaque champ réservé, DÉRIVÉ des déclarations du catalogue. */
export type ChampReserve = { [K in keyof DeclarationsDOps & string]: ChampsReservesDe<K, DeclarationsDOps[K]> }[keyof DeclarationsDOps & string];

/** Les `<op>.<champ>` dont la déclaration est une instance de `classe`. */
function champsDeclares<T extends string>(classe: abstract new (...a: never[]) => object): readonly T[] {
  return Object.entries(CATALOGUE_DES_DECLARATIONS_D_OPS).flatMap(([op, d]) =>
    !(d instanceof PayloadDeclare) ? [] : Object.entries(d.champs).flatMap(([champ, v]) => (v instanceof classe ? [`${op}.${champ}` as T] : [])),
  );
}

/** Les champs à choix, dérivés du MÊME parcours que le type `ChampAChoix`. */
export const CHAMPS_A_CHOIX: readonly ChampAChoix[] = champsDeclares<ChampAChoix>(ChampAChoixDeclare);

/** Les champs réservés, dérivés du MÊME parcours que le type `ChampReserve`. */
export const CHAMPS_RESERVES: readonly ChampReserve[] = champsDeclares<ChampReserve>(ChampReserveDeclare);

/** Les Conditions RÉSERVÉES à un porteur, admises par le régime `condition.<kind>` de sa famille et refusées
 *  nommément partout ailleurs. `cibleEnVue` ne se lit qu'au contexte d'une affliction psychologique ou d'un Sort qui retient sa cible (`localisationVisee`) ; `allieAuContact`
 *  qu'au début du Round, dans les effets de Trait (`onRoundStart`, relevé `releveDeRound`) ; `aBougeOuAgi` qu'à la fin
 *  du tour, dans les effets de Trait (`onTurnEnd`, budget du tour lu par `aBougeOuAgiCeTour`) ; `elanEnJeu` qu'au gain
 *  d'un État, dans les effets de Talent (`onGainCondition`, faits de la pose `FaitsDeLaPose`) ; `incantationCritique` et `touches` que dans
 *  les effets d'un Sort, joués par son lancer (`ctxDuLancer`) ; `interlocuteur` et
 *  `ecartAvecLInterlocuteur` que dans les `modificateurs` d'un Test qui décrit son interlocuteur (`vsGroups`, `vsStatus`) et
 *  dans les rangées de la règle du Statut (`regles.json`) ; `objetIdentifie` et `respectDesExigences` qu'à
 *  la magie d'un objet (`conditionDeMagieSchema`) ; `enEspaceClos` que sur la ligne « Tests » d'un Talent, jugée pour son
 *  porteur (`matchApplies`, `conditionsTenues`).
 *  LDB 85 l.335 ; TT 10 l.181 ; CRB 021 l.518 ; LDB 46 l.26-32 ; ADE3 64 l.21 ; LDB 08 l.57-83 ; ADE II 04 l.159-167 ; LDB 10 l.19 */
export const CONDITIONS_RESERVEES = ['cibleEnVue', 'allieAuContact', 'aBougeOuAgi', 'elanEnJeu', 'incantationCritique', 'touches', 'interlocuteur', 'ecartAvecLInterlocuteur', 'objetIdentifie', 'respectDesExigences', 'enEspaceClos'] as const;

/** La valeur `v` (Flow, Condition, op) porte-t-elle, à quelque profondeur que ce soit, une Condition de `kind` réservé ? */
export function porteLaCondition(v: unknown, kind: ConditionReservee): boolean {
  if (Array.isArray(v)) return v.some((x) => porteLaCondition(x, kind));
  if (!v || typeof v !== 'object') return false;
  return (v as { kind?: unknown }).kind === kind || Object.values(v).some((x) => porteLaCondition(x, kind));
}
type ConditionReservee = (typeof CONDITIONS_RESERVEES)[number];

/** Régime d'une Condition réservée. */
export type RegimeDeCondition = `condition.${ConditionReservee}`;

/** Régime des feuilles de `Formula` de premier niveau des payloads : `peche` les ouvre au dialecte de la Colère
 *  des dieux (`formulaSinSchema`). LDB 40 l.46 */
type RegimeDeFormule = { formule: 'peche' };

/** L'op remet-elle un objet en état ? VDM 05 l.488 ; LSS 41 l.113 */
const estNomDeReparation = (op: string): boolean => op === 'reparerUnObjet';

/** Les classes d'ops à CHEMIN RESTREINT, inertes dans `applyOps` : une famille n'en admet une qu'à son régime ; hors de
 *  lui, ses ops n'y sont ni offertes ni admises, elles sont refusées nommément (`unionDesOps`). #5650 #5663 #5676 #5698 */
const OPS_A_CHEMIN_RESTREINT = {
  /** Jouées par `jouerLesOpsDuMonde` (`noyau/opsDuMonde.ts`) sur chaque héros visé. */
  opsDesHerosVises: { estNom: (op: string): boolean => estNomDOpDesHerosVises(op) && !estNomDeReparation(op), genre: 'une op du monde' },
  /** Jouée par `applyOps` sur l'objet en jeu, à défaut par l'intermède (`jouerLesOpsDuMonde`). VDM 05 l.488 */
  reparations: { estNom: estNomDeReparation, genre: 'une réparation d’objet' },
  /** Jouées par `applyOps` sur l'objet que vise un sort (`SpellData.cibleObjet`). */
  alterations: { estNom: estNomDAlteration, genre: 'une altération de l’objet visé' },
  /** Jouées par `jouerLesOpsDuMonde` une fois pour le groupe : une liste rejouée par héros ne les porte pas. */
  opsDuGroupe: { estNom: estNomDOpDuGroupe, genre: 'une op du monde jouée pour le groupe' },
  /** Jouées par `appliquerAuNavire` (`noyau/navireOps.ts`) : feuille de scène à `on: 'navire'`. */
  opsDuNavire: { estNom: (op: string) => estNomDOpDuNavire(op) && op !== 'shipCritical', genre: 'une op de navire' },
  /** Jouée par `appliquerAuNavire`, ou par `runCombatFlow` sur le véhicule dont la jauge la porte (`jauges.json`). EW 18 l.13 */
  critiquesDeCoque: { estNom: (op: string) => op === 'shipCritical', genre: 'un Critique de coque' },
  /** Jouée par `appliquerAuNavire` à `on: 'navire'`, sinon par le crochet du ciel (`crochetDuCiel`, `noyau/meteoDuLieu.ts`). */
  meteos: { estNom: estNomDeMeteo, genre: 'une météo imposée' },
  /** Jouée par la feuille de scène `ops`, seule, sur une cible unique (`noyau/combatEffects.ts`). */
  attaquesSubies: { estNom: estNomDAttaquesSubies, genre: 'une op de feuille de scène' },
  /** Programmée par `applyLeafOps` (`noyau/combatEffects.ts`) au premier niveau d'une feuille. */
  opsDifferees: { estNom: estNomDOpDifferee, genre: 'une op différée' },
  /** Posée à sa durée par le crochet `onZone` du walker de combat (`crochetDeZone`), ou par le sort qui la porte
   *  (`placeSpellZone`). */
  zones: { estNom: estNomDeZone, genre: 'une zone' },
  /** Jouée par `resolveFreeAttacks` (effet déclenché) ou par le plafond des attaques d'Arme gratuites (passif). */
  attaquesGratuites: { estNom: estNomDAttaqueGratuite, genre: 'une attaque gratuite' },
  /** Marqueur du Flow que le combat construit (`runCombatFlow`) : aucune famille d'auteur ne l'admet. */
  marqueursDeCombat: { estNom: estNomDeMarqueurDeCombat, genre: 'une op interne au combat' },
  /** Des ops du walker de combat, celles que `runCombatFlow` ne lit qu'au premier niveau d'une feuille : une rangée de table ne
   *  les porte pas. */
  opsDeConduite: { estNom: (op: string) => op === 'avancerLaCoque' || op === 'conduire' || op === 'subirUnProbleme', genre: 'une op de conduite d’un véhicule' },
  /** Jouées par le walker de combat : un crochet d'`applyLeafOps` (`noyau/combatEffects.ts`), ou `runCombatFlow` pour la
   *  conduite d'un véhicule. */
  opsDuWalkerDeCombat: { estNom: estNomDOpDuWalkerDeCombat, genre: 'une op du walker de combat' },
  /** Jouée par le walker de combat (`crochetDeLOups`) sous l'échec du Test que l'auteur jette. HEPG 30 l.17 */
  oupsDeLAuteur: { estNom: estNomDOups, genre: 'un jet sur le Tableau des Oups !' },
  /** Jouée par le walker de combat (`crochetDePoussee`) sur la grille du combat, sans effet hors d'elle. */
  poussees: { estNom: estNomDePoussee, genre: 'une poussée' },
  /** Mise en file par le walker de combat (`crochetDeTeleportation`), posée au tour du lanceur d'un sort ou de l'auteur
   *  d'une manœuvre. */
  teleportations: { estNom: estNomDeTeleportation, genre: 'une téléportation' },
  /** Déclaré par `applyCast` (`noyau/combatFlow.ts`) sur la touche d'un Projectile magique. */
  rebonds: { estNom: estNomDeRebond, genre: 'un rebond de Projectile magique' },
} as const;
type ClasseRestreinte = keyof typeof OPS_A_CHEMIN_RESTREINT;
const CLASSES_RESTREINTES = Object.keys(OPS_A_CHEMIN_RESTREINT) as ClasseRestreinte[];
/** Les noms d'op que le régime `R` refuse : ceux de chaque classe restreinte qu'il n'admet pas. */
type OpsRefusees<R> = {
  [C in ClasseRestreinte]: 'admis' extends RegimeDuChamp<R, C> ? never : NomsDesClasses[C];
}[ClasseRestreinte];
type NomsDesClasses = {
  opsDesHerosVises: Exclude<NomDOpDesHerosVises, 'reparerUnObjet'>;
  reparations: 'reparerUnObjet';
  alterations: 'prixFeint' | 'horsDuMonde';
  opsDuGroupe: NomDOpDuGroupe;
  opsDuNavire: Exclude<NomDOpDuNavire, 'shipCritical'>;
  critiquesDeCoque: 'shipCritical';
  meteos: 'meteoImposee';
  attaquesSubies: 'attaquesSubies';
  opsDifferees: 'delayed';
  zones: 'zone';
  attaquesGratuites: 'grantFreeAttack';
  marqueursDeCombat: NomDeMarqueurDeCombat;
  opsDuWalkerDeCombat: NomDOpDuWalkerDeCombat;
  opsDeConduite: 'avancerLaCoque' | 'conduire' | 'subirUnProbleme';
  oupsDeLAuteur: 'oups';
  poussees: 'push';
  teleportations: 'teleport';
  rebonds: 'chain';
};
/** La sortie de l'union des ops `D` au régime `R` : sans les ops qu'il refuse. */
type SortieDesOps<D extends Readonly<Record<string, z.ZodType>>, R> = Exclude<z.output<D[keyof D]>, { op: OpsRefusees<R> }>;

/** Régime d'une liste passive qui admet la suspension de Talents sans durée (`suppressTalents` passif) : le passif d'un
 *  symptôme, seul lu par `effectiveTalents` (`diseasePassiveOps`) ; aucun lecteur général ne la lit, car `passiveMods`
 *  passe par `effectiveTalents`. CRB 039 l.187 */
const SUSPENSIONS_PASSIVES = 'suspensionsPassives';
type RegimeDuPassif = typeof SUSPENSIONS_PASSIVES;

/** Régime d'un Flow dont le Test porte des voies au choix (`flowTestAVoiesSchema`) : celui d'un consommable, que le combat
 *  (`resolveFlowTest`) et la scène (`openSkillTest`) jouent sur la voie retenue. CRB 040 l.5 */
const VOIES_DU_TEST = 'voiesDuTest';
/** Régime d'un Flow dont l'auteur peut jeter le Test (`flowTestAJeteurSchema`) : celui d'un Sort, d'une manœuvre ou d'un
 *  effet déclenché.
 *  CRB 071 l.408 ; HEPG 36 l.29 ; HEPG 37 l.87 ; HEPG 42 l.137 ; #7491 */
const JETEUR_DU_TEST = 'jeteurDuTest';
type RegimeDuTest = typeof VOIES_DU_TEST | typeof JETEUR_DU_TEST;

/** Régime d'un Flow qui se rejoue contre chaque adversaire Engagé ou désigné (`parAdversaireEngage`) : celui d'une manœuvre ou d'un
 *  Sort. #7491 ; TOS 28 l.180 */
const PAR_ADVERSAIRE_ENGAGE = 'parAdversaireEngage';
/** Régime d'un Flow où l'auteur choisit une quantité (nœud `quantite`) : celui d'un effet du combat. EW 18 l.9, l.19-21 */
const QUANTITES = 'quantites';
/** Régime d'un Flow dont la cible peut trancher un choix (`choix.par`) : celui d'un Sort. ADE2 02 l.808 */
const CHOIX_DE_LA_CIBLE = 'choixDeLaCible';
/** Régime d'un Flow dont un corps se rejoue (`repeter`) : celui d'un Sort. #6231 */
const REPETITIONS = 'repetitions';
type RegimeDuFlow = typeof PAR_ADVERSAIRE_ENGAGE | typeof QUANTITES | typeof REPETITIONS | typeof CHOIX_DE_LA_CIBLE;

/** Régime d'un Flow dont une feuille vise les témoins de l'événement (`on: 'compagnonsTemoins'`) : celui d'un effet déclenché, que
 *  `figerLEvenement` (`noyau/triggeredEffects.ts`) relève à l'événement. GMB 23 l.23 */
const TEMOINS_DE_L_EVENEMENT = 'compagnonsTemoins';
/** Régime d'un Flow dont un geste offert vise la cible du Sort qui l'offre (`on: 'ciblesDuSort'`) : celui d'un Sort. LDB 49 l.43 */
const CIBLES_DU_SORT = 'ciblesDuSort';
type RegimeDesTemoins = typeof TEMOINS_DE_L_EVENEMENT | typeof CIBLES_DU_SORT;

/** Régime d'un Flow dont la source donne sa durée à ce que ses ops portent : celui d'un Sort (`duration`), d'un
 *  consommable (`consumableDuration`) et d'une rangée de contrecoup (`duree`), que leur document juge (`portesSansDuree`) ; hors de lui, l'op dit la sienne. #6723 */
const DUREE_DE_LA_SOURCE = 'dureeDeLaSource';
type RegimeDeDuree = typeof DUREE_DE_LA_SOURCE;

/** Régime d'une famille dont les Flows admettent le nœud `repartition` : celle des effets d'un sort. VDM 06 l.427 */
const REPARTITIONS = 'repartitions';
type RegimeDeRepartition = typeof REPARTITIONS;

/** Régime d'un Flow que joue le symptôme d'une maladie : le `contractDisease` sans maladie y vise la sienne (`dansLaMaladie`,
 *  `engine/disease.ts`) ; hors de lui, l'op nomme la maladie qu'elle prolonge. LDB 20 l.200 */
const MALADIE_DU_SYMPTOME = 'maladieDuSymptome';
type RegimeDeMaladie = typeof MALADIE_DU_SYMPTOME;

/** L'op `op` attend-elle sa maladie du symptôme qui la joue ? */
const attendSaMaladie = (op: unknown): boolean => estObjet(op) && op.op === 'contractDisease' && op.disease == null && !op.parLAuteur;
/** Une op de `noeud`, à toute profondeur, attend-elle sa maladie (`attendSaMaladie`) ? */
const porteUneOpSansMaladie = (noeud: unknown): boolean =>
  attendSaMaladie(noeud) || (typeof noeud === 'object' && noeud !== null && Object.values(noeud).some(porteUneOpSansMaladie));

const CHAMPS_DE_DUREE = ['durationRounds', 'durationMinutes', 'durationHours', 'jusquALAube'] as const;
/** Les champs par lesquels une op différée donne sa durée à ce que ses ops portent. */
const CHAMPS_DE_DUREE_DIFFEREE = ['forMinutes', 'forHours', 'forDays'] as const;

/** Le refus de l'op `op` quand elle porte un État, octroie un symptôme sans maladie, rend Ivre d'emblée ou offre un
 *  geste sans dire sa durée ; celui d'une op différée sans durée est le premier de ses ops.
 *  #1695 ; CRB 040 l.7 ; CRB 031 l.89 ; MSRC 04 l.211 */
function refusSansDuree(op: unknown): string | undefined {
  if (!estObjet(op) || CHAMPS_DE_DUREE.some((champ) => op[champ] != null)) return undefined;
  if (op.op === 'delayed') return CHAMPS_DE_DUREE_DIFFEREE.some((champ) => op[champ] != null) ? undefined : portesSansDuree(op.ops)[0];
  const porte = op.op === 'condition' && op.carried === true ? 'un État porté (« carried »)'
    : op.op === 'grantSymptom' && op.disease == null ? 'un symptôme octroyé sans maladie'
      : op.op === 'intoxicate' && op.ivre === true ? 'une Ivresse d’emblée (« ivre »)'
        : op.op === 'gesteOffert' && op.sansEcheance !== true ? 'un geste offert' : undefined;
  return porte && `op « ${op.op} » : ${porte} exige une durée, de l’op ou de sa source.`;
}

/** Les refus (`refusSansDuree`) des ops de `noeud`, à toute profondeur : ceux d'un porteur sans durée, une
 *  op différée jugée d'un bloc. */
export function portesSansDuree(noeud: unknown): string[] {
  if (Array.isArray(noeud)) return noeud.flatMap(portesSansDuree);
  if (!estObjet(noeud)) return [];
  const refus = refusSansDuree(noeud);
  if (noeud.op === 'delayed') return refus ? [refus] : [];
  return [...(refus ? [refus] : []), ...Object.values(noeud).flatMap(portesSansDuree)];
}

/** Régime de chaque champ d'un porteur : un champ à choix absent est `specSeule`, un champ réservé, une Condition réservée,
 *  une classe d'ops à chemin restreint, un régime du passif, celui du Test, celui des témoins, celui de la durée, celui
 *  de la répartition ou celui de la maladie absents sont REFUSÉS, une formule absente est générale. */
export type Regimes = Readonly<Partial<Record<ChampAChoix, RegimeDePorteur> & Record<ChampReserve | RegimeDeCondition | ClasseRestreinte | RegimeDuPassif | RegimeDuTest | RegimeDuFlow | RegimeDesTemoins | RegimeDeDuree | RegimeDeRepartition | RegimeDeMaladie, 'admis'> & RegimeDeFormule>>;

/** Les régimes d'une liste jouée une fois par héros visé (`noyau/opsDuMonde.ts`) : les seules ops du monde jouées sur
 *  les héros visés. #5676 */
export const REGIMES_DES_HEROS_VISES = { opsDesHerosVises: 'admis', reparations: 'admis' } as const satisfies Regimes;

/** Les régimes d'une liste que joue un chemin des ops du monde une fois, sur les héros qu'elle vise (`noyau/opsDuMonde.ts`) :
 *  les ops du monde nommées et la bourse du groupe (`money.groupe`). #5650 */
export const REGIMES_DU_MONDE = { ...REGIMES_DES_HEROS_VISES, opsDuGroupe: 'admis', 'money.groupe': 'admis' } as const satisfies Regimes;

/** Les régimes d'une feuille de scène `ops` et des Flows que `runFlow` joue (handler `ops`, `noyau/combatEffects.ts`) :
 *  ceux du monde, les ops de navire, que la feuille admet à `on: 'navire'`, les attaques subies, seules dans leur
 *  feuille et sur une cible unique (`controlerLaCibleDeLaFeuille`), et l'op différée, que `applyLeafOps` programme. #5663
 *  #5676 */
export const REGIMES_DE_SCENE = { ...REGIMES_DU_MONDE, opsDuNavire: 'admis', critiquesDeCoque: 'admis', meteos: 'admis', attaquesSubies: 'admis', opsDifferees: 'admis' } as const satisfies Regimes;

/** Les régimes d'un effet déclenché dont la source est énumérée par `effectSourcesOf` (`noyau/triggeredEffects.ts`) : la
 *  zone, posée à sa durée par le walker de combat (`crochetDeZone`), et les ops de ses autres crochets, hors des
 *  déclencheurs tirés hors du combat (`DECLENCHEURS_HORS_COMBAT`), et l'attaque gratuite, que `resolveFreeAttacks` joue aux
 *  déclencheurs `DECLENCHEURS_D_ATTAQUE_GRATUITE`, les ops de navire à `on: 'navire'` (`runCombatFlow`), les témoins et les Groupes adverses que fige `figerLEvenement`, le Test que jette
 *  son auteur, le lanceur du Sort qui l'a posé ou son porteur. Les
 *  effets des manœuvres et des Domaines, joués hors de cette énumération, restent à la famille fermée. #5676 #5698 */
export const REGIMES_DES_EFFETS_DECLENCHES = { jeteurDuTest: 'admis', 'testMod.groupesAdverses': 'admis', 'grantPsychTrait.groupeAdverse': 'admis', 'grantPsychTrait.remplacant': 'admis', compagnonsTemoins: 'admis', zones: 'admis', opsDuWalkerDeCombat: 'admis', opsDeConduite: 'admis', poussees: 'admis', attaquesGratuites: 'admis', quantites: 'admis', opsDuNavire: 'admis' } as const satisfies Regimes;

/** Les régimes des effets d'une manœuvre : l'auteur peut y jeter le Test, y accorder des frappes (`FileDeFrappes`,
 *  `noyau/pendings.ts`), à chaque adversaire Engagé compris, s'y déplacer, et y poser une op de crochet. #7491 #7526 */
const REGIMES_DE_MANOEUVRE = {
  jeteurDuTest: 'admis',
  opsDuWalkerDeCombat: 'admis',
  opsDeConduite: 'admis',
  parAdversaireEngage: 'admis',
  quantites: 'admis',
  attaquesGratuites: 'admis',
  teleportations: 'admis',
  'avancerLaCoque.vers': 'admis',
  'avancerLaCoque.reste': 'admis',
  'grantFreeAttack.frappeurs': 'admis',
  'grantFreeAttack.sansAction': 'admis',
  'grantFreeAttack.contre': 'admis',
  'grantFreeAttack.bonusDegats': 'admis',
  'grantFreeAttack.enCharge': 'admis',
  'grantFreeAttack.surLeJetDeLAuteur': 'admis',
  'grantFreeAttack.aLaRonde': 'admis',
  'grantFreeAttack.nue': 'admis',
  'grantFreeAttack.qualites': 'admis',
  oupsDeLAuteur: 'admis',
} as const satisfies Regimes;

export const OPS_NON_TYPEES: readonly string[] = [];

/** Kinds hors de l'ensemble `admis` rencontrés dans une `Condition` authored (récursif : `all`/`any`/`not`). */
function kindsHors(cond: unknown, admis: ReadonlySet<Condition['kind']>, out: Set<string> = new Set()): Set<string> {
  if (!cond || typeof cond !== 'object') return out;
  const c = cond as { kind?: unknown; of?: unknown };
  // La Condition arrive ICI encore NON VALIDÉE (`unknown`) : son `kind` est une chaîne quelconque.
  if (typeof c.kind === 'string' && !(admis as ReadonlySet<string>).has(c.kind)) out.add(c.kind);
  if (Array.isArray(c.of)) for (const sub of c.of) kindsHors(sub, admis, out);
  else if (c.of) kindsHors(c.of, admis, out);
  return out;
}

/** La `Condition` évaluée au contexte qui ne nourrit que les kinds `admis` : l'algèbre complète, tout autre kind REFUSÉ
 *  à l'authoring (`evalCondition` le rendrait FAUX en silence), son refus dit par `refus(kinds hors de l'ensemble)`. */
export const conditionAuxKinds = <C = z.output<typeof conditionSchema>>(admis: ReadonlySet<Condition['kind']>, refus: (hors: readonly string[]) => string, base: z.ZodType<C> = conditionSchema as unknown as z.ZodType<C>) =>
  base.superRefine((cond, ctx) => {
    const hors = [...kindsHors(cond, admis)];
    if (hors.length) ctx.addIssue({ code: 'custom', message: refus(hors) });
  });

/** Les Conditions du lieu où se tient un corps, et de qui il est, que la projection des passifs juge à chaque transition
 *  (`passifsProjetesSuivis`, `src/noyau/transitionDuJeu.ts`). */
const KINDS_DU_TANT_QUE: ReadonlySet<Condition['kind']> = new Set<Condition['kind']>(['eclairage', 'terrain', 'pleinAir', 'milieu', 'astreVisible', 'effetDurable', 'has', 'compare', 'all', 'any', 'not']);

/** Familles de `Condition` que la VUE d'un acteur GARANTIT — elles ne lisent que `buildActorView`. Tout le reste
 *  (drapeaux de scène, horloge, bourse, inventaire de groupe, contexte de résolution d'une touche) en est absent. */
const SUJETS_DE_VERROU = new Set(['always', 'compare', 'capability', 'has', 'relation', 'casterChaosDomain', 'visiblePassive', 'navire', 'ouvrage', 'personnageJoueur', 'immunitePsychologique', 'profane', 'horsDeSonTerrain', 'legitimeDefense'] as const);

/** Les `kind` d'une Condition que ni la vue d'un acteur ni `enPlus` ne garantissent (récursif sur `all`/`any`/`not`). */
function sujetsNonGarantis(cond: unknown, enPlus: ReadonlySet<string>): string[] {
  if (!cond || typeof cond !== 'object') return [];
  const c = cond as Record<string, unknown>;
  if (c.kind === 'all' || c.kind === 'any') return (Array.isArray(c.of) ? c.of : []).flatMap((s) => sujetsNonGarantis(s, enPlus));
  if (c.kind === 'not') return sujetsNonGarantis(c.of, enPlus);
  if (c.kind === 'compare' && typeof c.subject === 'object' && c.subject) {
    const ecart = Object.keys(c.subject).find((cle) => cle === 'ecart' || cle === 'ecartAvecLeLieu');
    if (ecart) return [`compare › ${ecart}`];
    if ([c.subject, c.value].some((s) => !!s && typeof s === 'object' && (s as { field?: unknown }).field === 'minutesDepuisCorruption')) return ['compare › minutesDepuisCorruption'];
  }
  return typeof c.kind === 'string' && !(SUJETS_DE_VERROU as ReadonlySet<string>).has(c.kind) && !enPlus.has(c.kind) ? [c.kind] : [];
}

/** Le sujet que pose qui filtre les cibles d'un sort ou d'un effet : où il se tient et vers où. */
export const SUJETS_DU_REGARD: ReadonlySet<string> = new Set<Condition['kind']>(['regarde']);

/** Condition jugée sur la seule VUE d'un acteur (`buildActorView`, cible et lanceur à la fois, comme `conditionLockCtx`) :
 *  chaque sujet que cette vue ne porte pas est refusé au parse, nommé sous `contexte`, plutôt qu'évalué FAUX en silence.
 *  `enPlus` : les sujets que le lecteur de ce contexte pose lui-même. */
export function conditionSurLaVue(contexte: string, enPlus: ReadonlySet<string> = new Set()) {
  return conditionSchema.superRefine((v, ctx) => {
    for (const kind of sujetsNonGarantis(v, enPlus)) {
      ctx.addIssue({
        code: 'custom',
        message: `${contexte} : la Condition « ${kind} » lit un état que la vue d'un acteur ne porte pas `
          + '(`buildActorView`, engine/actorView.ts — Caractéristiques, Compétences, PB, Taille, Avantage, camp, appartenances, États, '
          + 'Capacités, équipement). Réécrire la Condition sur l’acteur, ou étendre la vue AVANT la donnée.',
      });
    }
  });
}


// ============================================================================
// FLOW CORE (`src/engine/flowCore.ts`) — Condition / FlowTest / Flow / TriggeredEffect. SOURCE UNIQUE
// pour `domains`/`maneuvers`/`qualities`/`talents`/`etats`/`spells`/`traits`/`trappings`/`psychology`,
// qui redéclaraient CHACUN cette algèbre (à l'identique ou avec des libertés locales — cf. écarts
// absorbés ci-dessous, chaque dataset re-testé au parse après rewire).
// ============================================================================

export const compareOpSchema = z.enum(['>=', '<=', '==', '<', '>']);
/** ACTEUR désigné par une mécanique ; `victime` : l'autre combattant de l'événement qui déclenche l'effet
 *  (`OpsCtx.victime`). CRB 115 l.134 */
const LIBELLES_D_ACTEUR = { target: 'la cible', caster: 'le lanceur', victime: 'la victime' } as const;
export const actorRefSchema = enumNomme(LIBELLES_D_ACTEUR);

/** Cible d'une feuille `ops` nommée par une chaîne (`EffectOp.on`, `engine/flowCore.ts`) : celles d'une scène
 *  (`CIBLES_D_EFFET_DE_SCENE`, `noyau/combatEffects.ts`), puis l'acteur du déclenché. */
export const cibleDeFeuilleSchema = enumNomme({ groupe: 'Tout le groupe', porteurs: 'Le groupe, sa compagnie et ses bêtes', heros: 'Un héros', navire: 'Le navire', membreAuHasard: 'Un membre du bord au hasard', participants: 'Les héros qui ont participé au Test', compagnonsTemoins: 'Les compagnons qui en sont témoins', ciblesDuSort: 'La cible du Sort', target: LIBELLES_D_ACTEUR.target, caster: LIBELLES_D_ACTEUR.caster });

/** `Relation | Camp` (`src/engine/relations.ts`) — union complète lue par la Condition `relation`.
 *  Resserré depuis `z.string()` (variantes `domains`/`talents`/`etats`/`spells`) : les 9 JSON ne
 *  portent que `'adversaire'` aujourd'hui, sans-risque vis-à-vis de l'enum SOURCE (vérifié au parse). */
export const relationOrCampSchema = enumNomme({
  soi: 'soi-même',
  allie: 'allié (même camp)',
  adversaire: 'adversaire (camp ≠)',
  groupe: 'du groupe (joueur)',
  neutre: 'neutre (PNJ)',
  hostile: 'hostile (ennemi)',
});

/** Donnée FIXE d'un acteur, comparable par la Condition `compare` (`ActorField`, `engine/flowCore`).
 *  UNE instance pour les deux côtés de la comparaison (sujet et valeur). */
export const actorFieldSchema = enumNomme({ woundsCurrent: 'PB courants', woundsMax: 'PB max', altitude: 'Hauteur au-dessus du sol (m)', size: 'Taille', cranDeTaille: 'Cran de Taille', advantage: 'Avantage', blessuresRecues: 'Blessures reçues de la touche', armureDuCorps: 'Armure portée au corps', armureDeMetal: 'Armure de métal portée', enCourse: 'En train de courir', meilleureArme: 'Dégâts de la meilleure arme', armesAPoudre: 'Armes à poudre portées', piecesEnEtat: 'Pièces en état', allonge: 'Allonge de l’arme de mêlée : 0 Personnelle, 3 Moyenne, 4 Longue, 6 Considérable', joursSansManger: 'Jours sans manger', initiativeDeCombat: 'Initiative de combat', age: 'Âge', blessuresCritiques: 'Blessures critiques portées', destin: 'Points de Destin', mouvement: 'Mouvement', altitudeEnPieds: 'Altitude en pieds, négative sous la surface', excesDeProfondeur: 'Pieds sous la profondeur sûre', chance: 'Points de Chance', focalisation: 'DR de Focalisation en cours', minutesDepuisCorruption: 'Minutes depuis son dernier gain de Corruption', heuresDepuisLaMort: 'Heures depuis sa mort', corruption: 'Points de Corruption', peche: 'Points de Péché', echelonDeStatut: 'Échelon de Statut : 0 Bronze, 1 Argent, 2 Or' });

/** QUANTIFICATEUR sur le groupe des héros (`partyDead`/`skill`/`career`/`species`/`status`) — déclaré
 *  au module : sous le `lazy` de `conditionSchema`, ses cinq sites rendaient 1 475 nœuds jumeaux. */
export const partyWhoSchema = enumNomme({ any: 'un héros au moins', majorite: 'plus de la moitié du groupe', all: 'tout le groupe' });

/** SÉLECTEUR de héros (`PartySelector`, `engine/flowCore.ts`) : le quantificateur, ou le héros que désigne
 *  un état de campagne de forme `heros` (`{ etat }`). */
export const partySelectorSchema = z.union([
  variante('Quantificateur du groupe', partyWhoSchema),
  herosDeLEtatSchema,
]);

/** Cause d'effarouchement testée par la Condition `startleCause` (Nerveux, `LDB 85 l.197`). */
export const startleCauseSchema = enumNomme({ noise: 'Bruits forts', magic: 'Magie' });

/** Nature de l'appartenance testée par la Condition `has`. */
export const hasWhatSchema = enumNomme({ group: 'le Groupe', talent: 'le Talent', trait: 'le Trait', psych: 'l’état psy', immunity: 'l’Immunité', skill: 'la Compétence', possession: 'l’objet possédé', arme: 'l’arme tenue', objet: 'l’effet de l’objet', effet: 'l’effet durable', sequelle: 'la séquelle', sort: 'le Sort connu' });

/** Le `what` d'une branche de la Condition `has`, NOMMÉ par `hasWhatSchema`. */
const whatDeHas = <W extends z.output<typeof hasWhatSchema>>(what: W) =>
  enumNomme(tableTotale([what], (cle) => libelleDeValeur(hasWhatSchema, cle)));

const sujetDeHas = { kind: z.literal('has'), who: actorRefSchema };
const metaDeHas = { kind: { label: 'type' }, who: { label: 'acteur' }, what: { label: 'objet' }, ref: { label: 'référence' } };

/** Les variantes de `has` que le régime du Talent ne change pas. */
const variantesDeHas = {
  group: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('group'), ref: ref(idDe('groupe', CIBLE_D_APPARTENANCE, { nue: true })) }), metaDeHas), 'hasConditionDe', 'has.group'),
  trait: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('trait'), ref: ref('trait') }), metaDeHas), 'hasConditionDe', 'has.trait'),
  psych: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('psych'), ref: ref('psychology') }), metaDeHas), 'hasConditionDe', 'has.psych'),
  immunity: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('immunity'), ref: ref('damageType') }), metaDeHas), 'hasConditionDe', 'has.immunity'),
  arme: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('arme'), ref: ref('trapping') }), metaDeHas), 'hasConditionDe', 'has.arme'),
  /** La Spécialisation nommée, sinon une au moins, possédée (`ActorView.possede`). ADE II 04 l.162 ; EW 18 l.9 */
  skill: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('skill'), ref: refOuSpec('skill') }), metaDeHas), 'hasConditionDe', 'has.skill'),
  /** Un objet possédé, porté ou rangé (`ActorView.possessions`). HEPG 40 l.5 */
  possession: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('possession'), ref: ref('trapping') }), metaDeHas), 'hasConditionDe', 'has.possession'),
  objet: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('objet'), ref: ref('trapping') }), metaDeHas), 'hasConditionDe', 'has.objet'),
  sort: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('sort'), ref: ref('spell') }), metaDeHas), 'hasConditionDe', 'has.sort'),
  /** Une séquelle durable de l'acteur (`ActorView.sequelles`). HEPG 45 l.55 */
  sequelle: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('sequelle'), ref: ref('trauma') }), metaDeHas), 'hasConditionDe', 'has.sequelle'),
  /** Un effet durable qui agit sur l'acteur (`ActorView.effetsDurables`), celui qui désigne `surLeSort` quand il est dit.
   *  HEPG 45 l.55 ; HEPG 47 l.59 */
  effet: marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('effet'), effet: effetDurableSchema, surLeSort: ref('spell').optional() }), { kind: metaDeHas.kind, who: metaDeHas.who, what: metaDeHas.what, effet: { label: 'effet durable' }, surLeSort: { label: 'Sort que l’effet désigne', texte: { regime: 'technique' } } }), 'hasConditionDe', 'has.effet'),
};

/** Condition `has` : `what` désigne le catalogue de sa référence ; `regimeDuTalent`, si celle d'un Talent admet l'argument de l'option
 *  englobante (`choix`, rempli par `avecLArgument`). VDM 11 l.475 */
const hasConditionDe = (regimeDuTalent: RegimeDePorteur) => z.discriminatedUnion('what', [
  variantesDeHas.group,
  marquerProduit(nommerChamps(z.strictObject({ ...sujetDeHas, what: whatDeHas('talent'), ref: refOuSpec<'talent', Record<never, never>>('talent', undefined, regimeDuTalent) }), metaDeHas), 'hasConditionDe', 'has.talent'),
  variantesDeHas.trait,
  variantesDeHas.psych,
  variantesDeHas.immunity,
  variantesDeHas.arme,
  variantesDeHas.skill,
  variantesDeHas.possession,
  variantesDeHas.objet,
  variantesDeHas.sort,
  variantesDeHas.sequelle,
  variantesDeHas.effet,
]);
export const hasConditionSchema = hasConditionDe('specSeule');

/** Ce que mesure un écart de Statut (`ecartDeStatuts`, `engine/social.ts`). LDB 08 l.9-11 */
export const ecartDeStatutSchema = enumNomme({ echelon: 'en Échelons, de −2 à 2', statut: 'qui est au-dessus : 1, 0 ou −1' });
export type EcartDeStatut = z.output<typeof ecartDeStatutSchema>;

const charRefSchema = nommerChamps(z.strictObject({ who: actorRefSchema, characteristic: charKeySchema, bonus: z.boolean().optional() }), { who: { label: "acteur"  }, characteristic: { label: "caractéristique" }, bonus: { label: "bonus" } });
/** L'État dont une comparaison lit les pions, ou ceux dont elle lit la somme, tous sous une liste vide. LDB 43 l.42 ; PDTC 27 l.91 */
const etatsComptesSchema = z.union([variante('Un État', idDe('etat')), variante('Plusieurs États', listeSansCle(z.array(idDe('etat'))))]);
const compareSubjectSchema = z.union([
  nommerChamps(z.strictObject({ who: actorRefSchema, field: actorFieldSchema }), { who: { label: "acteur"  }, field: { label: "champ"  } }),
  nommerChamps(z.strictObject({ who: actorRefSchema, condition: etatsComptesSchema }), { who: { label: "acteur"  }, condition: { label: "condition" , hint: "Plusieurs : leur somme ; liste vide : tous les États", texte: { regime: "technique"} } }),
  charRefSchema,
  nommerChamps(z.strictObject({ who: actorRefSchema, skill: ref('skill') }), { who: { label: "acteur" }, skill: { label: "compétence" } }),
  nommerChamps(z.strictObject({ who: actorRefSchema, dosesDuJour: ref('trapping') }), { who: { label: "acteur" }, dosesDuJour: { label: "doses prises ce jour" } }),
  nommerChamps(z.strictObject({ who: actorRefSchema, ecart: ecartDeStatutSchema }), { who: { label: "acteur" }, ecart: { label: "écart de Statut avec l’autre acteur" } }),
  nommerChamps(z.strictObject({ who: actorRefSchema, ecartAvecLeLieu: z.literal('echelon') }), { who: { label: "acteur" }, ecartAvecLeLieu: { label: "écart d’Échelon avec l’établissement où se tient le groupe" } }),
  nommerChamps(z.strictObject({ who: actorRefSchema, jauge: ref('jauge') }), { who: { label: "acteur" }, jauge: { label: "score de la jauge", hint: "D’un navire : celle du bord où il se tient" } }),
]);
/** La valeur d'une Caractéristique (ou de son Bonus) d'un acteur, à son `factor`. */
const valeurDeCaracteristiqueSchema = nommerChamps(z.strictObject({ who: actorRefSchema, characteristic: charKeySchema, bonus: z.boolean().optional(), factor: z.number().optional() }), { who: { label: "acteur"  }, characteristic: { label: "caractéristique" }, bonus: { label: "bonus" }, factor: { label: "facteur" } });
/** `CompareSubject & { factor?: number }` (`engine/flowCore.ts`) : l'UNION des branches de `CompareSubject`, chacune
 *  portant son `factor`, car un `z.intersection` d'une union de `strictObject` refuse les clés propres à chaque branche. */
const compareValueSchema = z.union([
  nommerNoeud(z.number(), { label: 'nombre' }),
  nommerChamps(z.strictObject({
    who: actorRefSchema,
    field: actorFieldSchema,
    factor: z.number().optional(),
  }), { who: { label: "acteur"  }, field: { label: "champ"  }, factor: { label: "facteur" } }),
  nommerChamps(z.strictObject({ who: actorRefSchema, condition: etatsComptesSchema, factor: z.number().optional() }), { who: { label: "acteur"  }, condition: { label: "condition" , hint: "Plusieurs : leur somme ; liste vide : tous les États", texte: { regime: "technique"} }, factor: { label: "facteur" } }),
  valeurDeCaracteristiqueSchema,
  variante('Valeur liée', nommerChamps(z.strictObject({ tire: z.string().min(1) }), { tire: { label: "valeur liée", texte: { regime: "technique" } } })),
]);

/** Condition `skill` : sa Compétence et sa spécialisation résolvent au catalogue (`refOuSpec`). */
const conditionDeCompetenceSchema = refOuSpec('skill', {
  kind: nommerNoeud(z.literal('skill'), { nom: 'type' }),
  advances: nommerNoeud(z.number().optional(), { nom: 'augmentations' }),
  who: nommerNoeud(partySelectorSchema.optional(), { nom: 'acteur' }),
});

/** `{ kind: 'talent' }` — un héros du groupe porte le Talent (Béni (Manann) : MDG 15 l.157). */
const conditionDeTalentSchema = refOuSpec('talent', {
  kind: nommerNoeud(z.literal('talent'), { nom: 'type' }),
  /** AA 12 l.43 ; HEPG 45 l.71 */
  rang: nommerNoeud(z.number().int().min(2).optional(), { nom: 'rang au moins' }),
  who: nommerNoeud(partySelectorSchema.optional(), { nom: 'acteur' }),
  portee: nommerNoeud(porteeDeCotisationSchema.optional(), { nom: 'Cotisation de la compagnie' }),
});

/** Conditions de groupe dont l'atelier peut construire un brouillon avant le choix d'une entrée. */
const conditionDeCarriereSchema = ref(idDe('career', undefined, { nue: true }), {
  kind: nommerNoeud(z.literal('career'), { nom: 'type' }),
  /** HEPG 35 l.41 */
  acheve: nommerNoeud(z.number().int().min(1).optional(), { nom: 'rang achevé' }),
  who: nommerNoeud(partySelectorSchema.optional(), { nom: 'acteur' }),
});

/** `{ kind: 'species' }` — un héros du groupe est de l'Espèce (`flowCore.ts`, `evalCondition`). */
const conditionDEspeceSchema = ref(idDe('species', undefined, { nue: true }), {
  kind: nommerNoeud(z.literal('species'), { nom: 'type' }),
  who: nommerNoeud(partySelectorSchema.optional(), { nom: 'acteur' }),
});

/** `{ kind: 'race' }` — un héros du groupe est d'une Espèce de cette race (`species.refChar`). DPG 22 l.7, l.59 */
const conditionDeRaceSchema = ref(idDe('race', undefined, { nue: true }), {
  kind: nommerNoeud(z.literal('race'), { nom: 'type' }),
  who: nommerNoeud(partySelectorSchema.optional(), { nom: 'acteur' }),
});

/** `{ kind: 'motivation' }` — un héros du groupe a cette Motivation. LDB 17 l.81 */
const conditionDeMotivationSchema = ref(idDe('motivation', undefined, { nue: true }), {
  kind: nommerNoeud(z.literal('motivation'), { nom: 'type' }),
  who: nommerNoeud(partySelectorSchema.optional(), { nom: 'acteur' }),
});

/** `{ kind: 'classeDeCarriere' }` — un héros du groupe est de l'une des Classes `classes` (`classesDeCarriere`) : celle de
 *  sa carrière courante, ou, `depuis: 'toujours'`, de l'une de ses carrières. LDB 23 l.197 ; AA 12 l.5 */
const conditionDeClasseSchema = marquerProduit(nommerChamps(z.strictObject({
  kind: z.literal('classeDeCarriere'),
  classes: refs('classe', { min: 1 }),
  depuis: enumNomme({ toujours: 'l’une de ses carrières, passées comprises' }).optional(),
}), { kind: { label: 'type' }, classes: { label: 'classes', texte: { regime: 'technique' } }, depuis: { label: 'depuis' } }), 'conditionDe', 'condition.classeDeCarriere');

export const capaciteDeCombatSchema = z.lazy(() => {
  const combat = combatFeatureSchema.unwrap();
  const champs = metaDesChamps(combat, { exigees: true });
  const capacites = (Object.keys(champs) as (keyof typeof champs)[])
    .filter((cle) => combat.shape[cle].safeParse(true).success);
  return enumNomme(tableTotale(capacites, (cle) => champs[cle].label));
});

/** EDOC 13 l.234, l.262-266 */
export const domaineDuChaosSchema = enumNomme({
  nurgle: 'Nurgle',
  slaanesh: 'Slaanesh',
  tzeentch: 'Tzeentch',
  indivisible: 'Indivisible',
});

/**
 * Forme de la Condition réservée : même validation d’entrée dans les deux régimes, puis seul le
 * régime de Psychologie ou de Sort admet la condition. LDB 21 l.19, l.39, l.48 ; PDTC 27 l.63.
 */
export const conditionCibleEnVueSchema = marquerProduit(nommerChamps(z.strictObject({
  kind: z.literal('cibleEnVue'),
  hostiles: z.literal(true).optional(),
}), { kind: { label: 'type' }, hostiles: { label: 'hostiles seulement' } }, { typeNomme: 'ConditionCibleEnVue' }), 'conditionDe', 'condition.cibleEnVue');
export type ConditionCibleEnVue = z.output<typeof conditionCibleEnVueSchema>;

/** Condition réservée `allieAuContact` : un allié au contact du porteur vérifie `tel`, évaluée avec cet allié pour
 *  `target`. Seuls les `effects` de Trait l'admettent, aux déclencheurs du relevé de Round. LDB 85 l.335 */
export const conditionAllieAuContactSchema = marquerProduit(nommerChamps(z.strictObject({
  kind: z.literal('allieAuContact'),
  // Le renvoi récursif de l'algèbre (`LienRecursif`, refermé par `ConditionDans`) : `tel` est une Condition fermée.
  tel: z.lazy((): z.ZodType => conditionSchema) as unknown as z.ZodType<LienRecursif>,
}), { kind: { label: 'type' }, tel: { label: 'tel que' } }, { typeNomme: 'ConditionAllieAuContact' }), 'conditionDe', 'condition.allieAuContact');
export type ConditionAllieAuContact = Extract<Condition, { kind: 'allieAuContact' }>;

/** Un créneau de la journée : depuis une heure, jusqu'à une autre, chacune facultative (`dansLeCreneau`, `engine/clock.ts`). */
export const creneauHoraireSchema = () => marquerProduit(nommerChamps(z.strictObject({
  afterHour: z.number().optional(),
  afterMinute: z.number().optional(),
  beforeHour: z.number().optional(),
  beforeMinute: z.number().optional(),
}), { afterHour: { label: "après cette heure" }, afterMinute: { label: "après cette minute" }, beforeHour: { label: "avant cette heure" }, beforeMinute: { label: "avant cette minute" } }), 'creneauHoraireSchema', 'creneau');
/** Condition `astreVisible` : l'astre, ou celui de l'argument de la Qualité, est dans le ciel et le porteur en plein air. ADE II 04 l.167 */
export const conditionAstreVisibleSchema = marquerProduit(nommerChamps(z.strictObject({
  kind: z.literal('astreVisible'),
  astre: ref(ouReserve(idDe('astre', undefined, { nue: true }), ARG_TEMPLATE)),
}), { kind: { label: 'type' }, astre: { label: 'astre' } }, { typeNomme: 'ConditionAstreVisible' }), 'conditionDe', 'condition.astreVisible');
export type ConditionAstreVisible = z.output<typeof conditionAstreVisibleSchema>;

/** Condition réservée `respectDesExigences` : le porteur respecte les exigences du dieu depuis `jours` jours. ADE II 04 l.159 */
export const conditionRespectDesExigencesSchema = marquerProduit(nommerChamps(z.strictObject({
  kind: z.literal('respectDesExigences'),
  dieu: ref(ouReserve(idDe('god', undefined, { nue: true }), ARG_TEMPLATE)),
  jours: z.number().int().positive(),
}), { kind: { label: 'type' }, dieu: { label: 'dieu' }, jours: { label: 'jours consécutifs' } }, { typeNomme: 'ConditionRespectDesExigences' }), 'conditionDe', 'condition.respectDesExigences');
export type ConditionRespectDesExigences = z.output<typeof conditionRespectDesExigencesSchema>;

/** Les branches de Condition composent leurs opérandes et un renvoi vers la même algèbre. */
function branchesDeCondition<R>(renvoi: z.ZodType<R>, admises: readonly ConditionReservee[], regimeDuTalent: RegimeDePorteur) {
  const reservee = <T extends z.ZodType>(kind: ConditionReservee, branche: T) => {
    if (admises.includes(kind)) return branche;
    // Hors de sa famille, la branche ne déclare que son `kind` : ses champs n'y sont ni lus ni offerts.
    return marquerProduit(nommerChamps(z.object({ kind: z.literal(kind) }), { kind: { label: 'type' } }), 'conditionDe', `condition.${kind}`).transform((_v, ctx) => {
      ctx.addIssue({ code: 'custom', message: `Condition « ${kind} » : réservée à la famille qui l'admet (régime « condition.${kind} », src/data/schemas/grammaire/mecanique.ts) ; elle serait FAUSSE en silence ici.` });
      return z.NEVER;
    });
  };
  return z.discriminatedUnion('kind', [
    variante('Toujours', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('always') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.always')),
    variante('Drapeaux', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('flag'), expr: z.string().min(1, 'Condition « flag » : le drapeau (`expr`) est vide — nommez le drapeau posé par l’Effet `setFlag`, ou retirez la Condition.').regex(/^\s*!?[^\s,!&|()]+(\s*,\s*!?[^\s,!&|()]+)*\s*$/, 'Condition « flag » : `expr` nomme des drapeaux séparés par des virgules, `!` devant un drapeau absent ; un « ou » s’écrit d’une Condition `any`.') }), { kind: { label: "type"  }, expr: { label: "expression" , texte: { regime: "technique"} } }), 'conditionDe', 'condition.flag')),
    variante('Créneau horaire', marquerProduit(nommerChamps(z.strictObject({
      kind: z.literal('time'),
      window: creneauHoraireSchema(),
    }), { kind: { label: "type"  }, window: { label: "créneau horaire" } }), 'conditionDe', 'condition.time')),
    // EDOC 08 l.163 ; MDG 15 l.290 ; EDOC 13 l.363, l.493
    variante('Possède un objet', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('hasItem'), objet: objetDonneSchema.optional(), count: z.number().optional(), portee: porteeDeCotisationSchema.optional(), duTrajet: z.literal(true).optional(), provenance: provenanceDObjetSchema.optional() }).refine((c) => !!c.objet || !!c.provenance, { path: ['objet'], message: 'Condition « hasItem » : l’objet possédé, ou la provenance de n’importe quel objet.' }), { kind: { label: "type"  }, objet: { label: "objet", hint: "Absent : tout objet de cette provenance" }, count: { label: "nombre" }, ...metaDeLaCotisation, duTrajet: { label: "dont le sujet est le trajet en cours" }, provenance: { label: "pris au corps", hint: "Le lanceur doit tenir un exemplaire venu de la cible" } }), 'conditionDe', 'condition.hasItem')),
    variante('Bourse ≥', marquerProduit(nommerChamps(z.strictObject({
      kind: z.literal('money'),
      portee: porteeDeCotisationSchema.optional(),
      atLeast: marquerProduit(nommerChamps(z.strictObject({ gold: z.number().optional(), silver: z.number().optional(), brass: z.number().optional() }), { gold: { label: "couronnes d’or" }, silver: { label: "pistoles d’argent" }, brass: { label: "sous de cuivre" } }), 'conditionDe', 'condition.money.atLeast'),
    }), { kind: { label: "type"  }, atLeast: { label: "minimum" }, ...metaDeLaCotisation }), 'conditionDe', 'condition.money')),
    // CRB 047 l.85 ; LDB 22 l.12
    variante('Activités du groupe ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('activitesDuGroupe'), atLeast: z.number().int().positive(), who: partySelectorSchema.optional() }), { kind: { label: "type"  }, atLeast: { label: "minimum" }, who: { label: "acteur"  } }), 'conditionDe', 'condition.activitesDuGroupe')),
    variante('Héros mort', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('partyDead'), who: partySelectorSchema }), { kind: { label: "type"  }, who: { label: "acteur"  } }), 'conditionDe', 'condition.partyDead')),
    variante('État de campagne', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('etat'), etat: z.string().min(1, 'Condition « etat » : nommez l’état de campagne lu.'), value: z.string().optional() }), { kind: { label: "type"  }, etat: { label: "état de campagne" , texte: { regime: "technique"} }, value: { label: "valeur" , texte: { regime: "technique"} } }), 'conditionDe', 'condition.etat')),
    variante('Compétence du groupe', conditionDeCompetenceSchema),
    variante('Talent du groupe', conditionDeTalentSchema),
    // MyEdO/game#7492
    variante('Sorts connus du groupe ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('sorts'), sorts: refs('spell', { min: 1 }).optional(), domaine: ref('domain').optional(), hors: refs('spell', { min: 1 }).optional(), min: z.number().int().min(1), who: partySelectorSchema.optional() })
      .refine((c) => c.hors === undefined || c.domaine !== undefined, { path: ['hors'], message: 'Condition « sorts » : `hors` écarte des sorts d’un Domaine : nommez `domaine`.' })
      .refine((c) => (c.sorts === undefined) !== (c.domaine === undefined), { message: 'Condition « sorts » : `sorts` (une liste) ou `domaine` (ceux d’un Domaine), exactement l’un des deux.' })
      .refine((c) => c.sorts === undefined || c.min <= new Set(c.sorts).size, { path: ['min'], message: 'Condition « sorts » : `min` dépasse le nombre de sorts listés — baissez-le, ou listez d’autres sorts.' }), { kind: { label: "type" }, sorts: { label: "sorts", texte: { regime: "technique" } }, domaine: { label: "d’un Domaine" }, hors: { label: "hors ces sorts", texte: { regime: "technique" } }, min: { label: "minimum" }, who: { label: "acteur" } }), 'conditionDe', 'condition.sorts')),
    variante('Carrière du groupe', conditionDeCarriereSchema),
    variante('Espèce du groupe', conditionDEspeceSchema),
    variante('Race du groupe', conditionDeRaceSchema),
    variante('Motivation du groupe', conditionDeMotivationSchema),
    variante('Classe de carrière', conditionDeClasseSchema),
    variante('Expert connu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('expertConnu'), trompeur: z.literal(true).optional() }), { kind: { label: "type"  }, trompeur: { label: 'beau parleur' } }), 'conditionDe', 'condition.expertConnu')),
    // DSLF 084 l.37-41 ; DSLF 085 l.11
    variante('Casier', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('casier'), gravite: graviteSchema.optional(), flagrant: z.literal(true).optional(), contrebande: z.literal(true).optional(), condamne: z.literal(true).optional() })
      .refine((c) => Object.keys(c).length > 1, { message: 'Condition « casier » : nommez ce qui s’y lit.' }), { kind: { label: "type" }, gravite: { label: "répond d’un délit au moins" }, flagrant: { label: "commis au grand jour" }, contrebande: { label: "de contrebande seule" }, condamne: { label: "déjà condamné" } }), 'conditionDe', 'condition.casier')),
    // DSLF 052 ; DSLF 053
    variante('Contact', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('contact'), sortes: refs('contact', { min: 1 }).optional(), enJeu: z.literal(true).optional(), service: serviceDuContactSchema.optional(), relation: relationDuContactSchema.optional(), partout: z.literal(true).optional() })
      .refine((c) => (c.sortes === undefined) === (c.enJeu === true), { message: 'Condition « contact » : `sortes`, ou `enJeu`, exactement l’un des deux.' }), { kind: { label: "type" }, sortes: { label: "sortes", texte: { regime: "technique" } }, enJeu: { label: "celui dont l’évolution se joue" }, service: { label: "de service au moins" }, relation: { label: "de relation au moins" }, partout: { label: "où qu’il soit, même absent" } }), 'conditionDe', 'condition.contact')),
    // DSLF 066 l.27-35
    variante('Soutien d’un établissement', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('soutien'), contacts: refs('contact', { min: 1 }).optional(), avocat: z.literal(true).optional() })
      .refine((c) => (c.contacts === undefined) === (c.avocat === true), { message: 'Condition « soutien » : `contacts`, ou `avocat`, exactement l’un des deux.' }), { kind: { label: "type" }, contacts: { label: "qui présente un Contact des sortes", texte: { regime: "technique" } }, avocat: { label: "qui fournit un avocat pour son délit" } }), 'conditionDe', 'condition.soutien')),
    variante('Sous un effet durable', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('effetDurable'), id: effetDurableSchema.optional(), surLeSort: ref('spell').optional(), sort: ref('spell').optional(), who: enumNomme({ interlocuteur: 'l’interlocuteur du dialogue' }).optional() })
      .refine((c) => (c.id === undefined) !== (c.sort === undefined), { message: 'Condition « effetDurable » : `id`, ou `sort`, exactement l’un des deux.' })
      .refine((c) => c.surLeSort === undefined || c.id !== undefined, { path: ['surLeSort'], message: 'Condition « effetDurable » : `surLeSort` précise `id`.' }), { kind: { label: "type"  }, id: { label: "effet durable" }, surLeSort: { label: 'Sort que l’effet désigne', texte: { regime: 'technique' } }, sort: { label: "d’un Sort ou d’une Prière", texte: { regime: "technique" } }, who: { label: "porté par", hint: "Vide : un membre du groupe" } }), 'conditionDe', 'condition.effetDurable')),
    variante('Statut du groupe ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('status'), atLeast: statutSchema, who: partySelectorSchema.optional(), carriere: enumNomme({ entree: 'au Statut d’entrée de sa carrière' }).optional() }), { kind: { label: "type"  }, atLeast: { label: "minimum" }, who: { label: "acteur"  }, carriere: { label: "Statut lu" } }), 'conditionDe', 'condition.status')),
    variante('Valeur du porteur (comparaison)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('compare'), subject: compareSubjectSchema, op: compareOpSchema, value: compareValueSchema }).superRefine((o, ctx) => {
      // La Taille de deux acteurs se compare en cran, jamais en catégorie absolue. LDB 85 l.342-354 ; CRB 115 l.206-216
      const champDe = (c: object): unknown => ('field' in c ? c.field : undefined);
      const valeur = typeof o.value === 'object' ? champDe(o.value) : undefined;
      if (valeur === 'size') ctx.addIssue({ code: 'custom', path: ['value', 'field'], message: 'compare : la Taille d’un autre acteur se lit en « cranDeTaille », des deux côtés.' });
      if ((champDe(o.subject) === 'cranDeTaille') !== (valeur === 'cranDeTaille')) ctx.addIssue({ code: 'custom', path: ['value'], message: 'compare : « cranDeTaille » se compare au « cranDeTaille » d’un autre acteur, jamais à un littéral ni à un autre champ.' });
      if (('ecart' in o.subject || 'ecartAvecLeLieu' in o.subject) && typeof o.value !== 'number') ctx.addIssue({ code: 'custom', path: ['value'], message: 'compare : un écart de Statut se compare à un nombre.' });
    }), { kind: { label: "type"  }, subject: { label: "sujet" }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.compare')),
    variante('Marge (DR)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('slThreshold'), op: compareOpSchema, value: z.union([nommerNoeud(z.number(), { label: 'nombre' }), valeurDeCaracteristiqueSchema, variante('Palier', palierDuJetSchema)]), de: drLuSchema.optional() }), { kind: { label: "type"  }, op: { label: "opération"  }, value: { label: "valeur" }, de: { label: "DR lu" } }), 'conditionDe', 'condition.slThreshold')),
    variante('Maladresse du Test', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('maladresse') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.maladresse')),
    variante('Incantation Critique', reservee('incantationCritique', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('incantationCritique') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.incantationCritique'))),
    // ADE3 64 l.21
    variante('Cibles atteintes par le Sort', reservee('touches', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('touches'), op: compareOpSchema, value: z.number().int().min(0) }), { kind: { label: "type" }, op: { label: "opération" }, value: { label: "valeur" } }), 'conditionDe', 'condition.touches'))),
    variante('Localisation touchée', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('location'), is: hitLocationSchema }), { kind: { label: "type"  }, is: { label: "valeur attendue"  } }), 'conditionDe', 'condition.location')),
    variante('Type d’attaque', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('attackKind'), is: attackKindSchema }), { kind: { label: "type"  }, is: { label: "valeur attendue" , texte: { regime: "technique"} } }), 'conditionDe', 'condition.attackKind')),
    variante('Type des Dégâts', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('typeDesDegats'), is: ref('damageType') }), { kind: { label: "type"  }, is: { label: "Type de Dégâts"  } }), 'conditionDe', 'condition.typeDesDegats')),
    variante('Arme adverse', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('armeAdverse'), is: armeAdverseSchema }), { kind: { label: "type"  }, is: { label: "valeur attendue"  } }), 'conditionDe', 'condition.armeAdverse')),
    variante('Arme du Groupe', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('armeDuGroupe'), marqueur: marqueurDeGroupeSchema.optional(), groupe: ref('weaponGroup').optional() })
      .refine((c) => (c.marqueur === undefined) !== (c.groupe === undefined), { message: 'Condition « armeDuGroupe » : `marqueur`, ou `groupe`, exactement l’un des deux.' }), { kind: { label: "type"  }, marqueur: { label: "Groupes marqués"  }, groupe: { label: "Groupe" } }), 'conditionDe', 'condition.armeDuGroupe')),
    variante('Cause d’effarouchement', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('startleCause'), is: startleCauseSchema }), { kind: { label: "type"  }, is: { label: "valeur attendue"  } }), 'conditionDe', 'condition.startleCause')),
    variante('Blessures infligées', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('woundsDealt'), op: compareOpSchema, value: z.number() }), { kind: { label: "type"  }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.woundsDealt')),
    variante('Écart d’Avantage (engagés)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('engagedAdvantageGap'), op: compareOpSchema, value: z.number() }), { kind: { label: "type"  }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.engagedAdvantageGap')),
    variante('Avance d’Avantage (sur tous les engagés)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('engagedAdvantageLead'), op: compareOpSchema, value: z.number() }), { kind: { label: "type"  }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.engagedAdvantageLead')),
    variante('Ennemi en Ligne de Vue', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('foeInLoS') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.foeInLoS')),
    variante('Caché de l’ennemi (hors de vue)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('hiddenFromFoes') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.hiddenFromFoes')),
    // ADE II 04 l.367 ; VDM 08 l.522-534
    variante('Éclairage de la case', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('eclairage'), who: actorRefSchema, est: listeSansCle(z.array(enumNomme({ plein: 'la pleine lumière', penombre: 'la pénombre', noir: 'le noir' })).min(1)) }), { kind: { label: "type" }, who: { label: "acteur" }, est: { label: "éclairages" } }), 'conditionDe', 'condition.eclairage')),
    // LDB 48 l.780-787
    variante('Terrain sous le corps', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('terrain'), who: actorRefSchema, est: refs('terrain', { min: 1 }) }), { kind: { label: "type" }, who: { label: "acteur" }, est: { label: "terrains", texte: { regime: "technique" } } }), 'conditionDe', 'condition.terrain')),
    // LDB 43 l.115
    variante('En plein air', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('pleinAir') }), { kind: { label: "type" } }), 'conditionDe', 'condition.pleinAir')),
    // MDG 10 l.284
    variante('Le navire calcule l’Humeur de Manann', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('calculDHumeur') }), { kind: { label: "type" } }), 'conditionDe', 'condition.calculDHumeur')),
    // VDM 15 l.336-340 ; VDM 12 l.147
    variante('Milieu du site', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('milieu'), est: refs('milieu', { min: 1 }) }), { kind: { label: "type" }, est: { label: "milieux", texte: { regime: "technique" } } }), 'conditionDe', 'condition.milieu')),
    // LDB 48 l.335-365 ; LDB 42 l.159-165 ; VDM 10 l.413
    variante('Regarde dans la direction', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('regarde'), vers: enumNomme({ caster: LIBELLES_D_ACTEUR.caster, point: 'le point visé', feu: 'un feu qui brûle' }), feuMaxM: z.number().positive().optional(), qui: enumNomme({ adversaire: 'un adversaire du lanceur' }).optional() })
      .refine((c) => c.feuMaxM === undefined || c.vers === 'feu', { path: ['feuMaxM'], message: '« feuMaxM » borne un feu : écrire « vers: feu ».' }), { qui: { label: "qui regarde", hint: "Vide : la cible" }, feuMaxM: { label: "largeur de la flamme au plus (m)", hint: "Vide : tous les feux" }, kind: { label: "type" }, vers: { label: "regardé" } }), 'conditionDe', 'condition.regarde')),
    variante('En espace clos', reservee('enEspaceClos', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('enEspaceClos') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.enEspaceClos'))),
    variante('Engagé avec un ennemi', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('engaged'), auDebutDuTour: z.literal(true).optional() }), { kind: { label: "type"  }, auDebutDuTour: { label: 'au début de son Tour', hint: 'Lu par la seule ouverture d’une manœuvre' } }), 'conditionDe', 'condition.engaged')),
    variante('A bougé ou agi ce tour', reservee('aBougeOuAgi', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('aBougeOuAgi') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.aBougeOuAgi'))),
    variante('Le Momentum en jeu à la pose de l’État', reservee('elanEnJeu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('elanEnJeu') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.elanEnJeu'))),
    // Sans `etat` : l'événement est causé par ce sort, de ce lanceur ; avec : la cible porte un pion de l'État dû à lui. EDOC 13 l.443
    variante('Par ce Sort', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('parCeSort'), etat: ref('etat').optional() }), { kind: { label: "type"  }, etat: { label: "État dû au sort" } }), 'conditionDe', 'condition.parCeSort')),
    variante('Astre visible, en plein air', conditionAstreVisibleSchema),
    // CRB 071 l.507 ; CRB 074 l.11, l.39
    variante('Le Sort en jeu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('sortEnJeu'), est: enumNomme({ durable: 'À durée', protecteur: 'De protection' }) }), { kind: { label: "type" }, est: { label: "nature" } }), 'conditionDe', 'condition.sortEnJeu')),
    // ADE II 04 l.161
    variante('Objet identifié par un porteur qui parle', reservee('objetIdentifie', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('objetIdentifie') }), { kind: { label: "type" } }), 'conditionDe', 'condition.objetIdentifie'))),
    variante('Exigences d’un dieu respectées', reservee('respectDesExigences', conditionRespectDesExigencesSchema)),
    // EDOC 08 l.50, l.92
    variante('Étape de voyage en saison froide', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('etapeEnSaisonFroide') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.etapeEnSaisonFroide')),
    // Lustria 83 l.60, l.72 ; LSS 36 l.21
    variante('Issue d’une Activité de l’Étape', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('issueDEtape'), issue: stageOutcomeSchema }), { kind: { label: "type" }, issue: { label: "issue obtenue" } }), 'conditionDe', 'condition.issueDEtape')),
    variante('Hors de son terrain', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('horsDeSonTerrain') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.horsDeSonTerrain')),
    // Définie par la règle `legitime-defense`. LDB 14 l.102 ; LDB 40 l.25-31
    variante('En légitime défense', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('legitimeDefense') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.legitimeDefense')),
    variante('Allié au contact', reservee('allieAuContact', conditionAllieAuContactSchema)),
    variante('Test d’une action', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('testDAction'), action: ref('action') }), { kind: { label: "type" }, action: { label: "action" } }), 'conditionDe', 'condition.testDAction')),
    // `gibier` : la bête visée, `null` au petit gibier ; `milieux` : ceux du site du Test. LDB 10 l.864, l.915 ; DSLF 118 l.17 ; DSLF 121 l.13-15
    variante('Test d’une Activité', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('testDActivite'), activite: ref('activity'), gibier: ref('trapping').nullable().optional(), milieux: refs('milieu', { min: 1 }).optional() }), { kind: { label: "type" }, activite: { label: "Activité" }, gibier: { label: "gibier visé" }, milieux: { label: "terrain, l’un d’eux", texte: { regime: "technique" } } }), 'conditionDe', 'condition.testDActivite')),
    variante('Pendant un Round de combat', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('roundDeCombat') }), { kind: { label: "type"  } }), 'conditionDe', 'condition.roundDeCombat')),
    // `connues` : le porteur tient le Savoir d'une région de son lieu ou de sa route. CRB 021 l.452, l.530, l.732
    variante('Sur les eaux', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('surLesEaux'), voie: ref('voieDeDeplacement').optional(), connues: z.literal(true).optional() }), { kind: { label: "type" }, voie: { label: "voie", hint: "Absente : toutes les eaux" }, connues: { label: "connues du porteur", hint: "Il a le Savoir de la région" } }), 'conditionDe', 'condition.surLesEaux')),
    variante('Distance à l’ennemi le plus proche', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('nearestFoe'), op: compareOpSchema, value: z.number() }), { kind: { label: "type"  }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.nearestFoe')),
    variante('Capacité de combat', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('capability'), who: actorRefSchema, id: capaciteDeCombatSchema, op: compareOpSchema.optional(), value: z.number().optional() }), { kind: { label: "type"  }, who: { label: "acteur"  }, id: { label: "capacité" }, op: { label: "opération"  }, value: { label: "valeur" } }), 'conditionDe', 'condition.capability')),
    variante('Camp / relation', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('relation'), who: actorRefSchema, is: relationOrCampSchema }), { kind: { label: "type"  }, who: { label: "acteur"  }, is: { label: "valeur attendue"  } }), 'conditionDe', 'condition.relation')),
    variante('Possède (Groupe, Talent, Trait…) ou subit', regimeDuTalent === 'specSeule' ? hasConditionSchema : hasConditionDe(regimeDuTalent)),
    variante('Domaine du Chaos du lanceur', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('casterChaosDomain'), is: domaineDuChaosSchema }), { kind: { label: "type"  }, is: { label: "domaine" } }), 'conditionDe', 'condition.casterChaosDomain')),
    /** VDM 12 l.50 */
    variante('Domaine de l’objet', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('domaineDeLObjet'), parmi: refs('domain', { min: 1 }) }), { kind: { label: "type" }, parmi: { label: "domaines", texte: { regime: "technique" } } }), 'conditionDe', 'condition.domaineDeLObjet')),
    variante('Atteinte VISIBLE (apparence)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('visiblePassive'), who: actorRefSchema }), { kind: { label: "type"  }, who: { label: "acteur"  } }), 'conditionDe', 'condition.visiblePassive')),
    /** AA 10 l.96 ; VDM 04 l.262 */
    variante('Est un ouvrage de guerre', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('ouvrage'), who: actorRefSchema, sortes: z.array(ouvrageSchema).min(1) }), { kind: { label: "type"  }, who: { label: "acteur"  }, sortes: { label: "sortes" } }), 'conditionDe', 'condition.ouvrage')),
    variante('Est un NAVIRE', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('navire'), who: actorRefSchema, voiles: z.literal(true).optional() }), { kind: { label: "type"  }, who: { label: "acteur"  }, voiles: { label: "à voiles" } }), 'conditionDe', 'condition.navire')),
    variante('Est un personnage joueur', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('personnageJoueur'), who: actorRefSchema }), { kind: { label: "type" }, who: { label: "acteur" } }), 'conditionDe', 'condition.personnageJoueur')),
    // CRB 115 l.136, l.308 ; LDB 85 l.179
    variante('Immunisé à la Psychologie', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('immunitePsychologique'), who: actorRefSchema }), { kind: { label: "type" }, who: { label: "acteur" } }), 'conditionDe', 'condition.immunitePsychologique')),
    // LDB 48 l.393
    variante('Est profane', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('profane'), who: actorRefSchema }), { kind: { label: "type" }, who: { label: "acteur" } }), 'conditionDe', 'condition.profane')),
    variante('L’interlocuteur est de l’un des Groupes, ou celui que le Sort vise', reservee('interlocuteur', marquerProduit(nommerChamps(z.strictObject({
      kind: z.literal('interlocuteur'), groupes: refs('groupe', { min: 1, sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
      /** La cible du Sort, dont l'id se fige à la pose (`figerLaCible`, `engine/ops.ts`). VDM 08 l.548 */
      cibleDuSort: z.union([variante('La cible du Sort', z.literal(true)), variante('Son id', z.string())]).optional(),
    }).superRefine((c, ctx) => {
      if ((c.groupes === undefined) === (c.cibleDuSort === undefined)) ctx.addIssue({ code: 'custom', path: ['groupes'], message: 'interlocuteur : exactement l’un de `groupes` et `cibleDuSort`.' });
    }), { kind: { label: "type" }, groupes: { label: "groupes", texte: { regime: "technique" } }, cibleDuSort: { label: "celui que le Sort vise", texte: { regime: "technique" } } }), 'conditionDe', 'condition.interlocuteur'))),
    variante('Écart de Statut avec l’interlocuteur', reservee('ecartAvecLInterlocuteur', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('ecartAvecLInterlocuteur'), ecart: ecartDeStatutSchema, op: compareOpSchema, value: z.number().int() }), { kind: { label: "type" }, ecart: { label: "écart du testeur" }, op: { label: "opération" }, value: { label: "valeur" } }), 'conditionDe', 'condition.ecartAvecLInterlocuteur'))),
    variante('Cible de l’affliction ou du Sort en vue', reservee('cibleEnVue', conditionCibleEnVueSchema)),
    variante('Environnement de la scène', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('environnement'), est: environnementDeSceneSchema }), { kind: { label: "type" }, est: { label: "environnement" } }), 'conditionDe', 'condition.environnement')),
    variante('Tenant d’un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('tenant'), lieu: refDeLieuSchema.optional(), tenant: tenantDesigneSchema }), { kind: { label: "type" }, lieu: { label: "lieu" }, tenant: { label: "tenant" } }), 'conditionDe', 'condition.tenant')),
    // Lustria 86 l.98, l.100 ; Lustria 87 l.139
    variante('Le groupe dirige un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('dirigeant'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.dirigeant')),
    variante('Faction présente en un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('presente'), lieu: refDeLieuSchema, faction: ref('faction') }), { kind: { label: "type" }, lieu: { label: "lieu" }, faction: { label: "faction" } }), 'conditionDe', 'condition.presente')),
    variante('Attitude d’une faction', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('attitude'), faction: ref('faction'), relation: relationSchema }), { kind: { label: "type" }, faction: { label: "faction" }, relation: { label: "relation" } }), 'conditionDe', 'condition.attitude')),
    variante('Position de la compagnie du groupe', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('position'), lieu: refDeLieuSchema }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.position')),
    // Lustria 86 l.30, l.64, l.74, l.98 ; DSLF 059 l.5, l.29 ; DSLF 060 ; DSLF 061 l.11 ; DSLF 099 l.43
    variante('Établissements bâtis d’un lieu ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('etablissements'), lieu: refDeLieuSchema.optional(), sortes: refs('serviceDeLieu', { min: 1 }), min: z.number().int().min(1), enFonction: z.literal(true).optional(), duHeros: z.literal(true).optional(), partout: z.literal(true).optional(), deSonDieu: z.literal(true).optional(), adhesion: enumNomme({ aRejoindre: 'que le héros peut rejoindre', enDette: 'dont le héros doit le quota', membre: 'dont le héros est, sans quota dû' }).optional(), niveau: z.number().int().min(1).optional(), pour: ref('activity').optional(), marque: marqueLueSchema.optional() }).superRefine((v, ctx) => {
      if (v.duHeros && v.adhesion) ctx.addIssue({ code: 'custom', path: ['adhesion'], message: '`duHeros` et `adhesion` choisissent chacun les établissements comptés : l’un ou l’autre.' });
      if (v.partout && !v.duHeros) ctx.addIssue({ code: 'custom', path: ['partout'], message: '`partout` étend `duHeros` à toute la carte.' });
      if (v.pour && v.niveau === undefined) ctx.addIssue({ code: 'custom', path: ['pour'], message: '`pour` nomme l’Activité pour laquelle `niveau` se lit.' });
    }).check(raffinementDeCatalogue((lire) => {
      const cat = lire.catalogueLu('serviceDeLieu');
      return (v, ctx) => { if (v.marque) refuserLaMarqueInconnue(v.sortes, v.marque.id, cat(), ctx, ['marque', 'id']); };
    })), { kind: { label: "type" }, lieu: { label: "lieu" }, sortes: { label: "sortes", texte: { regime: "technique" } }, min: { label: "minimum" }, enFonction: { label: "en fonction seulement" }, duHeros: { label: "tenus par le héros, dans toute la ville du lieu" }, partout: { label: "tenus où que ce soit" }, deSonDieu: { label: "consacrés au dieu du héros" }, adhesion: { label: "dans toute la ville du lieu, ceux" }, niveau: { label: "de ce niveau au moins" }, pour: { label: "niveau lu pour l’Activité", texte: { regime: "technique" } }, marque: { label: "qui portent la marque" } }), 'conditionDe', 'condition.etablissements')),
    // Lustria 86 l.5, l.64
    variante('Croissance d’un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('croissance'), lieu: refDeLieuSchema.optional(), croissance: ref('croissance'), palier: z.string().min(1).optional() }), { kind: { label: "type" }, lieu: { label: "lieu" }, croissance: { label: "croissance" }, palier: { label: "palier" , texte: { regime: "technique"} } }), 'conditionDe', 'condition.croissance')),
    // Lustria 86 l.30, l.68, l.78, l.86, l.94
    variante('Ravitaillement d’un lieu ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('ravitaillement'), lieu: refDeLieuSchema.optional(), min: z.number().int() }), { kind: { label: "type" }, lieu: { label: "lieu" }, min: { label: "minimum" } }), 'conditionDe', 'condition.ravitaillement')),
    // Lustria 86 l.40
    variante('Encombrement libre à flot au lieu du groupe ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('contenanceAFlot'), min: z.number().int().min(1) }), { kind: { label: "type" }, min: { label: "minimum" } }), 'conditionDe', 'condition.contenanceAFlot')),
    // LSS 41 l.9, l.13, l.53
    variante('Pendant un interlude', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('interlude'), rangee: z.string().min(1).optional() }).check(raffinementDeCatalogue((lire) => {
      const cat = lire.catalogueLu('table');
      return (v, ctx) => { if (v.rangee !== undefined) refuserLaRangeeInconnue(v.rangee, cat(), ctx); };
    })), { kind: { label: "type" }, rangee: { label: "Événement tiré par un héros", texte: { regime: "technique" } } }), 'conditionDe', 'condition.interlude')),
    // Lustria 86 l.38
    variante('Mécène d’un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('mecene'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.mecene')),
    // EDOC 08 l.25 ; MyEdO/game#6498
    variante('Mouvement du groupe en route', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('mouvementDuGroupe'), op: compareOpSchema, value: z.number() }), { kind: { label: "type" }, op: { label: "opération" }, value: { label: "valeur" } }), 'conditionDe', 'condition.mouvementDuGroupe')),
    // EDOC 08 l.25 ; MyEdO/game#6498
    variante('Groupe en route tout en selle', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('groupeEnSelle') }), { kind: { label: "type" } }), 'conditionDe', 'condition.groupeEnSelle')),
    // Lustria 83 l.56
    variante('Suivi d’une bête à un Trait', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('beteAuTrait'), trait: ref('trait') }), { kind: { label: "type" }, trait: { label: "Trait de la bête" } }), 'conditionDe', 'condition.beteAuTrait')),
    // DPG 22 l.53
    variante('Adversaire abattu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('abattu'), cible: ciblePsyExecutee, min: z.number().int().min(2).optional() }).refine((c) => c.min === undefined || 'id' in c.cible, { path: ['min'], message: 'Condition « abattu » : `min` compte les membres d’un Groupe.' }), { kind: { label: "type" }, cible: { label: "cible" }, min: { label: "au moins, dans le même combat" } }), 'conditionDe', 'condition.abattu')),
    // Lustria 87 l.83
    variante('Faveur due par le groupe', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('faveurDue'), niveaux: z.array(favorLevelSchema).min(1), auHeros: z.literal(true).optional(), continent: z.literal(true).optional() }), { kind: { label: "type" }, niveaux: { label: "niveaux" }, auHeros: { label: "due au héros" }, continent: { label: "sur le continent du lieu" } }), 'conditionDe', 'condition.faveurDue')),
    // ADE3 09 l.5, l.11, l.79
    variante('Le héros gère une Entreprise', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('gereUneEntreprise'), niveau: z.number().int().min(2).optional(), developpee: z.literal(true).optional(), sorte: ref('serviceDeLieu').optional(), investi: z.number().int().min(1).optional(), marque: marqueLueSchema.optional(), gagnant: z.string().min(1).optional(), employes: z.literal(true).optional(), rival: etatDuRivalSchema.optional() }), { kind: { label: "type" }, niveau: { label: "de niveau au moins" }, developpee: { label: "déjà développée" }, sorte: { label: "de la sorte" }, investi: { label: "où il a versé au moins (sous de cuivre)" }, marque: { label: "sous la marque" }, gagnant: { label: "après des Revenus par la Source", texte: { regime: "technique" } }, employes: { label: "qui a des employés" }, rival: { label: "son concurrent en ville" } }), 'conditionDe', 'condition.gereUneEntreprise')),
    // LDB 40 l.50, l.100
    variante('Le héros a une pénitence à faire', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('penitenceAFaire') }), { kind: { label: "type" } }), 'conditionDe', 'condition.penitenceAFaire')),
    // HEPG 51
    variante('Intrigue ouverte', marquerProduit(nommerChamps(z.strictObject({
      kind: z.literal('intrigue'), objectif: z.string().min(1).optional(), acte: rangeeDeMethodeSchema.optional(), adhesion: rangeeDeMethodeSchema.optional(), complexite: rangeeDeMethodeSchema.optional(),
    }).check(controleDesMethodesDIntrigue), {
      kind: { label: 'type' }, objectif: { label: 'objectif', texte: { regime: 'technique' } }, acte: { label: 'acte permis' }, adhesion: { label: 'adhésion au moins' }, complexite: { label: 'complexité au moins' },
    }), 'conditionDe', 'condition.intrigue')),
    // LDB 23 l.54-56 ; ADE3 11 l.29
    variante('Le héros doit un devoir cet intermède', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('devoirDIntermede') }), { kind: { label: "type" } }), 'conditionDe', 'condition.devoirDIntermede')),
    // DPG 33 l.49
    variante('L’ouvrage du héros est inachevé et sans défaut', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('ouvrageSansDefaut') }), { kind: { label: "type" } }), 'conditionDe', 'condition.ouvrageSansDefaut')),
    // Lustria 87 l.75
    variante('Blocus d’un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('blocus'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.blocus')),
    // ADE3 17 l.49-53
    variante('En terre tenue', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('terreTenue'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.terreTenue')),
    // DSLF 084 l.13-22
    variante('Le Guet veille au lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('presenceDuGuet'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.presenceDuGuet')),
    // Salzenmund 69 l.35-46 ; Salzenmund 71 l.49 ; MyEdO/game#7473
    variante('Le groupe transporte une cargaison illicite', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('lotsIllicites'), nature: ref('natureDeContrebande').optional(), couverts: z.literal(true).optional() }), { kind: { label: "type" }, nature: { label: "de cette nature ou pire" }, couverts: { label: "cachée sous autant de marchandises licites" } }), 'conditionDe', 'condition.lotsIllicites')),
    variante('Un lieu habité', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('agglomeration'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.agglomeration')),
    // Lustria 87 l.91
    variante('La jungle avance sur un lieu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('jungle'), lieu: refDeLieuSchema.optional() }), { kind: { label: "type" }, lieu: { label: "lieu" } }), 'conditionDe', 'condition.jungle')),
    // Lustria 84 l.29 ; Lustria 85 l.23 ; MyEdO/game#7115
    variante('Un objet grevé au profit d’une faction est détenu', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('grief'), lese: ref('faction'), detenu: z.literal(true).optional() }), { kind: { label: "type" }, lese: { label: "faction lésée" }, detenu: { label: "par la compagnie" } }), 'conditionDe', 'condition.grief')),
    // MyEdO/game#5215
    variante('La compagnie est de la faction', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('factionDuGroupe'), faction: ref('faction') }), { kind: { label: "type" }, faction: { label: "faction" } }), 'conditionDe', 'condition.factionDuGroupe')),
    // `faction` absente : celle de la compagnie du groupe. MyEdO/game#7430 ; MyEdO/game#5325
    variante('Lieux tenus par une faction', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('lieuxTenus'), faction: ref('faction').optional(), min: z.number().int().min(1).optional(), enTete: z.literal(true).optional() }).refine((c) => (c.min === undefined) !== (c.enTete === undefined), { message: 'lieuxTenus : exactement l’un de `min` et `enTete`.' }), { kind: { label: "type" }, faction: { label: "faction" }, min: { label: "minimum" }, enTete: { label: "en tête des factions" } }), 'conditionDe', 'condition.lieuxTenus')),
    // `faction` absente : celle de la compagnie du groupe ; `rivales` : toutes les autres. MyEdO/game#7430 ; MyEdO/game#5325
    variante('Membres vivants d’une faction ≥', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('membresVivants'), faction: ref('faction').optional(), rivales: z.literal(true).optional(), min: z.number().int().min(1) }).refine((c) => c.faction === undefined || c.rivales === undefined, { message: 'membresVivants : `faction` ou `rivales`, pas les deux.' }), { kind: { label: "type" }, faction: { label: "faction" }, rivales: { label: "des autres factions" }, min: { label: "minimum" } }), 'conditionDe', 'condition.membresVivants')),
    variante('Valeur d’une règle optionnelle', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('regle'), regle: ref('regleOptionnelle'), valeur: ruleValueSchema }), { kind: { label: "type" }, regle: { label: "règle" }, valeur: { label: "valeur", texte: { regime: "technique" } } }), 'conditionDe', 'condition.regle')),
    variante('TOUS (ET)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('all'), of: listeSansCle(z.array(renvoi)) }), { kind: { label: "type"  }, of: { label: "contenu" } }), 'conditionDe', 'condition.all')),
    variante('AU MOINS UN (OU)', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('any'), of: listeSansCle(z.array(renvoi)) }), { kind: { label: "type"  }, of: { label: "contenu" } }), 'conditionDe', 'condition.any')),
    variante('NON', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('not'), of: renvoi }), { kind: { label: "type"  }, of: { label: "contenu" } }), 'conditionDe', 'condition.not')),
  ]);
}

declare const LIEN_RECURSIF: unique symbol;
type LienRecursif = typeof LIEN_RECURSIF;

type FormesDeCondition = z.output<ReturnType<typeof branchesDeCondition<LienRecursif>>>;
/** `T` : le régime du Talent de `has`, dont la référence ne porte `choix` qu'à un porteur d'emplacement. */
type ChampDeCondition<V, A extends ConditionReservee, T extends RegimeDePorteur> =
  V extends LienRecursif ? ConditionDans<A, T> : V extends LienRecursif[] ? ConditionDans<A, T>[]
    : 'choix' extends keyof V ? ('specOuChoixFacultatifs' extends T ? V : RefDesignee) : V;
type FermerCondition<S, A extends ConditionReservee, T extends RegimeDePorteur> = { [K in keyof S]: ChampDeCondition<S[K], A, T> };
type ConditionDans<A extends ConditionReservee, T extends RegimeDePorteur = 'specSeule'> = FermerCondition<
  Exclude<FormesDeCondition, { kind: Exclude<ConditionReservee, A> }>, A, T
>;

/** La sortie de la grammaire de Condition, tous régimes admis par le moteur. */
export type Condition = ConditionDans<ConditionReservee, RegimeDePorteur>;

/** La Condition `c` n'est vraie que pendant un interlude : `interlude`, ou un `all` dont un membre l'exige. */
export const exigeLInterlude = (c: Condition): boolean => c.kind === 'interlude' || (c.kind === 'all' && c.of.some(exigeLInterlude));

type RegimesDeCondition = Readonly<Partial<Record<RegimeDeCondition, 'admis'>>> & { readonly 'grantTalent.talent'?: RegimeDePorteur };

type ConditionsAdmises<R extends RegimesDeCondition> = {
  [K in ConditionReservee]: 'admis' extends RegimeDuChamp<R, `condition.${K}`> ? K : never
}[ConditionReservee];

/** Les algèbres `Condition` construites, par Conditions réservées admises et régime du Talent de `has`. */
const ALGEBRES_DE_CONDITION = new Map<string, z.ZodType<Condition>>();

/** Une Condition réservée hors du régime de la famille est refusée nommément ; le Talent de `has` s'y désigne comme celui de `grantTalent`. */
export function conditionDe<R extends RegimesDeCondition>(regimes: R): z.ZodType<ConditionDans<ConditionsAdmises<R>, 'specOuChoixFacultatifs' extends RegimeDuChamp<R, 'grantTalent.talent'> ? 'specOuChoixFacultatifs' : 'specSeule'>>;
export function conditionDe(regimes: RegimesDeCondition): z.ZodType<Condition> {
  const admises = CONDITIONS_RESERVEES.filter((k) => regimes[`condition.${k}`] === 'admis');
  const regimeDuTalent = regimes['grantTalent.talent'] ?? 'specSeule';
  const cle = [...admises, regimeDuTalent].join(',');
  const deja = ALGEBRES_DE_CONDITION.get(cle);
  if (deja) return deja;
  // Le renvoi de `conditionAllieAuContactSchema` est le `LienRecursif`, que `ConditionDans` referme en `Condition`.
  // Les branches se bâtissent une fois : un schéma dérivé (`superRefine` de `conditionCondCtxSchema`) partage ses nœuds.
  let branches: z.ZodType | undefined;
  const condition = z.lazy(() => (branches ??= branchesDeCondition(condition, admises, regimeDuTalent))) as unknown as z.ZodType<Condition>;
  ALGEBRES_DE_CONDITION.set(cle, condition);
  return condition;
}

/** L'algèbre `Condition` de la famille FERMÉE : aucune Condition réservée. */
export const conditionSchema: z.ZodType<ConditionDans<never>> = conditionDe({});

/** La Condition sous laquelle la magie d'un objet s'éveille (`qualities.json`, `magieSi`), jugée sur l'objet et son porteur
 *  par `synchroniserLaMagieDesObjets`. ADE II 04 l.159-167 */
export const conditionDeMagieSchema = conditionAuxKinds(new Set<Condition['kind']>(['astreVisible', 'objetIdentifie', 'respectDesExigences', 'time', 'always', 'all', 'any', 'not']),
  (hors) => `magie d'un objet : la Condition « ${hors.join(' », « ')} » lit un état que le jugement de l'objet ne porte pas (\`etatDeLaMagie\`, src/engine/magieDesObjets.ts).`,
  conditionDe({ 'condition.objetIdentifie': 'admis', 'condition.respectDesExigences': 'admis' }));

/** La Condition sous laquelle un objet lance son Sort sans Test (`lecture.condition`), jugée sur son porteur (`lectureDe`). Salzenmund 56 l.69-71 */
const conditionDeLectureSchema = conditionDe({ 'condition.objetIdentifie': 'admis', 'condition.respectDesExigences': 'admis' });

/** La capacité Chef de guerre d'un Talent, sous l'une de ses deux formes : un allié qu'il a commandé résiste à la
 *  Psychologie `resiste` par la valeur de Commandement du porteur, tant que le porteur vérifie `valideSi` (CRB 021 l.720) ;
 *  ou un allié de son camp qui le voit ajoute son Niveau au DR de son premier Test de la Caractéristique `niveauAuDR`
 *  réussi du Round, le plus haut porteur en vue seul (LDB 10 l.1085). */
export const chefDeGuerreSchema = z.discriminatedUnion('kind', [
  structureDuDomaine(variante('Psychologie résistée', nommerChamps(z.strictObject({
    kind: z.literal('resiste'),
    resiste: ref('psychology'),
    valideSi: conditionSurLaVue('Chef de guerre'),
  }), {
    kind: { label: 'type' },
    resiste: { label: 'Psychologie résistée' },
    valideSi: { label: 'Porteur apte si', hint: 'Condition lue sur le porteur (cible de la Condition)' },
  })), { raison: 'la résistance que le Commandement d’un chef prête à ses alliés : seul le def des Talents la compose', ticket: 6165 }),
  structureDuDomaine(variante('Niveau au DR', nommerChamps(z.strictObject({
    kind: z.literal('niveauAuDR'),
    niveauAuDR: charKeySchema,
  }), {
    kind: { label: 'type' },
    niveauAuDR: { label: 'Niveau au DR du Test de', hint: 'La Caractéristique du Test des alliés qui voient le porteur, une fois par Round' },
  })), { raison: 'le DR que le Niveau d’un chef prête aux alliés qui le voient : seul le def des Talents la compose', ticket: 6165 }),
]);

/** La Peur qu'une règle fait subir : son Indice, plus `parDRApresLePremier` par DR au-delà du premier, absent pour une Peur
 *  sans Test étendu ; son échéance ; `maison` trace une valeur que le livre ne chiffre pas. LDB 09 l.204, l.287 ;
 *  CRB 037 l.33 */
export const peurInfligeeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  indice: z.number().int().min(1).optional(),
  parDRApresLePremier: z.number().int().min(0).optional(),
  jusquALaFinDuProchainTour: CHAMPS_D_ECHEANCE.jusquALaFinDuProchainTour,
  maison: maisonSchema.optional(),
}), {
  indice: { label: 'Indice de Peur' },
  parDRApresLePremier: { label: 'Indice en plus par DR après le premier' },
  jusquALaFinDuProchainTour: META_D_ECHEANCE.jusquALaFinDuProchainTour,
  maison: { label: 'Valeur maison', texte: { regime: 'technique' } },
}), { raison: 'la Peur qu’une règle fait subir : seul le def des Règles la compose', ticket: 6165 });

/** Un groupe de Symptômes que la règle nomme pour ses remèdes : le prix d'un remède du commerce qui soigne l'un d'eux et la
 *  Difficulté du Test d'Endurance qui le fait agir ; chaque symptôme désigne son groupe (`symptoms.groupeDeRemede`).
 *  CRB 039 l.207-215 ; CRB 097 l.15-17 */
export const groupeDeSymptomesSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  prix: moneySchema,
  difficulte: difficultySchema,
}), {
  id: { label: 'Identifiant', texte: { regime: 'technique' } },
  prix: { label: 'Prix d’un remède' },
  difficulte: { label: 'Difficulté du remède' },
}), { raison: 'les groupes de symptômes des remèdes du commerce : seul le def des Règles les compose', ticket: 7292 });

/** `CatalogStake` (`src/data/index.ts`) — RÉFÉRENCE d'enjeu vers un DATASET, à sa forme AUTHORÉE : la
 *  clé de la donnée seule. Un Flow authoré peut DIRE ce qu'il met en jeu sans qu'aucun texte n'entre au
 *  document (le résolveur reste la seule porte du texte). Les `values` des trous sont CALCULÉES par le
 *  flux (porte `stakeRef`), jamais saisies : elles restent au type runtime, hors du document, qui ne vise
 *  donc qu'une entrée existante et sans trou sous le catalogue jugé (`trousDeLEnjeu`). */
export const catalogStakeSchema = nommerChamps(affinerAvecCatalogues(z.strictObject({
  key: nommerChamps(z.strictObject({
    dataset: z.enum(['nuit', 'voyage', 'meteo', 'flux', 'activite', 'combat']),
    kind: z.string(),
    entryId: z.string().optional(),
    entryCategory: z.string().optional(),
  }), { dataset: { label: "registre"  }, kind: { label: "type" , texte: { regime: "technique"} }, entryId: { label: "entrée" , texte: { regime: "technique"} }, entryCategory: { label: "catégorie d’entrée" , texte: { regime: "technique"} } }),
}), (lire) => {
  const cat = lire.catalogueLu('stakes.json', 'weather.json', 'activity', 'psychology', 'maneuver');
  return ({ key }, ctx) => {
    const trous = trousDeLEnjeu(key, cat());
    const cle = `${key.dataset}/${key.kind}${key.entryId ? `/${key.entryId}` : ''}`;
    if (key.entryCategory !== undefined && !categorieAPool(key.entryCategory))
      ctx.addIssue({ code: 'custom', path: ['key', 'entryCategory'], message: `la catégorie d’entrée « ${key.entryCategory} » de l’enjeu « ${cle} » n’a aucun pool` });
    if (!trous) ctx.addIssue({ code: 'custom', path: ['key'], message: `aucune entrée d’enjeu « ${cle} »` });
    else if (trous.length) ctx.addIssue({ code: 'custom', path: ['key'], message: `l’entrée d’enjeu « ${cle} » a des trous que seul le moteur remplit (${trous.join(', ')}) : un document ne peut pas la viser` });
  };
}), { key: { label: "clé" } });

/** `AuthoredStake` (`src/data/index.ts`) — la phrase qu'un DOCUMENT de campagne écrit lui-même
 *  (arbitrage user 2026-08-12, #1262) : elle voyage avec le document et ne pointe aucun dataset. */
export const authoredStakeSchema = proseNommee(nommerChamps(z.strictObject({}), {}), 'stake.authored');

/** L'enjeu SAISI d'une entrée de jet : les deux formes de `StakeRef` (`src/data/index.ts`) qu'un document
 *  écrit. `DerivedStake` est calculé par le socle (`derivedStake`, #1262) et vit au seul type du runtime. */
export const stakeRefSchema = z.union([
  catalogStakeSchema,
  authoredStakeSchema,
]);

/** FACILITATION d'un jet par ce que porte le jeteur (Compétence, Talent) : `steps` crans plus facile,
 *  au signe d'`easeDifficulty` (`src/engine/tests.ts`). Forme partagée (`FlowTest.easierIf`, Spécial
 *  d'un jeu de taverne). */
export const facilitationSchema = nommerChamps(z
  .strictObject({
    hasSkill: refOuSpec('skill').optional(),
    hasTalent: idDe('talent').optional(),
    steps: z.number().optional(),
  }), { hasSkill: { label: "Compétence requise" }, hasTalent: { label: "Talent requis" , texte: { regime: "technique"} }, steps: { label: "Étape" } });

/** Ce qu'une sortie d'État demande, hors son Test. EDOC 07 l.180-182 */
export const exigenceDeSortieSchema = enumNomme({ sourceALArret: 'Celui qui le retient à l’arrêt', lameAPortee: 'Une lame à portée de main' });
export const META_DE_L_EXIGENCE = { label: 'demande', hint: 'Ce qu’il faut pour tenter le Test ; absent : rien' };

/** L'autre Test qui retire un État entier, au choix de qui le porte. EDOC 07 l.182 */
export const autreSortieSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...jetSchema.shape, enjeu: z.string(), form: stakeFormSchema, exige: exigenceDeSortieSchema.optional(),
}), {
  ...metaDesChamps(jetSchema, { exigees: true }), enjeu: { label: 'enjeu', texte: { regime: 'designation' } }, form: { label: 'forme' }, exige: META_DE_L_EXIGENCE,
}), { raison: 'le second Test qu’offre un État, que seule sa Guérison compose', ticket: 4884 });

/** Tag `menace` d'un Test : une spécialisation de l'entrée `resistance` de `talents.json`
 *  (`MenaceId`, `engine/menace.ts`). */
export const menaceSchema = specFermeeDe('talent', 'resistance');

/** Les champs d'un Test VISÉ : ce qu'il teste, son contexte, sa menace. `sauf` : toute spécialisation sauf celle nommée.
 *  CRB 021 l.105, l.366, l.612 */
export const champsDuTestVise = {
  ...sujetDuJetSchema.shape,
  sauf: z.literal(true).optional(),
  contexte: contexteDeTestSchema.optional(),
  menace: menaceSchema.optional(),
};
export const META_DU_TEST_VISE = {
  ...metaDesChamps(sujetDuJetSchema, { exigees: true }),
  sauf: { label: 'Exclure la spécialisation' },
  contexte: { label: 'Contexte' },
  menace: { label: 'Menace' },
};
export type TestVise = z.output<z.ZodObject<typeof champsDuTestVise>>;
/** Un Test visé nomme sa Compétence, sa Caractéristique ou sa menace, celle de l'instance comprise (`menaceDeLInstance`),
 *  et `sauf` exclut une spécialisation nommée. */
export function controlerLeTestVise({ skill, characteristic, menace, sauf }: TestVise, ctx: z.RefinementCtx, menaceDeLInstance?: true): void {
  if (skill === undefined && characteristic === undefined && menace === undefined && !menaceDeLInstance)
    ctx.addIssue({ code: 'custom', path: [], message: 'Nommer le Test : sa Compétence, sa Caractéristique ou sa menace.' });
  if (sauf && skill?.spec === undefined)
    ctx.addIssue({ code: 'custom', path: ['sauf'], message: 'Choisir la spécialisation à exclure.' });
}

/** La décision authorée du Test de flux et du Test étendu, lue par `resoudreFlowTest`. */
export const decisionDuTestSchema = nommerChamps(z.strictObject({
  easierIf: facilitationSchema.optional(),
  /** MDG 15 l.157, l.173 */
  gate: conditionSchema.optional(),
  /** La première ligne dont la Condition est vraie fixe la Difficulté (`difficulty`), ou la décale de `crans` depuis la
   *  déclarée, au signe d'`easeDifficulty` (négatif : plus dure). LDB 16 l.54 ; LDB 23 l.197 */
  difficultyBy: z.array(z.union([
    nommerChamps(z.strictObject({ cond: conditionSchema, difficulty: difficultySchema }), { cond: { label: "condition" }, difficulty: { label: "difficulté"  } }),
    nommerChamps(z.strictObject({ cond: conditionSchema, crans: z.number().int().refine((n) => n !== 0, 'un décalage de zéro cran ne change rien.') }), { cond: { label: "condition" }, crans: { label: "crans de Difficulté" } }),
  ])).optional(),
  onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
  exceptGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
}), { easierIf: { label: "facilité conditionnelle" }, gate: { label: "condition d’accès" }, difficultyBy: { label: "difficultés conditionnelles" }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} }, exceptGroups: { label: "groupes exclus" , texte: { regime: "technique"} } });

type ConditionAuteur = z.output<typeof conditionSchema>;
type AvecConditionDuMoteur<V> = V extends ConditionAuteur ? Condition
  : V extends (infer Ligne extends { cond: ConditionAuteur })[] ? { [K in keyof Ligne]: AvecConditionDuMoteur<Ligne[K]> }[]
  : V;
type DecisionDuMoteur<S> = { [K in keyof S]: AvecConditionDuMoteur<S[K]> };

/** Le Test que lit le moteur, avec tous ses régimes de Condition : la cible de `src/decision-du-test-guard.test.ts`. */
export type JetDecidable = z.output<typeof jetSchema> & DecisionDuMoteur<z.output<typeof decisionDuTestSchema>>;

/** MODIFICATEUR DE SITUATION d'un Test de flux : une quantité AFFICHÉE avant le jet, donc sans terme de jet
 *  (`formuleSansTirageSchema`), éventuellement gatée par une `Condition` jugée sur le jeteur. Lu par `testValue`. LDB 12 l.137 */
const champsDuModificateur = { mod: formuleSansTirageSchema, label: z.string().min(1) };
const metaDuModificateur = { when: { label: "condition" }, mod: { label: "modificateur", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, label: { label: "nom", texte: { regime: "designation" } } } as const;
const modificateurSchema = nommerChamps(z.strictObject({ when: conditionSchema.optional(), ...champsDuModificateur }), metaDuModificateur);
/** La Condition jugée au montage d'un Test, qui peut lire son interlocuteur. LDB 08 l.57-83 */
export type ConditionDuTest = ConditionDans<'interlocuteur' | 'ecartAvecLInterlocuteur'>;
export const conditionDuTestSchema: z.ZodType<ConditionDuTest> = conditionDe({ 'condition.interlocuteur': 'admis', 'condition.ecartAvecLInterlocuteur': 'admis' });
const modificateurDuTestSchema = nommerChamps(z.strictObject({
  when: conditionDuTestSchema.optional(),
  ...champsDuModificateur,
}), metaDuModificateur);

/** Test OPPOSÉ d'un Test de donnée, au combat : l'adversaire est celui qui déclenche le Test. LDB 62 l.235 */
const champsDeLOpposition = {
  attacker: charKeySchema,
  attackerSkill: refOuSpec('skill').optional(),
  attackerLabel: z.string().optional(),
  /** LDB 62 l.235, l.280 ; LDB 12 l.160 */
  defenderMustWin: z.boolean().optional(),
  /** La valeur contre laquelle le Test s'oppose, au lieu de celle de la fiche de l'attaquant (`ligneDeLOpposition`). TT 11 l.224 */
  valeur: z.number().int().positive().optional(),
};
const metaDeLOpposition: MetaDesChamps<typeof champsDeLOpposition> = { attacker: { label: "attaquant"  }, attackerSkill: { label: "Compétence de l’attaquant" , texte: { regime: "technique"} }, attackerLabel: { label: "nom de l’attaquant" , texte: { regime: "technique"} }, defenderMustWin: { label: "le défenseur doit l’emporter" }, valeur: { label: "valeur de l’attaquant", hint: "Absente : celle de sa fiche" } };
const opposeSchema = nommerChamps(z.strictObject(champsDeLOpposition), metaDeLOpposition);

/** Test OPPOSÉ d'un Sort : `attackerSL`, les DR que l'attaquant ajoute au sien ; `drCible`, le total de DR nets qu'un camp
 *  doit atteindre, l'opposition rejouée Round après Round. LDB 49 l.72 ; LDB 12 l.160-174 ; PDTC 27 l.303 */
const opposeDeSortSchema = nommerChamps(z.strictObject({
  ...champsDeLOpposition,
  attackerSL: formuleAuDRSchema.optional(),
  attackerBonusSL: enumNomme({ choc: 'ceux du choc des Améliorations de son véhicule' }).optional(),
  ...cibleEtendueSchema.partial().shape,
}).superRefine(({ drCible }, ctx) => {
  if (drCible !== undefined && (!Number.isInteger(drCible) || drCible < 1)) ctx.addIssue({ code: 'custom', path: ['drCible'], message: 'le DR à atteindre d’un Test opposé étendu est un entier d’au moins 1.' });
}), { ...metaDeLOpposition, attackerSL: { label: "DR ajoutés à l’attaquant", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, attackerBonusSL: { label: "DR ajoutés au jet gardé de l’auteur" }, ...metaDesChamps(cibleEtendueSchema, { exigees: true }) });

/** Test OPPOSÉ hors combat : `adversaire`, la créature dont la fiche jette pour l'autre camp, sous ses `modificateurs`.
 *  DSLF 060 */
const opposeHorsCombatSchema = nommerChamps(z.strictObject({
  ...champsDeLOpposition,
  adversaire: ref('creature'),
  modificateurs: z.array(modificateurSchema).min(1).optional(),
}), { ...metaDeLOpposition, adversaire: { label: "adversaire, hors combat" }, modificateurs: { label: "modificateurs de l’adversaire" }});
/** L'opposition d'un Test, au combat ou hors de lui. */
export type Opposition = z.output<typeof opposeSchema> & Partial<z.output<typeof opposeHorsCombatSchema>> & Partial<z.output<typeof opposeDeSortSchema>>;

/** Les champs d'un Test de donnée qui précèdent sa décision. */
const champsDuTestAvantLaDecision = {
  ...jetSchema.shape,
  /** LDB 18 */
  sense: senseSchema.optional(),
  /** MDG 15 l.139 */
  crewTestType: idDe('crewTestType').optional(),
  requireSL: z.number().optional(),
  label: z.string().optional(),
  tool: z.string().optional(),
  /** LDB 21 */
  vsGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
  /** LDB 08 */
  vsStatus: statutSchema.optional(),
  /** LDB 08 l.46/50. */
  avisSurLeStatut: enumNomme({ favorable: 'Favorable', hostile: 'Hostile' }).optional(),
  /** MSRC 15 l.160-170 */
  vsCapricieux: z.boolean().optional(),
};

/** Les champs d'un Test de donnée qui suivent sa décision. */
const champsDuTestApresLaDecision = {
  /** SOUTIEN (LDB 12 l.197) — TRI-ÉTAT authoré : absent = défaut de la VOIE qui ouvre le Test (scène/
   *  dialogue : soutenable ; effet déclenché / consommable : non soutenable) ; `true` = jamais
   *  soutenable ; `false` = soutenable malgré la voie (Test de soin d'un nécessaire). */
  noSupport: z.boolean().optional(),
  /** Tag MENACE du talent « Résistance (Menace) » (LDB 10 l.1016-1020). */
  menace: menaceSchema.optional(),
  /** Le contexte du Test, qui borne un `testMod`. CRB 021 l.612 ; ADE II 04 l.483 */
  contexte: contexteDeTestSchema.optional(),
};

const metaDuTestAvantLaDecision: MetaDesChamps<typeof champsDuTestAvantLaDecision> = { ...metaDesChamps(jetSchema, { exigees: true }), sense: { label: "sens"  }, crewTestType: { label: "Test d’équipage" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} }, requireSL: { label: "DR requis" }, label: { label: "libellé" , texte: { regime: "designation"} }, tool: { label: "outil" , texte: { regime: "technique"} }, vsGroups: { label: "contre les groupes" , texte: { regime: "technique"} }, vsStatus: { label: "contre le statut" }, avisSurLeStatut: { label: "avis de l’interlocuteur sur le Statut" }, vsCapricieux: { label: "contre Capricieux" } };
const metaDuTestApresLaDecision: MetaDesChamps<typeof champsDuTestApresLaDecision> = { noSupport: { label: "sans assistance" }, menace: { label: "menace" , texte: { regime: "technique"} }, contexte: { label: "contexte du Test" } };

/** UN JET NOMME CE QU'IL TESTE (#1657 B3-3). Sans `skill` ni `characteristic`, la porte n'a rien à
 *  calculer : `testValue` rend 0 et le jet devient un auto-échec SILENCIEUX, sur une cible qui n'est
 *  la valeur de personne. Les deux peuvent coexister — une Compétence jouée sur une autre
 *  Caractéristique que la sienne (Venin : Résistance sur Endurance, `LDB 20`) est une forme RAW. */
function nommerCeQueTesteLeJet(v: { stake?: unknown; skill?: unknown; characteristic?: unknown; crewTestType?: unknown }, ctx: z.RefinementCtx): void {
  if (v.crewTestType) {
    if (!v.stake) {
      ctx.addIssue({ code: 'custom', path: ['stake'], message: 'Test d’équipage SANS enjeu : le Test nomme ce qu’il met en jeu (`stake`).' });
    }
    if (!v.skill && !v.characteristic) return;
    ctx.addIssue({
      code: 'custom',
      path: ['crewTestType'],
      message: 'Test d’équipage EXCLUSIF : `crewTestType` (l’équipage le joue par ses rôles) OU `skill`/`characteristic`, jamais les deux.',
    });
    return;
  }
  if (v.skill || v.characteristic) return;
  ctx.addIssue({
    code: 'custom',
    path: ['skill'],
    message: 'jet SANS compétence ni caractéristique : la porte le jouerait sur une valeur de 0 '
      + '(auto-échec muet). Nommer `skill` (id de compétence), `characteristic`, ou `crewTestType`.',
  });
}

/** Le Test de DONNÉE, la forme UNIQUE du jet en donnée, avec l'ENJEU (#1117) qu'un document peut lui écrire, ce que le
 *  Test NON FIXE `ajoute` : sa décision (`decisionDuTestSchema`), ou rien (`testFixeSchema`) ; et son `opposition`, au
 *  combat (`opposeSchema`) ou hors de lui (`opposeHorsCombatSchema`). */
function testDeDonnee<E extends z.ZodType, A extends z.core.$ZodShape, O extends z.ZodType>(enjeu: E, ajoute: A, metaDeLAjout: MetaDesChamps<A>, opposition: O) {
  return marquerProduit(nommerChamps(
    z.strictObject({ stake: enjeu.optional(), ...champsDuTestAvantLaDecision, ...ajoute, ...champsDuTestApresLaDecision, opposed: opposition.optional() }).superRefine((v, ctx) => {
      nommerCeQueTesteLeJet(v, ctx);
      borneLesVoies(v, ctx);
      jetteParLInterlocuteur(v, ctx);
      regardeALaVue(v, ctx);
      borneLeTestDeChacun(v, ctx);
      seTireEnSecret(v, ctx);
      tranchePlutotQueSeuil(v, ctx);
      jetteSansOpposition(v, ctx);
      decritSonInterlocuteur(v, ctx);
    }),
    { stake: { label: "enjeu" }, ...metaDuTestAvantLaDecision, ...metaDeLAjout, ...metaDuTestApresLaDecision, opposed: { label: "opposition" } },
  ), 'testDeDonnee', 'test');
}

/** Les modificateurs de situation que portent le Test de flux et le Test de scène. */
const champsDeSituation = { modificateurs: z.array(modificateurDuTestSchema).min(1).optional() };
const metaDeSituation: MetaDesChamps<typeof champsDeSituation> = { modificateurs: { label: "modificateurs de situation" } };

/** Un sujet qui nomme sa Compétence OU sa Caractéristique, jamais les deux : la voie que le jeteur prend se désigne
 *  sans perte (`TestDesigne`, `engine/skills.ts`). */
function designeUneVoie(v: { skill?: unknown; characteristic?: unknown }, ctx: z.RefinementCtx): void {
  if (v.skill && v.characteristic) ctx.addIssue({ code: 'custom', path: ['characteristic'], message: 'Test « de X ou de Y » : chaque voie nomme sa Compétence OU sa Caractéristique, jamais les deux.' });
}

/** Une voie d'un Test « de X ou de Y », jouée à la décision du Test : un sujet, à sa Difficulté propre ou, sans elle, à celle
 *  du Test, ou (`duTrajet`) une Compétence nue que le Test déplie en une voie par spécialisation de la lignée du trajet
 *  (`TrajetEnLecture.savoirs`). EDOC 08 l.27, l.163 ; CRB 040 l.5 ; Lustria 83 l.117 */
export const voieDuTestSchema = nommerChamps(z.strictObject({
  ...jetSchema.shape,
  duTrajet: z.literal(true).optional(),
}).superRefine((v, ctx) => {
  nommerCeQueTesteLeJet(v, ctx);
  designeUneVoie(v, ctx);
  if (v.duTrajet && (v.skill === undefined || v.skill.spec !== undefined || v.characteristic !== undefined))
    ctx.addIssue({ code: 'custom', path: ['duTrajet'], message: '`duTrajet` : la voie est une Compétence nue (`skill` sans `spec`, sans `characteristic`), que le trajet spécialise.' });
}), { ...metaDesChamps(jetSchema, { exigees: true }), duTrajet: { label: 'Savoir du lieu traversé' } });

/** Les voies au choix des Tests de flux du monde et de scène, du Test d'un consommable et du Test de scène : le Test se jette sur l'une, que les joueurs
 *  retiennent (réglage `voie`), la plus sûre présélectionnée (`candidatsDuTest`). EDOC 08 l.27 ;
 *  ZI 13 l.316 ; LDB 12 l.195 */
const champsDesVoies = { ou: z.array(voieDuTestSchema).min(1).optional() };
const metaDesVoies: MetaDesChamps<typeof champsDesVoies> = { ou: { label: 'ou un Test de' } };

/** Les champs qu'un Test à voies (`ou`) exclut : chacun fixe ce que tous jettent, ou ce qui s'y oppose. */
const CHAMPS_SANS_VOIES = ['crewTestType', 'vsStatus', 'vsGroups', 'opposed'] as const;

/** Le Test « de X ou de Y » (`ou`) : sans aucun champ de `CHAMPS_SANS_VOIES`, son sujet désigné comme une voie. */
function borneLesVoies(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.ou === undefined) return;
  for (const champ of CHAMPS_SANS_VOIES)
    if (v[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `Test « de X ou de Y » : \`ou\` exclut \`${champ}\`.` });
  designeUneVoie(v, ctx);
}

/** Le DR requis (`requireSL`) : celui d'un Test simple, jamais d'un Test opposé (`opposed`), que la comparaison des DR
 *  tranche. LDB 12 l.160 ; ZI 02 l.176 */
function tranchePlutotQueSeuil(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.opposed !== undefined && v.requireSL !== undefined) ctx.addIssue({ code: 'custom', path: ['requireSL'], message: '`requireSL` : un Test opposé se tranche par la comparaison des DR (`opposed`), jamais par un DR requis.' });
  if (v.contre !== undefined && (v.opposed !== undefined || v.requireSL !== undefined)) ctx.addIssue({ code: 'custom', path: ['contre'], message: '`contre` : l’Incantation fixe le DR à battre ; retirer `opposed` et `requireSL`.' });
}

/** Le jeteur (`jeteur`) : celui d'un Test simple, jamais d'un Test opposé, que le visé jette contre son auteur ; lui seul
 *  compte une valeur que le livre lui prête (`valeur`). #7491 ; TT 11 l.248 */
function jetteSansOpposition(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.valeur !== undefined && v.jeteur === undefined) ctx.addIssue({ code: 'custom', path: ['valeur'], message: '`valeur` : celle que compte l’auteur qui jette le Test (`jeteur`).' });
  if (v.opposed !== undefined && v.jeteur !== undefined) ctx.addIssue({ code: 'custom', path: ['jeteur'], message: '`jeteur` : un Test opposé se jette par le visé contre l’auteur (`opposed`), jamais par l’auteur seul.' });
}

/** Les champs qu'exclut le Test que jette l'interlocuteur du dialogue : chacun désigne un autre jeteur, ou lui laisse un choix. */
const CHAMPS_SANS_INTERLOCUTEUR = ['crewTestType', 'testeur', 'ou', 'opposed'] as const;

/** Le Test de l'interlocuteur (`interlocuteur`) : sans aucun champ de `CHAMPS_SANS_INTERLOCUTEUR`. ADE II 04 l.498 */
function jetteParLInterlocuteur(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.interlocuteur === undefined) return;
  for (const champ of CHAMPS_SANS_INTERLOCUTEUR)
    if (v[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `Test de l’interlocuteur : \`interlocuteur\` exclut \`${champ}\`.` });
}

/** Ce que lit chaque Condition d'interlocuteur d'un `modificateurs`, que le Test déclare. */
const CHAMP_DE_L_INTERLOCUTEUR = { interlocuteur: 'vsGroups', ecartAvecLInterlocuteur: 'vsStatus' } as const;

/** Un modificateur qui se juge sur l'interlocuteur : le Test en déclare les Groupes ou le Statut. LDB 08 l.57-83 */
function decritSonInterlocuteur(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (!Array.isArray(v.modificateurs)) return;
  for (const [i, m] of v.modificateurs.entries())
    for (const [kind, champ] of Object.entries(CHAMP_DE_L_INTERLOCUTEUR))
      if (v[champ] === undefined && porteLaCondition(m, kind as keyof typeof CHAMP_DE_L_INTERLOCUTEUR))
        ctx.addIssue({ code: 'custom', path: ['modificateurs', i, 'when'], message: `Condition « ${kind} » : le Test ne déclare pas \`${champ}\`, elle serait FAUSSE en silence.` });
}

/** Les cases regardées (`regarde`) : celles d'un Test à la vue (`sense: 'vue'`). CRB 024 l.31 */
function regardeALaVue(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.regarde !== undefined && v.sense !== 'vue') ctx.addIssue({ code: 'custom', path: ['regarde'], message: '`regarde` : les cases regardées sont celles d’un Test à la vue (`sense: \'vue\'`).' });
}

/** Les DR que le jeteur ajoute à son Test, opposé ou non, chacun sous sa Condition. LDB 62 l.280 ; CRB 086 l.272 ; DSLF 060 ; TOS 29 */
const champsDuDRAjoute = {
  bonusSL: z.array(nommerChamps(z.strictObject({ when: conditionDuTestSchema.optional(), dr: z.number().int(), label: z.string().min(1).optional() }), { when: { label: 'condition' }, dr: { label: 'DR' }, label: { label: 'nom', texte: { regime: 'designation' } } })).min(1).optional(),
};
const metaDuDRAjoute: MetaDesChamps<typeof champsDuDRAjoute> = { bonusSL: { label: "DR ajoutés" } };

/** Ce que le Test de flux ajoute au Test de donnée : sa décision (`decisionDuTestSchema`), que `resoudreFlowTest` lit
 *  seule, ses modificateurs de situation, et les marqueurs `argDifficulty` (LDB 85 l.423-425) et `argGroup`, le Groupe qui
 *  le tente (ADE II 04 l.267, l.270), que `avecLArgument` (`engine/flowCore.ts`) remplace AVANT elle. */
const ajoutDuTestDeFlux = {
  ...decisionDuTestSchema.shape, ...champsDeSituation, argDifficulty: z.boolean().optional(), argGroup: z.literal(true).optional(),
  ...champsDuDRAjoute,
  /** Les doses de sa `menace` que le Test résiste, une seule sans lui, que `resoudreFlowTest` compte au dosage de la Taille du
   *  sujet (`dosageDe`, `engine/size.ts`). CRB 040 l.11 */
  doses: z.number().int().min(1).optional(),
};
const metaDeLAjoutDuTestDeFlux: MetaDesChamps<typeof ajoutDuTestDeFlux> = { ...metaDesChamps(decisionDuTestSchema, { exigees: true }), ...metaDeSituation, argDifficulty: { label: "difficulté de l’argument" }, argGroup: { label: "Groupe de l’argument" }, ...metaDuDRAjoute, doses: { label: "doses" } };

/** Le Test opposé au jet d'Incantation du Sort qui l'impose, déjà tiré : le DR qu'il faut battre (`contreLIncantation`,
 *  `engine/flowCore.ts`). CRB 071 l.527, l.535 */
const ajoutDuTestDeSort = { ...ajoutDuTestDeFlux, contre: enumNomme({ incantation: 'le Test d’Incantation' }).optional() };
const metaDeLAjoutDuTestDeSort: MetaDesChamps<typeof ajoutDuTestDeSort> = { ...metaDeLAjoutDuTestDeFlux, contre: { label: 'opposé à' } };

/** Le Test de flux. */
export const flowTestSchema = testDeDonnee(stakeRefSchema, ajoutDuTestDeSort, metaDeLAjoutDuTestDeSort, opposeSchema);

/** Le Test de flux de la famille du monde (`REGIMES_DU_MONDE`), que `jouerLaRangee` joue par `runFlow`, une fois par héros
 *  visé, sur ses voies au choix (`champsDesVoies`). DSLF 060 l.51 ; DSLF 088 l.11 */
const flowTestDuMondeSchema = testDeDonnee(
  stakeRefSchema, { ...ajoutDuTestDeFlux, ...champsDesVoies }, { ...metaDeLAjoutDuTestDeFlux, ...metaDesVoies }, opposeHorsCombatSchema,
);

/** Le Test de flux à voies au choix (régime `voiesDuTest`). CRB 040 l.5 */
const flowTestAVoiesSchema = testDeDonnee(
  stakeRefSchema, { ...ajoutDuTestDeFlux, ...champsDesVoies }, { ...metaDeLAjoutDuTestDeFlux, ...metaDesVoies }, opposeSchema,
);

/** Le Test de flux que son auteur, ou la monture de la cible, peut jeter pour elle (régime `jeteurDuTest`) ; `deImpose` : le dé
 *  qu'il n'a pas à jeter sous sa Condition ; `parPion` : il se refait pour chacun des pions de cet État que la cible porte.
 *  CRB 071 l.408 ; VDM 06 l.403 ; SWC 05 l.125 ; TOS 28 l.107 ; #7491 */
const flowTestAJeteurSchema = testDeDonnee(
  stakeRefSchema,
  {
    ...ajoutDuTestDeSort, jeteur: enumNomme({ auteur: 'l’auteur du sort ou de la manœuvre' }).optional(), parLaMonture: z.literal(true).optional(),
    valeur: z.number().int().positive().optional(), parPion: ref('etat').optional(),
    deImpose: nommerChamps(z.strictObject({ when: conditionSchema, de: z.literal(100) }), { when: { label: 'condition' }, de: { label: 'dé' } }).optional(),
  },
  {
    ...metaDeLAjoutDuTestDeSort, valeur: { label: 'valeur du jeteur', hint: 'Celle qu’il compte au moins ; absente : la sienne' },
    parPion: { label: 'refait pour chaque pion de l’État' }, parLaMonture: { label: 'ou par la monture', hint: 'La cible montée peut faire jeter sa monture à sa place ; ses branches jouent sur la cible' },
    jeteur: { label: 'jeté par', hint: 'Vide : la cible jette le Test ; ses branches jouent toujours sur la cible' },
    deImpose: { label: 'dé imposé', hint: 'Sous la condition, le Test vaut ce dé, sans jet ni relance' },
  }, opposeDeSortSchema,
);

/** Le Test que chaque héros fait (`chacun`), et qui il tranche : tous réussissent, un seul suffit, chacun pour soi, sa
 *  branche portée par lui, ou tous encore, la branche jouée au DR du nombre de réussites. EDOC 08 l.227 ;
 *  Lustria 83 l.114-127 ; LSS 35 l.77 */
const chacunSchema = enumNomme({ tous: 'réussi si tous réussissent', unSuffit: 'réussi si un seul réussit', pourSoi: 'chacun pour soi', compter: 'réussi si tous réussissent, la suite au nombre de réussites' });
const champsDuTestDeChacun = { chacun: chacunSchema.optional() };
const metaDuTestDeChacun: MetaDesChamps<typeof champsDuTestDeChacun> = { chacun: { label: 'chaque héros fait le Test' } };
/** Les champs qu'un Test que chaque héros fait (`chacun`) exclut : le jeteur choisi et ce que lui seul regarde. */
function borneLeTestDeChacun(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.chacun === undefined) return;
  for (const champ of ['testeur', 'regarde'])
    if (v[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `Test que chaque héros fait : \`chacun\` exclut \`${champ}\`.` });
}

/** Le Test SECRET : tiré par le noyau sans fenêtre, sans influence et sans événement, une ligne « jet caché » au journal
 *  (`jouerLeTestSecret`, `noyau/combatEffects.ts`). LDB 23 l.118 ; CRB 048 l.90 */
const champsDuTestSecret = { secret: z.literal(true).optional() };
const metaDuTestSecret: MetaDesChamps<typeof champsDuTestSecret> = { secret: { label: 'jet caché', hint: 'Le jeu tire le Test sans rien montrer du dé ni de l’issue' } };
/** Les champs qu'un Test secret exclut : ce qui demande un choix, un autre jeteur ou un dé de plus. */
const CHAMPS_SANS_SECRET = ['chacun', 'ou', 'opposed', 'crewTestType', 'vsStatus', 'vsCapricieux'] as const;
function seTireEnSecret(v: Readonly<Record<string, unknown>>, ctx: z.RefinementCtx): void {
  if (v.secret === undefined) return;
  for (const champ of CHAMPS_SANS_SECRET)
    if (v[champ] !== undefined) ctx.addIssue({ code: 'custom', path: [champ], message: `Test secret : \`secret\` exclut \`${champ}\`.` });
}

/** Le Test de flux de la famille que `runFlow` joue (`REGIMES_DE_SCENE`) : `chacun`, chaque héros vivant admis par sa
 *  `gate` fait le Test (étape à participants), sur sa meilleure voie. EDOC 08 l.227 ; Lustria 83 l.117 */
export const flowTestDeSceneSchema = testDeDonnee(
  stakeRefSchema,
  { ...ajoutDuTestDeFlux, ...champsDuTestDeChacun, ...champsDesVoies },
  { ...metaDeLAjoutDuTestDeFlux, ...metaDuTestDeChacun, ...metaDesVoies }, opposeHorsCombatSchema,
);

/** Le Test FIXE : sans aucun champ de décision, sa Difficulté est celle qu'il déclare. La forme du Test d'un
 *  porteur qui la fixe (`porteurDeTestFixe`, `noeudTestFixe`). */
export const testFixeSchema = testDeDonnee(stakeRefSchema, {}, {}, opposeSchema);

/** Le Test FIXE d'une règle, à voies au choix (`champsDesVoies`). CRB 032 l.21 */
export const testFixeAVoiesSchema = testDeDonnee(stakeRefSchema, champsDesVoies, metaDesVoies, opposeSchema);

const metaDuTestFixe = metaDesChamps(testFixeSchema, { exigees: true });

/** Test fixe d'équipage dont la cadence pose l'enjeu : son type déclare ses heures par Test (MDG 14 l.100). */
export const testFixeDEquipageSchema = nommerChamps(z.strictObject({
  crewTestType: idDe('crewTestType', 'heuresParTest'),
  difficulty: testFixeSchema.shape.difficulty.unwrap(),
}), {
  crewTestType: metaDuTestFixe.crewTestType,
  difficulty: metaDuTestFixe.difficulty,
});

/** Ce que le Test d'un document de scène ajoute au Test de donnée : sa décision, ses modificateurs de situation et le
 *  héros choisi. */
const ajoutDuTestDeScene = { ...decisionDuTestSchema.shape, ...champsDeSituation, ...champsDuDRAjoute, testeur: z.string().min(1).optional() };
const metaDeLAjoutDuTestDeScene: MetaDesChamps<typeof ajoutDuTestDeScene> = { ...metaDesChamps(decisionDuTestSchema, { exigees: true }), ...metaDeSituation, ...metaDuDRAjoute, testeur: { label: 'Héros choisi', texte: { regime: 'technique' } } };

/** Le Test d'un document de SCÈNE sans voies au choix : celui que le combat joue (`crossTest` d'une zone d'effet), qui
 *  ne lit pas `ou` (`resolveFlowTest`). */
export const testDeSceneSansVoiesSchema = testDeDonnee(authoredStakeSchema, ajoutDuTestDeScene, metaDeLAjoutDuTestDeScene, opposeSchema);

/** Le Test d'un document de SCÈNE : son enjeu est la phrase que le document écrit (`authoredStakeSchema`,
 *  arbitrage user 2026-08-12, #1262), jamais une clé du catalogue du moteur ; ses voies au choix (`champsDesVoies`) ; les
 *  cases qu'il examine à la vue (`regarde`), dont l'éclairage pour chaque testeur pose ses sources ; ou l'interlocuteur du
 *  dialogue, qui le jette à la place des héros (`interlocuteur`) ; son opposition nomme la
 *  créature qui jette pour l'autre camp (`opposeHorsCombatSchema`). CRB 024 l.31 ; ADE II 04 l.498 */
export const testDeSceneSchema = testDeDonnee(
  authoredStakeSchema,
  { ...ajoutDuTestDeScene, ...champsDuTestDeChacun, ...champsDesVoies, ...champsDuTestSecret, regarde: z.array(ptSchema).min(1).optional(), interlocuteur: z.literal(true).optional() },
  { ...metaDeLAjoutDuTestDeScene, ...metaDuTestDeChacun, ...metaDesVoies, ...metaDuTestSecret, regarde: { label: 'cases regardées' }, interlocuteur: { label: 'jeté par l’interlocuteur', hint: 'Le personnage du dialogue fait le Test ; un objet du groupe peut le lui rendre plus dur' } },
  opposeHorsCombatSchema,
);


/** Champ que le Test de donnée (`testDeDonnee`) laisse FACULTATIF et qu'un porteur peut exiger. */
type ChampExigibleDuTest = 'skill' | 'difficulty';

/** RESSERREMENT, au PORTEUR, du Test qu'il compose par identité sous sa clé `test` : les `champs` que le
 *  nœud partagé laisse facultatifs y sont exigés. */
function exigerDuTest(...champs: readonly ChampExigibleDuTest[]) {
  return (porteur: object, ctx: z.RefinementCtx): void => {
    const test: unknown = Reflect.get(porteur, 'test');
    if (typeof test !== 'object' || test === null) return;
    for (const champ of champs)
      if (Reflect.get(test, champ) === undefined)
        ctx.addIssue({ code: 'custom', path: ['test', champ], message: `Test : \`${champ}\` exigée.` });
  };
}

/** Le `porteur` dont le Test FIXE (`testFixeSchema`) exige les `champs` (`exigerDuTest`), sa sortie resserrée d'autant
 *  (`JetFixe`, `engine/flowCore.ts`) : le prédicat ne se joue que sur un porteur sans faute. Le porteur est un nœud qui
 *  compose `testFixeSchema` sous `test`, ou l'entrée d'un document (`affinerEntree`) dont le schéma le compose. */
export function porteurDeTestFixe<S extends z.ZodType<object>, const K extends ChampExigibleDuTest>(porteur: S, ...champs: readonly K[]) {
  type Sortie = z.output<S>;
  type Test = z.output<typeof testFixeSchema>;
  const fixe = porteur.superRefine(exigerDuTest(...champs)).refine(
    (v: Sortie): v is Sortie & { test: Required<Pick<Test, K>> } => {
      const test: unknown = Reflect.get(v, 'test');
      return estObjet(test) && champs.every((c) => test[c] !== undefined);
    },
    { when: (p) => p.issues.length === 0 },
  );
  return declarerTestFixe(fixe, champs);
}

/** Ce qu'un porteur de Test fixe (`porteurDeTestFixe`) déclare : le nœud du Test qu'il compose (`testFixeSchema`), et
 *  le nœud de chacun des champs de ce Test qu'il exige. */
export interface TestFixe {
  readonly test: unknown;
  readonly exiges: readonly unknown[];
}

/** Les porteurs construits par `porteurDeTestFixe`, avec leur déclaration. */
const TESTS_FIXES = new WeakMap<object, TestFixe>();

/** Déclare `porteur`, dont le Test exige les `champs`, et le rend. */
function declarerTestFixe<N extends z.ZodType>(porteur: N, champs: readonly ChampExigibleDuTest[]): N {
  TESTS_FIXES.set(porteur, { test: testFixeSchema, exiges: champs.map((c) => testFixeSchema.shape[c]) });
  return porteur;
}

/** La déclaration (`TestFixe`) d'un porteur construit par `porteurDeTestFixe`, `undefined` si le nœud n'en est pas un. */
export const declarationDeTestFixe = (noeud: unknown): TestFixe | undefined =>
  typeof noeud === 'object' && noeud !== null ? TESTS_FIXES.get(noeud) : undefined;

/** Ce qui déplace un vortex à son Tableau de mouvements (`deplacementDuVortex`) : sa distance et son Test de trajectoire. VDM 02 l.78-82 */
export const deplacementDuVortexSchema = structureDuDomaine(marquerProduit(nommerChamps(porteurDeTestFixe(z.strictObject({ distance: diceSpecSchema, test: testFixeSchema }), 'difficulty'), {
  distance: { label: 'distance de chaque déplacement (m)' }, test: { label: 'Test de trajectoire' },
}), 'deplacementDuVortexSchema', 'deplacement'), { raison: 'le déplacement des vortex, que seul leur Tableau de mouvements porte', ticket: 5725 });

/** LDB 12 l.172-174. L’effet compose le jet et `decisionDuTestSchema`. Le drapeau ouvre la suite à la réussite ; `reussite` :
 *  le porteur du Flow est seul à le jeter, et ses ops se jouent sur lui à la réussite. HEPG 47 l.59 */
export const extendedTestSchema = nommerChamps(z.strictObject({
  type: z.literal('extendedTest'),
  ...jetSchema.shape,
  ...decisionDuTestSchema.shape,
  label: z.string(),
  ...cibleEtendueSchema.shape,
  flag: z.string().optional(),
  /** ENJEU du Test (#1117) — l'enjeu d'un document (`stakeRefSchema`), résolu par `resolveStake` et
   *  affiché par la modale du Round. Authorable par site ; à défaut, l'applier pose celui du Test étendu. */
  stake: stakeRefSchema.optional(),
  ...champsDuDRAjoute,
  reussite: executeesDe(z.lazy((): z.ZodType<GameOpAuteur> => gameOpSchema)).optional(),
}).refine((e) => !e.flag || !e.reussite, { path: ['reussite'], message: 'le drapeau est au groupe, `reussite` au porteur : l’un ou l’autre' }).superRefine(nommerCeQueTesteLeJet), { reussite: { label: 'à la réussite' }, ...metaDuDRAjoute, type: { label: "type"  }, ...metaDesChamps(jetSchema, { exigees: true }), ...metaDesChamps(decisionDuTestSchema, { exigees: true }), label: { label: "libellé" , texte: { regime: "designation"} }, ...metaDesChamps(cibleEtendueSchema, { exigees: true }), flag: { label: "drapeau" , texte: { regime: "technique"} }, stake: { label: "enjeu" } });

/** Options de `noeudTest` — ce qu'un document RESSERRE sur le nœud partagé, jamais un spread. */
export interface OptionsNoeudTest {
  /**
   * `flowTestSchema.difficulty` est OPTIONNELLE — un Flow peut porter un Test dont la Difficulté est
   * fixée ailleurs (`difficultyBy`, opposition). Un document dont TOUTES les rangées la portent le
   * DÉCLARE ici, et le contrat se resserre pour lui seul : `criticals.json` (39 nœuds sur 39 avec
   * `difficulty`) — sans ce resserrement, l'adoption du nœud partagé aurait relâché en SILENCE
   * l'exigence que portait le schéma propre des Blessures critiques.
   */
  readonly difficulteRequise?: boolean;
  /**
   * Le porteur ne SERT que la branche `echec` — une branche `reussite` peuplée, jamais jouée, serait AUTHORABLE SANS
   * EFFET, donc menteuse : le contrat la REFUSE. Il lit cette branche :
   *  - `plat` : par extraction PLATE de ses ops (`spellOps`, `engine/flowCore.ts`) — c'est le régime du cycle de
   *    maladie : l'applier de repos (`bandeDeNuit`, applier `maladie-test-quotidien`, `noyau/restFlow.ts`) rend une
   *    liste VIDE sur une réussite, et `symptomOnTick` (`engine/disease.ts`) ne lit que `echec`. Une branche `echec` à
   *    embranchement (`si`/`test`/`choix`), dont `spellOps` APLATIRAIT les ops — promises quelle que soit l'issue —, est
   *    refusée ;
   *  - `conditionnel` : par `flattenFlow` au contexte du jet (la Localisation des dés inversés, applier
   *    `maladie-fin-de-symptome`), qui évalue les `si` et lève sur un `test` ou un `choix` : seuls ceux-ci sont refusés.
   */
  readonly echecSeulServi?: 'plat' | 'conditionnel';
}

/**
 * Un Flow est-il une branche que son porteur lit (`OptionsNoeudTest.echecSeulServi`) ? — `plat` : que des
 * `sequence`/`effet`, aucun embranchement dont `spellOps` (extraction plate) promettrait les ops des deux côtés ;
 * `conditionnel` : des `si` en plus, que `flattenFlow` évalue. Rend le `kind` fautif, ou `null`.
 */
function kindDEmbranchement(flow: Flow<unknown, unknown, unknown>, lecture: 'plat' | 'conditionnel'): string | null {
  if (flow.kind === 'sequence') {
    for (const e of flow.etapes) {
      const k = kindDEmbranchement(e, lecture);
      if (k) return k;
    }
    return null;
  }
  if (flow.kind === 'si' && lecture === 'conditionnel') return kindDEmbranchement(flow.alors, lecture) ?? (flow.sinon ? kindDEmbranchement(flow.sinon, lecture) : null);
  return flow.kind === 'effet' ? null : flow.kind;
}

const refusDuNoeudInteractif = (embranchement: string): string =>
  'nœud interactif (« ' + embranchement + ' ») : ce Flow est lu par flattenFlow, sans store, '
  + 'qui lève sur un Test ou un choix. Il ne porte que des « si », « sequence » et « effet ».';

/** Le Flow `flow` que son porteur lit par `flattenFlow`, au contexte d'un Test qu'il ne porte pas : un nœud interactif est
 *  refusé (`kindDEmbranchement`). */
export const luSansStore = <F extends z.ZodType>(flow: F) => flow.superRefine((v, ctx) => {
  const embranchement = kindDEmbranchement(v as Flow<unknown, unknown, unknown>, 'conditionnel');
  if (embranchement) ctx.addIssue({ code: 'custom', message: refusDuNoeudInteractif(embranchement) });
});

/**
 * NŒUD `test` d'un Flow (`Flow<E>`, `engine/flowCore.ts`) — jet ALÉATOIRE interactif dont l'issue
 * choisit la branche `reussite` ou `echec`. Le nœud ne dépend PAS du type de la feuille `effet` de ses
 * branches : seul le schéma de BRANCHE change (`arbreDeFlow`, composé par `flowSchema` mécanique et
 * `sceneFlowSchema`, `defs-scenes/effets.ts`). La fabrique le déclare donc une seule fois, paramétré
 * par sa branche — `test` est toujours `flowTestSchema`, la forme UNIQUE du jet en donnée.
 */
export function noeudTest<B extends z.ZodType>(branche: B, options: OptionsNoeudTest = {}) {
  return noeudDeTest(flowTestSchema, branche, options);
}

/** NŒUD `test` dont le PORTEUR décide la Difficulté (`difficultyBySeverity` du cycle de maladie, lu par
 *  `engine/disease.ts`) : son Test est FIXE (`porteurDeTestFixe`), `difficulty` exigée. */
export function noeudTestFixe<B extends z.ZodType>(branche: B, options: Pick<OptionsNoeudTest, 'echecSeulServi'> = {}) {
  return porteurDeTestFixe(noeudDeTest(testFixeSchema, branche, options), 'difficulty');
}

export const PARTICIPANTS_HORS_DU_TEST = 'cible « participants » hors de la branche d’un Test : elle vise les héros qui ont participé au Test dont elle est la réussite ou l’échec (pas un Test d’équipage ni un Test que chaque héros fait).';

/** Refuse toute feuille `on:'participants'` des branches d'un Test que chaque héros fait (`chacun`) : aucun jet unique ne
 *  la porte (`participantsHorsDeLeurTest`). */
function refuserLesParticipantsSousChacun(valeur: unknown, ctx: z.RefinementCtx): void {
  // La branche est GÉNÉRIQUE : seule la FORME du nœud de Flow est inspectée, celle que `flowCore.ts` déclare.
  const v = valeur as FlowTestNode<unknown, { crewTestType?: unknown; chacun?: unknown }, unknown, unknown>;
  if (!v.test.chacun) return;
  for (const chemin of participantsHorsDeLeurTest(v)) ctx.addIssue({ code: 'custom', path: [...chemin, 'effet', 'on'], message: PARTICIPANTS_HORS_DU_TEST });
}

/** Le nœud `test` de `noeudTest`, sur le Test `test` : de flux, fixe, ou de scène. */
function noeudDeTest<T extends z.ZodType, B extends z.ZodType>(test: T, branche: B, options: OptionsNoeudTest) {
  const marque = marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('test'), test, reussite: branche, echec: branche }).superRefine(refuserLesParticipantsSousChacun), { kind: { label: "type"  }, test: { label: "Test", texte: { regime: "technique", usage: "Test paramétré par son schéma" } }, reussite: { label: "réussite" , texte: { regime: "technique",usage: "branche de Flow paramétrée par son schéma"} }, echec: { label: "échec" , texte: { regime: "technique",usage: "branche de Flow paramétrée par son schéma"} } }), 'noeudTest', 'test');
  const noeud = options.difficulteRequise ? marque.superRefine(exigerDuTest('difficulty')) : marque;
  if (!options.echecSeulServi) return noeud;
  return noeud.superRefine((valeur, ctx) => {
    // La branche est GÉNÉRIQUE (`B extends z.ZodType`) : la sortie d'un objet zod sur un `B` générique est un
    // type mappé DIFFÉRÉ, que TS ne réduit pas à sa contrainte ; seule la FORME du nœud de Flow est inspectée —
    // celle que `flowCore.ts` déclare pour tout `Flow<E, T, C>`.
    const v = valeur as FlowTestNode<unknown, unknown, unknown>;
    if (v.reussite.kind !== 'sequence' || v.reussite.etapes.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['reussite' satisfies keyof FlowTestNode<unknown, unknown, unknown>],
        message:
          'ce nœud ne SERT que sa branche d’ÉCHEC : une branche « reussite » peuplée ne serait jamais jouée. '
          + 'Elle s’écrit vide : {kind:"sequence",etapes:[]}.',
      });
    }
    const lecture = options.echecSeulServi;
    const embranchement = lecture && kindDEmbranchement(v.echec, lecture);
    if (embranchement) {
      ctx.addIssue({
        code: 'custom',
        path: ['echec' satisfies keyof FlowTestNode<unknown, unknown, unknown>],
        message: lecture === 'plat'
          ? 'branche d’ÉCHEC à EMBRANCHEMENT (« ' + embranchement + ' ») : ce nœud est lu par extraction PLATE '
            + '(spellOps), qui appliquerait les ops des DEUX côtés. La branche d’échec ne porte que des feuilles « effet ».'
          : 'branche d’ÉCHEC à ' + refusDuNoeudInteractif(embranchement),
      });
    }
  });
}



/** CIBLE simple d'un effet déclenché — la branche chaîne de `EffectTargeting` (les deux autres sont
 *  des géométries, pas un univers de valeurs). */
export const effectOnSchema = enumNomme({
  soi: 'soi-même',
  victime: 'l’autre partie de l’événement',
  engages: 'les adversaires engagés',
  empoigne: 'la victime empoignée (absorbée)',
  maitre: 'le propriétaire de la bête, où qu’il soit',
  cavalier: 'celui qui le monte',
  temoins: 'les adversaires qui le voient',
  invocation: 'les créatures que le même sort a invoquées',
  aBord: 'les autres occupants de son véhicule',
  sonVehicule: 'le véhicule dont il tient une station, ou lui-même s’il en est un',
  porteurs: 'ceux que le même sort affecte',
});

/** CIBLE(S) d'un effet déclenché : le porteur (`soi`), l'autre partie de l'événement (`victime` : la victime touchée,
 *  le chargeur d'`onCharged`, l'attaquant qui touche d'`onHitTaken`), les adversaires
 *  Engagés (`engages`), le propriétaire vivant de la bête porteuse, même hors de combat (`maitre`, ADE3 70 l.49), qui monte le porteur (`cavalier`, SWC 06 l.83, l.113), les adversaires que le porteur EMPOIGNE actuellement (`empoigne`, = ses
 *  `grapplingWith` — la « victime absorbée » de l'Absorption pour la digestion/redirection), les adversaires qui le voient
 *  (`temoins`, ADE II 04 l.256), les créatures que le porteur
 *  a invoquées par le sort source de l'effet (`invocation`, LSS 55 l.49), ceux qui tiennent une station à bord du véhicule du
 *  porteur, sauf lui et les bêtes qui le tirent (`aBord`, SWC 05 l.107), ce véhicule lui-même (`sonVehicule`, EW 18 l.9) — d'un porteur qui est un véhicule,
 *  ses gens et lui (DPG 30 l.117) —, ceux que ce sort affecte (`porteurs`, HEPG 42 l.197), ou —
 *  géométrie — TOUS les combattants à `radiusMeters` d'un centre (l'arc d'Azyr :
 *  `{ near: 'victime', radiusMeters: 2 }`). Le centre lui-même et le porteur sont exclus, sauf
 *  `centreCompris` qui inclut le CENTRE seul : avec `near:'soi'` le centre est le porteur, avec
 *  `near:'victime'` le porteur reste exclu (aucun porteur réel ne s'y vise). `radiusInnerMeters`
 *  fait une COURONNE : la distance doit DÉPASSER ce rayon intérieur. Les deux rayons passent par la
 *  même conversion en cases (`porteeEnCases`), d'où des couronnes jointives sans recouvrement (#4202).
 *  `radiusMeters` est une Formule dont le référent est le porteur ; `parmi` écarte les candidats qui ne la vérifient pas
 *  (`target` = le candidat, `caster` = le porteur), puis `auHasard` n'en garde qu'un. Rayon et tirage se résolvent une
 *  fois par effet et par événement (`targetsFor`, `noyau/triggeredEffects.ts`), chaque dé à la porte de la cascade (étape
 *  `ciblesDeLEffet`) : l'effet se joue quand le dernier est tombé.
 *  `{ pick: 'engages', ... }` : SÉLECTIONNE jusqu'à `max` adversaires Engagés non encore empoignés, les
 *  plus PROCHES d'abord, de Taille ≤ la sienne si `sizeAtMost:'soi'` — la capacité restante tient compte
 *  des `grapplingWith` déjà tenus (« elle absorbe un adversaire », Absorption EDO 11 l.222). Réutilisable
 *  par tout effet « happe le plus proche petit ennemi engagé ».
 *  `{ station }` : ceux qui tiennent cette station, en état, à bord du véhicule du porteur ; `vacante` vise à leur place ce
 *  véhicule quand nul n'est en état de la tenir ; `enMarche` : tant qu'il roule. SWC 05 l.163 ; #7491 */
export const effectTargetingSchema = z.union([
  variante('Cible désignée', effectOnSchema),
  nommerChamps(z.strictObject({ near: z.enum(['victime', 'soi']), radiusMeters: formulaSchema, radiusInnerMeters: z.number().optional(), centreCompris: z.literal(true).optional(), parmi: conditionSurLaVue('Filtre des cibles', SUJETS_DU_REGARD).optional(), auHasard: z.literal(true).optional() }), { near: { label: "près de"  }, radiusMeters: { label: "rayon en mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, radiusInnerMeters: { label: "au-delà de (mètres)" }, centreCompris: { label: "centre compris" }, parmi: { label: "parmi celles où" }, auHasard: { label: "une seule, au hasard" } }),
  nommerChamps(z.strictObject({ pick: z.literal('engages'), sizeAtMost: z.literal('soi').optional(), max: z.number() }), { pick: { label: "sélection"  }, sizeAtMost: { label: "Taille maximale"  }, max: { label: "maximum" } }),
  nommerChamps(z.strictObject({ station: ref('station'), enMarche: z.literal(true).optional(), vacante: z.literal(true).optional() }), { station: { label: "station" }, enMarche: { label: "véhicule en marche" }, vacante: { label: "le véhicule, si nul n’est en état de la tenir" } }),
]);

/** DÉCLENCHEUR d'un effet « sur événement » — le pendant du « au lancement » des sorts. Partagé par
 *  TOUT porteur d'effets déclenchés (Trait de créature, Atout d'arme, Talent…). `onHit` : après une
 *  touche réussie (du porteur ou de l'arme) ; `onHitTaken` : le porteur vient d'être touché, l'attaquant en `victime`,
 *  sa matière d'arme et son contact du corps lus par la Condition `armeAdverse` (LRCC 23 l.245) ; `onAttacked` : le
 *  porteur vient d'être la cible d'une attaque d'arme résolue, touché ou non, avec les mêmes faits (LDB 48 l.134) ;
 *  `onWoundLoss` : quand le porteur PERD des PB ;
 *  `onRoundStart` : au début de son Round ; `onStartled` : magie / bruit fort ; `onKill` : adversaire
 *  mis hors de combat ; `onGainCondition` : le porteur vient de GAGNER un État (filtré par `condition` —
 *  Mâchoires d'acier : « chaque fois que vous gagnez un État Sonné »).
 *  `onWoundLoss` se produit pour TOUTE perte de PB (coup, Sort, op, entretien), sans type d'attaque (LDB 85 l.310).
 *  `onCrit` : chaque Blessure critique non létale infligée, et le Critique refusé par une coque routière,
 *  où seuls les effets `coupCritique` jouent (EDOC 07 l.334 ; #4202) ; son origine voyage dans le contexte
 *  (`origine`) et un effet `coupCritique` s'y restreint au Coup Critique.
 *  `onMortDuMaitre` : le propriétaire de la bête porteuse vient de mourir, sous la même garde que `onDeath`, où que soit
 *  la bête. ADE3 70 l.49
 *  `onZeroWounds` : les Blessures du porteur viennent de tomber à 0, debout ou non, avant `onSlain`. LDB 85 l.98 ; EDOC 13 l.443 ; #5578
 *  `onSlain` : le porteur vient d'être mis HORS DE COMBAT (`isOutOfAction`) par n'importe quel chemin, fuite,
 *  reddition et Destin compris ; `onKill` est émis en même temps sur son auteur (`misHorsDeCombatPar`) quand il est
 *  debout et adversaire. `onDeath` : le porteur vient de MOURIR (`dead`), sans `onKill`. Chacun est émis UNE fois
 *  par bascule (gardes `zeroNotifie`, `slainNotified`, `mortNotifiee`), par le balayage `constaterLesMisesHorsDeCombat`. #5347
 *  `onMutation` : la Corruption du porteur vient de lui donner une mutation (`finishMutation`). EDOC 13 l.469
 *  `onCorpseFound` : le porteur finit son tour au contact d'un cadavre récent qu'il n'a ni déjà rencontré
 *  (`cadavresRencontres`) ni mis lui-même hors de combat (`misHorsDeCombat`), une fois par tour (`fireTurnEndTriggers`,
 *  règle maison `combat-cadavre-recent`). LDB 85 l.17 ; #5576
 *  Cycle de vie du COMBAT (au point de hook correspondant — cf. `combatHooks`) : `onCombatStart` (le
 *  combat débute), `onCombatEnd` (le combat se résout, AVANT l'écran de victoire), `onRoundEnd` (fin de
 *  Round, après l'entretien), `onTurnStart`/`onTurnEnd` (début/fin du tour du porteur).
 *  Cycle de l'HORLOGE de campagne (émis par `noyau/clockHooks`) : `onHorloge` — à chaque échéance de sa période
 *  `tousLes` que l'avance de l'horloge franchit, rattrapage compris (trois jours sautés = trois émissions d'un effet
 *  quotidien) ; `onWake` (`runDailyUpkeep`) — au RÉVEIL, c'est-à-dire le jour d'une nuit JOUÉE
 *  (`lastNightDay`) seulement, ou à l'aube d'un dormeur d'une compagnie au monde, le groupe engagé compris sous un
 *  tour de campagne : une avance d'horloge de 24 h sans sommeil ne l'émet pas.
 *  La taxonomie du recensement d'événements de combat (`src/combat-event-emission-coverage.test.ts`) en dérive. */
export const effectTriggerSchema = enumNomme({
  onHit: 'À la touche',
  onCrit: 'Sur un Critique',
  /** Le PORTEUR vient de subir une Blessure critique non létale ; sa Localisation voyage dans le contexte. FOB 15 l.9 */
  onCritSubi: 'En subissant un Critique',
  onWoundLoss: 'En perdant des PB',
  onSlain: 'À sa mise hors de combat',
  onDeath: 'À sa mort',
  onZeroWounds: 'À 0 Blessure',
  onMutation: 'En gagnant une Mutation de Corruption',
  onMortDuMaitre: 'À la mort de son propriétaire',
  onRoundStart: 'Au début du Round',
  onStartled: 'Surpris (magie / bruit)',
  onKill: 'En tuant un adversaire',
  onCorpseFound: 'En tombant sur un cadavre récent',
  onCharged: 'Quand Chargé',
  onHitTaken: 'Quand touché',
  onAttacked: 'Quand attaqué',
  onGainCondition: 'En gagnant un État',
  /** Un Trait Psychologique du PORTEUR, inactif jusque-là, vient de l'emporter (op `beginPsych`), filtré par `psych`. HEPG 49 l.45 */
  onEtatPsychologique: 'En entrant dans un état psychologique',
  onCombatStart: 'Au début du combat',
  /** Le PORTEUR prend en main une arme qu'il ne tenait pas (`tenirLaPanoplie`) ; celle de l'ouverture, `onCombatStart`. ADE II 04 l.225 */
  onDegaine: 'En dégainant',
  onCombatEnd: 'À la fin du combat',
  onRoundEnd: 'À la fin du Round',
  onTurnStart: 'Au début de son tour',
  onTurnEnd: 'À la fin de son tour',
  /** Le PORTEUR entre, de lui-même ou parce qu'elle avance, dans l'aura qui projette l'effet (`franchirLesAuras`). DPG 34 l.331 */
  onEntreeDansLAura: 'En entrant dans l’aura',
  /** Le PORTEUR vient de faire un bruit fort (`effrayerDuBruit`). LDB 48 l.637 ; LDB 42 l.215 */
  onBruit: 'En faisant un bruit fort',
  onHorloge: 'À intervalle régulier',
  /** Le PORTEUR vient de se déplacer de lui-même (`emettreLeDeplacement`), ni recul, ni écart, ni téléportation, ou de rejoindre une Scène
   *  d'une bataille de masse (`traverserLeChamp`). LDB 48 l.647 ; ADE II 08 l.314, l.320 */
  onDeplacement: 'En se déplaçant',
  onWake: 'Au réveil',
  /** Le PORTEUR, endormi d'un Inconscient à durée, vient d'être réveillé par une attaque (`wake-sleeper`). MSRC 04 l.258 */
  onReveilDuDormeur: 'Réveillé de force',
  /** L'arme du PORTEUR gagne un Test opposé de Corps à corps, en attaque ou en parade, contre `armeVisee`, celle de la victime. DPG 34 l.85 */
  onTestDArmeGagne: 'En gagnant avec l’arme un Test opposé de Corps à corps',
  onAttackResolved: 'Après une attaque résolue',
  /** Le Test opposé de l'attaque du PORTEUR est remporté par sa cible. AA 12 l.30 */
  onAttaquePerdue: 'En perdant le Test opposé de son attaque',
  onCastResolved: 'Après une incantation résolue',
  onMiscast: 'Sur une Imparfaite',
  /** Le Sort du PORTEUR vient d'être dissipé, à son lancer (`applyCast`) ou plus tard (`appliquerLaDissipation`). TOS 27 l.19 */
  onSonSortDissipe: 'Quand son Sort est dissipé',
  /** Le Rituel du PORTEUR finit sans être lancé (`poursuivreLeRituel`). TOS 27 l.19 */
  onRituelRompu: 'Quand son Rituel est rompu',
  /** Le PORTEUR vient de dissiper par la Force Mentale le Sort (`sortDissipe`) de la victime. DPG 34 l.225 */
  onSortDissipe: 'En dissipant un Sort par sa Résistance à la Magie',
  /** Le PORTEUR vient de gagner son Distraire contre la victime (`resolveDistraire`). LDB 10 l.364 ; CRB 021 l.199 */
  onDistraction: 'En distrayant un adversaire',
  /** Le PORTEUR vient d'être arrosé à pleine contenance (`aspergerDEau`). VDM 10 l.314 */
  onAsperge: 'Arrosé d’eau',
  /** Une rencontre du voyage survient au groupe du PORTEUR (`jouerLaRencontre`). DSLF 079 l.69 */
  onRencontre: 'À une rencontre du voyage',
  /** Le trajet du PORTEUR s'achève à son lieu d'arrivée. DSLF 079 l.69 */
  onFinDuVoyage: 'À la fin du voyage',
  /** Le PORTEUR débusque la cible cachée qu'il chasse (`avancerLaPiste`). ISS 11 l.61 */
  onProieTrouvee: 'En trouvant sa proie',
  /** La touche du PORTEUR en mode Battement vient de battre la lame de la victime (`hitModifiers`). CRB 021 l.63 */
  onBattement: 'En battant la lame d’un adversaire',
  /** Le PORTEUR vient de prêter la protection de son bouclier à la victime, un allié (`transmettreLaProtection`). CRB 021 l.592 */
  onProtectionPretee: 'En prêtant la protection de son bouclier',
  /** La réserve du PORTEUR, un véhicule, est hors de sa plage sûre (`Jauge.surete`) : au passage pendant un Tour, au geste
   *  d'un servant qui l'en éloigne, et au début de chaque Round (`noyau/combat/roundHooks.ts`). EW 18 l.13-15 */
  onHorsSurete: 'Sa réserve hors de sa plage sûre',
  /** Le véhicule du PORTEUR, la victime, vient de subir en marche un coup critique ou de tomber à 0 Blessure, une fois par coup
   *  (`eprouverLaConduite`, `noyau/problemeDeVehicule.ts`). SWC 05 l.55 ; EDOC 07 l.334 */
  onVehiculeBrise: 'Son véhicule brisé en marche',
  /** Le PORTEUR, un véhicule, est lancé ou roule plus vite que le pas (`forcer`, `noyau/conduiteDeCoque.ts`). EDOC 07 l.280 */
  onAllureForcee: 'Lancé plus vite que le pas',
  /** Le PORTEUR vient de désarmer la victime, dont l'arme tenue (`armeVisee`) tombe par `onLacher` (`jouerLeDesarmement`). CRB 021 l.195 */
  onDesarmement: 'En désarmant un adversaire',
  /** Le premier à prendre sur le corps du PORTEUR mort, en `victime` (`jouerLaDepouille`). VDM 09 l.416 */
  onDepouille: 'Dépouillé, mort',
  /** Le PORTEUR vient de désarmer la victime et saisit au vol son arme tenue (`armeVisee`). CRB 021 l.195 */
  onSaisieEnLAir: 'En saisissant au vol l’arme d’un adversaire désarmé',
  /** Le PORTEUR est touché en mêlée alors que son Test opposé de défense a réussi (`jouerLApresCoup`) ; `elanEnJeu` dit s'il
   *  avait le Momentum avant la touche. CRB 021 l.522 */
  onToucheMalgreLaDefense: 'Touché malgré sa défense réussie',
  /** LDB 48 l.434 */
  onSauvegarde: 'En ignorant un coup par une sauvegarde',
  /** Le PORTEUR vient d'ÉCHOUER un Test (n'importe lequel : combat, scène, entretien) — `ctx.issue.sl` = le
   *  DR de l'échec (négatif). Les paliers de gravité s'expriment en DONNÉE via la Condition `slThreshold`
   *  (jamais de bande codée en dur au moteur) : Crampes abdominales (MSRC 16 l.152-158) réagissent à
   *  `slThreshold(≤-2)`/`(≤-4)`/`(≤-6)`. Émis par `jouerLIssueDuTest` (noyau/triggeredEffects), qui garde
   *  la RÉ-ENTRANCE (un Test résolu PENDANT le traitement ne ré-émet jamais). */
  onOwnTestFailed: 'En échouant à un Test',
  /** Le PORTEUR vient de RÉUSSIR un Test ; `ctx.issue.sl` est son DR. LDB 17 l.81 */
  onOwnTestPassed: 'En réussissant un Test',
  /** Le PORTEUR vient d'utiliser l'objet qui porte l'effet, et lui seul (`utiliserLObjetPorte`) : un usage payé (`payerLUsage`), ou, une fois par
   *  combat, l'arme qui attaque et la protection qui encaisse (`objetsEnCombat`). ADE II 04 l.162, l.169, l.212 */
  onObjetUtilise: 'En utilisant l’objet',
  /** Un Sort lancé vient de viser le PORTEUR (`applyCast`), son auteur en `victime`. TT 11 l.108 */
  onSortSubi: 'Quand un Sort le vise',
  /** Le PORTEUR vient de gagner de la Corruption (`gainCorruption`). HEPG 16 l.23 */
  onGainDeCorruption: 'En gagnant un Point de Corruption',
  /** Le PORTEUR vient de s'en prendre à la victime : attaque résolue, Au contact, empoignade, manœuvre, tir ou sort hostile
   *  (`jouerLAgression`). LDB 40 l.25-31 */
  onAgression: 'En s’en prenant à quelqu’un',
  /** Le PORTEUR vient de porter un objet ou de le prendre en main (`jouerLePort`). LDB 40 l.25-31 */
  onPort: 'En portant ou prenant en main un objet',
  /** Le PORTEUR vient d'accomplir une Activité (`jouerLActivite`). LDB 40 l.25-31 */
  onActivite: 'En accomplissant une Activité',
  /** Le PORTEUR vient d'acheter une Augmentation de Caractéristique (`jouerLAugmentation`). MDG 11 l.72-74 */
  onAugmentation: 'En augmentant une Caractéristique',
  /** Le PORTEUR boit de l'alcool, avant le Test qu'il en passe (`fireBoisson`). DPG 21 l.127 */
  onBoisson: 'En buvant de l’alcool',
  /** Le PORTEUR a décidé l'issue d'un Test (op `issueDeSeance`), le Test clos : ne joue que les effets de l'entité dont vient
   *  l'usage (`jouerLIssueChoisie`). HEPG 17 l.21 */
  onIssueChoisie: 'Après un Test dont il a décidé l’issue',
  /** Le PORTEUR vient de commettre un délit (op `delit`, `commettre`, `noyau/justiceFlow.ts`). GF p.120 */
  onDelit: 'En commettant un délit',
});


/** Le marin ÉPINGLÉ à un rôle d'équipage (`Combatant.shipRole`) : cible d'un coup d'équipage, et d'une
 *  feuille `ops` de scène (`EffectOp.on`, `CibleDeRole`). MSRC 07 l.86 ; MDG 15 l.174 */
export const cibleDeRoleSchema = nommerChamps(z.strictObject({ role: ref('crewRole') }), { role: { label: "rôle" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} } });

/** Les héros qui CHOISISSENT d'être visés, chacun à son siège (`prompt`) : cible d'une feuille `ops` de scène
 *  (`EffectOp.on`, `CibleDeVolontaires`). MDG 15 l.155 */
export const cibleDeVolontairesSchema = nommerChamps(z.strictObject({ volontaires: z.string().min(1) }), { volontaires: { label: "volontaires" , texte: { regime: "designation"} } });

const DU_CRITIQUE_DE_COQUE = { raison: 'ce qu’un Critique de coque fait à la coque et à son équipage', ticket: 7491 };

/**
 * QUI encaisse un coup à l'ÉQUIPAGE — les trois désignations que les livres impriment, et rien
 * d'autre :
 *  - `{ poste }` : l'équipage d'une pièce de la première des `familles` que la coque porte, de toute pièce sans elles, que
 *    `horsService` met hors service (`MDG 13 l.763` ; `EW 17 l.32`) ;
 *  - `{ stations }` : la ou les PRÉSENCES nommées (`stations.json`) — `MDG 13 l.680/l.714/
 *    l.730/l.751`, `MSRC 07 l.78/l.82/l.94`. Une rangée qui frappe deux présences d'une même
 *    épreuve les liste (`MDG 13 l.680`), elle ne se dédouble pas en deux coups ;
 *  - `{ role }` : le seul cas où le livre nomme un RÔLE d'équipage (`MSRC 07 l.86`) ;
 *  - `{ occupants }` : tous ceux que porte la coque, ou un seul au hasard (`EDOC 07 l.343, l.347`), d'un `bord` du véhicule
 *    (`EW 17 l.24`), ou tous et ceux qui la
 *    tirent (`SWC 05 l.165`).
 * Résolution : `applyCrewHit` (`src/engine/shipCritical.ts`) compare l'ÉPINGLAGE du joueur
 * (`Combatant.station` / `Combatant.shipRole`) — jamais une inférence par Compétence.
 */
export const crewTargetSchema = z.union([
  nommerChamps(z.strictObject({
    poste: nommerChamps(z.strictObject({ familles: famillesDEnginSchema.optional(), horsService: z.literal(true).optional() }), {
      familles: { ...FAMILLES_DENGIN, hint: 'Absentes : toutes' },
      horsService: { label: 'pièce mise hors service', hint: 'Parmi celles en état : elle ne tire plus' },
    }),
  }), { poste: { label: "poste" } }),
  nommerChamps(z.strictObject({ stations: refs('station', { min: 1 }) }), { stations: { label: "présences" , texte: { regime: "technique"} } }),
  cibleDeRoleSchema,
  nommerChamps(z.strictObject({ occupants: enumNomme({ tous: 'Tous', un: 'Un, au hasard', attelageCompris: 'Tous, bêtes de l’attelage comprises' }), bord: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional() }).refine((v) => v.bord === undefined || v.occupants === 'un', { path: ['bord'], message: 'Seul un occupant tiré au hasard se cherche à un bord.' }), {
    occupants: { label: "occupants" }, bord: { label: 'bord', hint: 'Le bord du véhicule où l’occupant se tire ; absent : tous', texte: { regime: 'technique' } },
  }),
]);

// ============================================================================
// FAMILLE MÉCANIQUE — tout nœud qui compose un `GameOp`, construit par `mecaniqueDe(regimes)`.
// ============================================================================

/** Les régimes déposés par une famille sur ses nœuds `gameOp`/`effectOp`/`flow`. */
const REGIMES_DES_NOEUDS = new WeakMap<object, Regimes>();

/** Les régimes de la famille qui a construit ce nœud, `undefined` hors famille. */
export function regimesDuNoeud(noeud: unknown): Regimes | undefined {
  return typeof noeud === 'object' && noeud !== null ? REGIMES_DES_NOEUDS.get(noeud) : undefined;
}

/** Libellé court (texte SEUL, sert aussi de `<option>` natif) de CHAQUE op du vocabulaire `GameOp` —
 *  `Record` TOTAL (TS force sa complétude) : source runtime de l'énumération des kinds pour les
 *  tests (`Object.keys(OP_LABEL)`), sans dupliquer la liste. Le payload d'une op typée en porte le sien
 *  (`nommerNoeud`, `payloadsDe`). */
export const OP_LABEL: Record<keyof DeclarationsDOps, string> = {
  wounds: 'Blessures (ignore BE/PA)',
  fall: 'Chute (hauteur lue dans une table)',
  heal: 'Soin (Blessures rendues)',
  guerisonComplete: 'Guérison de toutes les Blessures',
  healCaster: 'Soin au lanceur',
  condition: 'Poser un État',
  removeCondition: 'Retirer un État',
  charMod: 'Modif. de caractéristique',
  ap: '+PA (Localisation ou toutes)',
  testMod: 'Modif. à tous les Tests',
  aura: 'Aura (passifs à portée du porteur)',
  tantQue: 'Passifs tenus tant que le lieu, la lumière ou le terrain le permettent',
  skillDRBonus: '+DR à une Compétence',
  charDRBonus: '+DR aux Tests d’une Caractéristique',
  chanceInterdite: 'Chance interdite',
  competenceALaPlace: 'Compétence employée à la place d’une autre',
  competenceDeBase: 'Compétence de base',
  sortOuvert: 'Sort ouvert sans Talent',
  retraitParDetermination: 'Tous les pions d’un État retirés par la Détermination',
  sansVoix: 'Privé de voix',
  sonEtouffe: 'Sons étouffés (aura)',
  etatRetenu: 'État impossible à retirer',
  piecesMaintenues: 'Pièces de créature conservées à jamais',
  entrerEnCarriere: 'Entrer dans une Carrière sans PX',
  ouvrirLePassage: 'Reconnaître un Niveau de Carrière gagné en jeu',
  vivresAssures: 'Vivres et eau assurés au groupe',
  maladresseIgnoree: 'Première Maladresse ignorée',
  premierCoupAmorti: 'Bonus d’Endurance doublé contre le premier coup',
  regainDeFortune: 'Plafonner le regain de Chance',
  fortuneCorruptrice: 'Chance dépensée corruptrice',
  oublierLeSort: 'Oublier un Sort',
  penalitesDeStatutIgnorees: 'Pénalités de Statut ignorées',
  rabaisDIntermede: 'Un achat d’intermède à moitié prix',
  modificateurDuMarche: 'Modifier les achats pour la prochaine aventure',
  effetDurable: 'Effet durable (jusqu’à ce qu’il soit levé)',
  leverLEffetDurable: 'Lever un effet durable',
  prolongerLEffet: 'Prolonger les effets d’un objet',
  suspendreLObjet: 'Suspendre les effets d’un objet',
  expertTrouve: 'Connaître un expert',
  renseignerSurLaCible: 'Apprendre un fait de la cible désignée',
  preterUnTalent: 'Prêter un rang de Talent à des Personnages',
  offTerrainMod: 'Hors de son terrain (M imposé, ±DR)',
  statutDouble: 'Bonus et pénalités de Statut doublés',
  reussiteDOffice: 'Réussite d’office à des Tests',
  decalageDeMeteo: 'Décaler les dés de météo',
  determinationAuTestEtendu: 'Détermination contre les Critiques à un Test étendu',
  disponibilite: 'Modif. des Tests de Disponibilité',
  statutAuxTests: 'Échelons de Statut en plus à des Tests sociaux',
  issueDeSeance: 'Issue d’un Test au choix, une fois par séance',
  altitude: 'Hauteur au-dessus du sol',
  visionNocturne: 'Vision nocturne : voir clairement, étendre les lumières',
  visionLointaine: 'Voir au loin',
  traverserLesObstacles: 'Traverser les obstacles solides',
  ralentitLAssaut: 'Ralentir qui vient l’Engager',
  invisibleJusquAuTir: 'Invisible jusqu’à son tir',
  testInterdit: 'Test interdit',
  demasquerLeFaux: 'Reconnaître le faux',
  chatieLesProfanateurs: 'Châtier qui profane les morts',
  etatTenace: 'État que le repos ne retire pas',
  marcheSousEtat: 'Marche sous un État pris de plein gré',
  esquiveInterdite: 'Esquive impossible',
  jetDeTraitDivise: 'Dé d’un Trait divisé',
  traitSuspendu: 'Trait suspendu',
  severiteSubie: 'Critiques subis aggravés',
  issueDuTest: 'Issue du Test imposée',
  deuxJets: 'Test jeté deux fois, le moins bon gardé',
  psychDevient: 'Un Trait psychologique en devient un autre',
  gainMultiplie: 'Gain d’un État ou de Blessures multiplié',
  jaugeSurete: 'Maximum sûr de la réserve d’un véhicule',
  reserveFermee: 'Réserve qui ne se regagne pas',
  reserveDeChance: 'Réserve de Chance commune',
  relanceImposee: 'Tests relancés au prix de la Chance du lanceur',
  restriction: 'Actes interdits',
  allegeance: 'Passé au camp du lanceur',
  tourImpose: 'Geste imposé au tour',
  detourneDeLAuteur: 'Détourné de l’auteur',
  retraitDiffere: 'État gardé à son premier retrait',
  desertionALaRelache: 'Désertion de l’équipage à la relâche',
  refusDeServir: 'Des hommes d’un lieu refusent de servir',
  crewTestMod: 'Modif. aux Tests individuels d’un Test d’équipage',
  incomingAttackMod: 'Modif. au toucher de l’attaquant',
  incomingTestMod: 'Modif. aux Tests contre le porteur',
  incomingAdvantage: 'Avantage donné à l’attaquant',
  castingNumberMod: 'Modif. au Niveau d’Incantation des Sorts lancés',
  multiplieLesSorts: 'Portée ou Durée des Sorts lancés multipliée',
  magieSure: 'Magie sans risque',
  imparfaiteMineureIgnoree: 'Ignore une Incantation Imparfaite Mineure',
  dissipeParForceMentale: 'Dissipe les Sorts par la Force Mentale',
  dissipationSansPortee: 'Dissipe par la Force Mentale sans limite de portée, un Sort persistant compris',
  imposeLeDe: 'Dé imposé à un Test, décidé avant le jet',
  maladresseEvitable: 'Annule la Maladresse ou le raté de l’arme',
  ventsSurLesSorts: 'Vents Tourbillonnants sur les Sorts lancés alentour',
  blessuresContreDR: 'Blessures perdues contre des DR à un Sort échoué',
  incomingSpellDRMod: 'Modif. au DR des Sorts qui l’affectent (par point/Indice)',
  sbBonus: '+Bonus de Force aux Dégâts',
  endPsych: 'Fin d’un état psychologique',
  beginPsych: 'Entrée dans un état psychologique',
  exposeDisease: 'Exposer à une Maladie (Test de Contraction)',
  contractDisease: 'Contracter une Maladie (immédiat)',
  consacrerLeCorps: 'Consacrer le corps',
  kill: 'Mort directe (Point de Destin sauve)',
  removeShipPoste: 'Retirer un poste de navire (Canon perdu)',
  teamCommander: 'Commandé par un allié (Test de Commandement de combat réussi)', // posé par « Diriger l'équipe », « Encourager » et « Transmettre le Momentum » ; hors palette d'auteur (commanderId interne)
  attackKeyword: 'Mot-clé d’attaque (ex. magique)',
  mitigateIncoming: 'Atténue les touches subies',
  echecDuSortHostile: 'Un Sort hostile échoue (chance sur 100)',
  briseALaPlaceDeLArmure: 'Se brise à la place de l’armure portée',
  sentinelle: 'Veille contre la Surprise',
  empriseDeLOccupant: 'L’occupant de l’objet tente de prendre la main',
  sortDeLOccupant: 'Sort essayé par l’occupant de l’objet',
  immunitePsy: 'Immunité à un Trait Psychologique',
  peurInspiree: 'Peur inspirée à des créatures',
  initiativeContre: 'Initiative de combat contre un groupe',
  tailleEnForceOpposee: 'Taille comptée aux Tests opposés de Force',
  vent: 'Vent que subit la coque visée',
  tempsSuspendu: 'Temps suspendu',
  inapercu: 'Inaperçu : invisible, ou pris pour autre chose',
  sensDeLaMagie: 'Inspecte un être par les sens magiques',
  regardDepuis: 'Regard porté par un autre corps',
  percer: 'Voit à travers l’invisible, l’illusion ou la fumée',
  revele: 'Démasqué : rien ne le cache plus',
  premierEvite: 'Premier État, Critique ou Test de Psychologie évité (rencontre, jour ou aube)',
  ignoreStatePenalties: 'Ignore les pénalités d’État',
  freeReroll: 'Relance gratuite',
  relanceTenue: 'Relance dont le résultat tient',
  fouleComptee: 'Foule comptée à sa magie',
  critTwice: 'Deux lancers de Critique (meilleur)',
  gainResource: 'Points de Chance, de Destin, de Détermination ou de Résilience',
  gainAdvantage: 'Gagner de l’Avantage',
  gainFocus: 'Ajouter des DR à la réserve de Focalisation',
  topUpAdvantage: 'Porter l’Avantage à (min)',
  attrMod: 'Modif. d’attribut secondaire',
  corruption: 'Points de Corruption',
  retirerLIvresse: 'Retirer l’ivresse',
  sinMod: 'Points de Péché (±)',
  penitenceAchevee: 'Pénitence achevée',
  augmentationsPerdues: 'Augmentations d’une Compétence perdues',
  difficulteEnversLesFideles: 'Difficulté envers les fidèles de son dieu',
  corruptionExposure: 'Exposition corruptrice (Test différé)',
  castPenalty: 'Contrecoup d’incantation',
  money: 'Bourse personnelle (sous de cuivre, ±)',
  px: 'Points d’Expérience gagnés',
  objetPerdu: 'Objet perdu',
  poserDesQualites: 'Qualités posées sur l’objet',
  prixFeint: 'L’objet paraît valoir plus ou moins',
  horsDuMonde: 'L’objet est rangé hors du monde',
  prendreEnMain: 'Un objet vient en main',
  poserLEtatDeLObjet: 'État d’un vivre ou d’un objet',
  transformerLObjet: 'L’objet devient autre chose',
  reveler: 'Révélation au lanceur',
  bruit: 'Bruit fort',
  feuDuDecor: 'Feu du décor allumé, éteint, ou qui consume la corruption',
  agrandirLeDecor: 'Plante agrandie',
  porteDuDecor: 'Porte du décor déverrouillée ou refermée',
  revelerLeDefaut: 'Défaut révélé d’une rune',
  taillerLObjet: 'Taille pour laquelle l’objet est fait',
  confisquer: 'Biens confisqués',
  ecouler: 'Objet écoulé',
  dette: 'Dette de jeu',
  identiteDEmprunt: 'Identité d’emprunt',
  delit: 'Délit dont le héros répond',
  delitSolde: 'Délit jugé ou abandonné',
  etablirUnContact: 'Contact établi',
  contactEvolue: 'Évolution d’un Contact',
  accorderUneAmbition: 'Ambition de plus à choisir',
  accomplirUneAmbition: 'Ambition en cours accomplie',
  horsLaLoi: 'Déclaré hors-la-loi au lieu',
  emprisonner: 'Garder en geôle',
  liberer: 'Rendre la liberté',
  mandat: 'Rechercher contre une prime',
  pister: 'Avancer la piste d’un recherché caché',
  alliePerdu: 'Allié disparu',
  leverDesCompagnies: 'Lever des compagnies d’une faction',
  rangeeDeTable: 'Rangée d’une table lue par une valeur',
  payerEnObjets: 'Payer en objets (groupe)',
  apporterDuFret: 'Apporter du fret au lieu du groupe',
  echangerDuRavitaillement: 'Importer ou vendre du ravitaillement au lieu du groupe',
  detruireDesStructures: 'Détruire des structures au lieu du groupe',
  ravitaillementEnPlus: 'Ravitaillement en plus d’une structure au lieu du groupe',
  sinistreDesCoques: 'Sinistre des coques à quai au lieu du groupe',
  annoncerLaRuine: 'Annoncer la ruine du lieu du groupe',
  bloquerLePort: 'Bloquer le port du lieu du groupe',
  renforcerLeGuet: 'Renforcer le Guet du lieu du groupe',
  lotsIllicites: 'Sort de la cargaison illicite du groupe',
  jungleQuiAvance: 'La jungle avance sur le lieu du groupe',
  defricher: 'Défricher la jungle du lieu du groupe',
  tirageCommun: 'Tirage commun sur une table (héros visés)',
  changerDeTenant: 'Changer le tenant d’un lieu',
  presenceDeFaction: 'Présence d’une faction en un lieu',
  poserAttitude: 'Attitude d’une faction envers une autre',
  changerDeFaction: 'Changer la faction d’une compagnie',
  deplacerCompagnie: 'Déplacer une compagnie',
  perteDeBourse: 'Perte d’une part de la bourse (intermède)',
  revenusDIntermede: 'Revenus de l’intermède (±%)',
  revenusInterdits: 'Revenus interdits pendant l’intermède',
  depotsDIntermede: 'Dépôts bancaires de l’intermède (±%)',
  activitesDIntermede: 'Activités de l’intermède (±)',
  incidentDeBete: 'Test pour préserver une bête possédée',
  sequelleDeMonte: 'Séquelle de monte posée sur la bête',
  planquePillee: 'Planque pillée',
  coutDActivite: 'Coût d’une Activité de l’intermède (±)',
  activiteOfferte: 'Activité offerte sans dépense (intermède)',
  revenusObliges: 'Revenus obligés pendant la période (intermède)',
  financementInterdit: 'Aucun créancier pour développer (intermède)',
  niveauProvisoire: 'Niveau suivant de l’Entreprise pour la période (intermède)',
  interetOffert: 'Aucun intérêt de l’Entreprise cette période (intermède)',
  modificateurDActivite: 'Modificateur d’une Activité de l’intermède',
  depotsRestreints: 'Dépôts bancaires restreints (intermède)',
  activitesDuGroupe: 'Activités dépensées par le groupe (intermède)',
  meteoDuProchainJet: 'Modificateur du prochain jet de Météo (voyage)',
  etapes: 'Nombre d’Étapes du trajet (voyage)',
  vivresGates: 'Vivres gâtés (voyage)',
  activiteDeVoyageSupplementaire: 'Activité de voyage supplémentaire (voyage)',
  embuscadeDeRoute: 'Embuscade de la route (voyage)',
  perilDuLieu: 'Mise en jeu de l’Intégrité du lieu',
  perilDuBateau: 'Péril du bateau (descente fluviale)',
  jourDeRetard: 'Jour de retard du trajet (voyage)',
  montureEnFuite: 'Monture en fuite (voyage)',
  montureRetrouvee: 'Monture retrouvée (voyage)',
  monturePerdue: 'Monture perdue (voyage)',
  testDExposition: 'Test d’Exposition (voyage)',
  noyade: 'Noyade, tant qu’un État retient le héros sous l’eau',
  argentParEchelon: 'Somme selon l’Échelon (intermède)',
  reparerUnObjet: 'Objet remis en état ou amélioré',
  faveurAcquise: 'Faveur due au héros, ou par lui',
  faveurAcquittee: 'Faveur due par le héros rappelée et acquittée',
  inversionDuJet: 'Inversion du jet d’intermède (une fois par interlude)',
  devoirsDuPouvoirLeves: 'Devoirs du rang levés (intermède)',
  financerUneExpedition: 'Expédition financée (intermède)',
  retarderLOuvrage: 'Ouvrage achevé en retard (intermède)',
  recommencerLOuvrage: 'Ouvrage perdu (intermède)',
  avancerLOuvrage: 'Ouvrage avancé (intermède)',
  commanderUnOuvrage: 'Artefact commandé (intermède)',
  rembourser: 'Dette d’Entreprise remboursée (intermède)',
  interetMajore: 'Intérêt suivant de l’Entreprise majoré',
  entrepriseSaisie: 'Entreprise saisie par son créancier',
  faveurAuCreancier: 'Faveur due au créancier de l’Entreprise',
  interetMultiplie: 'Intérêt de l’Entreprise multiplié jusqu’au solde',
  niveauPerdu: 'Dernier niveau d’une Entreprise ou d’un établissement perdu',
  marquer: 'Marque ou gens ajoutés à l’établissement du héros',
  demarquer: 'Marque levée, ou gens perdus, de l’établissement du héros',
  mettreAuTravail: 'Personnel d’un établissement mis au travail',
  rivalite: 'Geste entre une Entreprise et son concurrent',
  adherer: 'Établissement rejoint par le héros',
  abandonnerLAmbition: 'Abandonner une sorte d’Ambition',
  quotaAcquitte: 'Quota du héros à son établissement acquitté',
  detteReduite: 'Dette de l’Entreprise réduite',
  entrepriseRachetee: 'Entreprise ou établissement du héros racheté',
  bienDeLEntreprise: 'Bien de l’Entreprise volé, abîmé, amélioré ou acquis',
  graceDuCulte: 'Faveur du dieu du temple de l’Entreprise (intermède)',
  competenceAuChoix: 'Compétence au choix dans la Carrière du héros (intermède)',
  creancierChange: 'Dette de l’Entreprise vendue à un autre créancier',
  evenementDeLaSorte: 'Événement de la sorte de l’Entreprise',
  statutDeSource: 'Statut des Sources de l’Entreprise',
  sourceInventee: 'Source de revenu inventée par l’Entreprise',
  suiteDEvenement: 'Suite d’un Événement posée sur l’Entreprise',
  suiteLevee: 'Suite d’un Événement levée',
  faveurRabaissee: 'Faveur due rabaissée d’un niveau',
  modDeGain: 'Modificateur des Tests de gain de l’Entreprise',
  failliteBancaire: 'Vérification de faillite bancaire',
  statusMod: 'Modificateur de Statut',
  grantReverseToken: 'Jeton d’inversion (prochaine aventure)',
  castWard: 'Aura anti-Sort (Langue)',
  phenomene: 'Phénomène arcanique posé ou neutralisé',
  arrowWard: 'Bouclier anti-projectiles',
  domeWard: 'Dôme protecteur',
  attackWardFM: 'Attaquer exige un Test de FM',
  plafondDActivites: 'Plafond d’Activités entre deux aventures',
  remiseEnPx: 'Remise en PX à l’Apprentissage',
  avantageCompte: 'Avantage compté en plus, face à une créature Instable ou aux Tests d’attaque',
  actionSupplementaire: 'Une Action de plus au combat',
  paliersDeCharge: 'Paliers d’Encombrement',
  grantWeapon: 'Invoquer une arme magique',
  grantNaturalWeapon: 'Accorder une arme naturelle',
  grantFreeAttack: 'Accorder une attaque gratuite',
  incantationImparfaite: 'Incantation Imparfaite',
  donnerUnOrdre: 'Désigner la cible de ses invoqués',
  oups: 'Jet sur le Tableau des Oups !',
  interruptFocus: 'Interrompre la Focalisation',
  desarconner: 'Tomber de sa monture',
  tenirEnSelle: 'S’accrocher à sa monture', // marqueur combat-interne (`tomber-d-une-monture`)
  ralentirLaCharge: 'Ralentir la Charge', // marqueur combat-interne (`cavalerie-de-choc`)
  quitterLaRencontre: 'Quitter la rencontre', // marqueur combat-interne (`tomber-d-une-monture`)
  prendreLaSelle: 'Prendre la selle', // marqueur combat-interne (`sauter-en-marche`)
  prendreLePiedDansLEtrier: 'Garder le pied dans l’étrier', // marqueur combat-interne (`traine-au-sol`)
  breakBlade: 'Désarmer / briser la lame', // marqueur combat-interne (victoire du Test de Piège-lame) — non author-pickable
  push: 'Poussée (repousser de N m)',
  teleport: 'Téléportation du lanceur',
  chain: 'Attaques en chaîne (rebond)',

  grantTrait: 'Accorder un Trait',
  removeTrait: 'Retirer un Trait',
  lierLaBete: 'Lier la bête visée, qui naît en Personnage',
  naitreLeFamilier: 'Créer un familier, qui naît en Personnage',
  desapprendreLeTrait: 'Faire perdre un Trait appris à la bête visée',
  indiceMod: 'Changer l’Indice d’un Trait',
  grantPsychTrait: 'Accorder un Trait psychologique',
  removePsychTrait: 'Retirer un Trait psychologique',
  grantTalent: 'Accorder un Talent',
  suppressTalents: 'Suspendre des Talents',
  deitySkillMod: 'Modifier les Compétences du dieu',
  deityBan: 'Bannir des Prières du dieu (jours)',
  prayerForAction: 'Imposer la Prière pour l’Action (Rounds)',
  fuiteSansRiposte: 'Fuir sans Avantage ni coup pour l’adversaire',
  forbidFlee: 'Interdire la Fuite',
  frappeEnDernier: 'Frapper en dernier tant qu’un État dure',
  grantCareerSkill: 'Compétence ajoutée aux carrières',
  grantCareerTalent: 'Talent ajouté aux carrières',
  ouvrirDesTalents: 'Talents à apprendre contre des PX',
  augmentWeapon: 'Enchanter l’arme',
  cureDisease: 'Guérir des maladies',
  reduceDiseaseDays: 'Raccourcir une maladie',
  preventInfection: 'Empêcher l’infection',
  convalescenceAbregee: 'Raccourcir la convalescence d’une lésion',
  guerisonDuJour: 'Guérison de la journée',
  aideMedicale: 'Aide Médicale',
  nourrir: 'Nourrir',
  blessureCritique: 'Subir une Blessure critique',
  cureCriticalWound: 'Guérir une Blessure critique',
  fracturer: 'Fracturer la Localisation touchée',
  abregerLaFracture: 'Abréger la convalescence d’une fracture',
  ouvrageEnCours: 'Améliorer l’ouvrage en cours',
  dissiper: 'Dissiper la magie portée',
  poserLaSequelle: 'Poser une séquelle',
  amputer: 'Amputer (plaie + séquelles permanentes)',
  diseaseTestMod: 'Modif. aux Tests d’une maladie',
  suppressSymptom: 'Suspendre un symptôme',
  remedeDeMaladie: 'Prendre un remède contre une maladie',
  muerLaMaladie: 'Muer une maladie en une autre',
  aggravateSymptom: 'Aggraver un symptôme',
  attenuateSymptom: 'Atténuer un symptôme',
  grantSymptom: 'Ajouter un symptôme',
  testDAgir: 'Test avant d’agir',
  mouvementOuAction: 'Mouvement ou Action au tour, pas les deux',
  delayed: 'Ops différées (échéance d’horloge)',
  suppressPsych: 'Apaiser les Traits psychologiques',
  suffocate: 'Suffocation',
  noBreath: 'Plus besoin de respirer',
  noHunger: 'Plus besoin de manger',
  subsisterAvecPeu: 'Subsister avec la moitié des vivres',
  nourriParLeFourrage: 'Nourri par tout Test de fourrage du groupe',
  assistance: 'Soutien de l’émetteur sur des Tests nommés',
  nourrirLesSiens: 'Se nourrir et nourrir les siens',
  ignoreAnimosity: 'Ignore des psychologies (Préjugés/Animosités)',
  weatherWard: 'Immunité aux intempéries',
  aLAutreEnSelle: 'Jouer sur le cavalier ou la monture',
  assiseFerme: 'Insensible au Surnombre et au flanc',
  retirerDuJeu: 'Retirer du jeu un temps',
  deathWard: 'Suspendre la mort',
  disponibiliteAuTroc: 'Décaler d’un cran la Disponibilité d’un article au Troc',
  concevoir: 'Consentir à une union, dont le couple conçoit un enfant',
  poserLEtatDuLieu: 'Changer l’état du lieu où se tient le groupe',
  reportDesBlessures: 'Rendre à un adversaire plus fort les Blessures qu’il inflige',
  ranimer: 'Ramener un mort à la vie',
  critiqueFatal: 'Prochain Critique subi à « 00 »',
  soulever: 'Soulever du sol (chute à la fin)',
  sansDefense: 'Sans défense',
  conditionWard: 'Immunité à des États',
  damageArmour: 'Entamer l’armure',
  echecDExposition: 'Échec d’un Test d’Exposition',
  localisationAbsente: 'Localisations absentes',
  damageWornGear: 'Endommager Armures et Armes portées (1 Dégât)',
  reduceToZero: 'Réduire les Blessures à 0',
  banish: 'Bannir (retirer du jeu)',
  martyr: 'Martyr (recevoir les Dégâts)',
  giveTrapping: 'Donner un objet',
  perRound: 'Effet récurrent (chaque Round)',
  atExpiry: 'Effet à l’expiration de la durée',
  effetsDeclenches: 'Effets déclenchés pendant la durée',
  gesteOffert: 'Geste offert au porteur',
  gardeDesCommandements: 'Test avant de trahir un commandement du dieu',
  fermerLeGesteOffert: 'Fermer le geste offert',
  deplacerLaZone: 'Déplacer la zone du Sort',
  manoeuvreOfferte: 'Une manœuvre sans dépenser d’Avantage',
  summon: 'Invoquer une créature',
  avancerLaCoque: 'Faire avancer son véhicule',
  conduire: 'Conduire son véhicule (virage, allure, écart, arrêt)',
  subirUnProbleme: 'Le véhicule subit un problème',
  scheduleRespawn: 'Reconstitution différée (à la mort)', // marqueur de DONNÉE (op onSlain, non author-pickable)
  zone: 'Zone persistante (mur / disque)',
  polymorph: 'Métamorphose en créature',
  transform: 'Transformation durable (réversible)',
  endTransform: 'Fin de transformation',
  lifeSteal: 'Vol de vie (drain de Blessures)',
  light: 'Émettre de la lumière (rayon)',
  skillMod: 'Modif. d’une Compétence',
  moveScale: 'Échelle de Mouvement (×n/d)',
  remonterEnSurface: 'Remontée forcée à la surface',
  fuiteDeCargaison: 'Cargaison perdue à chaque Round',
  plafondDeVol: 'Part ôtée à l’altitude maximum',
  moveMod: 'Modif. de Mouvement (±N)',
  maxWeaponHands: 'Plafond de mains d’arme',
  detruireLObjet: 'Détruire l’objet de l’événement',
  disarm: 'Lâcher l’objet tenu (main)',
  handGate: 'Main ensanglantée (Test par Action)',
  senseLoss: 'Perte sensorielle (œil, oreille, sens entier)',
  loseTurn: 'Perdre Action + Mouvement',
  weaponRollMod: 'Atout d’arme — modif. de jet (passif)',
  weaponDamageMod: 'Atout d’arme — modif. de Dégâts (passif)',
  parerLesTirs: 'Atout d’arme — Parade de tout tir (passif)',
  multiplieLesBlessures: 'Atout d’arme — Blessures multipliées (passif)',
  confereDesQualites: 'Qualités d’arme gagnées (passif)',
  armourPierce: 'Atout d’arme — Perforante (passif)',
  critOnRoll: 'Atout d’arme — Critique sur jet (passif)',
  spendAdvantage: 'Dépenser de l’Avantage',
  rollThreshold: 'Jet à paliers (un dé → ops par seuil)',
  rollTable: 'Tirage sur table (dé → ops par fourchette)',
  rollMutation: 'Tirage d’une mutation (durée réglable)',
  charDamage: 'Perte permanente de Caractéristique',
  localisationVisee: 'Attaquer la cible du Sort à une Localisation visée sans pénalité',
  perdreUnAcquis: 'Perdre un Talent ou une Compétence',
  drDeFocalisationDouble: 'DR de Focalisation doublés',
  partagerLesTraitsPsy: 'Partager les Traits psychologiques',
  copierCaracteristique: 'Copier des Caractéristiques de l’auteur de l’effet',
  intoxicate: 'Ivresse (échec de Résistance à l’alcool, ou Ivre d’emblée)',
  narrative: 'Effet narratif (texte libre)',
  jauge: 'Jauge',
  shipCritical: 'Coup critique au navire',
  navireMod: 'Modificateur du navire (M, Manœuvre)',
  meteoImposee: 'Météo imposée',
  cargaison: 'Cargaison trouvée',
  provisions: 'Provisions de bord',
  equipage: 'Équipage du navire',
  perilDeMer: 'Péril de mer',
  navireHostile: 'Navire hostile',
  infestation: 'Infestation du navire',
  combatEnMer: 'Combat en mer',
  poursuiteDeRoute: 'Poursuite sur la route (voyage)',
  attaquesSubies: 'Attaques subies',
  commission: 'Commission de transport',
  constructeurDEscale: 'Constructeur de navires d’escale',
  rationsDEscale: 'Rations d’escale',
  marcheDuPort: 'Marché d’un port',
  tirageDeDivinite: 'Tirage d’une divinité (dévots)',
  parChance: 'Opérations à une chance sur cent',
};

/** La feuille `noeud` d'un payload au dialecte du Péché : `formulaSchema` (facultative ou non) devient `formulaSinSchema`. */
const feuilleAuPeche = (noeud: z.ZodType): z.ZodType =>
  noeud === formulaSchema ? formulaSinSchema
    : noeud instanceof z.ZodOptional && noeud.unwrap() === formulaSchema ? formulaSinSchema.optional()
      : noeud;

/** Le payload construit `noeud` de l'op `op` au dialecte du Péché : un CLONE (méta, contrôles et message d'union hérités)
 *  dont les feuilles de formule de premier niveau passent par `feuilleAuPeche`. Sans feuille de formule, il ressort identique. */
function payloadAuPeche<S extends z.ZodType>(noeud: S, op: string): z.ZodType<AuPeche<z.output<S>>>;
function payloadAuPeche(noeud: z.ZodType, op: string): z.ZodType {
  if (noeud instanceof z.ZodObject) {
    const shape: z.ZodRawShape = Object.fromEntries(Object.entries(noeud.shape).map(([champ, v]) => [champ, feuilleAuPeche(v)]));
    if (Object.entries(shape).every(([champ, v]) => v === noeud.shape[champ])) return noeud;
    return marquerProduit(noeud.clone(z.util.mergeDefs({ ...defDe(noeud) }, { shape }), { parent: true }), 'payloadsDe', op);
  }
  if (noeud instanceof z.ZodUnion) {
    const options = noeud.options.map((o) => (o instanceof z.ZodType ? payloadAuPeche(o, op) : o));
    if (options.every((o, i) => o === noeud.options[i])) return noeud;
    return marquerProduit(noeud.clone(z.util.mergeDefs({ ...defDe(noeud) }, { options }), { parent: true }), 'payloadsDe', op);
  }
  return noeud;
}

type SchemaAuRegime<O extends string, D, R> =
  'peche' extends RegimeDuChamp<R, 'formule'>
    ? z.ZodType<AuPeche<z.output<SchemaDuPayload<O, D, R>>>>
    : SchemaDuPayload<O, D, R>;

/** La déclaration de l'op `K` au régime `R` : celle d'une liste jouée en place sous une feuille du navire quand `R` admet
 *  les ops de navire (`OPS_AU_REGIME_DU_NAVIRE`), et d'abord celle du `rollTable` dont `R` ouvre les rangées à la
 *  téléportation ou, au navire, aux ops du walker (`CLASSES_DES_RANGEES`). */
type DeclarationAuRegime<K, D, R> = K extends keyof typeof OPS_AU_REGIME_DU_NAVIRE
  ? ([K, 'admis'] extends ['rollTable', RegimeDuChamp<R, 'teleportations'>] ? ReturnType<typeof rollTableDe<GameOp>>
    : 'admis' extends RegimeDuChamp<R, 'opsDuNavire'>
      ? ([K, 'admis'] extends ['rollTable', RegimeDuChamp<R, 'opsDuWalkerDeCombat'>] ? ReturnType<typeof rollTableDe<GameOpAuteur | GameOpDeSceneAuteur>> : (typeof OPS_AU_REGIME_DU_NAVIRE)[K])
      : D)
  : D;
type CatalogueDePayloads<D, R> = { [K in keyof D & string]: SchemaAuRegime<K, DeclarationAuRegime<K, D[K], R>, R> };

/** Les quantités qu'une op exécutée résout à la pose et qu'un passif porte déjà en nombre, comme `moveMod`
 *  (`modDeMouvementPassifSchema`). LDB 46 l.119 ; LRCC 23 l.467 ; VDM 07 l.343 */
const QUANTITES_FIGEES = {
  testMod: { amount: z.number() },
  charMod: { mod: z.number() },
  grantTalent: { enPlus: z.number().int().min(1) },
  light: { radiusM: z.number().min(1) },
  altitude: { m: z.number().min(0) },
} as const;
type OpAQuantiteFigee = keyof typeof QUANTITES_FIGEES;
const OPS_A_QUANTITE_FIGEE = ['testMod', 'charMod', 'grantTalent', 'light', 'altitude'] as const satisfies readonly OpAQuantiteFigee[];

/** Le payload construit `noeud` de l'op `op` tel que le porte une liste passive : un CLONE (`payloadAuPeche`) dont les
 *  quantités sont des nombres (`QUANTITES_FIGEES`). */
function payloadFige<T extends z.ZodType>(noeud: T, op: OpAQuantiteFigee): T {
  if (!(noeud instanceof z.ZodObject)) return noeud;
  const figees: Readonly<Record<string, z.ZodType>> = QUANTITES_FIGEES[op];
  const shape: z.ZodRawShape = Object.fromEntries(Object.entries(noeud.shape).map(([champ, v]) =>
    [champ, !figees[champ] ? v : v instanceof z.ZodOptional ? figees[champ].optional() : figees[champ]]));
  return marquerProduit(noeud.clone(z.util.mergeDefs({ ...defDe(noeud) }, { shape }), { parent: true }), 'payloadsDe', op);
}

/** Construit la charge stricte à partir de la forme et des métas sélectionnées dans la même déclaration. */
function payloadStrict(
  declaration: PayloadDeclare,
  op: keyof DeclarationsDOps,
  shape: z.ZodRawShape,
  reservesAdmises: Readonly<Record<string, z.ZodType>>,
) {
  const meta = tableTotale(Object.keys(shape), (champ) => declaration.meta[champ]);
  return marquerProduit(nommerChamps(z.strictObject(shape).check(...(declaration.affinage ? [declaration.affinage] : [])), meta), 'payloadsDe', op, reservesAdmises);
}

/** Les listes qu'une feuille à `on: 'navire'` joue EN PLACE (`opsJoueesEnPlace`, `engine/faitsDOp.ts`) : les rangées en
 *  ligne d'un `rollTable` et les ops d'un `delayed`. Une famille au régime `opsDuNavire` les ouvre aux ops de navire, et
 *  la rangée au `delayed` qu'une table du navire programme (`differeesDeRangeeInertes`, refusé ailleurs par
 *  `controlerLaCibleDeLaFeuille`) ; toute autre les garde fermées. #5663 #5676 */
const listesDuNavire = <O,>(liens: { rangee: () => z.ZodType<O>; differee: () => z.ZodType<O> }) => ({
  rollTable: rollTableDe(liens.rangee()),
  delayed: delayedDe(liens.differee()),
});
const REGIMES_D_UNE_RANGEE_DU_NAVIRE = { opsDuNavire: 'admis', critiquesDeCoque: 'admis', meteos: 'admis', opsDifferees: 'admis' } as const satisfies Regimes;
const OPS_AU_REGIME_DU_NAVIRE = {
  jauge: opJaugeDe(),
  ...listesDuNavire({
    rangee: () => z.lazy((): z.ZodType<GameOpDeSceneAuteur> => mecaniqueDe(REGIMES_D_UNE_RANGEE_DU_NAVIRE).gameOp),
    differee: () => z.lazy((): z.ZodType<GameOpDeSceneAuteur> => mecaniqueDe({ ...REGIMES_DES_HEROS_VISES, opsDuNavire: 'admis', critiquesDeCoque: 'admis', meteos: 'admis', [DUREE_DE_LA_SOURCE]: 'admis' }).gameOp),
  }),
};

/** L'op `jauge` d'une famille au régime `quantites` : `controlerLaJaugeDeLEffet` y juge le porteur. EW 18 l.9 */
const JAUGE_DE_L_EFFET = opJaugeDe();
/** Les effets qu'une op au dialecte du Péché pose (`effetsDeclenches`) sont à ce dialecte. LDB 40 l.85 */
const EFFETS_POSES_AU_PECHE = effetsDeclenchesDe(z.lazy((): z.ZodType<EffetDeclencheAuPeche> => mecaniqueDe({ ...REGIMES_DES_EFFETS_DECLENCHES, formule: 'peche' }).triggeredEffect));
/** Les classes d'ops qu'un crochet d'`applyOps` joue d'une rangée en ligne comme de la feuille qui la porte. EDOC 13 l.443 */
const CLASSES_DES_RANGEES = ['opsDuWalkerDeCombat', 'poussees', 'teleportations'] as const satisfies readonly ClasseRestreinte[];

/** Les ops dont les listes jouées en place suivent le régime de leur conteneur : celles du navire, les rangées en ligne d'un
 *  `rollTable` pour les `CLASSES_DES_RANGEES` qu'il admet, les effets posés au dialecte du Péché, et la `jauge` d'un effet
 *  sous `quantites`. */
function opsAuRegimeDuConteneur(regimes: Regimes): Readonly<Record<string, z.ZodType>> {
  const navire = regimes.opsDuNavire === 'admis';
  const admises = CLASSES_DES_RANGEES.filter((classe) => regimes[classe] === 'admis');
  const rangee: Regimes = { ...(navire ? REGIMES_D_UNE_RANGEE_DU_NAVIRE : {}), ...tableTotale(admises, () => 'admis') };
  return {
    ...(navire ? OPS_AU_REGIME_DU_NAVIRE : {}),
    ...(admises.length ? { rollTable: rollTableDe(z.lazy((): z.ZodType => mecaniqueDe(rangee).gameOp)) } : {}),
    ...(regimes[QUANTITES] === 'admis' ? { jauge: JAUGE_DE_L_EFFET } : {}),
    ...(regimes.formule === 'peche' ? { effetsDeclenches: EFFETS_POSES_AU_PECHE } : {}),
  };
}

function payloadsDe<R extends Regimes>(regimes: R): CatalogueDePayloads<typeof CATALOGUE_DES_DECLARATIONS_D_OPS, R> {
  const auPeche = regimes.formule === 'peche';
  const feuille = (noeud: z.ZodType): z.ZodType => auPeche ? feuilleAuPeche(noeud) : noeud;
  const ferme = (op: keyof DeclarationsDOps, d: PayloadDeclare) => {
    const admis = (champ: string, v: unknown): v is ChampReserveDeclare =>
      v instanceof ChampReserveDeclare && regimes[`${op}.${champ}` as ChampReserve] === 'admis';
    const entrees = Object.entries(d.champs);
    const champs = entrees.flatMap<readonly [string, z.ZodType]>(([champ, v]) =>
      v instanceof ChampAChoixDeclare ? [[champ, v.ouvrir(regimes[`${op}.${champ}` as ChampAChoix] ?? 'specSeule')]]
        : v instanceof ChampReserveDeclare ? (admis(champ, v) ? [[champ, feuille(v.noeud)]] : [])
          : [[champ, feuille(v)]],
    );
    const shape = Object.fromEntries<z.ZodType>(champs);
    const reservesAdmises = Object.fromEntries(entrees.flatMap(([champ, v]) => (admis(champ, v) ? [[champ, feuille(v.noeud)]] : [])));
    return payloadStrict(d, op, shape, reservesAdmises);
  };
  const duConteneur = opsAuRegimeDuConteneur(regimes);
  const catalogue = Object.entries(CATALOGUE_DES_DECLARATIONS_D_OPS).map(([op, declaree]) => {
    const cle = op as keyof DeclarationsDOps;
    const d = Object.prototype.hasOwnProperty.call(duConteneur, op) ? duConteneur[op] as typeof declaree : declaree;
    return [op, nommerNoeud(d instanceof PayloadDeclare ? ferme(cle, d) : auPeche ? payloadAuPeche(d, op) : d, { label: OP_LABEL[cle] })] as const;
  });
  // Object.fromEntries efface la correspondance entre chaque clé, sa forme et son régime.
  return Object.fromEntries<z.ZodType>(catalogue) as CatalogueDePayloads<typeof CATALOGUE_DES_DECLARATIONS_D_OPS, R>;
}

/** Remplace le diagnostic de la clé réservée et garde les autres clés du même rejet. */
function nommerCleRefusee(issue: z.core.$ZodIssue, refus: CleRefusee): z.core.$ZodIssue[] {
  if (issue.code !== 'unrecognized_keys' || issue.path.length || !issue.keys.includes(refus.cle)) return [issue];
  const auChamp: z.core.$ZodIssue = { code: 'custom', path: [refus.cle], message: refus.message };
  const cles = issue.keys.filter(cle => cle !== refus.cle);
  return cles.length ? [auChamp, { ...issue, keys: cles, message: `Clés non reconnues : « ${cles.join(' », « ')} ».` }] : [auChamp];
}

/** Une table référencée (`rollTable`, `tables.json`) que tire une op de ce conteneur ne porte, à aucune profondeur de ses
 *  rangées, une op d'une classe restreinte que `refusee` nomme : elle y serait aussi inerte qu'écrite en place. #5698 */
const tablesJoueesSans = (refusee: (op: string) => ClasseRestreinte | undefined) => raffinementDeCatalogue<unknown>((lire) => {
  const catalogue = lire.catalogueLu('table');
  return (o, ctx) => {
    if (!estObjet(o) || o.op !== 'rollTable' || !estObjet(o.table) || typeof o.table.id !== 'string') return;
    for (const { op } of opsDeLaTable(o.table.id, catalogue())) {
      const classe = refusee(op);
      if (!classe) continue;
      ctx.addIssue({
        code: 'custom', path: ['table', 'id'],
        message: `« rollTable » : la table « ${o.table.id} » porte « ${op} », ${OPS_A_CHEMIN_RESTREINT[classe].genre} : ce conteneur ne la joue pas.`,
      });
      return;
    }
  };
});

/** Les ops des rangées de la table `id` (`tables.json`) et, à toute profondeur, de celles qu'elles tirent ou portent en
 *  ligne (rangées, seuils, lot différé), chaque table une fois. */
function opsDeLaTable(id: string, cat: Catalogue, vues = new Set<string>()): readonly { readonly op: string }[] {
  if (vues.has(id)) return [];
  vues.add(id);
  const deployer = (ops: readonly OpParcourue[]): readonly OpParcourue[] => ops.flatMap((o) => [
    o, ...deployer([...(o.entries ?? []), ...(o.thresholds ?? [])].flatMap((r) => r.ops)), ...deployer(o.ops ?? []),
    ...(o.op === 'rollTable' && o.table ? opsDeLaTable(o.table.id, cat, vues) : []),
  ]);
  return deployer((entreeDe('effectTables', id, cat)?.entries ?? []).flatMap((r) => r.ops));
}

/** L'union des ops de `charges` ; une op d'une classe à chemin restreint que `refusee` nomme n'y est ni offerte ni
 *  admise : elle est refusée nommément. #5650 #5663 */
function unionDesOps<D extends Readonly<Record<string, z.ZodType>>, R extends Regimes>(
  charges: D,
  regimes: R,
  groupe?: {
    particulieres: readonly (keyof D & string)[];
    schema: z.ZodType;
    lire: (v: unknown, ctx: z.RefinementCtx) => unknown;
  },
) {
  const refusee = (op: string) => CLASSES_RESTREINTES.find((classe) => regimes[classe] !== 'admis' && OPS_A_CHEMIN_RESTREINT[classe].estNom(op));
  const tablesJouees = z.unknown().check(tablesJoueesSans(refusee));
  const chargeDe = (v: unknown): D[keyof D] | undefined =>
    estObjet(v) && typeof v.op === 'string' && Object.prototype.hasOwnProperty.call(charges, v.op) ? charges[v.op as keyof D] : undefined;
  const partagee = (v: unknown) => groupe !== undefined && estObjet(v) && !groupe.particulieres.some(op => op === v.op);
  // Une op refusée sort avant toute charge : la sortie est celle des charges admises (`SortieDesOps`).
  const lire = (v: unknown, ctx: z.RefinementCtx): SortieDesOps<D, R> => {
    const classe = estObjet(v) && typeof v.op === 'string' ? refusee(v.op) : undefined;
    if (classe) {
      marquerOpAtteinte(ctx);
      ctx.addIssue({ code: 'custom', path: ['op'], message: `« ${String((v as { op: string }).op)} » est ${OPS_A_CHEMIN_RESTREINT[classe].genre} : ce conteneur ne la joue pas.` });
      return z.NEVER;
    }
    const charge = chargeDe(v);
    // Le même contexte garde les repères et la charge pour l'ouvreur de portée englobant.
    if (charge && groupe && partagee(v)) return groupe.lire(v, ctx) as SortieDesOps<D, R>;
    marquerOpAtteinte(ctx);
    if (!charge) {
      ctx.addIssue({
        code: 'custom',
        path: ['op'],
        message: estObjet(v) && typeof v.op === 'string' ? `GameOp « ${v.op} » : op inconnue de OP_DEFS.` : 'Une opération porte un nom « op ».',
      });
      return z.NEVER;
    }
    const res = charge.safeParse(v);
    if (res.success) {
      const sansDuree = regimes[DUREE_DE_LA_SOURCE] === 'admis' ? undefined : refusSansDuree(v);
      if (sansDuree) ctx.addIssue({ code: 'custom', message: sansDuree });
      if (regimes[MALADIE_DU_SYMPTOME] !== 'admis' && attendSaMaladie(v)) ctx.addIssue({ code: 'custom', path: ['disease'], message: 'GameOp « contractDisease » : hors du symptôme d’une maladie, l’op nomme la maladie qu’elle prolonge.' });
      if (estObjet(v) && v.op === 'rollTable' && estObjet(v.table)) for (const { path, message } of tablesJouees.safeParse(v).error?.issues ?? []) ctx.addIssue({ code: 'custom', path, message });
      return res.data as SortieDesOps<D, R>;
    }
    const relue = relireChargeSansReperes(charge, v, res.error.issues);
    if (relue?.success) {
      for (const issue of res.error.issues) ctx.addIssue({ ...issue, continue: true });
      return relue.data as SortieDesOps<D, R>;
    }
    const op = estObjet(v) ? v.op : undefined;
    const diagnostics = diagnosticsDeCharge.get(charge);
    const branche = diagnostics?.branche?.(v);
    // Une branche certaine révèle ses chemins même si zod a interrompu les deux branches.
    const issues = (relue?.error ?? res.error).issues.flatMap((issue) =>
      branche !== undefined && issue.code === 'invalid_union' && issue.path.length === 0
        ? issue.errors[branche] ?? [issue]
        : [issue]);
    const refus = diagnostics?.cleRefusee?.(v);
    for (const issue of refus ? issues.flatMap(i => nommerCleRefusee(i, refus)) : issues)
      ctx.addIssue({ ...issue, message: `GameOp « ${op} » : ${issue.message}` });
    return z.NEVER;
  };
  const union = marquerProduit(z.transform(lire), 'construire', 'gameOp');
  // Le groupe effectue le même parse au même point de la donnée ; seul `^op` nomme sa charge.
  const enfants = groupe ? [
    { noeud: groupe.schema, segment: '' },
    ...groupe.particulieres.map(op => ({ noeud: charges[op], segment: '^' + op })),
  ] : Object.entries(charges).filter(([op]) => !refusee(op)).map(([op, noeud]) => ({ noeud, segment: '^' + op }));
  declarerEnfants(union, enfants, valeur => {
    const charge = chargeDe(valeur);
    return charge && (!groupe || !partagee(valeur)) ? [charge] : [];
  }, 'payloads-op');
  return { schema: union, lire };
}

/**
 * Une attaque gratuite est le DERNIER geste de son Flow d'effet déclenché (#4011, `runCombatFlow`,
 * `noyau/combat/triggeredTest.ts`) : refuse une op `grantFreeAttack` suivie d'une op dans sa feuille, et une
 * étape de `sequence` qui en porte une (`flowHasFreeAttack`, à quelque profondeur de branche) suivie d'une étape.
 */
function refuserLaGratuiteNonTerminale(flow: Flow<unknown>, ctx: z.RefinementCtx): void {
  walkFlow(flow, (noeud, chemin) => {
    if (noeud.kind === 'effet' && isEffectOp(noeud.effet)) {
      const { ops } = noeud.effet;
      ops.forEach((o, i) => {
        if (o.op === 'grantFreeAttack' && i < ops.length - 1) {
          ctx.addIssue({ code: 'custom', path: [...chemin, 'effet', 'ops', i], message: 'attaque gratuite suivie d’une opération : « grantFreeAttack » est la DERNIÈRE opération de sa feuille.' });
        }
      });
    } else if (noeud.kind === 'sequence') {
      noeud.etapes.forEach((e, i) => {
        if (i < noeud.etapes.length - 1 && flowHasFreeAttack(e)) {
          ctx.addIssue({ code: 'custom', path: [...chemin, 'etapes', i], message: 'attaque gratuite suivie d’une étape : l’étape qui accorde « grantFreeAttack » est la DERNIÈRE de sa séquence.' });
        }
      });
    }
  });
}

/** Une frappe sur le jet de l'auteur (`surLeJetDeLAuteur`) et un `oups` lisent un jet : ils se tiennent sous la réussite, ou
 *  l'échec, d'un Test qu'il jette (`FlowTest.jeteur`). HEPG 30 */
function refuserLaFrappeSansJet(flow: Flow<unknown>, ctx: z.RefinementCtx): void {
  const jetes: CheminDeFlow[] = [];
  const manques: CheminDeFlow[] = [];
  const sous = (branches: readonly CheminDeFlow[], chemin: CheminDeFlow): boolean => branches.some((b) => b.every((cle, k) => chemin[k] === cle));
  walkFlow(flow, (noeud, chemin) => {
    if (noeud.kind === 'test' && noeud.test.jeteur) { jetes.push([...chemin, 'reussite']); manques.push([...chemin, 'echec']); }
    if (noeud.kind !== 'effet' || !isEffectOp(noeud.effet)) return;
    noeud.effet.ops.forEach((o, i) => {
      if (o.op === 'grantFreeAttack' && o.surLeJetDeLAuteur && !sous(jetes, chemin))
        ctx.addIssue({ code: 'custom', path: [...chemin, 'effet', 'ops', i, 'surLeJetDeLAuteur'], message: 'frappe sur le jet de l’auteur hors de la réussite d’un Test qu’il jette (`jeteur`).' });
      if (o.op === 'oups' && !sous(manques, chemin))
        ctx.addIssue({ code: 'custom', path: [...chemin, 'effet', 'ops', i], message: '« oups » hors de l’échec d’un Test que l’auteur jette (`jeteur`).' });
    });
  });
}

/** Hors sort, la zone porte sa durée et, en disque, son rayon (`crochetDeZone`, `noyau/combatFlow.ts`). #4202 #5676 */
export function refuserLaZoneSansTerme(ops: readonly { op: string; durationRounds?: unknown; shape?: unknown; radiusMeters?: unknown; vortex?: unknown }[], chemin: readonly PropertyKey[], ctx: z.RefinementCtx): void {
  ops.forEach((zone, i) => {
    if (zone.op !== 'zone') return;
    if (zone.vortex)
      ctx.addIssue({ code: 'custom', path: [...chemin, i, 'vortex'], message: 'un vortex touche avec les effets de son sort : hors sort, une zone n’en a pas.' });
    if (zone.durationRounds === undefined)
      ctx.addIssue({ code: 'custom', path: [...chemin, i], message: 'op « zone » hors sort sans « durationRounds » : la zone porte sa durée.' });
    if (zone.shape === 'disc' && zone.radiusMeters === undefined)
      ctx.addIssue({ code: 'custom', path: [...chemin, i], message: 'op « zone » hors sort en disque sans « radiusMeters » : aucune Zone d’Effet ne le donne.' });
  });
}
function refuserLaZoneIncomplete(flow: Flow<unknown>, ctx: z.RefinementCtx): void {
  walkFlow(flow, (noeud, chemin) => { if (noeud.kind === 'effet' && isEffectOp(noeud.effet)) refuserLaZoneSansTerme(noeud.effet.ops, [...chemin, 'effet', 'ops'], ctx); });
}

/** Chaque option d'un `choix` a son id. La dernière est celle qui se joue quand les autres se ferment ou se refusent
 *  (`optionDOffice`, `engine/flowCore.ts`) : elle reste toujours ouverte. */
function refuserLesOptions(options: { id: string; parmi?: SourceDOptions; quand?: unknown; cout?: unknown; prix?: unknown }[], ctx: z.RefinementCtx): void {
  if (options.length < 2 && !options[0]?.parmi) ctx.addIssue({ code: 'custom', message: 'un choix offre au moins deux options.' });
  options.forEach(({ id }, i) => {
    if (options.findIndex((o) => o.id === id) !== i) ctx.addIssue({ code: 'custom', path: [i, 'id'], message: `« ${id} » dupliqué : l’id identifie l’option dans son choix, il y est unique.` });
  });
  const derniere = options.length - 1;
  const fermante = (['quand', 'cout', 'prix'] as const).find((cle) => options[derniere]?.[cle] !== undefined);
  const source = options[derniere]?.parmi?.de;
  if (source === 'objetsPerdus') ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : le groupe peut n’avoir rien perdu.' });
  if (source === 'personnesConnues') ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : le groupe peut ne connaître personne de tel.' });
  if (source === 'objetsDeLaCible') ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : une cible peut n’avoir aucun tel objet.' });
  if (source === 'defauts') ctx.addIssue({ code: 'custom', path: [derniere, 'parmi'], message: 'la dernière option d’un choix se joue quand les autres se ferment : une arme peut n’avoir aucun Défaut.' });
  if (fermante) ctx.addIssue({ code: 'custom', path: [derniere, fermante], message: 'la dernière option d’un choix se joue quand les autres se ferment : sans condition, coût ni prix.' });
}

/** Le livre des Atouts et des Défauts qu'une option propose : ceux d'une arme, ou de tout objet. LDB 60 ; LDB 62 */
const sousTypeDOptionSchema = enumNomme({ arme: 'd’arme', objet: 'd’objet' });
/** Ce qu'une option propose, lu au catalogue et sur la cible (`deployerLesOptions`, `engine/optionsDuChoix.ts`) : une option
 *  par entrée, dont l'id remplit le gabarit `ARG_TEMPLATE` de ses effets, ou la spécialisation `choix` de son `grantTalent`.
 *  `defauts` : ceux de l'arme tenue par la cible ; `objets` : les objets inanimés sans magie, hors des Groupes `sauf` ; `objetsDeLaCible` : les siens, sans magie, en métal ou non (`metal`), qui portent ou non une Qualité (`avec`, `sans`).
 *  LDB 48 l.134 ; VDM 05 l.411, l.502-508 ; VDM 09 l.448 */
const sourceDOptionsSchema = z.discriminatedUnion('de', [
  variante('Atouts', nommerChamps(z.strictObject({ de: z.literal('atouts'), subType: sousTypeDOptionSchema }), { de: { label: 'source' }, subType: { label: 'genre' } })),
  variante('Défauts de l’arme tenue', nommerChamps(z.strictObject({ de: z.literal('defauts'), subType: sousTypeDOptionSchema }), { de: { label: 'source' }, subType: { label: 'genre' } })),
  variante('Compétences de la cible', nommerChamps(z.strictObject({ de: z.literal('competences') }), { de: { label: 'source' } })),
  variante('Spécialisations d’un Talent', nommerChamps(z.strictObject({ de: z.literal('specialisations'), talent: ref('talent') }), { de: { label: 'source' }, talent: { label: 'Talent' } })),
  variante('Objets du catalogue', nommerChamps(z.strictObject({ de: z.literal('objets'), enc: z.number().int().min(0), encParDR: perSLSchema.optional(), sauf: refs('weaponGroup') }), { de: { label: 'source' }, enc: { label: 'Encombrement maximal' }, encParDR: { label: 'Encombrement par DR' }, sauf: { label: 'Groupes exclus', texte: { regime: 'technique' } } })),
  variante('Objets de la cible', nommerChamps(z.strictObject({ de: z.literal('objetsDeLaCible'), metal: z.boolean().optional(), avec: ref('quality').optional(), sans: ref('quality').optional(), enc: z.number().int().min(0), encParDR: perSLSchema.optional() }), { de: { label: 'source' }, metal: { label: 'en métal', hint: 'Absent : de toute matière' }, avec: { label: 'qui porte la Qualité' }, sans: { label: 'sans la Qualité' }, enc: { label: 'Encombrement maximal' }, encParDR: { label: 'Encombrement par DR' } })),
  variante('Objets perdus ou volés', nommerChamps(z.strictObject({ de: z.literal('objetsPerdus') }), { de: { label: 'source' } })),
  variante('Personnes connues', nommerChamps(z.strictObject({ de: z.literal('personnesConnues'), rangeKm: formuleSansTirageSchema.optional(), parmi: z.lazy(() => conditionSchema).optional(), morts: z.literal(true).optional(), recherches: z.literal(true).optional() }), { de: { label: 'source' }, rangeKm: { label: 'à tant de kilomètres au plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, parmi: { label: 'seulement si', hint: 'Jugée sur chaque personne' }, morts: { label: 'les morts', hint: 'Vide : les vivants' }, recherches: { label: 'et ceux que sa compagnie a pris en chasse' } })),
  variante('Vents de Magie', nommerChamps(z.strictObject({ de: z.literal('vents') }), { de: { label: 'source' } })),
]);
export type SourceDOptions = z.output<typeof sourceDOptionsSchema>;

/** Les options d'un nœud `choix`, deux au moins ou une source (`parmi`) : chacune, offerte sous `quand` et payée par `cout` et `prix`,
 *  joue `flow` ; sans lui, rien. */
function optionsDeChoix<C, D, R>(condition: z.ZodType<D>, cout: z.ZodType<C>, renvoi: z.ZodType<R>) {
  const option = marquerProduit(nommerNoeud(nommerChamps(z.strictObject({
    id: z.string().min(1),
    label: z.string().regex(/\S/, 'libellé vide.'),
    parmi: sourceDOptionsSchema.optional(),
    quand: condition.optional(),
    cout: cout.optional(),
    prix: prixDuChoixSchema.optional(),
    flow: renvoi.optional(),
  }), {
    id: { label: 'identifiant', texte: { regime: 'technique' } }, label: { label: 'libellé', texte: { regime: 'designation' } }, parmi: { label: 'une option par' }, quand: { label: 'offerte si' },
    cout: { label: 'coût' }, prix: { label: 'prix' }, flow: { label: 'effets', transparent: true },
  }), { element: 'option' }), 'arbreDeFlow', 'flow.choix.option');
  return listeSansCle(z.array(option).min(1, 'un choix offre au moins deux options.').superRefine(refuserLesOptions));
}

/** Les adversaires que l'auteur désigne une fois son Test réussi : au plus `nombre`, à `portee` mètres, Engagés avec lui ou en
 *  Ligne de Vue. `autourDeLaCible` : la cible du Flow d'abord, puis au plus `nombre` autres, mesurés d'elle, qu'il laisse s'il veut.
 *  HEPG 30 l.29-33, l.65-69 ; TOS 28 l.180 ; TOS 29 ; SWC 04 l.147 */
const auChoixDeLAuteurSchema = nommerChamps(z.strictObject({
  nombre: formuleAuDRSchema,
  portee: formuleAuDRSchema.optional(),
  engages: z.literal(true).optional(),
  enVue: z.literal(true).optional(),
  autourDeLaCible: z.literal(true).optional(),
}), {
  nombre: { label: 'nombre', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  portee: { label: 'portée (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  engages: { label: 'Engagés avec l’auteur' },
  enVue: { label: 'en Ligne de Vue' },
  autourDeLaCible: { label: 'La cible et ceux qui l’entourent' },
});
export type AuChoixDeLAuteur = z.output<typeof auChoixDeLAuteurSchema>;

/** Les nœuds qu'un régime réserve : `pourChaque` à une manœuvre, `quantite` à un effet du combat, `repeter` et `repartition` à un
 *  Sort. #7491 #6231 ; VDM 06 l.427 */
type NoeudReserve = 'pourChaque' | 'quantite' | 'repeter' | 'repartition';
/** Ce qu'un régime ouvre à un Flow : des nœuds réservés, le choix que tranche la cible. */
interface ReservesDuFlow { noeuds: readonly NoeudReserve[]; parLaCible?: boolean }
/** Qui tranche un choix à la place de l'auteur du Flow. LDB 43 l.70 ; ADE2 02 l.808 */
const decideurDuChoixSchema = enumNomme({ cible: 'la cible' });

function branchesDeFlow<E, T, C, D, R>(feuille: z.ZodType<E>, condition: z.ZodType<D>, cout: z.ZodType<C>, test: z.ZodType<T>, renvoi: z.ZodType<R>, reserves: ReservesDuFlow) {
  const { noeuds, parLaCible } = reserves;
  // Le champ n'existe qu'au schéma du régime qui l'admet ; la sortie de l'arbre est la plus large.
  const decideur = (parLaCible ? { par: decideurDuChoixSchema.optional() } : {}) as { par: z.ZodOptional<typeof decideurDuChoixSchema> };
  const metaDuDecideur = (parLaCible ? { par: { label: 'décidé par' } } : {}) as { par: { label: string } };
  const communes = [
    variante('Séquence', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('sequence'), etapes: z.array(renvoi) }), { kind: { label: "type"  }, etapes: { label: "étape" } }), 'arbreDeFlow', 'flow.seq')),
    variante('Effet', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('effet'), effet: feuille }), { kind: { label: "type"  }, effet: { label: "effet" } }), 'arbreDeFlow', 'flow.do')),
    variante('Si', marquerProduit(nommerChamps(z.strictObject({ kind: z.literal('si'), condition, alors: renvoi, sinon: renvoi.optional() }), { kind: { label: "type"  }, condition: { label: "condition" }, alors: { label: "alors" }, sinon: { label: "sinon" } }), 'arbreDeFlow', 'flow.if')),
    variante('Test', noeudDeTest(test, renvoi, {})),
    variante('Choix', proseNommee(nommerChamps(z.strictObject({
      kind: z.literal('choix'),
      icon: idDIconeSchema.optional(),
      // ADE3 09 l.139
      unanime: enumNomme({ investisseurs: 'tous les investisseurs de son Entreprise' }).optional(),
      ...decideur,
      /** Chaque membre vivant de ces Groupes décide pour lui seul, et joue son option. HEPG 49 l.45 */
      chacunParmi: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }).optional(),
      /** La décision n'appartient qu'au joueur : sans lui pour trancher, la dernière option se joue (`optionDOffice`). GMB 30 l.131 */
      auJoueur: z.literal(true).optional(),
      options: optionsDeChoix(condition, cout, renvoi),
    }).superRefine((v, ctx) => {
      const refuse = (path: (string | number)[], message: string): void => ctx.addIssue({ code: 'custom', path, message });
      if (v.par !== undefined) {
        if (v.unanime !== undefined) refuse(['unanime'], 'choix de la cible : `par` exclut `unanime`, que vote l’auteur.');
        if (v.chacunParmi) refuse(['chacunParmi'], 'choix de la cible : `par` exclut `chacunParmi`.');
        v.options.forEach((o, i) => { for (const champ of ['cout', 'prix'] as const) if (o[champ] !== undefined && !(champ === 'cout' && deSaReserve(o.cout as CoutDuChoix | undefined))) refuse(['options', i, champ], `choix de la cible : \`par\` exclut \`${champ}\`, que paie l’auteur.`); });
      }
      if (!v.chacunParmi) return;
      if (v.unanime !== undefined) refuse(['unanime'], 'choix de chacun : `chacunParmi` exclut `unanime`.');
      v.options.forEach((option, i) => {
        for (const champ of ['cout', 'prix'] as const)
          if (option[champ] !== undefined) refuse(['options', i, champ], `choix de chacun : \`chacunParmi\` exclut \`${champ}\`.`);
      });
    }), { kind: { label: "type"  }, icon: { label: "icône" , texte: { regime: "technique"} }, unanime: { label: "à l’unanimité de" }, ...metaDuDecideur, chacunParmi: { label: "à chacun, parmi les Groupes", texte: { regime: "technique" } }, auJoueur: { label: "au joueur seul" }, options: { label: "options", neuve: [{ id: 'oui', label: 'Oui' }, { id: 'non', label: 'Non' }] } }), 'flow.choice.invite')),
  ] as const;
  const repartition = () => variante('Répartition', marquerProduit(nommerChamps(z.strictObject({
    kind: z.literal('repartition'),
    nombre: formuleLieeSchema.optional(),
    parDR: formuleParDRSchema.optional(),
    distinctes: z.literal(true).optional(),
    /** Les mètres qui séparent au plus deux cibles désignées, là où elles se tiennent quand on les désigne. TT 11 l.418 */
    dispersion: formuleSansTirageSchema.optional(),
    parmi: condition.optional(),
    /** Désignables : ceux qui se tiennent à `metres` au plus de la cible touchée, elle exceptée, ou du lanceur. VDM 10 l.364 ; VDM 07 l.481 */
    autour: marquerProduit(nommerChamps(z.strictObject({ de: enumNomme({ cible: 'la cible', lanceur: 'le lanceur' }), metres: formuleSansTirageSchema }), {
      de: { label: 'autour de' }, metres: { label: 'rayon (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    }), 'arbreDeFlow', 'flow.repartition.autour').optional(),
    effets: renvoi.optional(),
  }), {
    kind: { label: 'type' },
    nombre: { label: 'désignations de base', hint: 'Absent : aucune sans DR', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    parDR: { label: 'désignations par DR', hint: 'Absent : le nombre de base seul' },
    distinctes: { label: 'cibles distinctes', hint: 'Absent : la même cible se désigne plusieurs fois' },
    dispersion: { label: 'mètres entre deux cibles, au plus', hint: 'Absent : nulle limite', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    parmi: { label: 'désignable si', hint: 'Jugée sur chaque cible que le sort touche ou, sans zone ni nombre de cibles, à sa portée' },
    autour: { label: 'dans un rayon', hint: 'Absent : ceux que le sort touche ou atteint' },
    effets: { label: 'effets sur la cible désignée', hint: 'Absent : ceux du sort, sur sa Zone d’Effet autour de la cible désignée' },
  }), 'arbreDeFlow', 'flow.repartition'));
  // HEPG 30 ; TOS 29
  const parAdversaire = () => variante('Pour chaque adversaire', marquerProduit(nommerChamps(z.strictObject({
    kind: z.literal('pourChaque'),
    qui: z.union([
      variante('Tous les Engagés', enumNomme({ engages: 'adversaires Engagés avec l’auteur' })),
      variante('Au choix de l’auteur', marquerProduit(nommerChamps(z.strictObject({ auChoix: auChoixDeLAuteurSchema }), { auChoix: { label: 'au choix' } }), 'arbreDeFlow', 'flow.each.auChoix')),
    ]),
    aPortee: z.literal(true).optional(),
    faire: renvoi,
  }), { kind: { label: "type" }, qui: { label: "pour chacun des" }, aPortee: { label: "à portée de son arme" }, faire: { label: "faire" } }), 'arbreDeFlow', 'flow.each'));
  // EW 18 l.9, l.19-21
  const quantite = () => variante('Choisir une quantité', marquerProduit(nommerChamps(z.strictObject({
    kind: z.literal('quantite'),
    invite: z.string().min(1),
    tire: z.string().min(1),
    min: formuleNommee,
    max: formuleNommee,
    defaut: formuleNommee,
    puis: renvoi,
  }).superRefine((n, ctx) => {
    for (const champ of ['min', 'max', 'defaut'] as const) if (termeDeJet(n[champ], (t) => t === 'dice')) ctx.addIssue({ code: 'custom', path: [champ], message: 'Une borne se lit avant tout jet : aucun dé.' });
  }), {
    kind: { label: 'type' }, invite: { label: 'invite', texte: { regime: 'designation' } }, tire: { label: 'valeur liée', texte: { regime: 'technique' } }, min: { label: 'au moins' }, max: { label: 'au plus' },
    defaut: { label: 'sans choix', hint: 'Ce que vaut la quantité quand personne ne la choisit' }, puis: { label: 'puis' },
  }), 'arbreDeFlow', 'flow.quantity'));
  // LDB 43 l.15-20 ; PDTC 27 l.198
  const repetition = () => variante('Répéter', marquerProduit(nommerChamps(z.strictObject({
    kind: z.literal('repeter'),
    fois: formuleAuDRSchema,
    faire: renvoi,
  }).superRefine(({ fois }, ctx) => {
    if (typeof fois === 'number' && (!Number.isInteger(fois) || fois < 1 || fois > PASSAGES_AU_PLUS))
      ctx.addIssue({ code: 'custom', path: ['fois'], message: `« repeter » : un nombre écrit est un entier de 1 à ${PASSAGES_AU_PLUS}.` });
  }), { kind: { label: "type" }, fois: { label: "nombre de fois", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, faire: { label: "faire" } }), 'arbreDeFlow', 'flow.repeat'));
  const toutes = () => z.discriminatedUnion('kind', [...communes, parAdversaire(), quantite(), repetition(), repartition()]);
  const formes = { pourChaque: parAdversaire, quantite, repeter: repetition, repartition } as const;
  return z.discriminatedUnion('kind', [...communes, ...noeuds.map((r) => formes[r]())]) as unknown as ReturnType<typeof toutes>;
}

declare const FEUILLE_DE_FLOW: unique symbol;
declare const TEST_DE_FLOW: unique symbol;
declare const COUT_DU_FLOW: unique symbol;
declare const CONDITION_DU_FLOW: unique symbol;
export type FormesDeFlow = z.output<ReturnType<
  typeof branchesDeFlow<typeof FEUILLE_DE_FLOW, typeof TEST_DE_FLOW, typeof COUT_DU_FLOW, typeof CONDITION_DU_FLOW, LienRecursif>
>>;

/** Les nœuds que tout Flow admet, hors de ceux qu'un régime réserve et du décideur d'un choix. #7491 */
export type NoeudsCommuns = Exclude<FormesDeFlow, { kind: NoeudReserve | 'choix' }> | Omit<Extract<FormesDeFlow, { kind: 'choix' }>, 'par'>;
/** Les nœuds qu'admettent les régimes `R`. */
type NoeudsDe<R> = (R extends { [CHOIX_DE_LA_CIBLE]: 'admis' } ? Exclude<FormesDeFlow, { kind: NoeudReserve }> : NoeudsCommuns)
  | (R extends { [PAR_ADVERSAIRE_ENGAGE]: 'admis' } ? Extract<FormesDeFlow, { kind: 'pourChaque' }> : never)
  | (R extends { [QUANTITES]: 'admis' } ? Extract<FormesDeFlow, { kind: 'quantite' }> : never)
  | (R extends { [REPETITIONS]: 'admis' } ? Extract<FormesDeFlow, { kind: 'repeter' }> : never)
  | (R extends { [REPARTITIONS]: 'admis' } ? Extract<FormesDeFlow, { kind: 'repartition' }> : never);

type ChampDuFlow<V, E, T, C, D, N extends FormesDeFlow> =
  V extends LienRecursif ? ArbreDeFlow<E, T, C, D, N>
    : V extends LienRecursif[] ? ArbreDeFlow<E, T, C, D, N>[]
      : V extends typeof FEUILLE_DE_FLOW ? E
        : V extends typeof TEST_DE_FLOW ? T
          : V extends typeof COUT_DU_FLOW ? C
            : V extends typeof CONDITION_DU_FLOW ? D
              : V extends (infer O extends { id: string })[] ? FermerFlow<O, E, T, C, D, N>[]
                : V;
type FermerFlow<S, out E, out T, out C, out D, N extends FormesDeFlow> = { [K in keyof S]: ChampDuFlow<S[K], E, T, C, D, N> };

/** La sortie de la grammaire de Flow compose la feuille, le Test, le coût de choix, la Condition et les nœuds admis `N`, tous
 *  par défaut. */
export type ArbreDeFlow<E, T, C, D = Condition, N extends FormesDeFlow = FormesDeFlow> = FermerFlow<N, E, T, C, D, N>;

/** Construit un Flow dont les branches récursives composent les mêmes schémas ; `reserves`, ce que son régime lui ouvre. */
export function arbreDeFlow<E, T, C, D, N extends FormesDeFlow = NoeudsCommuns>(
  feuille: z.ZodType<E>,
  condition: z.ZodType<D>,
  cout: z.ZodType<C>,
  test: z.ZodType<T>,
  reserves: ReservesDuFlow = { noeuds: [] },
): z.ZodType<ArbreDeFlow<E, T, C, D, N>> {
  // Les branches se bâtissent une fois : un schéma dérivé de l'arbre (`superRefine` d'une racine) partage ses nœuds.
  let branches: z.ZodType<ArbreDeFlow<E, T, C, D, N>> | undefined;
  const flow: z.ZodType<ArbreDeFlow<E, T, C, D, N>> = z.lazy(() =>
    (branches ??= branchesDeFlow(feuille, condition, cout, test, flow, reserves) as unknown as z.ZodType<ArbreDeFlow<E, T, C, D, N>>));
  return flow;
}

/** Le ciblage `on` rend-il au plus une cible ? */
const viseAuPlusUn = (on: z.output<typeof effectTargetingSchema>): boolean =>
  (typeof on === 'string' ? on === 'soi' || on === 'victime' || on === 'cavalier' || on === 'sonVehicule' : 'pick' in on && on.max === 1);

/** La jauge d'un véhicule ne se déplace que sur le véhicule de l'auteur (`on: 'sonVehicule'`), qui n'en tient pas d'autre. EW 18 l.9 */
const controlerLaJaugeDeLEffet = raffinementDeCatalogue<{ on?: unknown; flow?: unknown }>((lire) => {
  const catalogue = lire.catalogueLu('jauge');
  return (effet, ctx) => {
    if (!isFlowNode(effet.flow)) return;
    walkFlow(effet.flow, (n, chemin) => {
      if (n.kind !== 'effet' || !isEffectOp(n.effet) || n.effet.on === 'navire') return;
      const auVehicule = effet.on === 'sonVehicule' && n.effet.on !== 'caster';
      n.effet.ops.forEach((o, i) => {
        const jauge = o.op === 'jauge' ? entreeDe('jauges', o.jauge.id, catalogue()) : undefined;
        if (jauge && jauge.porteur !== (auVehicule ? 'vehicule' : 'personnage'))
          ctx.addIssue({ code: 'custom', path: ['flow', ...chemin, 'effet', 'ops', i, 'jauge', 'id'], message: `« ${jauge.label} » ${auVehicule ? 'n’est pas une jauge de véhicule' : jauge.porteur === 'vehicule' ? 'se déplace sur le véhicule de l’auteur : « on: sonVehicule »' : 'n’est pas une jauge de personnage'}.` });
      });
    });
  };
});

/** Les ops d'une rangée de Critique de coque ne déplacent qu'une jauge de véhicule. EW 17 l.40 */
const controlerLaJaugeDeLaCoque = raffinementDeCatalogue<{ ops?: readonly { op: string; jauge?: { id: string } }[] }>((lire) => {
  const catalogue = lire.catalogueLu('jauge');
  return ({ ops }, ctx) => ops?.forEach((o, i) => {
    const jauge = o.op === 'jauge' ? entreeDe('jauges', o.jauge?.id, catalogue()) : undefined;
    if (jauge && jauge.porteur !== 'vehicule') ctx.addIssue({ code: 'custom', path: ['ops', i, 'jauge', 'id'], message: `« ${jauge.label} » n’est pas une jauge de véhicule.` });
  });
});

/** Effet DÉCLENCHÉ authoré (`TriggeredEffect`, `engine/flowCore.ts`) : un Flow d'ops appliqué à `on` quand
 *  `trigger` se produit, porté indifféremment par un Trait, un Atout, un talent, un État… Même vocabulaire
 *  que les sorts (`runPureFlowLines`/`applyOps`), jamais un handler en dur. */
function effetDeclencheSur<F extends z.ZodType>(flow: F, enFile = false) {
  const enchainement = flow.superRefine((v, ctx) => {
    if (!isFlowNode(v)) return;
    if (enFile) refuserLaFrappeSansJet(v, ctx);
    else refuserLaGratuiteNonTerminale(v, ctx);
    refuserLaZoneIncomplete(v, ctx);
  });
  return marquerProduit(nommerChamps(z.strictObject({
    trigger: effectTriggerSchema,
    on: effectTargetingSchema,
    flow: enchainement,
    /** Filtre du déclencheur `onGainCondition` : ne réagit que si l'État GAGNÉ a cet `id` (Mâchoires
     *  d'acier : `condition:'sonne'`). Absent = réagit à n'importe quel État gagné. Inerte pour les
     *  autres triggers. */
    condition: idDe('etat').optional(),
    /** Filtre du déclencheur `onEtatPsychologique`, au patron de `condition`. */
    psych: idDe('psychology').optional(),
    /** Filtre des déclencheurs de l'issue d'un Test du porteur : ces Compétences seules. LDB 47 l.342 */
    skills: listeSansCle(z.array(ref('skill')).min(1)).optional(),
    /** Filtre par TYPE d'attaque (`onHit`/`onHitTaken`/`onAttacked`/`onKill`) : ne réagit que si la touche ou la mise hors de combat provient d'une
     *  attaque de ce type (`melee`/`distance`). Absent = tout type. Lu via `ctx.attackType`. */
    attackType: genreDArmeSchema.optional(),
    /** Filtre d'`onCastResolved` : un autre Sort que la source de l'effet, abouti, d'un de ces Domaines. HEPG 42 l.197 */
    domaines: refs('domain', { min: 1 }).optional(),
    /** Filtre par l'AUTEUR : l'autre partie de l'événement est le lanceur du Sort qui a posé l'effet. HEPG 42 l.151, l.213 */
    parLeLanceur: z.literal(true).optional(),
    /** Filtre d'`onMiscast` : le Sort en cause est celui que la source de l'effet ouvre au porteur (`sortOuvert`). EDOC 13 l.416 */
    surLeSortOuvert: z.literal(true).optional(),
    /** Filtre `onCrit` : le seul Coup Critique (`estUnCoupCritique(ctx.origine)`). LDB 62 l.248-250 ; VDM 12 l.910. */
    coupCritique: z.boolean().optional(),
    /** Effet OPT-IN (LDB 10 l.251-255) : le porteur CHOISIT de le déclencher. Héros en cadence MANUELLE →
     *  proposé (étape de CHOIX de fin de Round, skippable) ; IA / cadence auto → JAMAIS exercé (ni décision
     *  silencieuse ni jet caché). */
    optional: z.boolean().optional(),
    /** L'effet d'une fiche d'objet qui se joue aussi l'objet rangé (`effectSourcesOf`). TOS 20 l.9 */
    memeRange: z.literal(true).optional(),
    /** Période de l'effet : en Rounds à `onRoundEnd`, comptée depuis la pose de l'État ou de l'effet actif, ou celle de l'État
     *  que sa porte (`gate`) exige si elle la suit (`ConditionInstance.roundsDepuisLaPose`), et
     *  lue par `sourcesDEtats` et `sourcesDesEffetsActifs` (LDB 16 l.74 ; LDB 48 l.296 ; CRB 042 l.73, l.103) ; en temps d'horloge à `onHorloge`, qui l'exige (`echeancesFranchies`). */
    tousLes: z.union([variante('Rounds', z.lazy(() => formuleSansTirageSchema)), ...periodeDHorlogeSchema.options]).optional(),
  }).superRefine((v, ctx) => {
    const { trigger } = v;
    const enTemps = periodeDHorlogeSchema.safeParse(v.tousLes).success;
    if (trigger === 'onHorloge' ? !enTemps : v.tousLes != null && (enTemps || trigger !== 'onRoundEnd'))
      ctx.addIssue({ code: 'custom', path: ['tousLes'], message: `période « tousLes » au déclencheur « ${trigger} » : « onHorloge » en exige une en minutes, jours, semaines ou mois, « onRoundEnd » n’en admet qu’en Rounds, tout autre déclencheur aucune.` });
    // Une fin de Round se lit deux fois : par le bus et par le collecteur des Tests différés (`collectRoundEndTestSteps`).
    if (trigger === 'onRoundEnd' && typeof v.on === 'object' && 'near' in v.on) {
      if (messageDeTermeDeJet(v.on.radiusMeters))
        ctx.addIssue({ code: 'custom', path: ['on', 'radiusMeters'], message: 'rayon tiré au jet au déclencheur « onRoundEnd » : cet événement se lit deux fois, son rayon se lit sans jet.' });
      if (v.on.auHasard)
        ctx.addIssue({ code: 'custom', path: ['on', 'auHasard'], message: 'cible au hasard au déclencheur « onRoundEnd » : cet événement se lit deux fois, sa cible ne se tire pas.' });
    }
    if (v.domaines && trigger !== 'onCastResolved') ctx.addIssue({ code: 'custom', path: ['domaines'], message: '« domaines » filtre le Sort lancé : le seul déclencheur « onCastResolved » en porte un.' });
    if (v.surLeSortOuvert && trigger !== 'onMiscast') ctx.addIssue({ code: 'custom', path: ['surLeSortOuvert'], message: '« surLeSortOuvert » filtre le Sort de l’Imparfaite : le seul déclencheur « onMiscast » en porte un.' });
    const arbre: unknown = (v as { flow?: unknown }).flow;
    if (typeof v.on === 'object' && 'near' in v.on) {
      const sansValeur = termeDeJet(v.on.radiusMeters, (terme, valeur) => terme === 'tire' || terme === 'surLaCible' || (terme === 'sl' && valeur === 'incantation'));
      if (sansValeur) ctx.addIssue({ code: 'custom', path: ['on', 'radiusMeters'], message: `le terme \`{${sansValeur}}\` n’a pas de valeur au rayon d’un effet déclenché, qui se résout avant ses cibles, hors du lancer et du Flow.` });
      // Le dé du ciblage s'ouvre à la porte : il faut un combat, et un émetteur que l'attente ne dépasse pas.
      const ferme = (DECLENCHEURS_HORS_COMBAT as readonly string[]).includes(trigger)
        ? `au déclencheur « ${trigger} » : ce déclencheur peut se tirer hors du combat, où aucun dé ne s’ouvre à la porte.`
        : isFlowNode(arbre) && flowHasFreeAttack(arbre)
          ? 'pour une attaque gratuite : `resolveFreeAttacks` enchaîne les frappes de l’événement et s’arrête à la première défense ouverte, sans attendre un dé.'
          : undefined;
      if (ferme && termeDeJet(v.on.radiusMeters, (terme) => terme === 'dice')) ctx.addIssue({ code: 'custom', path: ['on', 'radiusMeters'], message: `rayon tiré au jet ${ferme}` });
      if (ferme && v.on.auHasard) ctx.addIssue({ code: 'custom', path: ['on', 'auHasard'], message: `cible au hasard ${ferme}` });
    }
    if (!isFlowNode(arbre)) return;
    // EW 17 l.20 ; EW 18 l.13
    if (flowPorteUneOp(arbre, (o) => o.op === 'shipCritical')
      && (!(v.on === 'soi' || v.on === 'sonVehicule' || (typeof v.on === 'object' && 'station' in v.on && v.on.vacante)) || (DECLENCHEURS_HORS_COMBAT as readonly string[]).includes(trigger)))
      ctx.addIssue({ code: 'custom', path: ['on'], message: 'Un Critique de coque s’ouvre en combat, sur un véhicule : le porteur, celui où il est à bord, ou celui dont une station est vacante.' });
    if (flowJeteParLAuteur(arbre) && !viseAuPlusUn(v.on))
      ctx.addIssue({ code: 'custom', path: ['on'], message: '`jeteur` : l’auteur jette un Test contre une seule cible, jamais sous un `on` qui en rend plusieurs.' });
    if (trigger === 'onRoundEnd' && flowJeteParLAuteur(arbre))
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: '`jeteur` au déclencheur « onRoundEnd » : le collecteur des Tests différés ne les ouvre qu’au porteur.' });
    if (enFile && flowHasFreeAttack(arbre, true) && !viseAuPlusUn(v.on))
      ctx.addIssue({ code: 'custom', path: ['on'], message: '« grantFreeAttack » oppose l’auteur à une seule cible : sous un `on` qui en rend plusieurs, la frappe s’écrit sous « pourChaque ».' });
    if (!enFile && flowHasFreeAttack(arbre) && !(DECLENCHEURS_D_ATTAQUE_GRATUITE as readonly string[]).includes(trigger))
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: `attaque gratuite au déclencheur « ${trigger} » : « grantFreeAttack » ne se joue qu’à ${DECLENCHEURS_D_ATTAQUE_GRATUITE.map((d) => `« ${d} »`).join(' ou ')}.` });
    if ((DECLENCHEURS_HORS_COMBAT as readonly string[]).includes(trigger) && !walkFlow(arbre, (n) => (n.kind === 'quantite' ? 'stop' : undefined)))
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: `« quantite » au déclencheur « ${trigger} » : ce déclencheur peut se tirer hors du combat, où aucune quantité ne se choisit.` });
    if (!enFile && flowHasFreeAttack(arbre) && (trigger === 'onCombatEnd') !== flowPorteUneOp(arbre, (o) => o.op === 'grantFreeAttack' && !!o.versLePlusProche))
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: 'une attaque gratuite va « versLePlusProche » à « onCombatEnd », qui n’a pas de victime, et à lui seul.' });
    if (v.skills && !(DECLENCHEURS_DE_L_ISSUE_D_UN_TEST as readonly string[]).includes(trigger))
      ctx.addIssue({ code: 'custom', path: ['skills'], message: `« skills » filtre l’issue d’un Test : ${DECLENCHEURS_DE_L_ISSUE_D_UN_TEST.map((d) => `« ${d} »`).join(' ou ')}.` });
    // #5172
    if (trigger === 'onRoundEnd' && arbre.kind !== 'test' && flowHasTest(arbre))
      ctx.addIssue({ code: 'custom', path: ['flow'], message: 'Test ou choix enfoui au déclencheur « onRoundEnd » : ce Test s’ouvre à la racine du flux, sa condition s’écrit à sa porte (`gate`).' });
    // #5676 #5699
    if ((DECLENCHEURS_SANS_DE as readonly string[]).includes(trigger) && flowHasOpADe(arbre))
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: `op à dé au déclencheur « ${trigger} » : ce déclencheur se joue sans ouvrir de dé à la porte.` });
    else if ((DECLENCHEURS_HORS_COMBAT as readonly string[]).includes(trigger) && flowHasImpureOp(arbre, trigger === 'onHorloge' ? ['reveler'] : [])) // RM 48 l.343
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: `op à crochet au déclencheur « ${trigger} » : ce déclencheur peut se tirer hors du combat, où aucun crochet ne la joue.` });
    if ((DECLENCHEURS_HORS_COMBAT as readonly string[]).includes(trigger) && !walkFlow(arbre, (n) => (n.kind === 'effet' && isEffectOp(n.effet) && n.effet.on === TEMOINS_DE_L_EVENEMENT ? 'stop' : undefined)))
      ctx.addIssue({ code: 'custom', path: ['trigger'], message: `cible « compagnonsTemoins » au déclencheur « ${trigger} » : ce déclencheur peut se tirer hors du combat, où aucun témoin ne se relève.` });
  }).check(controlerLaJaugeDeLEffet), { trigger: { label: "déclenchement"  }, on: { label: "cible"  }, flow: { label: "enchaînement", transparent: true, texte: { regime: "technique", usage: "Flow paramétré par son schéma" } }, condition: { label: "condition" , texte: { regime: "technique"} }, psych: { label: "état psychologique", texte: { regime: "technique" } }, skills: { label: "Compétences du Test" }, attackType: { label: "type d’attaque"  }, domaines: { label: 'Domaines du Sort lancé', texte: { regime: 'technique' } }, parLeLanceur: { label: "du fait du lanceur" }, surLeSortOuvert: { label: "sur le Sort que la source ouvre" }, coupCritique: { label: "sur Coup Critique seulement" }, optional: { label: "facultatif" }, memeRange: { label: "même rangé", hint: "L’effet se joue aussi quand l’objet n’est pas porté" }, tousLes: { label: "période", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }), 'construire', 'triggeredEffect');
}

const CIBLES_UNIQUES: readonly unknown[] = ['heros', 'membreAuHasard'] satisfies z.infer<typeof cibleDeFeuilleSchema>[];

/** La cible d'une feuille d'une famille qui admet les ops de navire ou les attaques subies : une op de navire, jouée en
 *  place par `appliquerAuNavire`, n'y est admise qu'à `on: 'navire'`, et une jauge s'y joue sur son porteur, celle d'une
 *  table référencée étant d'un personnage (`tables.json`) ; `attaquesSubies` y est seule (#1508) et vise une
 *  cible unique. MDG 15 l.145 ; #5663 */
const controlerLaCibleDeLaFeuille = (regimes: Regimes) => raffinementDeCatalogue<{ on?: unknown; ops: readonly unknown[] }>((lire) => {
  const catalogue = lire.catalogueLu('jauge', 'table');
  return (feuille, ctx) => {
    const porteur = feuille.on === 'navire' ? 'navire' : 'personnage';
    const ops = feuille.ops as readonly GameOpDeSceneAuteur[];
    // `controlerLaJaugeDeLEffet`, `triggeredEffect`
    const jugeeParSonEffet = porteur === 'personnage' && regimes[QUANTITES] === 'admis';
    if (regimes.opsDuNavire === 'admis') for (const { o, chemin } of opsJoueesEnPlace(ops)) {
      if (jugeeParSonEffet && (o.jauge || o.op === 'shipCritical')) continue;
      const jauge = o.jauge && entreeDe('jauges', o.jauge.id, catalogue());
      if (jauge && jauge.porteur !== porteur)
        ctx.addIssue({ code: 'custom', path: ['ops', ...chemin, 'jauge', 'id'], message: `« ${jauge.label} » n’est pas une jauge ${porteur === 'navire' ? 'de navire' : 'de personnage'}.` });
      else if (porteur === 'navire' && o.table && opsDeLaTable(o.table.id, catalogue()).some(({ op }) => op === 'jauge'))
        ctx.addIssue({ code: 'custom', path: ['ops', ...chemin, 'table', 'id'], message: `la table « ${o.table.id} » déplace une jauge de personnage : le navire ne la tient pas.` });
      else if (porteur === 'personnage' && 'tenue' in o)
        ctx.addIssue({ code: 'custom', path: ['ops', ...chemin, 'tenue'], message: 'Seule une jauge de navire se tient à un score.' });
      else if (feuille.on !== 'navire' && estNomDOpDuNavire(o.op))
        ctx.addIssue({ code: 'custom', path: ['ops', ...chemin, 'op'], message: `« ${o.op} » ne se joue que sur le navire : sa feuille vise « on: navire ».` });
    }
    if (regimes.opsDuNavire === 'admis')
      for (const chemin of differeesDeRangeeInertes(ops, feuille.on === 'navire'))
        ctx.addIssue({ code: 'custom', path: ['ops', ...chemin, 'op'], message: '« delayed » d’une rangée ne se programme que dans une table du navire, sous une feuille « on: navire ».' });
    if (regimes.attaquesSubies !== 'admis' || !ops.some((o) => estNomDAttaquesSubies(o.op))) return;
    if (ops.length > 1) ctx.addIssue({ code: 'custom', path: ['ops'], message: '« attaquesSubies » est seule dans sa feuille : ce qui la suit s’écrit en Effet suivant.' });
    if (!CIBLES_UNIQUES.includes(feuille.on)) ctx.addIssue({ code: 'custom', path: ['on'], message: '« attaquesSubies » vise une cible unique : « on: heros » ou « on: membreAuHasard ».' });
  };
});

function effetDOperations<S extends z.ZodType>(operations: S, regimes: Regimes) {
  return marquerProduit(nommerChamps(z.strictObject({
    type: z.literal('ops'),
    ops: executeesDe(operations),
    on: z.union([variante('Cible désignée', cibleDeFeuilleSchema), cibleDeRoleSchema, cibleDeVolontairesSchema]).optional(),
    heroId: z.string().optional(),
    portee: porteeDeCotisationSchema.optional(),
    untilTime: z.number().optional(),
    label: z.string().optional(),
    pendantJours: formulaSchema.optional(),
  }).refine((v) => v.untilTime === undefined || v.pendantJours === undefined, { message: 'durée EXCLUSIVE : « untilTime » (échéance bakée) OU « pendantJours » (jours tirés à l’application), jamais les deux.' })
    .refine((v) => v.on !== 'participants' || v.heroId === undefined, { path: ['heroId'], message: 'cible EXCLUSIVE : « participants » vise les héros qui ont participé au Test, sans « heroId ».' })
    .refine((v) => v.on !== TEMOINS_DE_L_EVENEMENT || regimes[TEMOINS_DE_L_EVENEMENT] === 'admis', { path: ['on'], message: 'cible « compagnonsTemoins » hors d’un effet déclenché : elle vise les compagnons qui voient l’événement.' })
    .refine((v) => v.on !== CIBLES_DU_SORT || regimes[CIBLES_DU_SORT] === 'admis', { path: ['on'], message: 'cible « ciblesDuSort » hors d’un Sort : elle vise la cible du Sort qui offre le geste.' })
    .check(controlerLaCibleDeLaFeuille(regimes)), { type: { label: "type"  }, ops: { label: "opérations" }, on: { label: "cible"  }, heroId: { label: "héros" , texte: { regime: "technique"} }, portee: { label: "Membres hors scène" }, untilTime: { label: "échéance" }, label: { label: "libellé" , texte: { regime: "designation"} }, pendantJours: { label: "pendant (jours)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }), 'construire', 'effectOp');
}

/** Les régimes `regimes` admettent-ils tout ce qu'admet la famille `famille` ? */
const estDeLaFamille = (regimes: Regimes, famille: Regimes): boolean =>
  (Object.entries(famille) as [keyof Regimes, unknown][]).every(([champ, regime]) => regimes[champ] === regime);

function construire<R extends Regimes>(regimes: R) {
  const opDefs = payloadsDe(regimes);
  const condition = conditionDe(regimes);
  const { attrMod: _blessures, moveMod: _mouvement, suppressTalents: _suspension, grantReverseToken: _inversion, testMod: _test, charMod: _carac, grantTalent: _talent, light: _lumiere, altitude: _altitude, ...autresOps } = opDefs;
  const commun = { particulieres: ['attrMod', 'moveMod', 'suppressTalents', 'grantReverseToken', ...OPS_A_QUANTITE_FIGEE], ...unionDesOps(autresOps, regimes) } as const;
  const { schema: gameOp } = unionDesOps(opDefs, regimes, commun);
  const attrModPassif = regimes.formule === 'peche' ? payloadAuPeche(modDAttributPassifSchema, 'attrMod') : modDAttributPassifSchema;
  nommerNoeud(attrModPassif, { label: OP_LABEL.attrMod }).register(diagnosticsDeCharge, { cleRefusee: cleRefuseeDuModPassif });
  const moveModPassif = nommerNoeud(modDeMouvementPassifSchema, { label: OP_LABEL.moveMod });
  const inversionPassive = nommerNoeud(inversionPassiveSchema, { label: OP_LABEL.grantReverseToken });
  // Un passif ne se joue jamais en feuille : ni op de navire, ni attaques subies, ni op différée, ni zone, quel que soit le
  // régime. #5663 #5676
  const { opsDuNavire: _navire, critiquesDeCoque: _critiques, attaquesSubies: _attaques, opsDifferees: _differees, zones: _zones, reparations: _reparations, ...regimesDuPassif } = regimes;
  const { suppressTalents: _suspensionExecutee, ...opsDuPassif } = opDefs;
  const chargesDuPassif = {
    ...opsDuPassif, attrMod: attrModPassif, moveMod: moveModPassif, grantReverseToken: inversionPassive,
    testMod: payloadFige(opDefs.testMod, 'testMod'), charMod: payloadFige(opDefs.charMod, 'charMod'), grantTalent: payloadFige(opDefs.grantTalent, 'grantTalent'), light: payloadFige(opDefs.light, 'light'), altitude: payloadFige(opDefs.altitude, 'altitude'),
  };
  const { schema: gameOpPassif } = regimes[SUSPENSIONS_PASSIVES] === 'admis'
    ? unionDesOps({ ...chargesDuPassif, suppressTalents: nommerNoeud(suspensionDeTalentsPassiveSchema, { label: OP_LABEL.suppressTalents }) }, regimesDuPassif, commun)
    : unionDesOps(chargesDuPassif, regimesDuPassif, { ...commun, particulieres: ['attrMod', 'moveMod', 'grantReverseToken', ...OPS_A_QUANTITE_FIGEE] });
  const effectOp = effetDOperations(gameOp, regimes);

  // Coût LITTÉRAL, ou TEMPLATE `$indice` (`engine/indiceDeLInstance::INDICE_TEMPLATE`) — accepté AU PARSE
  // seulement : `avecLArgument` (`engine/flowCore`) le remplace par l'Indice de l'instance porteuse.
  // Le Test de flux de la famille, `chacun` à celle de scène seule, ses voies là où un régime les admet : la sortie de
  // l'arbre est la plus large.
  const testDeFlux: z.ZodType<TestDeFluxLePlusLarge> = estDeLaFamille(regimes, REGIMES_DE_SCENE) ? flowTestDeSceneSchema
    : estDeLaFamille(regimes, REGIMES_DU_MONDE) ? flowTestDuMondeSchema
      : regimes[VOIES_DU_TEST] === 'admis' ? flowTestAVoiesSchema
        : regimes[JETEUR_DU_TEST] === 'admis' ? flowTestAJeteurSchema : flowTestSchema;
  const enFile = regimes[PAR_ADVERSAIRE_ENGAGE] === 'admis';
  const flow = arbreDeFlow<z.output<typeof effectOp>, TestDeFluxLePlusLarge, CoutDuChoix, z.output<typeof condition>, NoeudsDe<R>>(effectOp, condition, coutDuChoixSchema, testDeFlux, {
    noeuds: [...(enFile ? ['pourChaque'] as const : []), ...(regimes[QUANTITES] === 'admis' ? ['quantite'] as const : []), ...(regimes[REPETITIONS] === 'admis' ? ['repeter'] as const : []), ...(regimes[REPARTITIONS] === 'admis' ? ['repartition'] as const : [])],
    parLaCible: regimes[CHOIX_DE_LA_CIBLE] === 'admis',
  });

  const triggeredEffect = effetDeclencheSur(flow, enFile);

  /**
   * `ShipCrewHit` (`src/data/schemas/catalogue/shipCriticals.ts`) — ce qu'un Critique de coque ou un Problème de véhicule
   * fait à ceux que la coque porte. Le porteur dit QUI encaisse (`crewTarget`, REQUIS) ; l'ISSUE est faite d'ops CERTAINES
   * (`ops` — MSRC 07 l.82), d'une épreuve (le nœud `test` du Flow, dont la branche d'échec porte la conséquence —
   * MDG 13 l.763, MSRC 07 l.78/l.94), ou des deux, les ops d'abord (SWC 05 l.95, l.173-174).
   */
  const shipCrewHit = marquerProduit(nommerChamps(z
    .strictObject({
      crewTarget: crewTargetSchema,
      test: noeudTest(flow, { difficulteRequise: true, echecSeulServi: 'plat' }).optional(),
      ops: executeesDe(gameOp).optional(),
    })
    .superRefine((v, ctx) => {
      if (!v.test && !v.ops?.length) {
        ctx.addIssue({
          code: 'custom',
          message: 'un coup à l’équipage porte une conséquence certaine (`ops`), une épreuve (`test`), ou les deux.',
        });
      }
    }), { crewTarget: { label: "cible d’équipage" }, test: { label: "Test" }, ops: { label: "opérations" } }), 'construire', 'shipCrewHit');

  /** Le Test d'une réparation : une Compétence, une Caractéristique, ou un Test d'équipage. MDG 13 l.692 ; MDG 14 l.116-120 */
  const testDeReparation = structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
    ...jetSchema.shape,
    crewTestType: ref('crewTestType').optional(),
    difficulty: difficultySchema,
  }).refine((v) => (v.crewTestType === undefined) !== (v.skill === undefined && v.characteristic === undefined), { message: 'une réparation se joue par un Test d’équipage, ou par une Compétence ou une Caractéristique.' }), {
    ...metaDesChamps(jetSchema, { exigees: true }), crewTestType: { label: 'Test d’équipage' }, difficulty: { label: 'Difficulté' },
  }), 'construire', 'testDeReparation'), DU_CRITIQUE_DE_COQUE);

  /** La ligne « Réparation » d'un Critique de coque. MDG 13 l.692-766 ; MSRC 07 l.80-86 */
  const reparationDeCritique = z.union([
    variante('À remplacer', enumNomme({ remplacer: 'à remplacer' })),
    variante('Par des Tests', structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
      reperage: testDeReparation.optional(),
      essais: z.array(structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
        test: testDeReparation,
        dr: z.number().int().positive().optional(),
      }), { test: { label: 'Test' }, dr: { label: 'DR à réunir', hint: 'Absent : un Test simple' } }), 'construire', 'essaiDeReparation'), DU_CRITIQUE_DE_COQUE)).min(1),
      lieu: enumNomme({ caleSeche: 'en cale sèche' }).optional(),
      fortune: passifsDe().optional(),
    }), {
      reperage: { label: 'repérage', hint: 'Le Test qui trouve l’avarie, avant de la réparer' },
      essais: { label: 'Tests au choix' },
      lieu: { label: 'lieu', hint: 'Absent : là où est le navire' },
      fortune: { label: 'réparation de fortune', hint: 'Ce que la rangée fait encore une fois réparée ; absente : la réparation la lève' },
    }), 'construire', 'reparationDeCritique'), DU_CRITIQUE_DE_COQUE)),
  ]);

  /** Ce qui aggrave la rangée au Test d'équipage manqué de `drDEchec` DR ou plus. MDG 13 l.727 */
  const ruptureDeCritique = structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
    testType: ref('crewTestType'),
    drDEchec: z.number().int().positive(),
    ops: executeesDe(gameOp),
  }), {
    testType: { label: 'Test d’équipage' }, drDEchec: { label: 'DR d’échec' }, ops: { label: 'opérations' },
  }), 'construire', 'ruptureDeCritique'), DU_CRITIQUE_DE_COQUE);

  /** Ce que subit qui monte à la station que l'avarie menace. MDG 13 l.709 */
  const chuteALaMontee = structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
    chance: z.number().int().min(1).max(99),
    coup: shipCrewHit,
  }), { chance: { label: 'chances sur cent' }, coup: { label: 'coup à qui monte' } }), 'construire', 'chuteALaMontee'), DU_CRITIQUE_DE_COQUE);

  /** EW 19 l.126-130 */
  const siVise = structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
    localisation: ref('localisationDeCoque'),
    par: z.string().optional(),
    fois: z.literal(2).optional(),
  }).refine((v) => (v.par === undefined) !== (v.fois === undefined), { message: 'une visée remplace la rangée (`par`) ou la double (`fois`), l’un des deux.' }), {
    localisation: { label: 'Localisation visée' },
    par: { label: 'Rangée jouée à la place', texte: { regime: 'technique' } },
    fois: { label: 'Fois où la rangée se joue' },
  }), 'construire', 'siVise'), DU_CRITIQUE_DE_COQUE);

  /** `ShipCritEntry` (`src/data/schemas/catalogue/shipCriticals.ts`) — une rangée de Critique de coque, à fourchette quand
   *  sa table se tire. MDG 13 l.694-766 ; MSRC 07 l.72-94 */
  const shipCritEntry = structureDuDomaine(marquerProduit(nommerChamps(proseAdressable(z.strictObject({
    min: plageSchema.shape.min.optional(),
    max: plageSchema.shape.max.optional(),
    id: z.string(),
    label: z.string(),
    /** EW 19 l.126-130 */
    siVise: z.array(siVise).min(1).optional(),
    /** EW 17 l.32, l.36 */
    relanceSi: conditionSurLaVue('Relance d’un Critique de coque').optional(),
    /** EW 17 l.40 */
    ops: executeesDe(z.lazy((): z.ZodType<GameOpDeSceneAuteur> => mecaniqueDe({ [QUANTITES]: 'admis', opsDuNavire: 'admis' }).gameOp)).optional(),
    passive: passifsDe().optional(),
    /** MDG 13 l.692-766 ; MSRC 07 l.80-86 */
    reparation: reparationDeCritique.optional(),
    /** MDG 13 l.727 */
    rupture: ruptureDeCritique.optional(),
    /** MDG 13 l.709 */
    aLaMontee: chuteALaMontee.optional(),
    shrapnel: z.number().optional(),
    hullCrits: tirageSchema.optional(),
    /** MDG 12 l.349 ; MSRC 12 l.265 */
    critiquesA: refs('localisationDeCoque', { min: 1 }).optional(),
    /** MDG 12 l.349 ; MSRC 12 l.265 */
    detruitLeMoteur: z.literal(true).optional(),
    crewHit: shipCrewHit.optional(),
    /** MDG 13 l.762, l.764, l.766 */
    exige: refs('navalTrait', { min: 1 }).optional(),
    /** MDG 13 l.713, l.726, l.764, l.766 */
    prive: refs('navalTrait', { min: 1 }).optional(),
    /** Le problème que la coque en marche subit à la place des ops et du coup de la rangée. SWC 05 l.67 */
    problemeEnMarche: ref('problemeDeVehicule').optional(),
    /** MSRC 07 l.94 */
    sansAvarie: z.literal(true).optional(),
    note: z.string().optional(),
  }), { type: 'critiques-de-coque', exigeProse: false, porteurs: ['descRef'] }).superRefine((v, ctx) => {
    if ((v.note === undefined) === (v.descRef === undefined)) ctx.addIssue({ code: 'custom', path: ['note'], message: 'Un seul texte : la note du livre, ou l’adresse de son passage.' });
  }).check(controlerLaJaugeDeLaCoque), { ...metaDesChamps(plageSchema, { exigees: true }), id: { label: "identifiant"  , texte: { regime: "technique"} }, label: { label: "libellé"  , texte: { regime: "designation"} }, ...META_PROSE, siVise: { label: 'si le coup visait', hint: 'Ce que la visée du coup change à la rangée tirée, avant sa relance' }, relanceSi: { label: 'relancée si', hint: 'Jugée sur la coque quand la rangée tombe : le dé se rejette' }, ops: { label: "opérations" }, passive: { label: "modificateurs passifs" }, reparation: { label: "réparation" }, rupture: { label: "se brise au Test manqué" }, aLaMontee: { label: "à la montée" }, shrapnel: { label: "éclats" }, hullCrits: { label: "Critiques de coque"  , texte: { regime: "technique"} }, critiquesA: { label: "Critiques à d’autres localisations" }, detruitLeMoteur: { label: "détruit le moteur" }, crewHit: { label: "coup à l’équipage" }, exige: { label: "exige du navire", hint: 'Les Traits et Améliorations sans lesquels la rangée ne joue pas' }, prive: { label: "prive le navire de", hint: 'Les Traits et Améliorations sans effet tant que le Critique est au registre' }, problemeEnMarche: { label: "problème subi à la place, en marche" }, sansAvarie: { label: "sans avarie de la coque" }, note: { label: "note"  , texte: { regime: "narration",horsContrat: { motif: "catalogue",preuve: "src/data/schemas/defs/critiques-de-coque.ts:schema"}} } }), 'construire', 'shipCritEntry'), DU_CRITIQUE_DE_COQUE);

  for (const noeud of [gameOp, gameOpPassif, effectOp, flow]) REGIMES_DES_NOEUDS.set(noeud, regimes);
  const catalogue: Readonly<Record<string, z.ZodType>> = opDefs;
  return { regimes, opDefs: catalogue, condition, gameOp, gameOpPassif, effectOp, flow, triggeredEffect, shipCrewHit, shipCritEntry };
}

/** Une famille mécanique : ses payloads d'op et tout nœud qui compose un `GameOp`. */
export type FamilleMecanique<R extends Regimes = Regimes> = ReturnType<typeof construire<R>>;

/** Le cache de `mecaniqueDe`, par forme CANONIQUE des régimes : il EST le registre des familles. */
const FAMILLES = new Map<string, FamilleMecanique>();

/**
 * La famille mécanique d'un porteur, au régime de ses champs à choix et réservés. Mémoïsée par la forme
 * canonique de `regimes` (entrées triées, `specSeule` retiré) : `mecaniqueDe({})` est la famille FERMÉE, dont les
 * exports ci-dessous sont l'instance.
 */
export function mecaniqueDe<R extends Regimes>(regimes: R): FamilleMecanique<R>;
export function mecaniqueDe(regimes: Regimes): FamilleMecanique {
  const entrees = (Object.entries(regimes) as [string, RegimeDePorteur | 'admis' | undefined][])
    .filter(([, r]) => r !== undefined && r !== 'specSeule')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const declares: readonly string[] = [...CHAMPS_A_CHOIX, ...CHAMPS_RESERVES, ...CONDITIONS_RESERVEES.map((k) => `condition.${k}`), 'formule', ...CLASSES_RESTREINTES, SUSPENSIONS_PASSIVES, VOIES_DU_TEST, JETEUR_DU_TEST, PAR_ADVERSAIRE_ENGAGE, QUANTITES, REPETITIONS, CHOIX_DE_LA_CIBLE, TEMOINS_DE_L_EVENEMENT, CIBLES_DU_SORT, DUREE_DE_LA_SOURCE, REPARTITIONS, MALADIE_DU_SYMPTOME];
  for (const [champ] of entrees) {
    if (!declares.includes(champ)) {
      throw new Error(`mecaniqueDe : « ${champ} » n'est aucun régime déclaré (${declares.join(', ')}).`);
    }
  }
  const cle = JSON.stringify(entrees);
  let famille = FAMILLES.get(cle);
  if (!famille) {
    famille = construire(Object.fromEntries(entrees) as Regimes);
    FAMILLES.set(cle, famille);
  }
  return famille;
}

/** Les familles construites, en lecture seule — racines de la garde du masquage (`parse-de-mesure.test.ts`). */
export function famillesConstruites(): readonly FamilleMecanique[] {
  return [...FAMILLES.values()];
}

const FERMEE = mecaniqueDe({});
/** La famille des listes jouées une fois par héros visé (`REGIMES_DES_HEROS_VISES`). #5676 */
const DES_HEROS_VISES = mecaniqueDe(REGIMES_DES_HEROS_VISES);
/** La famille des ops d'une op différée : sa durée y est celle de la source (`refusSansDuree`). MSRC 04 l.211 */
const DIFFEREES = mecaniqueDe({ ...REGIMES_DES_HEROS_VISES, [DUREE_DE_LA_SOURCE]: 'admis' });
/** La famille des effets déclenchés d'un effet actif (op `effetsDeclenches`). PDTC 27 l.63 */
const D_UN_EFFET_ACTIF = mecaniqueDe({ 'condition.cibleEnVue': 'admis', ...REGIMES_DES_EFFETS_DECLENCHES });
/** La famille de la feuille de scène `ops` et des Flows que `runFlow` joue (`REGIMES_DE_SCENE`). #5663 */
const DE_SCENE = mecaniqueDe(REGIMES_DE_SCENE);
/** Le Flow d'une op que joue le walker de combat, sur les cibles du Sort qui offre un geste comprises (`viseLesCiblesDuSort`), au Test
 *  jeté par son auteur aussi. LDB 49 l.43 ; LDB 43 l.289 */
const REGIMES_DU_WALKER = { opsDuWalkerDeCombat: 'admis', poussees: 'admis', [CIBLES_DU_SORT]: 'admis', [JETEUR_DU_TEST]: 'admis' } as const satisfies Regimes;
const DU_WALKER = mecaniqueDe(REGIMES_DU_WALKER);
const DE_TRAVERSEE = mecaniqueDe({ ...REGIMES_DU_WALKER, [DUREE_DE_LA_SOURCE]: 'admis' });
export const OP_DEFS: Readonly<Record<string, z.ZodType<unknown>>> = FERMEE.opDefs;
/** L'op qu'admet la famille fermée, à la sortie comme au parse : hors des classes à chemin restreint (`OPS_A_CHEMIN_RESTREINT`). */
export const gameOpSchema: z.ZodType<Exclude<GameOpAuteur, { op: OpsRefusees<Record<never, never>> }>> = FERMEE.gameOp;

type ContexteDEffetDArme = { genre?: z.output<typeof genreDArmeSchema>; refus?: string };

/** Les références locales d'un effet d'arme exigent un événement qui reçoit l'arme du coup. */
export function effetsDArmeDe<E extends z.ZodType>(effet: E, contexte: (porteur: unknown) => ContexteDEffetDArme = () => ({})): z.ZodArray<E> {
  return restreindreSousPortee(z.array(effet), OBJETS_DU_PROJET, (branche, site) => {
    const { genre, refus } = contexte(branche.parent?.valeur);
    if (refus) return refus;
    const rang = site.chemin[branche.chemin.length];
    const effet = Array.isArray(branche.valeur) && typeof rang === 'number' ? branche.valeur[rang] : undefined;
    if (!estObjet(effet)) return;
    if (effet.trigger !== 'onHit' && effet.trigger !== 'onCrit' && effet.trigger !== 'onAttackResolved' && effet.trigger !== 'onAttaquePerdue')
      return 'Ce déclencheur ne reçoit pas l’arme du coup et ne peut pas résoudre une référence de campagne à la touche.';
    if (genre && typeof effet.attackType === 'string' && effet.attackType !== genre)
      return 'Le type d’attaque demandé par cet effet est incompatible avec son arme.';
  });
}

/** Liste passive d'un porteur, lue par un collecteur de passifs (`passiveMods`, `weaponPassiveOps`, `navalPassiveOps`,
 *  passifs de maladie) : le marquage `auTotal` d'un `attrMod` de Blessures ne vit que sur le canal exécuté (`applyOps`,
 *  #3060), il est donc refusé ici. */
type FormePassive<O> = O extends ChargesHorsDesPassifs ? never : O extends { op: 'attrMod'; attr: 'wounds' } ? ChargePassiveDesBlessures : O extends { op: 'moveMod' } ? ModDeMouvementPassif : O extends { op: 'grantReverseToken' } ? InversionPassive : O extends { op: 'suppressTalents' } ? SuspensionDeTalentsPassive : AQuantiteFigee<O>;

/** Ce qu'une op passive ne peut tenir faute d'un effet qui le garde : toute révélation autre que celle d'un rayon (ISS 12 l.41 ; EDOC 13 l.544 ; VDM 07 l.353),
 *  la hauteur d'un lanceur et le geste qui se ferme (VDM 06 l.391). */
function refuserCeQuUnPassifNeGardePas(ops: readonly { op: string; quoi?: unknown; comme?: unknown; minutes?: unknown; cumul?: unknown; cout?: unknown }[], ctx: z.RefinementCtx): void {
  ops.forEach((o, i) => {
    if (o.op === 'reveler' && o.quoi !== 'presences' && o.quoi !== 'objets' && o.quoi !== 'passages') ctx.addIssue({ code: 'custom', path: [i, 'quoi'], message: 'reveler : en passif, `presences`, `objets` ou `passages` seulement.' });
    if (o.op === 'altitude' && o.comme !== undefined) ctx.addIssue({ code: 'custom', path: [i, 'comme'], message: 'altitude : en passif, une hauteur « m » ; « comme » se lit à la pose.' });
    if (o.op === 'gesteOffert' && (o.minutes !== undefined || o.cumul !== undefined || o.cout === 'gratuit')) ctx.addIssue({ code: 'custom', path: [i, 'cout'], message: 'gesteOffert : en passif, une Action ou un Mouvement, sans minutes ni Test étendu, que garde un effet posé.' });
  });
}

export function passifsDe(op?: undefined, catalogueSeul?: typeof OBJETS_DU_PROJET): z.ZodType<PassifAuteur[]>;
export function passifsDe<O extends { op: string }>(op: z.ZodType<O>, catalogueSeul?: typeof OBJETS_DU_PROJET): z.ZodType<FormePassive<O>[]>;
export function passifsDe(op?: z.ZodType<{ op: string }>, catalogueSeul?: typeof OBJETS_DU_PROJET): z.ZodType<{ op: string }[]> {
  const regimes = regimesDuNoeud(op);
  if (op && !regimes) throw new Error('Une liste passive attend les opérations d’une famille mécanique.');
  return listePassive(regimes, catalogueSeul);
}

/** La liste passive de la famille `regimes`, sinon de la famille fermée. */
function listePassive<P>(regimes?: Regimes, catalogueSeul?: typeof OBJETS_DU_PROJET): z.ZodType<P> {
  // Les charges imbriquées peuvent construire leur liste avant la famille fermée.
  const liste = z.array(z.lazy(() => (regimes ? mecaniqueDe(regimes).gameOpPassif : FERMEE.gameOpPassif) as z.ZodType<{ op: string }>)).superRefine(refuserCeQuUnPassifNeGardePas);
  const passive = catalogueSeul ? ouvrirPortees(liste, [catalogueSeul], 'vide') : liste;
  REGIMES_DES_LISTES.set(passive, 'passive');
  return listeSansCle(passive) as unknown as z.ZodType<P>;
}

/** Le passif d'un symptôme ou d'une Qualité : il admet la suspension de Talents sans durée (régime `suspensionsPassives`).
 *  CRB 039 l.187 ; ZI 13 l.908 */
export const passifQuiSuspend = () => passifsDe(mecaniqueDe({ suspensionsPassives: 'admis' }).gameOp);

/** Liste d'ops EXÉCUTÉE (`applyOps`, ou un interprète restreint : `appliquerLesOpsDeNaissance`, `applyOnFailInline`) : `auTotal` y
 *  marque, sous `applyOps`, les modificateurs de Caractéristique qu'elle porte (#3060). */
export function executeesDe(): z.ZodArray<typeof gameOpSchema>;
export function executeesDe<S extends z.ZodType>(op: S): z.ZodArray<S>;
export function executeesDe(op: z.ZodType = gameOpSchema): z.ZodArray<z.ZodType> {
  const liste = listeSansCle(z.array(op));
  REGIMES_DES_LISTES.set(liste, 'executee');
  return liste;
}

/** Un champ `T` de payload au régime `formule: 'peche'` : une `Formula` (facultative ou non), à l'identique, devient `FormuleAuPeche`, comme
 *  `feuilleAuPeche` la substitue au schéma. */
type FeuilleAuPeche<T> = (<X>() => X extends Exclude<T, undefined> ? 1 : 2) extends (<X>() => X extends Formula ? 1 : 2)
  ? FormuleAuPeche | Extract<T, undefined>
  : T;

/** Une op `O` au régime `formule: 'peche'` : chacun de ses champs de premier niveau passe par `FeuilleAuPeche`, les effets
 *  d'`effetsDeclenches` par `EffetDeclencheAuPeche`. */
type AuPeche<O> = O extends { op: 'effetsDeclenches' } ? Omit<O, 'effects'> & { effects: EffetDeclencheAuPeche[] }
  : O extends unknown ? { [K in keyof O]: FeuilleAuPeche<O[K]> } : never;

/** Les régimes d'une rangée de contrecoup : le dénouement joue l'invocation, la poussée et la zone (`finishMiscast`,
 *  `noyau/combatFlow.ts`), et la cible y choisit son Trait psychologique. CRB 070 l.192, l.202 ; TOS 27 l.46 ; LDB 40 l.83 */
const REGIMES_DU_CONTRECOUP = { 'grantPsychTrait.auChoix': 'admis', opsDuWalkerDeCombat: 'admis', poussees: 'admis', zones: 'admis', 'grantPsychTrait.envers': 'admis', [DUREE_DE_LA_SOURCE]: 'admis' } as const satisfies Regimes;
/** Liste d'ops EXÉCUTÉE au dialecte du Péché (régime `formule: 'peche'`), portée par une rangée de `miscast.json`. LDB 40 l.46 */
export const opsAuPecheSchema = executeesDe(mecaniqueDe({ formule: 'peche', ...REGIMES_DU_CONTRECOUP }).gameOp);
/** Une op de rangée de contrecoup, le Péché lié (`lierLesOps`, `engine/miscast.ts`). */
export const opDeContrecoupSchema = mecaniqueDe(REGIMES_DU_CONTRECOUP).gameOp;

/** Durée commune des effets d'une rangée, tirée une fois à l'application (`dureeDuCtx`, `engine/ops.ts`). CRB 070 l.177 */
export const dureeDeRangeeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  durationRounds: formulaSinSchema.optional(),
  durationMinutes: formulaSinSchema.optional(),
  durationHours: formulaSinSchema.optional(),
}).refine((d) => Object.values(d).filter((v) => v !== undefined).length === 1, { message: 'une durée, dans une seule unité' }), {
  durationRounds: { label: 'en Rounds', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  durationMinutes: { label: 'en minutes', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  durationHours: { label: 'en heures', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
}), { raison: 'la durée d’une rangée de contrecoup : seul le def des tables d’Incantation Imparfaite la compose', ticket: 7377 });

/** L'aire autour du lanceur où se tire la cible du Sort que la rangée lance. TT 11 l.70 */
export const sortAuHasardSchema = structureDuDomaine(nommerChamps(z.strictObject({ radiusMeters: formuleSansTirageSchema }), { radiusMeters: { label: 'rayon en mètres', hint: 'Lanceur compris' } }),
  { raison: 'le Sort qu’un contrecoup détourne : seul le def des tables d’Incantation Imparfaite la compose', ticket: 7695 });

/** L'aire autour du lanceur où jouent les opérations et le Test de la rangée. CRB 070 l.173, l.196, l.207, l.209 ; TOS 27 l.40, l.43 ;
 *  TT 11 l.65, l.72-73, l.78, l.81, l.84 */
export const autourDuLanceurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  radiusMeters: formulaSinSchema,
  centreCompris: z.literal(true).optional(),
  onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }).optional(),
  parmi: conditionSurLaVue('Filtre de l’aire').optional(),
  auLanceur: executeesDe(opDeContrecoupSchema).optional(),
  siPersonne: executeesDe(gameOpSchema).optional(),
}), {
  radiusMeters: { label: 'rayon en mètres', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  centreCompris: { label: 'lanceur compris' },
  onlyGroups: { label: 'groupes concernés', hint: 'Vide : tous' },
  parmi: { label: 'parmi ceux où' },
  auLanceur: { label: 'opérations sur le lanceur', hint: 'Jouées d’abord, en plus de celles de l’aire' },
  siPersonne: { label: 'opérations sur le lanceur si personne n’est à portée' },
}), { raison: 'l’aire d’une rangée de contrecoup : seul le def des tables d’Incantation Imparfaite la compose', ticket: 7377 });
export const flowSchema: z.ZodType<FlowAuteur> = FERMEE.flow;
/** Le Flow que joue le symptôme d'une maladie : son `contractDisease` sans maladie vise la sienne (régime `maladieDuSymptome`). */
export const flowDuSymptomeSchema: z.ZodType<FlowAuteur> = mecaniqueDe({ maladieDuSymptome: 'admis' }).flow;
/** La perte d'une Localisation par une maladie : Test quotidien, conséquences à la Localisation et à la perte, symptômes de la
 *  Localisation. LDB 20 l.176 ; CRB 039 l.179-181 */
export const perteLocaliseeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  test: noeudTestFixe(flowSchema, { echecSeulServi: 'plat' }),
  aLaLocalisation: luSansStore(flowDuSymptomeSchema).optional(),
  aLaPerte: luSansStore(flowDuSymptomeSchema),
  symptomesDeLaLocalisation: z.array(structureDuDomaine(nommerChamps(z.strictObject({
    symptomId: idDe('symptome'),
    jusquALaPerte: z.literal(true).optional(),
  }), { symptomId: { label: 'symptôme' }, jusquALaPerte: { label: 'Jusqu’à la perte' } }), { raison: 'les symptômes que pose la Localisation d’une perte localisée : seul le def des symptômes la compose', ticket: 7310 })).optional(),
}), {
  test: { label: 'Test quotidien' },
  aLaLocalisation: { label: 'À la Localisation', hint: 'Joué une fois, quand la Localisation tombe' },
  aLaPerte: { label: 'À la perte', hint: 'Joué quand les échecs dépassent le Bonus d’Endurance ; sans effet à la Localisation, le symptôme tombe' },
  symptomesDeLaLocalisation: { label: 'Symptômes de la Localisation', hint: 'Rejoignent la maladie quand la Localisation tombe ; « jusqu’à la perte » survit à la guérison' },
}), { raison: 'la perte d’une Localisation par la Gangrène d’une maladie : seul le def des symptômes la compose', ticket: 7310 });
/** Le Flow d'un consommable, joué par `runConsumable` (`noyau/consumableFlow.ts`) : l'op différée s'y programme à sa
 *  feuille, les ops des héros visés s'y jouent sur son buveur et celles du walker par ses crochets (`applyLeafOps`), en
 *  combat comme en scène, et son Test
 *  porte des voies au choix. #2967 #5676 */
export const flowDeConsommableSchema: z.ZodType<FlowDeConsommableAuteur> = mecaniqueDe({ ...REGIMES_DES_HEROS_VISES, opsDuWalkerDeCombat: 'admis', opsDifferees: 'admis', voiesDuTest: 'admis', dureeDeLaSource: 'admis' }).flow;
/** MSRC 04 l.77-93 ; ZI 13 l.452 */
export const preparationDObjetSchema = nommerChamps(z.strictObject({
  id: preparationSchema,
  consumable: flowDeConsommableSchema.optional(),
  consumableDuration: consumableDurationSchema.optional(),
  dose: periodeDeDoseSchema.optional(),
  /** ZI 13 l.588 */
  dosesParUsage: z.number().int().min(1).optional(),
}), {
  id: { label: 'Préparation' },
  consumable: { label: 'Effets à la consommation', hint: 'Vide : ceux de l’usage par défaut' },
  consumableDuration: { label: 'Durée de l’effet consommé' },
  dose: { label: 'Dose', hint: 'Période au cours de laquelle un même buveur ne prend qu’une dose de cette préparation' },
  dosesParUsage: { label: 'Doses par usage', hint: 'Les doses de l’unité que prend cet usage ; une par défaut' },
});
const effetsDeLaLectureSchema = flowDeConsommableSchema.optional();
const metaDesEffetsDeLaLecture = { effets: { label: 'Effets à l’usage réussi' } };
/** Le Sort que lance un objet : lu par un Test de Langue (parchemin), ou lancé `sansTest` (anneau de sort), celui de sa fiche
 *  (`sort`) ou de sa spécialisation ; ou les runes d'une famille, frappées sur l'objet posé. ADE II 04 l.418-422, l.459-467 ;
 *  VDM 12 l.61-67 ; SHP 06 l.23 ; DPG 34 l.441-443 */
export const lectureDeSortSchema = z.union([variante('Lu par un Test', nommerChamps(z.strictObject({
  talent: ref('talent'),
  langue: specDe('skill', 'langue'),
  difficulte: difficultySchema,
  difficulteDesAutresLangues: difficultySchema,
  effets: effetsDeLaLectureSchema,
}), {
  talent: { label: 'Talent requis', hint: 'Talent sans lequel personne ne lit l’objet' },
  langue: { label: 'Langue des mots de commande', texte: { regime: 'technique' }, hint: 'Spécialisation de Langue de l’objet qui n’en nomme pas une autre' },
  difficulte: { label: 'Difficulté du Test' },
  difficulteDesAutresLangues: { label: 'Difficulté dans une autre langue', hint: 'Quand l’exemplaire est écrit dans une autre langue' },
  ...metaDesEffetsDeLaLecture,
})), variante('Lancé sans Test', nommerChamps(z.strictObject({
  sansTest: z.literal(true),
  sort: ref('spell').optional(),
  condition: conditionDeLectureSchema.optional(),
  imparfaite: enumNomme({ mineure: 'Mineure' }).optional(),
  effets: effetsDeLaLectureSchema,
}), {
  sansTest: { label: 'Sans Test', hint: 'Le Sort part à +0 DR' },
  sort: { label: 'Sort de l’objet', hint: 'Sans lui, le Sort est la spécialisation de l’exemplaire' },
  condition: { label: 'Condition de l’usage', hint: 'Hors d’elle, l’objet ne lance rien' },
  imparfaite: { label: 'Incantation Imparfaite à chaque usage' },
  ...metaDesEffetsDeLaLecture,
})), variante('Frappé sur l’objet posé', nommerChamps(z.strictObject({
  famille: z.literal('runique'),
  talent: ref('talent'),
  skill: ref('skill'),
  difficulte: difficultySchema,
  outillage: outillageSchema,
}), {
  famille: { label: 'Famille', hint: 'Les runes de cette famille se frappent toutes sur l’objet, posé dans la scène' },
  talent: { label: 'Talent requis', hint: 'Talent sans lequel personne ne frappe l’objet' },
  skill: { label: 'Compétence' },
  difficulte: { label: 'Difficulté du Test' },
  outillage: { label: 'Outils en possession' },
}))]);
/** Un usage du prisme de pouvoir posé au lieu : le Test étendu de son porteur, et le Vent qu'il isole ; sans lui, il échange
 *  celui que le lieu favorise. VDM 03 l.777-789 */
export const refractionDObjetSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  voie: enumNomme({ attirer: 'Isoler un Vent d’une source de Dhar', alterer: 'Changer un Vent en un autre' }),
  test: testFixeSchema,
  ...cibleEtendueSchema.shape,
  de: ref('domain').optional(),
}), 'skill', 'difficulty'), {
  voie: { label: 'Usage' },
  test: { label: 'Test étendu' },
  ...metaDesChamps(cibleEtendueSchema, { exigees: true }),
  de: { label: 'Vent réfracté', hint: 'Absent : celui que le lieu favorise, échangé contre celui du porteur' },
});
/** VDM 12 l.75-79 */
export const ecritureDeSortSchema = nommerChamps(porteurDeTestFixe(z.strictObject({
  talent: ref('talent'),
  outil: ref('trapping'),
  supports: listeCle(ref('trapping'), 'id', { min: { taille: 1, message: 'l’objet s’écrit sur au moins un support' } }),
  test: testFixeSchema,
  ...cibleEtendueSchema.shape,
  minutesParTest: z.number().int().positive(),
}), 'skill', 'difficulty'), {
  talent: { label: 'Talent requis', hint: 'Talent sans lequel personne n’écrit l’objet' },
  outil: { label: 'Outil requis' },
  supports: { label: 'Supports vierges', hint: 'Les objets sur lesquels l’objet s’écrit ; un exemplaire est employé' },
  test: { label: 'Test étendu' },
  ...metaDesChamps(cibleEtendueSchema, { exigees: true }),
  minutesParTest: { label: 'Durée de chaque Test, en minutes' },
});
/** La feuille `ops` de scène : les GameOp ciblées, ops du monde, de navire et attaques subies comprises. #5650 #5663 */
export const effectOpDeSceneSchema = DE_SCENE.effectOp;
/** L'effet déclenché d'une source énumérée par `effectSourcesOf` (`REGIMES_DES_EFFETS_DECLENCHES`). #5676 */
export const triggeredEffectSchema: SchemaDEffetDeclencheAuteur = mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).triggeredEffect;
/** L'effet déclenché d'une manœuvre (`effetDeclencheHorsSourcesSchema`), dont l'auteur peut jeter le Test, et dont les ops de
 *  crochet se jouent par le walker de combat. #7491 #7526 */
export const effetDeclencheDeManoeuvreSchema: ReturnType<typeof effetDeclencheSur<z.ZodType<FlowDeManoeuvreAuteur>>> = mecaniqueDe(REGIMES_DE_MANOEUVRE).triggeredEffect;
/** L'effet déclenché d'un Domaine ou d'un Dieu, joué par `applyTriggeredEffects` hors de `effectSourcesOf` : ni zone
 *  ni attaque gratuite, ses ops de crochet au walker de combat (`exercerSurLaCible`). #5676 ; TOS 27 l.19 */
export const effetDeclencheHorsSourcesSchema: SchemaDEffetDeclencheHorsSourcesAuteur = mecaniqueDe({ opsDuWalkerDeCombat: 'admis' }).triggeredEffect;
export const shipCrewHitSchema = FERMEE.shipCrewHit;
export const shipCritEntrySchema = FERMEE.shipCritEntry;

/** Une entrée de trait ou de talent, lue pour son rendu de geste. */
export type EntreeAGeste = { effects?: readonly unknown[]; rendu?: unknown };

/** Une entrée dont un effet déclenché écrit son geste au journal (`effects`) déclare le rendu de sa vignette, `null`
 *  compris (#5876). La Psychologie d'un trait nomme la sienne (`psychology.json`). */
export function exigerLeRenduDuGeste(v: EntreeAGeste, ctx: z.RefinementCtx): void {
  if (v.effects?.length && v.rendu === undefined) {
    ctx.addIssue({ code: 'custom', path: ['rendu'], message: 'Une entrée à effets déclenchés déclare le rendu de son geste (vide : la vignette seule).' });
  }
}
