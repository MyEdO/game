import { INDICE_TEMPLATE, litLIndiceDeLInstance } from '../../../../engine/indiceDeLInstance';
import { libelleDeValeur, metaDesChamps, nommerChamps } from '../../grammaire/meta';
/** LDB 85 */
import { z } from 'zod';
import { castingKindSchema } from '../../grammaire/valeurs/incantation';
import { charKeySchema, valeurParIndiceSchema } from '../../grammaire/valeurs/profil';
import { couvertDifficultySchema } from '../../grammaire/valeurs/difficulte';
import { deDeTirageSchema } from '../../grammaire/valeurs/des';
import { formuleSansTirageSchema } from '../../grammaire/valeurs/formules';
import { issueDEmpoignadeSchema, enumNomme, mutationKindSchema, natureSchema } from '../../grammaire/valeurs/enums';
import { motCleDAttaqueSchema } from '../../grammaire/valeurs/durees';
import { specsSourceSchema } from '../../grammaire/valeurs/sources';
import { tableTotale } from '../../../../lib/tableTotale';

import { idDe, ref, refOuSpec, refs } from '../../grammaire/ref';
import { incompatibleSchema, metaDIncompatible } from '../../grammaire/reference';
import { disciplineDeChasseSchema, harmonieSchema } from '../../grammaire/dressage';
import { tetesMultiplesSchema } from '../../grammaire/porteursDUnTrait';
import { etatSansDegatsSchema } from '../../grammaire/etatSansDegats';
import { seuleGuerisonSchema } from '../../grammaire/seuleGuerison';
import { DECLARABLE_PAR_UN_PORTEUR } from '../../grammaire/sousListes';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { champsDeMarqueFacultative, META_DE_LA_MARQUE } from '../../grammaire/marque';
import { document, exigerLesProvenances } from '../../grammaire/document';
import { provenanceDeValeurSchema } from '../../grammaire/route';
import { champsDAura, psychParTailleSchema, reussiteDOfficeSchema, substitutionDeCaracteristiqueSchema } from '../../grammaire/mecanique/valeursDOp';
import { exigerLeRenduDuGeste, type EntreeAGeste } from '../../grammaire/mecanique/usages';
import { mecaniqueDe, passifsDe } from '../../grammaire/mecanique/declarationsRecursives';
import { porteLaCondition, REGIMES_DES_EFFETS_DECLENCHES } from '../../grammaire/mecanique/regimes';
import { enTexte } from '../../../../lib/enTexte';

export const file = 'traits.json';
export const famille = 'entite';

/** Source du type des capacités et des clés de `suppressesCapabilities`. */
export const traitCapabilitiesSchema = nommerChamps(z.strictObject({
  bonusWoundsBE: z.boolean().optional(),
  /** ADE3 68 l.9, l.35 */
  bonusWoundsBFM: z.boolean().optional(),
  /** ADE3 70 l.45 */
  corruptionPartagee: z.boolean().optional(),
  /** ADE3 70 l.25, l.47 ; VDM 83 l.15 ; MyEdO/game#7465 */
  lienAuMaitre: z.boolean().optional(),
  /** ADE3 70 l.47 ; MyEdO/game#7465 */
  lienDeVie: z.boolean().optional(),
  /** VDM 57 l.199 */
  pasDeGainDElan: z.boolean().optional(),
  /** VDM 69 l.266-274 ; VDM 27 l.228-230 */
  issuesDEmpoignade: z.array(issueDEmpoignadeSchema).min(1).optional(),
  /** VDM 83 l.155, l.159 */
  etatsDeSourceMagique: refs('etat').optional(),
  /** VDM 83 l.189-191 */
  soinMagiqueSeul: z.boolean().optional(),
  /** LDB 85 l.421 ; CRB 115 l.366 ; CRB 108 l.395, l.403 */
  seuleGuerison: seuleGuerisonSchema.optional(),
  /** VDM 83 l.195 */
  sansSubsistance: z.boolean().optional(),
  /** VDM 83 l.142 */
  encombrementDouble: z.boolean().optional(),
  /** Lustria 67 l.127 */
  armuresAuDouble: refs('weaponGroup', { sousListe: 'armour', min: 1 }).optional(),
  /** Lustria 67 l.95 */
  maladiesDesSiensSeules: z.boolean().optional(),
  /** VDM 83 l.151 */
  etatSansDegats: etatSansDegatsSchema.optional(),
  mutationAtSpawn: mutationKindSchema.optional(),
  /** EDOC 104 l.131-133 */
  markMutations: nommerChamps(z.strictObject({
    countDie: z.number(),
    countDivide: z.number(),
    first: mutationKindSchema,
    mentalTable: idDe('mutationTable'),
    physTable: idDe('mutationTable'),
  }), {
    countDie: { label: 'Dé du nombre' },
    countDivide: { label: 'Diviseur du nombre' },
    first: { label: 'Premier type de mutation' },
    mentalTable: { label: 'Table de mutations mentales' },
    physTable: { label: 'Table de mutations physiques' },
  }).optional(),
  swarm: z.boolean().optional(),
  /** LDB 85 l.253 ; CRB 115 l.308 */
  constructionDeNuee: nommerChamps(z.strictObject({ blessures: z.number().int().min(1), capaciteDeCombat: z.number().int() }), {
    blessures: { label: 'Blessures multipliées par' }, capaciteDeCombat: { label: 'Capacité de Combat' },
  }).optional(),
  /** LDB 85 */
  naturalWeapon: nommerChamps(z.strictObject({ ranged: z.boolean().optional() }), { ranged: { label: 'À distance' } }).optional(),
  /** LDB 85 l.205-207 */
  spellcaster: z.boolean().optional(),
  /** LDB 85 l.233 */
  castingKind: castingKindSchema.optional(),
  /** LDB 85 l.239 ; LDB 85 l.170 */
  undead: z.boolean().optional(),
  wardSave: z.boolean().optional(),
  /** Le mot-clé des coups que sa sauvegarde ne peut ignorer. CRB 115 l.88 */
  wardSaveUnlessKeyword: motCleDAttaqueSchema.optional(),
  /** Les Traits dont un porteur Engagé avec celui-ci lui ôte ses sauvegardes de Trait. TOS 17 l.35 */
  wardSaveLostToEngaged: refs('trait', { min: 1 }).optional(),
  /** Le Type que nomme l'argument de l'instance. LDB 85 l.174 */
  damageImmunityByArg: z.boolean().optional(),
  /** Ces Types, quel que soit l'argument de l'instance. CRB 040 l.23 */
  damageImmunity: refs('damageType').optional(),
  spellDomainImmunity: ref('domain').optional(),
  /** RM 06 l.119-121 */
  spellImmunity: z.boolean().optional(),
  /** LDB 85 */
  counterOnDefenseWin: z.boolean().optional(),
  counterRequiresFastParry: z.boolean().optional(),
  counterDeclaredPerLevel: z.boolean().optional(),
  /** LDB 85 l.98 ; CRB 115 l.88, l.362 */
  horsDeCombatAZero: z.boolean().optional(),
  painless: z.boolean().optional(),
  psychImmuneIfAhead: z.boolean().optional(),
  /** CRB 115 l.19 */
  psychImmuneAvecElan: refs('psychology').optional(),
  /** LDB 21 l.33 ; `parsePsychTraits` (`engine/psych/registry.ts`) */
  psychType: idDe('psychology', { horsMarqueurs: ['psychImmune'] }).optional(),
  /** LDB 85 l.179 */
  psychImmune: z.boolean().optional(),
  psychIndice: z.number().optional(),
  /** CRB 115 l.70 */
  substitueLaCaracteristique: substitutionDeCaracteristiqueSchema.optional(),
  /** LDB 85 l.142 ; CRB 115 l.70 */
  reussiteDOffice: reussiteDOfficeSchema.optional(),
  /** LDB 85 l.381-383 ; CRB 115 l.234 */
  psychParTaille: listeSansCle(z.array(psychParTailleSchema)).optional(),
  /** MDG 34 l.56 */
  psychCible: idDe('groupe').optional(),
  /** CRB 115 l.160-166 ; MDG 34 l.56 ; EDOC 104 l.131 */
  psychReciproque: z.literal(true).optional(),
  /** MDG 34 l.56 */
  grantGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
  /** LDB 21 l.31 ; LDB 85 l.150 ; LDB 10 l.504 */
  frenzyCapable: z.boolean().optional(),
  mindless: z.boolean().optional(),
  /** LDB 85 l.142 */
  woundsUseForce: z.boolean().optional(),
  /** LDB 85 l.314 */
  freeTrample: ref('maneuver').optional(),
  bestial: z.boolean().optional(),
  /** Les seules Activités d'un porteur sans Carrière. LDB 85 l.59, l.142, l.335 ; MyEdO/game#7875 */
  activites: refs('activity', { min: 1 }).optional(),
  coldBlooded: z.boolean().optional(),
  stupid: z.boolean().optional(),
  territorial: z.boolean().optional(),
  /** EDOC, page 87 */
  frappeMortelle: z.boolean().optional(),
  /** LDB 14 l.180 */
  skittishMount: z.boolean().optional(),
  /** LDB 85 l.112 ; AA 67 l.9 */
  monture: z.boolean().optional(),
  /** CRB 115 l.354 ; CRB 036 l.242 */
  montureDeGuerre: z.boolean().optional(),
  /** DPG 26 l.21 */
  monturePasPressee: z.boolean().optional(),
  /** AA 68 l.23 */
  chargeDeChoc: z.boolean().optional(),
  /** Lustria 76 l.27 */
  avantageDeCharge: z.number().int().positive().optional(),
  /** Le couvert que le porteur emporte avec lui contre les tirs, selon qu'ils viennent de devant ou d'ailleurs. Lustria 52 l.167 */
  couvertPorte: nommerChamps(z.strictObject({ devant: couvertDifficultySchema, ailleurs: couvertDifficultySchema }), {
    devant: { label: 'De devant' }, ailleurs: { label: 'Des côtés et de derrière' },
  }).optional(),
  /** Lustria 52 l.144 */
  critiqueAuZero: z.literal(true).optional(),
  /** Lustria 52 l.146 */
  imparfaiteMajeureReduite: z.literal(true).optional(),
  /** EDOC 105 l.17 */
  pouvoirEnCommun: nommerChamps(z.strictObject({ dieu: ref('god'), radiusM: formuleSansTirageSchema, max: z.number().int().min(1) }), {
    dieu: { label: 'Dieu', hint: 'Celui dont les Sorts se lancent ainsi' }, radiusM: { label: 'rayon (m)' }, max: { label: 'DR au plus' },
  }).optional(),
  /** ADE II 29 l.187 */
  structResistant: z.boolean().optional(),
  /** ADE II 29 l.191 */
  structImpenetrable: z.boolean().optional(),
  fly: z.boolean().optional(),
  leap: z.boolean().optional(),
  stride: z.boolean().optional(),
  /** LDB 85 l.134 ; CRB 115 l.100 */
  traverseLesSolides: z.boolean().optional(),
  /** LDB 85 l.160-162 */
  autoClimb: z.boolean().optional(),
  /** Éthéré (LDB 85), Fouissement (ZI 14), Tunnelier. MyEdO/game#6075 */
  franchitLesMurs: z.boolean().optional(),
  /** LDB 85 l.160-162 ; LDB 15 l.55 */
  climbFullSpeed: z.boolean().optional(),
  /** MSRC 45-52 */
  noRun: z.boolean().optional(),
  /** LDB 85 l.191 ; CRB 115 l.80-82 */
  seesInDark: z.boolean().optional(),
  /** Les Rounds que sa morsure laisse dormir la victime, une fois détaché. MSRC 52 l.45 */
  wakelessBite: formuleSansTirageSchema.optional(),
  /** MSRC 52 l.19-29 */
  humeurCapricieuse: z.boolean().optional(),
  /** ADE II 12 l.106 */
  encumbranceFactor: z.number().optional(),
  /** ADE II 12 l.106 */
  consumptionFactor: z.number().optional(),
  /** ADE II 12 l.106 */
  facteurDeDose: z.number().int().min(2).optional(),
  /** La Caractéristique d'un Test de lancement, et la Compétence du seul Test où elle vaut, ou que le Trait de Prière
   *  permet de tenter. ADE II 13 l.15 ; Salzenmund 59 l.95 ; LDB 85 l.53-55, l.231-233 */
  castingChar: charKeySchema.optional(),
  castingSkill: refOuSpec('skill').optional(),
  /** ADE II 13 l.13 */
  castingHunger: z.boolean().optional(),
  /** TOS 15 l.251 ; CRB 115 l.154 */
  tetesMultiples: tetesMultiplesSchema.optional(),
}), {
  bonusWoundsBE: { label: 'Bonus de Blessures par Bonus d’Endurance' },
  bonusWoundsBFM: { label: 'Bonus de Force Mentale aux Blessures', hint: 'Ajouté quand les Blessures de la Taille se calculent sur des Bonus sans celui de Force Mentale' },
  lienAuMaitre: { label: 'Liée à son propriétaire', hint: 'La bête ne se cède pas, part avec son propriétaire et sert ses auras de compagnon ; à sa mort elle disparaît, sauf si sa vie est aussi liée à la sienne' },
  lienDeVie: { label: 'Vie liée à son propriétaire', hint: 'La mort de l’un vaut un Trauma à l’autre ; la bête survit à son propriétaire' },
  pasDeGainDElan: { label: 'Sans gain d’Avantage' },
  issuesDEmpoignade: { label: 'Issues de l’Empoignade', hint: 'Les seules que la prise du porteur ouvre quand il gagne le Test opposé ; absentes, celles de toute Empoignade' },
  etatsDeSourceMagique: { label: 'États de source magique seule', hint: 'États que seuls un Sort, un objet magique ou une créature magique posent au porteur ; ses maladies et ses plaies infectées suivent la même règle' },
  soinMagiqueSeul: { label: 'Soigné par la seule magie', hint: 'Ni la Guérison, ni un remède ordinaire, ni une Prière ne soignent le porteur ; le repos le guérit' },
  seuleGuerison: { label: 'Seule guérison des Blessures', hint: 'Le porteur ne regagne de Blessures que par cette attaque, ou par l’un des Traits exceptés' },
  sansSubsistance: { label: 'Sans nourriture ni eau' },
  encombrementDouble: { label: 'Encombrement doublé', hint: 'Tout objet pèse double au porteur, sauf magique ou né avec lui' },
  armuresAuDouble: { label: 'Armures au double Encombrement', hint: 'Matières d’armure qui pèsent double au porteur qui les a sur lui' },
  maladiesDesSiensSeules: { label: 'Maladies des siens seules', hint: 'Le porteur ne contracte que les maladies dont la cible (« Ne touche que ») le désigne' },
  etatSansDegats: { label: 'État sans Dégâts', hint: 'État dont les Dégâts épargnent le porteur d’un Talent, sauf d’une source magique hors d’un Domaine' },
  corruptionPartagee: { label: 'Expositions à la Corruption partagées', hint: 'Une Influence corruptrice qui expose la bête ou son propriétaire expose les deux' },
  mutationAtSpawn: { label: 'Mutations à l’apparition' },
  markMutations: { label: 'Marquer les mutations' },
  swarm: { label: 'Nuée' },
  constructionDeNuee: { label: 'Profil d’une Nuée', hint: 'Ce que gagne la Nuée sur le profil d’une créature type' },
  naturalWeapon: { label: 'Arme naturelle' },
  spellcaster: { label: 'Lanceur de Sorts' },
  castingKind: { label: 'Type d’incantation' },
  undead: { label: 'Mort-vivant' },
  wardSave: { label: 'Sauvegarde de protection' },
  wardSaveUnlessKeyword: { label: 'Sauvegarde sauf contre un coup' },
  wardSaveLostToEngaged: { label: 'Sauvegarde perdue au contact', hint: 'Tant que le porteur est Engagé avec un porteur de l’un de ces Traits, les sauvegardes de ses propres Traits ne jouent plus' },
  damageImmunityByArg: { label: 'Immunité au Type de l’argument' },
  damageImmunity: { label: 'Immunité aux Dégâts' },
  spellDomainImmunity: { label: 'Immunité aux domaines magiques' },
  spellImmunity: { label: 'Immunité à tout Sort' },
  counterOnDefenseWin: { label: 'Riposte après défense réussie' },
  counterRequiresFastParry: { label: 'Riposte avec parade rapide' },
  counterDeclaredPerLevel: { label: 'Riposte déclarée, plafond par Niveau' },
  horsDeCombatAZero: { label: 'Hors de combat à 0 Blessure', hint: 'Quelle que soit la source de la perte' },
  painless: { label: 'Insensible à la douleur' },
  psychImmuneIfAhead: { label: 'Immunité psychologique en supériorité' },
  psychImmuneAvecElan: { label: 'Immunités psychologiques avec Momentum', hint: 'Psychologies auxquelles le porteur est immunisé tant qu’il a du Momentum' },
  psychType: { label: 'Type psychologique' },
  psychImmune: { label: 'Immunité psychologique' },
  psychIndice: { label: 'Indice psychologique' },
  substitueLaCaracteristique: { label: 'Caractéristique substituée', hint: 'Tout Test fondé sur une Caractéristique se fait sur une autre, Compétences comprises' },
  reussiteDOffice: { label: 'Tests réussis d’office', hint: 'Sauf une Caractéristique que le profil porteur du Trait imprime : son Test se jette' },
  psychParTaille: { label: 'Psychologie causée par la Taille', hint: 'Envers qui est plus petit, si la créature est agressive' },
  psychCible: { label: 'Cible psychologique' },
  psychReciproque: { label: 'Psychologie réciproque', hint: 'Les membres de la Cible psychologique portent le même type envers les Groupes accordés, perçus' },
  grantGroups: { label: 'Groupes accordés' },
  activites: { label: 'Activités ouvertes', hint: 'Les seules qu’entreprend un porteur sans Carrière ; un porteur qui a une Carrière les garde toutes' },
  frenzyCapable: { label: 'Frénésie' },
  mindless: { label: libelleDeValeur(natureSchema, 'mindless') },
  woundsUseForce: { label: 'Blessures calculées avec la Force' },
  freeTrample: { label: 'Manœuvre pour une Action de Mouvement', hint: 'Manœuvre que le porteur peut payer de son Action de Mouvement plutôt que de son Avantage' },
  bestial: { label: libelleDeValeur(natureSchema, 'bestial') },
  coldBlooded: { label: 'À sang-froid' },
  stupid: { label: libelleDeValeur(natureSchema, 'stupid') },
  territorial: { label: 'Territorial' },
  frappeMortelle: { label: 'Frappe mortelle', hint: 'Contre un adversaire de toute Taille' },
  skittishMount: { label: 'Monture craintive' },
  monture: { label: 'Accepte un cavalier' },
  montureDeGuerre: { label: 'Monture de guerre', hint: 'Monture menée au combat sans Désavantage' },
  monturePasPressee: { label: 'Course fermée au cavalier', hint: 'Le Test de Chevaucher ne la fait pas courir' },
  chargeDeChoc: { label: 'Charge de choc', hint: 'Sa Charge montée renverse les créatures plus petites sur son passage' },
  pouvoirEnCommun: { label: 'Pouvoir en commun', hint: 'Chaque autre créature du même type à portée ajoute 1 DR au Sort du focaliseur, seul à incanter ce Round' },
  avantageDeCharge: { label: 'Avantage gagné à la Charge', hint: 'Remplace l’Avantage que vaut une course assez longue' },
  couvertPorte: { label: 'Couvert emporté', hint: 'Le couvert que le porteur a partout contre les tirs ; un meilleur couvert du terrain le remplace' },
  critiqueAuZero: { label: 'Incantation Critique au zéro', hint: 'Une Incantation réussie dont les unités font 0 est Critique, comme un double' },
  imparfaiteMajeureReduite: { label: 'Imparfaites Majeures réduites', hint: 'Une Incantation Imparfaite Majeure devient Mineure' },
  structResistant: { label: 'Structure résistante' },
  structImpenetrable: { label: 'Structure impénétrable' },
  fly: { label: 'Vol' },
  leap: { label: 'Bond' },
  stride: { label: 'Foulée' },
  traverseLesSolides: { label: 'Traverse les objets solides', hint: 'Ni mur, ni porte, ni décor n’arrête son déplacement ; il ne s’arrête pas dedans' },
  autoClimb: { label: 'Escalade automatique' },
  franchitLesMurs: { label: 'Franchit les murs', hint: 'Il passe sous une enceinte, ou au travers : elle ne l’arrête pas à l’assaut d’une place' },
  climbFullSpeed: { label: 'Escalade à pleine vitesse' },
  noRun: { label: 'Course interdite' },
  seesInDark: { label: 'Voit dans l’obscurité comme en plein jour' },
  wakelessBite: { label: 'Morsure sans réveil', hint: 'Rounds de sommeil laissés à la victime après qu’il s’est détaché', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  humeurCapricieuse: { label: 'Humeur capricieuse', hint: 'Un Test de Sociabilité face à lui tire d’abord le Tableau de Capricieux' },
  encumbranceFactor: { label: 'Facteur d’Encombrement' },
  consumptionFactor: { label: 'Facteur de consommation' },
  facteurDeDose: { label: 'Doses pour un effet', hint: 'Doses de drogue ou de poison qu’il lui faut pour en ressentir l’effet, sous le cœur 4e' },
  castingChar: { label: 'Caractéristique d’incantation', hint: 'Celle que teste le lancement à la place de la Caractéristique de sa Compétence' },
  castingSkill: { label: 'Compétence d’incantation', hint: 'La Compétence du Test que change la Caractéristique d’incantation, ou que le Trait de Prière permet de tenter ; vide, tout Test de lancement' },
  castingHunger: { label: 'Faim à l’incantation' },
  tetesMultiples: { label: 'Têtes multiples', hint: 'L’Indice du Trait compte les têtes' },
});

/** Drapeaux de CAPACITÉ IRRÉDUCTIBLES d'un trait (LDB 85) — décisions d'IA/psychologie, règles de
 *  résolution de combat, capacités de construction/déplacement/vision : NI un modificateur (`passive`)
 *  NI un effet déclenché (`effects`), mais une règle que le moteur INTERROGE. Édité au Codex. Le
 *  seuil/type éventuel (Démoniaque 8+, Immunité (Poison)) vient de l'INDICE/arg de l'INSTANCE, sauf ceux de
 *  `damageImmunity`. */
export type TraitCapabilities = z.infer<typeof traitCapabilitiesSchema>;

/** Une capacité de `traitCapabilitiesSchema`, nommée par le libellé de son champ (`suppressesCapabilities`). */
const capaciteDeTraitSchema = enumNomme(tableTotale(traitCapabilitiesSchema.keyof().options, (cle) => metaDesChamps(traitCapabilitiesSchema, { exigees: true })[cle].label));

/** Champs qu'une variante de `traits.json` peut republier (`variantOf`), lus sur l'entrée effective du catalogue composé
 *  (`entreeDe`, `collectionDuCatalogue`). #563 #1816 */
const VARIANT_RESOLVED_FIELDS = ['desc', 'descRef', 'source', 'capabilities', 'effects', 'grantsManeuvers', 'passive', 'aura', 'incompatible'] as const;

/** MyEdO/game#6609 */
const provenancesExigees = exigerLesProvenances([['value', 'provenanceDeLaValeur', 'de la valeur du Trait']]);

const doc = document(
  'traits',
  famille,
  {
    /** `defaut` : la valeur d'une pose qui n'en imprime pas, lue par `resoudreTrait`. MDG 82 l.9-13 */
    indice: nommerChamps(z.strictObject({ label: z.string(), defaut: z.number().int().positive().optional() }), { label: { label: 'Libellé' }, defaut: { label: 'Valeur par défaut' } }).optional(),
    /** LDB 85 l.37-39 */
    parLocalisation: z.boolean().optional(),
    range: z.boolean().optional(),
    /** LDB 85 l.31-33 ; ZI 15 l.19 */
    attaque: z.boolean().optional(),
    /** LDB 85 l.35, l.47, l.83, l.237, l.405 */
    bfInclus: z.literal(true).optional(),
    /** LDB 16 l.70 ; MDG 88 l.56 */
    difficulty: z.boolean().optional(),
    specsSource: specsSourceSchema.optional(),
    /** LDB 79 l.73 ; LDB 50 l.9 ; #3045 */
    grantSpecGroups: z.literal(true).optional(),
    specsOpen: z.boolean().optional(),
    /** LDB 85 l.9, l.33, l.39 ; #6003 */
    horsDeLaCreation: z.boolean().optional(),
    /** `allieAuContact` (Stupide, LDB 85 l.335) n'y est admise qu'au début du Round, `aBougeOuAgi` (TT 10 l.181) qu'à la
     *  fin du tour (`affinerEntree`). */
    effects: z.array(mecaniqueDe({ 'condition.allieAuContact': 'admis', 'condition.aBougeOuAgi': 'admis', critiquesDeCoque: 'admis', ...REGIMES_DES_EFFETS_DECLENCHES }).triggeredEffect).optional(),
    grantsManeuvers: z.array(ref('maneuver')).optional(),
    /** Désignateur : `careerTalentAdditions` (`engine/talentEffects.ts`), déplié à l'avancement (`noyau/monde/advancement.ts`). */
    passive: passifsDe(mecaniqueDe({ 'grantCareerTalent.talent': 'specOuChoixFacultatifs', 'competenceDeBase.skill': 'specOuChoixFacultatifs', 'testMod.terrain': 'admis' }).gameOp).optional(),
    capabilities: traitCapabilitiesSchema.optional(),
    /** LDB 85 l.100-118 ; CRB 115 l.334-354 */
    disciplineDeDressage: z.literal(true).optional(),
    /** AA 68 l.21 */
    prerequisDeDressage: ref('trait').optional(),
    /** DSLF 126 l.45 ; DSLF 127 l.33 */
    disciplineDeChasse: disciplineDeChasseSchema.optional(),
    /** LDB 85 l.108 ; CRB 115 l.346 ; DSLF 126 l.59 ; Lustria 69 l.46 */
    confereTrait: ref('trait').optional(),
    /** LDB 85 l.106 ; CRB 115 l.338 */
    bonusDeCaracteristiqueAppris: z.partialRecord(charKeySchema, deDeTirageSchema).optional(),
    /** ADE3 70 l.7 */
    harmonie: harmonieSchema.optional(),
    suppressesCapabilities: z.array(capaciteDeTraitSchema).optional(),
    aura: champsDAura(passifsDe()).optional(),
    /** ADE3 71 l.15 */
    species: refs('species').optional(),
    standard: z.boolean().optional(),
    /** Jugé sur chaque créature (`affinerEntree` de `creatures`). CRB 115 l.174 */
    incompatible: incompatibleSchema.optional(),
    /** Exigé, nullable, d'un trait à `effects` (`affinerEntree`). */
    rendu: ref('rendu').nullable().optional(),
    /** PX que le Trait ajoute à la valeur de son porteur (`valeurDuCombattant`, `noyau/valeurDuCombattant.ts`) ; refusée au
     *  Trait de Taille (`specsSource: 'sizes'`, `affinerEntree`). MyEdO/game#6609 */
    value: valeurParIndiceSchema.optional(),
    provenanceDeLaValeur: provenanceDeValeurSchema.optional(),
    ...champsDeMarqueFacultative,
  },
  {
    indice: {
      label: 'Trait indicé',
      hint: 'Descripteur : le Trait est noté (valeur sur l’instance), avec le libellé affiché (Indice/Degré…)',
    },
    parLocalisation: {
      label: 'Indice par Localisation',
      hint: 'L’Indice du Trait est un nombre de PA par Localisation : une instance peut le poser Localisation par Localisation (`parLocalisation`)',
    },
    range: {
      label: 'Porte une portée',
      hint: 'Le Trait prend une portée chiffrée EN PLUS de son argument, affichée « (Portée) » (À distance, Langue préhensile)',
    },
    attaque: {
      label: 'Trait d’attaque',
      hint: 'L’Indice du Trait est celui des Dégâts d’une attaque, affiché « +N » ; une instance peut conférer des Traits à ses touches (`confere`)',
    },
    bfInclus: {
      label: 'Indice BF inclus',
      hint: 'L’Indice de Dégâts du Trait inclut déjà le Bonus de Force : une hausse passive du BF s’y ajoute (`bfInclus` des Dégâts)',
    },
    difficulty: {
      label: 'Porte une Difficulté',
      hint: 'Une instance peut fixer la Difficulté des Tests qui éliminent l’État que le Trait inflige (`difficulty`)',
    },
    specsSource: {
      label: 'Registre de spécialisations',
      hint: 'Catalogue partagé (armes, Vents, Domaines, Cultes…) d’où proviennent les spécialisations',
    },
    grantSpecGroups: {
      label: 'Groupes de l’argument',
      hint: 'L’argument nomme une entrée du registre (culte, Domaine) dont les Groupes sont accordés au porteur',
    },
    specsOpen: {
      label: 'Spécialisation ouverte',
      hint: 'La liste de spécialisations accepte de nouvelles entrées à l’authoring (fermé sinon)',
    },
    horsDeLaCreation: { label: 'Hors de la création', hint: 'Jamais offert en variante d’espèce à la création d’un héros (règle `facultatifs-a-la-creation`)' },
    effects: { label: 'Effets déclenchés' },
    grantsManeuvers: { label: 'Manœuvres accordées', inverseCodex: true },
    passive: { label: 'Effets passifs', inverseCodex: { operations: { grantTalent: 'talent', grantCareerTalent: 'talent' } } },
    disciplineDeDressage: { label: 'Appris par le Dressage' },
    prerequisDeDressage: { label: 'Dressage préalable', hint: 'Trait que la bête possède déjà pour apprendre celui-ci' },
    disciplineDeChasse: { label: 'Discipline de chasse', hint: 'Bêtes qui l’apprennent, par Spécialisation de Dressage, et Difficulté de l’apprentissage' },
    confereTrait: { label: 'Trait conféré', hint: 'Trait de créature que confère celui-ci, inné ou appris' },
    bonusDeCaracteristiqueAppris: { label: 'Bonus de caractéristique appris' },
    harmonie: { label: 'Appris par l’harmonie', hint: 'Jours passés auprès de son propriétaire lanceur de Sorts qui apprennent ce Trait à une bête du groupe' },
    capabilities: {
      label: 'Capacités mécaniques (liste fermée)',
      hint: 'Sac de flags fermé (vol, immunités, résistances structurelles…)',
    },
    suppressesCapabilities: { label: 'Capacités supprimées' },
    aura: { label: 'Aura', inverseCodex: { type: 'talent' }, hint: 'Effet passif diffusé à portée aux alliés, aux ennemis, à tous ou au maître lié' },
    species: { label: 'Espèces', hint: 'Seules espèces de familier à qui ce Trait est offert' },
    standard: { label: 'Trait standard' },
    incompatible: metaDIncompatible,
    rendu: { label: 'Rendu du geste', hint: 'Rendu dont l’impact joue sous la vignette du geste (`rendus.json`) ; vide : la vignette seule' },
    value: { label: 'Valeur du Trait', hint: 'PX ajoutés à la valeur du porteur, jamais sous 0 ; vide : le Trait ne pèse pas' },
    provenanceDeLaValeur: { label: 'Provenance de la valeur' },
    ...META_DE_LA_MARQUE,
  },
  {
    codex: { keys: ['traits', 'psychologie'] },
    edit: { dataset: 'traits' },
  },
  /** LDB 85 l.94 ; LDB 85 l.209 ; LDB 85 */
  {
    exiges: ['desc', 'source'], variantes: VARIANT_RESOLVED_FIELDS, espace: { marqueurs: ['indice', 'parLocalisation', 'range', 'specsOpen', 'attaque', 'bfInclus', 'difficulty'] },
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        exigerLeRenduDuGeste(v as EntreeAGeste, ctx);
        provenancesExigees(v, ctx);
        if (v.value !== undefined && v.specsSource === 'sizes') {
          ctx.addIssue({ code: 'custom', path: ['value'], message: 'Le Trait de Taille ne porte pas de valeur : la Taille se chiffre par ses Blessures et par la valeur de sa catégorie (`sizes.json`).' });
        }
        const conferes = ((v.passive ?? []) as { op: string }[]).findIndex((o) => o.op === 'grantTrait' || o.op === 'indiceMod');
        if (conferes >= 0) {
          ctx.addIssue({ code: 'custom', path: ['passive', conferes], message: 'Un Trait porté ne prête ni Trait ni Indice : l’op se joue où il s’accorde (`rangees[].ops`, `confereTrait`).' });
        }
        const bonus = v.bonusDeCaracteristiqueAppris as object | undefined;
        if (bonus !== undefined && Object.keys(bonus).length !== 1) {
          ctx.addIssue({ code: 'custom', path: ['bonusDeCaracteristiqueAppris'], message: 'Le bonus doit désigner exactement une caractéristique.' });
        }
        // MyEdO/game#6968
        if (!v.indice && litLIndiceDeLInstance([v.effects, (v as { variants?: unknown }).variants]))
          ctx.addIssue({ code: 'custom', path: ['indice'], message: `Trait « ${enTexte(v.id)} » : un effet lit l’Indice de l’instance (${INDICE_TEMPLATE}) ; le Trait déclare son « indice ».` });
        for (const e of (v as { effects?: { trigger: string; flow: unknown }[] }).effects ?? []) {
          if (porteLaCondition(e.flow, 'allieAuContact') && e.trigger !== 'onRoundStart') {
            ctx.addIssue({ code: 'custom', message: `Condition « allieAuContact » sur le déclencheur « ${e.trigger} » : elle ne se lit qu'au début du Round (onRoundStart, LDB 85 l.335).` });
          }
          if (porteLaCondition(e.flow, 'aBougeOuAgi') && e.trigger !== 'onTurnEnd') {
            ctx.addIssue({ code: 'custom', message: `Condition « aBougeOuAgi » sur le déclencheur « ${e.trigger} » : elle ne se lit qu'à la fin du tour (onTurnEnd, TT 10 l.181).` });
          }
        }
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const exposition = doc.exposition;
