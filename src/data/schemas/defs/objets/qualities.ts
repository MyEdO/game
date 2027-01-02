import { ARG_TEMPLATE, INDICE_TEMPLATE, litLIndiceDeLInstance } from '../../../../engine/indiceDeLInstance';
import { matiereDOuvrageSchema } from '../../grammaire/fabrication';
import { nommerChamps, variante } from '../../grammaire/meta';
/** LDB 62-63 ; AA ; MDG */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { conditionDeMagieSchema } from '../../grammaire/mecanique/conditions';
import { testDeCaracteristiqueSchema } from '../../grammaire/mecanique/tests';
import { litLArgumentDeLInstance } from '../../../../engine/flowCore';
import { contreSchema } from '../../grammaire/reference';
import { enumNomme, partDeMaledictionSchema, polariteSchema, rechargeSchema, sousTypeDeQualiteSchema } from '../../grammaire/valeurs/enums';
import { pointageDeLArmeSchema, sangleDeBouclierSchema } from '../../grammaire/valeurs/combat';
import { coucheDArmureSchema, metalOuGemmeSchema } from '../../grammaire/valeurs/armure';
import { specsSourceSchema } from '../../grammaire/valeurs/sources';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import {
  armeDeJetSchema,
  baisseDIndiceSchema,
  entretienDObjetSchema,
  griefDeQualiteSchema,
  protectriceMajoreeSchema,
  porteeDeLaQualiteSchema,
  projectionSchema,
  espritLibereSchema,
  sauvegardeSchema,
  clauseDObjetDe,
  donsDeLaQualite,
  LIBELLES_DES_DONS,
  severiteDesCritiquesSchema,
  voleeSchema,
} from '../../grammaire/objetMagique';
import type { OpPassive } from '../../grammaire/mecanique/typesDesOps';
import { runeSchema } from '../../grammaire/fabrication';
import { particulariteDeBoissonSchema } from '../../grammaire/boisson';
import { ref, refs } from '../../grammaire/ref';
import { capaciteDObjetSchema } from '../../grammaire/valeurs/armes';
import { sortsFermesSchema } from '../../grammaire/mecanique/usages';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { visiereSchema } from '../../grammaire/casque';
import { diceSpecSchema } from '../../grammaire/valeurs/des';
import { salveSchema } from '../../grammaire/salve';
import { entreeDe } from '../../catalogue/catalogue';
import { enTexte } from '../../../../lib/enTexte';


export const file = 'qualities.json';
export const famille = 'entite';
const VARIANT_RESOLVED_FIELDS = ['source', 'descRef', 'subType', 'capabilities', 'passive', 'effects'] as const;

/** LDB 60, LDB 62–63 */
export const qualityCapabilitiesSchema = nommerChamps(z.strictObject({
  /** Rapide : pré-emption d'initiative, −10 à la parade adverse non Rapide. */
  fastStrike: z.boolean().optional(),
  /** Lente : frappe en dernier. */
  slowStrike: z.boolean().optional(),
  /** Dangereuse : Maladresse sur tout Test raté incluant un 9. */
  fumbleOn9: z.boolean().optional(),
  /** Chiffres de Maladresse (dizaines OU unités). AA 64 l.29 */
  fumbleDigits: z.array(z.number()).optional(),
  /** Perturbante : repousse au lieu de blesser. */
  pushback: z.boolean().optional(),
  /** Piège-lame : ce qui suit le choix de piéger une lame sur un Critique défensif. LDB 62 l.278 ; CRB 086 l.270-272 */
  piegeALame: enumNomme({ opposeDeForce: 'Test opposé de Force', arrachement: 'lame arrachée sans Test' }).optional(),
  /** CRB 086 l.272 */
  brisureDeLaLame: testDeCaracteristiqueSchema.optional(),
  /** CRB 086 l.246 */
  parade: z.boolean().optional(),
  /** LDB 62 l.248 ; CRB 086 l.232-234 */
  empale: z.boolean().optional(),
  /** Taille : endommage l'armure ou le bouclier frappé. */
  damagesArmour: z.boolean().optional(),
  /** Poudre noire / Explosion : Incident de Tir et terreur (Nerveux). */
  firearm: z.boolean().optional(),
  /** Pistolet : tir au contact. */
  canFireWhileEngaged: z.boolean().optional(),
  /** CRB 086 l.254 */
  sansModificateurDePorteeAuContact: z.boolean().optional(),
  /** LSS 32 l.43 */
  sansPenaliteDePortee: z.boolean().optional(),
  /** DPG 25 l.64 ; DPG 27 l.58 ; ADE I 41 l.99 */
  incidentDeTir: enumNomme({ doublePair: 'un double pair', doubleZero: '00 seulement', chaqueTir: 'chaque tir, réussi ou non', auLoin: 'toute Maladresse au-delà de la Portée moyenne' }).optional(),
  /** VDM 21 l.96 */
  incidentDeTirEvitable: difficultySchema.optional(),
  /** DPG 24 l.19 */
  explosionDeSalve: z.boolean().optional(),
  /** DPG 27 l.133 */
  pointage: pointageDeLArmeSchema.optional(),
  /** DPG 27 l.54 */
  sansObservateur: z.number().int().optional(),
  /** Portée par une arme, ce qu'elle inflige ; par une armure, ce qui frappe où elle est portée. CRB 086 l.304 ; ADE II 21 l.362 */
  critiqueAuPlusBas: z.boolean().optional(),
  /** ADE II 21 l.285 */
  volee: voleeSchema.optional(),
  /** ADE II 21 l.267 */
  echelonAuDessus: refs('skill', { min: 1 }).optional(),
  /** DPG 34 l.45 */
  compteDouble: z.boolean().optional(),
  /** DPG 34 l.91 */
  armeDeJet: armeDeJetSchema.optional(),
  /** DPG 34 l.39 */
  projection: projectionSchema.optional(),
  /** DPG 34 l.395 */
  baisseDIndice: baisseDIndiceSchema.optional(),
  /** À Répétition : chargeur (Indice). */
  magazine: z.boolean().optional(),
  /** Salve : chargeur (Indice). AA 79 l.34-38 ; Lustria 38 l.31 */
  salvo: salveSchema.optional(),
  /** Tir de zone : nuage de projectiles (Indice). */
  areaFire: z.boolean().optional(),
  /** À Explosion : l'Indice chiffre le rayon ou le diamètre de l'aire autour du point visé. LDB 62 l.252 ; CRB 086 l.212 */
  explosion: enumNomme({ radius: 'rayon', diameter: 'diamètre' }).optional(),
  /** CRB 086 l.212 */
  sansOpposition: z.boolean().optional(),
  /** Prend aussi ce qui se tient entre le tireur et la cible ; chacun, la cible comprise, y oppose son Esquive. EW 19 l.66 */
  jet: z.boolean().optional(),
  /** EW 19 l.66 */
  sansAvantage: z.boolean().optional(),
  /** Arme d'équipe : sous-effectif (Indice), pénalité par Défaut redoublé. */
  crewedTeam: z.number().optional(),
  /** ADE II 29 l.124 */
  posteServi: z.boolean().optional(),
  /** LDB 62 l.333 ; CRB 086 l.294-296 */
  aRecharger: z.boolean().optional(),
  /** Protectrice : Indice PA en opposant. */
  parryAP: z.boolean().optional(),
  /** CRB 087 l.32-40 */
  paDeBouclier: z.boolean().optional(),
  /** CRB 087 l.34 */
  drDuBouclier: z.number().optional(),
  /** CRB 087 l.38 */
  sangle: sangleDeBouclierSchema.optional(),
  /** LDB 62 l.238 ; CRB 086 l.218-220 ; CRB 087 l.34 ; ADE II 21 l.394 */
  bonusDOpposition: z.number().optional(),
  /** ADE II 21 l.391-392 */
  protectriceMajoree: protectriceMajoreeSchema.optional(),
  /** LDB 60 l.22, l.58 ; CRB 084 l.27, l.51 */
  penalitesDePort: enumNomme({ reduitesDUnNiveau: 'réduites d’un niveau', doublees: 'doublées' }).optional(),
  /** ADE II 21 l.143 */
  penalitesDePortLevees: refs('skill', { min: 1 }).optional(),
  /** ADE II 21 l.147 */
  severiteDesCritiques: severiteDesCritiquesSchema.optional(),
  /** Léger −1 / Volumineux +1 Encombrement. LDB 60 */
  encDelta: z.number().optional(),
  /** ADE II 21 l.341 */
  paDelta: z.number().optional(),
  /** LDB 63 l.76 ; ADE II 21 l.341 */
  critiquesIgnores: enumNomme({ jetImpair: 'Coup Critique sur un jet impair', avantZeroBlessure: 'toute Blessure critique avant 0 Blessure' }).optional(),
  /** ADE II 21 l.347 */
  premierDegatDuJourIgnore: z.boolean().optional(),
  /** ADE II 21 l.351, l.363, l.365, l.367 */
  armureComplete: z.boolean().optional(),
  /** ADE II 21 l.364 */
  attenue: refs('damageType', { min: 1 }).optional(),
  /** ADE II 21 l.366, l.368, l.393 */
  sauvegarde: sauvegardeSchema.optional(),
  /** ADE II 21 l.393 */
  drContreLesProjectilesMagiques: z.number().optional(),
  /** ADE II 21 l.164 */
  consumptionFactor: z.number().int().min(2).optional(),
  /** ADE II 21 l.171 */
  vuParLeTalent: ref('talent').optional(),
  /** Lu par `reconnueParLeTalent`. VDM 77 l.24 */
  identifieeParLeTalent: ref('talent').optional(),
  /** L'esprit de l'objet retient un Sort du Domaine de la Qualité (`retientLeSort`). VDM 77 l.28 */
  memoireDeSort: z.literal(true).optional(),
  /** Le NI des Sorts lus dans ce grimoire, avant et après celui de la lecture (`niModsAuLivre`). VDM 76 l.87-89 */
  niDesSorts: nommerChamps(z.strictObject({ avant: z.int().optional(), apres: z.int().optional() }), {
    avant: { label: 'Avant le NI de la lecture' }, apres: { label: 'Après le NI de la lecture' },
  }).optional(),
  /** Lu par `pxDuLivre`. VDM 76 l.88, l.90 */
  pxDesSorts: z.int().optional(),
  /** Lu par `fermetureDuLivre`. VDM 76 l.86-87, l.92, l.94 */
  sortsFermes: sortsFermesSchema.optional(),
  /** Lu par `sortsLisibles`. VDM 76 l.93 */
  sansSort: z.literal(true).optional(),
  /** Lu par `avancerLaPiste`. VDM 78 l.35 */
  sansTrace: z.literal(true).optional(),
  /** Lu par `rattraperLeCoup`. VDM 78 l.89 */
  coupManqueRattrape: z.int().min(2).max(10).optional(),
  /** LDB 60 l.62 ; CRB 084 l.39 */
  encPorteeUn: z.boolean().optional(),
  /** HEPG 09 l.72 */
  encTransporteMin: z.number().int().min(0).optional(),
  /** HEPG 09 l.74, l.87 */
  facteurDePrix: z.number().positive().optional(),
  /** HEPG 09 l.78-83 */
  resisteAuxDegats: refs('damageType', { min: 1 }).optional(),
  /** LDB 60 l.62 ; LDB 61 l.38-39 */
  fatigueDuVoyageDoublee: z.boolean().optional(),
  /** Flexible : superposition sous une couche non Flexible. LDB 63 */
  layerable: z.boolean().optional(),
  /** ADE3 25 l.26 */
  pardessus: z.boolean().optional(),
  /** ADE3 25 l.46 */
  dessousRequis: coucheDArmureSchema.optional(),
  /** ADE3 25 l.30 */
  combleLesPointsFaibles: refs('weaponGroup').optional(),
  /** ADE3 25 l.34 */
  visiere: visiereSchema.optional(),
  /** LDB 63 l.84 */
  apIgnoredOnEven: z.boolean().optional(),
  /** CRB 087 l.48 ; CRB 036 l.19 */
  apIgnoredOnEvenLocation: z.boolean().optional(),
  /** LDB 63 l.84 */
  apIgnoredOnCrit: z.boolean().optional(),
  /** Points faibles : PA ignorés sur Critique Empaleuse. */
  apIgnoredOnImpaleCrit: z.boolean().optional(),
  /** Siège : double les Dégâts aux structures, outrepasse Résistant/Impénétrable. ADE II 29 */
  siege: z.boolean().optional(),
  /** Bélier : la pièce n'endommage QUE les portes, lu par `engine/structures`. ADE II 29 l.140 */
  ram: z.boolean().optional(),
  /** LDB 60 l.30 ; CRB 084 l.11-13 */
  encaisse: z.boolean().optional(),
  /** LDB 60 l.50 ; CRB 084 l.41-43 */
  casseSurMaladresse: z.boolean().optional(),
  /** Incassable : insensible aux dégâts et à la destruction. */
  unbreakable: z.boolean().optional(),
  /** DPG 34 l.167 */
  paIrreductibles: z.boolean().optional(),
  /** Attaques magiques, lues par `estMagique`. LRCC 21 l.19 ; LDB 85 l.134 */
  magic: z.boolean().optional(),
  /** Objet magique, lu par `estQualiteMagique` ; ses attaques sont magiques. ADE II 21 l.212 ; VDM 78 l.13 */
  objetMagique: z.boolean().optional(),
  /** ISS 10 l.55 ; DPG 34 l.289 */
  alliage: metalOuGemmeSchema.optional(),
  /** DPG 33 l.31, DPG 34 l.119 */
  matiereSeule: z.literal(true).optional(),
  /** LDB 60 l.26 ; LDB 60 l.30 */
  repetable: z.boolean().optional(),
  /** Sa Cible (`specsSource: ciblesPsy`) se renomme à la fin de l'aventure. DPG 34 l.53 */
  cibleRenommable: z.literal(true).optional(),
  /** Retirée quand on Retient ses coups. AA 45 l.39 */
  withheldOnRestraint: z.boolean().optional(),
  /** Préséance : cette qualité l'emporte sur les `beats` présentes (Imprécise > Précise, Lente > Rapide). */
  beats: refs('quality').optional(),
}), {
  fastStrike: { label: 'Frappe rapide' },
  slowStrike: { label: 'Frappe lente' },
  fumbleOn9: { label: 'Maladresse sur un 9' },
  fumbleDigits: { label: 'Chiffres de maladresse' },
  pushback: { label: 'Repousse' },
  piegeALame: { label: 'Piège-lame', hint: 'Ce que fait le choix de piéger la lame : un Test opposé de Force, ou l’arracher sans Test' },
  brisureDeLaLame: { label: 'Brisure de la lame', hint: 'Le Test qui brise la lame arrachée sans Test' },
  parade: { label: 'Parade', hint: 'Arme de parade du combat à deux armes' },
  empale: { label: 'Empale', hint: 'Ses Coups Critiques percent les points faibles d’une armure' },
  damagesArmour: { label: 'Dommages à l’armure' },
  firearm: { label: 'Arme à feu' },
  canFireWhileEngaged: { label: 'Tir au contact' },
  sansModificateurDePorteeAuContact: { label: 'Sans modificateur de portée au contact', hint: 'Au contact de la cible, le tir n’emploie pas le modificateur de sa bande de portée' },
  sansPenaliteDePortee: { label: 'Sans pénalité de portée', hint: 'Le tir ne subit pas la pénalité de sa bande de portée' },
  incidentDeTir: { label: 'Incident de Tir sur', hint: 'Les jets qui causent un Incident de Tir, à la place de ceux du Tableau des Oups !' },
  incidentDeTirEvitable: { label: 'Incident de Tir évitable', hint: 'La Difficulté du Test de Projectiles qui ignore l’Incident de Tir' },
  pointage: { label: 'Pointage', hint: 'Le Test qui pointe l’arme avant chaque tir : raté, il pénalise le tir' },
  explosionDeSalve: { label: 'Explosion de toute la Salve', hint: 'Sous une table de l’Incident de Tir, un Incident sur 00 inflige autant de touches que la Salve restante, une au moins' },
  sansObservateur: { label: 'Modificateur sans observateur', hint: 'Ce que perd le tir quand aucun allié hors des servants ne voit la cible' },
  critiqueAuPlusBas: { label: 'Critique au plus bas', hint: 'La Blessure critique infligée par l’arme, ou subie où l’armure est portée, se tire deux fois, le résultat le plus bas gardé' },
  volee: { label: 'Volée', hint: 'Le projectile tiré se divise en vol ; chacun a son jet d’attaque et de dégâts' },
  echelonAuDessus: { label: 'Un Échelon de Statut au-dessus', hint: 'Aux Tests de ces Compétences, l’interlocuteur traite le porteur comme s’il était d’un Échelon au-dessus du sien' },
  compteDouble: { label: 'Compte pour deux armes', hint: 'Une dans chaque main, pour le Talent qui frappe des deux armes' },
  armeDeJet: { label: 'Se lance', hint: 'L’arme tenue offre aussi ce profil d’arme lancée' },
  projection: { label: 'Tir sans Dégâts', hint: 'L’arme tenue offre aussi ce tir' },
  baisseDIndice: { label: 'Baisse d’un Indice', hint: 'Chaque exemplaire baisse l’Indice d’une autre Qualité de l’objet' },
  magazine: { label: 'Chargeur' },
  salvo: { label: 'Salve', hint: 'L’arme tire Indice fois avant de se recharger, plusieurs fois dans la même Action' },
  areaFire: { label: 'Tir de zone' },
  explosion: { label: 'Explosion', hint: 'Ce que l’Indice chiffre de l’aire : son rayon ou son diamètre' },
  jet: { label: 'Jet', hint: 'L’aire prend aussi ce qui se tient entre le tireur et la cible, et chacun l’esquive' },
  sansAvantage: { label: 'Sans Avantage', hint: 'L’attaquant ne gagne ni ne perd d’Avantage à cette attaque' },
  sansOpposition: { label: 'Sans opposition', hint: 'L’attaque de l’arme n’offre aucun mode de défense' },
  crewedTeam: { label: 'Équipe de servants', hint: 'Pénalité par Défaut redoublé du sous-effectif' },
  posteServi: { label: 'Se sert en poste', hint: 'L’Indice est le nombre de servants qu’il faut à l’arme' },
  aRecharger: { label: 'À recharger', hint: 'L’Indice est le total de DR du Test étendu qui recharge l’arme' },
  parryAP: { label: 'Armure de parade' },
  sangle: { label: 'Port sanglé du bouclier' },
  paDeBouclier: { label: 'Bouclier', hint: 'L’Indice compte en PA' },
  drDuBouclier: { label: 'DR du bouclier', hint: 'S’ajoute au Test qui oppose une attaque ; un seul bouclier compte, sans cumul avec le DR en opposant' },
  bonusDOpposition: { label: 'DR en opposant', hint: 'Arme tenue : bonus de DR au Test de Corps à corps qui oppose une attaque, le meilleur seul' },
  protectriceMajoree: { label: 'Protectrice majorée', hint: 'S’ajoute à l’Indice de Protectrice de l’objet' },
  penalitesDePort: { label: 'Pénalités de port de l’armure' },
  penalitesDePortLevees: { label: 'Pénalités de port levées', hint: 'La pièce n’impose aucune pénalité de port à ces Compétences' },
  severiteDesCritiques: { label: 'Sévérité des critiques infligées', hint: 'S’ajoute au jet du Tableau des Critiques à ces Localisations' },
  encDelta: { label: 'Variation d’Encombrement' },
  paDelta: { label: 'Variation des PA' },
  critiquesIgnores: { label: 'Blessures critiques ignorées', hint: 'Celles d’un coup qui frappe où la pièce est portée' },
  premierDegatDuJourIgnore: { label: 'Premier Dégât du jour ignoré' },
  armureComplete: { label: 'Armure complète', hint: 'La Qualité n’agit que si les pièces portées qui l’ont couvrent toutes les Localisations' },
  attenue: { label: 'Dégâts atténués', hint: 'Où la pièce est portée, les Dégâts de ces Types sont divisés par 2 et leurs États ignorés' },
  sauvegarde: { label: 'Coup ignoré au dé' },
  drContreLesProjectilesMagiques: { label: 'DR pour dissiper un Projectile magique', hint: 'L’objet en main' },
  consumptionFactor: { label: 'Facteur de consommation', hint: 'Se multiplie à celui des Traits du porteur ; la part manquante retombe à celle de ses Traits' },
  sansTrace: { label: 'Sans trace', hint: 'Son porteur ne peut pas être pisté' },
  coupManqueRattrape: { label: 'Rattrape le coup manqué', hint: 'Sur 1d10, dès ce résultat, le coup qui a raté le porteur le touche à +1 DR, et +1 par point au-dessus' },
  vuParLeTalent: { label: 'Vu par le Talent', hint: 'Qui a ce Talent voit le porteur : ni sa Discrétion contre lui, ni surprise de sa part' },
  identifieeParLeTalent: { label: 'Identifiée par le Talent', hint: 'Qui a ce Talent identifie l’objet sans Test' },
  memoireDeSort: { label: 'Retient un Sort', hint: 'L’objet garde un Sort du Domaine de la Qualité, qui se libère sans Test' },
  niDesSorts: { label: 'NI des Sorts du livre', hint: 'Ce qui s’ajoute au NI d’un Sort lu dans ce grimoire' },
  pxDesSorts: { label: 'PX pour mémoriser', hint: 'Ce qui s’ajoute au prix d’un Sort mémorisé depuis ce grimoire' },
  sortsFermes: { label: 'Sorts fermés', hint: 'Aucun Sort du livre ne se lance, ne s’apprend ni ne se copie avant ce Test étendu, un par Sort ou un pour tout le livre' },
  sansSort: { label: 'Sans Sort', hint: 'Le grimoire a l’air vrai, mais aucun des Sorts qu’il affiche ne se lance, ne s’apprend ni ne se copie' },
  encPorteeUn: { label: 'Encombrement 1 même portée' },
  encTransporteMin: { label: 'Encombrement transporté minimal', hint: 'Encombrement au moins compté quand la pièce n’est pas portée' },
  facteurDePrix: { label: 'Facteur de prix', hint: 'Multiplie le prix de l’objet, en plus de ses Atouts et Défauts de Fabrication' },
  resisteAuxDegats: { label: 'Résiste aux Dégâts de type', hint: 'Contre ces Types, la pièce n’est jamais ignorée, ses PA sont doublés et l’État de ce Type n’est pas infligé à la Localisation couverte' },
  fatigueDuVoyageDoublee: { label: 'Fatigue du voyage doublée', hint: 'Portée, la pièce double les États Exténué de la Fatigue du voyage due à l’Encombrement' },
  layerable: { label: 'Superposable' },
  pardessus: { label: 'Se porte par-dessus', hint: 'La pièce se porte sur toute couche inférieure, malgré les couches admises de son type' },
  dessousRequis: { label: 'Couche exigée dessous', hint: 'La pièce ne se porte que sur une armure de cette couche, à chacune de ses Localisations' },
  combleLesPointsFaibles: { label: 'Comble les points faibles', hint: 'Types d’armure qui, portés sur la pièce à la même Localisation, gardent leurs PA contre un critique d’empalement' },
  visiere: { label: 'Visière', hint: 'La pièce s’ouvre et se ferme' },
  apIgnoredOnEven: { label: 'Armure ignorée sur un résultat pair' },
  apIgnoredOnEvenLocation: { label: 'Armure ignorée sur une Localisation paire', hint: 'Le numéro de Localisation, jet pour toucher inversé, est pair' },
  apIgnoredOnCrit: { label: 'Armure ignorée sur un Coup Critique' },
  apIgnoredOnImpaleCrit: { label: 'Armure ignorée sur un critique d’empalement' },
  siege: { label: 'Siège' },
  ram: { label: 'Éperonnage' },
  encaisse: { label: 'Encaisse les Dégâts', hint: 'L’Indice est le nombre de Dégâts sans effet sur l’objet, et sa sauvegarde contre la casse' },
  casseSurMaladresse: { label: 'Casse sur une Maladresse', hint: 'Une armure casse sous une Blessure critique où elle est portée' },
  unbreakable: { label: 'Incassable' },
  paIrreductibles: { label: 'PA irréductibles', hint: 'Ni un Talent ni un Atout de l’attaquant ne réduisent les PA de la pièce ; ce qui ignore toute l’armure les ignore' },
  magic: { label: 'Attaques magiques' },
  objetMagique: { label: 'Objet magique' },
  alliage: { label: 'Alliage', hint: 'La matière que nomme le Sort qui sent le métal ; sans elle, l’objet de métal est d’acier' },
  matiereSeule: { label: 'Matière, non enchantement', hint: 'L’objet que sa seule matière rend magique reçoit encore une rune naine' },
  repetable: { label: 'Peut être pris plusieurs fois' },
  cibleRenommable: { label: 'Cible parmi les Rancunes de sang', hint: 'Choisie par le graveur, elle se renomme en fin d’aventure' },
  withheldOnRestraint: { label: 'Neutralisé pendant la retenue' },
  beats: { label: 'Qualités supplantées' },
});

export type QualityCapabilities = z.output<typeof qualityCapabilitiesSchema>;

type Conferees = readonly { id: string }[];
type DonsLus = { confere?: Conferees; selonLObjet?: readonly { confere?: Conferees; exemplaires?: number }[] };

const doc = document(
  'qualities',
  famille,
  {
    /** LDB 60 l.9/l.40 ; LDB 62 l.215/l.307 ; LDB 63 l.66/l.78 */
    polarite: polariteSchema,
    /** #7946 */
    foundry: z.string().min(1).optional(),
    /** La part d'une malédiction que la Qualité donne à l'objet maudit, l'une et l'autre au choix de qui le maudit. VDM 78 l.13 ; VDM 12 l.52 */
    malediction: partDeMaledictionSchema.optional(),
    subType: sousTypeDeQualiteSchema.nullable(),
    /** ADE II 21 l.214, l.237, l.264-268 */
    ...donsDeLaQualite(),
    /** Ce que la Qualité ajoute à un objet de ce type, de ces Groupes ou de ce nombre d'exemplaires, déplié par
     *  `resolveQualities`. ADE II 21 l.222, l.226, l.231, l.341, l.363 ; DPG 33 l.19 */
    selonLObjet: listeSansCle(z.array(clauseDObjetDe(qualityCapabilitiesSchema)).min(1)).optional(),
    capabilities: qualityCapabilitiesSchema.optional(),
    /** EER 010 l.539 */
    contre: contreSchema.optional(),
    /** LDB 60 l.28 ; AA 49 l.11 ; LDB 62 l.66 */
    indice: nommerChamps(z.strictObject({ label: z.string(), unite: z.string().optional(), facultatif: z.literal(true).optional(), valeurs: listeSansCle(z.array(z.int().min(1)).min(1)).optional() }), { label: { label: 'Libellé' }, unite: { label: 'Unité' }, facultatif: { label: 'Facultatif', hint: 'La Qualité se pose aussi sans Indice' }, valeurs: { label: 'Valeurs au choix', hint: 'Celles entre lesquelles choisit qui pose la Qualité' } }).optional(),
    /** ADE II 21 l.118-133, l.159, l.167 */
    specsSource: specsSourceSchema.optional(),
    /** LDB 60 l.24 ; LDB 60 l.52 ; ADE II 21 l.49, l.159-160 — lu par `defs/apparence/apparences.ts` et `estEvidente`. */
    aspect: z.literal(true).optional(),
    /** La Particularité ordinaire des objets de cette capacité, ni magie ni soupçon d'un artefact (`estDArtefact`). VDM 76 l.66, l.83-95 */
    propreA: capaciteDObjetSchema.optional(),
    /** Les genres d'artefact qui peuvent recevoir la capacité magique. ADE II 21 l.25-36 */
    artefacts: refs('artefact', { min: 1 }).optional(),
    /** ADE II 21 l.349 */
    groupesExclus: refs('weaponGroup', { min: 1 }).optional(),
    /** ADE II 21 l.369 */
    exclut: refs('quality', { min: 1 }).optional(),
    /** Lu par `passifsDesQualitesPortees` et `effectSourcesOf` ; absent, l'objet est porté ou tenu. ADE II 21 l.171, l.210 */
    agit: porteeDeLaQualiteSchema.optional(),
    /** La magie de l'objet ne s'éveille que sous cette Condition (`synchroniserLaMagieDesObjets`). ADE II 21 l.159-161, l.167 */
    magieSi: conditionDeMagieSchema.optional(),
    /** `Recharge` (`src/engine/recharge.ts`), multipliée par les exemplaires de la Qualité sur l'objet. DPG 34 l.219, l.383, l.437 ; LSS 09 l.59 */
    recharge: rechargeSchema.optional(),
    /** Les groupes dont un membre use du pouvoir (`refusDUsage`). DPG 34 l.431 */
    reserveeAuxGroupes: refs('groupe', { min: 1 }).optional(),
    /** Les groupes dont seul un artisan sait forger la Qualité (`capacitesACommander`). ADE II 21 l.341, l.345 */
    forgeeParGroupes: refs('groupe', { min: 1 }).optional(),
    /** ADE II 21 l.172 */
    entretien: entretienDObjetSchema.optional(),
    /** Lu par `griefsDeLObjet`. ADE II 21 l.160, l.359 */
    grief: griefDeQualiteSchema.optional(),
    /** Lu par `libererLOccupant`. ADE II 21 l.177 ; VDM 77 l.29 */
    liberation: z.union([
      variante('Une table', ref('table', undefined, 'tiree')),
      variante('L’esprit de l’objet, brisé', espritLibereSchema),
    ]).optional(),
    /** Le terme de la Qualité, tiré par `daterLesQualites`. VDM 77 l.24 */
    dureeEnAnnees: diceSpecSchema.optional(),
    matiere: matiereDOuvrageSchema.optional(),
    /** DPG 33, 34 */
    rune: runeSchema.optional(),
    /** Composé au Flow de l'objet bu (`flowDUsage`). LSS 42 l.52-73 */
    boisson: particulariteDeBoissonSchema.optional(),
  },
  {
    polarite: { label: 'Polarité', hint: 'Atout ou Défaut' },
    foundry: { label: 'Clé Foundry', hint: 'Clé que lui donne le système « wfrp4e » de Foundry VTT ; vide : il ne le connaît pas' },
    malediction: { label: 'Part d’une malédiction', hint: 'Bienfait ou Méfait qu’un objet maudit peut recevoir' },
    subType: { label: 'Sous-type', hint: 'Arme, armure, objet, ou Particularité, Malédiction et histoire d’un artefact, ou boisson' },
    ...LIBELLES_DES_DONS,
    selonLObjet: { label: 'Selon l’objet', inverseCodex: { type: 'quality', detail: 'Selon l’objet', operations: { grantTalent: 'talent' } }, hint: 'Ce que la Qualité ajoute ou retire à un objet de ce type, de ces Groupes ou de ce nombre d’exemplaires' },
    capabilities: { label: 'Capacités mécaniques (liste fermée)' },
    contre: { label: 'Contre un Groupe', hint: 'Atouts et Dégâts de l’arme quand sa cible appartient à l’un des Groupes visés' },
    indice: {
      label: 'Qualité indicée',
      hint: 'Descripteur : la Qualité est notée (valeur sur l’instance), avec son libellé affiché',
    },
    specsSource: { label: 'Registre de spécialisations', hint: 'Catalogue partagé (Groupes, Cultes, astres…) d’où provient l’argument de la Qualité' },
    aspect: { label: 'Qualité d’aspect', hint: 'La Qualité se remarque sur l’objet, même non identifié ; une apparence peut naître d’elle' },
    propreA: { label: 'Propre aux objets', hint: 'La Particularité ordinaire des objets de cette capacité : elle n’est pas une magie, et nul ne la soupçonne d’un autre objet' },
    artefacts: { label: 'Genres d’artefact', inverseCodex: true, hint: 'Les genres d’artefact qui peuvent recevoir cette capacité magique' },
    groupesExclus: { label: 'Groupes exclus', hint: 'Un objet de ces Groupes ne peut pas recevoir la Qualité' },
    exclut: { label: 'Qualités exclues', hint: 'Un objet qui en a une ne peut pas recevoir la Qualité' },
    agit: { label: 'Agit', hint: 'Vide : l’objet porté ou tenu ; au fourreau : l’arme rangée comprise ; au sac : où que le porteur l’ait' },
    magieSi: { label: 'Magie éveillée si', hint: 'Sans elle, la magie de l’objet dort' },
    recharge: { label: 'Recharge', hint: 'Usages du pouvoir de la Qualité par période ou par aventure, pour chacun de ses exemplaires sur l’objet' },
    reserveeAuxGroupes: { label: 'Réservée aux groupes', hint: 'Les seuls groupes dont un membre peut user du pouvoir de la Qualité' },
    forgeeParGroupes: { label: 'Forgée par les groupes', hint: 'Les seuls groupes dont un artisan sait forger la Qualité' },
    entretien: { label: 'Entretien', hint: 'Ce que l’objet prend chaque matin pour que sa magie persiste' },
    grief: { label: 'Grief', hint: 'Le peuple qui tient le porteur de l’objet pour un voleur, et sa visite' },
    liberation: { label: 'Libération', hint: 'La table tirée quand le porteur libère ce que l’objet retient, la Qualité quittant l’objet ; ou ce que fait l’esprit de l’objet brisé' },
    dureeEnAnnees: { label: 'Durée en années', hint: 'Au terme, la Qualité quitte l’objet' },
    matiere: { label: 'Matière d’ouvrage', hint: 'L’artisan peut l’employer à l’objet qu’il engage : elle ne compte pas parmi ses Atouts' },
    rune: { label: 'Rune naine', hint: 'La capacité se grave sur un support de sa forme' },
    boisson: { label: 'Particularité de boisson' },
  },
  {
    codex: { keys: ['qualities'] },
    edit: { dataset: 'qualities' },
  },
  {
    exiges: ['desc', 'source'], variantes: VARIANT_RESOLVED_FIELDS, espace: { marqueurs: ['aspect', 'rune.dr', 'rune.majeure'] },
    // MyEdO/game#6968
    affinerEntree: (entree) =>
      affinerAvecCatalogues(entree, (lire) => {
        const cat = lire.catalogueLu('book');
        const qualites = lire.catalogueLu('quality');
        const genres = lire.catalogueLu('artefact');
        return (v, ctx) => {
          const { variants, capabilities, confere, selonLObjet } = v as DonsLus & { variants?: readonly { when?: { coeur?: string } }[]; capabilities?: QualityCapabilities };
          if (!v.indice && litLIndiceDeLInstance([v.effects, v.passive, selonLObjet, variants]))
            ctx.addIssue({ code: 'custom', path: ['indice'], message: `Qualité « ${enTexte(v.id)} » : un effet lit l’Indice de l’instance (${INDICE_TEMPLATE}) ; la Qualité déclare son « indice ».` });
          if (!v.specsSource && litLArgumentDeLInstance([v.effects, v.passive, selonLObjet, v.magieSi, variants]))
            ctx.addIssue({ code: 'custom', path: ['specsSource'], message: `Qualité « ${enTexte(v.id)} » : un effet lit l’argument de l’instance (${ARG_TEMPLATE}) ; la Qualité déclare sa « specsSource ».` });
          (selonLObjet ?? []).forEach((c, i) => {
            if ((c.exemplaires ?? 1) > 1 && !capabilities?.repetable)
              ctx.addIssue({ code: 'custom', path: ['selonLObjet', i, 'exemplaires'], message: `Qualité « ${enTexte(v.id)} » : seule une Qualité répétable a plusieurs exemplaires.` });
          });
          if (v.artefacts && !capabilities?.objetMagique)
            ctx.addIssue({ code: 'custom', path: ['artefacts'], message: `Qualité « ${enTexte(v.id)} » : seule une capacité magique (« objetMagique ») nomme des genres d’artefact.` });
          const rune = v.rune as z.output<typeof runeSchema> | undefined;
          const artefacts = v.artefacts as readonly string[] | undefined;
          if (rune && !(capabilities?.objetMagique && artefacts))
            ctx.addIssue({ code: 'custom', path: ['rune'], message: `Qualité « ${enTexte(v.id)} » : une rune est une capacité magique (« objetMagique ») et nomme ses genres d’artefact.` });
          artefacts?.forEach((id, i) => {
            const genre = entreeDe('artefacts', id, genres());
            if (genre && !genre.runique === !!rune)
              ctx.addIssue({ code: 'custom', path: ['artefacts', i], message: `Qualité « ${enTexte(v.id)} » : ${rune ? `« ${id} » n’est pas un genre runique` : `seule une rune se grave sur le genre runique « ${id} »`}.` });
          });
          if (rune?.majeure && capabilities?.repetable)
            ctx.addIssue({ code: 'custom', path: ['capabilities', 'repetable'], message: `Qualité « ${enTexte(v.id)} » : une rune maîtresse ne se répète pas sur un objet.` });
          const passifs = [v, ...(selonLObjet ?? [])].flatMap((d) => (d as { passive?: OpPassive[] }).passive ?? []);
          if (passifs.some((op) => op.op === 'aura' && op.rayonRunique) && !artefacts?.every((id) => entreeDe('artefacts', id, genres())?.runique?.radiusM))
            ctx.addIssue({ code: 'custom', path: ['passive'], message: `Qualité « ${enTexte(v.id)} » : une aura au rayon du genre runique exige que chacun de ses genres en ait un.` });
          const conferees = [
            { path: ['confere'], refs: confere }, ...(selonLObjet ?? []).map((c, i) => ({ path: ['selonLObjet', i, 'confere'], refs: c.confere })),
          ];
          for (const { path, refs: liste } of conferees) liste?.forEach((q, i) => {
            const data = entreeDe('qualities', q.id, qualites()) as DonsLus | undefined;
            if (data?.confere || data?.selonLObjet)
              ctx.addIssue({ code: 'custom', path: [...path, i, 'id'], message: `Qualité « ${enTexte(v.id)} » : « ${q.id} » confère elle-même des Qualités, elle ne peut être conférée.` });
          });
          // Clément, #1816, 2026-09-18 : « Le livre v5 remplace le LDB v4 si on choisi cette édition. »
          if (entreeDe('books', (v.source as { book: string }).book, cat())?.coeur === '4e' && !variants?.some((x) => x.when?.coeur === '5e'))
            ctx.addIssue({ code: 'custom', path: ['variants'], message: `Qualité « ${enTexte(v.id)} » du cœur 4e : sa variante du cœur 5e dit sa forme au CRB.` });
        };
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
