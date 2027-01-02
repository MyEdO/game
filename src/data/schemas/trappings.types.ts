/**
 * Contrats NEUTRES d'un objet du catalogue (`trappings.json`) : l'entrée `TrappingData` et les types qu'elle
 * compose. Vivent hors de `src/data/index.ts` pour rester importables sans traverser le chargeur app-owned.
 */
import type { EntreeDe } from './datasets';
import type * as trappingsDef from './defs/objets/trappings';
import type { EmplacementId } from './defs/apparence/garde-robe';
import type { QualiteDObjetRef, QualityRef } from './grammaire/reference';
import type { MatiereDObjet } from './grammaire/valeurs/armure';
import type { SecondaryRef, SourceRef } from './grammaire/valeurs/source';
import type { Availability, Weapon, WeaponEnchant } from '../../engine/types';
import type { ConsumableDuration, RegimeDeDose } from '../../engine/consumables';
import type { Recharge } from '../../engine/recharge';
import type { Id } from './grammaire/ref';
import type { TriggeredEffect } from '../../engine/flowCore';
import type { Money } from '../../engine/money';

/** VOCABULAIRE FERMÉ des catégories de possession (`TrappingData.categorie`), miroir de l'enum du
 *  schéma `src/data/schemas/defs/objets/trappings.ts` — une union, pas un registre de données. */
export type TrappingTypeId = 'melee' | 'distance' | 'ammunition' | 'armor' | 'trapping';
/** Capacités IRRÉDUCTIBLES d'un objet (drapeaux NON exprimables en GameOp) — canal `capabilities`, MÊME
 *  logique que `TraitCapabilities`/`QualityCapabilities` : règles que le moteur INTERROGE par id, jamais
 *  par le nom FR de l'objet. Lues par `engine/capabilities` (`itemCapability` par-objet, `hasCapability`
 *  agrégat par-personnage cross-source). */
export interface ItemCapabilities {
  /** LDB 62 l.58 ; AA 53 l.23 */
  improvisedWithoutCharge?: boolean;
  /** Gantelet verrouillé (AA folio 94) : le porteur NE LÂCHE PAS l'arme tenue dans la main gantée la 1re
   *  fois que les circonstances l'y forceraient (désarmement / Piège-lame) — lu par `applyBladeTrap`
   *  (GATÉ sur le port). */
  preventForcedDrop?: boolean;
  /** Protège des intempéries (Cape/Manteau, LDB 65 l.44) — annule le malus de Test d'Exposition au
   *  froid (GATÉ sur le port). */
  weatherProtection?: boolean;
  /** Dormeurs qu'abrite l'objet au camp (Tente) — l'abri annule/atténue l'Exposition d'une nuit dehors (NON gaté).
   *  LDB 74 l.62 ; CRB 100 l.62 */
  placesDAbri?: number;
  /** Couchage individuel contre le froid au repos, dans le paquetage. LDB 74 l.60 ; CRB 100 l.46 */
  couchage?: boolean;
  /** Ration de voyage (LDB 66 l.20) — consommée par l'entretien de Faim (NON gaté). */
  isRations?: boolean;
  /** Grimoire / livre de Sorts (LDB 47 l.21) — un Sort non mémorisé du Domaine peut y être lu (NON gaté). */
  isGrimoire?: boolean;
  /** Le Domaine dont le Vent doit dominer le lieu pour qu'on y lise ce grimoire. VDM 76 l.66 */
  lisibleSousLeVent?: { id: string };
  /** Composant d'incantation (LDB 46 l.110-116), lié à un Sort par `ItemInstance.sortLie` (NON gaté). */
  isSpellComponent?: boolean;
  /** Arme TENUE dont l'Allonge porte le contact d'un Sort (`voiesDuContact`, `noyau/contactDuSort.ts`). VDM 10 l.99-103 ;
   *  CRB 070 l.37 ; CRB 099 l.20 */
  prolongeLeContact?: boolean;
  /** Outils de crochetage (LDB 67 l.66 : « nécessaire pour utiliser la Compétence Crochetage sans
   *  pénalité ») — consommé par `SkillData.tool` (crochetage → −10 sans outil, LDB 09 l.168). NON gaté
   *  sur le port : les posséder suffit (on les sort pour s'en servir, comme `isRations`). */
  lockpicks?: boolean;
  /** Soupe de chou fermenté : la posséder suffit. MDG 75 l.29 */
  scurvyGuard?: boolean;
  /** Le DR que l'objet PORTÉ donne au Test d'Exposition au froid. MDG 76 l.45 */
  drContreLeFroid?: number;
  /** Chargée et maniée en mêlée, elle se décharge sur une Maladresse : dans le corps du porteur, ou sur qui se tient derrière
   *  lui. AA 62 l.11, l.40 */
  dechargeSurMaladresse?: 'porteur' | 'derriere';
  /** Pièces détachées de navire (MDG 76 l.47-49) : « consommées quand vous entreprenez l'Activité
   *  Entretien du navire » — NON gaté (stock de cale). */
  shipParts?: boolean;
  /** Arme SOLIDEMENT FIXÉE au porteur (Poing de fer ogre, ADE II 12 l.92-96 : « il ne pourra pas en
   *  être désarmé ») — immunité PERMANENTE et INCONDITIONNELLE au retrait (op `disarm`, `engine/ops/objets.ts`),
   *  distincte du Gantelet verrouillé (`preventForcedDrop`, AA folio 94 : protection À USAGE UNIQUE par
   *  période avec pénalité de -20). Lue par-objet (`itemCapability`), pas gatée sur le port : l'arme est
   *  fixée à la main qui la tient. */
  disarmImmune?: boolean;
  /** Objet lancé détruit, qui ne tombe pas au sol (`appliquerLaTouche`, `noyau/combat/toucheDuCoup.ts`). #4330 */
  detruitAuLancer?: boolean;
  /** Les Rounds dont sa mèche se règle au plus, au chargement d'une munition ou au lancer d'une arme de jet. AA 64 l.13-15 ; LRCC 21 l.121 */
  meche?: number;
  /** Employé contre une porte ou un mur, il en vient à bout (`enfoncerUnePorte.ts`). VDM 21 l.129 */
  dissoutLObstacle?: boolean;
  /** Armure de monture, portée par la bête et jamais équipée par une dotation (`harnacher`, `noyau/mount.ts`). AA 70 l.46 ; ADE I 40 l.62 ; #4135 */
  armureDeMonture?: boolean;
  /** Arme à corde séparable (Lance-harpon, ADE II 12 l.75 : « Si la corde est séparée de la flèche, la
   *  portée passe à 60 et l'arme ne possède plus l'Atout Immobilisante ») — active le mode de tir
   *  `WeaponContext.harpoonRopeCut` (`effectiveWeapon`, `noyau/combat/arme.ts` `weaponContextOf`), choisi
   *  par le joueur avant le jet (`AttaqueDue.harpoonRopeCut`). Lue par-objet (`itemCapability`). */
  ropeMode?: boolean;
  /** Contenant d'eau (Outre à eau, LDB 64 l.18 / Seau, LDB 67 l.59) : consommé par l'action de combat « Asperger
   *  d'eau » (MDG 82 l.19, #497) qui pose `Combatant.wateredThisRound` sur une Créature marine
   *  adjacente hors de l'eau — NON gaté sur le port (on le sort du sac, comme `isRations`). */
  waterContainer?: boolean;
  /** Ce que l'objet a perdu ne se répare pas (`engine/repair.ts`). TOS 20 l.9 */
  irreparable?: boolean;
  /** L'objet avec lequel celui-ci ouvre une paroi qui exige le Talent Grimpeur (Grappin, NON gaté). LDB 74 l.45 ; CRB 100 l.52 */
  accrocheAvec?: { id: string };
}
export interface TrappingData extends Pick<EntreeDe<typeof trappingsDef>, 'variants' | 'qualitesAuChoix' | 'atoutsPayants' | 'sousLaFlottaison' | 'critiqueDeCoque' | 'incidentDeTir' | 'qualitesHorsArme' | 'traverse' | 'contre' | 'groupes' | 'epuisement' | 'gatedByRule' | 'avantagesDuModele' | 'remplace' | 'valeurDeRevente' | 'acheteursPreferes' | 'clientele' | 'horsCommerce' | 'consequences' | 'aliment' | 'liquide' | 'lassitude' | 'reutilisable' | 'doses' | 'dosesParUsage' | 'permanentAuNiemeUsage' | 'payeDuMouvement' | 'minutesDUsage' | 'joursDeGarde' | 'roundsDeTraitement' | 'milieux' | 'gibier' | 'saisons' | 'difficulteDesIngredients' | 'specsSource' | 'lecture' | 'ecriture' | 'refraction' | 'outillage' | 'extinction' | 'modsDOuvrage' | 'reglesIgnorees' | 'penalitesDePort' | 'editionExclusive' | 'preparation' | 'preparations' | 'fabrication'> {
  /** id STABLE (slug du libellé) — cible des `TrappingRef`, robuste au renommage. */
  id: string;
  label: string;
  /** Latéralité TYPÉE (LDB 62) : `2` = arme à deux mains, absent = une main. SOURCE DE VÉRITÉ unique
   *  et multilangue-safe — jamais un marqueur d'affichage re-parsé dans le libellé. */
  hands?: 1 | 2;
  /** Taille TYPÉE du paquet de munitions (« 12 flèches », LDB 290) — jamais lue dans le libellé. */
  packSize?: number;
  /** CATÉGORIE de catalogue — vocabulaire FERMÉ `TrappingTypeId`, miroir de l'enum du def.
   *  ≠ `Weapon.type` (moteur) et ≠ `ItemInstance.kind` : le pont est `kindOf()` (traduction). */
  categorie: TrappingTypeId;
  /** Groupe d'objet (`WeaponGroupData`) : Groupe d'arme (Base/Escrime…), famille de munition
   *  (Arc/Poudre noire…), type d'armure (Plate/Mailles…) ou catégorie d'inventaire. */
  subType: { id: string } | null;
  /** Groupe de Projectiles qui OPÈRE une arme de siège (`WeaponGroupData` : arbalete/catapulte/ingenierie/
   *  poudre-noire, AA 78 l.44-59) quand `subType` = catégorie de catalogue (« armes-de-siege »). Pilote
   *  la Spé de tir (`acceptableSpecs`) et le décompte d'équipage (Projectiles appropriée, AA 79 l.5). */
  weaponGroup?: { id: string };
  /** Rendu visuel et sonore de l'arme (`rendus.json`), à la place de celui de son Groupe : un engin de siège, dont le
   *  Groupe dit qui le sert, pas ce qu'il tire (#3771). */
  rendu?: { id: string };
  /** Cf. `Weapon.perteSansEquipe`. AA 78 l.15 ; ZI 44 l.55 */
  perteSansEquipe?: ConsequenceDeManiement;
  /** Cf. `Weapon.bouclierDEquipe`. ZI 44 l.55 */
  bouclierDEquipe?: { id: string };
  /** Pièce à TIR INDIRECT (mortier/catapulte — « arc élevé », AA 78 l.35/37) : peut viser une CASE au sol.
   *  Propagé Trapping → ItemInstance → Weapon (`indirect`) ; lu par `availableAttacks`. Canon/baliste = direct. */
  indirect?: boolean;
  /** LDB 62 l.276 — approximation MAISON (le RAW ne liste pas les armes à lame), éditable. Propagé
   *  Trapping → ItemInstance → Weapon (`bladed`). */
  bladed?: boolean;
  /** Les formes de `formChoices` qui portent une lame. Propagé comme `bladed`. LDB 62 l.276 */
  formesALame?: string[];
  /** Les Types des Dégâts de l'arme (`damage-types.json`), approximation MAISON éditable. Propagé Trapping → ItemInstance →
   *  Weapon. VDM 39 l.74, l.243 */
  typesDeDegats?: readonly string[];
  /** LDB 47 — approximation MAISON (matière du projectile, non tabulée par le RAW), éditable. Propagé
   *  Trapping → ItemInstance → Weapon (`organicProjectile`). */
  organicProjectile?: boolean;
  /** LDB 48 l.134 ; LRCC 23 l.245 ; absent : non métallique. Propagé Trapping → ItemInstance → Weapon (`matiere`). */
  matiere?: MatiereDObjet;
  /** Effets DÉCLENCHÉS « à la touche » portés en DONNÉE (`TriggeredEffect[]`, MÊME vocabulaire que les
   *  enchantements d'arme et les traits) : Canon à flammes nain — « 2 + DR États En flammes à chaque cible
   *  affectée » (ADE II 29 l.161). Propagé Trapping → ItemInstance → Weapon (`onHitEffects`), dispatché
   *  par `fireTriggers('onHit')` sur la cible primaire ET les cibles de la zone d'Explosion. */
  onHitEffects?: TriggeredEffect[];
  /** Effets DÉCLENCHÉS de l'objet PORTÉ ou TENU (`isHeld`), résolus par `effectSourcesOf`, jamais
   *  copiés sur l'instance. #4202 */
  effects?: TriggeredEffect[];
  /** Passifs de l'ARME elle-même (vocabulaire de `weaponPassiveOps`), ≠ `passive` du PORTEUR. Propagé
   *  Trapping → ItemInstance → Weapon (`passifDArme`). ZI 44 l.61 */
  passifDArme?: import('./grammaire/mecanique/typesDesOps').OpPassive[];
  /** PORTÉE MINIMALE de tir (bande) : la cible plus proche que cette bande REFUSE le tir (≠ malus). Machines
   *  de siège à distance = `'courte'` (pas de Bout Portant, ADE II 29 l.144) ; trébuchet/mortier =
   *  `'moyenne'` (« distance inférieure à leur Portée Courte » interdite, ADE II 29 l.142). Propagé jusqu'à `Weapon`,
   *  lu par `firedAttackBlock` (`belowMinRangeBand`). Absent = pas de minimale. */
  minRangeBand?: import('../../engine/types').RangeBandId;
  /** La distance (m) sous laquelle l'arme ne tire pas. LRCC 21 l.255 */
  minRangeM?: number;
  /** La Portée et les Dégâts de l'arme sous une munition sans l'Atout `sans`. LRCC 21 l.185 */
  munitionOrdinaire?: { sans: { id: string }; range: import('../../engine/types').WeaponRangeSpec; damage: import('../../engine/types').WeaponDamageSpec };
  /** Le dé des tirs que contient la munition, jeté au premier tir. LRCC 21 l.288 */
  chargeurTire?: import('../../engine/dice').DiceSpec;
  /** Les munitions (`categorie:'ammunition'`) de l'arme, la représentative en tête : les seules qu'elle charge
   *  (`chargeLArme`). LDB 62 l.129 ; AA 64 l.5 ; AA 78 l.17 ; MDG 57 l.45-59 */
  munitions?: string[];
  /** Qualités du Groupe que l'objet n'a pas ; d'une munition, celles que perd l'arme qui la tire. DPG 25 l.56, l.62 */
  removedQualities?: string[];
  /** #2967 */
  shape?: { id: string };
  /** LDB 62 l.28 */
  unarmed?: true;
  /** LDB 62 l.31 ; LDB 62 l.133 */
  improvised?: true;
  /** LDB 62 l.33-35 ; AA 52 l.3 ; ZI 49 l.49 ; AA 57 l.23 ; ADE II 12 l.16 */
  shield?: true;
  /** Formes choisibles (racines de `apparences.json`) d'une arme ABSTRAITE (« Arme simple » → épée/hache/
   *  masse/marteau de guerre/demi-lance). Le picker pose le choix sur `ItemInstance.apparence` ;
   *  défaut = `shape` du trapping. Absent pour une arme à forme unique. */
  formChoices?: string[];
  /** Emplacement de la garde-robe où l'objet porté se range hors des mains (#3116). */
  rangement?: { id: EmplacementId };
  /** Arme INHABITUELLE (ACE 93 l.17 « Entraînement avec une arme inhabituelle ») : exige la
   *  maîtrise (`Combatant.masteredWeapons`) pour être maniée avec la Compétence du Groupe. Flag
   *  d'AUTEUR (artefacts uniques : « le couteau de lancer de Harald L'Infâme ») — éditable au Codex. */
  requiresMastery?: boolean;
  /** Maniements de l'arme par la Spécialisation d'autres Groupes que `subType`, par id de Groupe
   *  (`WeaponGroupData.id`) ; ils s'ajoutent à ceux de son Groupe (`GroupeDArme.manieAussi`), et l'emportent
   *  sur eux à Groupe égal. Choix : `maniementRetenu` (`engine/weaponGroup.ts`). AA 53 l.9 ; AA 53 l.11 ;
   *  AA 57 l.46 ; AA 59 l.7 */
  manieAussi?: Record<string, ManiementAlternatif>;
  /** PROTHÈSE (LDB 73) : ses PALIERS d'entraînement, achetés dans l'ordre déclaré. `cost` = PX ;
   *  `label` = libellé JOUEUR du palier (éditable — aucun texte de palier en dur à l'écran) ;
   *  `reduces` = points de pénalité rachetés par ce palier (`ItemInstance.prosthesisReduced`, cumulés) ;
   *  `reduitDR` = DR de pénalité rachetés, au même cumul (CRB 098 l.26) ;
   *  `grants` = aspect ENTIÈREMENT levé (`movement` → `prosthesisMoveTrained`, `all` → `prosthesisTrained`).
   *  Les deux formes du RAW : Fausse jambe = 2 paliers à `grants` (100 PX Mouvement puis 200 PX Esquive,
   *  LDB 73 l.23) ; Crochet = rachat GRADUÉ (l.19 « 100 PX pour chaque tranche de 5, soustraite de la pénalité,
   *  retirant la pénalité entière pour 400 PX ») = 4 paliers `reduces:5`, le dernier portant `grants:'all'`.
   *  Lu par `nextProsthesisTier` (engine/trauma) — l'écran et le flux d'achat ne nomment aucune prothèse. */
  prosthesisTraining?: { px: number; label: string; reduces?: number; reduitDR?: number; grants?: 'movement' | 'all' }[];
  /** Encombrement (Points d'Encombrement). Honnête : la donnée porte aussi des STRINGS pour des cas
   *  NON-ENCOMBRANTS / non chiffrés — `'ND'` (ateliers : on ne les transporte pas) et `'Variable'`
   *  (arme improvisée). Ces strings sont traitées comme 0 au calcul (`itemFromTrappingById`). */
  enc?: number | 'ND' | 'Variable' | null;
  /** Taille pour laquelle l'entrée est faite, son Encombrement et son prix à leur valeur (ADE II 12 l.7). Absente : une
   *  possession ordinaire, dont l'objet naît à la version de la Taille de son porteur (`tailleALaNaissance`,
   *  ADE II 12 l.106 ; CRB 087 l.56). Propagée à `ItemInstance.sizeFor` / `Weapon.sizeFor`. */
  sizeFor?: import('../../engine/size').SizeCategory;
  /** Seul Groupe de peuple (`groups.json`) à qui une arme au choix de carrière l'offre (`offerteAuPorteur`).
   *  Arbitrage #4110 (2026-11-16) */
  reserveeA?: { id: string };
  /** Le Domaine dont l'objet tire son énergie (`contrecoup.etranger`). TT 11 l.114-120 */
  energie?: { id: string };
  availability: Availability | 'ND' | null;
  /** Allonge de MÊLÉE — vocabulaire FERMÉ `ReachValue` (les sept longueurs de LDB 62 l.154-162, plus
   *  « Variable » l.31) ou null, VALIDÉ au chargement par le schéma zod (`schemas/defs/objets/trappings.ts`).
   *  NE conflate AUCUNE Portée de tir : ni nombre, ni formule « BFx3 » (→ `range:{bf}`), ni
   *  modificateur de munition « Moitié de l'arme »/« +50 »/« Comme l'arme » (→ `ammoRangeMod`). */
  reach?: import('../../engine/types').ReachValue | null;
  /** Portée de TIR — SPEC non résolue (`WeaponRangeSpec`) : `number` = mètres FIXES (arc/arbalète/
   *  pistolet…), `{bf}` = Bonus de Force × bf mètres (armes de JET — javelot/bombe…). Absent/null pour
   *  la mêlée et les munitions (qui héritent de l'arme). Résolue à l'usage par `effectiveRange`. */
  range?: import('../../engine/types').WeaponRangeSpec | null;
  /** MUNITION : modificateur STRUCTURÉ de la Portée de l'arme de tir (`AmmoRangeMod` : `{facteur}` fraction /
   *  `{add}` mètres ±). Appliqué en combat (`porteeDeTir`) à l'arme qui tire cette munition. « Comme
   *  l'arme » = absent/null (Portée de l'arme inchangée). Sorti de `reach` (qui n'est qu'une Allonge mêlée). */
  ammoRangeMod?: import('../../engine/types').AmmoRangeMod | null;
  localisation?: string | null;
  pa?: number | null;
  /** Dégâts d'arme STRUCTURÉS (cf. `WeaponDamageSpec`) — remplace la chaîne « +BF+4 » re-parsée au runtime. */
  damage?: import('../../engine/types').WeaponDamageSpec | null;
  /** Qualités d'arme/armure (`QualityRef` : id + Indice éventuel « Solide 3 » → value), ou majorée d'une munition. */
  qualities: QualiteDObjetRef[];
  desc?: string;
  /** Effet d'un CONSOMMABLE (potion/drogue/bandage — LDB 71/72/67) en **Flow** (noyau `engine/flowCore`) :
   *  feuilles `do` d'ops (MÊME vocabulaire que sorts/passifs), branches `if` (Fleur de lune par race),
   *  nœuds `test` pour les Tests « au boire » (Brise-cœur/Belladone/Nécessaire antipoison), résolus
   *  cadence-aware par le runner state (`runConsumable`). Édité au Codex via `FlowEditor` (comme les
   *  effets d'un sort), ou l'objet du catalogue dont il a les effets. Résolu par `usagesDe` (`engine/consumables.ts`). */
  consumable?: import('../../engine/flowCore').Flow | { id: string };
  /** Durée d'HORLOGE des effets durables du consommable (LDB 71/72 « Durée : … ») — résolue AU BOIRE
   *  (dés tirés une fois), les ops durables du Flow expirent à l'échéance (`purgeClockEffects`). */
  consumableDuration?: ConsumableDuration;
  /** Dose : la période où un même buveur n'en prend qu'une (`doseDejaPrise`). LDB 72 l.22-30 */
  dose?: RegimeDeDose;
  /** Usages de l'objet par période, comptés sur l'exemplaire (`engine/recharge.ts`). ADE II 21 l.463-466 */
  recharge?: Recharge;
  /** L'objet n'agit que tenu en main principale (`objetAgissant`). ADE II 21 l.440 */
  enMainPrincipale?: true;
  /** ADE II 21 l.34-36 */
  artefact?: { id: Id<'artefact'> };
  /** Les crans dont une unité allège le Savoir (Magie) d'une séance d'artefact (`cransDeLIngredient`). HEPG 45 l.169 */
  ingredientDArtefact?: number;
  /** Contenant (LDB 64) : capacité de rangement (« Contenu », en Enc). Sacs/sacoches/sac à dos. */
  container?: import('zod').infer<typeof import('./grammaire/valeurs/objets').contenantSchema>;
  /** LDB 64 ; CRB 088 l.25-41 */
  litres?: number;
  /** NI d'énergie magique qu'UN GRAMME de cet objet apporte à un Test d'Incantation/Focalisation en
   *  malepierre (`VDM 10 l.165` : « 1 gramme de malepierre équivaut à 20 NI »). Éditable — jamais une
   *  constante de code. Absent = objet non consommable comme réserve de NI. */
  niPerGram?: number;
  /** Taux de consommation de la réserve de NI d'un objet `niPerGram` : NI décomptés par point de DR
   *  bonus accordé (`VDM 10 l.163-165` ne fixe AUCUNE formule de consommation, seulement l'équivalence
   *  `niPerGram`) — arbitrage documenté par l'entrée elle-même (champ `maison` du schéma), éditable —
   *  jamais une constante de code. Absent = 1 (défaut). */
  niConsumedPerDR?: number;
  /** Arbitrage NON-verbatim documentant un ou plusieurs champs (ex. `niConsumedPerDR`) — même patron
   *  que `CreatureData.maison`/`NavalTraitData.maison`. */
  maison?: string;
  /** Colonne « Prix »/« Coût ». Honnête, comme `enc` : un montant chiffré, la MARQUE `'ND'` que le
   *  livre imprime (LDB 62 l.28 Mains nues, l.31 Arme improvisée, LDB 68 l.11 Licence de Guilde), ou
   *  `null` quand le livre n'imprime AUCUNE valeur (Rocher, Filet, sel sacré, carte marine…). `'ND'`
   *  et `null` valent tous deux zéro sou au calcul (`priceToMoney`) ; seule la MARQUE se rend. */
  price: Money | 'ND' | null;
  source: SourceRef;
  /** Emplacement SECONDAIRE (#563) — même objet réimprimé/à cheval prose⇄ligne-de-stats ailleurs
   *  (ex. Cimeterre : prose AA 90, ligne de stats AA 91). Accessors `allLocations`/`sourceBooks`
   *  (`src/data/schemas/sourceRefs.ts`), aucun lecteur n'inline `alsoIn`. */
  alsoIn?: SecondaryRef[];
  /** L'arme que l'objet est aussi, tant qu'il est porté, ou tenu s'il est lui-même une arme : son profil propre, ou
   *  l'arme du catalogue qu'il vaut (`armeDeriveeDe`). LDB 73 l.19 ; AA 62 l.11, l.40 */
  derivedWeapon?: ArmeDerivee | { id: string };
  /** Capacités IRRÉDUCTIBLES de l'objet (drapeaux NON exprimables en GameOp) — canal `capabilities`,
   *  MÊME logique que `TraitCapabilities`/`QualityCapabilities` : règles que le moteur INTERROGE par id
   *  (`engine/capabilities`), jamais par le nom FR de l'objet. Couvre les 5 marqueurs de catégorie :
   *  `weatherProtection` (Cape/Manteau), `placesDAbri` (Tente), `isRations` (Vivres), `isGrimoire`
   *  (Grimoire), `preventForcedDrop` (Gantelet verrouillé). Édité au Compendium. */
  capabilities?: ItemCapabilities;
  /** Modificateurs PASSIFS continus de l'objet (OpPassive[], MÊME vocabulaire que traits/qualités/sorts) —
   *  appliqués tant que l'objet est PORTÉ ou TENU (collecteur `passiveMods`). Ex. Bésicles → `skillMod`
   *  +20 Langue/Perception (LDB 67). */
  passive?: import('./grammaire/mecanique/typesDesOps').OpPassive[];
  /** Tarif d'un SERVICE (LDB 66 l.12-14), pas un objet possédable : marqueur de la sous-liste
   *  `INSTANCIABLE_PAR_ID` (`schemas/grammaire/sousListes.ts`), hors de `trappingsInstanciables` ;
   *  reste la source de PRIX de son consommateur (référencée par id) et visible au Codex/Compendium. */
  service?: boolean;
  /** LDB 68 l.25, l.48 */
  licenceDeGuilde?: true;
}
/** L'objet `id` résolu (catalogue ou campagne), `undefined` s'il est inconnu. */
export type TrappingResolver = (id: string) => TrappingData | undefined;
/** Profil d'arme d'une DONNÉE (`TrappingData.derivedWeapon`) : la `Weapon` du moteur, ses Groupes désignés
 *  par `ref('weaponGroup')`. Le moteur l'arme par `armeDeLaDonnee` (`engine/items/arme.ts`). */
export type ArmeDerivee = Omit<Weapon, 'subType' | 'weaponGroup'> & { subType?: { id: string }; weaponGroup?: { id: string } };
/** Ce que subit une arme maniée hors de sa Spécialisation ou tirée sans équipe : `qualities` remplacent celles de même
 *  id de l'arme, `removeQualities` ôte les qualités nommées (de l'arme ou de son Groupe), `removeType` tous ses Atouts,
 *  `dr` pèse sur le Test d'attaque, `damageBonus` s'ajoute à ses Dégâts, signé. Au vocabulaire de `WeaponEnchant`.
 *  LDB 62 l.137 ; CRB 086 l.19 ; CRB 086 l.98 ; AA 78 l.15 */
export interface ConsequenceDeManiement extends Pick<WeaponEnchant, 'removeQualities' | 'damageBonus'> {
  qualities?: QualityRef[];
  removeType?: 'atout';
  dr?: number;
}

/** Maniement d'une arme par la Spécialisation d'un autre Groupe que le sien, ouvert au porteur qui la possède, avec sa
 *  conséquence ; `aPied` : seulement quand le porteur n'est pas monté ; `mains` : l'arme y est tenue à une main. */
export interface ManiementAlternatif extends ConsequenceDeManiement {
  aPied?: true;
  mains?: 1;
}
