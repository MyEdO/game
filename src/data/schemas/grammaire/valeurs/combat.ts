import { nommerChamps, metaDesChamps, variante } from '../meta';
import { deDeTirageSchema } from './des';
import { z } from 'zod';
import { ref, refOuSpec, refs } from '../ref';
import { CIBLE_D_APPARTENANCE, RACINE_D_APPARENCE } from '../sousListes';
import { enumNomme, genreDArmeSchema, contexteDeTestSchema } from './enums';
import { difficultySchema } from './difficulte';
import { charKeySchema, sizeCategorySchema } from './profil';
import { ecartDeStatutSchema } from './recolte';
import { apportDePoursuiteSchema } from './poursuite';
import { surprendreDEnDessousSchema, revenusDuTalentSchema, entreeEnCarriereSchema, augmentationsAPrixFixeSchema } from './carriere';
import { incantationLibreSchema, castingKindSchema, apprentissageDesSortsSchema, genreDeDeuxJetsSchema } from './incantation';
import { formuleSansTirageSchema } from './formules';
import { dosesEnPlusSchema, concoctionSchema, objetPrevuSchema } from './ouvrages';

/** Ce que le porteur tient toujours au-dessus des autres, et les Groupes devant qui les Statuts se comparent. LDB 10 l.824 ; CRB 021 l.440 */
const auDessusDesAutresSchema = nommerChamps(z.strictObject({
  mesure: ecartDeStatutSchema,
  sauf: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE, min: 1 }),
}), { mesure: { label: 'au-dessus par' }, sauf: { label: 'sauf de', hint: 'Face à un membre de ces Groupes, les Statuts se comparent' } });

/** Le Test qui évite la Surprise à son porteur, `oppose` à la Discrétion de l'embusqueur ; `reussitLeTestAccorde` : le Test
 *  de Perception que la situation lui accorde déjà réussit d'office. LDB 10 l.471 ; LDB 11 l.17, l.168 ; CRB 021 l.133, l.596 */
export const contreLaSurpriseSchema = nommerChamps(z.strictObject({
  skill: ref('skill'),
  difficulty: difficultySchema,
  oppose: z.literal(true).optional(),
  reussitLeTestAccorde: z.literal(true).optional(),
}), { skill: { label: 'Compétence' }, difficulty: { label: 'Difficulté' }, oppose: { label: 'opposé à la Discrétion' }, reussitLeTestAccorde: { label: 'réussit d’office le Test accordé' } });

/** Les modes de touche qu'un combattant arme avant sa Melee Attack, qui la consomme. LDB 62 l.270-272 ; CRB 021 l.63 ;
 *  CRB 021 l.191 ; CRB 021 l.195 */
export const modeDeToucheSchema = enumNomme({ repousse: 'Repousser', battement: 'Battement', desarmement: 'Désarmement', coupBas: 'Coup bas', renversement: 'Renversement' });
export type ModeDeTouche = z.infer<typeof modeDeToucheSchema>;

/** Les Blessures critiques qu'une règle nomme, par l'id de leur rangée. AA 83 l.87 */
export const blessureNommeeSchema = enumNomme({ 'cheville-tordue': 'Cheville tordue' });

/** CRB 087 l.38 */
export const sangleDeBouclierSchema = nommerChamps(z.strictObject({
  groupe: ref('weaponGroup', undefined, 'melee'),
  targe: ref('apparence', undefined, RACINE_D_APPARENCE),
}), { groupe: { label: 'Groupe maniable à deux mains' }, targe: { label: 'Forme permettant une arme d’Enc 0 en main secondaire' } });

/** Le Test que joue le tireur pour pointer l'arme avant de tirer : raté, chaque DR d'écart ajoute `parDR` au Test du tir.
 *  DPG 27 l.133 */
export const pointageDeLArmeSchema = nommerChamps(z.strictObject({
  skill: refOuSpec('skill'),
  difficulty: z.lazy(() => difficultySchema),
  parDR: z.number().int().negative(),
}), { skill: { label: 'Compétence du pointage' }, difficulty: { label: 'Difficulté' }, parDR: { label: 'Modificateur du tir par DR d’échec' } });

/** La ruse d'un Talent, que son porteur déclare par l'action `action` : les Compétences qu'il teste, au choix, ce que la cible
 *  lui oppose et la portée en mètres (sans portée : toute la mêlée) ; ce que la ruse gagnée fait se déclare en `effects` (`onRuse`).
 *  LDB 10 l.95, l.362, l.451 ; CRB 021 l.199 */
export const ruseSchema = nommerChamps(z.strictObject({
  action: ref('action'),
  tests: z.array(refOuSpec('skill')).min(1),
  contre: z.union([variante('Compétence', refOuSpec('skill')), variante('Caractéristique', nommerChamps(z.strictObject({ characteristic: z.lazy(() => charKeySchema) }), { characteristic: { label: 'Caractéristique' } }))]),
  range: z.number().positive().optional(),
  /** La cible, au contact, tient une arme. LDB 10 l.451 */
  contreArme: z.literal(true).optional(),
  /** La cible doit entendre et comprendre le porteur, et ne s'y laisse prendre qu'une fois par rencontre. LDB 10 l.95 */
  parLaParole: z.literal(true).optional(),
}), {
  action: { label: 'action' }, tests: { label: 'Compétences du porteur' }, contre: { label: 'Test de la cible' }, range: { label: 'portée (m)' },
  contreArme: { label: 'contre un adversaire armé, au contact' }, parLaParole: { label: 'par la parole', hint: 'La cible entend et comprend le porteur ; une seule fois par rencontre' },
});

/** Les DR d'avance à partir desquels le vainqueur d'un Désarmer choisit la distance, la direction, ou saisit l'arme. LDB 10 l.306 */
const paliersDuDesarmerSchema = nommerChamps(z.strictObject({ distance: z.number().int().min(1), direction: z.number().int().min(1), saisie: z.number().int().min(1) }), {
  distance: { label: 'DR pour choisir la distance' }, direction: { label: 'DR pour choisir la direction' }, saisie: { label: 'DR pour saisir l’arme' },
});

/** L'Indice de Peur que cause le porteur d'un Talent : `indice`, ou celui de sa Taille effective (`parTaille`).
 *  CRB 021 l.290 */
export const peurDuPorteurSchema = nommerChamps(z.strictObject({
  indice: z.number().int().min(1),
  parTaille: z.partialRecord(z.lazy(() => sizeCategorySchema), z.number().int().min(1)).optional(),
}), {
  indice: { label: 'Indice' },
  parTaille: { label: 'Indice par Taille', hint: 'Remplace l’Indice pour un porteur de cette Taille' },
});

/** Les Dégâts qu'une capacité ajoute, par niveau, à la touche d'une arme du `canal`, d'un seul `groupe` ou de tous, dans
 *  la circonstance `circonstance` ou toujours. LDB 10 l.166, l.206, l.283, l.340 ; CRB 021 l.9, l.71, l.632, l.676 */
export const degatsEnPlusSchema = nommerChamps(z.strictObject({
  canal: genreDArmeSchema,
  groupe: ref('weaponGroup').optional(),
  circonstance: enumNomme({ charge: 'En Charge', visee: 'En ayant visé', avantage: 'Attaque faite avec l’Avantage' }).optional(),
  damage: z.number().int().min(1),
}), { canal: { label: 'arme' }, groupe: { label: 'Groupe d’armes' }, circonstance: { label: 'circonstance' }, damage: { label: 'Dégâts par niveau' } });

/** Le tir unique qu'un Talent ouvre avant le premier tour du Round, d'une arme à l'Atout nommé. CRB 021 l.254 */
export const attaqueAvantLeRoundSchema = nommerChamps(z.strictObject({ quality: ref('quality') }), { quality: { label: 'Atout de l’arme' } });

/** La pénalité de Localisation visée du porteur au `canal` : ramenée à `dr`, effacée sans lui, et effacée quand l'attaque
 *  tient `sansPenaliteSi`. LDB 10 « Tir mortel » ; CRB 021 l.101, l.175 */
export const localisationViseeSchema = nommerChamps(z.strictObject({
  canal: genreDArmeSchema,
  dr: z.number().int().max(-1).optional(),
  sansPenaliteSi: enumNomme({ visee: 'En ayant visé', avantage: 'Attaque faite avec l’Avantage' }).optional(),
}), { canal: { label: 'arme' }, dr: { label: 'pénalité ramenée à (DR)' }, sansPenaliteSi: { label: 'sans pénalité' } });

/** Les États dont le porteur gagne un pion de moins à chaque gain. CRB 021 l.332 */
export const gainReduitSchema = nommerChamps(z.strictObject({
  etats: refs('etat', { min: 1 }),
}), { etats: { label: 'États' } });

/** Un Défaut que le porteur ignore, de l'arme qu'il emploie ou de l'armure qu'elle frappe, quand cette arme est de l'un
 *  des `groupes`, du `canal`, et porte `avecAtout` ; sans eux, avec toute arme. CRB 021 l.302, l.676 */
export const defautIgnoreSchema = nommerChamps(z.strictObject({
  defaut: ref('quality'),
  groupes: refs('weaponGroup', { min: 1 }).optional(),
  canal: genreDArmeSchema.optional(),
  avecAtout: ref('quality').optional(),
}), { defaut: { label: 'Défaut' }, groupes: { label: 'Groupes d’armes' }, canal: { label: 'arme' }, avecAtout: { label: 'Atout exigé de l’arme' } });

/** `DeckCoverClass` (`src/engine/types.ts`) — couvert gradué d'un poste de pont, d'un décor ou d'une capacité : porte
 *  UNIQUE des defs qui le portent (`vehicles`, `naval-traits`, `props`, `talents`). */
export const deckCoverSchema = enumNomme({ imparfaite: 'Imparfaite', moyenne: 'Moyenne', totale: 'Totale' });

/** Les crans dont le couvert change : celui que vise le porteur (`attaque`) avec une arme à `avecAtout`, ou celui dont il
 *  s'abrite (`defense`), parmi les classes `depuis`, ou toutes. DPG 21 l.71, l.85 */
export const cransDeCouvertSchema = nommerChamps(z.strictObject({
  cote: enumNomme({ attaque: 'Couvert de sa cible', defense: 'Couvert du porteur' }),
  crans: z.number().int().refine((n) => n !== 0, 'Un changement de couvert compte au moins un cran.'),
  depuis: z.array(deckCoverSchema).min(1).optional(),
  avecAtout: ref('quality').optional(),
}), { cote: { label: 'couvert concerné' }, crans: { label: 'crans' }, depuis: { label: 'classes de couvert concernées' }, avecAtout: { label: 'Atout exigé de l’arme' } });

/** Les PA de plus que l'Atout `avecAtout` du porteur entame, par niveau. DPG 21 l.71 */
export const degatsDArmureEnPlusSchema = nommerChamps(z.strictObject({
  avecAtout: ref('quality'),
}), { avecAtout: { label: 'Atout exigé de l’arme' } });

/** L'Indice de l'Atout `atout` d'une arme de l'un des `groupes`, relevé de 1 par niveau. DPG 21 l.179 */
export const indiceDAtoutEnPlusSchema = nommerChamps(z.strictObject({
  atout: ref('quality'),
  groupes: refs('weaponGroup', { min: 1 }),
}), { atout: { label: 'Atout' }, groupes: { label: 'Groupes d’armes' } });

/** Les pions d'un État dont le porteur ignore les pénalités (`penalites`) ou les effets de fin de Round (`finDeRound`) :
 *  `base`, plus 1 par niveau. LDB 10 « Endurci » ; DPG 21 l.187 */
export const pionsIgnoresSchema = nommerChamps(z.strictObject({
  etat: ref('etat'),
  de: enumNomme({ penalites: 'Pénalités', finDeRound: 'Effets de fin de Round' }),
  base: z.number().int().min(1).optional(),
}), { etat: { label: 'État' }, de: { label: 'ce qui est ignoré' }, base: { label: 'pions ignorés d’office', hint: 'S’ajoutent au pion par niveau' } });

/** Ce que le porteur ajoute, par niveau, au jet de Blessure critique d'un Coup Critique d'une arme du `groupe`.
 *  DPG 21 l.109 */
export const severiteEnPlusSchema = nommerChamps(z.strictObject({
  groupe: ref('weaponGroup'),
  parNiveau: z.number().int().min(1),
}), { groupe: { label: 'Groupe d’armes' }, parNiveau: { label: 'au jet, par niveau' } });

/** Où le porteur se place avant une bataille à scénario, hors de vue de ses adversaires : à plus de `distanceM` mètres de chacun. MyEdO/game#5215 */
export const infiltrationSchema = nommerChamps(z.strictObject({
  distanceM: z.number().int().positive(),
}), { distanceM: { label: 'à plus de (m)' } });

/** Ce que multiplie chaque niveau du nombre de personnes qu'influence le porteur par la Compétence `par`. LDB 10 l.417-438, l.862-880 */
export const auditoireSchema = nommerChamps(z.strictObject({
  par: ref('skill'),
  fois: z.array(z.number().int().positive()).min(1),
}), { par: { label: 'Compétence' }, fois: { label: 'multiplicateur, par niveau' } });

/** Les capacités de combat d'une affliction psychologique active (`featuresOf`), sous-ensemble de `combatFeatureSchema`.
 *  CRB 041 l.31 */
export const combatDePsychologieSchema = nommerChamps(z.strictObject({
  degatsEnPlus: z.array(degatsEnPlusSchema).min(1).optional(),
}), { degatsEnPlus: { label: 'Dégâts en plus' } });

const capacitesDeCombatSchema = z.lazy(() =>
  nommerChamps(z.strictObject({
    /** Pénalité de main secondaire transformée par niveau (Ambidextre, LDB 10 : -20 → -10 à 1×, 0 à `zeroAt`).
     *  DÉCLARATIF (`offHandPenalty(c)` l'interprète) — jamais une hook-fonction, 100 % donnée éditable. */
    offHandPenalty: nommerChamps(z.strictObject({ perLevel: z.number(), zeroAt: z.number() }), { perLevel: { label: "par niveau" }, zeroAt: { label: "seuil de zéro" } }).optional(),
    /** Modes d'attaque ajoutés par la capacité (Maniement de deux armes → ['dual-wield']). */
    attackModes: z.array(z.string()).optional(),
    /** Pénalité aux défenses du porteur après une double frappe, jusqu'au début de son prochain Tour
     *  (Maniement de deux armes, LDB 10 l.769). Lue par `dualStrikeDefensePenalty(c)`. */
    dualStrikeDefense: z.number().optional(),
    /** CRB 021 l.232 */
    secondeArmeSansMomentum: z.boolean().optional(),
    /** LDB 10 l.354 */
    combineAuPlusHaut: contexteDeTestSchema.optional(),
    /** CRB 021 l.580 */
    echangeDeLecture: nommerChamps(z.strictObject({ contexte: contexteDeTestSchema, skill: refOuSpec('skill') }), { contexte: { label: 'contexte du Test' }, skill: { label: 'Compétence ratée' } }).optional(),
    /** CRB 021 l.232 */
    paradeADeuxArmes: refs('apparence', { sousListe: RACINE_D_APPARENCE }).optional(),
    // ── Dégâts (× niveau) ──────────────────────────────────────────────────────
    /** LDB 10 l.166, l.206, l.283, l.340 ; CRB 021 l.9, l.71, l.632, l.676 */
    degatsEnPlus: z.array(degatsEnPlusSchema).min(1).optional(),
    /** Tueur : Bonus de Force = Bonus d'Endurance de la cible s'il est plus élevé. */
    slayer: z.boolean().optional(),
    /** Robuste : réduit tous les Dégâts SUBIS de niveau (min 1 Blessure). */
    damageReduction: z.boolean().optional(),
    /** Frappe blessante : +niveau Blessures quand on inflige une Blessure Critique. */
    critExtraWounds: z.boolean().optional(),
    /** Tir sûr : ignore niveau PA de la cible au tir. */
    rangedAPIgnore: z.boolean().optional(),
    // ── Modificateurs de Test d'attaque ────────────────────────────────────────
    /** Les qualités d'arme avec lesquelles le porteur vise la Tête sans pénalité de Localisation visée. LDB 10 */
    ignoreCalledShotHead: refs('quality').optional(),
    /** LDB 10 « Tir mortel » ; CRB 021 l.101, l.175 */
    localisationVisee: localisationViseeSchema.optional(),
    /** CRB 021 l.302, l.676 */
    defautsIgnores: z.array(defautIgnoreSchema).min(1).optional(),
    /** Les Atouts que gagne une arme improvisée aux mains du porteur. CRB 021 l.640 */
    qualitesDesImprovisees: refs('quality', { min: 1 }).optional(),
    /** Les règles chiffrées (`regles.json`) dont le porteur ignore les lignes : Tireur d'élite (taille de la cible au tir),
     *  Combattant en espace clos (espace clos) ; couvert ou à terre de sa cible, longueur d'arme de son adversaire.
     *  LDB 10 ; CRB 021 l.336, l.588 */
    reglesIgnorees: refs('regle', { min: 1 }).optional(),
    /** Tireur embusqué : aucune pénalité à Longue portée, moitié à Portée extrême. */
    sniper: z.boolean().optional(),
    /** MyEdO/game#5215 */
    infiltration: infiltrationSchema.optional(),
    /** MyEdO/game#5215 */
    demiPerte: z.literal(true).optional(),
    // ── Initiative / économie d'action ─────────────────────────────────────────
    /** Combat instinctif : +10 × niveau à l'Initiative de combat. */
    initiativeBonus: z.boolean().optional(),
    /** Tir rapide : tire hors de l'ordre d'Initiative si l'arme à distance est chargée (pré-emption gratuite). */
    strikeFirstRanged: z.boolean().optional(),
    /** CRB 021 l.254 */
    attaqueAvantLeRound: attaqueAvantLeRoundSchema.optional(),
    /** LDB 10 l.994 ; LDB 10 l.62 */
    reloadDR: z.enum(['all', 'blackpowder']).optional(),
    /** CRB 021 l.498 */
    reduitLaRecharge: z.boolean().optional(),
    /** Sprinter : Mouvement +1 quand on Court. */
    runBonus: z.boolean().optional(),
    /** Fuite ! : Mouvement +1 quand on Fuit. */
    fleeBonus: z.boolean().optional(),
    /** CRB 021 l.278 */
    fuiteSansBrise: z.boolean().optional(),
    /** Le Désengagement réussi du porteur lui verse un Move de plus, loin de son adversaire. CRB 021 l.278 */
    moveDeFuite: z.literal(true).optional(),
    /** Le porteur dont un adversaire se Désengage peut tenter la fiche `desengagement` › `poursuivre`. CRB 021 l.510 */
    poursuitQuiSeDesengage: z.literal(true).optional(),
    /** AA 86 l.65 ; CRB 021 l.161, l.278, l.510, l.538, l.628, l.656 */
    poursuite: apportDePoursuiteSchema.optional(),
    // ── Défense / Avantage ─────────────────────────────────────────────────────
    /** Porte-Bouclier (LDB 10 l.968) : +niveau Avantage quand on se défend au Bouclier et qu'on PERD le
     *  Test opposé (consolation d'une situation désespérée — pas sur une défense gagnée). */
    shieldAdvantage: z.boolean().optional(),
    /** Réaction défensive à coût d'Avantages de réserve (Porte-Bouclier variante « Avantage de groupe »,
     *  AA 86 l.79) : quand on se défend au Bouclier, 1×/Round, dépenser `cost` Avantages soit pour causer des
     *  Dégâts « comme s'il s'agissait de son Action », soit pour repousser l'attaquant de 2 m et se
     *  désengager. Déclarée en DONNÉE (variante `variants[].combat`, active en mode Avantage de groupe) ;
     *  offerte par le chooser de défense (`shieldReactionCost`), débitée par `campSpend`, résolue par
     *  `applyShieldReaction`. */
    advantageDefenseReaction: nommerChamps(z.strictObject({ avantage: z.number(), metres: z.number().positive() }), { avantage: { label: "Avantage" }, metres: { label: "adversaire repoussé de (m)" } }).optional(),
    /** Contre-attaque en gagnant un Test opposé de défense en mêlée (Champion LDB 85 sans condition d'arme ;
     *  Riposte LDB 10 avec `counterRequiresFastParry`). GÉNÉRIQUE : tout talent/trait qui le déclare contre. */
    counterOnDefenseWin: z.boolean().optional(),
    /** La contre-attaque exige une arme de PARADE Rapide (Riposte ; Champion ne l'exige pas). */
    counterRequiresFastParry: z.boolean().optional(),
    /** La contre-attaque se DÉCLARE, au plus Niveau fois par Round (Riposte LDB 10 l.1033). */
    counterDeclaredPerLevel: z.boolean().optional(),
    /** Renversement : en gagnant le Test opposé de Corps à corps, prend TOUS les Avantages adverses au lieu de +1, sans Dégât. LDB 10 l.1008 */
    stealAdvantage: z.boolean().optional(),
    /** Renversement — variante « Avantage de groupe » (AA 86 l.87-93) : prend 1 Avantage dans la réserve
     *  ADVERSE (au lieu de tout l'Avantage individuel de l'adversaire), l'ajoute à sa réserve, sans Dégât. */
    stealOne: z.boolean().optional(),
    /** Coude-à-coude — variante « Avantage de groupe » (AA 86 l.43) : « compte comme deux combattants »
     *  au décompte de domination de fin de Round (transfert d'Avantage). Poids par défaut 1. */
    transferWeight: z.number().optional(),
    /** Artilleur / Rechargement rapide — variante « Avantage de groupe » (AA 86 l.9/85) : recharger une
     *  arme pendant un combat compte comme une Action Évaluer → +1 Avantage supplémentaire au rechargement. */
    reloadAssessAdvantage: z.boolean().optional(),
    /** Cavalier émérite — variante « Avantage de groupe » (AA 86 l.25) : Taille considérée égale à celle de
     *  la monture pour résister à la Peur/Terreur causée UNIQUEMENT par la Taille de l'adversaire. */
    fearSizeAsMount: z.boolean().optional(),
    /** Le porteur dirige l'Action de sa monture sans Test ni Action. AA 67 l.15 */
    dirigeSansAction: z.boolean().optional(),
    /** Impitoyable — variante « Avantage de groupe » (AA 86 l.71) : le coût d'Avantage d'une Retraite
     *  stratégique (Désengagement, défaut 2 Avantages, AA 84 l.36) tombe à cette valeur pour le porteur. */
    retreatCost: z.number().optional(),
    /** Impitoyable (LDB 10 l.589) : au Désengagement « Sacrifier l'Avantage », GARDE niveau Avantages au
     *  lieu de tomber à 0 (× niveau). */
    keepAdvantageOnDisengage: z.boolean().optional(),
    /** Impitoyable (LDB 10 l.589) : peut Sacrifier l'Avantage pour se Désengager MÊME avec moins d'Avantage
     *  que ses adversaires (relâche la garde de supériorité stricte). */
    disengageWithLessAdvantage: z.boolean().optional(),
    /** Battement — variante « Avantage de groupe » (AA 86 l.17) : manœuvre d'Action retirant de l'Avantage
     *  à la réserve ADVERSE (−1 sur Succès de Corps à corps, −1 de plus à 6 DR). Le porteur peut la déclarer. */
    battement: z.boolean().optional(),
    /** De combien, par niveau, le porteur déplace le jet qui localise sa touche, à distance comme au corps à corps. LDB 10 l.492 */
    deplaceLaLocalisation: z.number().int().positive().optional(),
    /** Battre le porteur en combat ne donne aucun Avantage à qui tient un Échelon plus haut que le sien. LDB 10 l.611 */
    vaincuSansMerite: z.literal(true).optional(),
    /** La ruse que le porteur déclare contre un adversaire. LDB 10 l.95, l.362, l.451 ; AA 86 l.51 ; CRB 021 l.199 */
    ruse: ruseSchema.optional(),
    /** Le Test opposé de Corps à corps du Désarmer que le porteur déclare pour une Action. LDB 10 l.306 */
    desarmer: paliersDuDesarmerSchema.optional(),
    /** Le DR du Test opposé à partir duquel la frappe du mode Désarmement désarme. CRB 021 l.195 */
    drDuDesarmement: z.number().int().min(1).optional(),
    /** La distance où vole une arme que le porteur désarme, en pieds. LDB 10 l.306 ; CRB 021 l.195 */
    volDeLArmeDesarmee: deDeTirageSchema.optional(),
    /** La Compétence en laquelle la cible d'une Melee Attack du porteur défend quand il la feinte. CRB 021 l.262 */
    feinte: refOuSpec('skill').optional(),
    /** Un allié se désengage librement d'un adversaire avec qui le porteur est aussi Engagé. CRB 021 l.228 */
    couvreLeDesengagement: z.literal(true).optional(),
    /** Au contact d'un allié actif qui porte aussi cette capacité, le porteur garde un Avantage par niveau de ceux qu'un ennemi
     *  lui fait perdre. LDB 10 l.277 */
    gardeLAvantagePerdu: z.literal(true).optional(),
    /** Le porteur peut perdre le Momentum pour le donner aux alliés adjacents qui portent aussi cette capacité.
     *  CRB 021 l.228 */
    transmetLElanAuRang: z.literal(true).optional(),
    /** L'Esquive gagnée du porteur le dégage de l'attaquant et lui ouvre un pas de `metres`. LDB 10 l.903 ; CRB 021 l.616 */
    esquiveDegage: nommerChamps(z.strictObject({ metres: z.number().positive() }), { metres: { label: "déplacement (m)" } }).optional(),
    /** Toute chute du porteur compte comme délibérée. LDB 11 l.39 ; CRB 021 l.109 */
    chuteToujoursDeliberee: z.literal(true).optional(),
    /** Le mode de touche que le porteur arme (`Combatant.modeDeTouche`). CRB 021 l.63 */
    armeLeModeDeTouche: modeDeToucheSchema.optional(),
    /** Les camps du Surnombre où le porteur compte niveau personnes de plus. LDB 10 l.761 ; CRB 021 l.137 */
    outnumberCount: z.array(enumNomme({ attaque: 'Attaque', defense: 'Défense' })).optional(),
    /** Cœur vaillant : tente de retirer le Brisé même Engagé (Calme en fin de Round). */
    braveheart: z.boolean().optional(),
    /** CRB 021 l.332 */
    gainReduit: gainReduitSchema.optional(),
    /** Le porteur capable de Frénésie y entre sans Test, et n'en sort pas Exténué. CRB 021 l.59 */
    frenesieMaitrisee: z.literal(true).optional(),
    /** LDB 10 l.913-919 */
    voitLesVents: z.literal(true).optional(),
    /** Il grimpe les parois que leur arête réserve (`requiresGrimpeur`). LDB 15 l.57 */
    grimpeLesParoisReservees: z.literal(true).optional(),
    /** Sans peur (LDB 10 l.1047) : PAS une immunité — détecte que le porteur a le Talent contre
     *  l'Ennemi spécifié (`ctx.spec` ; sans spec — talent ACCORDÉ par Flambeau de Vertu/Cœurs
     *  ardents — toutes sources). L'effet réel est résolu par `sansPeurVs`/`psychTest`/`pasDePeur` (psychology.ts). */
    fearImmune: z.boolean().optional(),
    /** Les Psychologies auxquelles le porteur est immunisé quand leur source est du groupe de `ctx.spec` (toute source
     *  sans spécialisation). CRB 021 l.258 */
    immunitePsyEnvers: refs('psychology').optional(),
    /** LDB 10 « Endurci » ; DPG 21 l.187 */
    pionsIgnores: z.array(pionsIgnoresSchema).min(1).optional(),
    /** DPG 21 l.71, l.85 */
    cransDeCouvert: z.array(cransDeCouvertSchema).min(1).optional(),
    /** DPG 21 l.71 */
    degatsDArmureEnPlus: degatsDArmureEnPlusSchema.optional(),
    /** DPG 21 l.179 */
    indiceDAtoutEnPlus: indiceDAtoutEnPlusSchema.optional(),
    /** DPG 21 l.109 */
    severiteEnPlus: severiteEnPlusSchema.optional(),
    /** Les États du porteur sans effet sur une attaque, la sienne comme celle qui le vise. DPG 21 l.195 */
    etatsSansEffetSurLAttaque: refs('etat', { min: 1 }).optional(),
    /** LDB 10 l.471 ; LDB 11 l.17, l.168 ; CRB 021 l.133, l.596 */
    contreLaSurprise: contreLaSurpriseSchema.optional(),
    /** DPG 21 l.195 */
    surprendreDEnDessous: surprendreDEnDessousSchema.optional(),
    /** Prix en Points de Chance du tourbillon, l'attaque qui frappe tous les adversaires Engagés. DPG 21 l.203 */
    tourbillon: z.number().int().min(1).optional(),
    // ── Magie / psychologie ────────────────────────────────────────────────────
    /** Harmonisation aethyrique : pas d'Incantation Imparfaite sur un double RÉUSSI de Focalisation. */
    focusNoMiscastOnDouble: z.boolean().optional(),
    /** Diction instinctive : pas d'Incantation Imparfaite sur un double RÉUSSI de Langue (Magick). */
    castNoMiscastOnDouble: z.boolean().optional(),
    /** Ce que le porteur peut ajouter à un résultat de la table des Imparfaites Mineures ; sous 01, aucune Imparfaite.
     *  CRB 021 l.342 */
    imparfaiteMineure: z.number().int().max(-1).optional(),
    /** Dégâts de plus qu'inflige un Miracle du porteur, par niveau. LDB 10 l.552 */
    degatsDeMiracle: z.number().int().min(1).optional(),
    /** Blessures de plus qu'inflige un Miracle du porteur qui blesse. CRB 021 l.316 */
    blessuresDeMiracle: z.number().int().min(1).optional(),
    /** CRB 021 l.728 */
    incantationLibre: incantationLibreSchema.optional(),
    /** Ce qui divise le temps d'une réparation du porteur, augmenté dans son Métier. CRB 021 l.688 */
    reparationPlusRapide: z.number().int().min(2).optional(),
    /** Effrayant : le porteur a un Indice de Peur égal à son niveau. LDB 10 « Effrayant » */
    causesFear: z.boolean().optional(),
    /** Effrayant chiffré : l'Indice `indice`, ou celui de la Taille du porteur (`parTaille`). CRB 021 l.290 */
    peurChiffree: peurDuPorteurSchema.optional(),
    // ── Tests hors combat ──────────────────────────────────────────────────────
    /** Inverse un Test RATÉ de la Compétence référencée s'il devient réussi (Sociable → Ragot, Studieux →
     *  Recherche…). Réfs STRUCTURÉES `{ id, spec? }` (jamais un match par libellé) ; `capDR` plafonne le DR
     *  (Pansement +1). TOUJOURS une LISTE : un Talent peut couvrir plusieurs Compétences en « ou »
     *  (Pilote → Ramer OU Voile, LDB 10 l.960). `contexte` : le Test que le Talent vise (LDB 10 l.895, l.962). `libre` :
     *  l'inversion se joue quelle que soit l'issue (DPG 21 l.205). */
    reverseFailed: nommerChamps(z.strictObject({ skills: z.array(refOuSpec('skill')).min(1), capDR: z.number().optional(), contexte: contexteDeTestSchema.optional(), libre: z.literal(true).optional() }), { libre: { label: 'quelle que soit l’issue' }, skills: { label: "Compétences" }, capDR: { label: "limite de DR" }, contexte: { label: "contexte du Test" } }).optional(),
    // ── Économie / social ──────────────────────────────────────────────────────
    /** Négociateur : LDB 10 l.814 ; appliqué par `engine/bargain`. */
    bargainBonus: z.boolean().optional(),
    /** Au-delà du dernier niveau, toute l'assistance. LDB 10 l.417-438, l.862-880 ; AA 85 l.40 */
    auditoire: auditoireSchema.optional(),
    /** Suborneur : la part d'un pot-de-vin que chaque niveau laisse à payer, en pour cent ; au-delà du dernier, la sienne. LDB 11 l.63 */
    partDuPotDeVin: z.array(z.number().int().min(1).max(100)).min(1).optional(),
    // ── Capacités diverses (hors combat direct) ──────────────────────────────────
    /** Points d'Encombrement portés en plus, par niveau. LDB 10 l.269 ; CRB 021 l.644, l.660 */
    encumbranceBonus: z.lazy(() => formuleSansTirageSchema).optional(),
    /** DR aux Tests opposés de Force, par niveau. LDB 10 l.603 ; CRB 021 l.644 */
    forceOpposee: z.number().int().min(1).optional(),
    /** Les Compétences au Test opposé desquelles un double du porteur lui laisse relancer le jet adverse. CRB 021 l.97 */
    relanceAdverseSurDouble: z.array(refOuSpec('skill')).min(1).optional(),
    /** Les Compétences au Test étendu desquelles le DR d'un Test réussi du porteur compte double. CRB 021 l.608 */
    doubleLeProgresEtendu: z.array(refOuSpec('skill')).min(1).optional(),
    /** Le porteur compte au-dessus de qui n'est d'aucun des Groupes `sauf`, en `mesure`. LDB 10 l.824 ; CRB 021 l.440 */
    auDessusDesAutres: auDessusDesAutresSchema.optional(),
    /** Les Compétences qu'un Échelon supérieur ne pénalise plus, et qui y gagnent l'Avantage. CRB 021 l.672 */
    aupresDUnEchelonSuperieur: refs('skill', { min: 1 }).optional(),
    /** CRB 021 l.169, l.236-238, l.736 */
    revenus: revenusDuTalentSchema.optional(),
    /** CRB 021 l.171, l.374, l.440 */
    entreeEnCarriere: entreeEnCarriereSchema.optional(),
    /** CRB 021 l.382 */
    augmentationsA: augmentationsAPrixFixeSchema.optional(),
    /** Doses que donnent en plus les ouvrages du porteur, par niveau. CRB 021 l.482 */
    dosesEnPlus: dosesEnPlusSchema.optional(),
    /** Les ouvrages dont une Activité est gratuite par séance, sans atelier, et qui se perdent à l'intermède suivant.
     *  CRB 021 l.149 */
    concoction: concoctionSchema.optional(),
    /** Dégâts en plus à un objet inanimé, par niveau. LDB 10 l.390 */
    degatsAuxObjets: z.number().int().min(1).optional(),
    /** Ce que le porteur ajoute à son Bonus d'Endurance pour retenir son souffle, par niveau. LDB 10 l.800 */
    souffleEnPlus: z.number().int().min(1).optional(),
    /** Ce que multiplie de sa Sociabilité le porteur d'un Talent à `auditoire` qui défend sa cause. LDB 10 l.457 */
    sociabiliteDeSaCause: z.number().int().min(2).optional(),
    /** La voie où le porteur compte pour deux dans l'équipage minimum. LDB 10 l.663, l.777 ; CRB 021 l.452, l.732 */
    compteDoubleDansLEquipage: ref('voieDeDeplacement').optional(),
    /** Points de Corruption ajoutés au seuil, par niveau (`corruptionThreshold`). LDB 10 ; CRB 021 l.494 */
    corruptionThreshold: z.lazy(() => formuleSansTirageSchema).optional(),
    /** Une fois par séance, avant le jet, un Test joué sans aucun modificateur négatif. CRB 021 l.652 */
    sansMalusParSeance: z.literal(true).optional(),
    /** LDB 10 ; CRB 021 l.740 */
    objetPrevu: objetPrevuSchema.optional(),
    /** Blessures de plus rendues par chaque Test qui en guérit. CRB 021 l.534 */
    guerisonEnPlus: z.number().int().min(1).optional(),
    /** Chirurgie (LDB 10) : débloque le mode de soin chirurgical (healing/partyFlow : fracture/amputation). */
    surgery: z.boolean().optional(),
    /** AA 45 l.45 ; CRB 038 l.98 */
    exclutMortSubite: z.literal(true).optional(),
    // ── Incantation (apprentissage des sorts — grimoire.ts) ──────────────────────
    /** Talent de lanceur (LDB 10) : famille d'incantation qu'il ouvre (Magie mineure → 'mineure',
     *  Magie des Arcanes → 'arcane', Invocation → 'invocation', Béni → 'beni', Magie du Chaos → 'chaos').
     *  La spécialisation (Domaine/Culte) est portée par `ctx.spec`. Remplace le name-match de grimoire. */
    castingKind: castingKindSchema.optional(),
    /** Le Domaine que le Talent ouvre, et lui seul, à la place de sa Spécialisation. HEPG 38 l.23 */
    domain: ref('domain').optional(),
    /** HEPG 38 l.21 */
    surincantationParNiveau: z.number().int().min(1).optional(),
    /** LDB 10 l.623, l.679-685, l.701-705, l.711 ; CRB 021 l.31-35, l.115-121, l.346, l.466, l.744 */
    apprentissage: apprentissageDesSortsSchema.optional(),
    /** Commandant d'équipe (AA 86 l.29-35) : peut DIRIGER une équipe servant une Arme d'équipe « à portée
     *  de voix » (Test de Commandement Intermédiaire) — sur réussite, l'équipe tire au score de Projectiles
     *  du Personnage. Lu par `hasCommandTeam` (affordance + substitution `noyau/monde/commandTeam`). */
    commandTeam: z.boolean().optional(),
    /** Chanson de marin (MDG 39 l.32-40) : peut ENTONNER une chanson de marin connue (une spec du Talent =
     *  une chanson apprise, MDG 39 l.36) — Test de Divertissement (Chant), effet 3 min + DR sur tout l'équipage,
     *  une seule chanson par quart. Lu par `shantySingers` (affordance) + `chanterLaChanson` (state). */
    seaShanty: z.boolean().optional(),
    /** Les dés que le porteur lance deux fois pour garder l'un (`lanceDeuxFois`, garde `etapesATable.gardeDeDeuxJets`). MSRC 61 l.181 */
    deuxJets: z.array(genreDeDeuxJetsSchema).optional(),
  }), { offHandPenalty: { label: "malus de main secondaire" }, vaincuSansMerite: { label: "aucun Avantage à le vaincre pour un Échelon plus haut" }, ruse: { label: "ruse" }, attackModes: { label: "modes d’attaque" }, dualStrikeDefense: { label: "pénalité de défense après double frappe" }, secondeArmeSansMomentum: { label: "seconde arme sans Momentum" }, combineAuPlusHaut: { label: "Test combiné fait sur sa meilleure Compétence", hint: "Les Tests combinés de ce contexte" }, echangeDeLecture: { label: "échec d’une Compétence échangé contre l’autre", hint: "D’un Test combiné réussi à demi" }, paradeADeuxArmes: { label: "formes qui gagnent la Parade à deux armes", texte: { regime: "technique" } }, degatsEnPlus: { label: "Dégâts en plus" }, slayer: { label: "tueur" }, damageReduction: { label: "réduction des dégâts" }, critExtraWounds: { label: "Blessures critiques supplémentaires" }, rangedAPIgnore: { label: "armure ignorée au tir" }, ignoreCalledShotHead: { label: "qualités qui ignorent la visée à la tête" }, localisationVisee: { label: "pénalité de Localisation visée" }, defautsIgnores: { label: "Défauts ignorés" }, qualitesDesImprovisees: { label: "Atouts des armes improvisées" }, reglesIgnorees: { label: "règles ignorées" }, sniper: { label: "tireur d’élite" }, infiltration: { label: "se place avant la bataille hors de vue" }, demiPerte: { label: "compte pour moitié dans les pertes de sa bande" }, initiativeBonus: { label: "bonus d’Initiative" }, strikeFirstRanged: { label: "tirer le premier" }, attaqueAvantLeRound: { label: "tir unique avant le Round", hint: "Hors Engagement, d’une arme à cet Atout, à son rang d’Initiative : le tir prend l’Action du Tour, sans autre attaque" }, reloadDR: { label: "DR de rechargement" }, reduitLaRecharge: { label: "Recharge réduite de 1" }, runBonus: { label: "bonus de course" }, fleeBonus: { label: "bonus de fuite" }, fuiteSansBrise: { label: "aucun Brisé en choisissant de Fuir" }, moveDeFuite: { label: "un déplacement de plus au Désengagement", hint: "Un Mouvement entier, à part de celui du Tour, qui ne rapproche pas de l’adversaire quitté" }, dirigeSansAction: { label: "dirige sa monture sans Action" }, poursuitQuiSeDesengage: { label: "poursuit qui se Désengage", hint: "À la fin du Tour de l’adversaire parti, un Test : réussi, un Mouvement vers lui, dégagé de tous les autres" }, poursuite: { label: "apport à la poursuite" }, shieldAdvantage: { label: "Avantage du bouclier" }, advantageDefenseReaction: { label: "réaction défensive avec Avantage" }, counterOnDefenseWin: { label: "riposte après défense réussie" }, counterRequiresFastParry: { label: "riposte avec parade rapide" }, counterDeclaredPerLevel: { label: "riposte déclarée, plafond par Niveau" }, stealAdvantage: { label: "vol d’Avantage" }, stealOne: { label: "voler un point" }, transferWeight: { label: "poids transféré" }, reloadAssessAdvantage: { label: "Avantage d’évaluation au rechargement" }, fearSizeAsMount: { label: "Taille de la monture pour la Peur" }, retreatCost: { label: "coût de retraite" }, keepAdvantageOnDisengage: { label: "conserver l’Avantage au désengagement" }, disengageWithLessAdvantage: { label: "désengagement avec moins d’Avantage" }, battement: { label: "battement" }, deplaceLaLocalisation: { label: "distraction" }, desarmer: { label: "désarmer au Test opposé" }, feinte: { label: "défense imposée par la feinte" }, couvreLeDesengagement: { label: "couvre le désengagement des alliés" }, gardeLAvantagePerdu: { label: "Avantage perdu, gardé au contact du rang" }, transmetLElanAuRang: { label: "Momentum transmis au rang" }, esquiveDegage: { label: "l’Esquive gagnée dégage", hint: "Un déplacement, plus Engagé avec l’attaquant, sans attaque gratuite" }, chuteToujoursDeliberee: { label: "toute chute est délibérée" }, armeLeModeDeTouche: { label: "mode de touche armé" }, outnumberCount: { label: "nombre pour la supériorité numérique" }, braveheart: { label: "courage" }, gainReduit: { label: "un pion de moins au gain", hint: "États dont chaque gain compte un pion de moins" }, frenesieMaitrisee: { label: "Frénésie maîtrisée", hint: "Entre en Frénésie sans Test et n’en sort pas Exténué" }, voitLesVents: { label: "voit les Vents de magie" }, grimpeLesParoisReservees: { label: "grimpe les parois réservées", hint: "Celles qu’un autre ne peut pas escalader" }, fearImmune: { label: "immunité à la Peur" }, immunitePsyEnvers: { label: "immunités psychologiques envers le groupe", hint: "Envers le groupe de la spécialisation, toute source sans spécialisation" }, pionsIgnores: { label: "pions d’État ignorés" }, cransDeCouvert: { label: "crans de couvert" }, degatsDArmureEnPlus: { label: "PA entamés en plus par niveau" }, indiceDAtoutEnPlus: { label: "Indice d’Atout relevé par niveau" }, severiteEnPlus: { label: "sévérité des Coups Critiques" }, etatsSansEffetSurLAttaque: { label: "États sans effet sur l’attaque" }, contreLaSurprise: { label: "contre la Surprise" }, surprendreDEnDessous: { label: "attaque d’en dessous" }, tourbillon: { label: "tourbillon", hint: "Prix en Points de Chance" }, focusNoMiscastOnDouble: { label: "aucune Imparfaite sur un double réussi de Focalisation" }, castNoMiscastOnDouble: { label: "aucune Imparfaite sur un double réussi d’incantation" }, imparfaiteMineure: { label: "au résultat d’une Imparfaite Mineure", hint: "Au choix du porteur ; sous 01, aucune Imparfaite" }, degatsDeMiracle: { label: "Dégâts en plus d’un Miracle, par niveau" }, blessuresDeMiracle: { label: "Blessures en plus d’un Miracle" }, incantationLibre: { label: "incantation en Action gratuite", hint: "Contre le Momentum" }, reparationPlusRapide: { label: "temps de réparation divisé par", hint: "Avec une Augmentation au moins dans le Métier" }, causesFear: { label: "Peur provoquée" }, peurChiffree: { label: "Peur provoquée, chiffrée", hint: "Indice de Peur du porteur, ou celui de sa Taille" }, reverseFailed: { label: "inverser les échecs" }, bargainBonus: { label: "bonus de marchandage" }, auditoire: { label: "auditoire multiplié" }, partDuPotDeVin: { label: "part payée d’un pot-de-vin, par niveau" }, encumbranceBonus: { label: "bonus d’encombrement", hint: "Points d’Encombrement portés en plus, par niveau" }, forceOpposee: { label: "DR aux Tests opposés de Force", hint: "Par niveau" }, relanceAdverseSurDouble: { label: "relance du jet adverse sur un double", hint: "Aux Tests opposés de ces Compétences" }, doubleLeProgresEtendu: { label: "DR doublés d’un Test étendu", hint: "Chaque Test réussi de ces Compétences" }, auDessusDesAutres: { label: "au-dessus des autres" }, aupresDUnEchelonSuperieur: { label: "auprès d’un Échelon supérieur", hint: "Ces Compétences y perdent leur pénalité et y gagnent l’Avantage" }, revenus: { label: "gains de Carrière" }, entreeEnCarriere: { label: "entrée en Carrière" }, augmentationsA: { label: "Augmentations à prix fixe" }, dosesEnPlus: { label: "doses en plus", hint: "Par ouvrage fabriqué et par niveau" }, concoction: { label: "ouvrages sans atelier", hint: "Une Activité gratuite par séance ; l’ouvrage est perdu à l’intermède suivant" }, degatsAuxObjets: { label: 'Dégâts aux objets inanimés', hint: 'Par niveau' }, souffleEnPlus: { label: 'Bonus d’Endurance en plus pour retenir son souffle', hint: 'Par niveau' }, sociabiliteDeSaCause: { label: 'Sociabilité multipliée devant son auditoire', hint: 'Quand le porteur défend sa cause' }, compteDoubleDansLEquipage: { label: "compte pour deux dans l’équipage", hint: "Sur ces eaux" }, corruptionThreshold: { label: "seuil de Corruption", hint: "Points ajoutés au seuil, par niveau" }, sansMalusParSeance: { label: "un Test sans modificateur négatif par séance" }, objetPrevu: { label: "objet prévu" }, guerisonEnPlus: { label: "Blessures guéries en plus par Test" }, surgery: { label: "chirurgie" }, exclutMortSubite: { label: "exclusion de la Mort Subite" }, domain: { label: "Domaine ouvert" }, surincantationParNiveau: { label: "DR de Surincantation par niveau", hint: "Ajoutés au surplus d’un Sort lancé du Domaine ouvert" }, castingKind: { label: "type d’incantation" }, apprentissage: { label: "apprentissage des Sorts" }, commandTeam: { label: "équipe commandée" }, seaShanty: { label: "chant de marin" }, deuxJets: { label: "deux jets, en garder un", hint: "Dés que le porteur lance deux fois avant de choisir le résultat gardé" }, drDuDesarmement: { label: "DR pour désarmer", hint: "Le DR de la frappe en mode Désarmement à partir duquel elle désarme" }, volDeLArmeDesarmee: { label: "distance où vole l’arme désarmée (pieds)" } }),
);

/** Les capacités de combat d'un Talent ; `parPrise`, celles de sa n-ième prise, qui remplacent celles de la précédente.
 *  CRB 021 l.13, l.17, l.644, l.736 */
export const combatFeatureSchema = z.lazy(() => {
  const capacites = capacitesDeCombatSchema.unwrap();
  const champs = metaDesChamps(capacites, { exigees: true });
  const { encumbranceBonus, forceOpposee, revenus, deuxJets } = champs;
  const unePrise = nommerChamps(capacites.pick({ encumbranceBonus: true, forceOpposee: true, revenus: true, deuxJets: true }), { encumbranceBonus, forceOpposee, revenus, deuxJets });
  return nommerChamps(z.strictObject({ ...capacites.shape, parPrise: z.array(unePrise).min(2).optional() }), {
    ...champs, parPrise: { label: 'par prise', hint: 'Les capacités de la n-ième prise, au total et non en plus' },
  });
});
