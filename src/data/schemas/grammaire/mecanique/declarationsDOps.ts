import { DECLARATIONS_DU_CORPS } from './declarationsDuCorps';
import { conditionSchema } from './conditions';
import { ARG_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { nommerChamps, nommerNoeud, variante } from '../meta';
import { z } from 'zod';
import { avecApparenceDObjetDonne, objetDonneSpecialisableSchema, sortTireSchema, mainSchema } from '../valeurs/objets';
import {
  effetDurableSchema,
  contexteDeTestSchema,
  enumNomme,
  campDeLInvocationSchema,
  conduiteDuCombattantSchema,
  porteeDAssautSchema,
} from '../valeurs/enums';
import { ouReserve, perSLSchema } from '../valeurs/plages';
import { domainCircumstanceSchema } from '../valeurs/circonstances';
import { castingKindSchema, castingNumberModDe } from '../valeurs/incantation';
import { delaiDeMaladieSchema, deDeTirageSchema, diceSpecSchema } from '../valeurs/des';
import { difficultySchema } from '../valeurs/difficulte';
import { charKeySchema, sizeCategorySchema } from '../valeurs/profil';
import { formulaSchema, formuleSansActeurSchema, formuleSansTirageSchema } from '../valeurs/formules';
import { champsDeCible, cibleUnique, CIBLE_UNIQUE, META_DE_CIBLE } from '../cibleDesignee';
import { listeSansCle } from '../liste-sans-cle';
import { entreeDe } from '../../catalogue/catalogue';
import { SERVITEUR_DIVIN } from '../../../../engine/ops/contexte';
import { SELF_REF } from '../../../../engine/flowCore';
import { lireLesCiblesPsy, traitInstanceSchema, traitInvoqueSchema } from '../reference';
import { idDe, ref, refOuSpec, refs } from '../ref';
import { affinerAvecCatalogues } from '../raffinement';
import { CHAMPS_D_ECHEANCE, META_DU_MILIEU, META_D_ECHEANCE, champsDuMilieu, champsDuModExecute } from '../modsDuPorteur';
import { CIBLE_D_APPARTENANCE } from '../sousListes';
import {
  senseSchema,
  declarerPayload,
  reserve,
  formuleParDRSchema,
  refDEtatSchema,
  montantSchema,
  groupeTirableRefuse,
  sujetDuJetSchema,
  aChoix,
  suspensionDeTalentsExecuteeSchema,
  sensDuJetonSchema,
  tableDeCiblesSchema,
  perSLEnFormuleSchema,
  terrainDeLArgument,
  usageDeTestModSchema,
  verifierLeModDeTest,
  usageDeModificateurSchema,
  CHAMPS_DE_DUREE_D_OBJET,
  META_DE_DUREE_D_OBJET,
} from './valeursDOp';
import { conditionDuTestSchema, menaceSchema } from './tests';
import type { ConditionDuTest } from './tests';
import { OPS_DU_COUP } from './opsDuCoup';
import { OPS_DU_CORPS_ET_DES_BIENS } from './opsDuCorpsEtDesBiens';
import { OPS_DU_VOYAGE_ET_DES_AFFAIRES } from './opsDuVoyageEtDesAffaires';
import { OPS_DES_ETATS_ET_DES_TRAITS } from './opsDesEtatsEtDesTraits';

/**
 * Payload STRICT par op (`src/engine/ops.ts`, union `GameOp`). Chaque entrée est un contrat POSITIF
 * vérifié sur toutes les occurrences réelles de l'op dans les 2 racines authorées. Une entrée est un
 * nœud zod, ou la FORME de ses champs quand l'un d'eux est un champ à choix (`aChoix`). Toute op
 * IMBRIQUÉE dans un payload (`z.lazy`) pointe la famille FERMÉE : seules les ops à la racine d'un
 * porteur lisent ses régimes (`mecaniqueDe`).
 */
export const DECLARATIONS_D_OPS = {
  ...DECLARATIONS_DU_CORPS,
  ...OPS_DU_COUP,
  ...OPS_DU_CORPS_ET_DES_BIENS,
  ...OPS_DU_VOYAGE_ET_DES_AFFAIRES,
  ...OPS_DES_ETATS_ET_DES_TRAITS,
  /** Les DR d'une Focalisation réussie qui canalise l'un des `domaines` sont doublés. TOS 28 l.65 ; MDG 11 l.15 */
  drDeFocalisationDouble: nommerChamps(z.strictObject({ op: z.literal('drDeFocalisationDouble'), domains: refs('domain', { min: 1 }) }), { op: { label: 'opération' }, domains: { label: 'Vents canalisés', texte: { regime: 'technique' }, neuve: [''] } }),
  /** Le porteur et l'auteur de l'effet se donnent leurs Traits psychologiques, le temps de l'effet. TOS 28 l.190 */
  partagerLesTraitsPsy: nommerChamps(z.strictObject({ op: z.literal('partagerLesTraitsPsy') }), { op: { label: 'opération' } }),
  /** `localisationVisee` — passif : le porteur vise sans pénalité une Localisation de la cible du Sort, que la pose fige en son id. PDTC 27 l.63 */
  localisationVisee: nommerChamps(z.strictObject({ op: z.literal('localisationVisee'), cibleDuSort: z.union([variante('La cible du Sort', z.literal(true)), variante('Son id', z.string())]) }), { op: { label: "opération" }, cibleDuSort: { label: "celui que le Sort vise", texte: { regime: "technique" } } }),
  /** Les Caractéristiques de base `characteristics` du porteur prennent la valeur de celles de l'auteur de l'effet. LSS 55 l.59.
   *  `contre` : celles du porteur valent celles de la cible du Sort, le temps du Sort, aux seuls Tests qui l'opposent à elle. DSLF 022 l.37 */
  copierCaracteristique: nommerChamps(z.strictObject({ op: z.literal('copierCaracteristique'), characteristics: listeSansCle(z.array(charKeySchema).min(1)), contre: enumNomme({ cibleDuSort: 'la cible du Sort' }).optional() }), { op: { label: "opération" }, characteristics: { label: "caractéristiques", neuve: ['force'] }, contre: { label: "face à", hint: "Absent : celles de l’auteur, pour de bon" } }),
  /** LDB 09 l.479 ; CRB 028 l.222 */
  mouvementOuAction: nommerChamps(z.strictObject({ op: z.literal('mouvementOuAction') }), { op: { label: "opération" } }),
  /** VDM 73 l.11 ; CRB 099 l.15 */
  castingNumberMod: nommerChamps(z.strictObject({ op: z.literal('castingNumberMod'), modificateur: castingNumberModDe(ouReserve(idDe('domain', undefined, { nue: true }), ARG_TEMPLATE)) }), { op: { label: "opération" }, modificateur: { label: "modificateur de Niveau d’Incantation", neuve: { delta: -1, min: 0, source: { book: '', page: 1 } } } }),
  /** ADE II 21 l.446 */
  multiplieLesSorts: nommerChamps(z.strictObject({
    op: z.literal('multiplieLesSorts'), axe: enumNomme({ portee: 'Portée', duree: 'Durée' }), facteur: z.number().int().min(2),
  }), { op: { label: "opération" }, axe: { label: "axe multiplié" }, facteur: { label: "facteur" } }),
  /** Lu par `applyMiscast` (`noyau/combat/contrecoupDuSort.ts`). ADE II 21 l.448 */
  imparfaiteMineureIgnoree: nommerChamps(z.strictObject({ op: z.literal('imparfaiteMineureIgnoree') }), { op: { label: "opération" } }),
  /** Lu par `voieDuContreSort` (`engine/testDeMagie.ts`). DPG 34 l.219, l.361 */
  dissipeParForceMentale: nommerChamps(z.strictObject({ op: z.literal('dissipeParForceMentale') }), { op: { label: "opération" } }),
  /** Lu par `voieDuContreSort` (`engine/testDeMagie.ts`). DPG 34 l.361 */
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
  /** Lu par `exposeAuxVents` (`noyau/combatOrParty.ts`). ADE II 21 l.179 */
  ventsSurLesSorts: nommerChamps(z.strictObject({ op: z.literal('ventsSurLesSorts'), radiusM: z.number().positive() }), { op: { label: "opération" }, radiusM: { label: "rayon en mètres", neuve: 10 } }),
  /** Le lanceur d'un Sort échoué perd jusqu'à `plafond` Blessures, une par DR ajouté à son Test (réglage d'incantation du même nom).
   *  ADE II 21 l.450 */
  blessuresContreDR: nommerChamps(z.strictObject({ op: z.literal('blessuresContreDR'), plafond: z.number().int().min(1) }), { op: { label: "opération" }, plafond: { label: "Blessures au plus" } }),
  /** `domaines` et `familles` nomment les Sorts affaiblis ; sans eux, tous. HEPG 09 l.182
   *  `auTest` : le modificateur frappe le Test qui lance le Sort (`lignesDeResistance`), jamais une Prière. `plusForte` : une seule
   *  fois, quel que soit le nombre de cibles qui le portent ; `nuisible` : pour chaque porteur que vise un Sort nuisible. LDB 85 l.302 ; LDB 10 l.1022 ;
   *  CRB 115 l.174 ; CRB 021 l.394 ; EER 084 l.453 */
  incomingSpellDRMod: nommerChamps(z.strictObject({
    op: z.literal('incomingSpellDRMod'),
    amount: formuleSansTirageSchema,
    domains: refs('domain', { min: 1 }).optional(),
    familles: z.array(castingKindSchema).min(1).optional(),
    auTest: enumNomme({ plusForte: 'La plus forte seule', nuisible: 'Chacune, d’un Sort nuisible', chacune: 'Chacune, de tout Sort' }).optional(),
  }), {
    op: { label: "opération" },
    amount: { label: "quantité", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" }, neuve: -1 },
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
    /** Avec `blocked` : ni Contre-sort ni dissipation. ADE3 56 l.137 ; MDG 34 l.56 */
    dissipation: z.boolean().optional(),
    spell: enumNomme({ ouvert: 'sort ouvert par un effet', dissipe: 'sort que le porteur vient de dissiper' }).optional(),
    spells: refs('spell', { min: 1 }).optional(),
    /** Tout double de ses Tests d'Incantation et de Focalisation tire une Imparfaite, que rien ne prévient ; il n'incante plus de
     *  Critique. HEPG 42 l.123-125 */
    doublesImparfaits: enumNomme({ mineure: 'Mineure', majeure: 'Majeure' }).optional(),
    /** Ses Tests de cette sorte échouent sur un double. HEPG 42 l.123-125 */
    doublesRates: enumNomme({ dissipation: 'pour dissiper', horsMagie: 'de ses Actions sans magie' }).optional(),
    /** Avec `mod` : les Tests qui se servent de ce Domaine. LDB 48 l.195 */
    domain: ref('domain').optional(),
    ...champsDuModExecute,
    rounds: formulaSchema.optional(),
    minutes: formulaSchema.optional(),
    heures: formulaSchema.optional(),
    jours: formulaSchema.optional(),
    semaines: formulaSchema.optional(),
  }).refine((o) => o.jours === undefined || o.semaines === undefined, { path: ['semaines'], message: 'Une durée de contrecoup s’exprime en jours ou en semaines.' })
    .refine((o) => o.domain === undefined || (o.mod !== undefined && !o.blocked && !o.maxZeroDR), { path: ['domain'], message: 'Un Domaine borne un modificateur (« mod »), jamais une interdiction ni un plafond.' }), { op: { label: "opération"  }, skill: { label: "Compétence" }, mod: { label: "modificateur", neuve: -10 }, blocked: { label: "bloqué" }, maxZeroDR: { label: "plafond de zéro DR" }, dissipation: { label: "dissipation comprise" }, spell: { label: "sorts visés" }, spells: { label: "sorts nommés", texte: { regime: "technique" } }, doublesImparfaits: { label: "Incantation Imparfaite sur tout double" }, doublesRates: { label: "Tests ratés sur un double" }, domain: { label: "Domaine du sort" }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' }, rounds: { label: "Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, minutes: { label: "minutes" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, heures: { label: "heures" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, semaines: { label: "semaines", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } }),
  /** `duLieu` : la spécialisation est le Savoir des régions où se tient le porteur, tant qu'il y est ; `remise` : les PX ôtés
   *  à l'Augmentation que sa Carrière lui donnait déjà. LDB 10 l.70, l.465, l.741, l.887 ; CRB 021 l.566 */
  grantCareerSkill: declarerPayload({ op: z.literal('grantCareerSkill'), skill: aChoix('skill'), duLieu: z.literal(true).optional(), remise: z.number().int().min(1).optional() }, { op: { label: "opération" }, skill: { label: "Compétence" }, duLieu: { label: "du lieu", hint: "La spécialisation est le Savoir des régions où se tient le porteur" }, remise: { label: "remise en PX", hint: "Quand la Carrière donne déjà la Compétence" } }),
  grantCareerTalent: declarerPayload({ op: z.literal('grantCareerTalent'), talent: aChoix('talent') }, { op: { label: "opération" }, talent: { label: 'Talent' } }),
  ouvrirDesTalents: nommerChamps(z.strictObject({
    op: z.literal('ouvrirDesTalents'), talents: listeSansCle(z.array(refOuSpec('talent')).min(1)), pxParConnu: z.number().int().positive(), inclus: z.number().int().nonnegative(),
  }), { op: { label: "opération" }, talents: { label: 'Talents', neuve: [{ id: '' }] }, pxParConnu: { label: 'PX par Talent connu', neuve: 100 }, inclus: { label: 'Talents déjà comptés', neuve: 1 } }),
  /** `enPlus` : ce nombre de niveaux du Talent est gagné, possédé ou non, sans compter à son Maxi, le plus haut lancer seul.
   *  LDB 42 l.136 ; LDB 40 l.19 ; LDB 46 l.122 ; LSS 41 l.77 */
  grantTalent: declarerPayload({ op: z.literal('grantTalent'), talent: aChoix('talent'), envers: reserve(z.literal('personneChoisie').optional()), sAjoute: reserve(z.literal(true).optional()), contexte: contexteDeTestSchema.optional(), jusquALaFinDuTourDuPorteur: z.literal(true).optional(), durationRounds: formulaSchema.optional(), enPlus: formulaSchema.optional(), parDR: formuleParDRSchema.optional(), ...champsDuModExecute }, { op: { label: "opération" }, talent: { label: 'Talent' }, envers: { label: 'envers une personne', hint: 'La spécialisation au choix est la personne que propose l’option' }, sAjoute: { label: 's’ajoute', hint: 'Un Niveau de plus que ceux que le porteur a déjà, au-delà du Maxi, octroyé à qui n’a pas le Talent ; chaque exemplaire compte' }, contexte: { label: 'le seul contexte où il sert', hint: 'Vide : partout' }, jusquALaFinDuTourDuPorteur: { label: 'jusqu’à la fin du Tour du porteur' }, durationRounds: META_D_ECHEANCE.durationRounds, enPlus: { label: 'niveaux gagnés', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, parDR: { label: 'niveaux de plus par DR' }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  suppressTalents: suspensionDeTalentsExecuteeSchema,
  deityBan: nommerChamps(z.strictObject({ op: z.literal('deityBan'), durationDays: formulaSchema }), { op: { label: "opération" }, durationDays: { label: 'durée en jours', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" }, neuve: 1 } }),
  prayerForAction: nommerChamps(z.strictObject({ op: z.literal('prayerForAction'), durationRounds: formulaSchema }), { op: { label: "opération" }, durationRounds: { label: 'durée en Rounds', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" }, neuve: 1 } }),
  /** Passif : la Fuite du porteur ne donne ni Avantage ni attaque gratuite à ses adversaires (`fuirDevant`). AA 40 l.45 */
  fuiteSansRiposte: nommerChamps(z.strictObject({ op: z.literal('fuiteSansRiposte') }), { op: { label: "opération" } }),
  /** `forbidFlee` — passif : le porteur ne fuit ni ne quitte le combat (`refusDeFuirSousEffet`) ; `volontaire`, de lui-même seul, la fuite
   *  qu'un État lui impose restant ouverte. VDM 57 l.117 ; EDOC 084 l.171 */
  forbidFlee: nommerChamps(z.strictObject({ op: z.literal('forbidFlee'), volontaire: z.literal(true).optional() }), { op: { label: "opération" }, volontaire: { label: "fuite volontaire seule", hint: "Coché : la fuite qu’un État impose reste ouverte" } }),
  /** CRB 070 l.448 ; CRB 115 l.46 */
  frappeEnDernier: nommerChamps(z.strictObject({ op: z.literal('frappeEnDernier'), tantQue: ref('etat'), drAdverse: z.number().int() }), { op: { label: "opération" }, tantQue: { label: "tant que porte", hint: "L’État dont le retrait lève l’effet" }, drAdverse: { label: "DR des défenseurs", hint: "Ce que gagne l’adversaire qui se défend contre les attaques de la cible", neuve: 1 } }),
  /** Sans `sens`, une inversion offerte au joueur (LDB 23 l.207/216) ; avec `sens`, une source d'Avantage ou de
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
    competenceDuTest: z.literal(true).optional(),
    cessible: z.literal(true).optional(),
    /** Les points de Chance que coûte l'inversion d'un Test raté, et de lui seul. ZI 47 l.209 */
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
    .refine((o) => !o.competenceDuTest || !(o.skill || o.characteristic || o.competenceDeGain), { path: ['competenceDuTest'], message: 'Le jeton vise la Compétence du Test dont il est la branche, et ne la nomme pas.' })
    .refine((o) => !(o.cessible && o.sens), { path: ['cessible'], message: 'Seule une inversion se cède à un allié.' })
    .refine((o) => o.coutEnChance === undefined || !(o.sens || o.comptePour !== undefined), { path: ['coutEnChance'], message: 'Seule une inversion se paie de Chance.' })
    .refine(cibleUnique, CIBLE_UNIQUE), { op: { label: "opération"  }, skill: { label: "Compétence" }, characteristic: { label: "Caractéristique du Test" }, contexte: { label: "contexte du Test" }, comptePour: { label: "dé compté", hint: "Absent : le dé s’inverse" }, illimite: { label: "jamais consommé" }, sens: { label: "Avantage ou Désavantage" }, movementOnly: { label: "Déplacement uniquement" },
    durationRounds: META_D_ECHEANCE.durationRounds, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, jusquALaFinDuTourDuPorteur: { label: "Jusqu’à la fin du Tour du porteur" }, activite: { label: "Activité dont les Tests sont visés" }, entreDeuxAventures: { label: "entre deux aventures seulement" }, spell: { label: "sort dont le Test de lancement est visé" }, deLaBenediction: { label: "Bénédiction de l’établissement choisi" }, competenceDeGain: { label: "Compétence de gain du porteur" }, competenceDuTest: { label: "Compétence du Test réussi" }, cessible: { label: "sert aussi le Test d’un allié" }, coutEnChance: { label: "points de Chance par Test raté inversé" }, ...META_DE_CIBLE, pourLaProchaineAventure: { label: 'pour la prochaine aventure' } }),
  exposeDisease: nommerChamps(z.strictObject({
    op: z.literal('exposeDisease'),
    disease: ref(ouReserve(idDe('maladie', undefined, { nue: true }), ARG_TEMPLATE)),
    difficultyShift: z.number().optional(),
    incubation: z.literal('instant').optional(),
  }), { op: { label: "opération"  }, disease: { label: "maladie", texte: { regime: "technique"} }, difficultyShift: { label: "décalage de difficulté" }, incubation: { label: "incubation"  } }),
  // LDB 20 l.27, l.194 ; EDOC 052 l.43, l.73
  contractDisease: nommerChamps(z.strictObject({
    op: z.literal('contractDisease'),
    disease: ref('maladie').optional(),
    /** L'auteur contracte la première maladie du porteur, que l'op ne nomme pas. HEPG 37 l.87 */
    parLAuteur: z.literal(true).optional(),
    incubation: z.union([nommerNoeud(enumNomme({ instant: 'instantanée' }), { label: 'instantanée' }), delaiDeMaladieSchema]).optional(),
    duration: delaiDeMaladieSchema.optional(),
    /** Déclarée, sa durée ne court qu'une fois joué par le malade un Test de cette Caractéristique. VDM 78 l.131 */
    apresUnTest: ref('characteristic').optional(),
    contraction: z.literal(false).optional(),
  }).superRefine((o, ctx) => {
    if (o.apresUnTest && (o.duration === undefined || o.contraction === false)) ctx.addIssue({ code: 'custom', path: ['apresUnTest'], message: 'La durée qui attend un Test est celle que donne la contraction.' });
    if (o.contraction === false && o.incubation !== undefined) ctx.addIssue({ code: 'custom', path: ['incubation'], message: 'Une maladie que l’opération ne contracte pas n’a pas d’incubation.' });
    if (o.contraction !== false && o.disease === undefined && !o.parLAuteur) ctx.addIssue({ code: 'custom', path: ['disease'], message: 'Une maladie contractée se nomme, ou est celle du porteur que l’auteur contracte (« parLAuteur »).' });
    if (o.parLAuteur && o.disease !== undefined) ctx.addIssue({ code: 'custom', path: ['disease'], message: '« parLAuteur » contracte la maladie du porteur : elle ne se nomme pas.' });
  }), {
    op: { label: "opération"  },
    disease: { label: "maladie", texte: { regime: "technique"}, hint: "Absente : la maladie dont le symptôme joue cette opération", neuve: { id: '' } },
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
  }), { op: { label: "opération"  }, jours: { label: "jours", neuve: 1 }, dice: { label: "dés" }, disease: { label: "maladie", texte: { regime: "technique"} }, oncePerDisease: { label: "une fois par maladie" }, joursParDR: { label: "jours par DR" } }),
  diseaseTestMod: nommerChamps(z.strictObject({ op: z.literal('diseaseTestMod'), diseases: refs('maladie').optional(), transmise: nommerChamps(z.strictObject({ groupe: ref('groupe').optional(), trait: ref('trait').optional() }), { groupe: { label: "groupe" }, trait: { label: "Trait" } }).optional(), amount: z.number() }), { transmise: { label: "transmise par une créature", hint: "Absent : quelle que soit sa source" }, op: { label: "opération"  }, diseases: { label: "maladies" , texte: { regime: "technique"} }, amount: { label: "quantité", neuve: 10 } }),
  suppressSymptom: nommerChamps(z.strictObject({
    op: z.literal('suppressSymptom'), symptom: ref(ouReserve(idDe('symptome', undefined, { nue: true }), ARG_TEMPLATE)),
    durationRounds: formulaSchema.optional(),
    durationHours: CHAMPS_DE_DUREE_D_OBJET.durationHours, durationDays: CHAMPS_DE_DUREE_D_OBJET.durationDays,
    /** FOH 48 l.23 */
    retourParPalier: z.literal(true).optional(),
  }).refine((o) => [o.durationRounds, o.durationHours, o.durationDays].filter((d) => d !== undefined).length <= 1, { path: ['durationHours'], message: 'Une suspension de symptôme a une seule échéance.' })
    .refine((o) => !o.retourParPalier || o.durationRounds !== undefined, { path: ['retourParPalier'], message: 'Un symptôme qui revient degré par degré se suspend un nombre de Rounds (durationRounds).' }), {
    op: { label: "opération" }, symptom: { label: "symptôme", texte: { regime: "technique" } },
    durationRounds: { label: 'durée en Rounds', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    durationHours: META_DE_DUREE_D_OBJET.durationHours, durationDays: META_DE_DUREE_D_OBJET.durationDays,
    retourParPalier: { label: 'revient d’un degré par Round' },
  }),
  /** FOH 48 l.29 */
  remedeDeMaladie: nommerChamps(z.strictObject({
    op: z.literal('remedeDeMaladie'), disease: ref('maladie'), evite: enumNomme({ prolongation: 'durer au-delà de sa Durée', suites: 'les suites de ses prolongations' }),
  }), { op: { label: "opération" }, disease: { label: "maladie", texte: { regime: "technique" } }, evite: { label: "épargne" } }),
  /** FOH 48 l.33 */
  muerLaMaladie: nommerChamps(z.strictObject({ op: z.literal('muerLaMaladie'), disease: ref('maladie'), into: ref('maladie') }), { op: { label: "opération" }, disease: { label: "maladie", texte: { regime: "technique" } }, into: { label: "devient", texte: { regime: "technique" } } }),
  giveTrapping: nommerChamps(avecApparenceDObjetDonne(affinerAvecCatalogues(z.strictObject({
    op: z.literal('giveTrapping'),
    appearance: ref('apparence').optional(),
    objet: objetDonneSpecialisableSchema.optional(),
    /** ADE II 21 l.41 */
    identified: z.literal(false).optional(),
    sortTire: sortTireSchema.optional(),
    target: tableDeCiblesSchema.optional(),
    custom: z.string().optional(),
    count: formulaSchema.optional(),
    parDR: perSLSchema.optional(),
    /** Le nombre compte les unités d'une munition, et non ses lots (`packSize`). LSS 42 l.79 */
    aLUnite: z.literal(true).optional(),
    /** L'objet vient de la cible du Flow (`ItemInstance.provenance`), ou de la nature (`ItemInstance.sauvage`). EDOC 104 l.102 ; DSLF 079 l.25 */
    provenance: enumNomme({ target: 'la cible', nature: 'la nature' }).optional(),
    /** Le nombre donné vaut ⌊(`count` + `parDR`) / `parTranche`⌋, 1 au moins. DSLF 121 l.15 ; MyEdO/game#7466 */
    parTranche: z.number().int().positive().optional(),
    /** Ce que vaut chaque objet donné. */
    montant: montantSchema.optional(),
    qualities: refs('quality').optional(),
    aComposer: z.union([
      variante('Objet du commerce sous un plafond, avec ses Atouts', nommerChamps(z.strictObject({ plafond: formuleSansActeurSchema }), { plafond: { label: "prix maximal en couronnes d’or" } })),
      // DSLF 040 l.11
      variante('Objet introuvable au marché, payé à la remise', nommerChamps(z.strictObject({ foisSonPrix: z.number().int().min(1) }), { foisSonPrix: { label: "multiple de son prix" } })),
    ]).optional(),
    aChoisir: z.literal(true).optional(),
    jusquAuTerme: z.literal(true).optional(),
    /** Une copie, que refuse le marchand dont c'est la marchandise (`refusDeLaReplique`). VDM 33 l.270-276 */
    replique: z.literal(true).optional(),
    /** La potion que brasse le Flow (`OpsCtx.cuvee`), `count` doses en un lot ; rien sans cuvée. VDM 75 l.280 */
    cuvee: z.literal(true).optional(),
    /** L'état où naît l'objet. VDM 75 l.318, VDM 77 l.27 */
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
  })), { op: { label: "opération"  }, appearance: { label: "apparence" }, objet: { label: "objet" }, identified: { label: "identifié", hint: "Ne se pose qu’à « faux » : l’objet arrive non identifié" }, sortTire: { label: "Sort tiré que porte l’objet" }, target: { label: "Cible tirée que porte l’objet" }, custom: { label: "profil personnalisé" , texte: { regime: "designation"} }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, parDR: { label: "par DR" }, aLUnite: { label: 'compté à l’unité' }, provenance: { label: "vient de" }, parTranche: { label: "un objet par tranche de" }, montant: { label: "valeur de l’objet" }, qualities: { label: "Atouts ajoutés" , texte: { regime: "technique"} }, aComposer: { label: "à composer avec l’Activité" }, aChoisir: { label: 'objet choisi sous une option' }, jusquAuTerme: { label: 'repris au terme de la Durée' }, cuvee: { label: "doses de la cuvée brassée" }, etat: { label: "état à la naissance" }, replique: { label: 'une réplique qu’un artisan reconnaît' } }),
  /** L'auteur choisit un adversaire en vue, puis lesquels de ses invoqués de ce Sort l'attaquent (`crochetsDInvocation`) : `nombre` au
   *  plus, tous sans lui ; sur un autre que l'auteur, il est la cible. `uneFois` : l'attaque donnée, l'invoqué disparaît. LDB 49 l.85 ;
   *  LDB 50 l.43 ; ADE3 64 l.29 ; CRB 073 l.31 */
  donnerUnOrdre: nommerChamps(z.strictObject({ op: z.literal('donnerUnOrdre'), count: formuleSansTirageSchema.optional(), once: z.literal(true).optional() }), {
    op: { label: 'opération' }, count: { label: 'invoqués au plus', hint: 'Absent : tous', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    once: { label: 'disparaît, son attaque donnée' },
  }),
  /** `aDistance` : l'invocation se tient à tant de mètres du lanceur ; `envers` : l'état psychologique qu'elle éprouve envers
   *  lui ; la créature réservée est le Serviteur du dieu offensé (`serviteur` de `godsDef`).
   *  `poste` : les invoqués sont des gens de ce poste de l'établissement du héros (`MarqueDeSorte.poste`), un de moins par
   *  homme qui y manque ; un mort en quitte le poste (`noyau/summonFlow.ts`). DSLF 059 l.33 ; DSLF 060 l.49 ;
   *  LDB 40 l.73, l.84, l.91 */
  summon: nommerChamps(affinerAvecCatalogues(z.strictObject({
    op: z.literal('summon'),
    creature: ref(ouReserve(idDe('creature'), enumNomme({ [SERVITEUR_DIVIN]: 'Serviteur de sa divinité', [ARG_TEMPLATE]: 'la créature que nomme le Rituel' }))),
    count: formulaSchema,
    poste: nommerChamps(z.strictObject({ sorte: ref('serviceDeLieu'), id: z.string().min(1) }), { sorte: { label: 'sorte de l’établissement du héros' }, id: { label: 'poste', texte: { regime: 'technique' } } }).optional(),
    countParDR: perSLEnFormuleSchema.optional(),
    /** LDB 50 l.94, l.106 */
    etats: refs('etat', { min: 1 }).optional(),
    /** Les Caractéristiques que la créature tient du lanceur, à la place des siennes. VDM 27 l.230 ; VDM 63 l.65, l.149 */
    characteristics: z.partialRecord(charKeySchema, formuleSansTirageSchema).optional(),
    /** VDM 51 l.209 */
    movement: z.literal(true).optional(),
    /** Sa Perception vaut cette Compétence du lanceur. HEPG 42 l.181 */
    perceptionDe: refOuSpec('skill').optional(),
    /** Elle a les Compétences, les Talents et les Sorts du lanceur. ADE3 56 l.75 */
    acquis: z.literal(true).optional(),
    addTraits: listeSansCle(z.array(traitInvoqueSchema)).optional(),
    /** Ses Traits facultatifs, posés comme à toute créature du bestiaire : une Taille remplace celle de sa fiche. LDB 76 l.45 ; LDB 85 l.340 ; VDM 12 l.108-133 */
    facultatifs: listeSansCle(z.array(traitInstanceSchema).min(1)).optional(),
    size: sizeCategorySchema.optional(),
    camp: campDeLInvocationSchema.optional(),
    /** `soi` : l'invoqué agit de lui-même (`Combatant.aiControlled`) ; absent, son camp dit qui le joue. PDTC 27 l.137 ; EDOC 104 l.52 */
    conduite: conduiteDuCombattantSchema.optional(),
    /** Ce qui retient la créature : `metres` au plus de sa place d'arrivée, du lanceur, ou du feu d'où elle sort. `sursis` : elle le
     *  passe, et il lui reste ces Rounds, comptés sur elle ; sans lui, elle ne le passe pas (`laisseDe`). `retour` : sa fin de Tour la
     *  ramène auprès du lanceur. RM 48 l.435 ; VDM 57 l.199 ; VDM 63 l.65, l.151 */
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
    /** VDM 69 l.266 ; VDM 27 l.230 */
    empoigne: z.literal(true).optional(),
    /** La cible de l'op se retrouve Engagée par elle. LDB 49 l.85 ; CRB 072 l.104 */
    engage: z.literal(true).optional(),
    despawnIfCasterDown: z.boolean().optional(),
    aDistance: formulaSchema.optional(),
    envers: ref(idDe('psychology', undefined, { nue: true })).optional(),
    /** Elle surgit de la cible de l'op, que le lanceur soit là ou non. EDOC 104 l.52 */
    surLaCible: z.literal(true).optional(),
    /** Deux créatures de ce Sort n'attaquent pas la même cible dans un Round (`detourneDe`). VDM 63 l.151 */
    ciblesDistinctes: z.literal(true).optional(),
    /** Ses Traits sans effet le temps du Sort, qu'elle lui survit. EDOC 103 l.60 */
    traitsSuspendus: refs('trait', { min: 1 }).optional(),
    /** Chaque créature est un corps de l'aire du Sort, relevé une seule fois : un combattant mort, ou l'un de ces décors (`corpsALever`,
     *  `noyau/summonFlow.ts`). LDB 50 l.94 */
    corps: refs('prop', { min: 1 }).optional(),
    /** Sa vie s'écoule à demi tant qu'elle se tient en un lieu qui remplit la Condition. VDM 12 l.297, l.394 */
    dureeDouble: z.lazy(() => conditionSchema).optional(),
    /** Elle ne repart pas avec le Sort. HEPG 46 l.173 */
    demeure: z.literal(true).optional(),
    /** Elle naît au milieu de la zone de ce Sort du lanceur, qui dure autant qu'elle (`tenirLaZone`, `noyau/summonFlow.ts`). VDM 12 l.272 */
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
  }), { op: { label: "opération"  }, perceptionDe: { label: "Perception égale à cette Compétence du lanceur", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, dureeDouble: { label: 'durée de vie doublée si', hint: 'Jugée sur le lieu où elle se tient' }, acquis: { label: 'Caractéristiques, Blessures, Compétences, Talents et Sorts du lanceur' }, demeure: { label: 'reste après le Sort' }, dansLaZone: { label: 'naît dans la zone du Sort' }, corps: { label: 'relève les corps présents', hint: 'Les morts de l’aire du Sort, et ces décors ; chacun ne se relève qu’une fois', texte: { regime: "technique" } }, engage: { label: 'engage la cible à l’arrivée' }, durationRounds: { label: 'Rounds de présence', hint: 'Vide : ceux du Sort', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, aDistance: { label: "distance du lanceur en mètres", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, envers: { label: "état psychologique envers le lanceur", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } }, creature: { label: "créature" }, poste: { label: "gens du poste" }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: 1 }, countParDR: { label: "nombre par DR" }, etats: { label: "États à l’arrivée", texte: { regime: "technique" } }, characteristics: { label: "Caractéristiques tirées du lanceur" }, movement: { label: "Mouvement du lanceur" }, addTraits: { label: "traits ajoutés" }, facultatifs: { label: "Traits facultatifs", hint: "Une Taille remplace celle de sa fiche" }, size: { label: "Taille"  }, camp: { label: "camp", neuve: 'lanceur' }, conduite: { label: "conduite" }, laisse: { label: "distance à ne pas passer" }, empoigne: { label: "empoigner sa cible à l’arrivée" }, despawnIfCasterDown: { label: "disparaître avec le lanceur" }, surLaCible: { label: "surgit de la cible" }, ciblesDistinctes: { label: "une cible chacune dans le Round" }, traitsSuspendus: { label: "Traits suspendus le temps du sort", hint: "La créature reste une fois le sort achevé", texte: { regime: "technique" } } }),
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
  { op: { label: "opération" }, virage: { label: "virage (degrés au plus)", neuve: 90 }, allure: { label: "allure" }, arret: { label: "arrêt" }, ecart: { label: "écart" } }),
  /** Le véhicule de l'auteur, ou la coque elle-même, subit avec ceux qu'il porte une rangée des Problèmes de véhicule,
   *  nommée ou tirée (`subirUnProbleme`, `noyau/problemeDeVehicule.ts`). SWC 05 l.95, l.171-174 ; EDOC 044 l.72-83 */
  subirUnProbleme: nommerChamps(z.strictObject({
    op: z.literal('subirUnProbleme'),
    id: ref('problemeDeVehicule').optional(),
    tirage: z.literal(true).optional(),
    /** EDOC 044 l.103 */
    nonMaitrise: z.literal(true).optional(),
  }).refine((o) => (o.id === undefined) === !!o.tirage, 'subirUnProbleme : un problème nommé (« id ») ou tiré (« tirage »), l’un ou l’autre.')
    .refine((o) => !o.nonMaitrise || !!o.id, 'subirUnProbleme : « nonMaitrise » joue la suite d’un problème nommé (« id »).'),
  { op: { label: "opération" }, id: { label: "problème" }, tirage: { label: "tiré à la table", neuve: true }, nonMaitrise: { label: "la suite, faute de reprise" } }),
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
  }).refine((o) => (o.delayDays === undefined) !== (o.delayRounds === undefined), { message: 'Le délai se dit en jours ou en Rounds, l’un des deux.' }).refine((o) => !o.foyer || o.delayRounds !== undefined, { path: ['foyer'], message: 'Un foyer brûle un délai en Rounds.' }), { op: { label: "opération"  }, creature: { label: "créature" }, delayDays: { label: "délai en jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: 1 }, delayRounds: { label: "délai en Rounds" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, blessures: { label: "Blessures au retour" }, foyer: { label: "foyer jusqu’au retour" }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, camp: { label: "camp" }, cancelFlag: { label: "drapeau d’annulation" , texte: { regime: "technique"} } }),
  /** `entiere` : une Caractéristique que la forme n'a pas est nulle, et ses Compétences remplacent les Talents et Compétences
   *  du porteur (VDM 69 l.221). LDB 48 l.23-25 ; VDM 69 l.226-228 ; CRB 071 l.27 */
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
    op: { label: "opération"  }, creatures: { label: "formes", hint: "Le lanceur en choisit une", texte: { regime: "technique" }, neuve: [''] }, remplace: { label: "caractéristiques remplacées", neuve: ['force', 'endurance', 'agilite', 'dexterite'] }, movement: { label: "Mouvement remplacé" }, entiere: { label: "remplace le profil entier", hint: "Les Talents et les Compétences aussi" },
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
    unite: enumNomme({ dr: 'en DR', desavantage: 'en Désavantage', avantage: 'en Avantage', /** ADE II 21 l.160 */ cran: 'en crans de Difficulté' }).optional(),
    /** La Difficulté que ses crans ne passent pas (`cransPassifs`). ISS 15 l.19 */
    jusqua: difficultySchema.optional(),
    /** Le Sort dissipé vise le porteur. VDM 33 l.39 */
    siVise: z.literal(true).optional(),
    duBras: z.literal(true).optional(),
    weaponHand: mainSchema.optional(),
    contexte: contexteDeTestSchema.optional(),
    psychTypes: refs('psychology', { min: 1 }).optional(),
    /** Les Tests envers un membre de l'un de ces groupes : l'interlocuteur du Test (`vsGroups`), ou sous le contexte
     *  `psych` la source du Trait Psychologique (`psychGroups`). DSLF 060 l.49 ; GMB 23 l.23 */
    groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    /** Les Tests qui résistent à cette menace (`FlowTest.menace`). MSRC 10 l.35 ; RM 48 l.183 */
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
     *  (`domaineAssocie`). HEPG 16 l.42 ; VDM 27 l.165 */
    domains: z.array(ouReserve(idDe('domain'), ARG_TEMPLATE)).min(1).optional(),
    /** Tout Test hors de ce contexte. HEPG 16 l.42 */
    saufContexte: contexteDeTestSchema.optional(),
    /** La Condition jugée au Test, sur le testeur et l'autre partie (`contexteDuTesteur`, `engine/skills.ts`). VDM 51 l.310 ;
     *  ADE3 34 l.55 */
    when: z.lazy((): z.ZodType<ConditionDuTest> => conditionDuTestSchema).optional(),
    /** Il s'éteint au premier Test de sa portée que son porteur jette (`prochainsConsommes`), ou à celui où il le joue
     *  (`modificateurAuChoix`, `engine/porteeDUnTest.ts`).
     *  VDM 33 l.203 ; VDM 45 l.106, l.208 */
    usage: usageDeTestModSchema.optional(),
    /** Les DR d'un Test réussi seulement. ADE3 34 l.55 */
    surReussite: z.literal(true).optional(),
    /** L'effet durable qui le porte : une seule pose à la fois. MSRC 10 l.113 */
    effet: effetDurableSchema.optional(),
    durationMinutes: formulaSchema.optional(),
    durationDays: formulaSchema.optional(),
    ...champsDuModExecute,
    ...CHAMPS_D_ECHEANCE,
  }, { ...META_D_ECHEANCE, durationMinutes: { label: 'durée en minutes', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, contexte: { label: "contexte du Test", hint: "Absent : tout Test" }, siVise: { label: "contre un Sort qui vise le porteur" }, surReussite: { label: 'sur un Test réussi seulement' }, psychTypes: { label: "Traits Psychologiques résistés", hint: "Absent : tout Trait Psychologique", texte: { regime: "technique" } }, op: { label: "opération"  }, amount: { label: "quantité", texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' }, neuve: -10 }, characteristic: { label: "caractéristique" }, movementOnly: { label: "Mouvement uniquement" }, parDR: { label: "par DR" }, sense: { label: "sens"  }, diseases: { label: "maladies" , texte: { regime: "technique"} }, skills: { label: "Compétences visées" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} }, exceptSkills: { label: "Compétences exclues" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} }, attaque: { label: "Tests d’attaque seuls" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, jusqua: { label: "sans dépasser la Difficulté" }, terrain: { label: "dans le terrain" }, groupes: { label: "envers les groupes", texte: { regime: "technique" } }, groupesAdverses: { label: "envers les Groupes des adversaires en présence" }, domains: { label: "Domaines du lancement", hint: "Absents : tout Domaine", texte: { regime: "technique" } }, saufContexte: { label: "sauf dans le contexte", hint: "Exclusif du contexte" }, menace: { label: "menace résistée", hint: "Absente : tout Test", texte: { regime: "technique" } }, when: { label: "quand", hint: "Absent : à tout Test de sa portée" }, usage: { label: "usage", hint: "Absent : à chaque Test de sa portée" }, effet: { label: "effet durable" }, durationDays: { label: "durée en jours", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' }, duBras: { label: "Tests du bras" }, weaponHand: { label: "main de l’arme"  } }, verifierLeModDeTest),
  incomingAttackMod: nommerChamps(z.strictObject({
    op: z.literal('incomingAttackMod'),
    mode: porteeDAssautSchema,
    amount: z.number(),
    unite: enumNomme({ dr: 'en DR', avantage: 'en Avantage', /** DPG 34 l.343 */ desavantage: 'en Désavantage' }).optional(),
    flankRear: z.boolean().optional(),
    /** LDB 16 l.29 ; VDM 32 l.77 */
    sansCumul: z.literal(true).optional(),
    rangee: enumNomme({ couvert: 'couvert de la cible' }).optional(),
    saufAttaquant: refDEtatSchema.optional(),
    /** HEPG 42 l.69 */
    bouclierSansEffet: z.literal(true).optional(),
    localisationAuChoix: z.literal(true).optional(),
    /** CRB 041 l.25 ; LRCC 23 l.279 */
    vs: enumNomme({ source: 'la source de l’affliction', adverseDuDehors: 'un adversaire que la même zone ne couvre pas' }).optional(),
    /** VDM 45 l.208 */
    usage: usageDeModificateurSchema.optional(),
    /** DPG 34 l.231 */
    incantation: z.literal(true).optional(),
    ...champsDuMilieu,
  }), { ...META_DU_MILIEU, op: { label: "opération" }, mode: { label: "portée de l’assaut" }, amount: { label: "quantité" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, flankRear: { label: "par le flanc ou par derrière" }, sansCumul: { label: "sans cumul", hint: "Plusieurs fois le même État, ou la même source, ne l’augmentent pas" }, rangee: { label: "rangée de la table d’attaque", hint: "Comptée une fois avec la même rangée du Test" }, saufAttaquant: { label: "sauf contre un attaquant qui porte" }, bouclierSansEffet: { label: "bouclier de la cible sans effet", hint: "Il oppose encore l’attaque, sans PA ni Défensive" }, localisationAuChoix: { label: "Localisation au choix de l’attaquant", hint: "Sans la pénalité d’une Localisation visée" }, vs: { label: "attaquant admis", hint: "Absent : tout attaquant" }, usage: { label: "usage", hint: "Absent : à chaque attaque" }, incantation: { label: "au Test d’Incantation aussi", hint: "Celui d’un Sort qui vise le porteur" } }),
  incomingTestMod: nommerChamps(z.strictObject({
    op: z.literal('incomingTestMod'),
    skills: listeSansCle(z.array(refOuSpec('skill')).min(1)).optional(),
    amount: z.number().optional(),
    /** VDM 43 l.28 */
    auMoins: difficultySchema.optional(),
    sense: senseSchema.optional(),
    unite: enumNomme({ dr: 'en DR' }).optional(),
    contexte: contexteDeTestSchema.optional(),
    ...champsDuMilieu,
  }).refine((o) => (o.amount === undefined) !== (o.auMoins === undefined), { path: ['amount'], message: 'Un modificateur ou une Difficulté minimale : l’un des deux.' }), { ...META_DU_MILIEU, op: { label: "opération" }, skills: { label: "Compétences de l’adversaire", hint: "Absentes : tout Test", neuve: [{ id: '' }] }, amount: { label: "quantité", neuve: -10 }, auMoins: { label: "Difficulté minimale" }, sense: { label: "sens du Test", hint: "Absent : tout sens" }, unite: { label: "unité", hint: "Absente : en pourcentage" }, contexte: { label: "contexte du Test", hint: "Absent : tout Test" } }),
  castWard: nommerChamps(z.strictObject({
    op: z.literal('castWard'),
    radiusM: formulaSchema,
    mod: z.number(),
    /** Les seuls Sorts que la garde gêne. HEPG 37 l.71 */
    spells: refs('spell', { min: 1 }).optional(),
    parDR: formuleParDRSchema.optional(),
  }), { op: { label: "opération" }, radiusM: { label: "rayon" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"}, neuve: 5 }, mod: { label: "modificateur" }, spells: { label: "Sorts gênés", hint: "Absent : tous", texte: { regime: "technique" } }, parDR: { label: "rayon par DR" } }),
  /** Un phénomène arcanique posé, ceux dont le bonus d'Incantation et de Focalisation est neutralisé, ou le Flux magique que nul ne choisit plus : pour les Tests du
   *  porteur, ou `auLieu` pour ceux de quiconque s'y trouve ; `aDemeure`, le lieu lui-même gagne `pose` et perd `remove`, sur-le-champ ou
   *  `dansJours` jours plus tard (`Scene.magie`) ; `voisin`, c'est le lieu de la pierre gardienne la plus proche sur la même ligne qui change (`megalitheVoisin`, `noyau/magieDuLieu.ts`). HEPG 42 l.51-53, l.71, l.81 ; TOS 27 l.44 ; VDM 12 l.56-68 ; VDM 87 l.20-26 */
  phenomene: nommerChamps(z.strictObject({
    op: z.literal('phenomene'),
    pose: ref('phenomeneArcanique', {
      dr: nommerNoeud(formulaSchema.optional(), { nom: 'DR retenu' }),
      ventsDeMagie: nommerNoeud(z.array(ouReserve(idDe('domain'), ARG_TEMPLATE)).min(1).optional(), { nom: 'Vents du phénomène', texte: { regime: 'technique' } }),
    }).optional(),
    neutralise: refs('phenomeneArcanique', { min: 1 }).optional(),
    fluxSansMaitre: z.literal(true).optional(),
    /** VDM 23 l.29 */
    circonstance: domainCircumstanceSchema.optional(),
    auLieu: z.literal(true).optional(),
    aDemeure: z.literal(true).optional(),
    remove: refs('phenomeneArcanique', { min: 1 }).optional(),
    dansJours: formulaSchema.optional(),
    voisin: nommerChamps(z.strictObject({ ligne: ref('phenomeneArcanique'), sens: enumNomme({ amont: 'en amont', aval: 'en aval' }) }), { ligne: { label: 'ligne de force' }, sens: { label: 'sens' } }).optional(),
    durationRounds: formulaSchema.optional(),
    durationHours: formulaSchema.optional(),
  }).refine((o) => o.aDemeure || [o.pose, o.neutralise, o.fluxSansMaitre, o.circonstance].filter((x) => x !== undefined).length === 1, 'pose un phénomène ou une circonstance, en neutralise, ou laisse le Flux sans maître')
    .refine((o) => o.aDemeure ? (o.pose || o.remove) && !o.neutralise && !o.fluxSansMaitre && !o.circonstance && !o.auLieu && o.durationRounds === undefined && o.durationHours === undefined : !o.remove && !o.voisin && o.dansJours === undefined, 'à demeure, le lieu gagne `pose` ou perd `remove`, sans autre portée ni durée ; hors de là, ni `remove`, ni `dansJours`, ni `voisin`'), {
    op: { label: "opération" }, pose: { label: "phénomène posé", neuve: { id: '' } }, neutralise: { label: "phénomènes neutralisés", texte: { regime: "technique" } }, fluxSansMaitre: { label: "Flux magique sans maître", hint: "Nul ne le choisit depuis un appui arcanique" }, circonstance: { label: "circonstance des Vents", hint: "Ce que les Vents de magie trouvent au lieu tant qu’il dure" },
    auLieu: { label: "pour tout le lieu", hint: "Absent : pour les Tests de son porteur" }, aDemeure: { label: "à demeure", hint: "Le lieu lui-même change, sans terme" }, remove: { label: "phénomènes qui cessent", texte: { regime: "technique" } },
    dansJours: { label: "délai en jours", hint: "Vide : sur-le-champ", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, voisin: { label: "au mégalithe voisin", hint: "Vide : au lieu du porteur" }, durationRounds: META_D_ECHEANCE.durationRounds,
    durationHours: { label: "durée en heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
  }),
  incomingAdvantage: nommerChamps(z.strictObject({
    op: z.literal('incomingAdvantage'),
    mode: porteeDAssautSchema,
    amount: z.number(),
  }), { op: { label: "opération" }, mode: { label: "portée de l’assaut" }, amount: { label: "quantité" } }),
};
