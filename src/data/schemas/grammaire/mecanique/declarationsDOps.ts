import { ARG_TEMPLATE, INDICE_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { nommerChamps, nommerNoeud, metaDesChamps, variante } from '../meta';
import { z } from 'zod';
import { avecApparenceDObjetDonne, objetDonneSchema, objetDonneSpecialisableSchema, sortTireSchema, mainSchema } from '../valeurs/objets';
import { blessureNommeeSchema } from '../valeurs/combat';
import {
  effetDurableSchema,
  etatPoseAuLieuSchema,
  partDeMaledictionSchema,
  polariteSchema,
  settlementSchema,
  attackKindSchema,
  mutationKindSchema,
  chaosAlignSchema,
  contexteDeTestSchema,
  dir8Schema,
  lesionEnConvalescenceSchema,
  enumNomme,
  genreDExpositionSchema,
  exposureLevelSchema,
  genreDArmeSchema,
  gatingDeStatutSchema,
  campDeLInvocationSchema,
  conduiteDuCombattantSchema,
  prudenceDuConduitSchema,
  attaqueAIssueSchema,
  palierDuJetSchema,
  porteeDAssautSchema,
  natureDInfluenceSchema,
  graviteDeFractureSchema,
  symptomSeveritySchema,
} from '../valeurs/enums';
import { echelonDeStatutSchema, favorLevelSchema, trappingCategorieSchema, statutSchema } from '../valeurs/recolte';
import { moneyPartialSchema } from '../valeurs/monnaie';
import { acteDeRisqueSchema, ouReserve, graviteDuTirageSchema, perSLSchema } from '../valeurs/plages';
import { castingKindSchema, castingNumberModDe } from '../valeurs/incantation';
import { delaiDeMaladieSchema, deDeTirageSchema, diceSpecSchema, tirageSchema } from '../valeurs/des';
import { acteDeDeverrouillageSchema, difficultySchema } from '../valeurs/difficulte';
import { charKeySchema, sizeCategorySchema } from '../valeurs/profil';
import { dureeEnJoursSchema, motCleDAttaqueSchema } from '../valeurs/durees';
import {
  formulaSchema,
  formuleLieeOuRelueSchema,
  formuleLieeSchema,
  formuleSansActeurSchema,
  formuleSansTirageSchema,
  messageDeTermeDeJet,
} from '../valeurs/formules';
import { hitLocationSchema, matiereDObjetSchema, metalOuGemmeSchema } from '../valeurs/armure';
import { axeDuCielSchema, meteoImposeeSchema } from '../valeurs/meteo';
import { proseNommee } from '../prose';
import { graviteSchema, issueDuDelitSchema } from '../justice';
import { issueDeDefautSchema } from '../fabrication';
import { departDuContactSchema } from '../contacts';
import { relationSchema } from '../faction';
import { champsDeCible, cibleUnique, CIBLE_UNIQUE, META_DE_CIBLE } from '../cibleDesignee';
import { idDeRegionSchema, refDeLieuSchema } from '../lieu';
import { listeSansCle } from '../liste-sans-cle';
import { verrouSchema } from '../arete';
import { marquerProduit } from '../interne/produits';
import { entreeDe } from '../../catalogue/catalogue';
import { SERVITEUR_DIVIN } from '../../../../engine/ops/contexte';
import { SELF_REF } from '../../../../engine/flowCore';
import { lireLesCiblesPsy, qualityRefSchema, refuserLaFourchette, traitInstanceSchema, traitInvoqueSchema } from '../reference';
import type { TraitPose } from '../reference';
import { affinerAvecCatalogues, idDe, marquerOpAtteinte, raffinementDeCatalogue, ref, refs, refOuSpec } from '../ref';
import {
  CHAMPS_D_ECHEANCE,
  ECHEANCE_UNIQUE,
  META_DU_MILIEU,
  META_D_ECHEANCE,
  champsDuMilieu,
  champsDuModExecute,
  modDAttributExecuteSchema,
  perteDeCaracteristiqueSchema,
  premierEviteSchema,
  sorteDAcquisSchema,
  uneSeuleEcheance,
} from '../modsDuPorteur';
import { posteDuLieuSchema } from '../effectif';
import { CIBLE_D_APPARTENANCE, DECLARABLE_PAR_UN_PORTEUR, SANS_CONVALESCENCE } from '../sousListes';
import { customStatblockSchema } from '../../defs-scenes/communs';
import {
  enversDuPassifDArmeSchema,
  famillesDEnginSchema,
  FAMILLES_DENGIN,
  senseSchema,
  sensPairs,
  declarerPayload,
  reserve,
  CHAMPS_D_OBJET_AU_CHOIX,
  META_D_OBJET_AU_CHOIX,
  champsRevelesSchema,
  coutDuGesteOffertSchema,
  paNonMetalliquesSchema,
  formuleParDRSchema,
  banishNarrationSchema,
  paradeDeCorruptionSchema,
  champDuDebutDAventure,
  metaDuDebutDAventure,
  armourBypassSchema,
  apFromSchema,
  reserveVarieeSchema,
  modDeMouvementExecuteSchema,
  refDEtatSchema,
  arrondiSchema,
  directionDePousseeSchema,
  formuleOuIndice,
  fenetreDeDeterminationSchema,
  refusDeLaPoseDEtat,
  montantSchema,
  porteeDeCotisationSchema,
  cibleObjetSchema,
  tirageDeCibleSchema,
  groupeTirableRefuse,
  montantSansTirageSchema,
  cransDeQualite,
  metaDeLaCotisation,
  tenantDesigneSchema,
  compagnieDeLaPartieSchema,
  champsDeLaPorteeDeLEntreprise,
  porteeDeLEntrepriseJugee,
  metaDeLaPorteeDeLEntreprise,
  champsDuModExecuteDeRevenus,
  sujetDuJetSchema,
  CHAMPS_DE_DUREE_D_OBJET,
  META_DE_DUREE_D_OBJET,
  natureDesLieuxSchema,
  SUJET_DU_CHAMP,
  executantSchema,
  refuserSansSaSorte,
  refuserLaMarqueInconnue,
  gesteDeRivaliteSchema,
  refuserSansQuota,
  sourceNommeeSchema,
  refuserLaRangeeInconnue,
  opJaugeDe,
  nomDOpCargaison,
  nomDOpEquipage,
  nomDOpPerilDeMer,
  nomDOpMarcheDuPort,
  nomDOpProvisions,
  controleDuVivreDeCale,
  loseTurnWhatSchema,
  loseTurnCauseSchema,
  soutienSchema,
  champsDePosePsy,
  ciblePsyDeGroupe,
  sourceDeLaPosePsy,
  refuserLaCibleHorsCiblage,
  metaDePosePsy,
  champsDIssueDeSeance,
  metaDIssueDeSeance,
  META_DE_PORTEE_DU_TEST,
  nomDOpTourImpose,
  nomDOpDeitySkillMod,
  deitySkillPickSchema,
  uniteDeDRSchema,
  MESSAGE_DUREE_DE_DIVINITE,
  nomDOpSkillDRBonus,
  aChoix,
  nomDOpLeverLEffetDurable,
  jetRelanceSchema,
  suspensionDeTalentsExecuteeSchema,
  sensDuJetonSchema,
  tableDeCiblesSchema,
  perSLEnFormuleSchema,
  terrainDeLArgument,
  usageDeTestModSchema,
  verifierLeModDeTest,
  usageDeModificateurSchema,
} from './valeursDOp';
import {
  attenuationSubieSchema,
  testDeReperageSchema,
  sourceNeuveSchema,
  flowTestSchema,
  champsDePorteeDuTest,
  conditionDuTestSchema,
  menaceSchema,
} from './tests';
import { porteUneOpSansMaladie } from './regimes';
import { conditionSurLaVue, conditionSchema } from './conditions';
import type { TirageDeCible } from './valeursDOp';
import type { ConditionDuTest } from './tests';

/**
 * Payload STRICT par op (`src/engine/ops.ts`, union `GameOp`). Chaque entrée est un contrat POSITIF
 * vérifié sur toutes les occurrences réelles de l'op dans les 2 racines authorées. Une entrée est un
 * nœud zod, ou la FORME de ses champs quand l'un d'eux est un champ à choix (`aChoix`). Toute op
 * IMBRIQUÉE dans un payload (`z.lazy`) pointe la famille FERMÉE : seules les ops à la racine d'un
 * porteur lisent ses régimes (`mecaniqueDe`).
 */
export const DECLARATIONS_D_OPS = {
  /** `saufGroupes` : elle arrête tout tir, hors de ceux des armes de ces Groupes ; sans eux, les seuls projectiles organiques. DSLF 079 l.61 */
  arrowWard: nommerChamps(z.strictObject({ op: z.literal('arrowWard'), saufGroupes: refs('weaponGroup', { min: 1 }).optional() }), { op: { label: "opération" }, saufGroupes: { label: 'tout tir, sauf ceux des Groupes', hint: 'Vide : les seuls projectiles organiques', texte: { regime: 'technique' } } }),
  /** `trait` : la garde ne vaut que contre un attaquant qui le porte. LDB 41 l.142 ; ADE II 04 l.240 */
  attackWardFM: nommerChamps(z.strictObject({ op: z.literal('attackWardFM'), difficulty: difficultySchema, trait: ref('trait').optional(), skill: ref('skill').optional() }), { skill: { label: 'Compétence testée', hint: 'Absente : la Force Mentale' }, op: { label: "opération" }, difficulty: { label: 'difficulté' }, trait: { label: 'Trait de l’attaquant' } }),
  /** Jamais plus de `n` Activités entre deux aventures, les Activités dues en sus. HEPG 20 l.24 */
  plafondDActivites: nommerChamps(z.strictObject({ op: z.literal('plafondDActivites'), n: z.number().int().min(0) }), { op: { label: 'opération' }, n: { label: 'Activités au plus', hint: 'Les Activités dues ne comptent pas' } }),
  /** La part de son prix en PX qu'un achat d'Apprentissage perd : les Talents nommés, les Sorts. HEPG 19 l.23-25 */
  remiseEnPx: nommerChamps(z.strictObject({ op: z.literal('remiseEnPx'), pct: z.number().int().min(1).max(100), spells: z.literal(true).optional(), talents: refs('talent', { min: 1 }).optional() })
    .refine((o) => o.spells || o.talents, 'Nommer les Sorts, des Talents, ou les deux.'), { op: { label: 'opération' }, pct: { label: 'remise (%)' }, spells: { label: 'sur les Sorts' }, talents: { label: 'sur les Talents', texte: { regime: 'technique' } } }),
  /** L'Avantage que le porteur compte sans l'avoir gagné : face à une créature Instable (`engagedAdvantageGap`), ou, sous
   *  `attaque`, à ses Tests de cette portée (`avantageCompteAuTest`), `auProchainTour` jusqu'à la fin de son prochain Tour.
   *  ADE II 04 l.241 ; TT 11 l.358, l.418, l.438 */
  avantageCompte: nommerChamps(z.strictObject({ op: z.literal('avantageCompte'), amount: z.number(), envers: enversDuPassifDArmeSchema.optional(), attaque: porteeDAssautSchema.optional(), auProchainTour: z.literal(true).optional() })
    .refine((o) => !(o.envers && o.attaque), { path: ['envers'], message: '« envers » vise la créature Instable, « attaque » les Tests du porteur : l’un ou l’autre.' }),
  { envers: { label: "créature visée", hint: "Vide : toute créature" }, attaque: { label: 'Tests d’attaque du porteur', hint: 'Vide : face à une créature Instable' }, auProchainTour: { label: 'jusqu’à la fin de son prochain Tour', hint: 'Absent : la durée de la source' }, op: { label: "opération" }, amount: { label: 'Avantage compté en plus' } }),
  /** Une Action de plus à qui la porte, au Round `round` du combat, sinon au prochain Tour de qui la reçoit (`actionDePlusOfferte`).
   *  ADE II 04 l.238 ; LDB 50 l.81. `quoi: 'mouvement'` : les `metres` que porte au moins son Mouvement (`mountMovement`). VDM 09 l.500
   *  `immediate` : une Action sans Mouvement, jouée avant que le tour avance (`BattleState.actionsImmediates`), VDM 04 l.362 ;
   *  `avantDeMourir` : à la mort du porteur, avant qu'elle se constate. VDM 09 l.500 */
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
  disarm: nommerChamps(z.strictObject({ op: z.literal('disarm'), saisie: z.literal(true).optional(), localisation: hitLocationSchema.optional() }), { op: { label: "opération" }, saisie: { label: "saisie au vol par l’auteur" }, localisation: { label: 'membre visé', hint: 'Absent : celui du coup' } }),
  handGate: nommerChamps(z.strictObject({ op: z.literal('handGate'), dernierSaignement: z.literal(true).optional() }), { op: { label: "opération" }, dernierSaignement: { label: 'lié au dernier pion Hémorragique' } }),
  ignoreAnimosity: nommerChamps(z.strictObject({ op: z.literal('ignoreAnimosity'), psychTypes: refs('psychology', { min: 1 }).optional() }), { op: { label: "opération" }, psychTypes: { label: 'psychologies ignorées', hint: 'Absent : Animosité et Préjugé', texte: { regime: "technique" } } }),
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
  /** `sol` : le terrain que laisse à sa place l'ouvrage qui tombe. Lustria 53 l.157 */
  reduceToZero: nommerChamps(z.strictObject({ op: z.literal('reduceToZero'), sol: ref('terrain').optional() }), { op: { label: "opération" }, sol: { label: 'sol que l’ouvrage laisse' } }),
  /** La première des `familles` que la coque porte, tirée parmi ses postes. MDG 13 l.763 */
  removeShipPoste: nommerChamps(z.strictObject({ op: z.literal('removeShipPoste'), familles: famillesDEnginSchema }), { op: { label: "opération" }, familles: FAMILLES_DENGIN }),
  suppressPsych: nommerChamps(z.strictObject({ op: z.literal('suppressPsych') }), { op: { label: "opération" } }),
  /** DPG 34 l.201 */
  weatherWard: nommerChamps(z.strictObject({ op: z.literal('weatherWard'), volet: genreDExpositionSchema.optional(), tenue: z.literal(true).optional() }), { tenue: { label: 'le seul malus de qui est mal vêtu', hint: 'Absent : le Test entier est épargné' }, op: { label: "opération" }, volet: { label: 'exposition', hint: 'Absente : au froid comme à la chaleur' } }),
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
  /** La prochaine Blessure critique que subit le porteur est la rangée du « 00 » de son tableau. VDM 07 l.381 */
  critiqueFatal: nommerChamps(z.strictObject({ op: z.literal('critiqueFatal') }), { op: { label: "opération" } }),
  /** La cible est tenue à `metres` du sol, chaque pose du même lancer s'ajoutant jusqu'à `max`, et tombe quand l'effet s'achève.
   *  `tantQueEtat` : la cible est relâchée quand elle n'a plus cet État ; `attireA` : au début du Round suivant, elle est tenue à tant de
   *  mètres au-dessus du lanceur, et le suit. VDM 04 l.329 */
  soulever: nommerChamps(z.strictObject({ op: z.literal('soulever'), metres: z.number().positive(), max: z.number().positive().optional(), tantQueEtat: ref('etat').optional(), attireA: z.number().positive().optional() }), { op: { label: "opération" }, metres: { label: "mètres" }, max: { label: "hauteur maximale (m)" }, tantQueEtat: { label: "tant qu’elle a l’État" }, attireA: { label: "tenue au-dessus du lanceur (m)", hint: "Au début du Round suivant ; elle se déplace avec lui" } }),
  /** CRB 036 l.183 ; CRB 074 l.83 ; EDOC 13 l.574 */
  sansDefense: nommerChamps(z.strictObject({ op: z.literal('sansDefense') }), { op: { label: "opération" } }),
  /** Les États que le porteur ne reçoit pas (`immuniseALEtat`). EERC 008 l.41 ; ZI 13 l.571, l.685 ; AA 06 l.519 */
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
   *  durable de l'exemplaire qui se lève à la place. `localisation: 'toutes'` : un Point d'Armure à chaque
   *  Localisation, dans la matière dite. LDB 47 l.238 ; TOS 20 l.9 ; VDM 11 l.507 */
  damageArmour: nommerChamps(z.strictObject({
    op: z.literal('damageArmour'),
    matiere: z.literal('cuir').optional(),
    /** Les PA portés que l'op détruit, chacun tiré au dé parmi ceux qui restent. HEPG 42 l.35 */
    auHasard: formulaSchema.optional(),
    /** Les pièces de cette sorte à la Localisation touchée, détruites. TOS 28 l.57 */
    bypass: enumNomme({ metal: 'le métal', nonMagic: 'le non-magique' }).optional(),
    localisation: z.union([hitLocationSchema, enumNomme({ toutes: 'toutes' })]).optional(),
    atHitLocation: z.literal(true).optional(),
    objet: ref('trapping').optional(),
    epargne: effetDurableSchema.optional(),
    entiere: z.literal(true).optional(),
  }).superRefine((o, ctx) => {
    const vises = [o.matiere, o.localisation, o.atHitLocation, o.objet, o.auHasard, o.bypass].filter((v) => v !== undefined).length;
    if (o.localisation === 'toutes' ? vises !== 2 || o.matiere === undefined : vises !== 1) ctx.addIssue({ code: 'custom', path: ['matiere'], message: 'damageArmour vise une matière (`matiere`), une Localisation (`localisation`), celle de la touche (`atHitLocation`), l’objet porté (`objet`), des Points d’Armure au hasard (`auHasard`) ou les pièces d’une sorte à la Localisation touchée (`bypass`) : exactement l’un d’eux, ou une matière à toutes les Localisations.' });
    if (o.epargne !== undefined && o.objet === undefined) ctx.addIssue({ code: 'custom', path: ['epargne'], message: 'Seul un objet désigné (`objet`) porte l’effet durable qui l’épargne.' });
    if (o.entiere && o.objet === undefined) ctx.addIssue({ code: 'custom', path: ['entiere'], message: 'Seul un objet désigné (`objet`) perd tous ses Points d’Armure.' });
  }), { op: { label: "opération" }, matiere: { label: "matière" }, bypass: { label: "armure touchée, détruite" }, auHasard: { label: "PA détruits au hasard", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, localisation: { label: "localisation" }, atHitLocation: { label: "à la localisation touchée" }, objet: { label: "objet porté" }, epargne: { label: "épargné par", hint: "L’effet durable de l’objet qui se lève à la place du Point d’Armure" }, entiere: { label: "tous ses Points d’Armure" } }),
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
    parDR: perSLSchema.optional(),
    /** Le Statut ne change que devant l'un de ces groupes. DPG 19 l.101 */
    groupes: refs('groupe', { min: 1, sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    plancher: statutSchema.optional(),
    durationDays: formulaSchema.optional(),
    /** Le héros visé et le sens, relever ou rabaisser, se choisissent à la composition de l'Activité, qui les écrit
     *  (`flowDeLActivite`). DSLF 040 l.37 */
    aComposer: z.literal(true).optional(),
    ...champsDuModExecute,
  }).refine((o) => o.durationDays == null || o.pourLaProchaineAventure !== 'jusquALaFin', { path: ['durationDays'], message: 'Une seule durée pour le modificateur de Standing.' }), {
    op: { label: 'opération' }, amount: { label: 'Standing (±)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, parDR: { label: 'par DR' },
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
    countParDR: perSLSchema.optional(),
    /** Membres perdus et États compris, hors celles du feu. LDB 85 l.292-298 ; CRB 115 l.202 */
    regeneration: z.literal(true).optional(),
    /** Ses seules séquelles de cette fiche. PDTC 27 l.234 */
    sequelle: ref('trauma').optional(),
  }), { op: { label: "opération" }, sequelle: { label: "la seule séquelle" }, count: { label: "nombre de Blessures critiques" }, countParDR: { label: "nombre par DR" }, regeneration: { label: "régénération", hint: 'Rend les membres perdus et ôte les États de la Blessure critique, sauf si le feu l’a causée' } }),
  /** Ce qu'un Sort change à un ouvrage d'Artisanat en cours du porteur (`ouvrageAAmeliorer`), un ouvrage `sur` non magique ou
   *  magique, un Sort par ouvrage ; `rouvre` : un autre Sort s'y ajoute, à celui qui en a reçu un. HEPG 45 l.87-215 */
  ouvrageEnCours: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('ouvrageEnCours'),
    sur: enumNomme({ ordinaire: 'un ouvrage non magique', magique: 'un ouvrage magique' }).optional(),
    categories: listeSansCle(z.array(trappingCategorieSchema).min(1)).optional(),
    qualities: refs('quality', { min: 1 }).optional(),
    drDivise: z.number().int().min(2).optional(),
    enc: z.number().int().optional(),
    sansAleas: z.literal(true).optional(),
    rouvre: z.literal(true).optional(),
  }).refine((o) => !o.rouvre || Object.keys(o).length === 2, { path: ['rouvre'], message: '« rouvre » laisse un autre Sort agir sur l’ouvrage : seul dans son op.' })
    .refine((o) => !!o.rouvre === (o.sur === undefined), { path: ['sur'], message: 'nommez l’ouvrage que vise l’op (« sur »), ou « rouvre ».' }), {
    op: { label: "opération" }, sur: { label: "visant" }, categories: { label: "catégories d’objet" }, qualities: { label: "qualités gagnées", texte: { regime: "technique" } }, drDivise: { label: "DR exigés divisés par" }, enc: { label: "Encombrement (±)" }, sansAleas: { label: "ni Défaut, ni Particularité, ni Malédiction" }, rouvre: { label: "un autre Sort s’y ajoute" },
  }), 'declarationsDOpsRecursives', 'ouvrageEnCours'),
  /** RM 48 l.35 */
  abregerLaFracture: nommerChamps(z.strictObject({
    op: z.literal('abregerLaFracture'),
    dice: diceSpecSchema,
    diceParDR: perSLSchema.optional(),
  }), { op: { label: "opération" }, dice: { label: "dés de jours" }, diceParDR: { label: "dés par DR" } }),
  /** Une fracture à la Localisation touchée, sans Blessure critique. RM 48 l.273 */
  fracturer: nommerChamps(z.strictObject({
    op: z.literal('fracturer'),
    gravite: graviteDeFractureSchema,
  }), { op: { label: "opération" }, gravite: { label: "gravité" } }),
  /** Les Sorts permanents et les Prières que la cible porte. `domaines` : les seuls Sorts lancés
   *  dans l'un de ces Domaines, et ceux du Chaos sous `chaos`. `essai` : l'auteur tente la dissipation de chacun, hors Action.
   *  `sort` : celui que la cible a lancé, qu'elle congédie avec ses invoqués ; `service` : la cible, seule créature que son Sort perd. VDM 02 l.659, l.732 ;
   *  RM 48 l.49-51 ; HEPG 42 l.93, l.95, l.151 ; VDM 02 l.196 */
  dissiper: nommerChamps(z.strictObject({
    op: z.literal('dissiper'),
    spells: enumNomme({ tous: 'tous', hostiles: 'ceux qui lui nuisent' }).optional(),
    prieres: z.literal(true).optional(),
    domains: refs('domain', { min: 1 }).optional(),
    chaos: z.literal(true).optional(),
    essai: z.literal(true).optional(),
    sort: ref('spell').optional(),
    service: z.literal(true).optional(),
  }).refine((o) => o.spells || !(o.domains || o.chaos || o.essai), { path: ['spells'], message: '« domains », « chaos » et « essai » précisent les « spells » dissipés.' })
    .refine((o) => o.spells || o.prieres || o.sort || o.service, { message: 'une dissipation nomme ce qu’elle ôte : « spells », « prieres », « sort » ou « service ».' }),
  { op: { label: "opération" }, spells: { label: 'Sorts' }, prieres: { label: 'Bénédictions et Miracles' }, domains: { label: 'Domaines des Sorts', texte: { regime: "technique" } }, chaos: { label: 'Sorts du Chaos' }, essai: { label: 'par une tentative gratuite de l’auteur' }, service: { label: 'la cible invoquée s’en va' }, sort: { label: 'Sort que la cible a lancé', hint: 'Il prend fin avec ce qu’il a posé et les créatures qu’il a invoquées', texte: { regime: 'technique' } } }),
  /** `severite` : ce que le jet du Tableau des Critiques ajoute, ou le prix en CO de l'objet que la composition de l'Activité
   *  a choisi (`giveTrapping.aComposer`), figé par `flowDeLActivite`. `entree` : la Blessure que la règle nomme, sans jet.
   *  CRB 037 l.45 ; AA 12 l.57 ; ZI 13 l.487 ; AA 10 l.397 */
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
    countParDR: perSLSchema.optional(),
    disease: ref('maladie').optional(),
    saufMagiques: z.literal(true).optional(),
  }), { op: { label: "opération" }, count: { label: "nombre de maladies" }, countParDR: { label: "nombre par DR" }, disease: { label: "maladie", texte: { regime: "technique"} }, saufMagiques: { label: "contractées naturellement" } }),
  /** Ceux qui frappent, leur riposte et ce que la frappe a de particulier sont réservés aux effets d'une manœuvre ou d'un Sort, dont
   *  la file (`poursuivreLesFrappes`, `noyau/combat/gratuites.ts`) les joue. #7491 */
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
    qualities: reserve(refs('quality', { min: 1 }).optional()),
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
    qualities: { label: "Qualités en plus", texte: { regime: "technique" } },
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
   *  aura ou une zone, elle signale quiconque y entre, et dit combien ils sont (`nombre`), ou le seul `metalOuGemme` qu'elle cherche
   *  (`signalerLesMatieres`). ADE II 04 l.500 ; DPG 34 l.271, l.289, l.295 ; HEPG 37 l.45 */
  sentinelle: nommerChamps(z.strictObject({
    op: z.literal('sentinelle'),
    skill: ref('skill').optional(),
    value: z.number().int().min(1).optional(),
    tailleMin: sizeCategorySchema,
    bruyante: z.literal(true).optional(),
    denombre: z.literal(true).optional(),
    metalOuGemme: ouReserve(metalOuGemmeSchema, ARG_TEMPLATE).optional(),
  }).refine((o) => (o.skill === undefined) === (o.value === undefined), { message: '`skill` et `valeur` font ensemble le Test de veille', path: ['value'] })
    .refine((o) => !(o.bruyante || o.denombre || o.metalOuGemme) || !o.skill, { message: '`bruyante`, `nombre`, `metalOuGemme` : la veille sans Test, elle seule', path: ['skill'] }), { op: { label: "opération" }, bruyante: { label: 'à grand bruit' }, denombre: { label: 'dit combien ils sont' }, metalOuGemme: { label: 'métal ou gemme cherché', hint: 'Signale la matière, non qui la porte', texte: { regime: 'technique' } }, skill: { label: "Compétence de veille", hint: 'Absente : aucun Test' }, value: { label: "valeur" }, tailleMin: { label: "Taille vue, au moins" } }),
  /** L'occupant de l'objet tente de prendre la main : un Test de sa Compétence `skill`, à `valeur` ; réussi, il l'a pendant `heures`,
   *  pour `sorts` Sorts au plus (`ItemInstance.emprise`, `noyau/combat/occupant.ts`). ADE II 04 l.179 */
  empriseDeLOccupant: nommerChamps(z.strictObject({
    op: z.literal('empriseDeLOccupant'),
    skill: ref('skill'),
    value: z.number().int().min(1),
    difficulty: difficultySchema,
    heures: z.number().int().min(1),
    spells: z.number().int().min(1),
    bruit: z.string(),
  }), { op: { label: "opération" }, skill: { label: "Compétence de l’occupant" }, value: { label: "valeur" }, difficulty: { label: "difficulté" }, heures: { label: "durée en heures" }, spells: { label: "Sorts qu’il peut essayer" }, bruit: { label: "bruit entendu", texte: { regime: "designation" } } }),
  /** L'occupant qui a la main essaie, à la `valeur` de sa Force Mentale, le premier Sort de `parmi` qui a une cible. ADE II 04 l.179 */
  sortDeLOccupant: nommerChamps(z.strictObject({
    op: z.literal('sortDeLOccupant'),
    value: z.number().int().min(1),
    parmi: listeSansCle(z.array(nommerChamps(z.strictObject({
      spell: ref('spell'),
      target: enumNomme({ adversaire: 'un adversaire du porteur', adversaireBlesse: 'un adversaire blessé du porteur' }),
    }), { spell: { label: "Sort" }, target: { label: "cible" } })).min(1)),
  }), { op: { label: "opération" }, value: { label: "Force Mentale de l’occupant" }, parmi: { label: "Sorts, par préférence" } }),
  /** Le porteur est immunisé à ces Traits Psychologiques : ceux du groupe que nomme la spécialisation de son Talent, d’où
   *  qu’ils viennent sans spécialisation ; ceux qu’inspire le `groupe` nommé. ADE II 04 l.484 ; CRB 021 l.258 ; ZI 13 l.914 */
  immunitePsy: nommerChamps(z.strictObject({
    op: z.literal('immunitePsy'),
    psychTypes: refs('psychology', { min: 1 }),
    groupe: ref('groupe').optional(),
  }), { op: { label: "opération" }, psychTypes: { label: "Traits Psychologiques", texte: { regime: "technique" } }, groupe: { label: "Groupe qui les inspire" } }),
  /** ZI 13 l.932 ; `creatures` absent, à tous (VDM 11 l.275) ; `saufTalent` : qui possède ce Talent l'ignore. VDM 11 l.275 */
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
  /** ZI 13 l.942 */
  tailleEnForceOpposee: nommerChamps(z.strictObject({
    op: z.literal('tailleEnForceOpposee'),
    crans: z.number().int().refine((n) => n !== 0, 'au moins un cran'),
  }), { op: { label: "opération" }, crans: { label: "catégories de Taille" } }),
  premierEvite: premierEviteSchema,
  /** Lu par `effetDuVentSur` (`noyau/shipCrew.ts`). MDG 11 l.225 ; MDG 02 l.251 ; LDB 42 l.60 */
  vent: nommerChamps(z.strictObject({
    op: z.literal('vent'),
    force: ref('seaWind').optional(),
    cran: z.number().int().refine((n) => n !== 0, 'au moins un cran').optional(),
    favorable: z.literal(true).optional(),
  }).refine((v) => v.force !== undefined || v.cran !== undefined || v.favorable !== undefined, { message: 'vent VIDE : nommer « force », « cran » ou « favorable ».' }), { op: { label: "opération" }, force: { label: "force imposée" }, cran: { label: "crans de force" }, favorable: { label: "jamais contraire" } }),
  /** Lu par `apercoit` (`engine/perception.ts`) ; d'un objet de la cible (`objet`, que retient `cibleObjet`), par qui prend ses biens (`objetsAPrix`).
   *  LDB 48 l.625-637 ; VDM 12 l.554 ; LDB 42 l.203 */
  inapercu: nommerChamps(z.strictObject({
    op: z.literal('inapercu'),
    forme: enumNomme({ invisible: 'Invisible', leurre: 'Pris pour autre chose', ordinaire: 'Ordinaire aux sens magiques', sansTache: 'Sans cicatrice, difformité ni mutation visibles', secret: 'Sans rien livrer de ses pensées' }),
    groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    /** Ceux qu'il ne trompe pas : ces Groupes, ces Traits. CRB 072 l.37 */
    saufGroupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    saufTraits: refs('trait', { min: 1 }).optional(),
    reperage: testDeReperageSchema.optional(),
    /** Embusqué, seuls les porteurs de ce Talent peuvent le repérer. ADE3 71 l.83 */
    embusqueSaufTalent: ref('talent').optional(),
    durationHours: formulaSchema.optional(),
    ...CHAMPS_D_OBJET_AU_CHOIX,
  }).refine((o) => !(o.cibleObjet || o.objet) || (o.forme === 'invisible' && !o.reperage && !o.groupes && !o.saufGroupes && !o.saufTraits && !o.embusqueSaufTalent), { path: ['cibleObjet'], message: 'Un objet inaperçu est « invisible », sans Test qui le repère.' }), {
    op: { label: "opération" }, forme: { label: "forme" }, groupes: { label: "aux yeux de ces Groupes", texte: { regime: 'technique' } }, saufGroupes: { label: "sauf aux yeux de ces Groupes", texte: { regime: 'technique' } }, saufTraits: { label: "sauf aux yeux des porteurs de ces Traits", texte: { regime: 'technique' } }, reperage: { label: "Test qui le repère" }, embusqueSaufTalent: { label: "embusqué, sauf aux yeux des porteurs de ce Talent" }, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, ...META_D_OBJET_AU_CHOIX, cibleObjet: { label: 'un objet de la cible', hint: 'Vide : la cible elle-même' },
  }),
  /** Lu par `apercoit` et `vapeursPercees` (`engine/perception.ts`). VDM 04 l.447 ; VDM 08 l.259-272 ; MDG 06 l.261 ; DPG 34 l.183 */
  percer: nommerChamps(z.strictObject({
    op: z.literal('percer'),
    quoi: listeSansCle(z.array(enumNomme({ invisible: 'les corps invisibles', illusion: 'les illusions', fumee: 'le brouillard, la brume et la fumée', vapeurMagique: 'toute vapeur, magique comprise', tenebres: 'l’obscurité magique' })).min(1)),
    groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    /** Les porteurs de ces Traits, avec ceux de `groupes`. CRB 072 l.37 */
    traits: refs('trait', { min: 1 }).optional(),
    test: testDeReperageSchema.optional(),
  }), { op: { label: "opération" }, quoi: { label: "voit à travers" }, groupes: { label: "seulement ces Groupes", texte: { regime: 'technique' } }, traits: { label: "seulement les porteurs de ces Traits", texte: { regime: 'technique' } }, test: { label: "au prix d’un Test" } }),
  /** Le geste d'inspecter un être en vue par les sens magiques, lu par `gestesDuSensDeLaMagie` (`engine/gesteOffert.ts`) : `test` réussi, le premier
   *  de `champs` se dit, les suivants dès `seuil` DR ; un seul essai par être et par heure. LDB 46 l.5-15 ; LDB 10 l.917-923 ; ISS 14 l.43 */
  sensDeLaMagie: nommerChamps(z.strictObject({
    op: z.literal('sensDeLaMagie'),
    champs: listeSansCle(z.array(champsRevelesSchema).min(1)),
    ventsDeMagie: refs('domain', { min: 1 }).optional(),
    test: testDeReperageSchema,
    seuil: z.number().int().positive().optional(),
    cout: coutDuGesteOffertSchema.optional(),
  }).refine((o) => (o.seuil !== undefined) === (o.champs.length > 1), { path: ['seuil'], message: 'sensDeLaMagie : `seuil` est le DR qui dit les champs après le premier.' }), {
    op: { label: "opération" }, champs: { label: "ce qui s’en dit" }, ventsDeMagie: { label: "ces Vents seulement", texte: { regime: 'technique' } }, test: { label: "Test" },
    seuil: { label: "DR qui dit la suite" }, cout: { label: "part du tour", hint: "Vide : l’Action" },
  }),
  /** Lu par `yeuxDe` et, pour la zone du Sort, par `zonesVues` (`noyau/visionState.ts`). VDM 11 l.523-533 ; LDB 42 l.150-157, l.217-228 ; HEPG 45 l.149-155 */
  regardDepuis: nommerChamps(z.strictObject({
    op: z.literal('regardDepuis'),
    corps: enumNomme({ lanceur: 'le lanceur', invocation: 'ce que le sort a invoqué', cibles: 'ceux que le sort atteint', zone: 'la zone du sort' }),
    exclusif: z.literal(true).optional(),
    viser: z.literal(true).optional(),
    durationRounds: formulaSchema.optional(),
  }).refine((o) => !o.viser || o.corps === 'zone', { path: ['viser'], message: '« viser » ouvre aux Sorts la zone du sort : écrire « corps: zone ».' }), { op: { label: "opération" }, corps: { label: "par les yeux de" }, exclusif: { label: "et plus par les siens" }, viser: { label: 'ses Sorts y visent', hint: 'Sans Ligne de Vue, dans la zone du sort' }, durationRounds: META_D_ECHEANCE.durationRounds }),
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
    qualities: listeSansCle(z.array(qualityRefSchema).min(1)),
    genre: genreDArmeSchema.optional(),
    envers: enversDuPassifDArmeSchema.optional(),
    /** DPG 21 l.91 */
    armureSiDeja: paNonMetalliquesSchema.optional(),
  }), { op: { label: "opération" }, armureSiDeja: { label: "armure ignorée en plus par l’arme qui les a déjà" }, qualities: { label: "Qualités conférées" }, genre: { label: "type d’arme", hint: "Vide : toute arme" }, envers: { label: "cible visée", hint: "Vide : toute cible" } }),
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
    /** ADE3 56 l.21 */
    enversTraits: refs('trait', { min: 1 }).optional(),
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
    enversTraits: { label: "porteurs de l’un de ces Traits", texte: { regime: "technique", usage: "références aux Traits que la cible doit porter" } },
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
    /** VDM 12 l.796, l.835, l.877 */
    flatMod: ouReserve(z.number(), INDICE_TEMPLATE).optional(),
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
    count: formulaSchema.optional(),
    parDR: formuleParDRSchema.optional(),
    max: formuleSansTirageSchema.optional(),
  }), {
    op: { label: 'opération' },
    count: { label: 'nombre', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    parDR: { label: 'par DR' },
    max: { label: 'au plus', hint: 'Borne le nombre que donnent la base et les DR', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  }), 'narrative.texte'),
  banish: nommerChamps(z.strictObject({ op: z.literal('banish'), narration: banishNarrationSchema.optional(), onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional() }), { op: { label: "opération"  }, narration: { label: "narration"  }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} } }),
  corruption: nommerChamps(z.strictObject({
    op: z.literal('corruption'),
    amount: formulaSchema,
    parDR: perSLSchema.optional(),
    align: chaosAlignSchema.optional(),
    /** La mutation qui suit ce gain est de cette nature, sans jet corps ou esprit. EDOC 13 l.469 */
    natureDeLaMutation: mutationKindSchema.optional(),
  }), { op: { label: "opération"  }, amount: { label: "quantité" }, parDR: { label: "par DR" }, align: { label: "Puissance du Chaos"  }, natureDeLaMutation: { label: "nature de la mutation qui suit" } }),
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
    niveau: exposureLevelSchema.optional(),
    nature: natureDInfluenceSchema.optional(),
    difficulty: difficultySchema.optional(),
    align: chaosAlignSchema.optional(),
    easeSteps: z.number().optional(),
    parade: paradeDeCorruptionSchema.optional(),
    /** Le Sort contient ses cibles : le Test qu'engendre leur exposition est à `difficulty`. VDM 04 l.524 */
    contenue: z.literal(true).optional(),
    /** Salzenmund 24 l.28 */
    surEchec: z.number().int().positive().optional(),
    /** La mutation que l'échec du Test de seuil impose, à la place des tables. SYL 35 l.97 */
    mutation: ref('mutation').optional(),
  }).superRefine((o, ctx) => {
    if (o.parade && Object.keys(o).length > 2) ctx.addIssue({ code: 'custom', path: ['parade'], message: '« parade » abrite des gains à venir : elle n’expose à rien et exclut les autres champs.' });
    if (o.contenue && !(o.difficulty && Object.keys(o).length === 3)) ctx.addIssue({ code: 'custom', path: ['contenue'], message: '« contenue » n’expose à rien : elle dit la seule « difficulty » du Test.' });
    // LDB 19 l.29 ; valeur maison MyEdO/game#7875
    if (!o.parade && !o.contenue && o.easeSteps === undefined) for (const champ of ['niveau', 'nature'] as const) if (!o[champ]) ctx.addIssue({ code: 'custom', path: [champ], message: `une Exposition dit « ${champ} » : ni le joueur ni le jeu n’en décident.` });
  }), { op: { label: "opération"  }, niveau: { label: "niveau"  }, nature: { label: "nature de l’Influence" }, difficulty: { label: "difficulté" }, align: { label: "Puissance du Chaos" }, easeSteps: { label: "crans de facilité" }, surEchec: { label: "Points de Corruption en plus sur un échec" }, mutation: { label: "mutation imposée au seuil" }, contenue: { label: "contient les cibles du Sort", hint: "Le Test d’exposition à ce qu’elles corrompent prend la difficulté dite" }, parade: { label: "parade des gains", hint: "Le Test que la cible fait à chaque gain de Corruption, et dont la réussite l’annule" } }),
  /** Sans `disease`, le symptôme est octroyé le temps de sa durée (`ActiveEffect.grantedSymptom`) : son entrée ne porte rien
   *  que seule une maladie compte (capacité de maladie, passif visible, cycle à jours actifs). CRB 040 l.7 ; CRB 031 l.92-94 */
  grantSymptom: declarerPayload({
    op: z.literal('grantSymptom'),
    disease: ref('maladie').optional(),
    symptom: ref('symptome'),
    gravite: symptomSeveritySchema.optional(),
    /** AU2 24 l.90 */
    sansContagion: z.literal(true).optional(),
    durationMinutes: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
  }, { sansContagion: { label: 'sans contagion' }, op: { label: "opération"  }, disease: { label: "maladie", texte: { regime: "technique"} }, symptom: { label: "symptôme" , texte: { regime: "technique"} }, gravite: { label: "gravité"  }, durationMinutes: { label: "durée en minutes", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, durationHours: { label: "durée en heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }, raffinementDeCatalogue((lire) => {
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
        ...(['contagious', 'persistentActive'] as const).filter((cap) => caps?.[cap] && !(cap === 'contagious' && o.sansContagion)),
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
    localisation: hitLocationSchema.optional(),
    unites: formulaSchema.optional(),
    unitesParDR: perSLSchema.optional(),
    /** Une perte que l'effet porte et emporte avec lui. RM 48 l.403-405 ; CRB 070 l.198 ; VDM 09 l.413 */
    passagere: z.literal(true).optional(),
    /** VDM 09 l.415 */
    durationDays: formulaSchema.optional(),
  }).refine((o) => o.durationDays === undefined || o.passagere, { path: ['durationDays'], message: '« durationDays » borne une perte passagère : écrire « passagere ».' }).refine((o) => !o.deuxJambes || o.partieDeJambe === 'jambe', {
    path: ['deuxJambes'], message: 'La perte bilatérale porte sur les jambes.',
  }), { op: { label: "opération" }, partieDeJambe: { label: 'partie perdue' }, deuxJambes: { label: 'les deux jambes' }, partieDuBras: { label: "partie du membre perdue" }, sequels: { label: "séquelles" , texte: { regime: "technique"} }, localisation: { label: "localisation"  }, unites: { label: "unités" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, unitesParDR: { label: "unités par DR" }, passagere: { label: "le temps de l’effet" }, durationDays: { label: "durée en jours", hint: "Vide : le temps de l’effet", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** MDG 13 l.682 ; LRCC 23 l.197 */
  fall: nommerChamps(z.strictObject({
    op: z.literal('fall'),
    hauteur: z.union([
      nommerChamps(z.strictObject({ table: ref(idDe('fallHeightTable', undefined, { nue: true })) }), { table: { label: "table" } }),
      nommerChamps(z.strictObject({ metres: formulaSchema, /** VDM 04 l.352 */ parDR: formuleParDRSchema.optional(), max: formuleSansTirageSchema.optional() }), { metres: { label: "mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, parDR: { label: 'mètres par DR' }, max: { label: 'au plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } }),
    ]),
  }), { op: { label: "opération" }, hauteur: { label: "hauteur" } }),
  /** `perdues` : les seules Blessures que l'Exposition de ce genre a coûtées (`blessuresDExposition`). MSRC 04 l.213. `saufLeFeu` : aucune de
   *  celles que le feu a prises (`blessuresDeFeu`). LDB 85 l.298 ; CRB 115 l.202 */
  heal: nommerChamps(z.strictObject({ op: z.literal('heal'), amount: formulaSchema, parDR: perSLSchema.optional(), perdues: genreDExpositionSchema.optional(), saufLeFeu: z.literal(true).optional() }), { op: { label: "opération"  }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, parDR: { label: "par DR" }, perdues: { label: "Blessures perdues par Exposition" }, saufLeFeu: { label: "sauf celles du feu" } }),
  /** Le héros visé guérit toutes ses Blessures par soin naturel (`applyHealWounds`). LDB 22 l.95 ; LDB 51 l.212 ;
   *  EDOC 08 l.198. `releve` : relève aussi un mort, qui porte cet effet durable le temps de la source. HEPG 42 l.19 */
  guerisonComplete: nommerChamps(z.strictObject({ op: z.literal('guerisonComplete'), releve: effetDurableSchema.optional(), ...champDuDebutDAventure }), { op: { label: "opération" }, releve: { label: "effet porté par le mort relevé" }, ...metaDuDebutDAventure }),
  wounds: nommerChamps(z.strictObject({
    op: z.literal('wounds'),
    amount: formulaSchema,
    parDR: perSLSchema.optional(),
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
    /** La touche est un Projectile magique du Sort qui joue l'op : ses Dégâts reçoivent DR et Bonus de Force Mentale, et se réduisent des PA et du BE. LDB 46 l.101 ; VDM 10 l.511 */
    projectile: z.literal(true).optional(),
    /** La perte qui mène à 0 Blessure ouvre la Blessure critique, et non la seule perte au-delà. CRB 042 l.41 */
    critiqueAZero: z.boolean().optional(),
    /** CRB 042 l.53 */
    jusquAZero: z.boolean().optional(),
    /** LDB 85 l.174 ; ADE II 04 l.366 ; HEPG 09 l.82 */
    typeDeDegats: ref('damageType').optional(),
    /** Des Dégâts qui ignorent le Bonus d'Endurance (`estUnDegat`). LDB 43 l.107, l.115 ; CRB 067 l.288 */
    enDegats: z.literal(true).optional(),
  }).refine((o) => !(o.enDegats && o.ignoreTB === false), { path: ['enDegats'], message: 'Une op qui déduit le Bonus d’Endurance est déjà un Dégât.' })
    .refine((o) => [o.localisationAuHasard, o.localisation, o.apFrom].filter((x) => x !== undefined).length <= 1, { path: ['localisation'], message: 'Une seule Localisation : nommée, tirée au hasard, ou celle dont on lit les PA.' })
    .refine((o) => !o.projectile || [o.weaponHit, o.apFrom, o.parDR, o.min, o.extraAP, o.critiqueAZero, o.jusquAZero, o.typeDeDegats, o.enDegats].every((x) => x === undefined), { path: ['projectile'], message: 'Un Projectile magique ne porte que ses Dégâts, ce qu’il ignore, sa Localisation et ses Groupes.' }), { op: { label: "opération"  }, amount: { label: "quantité" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, parDR: { label: "par DR" }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} }, ignoreTB: { label: "ignore le Bonus d’Endurance" }, ignoreAP: { label: "ignore les PA" }, bypassArmour: { label: "armure percée" }, apFrom: { label: "PA lus à" }, localisation: { label: "Localisation touchée" }, localisationAuHasard: { label: "Localisation tirée au hasard" }, min: { label: "minimum" }, extraAP: { label: "PA additionnels" }, weaponHit: { label: "coup d’arme" }, projectile: { label: "Projectile magique", hint: "DR et Bonus de Force Mentale s’ajoutent aux Dégâts, que l’Endurance et les PA réduisent" }, critiqueAZero: { label: "Critique dès 0 Blessure", hint: "La perte qui mène à 0 Blessure ouvre la Blessure critique" }, jusquAZero: { label: "s’arrête à 0 Blessure" }, typeDeDegats: { label: "Type de Dégâts", hint: "L’armure qui résiste à ce Type ou l’atténue en tient compte" }, enDegats: { label: "Dégâts qui ignorent le BE", hint: "Un Martyr les reçoit à la place de la cible" } }),
  ap: nommerChamps(z.strictObject({
    op: z.literal('ap'),
    localisation: hitLocationSchema.optional(),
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
  }).refine(uneSeuleEcheance, ECHEANCE_UNIQUE).refine((o) => !o.surLArmure || o.localisation === undefined, { path: ['surLArmure'], message: 'Les PA de l’armure portée vont à toutes ses Localisations.' }), { ...META_D_ECHEANCE, op: { label: "opération"  }, surLArmure: { label: "à l’armure portée" }, localisation: { label: "localisation"  }, amount: { label: "PA (±)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, noDeviation: { label: "sans déviation" }, matiere: { label: 'contre une arme de cette matière' }, attackType: { label: "contre les attaques" }, nonCumules: { label: "non cumulés aux PA portés", hint: "Le plus haut des deux vaut à chaque Localisation" } }),
  /** CRB 071 l.408 */
  retirerLIvresse: nommerChamps(z.strictObject({ op: z.literal('retirerLIvresse') }), { op: { label: "opération" } }),
  /** `penitenceAchevee` — une Pénitence que la cible achève (`acheverUnePenitence`). LDB 40 l.75-85, l.97 */
  penitenceAchevee: nommerChamps(z.strictObject({ op: z.literal('penitenceAchevee') }), { op: { label: "opération" } }),
  /** `augmentationsPerdues` — toutes les Augmentations de la cible en `skill`. LDB 40 l.85 */
  augmentationsPerdues: nommerChamps(z.strictObject({ op: z.literal('augmentationsPerdues'), skill: ref('skill') }), { op: { label: "opération" }, skill: { label: "Compétence" } }),
  /** `difficulteEnversLesFideles` — passif : tout Test du porteur envers un fidèle de son dieu a cette Difficulté, sans rien
   *  qui l'améliore (`difficulteEnversLesFideles`, `engine/magic.ts`). LDB 40 l.83, l.85 */
  difficulteEnversLesFideles: nommerChamps(z.strictObject({ op: z.literal('difficulteEnversLesFideles'), difficulty: difficultySchema }), { op: { label: "opération" }, difficulty: { label: "Difficulté" } }),
  sinMod: nommerChamps(z.strictObject({ op: z.literal('sinMod'), amount: z.number() }), { op: { label: "opération"  }, amount: { label: "Points de Péché (±)" } }),
  gainResource: nommerChamps(z.strictObject({
    op: z.literal('gainResource'),
    resource: reserveVarieeSchema,
    amount: z.number(),
    parDR: perSLSchema.optional(),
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
  }), { op: { label: "opération"  }, resource: { label: "ressource" }, amount: { label: "points" }, parDR: { label: "par DR" }, temporary: { label: "le temps du Sort" }, jusquAuDebutDuProchainTour: { label: "jusqu’au début de son prochain Tour" }, finDeRencontre: { label: "jusqu’à la fin de la rencontre" }, ...metaDuDebutDAventure }),
  sbBonus: nommerChamps(z.strictObject({ op: z.literal('sbBonus'), amount: z.number() }), { op: { label: "opération"  }, amount: { label: "Bonus de Force (±)" } }),
  /** `subi` : la fraction ne porte que sur les déplacements qu'on lui impose, poussée, traction ou téléportation ; 0 : rien ne le déplace
   *  (`echelleDesDeplacementsSubis`). VDM 08 l.532 ; VDM 11 l.446 */
  moveScale: nommerChamps(z.strictObject({ op: z.literal('moveScale'), num: z.number().min(0), den: z.number().min(1), subi: z.literal(true).optional(), durationRounds: formulaSchema.optional(), jusquALaFinDuTourDuPorteur: z.literal(true).optional() }), { op: { label: "opération"  }, num: { label: "numérateur" }, den: { label: "dénominateur" }, subi: { label: 'déplacements subis', hint: 'Coché : les seuls déplacements qu’on lui impose' }, durationRounds: { label: 'durée en Rounds', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, jusquALaFinDuTourDuPorteur: { label: 'jusqu’à la fin du Tour du porteur' } }),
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
    value: z.number().int().positive().optional(),
  }), { value: { label: "valeur au Test d’attaque", hint: "Celle que le porteur compte au moins ; absente : la sienne" }, op: { label: "opération"  }, label: { label: "libellé" , texte: { regime: "designation"} }, damage: { label: "dégâts" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, plusBF: { label: "ajouter le Bonus de Force" }, bare: { label: "à mains nues" }, qualities: { label: "qualités" , texte: { regime: "technique"} }, attackKind: { label: "type d’attaque" }, subType: { label: "sous-type" , texte: { regime: "technique"} } }),
  /** `feu` : ISS 12 l.10-28 ; `perceLesTenebres` : VDM 07 l.354-367 */
  light: nommerChamps(z.strictObject({ op: z.literal('light'), radiusM: formuleSansTirageSchema, durationRounds: formulaSchema.optional(), dirigee: z.literal(true).optional(), feu: z.literal(true).optional(), abritee: z.literal(true).optional(), perceLesTenebres: z.literal(true).optional(), tone: ref('lightTone').optional() }), { op: { label: "opération"  }, durationRounds: { label: 'durée (Rounds)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, feu: { label: "flamme nue", hint: "Le vent et les sorts l’éteignent" }, abritee: { label: "flamme abritée", hint: "Celle d’une lanterne, hors du vent" }, perceLesTenebres: { label: "perce les ténèbres", hint: "Aucune zone de ténèbres n’obscurcit son rayon" }, radiusM: { label: "rayon (m)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, dirigee: { label: "lumière dirigée", hint: "Elle n’éblouit pas son porteur" }, tone: { label: "ton" , texte: { regime: "technique"} } }),
  /** `altitude` — passif : le porteur se tient à `m` mètres au-dessus du sol (`placeCombatant`), ou à la hauteur du lanceur (`comme`). VDM 06 l.391 ; VDM 04 l.329 */
  altitude: nommerChamps(z.strictObject({ op: z.literal('altitude'), m: formulaSchema.optional(), comme: enumNomme({ lanceur: 'le lanceur' }).optional() })
    .refine((o) => (o.m === undefined) !== (o.comme === undefined), { path: ['m'], message: 'altitude : une hauteur « m », ou « comme » qui.' }), { op: { label: "opération" }, comme: { label: "à la hauteur de" }, m: { label: "hauteur (m)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** `visionNocturne` — passif : sous une lumière non nulle, le porteur voit clairement à `porteeM` mètres et étend de
   *  `extensionM` mètres le rayon de toute source de lumière, répété par Niveau ; `facteur` multiplie ce que ses autres
   *  sources lui en donnent. `LDB 11 l.176` ; `CRB 021 l.432` ; MSRC 17 l.149 */
  visionNocturne: nommerChamps(z.strictObject({ op: z.literal('visionNocturne'), rangeM: z.number().min(0).optional(), extensionM: z.number().min(0).optional(), facteur: z.number().int().min(2).optional() })
    .refine((o) => (o.facteur === undefined ? o.rangeM !== undefined && o.extensionM !== undefined : o.rangeM === undefined && o.extensionM === undefined), { path: ['facteur'], message: 'visionNocturne : une portée et une extension, ou un `facteur` seul.' }), { facteur: { label: 'portées multipliées par', hint: 'Sans portée à soi : multiplie la Vision nocturne déjà possédée' }, op: { label: "opération" }, rangeM: { label: "portée claire (m)" }, extensionM: { label: "extension des lumières (m)" } }),
  /** `visionLointaine` : passif, le porteur voit jusqu'à `porteeM` mètres sous une lumière ambiante pleine (`spectateurDe`).
   *  MDG 06 l.265 ; DPG 34 l.195 */
  visionLointaine: nommerChamps(z.strictObject({ op: z.literal('visionLointaine'), rangeM: z.number().min(1) }), { op: { label: "opération" }, rangeM: { label: "portée (m)" } }),
  /** `traverserLesObstacles` : passif, à la Marche, le porteur passe les obstacles solides (`moveEnv`). DPG 34 l.255 */
  traverserLesObstacles: nommerChamps(z.strictObject({ op: z.literal('traverserLesObstacles') }), { op: { label: "opération" } }),
  /** `ralentitLAssaut` : passif, qui Charge le porteur perd `metres` mètres de Course (`budgetDeCharge`). DPG 34 l.325 */
  ralentitLAssaut: nommerChamps(z.strictObject({ op: z.literal('ralentitLAssaut'), metres: z.number().min(1) }), { op: { label: "opération" }, metres: { label: "distance ôtée (m)" } }),
  /** `invisibleJusquAuTir` : passif d'une pièce, invisible à ses ennemis jusqu'à son tir (`pieceInvisible`). DPG 34 l.425 */
  invisibleJusquAuTir: nommerChamps(z.strictObject({ op: z.literal('invisibleJusquAuTir') }), { op: { label: "opération" } }),
  /** `testInterdit` : passif, le porteur ne peut tenter aucun Test de `skill` (`peutTenter`). DPG 34 l.301 ; DSLF 019 l.19 */
  testInterdit: nommerChamps(z.strictObject({ op: z.literal('testInterdit'), skill: refOuSpec('skill'), ...CHAMPS_D_ECHEANCE }), { op: { label: "opération" }, skill: { label: "Compétence" }, ...META_D_ECHEANCE }),
  /** `serrureDuGraveur` : passif, la clé d'une serrure n'y fait rien pour le porteur, que seul le graveur de la rune ouvre à volonté
   *  (`noyau/monde/moyensDOuverture.ts`). DPG 34 l.301 */
  serrureDuGraveur: nommerChamps(z.strictObject({ op: z.literal('serrureDuGraveur') }), { op: { label: "opération" } }),
  /** `demasquerLeFaux` : passif, le porteur reconnaît la marchandise altérée et la fausse monnaie (`demasqueLeFaux`) ; `procede` : il apprend
   *  aussi le Sort de l'illusion qu'il perce (`direLesProcedes`). DPG 34 l.189 */
  demasquerLeFaux: nommerChamps(z.strictObject({ op: z.literal('demasquerLeFaux'), procede: z.literal(true).optional() }), { op: { label: "opération" }, procede: { label: "dit le procédé de l’illusion percée" } }),
  /** `chatieLesProfanateurs` : passif, le porteur qui dépouille un mort ou lance un Sort du Domaine `domaine` prend l'État
   *  `etat` (`chatierLeProfanateur`). DPG 34 l.313 */
  chatieLesProfanateurs: nommerChamps(z.strictObject({ op: z.literal('chatieLesProfanateurs'), etat: refDEtatSchema, domain: ref('domain') }), { op: { label: "opération" }, etat: { label: "État" }, domain: { label: "Domaine" } }),
  /** `maximum` : la cible perd autant de Blessures maximum que l'auteur en gagne. TOS 28 l.172 */
  lifeSteal: nommerChamps(z.strictObject({ op: z.literal('lifeSteal'), num: z.number().min(1), den: z.number().min(1), round: arrondiSchema.optional(), maximum: z.literal(true).optional() }), { maximum: { label: 'prend aussi le maximum' }, op: { label: "opération"  }, num: { label: "numérateur" }, den: { label: "dénominateur" }, round: { label: "arrondi" } }),
  /** `auChoix` : le cap se choisit au lancer, ou à la pose de l'effet déclenché ; `auChoixAChaqueFois` : quand l'op se joue, ou la
   *  cible reste sur place. LDB 47 l.479 ; VDM 06 l.427 ; VDM 07 l.478, l.504 ; HEPG 42 l.137 ; TOS 28 l.107 */
  push: nommerChamps(z.strictObject({
    op: z.literal('push'),
    metres: formulaSchema,
    parDR: formuleParDRSchema.optional(),
    /** `lanceur` : vers l'auteur ; `auHasard` : un cap tiré ; `versLePlusProche` : vers le personnage le plus proche ;
     *  `courant` : celui de la zone où se tient la cible (`BattleZone.courant`). VDM 11 l.273-274 ; ADE II 08 l.319 */
    direction: z.union([directionDePousseeSchema, dir8Schema]).optional(),
    /** Un adversaire au contact du décor poussé le retient par un Test de cette Caractéristique, opposé à la Force Mentale du lanceur.
     *  LDB 47 l.400 ; CRB 070 l.541 */
    retenuPar: charKeySchema.optional(),
    decor: z.string().min(1).optional(),
    /** Emporté jusqu'au plus proche sol de ce terrain, `meters` au-delà de son bord. HCVM p.503 */
    versTerrain: ref('terrain').optional(),
    /** CRB 070 l.559 */
    renverse: z.literal(true).optional(),
    impact: nommerChamps(z.strictObject({
      damage: z.union([z.literal('distance'), formulaSchema]),
      personnages: z.literal(true).optional(),
      /** VDM 11 l.273 */
      attaque: z.literal(true).optional(),
    }), { damage: { label: "Dégâts", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire, ou la distance parcourue" } }, personnages: { label: "contre un personnage" }, attaque: { label: "attaque le personnage heurté" } }).optional(),
  }), { op: { label: "opération"  }, metres: { label: "distance (m)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, parDR: { label: "par DR" }, direction: { label: "direction" }, retenuPar: { label: "retenu à la", hint: "Le Test d’un adversaire au contact du décor, opposé à la Force Mentale" }, decor: { label: "décor désigné", texte: { regime: "technique" } }, versTerrain: { label: 'emporté dans ce terrain', hint: 'La distance se compte depuis le bord du terrain' }, renverse: { label: 'renverse qui il heurte', hint: 'De sa Taille ou moins : À Terre, sans Dégâts' }, impact: { label: "impact" } }),
  /** LDB 47 l.340 ; CRB 070 l.467 */
  chain: nommerChamps(z.strictObject({
    op: z.literal('chain'),
    when: z.lazy(() => conditionSurLaVue('Rebond')),
    maxBounces: formuleSansTirageSchema,
    hopM: formuleSansTirageSchema,
    dansLaPortee: z.literal(true).optional(),
    /** LDB 48 l.43 */
    enLigne: z.literal(true).optional(),
    degatsParSaut: z.number().int().optional(),
    ciblesParDR: perSLSchema.optional(),
  }), { op: { label: "opération"  }, when: { label: "rebondit si", hint: "Lue sur la cible qui vient d’être touchée" }, dansLaPortee: { label: "dans la portée du Sort", hint: "La cible du rebond est aussi à la portée initiale du Sort, depuis le lanceur" }, enLigne: { label: "en ligne droite", hint: "La touche suivante est la cible d’après sur la ligne du lanceur à la première, sans minimum de Blessures" }, degatsParSaut: { label: "Dégâts par saut", hint: "Ce que chaque saut ajoute aux Dégâts du précédent" }, ciblesParDR: { label: "rebonds en plus, par DR" }, maxBounces: { label: "rebonds max" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, hopM: { label: "saut (m)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  armourPierce: nommerChamps(z.strictObject({ op: z.literal('armourPierce'), amount: z.number().min(0), bypass: z.union([armourBypassSchema, paNonMetalliquesSchema]).optional(), /** ACE 05 l.708 */ ignoreBE: z.literal(true).optional() }), { op: { label: "opération"  }, amount: { label: "PA retirés" }, bypass: { label: "armure ignorée" }, ignoreBE: { label: "Bonus d’Endurance ignoré" } }),
  condition: nommerChamps(z.strictObject({
    op: z.literal('condition'),
    id: refDEtatSchema,
    value: formulaSchema.optional(),
    valueParDR: perSLSchema.optional(),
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
    difficulty: difficultySchema.optional(),
    argDifficulty: z.boolean().optional(),
    /** La partie de la coque que ces pions touchent. MDG 13 l.586 */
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
    /** VDM 02 l.579 */
    malgreLImmunite: z.literal(true).optional(),
    /** ADE3 12 l.35 ; Lustria 88 l.17 */
    ...champDuDebutDAventure,
  }).superRefine(refusDeLaPoseDEtat), { op: { label: "opération"  }, ...metaDuDebutDAventure, id: { label: "État" }, emplacement: { label: "partie de la coque" }, value: { label: "pions" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, valueParDR: { label: "pions par DR" }, vapeur: { label: "par une vapeur magique" }, perRound: { label: "chaque Round" }, durationRounds: { label: 'durée en Rounds', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationMinutes: { label: 'durée en minutes', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationHours: { label: 'durée en heures', texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, jusquALAube: { label: 'jusqu’à l’aube' }, finDeRencontre: { label: "jusqu’à la fin de la rencontre" }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} }, onlyIfCondition: { label: "si la cible porte" }, unlessCondition: { label: "sauf si la cible porte" }, escapeStrength: { label: "Force d’évasion" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, escapeThreshold: { label: "DR d’évasion" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, entangleOnFail: { label: "aggravé sur échec" }, struggleDamage: { label: "dégâts de lutte" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, difficulty: { label: "difficulté d’élimination" }, argDifficulty: { label: "difficulté de l’argument" }, pionDistinct: { label: "verrou ou échéance du seul pion posé" }, uniqueParSource: { label: 'un seul à la fois de la même source' }, deverrouillerSeulement: { label: "déverrouiller sans retirer" }, lockedUntil: { label: "verrouillé tant que" }, resolveWindow: { label: "fenêtre de Détermination" }, unlockBy: { label: "retiré seulement par" }, grapple: { label: "Empoignade" }, carried: { label: "porté par l’effet" }, sansSuite: { label: "sa fin ne laisse pas de suite" }, malgreLImmunite: { label: "même qui y est immunisé" } }),
  removeCondition: nommerChamps(z.strictObject({
    op: z.literal('removeCondition'),
    id: refDEtatSchema.optional(),
    value: formulaSchema.optional(),
    valueParDR: perSLSchema.optional(),
    all: z.boolean().optional(),
    /** Chaque pion retiré devient un pion de cet État. RM 48 l.285-287 */
    devient: refDEtatSchema.optional(),
    /** CRB 066 l.183 */
    sauf: refs('etat', { min: 1 }).optional(),
    /** Les seuls pions que ces symptômes ont posés, quel qu'en soit l'État. AU2 24 l.90 */
    desSymptomes: refs('symptome', { min: 1 }).optional(),
    /** Retire aussi les pions sous verrou : l'acte que nomme le verrou est ce Test, ou le verrou cède. CRB 065 l.56 ; LDB 40 l.69 */
    verrouCompris: z.literal(true).optional(),
    /** Rompt la prise qui lie la cible à l'auteur ; l'État part de qui n'a plus d'autre prise. LDB 14 l.161 ; VDM 10 l.335 */
    grapple: z.literal(true).optional(),
    /** LDB 22 l.95 */
    ...champDuDebutDAventure,
  }), { op: { label: "opération"  }, ...metaDuDebutDAventure, id: { label: "État" }, value: { label: "pions" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, valueParDR: { label: "pions par DR" }, all: { label: "tous les pions" }, devient: { label: "devient l’État" }, sauf: { label: 'États épargnés', texte: { regime: 'technique' } }, desSymptomes: { label: 'États de ces symptômes', texte: { regime: 'technique' } }, verrouCompris: { label: "verrou compris" }, grapple: { label: "lâche prise" } }),
  /** Sans `table`, la nature se tire d'abord au tableau de l'espèce de la cible (`tableDeMutationTiree`). LDB 19 l.76-83 ; EDOC 13 l.430 */
  rollMutation: nommerChamps(z.strictObject({ op: z.literal('rollMutation'), table: ref('mutationTable').optional(), duration: z.literal('permanent').optional(), horsCompte: z.literal(true).optional() }), { horsCompte: { label: 'hors compte', hint: 'Ses effets jouent, sans être une Mutation pour aucune règle' }, op: { label: "opération"  }, table: { label: "table de Corruption", hint: 'Absente : corps ou esprit, tiré selon l’espèce', texte: { regime: "technique"} }, duration: { label: "permanente" } }),
  /** `money` — mouvement de la bourse PERSONNELLE de la cible. La charge porte son NOM (`montant`),
   *  comme toute autre action du vocabulaire (`px.amount`, `givePossession.ref`) : elle n'est jamais
   *  étalée parmi les clés de l'op (garde `src/data/monnaie-forme-unique.test.ts`, sonde A). La seule
   *  dénomination chiffrable est `brass`, l'unité de compte de `engine/money.ts`. `groupe` en fait une op du MONDE
   *  (`estOpDeLaBourseDuGroupe`) : champ réservé, admis par `REGIMES_DU_MONDE`. */
  money: declarerPayload({ op: z.literal('money'), montant: montantSchema, diceParDR: perSLSchema.optional(), groupe: reserve(z.union([z.literal(true), porteeDeCotisationSchema]).optional()), jusquAuTerme: z.literal(true).optional(), ...champDuDebutDAventure }, { op: { label: "opération"  }, montant: { label: "montant" }, diceParDR: { label: 'dés par DR' }, jusquAuTerme: { label: 'reprise au terme de la Durée' }, groupe: { label: "bourse du groupe" }, ...metaDuDebutDAventure }),
  /** `px` — PX crédités aux héros visés, la moitié à leurs Hommes de main (op du monde, `crediterLesPx` du noyau).
   *  CRB 047 l.9 ; LDB 51 l.232-249 ; CRB 076 l.127-138 ; PDT 13 l.5 ; LDB 75 l.11 */
  px: nommerChamps(z.strictObject({ op: z.literal('px'), amount: formulaSchema }), { op: { label: "opération" }, amount: { label: "PX" , texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** CRB 047 l.41 */
  rabaisDIntermede: nommerChamps(z.strictObject({ op: z.literal('rabaisDIntermede') }), { op: { label: "opération" } }),
  /** `encGarde` : l'Encombrement total que le porteur garde quand il abandonne ses objets les plus lourds
   *  (`objetsADelester`, `engine/items/inventaire.ts`) ; `objet`, l'instance désignée, dont une unité part ;
   *  `cibleObjet`, tous les objets détruits d'un coup, hors l'armure portée. `encMax` : le tirage ne
   *  porte que sur les objets de cet Encombrement au plus. `aLaTire` : tiré des poches (`objetsDesPoches`), et reçu par
   *  l'auteur au lieu d'être perdu. TT 11 l.248 ; CRB 047 l.69 ; Lustria 83 l.120 ; VDM 05 l.424 ; SYL 09 l.143 ; VDM 11 l.507 */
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
    /** En métal, il gagne ce Défaut au lieu d'être perdu. DSLF 113 l.23 */
    enMetal: ref('quality').optional(),
  }).refine((o) => (o.tirage === 'moinsPrecieux') === (o.valeurMin !== undefined), { path: ['valeurMin'], message: '`valeurMin` va avec le tirage `moinsPrecieux`, et lui seul.' })
    .refine((o) => !o.aLaTire || (!o.magiques && ['auChoix', 'designe'].includes(o.tirage)), { path: ['aLaTire'], message: '`aLaTire` va avec les tirages `auChoix` et `designe`, sans `magiques`.' })
    .refine((o) => (o.tirage === 'designe') === (o.objet !== undefined), { path: ['objet'], message: '`objet` va avec le tirage `designe`, et lui seul.' })
    .refine((o) => o.cibleObjet === undefined || o.tirage === 'vise', { path: ['cibleObjet'], message: '`cibleObjet` va avec le tirage `vise`, et lui seul.' })
    .refine((o) => o.enEtat === undefined || (o.tirage === 'vise' && !o.cibleObjet), { path: ['enEtat'], message: '`enEtat` va avec le tirage `vise`, sans `cibleObjet`.' })
    .refine((o) => !o.gardes || (o.tirage === 'auHasard' && !o.magiques), { path: ['gardes'], message: '`gardes` va avec le tirage `auHasard`, sans `magiques`.' })
    .refine((o) => !o.magiques || ['plusPrecieux', 'auHasard', 'auChoix'].includes(o.tirage), { path: ['magiques'], message: '`magiques` borne les seuls tirages `plusPrecieux`, `auHasard` et `auChoix`.' })
    .refine((o) => (o.tirage === 'plusLourds') === (o.encGarde !== undefined), { path: ['encGarde'], message: '`encGarde` va avec le tirage `plusLourds`, et lui seul.' })
    .refine((o) => o.encMax === undefined || o.tirage === 'auHasard', { path: ['encMax'], message: '`encMax` va avec le tirage `auHasard`, et lui seul.' })
    .refine((o) => o.enMetal === undefined || (o.tirage === 'auHasard' && !o.magiques && !o.gardes), { path: ['enMetal'], message: '`enMetal` va avec le tirage `auHasard`, sans `magiques` ni `gardes`.' })
    .refine((o) => (o.tirage === 'reclames') === (o.peuple !== undefined), { path: ['peuple'], message: '`peuple` va avec le tirage `reclames`, et lui seul.' }),
  { op: { label: "opération" }, tirage: { label: "objet perdu" }, encGarde: { label: "Encombrement gardé" }, encMax: { label: "Encombrement maximal de l’objet" }, enMetal: { label: "Défaut gagné s’il est en métal", hint: "Il n’est alors pas perdu", texte: { regime: "technique" } }, enEtat: { label: "s’il est déjà" }, peuple: { label: "peuple qui réclame" }, magiques: { label: 'parmi ses objets magiques' }, gardes: { label: 'parmi ses objets gardés hors du monde' }, valeurMin: { label: 'valeur minimale (sous de cuivre)' }, aLaTire: { label: 'volé dans ses poches', hint: 'Ni en main ni revêtu, sa bourse comprise ; l’auteur le reçoit' }, objet: { label: 'instance désignée', texte: { regime: 'technique' } }, cibleObjet: { label: 'tous ceux que ce filtre retient', hint: 'Vide : l’objet que vise le Sort ; l’armure portée est épargnée' } }),
  /** `poserDesQualites` — les Qualités posées sur l'objet en jeu (`OpsCtx.objet`), l'argument de la seule Qualité posé
   *  (`arg`) ou TIRÉ (`cible`, une pose par tirage, comme `grantTrait.cible`) ; ou, sous `auChoix`, celle de cette polarité
   *  que le porteur choisit parmi celles d'un ouvrage d'Artisanat (`qualitesDArtisanat`) qu'il n'a pas, ou la part d'une
   *  malédiction qui va à l'objet (`partsAuChoix`) ; `retire` passe avant la pose. `enMunitions` : sur
   *  `nombre` munitions neuves de la première sorte qui charge cet objet, s'il en est une.
   *  ADE II 04 l.109, l.113, l.118-133, l.150-183, l.250 ; VDM 02 l.410, l.700-714 */
  poserDesQualites: nommerChamps(affinerAvecCatalogues(z.strictObject({
    op: z.literal('poserDesQualites'),
    qualities: listeSansCle(z.array(qualityRefSchema).min(1)).optional(),
    target: tirageDeCibleSchema.optional(),
    auChoix: z.union([variante('Un Atout ou un Défaut d’ouvrage', polariteSchema), variante('Une part d’une malédiction', partDeMaledictionSchema)]).optional(),
    /** VDM 02 l.700-714 */
    retire: nommerChamps(z.strictObject({ malediction: z.literal(true).optional(), qualities: refs('quality', { min: 1 }).optional() }), { malediction: { label: 'tout Bienfait et tout Méfait' }, qualities: { label: 'Qualités retirées', texte: { regime: 'technique' } } }).optional(),
    /** DPG 33 l.49 */
    defaut: z.literal('latent').optional(),
    jours: formulaSchema.optional(),
    enMunitions: nommerChamps(z.strictObject({ count: formulaSchema, objets: refs('trapping', { min: 1 }) }), { count: { label: "nombre", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, objets: { label: "munitions", texte: { regime: "technique" } } }).optional(),
  })
    .refine((o) => (o.retire && o.auChoix === undefined) || (o.qualities === undefined) !== (o.auChoix === undefined), { message: 'poserDesQualites : exactement l’une de `qualites` ou `auChoix`, ou un retrait.' }), (lire) => {
    const { specAuCatalogue } = lire.specialisations('quality');
    const cat = lire.catalogueLu('quality', 'obsessions.json', 'tables.json');
    return ({ qualities: qualites, target: cible }, ctx) => {
      if (!cible) return;
      const [q, ...autres] = qualites ?? [];
      if (!q || autres.length || q.arg !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['target'], message: 'La Cible tirée est l’argument d’une seule Qualité, posée sans argument.' });
        return;
      }
      const refuse = groupeTirableRefuse(cible.table.id, q.id, specAuCatalogue, cat());
      if (refuse) ctx.addIssue({ code: 'custom', path: ['target'], message: `Qualité « ${q.id} » : la table de Cibles « ${cible.table.id} » tire un Groupe absent de sa source d’arguments (« ${refuse} »…).` });
    };
  }), { op: { label: "opération" }, qualities: { label: "Qualités posées" }, target: { label: "Cible tirée" }, auChoix: { label: "Qualité au choix" }, retire: { label: "Qualités retirées d’abord", hint: "Celles posées ensuite le sont si elles vont à l’objet" }, defaut: { label: "défaut de la rune posée" }, enMunitions: { label: "en munitions" }, jours: { label: "durée en jours", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** `revelerLeDefaut` — l'issue du défaut caché de la rune (`OpsCtx.source`) qu'a l'objet en jeu (`OpsCtx.objet`). DPG 33 l.51-60 */
  revelerLeDefaut: nommerChamps(z.strictObject({ op: z.literal('revelerLeDefaut'), issue: issueDeDefautSchema }), { op: { label: "opération" }, issue: { label: "issue du défaut" } }),
  /** `taillerLObjet` — la Taille pour laquelle est fait l'objet en jeu (`OpsCtx.objet`), ou chaque armure du porteur qui
   *  n'est pas à la sienne (`armures`). ADE II 04 l.306, l.322-337 */
  taillerLObjet: nommerChamps(z.strictObject({ op: z.literal('taillerLObjet'), pour: sizeCategorySchema.optional(), armures: z.literal(true).optional(), remove: refs('quality', { min: 1 }).optional() }), {
    op: { label: "opération" }, pour: { label: "Taille", hint: "Absente : celle du porteur" }, armures: { label: "ses armures", hint: "Chaque armure du porteur qui n’est pas à sa Taille, au lieu de l’objet en jeu" }, remove: { label: "Qualités retirées", texte: { regime: "technique" } },
  }),
  /** `confisquer` — la bourse de la cible et son objet le plus précieux, ou tout ce qu'elle possède (`tout`) ;
   *  `magiquesParPenitence` : ses objets magiques sont retenus (`ActiveEffect.objetsRetenus`), un rendu par Pénitence achevée.
   *  DSLF 085 l.9 ; DSLF 090 l.33 ; LDB 40 l.78 */
  confisquer: nommerChamps(z.strictObject({ op: z.literal('confisquer'), tout: z.literal(true).optional(), magiquesParPenitence: z.literal(true).optional() })
    .refine((o) => !o.magiquesParPenitence || !!o.tout, { path: ['magiquesParPenitence'], message: '`magiquesParPenitence` rend ce que `tout` a pris.' }),
  { op: { label: "opération" }, tout: { label: "tous ses biens" }, magiquesParPenitence: { label: "un objet magique rendu par Pénitence" } }),
  /** `ecouler` — l'objet `objet` de la cible (`ItemInstance.uid`), que la composition de l'Activité écrit
   *  (`flowDeLActivite`), part contre `pct` pour cent de sa valeur (`valeurDeLObjet`). `clientele` : des seuls objets qui
   *  ont la leur, là où le lieu compte au moins cette Taille, à la Difficulté qu'elle dit. DSLF 040 l.11 ; VDM 03 l.681-705 */
  ecouler: declarerPayload({ op: z.literal('ecouler'), pct: formulaSchema, clientele: settlementSchema.optional(), objet: reserve(z.string().optional()) }, { op: { label: "opération" }, clientele: { label: "à sa clientèle", hint: "Dès cette Taille du lieu" }, pct: { label: "part de la valeur (%)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, objet: { label: "objet", texte: { regime: "technique" } } }),
  /** `dette` — la cible doit `montant` sous de cuivre : sa bourse en paie ce qu'elle peut, le reste lui est réclamé à la
   *  clôture de chaque intermède (`ActiveEffect.dette`, `devisDeCloture`). DSLF 040 l.19 */
  dette: nommerChamps(z.strictObject({ op: z.literal('dette'), montant: formulaSchema }), { op: { label: "opération" }, montant: { label: "montant (sous de cuivre)", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** `identiteDEmprunt` — le Statut `statut` de l'identité que choisit la composition de l'Activité, qui l'écrit avec la
   *  région où elle s'établit (`flowDeLActivite`) : le porteur peut le compter aux Tests sociaux (`identitesDEmprunt`,
   *  `engine/social.ts`). DSLF 040 l.29 ; LDB 10 l.568-570 */
  identiteDEmprunt: declarerPayload({ op: z.literal('identiteDEmprunt'), statut: reserve(statutSchema.optional()), region: reserve(idDeRegionSchema.optional()), pourLaProchaineAventure: champsDuModExecute.pourLaProchaineAventure }, { op: { label: "opération" }, statut: { label: "Statut de l’identité" }, region: { label: "région", texte: { regime: "technique" } }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Ops du MONDE de la JUSTICE (`OPS_DE_LA_JUSTICE`, `engine/famillesDOps.ts`), jouées sur chaque héros visé
   *  (`noyau/justiceFlow.ts`). `delit` — il répond d'un délit de cette gravité (`Combatant.casier`), le pire gardé ;
   *  `flagrant`, commis au grand jour ; `contrebande`, de contrebande (`avecLeDelit`). DSLF 084 l.37-41 ; DSLF 090 ; MyEdO/game#7473 */
  delit: nommerChamps(z.strictObject({ op: z.literal('delit'), gravite: graviteSchema.optional(), flagrant: z.literal(true).optional(), contrebande: z.literal(true).optional() }), { op: { label: "opération" }, gravite: { label: "gravité" }, flagrant: { label: "au grand jour" }, contrebande: { label: "de contrebande" } }),
  /** `delitSolde` — il ne répond plus de son délit, à l'`issue` dite : `coupable`, compté à ses condamnations ;
   *  `acquitte`, nul lieu ne le tient plus hors la loi ; `meconnu`, il en répond sans avoir été reconnu. DSLF 022 l.48 ; DSLF 085 l.11 ; DSLF 088 l.19 ; DSLF 097 l.9 */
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
  /** `leverDesCompagnies` — op du MONDE : `count` compagnies de la faction `faction`, plus son échelle `countParDR`, levées au
   *  réglage du tour de campagne (`ReglageDuTour.levees`), sous leur plafond ; cachées, à l'entour du lieu du héros visé.
   *  Rien sans levée de cette faction. DSLF 104 l.69 ; MyEdO/game#7467 */
  leverDesCompagnies: nommerChamps(z.strictObject({ op: z.literal('leverDesCompagnies'), faction: ref('faction'), count: z.number().int().min(1), countParDR: perSLSchema.optional() }), { op: { label: "opération" }, faction: { label: "faction" }, count: { label: "nombre" }, countParDR: { label: "nombre par DR" } }),
  /** Ops du MONDE des CONTACTS (`OPS_DES_CONTACTS`, `engine/famillesDOps.ts`), jouées sur chaque héros visé
   *  (`noyau/contacts.ts`). `etablirUnContact` — il établit un Contact de chaque sorte de `sortes` là où il se trouve, ses
   *  qualités tirées, ou resserre d'un cran la relation de celui qu'il y a ; la composition d'une Activité n'en garde
   *  qu'une (`flowDeLActivite`). DSLF 050 l.5-11 ; DSLF 052 l.7-9 */
  etablirUnContact: nommerChamps(z.strictObject({ op: z.literal('etablirUnContact'), sortes: refs('contact', { min: 1 }) }), { op: { label: "opération" }, sortes: { label: "sortes", texte: { regime: "technique" } } }),
  /** Ops du MONDE des AMBITIONS (`OPS_DES_AMBITIONS`, `engine/famillesDOps.ts`), jouées sur chaque héros visé
   *  (`noyau/effets/`). `accorderUneAmbition` — le porteur que font les sortes `sortes` du héros reçoit une place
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
  rangeeDeTable: nommerChamps(z.strictObject({ op: z.literal('rangeeDeTable'), table: ref('table', undefined, 'parValeur'), value: z.number().int().min(1) }), { op: { label: "opération" }, table: { label: "table", texte: { regime: "technique" } }, value: { label: "valeur lue" } }),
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
  /** Ops du MONDE des LIEUX (`OPS_DES_LIEUX`, `engine/famillesDOps.ts`), jouées au lieu où se tient le groupe ; refusées sans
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
  lotsIllicites: nommerChamps(z.strictObject({ op: z.literal('lotsIllicites'), devenir: enumNomme({ saisis: 'Saisis', enRegle: 'Mis en règle' }) }), { op: { label: "opération" }, devenir: { label: "sort" } }),
  /** `jungleQuiAvance` — les Déforestations dues au lieu du groupe avant toute Construction (`EtatDeJeu.jungle`) portées à
   *  `deforestations`. Lustria 87 l.91 */
  jungleQuiAvance: nommerChamps(z.strictObject({ op: z.literal('jungleQuiAvance'), deforestations: z.number().int().min(1) }), { op: { label: "opération" }, deforestations: { label: "Déforestations dues" } }),
  /** `defricher` — une Déforestation due de moins au lieu du groupe (`EtatDeJeu.jungle`). Lustria 87 l.91 */
  defricher: nommerChamps(z.strictObject({ op: z.literal('defricher') }), { op: { label: "opération" } }),
  /** `tirageCommun` — op du MONDE : une rangée de la table `table` tirée UNE fois (dé à la porte), ses ops jouées sur
   *  chaque porteur du groupe, cible `porteurs`, ou jouée pour le seul héros que nomme `cible` (`noyau/opsDuMonde.ts`) ;
   *  sans `table`, la table des Événements de ce héros (`tableDuHeros`). Lustria 87 l.51 ; ADE3 18 l.31 ; DSLF 060 l.27 */
  tirageCommun: nommerChamps(z.strictObject({ op: z.literal('tirageCommun'), table: ref('table', undefined, 'tiree').optional(), target: enumNomme({ heros: 'le héros visé', autreHeros: 'un autre héros, tiré au dé' }).optional(), mod: z.number().int().optional(), drAjoute: enumNomme({ negatif: 'l’ampleur d’un DR négatif' }).optional() }).refine((o) => o.table || o.target, { path: ['table'], message: 'tirageCommun : sans `table`, `cible` nomme le héros dont la table des Événements se tire.' }), { op: { label: "opération" }, table: { label: "table", hint: "Absente : la table des Événements du héros visé", texte: { regime: "technique" } }, target: { label: "cible" }, mod: { label: "modificateur du dé" }, drAjoute: { label: "DR ajouté au dé" } }),
  /** Ops du MONDE de la tenue (`OPS_DE_LA_TENUE`, `engine/famillesDOps.ts`) : jouées sur la carte et les attitudes de l'état
   *  (`noyau/tenueFlow.ts`). MSRC 13 l.185 ; #5473 */
  changerDeTenant: nommerChamps(z.strictObject({ op: z.literal('changerDeTenant'), lieu: refDeLieuSchema, tenant: tenantDesigneSchema.nullable() }), { op: { label: "opération" }, lieu: { label: "lieu" }, tenant: { label: "tenant" } }),
  presenceDeFaction: nommerChamps(z.strictObject({ op: z.literal('presenceDeFaction'), lieu: refDeLieuSchema, faction: ref('faction'), presente: z.boolean() }), { op: { label: "opération" }, lieu: { label: "lieu" }, faction: { label: "faction" }, presente: { label: "présente" } }),
  poserAttitude: nommerChamps(z.strictObject({ op: z.literal('poserAttitude'), faction: ref('faction'), relation: relationSchema }), { op: { label: "opération" }, faction: { label: "faction" }, relation: { label: "relation" } }),
  /** La faction de la compagnie `compagnie` (absente : la compagnie du groupe) ; `null` : elle quitte la sienne. #5474 ;
   *  #5753 */
  changerDeFaction: nommerChamps(z.strictObject({ op: z.literal('changerDeFaction'), compagnie: compagnieDeLaPartieSchema.optional(), faction: ref('faction').nullable() }), { op: { label: "opération" }, compagnie: { label: "compagnie" }, faction: { label: "faction" } }),
  /** Op du MONDE du déplacement (`estOpDeDeplacement`, `engine/famillesDOps.ts`) : la position de la compagnie `compagnie`
   *  (absente : la compagnie du groupe), `null` hors des lieux (`noyau/lieuFlow.ts`). #5474 ; #5753 */
  deplacerCompagnie: nommerChamps(z.strictObject({ op: z.literal('deplacerCompagnie'), compagnie: compagnieDeLaPartieSchema.optional(), vers: z.union([refDeLieuSchema, nommerNoeud(z.literal(ARG_TEMPLATE), { label: 'le lieu choisi au lancer' })]).nullable() }), { op: { label: "opération" }, compagnie: { label: "compagnie" }, vers: { label: "vers" } }),
  // Ops d'INTERMÈDE (`OPS_D_INTERMEDE`, `engine/famillesDOps.ts`) : jouées sur l'état de l'intermède en cours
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
  /** `skills` : les seuls héros dont une Compétence de gain en est. LSS 41 l.97 */
  revenusDIntermede: nommerChamps(z.strictObject({ op: z.literal('revenusDIntermede'), pct: z.number().int().optional(), standing: z.number().int().optional(), meilleurDeDeux: z.literal(true).optional(), activitesComptees: refs('activity', { min: 1 }).optional(), classes: refs('classe', { min: 1 }).optional(), carrieres: refs('career', { min: 1 }).optional(), skills: refs('skill', { min: 1 }).optional(), groupe: z.literal(true).optional(), fois: z.number().int().min(1).optional(), fausseMonnaie: z.literal(true).optional(), ...champsDeLaPorteeDeLEntreprise })
    .refine((v) => !v.fois || (v.investisseurs && !v.pourLaProchaineAventure), { path: ['fois'], message: '`fois` compte les Revenus de tous les investisseurs (`investisseurs`), sans autre échéance.' })
    .refine((v) => v.pct !== undefined || v.standing !== undefined || v.meilleurDeDeux || v.activitesComptees !== undefined, { message: 'revenusDIntermede VIDE : nommer « pct » (variation du gain), « standing » (Standing compté au gain), « meilleurDeDeux » (deux tirages, le plus haut) ou « activitesComptees » (Activités que les Revenus valent aussi).' })
    .superRefine(porteeDeLEntrepriseJugee), { op: { label: "opération" }, pct: { label: "variation des Revenus (%)" }, standing: { label: "Standing ajouté au calcul du gain" }, meilleurDeDeux: { label: "deux tirages, le plus haut gardé" }, activitesComptees: { label: "Activités que les Revenus valent aussi", texte: { regime: "technique" } }, classes: { label: "Classes visées", texte: { regime: "technique" } }, carrieres: { label: "Carrières visées", texte: { regime: "technique" } }, skills: { label: "Compétences de gain visées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" }, fois: { label: "les prochains Revenus, au nombre de" }, fausseMonnaie: { label: "due à la fausse monnaie" }, ...metaDeLaPorteeDeLEntreprise }),
  /** `uneFois` : les Revenus par une Source de l'Entreprise refusés après le premier pris cet interlude
   *  (`refusDeRevenus`) ; `horsCarrieres` et `horsActivites`, les carrières et les Activités à Revenus laissées libres ;
   *  `auLieu` : tenu par le héros dans la ville où il se tient, au-delà de l'intermède, jusqu'à ses Revenus dans une autre
   *  (`Combatant.revenusInterditsAux`).
   *  ADE3 12 l.39 ; LSS 41 l.9, l.33 ; Salzenmund 71 l.96 */
  revenusInterdits: nommerChamps(z.strictObject({ op: z.literal('revenusInterdits'), classes: refs('classe', { min: 1 }).optional(), horsCarrieres: refs('career', { min: 1 }).optional(), horsActivites: refs('activity', { min: 1 }).optional(), groupe: z.literal(true).optional(), once: z.literal(true).optional(), auLieu: z.literal(true).optional(), ...champsDeLaPorteeDeLEntreprise })
    .refine((v) => !v.once || v.parLEntreprise, { path: ['once'], message: '`uneFois` exige `parLEntreprise`.' })
    .refine((v) => !v.auLieu || !(v.classes || v.horsCarrieres || v.horsActivites || v.groupe || v.parLEntreprise), { path: ['auLieu'], message: '`auLieu` vise le héros seul : ni `classes`, ni `horsCarrieres`, ni `horsActivites`, ni `groupe`, ni `parLEntreprise`.' })
    .superRefine(porteeDeLEntrepriseJugee), { op: { label: "opération" }, classes: { label: "Classes visées", texte: { regime: "technique" } }, horsCarrieres: { label: "Carrières épargnées", texte: { regime: "technique" } }, horsActivites: { label: "Activités épargnées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" }, once: { label: "après un premier pris" }, auLieu: { label: "dans la ville où il se tient" }, ...metaDeLaPorteeDeLEntreprise }),
  /** Les Revenus que le héros visé doit prendre pendant la période, s'il le peut, par une Source de son Entreprise à
   *  `parLEntreprise` ; à `toutes`, chacune des Activités qui lui restent (`obligationDeRevenus`). ADE3 09 l.31, l.55 ;
   *  ADE3 11 l.29 ; LSS 41 l.9 */
  revenusObliges: nommerChamps(z.strictObject({ op: z.literal('revenusObliges'), classes: refs('classe', { min: 1 }).optional(), groupe: z.literal(true).optional(), parLEntreprise: z.literal(true).optional(), toutes: z.literal(true).optional() }), { op: { label: "opération" }, classes: { label: "Classes visées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" }, parLEntreprise: { label: "par une Source de son Entreprise" }, toutes: { label: "toutes ses Activités" } }),
  /** Aucun créancier ne finance le développement d'une Entreprise pendant la période (`refusDuFinancement`). ADE3 09 l.51 */
  financementInterdit: nommerChamps(z.strictObject({ op: z.literal('financementInterdit'), groupe: z.literal(true).optional() }), { op: { label: "opération" }, groupe: { label: "tout le groupe" } }),
  /** Ops de PÉRIODE DE L'ENTREPRISE (`OPS_DE_PERIODE_DE_L_ENTREPRISE`, `engine/famillesDOps.ts`) : posées sur l'Entreprise du héros
   *  visé (`Entreprise.periode`). Tous les avantages de son niveau suivant, sans en changer l'intérêt (`niveauxDe`).
   *  ADE3 09 l.115 */
  niveauProvisoire: nommerChamps(z.strictObject({ op: z.literal('niveauProvisoire'), ...champsDuModExecuteDeRevenus }), { op: { label: "opération" }, pourLaProchaineAventure: { label: "pour la prochaine aventure" } }),
  /** Aucun intérêt dû par l'Entreprise à la clôture de la période (`interetDu`). ADE3 09 l.135 */
  interetOffert: nommerChamps(z.strictObject({ op: z.literal('interetOffert') }), { op: { label: "opération" } }),
  depotsDIntermede: nommerChamps(z.strictObject({ op: z.literal('depotsDIntermede'), pct: z.number().int(), groupe: z.literal(true).optional(), fausseMonnaie: z.literal(true).optional() }), { op: { label: "opération" }, pct: { label: "variation des sommes déposées (%)" }, groupe: { label: "tout le groupe" }, fausseMonnaie: { label: "due à la fausse monnaie" } }),
  /** Op de la BÊTE (`OPS_DE_LA_BETE`, `engine/famillesDOps.ts`) : `issue`, ce que devient la bête sur un Échec, `deces` la cause d'une bête `morte` ; `skill` sans
   *  Spécialisation prend celle de la bête (`specialisationDeLaBete`) ; `convalescence`, une Réussite laisse la bête au
   *  lieu du groupe, rendue à l'intermède suivant (`rendreLesBetesGueries`). LDB 22 l.24, l.103 ; LDB 09 l.200 ; LSS 41 l.45 */
  incidentDeBete: nommerChamps(z.strictObject({
    op: z.literal('incidentDeBete'),
    target: enumNomme({ monture: 'monture', animal: 'animal possédé' }),
    ...sujetDuJetSchema.pick({ skill: true }).required().shape,
    difficulty: difficultySchema,
    issue: enumNomme({ perdue: 'perdue', morte: 'morte' }),
    deces: enumNomme({ maladie: 'maladie' }).optional(),
    convalescence: z.literal(true).optional(),
  }).refine((o) => (o.issue === 'morte') === (o.deces !== undefined), { path: ['deces'], message: 'incidentDeBete : une bête « morte » dit la cause de sa mort (`deces`), une bête perdue n’en a pas.' }), { op: { label: "opération" }, target: { label: "bête visée" }, skill: { label: "Compétence du Test" }, difficulty: { label: "Difficulté" }, issue: { label: "issue sur un Échec" }, deces: { label: "cause de la mort sur un Échec" }, convalescence: { label: "gardée au lieu jusqu’à l’intermède suivant" } }),
  /** Op de la BÊTE (`OPS_DE_LA_BETE`, `engine/famillesDOps.ts`) : la séquelle `incident` posée sur la bête liée, sans Test du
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
    encMax: formuleSansTirageSchema.optional(), rangeM: formuleSansTirageSchema.optional(), ...CHAMPS_D_OBJET_AU_CHOIX,
  }).refine((o) => (o.de === 'sol' ? o.rangeM !== undefined && o.encMax !== undefined && !o.cibleObjet : o.encMax === undefined && (o.de === 'cible' || o.rangeM === undefined)), { path: ['de'], message: 'prendreEnMain : `sol` exige `porteeM` et `encMax` ; `cible` admet `porteeM`, et borne l’objet par `cibleObjet`.' }), {
    op: { label: "opération" }, de: { label: 'pris parmi', hint: 'Vide : ses propres possessions' }, encMax: { label: 'Encombrement soulevé', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    rangeM: { label: 'portée (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, ...META_D_OBJET_AU_CHOIX,
  }),
  /** L'état (`ItemInstance.etat`) de l'objet en jeu (`OpsCtx.objet`), ou de ceux que `cibleObjet` retient chez la cible : `nombre` unités au
   *  plus, tout le lot sans lui. Un état passager (`etats-d-objet.json`) vaut la durée du contexte ; les autres restent. LDB 47 l.97 ; ISS 14 l.19 ; RM 48 l.119, l.179 ; VDM 10 l.458 ; ADE3 64 l.11 */
  poserLEtatDeLObjet: nommerChamps(z.strictObject({
    op: z.literal('poserLEtatDeLObjet'), etat: ref('etatDObjet'), esprit: ref(ouReserve(idDe('creature'), ARG_TEMPLATE)).optional(), count: formulaSchema.optional(), ...CHAMPS_D_OBJET_AU_CHOIX,
  }), {
    op: { label: "opération" }, etat: { label: "état" }, esprit: { label: "esprit lié", hint: "Celui qui habite l’objet" }, count: { label: "unités", hint: "Vide : tout le lot", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, ...META_D_OBJET_AU_CHOIX,
  }),
  /** L'objet en jeu (`OpsCtx.objet`), ou ceux que `cibleObjet` retient chez la cible, change de nature ou de nombre : une unité du lot
   *  devient `objet`, ou la fiche `matierePremiere` au poids et au prix de l'objet fondu ; `memeObjet` multiplie tout le lot par
   *  `count` ; `matiere` en fait sa version métallique (`enVersionMetallique`) pour la durée du contexte, son origine gardée (`WeaponEnchant.origine`). ISS 10 l.31-35 ; LDB 47 l.230 ; CRB 071 l.444 ; VDM 05 l.327 ; ISS 11 l.45 ; ADE3 64 l.11 */
  transformerLObjet: nommerChamps(z.strictObject({
    op: z.literal('transformerLObjet'),
    en: z.union([
      variante('Un autre objet', nommerChamps(z.strictObject({ objet: ref('trapping') }), { objet: { label: "objet", texte: { regime: "technique" } } })),
      variante('Une matière première', nommerChamps(z.strictObject({ matierePremiere: ref('trapping') }), { matierePremiere: { label: "matière première", texte: { regime: "technique" } } })),
      variante('Le même objet, en nombre', nommerChamps(z.strictObject({ memeObjet: z.literal(true) }), { memeObjet: { label: "le même objet" } })),
      variante('Sa version métallique, le temps du Sort', nommerChamps(z.strictObject({ matiere: enumNomme({ metal: 'métal' }) }), { matiere: { label: "matière" } })),
    ]),
    count: formulaSchema.optional(), ...CHAMPS_D_OBJET_AU_CHOIX,
  }), {
    op: { label: "opération" }, en: { label: "devient" }, count: { label: "quantité", hint: "Vide : autant", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, ...META_D_OBJET_AU_CHOIX,
  }),
  /** La cible fait un bruit fort : crochet `onBruit` (`crochetDuBruit`). LDB 48 l.219 */
  bruit: nommerChamps(z.strictObject({ op: z.literal('bruit') }), { op: { label: 'opération' } }),
  /** Allume ou éteint les feux du décor (`props.light.feu`) des cases du sort, sinon de son point ou de la case de la cible
   *  (`noyau/feuDuDecor.ts`) ; `max` : ceux dont la lumière porte à ce rayon au plus ; `portes` : les flammes nues tenues aussi, et avec `abritees` celles des lanternes (VDM 08 l.147) ;
   *  `inextinguible` : le feu qui brûle est tenu pour la durée du sort (`BattleZone.feuTenu`), ou s'éteint même tenu ;
   *  `consumer` : les Influences corruptrices d'Exposition `influence` au plus brûlent, portées, posées ou de la scène.
   *  LDB 48 l.296 ; VDM 10 l.255-263, l.414-426 ; ISS 12 l.10-28 */
  feuDuDecor: nommerChamps(z.strictObject({
    op: z.literal('feuDuDecor'),
    geste: enumNomme({ allumer: 'allumer', eteindre: 'éteindre', consumer: 'consumer la corruption' }),
    influence: exposureLevelSchema.optional(),
    max: z.number().min(1).optional(),
    portes: z.literal(true).optional(),
    abritees: z.literal(true).optional(),
    inextinguible: z.literal(true).optional(),
  }).refine((o) => !o.portes || o.geste === 'eteindre', { path: ['portes'], message: '« portes » éteint les feux que l’on porte : écrire « geste: eteindre ».' })
    .refine((o) => !o.abritees || o.portes, { path: ['abritees'], message: '« abritees » s’ajoute à « portes ».' })
    .refine((o) => (o.influence !== undefined) === (o.geste === 'consumer') && (o.geste !== 'consumer' || (o.max === undefined && !o.inextinguible)), { path: ['influence'], message: '« influence » et « geste: consumer » vont ensemble, sans « max » ni « inextinguible ».' }), { op: { label: "opération" }, geste: { label: "geste" }, influence: { label: "Influence corruptrice au plus", hint: "Consumer : le plus haut degré d’Exposition qui brûle" }, max: { label: "rayon de lumière au plus (m)", hint: "Vide : tous les feux" }, portes: { label: "et ceux que l’on porte" }, abritees: { label: "lanternes comprises" }, inextinguible: { label: "feu inextinguible", hint: "Allumer : le feu qui brûle est tenu le temps du sort ; éteindre : même un feu tenu" } }),
  /** Le décor visé prend `facteur` fois sa hauteur naturelle, jamais moins que la sienne (`noyau/decorAgrandi.ts`). VDM 06 l.347 */
  agrandirLeDecor: nommerChamps(z.strictObject({ op: z.literal('agrandirLeDecor'), facteur: z.number().min(1) }), { op: { label: "opération" }, facteur: { label: "fois sa hauteur naturelle" } }),
  /** La porte ou le contenant visé (`noyau/porteDuDecor.ts`) : `deverrouiller` défait `nombre` de ses verrous mis, plus `parDR`, un seul
   *  sans eux, des `genres` dits, le plus dur d'abord, et `saufMagique` laisse les magiques ; `fermer` referme la porte ouverte ; `briser` casse la Structure de `renverse` ou le décor d'`abat` le plus proche
   *  à portée de main du porteur.
   *  LDB 42 l.181 ; LDB 47 l.107, l.267 ; CRB 067 l.161 ; CRB 070 l.311-315 ; LSS 55 l.45 */
  porteDuDecor: nommerChamps(z.strictObject({
    op: z.literal('porteDuDecor'),
    geste: enumNomme({ deverrouiller: 'déverrouiller', fermer: 'fermer', briser: 'briser' }),
    renverse: refs('structure', { min: 1 }).optional(),
    abat: refs('prop', { min: 1 }).optional(),
    count: formulaSchema.optional(),
    parDR: formuleParDRSchema.optional(),
    genres: listeSansCle(z.array(verrouSchema.shape.genre).min(1)).optional(),
    saufMagique: z.literal(true).optional(),
  }).refine((o) => o.geste === 'deverrouiller' || (o.count === undefined && !o.parDR && !o.genres && !o.saufMagique), { path: ['geste'], message: '« fermer » et « briser » prennent la porte entière : retirer « count », « parDR », « genres » et « saufMagique ».' })
    .refine((o) => (o.geste === 'briser') === !!(o.renverse ?? o.abat), { path: ['geste'], message: '« briser » nomme les Structures (« renverse ») ou les décors (« abat ») qu’il brise ; lui seul en nomme.' }), {
    op: { label: "opération" }, geste: { label: "geste" }, count: { label: "verrous défaits", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, parDR: { label: "de plus par DR" }, genres: { label: "genres de verrou", hint: "Vide : tous" }, saufMagique: { label: "sauf les verrous magiques" },
    renverse: { label: "Structures brisées", texte: { regime: "technique" } }, abat: { label: "décors brisés", texte: { regime: "technique" } },
  }),
  /** Dit au siège du lanceur, ou à qui nomme `a`, un fait vrai de l'état (`revelation.ts`) : ce que `champs` nomme de la cible, d'un mort ou de l'objet visé, le
   *  secret de cet objet, ce que répond la cible ou la personne connue `connu`, présente ou non, les êtres d'un rayon et ce que `champs` dit d'eux, ses objets, ses lieux ou ses passages, un indice, le temps à venir, ou une direction ;
   *  `enVue` : les seuls êtres que voit le groupe ; `nombre` : les indices, les Traits, les jours de temps, les mois où sont tombés les morts. VDM 05 l.363 ;
   *  VDM 04 l.303, l.546 ; LDB 50 l.23 ; LDB 43 l.291 ; LDB 47 l.53, l.241-247 ; LDB 48 l.702 ; RM 48 l.315, l.345 ; ADE II 02 l.826 ; VDM 06 l.506 ;
   *  VDM 07 l.366, l.455 ; VDM 09 l.464 ; ISS 12 l.33-35 ; PDTC 27 l.303 ; DSLF 018 l.33 */
  reveler: nommerChamps(z.strictObject({
    op: z.literal('reveler'),
    quoi: enumNomme({
      personne: 'ce que cache la cible', maladies: 'ses maladies', objetsMagiques: 'ses objets magiques', parole: 'ce que dit la cible', presences: 'les êtres alentour', objet: 'l’objet visé', objets: 'les objets alentour', lieux: 'les lieux alentour', passages: 'les portes dissimulées alentour',
      indice: 'un indice inconnu', direction: 'une direction', mort: 'une mort', meteo: 'le temps à venir', tempetes: 'les tempêtes alentour',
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
    radiusM: formulaSchema.optional(),
    count: formulaSchema.optional(),
    parDR: formuleParDRSchema.optional(),
    sensMagique: z.literal(true).optional(),
    ventsDeMagie: refs('domain', { min: 1 }).optional(),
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
    exige('ventsDeMagie', [], ['personne']);
    exige('vers', ['direction']);
    exige('objet', [], ['objet', 'direction', 'objets']);
    exige('cibleObjet', ['objets']);
    exige('nature', ['lieux']);
    exige('radiusM', ['lieux', 'passages'], ['presences', 'objets', 'mort']);
    exige('parmi', [], ['presences']);
    exige('enVue', [], ['presences']);
    exige('count', ['meteo'], ['indice', 'mort', 'personne', 'objet']);
    exige('durationRounds', [], ['objets']);
    if (o.parDR && o.radiusM === undefined && o.count === undefined) ctx.addIssue({ code: 'custom', path: ['parDR'], message: 'reveler : `parDR` accroît `radiusM` ou `count` : écrire l’un ou l’autre.' });
    const sujet = o.quoi === 'mort' || o.quoi === 'objet' ? o.quoi : undefined;
    if (o.champs?.some((c) => SUJET_DU_CHAMP[c] !== sujet)) ctx.addIssue({ code: 'custom', path: ['champs'], message: 'reveler : la cause, la date et l’espèce se disent d’une `mort`, le danger et la fabrication d’un `objet`, les autres champs d’une `personne`.' });
    if ((o.vers === 'objetPerdu') !== (o.quoi === 'direction' && o.objet !== undefined)) ctx.addIssue({ code: 'custom', path: ['objet'], message: 'reveler : la direction d’un `objetPerdu` nomme l’`objet`, et aucune autre.' });
    if (o.quoi === 'personne' && o.count !== undefined && !o.champs?.includes('traits')) ctx.addIssue({ code: 'custom', path: ['count'], message: 'reveler : le `nombre` dit d’une `personne` compte ses `traits`.' });
    if (o.quoi === 'objet' && o.count !== undefined && !o.champs) ctx.addIssue({ code: 'custom', path: ['count'], message: 'reveler : le `nombre` dit d’un `objet` compte ce que ses `champs` en disent.' });
    if (o.quoi === 'mort' && o.count !== undefined && o.radiusM === undefined) ctx.addIssue({ code: 'custom', path: ['count'], message: 'reveler : les mois d’une `mort` bornent celles d’un rayon : écrire `radiusM`.' });
  }), {
    op: { label: "opération" }, quoi: { label: "révèle" }, champs: { label: "ce qui s’en dit" }, a: { label: "dit à", hint: "Vide : au lanceur" }, vers: { label: "vers" },
    objet: { label: "objet désigné", hint: "Vide : celui que vise le sort, ou tous les objets cherchés", texte: { regime: "technique" } }, connu: { label: "personne connue désignée", hint: "Vide : la cible", texte: { regime: "technique" } }, cibleObjet: { label: "objets cherchés" }, nature: { label: "nature des lieux" },
    parmi: { label: "seulement si", hint: "Jugée sur chaque être du rayon" }, enVue: { label: "seulement en vue du groupe" },
    parDR: { label: "par DR", hint: "Accroît le rayon, à défaut le nombre ; d’une mort, les mois" },
    sensMagique: { label: "par les sens magiques", hint: "Rien ne se dit d’un être qui leur semble ordinaire" }, ventsDeMagie: { label: "ces Vents seulement", texte: { regime: "technique" } },
    radiusM: { label: "rayon en mètres", hint: "Êtres et objets, absent : celui de la Zone d’Effet du sort", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    count: { label: "nombre", hint: "Indices, absent : un seul ; Traits ou dangers, absent : tous ; aucun à zéro ; jours de temps à venir ; mois où sont tombés les morts", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    durationRounds: META_D_ECHEANCE.durationRounds,
  }),
  /** Le parent visé consent à l'union : au second consentement du même lancer, le couple conçoit un enfant s'il le peut
   *  (`noyau/enfants.ts`). LDB 43 l.50 ; CRB 067 l.258 */
  concevoir: nommerChamps(z.strictObject({ op: z.literal('concevoir') }), { op: { label: "opération" } }),
  /** L'état posé au lieu du groupe (`EtatDeJeu.etatsPosesDesLieux`), que lisent les récoltes, l'eau et la table des auberges (`noyau/etatsPosesDesLieux.ts`),
   *  jusqu'à la fin de la `n`-ième saison qui suit celle du jour, ou `n` jours ou années plus loin. RM 48 l.67 ; LDB 48 l.712 ; LDB 49 l.20 ; CRB 072 l.91 ; ADE3 64 l.21 */
  poserLEtatDuLieu: nommerChamps(z.strictObject({
    op: z.literal('poserLEtatDuLieu'), etatDuLieu: etatPoseAuLieuSchema,
    duration: nommerChamps(z.strictObject({ n: formulaSchema, unite: enumNomme({ jours: 'jours', saisons: 'saisons', annees: 'années' }) }), { n: { label: "nombre", hint: "En saisons, 0 : jusqu’à la fin de la saison en cours", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, unite: { label: "unité" } }),
  }), { op: { label: "opération" }, etatDuLieu: { label: "état" }, duration: { label: "durée" } }),
  /** L'objet en jeu (`OpsCtx.objet`), à défaut un objet que choisit le héros visé à l'intermède (`choixDUnObjet`,
   *  `noyau/opsDIntermede.ts`) : endommagé ou détruit, il est remis en état ; sinon il gagne `quality`, ou l'Indice
   *  qu'elle nomme. LSS 41 l.113 ; VDM 05 l.501 ; ISS 09 l.47 */
  reparerUnObjet: nommerChamps(z.strictObject({ op: z.literal('reparerUnObjet'), quality: qualityRefSchema.optional() }), { op: { label: "opération" }, quality: { label: "qualité gagnée par un objet intact" } }),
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
  /** Sans `activites`, toute Activité ; `pctDuTuteur` sans `skills` ni `talents`, tout tuteur ; `pctDuCout`, la
   *  dépense de la Réputation (`coutDeReputation`). CRB 046 l.13, l.29 ; LDB 22 l.16, l.99, l.111, l.135 ; DSLF 060 l.35-39 ;
   *  MyEdO/game#7489 */
  modificateurDActivite: nommerChamps(z.strictObject({
    op: z.literal('modificateurDActivite'),
    activites: refs('activity', { min: 1 }).optional(),
    mod: z.number().int().optional(),
    dr: z.number().int().optional(),
    pctDuTuteur: z.number().int().optional(),
    pctDuCout: z.number().int().optional(),
    skills: refs('skill', { min: 1 }).optional(),
    talents: refs('talent', { min: 1 }).optional(),
    classes: refs('classe', { min: 1 }).optional(),
    /** CRB 046 l.21 : l'Activité ne demande pas l'expert qu'elle exige (`ActivityDef.expert`). */
    sansExpert: z.literal(true).optional(),
    /** L'Activité se prend sans sa Classe : ni refus (`classGate`), ni Difficulté qu'elle durcit. DSLF 060 l.37 */
    sansMalusDeClasse: z.literal(true).optional(),
    /** Un maître accueille l'artisan à son atelier (`atelierAccessible`). DPG 33 l.7 */
    atelierOffert: z.literal(true).optional(),
    /** Consommé par la première Activité prise qu'il touche. DSLF 060 l.37, l.39 */
    once: z.literal(true).optional(),
    groupe: z.literal(true).optional(),
  }).refine((v) => v.mod !== undefined || v.dr !== undefined || v.pctDuTuteur !== undefined || v.pctDuCout !== undefined || v.sansExpert !== undefined || v.sansMalusDeClasse !== undefined || v.atelierOffert !== undefined, { message: 'modificateurDActivite VIDE : nommer « mod » (au Test), « dr » (DR du Test), « pctDuTuteur » (prix du tuteur), « pctDuCout » (dépense de la Réputation), « sansExpert » (expert non exigé), « sansMalusDeClasse » (Classe non exigée) ou « atelierOffert » (atelier d’un maître).' }),
  { op: { label: "opération" }, activites: { label: "Activités visées", hint: "Absentes : toute Activité", texte: { regime: "technique" } }, mod: { label: "modificateur des Tests" }, dr: { label: "DR ajoutés aux Tests" }, pctDuTuteur: { label: "variation du prix du tuteur (%)" }, pctDuCout: { label: "variation de la dépense de Réputation (%)" }, sansExpert: { label: "sans l’expert exigé" }, sansMalusDeClasse: { label: "sans la Classe exigée" }, atelierOffert: { label: "à l’atelier d’un maître" }, once: { label: "une seule fois" }, skills: { label: "Compétences du tuteur", texte: { regime: "technique" } }, talents: { label: "Talents du tuteur", texte: { regime: "technique" } }, classes: { label: "Classes visées", texte: { regime: "technique" } }, groupe: { label: "tout le groupe" } }),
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
  /** Le groupe tombe dans l'embuscade de la route du trajet terrestre en cours (`MapRouteTrace.ambush`), que tend la `bande`
   *  nommée, ses hommes sous leurs gabarits. EDOC 08 l.227 ; DSLF 113 l.27, l.36-37 */
  embuscadeDeRoute: nommerChamps(z.strictObject({
    op: z.literal('embuscadeDeRoute'), surpris: z.boolean(),
    bande: listeSansCle(z.array(ref('creature', { count: nommerNoeud(z.lazy(() => formulaSchema), { nom: 'effectif' }), gabarits: nommerNoeud(listeSansCle(z.array(ref('gabaritDeCreature')).min(1)).optional(), { nom: 'gabarits' }) })).min(1)).optional(),
  }), { op: { label: "opération" }, surpris: { label: "groupe surpris" }, bande: { label: "bande", hint: "Vide : ceux que tirent les dangers de la route" } }),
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
  /** Une bête qui accompagne les voyageurs du porteur, tirée au dé du monde, contracte la maladie `disease` ; celle qui l'a déjà
   *  en meurt. DSLF 113 l.22 */
  maladieDeBete: nommerChamps(z.strictObject({ op: z.literal('maladieDeBete'), disease: ref('maladie') }), { op: { label: "opération" }, disease: { label: "maladie", texte: { regime: "technique" } } }),
  /** La bête en fuite est retrouvée. EDOC 08 l.233 */
  montureRetrouvee: nommerChamps(z.strictObject({ op: z.literal('montureRetrouvee') }), { op: { label: "opération" } }),
  /** La bête en fuite est perdue. EDOC 08 l.233 */
  monturePerdue: nommerChamps(z.strictObject({ op: z.literal('monturePerdue') }), { op: { label: "opération" } }),
  /** Le héros visé fait un Test d'Exposition sous la Météo de l'Étape terrestre en cours. EDOC 08 l.90, l.233 ; LDB 18 l.326-334 */
  testDExposition: nommerChamps(z.strictObject({ op: z.literal('testDExposition') }), { op: { label: "opération" } }),
  /** Le héros visé suffoque sous l'eau tant que l'État `etat` l'y tient, et lutte Round après Round. LDB 18 l.344-346 ; SYL 09 l.145 */
  noyade: nommerChamps(z.strictObject({ op: z.literal('noyade'), etat: refDEtatSchema }), { op: { label: "opération" }, etat: { label: "État qui retient" } }),

  failliteBancaire: nommerChamps(z.strictObject({ op: z.literal('failliteBancaire') }), { op: { label: "opération" } }),
  /** Une Faveur de niveau `niveau` que sa rangée vaut au héros visé : due AU héros, ou PAR lui (`sens: 'due'`), au lieu
   *  où se tient le groupe ; `mecene` : due par lui au mécène de ce lieu, qu'elle lui donne (`EtatDeJeu.mecenes`), sans
   *  rien poser hors d'un lieu ou au lieu qui en a déjà un ; `envers` : due par lui à un membre de cette carrière. LDB 22 l.12 ;
   *  LDB 23 l.100 ; CRB 047 l.85 ; CRB 048 l.123 ; Lustria 86 l.38 ; Lustria 87 l.31 */
  faveurAcquise: nommerChamps(z.strictObject({ op: z.literal('faveurAcquise'), niveau: favorLevelSchema, sens: z.literal('due').optional(), mecene: z.literal(true).optional(), envers: ref('career').optional() })
    .refine((o) => !o.mecene || o.sens === 'due', { message: 'faveurAcquise : la Faveur du mécène est due par le héros (`sens: due`).' })
    .refine((o) => !o.envers || (o.sens === 'due' && !o.mecene), { message: 'faveurAcquise : la Faveur envers une carrière est due par le héros (`sens: due`), jamais au mécène.' }),
  { op: { label: "opération" }, niveau: { label: "niveau de la Faveur" }, sens: { label: "due par le héros" }, mecene: { label: "au mécène du lieu" }, envers: { label: "à un membre de la carrière" } }),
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
   *  du Bestiaire porté au `niveau` de sa `carriere` (`porterAuParcours`). `qualities` : celles que la commande ajoute aux
   *  capacités choisies ; `ouvrage` : la Possession, le Sort ou le Groupe choisi et toutes ses Qualités, que pose la composition de l'Activité
   *  (`flowDeLActivite`). ADE II 04 l.58, l.79, l.83 */
  commanderUnOuvrage: nommerChamps(z.strictObject({
    op: z.literal('commanderUnOuvrage'),
    facteurDeDelai: z.number().int().min(1),
    artisans: nommerChamps(z.strictObject({ savant: executantSchema, artisan: executantSchema }), { savant: { label: "qui tient le Savoir (Magie)" }, artisan: { label: "qui tient le Métier" } }),
    qualities: listeSansCle(z.array(qualityRefSchema).min(1)).optional(),
    ouvrage: refOuSpec('trapping', { qualities: nommerNoeud(listeSansCle(z.array(qualityRefSchema).min(1)), { nom: 'Qualités' }) }).optional(),
  }).refine((o) => (o.qualities === undefined) !== (o.ouvrage === undefined), { message: 'commanderUnOuvrage : exactement l’une de `qualites` (en donnée) ou `ouvrage` (posé par la composition).' }),
  { op: { label: "opération" }, facteurDeDelai: { label: "multiple du temps de création" }, artisans: { label: "artisans" }, qualities: { label: "Qualités ajoutées aux capacités" }, ouvrage: { label: "ouvrage commandé" } }),
  /** Le héros visé rembourse `montant` sous de cuivre de la dette de son Entreprise, que la composition de l'Activité pose
   *  (`flowDeLActivite`) et que sa prise a payé : la dette diminuée, effacée soldée, le remboursement investi
   *  (`entrepriseRemboursee`). ADE3 07 l.15 ; ADE3 12 l.19 */
  rembourser: nommerChamps(z.strictObject({ op: z.literal('rembourser'), montant: z.number().int().min(1).optional() }), { op: { label: "opération" }, montant: { label: "montant (sous de cuivre)" } }),
  /** Ops de l'ENTREPRISE (`OPS_DE_L_ENTREPRISE`, `engine/famillesDOps.ts`) : jouées sur l'Entreprise de chaque héros visé
   *  (`entrepriseDuHeros`). L'intérêt suivant de sa dette multiplié par `facteur` jusqu'au premier payé. ADE3 07 l.27 */
  interetMajore: nommerChamps(z.strictObject({ op: z.literal('interetMajore'), facteur: z.number().int().min(2) }), { op: { label: "opération" }, facteur: { label: "facteur" } }),
  /** L'Entreprise saisie par son créancier : son établissement retiré, sa dette éteinte avec elle. ADE3 07 l.29 */
  entrepriseSaisie: nommerChamps(z.strictObject({ op: z.literal('entrepriseSaisie') }), { op: { label: "opération" } }),
  /** Une Faveur de niveau `niveau` due au créancier de la dette de l'Entreprise (`accorderLaFaveur`). ADE3 07 l.27-29 */
  faveurAuCreancier: nommerChamps(z.strictObject({ op: z.literal('faveurAuCreancier'), niveau: favorLevelSchema }), { op: { label: "opération" }, niveau: { label: "niveau" } }),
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
      if (o.reste !== undefined && !entreeDe('lieuxServices', o.sorte.id, cat())?.marques?.find((m) => m.id === o.marque)?.duration) ctx.addIssue({ code: 'custom', path: ['reste'], message: `« ${o.marque} » n’a pas de durée à fixer.` });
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
   *  pièces et ses gens, abîmé de la première des `qualities`, ou amélioré de la première qu'il n'a pas ; ou un acquis au choix
   *  du héros. ADE3 09 l.19, l.27, l.91, l.131 */
  bienDeLEntreprise: nommerChamps(z.strictObject({
    op: z.literal('bienDeLEntreprise'),
    geste: enumNomme({ voler: 'le plus cher volé', degrader: 'un bien ou un des gens abîmé', ameliorer: 'un bien ou un des gens amélioré', acquerir: 'un bien acquis' }),
    qualities: refs('quality', { min: 1 }).optional(),
  }).refine((o) => (o.qualities !== undefined) === (o.geste === 'degrader' || o.geste === 'ameliorer'), { path: ['qualities'], message: 'bienDeLEntreprise : `qualites` se nomme pour abîmer ou améliorer, et là seulement.' }),
  { op: { label: "opération" }, geste: { label: "geste" }, qualities: { label: "Qualités", texte: { regime: "technique" } } }),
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
    moment: enumNomme({ interludeSuivant: 'à l’ouverture de l’interlude suivant', chaqueInterlude: 'à l’ouverture de chaque interlude' }).optional(),
    apres: ref('table', undefined, 'tiree').optional(),
    duTireur: z.literal(true).optional(),
  }).refine((o) => (o.moment === undefined) !== (o.apres === undefined), { message: 'suiteDEvenement : exactement l’un de `quand` et `apres`.' })
    .refine((o) => !o.duTireur || o.moment === 'interludeSuivant', { path: ['duTireur'], message: 'suiteDEvenement : `duTireur` vaut pour une suite de l’interlude suivant.' }), (lire) => {
    const catalogue = lire.catalogueLu('table');
    return (o, ctx) => refuserLaRangeeInconnue(o.rangee, catalogue(), ctx);
  }), { op: { label: "opération" }, rangee: { label: "rangée", texte: { regime: "technique" } }, moment: { label: "quand" }, apres: { label: "après chaque tirage de la table", texte: { regime: "technique" } }, duTireur: { label: "pour le seul tireur" } }),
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
  // Ops de NAVIRE (`OPS_DU_NAVIRE`, `engine/famillesDOps.ts`) : résolues sur la cible `navire` d'un EffectOp.
  /** `shipCritical` — MDG 15 l.142 ; `equipageEpargne` : MDG 15 l.49-51 */
  shipCritical: nommerChamps(z.strictObject({ op: z.literal('shipCritical'), localisation: z.union([variante('Localisation nommée', ref('localisationDeCoque')), variante('Tirée au hasard', z.literal('aleatoire'))]), rangee: nommerChamps(z.strictObject({ par: z.string(), remplace: z.string().optional() }), { par: { label: 'rangée qui joue', texte: { regime: 'technique' } }, remplace: { label: 'rangée qu’elle remplace', texte: { regime: 'technique' } } }).optional(), count: formulaSchema, equipageEpargne: z.literal(true).optional() }).refine((v) => !v.rangee || v.localisation !== 'aleatoire', { message: 'une rangée désignée se lit à une localisation nommée.' }), { op: { label: "opération"  }, localisation: { label: "localisation" }, rangee: { label: 'rangée' }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, equipageEpargne: { label: "équipage épargné" } }),
  /** `navireMod` — MDG 15 l.151, l.153, l.170, l.171 */
  navireMod: nommerChamps(z.strictObject({
    op: z.literal('navireMod'),
    m: z.number().int().optional(),
    manDR: z.number().int().optional(),
    evite: refs('seaHazard', { min: 1 }).optional(),
    intact: z.literal(true).optional(),
    jusqua: z.union([variante('Échéance de bord', enumNomme({ carenage: 'jusqu’au carénage', evenementDeBord: 'jusqu’au prochain événement de bord', duree: 'pendant la durée du Sort' })), nommerChamps(z.strictObject({ jours: formulaSchema }), { jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } })]),
  }).refine((v) => v.m !== undefined || v.manDR !== undefined || v.evite !== undefined || v.intact, { message: 'navireMod VIDE : nommer « m » (Mouvement), « manDR » (DR de Manœuvre), « evite » (périls évités) ou « intact » (rien n’y casse en route).' }).refine((v) => !(v.evite && v.jusqua === 'evenementDeBord'), { message: 'navireMod : « evite » jusqu’au prochain événement de bord ne voit aucun péril, levé avant la conséquence qui le heurte ; borner en « jours » ou au « carenage ».' }), { op: { label: "opération"  }, m: { label: "Mouvement" }, manDR: { label: "DR de Manœuvre" }, evite: { label: "périls évités" , texte: { regime: "technique"} }, intact: { label: 'rien n’y casse en route', hint: 'Ni la coque aux périls du voyage, ni les voiles au vent' }, jusqua: { label: "jusqu’à" } }),
  /** `meteoImposee` — au navire (`on: 'navire'`), ou au ciel du lieu, dont `temps` est le temps à terre ; `auChoix` : les axes que
   *  compose l'auteur, l'un après l'autre. MDG 15 l.152, l.155, l.157, l.165, l.169, l.247, l.255 ; TOS 28 l.164 ; HEPG 46 l.121 */
  meteoImposee: nommerChamps(z.strictObject({
    op: z.literal('meteoImposee'),
    jours: formulaSchema.optional(),
    heures: formulaSchema.optional(),
    minutes: formulaSchema.optional(),
    temps: ref('weatherCondition').optional(),
    meteo: meteoImposeeSchema.optional(),
    auChoix: listeSansCle(z.array(axeDuCielSchema).min(1)).optional(),
    ventInverse: z.literal(true).optional(),
    aggravation: nommerChamps(z.strictObject({ de: tirageSchema, seuil: z.number().int(), meteo: meteoImposeeSchema }), { de: { label: "dé de chaque matin" }, seuil: { label: "seuil" }, meteo: { label: "météo aggravée" } }).optional(),
  }).refine((v) => v.meteo !== undefined || v.ventInverse !== undefined || v.temps !== undefined || v.auChoix !== undefined, { message: 'meteoImposee VIDE : nommer « temps », « meteo » (axes imposés), « auChoix » ou « ventInverse ».' }).refine((v) => [v.jours, v.heures, v.minutes].filter((n) => n !== undefined).length === 1, { path: ['heures'], message: 'meteoImposee : exactement l’une de « jours », « heures » ou « minutes ».' }), { op: { label: "opération"  }, minutes: { label: "minutes", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, heures: { label: "heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, temps: { label: "temps à terre" }, auChoix: { label: "au choix de l’auteur" }, jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, meteo: { label: "météo imposée" }, ventInverse: { label: "vent inversé" }, aggravation: { label: "aggravation" } }),
  /** `cargaison` — MDG 13 l.590 ; MDG 15 l.162, l.168, l.249, l.33-36, l.144, l.148 */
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
   *  MDG 15 l.160, l.164, l.256, l.33-35 */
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
   *  Tourbillon à portée tombe à 0 (`apaise`), exclusifs. MDG 15 l.136, l.139, l.150 ; MDG 10 l.238-242 */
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
  /** `attaquesSubies` — MDG 15 l.144, l.148 */
  attaquesSubies: nommerChamps(z.strictObject({
    op: z.literal('attaquesSubies'),
    assaillant: nommerChamps(z.strictObject({ statblock: customStatblockSchema }), { statblock: { label: "profil personnalisé" } }),
    count: tirageSchema,
  }), { op: { label: "opération"  }, assaillant: { label: "assaillant" }, count: { label: "nombre d’attaques" , texte: { regime: "technique"} } }),
  /** `commission` — MDG 15 l.259 */
  commission: nommerChamps(z.strictObject({
    op: z.literal('commission'),
    montant: montantSchema,
  }), { op: { label: "opération"  }, montant: { label: "montant à la livraison" } }),
  /** `constructeurDEscale` — MDG 15 l.253 */
  constructeurDEscale: nommerChamps(z.strictObject({
    op: z.literal('constructeurDEscale'),
    value: z.number().int().min(1),
    duration: formulaSchema,
  }), { op: { label: "opération"  }, value: { label: "Métier (Constructeur de navires)" }, duration: { label: "durée de chaque réparation ou Amélioration (jours)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  /** `rationsDEscale` — MDG 15 l.260 */
  rationsDEscale: nommerChamps(z.strictObject({
    op: z.literal('rationsDEscale'),
    montant: montantSchema,
  }), { op: { label: "opération"  }, montant: { label: "prix d’une ration-jour de vivres frais" } }),
  /** `marcheDuPort` : bascule des colonnes (`colonnes`), lot offert (`offre`) OU Demande accrue ailleurs (`demande`,
   *  `jours`), exclusifs. MDG 15 l.251, l.254, l.257, l.261 */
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
  /** MDG 14 l.242/245-252 ; MDG 15 l.146/154/174 */
  provisions: z.union([
    nommerChamps(z.strictObject({ ...nomDOpProvisions, jours: formulaSchema, vivre: ref('trapping') }).check(controleDuVivreDeCale), { op: { label: "opération"  }, jours: { label: "jours de vivres" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, vivre: { label: "vivre de la cale", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } }),
    nommerChamps(z.strictObject({ ...nomDOpProvisions, gateesPct: z.number().int().min(1).max(100) }), { op: { label: "opération"  }, gateesPct: { label: "part gâtée (%)" } }),
    nommerChamps(z.strictObject({ ...nomDOpProvisions, rations: formulaSchema, vivre: ref('trapping') }).check(controleDuVivreDeCale), { op: { label: "opération"  }, rations: { label: "rations" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, vivre: { label: "vivre de la cale", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } }),
    nommerChamps(z.strictObject({ ...nomDOpProvisions, /** `pleins` : tous les tonneaux vides du bord. MDG 02 l.212 */ eauTonneaux: z.union([formulaSchema, z.literal('pleins')]) }), { op: { label: "opération"  }, eauTonneaux: { label: "tonneaux d’eau", neuve: 1 , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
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
  /** Aucun Sort du Domaine `domain` ne vise plus le corps. Sans `domain`, le corps d'un mort est perdu, à jamais ou `jours` jours :
   *  aucun Sort ne le vise ni ne le relève, et rien ne le reconstitue. LDB 42 l.78, l.94, l.110 ; LDB 48 l.546 ; CRB 067 l.77, l.93, l.107 ; CRB 071 l.139 ;
   *  HEPG 42 l.151, l.213. `ame` : son âme est partie, et son corps reste. HEPG 42 l.201 */
  consacrerLeCorps: nommerChamps(z.strictObject({ op: z.literal('consacrerLeCorps'), domain: ref('domain').optional(), jours: z.number().int().positive().optional(), ame: z.literal(true).optional() })
    .refine((o) => !o.ame || (!o.domain && o.jours === undefined), { path: ['ame'], message: '`ame` ne touche pas au corps : sans `domain` ni `jours`.' })
    .refine((o) => !o.domain || o.jours === undefined, { path: ['jours'], message: '`jours` borne la perte du corps, sans `domain`.' }), { op: { label: "opération" }, domain: { label: "Domaine écarté", hint: 'Vide : le corps est perdu pour tout Sort' }, jours: { label: "jours" }, ame: { label: "âme partie", hint: 'Rien ne le reconstitue ; le corps reste' } }),
  /** `survie` : ce que le Point de Destin laisse à la place de la mort, au lieu de sortir de la rencontre. LRCC 23 l.301 */
  kill: nommerChamps(z.strictObject({
    op: z.literal('kill'),
    survie: nommerChamps(z.strictObject({ characteristic: charKeySchema, value: z.number().int().positive(), blessures: z.number().int().min(0) }), {
      characteristic: { label: 'Caractéristique' }, value: { label: 'valeur au profil' }, blessures: { label: 'Blessures restantes' },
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
  guerisonDuJour: nommerChamps(z.strictObject({ op: z.literal('guerisonDuJour'), difficulty: difficultySchema.optional(), repos: z.literal(true).optional() })
    .refine((o) => o.difficulty !== undefined || o.repos !== undefined, { message: 'La guérison de la journée change sa Difficulté ou son repos.' }), { op: { label: "opération" }, difficulty: { label: "Difficulté du Test de récupération" }, repos: { label: "journée de repos" } }),
  /** LDB 18 l.311 */
  aideMedicale: nommerChamps(z.strictObject({ op: z.literal('aideMedicale') }), { op: { label: "opération"  } }),
  /** LDB 18 l.342 ; TAV 16 l.89 */
  nourrir: nommerChamps(z.strictObject({ op: z.literal('nourrir'), enCas: z.literal(true).optional() }), { op: { label: "opération"  }, enCas: { label: "en-cas" } }),
  /** `retire` : le dernier échec posé se retranche. LDB 18 l.330, l.334 ; SWC 06 l.109 ; TOS 21 l.7 */
  echecDExposition: nommerChamps(z.strictObject({ op: z.literal('echecDExposition'), volet: genreDExpositionSchema, remove: z.literal(true).optional() }), { op: { label: "opération"  }, volet: { label: "volet" }, remove: { label: "retranché", hint: "Le dernier Test d’Exposition raté ne compte plus" } }),
  /** LDB 85 l.325, l.447 */
  damageWornGear: nommerChamps(z.strictObject({ op: z.literal('damageWornGear') }), { op: { label: "opération"  } }),
  /** `ceRound` : ce Round seul, l'actif perdant ce qui lui reste de son tour ; absent, le prochain tour. EERC 022 l.59 */
  loseTurn: nommerChamps(z.strictObject({ op: z.literal('loseTurn'), what: loseTurnWhatSchema.optional(), cause: loseTurnCauseSchema.optional(), ceRound: z.literal(true).optional(), count: z.number().int().positive().optional() }), { op: { label: "opération"  }, what: { label: "objet"  }, cause: { label: "cause"  }, ceRound: { label: "ce Round seulement" }, count: { label: "tours", hint: "S’ajoutent à ceux que le porteur perd déjà ; vide : son prochain tour" } }),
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
   *  `engine/skills.ts`) ; `psychType` : celui d'une Caractéristique pour ce seul Trait Psychologique ; `etat` : celui qui retire
   *  cet État ; `characteristic` : une Caractéristique s'impose à la place, tant que le porteur a cet État. VDM 13 l.469-485 ; LDB 48 l.353 */
  competenceALaPlace: nommerChamps(z.strictObject({
    op: z.literal('competenceALaPlace'),
    skill: refOuSpec('skill').optional(),
    characteristic: charKeySchema.optional(),
    /** Les seuls Tests que l'auteur du Sort tente face au porteur : c'est lui qui emploie la Compétence. HEPG 37 l.101 */
    contreLePorteur: z.literal(true).optional(),
    tests: listeSansCle(z.array(nommerChamps(z.strictObject({ ...sujetDuJetSchema.shape, psychType: ref('psychology').optional(), etat: ref('etat').optional() })
      .refine((t) => (t.skill === undefined) !== (t.characteristic === undefined), 'Un Test remplacé nomme une Compétence ou une Caractéristique, l’une des deux.'),
    { ...metaDesChamps(sujetDuJetSchema, { exigees: true }), psychType: { label: 'Trait Psychologique', hint: 'Absent : tout Test' }, etat: { label: 'État à retirer', hint: 'Absent : tout Test' } })).min(1)),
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
   *  `indiceParDR` s'ajoute à l'Indice au DR du jet : LDB 47 l.420. */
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
    target: tirageDeCibleSchema.optional(),
    indiceParDR: perSLSchema.optional(),
    onlyGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
    durationRounds: formulaSchema.optional(),
    durationMinutes: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
    pourLaProchaineAventure: champsDuModExecute.pourLaProchaineAventure,
  }, { op: { label: "opération" }, trait: { label: "Trait" }, indice: { label: "Indice du porteur" }, choix: { label: "Choisir la spécialisation" }, sAjoute: { label: "s’ajoute", hint: "L’Indice s’ajoute à la Peur que le porteur inspire déjà" }, remplace: { label: "à la place du sien", hint: "Le même Trait déjà porté se tait tant que celui-ci dure" }, target: { label: "Cible tirée" }, indiceParDR: { label: "Indice par DR" }, onlyGroups: { label: "groupes autorisés" , texte: { regime: "technique"} }, durationRounds: { label: "durée en Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationMinutes: { label: "durée en minutes" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationHours: { label: "durée en heures" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }, raffinementDeCatalogue((lire) => {
    const { specAuCatalogue } = lire.specialisations('trait');
    const cat = lire.catalogueLu('trait', 'obsessions.json', 'tables.json');
    const lireLeTrait = (id: string) => entreeDe('traits', id, cat());
    return (o, ctx) => {
      const { id, arg } = o.trait as TraitPose;
      refuserLaFourchette(o.trait as TraitPose, ctx, ['trait']);
      const cible = o.target as TirageDeCible | undefined;
      if (o.sAjoute && lireLeTrait(id)?.capabilities?.psychType !== 'peur') {
        ctx.addIssue({ code: 'custom', path: ['sAjoute'], message: `Trait « ${id} » : seul l’Indice de la Peur s’ajoute à celui que le porteur a déjà.` });
      }
      if (o.choix && (!lireLeTrait(id)?.capabilities?.spellcaster || arg !== undefined || cible)) {
        ctx.addIssue({ code: 'custom', path: ['choix'], message: `Trait « ${id} » : le choix exige un Trait de lanceur de sorts, sans argument déjà posé ni Cible tirée.` });
      }
      if (!cible) return;
      if (arg !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['target'], message: `Trait « ${id} » : sa Cible est posée (« trait.arg ») ou tirée (« target »), jamais les deux.` });
      }
      const refuse = groupeTirableRefuse(cible.table.id, id, specAuCatalogue, cat());
      if (refuse) {
        ctx.addIssue({ code: 'custom', path: ['target'], message: `Trait « ${id} » : la table de Cibles « ${cible.table.id} » tire un Groupe absent du catalogue de spécialisations de ce Trait (« ${refuse} »…).` });
      }
    };
  })),
  /** Pose d'AUTEUR d'un état psychologique ; celle d'une Peur ou d'une Terreur la fait éprouver à sa source (`OpsCtx.onFrayeur`). LDB 21 l.25, l.54-56 */
  beginPsych: nommerChamps(affinerAvecCatalogues(z.strictObject({
    ...champsDePosePsy,
    target: ciblePsyDeGroupe.optional(),
    /** Le lanceur lui-même, sinon le Sort (`OpsCtx.onFrayeur`). VDM 10 l.549 */
    source: sourceDeLaPosePsy.optional(),
  }), (lire) => {
    const ciblage = lireLesCiblesPsy(lire);
    const psy = lire.catalogueLu('psychology');
    return (o, ctx) => {
      refuserLaCibleHorsCiblage(o.psychType.id, o.target, ctx, ciblage);
      const resolution = entreeDe('psychologies', o.psychType.id, psy())?.resolution;
      // LDB 21 l.25, l.54-56 ; R1 de #6901
      if (o.indice === undefined && (resolution === 'etendu' || resolution === 'terreur')) {
        ctx.addIssue({ code: 'custom', path: ['indice'], message: `« ${o.psychType.id} » se résout contre son Indice : « indice » est requis.` });
      }
      if (o.active !== undefined && resolution === 'terreur') {
        ctx.addIssue({ code: 'custom', path: ['active'], message: `« ${o.psychType.id} » se joue par son Test : « active » ne la pose pas telle quelle.` });
      }
      if (o.source !== undefined && resolution !== 'etendu' && resolution !== 'terreur') {
        ctx.addIssue({ code: 'custom', path: ['source'], message: `« ${o.psychType.id} » ne s'éprouve contre aucune source : « source » n'y a pas d'objet.` });
      }
    };
  }), { ...metaDePosePsy, target: { label: 'Cible', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } }, source: { label: 'causé par' } }),
  /** Fin des états d'un TYPE, de ceux d'un type qu'une action d'une source a causés (`sourceId` et `cause`, posés à
   *  l'exécution), ou de l'INSTANCE dont l'effet porte l'op (`instance`, réservé à la famille de `defs/sante/psychology.ts` :
   *  ailleurs aucune instance ne voyage dans le contexte). LDB 09 l.204, l.287 */
  endPsych: declarerPayload({
    op: z.literal('endPsych'),
    psychType: ref(idDe('psychology', undefined, { nue: true })).optional(),
    sourceId: reserve(z.string().optional()),
    cause: reserve(ref('action').optional()),
    instance: reserve(z.literal('courante').optional()),
  }, { op: { label: "opération" }, psychType: { label: "état psychologique", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, sourceId: { label: "source de l’état", texte: { regime: "technique", usage: "identifiant de la source à l’exécution" } }, cause: { label: "action qui l’a causé" }, instance: { label: "l’instance en cours" } }, z.superRefine((o, ctx) => {
    if ((o.psychType === undefined) === (o.instance === undefined)) ctx.addIssue({ code: 'custom', message: 'fin d’état psychologique : « psychType » (un état du catalogue) OU « instance » (celle de l’effet qui porte l’op), exactement l’un des deux.' });
    if ((o.sourceId === undefined) !== (o.cause === undefined) || (o.sourceId !== undefined && o.psychType === undefined)) ctx.addIssue({ code: 'custom', message: 'fin d’état psychologique : « sourceId » et « cause » visent ensemble les états d’un « psychType ».' });
  })),
  /** `envers` (sorts, Qualités, rangées d'une table d'accueil), `resistanceSiAmis` et les durées (sorts), et `auChoix`, le
   *  Trait que choisit la cible, ou l'auteur qui désigne aussi `envers` qui, sont réservés : une mutation ou une maladie, qui
   *  pose son Trait sans `applyOps`, les refuse au parse. Projeté par une aura, `envers: 'porteur'` vise qui la porte. VDM 10 l.320-323 ; GMB 33 l.27-31 ; TOS 28 l.133-136 ; LDB 40 l.80 */
  grantPsychTrait: declarerPayload({
    op: z.literal('grantPsychTrait'),
    psychType: ref(idDe('psychology', undefined, { nue: true })).optional(),
    target: ciblePsyDeGroupe.optional(),
    auChoix: reserve(listeSansCle(z.array(nommerChamps(z.strictObject({ psychType: ref(idDe('psychology', undefined, { nue: true })), target: ciblePsyDeGroupe.optional() }), { psychType: { label: "Trait psychologique", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, target: { label: "Cible", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } })).min(2)).optional()),
    envers: reserve(enumNomme({ personneChoisie: 'une personne choisie', porteur: 'le porteur de l’effet' }).optional()),
    /** `figerLEvenement` en fait la `cible`. HEPG 49 l.45 */
    groupeAdverse: reserve(z.literal(true).optional()),
    /** HEPG 49 l.45 */
    remplacant: reserve(ref(idDe('psychology', undefined, { nue: true })).optional()),
    resistanceSiAmis: reserve(z.lazy(() => flowTestSchema).optional()),
    durationRounds: reserve(formulaSchema.optional()),
    durationHours: reserve(formulaSchema.optional()),
    durationWeeks: reserve(formulaSchema.optional()),
  }, { op: { label: "opération" }, psychType: { label: "Trait psychologique", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, durationRounds: { label: "durée en Rounds", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, target: { label: "Cible", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, auChoix: { label: "au choix" }, envers: { label: "envers une personne" }, groupeAdverse: { label: "envers le Groupe adverse", hint: "Le Groupe que portent le plus d’adversaires debout, lu à l’événement" }, remplacant: { label: "Trait de remplacement", hint: "Donné à la place du premier quand la cible l’a déjà envers cette Cible", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, resistanceSiAmis: { label: "résistance si amis" }, durationHours: { label: "durée en heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, durationWeeks: { label: "durée en semaines", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }, raffinementDeCatalogue((lire) => {
    const ciblage = lireLesCiblesPsy(lire);
    return (o, ctx) => {
      if ((o.psychType === undefined) === (o.auChoix === undefined) || (o.auChoix !== undefined && o.target !== undefined)) {
        ctx.addIssue({ code: 'custom', message: 'octroi d’un Trait psychologique : un « psychType » et sa Cible, OU les Traits « auChoix », exactement l’un des deux.' });
        return;
      }
      if (o.durationHours !== undefined && o.durationWeeks !== undefined) ctx.addIssue({ code: 'custom', path: ['durationWeeks'], message: 'Une durée de Trait psychologique s’exprime en heures ou en semaines.' });
      if (o.resistanceSiAmis !== undefined && o.envers !== 'personneChoisie') ctx.addIssue({ code: 'custom', path: ['resistanceSiAmis'], message: '« resistanceSiAmis » suit la personne choisie : « envers » la désigne.' });
      for (const { psychType, target: cible } of (o.auChoix ?? []) as { psychType: { id: string }; target?: unknown }[]) {
        refuserLaCibleHorsCiblage(psychType.id, cible, ctx, ciblage);
        if (o.envers !== undefined && cible !== undefined) ctx.addIssue({ code: 'custom', path: ['envers'], message: '« envers » et « target » sont exclusifs : la Cible est un Groupe posé, ou une personne.' });
      }
      if (o.psychType === undefined) return;
      const type = (o.psychType as { id: string }).id;
      refuserLaCibleHorsCiblage(type, o.target, ctx, ciblage);
      if (o.envers !== undefined && o.target !== undefined) ctx.addIssue({ code: 'custom', path: ['envers'], message: '« envers » et « target » sont exclusifs : la Cible est un Groupe posé, ou une personne.' });
      if (o.groupeAdverse && (o.envers !== undefined || o.target !== undefined)) ctx.addIssue({ code: 'custom', path: ['groupeAdverse'], message: '« groupeAdverse », « envers » et « target » sont exclusifs : la Cible se lit à l’événement, ou se pose.' });
      for (const [champ, vise] of [['groupeAdverse', o.groupeAdverse ? type : undefined], ['remplacant', (o.remplacant as { id: string } | undefined)?.id]] as const)
        if (vise !== undefined && !ciblage.varianteAdmise(vise, 'groupe')) ctx.addIssue({ code: 'custom', path: [champ], message: `« ${vise} » ne vise pas un Groupe : voir ses « targets » (psychology.json).` });
      if (o.envers !== undefined && !ciblage.varianteAdmise(type, 'individu')) ctx.addIssue({ code: 'custom', path: ['envers'], message: `« ${type} » ne vise pas un individu : voir ses « targets » (psychology.json).` });
    };
  })),
  removePsychTrait: nommerChamps(affinerAvecCatalogues(z.strictObject({ op: z.literal('removePsychTrait'), psychType: ref(idDe('psychology', undefined, { nue: true })).optional(), target: ciblePsyDeGroupe.optional() }), (lire) => {
    const ciblage = lireLesCiblesPsy(lire);
    return (o, ctx) => {
      if (o.target !== undefined && !o.psychType) ctx.addIssue({ code: 'custom', path: ['target'], message: '« target » vise une instance d’un Trait : « psychType » est requis.' });
      else if (o.psychType) refuserLaCibleHorsCiblage(o.psychType.id, o.target, ctx, ciblage);
    };
  }), { op: { label: "opération" }, psychType: { label: "Trait psychologique", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, target: { label: "Cible", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } }),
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
      domain: ref('domain'),
      traits: listeSansCle(z.array(traitInstanceSchema)),
    }).superRefine((o, ctx) => o.traits.forEach((x, i) => {
      if (x.value !== undefined && typeof x.value !== 'number') ctx.addIssue({ code: 'custom', path: ['traits', i, 'value'], message: 'Un Trait de familier créé porte un Indice chiffré.' });
    })), {
      creature: { label: 'familier', hint: 'Fiche du familier créé' },
      domain: { label: 'Domaine', hint: 'Domaine du créateur : sa Focalisation et son Talent d’empreinte' },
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
   *  source sous `verrou` (`raisonVerrouEtat`) ; `test` : une fois par nuit, sa réussite le rend au repos (`nuitDuDormeur`) ; `jusquAuJourDeRepos` : une
   *  journée de repos lève l'effet qui le porte (`applyRecoveryDay`). LSS 36 l.9 ; LSS 38 l.15 ; MDG 11 l.205 ; DSLF 113 l.45 */
  etatTenace: nommerChamps(z.strictObject({ op: z.literal('etatTenace'), etat: ref('etat'), test: testDeReperageSchema.optional(), jusquAuJourDeRepos: z.literal(true).optional(), verrou: z.literal(true).optional() }), { op: { label: 'opération' }, etat: { label: 'État' }, test: { label: 'sauf Test réussi' }, jusquAuJourDeRepos: { label: 'jusqu’à une journée de repos' }, verrou: { label: 'ne se retire d’aucune façon' } }),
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
   *  LDB 43 l.162, l.204 ; VDM 09 l.361 ; DSLF 019 l.53 ; `rate` : il échoue d'office, VDM 12 l.808 ; `diseases` : ses seuls Tests de Contraction de ces maladies, dont une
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
    rate: z.literal(true).optional(),
    usage: z.literal('auChoix').optional(),
    /** VDM 04 l.167 */
    relanceDeChance: z.literal(true).optional(),
    ...CHAMPS_D_ECHEANCE, durationHours: formulaSchema.optional(),
  }).refine((o) => o.plancher !== undefined || o.reussite !== undefined || o.echec !== undefined, { message: 'issueDuTest VIDE : nommer « plancher », « reussite » ou « echec ».' })
    .refine((o) => !(o.contexte && o.saufContexte), { path: ['saufContexte'], message: 'issueDuTest : `contexte` et `saufContexte` s’excluent.' })
    .refine((o) => !o.rate || (o.echec !== undefined && o.reussite === undefined), { path: ['rate'], message: 'issueDuTest : l’échec d’office nomme son palier « echec », et n’a pas de « reussite ».' })
    .refine((o) => o.plancher === undefined || o.echec === undefined, { path: ['echec'], message: 'issueDuTest : sous un `plancher`, le Test ne rate plus.' })
    .refine(uneSeuleEcheance, ECHEANCE_UNIQUE), {
    op: { label: 'opération' }, ...META_DE_PORTEE_DU_TEST, saufContexte: { label: 'sauf dans ce contexte' }, attaque: { label: 'Tests d’attaque seuls' }, relanceDeChance: { label: 'à la seule relance que paie un Point de Chance' }, plancher: { label: 'réussite d’office, au DR minimal' }, reussite: { label: 'palier d’une réussite' },
    echec: { label: 'palier d’un échec' }, rate: { label: 'échec d’office' }, diseases: { label: 'maladies visées', texte: { regime: 'technique', usage: 'références mécaniques résolues au catalogue' } }, ...META_D_ECHEANCE, durationHours: { label: 'durée en heures', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, usage: { label: 'au choix du porteur', hint: 'Absent : à chaque Test de sa portée' },
  }),
  /** `deuxJets` — passif : le Test de sa portée se jette deux fois, le moins bon dé gardé (`jeterLeD100`,
   *  `engine/tests.ts`). VDM 07 l.435 */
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
   *  (`noyau/relanceImposee.ts`) ; sous `jusqua`, la relance est d'office. LDB 48 l.197 ; CRB 072 l.128 */
  relanceImposee: nommerChamps(z.strictObject({ op: z.literal('relanceImposee'), jusqua: z.int().min(1).optional() }), { op: { label: 'opération' }, jusqua: { label: 'dé le plus haut relancé', hint: 'Présent : tout dé jusqu’à lui se relance sans payeur, tant que le porteur est sans Chance' } }),
  /** `restriction` — passif : ce que l'effet ôte à son porteur (`conditionGating`, `engine/conditions.ts`). LDB 48 l.35 ;
   *  LDB 51 l.49 ; VDM 04 l.508 ; LRCC 23 l.279 */
  restriction: nommerChamps(z.strictObject({ op: z.literal('restriction'), gating: gatingDeStatutSchema }), { op: { label: 'opération' }, gating: { label: 'ce qui est interdit' } }),
  /** `allegeance` — le porteur passe au camp du lanceur (`campOf`) tant que l'effet dure ; `conduite` : le lanceur joue son
   *  tour, il agit de lui-même (`aiDriven`, `siegeDe`), ou son camp le reprend (`camp`) ; `prudent` : l'ordre qu'il refuse (`refusDuPrudent`) ; `portage` : une bête à la fois, qu'il
   *  emmène au sortir de la rencontre jusqu'au terme du voyage (`emmenerLesBetesDeCharge`, `noyau/lienDeLaBete.ts`) ; `service` : il suit le lanceur hors de la rencontre
   *  aussi (`Combatant.summon`) ; `contre` : au camp adverse, il l'attaque dès qu'il le peut (`attaquerLesMaitres`, `noyau/summonFlow.ts`). VDM 08 l.548 ; DSLF 022 l.13 ; LDB 47 l.61 ; LDB 48 l.68 ; ADE3 34 l.29 ; VDM 02 l.573, l.728-732 */
  allegeance: nommerChamps(z.strictObject({ op: z.literal('allegeance'), conduite: conduiteDuCombattantSchema, prudent: prudenceDuConduitSchema.optional(), portage: z.literal(true).optional(), service: z.literal(true).optional(), contre: z.literal(true).optional(), durationRounds: formulaSchema.optional() })
    .refine((o) => [o.portage, o.service, o.contre].filter(Boolean).length <= 1 && (o.contre ? o.conduite === 'soi' : !o.service || o.conduite === 'lanceur'), { path: ['conduite'], message: 'Une allégeance porte, sert ou se retourne ; qui sert est conduit par le lanceur, qui se retourne agit de lui-même.' }), { op: { label: 'opération' }, conduite: { label: 'conduite' }, prudent: { label: 'refuse' }, portage: { label: 'porte la charge du voyage' }, service: { label: 'le suit hors du combat' }, contre: { label: 'se retourne contre le lanceur' }, durationRounds: META_D_ECHEANCE.durationRounds }),
  /** `tourImpose` — passif : ce que l'effet impose au tour du porteur. `attaquer` : le plus proche, ou la `designee`
   *  (`ActiveEffect.cibleDesignee`, la personne `connu` ou la cible du Sort), seule cible ouverte (`cibleImposee`, `noyau/refusDuTour.ts`) ; `acharne` : ses adversaires tombés, toute créature (`acharne`, `engine/psychology.ts`) ; `errer`, `rejoindre` : son Mouvement, `sansSorcier` : tant que nul lanceur de son camp n'est debout (`mouvementImpose`), joué à l'ouverture de son tour
   *  (`jouerLeMouvementImpose`, `noyau/combat/finDeCombat.ts`). AA 06 l.531 ; PDTC 27 l.15, l.192, l.267, l.383 ; RM 48 l.261 ; VDM 08 l.345-346 ; LDB 85 l.140 ;
   *  VDM 11 l.278-279 */
  tourImpose: z.union([
    nommerNoeud(nommerChamps(z.strictObject({ ...nomDOpTourImpose, geste: z.literal('attaquer'), parmi: enumNomme({ adversaires: 'le plus proche de ses adversaires', tous: 'la plus proche des créatures, alliées comprises', allies: 'le plus proche de ses alliés', designee: 'celle que son invocateur désigne' }), acharne: z.literal(true).optional(), connu: z.string().min(1).optional(), durationRounds: formulaSchema.optional() }).refine((o) => !o.connu || o.parmi === 'designee', { path: ['connu'], message: 'La personne connue se désigne à `designee`.' }).refine((o) => !o.acharne || o.parmi === 'adversaires', { path: ['acharne'], message: 'Sans trêve, le porteur passe de ses adversaires à toute créature.' }), { acharne: { label: 'sans trêve', hint: 'Ses adversaires tombés, il attaque l’être conscient le plus proche, et le combat dure' }, connu: { label: 'personne connue désignée', hint: 'Vide : la cible du Sort', texte: { regime: 'technique' } }, op: { label: 'opération' }, geste: { label: 'geste' }, parmi: { label: 'cible' }, durationRounds: { label: 'durée en Rounds', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } }), { label: 'attaquer' }),
    nommerNoeud(nommerChamps(z.strictObject({ ...nomDOpTourImpose, geste: z.literal('errer'), sansSorcier: z.literal(true).optional() }), { op: { label: 'opération' }, geste: { label: 'geste' }, sansSorcier: { label: 'tant qu’aucun sorcier de son camp ne tient debout' } }), { label: 'errer au hasard' }),
    nommerNoeud(nommerChamps(z.strictObject({ ...nomDOpTourImpose, geste: z.literal('rejoindre'), who: enumNomme({ plusProche: 'la créature la plus proche', lanceur: 'le lanceur', objet: 'qui tient l’objet du Sort', point: 'le point où se tient le Sort' }), durationRounds: formulaSchema.optional() }), { op: { label: 'opération' }, geste: { label: 'geste' }, who: { label: 'qui' }, durationRounds: { label: 'durée en Rounds' } }), { label: 'rejoindre quelqu’un' }),
  ]),
  /** `detourneDeLAuteur` — passif : le porteur n'attaque plus l'auteur de l'op, la cible du Sort s'il en est l'auteur, ou la personne `connu` (`detourneDe`, `engine/engagement.ts`) ;
   *  `effet` : l'effet durable qu'il porte alors ;
   *  `jusquALaChute` : l'auteur redevient sa cible quand tombe l'adversaire sur qui il s'est reporté ;
   *  `avertit` : son premier geste contre lui est refusé, les suivants non (`avertirLeDetourne`). LDB 09 l.219 ; RM 48 l.257-259, l.373 ;
   *  `manoeuvre` : il ne le vise plus de cette manœuvre, les autres lui restent. ZI 13 l.662 ;
   *  `permises` : les Rounds où il l'attaque encore. ADE3 34 l.37 */
  detourneDeLAuteur: nommerChamps(z.strictObject({ op: z.literal('detourneDeLAuteur'), connu: z.string().min(1).optional(), effet: effetDurableSchema.optional(), jusquALaChute: z.literal(true).optional(), avertit: z.literal(true).optional(), sansEcheance: z.literal(true).optional(), manoeuvre: ref('maneuver').optional(), finDeRencontre: z.literal(true).optional(), permises: formulaSchema.optional() }), {
    op: { label: 'opération' }, connu: { label: 'personne connue désignée', hint: 'Vide : l’auteur', texte: { regime: 'technique' } }, effet: { label: 'effet durable' }, jusquALaChute: { label: 'prend fin quand tombe sa nouvelle cible' }, avertit: { label: 'l’en avertit une fois, puis le laisse faire' }, sansEcheance: { label: 'jusqu’à ce qu’il soit levé' }, manoeuvre: { label: 'par cette seule manœuvre' }, finDeRencontre: { label: 'prend fin avec la rencontre' }, permises: { label: 'attaques encore permises', hint: 'Vide : aucune', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  }),
  /** `retraitDiffere` — passif : le porteur garde l'État `etat` la première fois qu'il devrait le perdre après chaque gain
   *  (`retirerLEtat`). CRB 115 l.62 ; ZI 13 l.605 */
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
    when: z.lazy((): z.ZodType<ConditionDuTest> => conditionDuTestSchema).optional(),
    prochainTest: nommerChamps(z.strictObject({ dr: formulaSchema, sauf: listeSansCle(z.array(refOuSpec('skill')).min(1)).optional(), ouContexte: contexteDeTestSchema.optional() }), {
      dr: { label: 'DR de la réussite', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
      sauf: { label: 'sauf ces Compétences' }, ouContexte: { label: 'ou un Test de ce contexte' },
    }).optional(),
  }).refine((o) => o.skills || o.contre, { path: ['skills'], message: 'Une réussite d’office nomme les Compétences qu’elle teste, ou celles auxquelles elle s’oppose.' })
    .refine((o) => !o.prochainTest || (o.skills && !o.contre && !o.when), { path: ['prochainTest'], message: 'Le prochain Test réussi d’office se dit par ses Compétences (`skills`) seules.' }), {
    op: { label: "opération" }, skills: { label: "Compétences", hint: 'Absentes : toutes', texte: { regime: "technique" } },
    contre: { label: 'contre les Compétences', hint: 'Celles du Test adverse', texte: { regime: 'technique' } }, when: { label: 'quand', hint: 'Absent : à tout Test de sa portée' }, prochainTest: { label: 'au prochain Test seulement' },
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
   *  `skills` (`statutAuTest`, `engine/social.ts`). Salzenmund 65 l.90 */
  statutAuxTests: nommerChamps(z.strictObject({
    op: z.literal('statutAuxTests'), skills: refs('skill', { min: 1 }), echelons: z.number().int().min(1),
  }), { op: { label: "opération" }, skills: { label: "Compétences", texte: { regime: "technique" } }, echelons: { label: "Échelons de plus" } }),
  /** `plus` : ce que le dé ajoute au modificateur, à la pose de l'effet qui le porte (`effetDurable`). TT 11 l.292 */
  skillMod: nommerChamps(z.strictObject({ op: z.literal('skillMod'), skill: refOuSpec('skill'), mod: z.number(), plus: formulaSchema.optional(), sense: senseSchema.optional(), ...champsDuModExecute }), { op: { label: "opération"  }, skill: { label: "Compétence" }, mod: { label: "modificateur" }, plus: { label: "dé ajouté au modificateur", texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, sense: { label: "sens"  }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  /** Durée EXCLUSIVE, en heures OU en jours (`engine/ops/esprit.ts`, union `deitySkillMod`). */
  deitySkillMod: z.union([
    nommerChamps(z.strictObject({ ...nomDOpDeitySkillMod, pick: deitySkillPickSchema, mod: z.number(), unite: uniteDeDRSchema.optional(), durationHours: formulaSchema }), { op: { label: "opération" }, pick: { label: "Compétences frappées" }, mod: { label: "modificateur" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
    nommerChamps(z.strictObject({ ...nomDOpDeitySkillMod, pick: deitySkillPickSchema, mod: z.number(), unite: uniteDeDRSchema.optional(), durationDays: formulaSchema }), { op: { label: "opération" }, pick: { label: "Compétences frappées" }, mod: { label: "modificateur" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, durationDays: { label: 'durée en jours', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  ], { error: () => MESSAGE_DUREE_DE_DIVINITE }),
  /** Cible EXCLUSIVE, `skill` OU `crewTestType` (`engine/ops/fiche.ts`, union `skillDRBonus`). `durationRounds`, `durationHours` : CRB 070 l.165, l.177 */
  skillDRBonus: z.union([
    nommerChamps(z.strictObject({ ...nomDOpSkillDRBonus, skill: refOuSpec('skill'), domain: ref('domain').optional(), chaosMagic: z.literal(true).optional(), milieux: refs('milieu', { min: 1 }).optional(), indiceMin: z.number().int().positive().optional(), contexte: contexteDeTestSchema.optional(), bonus: formuleSansTirageSchema, surReussite: z.literal(true).optional(), ...champsDuModExecute, durationRounds: formulaSchema.optional(), durationHours: formulaSchema.optional() }).refine((o) => uneSeuleEcheance(o) && (!o.pourLaProchaineAventure || (o.durationRounds === undefined && o.durationHours === undefined)), { path: ['durationHours'], message: 'Une seule durée pour le modificateur de DR.' }), { op: { label: "opération"  }, skill: { label: "Compétence" }, domain: { label: "Domaine du sort" }, chaosMagic: { label: 'Magie du Chaos' }, milieux: { label: "terrain, l’un d’eux", texte: { regime: "technique" } }, indiceMin: { label: "Indice minimal du Trait porteur" }, contexte: { label: 'contexte du Test', hint: 'Absent : tout Test' }, surReussite: { label: 'sur un Test réussi seulement' }, bonus: { label: "bonus" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, durationRounds: META_D_ECHEANCE.durationRounds, durationHours: { label: 'durée en heures', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
    nommerChamps(z.strictObject({ ...nomDOpSkillDRBonus, crewTestType: z.union([nommerNoeud(ref('crewTestType'), { label: 'Un type de Test d’équipage' }), nommerNoeud(enumNomme({ tous: 'Tous les Tests d’équipage' }), { label: 'Tous les Tests d’équipage' })]), bonus: formuleSansTirageSchema }), { op: { label: "opération"  }, crewTestType: { label: "type de Test" , texte: { regime: "technique"} }, bonus: { label: "bonus" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { skill?: unknown; crewTestType?: unknown; bonus?: unknown };
      return (v.skill === undefined) === (v.crewTestType === undefined)
        ? 'cible EXCLUSIVE : « skill » (Compétence) OU « crewTestType » (type de Test d’équipage, crew-test-types.json) — exactement une des deux.'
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
   *  jusqu'à la fin de la rencontre. ZI 13 l.904 ; LDB 40 l.17 */
  sansVoix: nommerChamps(z.strictObject({ op: z.literal('sansVoix'), durationRounds: formulaSchema.optional(), finDeRencontre: z.literal(true).optional() }), { op: { label: "opération" }, durationRounds: META_D_ECHEANCE.durationRounds, finDeRencontre: { label: 'jusqu’à la fin de la rencontre' } }),
  /** Un temps que subit celui que l'aura couvre s'allonge ou s'abrège (`facteurDeTemps`, `engine/suspension.ts`). VDM 06 l.151 ; VDM 09 l.141 */
  facteurDeTemps: nommerChamps(z.strictObject({ op: z.literal('facteurDeTemps'), de: enumNomme({ incubation: 'l’incubation de ses maladies', duree: 'la Durée de ses maladies', vivres: 'la garde de ses vivres frais', vie: 'l’espérance de vie de l’enfant qu’elle met au monde' }), facteur: z.number().positive() }), { op: { label: "opération" }, de: { label: 'ce qui dure autrement' }, facteur: { label: 'temps multiplié par', hint: '0,5 : deux fois plus vite ; 2 : deux fois plus longtemps' } }),
  /** Ce que l'aura fait du son : aucun ne s'en échappe, aucun n'y entre, aucun n'y naît ; lu par `sonParvient` (`engine/voix.ts`).
   *  VDM 08 l.301-303 */
  sonEtouffe: nommerChamps(z.strictObject({ op: z.literal('sonEtouffe'), sens: enumNomme({ sortie: 'aucun son ne s’en échappe', entree: 'aucun son n’y entre', interieur: 'aucun son n’y est produit' }) }), { op: { label: "opération" }, sens: { label: "sens" } }),
  /** Le porteur peut défendre une attaque de mêlée d'une créature de `contre` par la Caractéristique `characteristic` ; Critique, sa défense
   *  donne à l'attaquant autant d'États `etat` que la Blessure tirée à la tête fait perdre de Blessures (`noyau/combat/coup.ts`). VDM 11 l.146 */
  defenseParCaracteristique: nommerChamps(z.strictObject({ op: z.literal('defenseParCaracteristique'), characteristic: charKeySchema, contre: listeSansCle(z.array(ref('creature')).min(1)), etat: ref('etat').optional() }), { op: { label: "opération" }, characteristic: { label: 'Caractéristique qui défend' }, contre: { label: 'contre les attaques de', texte: { regime: 'technique' } }, etat: { label: 'État qu’inflige sa défense Critique', texte: { regime: 'technique' } } }),
  /** La voix du porteur porte à `facteur` fois sa portée, que rien n'étouffe dès 1 ; sous 1 il ne crie plus ; lu par `withinVoice` (`noyau/monde/commandTeam.ts`) et,
   *  dans le bruit, par `ceuxQuiEntendent` (`noyau/combat/voixDansLeBruit.ts`).
   *  HEPG 37 l.115 ; VDM 07 l.148 */
  porteeDeVoix: nommerChamps(z.strictObject({
    op: z.literal('porteeDeVoix'), facteur: z.number().positive(),
    dansLeBruit: nommerChamps(z.strictObject({ skill: refOuSpec('skill'), sense: senseSchema.optional(), difficulty: difficultySchema }), { skill: { label: 'Compétence' }, sense: { label: 'sens' }, difficulty: { label: 'Difficulté' } }).optional(),
  }), { op: { label: "opération" }, facteur: { label: 'portée multipliée par' }, dansLeBruit: { label: 'Test pour l’entendre dans le bruit', hint: 'Absent : on l’entend sans Test' } }),
  /** Les sources de lumière à `rayonM` mètres du porteur éclairent `plusM` mètres plus loin, et celles à `rayonEnLumiereM` mètres quand un effet le fait
   *  luire lui-même ; lu par `sceneLightSources` (`noyau/visionState.ts`). VDM 04 l.161 */
  amplifieLesLumieres: nommerChamps(z.strictObject({ op: z.literal('amplifieLesLumieres'), rayonM: z.number().positive(), plusM: z.number().positive(), rayonEnLumiereM: z.number().positive().optional() }), { op: { label: "opération" }, rayonM: { label: 'autour de lui (m)' }, plusM: { label: 'rayon ajouté (m)' }, rayonEnLumiereM: { label: 'autour de lui quand il luit (m)', hint: 'Quand un effet lui fait émettre de la lumière ; vide : même distance' } }),
  /** Le lien du porteur avec ses bêtes liées tient à `metres` : leurs auras à leur maître l'atteignent jusque-là, sauf leur Assistance ;
   *  lu par `projeterLesAuras` (`noyau/monde/auras.ts`). HEPG 47 l.127 */
  porteeDuLien: nommerChamps(z.strictObject({ op: z.literal('porteeDuLien'), metres: formuleSansTirageSchema }), { op: { label: "opération" }, metres: { label: 'distance (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } }),
  /** Aucun pion de l'État `etat` ne se retire du porteur tant que l'effet dure (`raisonVerrouEtat`). ZI 13 l.629, l.971 */
  etatRetenu: nommerChamps(z.strictObject({ op: z.literal('etatRetenu'), etat: ref('etat'), durationRounds: formulaSchema.optional() }), { op: { label: "opération" }, etat: { label: "État" }, durationRounds: META_D_ECHEANCE.durationRounds }),
  /** Des pièces de créature du porteur, `enc` unités au plus, restent à jamais à leur état Conservé (`maintenirLesPieces`,
   *  `engine/items/inventaire.ts`). ZI 13 l.406 */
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
  /** Lève du porteur, ou de l'objet en jeu (`objetVise`), l'effet durable `effet`, le seul qui désigne `surLeSort` quand il est dit, celui de sa `cible` quand elle en nomme une, ou tout effet et tout État que l'objet `origine` lui a posés, hors les États
   *  `sauf`, ou tout effet que le Sort `sort` lui a posé. CRB 047 l.89 ; ZI 13 l.518 ; CRB 042 l.95 ; RM 48 l.261, l.273 */
  leverLEffetDurable: z.union([
    nommerChamps(z.strictObject({ ...nomDOpLeverLEffetDurable, effet: effetDurableSchema, surLeSort: ref('spell').optional(), objetVise: z.literal(true).optional(), ...champsDeCible }).refine(cibleUnique, CIBLE_UNIQUE), { op: { label: "opération" }, effet: { label: "effet durable" }, surLeSort: { label: 'Sort que l’effet désigne', texte: { regime: 'technique' } }, objetVise: { label: 'de l’objet que vise l’effet' }, ...META_DE_CIBLE }),
    nommerChamps(z.strictObject({ ...nomDOpLeverLEffetDurable, origine: ref(ouReserve(idDe('trapping', undefined, { nue: true }), ARG_TEMPLATE)), sauf: listeSansCle(z.array(ref('etat')).min(1)).optional() }), { op: { label: "opération" }, origine: { label: "objet d’origine", texte: { regime: "technique" } }, sauf: { label: "États qui restent", texte: { regime: "technique" } } }),
    nommerChamps(z.strictObject({ ...nomDOpLeverLEffetDurable, spell: ref('spell'), unSeul: z.literal(true).optional() }), { op: { label: "opération" }, spell: { label: "Sort d’origine", texte: { regime: "technique" } }, unSeul: { label: "un seul exemplaire, le plus ancien" } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { effet?: unknown; origine?: unknown; spell?: unknown };
      return [v.effet, v.origine, v.spell].filter((x) => x !== undefined).length === 1 ? undefined : 'La levée vise un effet durable (« effet »), tout effet d’un objet (« origine ») OU tout effet d’un Sort (« spell ») — exactement un des trois.';
    },
  }),
  /** Les effets que l'objet `origine` a posés au porteur finissent tous ensemble, `heures` après l'échéance du premier posé.
   *  ZI 13 l.640 */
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
  oublierLeSort: nommerChamps(z.strictObject({ op: z.literal('oublierLeSort'), spell: ref('spell').optional(), auHasard: z.literal(true).optional(), ecrits: z.literal(true).optional(), durationDays: formulaSchema.optional() })
    .refine((o) => !o.auHasard || (!o.spell && !o.ecrits), { path: ['auHasard'], message: 'Un Sort tiré au sort (« auHasard ») ne se nomme pas (« spell ») et n’efface aucun écrit (« ecrits »)' })
    .refine((o) => o.durationDays === undefined || !o.ecrits, { path: ['durationDays'], message: 'Un écrit effacé (« ecrits ») l’est sans terme.' }), {
    op: { label: "opération" }, spell: { label: 'Sort', hint: 'Absent : le Sort lancé' }, auHasard: { label: 'l’un des siens, au hasard' }, ecrits: { label: 'écrits compris', hint: 'Les écrits du porteur où ce Sort est inscrit sont détruits' },
    durationDays: { ...META_DE_DUREE_D_OBJET.durationDays, hint: 'Absente : à jamais' },
  }),
  /** Tout ce que l'objet `origine`, le Sort `sort` ou chacun des objets `magiques` du porteur a posé sur lui se tait pour la
   *  durée du contexte (`suspendSource`), et il n'incante plus ce Sort. `auChoix` : un seul de ses objets magiques, des Sorts
   *  qu'il porte ou de ceux qu'il connaît, au choix de l'auteur ; `armure` : les pièces qu'il porte ne le protègent plus (`armureOtee`) ;
   *  `enMain` : l'exemplaire d'où vient l'effet n'est plus maniable (`armeSuspendue`). MSRC 04 l.211 ; HEPG 42 l.79, l.95 ; VDM 10 l.446 ; VDM 12 l.853 */
  suspendreLObjet: nommerChamps(z.strictObject({ op: z.literal('suspendreLObjet'), origine: ref('trapping').optional(), spell: ref('spell').optional(), magiques: z.literal(true).optional(), qualities: refs('quality', { min: 1 }).optional(), auChoix: z.literal(true).optional(), armure: z.literal(true).optional(), enMain: z.literal(true).optional() })
    .refine((o) => o.magiques || !o.qualities, { path: ['qualities'], message: '« qualities » borne les objets magiques (« magiques »).' })
    .refine((o) => [o.origine, o.spell, o.magiques, o.auChoix, o.armure, o.enMain].filter(Boolean).length === 1, { message: 'une suspension nomme son objet (« origine »), son sort (« spell »), vise les objets magiques (« magiques ») l’armure (« armure ») ou l’exemplaire qui la porte (« enMain »), ou laisse le choix à son auteur (« auChoix »).' }),
  { op: { label: "opération" }, origine: { label: "objet d’origine", texte: { regime: "technique" } }, spell: { label: 'sort suspendu', texte: { regime: "technique" } }, magiques: { label: 'ses objets magiques' }, qualities: { label: 'de l’une de ces qualités', texte: { regime: "technique" } }, auChoix: { label: 'un objet magique ou un sort, au choix de l’auteur' }, armure: { label: 'l’armure qu’il porte' }, enMain: { label: 'l’arme d’où vient l’effet' } }),
  /** Les zones du Sort qui offre le geste vont à la case que choisit son lanceur, à portée du Sort. LDB 48 l.100 ; LRCC 23 l.269 ;
   *  VDM 07 l.415 */
  deplacerLaZone: nommerChamps(z.strictObject({ op: z.literal('deplacerLaZone'), /** CRB 070 l.365 */ entendueAM: z.number().positive().optional() }), { op: { label: "opération" }, entendueAM: { label: 'sur place, entendue à (m)', hint: 'Vide : la zone change de place' } }),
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
   *  `skills` : le seul Test de ces Compétences. TT 11 l.96, l.100, l.104, l.294 */
  relanceTenue: nommerChamps(z.strictObject({
    op: z.literal('relanceTenue'), jets: z.array(jetRelanceSchema).min(1),
    skills: refs('skill', { min: 1 }).optional(), surReussiteSeulement: z.literal(true).optional(),
  }), {
    op: { label: 'opération' }, jets: { label: 'jets relancés' }, skills: { label: 'Compétences relancées', texte: { regime: 'technique' } },
    surReussiteSeulement: { label: 'après une réussite seulement' },
  }),
  /** Le porteur compte pour sa magie des combattants que la scène n'a pas (`castBonus`, `contrecoup.imparfaites.foule`) : `nombre`
   *  membres du Groupe `groupe`, ajoutés tels quels au jet d'Imparfaite sous `brutAuxImparfaites` ; ou, sous `isole`, aucun de ceux
   *  qu'elle a. Sur un objet, `nombre` se tire une fois par exemplaire (`opAvecLArgument`). TT 11 l.92, l.112, l.276 */
  fouleComptee: nommerChamps(z.strictObject({
    op: z.literal('fouleComptee'), groupe: ref('groupe', undefined, CIBLE_D_APPARTENANCE).optional(), count: formulaSchema.optional(),
    brutAuxImparfaites: z.literal(true).optional(), isole: z.literal(true).optional(),
  }).refine((o) => (o.isole ? !o.groupe && o.count === undefined && !o.brutAuxImparfaites : !!o.groupe && o.count !== undefined), { path: ['isole'], message: 'L’isolé ne compte personne ; sinon, le Groupe et le nombre comptés.' }), {
    op: { label: 'opération' }, groupe: { label: 'Groupe' }, count: { label: 'membres comptés en plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    brutAuxImparfaites: { label: 'nombre ajouté tel quel aux Imparfaites', hint: 'Vide : ils y comptent comme des présents' }, isole: { label: 'toujours isolé' },
  }),
  /** Le porteur perd un Talent, ou des Augmentations d'une Compétence : une à son choix, ou, `aNu`, toutes. `auHasard` : tiré
   *  parmi tout ce que `parmi` nomme ; sinon il le choisit dans la première sorte qui en a, `horsCarriere` hors de sa Carrière
   *  actuelle. `parDR` : un acquis par DR. Rien à perdre : `aDefaut`. `ouvreALAuteur` : l'auteur pourra l'acheter, ou l'a aussitôt s'il
   *  n'est pas un héros. Un Talent qu'une option de création octroie ne se perd pas. TOS 28 l.115-117 ; EDOC 13 l.295 */
  perdreUnAcquis: nommerChamps(z.strictObject({
    op: z.literal('perdreUnAcquis'),
    parmi: listeSansCle(z.array(sorteDAcquisSchema).min(1)),
    auHasard: z.literal(true).optional(),
    parDR: perSLSchema.optional(),
    aNu: z.literal(true).optional(),
    horsCarriere: z.literal(true).optional(),
    aDefaut: nommerChamps(perteDeCaracteristiqueSchema.superRefine((_v, ctx) => marquerOpAtteinte(ctx)), metaDesChamps(perteDeCaracteristiqueSchema, { exigees: true })).optional(),
    ouvreALAuteur: z.literal(true).optional(),
    /** L'acquis désigné, une fois le choix fait ou le dé tombé. */
    talent: refOuSpec('talent').optional(),
    skill: refOuSpec('skill').optional(),
  }).refine((o) => !o.parDR || o.auHasard, { path: ['parDR'], message: '« parDR » ôte plusieurs acquis tirés (« auHasard »)' })
    .refine((o) => !o.talent || !o.skill, { path: ['skill'], message: 'Un seul acquis se désigne : un Talent ou une Compétence' }), {
    op: { label: 'opération' }, parmi: { label: 'parmi' }, auHasard: { label: 'au hasard' }, parDR: { label: 'par DR' }, aNu: { label: 'Compétence ramenée à sa Caractéristique' },
    horsCarriere: { label: 'hors de la Carrière actuelle' }, aDefaut: { label: 'à défaut' }, ouvreALAuteur: { label: 'l’auteur peut l’apprendre' }, talent: { label: 'Talent désigné' }, skill: { label: 'Compétence désignée' },
  }),
  /** Les DR d'une Focalisation réussie qui canalise l'un des `domaines` sont doublés. TOS 28 l.65 ; MDG 02 l.185 */
  drDeFocalisationDouble: nommerChamps(z.strictObject({ op: z.literal('drDeFocalisationDouble'), domains: refs('domain', { min: 1 }) }), { op: { label: 'opération' }, domains: { label: 'Vents canalisés', texte: { regime: 'technique' } } }),
  /** Le porteur et l'auteur de l'effet se donnent leurs Traits psychologiques, le temps de l'effet. TOS 28 l.190 */
  partagerLesTraitsPsy: nommerChamps(z.strictObject({ op: z.literal('partagerLesTraitsPsy') }), { op: { label: 'opération' } }),
  /** `localisationVisee` — passif : le porteur vise sans pénalité une Localisation de la cible du Sort, que la pose fige en son id. PDTC 27 l.63 */
  localisationVisee: nommerChamps(z.strictObject({ op: z.literal('localisationVisee'), cibleDuSort: z.union([variante('La cible du Sort', z.literal(true)), variante('Son id', z.string())]) }), { op: { label: "opération" }, cibleDuSort: { label: "celui que le Sort vise", texte: { regime: "technique" } } }),
  /** Les Caractéristiques de base `characteristics` du porteur prennent la valeur de celles de l'auteur de l'effet. LSS 55 l.59.
   *  `contre` : celles du porteur valent celles de la cible du Sort, le temps du Sort, aux seuls Tests qui l'opposent à elle. DSLF 022 l.37 */
  copierCaracteristique: nommerChamps(z.strictObject({ op: z.literal('copierCaracteristique'), characteristics: listeSansCle(z.array(charKeySchema).min(1)), contre: enumNomme({ cibleDuSort: 'la cible du Sort' }).optional() }), { op: { label: "opération" }, characteristics: { label: "caractéristiques" }, contre: { label: "face à", hint: "Absent : celles de l’auteur, pour de bon" } }),
  /** LDB 09 l.481 ; CRB 028 l.222 */
  mouvementOuAction: nommerChamps(z.strictObject({ op: z.literal('mouvementOuAction') }), { op: { label: "opération" } }),
  /** VDM 12 l.48 ; CRB 099 l.15 */
  castingNumberMod: nommerChamps(z.strictObject({ op: z.literal('castingNumberMod'), modificateur: castingNumberModDe(ouReserve(idDe('domain', undefined, { nue: true }), ARG_TEMPLATE)) }), { op: { label: "opération" }, modificateur: { label: "modificateur de Niveau d’Incantation" } }),
  /** ADE II 04 l.448 */
  multiplieLesSorts: nommerChamps(z.strictObject({
    op: z.literal('multiplieLesSorts'), axe: enumNomme({ portee: 'Portée', duree: 'Durée' }), facteur: z.number().int().min(2),
  }), { op: { label: "opération" }, axe: { label: "axe multiplié" }, facteur: { label: "facteur" } }),
  /** Lu par `applyMiscast` (`noyau/combat/contrecoupDuSort.ts`). ADE II 04 l.450 */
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
  /** Lu par `proposerDAnnulerLaMaladresse` (`noyau/combat/passive.ts`). DPG 34 l.383 */
  maladresseEvitable: nommerChamps(z.strictObject({ op: z.literal('maladresseEvitable') }), { op: { label: "opération" } }),
  /** Ce que la magie ne coûte plus au porteur : l'interruption de sa Focalisation (`checkFocusInterruption`), ou les Points de
   *  Corruption qui viennent d'un Sort (`recoitLaCorruption`). HEPG 46 l.71 ; HEPG 47 l.73 */
  magieSure: nommerChamps(z.strictObject({ op: z.literal('magieSure'), contre: enumNomme({ interruption: 'l’interruption de la Focalisation', corruption: 'la Corruption des Sorts' }) }), { op: { label: "opération" }, contre: { label: 'à l’abri de' } }),
  /** Lu par `exposeAuxVents` (`noyau/combatOrParty.ts`). ADE II 04 l.181 */
  ventsSurLesSorts: nommerChamps(z.strictObject({ op: z.literal('ventsSurLesSorts'), radiusM: z.number().positive() }), { op: { label: "opération" }, radiusM: { label: "rayon en mètres" } }),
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
    domains: refs('domain', { min: 1 }).optional(),
    familles: z.array(castingKindSchema).min(1).optional(),
    auTest: enumNomme({ plusForte: 'La plus forte seule', nuisible: 'Chacune, d’un Sort nuisible', chacune: 'Chacune, de tout Sort' }).optional(),
  }), {
    op: { label: "opération" },
    amount: { label: "quantité", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    domains: { label: 'Domaines affaiblis', texte: { regime: "technique" } },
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
    spell: enumNomme({ ouvert: 'sort ouvert par un effet', dissipe: 'sort que le porteur vient de dissiper' }).optional(),
    spells: refs('spell', { min: 1 }).optional(),
    /** Tout double de ses Tests d'Incantation et de Focalisation tire une Imparfaite, que rien ne prévient ; il n'incante plus de
     *  Critique. HEPG 42 l.123-125 */
    doublesImparfaits: enumNomme({ mineure: 'Mineure', majeure: 'Majeure' }).optional(),
    /** Ses Tests de cette sorte échouent sur un double. HEPG 42 l.123-125 */
    doublesRates: enumNomme({ dissipation: 'pour dissiper', horsMagie: 'de ses Actions sans magie' }).optional(),
    /** Avec `mod` : les Tests qui se servent de ce Domaine. LDB 48 l.197 */
    domain: ref('domain').optional(),
    ...champsDuModExecute,
    rounds: formulaSchema.optional(),
    minutes: formulaSchema.optional(),
    heures: formulaSchema.optional(),
    jours: formulaSchema.optional(),
    semaines: formulaSchema.optional(),
  }).refine((o) => o.jours === undefined || o.semaines === undefined, { path: ['semaines'], message: 'Une durée de contrecoup s’exprime en jours ou en semaines.' })
    .refine((o) => o.domain === undefined || (o.mod !== undefined && !o.blocked && !o.maxZeroDR), { path: ['domain'], message: 'Un Domaine borne un modificateur (« mod »), jamais une interdiction ni un plafond.' }), { op: { label: "opération"  }, skill: { label: "Compétence" }, mod: { label: "modificateur" }, blocked: { label: "bloqué" }, maxZeroDR: { label: "plafond de zéro DR" }, dissipation: { label: "dissipation comprise" }, spell: { label: "sorts visés" }, spells: { label: "sorts nommés", texte: { regime: "technique" } }, doublesImparfaits: { label: "Incantation Imparfaite sur tout double" }, doublesRates: { label: "Tests ratés sur un double" }, domain: { label: "Domaine du sort" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' }, rounds: { label: "Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, minutes: { label: "minutes" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, heures: { label: "heures" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, semaines: { label: "semaines", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** `duLieu` : la spécialisation est le Savoir des régions où se tient le porteur, tant qu'il y est ; `remise` : les PX ôtés
   *  à l'Augmentation que sa Carrière lui donnait déjà. LDB 10 l.70, l.467, l.745, l.891 ; CRB 021 l.566 */
  grantCareerSkill: declarerPayload({ op: z.literal('grantCareerSkill'), skill: aChoix('skill'), duLieu: z.literal(true).optional(), remise: z.number().int().min(1).optional() }, { op: { label: "opération" }, skill: { label: "Compétence" }, duLieu: { label: "du lieu", hint: "La spécialisation est le Savoir des régions où se tient le porteur" }, remise: { label: "remise en PX", hint: "Quand la Carrière donne déjà la Compétence" } }),
  grantCareerTalent: declarerPayload({ op: z.literal('grantCareerTalent'), talent: aChoix('talent') }, { op: { label: "opération" }, talent: { label: 'Talent' } }),
  ouvrirDesTalents: nommerChamps(z.strictObject({
    op: z.literal('ouvrirDesTalents'), talents: listeSansCle(z.array(refOuSpec('talent')).min(1)), pxParConnu: z.number().int().positive(), inclus: z.number().int().nonnegative(),
  }), { op: { label: "opération" }, talents: { label: 'Talents' }, pxParConnu: { label: 'PX par Talent connu' }, inclus: { label: 'Talents déjà comptés' } }),
  /** `enPlus` : ce nombre de niveaux du Talent est gagné, possédé ou non, sans compter à son Maxi, le plus haut lancer seul.
   *  LDB 42 l.136 ; LDB 40 l.19 ; LDB 46 l.119 ; LSS 41 l.77 */
  grantTalent: declarerPayload({ op: z.literal('grantTalent'), talent: aChoix('talent'), envers: reserve(z.literal('personneChoisie').optional()), sAjoute: reserve(z.literal(true).optional()), contexte: contexteDeTestSchema.optional(), jusquALaFinDuTourDuPorteur: z.literal(true).optional(), durationRounds: formulaSchema.optional(), enPlus: formulaSchema.optional(), parDR: formuleParDRSchema.optional(), ...champsDuModExecute }, { op: { label: "opération" }, talent: { label: 'Talent' }, envers: { label: 'envers une personne', hint: 'La spécialisation au choix est la personne que propose l’option' }, sAjoute: { label: 's’ajoute', hint: 'Un Niveau de plus que ceux que le porteur a déjà, au-delà du Maxi, octroyé à qui n’a pas le Talent ; chaque exemplaire compte' }, contexte: { label: 'le seul contexte où il sert', hint: 'Vide : partout' }, jusquALaFinDuTourDuPorteur: { label: 'jusqu’à la fin du Tour du porteur' }, durationRounds: META_D_ECHEANCE.durationRounds, enPlus: { label: 'niveaux gagnés', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, parDR: { label: 'niveaux de plus par DR' }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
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
    spell: ref('spell').optional(),
    deLaBenediction: z.literal(true).optional(),
    competenceDeGain: z.literal(true).optional(),
    cessible: z.literal(true).optional(),
    /** Les points de Chance que coûte l'inversion d'un Test raté, et de lui seul. ZI 13 l.654 */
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
    .refine((o) => !(o.spell && o.deLaBenediction), { path: ['deLaBenediction'], message: 'Le jeton vise un sort nommé ou la Bénédiction de l’établissement choisi, pas les deux.' })
    .refine((o) => !(o.skill && o.competenceDeGain), { path: ['competenceDeGain'], message: 'Le jeton vise une Compétence nommée ou la Compétence de gain, pas les deux.' })
    .refine((o) => !(o.cessible && o.sens), { path: ['cessible'], message: 'Seule une inversion se cède à un allié.' })
    .refine((o) => o.coutEnChance === undefined || !(o.sens || o.comptePour !== undefined), { path: ['coutEnChance'], message: 'Seule une inversion se paie de Chance.' })
    .refine(cibleUnique, CIBLE_UNIQUE), { op: { label: "opération"  }, skill: { label: "Compétence" }, characteristic: { label: "Caractéristique du Test" }, contexte: { label: "contexte du Test" }, comptePour: { label: "dé compté", hint: "Absent : le dé s’inverse" }, illimite: { label: "jamais consommé" }, sens: { label: "Avantage ou Désavantage" }, movementOnly: { label: "Déplacement uniquement" },
    durationRounds: META_D_ECHEANCE.durationRounds, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, jusquALaFinDuTourDuPorteur: { label: "Jusqu’à la fin du Tour du porteur" }, activite: { label: "Activité dont les Tests sont visés" }, entreDeuxAventures: { label: "entre deux aventures seulement" }, spell: { label: "sort dont le Test de lancement est visé" }, deLaBenediction: { label: "Bénédiction de l’établissement choisi" }, competenceDeGain: { label: "Compétence de gain du porteur" }, cessible: { label: "sert aussi le Test d’un allié" }, coutEnChance: { label: "points de Chance par Test raté inversé" }, ...META_DE_CIBLE, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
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
    /** Déclarée, sa durée ne court qu'une fois joué par le malade un Test de cette Caractéristique. VDM 12 l.916 */
    apresUnTest: ref('characteristic').optional(),
    contraction: z.literal(false).optional(),
  }).superRefine((o, ctx) => {
    if (o.apresUnTest && (o.duration === undefined || o.contraction === false)) ctx.addIssue({ code: 'custom', path: ['apresUnTest'], message: 'La durée qui attend un Test est celle que donne la contraction.' });
    if (o.contraction === false && o.incubation !== undefined) ctx.addIssue({ code: 'custom', path: ['incubation'], message: 'Une maladie que l’opération ne contracte pas n’a pas d’incubation.' });
    if (o.contraction !== false && o.disease === undefined && !o.parLAuteur) ctx.addIssue({ code: 'custom', path: ['disease'], message: 'Une maladie contractée se nomme, ou est celle du porteur que l’auteur contracte (« parLAuteur »).' });
    if (o.parLAuteur && o.disease !== undefined) ctx.addIssue({ code: 'custom', path: ['disease'], message: '« parLAuteur » contracte la maladie du porteur : elle ne se nomme pas.' });
  }), {
    op: { label: "opération"  },
    disease: { label: "maladie", texte: { regime: "technique"}, hint: "Absente : la maladie dont le symptôme joue cette opération" },
    parLAuteur: { label: "celle du porteur, contractée par l’auteur" },
    incubation: { label: "incubation", hint: "Absente : celle de la maladie" },
    duration: { label: "durée", hint: "Absente : celle de la maladie ; sans contraction, ce qui prolonge la maladie portée" },
    apresUnTest: { label: "durée comptée après un Test de", hint: "Vide : dès que la maladie se déclare" },
    contraction: { label: "contraction", hint: "Faux : seule la maladie déjà portée se prolonge" },
  }),
  reduceDiseaseDays: nommerChamps(z.strictObject({
    op: z.literal('reduceDiseaseDays'),
    jours: z.number().nonnegative().optional(),
    dice: diceSpecSchema.optional(),
    disease: ref('maladie').optional(),
    oncePerDisease: z.boolean().optional(),
    joursParDR: perSLSchema.optional(),
  }), { op: { label: "opération"  }, jours: { label: "jours" }, dice: { label: "dés" }, disease: { label: "maladie", texte: { regime: "technique"} }, oncePerDisease: { label: "une fois par maladie" }, joursParDR: { label: "jours par DR" } }),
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
    appearance: ref('apparence').optional(),
    objet: objetDonneSpecialisableSchema.optional(),
    /** ADE II 04 l.41 */
    identified: z.literal(false).optional(),
    sortTire: sortTireSchema.optional(),
    target: tableDeCiblesSchema.optional(),
    custom: z.string().optional(),
    count: formulaSchema.optional(),
    parDR: perSLSchema.optional(),
    /** Le nombre compte les unités d'une munition, et non ses lots (`packSize`). LSS 42 l.79 */
    aLUnite: z.literal(true).optional(),
    /** L'objet vient de la cible du Flow (`ItemInstance.provenance`), ou de la nature (`ItemInstance.sauvage`). EDOC 13 l.493 ; DSLF 079 l.25 */
    provenance: enumNomme({ target: 'la cible', nature: 'la nature' }).optional(),
    /** Le nombre donné vaut ⌊(`count` + `parDR`) / `parTranche`⌋, 1 au moins. DSLF 121 l.15 ; MyEdO/game#7466 */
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
    /** Une copie, que refuse le marchand dont c'est la marchandise (`refusDeLaReplique`). VDM 05 l.515-521 */
    replique: z.literal(true).optional(),
    /** La potion que brasse le Flow (`OpsCtx.cuvee`), `count` doses en un lot ; rien sans cuvée. VDM 12 l.387 */
    cuvee: z.literal(true).optional(),
    /** L'état où naît l'objet. VDM 12 l.424, l.744 */
    etat: ref('etatDObjet').optional(),
  }).refine((o) => !o.cuvee || (!o.objet && o.custom === undefined && !o.aChoisir && !o.aComposer), { path: ['cuvee'], message: 'giveTrapping : la cuvée est l’objet donné, la donnée n’en nomme aucun autre.' }).refine((o) => !o.aChoisir || (!o.objet && o.custom === undefined && !o.aComposer), { path: ['aChoisir'], message: 'giveTrapping : l’objet à choisir se retient sous une option « parmi », la donnée n’en nomme aucun.' }).refine((o) => !o.aComposer || (!o.objet && o.custom === undefined && !o.qualities), { path: ['aComposer'], message: 'giveTrapping : l’objet à composer se choisit avec l’Activité, la donnée n’en nomme aucun.' }), (lire) => {
    const { specAuCatalogue } = lire.specialisations('trapping');
    const cat = lire.catalogueLu('trapping', 'obsessions.json', 'tables.json');
    return ({ objet, sortTire, target: cible }, ctx) => {
      if (!cible) return;
      if (!objet || objet.spec !== undefined || sortTire) {
        ctx.addIssue({ code: 'custom', path: ['target'], message: 'La Cible tirée est la spécialisation d’un objet donné sans spécialisation ni Sort tiré.' });
        return;
      }
      const refuse = groupeTirableRefuse(cible.id, objet.id, specAuCatalogue, cat());
      if (refuse) ctx.addIssue({ code: 'custom', path: ['target'], message: `Objet « ${objet.id} » : la table de Cibles « ${cible.id} » tire un Groupe absent de ses spécialisations (« ${refuse} »…).` });
    };
  })), { op: { label: "opération"  }, appearance: { label: "apparence" }, objet: { label: "objet" }, identified: { label: "identifié", hint: "Ne se pose qu’à « faux » : l’objet arrive non identifié" }, sortTire: { label: "Sort tiré que porte l’objet" }, target: { label: "Cible tirée que porte l’objet" }, custom: { label: "profil personnalisé" , texte: { regime: "designation"} }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, parDR: { label: "par DR" }, aLUnite: { label: 'compté à l’unité' }, provenance: { label: "vient de" }, parTranche: { label: "un objet par tranche de" }, price: { label: "prix" }, qualities: { label: "Atouts ajoutés" , texte: { regime: "technique"} }, aComposer: { label: "à composer avec l’Activité" }, aChoisir: { label: 'objet choisi sous une option' }, jusquAuTerme: { label: 'repris au terme de la Durée' }, cuvee: { label: "doses de la cuvée brassée" }, etat: { label: "état à la naissance" }, replique: { label: 'une réplique qu’un artisan reconnaît' } }),
  /** L'auteur choisit un adversaire en vue, puis lesquels de ses invoqués de ce Sort l'attaquent (`crochetsDInvocation`) : `nombre` au
   *  plus, tous sans lui ; sur un autre que l'auteur, il est la cible. `uneFois` : l'attaque donnée, l'invoqué disparaît. LDB 49 l.85 ;
   *  LDB 50 l.43 ; ADE3 64 l.29 ; CRB 073 l.31 */
  donnerUnOrdre: nommerChamps(z.strictObject({ op: z.literal('donnerUnOrdre'), count: formuleSansTirageSchema.optional(), once: z.literal(true).optional() }), {
    op: { label: 'opération' }, count: { label: 'invoqués au plus', hint: 'Absent : tous', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    once: { label: 'disparaît, son attaque donnée' },
  }),
  /** `aDistance` : l'invocation se tient à tant de mètres du lanceur ; `envers` : l'état psychologique qu'elle éprouve envers
   *  lui ; la créature réservée est le Serviteur du dieu offensé (`GodData.serviteur`).
   *  `poste` : les invoqués sont des gens de ce poste de l'établissement du héros (`MarqueDeSorte.poste`), un de moins par
   *  homme qui y manque ; un mort en quitte le poste (`noyau/summonFlow.ts`). DSLF 059 l.33 ; DSLF 060 l.49 ;
   *  LDB 40 l.73, l.84, l.93 */
  summon: nommerChamps(affinerAvecCatalogues(z.strictObject({
    op: z.literal('summon'),
    creature: ref(ouReserve(idDe('creature'), enumNomme({ [SERVITEUR_DIVIN]: 'Serviteur de sa divinité', [ARG_TEMPLATE]: 'la créature que nomme le Rituel' }))),
    count: formulaSchema,
    poste: nommerChamps(z.strictObject({ sorte: ref('serviceDeLieu'), id: z.string().min(1) }), { sorte: { label: 'sorte de l’établissement du héros' }, id: { label: 'poste', texte: { regime: 'technique' } } }).optional(),
    countParDR: perSLEnFormuleSchema.optional(),
    /** LDB 50 l.94, l.106 */
    etats: refs('etat', { min: 1 }).optional(),
    /** Les Caractéristiques que la créature tient du lanceur, à la place des siennes. VDM 04 l.494 ; VDM 10 l.307, l.391 */
    characteristics: z.partialRecord(charKeySchema, formuleSansTirageSchema).optional(),
    /** VDM 08 l.447 */
    movement: z.literal(true).optional(),
    /** Sa Perception vaut cette Compétence du lanceur. HEPG 42 l.181 */
    perceptionDe: refOuSpec('skill').optional(),
    addTraits: listeSansCle(z.array(traitInvoqueSchema)).optional(),
    /** Ses Traits facultatifs, posés comme à toute créature du bestiaire : une Taille remplace celle de sa fiche. LDB 76 l.45 ; LDB 85 l.340 ; VDM 02 l.468-493 */
    facultatifs: listeSansCle(z.array(traitInstanceSchema).min(1)).optional(),
    size: sizeCategorySchema.optional(),
    camp: campDeLInvocationSchema.optional(),
    /** `soi` : l'invoqué agit de lui-même (`Combatant.aiControlled`) ; absent, son camp dit qui le joue. PDTC 27 l.137 ; EDOC 13 l.443 */
    conduite: conduiteDuCombattantSchema.optional(),
    /** Ce qui retient la créature : `metres` au plus de sa place d'arrivée, du lanceur, ou du feu d'où elle sort. `sursis` : elle le
     *  passe, et il lui reste ces Rounds, comptés sur elle ; sans lui, elle ne le passe pas (`laisseDe`). `retour` : sa fin de Tour la
     *  ramène auprès du lanceur. RM 48 l.435 ; VDM 09 l.433 ; VDM 10 l.307, l.393 */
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
    /** VDM 11 l.504 ; VDM 04 l.494 */
    empoigne: z.literal(true).optional(),
    /** La cible de l'op se retrouve Engagée par elle. LDB 49 l.85 ; CRB 072 l.104 */
    engage: z.literal(true).optional(),
    despawnIfCasterDown: z.boolean().optional(),
    aDistance: formulaSchema.optional(),
    envers: ref(idDe('psychology', undefined, { nue: true })).optional(),
    /** Elle surgit de la cible de l'op, que le lanceur soit là ou non. EDOC 13 l.443 */
    surLaCible: z.literal(true).optional(),
    /** Deux créatures de ce Sort n'attaquent pas la même cible dans un Round (`detourneDe`). VDM 10 l.393 */
    ciblesDistinctes: z.literal(true).optional(),
    /** Ses Traits sans effet le temps du Sort, qu'elle lui survit. EDOC 13 l.321 */
    traitsSuspendus: refs('trait', { min: 1 }).optional(),
    /** Sa vie s'écoule à demi tant qu'elle se tient en un lieu qui remplit la Condition. VDM 02 l.657, l.764 */
    dureeDouble: z.lazy(() => conditionSchema).optional(),
    /** Elle ne repart pas avec le Sort. HEPG 46 l.173 */
    demeure: z.literal(true).optional(),
    /** Elle naît au milieu de la zone de ce Sort du lanceur, qui dure autant qu'elle (`tenirLaZone`, `noyau/summonFlow.ts`). VDM 02 l.632 */
    dansLaZone: ref('spell').optional(),
    /** Les Rounds qu'elle tient ; absent, ceux du Sort. HEPG 46 l.167 */
    durationRounds: formuleSansTirageSchema.optional(),
  }), (lire) => {
    const cat = lire.catalogueLu('serviceDeLieu');
    const ciblage = lireLesCiblesPsy(lire);
    return ({ poste, envers }, ctx) => {
      if (envers && !ciblage.varianteAdmise(envers.id, 'individu')) ctx.addIssue({ code: 'custom', path: ['envers'], message: `« ${envers.id} » ne vise pas un individu : voir ses « targets » (psychology.json).` });
      if (poste && !entreeDe('lieuxServices', poste.sorte.id, cat())?.marques?.some((m) => m.id === poste.id && m.poste)) ctx.addIssue({ code: 'custom', path: ['poste', 'id'], message: `« ${poste.id} » n’est pas un poste de la sorte ${poste.sorte.id}.` });
    };
  }), { op: { label: "opération"  }, perceptionDe: { label: "Perception égale à cette Compétence du lanceur", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, dureeDouble: { label: 'durée de vie doublée si', hint: 'Jugée sur le lieu où elle se tient' }, demeure: { label: 'reste après le Sort' }, dansLaZone: { label: 'naît dans la zone du Sort' }, engage: { label: 'engage la cible à l’arrivée' }, durationRounds: { label: 'Rounds de présence', hint: 'Vide : ceux du Sort', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, aDistance: { label: "distance du lanceur en mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, envers: { label: "état psychologique envers le lanceur", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, creature: { label: "créature" }, poste: { label: "gens du poste" }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, countParDR: { label: "nombre par DR" }, etats: { label: "États à l’arrivée", texte: { regime: "technique" } }, characteristics: { label: "Caractéristiques tirées du lanceur" }, movement: { label: "Mouvement du lanceur" }, addTraits: { label: "traits ajoutés" }, facultatifs: { label: "Traits facultatifs", hint: "Une Taille remplace celle de sa fiche" }, size: { label: "Taille"  }, camp: { label: "camp" }, conduite: { label: "conduite" }, laisse: { label: "distance à ne pas passer" }, empoigne: { label: "empoigner sa cible à l’arrivée" }, despawnIfCasterDown: { label: "disparaître avec le lanceur" }, surLaCible: { label: "surgit de la cible" }, ciblesDistinctes: { label: "une cible chacune dans le Round" }, traitsSuspendus: { label: "Traits suspendus le temps du sort", hint: "La créature reste une fois le sort achevé", texte: { regime: "technique" } } }),
  /** Le véhicule de l'auteur, ou la coque elle-même, avance de son allure, le long de son cap, ou joue le tracé que paie sa réserve
   *  (`avancerLaCoque`, `noyau/conduiteDeCoque.ts`) ; `vers` le vire et le mène jusqu'à la cible, `reste` finit cette avance : une
   *  manœuvre sur la route du véhicule les porte (`defs/creatures/maneuvers.ts`) ; `direction` le lance tout droit, de toute sa réserve, au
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
    foyer: nommerChamps(z.strictObject({ radiusM: z.number().positive(), etat: ref('etat'), rendu: ref('rendu').optional() }), { radiusM: { label: "rayon (m)" }, etat: { label: "État infligé" }, rendu: { label: "rendu" } }).optional(),
    camp: campDeLInvocationSchema.optional(),
    cancelFlag: z.string().optional(),
  }).refine((o) => (o.delayDays === undefined) !== (o.delayRounds === undefined), { message: 'Le délai se dit en jours ou en Rounds, l’un des deux.' }).refine((o) => !o.foyer || o.delayRounds !== undefined, { path: ['foyer'], message: 'Un foyer brûle un délai en Rounds.' }), { op: { label: "opération"  }, creature: { label: "créature" }, delayDays: { label: "délai en jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, delayRounds: { label: "délai en Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, blessures: { label: "Blessures au retour" }, foyer: { label: "foyer jusqu’au retour" }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, camp: { label: "camp" }, cancelFlag: { label: "drapeau d’annulation" , texte: { regime: "technique"} } }),
  /** `entiere` : une Caractéristique que la forme n'a pas est nulle, et ses Compétences remplacent les Talents et Compétences
   *  du porteur (VDM 11 l.459). LDB 48 l.23-25 ; VDM 11 l.464-466 ; CRB 071 l.27 */
  polymorph: nommerChamps(z.strictObject({
    op: z.literal('polymorph'),
    creatures: refs('creature', { min: 1 }),
    remplace: z.array(charKeySchema).min(1),
    movement: z.literal(true).optional(),
    entiere: z.literal(true).optional(),
    sansTraits: listeSansCle(z.array(traitInstanceSchema).min(1)).optional(),
    facultatifs: nommerChamps(z.strictObject({ dr: z.number().int().min(1), sansTraits: listeSansCle(z.array(traitInstanceSchema).min(1)).optional() }), {
      dr: { label: "coût en DR" }, sansTraits: { label: "Traits exclus" },
    }).optional(),
  }), {
    op: { label: "opération"  }, creatures: { label: "formes", hint: "Le lanceur en choisit une", texte: { regime: "technique" } }, remplace: { label: "caractéristiques remplacées" }, movement: { label: "Mouvement remplacé" }, entiere: { label: "remplace le profil entier", hint: "Les Talents et les Compétences aussi" },
    sansTraits: { label: "Traits exclus" }, facultatifs: { label: "Traits facultatifs", hint: "Chacun se prend une fois, au prix de Surincantation" },
  }),
  testMod: declarerPayload({
    op: z.literal('testMod'),
    amount: formulaSchema,
    parDR: perSLSchema.optional(),
    characteristic: charKeySchema.optional(),
    movementOnly: z.boolean().optional(),
    sense: senseSchema.optional(),
    diseases: refs('maladie').optional(),
    skills: listeSansCle(z.array(refOuSpec('skill', undefined, 'specSeule', ouReserve(idDe('skill'), ARG_TEMPLATE)))).optional(),
    exceptSkills: listeSansCle(z.array(ref('skill'))).optional(),
    attaque: porteeDAssautSchema.optional(),
    unite: enumNomme({ dr: 'en DR', desavantage: 'en Désavantage', avantage: 'en Avantage', /** ADE II 04 l.160 */ cran: 'en crans de Difficulté' }).optional(),
    /** La Difficulté que ses crans ne passent pas (`cransPassifs`). ISS 15 l.19 */
    jusqua: difficultySchema.optional(),
    /** Le Sort dissipé vise le porteur. VDM 05 l.282 */
    siVise: z.literal(true).optional(),
    duBras: z.literal(true).optional(),
    weaponHand: mainSchema.optional(),
    contexte: contexteDeTestSchema.optional(),
    psychTypes: refs('psychology', { min: 1 }).optional(),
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
     *  (`domaineAssocie`). HEPG 16 l.42 ; VDM 04 l.429 */
    domains: z.array(ouReserve(idDe('domain'), ARG_TEMPLATE)).min(1).optional(),
    /** Tout Test hors de ce contexte. HEPG 16 l.42 */
    saufContexte: contexteDeTestSchema.optional(),
    /** La Condition jugée au Test, sur le testeur et l'autre partie (`contexteDuTesteur`, `engine/skills.ts`). VDM 08 l.548 ;
     *  ADE3 34 l.55 */
    when: z.lazy((): z.ZodType<ConditionDuTest> => conditionDuTestSchema).optional(),
    /** Il s'éteint au premier Test de sa portée que son porteur jette (`prochainsConsommes`), ou à celui où il le joue
     *  (`modificateurAuChoix`, `engine/conditions.ts`).
     *  VDM 05 l.448 ; VDM 07 l.354, l.452 */
    usage: usageDeTestModSchema.optional(),
    /** Les DR d'un Test réussi seulement. ADE3 34 l.55 */
    surReussite: z.literal(true).optional(),
    /** L'effet durable qui le porte : une seule pose à la fois. MSRC 04 l.211 */
    effet: effetDurableSchema.optional(),
    durationMinutes: formulaSchema.optional(),
    durationDays: formulaSchema.optional(),
    ...champsDuModExecute,
    ...CHAMPS_D_ECHEANCE,
  }, { ...META_D_ECHEANCE, durationMinutes: { label: 'durée en minutes', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, contexte: { label: "contexte du Test", hint: "Absent : tout Test" }, siVise: { label: "contre un Sort qui vise le porteur" }, surReussite: { label: 'sur un Test réussi seulement' }, psychTypes: { label: "Traits Psychologiques résistés", hint: "Absent : tout Trait Psychologique", texte: { regime: "technique" } }, op: { label: "opération"  }, amount: { label: "quantité", texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, characteristic: { label: "caractéristique" }, movementOnly: { label: "Mouvement uniquement" }, parDR: { label: "par DR" }, sense: { label: "sens"  }, diseases: { label: "maladies" , texte: { regime: "technique"} }, skills: { label: "Compétences visées" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} }, exceptSkills: { label: "Compétences exclues" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} }, attaque: { label: "Tests d’attaque seuls" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, jusqua: { label: "sans dépasser la Difficulté" }, terrain: { label: "dans le terrain" }, groupes: { label: "envers les groupes", texte: { regime: "technique" } }, groupesAdverses: { label: "envers les Groupes des adversaires en présence" }, domains: { label: "Domaines du lancement", hint: "Absents : tout Domaine", texte: { regime: "technique" } }, saufContexte: { label: "sauf dans le contexte", hint: "Exclusif du contexte" }, menace: { label: "menace résistée", hint: "Absente : tout Test", texte: { regime: "technique" } }, when: { label: "quand", hint: "Absent : à tout Test de sa portée" }, usage: { label: "usage", hint: "Absent : à chaque Test de sa portée" }, effet: { label: "effet durable" }, durationDays: { label: "durée en jours", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' }, duBras: { label: "Tests du bras" }, weaponHand: { label: "main de l’arme"  } }, verifierLeModDeTest),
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
    /** VDM 07 l.452 */
    usage: usageDeModificateurSchema.optional(),
    /** DPG 34 l.231 */
    incantation: z.literal(true).optional(),
    ...champsDuMilieu,
  }), { ...META_DU_MILIEU, op: { label: "opération" }, mode: { label: "portée de l’assaut" }, amount: { label: "quantité" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, flankRear: { label: "par le flanc ou par derrière" }, rangee: { label: "rangée de la table d’attaque", hint: "Comptée une fois avec la même rangée du Test" }, saufAttaquant: { label: "sauf contre un attaquant qui porte" }, bouclierSansEffet: { label: "bouclier de la cible sans effet", hint: "Il oppose encore l’attaque, sans PA ni Défensive" }, localisationAuChoix: { label: "Localisation au choix de l’attaquant", hint: "Sans la pénalité d’une Localisation visée" }, vs: { label: "attaquant admis", hint: "Absent : tout attaquant" }, usage: { label: "usage", hint: "Absent : à chaque attaque" }, incantation: { label: "au Test d’Incantation aussi", hint: "Celui d’un Sort qui vise le porteur" } }),
  incomingTestMod: nommerChamps(z.strictObject({
    op: z.literal('incomingTestMod'),
    skills: listeSansCle(z.array(refOuSpec('skill')).min(1)).optional(),
    amount: z.number().optional(),
    /** VDM 07 l.153 */
    auMoins: difficultySchema.optional(),
    sense: senseSchema.optional(),
    unite: enumNomme({ dr: 'en DR' }).optional(),
    contexte: contexteDeTestSchema.optional(),
    ...champsDuMilieu,
  }).refine((o) => (o.amount === undefined) !== (o.auMoins === undefined), { path: ['amount'], message: 'Un modificateur ou une Difficulté minimale : l’un des deux.' }), { ...META_DU_MILIEU, op: { label: "opération" }, skills: { label: "Compétences de l’adversaire", hint: "Absentes : tout Test" }, amount: { label: "quantité" }, auMoins: { label: "Difficulté minimale" }, sense: { label: "sens du Test", hint: "Absent : tout sens" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, contexte: { label: "contexte du Test", hint: "Absent : tout Test" } }),
  castWard: nommerChamps(z.strictObject({
    op: z.literal('castWard'),
    radiusM: formulaSchema,
    mod: z.number(),
    /** Les seuls Sorts que la garde gêne. HEPG 37 l.71 */
    spells: refs('spell', { min: 1 }).optional(),
    parDR: formuleParDRSchema.optional(),
  }), { op: { label: "opération" }, radiusM: { label: "rayon" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, mod: { label: "modificateur" }, spells: { label: "Sorts gênés", hint: "Absent : tous", texte: { regime: "technique" } }, parDR: { label: "rayon par DR" } }),
  /** Un phénomène arcanique posé, ceux dont le bonus d'Incantation et de Focalisation est neutralisé, ou le Flux magique que nul ne choisit plus : pour les Tests du
   *  porteur, ou `auLieu` pour ceux de quiconque s'y trouve ; `aDemeure`, le lieu lui-même gagne `pose` et perd `retire`, sur-le-champ ou
   *  `dansJours` jours plus tard (`Scene.magie`) ; `voisin`, c'est le lieu de la pierre gardienne la plus proche sur la même ligne qui change (`megalitheVoisin`, `noyau/magieDuLieu.ts`). HEPG 42 l.51-53, l.71, l.81 ; TOS 27 l.44 ; VDM 02 l.414-426 ; VDM 14 l.223-229 */
  phenomene: nommerChamps(z.strictObject({
    op: z.literal('phenomene'),
    pose: ref('phenomeneArcanique', {
      dr: nommerNoeud(formulaSchema.optional(), { nom: 'DR retenu' }),
      ventsDeMagie: nommerNoeud(z.array(ouReserve(idDe('domain'), ARG_TEMPLATE)).min(1).optional(), { nom: 'Vents du phénomène', texte: { regime: 'technique' } }),
    }).optional(),
    neutralise: refs('phenomeneArcanique', { min: 1 }).optional(),
    fluxSansMaitre: z.literal(true).optional(),
    auLieu: z.literal(true).optional(),
    aDemeure: z.literal(true).optional(),
    retire: refs('phenomeneArcanique', { min: 1 }).optional(),
    dansJours: formulaSchema.optional(),
    voisin: nommerChamps(z.strictObject({ ligne: ref('phenomeneArcanique'), sens: enumNomme({ amont: 'en amont', aval: 'en aval' }) }), { ligne: { label: 'ligne de force' }, sens: { label: 'sens' } }).optional(),
    durationRounds: formulaSchema.optional(),
  }).refine((o) => o.aDemeure || [o.pose, o.neutralise, o.fluxSansMaitre].filter((x) => x !== undefined).length === 1, 'pose un phénomène, en neutralise, ou laisse le Flux sans maître')
    .refine((o) => o.aDemeure ? (o.pose || o.retire) && !o.neutralise && !o.fluxSansMaitre && !o.auLieu && o.durationRounds === undefined : !o.retire && !o.voisin && o.dansJours === undefined, 'à demeure, le lieu gagne `pose` ou perd `retire`, sans autre portée ni durée ; hors de là, ni `retire`, ni `dansJours`, ni `voisin`'), {
    op: { label: "opération" }, pose: { label: "phénomène posé" }, neutralise: { label: "phénomènes neutralisés", texte: { regime: "technique" } }, fluxSansMaitre: { label: "Flux magique sans maître", hint: "Nul ne le choisit depuis un appui arcanique" },
    auLieu: { label: "pour tout le lieu", hint: "Absent : pour les Tests de son porteur" }, aDemeure: { label: "à demeure", hint: "Le lieu lui-même change, sans terme" }, retire: { label: "phénomènes qui cessent", texte: { regime: "technique" } },
    dansJours: { label: "délai en jours", hint: "Vide : sur-le-champ", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, voisin: { label: "au mégalithe voisin", hint: "Vide : au lieu du porteur" }, durationRounds: META_D_ECHEANCE.durationRounds,
  }),
  incomingAdvantage: nommerChamps(z.strictObject({
    op: z.literal('incomingAdvantage'),
    mode: porteeDAssautSchema,
    amount: z.number(),
  }), { op: { label: "opération" }, mode: { label: "portée de l’assaut" }, amount: { label: "quantité" } }),
};
