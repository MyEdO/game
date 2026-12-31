/**
 * Schéma de Scène/Niveau — contrat UNIQUE partagé par :
 *  - l'éditeur de niveau (lecture/écriture),
 *  - le runtime (exploration + combat),
 *  - le contenu de campagne (livré comme documents de scène à ce format).
 *
 * Aucune scène n'est codée « en dur » : la campagne est de la donnée.
 */
import type { CielEcrit } from '../../data/schemas/grammaire/valeurs/meteo';
import type { AuthoredShipPoste, NavalTraitRef } from '../../engine/types';
import type { IntegriteDuLieu } from '../../data/schemas/grammaire/integrite';
import type { QualiteDeRepos, RoleAmbiant, EnvironnementDeScene } from '../../data/schemas/grammaire/valeurs/enums';
import type { RectDeCases, ambianceSchema } from '../../data/schemas/grammaire/valeurs/plan';
import type { couchagesDAubergeSchema } from '../../data/schemas/grammaire/hebergement';
import type { EntityAppearance } from '../../engine/authoringAppearance';
import type { MagicEnvironment } from '../../engine/magicEnvironment';
import type { provenanceDeValeurSchema } from '../../data/schemas/grammaire/route';
import type { Offre } from '../../data/schemas/grammaire/offre';
import type { Id } from '../../data/schemas/grammaire/ref';
// Les FORMES de la scène : le schéma zod (`data/schemas/grammaire/arete.ts`) les DÉCLARE — champs,
// optionalités, mécanique, réfs RAW —, les types ci-dessous les nomment par `z.infer`. Import de TYPE
// seul — aucun cycle runtime.
import type { z } from 'zod';
import type {
  InventaireDAuteur,
  ObjetsLibres,
  OptionalDeScene,
  ReliefDefaults,
  restPlacesSchema,
  SceneRoofDefaults,
  Terrain,
} from '../../data/schemas/defs-scenes/scene';
import type { ParcoursDeCarriere } from '../../engine/pnjDeCarriere';
import { sansLesAbsents } from './acteurDeScene';
import type { TirageDuGenerateur } from '../../data/schemas/grammaire/generateur';
import type { FicheDeHerosEcrite } from '../../data/schemas/grammaire/ficheDeHeros';
import type {
  architectureBodySchema, architectureEdgeRefSchema, architecturePartSchema,
  architectureStoreySchema, buildingMassSchema, dialogueChoiceSchema, dialogueNodeSchema,
  dialogueSchema, encounterDefSchema, encounterMemberSchema, facadeFeatureSchema,
  facadeSectionSchema, layerSchema, marchandDeSceneSchema, roofDefaultsSchema, sceneEffectZoneSchema, sceneSchema, triggerSchema, victoryConditionSchema, zoneAreaSchema, messageIntroductionSchema, PORTEURS_DU_TYPE,
} from '../../data/schemas/defs-scenes/scene';
import type { ActeurDeScene, offreDeTaverneSchema } from '../../data/schemas/defs-scenes/communs';
import { VERROUS_AU_PLUS, type verrouSchema } from '../../data/schemas/grammaire/arete';
import type { faceDAreteSchema, wallClimbSchema, wallSecretSchema, wallSegSchema, wallSideSchema } from '../../data/schemas/grammaire/arete';
import type { empriseSchema } from '../../data/schemas/grammaire/bati';
import type { Batiment } from '../../data/schemas/grammaire/batiment';
import type { entityKindSchema, lumiereDePoseSchema } from '../../data/schemas/grammaire/entiteDeScene';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Dir8 } from '../../geometry/dir8';
import { sceneMetresPerTile } from '../../geometry/grid';
import type { Calage } from '../../data/schemas/props.types';
import type { IdDEtablissement } from '../../lib/idDeLieu';
import { pointDeCase, type Pt } from './path';
import { estAbsent, terrainHorsGrille, terrainSolide, terrainWalkable } from './terrain';
import { entityBlockedAt } from './sceneRules';
import { gradeBetween, STEP_MAX_M } from './relief';
import type { Grade } from '../../data/schemas/materials.types';
import { aretesA } from './wallIndex';

export type EntityKind = z.infer<typeof entityKindSchema>;

/** Statbloc personnalisé (PNJ/bête custom d'éditeur) — moteur pur, `engine/statblock.ts` (#614) :
 *  `LivingRef` (`engine/possession.ts`) porte la même dualité bestiaire|custom que ce type. */
import type { CustomStatblock } from '../../engine/statblock';
import { chebyshev, pasDuTrajet } from '../../engine/grid';
import { idDeLaStructure } from '../../engine/structures';
import { COVER_ORDER } from '../../engine/cover';
import type { PorteDuBati } from './bati/portesDuBati';
import type { SeatAssignments } from './seating';
import type { BattleZone } from './zones';

/**
 * Une ACTION AUTHORÉE sur une instance de décor (#1687) — le vocabulaire OUVERT des gestes qu'un
 * auteur pose : fouiller, ouvrir, tirer un levier. Un geste N+1 coûte une déclaration, zéro ligne de
 * code (`actionsDe` les rend toutes, `jouerAction` les joue toutes). Une offre (`Offre`) et ce qui n'appartient qu'à
 * l'entité : `consume`, l'entité RETIRÉE de la scène une fois l'action jouée (butin ramassé) ; `unique`, l'action
 * jouable une seule fois, que le drapeau `__action_<entId>_<id>` ferme (`cleActionJouee`, `noyau/monde/usable.ts`),
 * absent ou `false` = REJOUABLE.
 */
export type ActionAuthoree = Offre & { consume?: boolean; unique?: boolean };

/** RESTE MANUSCRIT (les 22 autres formes de la scène sont des `z.infer` de
 *  `data/schemas/defs-scenes/scene.ts`) — un écart MESURÉ avec `sceneEntitySchema` : une interface
 *  plate, aux identifiants nus, là où le schéma est une union par `kind` aux identifiants marqués. */
export interface SceneEntity {
  id: string;
  kind: EntityKind;
  pos: { x: number; y: number };
  /** Couche d'empilement (cf. `layers`). 0 ou absent = couche de base ; >0 = posée sur une couche
   *  supérieure, rendue soulevée à la hauteur métrique de sa case, triée par-dessus la couche inférieure. */
  z?: number;
  /** Orientation MONDE (8 directions) — éditable, projetée au rendu (project + camRot). */
  facing?: Dir8;
  /** DÉCOR : les degrés horaires dont il tourne au-delà de `facing`, pour suivre un mur de biais ; absent = droit. */
  biaisDeg?: number;
  /** DÉCOR : combien de fois la taille de son type il prend ; absent = 1. VDM 39 l.106 */
  echelle?: number;
  /** DÉCOR : où son corps se tient dans le jeu libre de son empreinte (`Calage`, `ancreDuDecor`) ; absent = centré. */
  calage?: Calage;
  /** DÉCOR : l'id du décor qui le porte ; son pied est le dessus de celui-ci à l'aplomb de son ancre (`piedDuDecor`). */
  sur?: string;
  /** Surélévation du décor au-dessus du sol ou de son support, en mètres. */
  sureleveM?: number;
  label?: string;
  /** DÉCOR : son type au catalogue des décors (`props.json`). */
  decor?: { id: string };
  /** PERSONNAGE : son corps, un au plus — sa créature du bestiaire, sa coque (`vehicles.json`) ou son engin de siège
   *  (`siege-engines.json`). */
  creature?: { id: string };
  vehicule?: { id: string };
  engin?: { id: string };
  /** PERSONNAGE : soignant de la scène pour les malades du groupe qui s'y tiennent (`veilleursDeLaScene`). LDB 09 l.265 */
  veilleLesMalades?: true;
  /** PERSONNAGE : la faction dont il est membre (`factions.json`), recopiée sur son combattant (`Combatant.faction`). */
  faction?: { id: Id<'faction'> };
  /** PERSONNAGE : la station qu'il tient à bord du véhicule qui l'a dans son `equipage`, posée sur son combattant
   *  (`Combatant.station`). #7491 */
  station?: { id: Id<'station'> };
  /** PERSONNAGE : la hauteur de vol de son véhicule, en pieds, recopiée sur son combattant (`Combatant.altitude`) et portée à
   *  son équipage (`poserLAltitude`) ; absente ou 0 = au sol. #7421 */
  altitude?: number;
  /** PERSONNAGE : PNJ important, recopié sur son combattant (`Combatant.important`). LDB 18 l.46 */
  important?: true;
  /** PERSONNAGE : némésis du groupe, donc PNJ important, recopiée sur son combattant (`Combatant.nemesis`). LDB 14 l.205 */
  nemesis?: true;
  /** Profil personnalisé (sinon on utilise le corps). */
  statblock?: CustomStatblock;
  /** PERSONNAGE créé façon PJ : sa fiche de héros (`ficheDeHerosSchema`), exclusive du corps, du statbloc et du preset ;
   *  son parcours de carrière y vit (`heros.carrieres`). #5704 */
  heros?: FicheDeHerosEcrite;
  /** PERSONNAGE : les mutations que l'auteur lui choisit (`mutations.json`), posées au spawn après celles de son
   *  statbloc (`spawnEnemy`). #5704 */
  mutations?: string[];
  /** Id d'un preset de PNJ nommé du bloc `narratif.presetsPnj` (#671). Présent = l'entité est
   *  INSTANCIÉE « base globale + surcharges embarquées » (le preset porte `base`/`profil`/`apparence`),
   *  et non depuis son corps ou `statblock` — frontière RÉFÉRENCE vs NARRATIF (le PNJ nommé vit dans le
   *  paquet de campagne, réfère la règle globale par id). Résolu par `resolvePresetCreature`. */
  presetId?: string;
  /** Coque/navire : l'ÉQUIPAGE exposé à bord (MDG 71-77), que `embarquer` (`sceneNpc.ts`) pose sur le Combattant. */
  equipage?: ActeurDeScene[];
  /** Coque/navire : pièces d'artillerie MONTÉES (postes AUTHORÉS par réf catalogue, MDG 54-70) —
   *  HYDRATÉES au spawn (`hydratePoste`) sur le Combattant-coque, puis `applyShipPostes` sert chaque poste
   *  à son chef de pièce. La base n'est PAS matérialisée dans la scène (#222). */
  postes?: AuthoredShipPoste[];
  /** Coque/navire : **Améliorations d'INSTANCE** (MDG 56, réfs par id ex. `{ id: 'blindage-fer' }`) —
   *  s'ajoutent aux Traits du TYPE et modifient ce navire-ci (PA de coque, M, couvert…). Posées au spawn. */
  upgrades?: NavalTraitRef[];
  dialogueId?: { id: string };
  /** Contrepartie d'un Test de Sociabilité que ce PNJ déclare, lue par les jetons de Mécénat, valeur maison (ACE 93 l.60-62). */
  amateur?: import('../../engine/types').Amateur;
  /** Apparence d'auteur (`EntityAppearance`). */
  appearance?: EntityAppearance;
  anim?: RoleAmbiant;
  /** Inventaire d'auteur d'un personnage (`inventaireDAuteurSchema`) : les objets de son combattant au spawn. */
  inventaire?: InventaireDAuteur;
  /** Objets hors catalogue d'un personnage (`objetsLibresSchema`). MyEdO/game#5816 */
  objetsLibres?: ObjetsLibres;
  /** Parcours de carrière d'un personnage (`ParcoursDeCarriere`) : chaque carrière au Niveau atteint, la dernière
   *  actuelle ; porté au spawn par `porterAuParcours`. EDO 79 l.13-17 */
  carrieres?: ParcoursDeCarriere['carrieres'];
  talentsDeCarriere?: ParcoursDeCarriere['talentsDeCarriere'];
  competencesDeCarriere?: ParcoursDeCarriere['competencesDeCarriere'];
  dotationsDeCarriere?: ParcoursDeCarriere['dotationsDeCarriere'];
  /** PERSONNAGE : le tirage du générateur dont il est né (`avecLePnj`, `noyau/generateur.ts`). MyEdO/game#7489 */
  tirage?: TirageDuGenerateur;
  /** PERSONNAGE : l'identité sous laquelle sa fiche tire ses dés, son id sans elle. MyEdO/game#7945 */
  individu?: string;
  /** Source de lumière (brouillard de guerre) : rayon d'éclairage en MÈTRES, la même unité qu'au
   *  catalogue (`PropData.light`, #1507) — c'est `rayonEnCases` (`noyau/monde/vision.ts`) qui le ramène aux
   *  cases de la scène. Override de l'instance ; sinon le rayon vient du TYPE de prop
   *  (`props.json` `light`). Absent + type sans `light` = pas de lumière.
   *  `tone` (#1245, L4) : id d'un `lightTones` — APPARENCE seule (couleur/intensité/vacillement),
   *  résolue au bord du rendu, hérité du type de prop s'il n'est pas posé ici ; absent = `flamme`. */
  light?: z.input<typeof lumiereDePoseSchema>;
  /** Marchand (#2) : ce PNJ ouvre un panneau d'achat/vente (référence un archétype de `MERCHANT_ARCHETYPES`, `data/index.ts`).
   *  `resaleRate`/`buyMarkup` surchargent l'archétype pour cette entité (prix paramétrables :
   *  resaleRate = rachat à la vente, buyMarkup = majoration à l'achat) ; `settlement` surcharge la colonne de
   *  Disponibilité du lieu (`colonneDeDisponibiliteDuMarchand`, `noyau/worldMap.ts`), seule source d'un marchand hors de tout lieu.
   *  OVERRIDES par-entité des 3 règles maison Marché (LDB 59/60, `marche-guildes`/`marche-mode`/
   *  `marche-tenir-comptes`). Chaque valeur surcharge la règle correspondante du catalogue de la partie.
   *  En son absence, `marketRule` (`noyau/merchantFlow`) lit la règle dans ce catalogue. */
  merchant?: z.input<typeof marchandDeSceneSchema>;
  /** JOUEUR de taverne (#1279 S4) : présent = ce personnage PROPOSE une partie, et il la joue de SA
   *  fiche (`TavernOpponent` `nature: 'pnj'` — ses Caractéristiques et ses Compétences avec avances,
   *  jamais une valeur recopiée). RÔLE optionnel, au même titre que `dialogue`/`merchant`.
   *
   *  Le patron est AUTHORÉ dans la source, pas inventé : `NADJ 14 l.84` — « Elle jouera une partie de
   *  L'Impératrice écarlate avec quiconque lui propose, la mise de départ étant d'1 pistole par
   *  partie. » Un jeu, une mise de départ : c'est exactement ce que ces deux champs portent.
   *  `EDO 09 l.125` en donne le second exemple (Phillipe Descartes, « quelle que soit la mise, mais
   *  considère comme une perte de temps de jouer pour moins de 2/- »).
   *
   *  `id` = id d'une entrée de `tavernGames.json`, résolu au parse (`ref('tavernGame')`). `stakeBrass` = mise de DÉPART en sous de
   *  cuivre (la modale reste libre de la changer — l'auteur pose le défaut, pas une contrainte) ;
   *  absente, la table s'accorde sans mise. */
  tavernGame?: z.input<typeof offreDeTaverneSchema>;
  /** DÉCOR UTILISABLE (#1687) — deux faits NOMMÉS que l'auteur pose sur CETTE instance, jamais un
   *  drapeau fourre-tout : `assise` ouvre les places que le TYPE porte (`placesJouables`,
   *  `noyau/monde/seating.ts` — la seule capacité qui vive sur le type, donc la seule qu'un opt-in
   *  d'instance ait à ouvrir), `actions` est le vocabulaire OUVERT des gestes authorés. Les autres
   *  capacités (dialogue, marchand, jeu de taverne) vivent sur l'instance et se dérivent sans lui.
   *  Lu par le dériveur UNIQUE `actionsDe` (`noyau/monde/usable.ts`) et par personne d'autre. */
  usable?: { assise?: true; actions?: ActionAuthoree[] };
  /** DÉCOR : ses verrous d'auteur (`verrousDe`). LDB 09 l.166-176 */
  verrous?: Verrou[];
  /** DÉCOR : l'établissement du lieu avec lequel il paraît et disparaît (`auxBatisDuLieu`). MyEdO/game#7026 */
  batiAvec?: { id: IdDEtablissement };
  /** L'établissement du lieu que l'entité tient ou affiche (`PlaceService.id`) : sa porte quand il a une scène, ce qu'on y
   *  fait sinon (`consulter`). MyEdO/game#7827 */
  etablissement?: { id: IdDEtablissement };
  /** RÔLE combat optionnel (au même titre que dialogue/marchand) : présent = ce personnage peut être
   *  enrôlé dans une rencontre (cf. EncounterMember). Porte les choix d'auteur qui DÉCRIVENT la
   *  personne au combat — son profil (corps/statblock) et son apparence vivent déjà sur l'entité. */
  combat?: {
    /** OPTIONNELS choisis (LDB 76 l.45) : Traits posés résolus au spawn OU notes « swap » (ZI). */
    optionals?: OptionalDeScene[];
    /** Sorts choisis par l'auteur (ids de spells.json), bornés par `refusDesSortsChoisis` et complétés au spawn
     *  (`sortsDuPnj`, `engine/sortsDuPnj.ts`) ; un profil qui imprime ses sorts n'en prend aucun. #3715 */
    spells?: string[];
    /** Caractéristiques aléatoires au spawn. LDB 77 l.107 */
    randomChars?: boolean;
    /** Graine du tirage de `randomChars`, qui le refait sans changer d'id ; absente, l'id seul. MyEdO/game#5815 */
    graineDuTirage?: number;
    /** Compétences d'AUTEUR ajoutées (réfs `SkillRefDesignee`) — fusionnées par-dessus celles du bestiaire au spawn.
     *  Qualifie p.ex. un servant de pièce pour le Groupe de Projectiles APPROPRIÉ à son engin (AA 79 l.5). */
    skills?: import('../../data').SkillRefDesignee[];
    /** Talents d'AUTEUR posés par-dessus ceux du profil au spawn, chacun à son rang (LDB 10 l.9). MyEdO/game#5815 */
    talents?: import('../../data/schemas/catalogue/refFormatLivre').TalentRef[];
    /** Augmentations d'AUTEUR de Caractéristiques, ajoutées au profil au spawn (LDB 06 l.147). MyEdO/game#5815 */
    charAdvances?: Partial<Record<import('../../engine/types').CharKey, number>>;
    /** Gabarits de créature appliqués au profil au spawn, et leurs choix (`refusDesGabarits`). CRB 113 ; MyEdO/game#6005 */
    gabarits?: import('../../data/schemas/grammaire/gabaritDeCreature').GabaritApplique[];
    /** Ses emplacements rapides au début du combat, recopiés sur son combattant (`Combatant.barre`). MyEdO/game#7796 */
    barre?: import('../../engine/types').DispositionConsole;
    /** Invisible en EXPLORATION (embuscade, coulisses) : n'apparaît qu'au combat, ou quand `moveEntity` la déplace. `false`/absent = PNJ visible
     *  qui devient hostile au déclenchement. */
    hiddenUntilCombat?: boolean;
  };
  /** Entrées de fiche de dossier de chapitre couvertes (`couvreSchema`, #2290). */
  couvre?: string[];
}

/** Un porteur de fiche d'entité PRÉSENT au moins — dérivé de `PORTEURS_DU_TYPE.personnage` (#1882),
 *  patron de `PorteurDeFiche` (`engine/statblock.ts`) : l'absence de tous est irreprésentable. */
type PorteurDEntite = (typeof PORTEURS_DU_TYPE)['personnage']['porteurs'][number];
export type AuMoinsUnPorteurDeFiche = {
  [K in PorteurDEntite]: Required<Pick<SceneEntity, K>> & Partial<Pick<SceneEntity, Exclude<PorteurDEntite, K>>>;
}[PorteurDEntite];

/** L'id de ce que le corps d'une entité désigne à son catalogue — le type d'un décor, la créature, la coque ou l'engin
 *  d'un personnage —, `undefined` sans corps (statbloc, preset, départ des héros). */
export const idDuCorps = (ent: Pick<SceneEntity, 'decor' | 'creature' | 'vehicule' | 'engin'>): string | undefined =>
  (ent.decor ?? ent.creature ?? ent.vehicule ?? ent.engin)?.id;

export type ArchitectureEdgeRef = z.infer<typeof architectureEdgeRefSchema>;
export type ArchitecturePart = z.infer<typeof architecturePartSchema>;
export type ArchitectureStorey = z.infer<typeof architectureStoreySchema>;
export type FacadeFeature = z.infer<typeof facadeFeatureSchema>;
export type FacadeSection = z.infer<typeof facadeSectionSchema>;
export type BuildingMass = z.infer<typeof buildingMassSchema>;
export type RoofDefaults = z.infer<typeof roofDefaultsSchema>;
export type ArchitectureBody = z.infer<typeof architectureBodySchema>;
export type Emprise = z.infer<typeof empriseSchema>;

export type DialogueChoice = z.infer<typeof dialogueChoiceSchema>;

export type DialogueNode = z.infer<typeof dialogueNodeSchema>;

export type Dialogue = z.infer<typeof dialogueSchema>;

/** Entité LOCUTRICE d'un nœud : override par nœud puis speaker de session, résolue dans la scène
 *  (jamais un nom en clair stocké, #669 ; son nom se lit par `nomDEntite`). `undefined` sans speaker. */
export function speakerEntity(
  entities: readonly SceneEntity[],
  node: Pick<DialogueNode, 'speakerId'>,
  dialogue: { speakerId?: string }
): SceneEntity | undefined {
  const id = node.speakerId?.id ?? dialogue.speakerId;
  return id ? entities.find((e) => e.id === id) : undefined;
}


export type Trigger = z.infer<typeof triggerSchema>;

// Évaluation des conditions (flag/temporelle) : SOURCE UNIQUE `evalCondition` (`engine/flowCore.ts`).

export type EncounterMember = z.infer<typeof encounterMemberSchema>;

export type EncounterDef = z.infer<typeof encounterDefSchema>;

/** Une COUCHE. `tiles` est ÉLARGI à `Terrain` (= `string`) : `refs('terrain')` BRANDE les ids qu'il rend,
 *  et cette marque est un verdict de PARSE (une tuile hors de `terrains.json` est refusée nommément) —
 *  l'authoring TS (`asciiMap`, `legend`, `terrainRects`) n'est pas parsé et écrit des chaînes nues.
 *  Même patron d'élargissement que `EnveloppeDocument` (`grammaire/document.ts`). */
export type Layer = Omit<z.infer<typeof layerSchema>, 'tiles'> & { tiles: Terrain[] };

export type ZoneArea = z.infer<typeof zoneAreaSchema>;

/** ZONE D'EFFET authorée (piège/hasard/aura environnementale). Payload = `GameOp[]` partagé avec les
 *  zones de Sort (vocabulaire unique, appliqué par `applyOps`). `onCross` se déclenche à la TRAVERSÉE
 *  (une case du chemin est dans l'aire), `perRound` au franchissement de Round pour qui STATIONNE dedans.
 *  Tous les champs mécaniques (`onCross`/`perRound`/`crossTest`/`roundTest`/`barriere`/`blocksLoS`) sont OPTIONNELS —
 *  une zone `{id,label,area}` sans aucun d'eux est DESCRIPTIVE (nom de pièce, #782) : inerte au combat,
 *  affichée seulement (`isDescriptiveZone`).
 *  RESTE MANUSCRIT : `tiles` NOMME `Pt` (`noyau/monde/path`), là où le schéma compose `ptSchema` — divergence NOMINALE seule,
 *  assignabilité mutuelle intacte dans les deux sens. */
export interface SceneEffectZone {
  id: string;
  label: string;
  area: ZoneArea;
  presentation?: 'interior' | 'exterior';
  /** EMPRISE EXACTE, quand la zone n'est pas pleine : la liste des cases qui lui appartiennent VRAIMENT
   *  (pièce en L, cour découpée). `area` n'en est alors que la boîte englobante — c'est `tiles` qui fait
   *  foi (`sceneZoneTiles`). Absent = la zone occupe TOUTE son aire. Écrit par le calque `zoneMap` de
   *  l'authoring ASCII (un char = un ensemble libre de cases) et par le découpage cellulaire de
   *  l'inspecteur. */
  tiles?: Pt[];
  blocksLoS?: boolean;
  onCross?: z.output<typeof sceneEffectZoneSchema.shape.onCross>;
  perRound?: z.output<typeof sceneEffectZoneSchema.shape.perRound>;
  /** Le Test de traversée, dont l'échec joue `onCross` (`sceneZonesToBattle`). */
  crossTest?: z.output<typeof sceneEffectZoneSchema.shape.crossTest>;
  /** Le Test de chaque Round, dont l'échec joue `perRound` (`sceneZonesToBattle`). EDO 32 l.89 */
  roundTest?: z.output<typeof sceneEffectZoneSchema.shape.roundTest>;
  /** Le seul sens où `onCross` prend (cf. `BattleZone.franchit`). LDB 49 l.31 */
  franchit?: z.output<typeof sceneEffectZoneSchema.shape.franchit>;
  /** Son bord arrête qui veut entrer, et sortir sous `deuxSens` ; sous `test`, le Test franchit (cf. `BattleZone.barriere`). */
  barriere?: z.output<typeof sceneEffectZoneSchema.shape.barriere>;
  /** L'État d'où viennent ses effets (cf. `BattleZone.source`). */
  etat?: z.output<typeof sceneEffectZoneSchema.shape.etat>;
  /** Les seuls que la zone concerne (cf. `BattleZone.qui`). */
  who?: z.output<typeof sceneEffectZoneSchema.shape.who>;
  /** Étage de la zone — défaut 0 (plan de combat). Les zones DESCRIPTIVES de pièce portent le z de leur
   *  étage pour l'affichage/atteignabilité par niveau ; le combat (2D) l'ignore. */
  z?: number;
  /** Entrées de fiche de dossier de chapitre couvertes (`couvreSchema`, #2290). */
  couvre?: string[];
  /** Le rendu qui la montre tant qu'elle dure (#3834) ; absent, elle ne se voit pas. */
  rendu?: { id: string };
}

/** Une zone d'effet est DESCRIPTIVE (nom de pièce) quand elle ne porte AUCUN champ mécanique — filtre
 *  UNIQUE (#782) partagé par `sceneZonesToBattle` (zones.ts) et le calque de zones de l'éditeur
 *  (`EditorCanvas`, le SEUL rendu qui affiche le nom d'une pièce). */
export function isDescriptiveZone(ez: SceneEffectZone): boolean {
  return !ez.onCross && !ez.perRound && !ez.crossTest && !ez.barriere && !ez.blocksLoS;
}

/** Un sol changé en jeu : le terrain ou l'élévation (m, ajoutée à la hauteur nue) de `cases`. `zone` : il dure ce que dure la
 *  zone de cet id ; absente, il reste. `sur` : les seuls terrains que `terrain` remplace. VDM 27 l.11, l.78 ; VDM 45 l.167 ; Lustria 53 l.148 */
export interface SolPose {
  cases: { x: number; y: number; z?: number }[];
  terrain?: Terrain;
  sur?: readonly Terrain[];
  hauteurM?: number;
  zone?: string;
}

/** Un bâtiment changé de place en jeu : son corps d'architecture et son décalage en cases. VDM 51 l.165 */
export interface BatimentDeplace { corps: string; dx: number; dy: number }

/** RESTE MANUSCRIT : le SEAM diverge en OPTIONALITÉ. `sceneSchema` voit le document AVANT
 *  `normalizeScene` — `layers`/`entities`/`dialogues`/`triggers`/`encounters`/`flags` y sont
 *  optionnels (un document ancien n'en porte pas), REQUIS ici (après normalisation, tout
 *  consommateur les lit sans garde). */
export interface Scene {
  /** Type de document EMBARQUÉ (#1552) : la scène s'annonce dans la donnée, jamais hydratée en
   *  mémoire — même régime que `CustomStatblock.type` (`engine/statblock.ts`). */
  type: 'scene';
  id: string;
  label: string;
  desc?: string;
  dimensions: { w: number; h: number };
  /** Échelle métrique d'une CASE (m/case) — défaut 2 (`LDB 15 l.12`). Une Scène MER (combat naval, MDG 59-70)
   *  vaut ~10 (1 pt de Distance = 10 m, MDG 65 l.11) → le M des navires et les portées canon (50/75/150 m)
   *  tombent en nombres de cases jouables. Lue via `sceneMetresPerTile`.
   *  Elle décide de TOUT ce qui traduit entre mètres et cases : les bandes de portée (`rangeBandAt`,
   *  engine/combat.ts, #249) et l'avance des navires ; la géométrie des recettes de décor et l'ancre des
   *  places assises, divisées par elle (`noyau/monde/volume/propVolumes.ts`, `noyau/monde/seating.ts`, #1507) ; le rayon
   *  des sources de lumière (`rayonEnCases`, `noyau/monde/vision.ts`) ; et, du côté du RENDU, la cadence de la
   *  cuisson (`gpToWorld`, `noyau/monde/volume/worldTris.ts`), la pente des toits (`resolveMass`,
   *  `noyau/monde/volume/toits.ts`) et la portée maximale d'un pignon (`gableSpanMaxTiles`, `noyau/sceneEdit/toitures.ts`). */
  metresPerTile?: number;
  /** Déplacement sans cases (`echelleDe`) ; absent, la scène se joue sur sa grille. LDB 15 l.12 ; CRB 035 l.7 */
  deplacement?: 'libre';
  /** Décor : 'interieur' (éclairé en permanence, l'horloge ne l'assombrit pas) vs 'exterieur' (jour/nuit = horloge). Absent = extérieur. */
  ambiance?: z.infer<typeof ambianceSchema>;
  /** Rectangle de cases où se joue la scène, contenu dans `dimensions` ; absent = toute la grille. La grille reste le
   *  monde bâti et rendu ; le jeu se borne à ce rectangle (`rectJouable`, `dansLaZoneJouable`). #4392 */
  zoneJouable?: RectDeCases;
  /** Le décor du dehors qu'elle sème hors de sa zone jouable (`sceneEnJeu`), id de `lisieres.json`. MyEdO/game#6459 */
  lisiere?: { id: Id<'lisiere'> };
  /** Son environnement (`environnementDeSceneSchema`) ; absent = non spécifié. */
  environment?: EnvironnementDeScene;
  /** Ses milieux, à la place de ceux de son lieu sur la carte (`milieuxDuPorteur`). CRB 115 l.292 */
  milieux?: Id<'milieu'>[];
  provenanceDesMilieux?: z.infer<typeof provenanceDeValeurSchema>;
  /** Son ciel, les seuls axes qu'elle dit ; lu par `meteoDuLieu`. EDOC 052 l.7-14 ; MDG 63 l.3-11 */
  meteo?: CielEcrit;
  /** Son Intégrité (LSS 38 l.80-94), absente = rien n'y tombe ; lue par `lieuFragile`. */
  integrite?: IntegriteDuLieu;
  /** Son état magique (VDM 84 l.7-11, VDM 85 l.3-14 ; EER 084 l.7), absent = aucun ; lu par `magieDuLieu`. */
  magie?: MagicEnvironment;
  /** Niveau de lumière ambiante (brouillard de guerre) : `id` d'un `lightLevels` (jour/nuit/ténèbres…)
   *  ou `'auto'`/absent = suit l'horloge via `ambiance` (extérieur de nuit = sombre). Lu par `ambientScalar`. */
  ambientLight?: string;
  /** NORD de la carte — rotation HORAIRE (degrés, `[0,360[`) du nord réel par rapport au nord IMPLICITE
   *  du plan, qui est `−y` (la forme canonique de `WallSeg.side:'N'` ci-dessous). Absent = 0 = le nord
   *  implicite. Ne change AUCUNE géométrie ni aucun cap de jeu : seule la course du soleil s'y oriente
   *  (rendu volumique, `noyau/monde/soleil.ts`) — deux scènes voisines à la même heure y
   *  gagnent des ombres cohérentes entre elles. Posé par `setNorthDeg` (qui le ramène dans `[0,360[`). */
  northDeg?: number;
  /** Point du plan relevé, en mètres, sur lequel la case (0, 0) est centrée : le repère des emprises (`Emprise.repere`). */
  origineDuReleve?: z.output<typeof sceneSchema.shape.origineDuReleve>;
  /** OFFRE DE REPOS de la scène (bouton de Repos en exploration → modale de Repos) : lieux disponibles
   *  (auberge/chez soi/camp, combinables) + qualité (`QUALITE_DU_REPOS`, LDB 66 l.5) + couchages d'auberge (`couchages`,
   *  pour toute auberge de la scène ; absents : ceux du catalogue, `reposDeLaScene`).
   *  Absent = camp seulement ; tout à false = repos interdit ici. La météo ci-dessus donne la
   *  sévérité d'Exposition d'une nuit dehors (engine/exposure). */
  rest?: z.output<typeof sceneSchema.shape.rest>;
  /** Offre de repos PAR ZONE (prioritaire sur `rest` là où le groupe se tient) — « paramétrable
   *  sur la zone » : le quartier de l'auberge offre des chambres, la place du marché non. */
  restZones?: z.output<typeof sceneSchema.shape.restZones>;
  /** ZONES D'EFFET posées sur la carte (éditeur) — PIÈGES / hasards / brasiers : tout combattant qui
   *  TRAVERSE (`onCross` : pic, flaque acide, glyphe) ou STATIONNE (`perRound` : nuage de poison,
   *  brasier) y subit l'effet (Dégâts/soin/États en `GameOp[]`). Converties en `BattleZone`
   *  PERMANENTES au début du combat — même runtime que les zones de Sort (Mur de feu, Grands feux).
   *  `blocksLoS` masque la Ligne de Vue (fumée, ténèbres). Contenu 100 % donnée : aucune zone codée en dur. */
  effectZones?: SceneEffectZone[];
  /** Musique de la scène — ids de pistes du registre audio (defs `music`). Champ absent/undefined
   *  = AUTOMATIQUE (intérieur/extérieur pour l'ambiance, piste de combat générique en combat) ;
   *  `null` = SILENCE forcé. Éditable dans l'éditeur (onglet Scène). */
  music?: { ambient?: string | null; combat?: string | null };
  /** MATIÈRE de chaque PARTIE de relief que le builder de sols émet (#1691) : falaise, rampe, dalle de
   *  tablier, pilier. REQUISE — `noyau/monde/volume/floors.ts` la LIT, il ne choisit plus rien ; le schema
   *  refuse au parse une scène qui n'en porte pas, et `emptyScene` la pose à la création. La face d'un
   *  terrain à BLOC PLEIN (mur) tient sa matière de son TERRAIN (`terrains.json › matiere`), pas d'ici. */
  reliefDefaults: ReliefDefaults;
  /** TOITURE par défaut de la scène (#1715) : couverture, pente de RÉFÉRENCE et borne de comble des
   *  masses DÉRIVÉES. REQUISE — `toitureEffective` (`noyau/sceneEdit/toitures.ts`) la LIT, la dérivation ne
   *  choisit plus rien ; le schema refuse au parse une scène qui n'en porte pas, et `emptyScene` la
   *  pose à la création. Un corps la surcharge champ par champ (`ArchitectureBody.roofDefaults`), et
   *  le TYPE de bâtiment du corps porte SA couverture (`buildings.json › roofMaterial`). */
  roofDefaults: SceneRoofDefaults;
  /** Couches d'empilement de la scène. Au moins une ; `z:0` = couche de base. Chaque couche a sa propre
   *  grille aplatie w×h + ses hauteurs métriques (`Layer.height`). Les couches z>0 sont des surfaces
   *  superposées (ponts, passerelles, étages) : on marche DESSUS et DESSOUS. Le franchissement vertical
   *  s'auto-dérive du delta de hauteur entre voisines (`surfaceLink`) — aucun escalier explicite. */
  layers: Layer[];
  /** Murs sur ARÊTES de case (cloisons fines entre deux cases adjacentes) — bloquent le passage sans
   *  occuper de tuile, contrairement au terrain `mur`. Forme canonique : `side:'N'` = arête entre (x,y)
   *  et (x,y-1) ; `side:'E'` = arête entre (x,y) et (x+1,y). `door` = arête franchissable (porte). */
  walls?: WallSeg[];
  entities: SceneEntity[];
  /** OCCUPATION des places assises offertes par le mobilier posé : `propId → slotId → occupant`
   *  (`noyau/monde/seating.ts`, source UNIQUE de sa résolution et de sa mutation). Absent = personne
   *  n'est assis ; `{}` explicite dit la même chose, et se distingue de l'absence à la CAPTURE de
   *  mutation (un effacement complet ne doit pas ressusciter l'assise authorée). */
  seatAssignments?: SeatAssignments;
  /** Corps architecturaux authorés : volumes, façades et toitures intentionnels. */
  architecture?: ArchitectureBody[];
  /** Emprises bâties : volumes clos et polygonaux, voisins des corps de l'architecture, qu'on ne parcourt pas. */
  emprises?: Emprise[];
  /** Bâtiments habités : ce qui réunit des emprises et dit leur dedans, en mètres du relevé (`origineDuReleve`). */
  batiments?: Batiment[];
  /** Le lit du fleuve, au plan relevé (`origineDuReleve`). */
  fleuve?: z.output<typeof sceneSchema.shape.fleuve>;
  /** Ce que lève `altitudeDeLaScene` : les courbes de niveau du terrain, ses terrasses et ses montées. */
  courbesDeNiveau?: z.output<typeof sceneSchema.shape.courbesDeNiveau>;
  terrasses?: z.output<typeof sceneSchema.shape.terrasses>;
  montees?: z.output<typeof sceneSchema.shape.montees>;
  /** Les sols tracés entre les maisons, chacun couvrant ceux qui le précèdent. */
  sols?: z.output<typeof sceneSchema.shape.sols>;
  /** Quais et pontons libres du fleuve, au plan relevé (`origineDuReleve`). */
  quais?: z.output<typeof sceneSchema.shape.quais>;
  pontons?: z.output<typeof sceneSchema.shape.pontons>;
  dialogues: Dialogue[];
  triggers: Trigger[];
  encounters: EncounterDef[];
  flags: Record<string, boolean>;
  /** Points d'arrivée nommés (pour les transitions depuis une autre scène). `z` = étage visé (défaut 0,
   *  cf. `normalizeScene`) — une transition vers un étage doit pouvoir NOMMER cet étage (#835 FU-5). */
  entryPoints?: Record<string, { x: number; y: number; z?: number }>;
  /** Scène de départ pour la campagne enchaînée. */
  startMessage?: z.infer<typeof messageIntroductionSchema>;
  /** Entrées de fiche de dossier de chapitre couvertes (`couvreSchema`, #2290). */
  couvre?: string[];
  /** Groupes que porte le lieu (ids de `groups.json`), source psychologique de la scène (`etiquetteDeScene`). #3045 */
  groupes?: string[];
}

/** La scène que joue la partie : le document et ce que le jeu y change, gardé par ses mutations (`SceneMutation`). */
export interface SceneDeLaPartie extends Scene {
  /** Les sols changés en jeu (`poserLesSols`) et les couches nues qu'ils couvrent ; absent, `layers` est nu. */
  solsPoses?: { couches: Layer[]; poses: SolPose[] };
  /** Les bâtiments changés de place en jeu, dans l'ordre (`deplacerLeBatiment`) ; absent, aucun. */
  batimentsDeplaces?: BatimentDeplace[];
  /** Les zones que le jeu y a posées hors combat ou qu'un combat y a laissées (`zonesEnJeu`). #6255 */
  zonesPosees?: BattleZone[];
}

/** Les champs de la scène que lisent ses audits d'auteur spatiaux — défauts de plan (`scenePlanDefects`) et pièces
 *  inatteignables (`unreachableDescriptiveZones`) : marche, relief, murs, décors, drapeaux, zones d'effet et zone
 *  jouable (la marche s'y borne, `isWalkable`). Les dépendances de leurs mémos en sont tirées (`champsDuPlan`). */
export const CHAMPS_DU_PLAN = [
  'dimensions', 'metresPerTile', 'reliefDefaults', 'layers', 'walls', 'entities', 'flags', 'effectZones', 'zoneJouable',
] as const satisfies readonly (keyof Scene)[];

/** Les champs de la scène que lit son volume (`volumeDuMonde`, `src/noyau/monde/volume/volume.ts`) : ceux du plan, son
 *  déplacement, l'origine de son relevé, et l'architecture, les emprises, leurs bâtiments et la toiture d'où se posent le bâti et ses ornements (`ornementsDuBati`). Le type de sa vue
 *  (`SceneDuVolume`), sa projection et les dépendances de son mémo en sont tirés. */
export const CHAMPS_DU_VOLUME = [...CHAMPS_DU_PLAN, 'architecture', 'batiments', 'deplacement', 'emprises', 'origineDuReleve', 'roofDefaults'] as const;

/** Les champs de la scène que lisent ses nappes de toit (`resolveNappes`, `buildRoofs`), corps et emprises, et ses couronnes
 *  (`couronnesDuMonde`, `src/noyau/monde/volume/volume.ts`) : le type de leur vue (`SceneDesToits`,
 *  `SceneDesCouronnes`) et les dépendances de leurs mémos en sont tirés. */
export const CHAMPS_DES_TOITS = ['architecture', 'dimensions', 'effectZones', 'emprises', 'layers', 'metresPerTile', 'roofDefaults', 'walls'] as const satisfies readonly (keyof Scene)[];
/** Les champs de la scène que lisent les ornements de son bâti (`ornementsDuBati`) : ceux de ses toits, et ses entités,
 *  dont les foyers montent leur souche. Le type de leur vue (`SceneDuBati`) et les dépendances du mémo des nappes du
 *  monde qui les portent (`toitsDuMonde`) en sont tirés. */
export const CHAMPS_DU_BATI = [...CHAMPS_DES_TOITS, 'entities'] as const satisfies readonly (keyof Scene)[];
export const CHAMPS_DES_COURONNES = ['architecture', 'dimensions', 'effectZones', 'entities', 'flags', 'layers', 'metresPerTile', 'reliefDefaults', 'roofDefaults', 'walls', 'zoneJouable'] as const satisfies readonly (keyof Scene)[];

/** La scène vue par son volume (`CHAMPS_DU_VOLUME`). */
export type SceneDuVolume = Pick<Scene, (typeof CHAMPS_DU_VOLUME)[number]>;

/** La scène vue par ses nappes de toit (`CHAMPS_DES_TOITS`). */
export type SceneDesToits = Pick<Scene, (typeof CHAMPS_DES_TOITS)[number]>;

/** La scène vue par les ornements de son bâti (`CHAMPS_DU_BATI`). */
export type SceneDuBati = Pick<Scene, (typeof CHAMPS_DU_BATI)[number]>;

/** La scène vue par ses couronnes (`CHAMPS_DES_COURONNES`). */
export type SceneDesCouronnes = Pick<Scene, (typeof CHAMPS_DES_COURONNES)[number]>;

/** Les valeurs des `CHAMPS_DU_PLAN` de `scene`, dans leur ordre : une écriture qui n'en touche aucun les rend identiques. */
export const champsDuPlan = (scene: Scene): readonly unknown[] => CHAMPS_DU_PLAN.map((c) => scene[c]);


/** Offre de repos EFFECTIVE de la scène entière : absente, le groupe peut camper. Source UNIQUE de l'offre
 *  implicite — la lisent le repos (`noyau/restFlow.restPlacesHere`), l'éditeur et la zone de repos neuve
 *  (`noyau/sceneEdit.addRestZone`). PUR. */
export function reposDeScene(scene: { rest?: Scene['rest'] }): NonNullable<Scene['rest']> {
  return scene.rest ?? { camp: true };
}

/** Le repos d'une scène résolu à la zone de repos `zone` (aucune : la scène entière) : ses lieux de repos, sa qualité
 *  (celle de la zone, sinon celle de la scène) et ses couchages d'auberge (`rest.couchages`, pour toute auberge de la scène ;
 *  absents : ceux du catalogue). Source UNIQUE du repos de scène : le repos à la position du groupe
 *  (`noyau/restFlow.restPlacesHere`) et l'auberge de lieu dérivée de la scène (`noyau/worldMap.sceneAubergeOffer`). PUR.
 *  LDB 66 l.5 #5149 */
export function reposDeLaScene(scene: Pick<Scene, 'rest'>, zone?: NonNullable<Scene['restZones']>[number]): ReposDeLaScene {
  const source = zone?.places ?? reposDeScene(scene);
  const places: ReposDeLaScene['places'] = {};
  for (const lieu of LIEUX_DE_REPOS) if (source[lieu] !== undefined) places[lieu] = source[lieu];
  const couchages = scene.rest?.couchages;
  return { places, quality: zone?.qualiteDuRepos ?? scene.rest?.qualiteDuRepos ?? 'normale', ...(couchages ? { couchages } : {}) };
}

/** Les lieux de repos d'une offre de scène. */
const LIEUX_DE_REPOS = ['auberge', 'maison', 'camp'] as const satisfies readonly (keyof z.output<typeof restPlacesSchema>)[];

/** Le repos d'une scène résolu (`reposDeLaScene`). */
interface ReposDeLaScene {
  places: z.output<typeof restPlacesSchema>;
  quality: QualiteDeRepos;
  couchages?: z.output<typeof couchagesDAubergeSchema>;
}

/** La scène est-elle à l'échelle MER (combat naval OPÉRATIONNEL : navire-unité, équipage abstrait/passager) ?
 *  Proxy = case ≥ 4 m (vs 2 m person-scale du Pont/sol). Pilote le modèle navire-unité (cf. couche Mer ⇄ Pont). PUR. */
export function isMerScene(scene: { metresPerTile?: number } | null | undefined): boolean {
  return sceneMetresPerTile(scene) >= 4;
}

/** Grille de tuiles d'une couche (défaut z=0 = base). Repli sur la 1ʳᵉ couche si `z` absent. */
export function layerTiles(scene: Pick<Scene, 'dimensions' | 'layers'>, z = 0): Terrain[] {
  return (scene.layers.find((l) => l.z === z) ?? scene.layers[0]).tiles;
}

/** Ids des `SceneEntity` ENRÔLÉES dans une rencontre (membres d'un `EncounterDef`) — une entité enrôlée
 *  est un combattant : elle affiche son équipement de combat. SOURCE UNIQUE (rendu iso ET POV). */
export function enrolledEntityIds(scene: Scene): Set<string> {
  return new Set(scene.encounters.flatMap((e) => (e.members ?? []).map((m) => m.entityId.id)));
}

/** La scène sans les entités `ids` ni les références de ses rencontres à leurs membres : chacune perd son membre, le
 *  membre qui la chevauchait sa monture (`ridesEntityId`), et la rencontre dont elle était la cible de l'objectif
 *  (`victoryCondition.targetId`) cet objectif ; une coque et un poste, les leurs (`sansLesAbsents`). PURE. MyEdO/game#5632 */
export function sansLesEntites<S extends Scene>(scene: S, ids: ReadonlySet<string>): S {
  const encounters = scene.encounters.map((e) => {
    const members = (e.members ?? []).filter((m) => !ids.has(m.entityId.id));
    if (members.length === (e.members ?? []).length) return e;
    const { victoryCondition, ...rencontre } = e;
    const cible = victoryCondition?.type === 'woundsThreshold' ? victoryCondition.targetId : undefined;
    return {
      ...rencontre,
      ...(victoryCondition && !(cible && ids.has(cible.id)) ? { victoryCondition } : {}),
      members: members.map((m) => (m.ridesEntityId && ids.has(m.ridesEntityId.id) ? { ...m, ridesEntityId: undefined } : m)),
    };
  });
  return { ...scene, entities: scene.entities.filter((e) => !ids.has(e.id)).map((e) => sansLesAbsents(e, (id) => ids.has(id))), encounters };
}

/** Position du `heroStart` de la scène (départ par défaut du groupe), ou `null` si absent. */
export function startOf(scene: Scene): Pt | null {
  const e = scene.entities.find((e) => e.kind === 'heroStart');
  if (!e) return null;
  return e.z ? { x: e.pos.x, y: e.pos.y, z: e.z } : { x: e.pos.x, y: e.pos.y };
}

/** `scene` aux sols `poses`, la dernière pose d'une case l'emportant pour son terrain, les élévations s'ajoutant ; sans pose, ses
 *  couches nues, à l'identique. Seule écriture de `SceneDeLaPartie.solsPoses`. PUR. */
export function poserLesSols<S extends Pick<SceneDeLaPartie, 'dimensions' | 'layers' | 'solsPoses'>>(scene: S, poses: readonly SolPose[]): S {
  const { solsPoses, ...nue } = scene;
  const couches = solsPoses?.couches ?? scene.layers;
  if (!poses.length) return solsPoses ? { ...nue, layers: couches } as S : scene;
  const { w, h } = scene.dimensions;
  const layers = couches.map((couche): Layer => {
    const siennes = poses.flatMap((p) => p.cases.flatMap((c) => ((c.z ?? 0) === couche.z && c.x >= 0 && c.y >= 0 && c.x < w && c.y < h ? [{ i: c.y * w + c.x, p }] : [])));
    if (!siennes.length) return couche;
    const tiles = [...couche.tiles], height = [...(couche.height ?? new Array<number>(w * h).fill(0))];
    for (const { i, p } of siennes) {
      if (p.terrain !== undefined && (p.sur === undefined || p.sur.includes(tiles[i]))) tiles[i] = p.terrain;
      height[i] += p.hauteurM ?? 0;
    }
    return { ...couche, tiles, ...(couche.height || siennes.some(({ p }) => p.hauteurM) ? { height } : {}) };
  });
  return { ...scene, layers, solsPoses: { couches, poses: [...poses] } };
}

export function tileAt(scene: Pick<Scene, 'dimensions' | 'layers'>, x: number, y: number, z = 0, cat: Catalogue = catalogueDuProcessus()): Terrain {
  if (x < 0 || y < 0 || x >= scene.dimensions.w || y >= scene.dimensions.h) return terrainHorsGrille(cat);
  // Aucun repli de tuile : le schéma exige `tiles.length === w×h` sur chaque couche (#1789), donc
  // toute case DANS la grille porte son terrain.
  return layerTiles(scene, z)[y * scene.dimensions.w + x];
}

/** Hauteur RÉELLE (mètres) de la surface de la case (x,y) sur la couche `z` : >0 surélevée, <0 en
 *  contrebas. Hors-grille ou sans tableau `height` → 0. Repli sur la 1ʳᵉ couche si `z` absent, comme
 *  `tileAt`. PORTEUSE : pilote rampe/falaise (`surfaceLink`), distance verticale et chute. */
export function heightAt(scene: Pick<Scene, 'dimensions' | 'layers'>, x: number, y: number, z = 0): number {
  if (x < 0 || y < 0 || x >= scene.dimensions.w || y >= scene.dimensions.h) return 0;
  const layer = scene.layers.find((l) => l.z === z) ?? scene.layers[0];
  return layer.height?.[y * scene.dimensions.w + x] ?? 0;
}

/** La couche `z` a-t-elle un plancher en (x,y) : une tuile présente (`estAbsent`) et non effondrée (`tileCollapsed`).
 *  PUR. */
export function plancherPresent(scene: SceneDuVolume, x: number, y: number, z: number, cat: Catalogue): boolean {
  return !estAbsent(tileAt(scene, x, y, z, cat), cat) && !tileCollapsed(scene, x, y, z);
}

/** Le plafond (m) de la case `p` : le plus bas des planchers (`plancherPresent`) posés plus haut que son sol sur toute
 *  autre couche, dans sa colonne ; `Infinity` à ciel ouvert. L'index de couche ne sert qu'au tri (`heightAt`). PUR. */
export function plafondDe(scene: SceneDuVolume, p: Pt, cat: Catalogue = catalogueDuProcessus()): number {
  const sol = heightAt(scene, p.x, p.y, p.z ?? 0);
  const dessus = scene.layers
    .filter((l) => l.z !== (p.z ?? 0) && plancherPresent(scene, p.x, p.y, l.z, cat))
    .map((l) => heightAt(scene, p.x, p.y, l.z))
    .filter((h) => h > sol);
  return Math.min(Infinity, ...dessus);
}

/** Un plancher sépare-t-il la case `bas` d'une surface de hauteur `hHaut` (m) : son plafond (`plafondDe`) n'est pas plus
 *  haut qu'elle. Seul prédicat de la séparation par un sol pour le pas, le coup et les déplacements forcés. PUR. */
export function solSepare(scene: SceneDuVolume, bas: Pt, hHaut: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  return plafondDe(scene, bas, cat) <= hHaut;
}

/**
 * HAUTEUR MÉTRIQUE d'un point de grille — LE SOCLE : la hauteur de la surface sous `p`, sur la couche
 * `p.z`. DÉCOUPLÉE de l'index de couche, qui ne sert qu'au TRI : la couche 0 porte du relief comme
 * les autres, donc une absence de `z` vaut la couche 0, JAMAIS une hauteur nulle. Les coordonnées
 * sont ARRONDIES (une position en cours de marche tombe entre deux cases ; `heightAt` indexe une
 * case entière). C'est la hauteur de la surface en mètres. PUR.
 */
export function hauteurDe(scene: Scene, p: Pt): number {
  return heightAt(scene, Math.round(p.x), Math.round(p.y), p.z ?? 0);
}

/** Le rectangle de cases où se joue la scène : sa `zoneJouable`, sinon toute la grille. Seule borne du monde jouable
 *  pour une règle de jeu ; le rendu et l'auteur lisent la grille (`dimensions`). #4392 */
export function rectJouable(scene: Pick<Scene, 'dimensions' | 'zoneJouable'>): RectDeCases {
  return scene.zoneJouable ?? { x: 0, y: 0, w: scene.dimensions.w, h: scene.dimensions.h };
}

/** La case (x,y) est-elle dans le rectangle jouable de la scène (`rectJouable`) ? */
export function dansLaZoneJouable(scene: Pick<Scene, 'dimensions' | 'zoneJouable'>, x: number, y: number): boolean {
  const r = rectJouable(scene);
  return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
}

/** Une créature peut-elle se tenir en (x,y,z) pour le JEU : sol praticable (`solPraticable`) dans la zone jouable
 *  (`dansLaZoneJouable`). Le rendu et l'auteur, qui bâtissent aussi le dehors, lisent `solPraticable`. */
export function isWalkable(scene: SceneDuVolume & Pick<Scene, 'zoneJouable'>, x: number, y: number, z = 0, swim: ReadonlySet<string> | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return solPraticable(scene, x, y, z, swim, cat) && dansLaZoneJouable(scene, x, y);
}

/** Le sol de (x,y,z) porte-t-il une créature, physiquement, sur toute la grille (zone jouable ignorée) ? Lu par le
 *  rendu et les outils d'auteur ; le jeu lit `isWalkable`. */
export function solPraticable(scene: SceneDuVolume, x: number, y: number, z = 0, swim: ReadonlySet<string> | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (z > 0 && tileCollapsed(scene, x, y, z)) return false; // passerelle effondrée → plus marchable
  if (entityBlockedAt(scene, x, y, z, cat)) return false; // empreinte multi-cases d'un décor (foot {w,h}), SA couche seulement
  // Impassabilité de la MASSE = le TERRAIN (bloc plein `mur` = walkable:false) ; le sol du TUNNEL (`pierre`)
  // reste marchable, la herse INTACTE barrant la bouche via `wallBetween`. Aucune règle « rempart » ici.
  // `swim` : terrains d'ÉLECTION du mover (op passive `offTerrainMod` — `eau` pour Aquatique/Amphibie/
  // Créature marine) ou cases (`tileKey`) qu'il TRAVERSE bien que globalement `walkable:false` (RAW « se déplace à sa pleine
  // vitesse dans l'eau ») ; absent (exploration/décor) → walkabilité de terrain nue, byte-identique.
  const t = tileAt(scene, x, y, z, cat);
  return terrainWalkable(t, cat) || (swim !== undefined && (swim.has(t) || swim.has(z ? `${x},${y},${z}` : `${x},${y}`)));
}

/** La case (x,y,z), dans la zone jouable, est-elle pleine de matière immobile : un terrain `solide` ou le corps d'une entité
 *  (`entityBlockedAt`) sur un sol marchable. DPG 34 l.255 */
export function obstacleSolide(scene: SceneDuVolume & Pick<Scene, 'zoneJouable'>, x: number, y: number, z: number, cat: Catalogue): boolean {
  if (!dansLaZoneJouable(scene, x, y)) return false;
  const t = tileAt(scene, x, y, z, cat);
  return terrainSolide(t, cat) || (terrainWalkable(t, cat) && entityBlockedAt(scene, x, y, z, cat));
}

/** Extrémités A,B (coins de GRILLE, ±0.5) de l'arête d'un segment — l'aiguillage UNIQUE N/E/`\`/`/`
 *  (SOURCE UNIQUE des extrémités d'arête pour l'iso comme pour le POV).
 *  Cardinales = les MÊMES coins que `tileEdge` (iso.ts) → un backend affine qui projette ces points
 *  retombe sur la géométrie d'arête historique ; le POV les multiplie par `mpt`. */
export function wallEnds(w: Pick<WallSeg, 'x' | 'y' | 'side'>): [Pt, Pt] {
  const { x, y } = w;
  switch (w.side) {
    case 'N': return [{ x: x - 0.5, y: y - 0.5 }, { x: x + 0.5, y: y - 0.5 }];
    case 'E': return [{ x: x + 0.5, y: y - 0.5 }, { x: x + 0.5, y: y + 0.5 }];
    case '\\': return [{ x: x - 0.5, y: y - 0.5 }, { x: x + 0.5, y: y + 0.5 }];
    default: return [{ x: x + 0.5, y: y - 0.5 }, { x: x - 0.5, y: y + 0.5 }]; // '/'
  }
}

/** La hauteur (m) d'où le segment `seg` de `scene` se dresse : la plus basse des deux cases qu'il sépare qui portent un
 *  sol sur sa couche ; sans sol de part et d'autre, le plus bas sol de sa couche ; sur une couche sans sol, sa case. Un
 *  mur contre une volée reste debout sur le sol d'en bas ; le mur du pourtour d'un étage, sur son plancher, non sur le
 *  vide d'à côté ; celui qui borde une trémie, au niveau de son étage. */
export function piedDeLArete(scene: Pick<Scene, 'dimensions' | 'layers'>, seg: Pick<WallSeg, 'x' | 'y' | 'side' | 'z'>, cat: Catalogue = catalogueDuProcessus()): number {
  const z = seg.z ?? 0;
  const solsDe = (cases: readonly Pt[]) => cases
    .filter(({ x, y }) => x >= 0 && y >= 0 && x < scene.dimensions.w && y < scene.dimensions.h && !estAbsent(tileAt(scene, x, y, z, cat), cat))
    .map(({ x, y }) => heightAt(scene, x, y, z));
  const bords = solsDe(casesDeFace(seg, 'les-deux'));
  if (bords.length) return Math.min(...bords);
  const { w, h } = scene.dimensions;
  const couche = solsDe(Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w) })));
  return couche.length ? Math.min(...couche) : heightAt(scene, seg.x, seg.y, z);
}

/** Lien vertical entre deux cases ADJACENTES (Chebyshev : cardinale OU diagonale, grille 8-connexe cf.
 *  `path.ts` NEIGHBORS ; couches possiblement différentes) : compare leurs hauteurs métriques et classe
 *  le franchissement à pied — `flat`/`ramp` marchable, `cliff` infranchissable horizontalement (on y
 *  descend en chutant, on y monte par Escalade). SOURCE UNIQUE de l'auto-connexion du relief : remplace
 *  les escaliers explicites ET la machinerie de rempart. `drop` = hauteur de `b` moins celle de `a`
 *  (>0 = `b` plus haut). Renvoie null si `a` et `b` ne sont pas adjacentes en (x,y) (distance Chebyshev ≠ 1
 *  → même case ou ≥ 2). La marchabilité du terrain/des murs reste séparée (`isWalkable`/`wallBetween`). */
export function surfaceLink(
  scene: Scene,
  a: { x: number; y: number; z?: number },
  b: { x: number; y: number; z?: number },
): { grade: Grade; drop: number } | null {
  if (chebyshev(a, b) !== 1) return null; // adjacent (cardinal ou diagonal)
  const ha = heightAt(scene, a.x, a.y, a.z ?? 0);
  const hb = heightAt(scene, b.x, b.y, b.z ?? 0);
  return { grade: gradeBetween(ha, hb), drop: hb - ha };
}

/** OÙ l'on atterrit en quittant une surface : la case d'arrivée AVEC sa couche, ou le refus nommé. */
export type Atterrissage =
  | { kind: 'surface'; to: Pt; hauteur: number }
  | { kind: 'aucune-surface' };

/**
 * SURFACE D'ATTERRISSAGE en (x,y) pour qui part de `hauteurDepart` (m) : la surface du premier plancher présent
 * (`plancherPresent`) sous le départ, si on peut s'y tenir (`isWalkable`), sinon aucune — on ne tombe pas à travers un
 * plancher (#4576). « Sous le départ » : hauteur qui ne dépasse pas le départ d'un pas (`STEP_MAX_M`), sur TOUTES les
 * couches, par hauteur MÉTRIQUE — l'index de couche ne départage qu'une égalité (cf. `hauteurDe`). Calque de la boucle
 * de couches de `path.ts::neighborsOf`. Seule réponse à « où atterrit-on ? » : chute volontaire, croisée franchie
 * (`noyau/fallMove.ts`), effondrement d'une passerelle (`collapseStructure`). Le mode `chute` exige un appui strictement
 * sous le départ. `appuiAdmissible` écarte une case avant le classement des appuis. `LDB 15 l.82`. PUR.
 */
export function surfaceDAtterrissage(
  scene: Scene, x: number, y: number, hauteurDepart: number, mode: 'pas-ou-chute' | 'chute' = 'pas-ou-chute',
  appuiAdmissible: ((appui: Pt) => boolean) | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Atterrissage {
  let best: { z: number; h: number } | null = null;
  for (const layer of scene.layers) {
    if (!plancherPresent(scene, x, y, layer.z, cat)) continue;
    const h = heightAt(scene, x, y, layer.z);
    if (mode === 'chute' ? h >= hauteurDepart : h > hauteurDepart + STEP_MAX_M) continue;
    if (appuiAdmissible && !appuiAdmissible({ x, y, z: layer.z })) continue;
    if (!best || h > best.h || (h === best.h && layer.z > best.z)) best = { z: layer.z, h };
  }
  return best && isWalkable(scene, x, y, best.z, undefined, cat) ? { kind: 'surface', to: { x, y, z: best.z }, hauteur: best.h } : { kind: 'aucune-surface' };
}

/** ARÊTE cardinale d'une case, côté MONDE (N = vers y−1, E = vers x+1…) : QUEL des quatre bords d'une
 *  case porte une chose (mur, porte, paroi de relief, wedge, pan de toit). Distinct de `Dir4`
 *  (`geometry/dir8.ts`), qui est un CAP — une direction de déplacement ou d'orientation. Même cardinal,
 *  deux concepts : on ne « tourne » pas vers une arête, on ne pose pas un mur sur un cap. */
export type CellSide = 'N' | 'E' | 'S' | 'O';

/** Mur sur ARÊTE de case. `side:'N'` = arête entre (x,y) et (x,y-1) ; `side:'E'` = arête entre (x,y)
 *  et (x+1,y). Les DIAGONALES `'\\'` (coin NO→SE) et `'/'` (coin NE→SO) tracent une cloison OBLIQUE en
 *  travers de la case (x,y) — pour les parois en éventail / courbes (purement VISUELLES : le déplacement
 *  reste orthogonal, géré par le sol / les arêtes N-E). `door` = franchissable (porte). `z` = étage. */
export type WallSide = z.infer<typeof wallSideSchema>;
export type WallSeg = z.infer<typeof wallSegSchema>;

export type WallClimb = z.infer<typeof wallClimbSchema>;
export type WallSecret = z.infer<typeof wallSecretSchema>;
/** Case(s) bordant une arête : `porteuse` `(x,y)`, `voisine` à travers `side`, ou `les-deux`. */
export type FaceDArete = z.infer<typeof faceDAreteSchema>;

/** Les cases de la FACE `face` d'une arête : `porteuse` = `(x,y)` ; `voisine` = à travers `side` (`N` →
 *  `(x,y-1)`, `E` → `(x+1,y)`) ; `les-deux` = l'une puis l'autre. Une cloison oblique (`\\`, `/`) n'a pas
 *  de voisine. PUR. */
export function casesDeFace(seg: { x: number; y: number; side: WallSide }, face: FaceDArete): { x: number; y: number }[] {
  const voisine = seg.side === 'N' ? [{ x: seg.x, y: seg.y - 1 }] : seg.side === 'E' ? [{ x: seg.x + 1, y: seg.y }] : [];
  const porteuse = [{ x: seg.x, y: seg.y }];
  return face === 'porteuse' ? porteuse : face === 'voisine' ? voisine : [...porteuse, ...voisine];
}

/** Les propriétés d'un `WallSeg` qu'un char de LÉGENDE d'arête peut ÉCRIRE (`MapSpec.wallLegend`) :
 *  la MATIÈRE mécanique (`structure`, id de `structures.json`) et/ou le LOOK pur (`appearance`, id de
 *  `structureAppearance.json`). Liste UNIQUE — parse (`noyau/monde/asciiMap`), recopie (`noyau/mapSpec`) et
 *  clé d'export (`noyau/monde/sceneToAscii`) itèrent dessus, jamais sur une énumération locale.
 *  N+1 propriété = DEUX lignes : ici, et dans `wallSegSchema` (`data/schemas/defs-scenes/scene.ts`). */
export const WALL_OVERLAY_KEYS = ['structure', 'appearance'] as const;

/** Ce qu'un char de légende d'arête écrit sur une arête — cf. `WALL_OVERLAY_KEYS`. */
export type WallOverlay = Pick<WallSeg, (typeof WALL_OVERLAY_KEYS)[number]>;

/** Les clés DÉFINIES d'un overlay, jamais une clé posée à `undefined` : `wallSegSchema` est un
 *  `z.strictObject` et une clé explicite à `undefined` ferait diverger toute comparaison structurelle. */
export function wallOverlayOf(src: WallOverlay): WallOverlay {
  const out: WallOverlay = {};
  for (const k of WALL_OVERLAY_KEYS) if (src[k] !== undefined) out[k] = src[k];
  return out;
}

/** Le segment ESCALADABLE sur l'arête (x,y,side,z), ou undefined. */
export function climbAt(scene: Pick<Scene, 'walls'>, x: number, y: number, side: WallSide, z = 0): WallSeg | undefined {
  return aretesA(scene, x, y, side, z).find((w) => !!w.climb);
}

/**
 * OÙ MÈNE L'ESCALADE du pas de `de` vers la case cardinale voisine `vers` : le segment grimpable (`climb`) de leur arête
 * (`edgeOf`) dont `de` est un bout, et l'autre bout, la case d'arrivée ; `undefined` sans un tel segment. Seule réponse
 * à cette question : l'offre (`noyau/aretes.ts`), le geste, le dessin de l'échelle et le Grimpant la lisent.
 *
 * Les deux bouts d'un segment de la couche z sont ses deux cases à sa couche ; quand l'une s'y tient (`isWalkable`) et
 * que l'autre ne s'y tient pas, celle-ci est remplacée par la case de sa colonne, à une autre couche, la plus proche du
 * sol de la première, où l'on se tient, en falaise (`gradeBetween`), sans segment fermé, ni franchissable ni grimpable,
 * sur l'arête aux couches que l'escalade gagne, sans plancher qui sépare (`solSepare`) ni sol entre les deux
 * (`plancherPresent`). Chaque sens lit le segment de la couche de son départ : le retour d'une escalade entre couches
 * peut donc mener à une autre case que celle d'où l'on vient. #6633 ; LDB 15 l.53-57 ; CRB 032 l.13. PUR.
 */
export function escaladeDuPas(
  scene: SceneDuVolume & Pick<Scene, 'zoneJouable'>,
  de: { x: number; y: number; z?: number },
  vers: { x: number; y: number },
  cat: Catalogue = catalogueDuProcessus(),
): { seg: WallSeg; arrivee: Pt } | undefined {
  const e = edgeOf(de.x, de.y, vers.x, vers.y);
  if (!e) return undefined;
  const zDe = de.z ?? 0;
  const tient = (x: number, y: number, z: number) => isWalkable(scene, x, y, z, undefined, cat);
  /** Le bout du segment de la couche `z` du côté `cible`, vu de son bout `pied` (case de l'autre côté, à la couche `z`). */
  const boutEnFace = (pied: { x: number; y: number }, cible: { x: number; y: number }, z: number): Pt => {
    const enFace = pointDeCase(cible.x, cible.y, z);
    if (!tient(pied.x, pied.y, z) || tient(cible.x, cible.y, z)) return enFace;
    const hPied = heightAt(scene, pied.x, pied.y, z);
    const arrivee = scene.layers
      .filter((l) => l.z !== z && tient(cible.x, cible.y, l.z))
      .map((l) => ({ z: l.z, h: heightAt(scene, cible.x, cible.y, l.z) }))
      .filter(({ z: zA, h }) => {
        if (gradeBetween(hPied, h) !== 'cliff') return false;
        const [bas, hBas, hHaut] = hPied < h ? [{ ...pied, z }, hPied, h] : [{ ...cible, z: zA }, h, hPied];
        if (solSepare(scene, bas, hHaut, cat)) return false;
        const gagnees = scene.layers.filter((l) => l.z !== z && (l.z - z) * (zA - l.z) >= 0);
        if (gagnees.some((l) => aretesA(scene, e.x, e.y, e.side, l.z).some((w) => !wallIsOpen(scene, w) && !w.crossable && !w.climb))) return false;
        return !scene.layers.some((l) => l.z !== z && l.z !== zA && plancherPresent(scene, cible.x, cible.y, l.z, cat)
          && heightAt(scene, cible.x, cible.y, l.z) > hBas && heightAt(scene, cible.x, cible.y, l.z) < hHaut);
      })
      .sort((a, b) => Math.abs(a.h - hPied) - Math.abs(b.h - hPied))[0];
    return arrivee ? pointDeCase(cible.x, cible.y, arrivee.z) : enFace;
  };
  const couches = [zDe, ...scene.layers.map((l) => l.z).filter((z) => z !== zDe)];
  for (const z of couches) {
    const seg = climbAt(scene, e.x, e.y, e.side, z);
    if (!seg) continue;
    if (z === zDe) return { seg, arrivee: boutEnFace(de, vers, z) };
    if ((boutEnFace(vers, de, z).z ?? 0) === zDe) return { seg, arrivee: pointDeCase(vers.x, vers.y, z) };
  }
  return undefined;
}

/** Segment ESCALADABLE du pas de `a` à la case cardinale voisine `b` qui mène à `b`, à sa couche (`escaladeDuPas`), ou
 *  undefined. PUR. */
export function climbEdgeBetween(
  scene: SceneDuVolume & Pick<Scene, 'zoneJouable'>,
  a: { x: number; y: number; z?: number },
  b: { x: number; y: number; z?: number },
  cat: Catalogue = catalogueDuProcessus(),
): WallSeg | undefined {
  const escalade = escaladeDuPas(scene, a, b, cat);
  return escalade && (escalade.arrivee.z ?? 0) === (b.z ?? 0) ? escalade.seg : undefined;
}

/** Les mètres que franchit l'escalade de `from` à `to` à travers leur arête (`climbEdgeBetween`) : l'écart de leurs sols
 *  (`heightAt`), dans les deux sens. PUR. */
export function metresDEscalade(scene: Pick<Scene, 'dimensions' | 'layers'>, from: { x: number; y: number; z?: number }, to: { x: number; y: number; z?: number }): number {
  return Math.abs(heightAt(scene, to.x, to.y, to.z ?? 0) - heightAt(scene, from.x, from.y, from.z ?? 0));
}

/** Le pied de l'escalade de `from` à `to` à travers leur arête (`climbEdgeBetween`) : celle des deux cases dont le sol
 *  (`heightAt`) est le plus bas, `from` à égalité. PUR. */
export function piedDEscalade<P extends { x: number; y: number; z?: number }>(scene: Pick<Scene, 'dimensions' | 'layers'>, from: P, to: P): P {
  return heightAt(scene, to.x, to.y, to.z ?? 0) < heightAt(scene, from.x, from.y, from.z ?? 0) ? to : from;
}

/** Clé de flag d'état d'une porte (`scene.flags`) — `true` = OUVERTE, `false` = FERMÉE (override runtime
 *  de l'état authored `closed`). Absent du flag = défaut authored (`!closed`). */
export function doorKey(x: number, y: number, side: WallSide, z = 0): string {
  return `__door_${x}_${y}_${side}_${z}`;
}

/** Une porte est-elle OUVERTE ? Flag runtime (`scene.flags[doorKey]`) prioritaire, sinon défaut authored
 *  (`!seg.closed`). Une porte ouverte ne bloque ni la vue ni le passage ; fermée, elle bloque les deux. */
export function doorIsOpen(scene: Pick<Scene, 'flags'>, seg: WallSeg): boolean {
  const f = scene.flags?.[doorKey(seg.x, seg.y, seg.side, seg.z ?? 0)];
  return f !== undefined ? f : !seg.closed;
}

/** Clé de flag d'état d'un feu du décor (`scene.flags`) : `true` = allumé, `false` = éteint, absent = allumé. */
const feuKey = (id: string): string => `__feu_${id}`;

/** Le feu du décor `id` brûle-t-il ? */
export const leFeuBrule = (scene: Pick<Scene, 'flags'>, id: string): boolean => scene.flags?.[feuKey(id)] !== false;

/** Allume ou éteint les feux du décor `ids` : une NOUVELLE Scène, la même sans rien à changer. PUR. */
export function poserLesFeux<S extends Pick<Scene, 'flags'>>(scene: S, ids: readonly string[], allume: boolean): S {
  const neufs = ids.filter((id) => leFeuBrule(scene, id) !== allume);
  return neufs.length ? { ...scene, flags: { ...scene.flags, ...Object.fromEntries(neufs.map((id) => [feuKey(id), allume])) } } : scene;
}

/** Clé de flag de RÉVÉLATION d'une porte secrète (`scene.flags`) — présent & `true` = révélée.
 *  Absent = masquée (défaut authored de `WallSeg.secret`). `EDO 58 l.241`. */
export function secretKey(x: number, y: number, side: WallSide, z = 0): string {
  return `__secret_${x}_${y}_${side}_${z}`;
}

/** Clé de flag de TENTATIVE de découverte d'une porte secrète (`scene.flags`) — présent & `true` = le
 *  Test de Perception a été tenté, une seule fois par porte (#700). Absent = jamais tentée. `EDO 58 l.241`. */
export function secretTenteKey(x: number, y: number, side: WallSide, z = 0): string {
  return `__secret_tente_${x}_${y}_${side}_${z}`;
}

/** La porte secrète de ce segment est-elle RÉVÉLÉE ? Flag runtime ; absent = masquée (false). */
export function porteRevelee(scene: Pick<Scene, 'flags'>, seg: WallSeg): boolean {
  return scene.flags?.[secretKey(seg.x, seg.y, seg.side, seg.z ?? 0)] === true;
}

/** Porte AUTHORÉE — lecture du DOCUMENT (éditeur, compilation, export), sans état runtime. Seul lecteur
 *  de `WallSeg.door` avec `secretAuteur` (garde `src/lecteurs-de-porte-guard.test.ts`) ; le JEU lit
 *  `porteEnJeu`. */
export function porteAuteur(seg: WallSeg): boolean {
  return !!seg.door;
}

/** Porte SECRÈTE authorée — lecture du DOCUMENT : sa définition (`wallSecretSchema`), ou undefined.
 *  Seul lecteur de `WallSeg.secret`. `EDO 58 l.241`. */
export function secretAuteur(seg: WallSeg): WallSecret | undefined {
  return seg.secret;
}

/** Porte secrète NON révélée : pour le JEU, l'arête n'est pas une porte (`porteEnJeu`). */
export function porteMasquee(scene: Pick<Scene, 'flags'>, seg: WallSeg): boolean {
  return !!secretAuteur(seg) && !porteRevelee(scene, seg);
}

export type Verrou = z.infer<typeof verrouSchema>;

/** Ce que tiennent fermé ses verrous : la porte d'une arête, celle du bâti, un décor. `cle` le nomme aux drapeaux de la scène. */
export interface PorteurDeVerrous { cle: string; verrous: readonly Verrou[] }

/** Verrous authorés d'une porte d'arête — lecture du DOCUMENT. Seul lecteur de `WallSeg.verrous`. */
export function verrousAuteur(seg: WallSeg): readonly Verrou[] {
  return seg.verrous ?? [];
}

/** Les verrous de la porte de cette arête. */
export const verrousDeLArete = (seg: WallSeg): PorteurDeVerrous =>
  ({ cle: idDeLaStructure(seg), verrous: verrousAuteur(seg) });

/** Les verrous d'une porte du bâti, ou d'un décor. */
export const verrousDe = (p: { id: string; verrous?: readonly Verrou[] }): PorteurDeVerrous => ({ cle: p.id, verrous: p.verrous ?? [] });

/** Clé de flag du verrou de rang `rang` : `false` = défait, absent = mis. */
export const verrouKey = (cle: string, rang: number): string => `__verrou_${cle}_${rang}`;

/** Clé de flag du seul essai d'un non spécialiste : présent & `true` = tenté. LDB 09 l.168 */
export const verrouTenteKey = (cle: string): string => `__verrou_tente_${cle}`;

/** Les verrous encore mis de `p`, à leur rang : ce qui le tient fermé, pour le geste, l'IA, l'affichage et le Sort. */
export const verrousMis = (scene: Pick<Scene, 'flags'>, p: PorteurDeVerrous): { rang: number; verrou: Verrou }[] =>
  p.verrous.flatMap((verrou, rang) => (scene.flags?.[verrouKey(p.cle, rang)] === false ? [] : [{ rang, verrou }]));

/** Défait les verrous de `p` aux rangs `rangs`, tous sans eux : une NOUVELLE Scène, la même sans rien à défaire. PUR. */
export function defaireLesVerrous<S extends Pick<Scene, 'flags'>>(scene: S, p: PorteurDeVerrous, rangs?: readonly number[]): S {
  const mis = verrousMis(scene, p).filter(({ rang }) => !rangs || rangs.includes(rang));
  return mis.length ? { ...scene, flags: { ...scene.flags, ...Object.fromEntries(mis.map(({ rang }) => [verrouKey(p.cle, rang), false])) } } : scene;
}

/** Ferme la porte de cette arête et remet ses verrous : une NOUVELLE Scène, la même sans porte. PUR. */
export function verrouillerLaPorte<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z: number): S {
  const seg = doorAt(scene, x, y, side, z);
  if (!seg) return scene;
  const { cle, verrous } = verrousDeLArete(seg);
  return { ...scene, flags: { ...scene.flags, [doorKey(x, y, side, z)]: false, ...Object.fromEntries(verrous.map((_, rang) => [verrouKey(cle, rang), true])) } };
}

/** La découverte de cette porte secrète a-t-elle été TENTÉE ? Flag runtime (`secretTenteKey`) ; absent =
 *  jamais tentée (false). */
export function porteTentee(scene: Pick<Scene, 'flags'>, seg: WallSeg): boolean {
  return scene.flags?.[secretTenteKey(seg.x, seg.y, seg.side, seg.z ?? 0)] === true;
}

/** L'arête est-elle une PORTE pour le JEU ? Porte authorée ET (non secrète OU révélée). SEUL prédicat
 *  RUNTIME de « porte ». */
export function porteEnJeu(scene: Pick<Scene, 'flags'>, seg: WallSeg): boolean {
  return porteAuteur(seg) && !porteMasquee(scene, seg);
}

/** Porte AUTHORÉE non secrète — lecture STATIQUE, sans état runtime (ancrages d'authoring dérivés du
 *  plan : une porte secrète n'y est jamais une entrée). */
export function porteNonSecrete(seg: WallSeg): boolean {
  return porteAuteur(seg) && !secretAuteur(seg);
}

/** Le segment de PORTE EN JEU sur l'arête (x,y,side,z), ou undefined (`porteEnJeu` : une porte secrète
 *  masquée n'en est pas une). */
export function doorAt(scene: Pick<Scene, 'walls' | 'flags'>, x: number, y: number, side: WallSide, z = 0): WallSeg | undefined {
  return aretesA(scene, x, y, side, z).find((w) => porteEnJeu(scene, w));
}

/** Pose l'état RÉVÉLÉ/MASQUÉ d'une porte secrète (flag runtime) — renvoie une NOUVELLE Scène. No-op
 *  (même réf) si l'arête ne porte pas de porte `secret`. PUR. */
export function setDoorRevealed<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z: number, revealed: boolean): S {
  if (!aretesA(scene, x, y, side, z).some((w) => !!secretAuteur(w))) return scene;
  return { ...scene, flags: { ...scene.flags, [secretKey(x, y, side, z)]: revealed } };
}

/** Pose la marque de TENTATIVE d'une porte secrète (flag runtime, `secretTenteKey`) — renvoie une
 *  NOUVELLE Scène. No-op (même réf) si l'arête ne porte pas de porte `secret`. PUR. */
export function setDoorTentee<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z: number, tentee: boolean): S {
  if (!aretesA(scene, x, y, side, z).some((w) => !!secretAuteur(w))) return scene;
  return { ...scene, flags: { ...scene.flags, [secretTenteKey(x, y, side, z)]: tentee } };
}

/** Pose l'état OUVERT/FERMÉ d'une porte (flag runtime) — renvoie une NOUVELLE Scène (réf changée →
 *  recompute de la vue + re-rendu). No-op (même réf) si pas de porte à cette arête. Ouverte, ses verrous sont défaits. PUR. */
export function setDoorOpen<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z: number, open: boolean): S {
  const seg = doorAt(scene, x, y, side, z);
  if (!seg) return scene;
  const posee = { ...scene, flags: { ...scene.flags, [doorKey(x, y, side, z)]: open } };
  return open ? defaireLesVerrous(posee, verrousDeLArete(seg)) : posee;
}

/** Bascule une porte (ouverte ↔ fermée). PUR (nouvelle Scène). */
export function toggleDoorIn<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z = 0): S {
  const seg = doorAt(scene, x, y, side, z);
  if (!seg) return scene;
  return setDoorOpen(scene, x, y, side, z, !doorIsOpen(scene, seg));
}

/** Clé de flag d'état d'une porte bâtie (`PorteDuBati.id`) : ce que `doorKey` est à une porte d'arête. */
const porteBatieKey = (id: string): string => `__door_${id}`;

/** La porte bâtie est-elle ouverte ? Flag runtime prioritaire, sinon son état de départ. */
export const porteBatieOuverte = (scene: Pick<Scene, 'flags'>, porte: Pick<PorteDuBati, 'id' | 'ouverteAuDepart'>): boolean =>
  scene.flags?.[porteBatieKey(porte.id)] ?? !!porte.ouverteAuDepart;

/** Bascule une porte bâtie (ouverte ↔ fermée), comme `toggleDoorIn`. PUR (nouvelle Scène). */
export function basculerLaPorteBatie<S extends Pick<Scene, 'flags'>>(scene: S, porte: Pick<PorteDuBati, 'id' | 'ouverteAuDepart' | 'verrous'>): S {
  const ouvre = !porteBatieOuverte(scene, porte);
  const posee = { ...scene, flags: { ...scene.flags, [porteBatieKey(porte.id)]: ouvre } };
  return ouvre ? defaireLesVerrous(posee, verrousDe(porte)) : posee;
}

/** `scene`, ses `portes` bâties ouvertes. PUR (nouvelle Scène). */
export const ouvrirLesPortesBaties = <S extends Pick<Scene, 'flags'>>(scene: S, portes: readonly Pick<PorteDuBati, 'id'>[]): S =>
  ({ ...scene, flags: { ...scene.flags, ...Object.fromEntries(portes.map((p) => [porteBatieKey(p.id), true])) } });

export const PREFIXE_STRUCTURE_ABATTUE = '__struct_down_';

/** Clé de flag d'état d'une structure d'arête (`scene.flags`) — présent & `true` = ABATTUE (brèche).
 *  Absent = défaut intact (une structure neuve tient ; pas de couche authored à inverser, à la différence
 *  d'une porte qui peut être `closed` au départ). */
export function structureDownKey(x: number, y: number, side: WallSide, z = 0): string {
  return `${PREFIXE_STRUCTURE_ABATTUE}${x}_${y}_${side}_${z}`;
}

/** Les crans de couvert qu'une Structure d'arête peut perdre : autant de clés de flag. AA 77 l.30, l.34 */
const CRANS_DE_COUVERT = COVER_ORDER.length - 1;
const couvertPerduKey = (x: number, y: number, side: WallSide, z: number, rang: number): string => `__struct_couvert_${x}_${y}_${side}_${z}_${rang}`;

/** Les fabriques des clés de flag d'une arête (`scene.flags`) : porte, volets, porte secrète révélée et tentée, structure abattue,
 *  crans de couvert perdus, verrous défaits et leur essai. */
export const FABRIQUES_DE_CLE_D_ARETE: readonly ((x: number, y: number, side: WallSide, z?: number) => string)[] = [
  doorKey, voletsKey, secretKey, secretTenteKey, structureDownKey,
  ...Array.from({ length: CRANS_DE_COUVERT }, (_, rang) => (x: number, y: number, side: WallSide, z = 0) => couvertPerduKey(x, y, side, z, rang)),
  (x, y, side, z) => verrouTenteKey(verrousDeLArete({ x, y, side, z }).cle),
  ...Array.from({ length: VERROUS_AU_PLUS }, (_, rang) => (x: number, y: number, side: WallSide, z?: number) => verrouKey(verrousDeLArete({ x, y, side, z }).cle, rang)),
];

/** Cette arête, à Structure ou nue, est-elle ABATTUE ? Flag runtime override ; absent = intacte (false). Une
 *  arête abattue ne bloque plus ni la vue ni le passage (la brèche est ouverte). */
export function structureIsDown(scene: Pick<Scene, 'flags'>, seg: WallSeg): boolean {
  return scene.flags?.[structureDownKey(seg.x, seg.y, seg.side, seg.z ?? 0)] === true;
}

/** Les crans de couvert que la Structure de l'arête `a` a perdus. AA 77 l.30, l.34. PUR. */
export const cransDeCouvertPerdus = ({ flags }: Pick<Scene, 'flags'>, { x, y, side, z = 0 }: Pick<WallSeg, 'x' | 'y' | 'side' | 'z'>): number =>
  Array.from({ length: CRANS_DE_COUVERT }, (_, rang) => flags?.[couvertPerduKey(x, y, side, z, rang)]).filter(Boolean).length;

/** La scène où la Structure de l'arête `a` a perdu un cran de couvert de plus, ou tous. AA 77 l.30, l.34. PUR (nouvelle Scène). */
export function perdreDuCouvert<S extends Pick<Scene, 'flags'>>(scene: S, a: Pick<WallSeg, 'x' | 'y' | 'side' | 'z'>, combien: 'unCran' | 'tout'): S {
  const { x, y, side, z = 0 } = a;
  const perdus = combien === 'tout' ? CRANS_DE_COUVERT : Math.min(CRANS_DE_COUVERT, cransDeCouvertPerdus(scene, a) + 1);
  return { ...scene, flags: { ...scene.flags, ...Object.fromEntries(Array.from({ length: perdus }, (_, rang) => [couvertPerduKey(x, y, side, z, rang), true])) } };
}

export type VictoryCondition = z.infer<typeof victoryConditionSchema>;

/** Le segment portant une STRUCTURE sur l'arête (x,y,side,z), ou undefined. */
export function structureAt(scene: Pick<Scene, 'walls'>, x: number, y: number, side: WallSide, z = 0): WallSeg | undefined {
  return aretesA(scene, x, y, side, z).find((w) => !!w.structure);
}

/** Pose l'état ABATTU/INTACT d'une arête, à Structure ou nue (flag runtime) — renvoie une NOUVELLE Scène. No-op
 *  (même réf) sans segment sur l'arête. PUR. */
export function setStructureDown<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z: number, down: boolean): S {
  if (!aretesA(scene, x, y, side, z).length) return scene;
  return { ...scene, flags: { ...scene.flags, [structureDownKey(x, y, side, z)]: down } };
}

/** `scene` où chaque Structure de `releve` a perdu ses `perdues` Blessures ; 0 : elle est intacte. AA 77 l.38-41. PUR. */
export function usurerLesStructures<S extends Pick<Scene, 'walls'>>(scene: S, releve: readonly { arete: Pick<WallSeg, 'x' | 'y' | 'side' | 'z'>; perdues: number }[]): S {
  const usure = new Map(releve.flatMap(({ arete: { x, y, side, z = 0 }, perdues }) => {
    const seg = structureAt(scene, x, y, side, z);
    return seg && (seg.blessuresPerdues ?? 0) !== perdues ? [[seg, perdues] as const] : [];
  }));
  return usure.size ? { ...scene, walls: scene.walls?.map((w) => {
    const perdues = usure.get(w), { blessuresPerdues: _avant, ...intacte } = w;
    return perdues === undefined ? w : perdues > 0 ? { ...intacte, blessuresPerdues: perdues } : intacte;
  }) } : scene;
}

export const PREFIXE_TUILE_EFFONDREE = '__tile_down_';

/** Clé de flag d'effondrement d'une TUILE d'étage (`scene.flags`) — présent & `true` = la passerelle de
 *  la case (x,y,z) s'est effondrée (z>0). Absent = intacte. Calque le patron flag des portes/structures. */
export function collapsedTileKey(x: number, y: number, z: number): string {
  return `${PREFIXE_TUILE_EFFONDREE}${x}_${y}_${z}`;
}

/** Les flags levés de la scène dont la clé commence par `prefixe`, en une chaîne (clés triées) : ses tuiles
 *  EFFONDRÉES (`PREFIXE_TUILE_EFFONDREE`), ce que la marchabilité d'étage (`isWalkable`, `tileCollapsed`) lit de
 *  `scene.flags` ; ses structures ABATTUES (`PREFIXE_STRUCTURE_ABATTUE`), ce qu'en lisent ses couronnes
 *  (`couronnesDuMonde`). */
export function signatureDesFlags(scene: Pick<Scene, 'flags'>, prefixe: string): string {
  return Object.keys(scene.flags ?? {}).filter((k) => k.startsWith(prefixe) && scene.flags![k] === true).sort().join(';');
}

/** La tuile (x,y,z) est-elle EFFONDRÉE ? (passerelle d'étage abattue après destruction de la structure
 *  qui la portait). Flag runtime ; absent = intacte (false). */
export function tileCollapsed(scene: Pick<Scene, 'flags'>, x: number, y: number, z: number): boolean {
  return scene.flags?.[collapsedTileKey(x, y, z)] === true;
}

/** Marque la tuile (x,y,z) comme EFFONDRÉE (flag runtime) — renvoie une NOUVELLE Scène (réf changée →
 *  recompute de la vue + re-rendu). PUR. */
export function setTileCollapsed<S extends Pick<Scene, 'flags'>>(scene: S, x: number, y: number, z: number): S {
  return { ...scene, flags: { ...scene.flags, [collapsedTileKey(x, y, z)]: true } };
}

/** Une arête est-elle OUVERTE (ne bloque NI passage NI vue) ? Prédicat CANONIQUE unique des deux modes
 *  d'ouverture : porte ouverte OU arête abattue. Sinon l'arête bloque (mur plein, porte fermée,
 *  porte secrète masquée, structure intacte). `wallBetween` (franchissabilité) s'y branche directement ; la TRANSPARENCE passe
 *  par `areteOcculte`, qui compose ce prédicat avec l'opacité déclarée de la Structure. */
export function wallIsOpen(scene: Pick<Scene, 'flags'>, seg: WallSeg): boolean {
  return (porteEnJeu(scene, seg) && doorIsOpen(scene, seg)) || structureIsDown(scene, seg);
}

/** Le segment `seg` porte-t-il une échelle (`climb`, LDB 15 l.55) ? */
export const estUneEchelle = (seg: WallSeg): boolean => seg.climb?.kind === 'ladder';

/** Une arête coupe-t-elle la LIGNE DE VUE ? Frère de `wallIsOpen`, et SEUL prédicat d'opacité d'arête :
 *  une arête OUVERTE (porte ouverte, structure abattue) laisse voir, et parmi celles qui TIENNENT, seules
 *  les Structures déclarées `occulte: false` (herse à barreaux, clôture d'enclos), la croisée ouverte
 *  (`croiseeOuverte`, arbitrage #1712, 2026-09-08) et l'arête qui ne porte qu'une échelle (`estUneEchelle`), sans porte, croisée ni Structure, à ciel ouvert sur ses cases (`casesDeFace`, `plafondDe`)
 *  — sous un plancher, l'échelle de trappe reste un mur (#4106), et la paroi (`climb.kind` `surface`) en est un —, dont la falaise se voit par le relief (`lineOfSight.ts`, `footprint.ts` ; #6523), laissent voir.
 *  L’opacité n’est PAS la franchissabilité : une arête non occultante reste infranchissable
 *  (`wallBetween` ne lit jamais ce prédicat — on voit à travers une herse, on ne la traverse pas). */
export function areteOcculte(scene: Pick<Scene, 'flags'> & SceneDuVolume, seg: WallSeg, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !wallIsOpen(scene, seg) && !croiseeOuverte(scene, seg) && !(estUneEchelle(seg) && !porteAuteur(seg) && !seg.window && !seg.structure && casesDeFace(seg, 'les-deux').every((c) => plafondDe(scene, { ...c, z: seg.z ?? 0 }, cat) === Infinity)) && entreeDe('structures', seg.structure, cat)?.occulte !== false;
}

/** Une arête sépare-t-elle deux combattants pour le CORPS À CORPS ? Celle qui coupe la vue (`areteOcculte`), ou celle
 *  qui tient et dont la Structure déclare `arreteLeCoup` : on la regarde à travers sans frapper par-dessus.
 *  LDB 13 l.114 ; #4105. */
export function areteSepareLeCoup(scene: Pick<Scene, 'flags'> & SceneDuVolume, seg: WallSeg, cat: Catalogue = catalogueDuProcessus()): boolean {
  return areteOcculte(scene, seg, cat) || (!wallIsOpen(scene, seg) && entreeDe('structures', seg.structure, cat)?.arreteLeCoup === true);
}

/** Clé de flag des volets d'une arête (`scene.flags`) : `true`, ouverts ; absent, clos comme au départ. */
function voletsKey(x: number, y: number, side: WallSide, z = 0): string {
  return `__volets_${x}_${y}_${side}_${z}`;
}

/** L'arête `seg` a-t-elle des volets, clos au départ (`shuttered`), qu'un geste ouvre et ferme ? MDG 56 l.168 */
export const aDesVolets = (seg: WallSeg): boolean => !!seg.window && !!seg.shuttered;

/** Croisée sans volets, ou aux volets ouverts (arbitrage #1712, 2026-09-08) ; aux volets clos, l'arête est son mur. */
export const croiseeOuverte = ({ flags }: Pick<Scene, 'flags'>, seg: WallSeg): boolean =>
  !!seg.window && (!seg.shuttered || flags?.[voletsKey(seg.x, seg.y, seg.side, seg.z)] === true);

/** Pose l'état des volets de l'arête (`aDesVolets`) : une NOUVELLE Scène, la même sans volets. PUR. */
export function poserLesVolets<S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, x: number, y: number, side: WallSide, z: number, ouverts: boolean): S {
  const seg = aretesA(scene, x, y, side, z).find(aDesVolets);
  return seg ? { ...scene, flags: { ...scene.flags, [voletsKey(seg.x, seg.y, seg.side, seg.z)]: ouverts } } : scene;
}

/** Ouvre ou ferme les volets de l'arête `seg` (`aDesVolets`). PUR (nouvelle Scène). MDG 56 l.168 */
export const basculerLesVolets = <S extends Pick<Scene, 'walls' | 'flags'>>(scene: S, seg: WallSeg): S =>
  poserLesVolets(scene, seg.x, seg.y, seg.side, seg.z ?? 0, !croiseeOuverte(scene, seg));

/** Arête (case, side N/E/S/O) → forme CANONIQUE de stockage (case, N|E) : le `S` de (x,y) est le `N` de (x,y+1), le `O`
 *  de (x,y) le `E` de (x-1,y). */
export function canonEdge(x: number, y: number, side: CellSide): { x: number; y: number; side: 'N' | 'E' } {
  if (side === 'S') return { x, y: y + 1, side: 'N' };
  if (side === 'O') return { x: x - 1, y, side: 'E' };
  return { x, y, side };
}

/** Le pas vers la case voisine à travers chaque côté d'une case. */
const PAS_DU_COTE: Readonly<Record<CellSide, Pt>> = { N: { x: 0, y: -1 }, E: { x: 1, y: 0 }, S: { x: 0, y: 1 }, O: { x: -1, y: 0 } };

/** Les deux cases que sépare l'arête (case, side N/E/S/O) : sa case, puis la voisine à travers `side`. */
export function casesDeLArete(x: number, y: number, side: CellSide): [Pt, Pt] {
  return [{ x, y }, { x: x + PAS_DU_COTE[side].x, y: y + PAS_DU_COTE[side].y }];
}

/** Le côté de la case `a` à travers lequel est sa voisine cardinale `b`, `undefined` si elles ne se touchent pas. */
export const coteVers = (a: Pt, b: Pt): CellSide | undefined =>
  (Object.keys(PAS_DU_COTE) as CellSide[]).find((c) => a.x + PAS_DU_COTE[c].x === b.x && a.y + PAS_DU_COTE[c].y === b.y);

/** Arête CANONIQUE (cellule + side N/E) séparant deux cases ADJACENTES en cardinal — null si non
 *  adjacentes. L'arête entre (x,y) et (x,y+1) est le `N` de (x,y+1) ; entre (x,y) et (x+1,y) le `E` de (x,y). */
export function edgeOf(ax: number, ay: number, bx: number, by: number): { x: number; y: number; side: 'N' | 'E' } | null {
  if (by === ay && bx === ax + 1) return { x: ax, y: ay, side: 'E' };
  if (by === ay && bx === ax - 1) return { x: bx, y: by, side: 'E' };
  if (bx === ax && by === ay + 1) return { x: bx, y: by, side: 'N' };
  if (bx === ax && by === ay - 1) return { x: ax, y: ay, side: 'N' };
  return null;
}

/** Une arête séparant deux cases adjacentes du même étage satisfait-elle `prédicat` ? Résolution
 *  d'arête PARTAGÉE par les deux questions qu'on lui pose — « barre-t-elle le pas ? » et « coupe-t-elle
 *  la vue ? » : même géométrie (cardinal seul, cf. `edgeOf`), seul le prédicat par segment diffère. */
function areteEntre(
  scene: Scene, ax: number, ay: number, bx: number, by: number, z: number,
  predicat: (seg: WallSeg) => boolean,
): boolean {
  if (!scene.walls?.length) return false;
  const e = edgeOf(ax, ay, bx, by);
  if (!e) return false;
  return aretesA(scene, e.x, e.y, e.side, z).some(predicat);
}

/** Un mur sépare-t-il deux cases adjacentes du même étage ? (bloque le passage, pas la case). Un mur
 *  plein bloque toujours ; une PORTE bloque seulement si elle est FERMÉE, une STRUCTURE seulement tant
 *  qu'elle TIENT — les deux modes d'ouverture sont réunis par `wallIsOpen`. */
export function wallBetween(scene: Scene, ax: number, ay: number, bx: number, by: number, z = 0): boolean {
  return areteEntre(scene, ax, ay, bx, by, z, (w) => !wallIsOpen(scene, w));
}

/** Une arête coupe-t-elle la LIGNE DE VUE entre deux cases adjacentes du même étage ? Pendant exact de
 *  `wallBetween` pour la VUE — même arête, même géométrie, prédicat `areteOcculte`. Les deux verdicts
 *  divergent sur une Structure déclarée `occulte: false` : elle barre le pas sans couper la vue. */
export function areteOcculteEntre(scene: Scene, ax: number, ay: number, bx: number, by: number, z = 0, cat: Catalogue = catalogueDuProcessus()): boolean {
  return areteEntre(scene, ax, ay, bx, by, z, (w) => areteOcculte(scene, w, cat));
}

/** Une arête sépare-t-elle pour le CORPS À CORPS deux cases adjacentes du même étage ? Même arête, même géométrie que
 *  `areteOcculteEntre`, prédicat `areteSepareLeCoup`. */
export function areteSepareLeCoupEntre(scene: Scene, ax: number, ay: number, bx: number, by: number, z = 0, cat: Catalogue = catalogueDuProcessus()): boolean {
  return areteEntre(scene, ax, ay, bx, by, z, (w) => areteSepareLeCoup(scene, w, cat));
}

/** Un mur d'arête (`Scene.walls`) est-il franchi par la ligne `from`→`to` ? Bloque la vue
 *  (« pas à travers les murs ») et le contact (`distanceDeContact`). Le test PAR ARÊTE est injectable
 *  (`edgeBlocks`) : le défaut interroge l'OPACITÉ de l'arête (`areteOcculte` sur l'index d'arêtes
 *  `noyau/monde/wallIndex`, O(1) par pas) — jamais sa franchissabilité : une Ligne de Vue n'a pas à savoir si
 *  l'on PASSE, et une herse à barreaux se regarde à travers sans s'ouvrir. La grille d'opacité (`regardSurLaGrille`) injecte un prédicat dont
 *  le verdict est déjà CUIT (arêtes de l'`Occ`, cuites en tableau dans la grille, même verdict). Les diagonales ne croisent pas d'arête
 *  cardinale. */
export function wallOnSight(scene: Scene, from: Pt, to: Pt, z = 0, edgeBlocks: ((ax: number, ay: number, bx: number, by: number) => boolean) | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!scene.walls?.length) return false;
  const blk = edgeBlocks ?? ((ax, ay, bx, by) => areteOcculteEntre(scene, ax, ay, bx, by, z, cat));
  // Supercover de `from` à `to`, extrémités incluses, parcouru EN PLACE : ce chemin est le plus chaud du
  // brouillard — un rayon par case vue, une case par pas — et n'a besoin d'aucun tableau ni point
  // intermédiaire matérialisé.
  const steps = chebyshev(to, from);
  let ax = from.x, ay = from.y;
  for (let i = 1; i <= steps; i++) {
    const bx = pasDuTrajet(from.x, to.x, i, steps);
    const by = pasDuTrajet(from.y, to.y, i, steps);
    const px = ax, py = ay;
    ax = bx; ay = by;
    if (px !== bx && py !== by) {
      // Pas DIAGONAL : le rayon franchit le coin partagé. Bloqué si les DEUX contournements
      // orthogonaux du coin (via (bx,py) et via (px,by)) sont murés — un mur droit bloque, mais
      // on peut « jeter un œil » au-delà de l'EXTRÉMITÉ d'un mur (un seul côté muré).
      const blocked1 = blk(px, py, bx, py) || blk(bx, py, bx, by);
      const blocked2 = blk(px, py, px, by) || blk(px, by, bx, by);
      if (blocked1 && blocked2) return true;
    } else if (blk(px, py, bx, by)) {
      return true;
    }
  }
  return false;
}

/** Tuiles de PASSERELLE marchables de la couche AU-DESSUS de l'arête (`seg.z + 1`) — la case
 *  porteuse `(seg.x,seg.y)` et sa voisine à travers l'arête (`casesDeFace` `les-deux`), prises à cette couche
 *  et filtrées sur la marchabilité du terrain (`terrainWalkable`/`tileAt`). Quand la structure portant la
 *  passerelle est abattue, ces tuiles s'effondrent (cf. `collapseStructure`). Ne renvoie QUE celles
 *  réellement praticables (la passerelle réelle) ; les arêtes obliques (`\\`,`/`) n'ont pas de voisine. */
export function parapetTilesAbove(scene: Scene, seg: { x: number; y: number; side: WallSide; z?: number }, cat: Catalogue = catalogueDuProcessus()): { x: number; y: number; z: number }[] {
  const z = (seg.z ?? 0) + 1;
  return casesDeFace(seg, 'les-deux')
    .filter((c) => terrainWalkable(tileAt(scene, c.x, c.y, z, cat), cat))
    .map((c) => ({ x: c.x, y: c.y, z }));
}

/** Le sol d'une scène neuve : une couche au terrain de la semence (`semences-de-scene.json`). */
function coucheDeSemence(w: number, h: number, terrain: Terrain): Scene['layers'] {
  return [{ z: 0, tiles: new Array<Terrain>(w * h).fill(terrain) }];
}

/** Scène neuve — pose les défauts EXPLICITES au lieu de laisser `undefined` : le contrôle d'inspecteur
 *  affiche alors la valeur RÉELLEMENT effective (2 m, horloge) au lieu d'un simple placeholder vide qui
 *  laisserait l'auteur deviner (#841 FU-A). `environment` reste absent : « non spécifié » (aucun bonus de
 *  Domaine) est une valeur légitime à part entière, pas un défaut caché.
 *  Tout ce que la scène reçoit ici vient de la SEMENCE éditable (`semences-de-scene.json`, #1716) :
 *  ce module ne choisit ni matière, ni terrain, ni échelle. `ambientLight` ABSENT de la semence
 *  vaut `auto` — la sentinelle est l’absence côté semence (champ typé `idDe('lightLevel')`), et la
 *  scène produite la porte EN CLAIR. L'`id` vient de l'appelant : l'hôte le forge
 *  unique (`idDEntropie`, `src/hote/entropie.ts`, #2817). */
export function emptyScene(id: string, w = 20, h = 15, cat: Catalogue = catalogueDuProcessus()): Scene {
  const semence = cat['semences-de-scene.json'];
  return {
    type: 'scene',
    id,
    label: 'Nouvelle scène',
    dimensions: { w, h },
    ambiance: semence.ambiance,
    metresPerTile: semence.metresPerTile,
    ambientLight: semence.ambientLight ?? 'auto',
    reliefDefaults: structuredClone(semence.reliefDefaults), // #2097
    roofDefaults: structuredClone(semence.roofDefaults), // #2097
    layers: coucheDeSemence(w, h, semence.terrain.id),
    entities: [],
    dialogues: [],
    triggers: [],
    encounters: [],
    flags: {},
  };
}

/**
 * Complète les COLLECTIONS qu'une Scène PROUVÉE peut omettre (optionnelles à `sceneSchema`, requises
 * sur `Scene`). Appelée APRÈS la porte du schéma, par `parseProject` (`projetSchema`) et
 * `parseSceneDeProjet` (`sceneSchema`) (`worldMap.ts`) : jamais un `?? []` saupoudré côté
 * consommateur. PUR — ne mute pas `s`. */
export function normalizeScene(s: Scene, cat: Catalogue = catalogueDuProcessus()): Scene {
  return {
    ...s,
    layers: s.layers ?? coucheDeSemence(s.dimensions.w, s.dimensions.h, cat['semences-de-scene.json'].terrain.id),
    entities: s.entities ?? [],
    dialogues: s.dialogues ?? [],
    triggers: s.triggers ?? [],
    encounters: s.encounters ?? [],
    flags: s.flags ?? {},
  };
}

/** Les dialogues que la scène `scene` déclare, par identifiant (`sceneSchema`, portée `dialogues`). */
export const dialoguesDeLaScene = (scene: Pick<Scene, 'dialogues'>): ReadonlyMap<string, Dialogue> =>
  new Map(scene.dialogues.map((d) => [d.id, d]));

/** `ambiance` ne distingue qu'intérieur vs extérieur (le jour/nuit vient de l'horloge). Absent → extérieur. */
export function normalizeAmbiance(a: Scene['ambiance']): 'interieur' | 'exterieur' {
  return a === 'interieur' ? 'interieur' : 'exterieur';
}

/** Scène en intérieur (éclairée — l'obscurité de l'horloge ne s'y applique pas). */
export function isIndoor(scene: Pick<Scene, 'ambiance'>): boolean {
  return normalizeAmbiance(scene.ambiance) === 'interieur';
}
