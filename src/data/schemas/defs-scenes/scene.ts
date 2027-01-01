import { nommerChamps, metaDesChamps, nommerNoeud, variante, type MetaDesChamps } from '../grammaire/meta';
/**
 * Schémas zod des formes d'une SCÈNE (`src/noyau/monde/scene.ts`) — racine de documents `src/scenes`.
 *
 * ORDRE DU SEAM : ces schémas voient la scène telle qu'elle arrive du JSON, AVANT `normalizeScene`
 * (`src/noyau/monde/scene.ts`, appelée en fin de `parseProject`). Les collections que `normalizeScene`
 * comble (`layers`/`entities`/`dialogues`/`triggers`/`encounters`/`flags`) sont donc OPTIONNELLES
 * ici, alors que le type manuscrit les déclare requises : un document ancien n'en porte pas.
 *
 * `Effect` et son `Flow` vivent dans `./effets.ts` (les 59 variantes) ; le vocabulaire feuille
 * partagé avec elles vit dans `./communs.ts`.
 *
 * Une scène est un DOCUMENT EMBARQUÉ du document de projet : elle S'ANNONCE dans la donnée
 * (`type: 'scene'`) et le schéma l'EXIGE (#1552) — même régime que le statbloc embarqué
 * (`./communs.ts` `customStatblockSchema`, `type: 'statblock'`). Son identité est NOMINALE, jamais
 * positionnelle : mesuré sur les 2 racines de `src/scenes` (4 projets, 28 scènes), 28/28 portent
 * `id` ET `label`, et le jeu résout une scène PAR ID — `sceneRegistry` (`src/noyau/monde/registreDesScenes.ts`,
 * `registerScene`), le delta d'instance persisté par `sceneId` (`SceneMutation`, `src/noyau/monde/sceneInstance.ts`),
 * l'effet `transition: { scene }` et `worldMap.places[].scene`.
 */
import { tableTotale } from '../../../lib/tableTotale';
import { z } from 'zod';
import { ambianceSchema, rectDeCasesSchema, tailleDeGrilleSchema } from '../grammaire/valeurs/plan';
import { OBJETS_DU_PROJET } from '../grammaire/valeurs/objets';
import { ouReserve } from '../grammaire/valeurs/plages';
import { qualiteDeReposSchema, roleAmbiantSchema, sujetDeNouvelleSchema, environnementDeSceneSchema } from '../grammaire/valeurs/enums';
import { integriteDuLieuSchema } from '../grammaire/integrite';
import { reposDAubergeSchema } from '../grammaire/hebergement';
import { etatMagiqueSchema } from '../grammaire/etatMagique';
import { grappinsDeRencontreSchema, MEMBRES_DE_LA_RENCONTRE, moraleDeRencontreSchema } from '../grammaire/abordage';
import { evenementDeRoundSchema } from '../grammaire/evenementDeRound';
import { arriveeSchema, campDeRencontreSchema, tenirLesObjetsSchema, tenirLesZonesSchema } from '../grammaire/objectif';
import { amateurSchema, campOuNeutreSchema, campSchema, dir8Schema, enumNomme, idDIconeSchema, settlementSchema } from '../grammaire/valeurs/enums';
import { charKeySchema } from '../grammaire/valeurs/profil';
import { cielEcritSchema } from '../grammaire/valeurs/meteo';
import { deckCoverSchema } from '../grammaire/valeurs/combat';
import { entityAppearanceSchema } from '../grammaire/valeurs/apparence';
import {
  joursDeReassortSchema,
  licencesDeGuildeSchema,
  majorationDAchatSchema,
  tauxDeRachatSchema,
} from '../defs/commerce/merchants';
import { acheteurSchema, exclusSchema, qualitesMinimalesSchema, tarifsSchema } from '../grammaire/offreDuMarchand';
import { barriereDeSceneSchema, executeesDe } from '../grammaire/mecanique/opsRecursives';
import { franchissementDeZoneSchema, lecturesDuDR, porteeDeCotisationSchema, prixSchema, refuserLesDes } from '../grammaire/mecanique/valeursDOp';
import { conditionSchema, conditionSurLaVue, ZONES_DE_LA_SCENE } from '../grammaire/mecanique/conditions';
import { testDeSceneSansVoiesSchema } from '../grammaire/mecanique/tests';
import {
  dotationDeTexteSchema,
  navalTraitRefSchema,
  objetDAuteurSchema,
  optionalSwapSchema,
  talentRefSchema,
  traitInstanceSchema,
} from '../grammaire/reference';
import {
  acteurDeSceneSchema,
  competenceChiffreeSchema,
  couvreSchema,
  customStatblockSchema,
  DIALOGUES_DE_LA_SCENE,
  offreDeTaverneSchema,
  PERSONNAGES_DE_LA_SCENE,
  PORTEES_DE_LA_SCENE,
  ptSchema,
} from './communs';
import { sceneFlowSchema } from './effets';
import { cleDArete, verrousSchema, wallSegSchema, wallSideSchema } from '../grammaire/arete';
import { entityKindSchema, kindDEntite, lumiereDePoseSchema, META_DE_PLACE, META_DE_POSE, PLACE_D_ENTITE, POSE_DU_DECOR } from '../grammaire/entiteDeScene';
import { batimentSchema, empriseEnDeuxBatiments, PORTEES_DES_BATIMENTS } from '../grammaire/batiment';
import { champsDuTerrain, LIBELLES_DU_TERRAIN, refusDesCourbes } from '../grammaire/terrain';
import { offreSchema } from '../grammaire/offre';
import { affinerAvecCatalogues, idDe, recordDIds, ref, refOuSpec, refs, type PorteeLocale } from '../grammaire/ref';
import { idDEtablissementSchema } from '../grammaire/lieu';
import {
  empriseSchema,
  fleuveSchema,
  origineDuReleveSchema,
  penteDeToitSchema,
  pontonLibreSchema,
  quaiSchema,
  typeDeBatimentSchema,
} from '../grammaire/bati';
import { porteLeMarqueur } from '../catalogue/marqueurs';
import { tirageDuGenerateurSchema } from '../grammaire/generateur';
import { champsDeChoix } from '../grammaire/choixDeCreation';
import { parcoursDe, refusDuParcours, type ParcoursDeCarriere } from '../../../engine/pnjDeCarriere';
import { texteDeLaFaute } from '../../../engine/fauteDeDonnee';
import { refusDeLaFiche } from '../../../engine/heroDeFiche';
import { ficheDeHerosSchema, partDeLaFiche, type FicheDeHerosEcrite } from '../grammaire/ficheDeHeros';
import { DECLARABLE_PAR_UN_PORTEUR, INSTANCIABLE_PAR_ID } from '../grammaire/sousListes';
import { listeCle, marquerCollection, marqueDeRecord, ouvrirPortees } from '../grammaire/collection-cle';
import { listeSansCle } from '../grammaire/liste-sans-cle';
import { proseNommee } from '../grammaire/prose';
import { NOEUDS_DU_DIALOGUE, offreDiteSchema, repriseDeDialogueSchema } from '../grammaire/repriseDeDialogue';
import { exigerLesProvenances } from '../grammaire/document';
import { provenanceDeValeurSchema } from '../grammaire/route';
import { porteurDuProfil } from '../../../engine/trappingChoices';
import { refusDesGabarits } from '../../../engine/gabaritsDeCreature';
import { barreSchema } from '../grammaire/barreDeCombat';
import { gabaritAppliqueSchema, type GabaritApplique } from '../grammaire/gabaritDeCreature';
import { munitionsRefusees } from '../../../engine/items/munitions';
import { pieceMonteeSchema } from '../grammaire/deplacement';
import { estUnAeronef } from '../../../engine/airNavigation';
import { voieDePlongee } from '../../../engine/coque';
import { capDecorAdmis } from '../props.types';
import { estUnNavireAPonts, refusDePoseDesPonts } from '../catalogue/poseDesPonts';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../catalogue/catalogue';
import { estCardinal } from '../../../geometry/dir8';
import { contourDuNiveau } from '../../../geometry/contour';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { PARTS_RELIEF } from '../materials.types';
import { pluriel } from '../../../i18n';

/** Un terrain est un id de catalogue (cf. src/noyau/monde/terrain.ts). L'intersection vide garde l'alias
 *  VISIBLE au checker (type contextuel d'un littéral) sans rien refuser à `string` (#1789). */
export type Terrain = string & {};

/** Les pièces que désignent les étages et façades des bâtiments de la scène. */
export const PIECES_DE_LA_SCENE = { collection: 'effectZones', catalogue: 'zones intérieures de la scène', retient: [{ champ: 'presentation', vaut: 'interior' }] } as const satisfies PorteeLocale;
/** Les montures de la rencontre, ses membres qui portent `mount`, que désigne la monture chevauchée d'un membre. #3606 */
export const MONTURES_DE_LA_RENCONTRE = { collection: 'members', catalogue: 'montures de la rencontre', retient: [{ champ: 'mount' }] } as const satisfies PorteeLocale;
/** Les portées locales qu'ouvre la rencontre (`encounterDefSchema`) : ses membres, chacun désigné par l'id de son
 *  personnage de la scène. */
export const PORTEES_DE_LA_RENCONTRE: readonly PorteeLocale[] = [MEMBRES_DE_LA_RENCONTRE, MONTURES_DE_LA_RENCONTRE];
/** Les points d'entrée de la scène, que désigne l'adversaire d'une rencontre. #5252 */
export const POINTS_D_ENTREE_DE_LA_SCENE = { collection: 'entryPoints', catalogue: 'points d’entrée de la scène' } as const satisfies PorteeLocale;

/** `Dir8` (`geometry/dir8.ts`) — orientation MONDE éditable, projetée au rendu. MÊME vocabulaire que le cap
 *  d'une place assise de décor (`defs/scene/props.ts`) : la const NOMMÉE de la grammaire est partagée (#1694). */
export { dir8Schema };
/** Rectangle de zone/déclencheur — `z` = étage (défaut 0). */
export const rectSchema = nommerChamps(z.strictObject({ ...rectDeCasesSchema.shape, z: z.number().optional() }), { x: { label: "abscisse" }, y: { label: "ordonnée" }, w: { label: "largeur" }, h: { label: "hauteur" }, z: { label: "étage" } });
/** Offre de couchage d'une scène/zone (`RestPlaces` sans `bord`, réservé au navire de campagne). */
export const restPlacesSchema = nommerChamps(z.strictObject({ auberge: z.boolean().optional(), maison: z.boolean().optional(), camp: z.boolean().optional() }), { auberge: { label: "auberge" }, maison: { label: "chez soi" }, camp: { label: "camp" } });

/** `AuthoredShipPoste` (`engine/types.ts`) — pièce d'artillerie MONTÉE, hydratée au spawn (`hydratePoste`, #222). MDG 54-70 */
export const authoredShipPosteSchema = nommerChamps(z.strictObject({
  ...pieceMonteeSchema.shape,
  cover: deckCoverSchema.optional(),
  /** Le premier est le chef de pièce. #5403 */
  servants: z.array(acteurDeSceneSchema).optional(),
  /** LDB 62 l.227/229 */
  chambered: z.number().optional(),
  /** MDG 54-58 / LDB 62 l.331 */
  loaded: z.boolean().optional(),
  /** LDB 62 l.333 */
  reloadProgress: z.number().optional(),
  /** L'une des munitions du coffre. MDG 57 l.45-59 */
  selectedAmmo: ref('trapping', undefined, 'ammunition').optional(),
}), { ...metaDesChamps(pieceMonteeSchema, { exigees: true }), cover: { label: "couvert" }, servants: { label: "servants" }, chambered: { label: "munitions chambrées" }, loaded: { label: "chargée" }, reloadProgress: { label: "progression de la recharge" }, selectedAmmo: { label: "munition choisie" } });

// ── Entité de scène ─────────────────────────────────────────────────────────────────────────────


/** Les PORTEURS du type d'une entité, par `kind` (#877, #1882) : une entité NOMME son type, ou elle est
 *  refusée. La PRÉSENCE se juge au parse (`superRefine` de sa branche de `sceneEntitySchema`) et dans
 *  `validateScene` ; la RÉSOLUTION, au parse, par la `ref` de chaque corps (`decor`, `CLES_DU_CORPS`). Une chaîne
 *  vide n'est pas un porteur. Un personnage porte un corps au plus (`refusDeLEntite`) ; l'exclusivité de ses autres porteurs
 *  est #1892. */
export const PORTEURS_DU_TYPE = {
  prop: { porteurs: ['decor'], entite: 'décor', nomme: 'son type au catalogue (props.json)' },
  personnage: { porteurs: ['creature', 'vehicule', 'engin', 'statblock', 'presetId', 'heros'], entite: 'personnage', nomme: 'sa fiche (bestiaire, coque, engin de siège, statbloc, preset de PNJ ou fiche de héros)' },
} as const satisfies Partial<Record<z.infer<typeof entityKindSchema>, { porteurs: readonly PorteurDuType[]; entite: string; nomme: string }>>;

/** Le corps d'un personnage, chacun désigné dans son catalogue : une créature du bestiaire (`creature`), une coque
 *  (`vehicule`), un engin de siège (`engin`, `siegeEngines`). Un personnage en porte un au plus (#2968). */
type CorpsDuPersonnage = 'creature' | 'vehicule' | 'engin';
export const CLES_DU_CORPS = ['creature', 'vehicule', 'engin'] satisfies CorpsDuPersonnage[];
/** Les profils d'auteur qu'un PNJ de carrière ne porte pas (`refusDuPnjDeCarriere`) : son profil personnalisé, son preset
 *  et sa fiche de héros. */
export const PROFILS_D_AUTEUR: readonly (string | number)[] = ['statblock', 'presetId', 'heros'];
type PorteurDuType = 'decor' | CorpsDuPersonnage | 'statblock' | 'presetId' | 'heros';

const regleDuType = (kind: string) =>
  (PORTEURS_DU_TYPE as Partial<Record<string, (typeof PORTEURS_DU_TYPE)[keyof typeof PORTEURS_DU_TYPE]>>)[kind];

/** La faute d'une entité qui ne porte AUCUN des porteurs de son `kind`, dite SANS nommer l'entité :
 *  au schéma, c'est le LIEU de la faute qui la nomme. `undefined` si elle porte un porteur, ou si son
 *  `kind` n'en exige aucun. Source unique du schéma et de `typeNonNomme`. */
export function porteurAbsent(ent: { kind: string } & Partial<Record<PorteurDuType, unknown>>): string | undefined {
  const regle = regleDuType(ent.kind);
  if (!regle || regle.porteurs.some((p: PorteurDuType) => ent[p] !== undefined && ent[p] !== '')) return undefined;
  const cles = regle.porteurs.map((p) => `« ${p} »`);
  const absence = cles.length === 1 ? `${cles[0]} absent` : `${cles.join(', ')} absents`;
  return `${absence} — un ${regle.entite} NOMME ${regle.nomme}`;
}

/** `porteurAbsent`, l'entité NOMMÉE : la faute dite hors de tout lieu (patch d'éditeur refusé, fiche
 *  absente au spawn, migration). */
export function typeNonNomme(ent: { id: string; kind: string } & Partial<Record<PorteurDuType, unknown>>): string | undefined {
  const faute = porteurAbsent(ent);
  return faute && `${regleDuType(ent.kind)!.entite} « ${ent.id} » : ${faute}`;
}

/** Une ACTION AUTHORÉE sur une instance de décor (#1687) : une offre (`offreSchema`) et ce qui n'appartient qu'à
 *  l'entité, `consume` (l'entité est retirée après) et `unique` (jouable une fois, drapeau `__action_<entId>_<id>`,
 *  absent ou `false` = REJOUABLE). */
export const actionAuthoreeSchema = nommerChamps(offreSchema.safeExtend({
  consume: z.boolean().optional(),
  unique: z.boolean().optional(),
}), { ...metaDesChamps(offreSchema, { exigees: true }), consume: { label: "consommer" }, unique: { label: "unique" } });

/** Le système d'achat et de vente d'un marchand, qui surcharge la règle `marche-mode` (LDB 59 l.15). */
const marketModeSchema = enumNomme({
  complet: 'Complet (Disponibilité + Marchandage)',
  'sans-disponibilite': 'Sans Disponibilité (tout en stock)',
  'sans-marchandage': 'Sans Marchandage (prix fixes)',
  simplifie: 'Simplifié (les deux désactivés)',
});

/** Marchand d'une entité de scène : son archétype, la colonne de Disponibilité d'un marchand hors de tout lieu
 *  (`colonneDeDisponibiliteDuMarchand`, `noyau/worldMap.ts`), son rayon (le catalogue qu'il vend à la place de celui de
 *  l'archétype, toujours en stock), et les surcharges de ses prix (`defs/commerce/merchants.ts`) et des 3 règles maison Marché
 *  (LDB 59/60). #5219 */
export const marchandDeSceneSchema = nommerChamps(z.strictObject({
  merchantArchetype: ref('merchant'),
  settlement: settlementSchema.optional(),
  rayon: refs('trapping', { sousListe: INSTANCIABLE_PAR_ID }).optional(),
  resaleRate: tauxDeRachatSchema.optional(),
  buyMarkup: majorationDAchatSchema.optional(),
  qualitesMinimales: qualitesMinimalesSchema.optional(),
  tarifs: tarifsSchema.optional(),
  exclus: exclusSchema.optional(),
  acheteur: acheteurSchema.optional(),
  restockDays: joursDeReassortSchema.optional(),
  licencesDeGuilde: licencesDeGuildeSchema.optional(),
  guild: z.boolean().optional(),
  marketMode: marketModeSchema.optional(),
  tenirComptes: z.boolean().optional(),
  portee: porteeDeCotisationSchema.optional(),
}), { merchantArchetype: { label: "archétype" , texte: { regime: "technique"} }, settlement: { label: "colonne de Disponibilité hors lieu" }, rayon: { label: 'rayon', hint: 'Les seuls objets vendus, toujours en stock, à la place du catalogue de l’archétype', texte: { regime: 'technique' } }, resaleRate: { label: "taux de revente" }, buyMarkup: { label: "majoration d’achat" }, qualitesMinimales: { label: "qualités minimales", hint: "Remplace celles de l’archétype" }, tarifs: { label: "tarifs propres", hint: "Remplace ceux de l’archétype" }, exclus: { label: "objets exclus", hint: "Remplace ceux de l’archétype", texte: { regime: "technique" } }, acheteur: { label: "ce qu’il recherche", hint: "Remplace ce que recherche l’archétype" }, restockDays: { label: "jours de réapprovisionnement" }, licencesDeGuilde: { label: 'Licences de Guilde appropriées', hint: 'Remplace les licences appropriées de l’archétype pour ce négoce' }, guild: { label: "guilde" }, marketMode: { label: "régime de marché"  }, tenirComptes: { label: "tenir les comptes" }, portee: { label: "cotisation et répartition des achats" } });

/** L'inventaire d'auteur d'un personnage : chaque objet par son id (`objetDAuteurSchema` ; une arme se tient par les
 *  sets d'armes). Il devient les objets du combattant au spawn. LDB 77 l.7, #3684 */
export const inventaireDAuteurSchema = recordDIds('trapping', objetDAuteurSchema, INSTANCIABLE_PAR_ID, { portee: OBJETS_DU_PROJET });
export type InventaireDAuteur = z.input<typeof inventaireDAuteurSchema>;
/** Les objets hors catalogue d'un personnage, chacun son texte et son nombre, comme une ligne de possession de fiche
 *  (`dotationDeTexteSchema`). MyEdO/game#5816 */
export const objetsLibresSchema = listeSansCle(z.array(dotationDeTexteSchema));
export type ObjetsLibres = z.output<typeof objetsLibresSchema>;

/** Le personnage que juge `refusDuPnjDeCarriere` : son parcours de carrière et ce qui le contredit. */
type PnjAJuger = Partial<ParcoursDeCarriere> & { statblock?: unknown; presetId?: string; creature?: { id: string }; heros?: FicheDeHerosEcrite; appearance?: { tenue?: string }; objetsLibres?: ObjetsLibres };

/** La faute d'un personnage porté à un parcours de carrière (`parcoursDe`), `undefined` s'il est admis ou n'en porte
 *  pas : un parcours part d'un profil du Bestiaire (`creature`), sans statbloc ni preset, et la carrière actuelle
 *  l'habille, sans tenue d'auteur (EDO 79 l.15) ; puis `refusDuParcours`, au porteur du profil de la créature de `cat`
 *  (`porteurDuProfil`). Des choix de carrière sans carrière sont refusés, et tout parcours d'entité à un PNJ créé façon PJ
 *  (`heros`), qui porte le sien. */
export function refusDuPnjDeCarriere(ent: PnjAJuger, cat: Catalogue): string | undefined {
  const parcours = parcoursDe(ent);
  if (!parcours) return ent.talentsDeCarriere || ent.competencesDeCarriere || ent.dotationsDeCarriere ? 'choix de carrière sans carrière' : undefined;
  if (ent.heros) return 'un PNJ créé façon PJ porte son parcours dans sa fiche (« heros.carrieres »)';
  if (ent.statblock || ent.presetId || !ent.creature) return 'un PNJ de carrière part d’un profil du Bestiaire (« creature »), sans statbloc ni preset';
  if (ent.appearance?.tenue) return 'un PNJ de carrière porte la tenue de sa carrière actuelle, sans tenue d’auteur';
  const faute = refusDuParcours(parcours, porteurDuProfil(entreeDe('creatures', ent.creature.id, cat) ?? {}, cat), cat);
  return faute && texteDeLaFaute(faute);
}

/** Un élément de `combat.optionals` d'une entité de scène (`LDB 76 l.45`) : un Trait posé, ou une note « swap » du
 *  Bestiaire, posée entière. */
export const optionalDeSceneSchema = z.union([traitInstanceSchema, optionalSwapSchema]);
export type OptionalDeScene = z.output<typeof optionalDeSceneSchema>;

/** Champs PARTAGÉS par les trois `kind` d'une entité de scène — le corps, lui, est propre à chaque branche. */
const baseDEntiteSchema = nommerChamps(z.strictObject({
  ...PLACE_D_ENTITE,
  label: z.string().optional(),
  statblock: customStatblockSchema.optional(),
  /** Id d'un preset de `narratif.presetsPnj` — FK intra-document (vérifiée par `projetSchema`). */
  presetId: z.string().optional(),
  /** L'équipage exposé. #5403 */
  equipage: z.array(acteurDeSceneSchema).optional(),
  postes: z.array(authoredShipPosteSchema).optional(),
  upgrades: listeSansCle(z.array(navalTraitRefSchema)).optional(),
  dialogueId: ref(DIALOGUES_DE_LA_SCENE).optional(),
  /** ACE 93 l.60-62 */
  amateur: amateurSchema.optional(),
  appearance: entityAppearanceSchema.optional(),
  anim: roleAmbiantSchema.optional(),
  /** Inventaire d'auteur d'un personnage. */
  inventaire: inventaireDAuteurSchema.optional(),
  /** Les objets hors catalogue d'un personnage (`objetsLibresSchema`). */
  objetsLibres: objetsLibresSchema.optional(),
  /** Parcours de carrière d'un personnage (`ParcoursDeCarriere`, `engine/pnjDeCarriere.ts`) : chaque carrière au
   *  Niveau atteint, la dernière actuelle ; les Talents choisis et les Compétences des emplacements à choix, par
   *  carrière ; les choix de dotation de la carrière actuelle. EDO 79 l.13-17 */
  carrieres: recordDIds('career', nommerNoeud(z.number().int().min(1), { nom: 'niveau' })).optional(),
  talentsDeCarriere: recordDIds('career', listeSansCle(z.array(refOuSpec('talent')))).optional(),
  competencesDeCarriere: recordDIds('career', listeSansCle(z.array(refOuSpec('skill')))).optional(),
  dotationsDeCarriere: champsDeChoix.trappingChoices,
  /** Le tirage du générateur dont un PNJ est né (`avecLePnj`, `src/noyau/generateur.ts`), ou du caractère que son auteur
   *  lui donne (`engagementDuPersonnage`, `src/noyau/creation/engagement.ts`). MyEdO/game#7489 ; MyEdO/game#7915 */
  tirage: tirageDuGenerateurSchema.optional(),
  /** L'identité sous laquelle la fiche d'un personnage tire ses dés, celle de son id sans elle : la même personne garde
   *  sa fiche d'une scène à l'autre (`fiche`, `src/noyau/monde/sceneNpc.ts`). MyEdO/game#7945 */
  individu: z.string().min(1).optional(),
  /** Source de lumière : `radiusM` = rayon en MÈTRES (même unité qu'au catalogue, #1507) ;
   *  `tone` = id d'un `lightTones` (apparence seule). */
  light: lumiereDePoseSchema.optional(),
  merchant: marchandDeSceneSchema.optional(),
  /** L'établissement du lieu que cette entité tient ou affiche : l'aborder ouvre ce qu'on y fait. MyEdO/game#7827 */
  etablissement: ref(idDEtablissementSchema).optional(),
  tavernGame: offreDeTaverneSchema.optional(),
  /** DÉCOR UTILISABLE — deux faits NOMMÉS que l'auteur pose sur CETTE instance : `assise` ouvre les
   *  places que le TYPE porte (`seatSlots` → `placesJouables`, `noyau/monde/seating.ts` — la seule capacité
   *  qui vive sur le TYPE, donc la seule qu'un opt-in d'instance ait à ouvrir), `actions` porte les
   *  gestes AUTHORÉS. Les autres capacités (dialogue, marchand, jeu de taverne) vivent DÉJÀ sur
   *  l'instance et se dérivent sans lui (`actionsDe`, `noyau/monde/usable.ts`). */
  usable: nommerChamps(z
    .strictObject({
      assise: z.literal(true).optional(),
      actions: listeCle(actionAuthoreeSchema, 'id').optional(),
    }), { assise: { label: "assise" }, actions: { label: "actions" } })
    .optional(),
  /** RÔLE combat optionnel : ce que l'auteur choisit pour CETTE personne au combat. */
  combat: nommerChamps(z
    .strictObject({
      /** OPTIONNELS choisis (`LDB 76 l.45`). */
      optionals: listeSansCle(z.array(optionalDeSceneSchema)).optional(),
      /** Sorts choisis par l'auteur (`sortsDuPnj`, `engine/sortsDuPnj.ts`). #3715 */
      spells: refs('spell').optional(),
      /** Caractéristiques aléatoires au spawn (`LDB 77 l.107`). */
      randomChars: z.boolean().optional(),
      /** Graine du tirage de `randomChars` (LDB 77 l.107). MyEdO/game#5815 */
      graineDuTirage: z.number().int().optional(),
      skills: listeSansCle(z.array(competenceChiffreeSchema)).optional(),
      /** Talents d'auteur posés par-dessus ceux du profil, à leur rang (LDB 10 l.9). MyEdO/game#5815 */
      talents: listeSansCle(z.array(talentRefSchema)).optional(),
      /** Augmentations d'auteur de chaque Caractéristique, ajoutées au profil (LDB 06 l.147). MyEdO/game#5815 */
      charAdvances: z.partialRecord(charKeySchema, z.number().int().min(1)).optional(),
      /** Gabarits de créature appliqués au profil, et leurs choix (`refusDesGabarits`). CRB 113 ; MyEdO/game#6005 */
      gabarits: listeSansCle(z.array(gabaritAppliqueSchema)).optional(),
      /** Ses emplacements rapides au début du combat (`Combatant.barre`). MyEdO/game#7796 */
      barre: barreSchema.optional(),
      /** Invisible en EXPLORATION (embuscade, coulisses) : n'apparaît qu'au combat, ou quand un effet la déplace (`moveEntity`). */
      hiddenUntilCombat: z.boolean().optional(),
    }), { optionals: { label: "options" }, spells: { label: "sorts" , texte: { regime: "technique"} }, randomChars: { label: "caractéristiques aléatoires" }, graineDuTirage: { label: "graine du tirage" }, skills: { label: "Compétences" }, talents: { label: "Talents" }, charAdvances: { label: "Augmentations de Caractéristiques" }, gabarits: { label: "gabarits de créature" }, barre: { label: "raccourcis de combat" }, hiddenUntilCombat: { label: "caché jusqu’au combat ou à son entrée en scène" } })
    .optional(),
  couvre: couvreSchema.optional(),
}), { ...META_DE_PLACE, label: { label: "libellé" , texte: { regime: "designation"} }, statblock: { label: "profil" }, presetId: { label: "profil précomposé" , texte: { regime: "technique"} }, equipage: { label: "membres d’équipage" }, postes: { label: "postes" }, upgrades: { label: "améliorations" }, dialogueId: { label: "dialogue" , texte: { regime: "technique"} }, amateur: { label: "amateur des arts", hint: "arbitrage maison (ACE 93 l.60-62) : contrepartie d’un Test de Sociabilité, lue par les jetons de Mécénat" }, appearance: { label: "apparence" }, anim: { label: "animation" , texte: { regime: "technique"} }, inventaire: { label: "inventaire" , texte: { regime: "technique"} }, objetsLibres: { label: "objets hors catalogue" }, carrieres: { label: "carrières", texte: { regime: "technique" } }, talentsDeCarriere: { label: "Talents de carrière", texte: { regime: "technique" } }, competencesDeCarriere: { label: "Compétences de carrière", texte: { regime: "technique" } }, dotationsDeCarriere: { label: "dotations de carrière", texte: { regime: "technique" } }, tirage: { label: "tirage du générateur" }, individu: { label: "identité des tirages" , texte: { regime: "technique"} }, light: { label: "lumière" }, merchant: { label: "marchand" }, etablissement: { label: "établissement tenu", texte: { regime: "technique"} }, tavernGame: { label: "jeu de taverne" }, usable: { label: "utilisable" }, combat: { label: "rôle au combat" }, couvre: { label: "entrées couvertes" , texte: { regime: "technique"} } });

/** Branche d'une entité de scène : les champs partagés, son `kind` (`kindDEntite`) et son corps. */
const brancheDEntite = <C extends z.ZodRawShape>(kind: EntityKindId, corps: C, metaDuCorps: MetaDesChamps<C>) =>
  nommerChamps(z.strictObject({ ...baseDEntiteSchema.shape, kind: kindDEntite(kind), ...corps }), { ...metaDesChamps(baseDEntiteSchema, { exigees: true }), kind: { label: "type"  }, ...metaDuCorps });

/** Branche d'un DÉCOR : celle de toute entité, sa POSE dans la case (`POSE_DU_DECOR`), ce qui le tient fermé, et
 *  l'établissement du lieu avec lequel il paraît, bâti, et disparaît, détruit (`auxBatisDuLieu`). MyEdO/game#7026 */
const brancheDuDecor = brancheDEntite('prop', { ...POSE_DU_DECOR, verrous: verrousSchema.optional(), batiAvec: ref(idDEtablissementSchema).optional() }, { ...META_DE_POSE, verrous: { label: "verrous" }, batiAvec: { label: "établissement dont il fait partie", texte: { regime: "technique"} } });

type EntityKindId = z.infer<typeof entityKindSchema>;

/** Une faute CROISÉE d'une entité de scène : le champ où elle se dit, et ce qu'elle dit. */
export interface FauteDEntite { chemin: readonly (string | number)[]; message: string }

/** Les champs de combat d'un personnage que seul le profil d'un corps ou d'un statbloc lit (`creatureToCombatant`,
 *  `statblockToCombatant`, `noyau/monde/spawn.ts`), et qu'une fiche de héros n'a pas. */
export const HORS_DE_LA_FICHE_DE_HEROS = ['optionals', 'randomChars', 'graineDuTirage', 'skills', 'talents', 'charAdvances', 'gabarits'] as const;

/** L'entité que jugent les fautes croisées (`refusDeLEntite`). */
export type EntiteAJuger = PnjAJuger & Pick<z.output<typeof baseDEntiteSchema>, 'facing'> & { altitude?: number } & { combat?: Partial<Record<(typeof HORS_DE_LA_FICHE_DE_HEROS)[number], unknown>> } & Partial<Record<CorpsDuPersonnage | 'decor', { id: string }>> & { kind: string; calage?: { x: number; y: number }; postes?: readonly Pick<z.input<typeof authoredShipPosteSchema>, 'engin' | 'munitions' | 'selectedAmmo'>[] };

/** Les fautes CROISÉES de l'entité `ent` sous `cat`, que le raffinement de sa branche de `sceneEntitySchema` dit au parse,
 *  et que l'éditeur refuse à l'écriture (`sceneAvecLEntite`) : le type NOMMÉ (`porteurAbsent`, #877, #1882) ; d'un
 *  personnage, un corps au plus, une fiche de héros seule, qu'`heroDeFiche` assemble (`refusDeLaFiche`) et sans les champs
 *  de combat qu'elle ne lit pas (`HORS_DE_LA_FICHE_DE_HEROS`), le parcours de carrière au profil de sa créature de `cat` (`refusDuPnjDeCarriere`), le
 *  cap cardinal d'un navire à ponts de `cat` (`estUnNavireAPonts`, #3772), l'altitude d'un aéronef seul (`estUnAeronef`), ou sous la surface d'un véhicule qui plonge (`voieDePlongee`), et chaque munition du coffre d'un poste que sa
 *  pièce de `cat` charge (`munitionsRefusees`) ; d'un décor, son calage dans sa case (#3731), le cap d'un décor volumique
 *  (#1680 ligne 3 : `capDecorAdmis`, le marqueur `volume` de son type sous `cat`, `porteLeMarqueur`).
 *  Source unique. */
export function refusDeLEntite(ent: EntiteAJuger, cat: Catalogue): FauteDEntite[] {
  const absence = porteurAbsent(ent);
  const fautes: FauteDEntite[] = absence ? [{ chemin: [regleDuType(ent.kind)!.porteurs[0]], message: absence }] : [];
  if (ent.kind === 'personnage') {
    const corps = CLES_DU_CORPS.filter((k) => ent[k] !== undefined);
    if (corps.length > 1) fautes.push({ chemin: [corps[1]], message: `corps EXCLUSIFS — ${corps.map((k) => `« ${k} »`).join(', ')} : un personnage en porte un au plus` });
    if (ent.heros) {
      const autres = ([...CLES_DU_CORPS, 'statblock', 'presetId'] as const).filter((k) => ent[k] !== undefined);
      if (autres.length) fautes.push({ chemin: ['heros'], message: `fiche de héros EXCLUSIVE — ${autres.map((k) => `« ${k} »`).join(', ')} : un PNJ créé façon PJ n'a ni corps, ni statbloc, ni preset` });
      const fiche = refusDeLaFiche(partDeLaFiche(ent.heros), cat);
      if (fiche) fautes.push({ chemin: ['heros'], message: texteDeLaFaute(fiche) });
      for (const k of HORS_DE_LA_FICHE_DE_HEROS) {
        if (ent.combat?.[k] !== undefined) fautes.push({ chemin: ['combat', k], message: `« combat.${k} » sans effet sur un PNJ créé façon PJ : sa fiche de héros (« heros ») porte son profil entier` });
      }
    }
    ((ent.combat?.talents ?? []) as readonly { id: string; times?: number }[]).forEach((t, rang) => {
      const maxi = entreeDe('talents', t.id, cat)?.max;
      const max = maxi !== null && typeof maxi === 'object' && 'parSpecialisation' in maxi ? maxi.parSpecialisation : maxi;
      if (typeof max === 'number' && (t.times ?? 1) > max) fautes.push({ chemin: ['combat', 'talents', rang, 'times'], message: `Talent « ${t.id} » ×${t.times} au-delà de son Maxi ${max} (LDB 10 l.18)` });
    });
    for (const message of refusDesGabarits((ent.combat?.gabarits ?? []) as readonly GabaritApplique[], ent.creature?.id, cat)) fautes.push({ chemin: ['combat', 'gabarits'], message });
    ent.objetsLibres?.forEach((l, rang) => {
      if (l.count && 'roll' in l.count) fautes.push({ chemin: ['objetsLibres', rang, 'count'], message: `objet hors catalogue « ${l.texte} » au nombre tiré aux dés : son nombre est fixé` });
    });
    const carriere = refusDuPnjDeCarriere(ent, cat);
    if (carriere) fautes.push({ chemin: ['carrieres'], message: carriere });
    if (estUnNavireAPonts(ent.vehicule?.id, cat) && ent.facing && !estCardinal(ent.facing))
      fautes.push({ chemin: ['facing'], message: `navire « ${ent.vehicule?.id} » au cap ${ent.facing} — un navire à ponts ne prend qu'un cap cardinal (N/E/S/O)` });
    if (ent.vehicule && ent.altitude && !(ent.altitude > 0 ? estUnAeronef(ent.vehicule.id, cat) : voieDePlongee(ent.vehicule.id, cat)))
      fautes.push({ chemin: ['altitude'], message: `véhicule « ${ent.vehicule.id} » à ${ent.altitude} pieds — seul un véhicule qui voyage par les airs commence en vol, seul un véhicule qui plonge commence sous la surface` });
    ent.postes?.forEach((p, rang) => {
      for (const id of munitionsRefusees(p, cat)) {
        fautes.push({ chemin: ['postes', rang, 'munitions', id], message: `munition « ${id} » que la pièce « ${p.engin.id} » ne charge pas` });
      }
      if (p.selectedAmmo && !(p.selectedAmmo.id in (p.munitions ?? {}))) fautes.push({ chemin: ['postes', rang, 'selectedAmmo'], message: `munition choisie « ${p.selectedAmmo.id} » hors du coffre du poste` });
    });
  }
  if (ent.kind === 'prop') {
    for (const axe of ['x', 'y'] as const)
      if (ent.calage && Math.abs(ent.calage[axe]) > 1) fautes.push({ chemin: ['calage', axe], message: `calage ${axe} = ${ent.calage[axe]} — de -1 à +1, la part du jeu libre du décor dans sa case` });
  }
  if (ent.kind === 'prop' && !capDecorAdmis(ent.decor !== undefined && porteLeMarqueur('prop', 'volume', ent.decor.id, cat), ent.facing)) {
    fautes.push({ chemin: ['facing'], message: `décor volumique « ${ent.decor?.id} » au cap ${ent.facing} — un décor volumique ne prend qu'un cap cardinal (N/E/S/O)` });
  }
  return fautes;
}

/** La branche d'entité `branche`, raffinée de chaque faute de `refusDeLEntite` sous le catalogue jugé, dite à son champ. */
const avecSesFautes = <S extends z.ZodType<EntiteAJuger>>(branche: S): S =>
  affinerAvecCatalogues(branche, (lire) => {
    const cat = lire.catalogueLu(
      'vehicle', 'voieDeDeplacement', 'engin', 'trapping', 'creature', 'prop', 'skill', 'talent', 'quality', 'species', 'careerLevels.json', 'reglesOptionnelles.json',
    );
    return (ent, ctx) => {
      for (const f of refusDeLEntite(ent, cat())) ctx.addIssue({ code: 'custom', path: [...f.chemin], message: f.message });
    };
  });

/** `SceneEntity` (`noyau/monde/scene.ts`). `id` = identité STABLE partagée avec le `Combatant` au spawn.
 *  Union DISCRIMINÉE par `kind` : un DÉCOR désigne son type (`decor`, #877), un personnage son corps
 *  (`CLES_DU_CORPS`, #1882, #2968). Le raffinement d'une branche dit ses fautes CROSS-CHAMP (`refusDeLEntite`). */
export const sceneEntitySchema = z.discriminatedUnion('kind', [
  brancheDEntite('heroStart', {}, {}),
  avecSesFautes(brancheDEntite('personnage', { creature: ref('creature').optional(), vehicule: ref('vehicle').optional(), engin: ref('engin').optional(), heros: ficheDeHerosSchema.optional(), mutations: refs('mutation').optional(), veilleLesMalades: z.literal(true).optional(), faction: ref('faction').optional(), important: z.literal(true).optional(), meurtSubitement: z.literal(true).optional(), nemesis: z.literal(true).optional(), station: ref('station').optional(), altitude: z.number().optional() }, { creature: { label: "créature", texte: { regime: 'technique' } }, vehicule: { label: "coque", texte: { regime: 'technique' } }, engin: { label: "engin de siège", texte: { regime: 'technique' } }, heros: { label: "fiche de héros", hint: "Un PNJ créé façon PJ : sa fiche entière, sans corps, statbloc ni preset" }, mutations: { label: "mutations", texte: { regime: 'technique' } }, veilleLesMalades: { label: "veille les malades" }, faction: { label: "faction", texte: { regime: 'technique' } }, important: { label: "PNJ important", hint: "Échappe à la Mort subite des figurants ; le vaincre donne 1 Avantage" }, meurtSubitement: { label: "Meurt de Mort subite", hint: "La Mort subite le tue au lieu de le laisser Inconscient ; sans effet sur un PNJ important" }, nemesis: { label: "némésis du groupe", hint: "Un PNJ important ; le vaincre donne 2 Avantages" }, station: { label: "station à bord", hint: "Où il se tient à bord du véhicule dont il est membre d’équipage", texte: { regime: 'technique' } }, altitude: { label: "altitude (pieds)", hint: "Hauteur de vol de l’appareil et de son équipage au début du combat ; vide ou 0 : au sol ; négative : sous la surface, pour un véhicule qui plonge" } })),
  avecSesFautes(brancheDuDecor),
]);

// ── Architecture ────────────────────────────────────────────────────────────────────────────────

/** `ArchitectureEdgeRef` — arête porteuse d'une façade/d'un ornement. */
export const architectureEdgeRefSchema = nommerChamps(z.strictObject({ x: z.number(), y: z.number(), side: wallSideSchema, z: z.number().optional() }), { x: { label: "abscisse" }, y: { label: "ordonnée" }, side: { label: "côté"  }, z: { label: "étage" } });
/** `ArchitecturePart` — empreinte nommée d'un étage. */
export const architecturePartSchema = nommerChamps(z.strictObject({ id: z.string(), foot: rectDeCasesSchema }), { id: { label: "identifiant" , texte: { regime: "technique"} }, foot: { label: "emprise" } });
/** `ArchitectureStorey` — un étage : ses parts et les zones-pièces qu'il couvre. */
export const architectureStoreySchema = nommerChamps(z.strictObject({
  id: z.string(),
  z: z.number(),
  parts: listeCle(architecturePartSchema, 'id'),
  roomZoneIds: refs(PIECES_DE_LA_SCENE),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, z: { label: "étage" }, parts: { label: "parties" }, roomZoneIds: { label: "pièces" , texte: { regime: "technique"} } });
/** Nature d'un ornement de façade : chacune nomme son décor par défaut (`VIGNETTES_D_ORNEMENT`,
 *  `noyau/monde/facades`), dont elle porte le libellé (`data/props.json`). */
export const facadeFeatureKindSchema = enumNomme({
  sign: 'Enseigne',
  belfry: 'Clocheton',
  faitage: 'Épi de faîtage',
});
/** `FacadeFeature` — ornement posé sur une arête de façade. */
export const facadeFeatureSchema = nommerChamps(z.strictObject({
  id: z.string(),
  kind: facadeFeatureKindSchema,
  edge: architectureEdgeRefSchema,
  offset: z.number().optional(),
  appearance: z.string().optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, kind: { label: "type"  }, edge: { label: "arête" }, offset: { label: "décalage" }, appearance: { label: "apparence" , texte: { regime: "technique"} } });
/** `FacadeSection` — pan de façade d'un étage. */
export const facadeSectionSchema = nommerChamps(z.strictObject({
  id: z.string(),
  z: z.number(),
  edges: z.array(architectureEdgeRefSchema),
  appearance: z.string(),
  roomZoneIds: refs(PIECES_DE_LA_SCENE).optional(),
  features: listeCle(facadeFeatureSchema, 'id').optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, z: { label: "étage" }, edges: { label: "arêtes" }, appearance: { label: "apparence" , texte: { regime: "technique"} }, roomZoneIds: { label: "pièces" , texte: { regime: "technique"} }, features: { label: "détails" } });
/** Profil de toiture d'une masse/d'une intention de toiture. */
export const roofProfileSchema = enumNomme({
  hip: 'Croupe (hip) — 4 pans',
  gable: 'Pignon (gable) — 2 pans + faîte',
  shed: 'Appentis (shed) — 1 pan',
  flat: 'Terrasse (flat) — plat',
});
/** Côté d'égout bas (OBLIGATOIRE pour `shed`, ignoré sinon) : un côté de l'emprise, ou `cour`, l'égout qui fait le
 *  tour des cours que l'emprise enclôt (appentis de cloître : faîte au bord extérieur, noues aux angles). */
export const eaveSideSchema = z.enum(['N', 'E', 'S', 'O', 'cour']);
/**
 * Matière de COUVERTURE d'une masse : `ref('material')` sur la sous-liste `roof` de `materials.json` (une
 * matière de décor ou de relief posée sur un toit n'entre pas). La FORME DE SORTIE est DÉCLARÉE `{ id: string }`
 * et non inférée (même patron que `RefASpecialisation`, `grammaire/ref.ts`) : `BuildingMass`/`RoofDefaults`
 * sont des `z.infer` LUS par l'éditeur et par la dérivation, où la matière se pose depuis une valeur de
 * `<select>` et un littéral d'authoring. Que la matière COUVRE vraiment un pan (champ `couverture`) reste un
 * sous-filtre de SCÈNE, dit par `noyau/validateScene.ts` : le domaine `roof` porte aussi le « plan » vu du
 * dessus.
 */
const couvertureSchema: z.ZodType<{ id: string }, { id: string }> = ref('material', undefined, 'roof');
/** Matière de RELIEF — `ref('material')` sur la sous-liste `relief` de `materials.json` (une couverture de
 *  toit ou une matière de décor posée sur une falaise n'entre pas), sortie élargie comme `couvertureSchema`. */
const matiereReliefSchema: z.ZodType<{ id: string }, { id: string }> = ref('material', undefined, 'relief');
/**
 * MATIÈRES DE RELIEF de la scène, UNE par PARTIE émise (#1691) : falaise, rampe, dalle de tablier,
 * pilier. Les clés sont EXACTEMENT le vocabulaire `PARTS_RELIEF` de la couche donnée — celui que
 * `noyau/monde/volume/floors.ts` pose en `MaterialRef.part`, jamais une traduction.
 *
 * Le champ est EXIGÉ sur la scène : le builder n'a AUCUN choix de matière à faire, donc aucun
 * repli à offrir — une scène qui n'en porte pas est refusée AU PARSE, nommément, plutôt que rendue
 * avec une valeur devinée. La face d'un terrain à BLOC PLEIN, elle, tient sa matière du TERRAIN
 * (`terrains.json › matiere`) : ce record ne couvre que le relief du sol lui-même.
 */
export const reliefDefaultsSchema = nommerChamps(z.strictObject(
  tableTotale(PARTS_RELIEF, () => matiereReliefSchema),
), { cliff: { label: 'falaise', texte: { regime: 'technique', usage: 'id de matière du relief' } }, ramp: { label: 'rampe', texte: { regime: 'technique', usage: 'id de matière du relief' } }, deck: { label: 'tablier', texte: { regime: 'technique', usage: 'id de matière du relief' } }, pilier: { label: 'pilier', texte: { regime: 'technique', usage: 'id de matière du relief' } } });
/** `Scene.reliefDefaults` — la matière de chaque PARTIE de relief (#1691), clés = `PARTS_RELIEF`. */
export type ReliefDefaults = z.infer<typeof reliefDefaultsSchema>;
/**
 * TOITURE PAR DÉFAUT de la scène (#1715) — les trois valeurs que la dérivation des masses LIT quand
 * ni le corps ni le TYPE de bâtiment ne les surchargent (`toitureEffective`, `noyau/sceneEdit/toitures.ts`).
 *
 * Le champ est EXIGÉ sur la scène : la dérivation n'a AUCUN choix de toiture à faire, donc aucun
 * repli à offrir — une scène qui n'en porte pas est refusée AU PARSE, nommément. Pas de `profilDuToit`
 * ici : un profil non posé se choisit par PORTÉE (`ROOF_GABLE_SPAN_MAX_M`), c'est le socle qui le
 * résout ; un `profilDuToit` de scène serait soit mort, soit une seconde vérité face à la portée.
 */
export const sceneRoofDefaultsSchema = nommerChamps(z.strictObject({
  /** Matière de COUVERTURE de dernier recours — même porte que `BuildingMass.material`. Le TYPE de
   *  bâtiment du corps (`buildings.json › roofMaterial`) et le corps lui-même passent avant. */
  material: couvertureSchema,
  /** Pente de RÉFÉRENCE en DEGRÉS : la plus RAIDE que la dérivation pose. `fittedPitchDeg`
   *  (`noyau/sceneEdit/toitures.ts`) la rabat jusqu'à ce que le comble tienne dans `riseMaxStoreys`. Bornée à
   *  `PENTE_TOIT_DEG` — la MÊME plage que celle dont `validateScene.ts` signale la sortie sur une
   *  masse matérialisée : une toiture plate ou verticale n'est pas une toiture. */
  pitchDeg: penteDeToitSchema,
  /** BORNE de comble en hauteurs d'ÉTAGE (`METRES_PER_LEVEL`) — c'est elle qui fait s'adapter la
   *  pente à la portée (#947). */
  riseMaxStoreys: z.number().int().min(1),
}), { material: { label: "matériau" , texte: { regime: "technique"} }, pitchDeg: { label: "pente en degrés" }, riseMaxStoreys: { label: "élévation maximale" } });
/** `Scene.roofDefaults` — matière, pente de référence et borne de comble de la scène (#1715). */
export type SceneRoofDefaults = z.infer<typeof sceneRoofDefaultsSchema>;
/** MASSE de bâtiment (#823, remplace `RoofSection` authoré à la main) : l'INTENTION, jamais la
 *  géométrie du toit — `noyau/monde/volume/toits.ts` DÉRIVE pans/faîte/noues/croupes par une formule
 *  UNIQUE (`hauteur(case) = hauteurÉgout + distance(case, bord de la masse) × métresParCase ×
 *  tan(pente)`), et `roomZoneIds` par intersection avec `Scene.effectZones` (plus de redistribution
 *  manuelle). `z` = étage du PLANCHER SOMMET couvert par le toit (le dessous immédiat de la masse) ;
 *  c'est la COUCHE sur laquelle se lit la cote du plancher, jamais l'altitude elle-même : l'égout vaut
 *  la cote la plus HAUTE que `heightAt` porte sous l'emprise à cet étage + `WALL_H_M` — le toit
 *  s'assoit sur le sommet des murs, qui s'assoient sur le relief de LEUR case (cf. `resolveMass`,
 *  `buildWalls`). `niveaux` = nombre de niveaux couverts DEPUIS `z`
 *  en descendant : il désigne la PLAGE d'étages que la masse coiffe (`roomZoneIds`, couverture,
 *  chevauchement), jamais une hauteur. `footprint` doit être CONTIGU (4-connexe) et
 *  coïncider EXACTEMENT avec le plancher intérieur réel à l'étage `z` — fail-fast dans `buildScene`
 *  sinon (`validateBuildingMasses`, `noyau/mapSpec.ts`), pas une redevance silencieuse.
 *
 *  Note #829 : `ArchitectureBody.masses` déclarées ici sont des SURCHARGES, plus la règle. Par défaut,
 *  `buildScene` DÉRIVE les masses manquantes depuis le plancher réel (`deriveArchitectureMasses`,
 *  `noyau/sceneEdit/toitures.ts`) — éditer un mur/une pièce fait suivre la toiture sans redéclaration. Une masse
 *  authorée ici CORRIGE la dérivation là où elle se trompe (passage couvert, appentis,
 *  cour à ne pas coiffer via `ArchitectureBody.roofExclusions`, encorbellement voulu). */
export const buildingMassSchema = nommerChamps(z.strictObject({
  id: z.string(),
  z: z.number(),
  footprint: z.array(rectDeCasesSchema),
  niveaux: z.number(),
  profilDuToit: roofProfileSchema,
  /** Pente en DEGRÉS (jamais des mètres par case — c'est cette unité qui a écrasé les toits d'un
   *  facteur deux, #825). */
  pitchDeg: z.number(),
  material: couvertureSchema,
  /** Axe de faîtage (gable/hip) — optionnel, défaut = le long axe de la masse ; OBLIGATOIRE si la
   *  masse est carrée (ambigu, fail-fast plutôt que deviner). Sans effet sur `shed`/`flat`. */
  ridge: z.enum(['x', 'y']).optional(),
  /** Côté d'égout bas — OBLIGATOIRE pour `shed` (aucun défaut deviné), ignoré sinon. */
  eaveSide: eaveSideSchema.optional(),
  /** Masse POSÉE par la dérivation (`deriveArchitectureMasses`, `noyau/sceneEdit/toitures.ts`) et non par un
   *  auteur : re-calculable à volonté — toute re-dérivation jette ces masses et les refait depuis le
   *  plan et `ArchitectureBody.roofDefaults`. Une masse SANS ce drapeau est une SURCHARGE authorée,
   *  jamais écrasée. C'est ce qui rend la dérivation IDEMPOTENTE, donc rejouable dans l'éditeur
   *  (#841) : l'intention de toiture y produit un effet immédiat sur le rendu, qui ne lit QUE les
   *  masses matérialisées. */
  derived: z.literal(true).optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, z: { label: "étage" }, footprint: { label: "empreinte" }, niveaux: { label: "niveaux" }, profilDuToit: { label: "profil"  }, pitchDeg: { label: "pente en degrés" }, material: { label: "matériau" , texte: { regime: "technique"} }, ridge: { label: "faîtage"  }, eaveSide: { label: "côté de l’égout"  }, derived: { label: "dérivé" } });
/** Intention de toiture pour les masses DÉRIVÉES d'un corps (#829) — réglée dans l'outil Architecture
 *  de l'éditeur. SURCHARGE PARTIELLE de la toiture de la SCÈNE (`Scene.roofDefaults`, #1715) : chaque
 *  champ absent se résout par `toitureEffective` (`sceneEdit/toitures.ts`) — type de bâtiment du corps puis
 *  scène pour la matière, corps puis scène pour la borne de comble ; la pente de RÉFÉRENCE, elle,
 *  reste celle de la scène (un `pitchDeg` de corps POSE une pente qui ne s'adapte jamais, il ne
 *  surcharge pas la référence) ; un profil absent se choisit par PORTÉE.
 *  Cette intention s'applique telle quelle à CHAQUE corps : le plancher réel se décompose en
 *  composantes 4-connexes, et chacune reçoit UNE masse (`deriveArchitectureMasses`, `sceneEdit/toitures.ts`),
 *  faîtage le long de sa plus grande dimension. Le profil déclaré ici PRIME sur la lecture de portée
 *  (`ROOF_GABLE_SPAN_MAX_M`) qui, à défaut, choisit entre pignon et croupe. */
export const roofDefaultsSchema = nommerChamps(z.strictObject({
  /** Profil POSÉ par l'auteur : il PRIME sur la lecture de portée. ABSENT : la portée tranche entre
   *  pignon et croupe (`ROOF_GABLE_SPAN_MAX_M`, `sceneEdit/toitures.ts`) — la scène n'en porte aucun. */
  profilDuToit: roofProfileSchema.optional(),
  /** Pente en DEGRÉS POSÉE par l'auteur : elle ne s'adapte JAMAIS à la portée. ABSENTE : la
   *  dérivation calcule la pente de CHAQUE masse par `fittedPitchDeg` (`sceneEdit/toitures.ts`) — pente de
   *  référence rabattue jusqu'à ce que le comble tienne dans `riseMaxStoreys` (#947). Bornée à
   *  `PENTE_TOIT_DEG`, la même plage que la pente de référence de la scène. */
  pitchDeg: penteDeToitSchema.optional(),
  /** Matière de COUVERTURE des masses DÉRIVÉES — même porte que `BuildingMass.material`. SURCHARGE :
   *  absente = celle du TYPE de bâtiment du corps (`buildings.json › roofMaterial`) si le corps en
   *  porte un, sinon celle de la scène (`Scene.roofDefaults.material`). */
  material: couvertureSchema.optional(),
  /** Côté d'égout bas des masses dérivées — OBLIGATOIRE dès que `profilDuToit` vaut `shed` (le côté bas
   *  d'un appentis est une intention d'AUTEUR, aucun défaut deviné ; même contrat que
   *  `BuildingMass.eaveSide`, que la dérivation recopie depuis ici). Ignoré par les autres profils. */
  eaveSide: eaveSideSchema.optional(),
  /** BORNE de comble des masses dérivées, en hauteurs d'ÉTAGE (`METRES_PER_LEVEL`) : c'est elle qui
   *  fait s'adapter la PENTE à la portée (#947) — un corps profond porte un toit plus PLAT, sa
   *  couverture ne se découpe jamais. Absente = celle de la scène (`Scene.roofDefaults`). Sans effet
   *  dès que `pitchDeg` est posé : l'intention de l'auteur passe avant la borne. */
  riseMaxStoreys: sceneRoofDefaultsSchema.shape.riseMaxStoreys.optional(),
}), { profilDuToit: { label: "profil"  }, pitchDeg: { label: "pente en degrés" }, material: { label: "matériau" , texte: { regime: "technique"} }, eaveSide: { label: "côté de l’égout"  }, riseMaxStoreys: { label: "élévation maximale" } });
/** `ArchitectureBody` — corps architectural authoré (volumes, façades, toitures). */
export const architectureBodySchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string().optional(),
  /** TYPE de bâtiment du corps (`buildings.json`) : il porte la couverture de référence du type et
   *  ses ornements d'identité (`buildingFeatures`). ABSENT =
   *  corps sans identité de bâtiment (un bourg, un hameau : plusieurs bâtiments sous UN corps) — la
   *  dérivation le coiffe, aucun ornement n'est émis. */
  style: typeDeBatimentSchema.optional(),
  storeys: listeCle(architectureStoreySchema, 'id'),
  facades: listeCle(facadeSectionSchema, 'id'),
  /** SURCHARGES (#829, cf. doc `buildingMassSchema`) — jamais l'obligation de couvrir tout le bâti à
   *  la main : la dérivation couvre le reste. */
  masses: listeCle(buildingMassSchema, 'id'),
  /** Intention des masses DÉRIVÉES (#829) — SURCHARGE de `Scene.roofDefaults`, champ par champ. */
  roofDefaults: roofDefaultsSchema.optional(),
  /** Cases à NE JAMAIS couvrir par la dérivation par défaut (cour intérieure à ciel ouvert…), par
   *  étage — surcharge NÉGATIVE (#829), symétrique des `masses` (surcharge positive). */
  roofExclusions: z.array(nommerChamps(z.strictObject({ z: z.number(), rect: rectDeCasesSchema }), { z: { label: "étage" }, rect: { label: "rectangle" } })).optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, style: { label: "style" , texte: { regime: "technique"} }, storeys: { label: "étages" }, facades: { label: "façades" }, masses: { label: "toitures" }, roofDefaults: { label: "toit par défaut" }, roofExclusions: { label: "exclusions de toit" } });
// ── Dialogue ────────────────────────────────────────────────────────────────────────────────────

/** `DialogueChoice` — `when` gate l'AFFICHAGE, `price` est débité AVANT le flow. */
export const dialogueChoiceSchema = nommerChamps(z.strictObject({
  /** Identité STABLE du choix, unique dans son nœud (`listeCle`) : c'est elle que le verbe qui choisit la réponse
   *  désigne, jamais son rang dans la liste. */
  id: z.string(),
  /** LIBELLÉ du choix — rôle libellé de l'enveloppe (`label`), pas de la prose : c'est l'étiquette
   *  du bouton que le joueur clique, et l'archive de dialogue la stocke comme telle. */
  label: z.string(),
  /** Icône d'affordance (registre `src/data/schemas/icons/`, rendue par `<Icon>` dans `DialogueBox`) — jamais
   *  un emoji collé au `label` (#290, doctrine anti-emoji). */
  icon: idDIconeSchema.optional(),
  /** Condition d'AFFICHAGE du choix (algèbre `Condition`, cf. `evalCondition`). Absente = toujours visible. */
  when: conditionSchema.optional(),
  /** Prix de l'option (service payant : auberge, péage, pot-de-vin…). Le choix est RÉPÉTABLE mais
   *  désactivé si on ne peut pas payer ; à la sélection, le montant est débité AVANT le flow. */
  price: prixSchema.optional(),
  aliment: z.literal(true).optional(),
  /** L'offre d'un établissement du lieu où se tient le groupe, que l'interlocuteur sert : la réponse en a le prix, le Test et
   *  le refus, et la prend. MyEdO/game#7827 */
  offre: offreDiteSchema.optional(),
  /** Ce que le personnage sait d'avance de la réponse, en une ligne : ce qu'elle engage, ce que coûte un échec.
   *  MyEdO/game#7827 */
  note: z.string().min(1, 'note vide.').optional(),
  /** LOGIQUE exécutée à la sélection : séquence d'effets + branches `si`/`test` (exécutée par `runFlow`). */
  flow: sceneFlowSchema.optional(),
  next: ref(NOEUDS_DU_DIALOGUE).optional(),
}).refine((choix) => !choix.aliment || choix.price !== undefined, {
  path: ['price'],
  message: 'prix requis pour un choix tarifé comme aliment.',
}).refine((choix) => !choix.offre || (choix.price === undefined && choix.flow === undefined), {
  path: ['offre'],
  message: 'une réponse qui prend une offre en a le prix et le Flow : elle n’écrit ni « price » ni « flow ».',
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, icon: { label: "icône" , texte: { regime: "technique"} }, when: { label: "condition" }, price: { label: "prix" }, offre: { label: "offre prise" }, aliment: { label: "Aliment vendu" }, note: { label: "ce qu’elle engage", texte: { regime: "designation"} }, flow: { label: "enchaînement", transparent: true }, next: { label: "nœud suivant" , texte: { regime: "technique"} } });
/** `DialogueNode` — `speakerId` = personnage de la scène dont le portrait/nom porte CE nœud. Réplique :
 *  `descRef` (verbatim) ⊕ `adapteDe` (`grammaire/prose.ts`). */
export const dialogueNodeSchema = proseNommee(nommerChamps(z.strictObject({
  id: z.string(),
  /** Un personnage de la scène courante → son PORTRAIT et son NOM (label) pour CE nœud.
   *  Permet d'alterner les interlocuteurs dans une même conversation. À défaut, l'interlocuteur de
   *  SESSION (`state.dialogue.speakerId`, posé par `interagirAvecLEntite` ou `startDialogue.speakerId`). */
  speakerId: ref(PERSONNAGES_DE_LA_SCENE).optional(),
  /** Ce qui se dit à la place de la réplique, une fois qu'on l'a entendue et qu'on y a répondu. MyEdO/game#7967 */
  relu: z.string().min(1, 'réplique vide.').optional(),
  /** L'interlocuteur raconte, après sa réplique, ce que le monde vient de faire sur ces sujets (`nouvellesDuMonde`). MyEdO/game#7917 */
  nouvelles: listeSansCle(z.array(sujetDeNouvelleSchema).min(1)).optional(),
  /** L'interlocuteur sait que cette réplique est fausse. LDB 43 l.289 */
  mensonge: z.literal(true).optional(),
  choix: listeCle(dialogueChoiceSchema, 'id'),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, speakerId: { label: "locuteur" , texte: { regime: "technique"} }, relu: { label: 'réplique déjà entendue', texte: { regime: 'designation' } }, nouvelles: { label: 'nouvelles racontées' }, mensonge: { label: 'mensonge', hint: 'L’interlocuteur sait que sa réplique est fausse' }, choix: { label: "réponses" } }), 'dialogues[].nodes[].desc');
/** `Dialogue` — arbre de nœuds, `start` le nœud d'entrée, que la première reprise vraie (`reprises`) remplace. */
export const dialogueSchema = nommerChamps(ouvrirPortees(z.strictObject({
  id: z.string(),
  start: ref(NOEUDS_DU_DIALOGUE),
  reprises: listeSansCle(z.array(repriseDeDialogueSchema).min(1)).optional(),
  nodes: listeCle(dialogueNodeSchema, 'id'),
  couvre: couvreSchema.optional(),
}), [NOEUDS_DU_DIALOGUE]), { id: { label: "identifiant" , texte: { regime: "technique"} }, start: { label: "nœud de départ" , texte: { regime: "technique"} }, reprises: { label: 'reprises', hint: 'La première dont la condition est vraie remplace le nœud de départ' }, nodes: { label: "nœuds" }, couvre: { label: "entrées couvertes" , texte: { regime: "technique"} } });

// ── Déclencheur ─────────────────────────────────────────────────────────────────────────────────

/** `Trigger` — `rect` (avec son étage `z`, #803) ET `when` en ET, évalués à l'entrée dans la zone. */
export const triggerSchema = nommerChamps(z.strictObject({
  id: z.string(),
  /** Zone du déclencheur — son étage est `rect.z` (défaut 0, rez), comme `SceneEffectZone.z` (#782) :
   *  sans lui, un trigger posé au rez se déclenche depuis/vers l'étage au-dessus (`checkTriggers`, #803). */
  rect: rectSchema,
  once: z.boolean().optional(),
  /** En combat, le camp dont un combattant qui entre dans la zone le joue ; absent, il ne joue qu'en exploration, et le camp
   *  des ennemis seul, qu'en combat (`declencheurs.ts`). MyEdO/game#5211 */
  camp: campSchema.optional(),
  /** Condition d'ENTRÉE (algèbre `Condition`, cf. `evalCondition`) — combinée en ET avec le `rect` et
   *  évaluée à l'entrée dans la zone. Absente = pas de garde (un pur événement horaire sans position =
   *  `delayedEffect`). */
  when: conditionSchema.optional(),
  /** LOGIQUE exécutée à l'entrée : séquence d'effets + branches `si`/`test` (exécutée par `runFlow`). */
  flow: sceneFlowSchema,
  couvre: couvreSchema.optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, rect: { label: "rectangle" }, once: { label: "une seule fois" }, camp: { label: 'camp qui le déclenche en combat' }, when: { label: "condition" }, flow: { label: "enchaînement", transparent: true }, couvre: { label: "entrées couvertes" , texte: { regime: "technique"} } });

// ── Rencontre ───────────────────────────────────────────────────────────────────────────────────

/** `ThreatTier` (`engine/advantagePool.ts`) — palier de Menace (`AA 84 l.51-63`). */
export const threatTierSchema = z.enum(['dangereuse', 'tresDangereuse', 'extreme']);

/** OBJECTIF de victoire d'une rencontre (#197) — AUTHORABLE en donnée, lu par `checkBattleOver`.
 *  Absent = `allEnemiesDead` (comportement HISTORIQUE, tous les scénarios existants inchangés).
 *  `destroyStructure` référence l'arête par son identifiant STABLE (x/y/side/z), le même couple que
 *  `structureIsDown`/`Combatant.structureEdge` (bélier-porte, `AA 77 l.3-11`) — la victoire se déclenche
 *  à la BRÈCHE, indépendamment du sort des combattants. `surviveRounds` : victoire posée au début du
 *  Round `rounds + 1` (le groupe a tenu N Rounds complets). `reachZone` réutilise le rectangle de zone
 *  des `Trigger`/`SceneEffectZone` (`inRect`, `combatGeometry.ts`) — aucun 2e mécanisme de zone : le premier camp dont
 *  `nombre` combattants tiennent le rectangle de son arrivée gagne, ce nombre borné à la moitié, arrondie au-dessus, de
 *  l'effectif qu'il a engagé (`butsAuSol`) ; le groupe gagne aussi quand aucun adversaire ne reste. `tenirLesZones` : à la
 *  fin du Round `auRound`, gagne le camp qui tient le plus des zones `zones`, chacune au camp qui y a le plus de
 *  combattants debout, `egalite` à égalité ; `tenirLesObjets` : de même, le camp dont les combattants debout portent le plus d'objets
 *  du scénario ; le groupe gagne aussi quand aucun adversaire ne reste (MyEdO/game#5215).
 *  `woundsThreshold` (#215) : sortie à seuil de dommage partiel — une cible à `atOrBelowPercent` % de
 *  ses Blessures de départ OU MOINS sort du combat : `targetId` désigne un membre de la rencontre
 *  (`MEMBRES_DE_LA_RENCONTRE`, son `entityId` = `Combatant.id` au spawn), et la victoire vient à son seuil OU
 *  quand aucun adversaire ne reste ; absent, CHAQUE adversaire sort ainsi, et la victoire vient quand aucun ne
 *  reste (`MDG 79 l.58`, `l.66`). Un navire amène son
 *  pavillon, une créature est repoussée. Le RAW ne chiffre AUCUN seuil de reddition ; seul précédent
 *  chiffré, le monstre marin à la moitié de ses Blessures (`MDG 79 l.58`, `l.66`).
 *  `atOrBelowPercent` reste une valeur ÉDITABLE par rencontre (AGENTS.md règle 7).
 *  `firstBlood` (#471) : DUEL JUDICIAIRE — « le premier sang est la première attaque qui cause une
 *  perte de plus de 3 Blessures […] ; un adversaire est incapable de continuer lorsqu'il est réduit
 *  à 0 Blessure » (`NADJ 21 l.125-127`) — les DEUX fins restent actives en parallèle, la seconde étant
 *  la fin standard (0 Blessure, `isOutOfAction`) déjà couverte hors `VictoryCondition`. `seuil`
 *  reste ÉDITABLE (défaut 3, seule valeur chiffrée par le RAW) — sévérité de la charge, AGENTS.md
 *  règle 7. Testé PAR-COUP (`resolveFirstBlood`, combat/finDeCombat.ts) — pas un seuil cumulatif comme
 *  `woundsThreshold`. */
export const victoryConditionSchema = z.discriminatedUnion('type', [
  variante('Tous les ennemis hors d’action', nommerChamps(z.strictObject({ type: z.literal('allEnemiesDead') }), { type: { label: "type"  } })),
  variante('Détruire une structure', nommerChamps(z.strictObject({ type: z.literal('destroyStructure'), edge: architectureEdgeRefSchema }), { type: { label: "type"  }, edge: { label: "arête" } })),
  variante('Survivre N Rounds', nommerChamps(z.strictObject({ type: z.literal('surviveRounds'), rounds: z.number().int().min(1) }), { type: { label: "type"  }, rounds: { label: "Rounds" } })),
  variante('Atteindre une zone', nommerChamps(z.strictObject({
    type: z.literal('reachZone'),
    arrivees: listeCle(arriveeSchema, { nom: 'camp de l’arrivée', de: (a) => a.camp }),
  }), { type: { label: "type"  }, arrivees: { label: "arrivées" } })),
  tenirLesZonesSchema,
  tenirLesObjetsSchema,
  /** Sortie à seuil de dommage partiel (#215) — `targetId` parmi les membres de la rencontre, absent = chaque adversaire. */
  variante('Sortie à seuil de dommage', nommerChamps(z.strictObject({ type: z.literal('woundsThreshold'), targetId: ref(MEMBRES_DE_LA_RENCONTRE).optional(), atOrBelowPercent: z.number().min(0).max(100) }), { type: { label: "type"  }, targetId: { label: "cible" , texte: { regime: "technique"} }, atOrBelowPercent: { label: "seuil en pourcentage" } })),
  /** Duel judiciaire (`NADJ 21 l.125-127`) — `seuil` ÉDITABLE, défaut 3. */
  variante('Duel judiciaire — premier sang', nommerChamps(z.strictObject({ type: z.literal('firstBlood'), seuil: z.number().int().nonnegative().optional() }), { type: { label: "type"  }, seuil: { label: "seuil" } })),
]);

/** Membre d'une rencontre : RÉFÉRENCE une `SceneEntity` (kind 'personnage') de la scène — c'est
 *  ELLE qui porte le profil (ref/statblock/apparence/arme/label/facing/combat). Le membre n'ajoute
 *  que le contexte propre à CETTE rencontre (camp, monture). */
export const encounterMemberSchema = nommerChamps(z.strictObject({
  /** La `SceneEntity` enrôlée. */
  entityId: ref(PERSONNAGES_DE_LA_SCENE),
  /** Camp où il se bat ; absent : `ennemis`. MyEdO/game#5210 */
  camp: campOuNeutreSchema.optional(),
  /** Coque qui représente le navire de campagne dans cette rencontre. */
  navireDeCampagne: z.boolean().optional(),
  /** PNJ du groupe piloté par l'IA (`Combatant.aiControlled`) : un allié qui AGIT SEUL (défenseur de siège,
   *  équipage d'une pièce…) au lieu d'être contrôlé par le joueur. Sans effet sur un membre d'un autre camp. */
  ai: z.boolean().optional(),
  /** Combat monté (`LDB 14`) : cet acteur est une MONTURE rideable (peut être enfourché). */
  mount: z.boolean().optional(),
  /** La monture chevauchée au spawn (pré-monté), parmi les montures de la rencontre. */
  ridesEntityId: ref(MONTURES_DE_LA_RENCONTRE).optional(),
  /** Ce que le membre subit à l'ouverture de la rencontre (`applyOps`) : ses Blessures déjà perdues, ses États. EDO 14 l.17 ; EDO 16 l.9 ; EDO 19 l.33-54 */
  ops: executeesDe().optional(),
}).superRefine((m, ctx) => {
  refuserLesDes(m.ops, ctx, 'ops');
  for (const n of lecturesDuDR(m.ops)) ctx.addIssue({ code: 'custom', path: ['ops'], message: `participant « ${m.entityId.id} » : aucun Test ne lui donne ce DR, écrire une valeur fixe à la place de ${JSON.stringify(n)}.` });
}), { entityId: { label: "entité" , texte: { regime: "technique"} }, camp: { label: "camp"  }, navireDeCampagne: { label: "navire de campagne" }, ai: { label: "intelligence artificielle" }, mount: { label: "monture" }, ridesEntityId: { label: "monture" , texte: { regime: "technique"} }, ops: { label: "à l’ouverture" } });

/** `EncounterDef` — les circonstances d'Avantage initial (`AA 84 l.51-63`) et la fin de combat. */
export const encounterDefSchema = nommerChamps(ouvrirPortees(z.strictObject({
  id: z.string(),
  /** Membres référençant des entités de la scène (peuplés par l'éditeur, ou à l'authoring via
   *  `buildEncounter`). SOURCE UNIQUE lue par le runtime — chaque membre pointe une `SceneEntity`
   *  'personnage' qui porte tout le profil (ref/statblock/apparence/arme/`combat.hiddenUntilCombat`). */
  members: listeCle(encounterMemberSchema, { nom: 'entityId', de: (m) => m.entityId.id }).optional(),
  /** Scène/flag déclenché à la victoire — Flow (UN seul format avec `Trigger.flow`/`DialogueChoice.flow`).
   *  Aplati en `Effect[]` par `finishVictory` (la déférence transition/dialogue + la mesure de récompense
   *  restent sur la séquence plate). */
  onVictory: sceneFlowSchema.optional(),
  /** Ce qui se joue quand le groupe quitte le terrain battu ou en fuite, son écran d'issue fermé (`issueDeCombat.quitterLeTerrain`). MyEdO/game#687 */
  onDefeat: sceneFlowSchema.optional(),
  /** Ce que joue l'ouverture d'un Round (`declencheurs.jouerLesEvenementsDuRound`). MyEdO/game#5211 */
  auRound: listeSansCle(z.array(evenementDeRoundSchema)).optional(),
  /** Objectif de victoire (#197). Absent = `allEnemiesDead` (défaut historique). */
  victoryCondition: victoryConditionSchema.optional(),
  /** Surprise (`LDB 13 l.52-81`) : camp pris en EMBUSCADE au début du combat. Les combattants de ce camp
   *  font un Test opposé de Perception vs la meilleure Discrétion des embusqueurs ; les vaincus gagnent
   *  l'État `Surpris`. Absent = personne n'est surpris. */
  surprise: campSchema.optional(),
  /** Le camp embusqueur ; absent, l'adversaire du camp surpris, à deux camps. LDB 13 l.51, l.67 ; MyEdO/game#5210 */
  embuscade: campSchema.optional(),
  /** Ce qu'un camp a en propre dans cette rencontre. MyEdO/game#5210 */
  camps: listeCle(campDeRencontreSchema, { nom: 'camp', de: (c) => c.camp }).optional(),
  /** Avantage initial — Manœuvrabilité (`AA 84 l.51-63`) : le camp indiqué possède un avantage de
   *  mouvement au début du combat (monté, terrain arboricole/aérien favorable…) → +2 à sa réserve
   *  d'Avantage en mode « Avantage de groupe » (`startAdvantagePools`). Absent = pas de circonstance. */
  maneuverability: campSchema.optional(),
  /** Avantage initial — Menace (`AA 84 l.51-63`) : le camp `camp` représente une menace notoire pour
   *  l'autre camp (`tier` : dangereuse +1, très dangereuse +3, extrême +5) → crédite sa réserve
   *  d'Avantage en mode groupe. Absent = pas de circonstance. */
  threat: nommerChamps(z.strictObject({ camp: campSchema, tier: threatTierSchema }), { camp: { label: "camp"  }, tier: { label: "niveau"  } }).optional(),
  /** Avantage initial — Terrain (`AA 84 l.51-63`) : le camp `camp` tient une position avantageuse
   *  (fortification/couvert léger/hauteur → +1 ; `heavy` : couvert lourd/position décisive type pont
   *  → +2) → crédite sa réserve d'Avantage en mode groupe. Absent = pas de circonstance. */
  terrain: nommerChamps(z.strictObject({ camp: campSchema, heavy: z.boolean().optional() }), { camp: { label: "camp"  }, heavy: { label: "lourd" } }).optional(),
  /** Restriction d'armes à DISTANCE (#471) — Duel judiciaire (`NADJ 21 l.131`) : « les parties concernées
   *  […] ont normalement le libre choix des armes bien que la plupart des lois locales interdisent de
   *  faire appel à des projectiles. » DÉFAUT SÉMANTIQUE (#471 défaut 1) : « la plupart » = interdit PAR
   *  DÉFAUT quand `victoryCondition.type === 'firstBlood'` — champ ABSENT sur un duel = armes à distance
   *  INTERDITES ; l'auteur DÉROGE explicitement en posant `banRanged: false` (« pas toutes »). Champ
   *  SÉPARÉ de `victoryCondition` (une variante locale peut l'imposer à une rencontre qui n'est pas un
   *  `firstBlood`, valeur explicite `true`). Hors `firstBlood`, champ absent = armes à distance autorisées
   *  (défaut historique). Défaut résolu par `banRangedActive` (SEUL point), consommé par
   *  `resolveAttack`/`firedAttackBlock` (joueur ET IA). */
  banRanged: z.boolean().optional(),
  /** Rencontre de SIÈGE — #1680, commentaire 5546039260 du 2026-09-04 : « Structures ciblables en
   *  siège seul », puis, à la question de ce qui fait d'un combat un siège, « Un drapeau de RENCONTRE,
   *  éditable ». Le camp ASSAILLANT, face à l'autre des deux premiers, qui défend : les STRUCTURES destructibles
   *  de la scène (porte, mur) entrent dans le choix de cible de son IA et de tout camp qui combat le défenseur (`assautDuCamp`). Absent = pas de siège, AUCUNE dérivation depuis un autre champ (une
   *  rencontre `victoryCondition: destroyStructure` ne l'active pas d'elle-même). Résolu par
   *  `assiege` (SEUL point), consommé par `buildAiInput`. Le champ ne change ni les dégâts ni l'immunité
   *  (`structureImmune`), ni le ciblage JOUEUR. HOMONYMES sans rapport : `siegesRequis` (sièges de
   *  coop, `noyau/netOwnership.ts`), le décor `siege` (fauteuil), l'Atout d'arme `siege`
   *  (`ADE II 29 l.183`). MyEdO/game#7566 */
  siege: campSchema.optional(),
  /** Le meneur du groupe s'y bat seul, ses compagnons regardent. EDO 44 l.21 ; NADJ 21 l.125 */
  seulMeneur: z.literal(true).optional(),
  /** Chacun y retient ses coups, sans tir (`BattleState.coupsRetenus`). LDB 18 l.30 */
  rixe: z.literal(true).optional(),
  couvre: couvreSchema.optional(),
  /** LDB 75 l.7 ; MyEdO/game#5222 */
  dangereuse: z.literal(true).optional(),
  /** Les possessions des adversaires hors de combat restés sur le terrain vont au butin de la victoire
   *  (`butinDesVaincus`). #5201 § 7 */
  butinDesVaincus: z.literal(true).optional(),
  /** Le point d'entrée où se déploie un camp adverse que le lancement nomme : une compagnie de héros, la garde d'un site ou
   *  une bande tirée au hasard (`src/noyau/bandeDeRencontre.ts`). #5252, D3 de #5199 ; #7442 ; #7502 */
  adversaire: ref(POINTS_D_ENTREE_DE_LA_SCENE).optional(),
  /** Le point d'entrée où se déploie le camp du groupe, absent : où il se tient. MyEdO/game#7566 */
  depart: ref(POINTS_D_ENTREE_DE_LA_SCENE).optional(),
  /** MSRC 43 l.68-70 */
  grappins: z.array(grappinsDeRencontreSchema).optional(),
  /** MSRC 43 l.72-74 */
  deroute: moraleDeRencontreSchema.optional(),
}).superRefine((r, ctx) => {
  const tiers = [...(r.members ?? []).map((m) => m.camp), ...(r.camps ?? []).map((c) => c.camp)].some((camp) => camp && camp !== 'groupe' && camp !== 'ennemis' && camp !== 'neutre');
  if (r.surprise && !r.embuscade && tiers) ctx.addIssue({ code: 'custom', path: ['embuscade'], message: 'à plus de deux camps, le camp embusqueur se nomme' });
  if (r.embuscade && r.embuscade === r.surprise) ctx.addIssue({ code: 'custom', path: ['embuscade'], message: 'un camp ne se surprend pas lui-même' });
}), PORTEES_DE_LA_RENCONTRE), { id: { label: "identifiant" , texte: { regime: "technique"} }, members: { label: "participants" }, onVictory: { label: "à la victoire" }, onDefeat: { label: 'sans la victoire du groupe' }, auRound: { label: 'à l’ouverture d’un Round' }, victoryCondition: { label: "condition de victoire" }, surprise: { label: "surprise"  }, embuscade: { label: 'camp embusqueur' }, camps: { label: 'camps' }, maneuverability: { label: "manœuvrabilité"  }, threat: { label: "menace" }, terrain: { label: "terrain" }, banRanged: { label: "interdire le tir" }, siege: { label: "camp qui donne l’assaut" }, seulMeneur: { label: 'le meneur seul' }, rixe: { label: 'rixe à coups retenus' }, couvre: { label: "entrées couvertes" , texte: { regime: "technique"} }, dangereuse: { label: "dangereuse" }, butinDesVaincus: { label: "butin des vaincus" }, adversaire: { label: "adversaire" }, depart: { label: "départ du groupe" }, grappins: { label: "lignes de grappin" }, deroute: { label: "morale de la rencontre" } });

// ── Couches, zones, murs ────────────────────────────────────────────────────────────────────────

/** LDB 15 l.12. */
export const layerSchema = nommerChamps(z.strictObject({
  z: z.number(),
  /** Ids de TERRAIN résolus contre `terrains.json` (#1690) : une tuile qui nomme un sol absent du
   *  dataset est refusée AU PARSE, nommément, au lieu de peindre le repli d'alarme en silence. */
  tiles: refs('terrain'),
  height: z.array(z.number()).optional(),
}), { z: { label: "étage" }, tiles: { label: "cases" , texte: { regime: "technique"} }, height: { label: "hauteurs" } });

/** `ZoneArea` — rectangle ou disque de Chebyshev (rayon en CASES). */
export const zoneAreaSchema = z.discriminatedUnion('kind', [
  nommerChamps(z.strictObject({ kind: z.literal('rect'), ...rectDeCasesSchema.shape }), { kind: { label: "type"  }, ...metaDesChamps(rectDeCasesSchema, { exigees: true }) }),
  nommerChamps(z.strictObject({ kind: z.literal('disc'), cx: z.number(), cy: z.number(), radius: z.number() }), { kind: { label: "type"  }, cx: { label: "centre horizontal" }, cy: { label: "centre vertical" }, radius: { label: "rayon" } }),
]);

/** `SceneEffectZone` — sans aucun champ mécanique la zone est DESCRIPTIVE (#782, `isDescriptiveZone`). */
export const sceneEffectZoneSchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  area: zoneAreaSchema,
  presentation: z.enum(['interior', 'exterior']).optional(),
  /** EMPRISE EXACTE (pièce en L) : `area` n'est alors que la boîte englobante (`sceneZoneTiles`). */
  tiles: z.array(ptSchema).optional(),
  blocksLoS: z.boolean().optional(),
  /** Payload `GameOp[]` — vocabulaire UNIQUE partagé avec les zones de Sort (`applyOps`). */
  onCross: executeesDe().optional(),
  perRound: executeesDe().optional(),
  crossTest: testDeSceneSansVoiesSchema.optional(),
  roundTest: testDeSceneSansVoiesSchema.optional(),
  franchit: franchissementDeZoneSchema.optional(),
  barriere: barriereDeSceneSchema.optional(),
  /** L'État d'où viennent les effets de la zone, et la fiche du geste qu'elle offre (`BattleZone.source`). EDO 32 l.89 */
  etat: ref('etat').optional(),
  who: conditionSurLaVue('Zone de scène').optional(),
  z: z.number().optional(),
  couvre: couvreSchema.optional(),
  /** #3834 : le rendu qui la montre tant qu'elle dure ; absent, la zone ne se voit pas (un piège caché). */
  rendu: ref('rendu').optional(),
}).superRefine((zone, ctx) => {
  for (const champ of ['onCross', 'perRound'] as const) {
    for (const n of lecturesDuDR(zone[champ], zone[champ === 'onCross' ? 'crossTest' : 'roundTest'] !== undefined)) ctx.addIssue({ code: 'custom', path: [champ], message: `zone de scène « ${zone.id} » : aucun Test ne lui donne ce DR, écrire une valeur fixe à la place de ${JSON.stringify(n)}.` });
  }
  for (const branche of ['reussite', 'echec'] as const) for (const n of lecturesDuDR(zone.barriere?.[branche], true)) ctx.addIssue({ code: 'custom', path: ['barriere', branche], message: `zone de scène « ${zone.id} » : le Test de la barrière ne donne pas ce DR, écrire une valeur fixe à la place de ${JSON.stringify(n)}.` });
  if (zone.roundTest !== undefined && !zone.perRound) ctx.addIssue({ code: 'custom', path: ['roundTest'], message: `zone de scène « ${zone.id} » : « roundTest » décide de « perRound », l’écrire.` });
  if (zone.franchit !== undefined && !zone.onCross) ctx.addIssue({ code: 'custom', path: ['franchit'], message: `zone de scène « ${zone.id} » : « franchit » dit le sens de « onCross », l’écrire.` });
  // Une PIÈCE vit à l'étage `zone.z` (`noyau/monde/rooms.ts`, `roomTiles`) : une case d'un autre étage est refusée.
  if (zone.presentation !== 'interior') return;
  const etage = zone.z ?? 0;
  (zone.tiles ?? []).forEach((t, i) => {
    if (t.z !== undefined && t.z !== etage) ctx.addIssue({ code: 'custom', path: ['tiles', i, 'z'], message: `zone intérieure « ${zone.id} » : la case (${t.x},${t.y}) est à l'étage ${t.z}, la pièce à l'étage ${etage} (\`z\`) — une pièce vit à un seul étage` });
  });
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, area: { label: "surface" }, presentation: { label: "présentation"  }, tiles: { label: "cases" }, blocksLoS: { label: "bloquer la vue" }, onCross: { label: "à la traversée" }, perRound: { label: "par Round" }, crossTest: { label: "Test de traversée" }, roundTest: { label: "Test de chaque Round", hint: "Son échec joue les effets par Round" }, franchit: { label: "seulement", hint: "Vide : à tout passage dans la zone" }, barriere: { label: "barrière" }, etat: { label: "État qu’elle donne", hint: "Le geste qu’elle offre en porte la fiche" }, who: { label: "ne concerne que", hint: "Vide : tout le monde" }, z: { label: "étage" }, couvre: { label: "entrées couvertes" , texte: { regime: "technique"} }, rendu: { label: "rendu", hint: "Ce qui la montre tant qu’elle dure ; absent, la zone ne se voit pas" } });


/** Les trois BLOCS DE LOGIQUE d'une scène, listes à clé, que la scène compose. */
const dialoguesSchema = listeCle(dialogueSchema, 'id');
const triggersSchema = listeCle(triggerSchema, 'id');
const encountersSchema = listeCle(encounterDefSchema, 'id');

// ── La scène ────────────────────────────────────────────────────────────────────────────────────

/**
 * `Scene` (`noyau/monde/scene.ts`) — l'agrégat. Les collections `layers`/`entities`/`dialogues`/
 * `triggers`/`encounters`/`flags`, requises sur le type manuscrit, sont OPTIONNELLES ici : le
 * schéma voit le document AVANT `normalizeScene`, qui les comble aux portes (`parseProject`,
 * `parseSceneDeProjet`).
 */
export const messageIntroductionSchema = proseNommee(nommerChamps(z.strictObject({}), {}), 'scenes[].startMessage.texte');

/** MyEdO/game#1993 */
const provenancesDeLaScene = exigerLesProvenances([['milieux', 'provenanceDesMilieux', 'des milieux de la scène']]);

export const sceneSchema = nommerChamps(ouvrirPortees(affinerAvecCatalogues(z.strictObject({
  type: z.literal('scene'),
  id: z.string(),
  label: z.string(),
  /** Prose de la Scène — `.min(1).optional()`, comme l'enveloppe de document
   *  (`grammaire/document.ts`) : une prose ABSENTE est une CLÉ ABSENTE, jamais une chaîne vide (le
   *  troisième état, vu « présent » par les uns et « absent » par les autres). */
  desc: z.string().min(1).optional(),
  dimensions: tailleDeGrilleSchema,
  /** Échelle métrique d'une CASE (m/case) — défaut 2 ; ≥ 4 = Scène MER (`isMerScene`). */
  metresPerTile: z.number().optional(),
  /** Déplacement sans cases ; absent, la scène se joue sur sa grille. LDB 15 l.12 ; CRB 035 l.7 */
  deplacement: z.literal('libre').optional(),
  ambiance: ambianceSchema.optional(),
  /** Rectangle de cases où se joue la scène, contenu dans `dimensions` ; absent = toute la grille (#4392). */
  zoneJouable: rectDeCasesSchema.optional(),
  /** Le décor du dehors semé hors de `zoneJouable` (`sceneEnJeu`). MyEdO/game#6459 */
  lisiere: ref('lisiere').optional(),
  /** Lue par les attributs de Domaine (LDB 48 l.686) et la Condition `environnement`. */
  environment: environnementDeSceneSchema.optional(),
  /** Ses milieux, à la place de ceux de son lieu sur la carte (`milieuxDuPorteur`). CRB 115 l.292 */
  milieux: refs('milieu', { min: 1 }).optional(),
  provenanceDesMilieux: provenanceDeValeurSchema.optional(),
  /** Le ciel qu'il y fait, les axes qu'il ne dit pas non spécifiés ; lu par `meteoDuLieu`. EDOC 052 l.7-14 ; MDG 63 l.3-11 */
  meteo: cielEcritSchema.optional(),
  /** Son Intégrité (LSS 38 l.80-94), absente = rien n'y tombe ; lue par `lieuFragile`. */
  integrite: integriteDuLieuSchema.optional(),
  /** Son état magique (VDM 84 l.7-11, VDM 85 l.3-14 ; EER 084 l.7), absent = aucun ; lu par `magieDuLieu`. */
  magie: etatMagiqueSchema.optional(),
  /** `'auto'`/absent = suit l'horloge via `ambiance`. */
  ambientLight: ouReserve(idDe('lightLevel', undefined, { nue: true }), 'auto').optional(),
  /** NORD de la carte — rotation horaire en degrés `[0,360[` du nord réel (posé par `setNorthDeg`). */
  northDeg: z.number().optional(),
  /** Point du plan relevé, en mètres, sur lequel la case (0, 0) est centrée : le repère des emprises (`repere`). */
  origineDuReleve: origineDuReleveSchema.optional(),
  rest: nommerChamps(
    z.strictObject({ ...restPlacesSchema.shape, ...reposDAubergeSchema.shape }),
    { ...metaDesChamps(restPlacesSchema, { exigees: true }), ...metaDesChamps(reposDAubergeSchema, { exigees: true }) },
  ).optional(),
  /** Offre de repos PAR ZONE — prioritaire sur `rest` là où le groupe se tient. */
  restZones: z
    .array(
      nommerChamps(z.strictObject({
        rect: rectSchema,
        places: restPlacesSchema,
        qualiteDuRepos: qualiteDeReposSchema.optional(),
      }), { rect: { label: "rectangle" }, places: { label: "lieux" }, qualiteDuRepos: { label: "qualité"  } }),
    )
    .optional(),
  effectZones: listeCle(sceneEffectZoneSchema, 'id').optional(),
  /** Ids de pistes du registre audio ; `null` = SILENCE forcé, absent = AUTOMATIQUE. */
  music: nommerChamps(z.strictObject({ ambient: idDe('son', undefined, { nue: true }).nullable().optional(), combat: idDe('son', undefined, { nue: true }).nullable().optional() }), { ambient: { label: "ambiance sonore" , texte: { regime: "technique"} }, combat: { label: "combat" , texte: { regime: "technique"} } }).optional(),
  /** Matière de chaque PARTIE de relief (#1691) — EXIGÉE : c'est la donnée que le builder LIT. */
  reliefDefaults: reliefDefaultsSchema,
  /** Toiture par défaut de la scène (#1715) — EXIGÉE : c'est la donnée que la dérivation LIT. */
  roofDefaults: sceneRoofDefaultsSchema,
  layers: listeCle(layerSchema, 'z').optional(),
  /** Cloisons sur arête — au plus UNE par clé `x,y,side,z` (`cleDArete`). */
  walls: listeCle(wallSegSchema, cleDArete).optional(),
  entities: listeCle(sceneEntitySchema, 'id').optional(),
  /** `SeatAssignments` (`noyau/monde/seating.ts`) — `propId → slotId → occupant` (rang du groupe ou entité). */
  seatAssignments: z.record(z.string(), z.record(z.string(), acteurDeSceneSchema)).optional(),
  architecture: listeCle(architectureBodySchema, 'id').optional(),
  /** Les emprises bâties de la scène (`empriseSchema`), voisines des corps de l'architecture. */
  emprises: listeCle(empriseSchema, 'id').optional(),
  batiments: listeCle(batimentSchema, 'id').optional(),
  fleuve: fleuveSchema.optional(),
  quais: listeCle(quaiSchema, 'id').optional(),
  pontons: listeCle(pontonLibreSchema, 'id').optional(),
  ...champsDuTerrain,
  dialogues: dialoguesSchema.optional(),
  triggers: triggersSchema.optional(),
  encounters: encountersSchema.optional(),
  flags: z.record(z.string(), z.boolean()).optional(),
  /** Points d'arrivée nommés — `z` = étage visé (défaut 0, #835 FU-5). */
  entryPoints: marquerCollection(z.record(z.string(), ptSchema), marqueDeRecord()).optional(),
  startMessage: messageIntroductionSchema.optional(),
  couvre: couvreSchema.optional(),
  /** Groupes que porte le lieu, source psychologique de la scène (`etiquetteDeScene`). #3045 */
  groupes: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
}), (lire) => {
  const cat = lire.catalogueLu('vehicle', 'terrain');
  return (scene, ctx) => {
    provenancesDeLaScene(scene, ctx);
    // CARDINAL de la grille (#1789) : chaque tableau PARALLÈLE d'une couche porte EXACTEMENT `w×h`
    // entrées — la grille est aplatie, indexée `y·w+x` (`tiles`, et quand il est présent `height`) ; un tableau plus court rendrait des trous que les lectures devraient replier,
    // et le repli masquerait le document malformé. C'est ce qui permet à `tileAt` de n'avoir AUCUN
    // repli de tuile (`noyau/monde/scene.ts`) et à `heightAt` de ne replier que l'absence du tableau ENTIER.
    const attendu = scene.dimensions.w * scene.dimensions.h;
    (scene.layers ?? []).forEach((l, i) => {
      const paralleles: [string, number | undefined][] = [['tiles', l.tiles.length], ['height', l.height?.length]];
      for (const [champ, n] of paralleles) {
        if (n === undefined || n === attendu) continue;
        ctx.addIssue({
          code: 'custom',
          path: ['layers', i, champ],
          message: `\`${champ}\` porte ${n} entrée${pluriel(n)} pour une grille ${scene.dimensions.w}×${scene.dimensions.h} — il en faut EXACTEMENT ${attendu}`,
        });
      }
      // Un étage pose ses planchers à leur cote (`heightAt`) : à 0, il se confondrait avec le sol. MyEdO/game#6515
      if (l.z <= 0) return;
      const sansCote = l.tiles.flatMap((t, k) => (entreeDe('terrains', t, cat())?.absence || (l.height?.[k] ?? 0) > 0 ? [] : [`(${k % scene.dimensions.w}, ${Math.floor(k / scene.dimensions.w)})`]));
      if (sansCote.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['layers', i, 'height'],
          message: `la couche ${l.z} pose ${sansCote.length} plancher${pluriel(sansCote.length)} sans cote au-dessus du sol, dont ${sansCote.slice(0, 4).join(', ')} : un étage porte la hauteur de son plancher`,
        });
      }
    });
    (scene.entities ?? []).forEach((entite, i) => {
      if (entite.kind !== 'personnage') return;
      const message = refusDePoseDesPonts(scene, entite, cat());
      if (message) ctx.addIssue({ code: 'custom', path: ['entities', i, 'pos'], message });
    });
    const idsOuvrages = new Set<string>();
    for (const champ of ['quais', 'pontons'] as const) {
      scene[champ]?.forEach(({ id }, i) => {
        if (idsOuvrages.has(id))
          ctx.addIssue({ code: 'custom', path: [champ, i, 'id'], message: 'Identifiant de quai ou de ponton en double : ' + id });
        idsOuvrages.add(id);
      });
    }
    scene.pontons?.forEach(({ id, traversee }, i) => {
      if (traversee && !scene.pontons!.some((p) => p.id === traversee.vers && p.id !== id))
        ctx.addIssue({ code: 'custom', path: ['pontons', i, 'traversee', 'vers'], message: 'La traversée ne mène à aucun autre ponton : ' + traversee.vers });
    });
    const refusDuRelief = refusDesCourbes(scene.courbesDeNiveau ?? []);
    if (refusDuRelief) ctx.addIssue({ code: 'custom', path: ['courbesDeNiveau'], message: refusDuRelief });
    empriseEnDeuxBatiments(scene.batiments ?? []).forEach(({ rang, message }) => ctx.addIssue({ code: 'custom', path: ['batiments', rang, 'emprises'], message }));
    // la longueur d'un côté est en mètres : l'échelle de la scène la donne, le contour en cases de l'emprise non
    const mpc = sceneMetresPerTile(scene);
    (scene.emprises ?? []).forEach(({ batisseur: b, contour }, i) => {
      if (b?.type !== 'maisonMarchande') return;
      if (b.retraitsDeNiveau?.length) {
        const niveaux = new Set(b.retraitsDeNiveau.map((r) => r.niveau));
        for (const niveau of niveaux) {
          try {
            contourDuNiveau(contour, b.retraitsDeNiveau, niveau, mpc);
          } catch (erreur) {
            if (!(erreur instanceof Error)) throw erreur;
            ctx.addIssue({ code: 'custom', path: ['emprises', i, 'batisseur', 'retraitsDeNiveau'], message: `Niveau ${niveau} — ${erreur.message}` });
          }
        }
      }
      if (!b.visExterieure) return;
      const { cote, largeurM, rapportSommet, niveau } = b.visExterieure;
      if (cote >= contour.length) return;
      const a = contour[cote], fin = contour[(cote + 1) % contour.length];
      const k = 1 - (1 - rapportSommet) * ((niveau - 1) * b.story + 2.35) / (b.h - b.story);
      if (mpc * Math.hypot(fin.x - a.x, fin.y - a.y) * k <= Math.max(1.4, largeurM))
        ctx.addIssue({ code: 'custom', path: ['emprises', i, 'batisseur', 'visExterieure', 'cote'], message: 'Le pan est trop étroit pour le débouché de la vis extérieure.' });
    });
    (scene.emprises ?? []).forEach((emprise, e) => (emprise.ajouts ?? []).forEach((ajout, i) => {
      if ((ajout.type !== 'partiesDuChantier' && ajout.type !== 'mascaron') || ajout.cote === undefined || ajout.cote >= emprise.contour.length) return;
      const a = emprise.contour[ajout.cote], b = emprise.contour[(ajout.cote + 1) % emprise.contour.length];
      const longueur = mpc * Math.hypot(b.x - a.x, b.y - a.y);
      if (ajout.type === 'mascaron') {
        if (Math.abs(ajout.x) + ajout.w / 2 > longueur / 2)
          ctx.addIssue({ code: 'custom', path: ['emprises', e, 'ajouts', i, 'w'], message: `Le mascaron dépasse du côté ${ajout.cote}, long de ${longueur} m.` });
      } else if (Math.abs(ajout.x) + ajout.longueurM / 2 > longueur / 2) {
        ctx.addIssue({ code: 'custom', path: ['emprises', e, 'ajouts', i, 'longueurM'], message: `parties du chantier de ${ajout.longueurM} m centrées en ${ajout.x} : elles sortent du côté ${ajout.cote}, long de ${longueur} m` });
      }
    }));
    if (scene.deplacement === 'libre') {
      const refuser = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message: `${message} : une scène au déplacement libre n’en porte pas` });
      if (scene.walls?.length) refuser(['walls'], '`walls` pose des murs ou des structures de siège');
      if (scene.architecture?.length) refuser(['architecture'], '`architecture` pose des corps d’architecture');
      const pose = (a: (t: EntreeDuDataset<'terrains'>) => boolean) => (scene.layers ?? []).flatMap((l) => l.tiles).find((id) => { const t = entreeDe('terrains', id, cat()); return !!t && a(t); });
      const passage = pose((t) => !!t.passage), profonde = pose((t) => !!t.eau && !t.walkable);
      if (passage) refuser(['layers'], `\`layers\` pose le passage « ${passage} »`);
      if (profonde) refuser(['layers'], `\`layers\` pose l’eau profonde « ${profonde} »`);
      if (scene.effectZones?.length) refuser(['effectZones'], '`effectZones` pose des zones d’effet');
      (scene.layers ?? []).forEach((l, i) => { if (l.z > 0) refuser(['layers', i, 'z'], `\`layers\` pose la couche ${l.z} au-dessus du sol`); });
      (scene.entities ?? []).forEach((e, i) => {
        if ('vehicule' in e && entreeDe('vehicles', e.vehicule?.id, cat())?.ship) refuser(['entities', i, 'vehicule'], `\`entities\` pose le navire « ${e.id} »`);
      });
    }
    const zone = scene.zoneJouable;
    if (zone && (zone.x + zone.w > scene.dimensions.w || zone.y + zone.h > scene.dimensions.h)) {
      ctx.addIssue({
        code: 'custom',
        path: ['zoneJouable'],
        message: `la zone jouable (${zone.x},${zone.y}) ${zone.w}×${zone.h} sort de la grille ${scene.dimensions.w}×${scene.dimensions.h}`,
      });
    }
  };
}), [...PORTEES_DE_LA_SCENE, PIECES_DE_LA_SCENE, ZONES_DE_LA_SCENE, POINTS_D_ENTREE_DE_LA_SCENE, ...PORTEES_DES_BATIMENTS]), { type: { label: "type"  }, id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, desc: { label: "texte" , texte: { regime: "atelier",usage: "description de scène réservée à l’atelier"} }, magie: { label: "état magique" }, dimensions: { label: "dimensions" }, metresPerTile: { label: "mètres par case" }, deplacement: { label: "déplacement" }, ambiance: { label: "ambiance"  }, zoneJouable: { label: "zone jouable" }, lisiere: { label: "lisière" }, environment: { label: "environnement"  }, meteo: { label: "météo" }, integrite: { label: "intégrité" }, ambientLight: { label: "éclairage ambiant" , texte: { regime: "technique"} }, northDeg: { label: "orientation du nord" }, origineDuReleve: { label: "origine du relevé" }, rest: { label: "repos" }, restZones: { label: "zones de repos" }, effectZones: { label: "zones d’effet" }, music: { label: "musique" }, reliefDefaults: { label: "relief par défaut" }, roofDefaults: { label: "toit par défaut" }, layers: { label: "couches" }, walls: { label: "murs" }, entities: { label: "entités" }, seatAssignments: { label: "places assignées" , texte: { regime: "technique"} }, architecture: { label: "bâtiments" }, emprises: { label: "emprises" }, batiments: { label: "bâtiments habités" }, fleuve: { label: "fleuve" }, quais: { label: "quais" }, pontons: { label: "pontons" }, milieux: { label: "milieux", texte: { regime: "technique" }, hint: "Les milieux où se tient la scène, à la place de ceux de son lieu sur la carte" }, provenanceDesMilieux: { label: "provenance des milieux" }, ...LIBELLES_DU_TERRAIN, dialogues: { label: "dialogues" }, triggers: { label: "déclencheur" }, encounters: { label: "rencontres" }, flags: { label: "drapeaux" , texte: { regime: "technique"} }, entryPoints: { label: "points d’entrée" , texte: { regime: "technique"} }, startMessage: { label: "message de départ" }, couvre: { label: "entrées couvertes" , texte: { regime: "technique"} }, groupes: { label: "groupes du lieu" , texte: { regime: "technique"} } });

nommerNoeud(sceneSchema, { element: 'scène' });
nommerNoeud(triggerSchema, { element: 'déclencheur' });
nommerNoeud(dialogueSchema, { element: 'dialogue' });
nommerNoeud(dialogueNodeSchema, { element: 'nœud' });
nommerNoeud(dialogueChoiceSchema, { element: 'réponse' });
nommerNoeud(sceneEntitySchema, { element: 'entité' });
