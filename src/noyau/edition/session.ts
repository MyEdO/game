/**
 * LA SESSION D'ÉDITION D'UNE CARTE (#3508), sans hôte : l'historique du projet ouvert et de sa scène éditée, l'outil, la
 * couche, le pinceau, la sélection, le geste du pointeur en cours, le tracé d'une volée, le brouillon de l'arête
 * sélectionnée, l'entité copiée, l'enregistrement au dépôt et les calques de référence, et le seul réducteur qui les fait avancer
 * (`editer`) sur une union fermée de gestes. Chaque geste délègue au pointeur (`./pointeur`), à l'historique
 * (`./historique`), aux écrivains de `../sceneEdit` (dont l'écriture bornée du formulaire tiré du schéma), à la volée
 * (`../stairFlight`), au calque (`./calque`) et à la pose d'un navire (`../planDeNavire`) ; aucun n'écrit de règle de
 * scène. Ce qu'elle montre est la vue de la scène éditée, ses navires posés par leurs ponts (`vueDeLaScene`). L'éditeur
 * Godot la reçoit par le pont.
 */
import type { Id } from '../../data/schemas/grammaire/ref';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import type {
  ArchitectureBody,
  ArchitectureStorey,
  BuildingMass,
  FacadeFeature,
  RoofDefaults,
  Scene,
  SceneEntity,
  SceneStationAnchor,
  WallSecret,
  WallSeg,
} from '../monde/scene';
import { apparencesDeLOuverture } from '../monde/facades';
import { type ReliefDefaults, type SceneRoofDefaults } from '../../data/schemas/defs-scenes/scene';
import { inventaireApres, type IntentionDObjet } from '../../engine/items/rangement';
import { type TrappingResolver } from '../../data/schemas/trappings.types';
import { fluxDerive, hashSeed, makeRNG } from '../../engine/dice';
import { avecLePnj, etablissementTire, relancer, relire, tirer } from '../generateur';
import { objetDuNarratif, presetDuNarratif } from '../monde/resolveursDuNarratif';
import { PARTS_RELIEF } from '../../data/schemas/materials.types';
import type { Dir4, Dir8 } from '../../geometry/dir8';
import type { FireArc } from '../../engine/types';
import type { Equipe } from '../../engine/relations';
import type { ParcoursDeCarriere } from '../../engine/pnjDeCarriere';
import type { SeatOccupant } from '../monde/seating';
import { documentDeProjet, parseProject, ProjetRefuse, texteDuDepot, type ProjectDoc } from '../worldMap';
import { refusDeLaPorteDuProjet, type GesteDePorte } from '../persistance/refusDeLaPorte';
import {
  addArchitectureBody,
  addArchitecturePart,
  addBuildingMass,
  addFacadeFeature,
  addRoofExclusion,
  patchBuildingMass,
  poseToitureDuCorps,
  removeRoofExclusion,
  addStoreyAbove,
  patchArchitectureBody,
  patchArchitectureStorey,
  patchFacadeFeature,
  patchFacadeSection,
  removeFacadeFeature,
  setFacadeSectionZ,
} from '../sceneEdit/architecture';
import { rectFrom, addLayer, resizeGrid, removeLayer } from '../sceneEdit/terrain';
import {
  patchSceneRoofDefaults,
  removeSceneFlag,
  setNorthDeg,
  setReliefDefault,
  setSceneFlags,
  setSceneLabel,
  type ScalairesDeScene,
  renameScene,
  renommeSceneDuProjet,
  refusDIdDeRacine,
  addStation,
  removeStation,
} from '../sceneEdit/racine';
import {
  setSceneRest,
  setSceneScalaires,
  avecLaValeurDuPorteur,
  avecLAdresseRescellee,
  avecLElementMonte,
  setSceneMusic,
  type EcritureDuPorteur,
  type PatchDeZone,
} from '../sceneEdit/porteurs';
import { addProjectScene, deleteProjectScene, duplicateProjectScene, type ProjectScenes } from '../sceneEdit/projet';
import { addMember, sceneAvecLEntite, patchMember, removeMember } from '../sceneEdit/rencontres';
import { editEntity, assoirALaPlace, propRefPatch } from '../sceneEdit/entites';
import { deleteSel, patchStation } from '../sceneEdit/selection';
import { dupliquerLEntite, poserUneTroupe, pasteEntity } from '../sceneEdit/copies';
import { coucheEcrite, sansVide, patchZone, renameEffectZone } from '../sceneEdit/zonesDEffet';
import { editEntry, renommeEntreeDuProjet, refusDIdDEntree } from '../sceneEdit/entrees';
import { ECRITURES_DES_PORTEURS, projetSansLePorteur } from '../sceneEdit/registres';
import { CENTRE_DE_CARTE } from '../sceneEdit/surLaCarte';
import { patchWall } from '../sceneEdit/murs';
import { setPosteCrew, setPosteEngine, setPosteSide } from '../sceneEdit/postes';
import { setLisiere, setZoneJouable, type Pt } from '../sceneEdit/toitures';
import {
  DOCUMENTS,
  FORMULAIRES,
  accesDe,
  entiteDeLaSelection,
  fautesDeLEntite,
  formeDuPorteur,
  porteurDeLaPortee,
  porteurDeLaSel,
  porteurDuProjet,
  selDuPorteur,
  selPos,
  selZ,
  etageSuivant,
  poigneeDeLaSelection,
  segmentDeLaSelection,
  type CadreDuPorteur,
  type DonneeDuPorteur,
  type Layers,
  type ProjetDEdition,
  type Sel,
  type SorteDeDocument,
  type SorteDePorteur,
  type Tool,
  type DocumentDuProjet,
} from '../sceneEditLecture';
import { champ, cheminOffert, type EcritureDeValeur, type RefusDeValeur, type Segment } from './formulaire';
import { applyStairFlight, planStairFlight, type StairFlightPlan } from '../stairFlight';
import { flottaisonDuNavire, poserLesNavires, poserUnNavire } from '../planDeNavire';
import { sceneEnJeu } from '../lisiere';
import { refusDePoseDesPonts } from '../../data/schemas/catalogue/poseDesPonts';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { fautesDesDesImposes } from '../../data/schemas/catalogue/effectTables';
import type { TirageDuGenerateur } from '../../data/schemas/grammaire/generateur';
import { jsonCanonique, memeJsonCanonique } from '../../lib/jsonCanonique.mjs';
import { nextEntityId } from '../../lib/entityId';
import { idsDesAutresScenes } from '../monde/idsDEntites';
import { groupeVitrine } from '../../data/pregens';
import { lancementDuProjet, type LancementDeScenario } from '../lancementDeScenario';
import { eaveSideSchema, facadeFeatureKindSchema, roofProfileSchema, sceneSchema } from '../../data/schemas/defs-scenes/scene';
import { choixDuNoeud, elementDuNoeud, type ValeurDuChoix } from '../codex/editFields';
import { optionsDuNoeud } from '../../data/schemas/grammaire/meta';
import { qualiteDeReposSchema, type QualiteDeRepos } from '../../data/schemas/grammaire/valeurs/enums';
import { architectureSelectionForWarning, validateScene, type Warning } from '../validateScene';
import { memoByDeps } from '../../lib/memoParIdentite';
import { versionDesDatasets } from '../../data/versionDataset';
import { planDefectKey, planFocusAt, planFocusTiles } from '../planDefects';
import { annuler, historiqueDe, poser, reecrire, retablir, type Historique } from './historique';
import {
  appuyer,
  appuyerSurLaCarte,
  appuyerSurLePlanDuLieu,
  glisser,
  glisserSurLaCarte,
  glisserSurLePlanDuLieu,
  relacher,
  relacherSurLaCarte,
  saisirLaPoignee,
  estOutilDuDecor,
  type ContexteDuPointeur,
  type EffetDuPointeur,
  type EffetSurLaCarte,
  type EffetSurLePlanDuLieu,
  type GesteEnCours,
  type OutilDuDecor,
  type PointDeCarte,
} from './pointeur';
import {
  ciblerPoi,
  etablissementAjoute,
  etablissementEcrit,
  etablissementNeuf,
  type CibleDuPoi,
  majLieu,
  type ChangementDeCouchage,
  couchageAjoute,
  couchagesChanges,
  couchagesDeLaScene,
  couchageRetire,
  orienterRoute,
  type PatchDeLieu,
  retirerPoi,
  typesDEtablissement,
} from '../worldMapEdit';
import { formeChangee } from '../narratifEdit';
import type { FormeDEtatKind } from '../../data/schemas/defs-scenes/formes-d-etat';
import { cadreDe, noeudsDuCadre, placeServices, type MapPlace, type PlaceService, type CouchageDAuberge, type WorldMap } from '../worldMap';
import { villeDe, villesDe } from '../../data/schemas/grammaire/region';
import { planDuCadre } from '../carteEnVue';
import type { IdDeRegion } from '../../lib/idDeLieu';
import type { CalibProgress } from './calage';
import type { Manifeste } from '../../data/schemas/source/chapitres';
import type { EntreeNommee } from '../../data/schemas/source/dossier';
import { adressesDe, avecLeChapitreDemande, avecLeChapitreRecu, sourceServie, type SourceServie } from './adresseDeProse';
import {
  caler,
  calqueNeuf,
  calquesLus,
  repereDu,
  SANS_CALQUE,
  type CalqueDeReference,
  type CalquesDuProjet,
  type EmplacementDuCalque,
  type ReglageDuCalque,
} from './calque';

/** Les tailles du pinceau, en cases de côté. */
export const PINCEAUX = [1, 3, 5] as const;

/** Les hauteurs offertes au pinceau de hauteur, en mètres (`relief.ts`) : `plat` remet la surface à 0. */
export const HAUTEURS = [
  { cle: 'plat', metres: 0 },
  { cle: 'estrade', metres: 1 },
  { cle: 'surface', metres: 2 },
  { cle: 'haute', metres: 4 },
  { cle: 'contrebas', metres: -2 },
] as const;

/** Les calques de la carte, tous visibles. */
const TOUS_LES_CALQUES: Layers = { triggers: true, spawns: true, roofs: true, entries: true, rest: true, zones: true };

/** Ce que fait le clic de l'outil d'architecture : sélectionner dans le corps actif (`corpsActif`), poser une façade
 *  sur l'arête appuyée, ou tirer une exclusion de toiture du corps actif sur la couche éditée. */
export const ACTIONS_D_ARCHITECTURE = ['selection', 'facade', 'exclusion'] as const;
export type ActionDArchitecture = (typeof ACTIONS_D_ARCHITECTURE)[number];

/** Les outils que l'éditeur offre, dont le crénelage, qui pose au clic une façade couronnée de l'apparence à parapet
 *  `apparence` (`apparencesCrenelables`) par le geste façade de l'architecture, celui qui pose un navire du type `ref`
 *  au cap `cap` (`poserUnNavire`), ceux
 *  du plan de la carte du monde qui posent un lieu, tirent une route, posent le décor à leur motif et tracent une région
 *  (`OUTILS_DE_LA_CARTE`, `OutilDuDecor`), et celui du plan d'un lieu
 *  qui pose un point d'intérêt (`OUTILS_DU_PLAN_DU_LIEU`). */
export type OutilDeLEditeur =
  | Extract<Tool, { mode: 'selection' | 'terrain' | 'hauteur' | 'arete' | 'escalier' | 'entite' | 'emplacement' | 'entree' | 'zone' | 'casesDeZone' | 'gomme' }>
  | { mode: 'architecture'; action: ActionDArchitecture }
  | { mode: 'crenelage'; apparence: string }
  | { mode: 'navire'; ref: string; cap: Dir4 }
  | { mode: 'lieu' }
  | { mode: 'chemin' }
  | OutilDuDecor
  | { mode: 'region' }
  | { mode: 'epingler' };

/** Ce que bâtit l'outil d'architecture : un corps ou une partie sur la case pointée, l'étage au-dessus du corps actif,
 *  une masse de toiture sur la case pointée. */
export const OUVRAGES = ['corps', 'etage', 'partie', 'masse'] as const;
export type Ouvrage = (typeof OUVRAGES)[number];

/** Ce que l'inspecteur de la scène écrit, sans sélection : ses champs scalaires (`null` retire le champ), sa grille,
 *  son nord (`null` : vers le haut du plan), les matières de son relief, sa toiture par défaut, son repos sur place
 *  (lieux offerts, sa qualité (`QUALITES_DE_REPOS`), un couchage de son auberge ajouté ou retiré (`couchagesDeLaScene`,
 *  `couchagesChanges`, refusée sans auberge ou sans objet), ses couchages déclarés retirés, ceux du catalogue revenant
 *  (`couchages: null`, sans objet sans couchages déclarés)), ses drapeaux de départ (`null` retire le drapeau) ; une piste de sa musique
 *  (`setSceneMusic` : `id` absent, la piste du contexte ; `null`, le silence) ; ses ancres de bataille, une ajoutée vers la Scène de
 *  Round `ajouter`, celle de rang `rang` patchée, ou celle de rang `retirer` retirée ; sa zone jouable retirée (`null` : toute
 *  la carte se joue, `setZoneJouable`). */
export interface PatchDeScene {
  scalaires?: { [K in keyof ScalairesDeScene]?: ScalairesDeScene[K] | null };
  /** `decalage` : où la case (0,0) de l'ancienne grille se pose dans la nouvelle, la scène et ses calques suivant (`resizeGrid`). */
  dimensions?: { w: number; h: number; decalage?: { x: number; y: number } };
  nord?: number | null;
  relief?: Partial<ReliefDefaults>;
  toiture?: Partial<SceneRoofDefaults>;
  repos?: { lieux?: PatchDeZone['lieux']; qualite?: QualiteDeRepos; couchage?: ChangementDeCouchage; couchages?: null };
  drapeaux?: Record<string, boolean | null>;
  musique?: { piste: keyof NonNullable<Scene['music']>; id?: string | null };
  stations?: { ajouter: string } | { rang: number; sceneId?: string; pos?: SceneStationAnchor['pos'] } | { retirer: number };
  zoneJouable?: null;
  /** La lisière semée hors de la zone jouable (`setLisiere`), `null` : aucune. MyEdO/game#6459 */
  lisiere?: Id<'lisiere'> | null;
}

/** Les groupes que le lieu déclare (`Scene.groupes`), chacun sa valeur et son libellé (`choixDuNoeud`). */
export const groupesDuLieu = (cat: Catalogue = catalogueDuProcessus()): readonly ValeurDuChoix[] => choixDuNoeud(elementDuNoeud(sceneSchema.shape.groupes), cat)!;

/** La validation du projet (`validateScene`), sous le catalogue de la session et datée par la version des datasets
 *  qu'elle lit (`versionDesDatasets`), comme le mémo de schéma de `validateScene.ts`. */
const validationDuProjet = memoByDeps<Warning[]>();

/** Les portées des avertissements qui concernent le projet hors de toute scène : la carte du monde et le narratif. */
const PORTEES_DU_PROJET: readonly Warning['scope'][] = ['worldMap', 'narratif'];

/** Les avertissements de la validation (`validateScene`) qui concernent la scène éditée de la session `s`, ceux de la
 *  carte du monde et du narratif compris. */
export function avertissementsDeLaSession(s: SessionDEdition): Warning[] {
  const { scenes, worldMap, narratif } = projetEdite(s);
  return validationDuProjet([versionDesDatasets(), s.catalogue, ...scenes, worldMap, narratif], () => validateScene(scenes, worldMap, narratif, s.catalogue))
    .filter((w) => w.sceneId === idDeLaSceneEditee(s) || PORTEES_DU_PROJET.includes(w.scope));
}

/** Le porteur de formulaire du projet de la session `s` que désigne l'avertissement `w` (`porteurDeLaPortee`). */
const porteurDeLAvertissement = (s: SessionDEdition, w: Warning) => porteurDeLaPortee(w.scope, w.refId, projetEdite(s), idDeLaSceneEditee(s));

/** L'avertissement `w` de la session `s` désigne-t-il un fautif que l'éditeur sélectionne : un défaut de plan, un ouvrage
 *  d'architecture, un point d'entrée ou une ancre de bataille (`Warning.fautif`), ou un porteur de formulaire de son
 *  projet (`porteurDeLAvertissement`) ? Les autres se corrigent ailleurs. */
export const versLaFautive = (s: SessionDEdition, w: Warning): boolean =>
  !!w.plan || !!w.fautif || !!architectureSelectionForWarning(w) || porteurDeLAvertissement(s, w) !== undefined;

/** Les cases du défaut de plan que suit la session `s`, tant que la validation le relève ; aucune sinon. */
export function casesDuDefaut(s: SessionDEdition): { x: number; y: number; z: number }[] {
  const at = planFocusAt(avertissementsDeLaSession(s), s.defaut);
  return at ? planFocusTiles(at) : [];
}

/** La session `s` amenée au fautif de l'avertissement `w` de sa scène `scene`, à sa couche : un défaut de plan, suivi,
 *  à l'outil de sélection, sa zone d'effet sélectionnée s'il en vise une ; un point d'entrée sélectionné, à sa couche ;
 *  une ancre de bataille, sans sélection : l'inspecteur de la scène, qui la pose ; un ouvrage d'architecture sélectionné à
 *  l'outil d'architecture ; un porteur de formulaire (`porteurDeLAvertissement`), son document ouvert, sélectionné à
 *  l'outil de sélection (`selDuPorteur`), à sa couche s'il est posé sur le plan de la scène (`selPos`, `selZ`). */
function versLAvertissement(s: SessionDEdition, scene: Scene, w: Warning): SessionDEdition {
  const vers = (z: number | undefined, sel: Sel, outil: OutilDeLEditeur, defaut: string | null = null): SessionDEdition => ({
    ...s, z: z !== undefined && coucheVue(scene, z, s.catalogue) ? z : s.z, sel, outil, defaut, geste: null, volee: [], brouillon: null,
  });
  if (w.plan) {
    const at = w.plan.at;
    const zone = at.kind === 'zone' ? scene.effectZones?.find((z) => z.id === at.zoneId) : undefined;
    return vers(at.z, zone ? { type: 'effectZone', id: zone.id } : null, { mode: 'selection' }, planDefectKey(w.plan));
  }
  if (w.fautif) {
    if ('station' in w.fautif) return { ...vers(0, null, { mode: 'selection' }), document: 'scene' };
    const sel: Sel = { type: 'entry', id: w.fautif.entree };
    return { ...vers(selZ(scene, sel), sel, { mode: 'selection' }), document: 'scene' };
  }
  const archi = architectureSelectionForWarning(w);
  if (archi) {
    const corps = scene.architecture?.find((c) => c.id === (archi.type === 'architectureBody' ? archi.id : archi.bodyId));
    const z = archi.type === 'architectureStorey' ? corps?.storeys.find((e) => e.id === archi.id)?.z
      : archi.type === 'architecturePart' ? corps?.storeys.find((e) => e.id === archi.storeyId)?.z
        : archi.type === 'facadeSection' ? corps?.facades.find((f) => f.id === archi.id)?.z
          : archi.type === 'roofSection' ? corps?.masses.find((m) => m.id === archi.id)?.z
            : corps?.storeys[0]?.z;
    return vers(z, archi, { mode: 'architecture', action: 'selection' });
  }
  const porteur = porteurDeLAvertissement(s, w)!;
  const sel = selDuPorteur(porteur.sorte, porteur.id);
  return { ...vers(selPos(scene, sel) ? selZ(scene, sel) : undefined, sel, { mode: 'selection' }), document: accesDe(porteur.sorte).document };
}

/** Les scènes du projet de la session `s` autour de la scène éditée. */
function scenesEnProjet(s: SessionDEdition): ProjectScenes {
  const { scenes } = projetEdite(s);
  const rang = scenes.findIndex((sc) => sc.id === idDeLaSceneEditee(s));
  return { avant: scenes.slice(0, rang), scene: scenes[rang], apres: scenes.slice(rang + 1) };
}

/** Les crans de l'historique `h`, passés, présent et futurs. */
const cransDe = (h: Historique<CranDEdition>): CranDEdition[] => [...h.passe, h.present, ...h.futur];

/** Les scènes de chaque cran de l'historique `h`. */
const scenesDeLHistorique = (h: Historique<CranDEdition>): Scene[] => cransDe(h).flatMap((c) => c.projet.scenes);

/** Les racines de chaque cran de l'historique `h`, ses scènes et sa carte du monde, d'un même espace d'identifiants
 *  (`validateScene` range les fautes de la carte sous le sien) : un identifiant neuf de scène n'en reprend aucun,
 *  qu'annuler ou rétablir ramènerait. */
const racinesDeLHistorique = (h: Historique<CranDEdition>): Pick<Scene, 'id'>[] =>
  cransDe(h).flatMap((c) => [...c.projet.scenes, ...(c.projet.worldMap ? [c.projet.worldMap] : [])]);

/** La session `s` montrant une autre scène : à l'outil de sélection, sur la couche 0, sans sélection, geste, volée,
 *  brouillon, case pointée, défaut suivi ni calage, la carte du monde montrée au cadre du monde. */
const remiseAZero = (s: SessionDEdition): SessionDEdition => ({
  ...s, outil: { mode: 'selection' }, z: 0, sel: null, geste: null, volee: [], brouillon: null, pointee: null, defaut: null, calage: HORS_DU_CALAGE, planDuLieu: null, cadreMontre: null,
});

/** La session `s` qui édite la scène `p.scene` de son projet `p`, sur un cran neuf, remise à zéro (`remiseAZero`).
 *  Telle quelle sans `p`. */
function versLaScene(s: SessionDEdition, p: ProjectScenes | null): SessionDEdition {
  if (!p) return s;
  const projet = { ...projetEdite(s), scenes: [...p.avant, p.scene, ...p.apres] };
  return { ...remiseAZero(s), historique: poser(s.historique, { projet, sceneId: p.scene.id }, true) };
}

/** Le document de sorte `document` du projet édité (`DOCUMENTS`). */
const documentDe = (document: SorteDeDocument) => DOCUMENTS[document] as unknown as DocumentDuProjet<unknown>;

/** La session `s` où le document `document` du projet est ouvert, remise à zéro (`remiseAZero`), sans cran : une
 *  navigation ; absent du projet, il y reçoit celui que son document déclare (`DocumentDuProjet.neuf`), sur un cran.
 *  Telle quelle si `document` est déjà ouvert, ou s'il manque sans document neuf. #3606 */
function ouvrirLeDocument(s: SessionDEdition, document: SorteDeDocument): SessionDEdition {
  if (document === s.document) return s;
  const { lire, ecrire, neuf } = documentDe(document);
  const { projet, sceneId } = s.historique.present;
  const ouvert = { ...remiseAZero(s), document };
  if (lire(projet, sceneId) !== undefined) return ouvert;
  return neuf ? { ...ouvert, historique: poser(s.historique, { projet: ecrire(projet, sceneId, neuf(projet, s.catalogue)), sceneId }, true) } : s;
}

/** La session `s` qui montre la scène `id` de son projet, sans cran : une navigation, remise à zéro (`remiseAZero`).
 *  Telle quelle si `id` est la scène montrée ou n'est pas au projet. */
function allerALaScene(s: SessionDEdition, id: string): SessionDEdition {
  const cran = s.historique.present;
  if (id === cran.sceneId || !cran.projet.scenes.some((sc) => sc.id === id)) return s;
  return { ...remiseAZero(s), historique: poser(s.historique, { ...cran, sceneId: id }, false) };
}

/** Renomme la scène éditée et ses références en une fois dans chaque cran, scène montrée, calques et planche qui se
 *  charge compris.
 *  Telle quelle sous un identifiant vide ou pris par une racine d'un cran. */
function sceneRenommee(s: SessionDEdition, id: string): SessionDEdition {
  const ancien = idDeLaSceneEditee(s);
  const nouveau = id.trim();
  if (nouveau === ancien || refusDIdDeRacine(ancien, racinesDeLHistorique(s.historique), nouveau)) return s;
  const sceneRenommeeDans = (sceneId: string): string => sceneId === ancien ? nouveau : sceneId;
  const renommer = (c: CranDEdition): CranDEdition => ({
    ...(c.decalage ? { decalage: { ...c.decalage, sceneId: sceneRenommeeDans(c.decalage.sceneId) } } : {}),
    projet: renommeSceneDuProjet(c.projet, ancien, nouveau, s.catalogue),
    sceneId: sceneRenommeeDans(c.sceneId),
  });
  const { [ancien]: siens, ...autres } = s.calques.scenes;
  const c = s.chargement;
  return {
    ...s,
    historique: { ...reecrire(s.historique, renommer), present: renommer(s.historique.present) },
    ...(c?.sur === 'scene' ? { chargement: { ...c, sceneId: sceneRenommeeDans(c.sceneId) } } : {}),
    ...(siens ? { calques: { ...s.calques, scenes: { ...autres, [nouveau]: siens } } } : {}),
  };
}

/** La scène `scene` où `patch` s'écrit. */
function scenePatchee(scene: Scene, patch: PatchDeScene, cat: Catalogue): Scene {
  let sc = scene;
  if (patch.scalaires) sc = setSceneScalaires(sc, Object.fromEntries(Object.entries(patch.scalaires).map(([k, v]) => [k, v ?? undefined])));
  if (patch.dimensions) sc = resizeGrid(sc, patch.dimensions.w, patch.dimensions.h, patch.dimensions.decalage, cat);
  if (patch.nord !== undefined) sc = setNorthDeg(sc, patch.nord ?? undefined);
  for (const part of PARTS_RELIEF) {
    const matiere = patch.relief?.[part];
    if (matiere) sc = setReliefDefault(sc, part, matiere);
  }
  if (patch.toiture) sc = patchSceneRoofDefaults(sc, patch.toiture, cat);
  if (patch.repos) {
    const { lieux, qualite, couchage } = patch.repos;
    const h = couchage && couchagesDeLaScene(sc, cat);
    const couchages = couchage && h && couchagesChanges(h, couchage);
    if (lieux || qualite || couchages) sc = setSceneRest(sc, { ...lieux, ...(qualite && { qualiteDuRepos: qualite }), ...(couchages && { couchages }) });
    if (patch.repos.couchages === null && sc.rest?.couchages) sc = { ...sc, rest: champ(sc.rest, 'couchages', undefined) };
  }
  for (const [cle, valeur] of Object.entries(patch.drapeaux ?? {})) sc = valeur === null ? removeSceneFlag(sc, cle) : setSceneFlags(sc, { [cle]: valeur });
  if (patch.musique) sc = setSceneMusic(sc, patch.musique.piste, patch.musique.id);
  if (patch.stations) sc = stationsPatchees(sc, patch.stations);
  if (patch.zoneJouable === null) sc = setZoneJouable(sc, null);
  if (patch.lisiere !== undefined) sc = setLisiere(sc, patch.lisiere);
  return sc;
}

/** La scène `scene` où `p` s'écrit sur ses ancres de bataille (`PatchDeScene.stations`). */
function stationsPatchees(scene: Scene, p: NonNullable<PatchDeScene['stations']>): Scene {
  if ('ajouter' in p) return addStation(scene, p.ajouter);
  if ('retirer' in p) return removeStation(scene, p.retirer);
  return patchStation(scene, p.rang, { ...(p.sceneId === undefined ? {} : { sceneId: p.sceneId }), ...(p.pos ? { pos: p.pos } : {}) });
}

/** Ce que l'inspecteur écrit sur le corps, l'étage, la façade ou la masse de toiture sélectionnée : le type de bâtiment
 *  du corps (`null` : sans type), un champ de sa toiture (`null` : le champ suit), l'exclusion de toiture qu'il retire ;
 *  les pièces que révèle l'étage ou la façade, l'apparence de la façade ; l'étage de la façade ou de la masse ; un
 *  champ de la masse (`null` : le champ se retire). */
export interface PatchDArchitecture {
  style?: ArchitectureBody['style'] | null;
  toiture?: { [K in keyof RoofDefaults]?: RoofDefaults[K] | null };
  retirerExclusion?: number;
  pieces?: string[];
  apparence?: string;
  z?: number;
  masse?: { niveaux?: number; profilDuToit?: BuildingMass['profilDuToit']; pitchDeg?: number; material?: BuildingMass['material']; ridge?: 'x' | 'y' | null; eaveSide?: BuildingMass['eaveSide'] | null };
}

/** Les profils de toit et leur libellé (`roofProfileSchema`). */
export const PROFILS_DE_TOIT = optionsDuNoeud(roofProfileSchema) as [NonNullable<RoofDefaults['profilDuToit']>, string][];

/** Les côtés d'égout bas d'un appentis (`eaveSideSchema`). */
export const COTES_D_EGOUT = eaveSideSchema.options;

/** Les qualités d'une offre de repos, chacune son libellé. */
export const QUALITES_DE_REPOS = optionsDuNoeud(qualiteDeReposSchema) as [QualiteDeRepos, string][];
/** Les environnements d'une scène ; ses ambiances. */
export const ENVIRONNEMENTS = sceneSchema.shape.environment.unwrap().options;
export const AMBIANCES = sceneSchema.shape.ambiance.unwrap().options;

/** Les sortes d'ouverture d'une façade et leur libellé (`facadeFeatureKindSchema`). */
export const SORTES_D_OUVERTURE = optionsDuNoeud(facadeFeatureKindSchema) as [FacadeFeature['kind'], string][];

/** Ce que l'inspecteur écrit sur une ouverture de la façade sélectionnée : sa sorte, sa position et sa largeur le long
 *  de l'arête, son apparence (`apparencesDeLOuverture`) (`null` : le défaut du rendu). */
export interface PatchDOuverture {
  sorte?: FacadeFeature['kind'];
  position?: number | null;
  largeur?: number | null;
  apparence?: string | null;
}

/** Ce que l'inspecteur écrit sur l'arête sélectionnée (`patchWall`) : chaque champ posé, `null` le retire. */
export type PatchDArete = { [K in Exclude<keyof WallSeg, 'x' | 'y' | 'side' | 'z'>]?: WallSeg[K] | null };

/** Ce que l'inspecteur écrit sur l'entité sélectionnée : son type (décor ou fiche), son cap, sa couche ; la lumière
 *  d'un décor (`null` l'éteint), son assise ; un objet de l'inventaire d'un personnage (`inventaireApres`), son
 *  parcours de carrière ; l'équipage exposé à bord ; les entrées de fiche qu'elle couvre (`null` : aucune). */
export interface PatchDEntite {
  ref?: string;
  facing?: Dir8;
  z?: number;
  light?: NonNullable<SceneEntity['light']> | null;
  assise?: boolean;
  objet?: IntentionDObjet;
  /** Le parcours de carrière entier ; sans carrière, il est retiré. */
  parcours?: ParcoursDeCarriere;
  crewIds?: string[];
  couvre?: string[] | null;
}

/** Le nombre de copies d'une troupe (`{ geste: 'troupe' }`), bornes comprises. */
export const BORNES_DE_LA_TROUPE = { min: 2, max: 30 } as const;

/** Ce que l'inspecteur écrit sur le poste d'un emplacement de siège : son engin, son arc (`null` : omni), ses servants,
 *  le chef de pièce en tête. */
export interface PatchDePoste {
  engin?: string;
  arc?: FireArc | null;
  servants?: string[];
}

/** Ce que l'inspecteur écrit sur l'appartenance du personnage sélectionné à la rencontre `rencontre` (`null` : une
 *  rencontre neuve) : enrôlé ou non, son camp, son pilotage par l'IA s'il est allié. */
export interface PatchDeMembre {
  rencontre: string | null;
  enrole?: boolean;
  camp?: Equipe;
  ia?: boolean;
}

/** Ce que l'arête sélectionnée attend de l'auteur avant de s'écrire entière (`wallSegSchema`) : la porte secrète
 *  sans sa difficulté ou sa face, la croisée franchissable sans son allège. La scène reste valide, l'état incomplet
 *  est nommé ici. */
export interface BrouillonDArete {
  secret?: Partial<WallSecret>;
  crossable?: true;
}

/** Un cran de l'historique de l'éditeur : le projet édité et la scène qu'il montre. #3606 */
export interface CranDEdition {
  projet: ProjetDEdition;
  sceneId: string;
  /** Le décalage que ce cran a donné aux calques de la scène `sceneId` en l'agrandissant par l'ouest ou le nord :
   *  l'annuler le leur retire, le rétablir le leur rend. */
  decalage?: { sceneId: string; x: number; y: number };
}

export interface SessionDEdition {
  /** Le projet ouvert et sa scène éditée : le présent de l'historique (`projetEdite`, `sceneEditee`). */
  historique: Historique<CranDEdition>;
  /** Le document du projet ouvert à l'édition (`DOCUMENTS`) : sans sélection, son porteur singulier s'édite. */
  document: SorteDeDocument;
  outil: OutilDeLEditeur;
  z: number;
  pinceau: (typeof PINCEAUX)[number];
  rectangle: boolean;
  sel: Sel;
  geste: GesteEnCours | null;
  /** Le tracé de la volée de l'outil Volée, sur la couche `z` : les cases que le pointeur a basculées, dans l'ordre. */
  volee: readonly Pt[];
  /** Le brouillon de l'arête sélectionnée ; une autre sélection le lève. */
  brouillon: BrouillonDArete | null;
  /** La dernière case qu'un appui a visée, sur la couche `z` de cet appui. */
  pointee: (Pt & { z: number }) | null;
  /** L'entité copiée, ou la dernière entité donnée à coller, que coller pose sur la case pointée ; `null` avant. */
  presse: SceneEntity | null;
  /** Le dépôt d'où le projet s'est ouvert : le projet tel qu'il le porte, et celui qu'un enregistrement en cours lui
   *  écrit. `null` : le projet vient du jeu, il ne s'enregistre pas. */
  depot: { enregistre: ProjetDEdition; enCours: ProjetDEdition | null } | null;
  /** L'hôte sait lancer l'essai de la scène éditée. MyEdO/game#6789 */
  tester: boolean;
  /** Le plateau reste fixe, seuls ses personnages sont à placer et à enrôler. MyEdO/game#6787 */
  placementDePersonnages: boolean;
  /** Les calques de référence du projet, par scène et par couche, et celui de sa carte du monde, hors de l'historique. */
  calques: CalquesDuProjet;
  /** Le calage du calque du plan ouvert (`emplacementOuvert`) : `idle` hors du calage. */
  calage: CalibProgress;
  /** Le défaut de plan suivi depuis la validation (`planDefectKey`), `null` sans lui. */
  defaut: string | null;
  /** L'emplacement du calque dont l'hôte charge la planche, celui du plan ouvert à la demande, `null` sans chargement
   *  en cours : son issue pose le calque neuf à cet emplacement, au cadre de son repère, quel que soit le plan ouvert. */
  chargement: EmplacementDuCalque | null;
  /** Le `Source/` que l'hôte sert : son index, les chapitres chargés et celui qu'il charge (`SourceServie`). */
  source: SourceServie;
  /** Les entrées des fiches de dossier que l'hôte sert, que l'écart du narratif écarte et que `couvre` désigne ; vides
   *  s'il n'en sert aucune, l'écart n'en offrant alors aucune. */
  entreesDeFiche: readonly EntreeNommee[];
  /** Le catalogue que l'hôte sert, sous lequel la session juge chaque geste, sa validation et sa porte du projet ;
   *  l'hôte le remplace à chaque écriture confirmée du Compendium. */
  catalogue: Catalogue;
  /** Les calques que l'hôte gardait étaient d'un autre format, retirés à l'ouverture. */
  ecartes: boolean;
  /** Le plan du lieu sélectionné de la carte du monde, ouvert : le pointeur y va (`planDuLieuOuvert`), et `poi` y est le
   *  point d'intérêt désigné, `null` sans lui ; `null` : le pointeur va au plan du document ouvert. Son lieu est la
   *  sélection, `editer` le ferme quand elle n'en désigne plus aucun (`avecSonPlanDuLieu`). */
  planDuLieu: { poi: string | null } | null;
  /** Le cadre de la carte du monde que montre l'éditeur (`planDuCadre`) : `null`, le monde ; sinon l'id d'une ville à plan
   *  (`Region.plan`), où le pointeur touche et où l'auteur pose. Hors de l'historique, il suit sa ville renommée, remis
   *  au monde quand elle disparaît ou perd son plan ; une sélection que ce cadre ne montre pas y pose le cadre de son
   *  porteur (`avecSonCadre`). MyEdO/game#4277 */
  cadreMontre: IdDeRegion | null;
}

/** Un geste de l'éditeur : choisir l'outil, la taille du pinceau, le rectangle du pinceau de terrain, la couche
 *  éditée ; ajouter une couche au-dessus de la plus haute, retirer la couche éditée ; appuyer, glisser, relâcher
 *  sur un point de la carte ; poser la volée tracée, effacer son tracé ; écrire sur l'arête sélectionnée, ou poser
 *  son brouillon ; écrire sur l'entité sélectionnée, le poste de l'emplacement de siège sélectionné, une place du décor
 *  sélectionné ou l'appartenance du personnage sélectionné à une rencontre ; écrire sur la zone sélectionnée, ou sur la scène ;
 *  sélectionner le porteur de formulaire `porteur` (`selDuPorteur`) ; en ajouter un neuf de sorte `sorte`, par la table
 *  d'écriture de sa sorte (`ECRITURES_DES_PORTEURS`, `creer`), depuis la sélection, avec l'identifiant `avec` que sa
 *  table offre (`avecs`), sélectionné ; orienter la route sélectionnée depuis l'une de ses extrémités, ou dans les deux
 *  sens (`null`, `orienterRoute`) ; donner à l'état sélectionné du narratif la forme neuve `kind` (`formeChangee`) ; ouvrir le plan du lieu `lieu` de la carte du monde ouverte, sélectionné, ou le fermer (`null`, `planDuLieu`) ; montrer de la
 *  carte du monde ouverte le cadre `cadre` (`null` : le monde ; sinon une ville à plan), sans cran, la ville ouverte
 *  sélectionnée, ou au retour vers un cadre qui la contient la ville quittée (`cadreMontre`) ; donner à la région sélectionnée, sans plan, un
 *  plan, par la table de sa sorte, son symbole au centre de la carte que l'écriture reprojette (`reprojeter`) ; retirer le point
 *  d'intérêt désigné sur ce plan (`retirerPoi`), ou le faire viser la scène `scene` ou le service `service` du lieu (`ciblerPoi`) ; ajouter au lieu
 *  sélectionné un établissement du type `kind` (`typesDEtablissement`, `etablissementAjoute`), faire vendre à son établissement
 *  d'hébergement `etablissement` le couchage du livre `couchage` ou le lui retirer (`couchageAjoute`, `couchageRetire`) ; ouvrir le document `document` du projet (`ouvrirLeDocument`) ; écrire
 *  une valeur au chemin `chemin` du formulaire du porteur `porteur` (`formulaireDe`, `undefined`
 *  retire le champ, ou l'objet ou l'élément d'un retrait déclaré, `retraitsDuPorteur`), y monter l'élément de liste au chemin `chemin` avant le précédent (`avecLElementMonte`), ou y resceller l'adresse de prose au chemin `chemin` après relecture (`avecLAdresseRescellee`) ; nommer l'entité, l'entrée, le
 *  déclencheur, le dialogue, la rencontre, la zone d'effet ou le corps sélectionné, ou sans sélection le porteur singulier du
 *  document ouvert qui se nomme (`gestesDuSingulier`, la scène) (`nom` absent : l'entité
 *  reprend le nom de sa fiche ; le déclencheur, le dialogue et la rencontre y prennent leur identifiant, par la table de leur
 *  sorte, `renommer`) ;
 *  changer l'identifiant de la zone d'effet sélectionnée, de l'élément `element` de la sous-collection à clé du porteur
 *  sélectionné (l'action d'un décor, le nœud d'un dialogue, par la table, `renommerElement`), adressé par son parent
 *  `parent` quand sa clé n'est unique que dans lui (la réponse d'un nœud), ou sans sélection du
 *  porteur singulier du document ouvert qui s'identifie (`gestesDuSingulier`, la scène) ; éditer une autre scène du projet, en ajouter une vide, dupliquer
 *  ou retirer l'éditée ; changer la couche de l'entrée sélectionnée ; copier l'entité sélectionnée, coller
 *  sur la case pointée la copie ou l'entité `entite` donnée (`pasteEntity`), la dupliquer ; poser une troupe de `nombre` copies du personnage sélectionné (`poserUneTroupe`,
 *  `nombre` entre `BORNES_DE_LA_TROUPE`) ; faire du personnage sélectionné, ou de l'établissement
 *  `etablissement` du lieu sélectionné, ce que tire le générateur `generateur`, les dés `des` de ses étapes imposés, relancer
 *  l'étape `etape` de son tirage (`sessionApresTirage`), ou le figer : la cible perd son tirage et garde le reste ; supprimer la sélection, par la table de sa sorte s'il y a lieu (`projetSansLePorteur`),
 *  ou l'élément `element` de la sous-collection à clé du porteur sélectionné (le stade d'un indice, la valeur d'un état,
 *  par la table, `retirerElement`),
 *  sans elle le porteur singulier du document ouvert qui se retire (la carte du monde), la scène redevenant ouverte ; annuler, rétablir ; enregistrer au dépôt, puis l'issue de cette écriture ;
 *  mettre la scène à l'essai, que l'hôte joue (`essaiDeLaScene`), la session telle quelle ;
 *  demander la planche du calque du plan ouvert (`emplacementOuvert`), puis l'issue de son chargement, l'image lue ou
 *  rien ; régler ce calque, le caler, le retirer ; l'issue du chargement du chapitre attendu, son texte ou rien. */
export type GesteDEdition =
  | { geste: 'outil'; outil: OutilDeLEditeur }
  | { geste: 'pinceau'; taille: (typeof PINCEAUX)[number] }
  | { geste: 'rectangle'; actif: boolean }
  | { geste: 'couche'; z: number }
  | { geste: 'ajouterCouche' }
  | { geste: 'retirerCouche' }
  | { geste: 'appui' | 'glisse' | 'relache'; point: PointDeCarte }
  | { geste: 'poserVolee' }
  | { geste: 'arete'; patch?: PatchDArete; brouillon?: BrouillonDArete | null }
  | { geste: 'entite'; patch: PatchDEntite }
  | { geste: 'poste'; patch: PatchDePoste }
  | { geste: 'place'; place: string; occupant: SeatOccupant | null }
  | { geste: 'membre'; patch: PatchDeMembre }
  | { geste: 'zone'; patch: PatchDeZone }
  | { geste: 'selectionner'; porteur: { sorte: SorteDePorteur; id: string } }
  | { geste: 'ajouter'; sorte: SorteDePorteur; avec?: string }
  | { geste: 'sens'; depuis: string | null }
  | { geste: 'forme'; kind: FormeDEtatKind }
  | { geste: 'planDuLieu'; lieu: string | null }
  | { geste: 'cadreMontre'; cadre: IdDeRegion | null }
  | { geste: 'donnerUnPlan' }
  | { geste: 'retirerPoi' }
  | { geste: 'ciblerPoi'; cible: { scene: string } | { service: string } }
  | { geste: 'ajouterEtablissement'; kind: string }
  | { geste: 'ajouterCouchage' | 'retirerCouchage'; etablissement: string; couchage: CouchageDAuberge['id'] }
  | { geste: 'document'; document: SorteDeDocument }
  | { geste: 'valeur'; porteur: { sorte: SorteDePorteur; id: string }; chemin: Segment[]; valeur?: unknown }
  | { geste: 'monter'; porteur: { sorte: SorteDePorteur; id: string }; chemin: Segment[] }
  | { geste: 'resceller'; porteur: { sorte: SorteDePorteur; id: string }; chemin: Segment[] }
  | { geste: 'corps'; id: string }
  | { geste: 'batir'; ouvrage: Ouvrage }
  | { geste: 'architecture'; patch: PatchDArchitecture }
  | { geste: 'baie'; id: string | null; patch: PatchDOuverture | null }
  | { geste: 'scene'; patch: PatchDeScene }
  | { geste: 'avertissement'; rang: number }
  | { geste: 'scenes'; quoi: 'aller'; id: string }
  | { geste: 'scenes'; quoi: 'ajouter' | 'dupliquer' | 'retirer' }
  | { geste: 'nommer'; nom?: string }
  | { geste: 'identifier'; id: string; element?: string; parent?: string }
  | { geste: 'entree'; z: number }
  | { geste: 'copier' }
  | { geste: 'coller'; entite?: SceneEntity }
  | { geste: 'dupliquer' }
  | { geste: 'troupe'; nombre: number }
  | { geste: 'tirer'; generateur: string; etablissement?: string; des?: TirageDuGenerateur['des'] }
  | { geste: 'relancer'; etape: string; etablissement?: string }
  | { geste: 'figer'; etablissement?: string }
  | { geste: 'supprimer'; element?: string }
  | { geste: 'effacerVolee' }
  | { geste: 'annuler' }
  | { geste: 'retablir' }
  | { geste: 'enregistrer' }
  | { geste: 'tester' }
  | { geste: 'enregistrement'; reussi: boolean }
  | { geste: 'planche' }
  | { geste: 'chargement'; image: { largeur: number; hauteur: number } | null }
  | { geste: 'calque'; reglage: ReglageDuCalque }
  | { geste: 'caler'; actif: boolean }
  | { geste: 'retirerCalque' }
  | { geste: 'chapitre'; book: string; ch: string; texte: string | null };

/** Le projet édité : le présent de l'historique. */
export const projetEdite = (s: SessionDEdition): ProjetDEdition => s.historique.present.projet;

/** L'id de la scène éditée du projet. */
export const idDeLaSceneEditee = (s: SessionDEdition): string => s.historique.present.sceneId;

/** La scène que montre le cran `c`. */
const sceneDuCran = (c: CranDEdition): Scene => c.projet.scenes.find((sc) => sc.id === c.sceneId)!;

/** La scène éditée : celle qui s'écrit. */
export const sceneEditee = (s: SessionDEdition): Scene => sceneDuCran(s.historique.present);

/** La vue de la scène éditée de la session `s`, comme en jeu (`sceneEnJeu`) : ses navires posés par leurs ponts, sa
 *  lisière semée. L'hôte la montre, le pointeur y vise les ponts, ses couches sont celles qu'on édite ; les écritures
 *  vont à la scène éditée, qui ne porte de chaque navire que son entité et de sa lisière que son type. */
export const vueDeLaScene = (s: SessionDEdition): Scene => sceneEnJeu(sceneEditee(s), s.catalogue);

/** Les ids d'entité des autres scènes du projet, la vue sur laquelle on marche (ses navires posés, sans le semis de sa
 *  lisière, que les copies recouvrent) et la flottaison des coques éditées. MyEdO/game#6459 */
function contexteDesCopies(s: SessionDEdition) {
  const scene = sceneEditee(s);
  return { catalogue: s.catalogue, presetDe: presetDuNarratif(projetEdite(s).narratif), autres: idsDesAutresScenes(scenesEnProjet(s)), vue: poserLesNavires(scene, s.catalogue), flottaison: (entite: SceneEntity) => flottaisonDuNavire(scene, entite, s.catalogue) };
}

/** La couche `z` est-elle l'une de la vue de `scene` (`sceneEnJeu`) ? */
const coucheVue = (scene: Scene, z: number, cat: Catalogue): boolean => sceneEnJeu(scene, cat).layers.some((l) => l.z === z);

/** Le lieu sélectionné de la carte du monde de la session `s` ; `undefined` sans lui. */
const lieuDeLaSelection = (s: SessionDEdition): MapPlace | undefined =>
  s.sel?.type === FORMULAIRES.lieu.sel ? projetEdite(s).worldMap?.places.find((p) => p.id === (s.sel as { id: string }).id) : undefined;

/** La session `s` où le lieu sélectionné (`lieuDeLaSelection`) reçoit le patch `patch(lieu)` (`majLieu`), telle quelle sans
 *  lieu sélectionné, quand `patch` refuse (`undefined`) ou ne change rien (`ecrireSurLesPorteurs`). */
function avecLeLieuPatche(s: SessionDEdition, patch: (lieu: MapPlace) => PatchDeLieu | undefined): SessionDEdition {
  const carte = projetEdite(s).worldMap;
  const lieu = lieuDeLaSelection(s);
  const patche = lieu && patch(lieu);
  return carte && lieu && patche ? ecrireSurLesPorteurs(s, 'lieu', DOCUMENTS.carte.ecrire(projetEdite(s), idDeLaSceneEditee(s), majLieu(carte, lieu.id, patche))) : s;
}

/** La session qui édite la première scène du projet `projet`, à l'outil de sélection, sur la couche 0 ; `duDepot` :
 *  le projet est celui que le dépôt porte, où il s'enregistre ; `tester`, l'hôte sert l'essai de la scène ;
 *  `placementDePersonnages`, seuls les gestes de placement sont ouverts ;
 *  `gardes`, les calques que l'hôte gardait pour lui (`calquesLus`), retirés s'ils sont d'un autre format ;
 *  `manifeste`, l'index des chapitres du `Source/` que l'hôte sert, sans aucun chapitre chargé ;
 *  `entreesDeFiche`, les entrées des fiches de dossier que l'hôte sert ; `catalogue`, le catalogue que l'hôte sert. */
export function ouvrirLEdition(projet: ProjetDEdition, { duDepot, tester = false, placementDePersonnages = false, gardes, manifeste = null, entreesDeFiche = [] }: { duDepot: boolean; tester?: boolean; placementDePersonnages?: boolean; gardes?: unknown; manifeste?: Manifeste | null; entreesDeFiche?: readonly EntreeNommee[] }, catalogue: Catalogue = catalogueDuProcessus()): SessionDEdition {
  const calques = gardes === undefined ? SANS_CALQUE : calquesLus(gardes);
  return {
    historique: historiqueDe({ projet, sceneId: projet.scenes[0].id }), document: 'scene', outil: { mode: 'selection' }, z: 0, pinceau: 1, rectangle: false, sel: null, geste: null, volee: [], brouillon: null, pointee: null, presse: null,
    tester, placementDePersonnages, depot: duDepot ? { enregistre: projet, enCours: null } : null,
    calques: calques ?? SANS_CALQUE, calage: { step: 'idle' }, chargement: null, ecartes: calques === null, defaut: null,
    source: sourceServie(manifeste), entreesDeFiche, catalogue, planDuLieu: null, cadreMontre: null,
  };
}

/** Le calage au repos. */
const HORS_DU_CALAGE: CalibProgress = { step: 'idle' };

/** L'emplacement du calque du plan ouvert de la session `s`, par document : la couche éditée de la scène éditée, la
 *  carte du monde ; `undefined` sur un autre document, et quand le plan d'un lieu est ouvert (`planDuLieuOuvert`). La
 *  table vit dans la fonction : la fermeture d'appels de la garde #841 la suit depuis `editer`. */
export function emplacementOuvert(s: SessionDEdition): EmplacementDuCalque | undefined {
  if (planDuLieuOuvert(s)) return undefined;
  const emplacements: { readonly [K in SorteDeDocument]?: () => EmplacementDuCalque } = {
    scene: () => ({ sur: 'scene', sceneId: idDeLaSceneEditee(s), z: s.z }),
    carte: () => ({ sur: 'carte' }),
  };
  return emplacements[s.document]?.();
}

/** Le calque du plan ouvert de la session `s` (`emplacementOuvert`), `undefined` sans lui. */
export function calqueOuvert(s: SessionDEdition): CalqueDeReference | undefined {
  const e = emplacementOuvert(s);
  return e && repereDu(e).calque(s.calques, e);
}

/** Les calques de la session `s`, ceux de la scène `sceneId` décalés de `d` cases. */
function calquesDecales(s: SessionDEdition, sceneId: string, d: { x: number; y: number }): CalquesDuProjet {
  const siens = s.calques.scenes[sceneId];
  if (!siens) return s.calques;
  const decales = Object.fromEntries(Object.entries(siens).map(([z, c]) => [z, { ...c, calage: { ...c.calage, tx: c.calage.tx + d.x, ty: c.calage.ty + d.y } }]));
  return { ...s.calques, scenes: { ...s.calques.scenes, [sceneId]: decales } };
}

/** Les calques de la session `s`, celui de l'emplacement `e` posé à `calque`, retiré s'il est `null`. */
const avecLeCalque = (s: SessionDEdition, e: EmplacementDuCalque, calque: CalqueDeReference | null): CalquesDuProjet => repereDu(e).avec(s.calques, e, calque);

/** La session `s` en calage, son calage avancé de l'appui au point `f` du plan ouvert sur son calque, par le repère de
 *  son emplacement (`caler`) ; le calque calé au second nœud. Telle quelle sans calque. */
function caleeAuPoint(s: SessionDEdition, f: PointDeCarte['f']): SessionDEdition {
  const e = emplacementOuvert(s);
  const calque = calqueOuvert(s);
  if (!e || !calque) return s;
  const pas = caler(s.calage, calque, repereDu(e), f);
  return { ...s, calage: pas.progress, ...(pas.transform ? { calques: avecLeCalque(s, e, { ...calque, calage: pas.transform }) } : {}) };
}

/** Ce que rend `passer`, qui passe un projet par la porte (`parseProject`), ou le refus de la porte au geste `geste`,
 *  dit à l'auteur (`refusDeLaPorteDuProjet`). */
function aLaPorte<T>(geste: GesteDePorte, passer: () => T): { ok: true; valeur: T } | { ok: false; refus: string } {
  try {
    return { ok: true, valeur: passer() };
  } catch (err) {
    if (!(err instanceof ProjetRefuse)) throw err;
    return { ok: false, refus: refusDeLaPorteDuProjet(err, geste).message };
  }
}

/** Le projet `lu` que sert le dépôt, prose matérialisée, passé par la porte sous le catalogue `cat` que l'hôte sert, ou
 *  son refus. */
export const projetDuDepot = (lu: unknown, cat: Catalogue = catalogueDuProcessus()) => aLaPorte('ouverture', () => parseProject(lu, cat));

/** Le document du projet édité de la session `s` (`documentDeProjet`). */
function documentEdite(s: SessionDEdition): ProjectDoc {
  const { scenes, worldMap, activeAxes, narratif, ...identite } = projetEdite(s);
  return documentDeProjet(identite, scenes, { worldMap, activeAxes, narratif });
}

/** Le texte que l'enregistrement de la session `s` écrit au dépôt : son projet édité, passé par la porte, en forme
 *  dépôt (`texteDuDepot`) ; ou le refus de la porte. */
export function texteAEnregistrer(s: SessionDEdition) {
  const doc = documentEdite(s);
  return aLaPorte('export', () => (parseProject(doc, s.catalogue), texteDuDepot(doc, s.catalogue)));
}

/** L'essai de la scène éditée de la session `s` : son projet édité, passé par la porte, et ce qui construit son
 *  lancement, la scène éditée à l'entrée, joué par le groupe vitrine (`groupeVitrine`), à l'ouverture de la partie ;
 *  ou le refus de la porte. */
export function essaiDeLaScene(s: SessionDEdition) {
  const doc = documentEdite(s);
  return aLaPorte('test', (): ((idNeuf: FabriqueDId) => LancementDeScenario) => {
    const projet = parseProject(doc, s.catalogue);
    return (idNeuf) => lancementDuProjet(projet, groupeVitrine(idNeuf, s.catalogue), idDeLaSceneEditee(s), null);
  });
}

/** Le plan de la volée tracée de la session `s` vers l'étage de son outil, lu sur la vue (`planStairFlight`,
 *  `vueDeLaScene`) : jusqu'au pont d'un navire aussi ; refusé sur une couche que seuls les ponts d'un navire posent, où
 *  la volée ne s'écrirait pas ; `null` hors de l'outil Volée. */
export function planDeLaVolee(s: SessionDEdition): StairFlightPlan | null {
  if (s.outil.mode !== 'escalier') return null;
  if (!sceneEditee(s).layers.some((l) => l.z === s.z)) return { ok: false, reason: `couche z${s.z} des seuls ponts d'un navire : la volée ne s'y écrit pas` };
  return planStairFlight(vueDeLaScene(s), s.volee, s.z, s.outil.toZ, s.catalogue);
}

/** Le corps de la sélection d'architecture `sel`, `undefined` hors d'elle. */
const corpsDeLaSelection = (sel: Sel): string | undefined => {
  if (sel?.type === 'architectureBody') return sel.id;
  return sel?.type === 'architectureStorey' || sel?.type === 'architecturePart' || sel?.type === 'facadeSection' || sel?.type === 'roofSection' ? sel.bodyId : undefined;
};

/** Le corps actif de la session `s` : celui de la sélection, sinon le premier de la scène ; `null` sans corps. */
export function corpsActif(s: SessionDEdition): ArchitectureBody | null {
  const corps = sceneEditee(s).architecture ?? [];
  const id = corpsDeLaSelection(s.sel);
  return corps.find((c) => c.id === id) ?? corps[0] ?? null;
}

/** L'étage du corps actif de la session `s` sur sa couche éditée, `null` sans lui. */
export const etageActif = (s: SessionDEdition): ArchitectureStorey | null => corpsActif(s)?.storeys.find((e) => e.z === s.z) ?? null;

/** Le contexte du pointeur de la session sur la scène : l'outil d'architecture y est la sélection, en mode
 *  architecture ; le crénelage, la sélection en mode architecture à l'action façade, préréglée sur son apparence ;
 *  l'outil navire, que l'appui joue sans lui, la sélection, comme ceux de la carte du monde. */
function contexte(s: SessionDEdition): ContexteDuPointeur {
  const outil = s.outil;
  const architecture = outil.mode === 'crenelage' ? { z: s.z, action: 'facade' as const, bodyId: corpsActif(s)?.id ?? null, apparence: outil.apparence }
    : outil.mode === 'architecture' ? { z: s.z, action: outil.action === 'facade' ? 'facade' as const : 'selection' as const, bodyId: corpsActif(s)?.id ?? null } : null;
  return { tool: outil.mode === 'architecture' || outil.mode === 'crenelage' || outil.mode === 'navire' || outil.mode === 'lieu' || outil.mode === 'chemin' || outil.mode === 'epingler' || outil.mode === 'region' || estOutilDuDecor(outil) ? { mode: 'selection' } : outil, z: s.z, brush: s.pinceau, encId: '', encRef: '', layers: TOUS_LES_CALQUES, placementDePersonnages: s.placementDePersonnages, sel: s.sel, terrainRect: s.rectangle, architecture, catalogue: s.catalogue, autres: idsDesAutresScenes(scenesEnProjet(s)) };
}

/** Si le clic de la session `s` tire une exclusion de toiture du corps actif. */
const enExclusion = (s: SessionDEdition): boolean => s.outil.mode === 'architecture' && s.outil.action === 'exclusion' && corpsActif(s) !== null;

/** Pourquoi l'outil d'architecture de la session `s` ne bâtit pas `ouvrage`, `null` s'il le bâtit. */
export function refusDOuvrage(s: SessionDEdition, ouvrage: Ouvrage): 'sansCorps' | 'sansEtage' | 'sansCase' | null {
  if (ouvrage !== 'corps' && !corpsActif(s)) return 'sansCorps';
  if ((ouvrage === 'partie' || ouvrage === 'masse') && !etageActif(s)) return 'sansEtage';
  return ouvrage !== 'etage' && s.pointee?.z !== s.z ? 'sansCase' : null;
}

/** La session `s` où l'outil d'architecture bâtit `ouvrage`, sélectionné ; telle quelle s'il ne le bâtit pas. L'étage
 *  bâti devient la couche éditée. */
function batir(s: SessionDEdition, ouvrage: Ouvrage): SessionDEdition {
  if (refusDOuvrage(s, ouvrage)) return s;
  const scene = sceneEditee(s);
  const corps = corpsActif(s);
  const etage = etageActif(s);
  const caseSeule = s.pointee && { x: s.pointee.x, y: s.pointee.y, w: 1, h: 1 };
  if (ouvrage === 'corps') {
    const out = addArchitectureBody(scene, undefined, caseSeule!);
    return ecrire(s, out.scene, { type: 'architectureBody', id: out.id });
  }
  if (ouvrage === 'etage') {
    const out = addStoreyAbove(scene, corps!.id, s.catalogue)!;
    return { ...ecrire(s, out.scene, { type: 'architectureStorey', bodyId: corps!.id, id: out.id }), z: out.z };
  }
  if (ouvrage === 'partie') {
    const out = addArchitecturePart(scene, corps!.id, etage!.id, caseSeule!)!;
    return ecrire(s, out.scene, { type: 'architecturePart', bodyId: corps!.id, storeyId: etage!.id, id: out.id });
  }
  const out = addBuildingMass(scene, corps!.id, caseSeule!, s.z, s.catalogue)!;
  return ecrire(s, out.scene, { type: 'roofSection', bodyId: corps!.id, id: out.id });
}

/** La scène `scene` où `patch` s'écrit sur le corps ou l'étage sélectionné par `sel` ; telle quelle hors d'eux. */
function architecturePatchee(scene: Scene, sel: Sel, patch: PatchDArchitecture, cat: Catalogue): Scene {
  if (sel?.type === 'architectureBody') {
    const type = patch.style === undefined ? scene : patchArchitectureBody(scene, sel.id, { style: patch.style ?? undefined }, cat);
    const toiture = Object.entries(patch.toiture ?? {}).reduce((sc, [champ, v]) => poseToitureDuCorps(sc, sel.id, champ as keyof RoofDefaults, v ?? undefined, cat), type);
    return patch.retirerExclusion === undefined ? toiture : removeRoofExclusion(toiture, sel.id, patch.retirerExclusion, cat);
  }
  if (sel?.type === 'roofSection') {
    const champs = { ...patch.masse, ...(patch.z !== undefined ? { z: patch.z } : {}) };
    return patchBuildingMass(scene, sel.bodyId, sel.id, Object.fromEntries(Object.entries(champs).map(([k, v]) => [k, v ?? undefined])));
  }
  if (sel?.type === 'architectureStorey' && patch.pieces) return patchArchitectureStorey(scene, sel.bodyId, sel.id, { roomZoneIds: patch.pieces });
  if (sel?.type !== 'facadeSection') return scene;
  const avecLesPieces = patch.pieces || patch.apparence
    ? patchFacadeSection(scene, sel.bodyId, sel.id, { ...(patch.pieces ? { roomZoneIds: patch.pieces } : {}), ...(patch.apparence ? { appearance: patch.apparence } : {}) })
    : scene;
  return patch.z === undefined ? avecLesPieces : setFacadeSectionZ(avecLesPieces, sel.bodyId, sel.id, patch.z);
}

/** La scène `scene` où la façade sélectionnée par `sel` gagne une ouverture (`id` nul), la perd (`patch` nul) ou voit
 *  l'ouverture `id` patchée ; telle quelle hors d'une façade. */
function ouverturePosee(scene: Scene, sel: Sel, id: string | null, patch: PatchDOuverture | null, cat: Catalogue): Scene {
  if (sel?.type !== 'facadeSection') return scene;
  if (id === null) return addFacadeFeature(scene, sel.bodyId, sel.id)?.scene ?? scene;
  if (patch === null) return removeFacadeFeature(scene, sel.bodyId, sel.id, id);
  const actuelle = scene.architecture?.find((b) => b.id === sel.bodyId)?.facades.find((f) => f.id === sel.id)?.features?.find((f) => f.id === id);
  // Une autre sorte garde l'apparence que son catalogue (`apparencesDeLOuverture`) nomme, sinon la retire.
  const apparence = patch.apparence !== undefined ? patch.apparence ?? undefined
    : patch.sorte && actuelle?.appearance !== undefined && !apparencesDeLOuverture(patch.sorte, cat).some((a) => a.id === actuelle.appearance) ? undefined
    : actuelle?.appearance;
  return patchFacadeFeature(scene, sel.bodyId, sel.id, id, {
    ...(patch.sorte ? { kind: patch.sorte } : {}),
    ...(patch.position !== undefined ? { offset: patch.position ?? undefined } : {}),
    ...(patch.largeur !== undefined ? { width: patch.largeur ?? undefined } : {}),
    ...(apparence !== actuelle?.appearance ? { appearance: apparence } : {}),
  });
}

/** Le tracé `volee` où la case `p` bascule : retirée si elle y est, ajoutée au bout sinon. */
const basculer = (volee: readonly Pt[], p: Pt): readonly Pt[] =>
  volee.some((c) => c.x === p.x && c.y === p.y) ? volee.filter((c) => c.x !== p.x || c.y !== p.y) : [...volee, { x: p.x, y: p.y }];

/** L'effet d'un pas du pointeur porté à la session ; une sélection désignée lève le brouillon. */
function porter(s: SessionDEdition, effet: EffetDuPointeur): SessionDEdition {
  return {
    ...s,
    ...(effet.architectureFinie && s.outil.mode === 'architecture' ? { outil: { mode: 'architecture', action: 'selection' } } : {}),
    ...(effet.sel !== undefined ? { brouillon: null } : {}),
    geste: effet.geste,
    ...(effet.volee ? { volee: basculer(s.volee, effet.volee) } : {}),
    ...(effet.scene ? { historique: avecLaScene(s, effet.scene, effet.cran === true) } : {}),
    ...(effet.sel !== undefined ? { sel: effet.sel } : {}),
  };
}

/** L'effet d'un pas du pointeur sur le plan de la carte du monde porté à la session ; une sélection désignée lève le
 *  brouillon. */
function porterSurLaCarte(s: SessionDEdition, effet: EffetSurLaCarte): SessionDEdition {
  const { projet, sceneId } = s.historique.present;
  return {
    ...s,
    geste: effet.geste,
    ...(effet.sel !== undefined ? { sel: effet.sel, brouillon: null } : {}),
    ...(effet.carte ? { historique: poser(s.historique, { projet: DOCUMENTS.carte.ecrire(projet, sceneId, effet.carte), sceneId }, effet.cran === true) } : {}),
  };
}

/** La carte du monde éditée de la session `s`, ouverte : `ouvrirLeDocument` la pose au projet. */
const carteEditee = (s: SessionDEdition): WorldMap => projetEdite(s).worldMap!;

/** L'appui, le glissé et le relâché du pointeur sur le plan d'un document de la session. */
type PointeurDuDocument = { readonly [G in 'appui' | 'glisse' | 'relache']: (s: SessionDEdition, point: PointDeCarte) => SessionDEdition };

/** Le pointeur sur la scène : l'appui de l'outil navire pose le navire à la case pointée, celui de l'exclusion de toiture ouvre son rectangle, celui de la
 *  sélection sur la poignée de la sélection la saisit ; le relâché de l'exclusion la pose ; sinon le pointeur de la
 *  scène (`appuyer`, `glisser`, `relacher`). */
const pointeurDeLaScene = (): PointeurDuDocument => ({
  appui: (s, point) => {
    const scene = sceneEditee(s);
    const pointee = { ...point.case, z: s.z };
    if (s.outil.mode === 'navire') {
      const pose = poserUnNavire(scene, idsDesAutresScenes(scenesEnProjet(s)), s.outil.ref, point.case, s.z, s.outil.cap, s.catalogue);
      return pose ? { ...ecrire(s, pose.scene, { type: 'entity', id: pose.id }), pointee } : { ...s, pointee };
    }
    if (enExclusion(s)) return { ...s, geste: { sorte: 'rectangle', depart: point.case, rect: rectFrom(point.case, point.case) }, pointee };
    const poignee = s.outil.mode === 'selection' || (s.outil.mode === 'architecture' && s.outil.action === 'selection') ? poigneeDeLaSelection(scene, s.sel, s.z) : null;
    const saisie = poignee?.x === point.case.x && poignee.y === point.case.y;
    return { ...(saisie ? { ...s, geste: saisirLaPoignee(contexte(s)) } : porter(s, appuyer(scene, contexte(s), point))), pointee };
  },
  glisse: (s, point) => porter(s, glisser(sceneEditee(s), contexte(s), s.geste, point)),
  relache: (s, point) => {
    const scene = sceneEditee(s);
    const corps = corpsActif(s);
    if (enExclusion(s) && s.geste?.sorte === 'rectangle' && corps) {
      const exclue = addRoofExclusion(scene, corps.id, s.z, rectFrom(s.geste.depart, point.case), s.catalogue);
      return { ...ecrire(s, exclue, { type: 'architectureBody', id: corps.id }), geste: null, outil: { mode: 'architecture', action: 'selection' } };
    }
    return porter(s, relacher(scene, contexte(s), s.geste, point));
  },
});

/** Le pointeur sur le cadre montré de la carte du monde (`appuyerSurLaCarte`, `glisserSurLaCarte`, `relacherSurLaCarte`,
 *  `cadreMontre`), les lieux neufs liés à la première scène du projet. */
const pointeurDeLaCarte = (): PointeurDuDocument => ({
  appui: (s, point) => porterSurLaCarte(s, appuyerSurLaCarte(carteEditee(s), s.cadreMontre, projetEdite(s).scenes, s.outil, s.geste, s.sel, point, s.catalogue)),
  glisse: (s, point) => porterSurLaCarte(s, glisserSurLaCarte(carteEditee(s), s.geste, point)),
  relache: (s, point) => porterSurLaCarte(s, relacherSurLaCarte(carteEditee(s), s.cadreMontre, s.geste, point, s.catalogue)),
});

/** Le plan du lieu ouvert de la session `s` (`SessionDEdition.planDuLieu`) : son lieu, la sélection, au projet, et son
 *  point d'intérêt désigné, s'il est à ce lieu ; `undefined` s'il n'est pas ouvert ou que la sélection ne désigne aucun
 *  lieu de la carte. */
export function planDuLieuOuvert(s: SessionDEdition): { lieu: MapPlace; poi: string | null } | undefined {
  const { planDuLieu: plan, sel } = s;
  const lieu = plan && sel && 'id' in sel && sel.type === FORMULAIRES.lieu.sel ? projetEdite(s).worldMap?.places.find((p) => p.id === sel.id) : undefined;
  return lieu ? { lieu, poi: lieu.poi?.some((x) => x.id === plan!.poi) ? plan!.poi : null } : undefined;
}

/** La cible `cible` d'un point d'intérêt du lieu `lieu` : la scène du projet parmi `scenes`, dont il prend le nom
 *  (`poiNeuf`), ou un service résolu du lieu (`placeServices`) ; `undefined` hors d'eux. #4277 */
function cibleDuPoi(scenes: readonly Pick<Scene, 'id' | 'label'>[], lieu: MapPlace, cible: { scene: string } | { service: string }, cat: Catalogue): CibleDuPoi | undefined {
  if ('service' in cible) return placeServices(lieu, undefined, cat).some((sv) => sv.id === cible.service) ? { service: { id: cible.service } } : undefined;
  const scene = scenes.find((sc) => sc.id === cible.scene);
  return scene && { label: scene.label, sceneId: { id: scene.id } };
}

/** Le cadre de la carte `carte` qui montre le porteur de la carte que désigne la sélection de la session `s` : le cadre
 *  `cadre` s'il le montre, sinon le sien : celui d'un lieu montré en lui-même (`noeudsDuCadre`, `cadreDe`) ; d'une
 *  route tracée au cadre que l'éditeur montre (`planDuCadre`), sinon le sien ; d'une région, la ville
 *  dont le cadre la porte (`villeDe`), ou dont le symbole la montre ; d'un élément du décor, la ville dont le plan
 *  porte ce décor (`porteurDuProjet`). `cadre` sans porteur de la carte sélectionné. MyEdO/game#4277 */
function cadreDeLaSelection(s: SessionDEdition, carte: WorldMap, cadre: IdDeRegion | null): IdDeRegion | null {
  const porteur = s.sel ? porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s)) : undefined;
  if (!porteur || accesDe(porteur.sorte).document !== 'carte') return cadre;
  const regions = carte.regions ?? [];
  const noeuds = noeudsDuCadre(carte, cadre);
  const propre = (id: string) => noeuds.get(id)?.id === id;
  const cadres: { readonly [S in SorteDePorteur]?: () => IdDeRegion | null } = {
    lieu: () => (propre(porteur.id) ? cadre : cadreDe(carte, { lieu: carte.places.find((p) => p.id === porteur.id)!.id })),
    route: () => {
      const route = carte.routes.find((r) => r.id === porteur.id)!;
      return planDuCadre(carte, cadre, carte, () => undefined, s.catalogue).routes.some((r) => r.route === route.id) ? cadre : cadreDe(carte, { route: route.id });
    },
    region: () => {
      const sienne = villeDe(regions, regions.find((r) => r.id === porteur.id))?.id ?? null;
      return sienne === cadre || propre(porteur.id) ? cadre : sienne;
    },
    carte: () => cadre,
  };
  const sien = cadres[porteur.sorte];
  if (sien) return sien();
  const { chemin } = porteurDuProjet(accesDe(porteur.sorte), projetEdite(s), idDeLaSceneEditee(s), porteur.id)!;
  return chemin[0] === 'regions' ? regions[chemin[1] as number].id : null;
}

/** La session `s`, venue de `avant` par le geste `g`, à son cadre montré (`cadreMontre`) : remis au monde quand sa
 *  ville disparaît ou perd son plan ; une sélection neuve hors du pointeur, qui ne désigne que ce que le cadre montre,
 *  celui qui montre son porteur (`cadreDeLaSelection`). MyEdO/game#4277 */
function avecSonCadre(avant: SessionDEdition, g: GesteDEdition, s: SessionDEdition): SessionDEdition {
  const carte = projetEdite(s).worldMap;
  const tenu = carte?.regions?.some((r) => r.id === s.cadreMontre && r.plan) ? s.cadreMontre : null;
  const pointe = g.geste === 'appui' || g.geste === 'glisse' || g.geste === 'relache';
  const cadre = carte && !pointe && s.sel !== avant.sel ? cadreDeLaSelection(s, carte, tenu) : tenu;
  return cadre === s.cadreMontre ? s : { ...s, cadreMontre: cadre };
}

/** La session `s`, son plan du lieu fermé si la sélection n'en désigne plus le lieu (`planDuLieuOuvert`). */
const avecSonPlanDuLieu = (s: SessionDEdition): SessionDEdition => (s.planDuLieu && !planDuLieuOuvert(s) ? { ...s, planDuLieu: null } : s);

/** L'effet d'un pas du pointeur sur le plan du lieu ouvert porté à la session : la carte écrite comme sur son plan
 *  (`porterSurLaCarte`), le point d'intérêt désigné. */
function porterSurLePlanDuLieu(s: SessionDEdition, effet: EffetSurLePlanDuLieu): SessionDEdition {
  const portee = porterSurLaCarte(s, effet);
  return effet.poi === undefined ? portee : { ...portee, planDuLieu: { poi: effet.poi } };
}

/** Le pointeur sur le plan du lieu ouvert (`appuyerSurLePlanDuLieu`, `glisserSurLePlanDuLieu`), les points neufs menant
 *  à la première scène du projet ; le relâché finit le geste. */
const pointeurDuPlanDuLieu = (): PointeurDuDocument => ({
  appui: (s, point) => porterSurLePlanDuLieu(s, appuyerSurLePlanDuLieu(carteEditee(s), planDuLieuOuvert(s)!.lieu.id, projetEdite(s).scenes, s.outil.mode, point)),
  glisse: (s, point) => porterSurLePlanDuLieu(s, glisserSurLePlanDuLieu(carteEditee(s), planDuLieuOuvert(s)!.lieu.id, s.geste, point)),
  relache: (s) => ({ ...s, geste: null }),
});

/** Le pointeur de la session `s` : celui du plan du lieu ouvert (`planDuLieuOuvert`, `pointeurDuPlanDuLieu`), sinon
 *  celui du plan de son document ouvert, par document (la scène, `pointeurDeLaScene` ; la carte du monde,
 *  `pointeurDeLaCarte`), aucun sans plan. Chaque pointeur s'appelle par son nom dans la table : la fermeture d'appels
 *  de la garde #841 le suit depuis `editer`. */
const pointeurDeLaSession = (s: SessionDEdition): PointeurDuDocument | undefined => {
  if (planDuLieuOuvert(s)) return pointeurDuPlanDuLieu();
  const pointeurs: { readonly [K in SorteDeDocument]?: () => PointeurDuDocument } = { scene: () => pointeurDeLaScene(), carte: () => pointeurDeLaCarte() };
  return pointeurs[s.document]?.();
};

/** Les gestes du porteur singulier du document ouvert de la session `s`, par sorte, quand il les fait, sans eux s'il
 *  n'en a pas : se nommer `nom` (non vide), prendre l'identifiant `id`. La scène se nomme (`setSceneLabel`) et
 *  s'identifie (`sceneRenommee`) ; la carte du monde se nomme à son formulaire (`label`) et s'identifie comme une scène
 *  (`renameScene`), sur un cran, hors des identifiants des scènes de chaque cran (`scenesDeLHistorique`). La table vit
 *  dans la fonction : la fermeture d'appels de la garde #841 suit ses gestes depuis `editer`. */
const gestesDuSingulier = (s: SessionDEdition) => {
  const gestes: { readonly [S in SorteDePorteur]?: { nommer?: (nom: string) => SessionDEdition; identifier: (id: string) => SessionDEdition } } = {
    scene: {
      nommer: (nom) => ecrire(s, setSceneLabel(sceneEditee(s), nom)),
      identifier: (id) => sceneRenommee(s, id),
    },
    carte: {
      identifier: (id) => {
        const renommee = renameScene(carteEditee(s), scenesDeLHistorique(s.historique), id);
        return renommee === carteEditee(s) ? s : ecrireLeProjet(s, DOCUMENTS.carte.ecrire(projetEdite(s), idDeLaSceneEditee(s), renommee), s.sel);
      },
    },
  };
  const singulier = porteurDeLaSel(null, s.document, idDeLaSceneEditee(s));
  return singulier && gestes[singulier.sorte];
};

/** La session `s` telle quelle si son document ouvert est au projet de son présent ; sinon, remise à zéro
 *  (`remiseAZero`) sur la scène, que tout projet porte. */
const avecSonDocument = (s: SessionDEdition): SessionDEdition =>
  (documentDe(s.document).lire(projetEdite(s), idDeLaSceneEditee(s)) === undefined ? { ...remiseAZero(s), document: 'scene' } : s);

/** L'historique de la session `s` où la scène éditée devient `scene`, à sa place dans le projet (`DOCUMENTS`, `scene`),
 *  sur un cran neuf (`cran`) ou à la place du présent : les autres scènes, la carte du monde et le narratif gardent leur
 *  identité. */
function avecLaScene(s: SessionDEdition, scene: Scene, cran: boolean): Historique<CranDEdition> {
  const { projet, sceneId } = s.historique.present;
  return poser(s.historique, { projet: DOCUMENTS.scene.ecrire(projet, sceneId, scene), sceneId }, cran);
}

/** Le projet `projet` écrit sur un cran neuf, sa scène montrée gardée, la sélection et son brouillon levés, ou `sel`
 *  sélectionnée. */
const ecrireLeProjet = (s: SessionDEdition, projet: ProjetDEdition, sel: Sel = null): SessionDEdition =>
  ({ ...s, historique: poser(s.historique, { projet, sceneId: idDeLaSceneEditee(s) }, true), sel, brouillon: null });

/** La scène `scene` écrite sur un cran neuf, la sélection et son brouillon levés, ou `sel` sélectionnée. */
const ecrire = (s: SessionDEdition, scene: Scene, sel: Sel = null): SessionDEdition => ({ ...s, historique: avecLaScene(s, scene, true), sel, brouillon: null });

/** Les zones de la scène `sc` : ses déclencheurs, ses zones de repos et d'effet. */
const zonesDe = (sc: Scene) => [sc.triggers, sc.restZones, sc.effectZones];

/** La session `s` où la scène `scene` s'écrit sur un cran neuf si ce que `lire` y lit de la sélection change : sinon,
 *  `s` telle quelle. La sélection reste. */
function ecrireSurLaSelection<T>(s: SessionDEdition, scene: Scene, lire: (sc: Scene) => T): SessionDEdition {
  return memeJsonCanonique(lire(scene), lire(sceneEditee(s))) ? s : { ...s, historique: avecLaScene(s, scene, true) };
}

/** Le patch `patch` de l'inspecteur en patch d'entité pour `ent`, chaque absence posée par `champs` (`editEntity`) : le
 *  type d'un décor avec ses défauts de pose (`propRefPatch`), la couche au sol (`coucheEcrite`), la lumière éteinte, l'assise
 *  sans action, un parcours sans carrière, et un inventaire, un équipage ou des entrées couvertes vides (`sansVide`) ;
 *  l'inventaire après l'intention sur un objet (`inventaireApres`). */
function enPatchDEntite(ent: SceneEntity, patch: PatchDEntite, resolveTrapping: TrappingResolver, cat: Catalogue): Partial<SceneEntity> {
  const { ref, z, light, assise, objet, parcours, crewIds, couvre, ...reste } = patch;
  const avecCarrieres = parcours && Object.keys(parcours.carrieres).length ? parcours : undefined;
  const usable = { ...ent.usable, assise: assise || undefined };
  return {
    ...reste,
    ...(ref === undefined ? {} : ent.kind === 'prop' ? propRefPatch(ref, ent, cat) : { creature: { id: ref } }),
    ...(z === undefined ? {} : { z: coucheEcrite(z) }),
    ...(light === undefined ? {} : { light: light ?? undefined }),
    ...(assise === undefined ? {} : { usable: usable.assise || usable.actions?.length ? usable : undefined }),
    ...(parcours === undefined ? {} : {
      carrieres: avecCarrieres?.carrieres,
      talentsDeCarriere: avecCarrieres?.talentsDeCarriere,
      competencesDeCarriere: avecCarrieres?.competencesDeCarriere,
      dotationsDeCarriere: avecCarrieres?.dotationsDeCarriere,
    }),
    ...(objet === undefined ? {} : { inventaire: sansVide(inventaireApres(ent.inventaire ?? {}, objet, resolveTrapping, cat)) }),
    ...(crewIds === undefined ? {} : { crewIds: sansVide(crewIds) }),
    ...(couvre === undefined ? {} : { couvre: sansVide(couvre) }),
  };
}

/** Le poste de l'emplacement `id` de `scene` patché de `patch` : l'engin, l'arc, les servants. */
function posteePatche(scene: Scene, id: string, patch: PatchDePoste, cat: Catalogue): Scene {
  const engin = patch.engin === undefined ? scene : setPosteEngine(scene, id, patch.engin, cat);
  const arc = patch.arc === undefined ? engin : setPosteSide(engin, id, patch.arc ?? undefined, cat);
  return patch.servants === undefined ? arc : setPosteCrew(arc, id, patch.servants, cat);
}

/** L'appartenance du personnage `id` de `scene` patchée de `patch` : enrôlé dans la rencontre (neuve si `null`) ou
 *  retiré ; allié, avec son pilotage par l'IA, ou ennemi. */
function membrePatche(scene: Scene, id: string, patch: PatchDeMembre, cat: Catalogue): Scene {
  if (patch.enrole === false) return patch.rencontre === null ? scene : removeMember(scene, patch.rencontre, id);
  const enrole = patch.enrole ? addMember(scene, patch.rencontre ?? '', id) : { scene, encId: patch.rencontre };
  if (enrole.encId === null) return scene;
  const m = enrole.scene.encounters.find((e) => e.id === enrole.encId)?.members?.find((mm) => mm.entityId.id === id);
  if (!m) return scene;
  const allie = patch.camp === undefined ? m.side === 'allie' : patch.camp === 'allie';
  const ia = allie && (patch.ia ?? m.ai);
  return patch.camp === undefined && patch.ia === undefined ? enrole.scene : patchMember(enrole.scene, enrole.encId, id, { side: allie ? 'allie' : undefined, ai: ia || undefined }, cat);
}

/** Le patch `patch` de l'inspecteur en patch de segment : chaque `null` retire son champ. */
const enPatchDeSegment = (patch: PatchDArete): Partial<WallSeg> =>
  Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v ?? undefined]));

/** La session `s` revenue au cran visé par annuler ou rétablir (`sens`), qui montre sa scène. Le cran quitté prend
 *  d'abord la scène du cran visé quand chacune existe des deux côtés : seule une navigation les sépare, et rétablir ou
 *  annuler encore montrera la scène où l'écriture a eu lieu. Une autre scène montrée remet la session à zéro
 *  (`remiseAZero`), comme un document ouvert absent du cran visé, qui rend la scène ouverte ; sinon la couche éditée
 *  reste, sauf disparue de sa vue (`coucheVue`), où le rez la remplace, et la sélection tombe, sauf celle du lieu dont le
 *  plan est ouvert (`planDuLieuOuvert`) quand ce lieu est au cran visé. */
function revenir(s: SessionDEdition, sens: 'annuler' | 'retablir'): SessionDEdition {
  const h = s.historique;
  const crans = sens === 'annuler' ? h.passe : h.futur;
  const vise = crans[crans.length - 1] as CranDEdition | undefined;
  const { projet, sceneId } = h.present;
  const navigue = vise !== undefined && vise.sceneId !== sceneId && projet.scenes.some((sc) => sc.id === vise.sceneId) && vise.projet.scenes.some((sc) => sc.id === sceneId);
  const historique = (sens === 'annuler' ? annuler : retablir)(navigue ? poser(h, { ...h.present, sceneId: vise.sceneId }, false) : h);
  const d = vise && (sens === 'annuler' ? h.present : vise).decalage;
  const calques = d ? calquesDecales(s, d.sceneId, sens === 'annuler' ? { x: -d.x, y: -d.y } : d) : s.calques;
  const revenue = avecSonDocument({ ...s, historique });
  if (revenue.document !== s.document || historique.present.sceneId !== sceneId) return { ...remiseAZero(s), historique, calques, document: revenue.document };
  const z = coucheVue(sceneDuCran(historique.present), s.z, s.catalogue) ? s.z : 0;
  const plan = planDuLieuOuvert(s) && planDuLieuOuvert({ ...s, historique });
  return { ...s, historique, calques, z, sel: plan ? s.sel : null, geste: null, brouillon: null };
}

/** Le cadre où vit un porteur de formulaire de la session `s` : sa scène éditée, son projet, le `Source/` et le
 *  catalogue que l'hôte sert. */
export const cadreDeLaSession = (s: SessionDEdition): CadreDuPorteur => ({ scene: sceneEditee(s), projet: projetEdite(s), source: s.source, catalogue: s.catalogue });

/** Ce qu'un geste écrit au formulaire d'un porteur, dans le cadre `cadre` : sa donnée écrite, ou son refus. */
type EcritureAuFormulaire = <S extends SorteDePorteur>(sorte: S, donnee: DonneeDuPorteur[S], cadre: CadreDuPorteur) => EcritureDeValeur<DonneeDuPorteur[S]>;

/** Le projet édité de la session `s` où `ecriture` écrit au formulaire du porteur `porteur`, dans son cadre
 *  (`cadreDeLaSession`), par la table d'écriture de sa sorte (`ECRITURES_DES_PORTEURS`) sous son catalogue ; ou son refus, un porteur absent
 *  du projet (`porteurDuProjet`) n'offrant aucun chemin. */
function projetAvecLaDonnee<S extends SorteDePorteur>(s: SessionDEdition, porteur: { sorte: S; id: string }, ecriture: EcritureAuFormulaire): EcritureDeValeur<ProjetDEdition> {
  const projet = projetEdite(s);
  const sceneId = idDeLaSceneEditee(s);
  const avant = porteurDuProjet(accesDe(porteur.sorte), projet, sceneId, porteur.id)?.donnee;
  if (!avant) return { ok: false, refus: 'nonOffert' };
  const ecrite = ecriture(porteur.sorte, avant, cadreDeLaSession(s));
  const table: EcritureDuPorteur<DonneeDuPorteur[S]> = ECRITURES_DES_PORTEURS[porteur.sorte];
  return ecrite.ok ? table.ecrire(projet, sceneId, avant, ecrite.valeur, s.catalogue) : ecrite;
}

/** La session `s` où le projet `projet`, qu'une écriture au porteur de sorte `sorte` rend, s'écrit sur un cran neuf si
 *  le document de ce porteur (`accesDe`, `DOCUMENTS`), là où la scène montrée l'est, y change : sinon, `s` telle quelle.
 *  La sélection reste. */
function ecrireSurLesPorteurs(s: SessionDEdition, sorte: SorteDePorteur, projet: ProjetDEdition): SessionDEdition {
  const document = (p: ProjetDEdition) => documentDe(accesDe(sorte).document).lire(p, idDeLaSceneEditee(s)) ?? null;
  return memeJsonCanonique(document(projet), document(projetEdite(s))) ? s : ecrireLeProjet(s, projet, s.sel);
}

/** Le projet édité de la session `s` où le geste `g` écrit sa valeur au formulaire de son porteur
 *  (`avecLaValeurDuPorteur`, `projetAvecLaDonnee`), ou son refus. */
const projetAvecLaValeur = (s: SessionDEdition, g: Extract<GesteDEdition, { geste: 'valeur' }>): EcritureDeValeur<ProjetDEdition> =>
  projetAvecLaDonnee(s, g.porteur, (sorte, donnee, cadre) => avecLaValeurDuPorteur(sorte, donnee, g.chemin, g.valeur, cadre));

/** Pourquoi la session `s` n'écrit pas la valeur du geste `g` (`RefusDeValeur`) ; `null` si elle l'écrit. */
export function refusDeLaValeur(s: SessionDEdition, g: Extract<GesteDEdition, { geste: 'valeur' }>): RefusDeValeur | null {
  const ecrite = projetAvecLaValeur(s, g);
  return ecrite.ok ? null : ecrite.refus;
}

/** Les gestes qui tirent ce que désigne leur cible (`cibleDuTirage`). */
type GesteDeTirage = Extract<GesteDEdition, { geste: 'tirer' | 'relancer' }>;

/** Le nombre de tirages où « Tirer » et « Relancer » cherchent le leur. */
const TIRAGES_CHERCHES = 100;

/** Ce que tirent, relancent et figent les gestes de tirage : l'établissement `etablissement` du lieu sélectionné, sans lui
 *  le personnage sélectionné ; `undefined` sans elle. `cle` : ce dont se sèment ses dés ; `tirage` : celui qu'elle porte ;
 *  `convient` : la sortie d'un générateur la rend ; `tiree` : la session où elle devient ce qu'un tirage rend
 *  (`avecLePnj`, `sceneAvecLEntite` ; `etablissementTire`), ou son refus ; `figee` : celle où elle perd son tirage et garde
 *  le reste. MyEdO/game#7489 */
function cibleDuTirage(s: SessionDEdition, etablissement?: string) {
  const cat = s.catalogue;
  if (etablissement === undefined) {
    const scene = sceneEditee(s);
    const ent = entiteDeLaSelection(scene, s.sel);
    if (ent?.kind !== 'personnage') return undefined;
    const ecrite = (sc: Scene) => ecrireSurLaSelection(s, sc, (x) => entiteDeLaSelection(x, s.sel));
    return {
      cle: ent.id as string,
      tirage: ent.tirage,
      convient: ({ sortie }: EntreeDuDataset<'generateurs'>) => sortie.genre === 'pnj',
      tiree: ({ sortie, ...gen }: EntreeDuDataset<'generateurs'>, tirage: TirageDuGenerateur): EcritureDeValeur<SessionDEdition> => {
        if (sortie.genre !== 'pnj') return { ok: false, refus: 'nonOffert' };
        const pnj = avecLePnj(ent, { ...gen, sortie }, tirage, cat);
        if ('fautes' in pnj) return { ok: false, refus: { regle: pnj.fautes[0].message } };
        const posee = sceneAvecLEntite(scene, ent, pnj.ent, cat);
        return posee.ok ? { ok: true, valeur: ecrite(posee.valeur) } : posee;
      },
      figee: () => ecrite(editEntity(scene, ent.id, { tirage: undefined }, cat)),
    };
  }
  const lieu = lieuDeLaSelection(s);
  const service = lieu?.services?.find((sv) => sv.id === etablissement);
  if (!lieu || !service) return undefined;
  const ecrite = (sv: PlaceService) => avecLeLieuPatche(s, () => etablissementEcrit(lieu, sv));
  return {
    cle: `${lieu.id}/${service.id}`,
    tirage: service.tirage,
    convient: ({ sortie }: EntreeDuDataset<'generateurs'>) => sortie.genre === 'etablissement' && sortie.sorte.id === service.kind.id,
    tiree: ({ sortie, ...gen }: EntreeDuDataset<'generateurs'>, tirage: TirageDuGenerateur): EcritureDeValeur<SessionDEdition> => {
      if (sortie.genre !== 'etablissement') return { ok: false, refus: 'nonOffert' };
      const tire = etablissementTire(service, { ...gen, sortie }, tirage, cat);
      return 'fautes' in tire ? { ok: false, refus: { regle: tire.fautes[0].message } } : { ok: true, valeur: ecrite(tire.service) };
    },
    figee: () => {
      const { tirage: _, ...fige } = service;
      return ecrite(fige);
    },
  };
}

/** Le tirage que montre l'inspecteur de la session `s` pour sa cible (`cibleDuTirage`) : les générateurs du catalogue dont
 *  la sortie lui convient, le tirage qu'elle porte et, si son générateur en est et qu'il se relit (`relire`), ce générateur
 *  et ses rangées ; `undefined` sans cible. MyEdO/game#7489 */
export function tirageOffert(s: SessionDEdition, etablissement?: string) {
  const cible = cibleDuTirage(s, etablissement);
  if (!cible) return undefined;
  const { tirage } = cible;
  const generateurs = collectionDuCatalogue('generateurs', s.catalogue).filter(cible.convient);
  const gen = tirage && generateurs.find((g) => g.id === tirage.generateur.id);
  const lu = gen && relire(gen, tirage, s.catalogue);
  return { generateurs, tirage, lu: lu && 'rangees' in lu ? { gen, rangees: lu.rangees } : undefined };
}

/** Les tirages que le geste `g` propose à la cible de clé `cle`, dans l'ordre, semés d'elle, du générateur `gen` et des dés
 *  en place `des` (`fluxDerive`) : « Tirer », tous les dés hors de ceux qu'il impose ; « Relancer », le dé de son étape
 *  seul, ses faces dans un ordre que tirent les autres dés, à partir de celle qui suit la sienne. */
function tiragesProposes(cle: string, des: TirageDuGenerateur['des'], gen: EntreeDuDataset<'generateurs'>, g: GesteDeTirage, cat: Catalogue): ReturnType<typeof tirer>[] {
  const essais = Array.from({ length: TIRAGES_CHERCHES });
  if (g.geste === 'tirer') {
    const flux = fluxDerive(hashSeed(cle), gen.id, jsonCanonique(des));
    return essais.map(() => tirer(gen, flux, cat, g.des));
  }
  const { [g.etape]: pose, ...autres } = des;
  const flux = fluxDerive(hashSeed(cle), gen.id, g.etape, jsonCanonique(autres));
  const parFace = [...new Map(essais.map(() => relancer(gen, des, g.etape, flux, cat)).map((t) => [t.des[g.etape], t])).values()];
  const suivante = parFace.findIndex((t) => t.des[g.etape] === pose) + 1;
  return [...parFace.slice(suivante), ...parFace.slice(0, suivante)];
}

/** La session `s` où la cible du geste `g` (`cibleDuTirage`) est ce qu'il tire : le premier tirage proposé
 *  (`tiragesProposes`) qu'elle admet, qui joue chaque étape imposée et dont une rangée change, à défaut le premier qu'elle
 *  admet ; sinon le refus du premier. Un dé imposé fautif se refuse (`fautesDesDesImposes`) ; hors d'une cible, d'un
 *  générateur qui lui convient ou d'une étape tirée à relancer, le geste n'est pas offert. MyEdO/game#7489 */
function sessionApresTirage(s: SessionDEdition, g: GesteDeTirage): EcritureDeValeur<SessionDEdition> {
  const cat = s.catalogue;
  const cible = cibleDuTirage(s, g.etablissement);
  const id = g.geste === 'tirer' ? g.generateur : cible?.tirage?.generateur.id;
  const gen = entreeDe('generateurs', id, cat);
  if (!cible || !gen || !cible.convient(gen) || (g.geste === 'relancer' && cible.tirage?.des[g.etape] === undefined)) return { ok: false, refus: 'nonOffert' };
  const imposes = (g.geste === 'tirer' && g.des) || {};
  const [faute] = fautesDesDesImposes(gen, imposes, cat);
  if (faute) return { ok: false, refus: { regle: faute.message } };
  const { tirage } = cible;
  const actuelles = tirage && tirer(gen, makeRNG(0), cat, tirage.des).rangees;
  let repli: EcritureDeValeur<SessionDEdition> | undefined;
  for (const { des, rangees } of tiragesProposes(cible.cle, tirage?.des ?? {}, gen, g, cat)) {
    const ecartee = gen.etapes.find((e) => imposes[e.id] !== undefined && des[e.id] === undefined);
    const ecrite: EcritureDeValeur<SessionDEdition> = ecartee
      ? { ok: false, refus: { regle: `étape « ${ecartee.label} » imposée, que le tirage écarte` } }
      : cible.tiree(gen, { generateur: { id: gen.id }, des });
    if (ecrite.ok && !memeJsonCanonique(rangees, actuelles)) return ecrite;
    if (!repli?.ok && (ecrite.ok || !repli)) repli = ecrite;
  }
  return repli!;
}

/** Pourquoi la session `s` ne joue pas le tirage du geste `g` (`sessionApresTirage`) ; `null` si elle le joue. */
export function refusDuTirage(s: SessionDEdition, g: GesteDeTirage): RefusDeValeur | null {
  const ecrite = sessionApresTirage(s, g);
  return ecrite.ok ? null : ecrite.refus;
}

/** Pourquoi la session `s` ne supprime pas sa sélection, ou l'élément `element` de son porteur : le refus du retrait par
 *  la table de sa sorte (`projetSansLePorteur`), dit à l'auteur ; `null` si elle le supprime. #3606 */
export function refusDeRetrait(s: SessionDEdition, element?: string): string | null {
  const porteur = porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));
  const retrait = porteur && projetSansLePorteur(projetEdite(s), idDeLaSceneEditee(s), porteur, element, s.catalogue);
  return retrait && !retrait.ok ? retrait.regle : null;
}

/** Pourquoi la session `s` ne donne pas le nom du geste `g` au porteur sélectionné, ou l'identifiant du geste à son
 *  élément : le refus que la table de sa sorte dit (`ECRITURES_DES_PORTEURS`, `refusDeRenommer`), le nom laissé vide
 *  compris ; `null` si elle le donne, ou si sa sorte ne dit pas ce refus. #3606 B8 */
export function refusDuRenommage(s: SessionDEdition, g: Extract<GesteDEdition, { geste: 'nommer' | 'identifier' }>): string | null {
  if (g.geste === 'nommer' && s.sel?.type === 'entry') return refusDIdDEntree(sceneEditee(s), s.sel.id, g.nom ?? '');
  if (g.geste === 'identifier' && g.element === undefined && s.sel === null && s.document === 'scene')
    return refusDIdDeRacine(idDeLaSceneEditee(s), racinesDeLHistorique(s.historique), g.id);
  const porteur = porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));
  const refus = porteur && s.sel ? ECRITURES_DES_PORTEURS[porteur.sorte].refusDeRenommer : undefined;
  if (!porteur || !refus) return null;
  if (g.geste === 'nommer') return refus(projetEdite(s), idDeLaSceneEditee(s), porteur.id, g.nom ?? '', undefined, s.entreesDeFiche, undefined, s.catalogue);
  return g.element === undefined ? null : refus(projetEdite(s), idDeLaSceneEditee(s), porteur.id, g.id, g.element, s.entreesDeFiche, g.parent, s.catalogue);
}

/** La session après le geste `g`, sur la couche éditée, l'une de la vue (`vueDeLaScene`) : les ponts d'un navire en sont.
 *  Changer de couche efface le tracé de la volée, qui est celui de sa couche. L'appui de l'outil navire y pose le
 *  navire à la case pointée, sélectionné. Écrire sur l'arête sélectionnée la garde sélectionnée, sans cran quand l'arête n'en change pas. Pendant
 *  le calage, l'appui du plan ouvert cale son calque et le glissé n'ouvre aucun geste ; demander une planche l'abandonne,
 *  cacher le calque et ouvrir le plan d'un lieu aussi. Écrire sur l'entité, l'entrée, la zone sélectionnée la garde sélectionnée, l'entrée et le déclencheur sous
 *  leur nouveau nom, le dialogue aussi ;
 *  ajouter un porteur le sélectionne, sur un cran ; coller ou dupliquer sélectionne l'entité posée, l'entité donnée à coller remplissant la presse ; poser une troupe garde l'original sélectionné, ses copies sur un seul
 *  cran. Un geste sans objet (retirer la couche 0 ou une couche que seuls les ponts d'un navire posent, une couche
 *  absente, poser un navire dans une scène qui n'est pas à l'échelle de son plan, poser
 *  une volée que son plan refuse, écrire sans arête, entité ou entrée sélectionnée, écrire une valeur que refuse
 *  `refusDeLaValeur`, sélectionner un porteur absent du projet, ajouter un porteur d'une sorte qui ne se crée pas
 *  par la table, renommer une entrée, un déclencheur, un dialogue ou une rencontre, ou réidentifier une zone d'effet ou un
 *  élément d'un porteur, d'un nom vide ou déjà pris, supprimer un porteur dont le retrait est refusé (`refusDeRetrait`), copier sans entité sélectionnée, coller sans copie ou sans case pointée sur la couche éditée, ou une entité donnée fautive (`fautesDeLEntite`),
 *  dupliquer sans entité sélectionnée, tirer ou relancer ce que refuse `refusDuTirage`, figer sans tirage, poser une troupe sans personnage sélectionné, ou manquer d’une case pour une copie, supprimer sans sélection, enregistrer hors du dépôt, l'issue d'un enregistrement ou
 *  d'un chargement qui n'est pas en cours, d'un chapitre qui n'est pas celui qu'elle attend, demander une planche pendant un chargement ou sans plan à calque (`emplacementOuvert`), régler ou retirer un calque
 *  absent, ouvrir le plan d'un lieu absent de la carte ouverte ou celui déjà ouvert, changer la forme d'un état
 *  vers la sienne ou quand elle est refusée (`refusDeForme`), retirer un point d'intérêt sans point
 *  désigné) la rend telle quelle. Le plan d'un lieu ouvert reçoit le pointeur (`pointeurDeLaSession`), ses outils remis
 *  à la sélection. */
function editerLaCouche(s: SessionDEdition, g: GesteDEdition): SessionDEdition {
  const scene = sceneEditee(s);
  switch (g.geste) {
    case 'outil':
      return { ...s, outil: g.outil, geste: null };
    case 'pinceau':
      return { ...s, pinceau: g.taille, rectangle: false };
    case 'rectangle':
      return { ...s, rectangle: g.actif };
    case 'couche':
      return coucheVue(scene, g.z, s.catalogue) ? { ...s, z: g.z, sel: null, geste: null, volee: [], brouillon: null } : s;
    case 'ajouterCouche': {
      const z = etageSuivant(vueDeLaScene(s));
      return { ...ecrire(s, addLayer(scene, z, s.catalogue)), z };
    }
    case 'retirerCouche':
      return s.z === 0 || !scene.layers.some((l) => l.z === s.z) ? s : { ...ecrire(s, removeLayer(scene, s.z)), z: 0 };
    case 'appui':
    case 'glisse':
    case 'relache': {
      if (s.calage.step !== 'idle') return g.geste === 'appui' ? caleeAuPoint(s, g.point.f) : s;
      const pointeur = pointeurDeLaSession(s);
      return pointeur ? pointeur[g.geste](s, g.point) : s;
    }
    case 'poserVolee': {
      const plan = planDeLaVolee(s);
      return plan?.ok ? { ...ecrire(s, applyStairFlight(scene, plan.steps, s.z)), volee: [] } : s;
    }
    case 'effacerVolee':
      return { ...s, volee: [] };
    case 'arete': {
      const seg = segmentDeLaSelection(scene, s.sel);
      if (!seg) return s;
      const patchee = g.patch ? patchWall(scene, seg.x, seg.y, seg.side, seg.z ?? 0, enPatchDeSegment(g.patch)) : scene;
      const ecrite = ecrireSurLaSelection(s, patchee, (sc) => segmentDeLaSelection(sc, s.sel));
      return g.brouillon === undefined ? ecrite : { ...ecrite, brouillon: g.brouillon };
    }
    case 'entite': {
      const ent = entiteDeLaSelection(scene, s.sel);
      if (!ent) return s;
      const patch = enPatchDEntite(ent, g.patch, objetDuNarratif(projetEdite(s).narratif, s.catalogue), s.catalogue);
      return ecrireSurLaSelection(s, editEntity(scene, ent.id, patch, s.catalogue), (sc) => entiteDeLaSelection(sc, s.sel));
    }
    case 'poste': {
      const ent = entiteDeLaSelection(scene, s.sel);
      return ent?.postes?.length ? ecrireSurLaSelection(s, posteePatche(scene, ent.id, g.patch, s.catalogue), (sc) => entiteDeLaSelection(sc, s.sel)) : s;
    }
    case 'place': {
      const ent = entiteDeLaSelection(scene, s.sel);
      const res = ent?.kind === 'prop' ? assoirALaPlace(scene, ent.id, g.place, g.occupant, s.catalogue) : null;
      return res?.ok ? ecrireSurLaSelection(s, res.scene, (sc) => [sc.seatAssignments, sc.entities.map((e) => e.pos)]) : s;
    }
    case 'membre': {
      const ent = entiteDeLaSelection(scene, s.sel);
      return ent?.kind === 'personnage' ? ecrireSurLaSelection(s, membrePatche(scene, ent.id, g.patch, s.catalogue), (sc) => sc.encounters) : s;
    }
    case 'zone':
      return ecrireSurLaSelection(s, patchZone(scene, s.sel, g.patch), zonesDe);
    case 'valeur': {
      const ecrite = projetAvecLaValeur(s, g);
      return ecrite.ok ? ecrireSurLesPorteurs(s, g.porteur.sorte, ecrite.valeur) : s;
    }
    case 'monter':
    case 'resceller': {
      const ecriture = g.geste === 'monter' ? avecLElementMonte : avecLAdresseRescellee;
      const ecrite = projetAvecLaDonnee(s, g.porteur, (sorte, donnee, cadre) => ecriture(sorte, donnee, g.chemin, cadre));
      return ecrite.ok ? ecrireSurLesPorteurs(s, g.porteur.sorte, ecrite.valeur) : s;
    }
    case 'nommer': {
      const ent = entiteDeLaSelection(scene, s.sel);
      if (ent) return ecrireSurLaSelection(s, editEntity(scene, ent.id, { label: g.nom || undefined }, s.catalogue), (sc) => entiteDeLaSelection(sc, s.sel));
      if (s.sel?.type === 'effectZone') return g.nom ? ecrireSurLaSelection(s, patchZone(scene, s.sel, { nom: g.nom }), zonesDe) : s;
      if (s.sel?.type === 'architectureBody') return ecrireSurLaSelection(s, patchArchitectureBody(scene, s.sel.id, { label: g.nom?.trim() || undefined }, s.catalogue), (sc) => sc.architecture);
      if (s.sel === null) {
        const singulier = gestesDuSingulier(s);
        return singulier?.nommer && g.nom?.trim() ? singulier.nommer(g.nom.trim()) : s;
      }
      if (g.nom === undefined) return s;
      if (s.sel.type === 'entry') {
        const projet = projetEdite(s);
        const renomme = renommeEntreeDuProjet(projet, scene.id, s.sel.id, g.nom, s.catalogue);
        return renomme === projet ? s : ecrireLeProjet(s, renomme, { type: 'entry', id: g.nom.trim() });
      }
      const porteur = porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));
      const renommer = porteur && ECRITURES_DES_PORTEURS[porteur.sorte].renommer;
      if (!porteur || !renommer) return s;
      const renomme = renommer(projetEdite(s), idDeLaSceneEditee(s), porteur.id, g.nom, s.entreesDeFiche, s.catalogue);
      if (renomme === projetEdite(s)) return s;
      const ecrite = ecrireLeProjet(s, renomme, selDuPorteur(porteur.sorte, g.nom.trim()));
      const ville = porteur.sorte === 'region' && porteur.id === s.cadreMontre ? renomme.worldMap?.regions?.find((r) => r.id === g.nom?.trim()) : undefined;
      return ville ? { ...ecrite, cadreMontre: ville.id } : ecrite;
    }
    case 'selectionner': {
      const { sorte, id } = g.porteur;
      return porteurDuProjet(accesDe(sorte), projetEdite(s), idDeLaSceneEditee(s), id) ? { ...s, sel: selDuPorteur(sorte, id), geste: null, brouillon: null } : s;
    }
    case 'ajouter': {
      const cree = ECRITURES_DES_PORTEURS[g.sorte].creer?.(projetEdite(s), idDeLaSceneEditee(s), s.sel, g.avec, s.entreesDeFiche, s.catalogue, s.cadreMontre);
      return cree ? ecrireLeProjet(s, cree.projet, selDuPorteur(g.sorte, cree.id)) : s;
    }
    case 'document':
      return ouvrirLeDocument(s, g.document);
    case 'planDuLieu': {
      if ((planDuLieuOuvert(s)?.lieu.id ?? null) === g.lieu) return s;
      if (g.lieu === null) return { ...s, planDuLieu: null, geste: null, outil: { mode: 'selection' } };
      const ouvert = accesDe('lieu').document === s.document && porteurDuProjet(accesDe('lieu'), projetEdite(s), idDeLaSceneEditee(s), g.lieu);
      return ouvert ? { ...s, planDuLieu: { poi: null }, sel: selDuPorteur('lieu', g.lieu), geste: null, brouillon: null, outil: { mode: 'selection' }, calage: HORS_DU_CALAGE } : s;
    }
    case 'cadreMontre': {
      const carte = projetEdite(s).worldMap;
      if (s.document !== 'carte' || !carte || g.cadre === s.cadreMontre) return s;
      const regions = carte.regions ?? [];
      if (g.cadre !== null && !regions.some((r) => r.id === g.cadre && r.plan)) return s;
      const quittee = regions.find((r) => r.id === s.cadreMontre);
      const retour = quittee && (g.cadre === null || villesDe(regions, quittee).some((r) => r.id === g.cadre));
      const ville = retour ? quittee.id : g.cadre;
      return ville === null ? s : { ...s, cadreMontre: g.cadre, sel: selDuPorteur('region', ville), geste: null, brouillon: null, outil: { mode: 'selection' } };
    }
    case 'donnerUnPlan': {
      const id = s.sel && 'id' in s.sel && s.sel.type === FORMULAIRES.region.sel ? s.sel.id : undefined;
      const region = projetEdite(s).worldMap?.regions?.find((r) => r.id === id);
      const ecrite = region && !region.plan && ECRITURES_DES_PORTEURS.region.ecrire(projetEdite(s), idDeLaSceneEditee(s), region, { ...region, plan: { pos: CENTRE_DE_CARTE } }, s.catalogue);
      return ecrite && ecrite.ok ? ecrireSurLesPorteurs(s, 'region', ecrite.valeur) : s;
    }
    case 'retirerPoi': {
      const plan = planDuLieuOuvert(s);
      if (!plan?.poi) return s;
      const carte = carteEditee(s);
      return { ...ecrireLeProjet(s, DOCUMENTS.carte.ecrire(projetEdite(s), idDeLaSceneEditee(s), retirerPoi(carte, plan.lieu.id, plan.poi)), s.sel), planDuLieu: { poi: null } };
    }
    case 'ciblerPoi': {
      const plan = planDuLieuOuvert(s);
      const cible = plan?.poi ? cibleDuPoi(projetEdite(s).scenes, plan.lieu, g.cible, s.catalogue) : undefined;
      if (!plan?.poi || !cible) return s;
      const carte = carteEditee(s);
      const ecrite = ciblerPoi(carte, plan.lieu.id, plan.poi, cible);
      return memeJsonCanonique(ecrite, carte) ? s : ecrireLeProjet(s, DOCUMENTS.carte.ecrire(projetEdite(s), idDeLaSceneEditee(s), ecrite), s.sel);
    }
    case 'ajouterEtablissement': {
      const type = typesDEtablissement(s.catalogue).find((sv) => sv.id === g.kind);
      return type ? avecLeLieuPatche(s, (lieu) => etablissementAjoute(lieu, etablissementNeuf(lieu, type.id, s.catalogue))) : s;
    }
    case 'ajouterCouchage':
      return avecLeLieuPatche(s, (lieu) => couchageAjoute(lieu, g.etablissement, g.couchage, s.catalogue));
    case 'retirerCouchage':
      return avecLeLieuPatche(s, (lieu) => couchageRetire(lieu, g.etablissement, g.couchage, s.catalogue));
    case 'sens': {
      const carte = projetEdite(s).worldMap;
      const route = s.sel && 'id' in s.sel && s.sel.type === FORMULAIRES.route.sel ? s.sel.id : undefined;
      const orientee = route !== undefined && carte ? orienterRoute(carte, route, g.depuis) : carte;
      return orientee === carte ? s : ecrireLeProjet(s, DOCUMENTS.carte.ecrire(projetEdite(s), idDeLaSceneEditee(s), orientee!), s.sel);
    }
    case 'forme': {
      const etat = s.sel && 'id' in s.sel && s.sel.type === FORMULAIRES.etats.sel ? s.sel.id : undefined;
      const changee = etat === undefined ? projetEdite(s) : formeChangee(projetEdite(s), etat, g.kind, s.catalogue);
      return changee === projetEdite(s) ? s : ecrireLeProjet(s, changee, s.sel);
    }
    case 'corps': {
      const corps = scene.architecture?.find((c) => c.id === g.id);
      if (!corps) return s;
      const z = corps.storeys.map((e) => e.z).find((ze) => scene.layers.some((l) => l.z === ze)) ?? s.z;
      return { ...s, sel: { type: 'architectureBody', id: corps.id }, z, geste: null, volee: [], brouillon: null };
    }
    case 'batir':
      return batir(s, g.ouvrage);
    case 'architecture':
      return ecrireSurLaSelection(s, architecturePatchee(scene, s.sel, g.patch, s.catalogue), (sc) => sc.architecture);
    case 'baie':
      return ecrireSurLaSelection(s, ouverturePosee(scene, s.sel, g.id, g.patch, s.catalogue), (sc) => sc.architecture);
    case 'scenes':
      return g.quoi === 'aller' ? allerALaScene(s, g.id)
        : g.quoi === 'retirer' ? versLaScene(s, deleteProjectScene(scenesEnProjet(s)))
          : versLaScene(s, (g.quoi === 'ajouter' ? addProjectScene : duplicateProjectScene)(scenesEnProjet(s), nextEntityId('scene', racinesDeLHistorique(s.historique).map((r) => r.id)), s.catalogue));
    case 'avertissement': {
      const w = avertissementsDeLaSession(s)[g.rang];
      return w && versLaFautive(s, w) ? versLAvertissement(s, scene, w) : s;
    }
    case 'scene': {
      const patchee = scenePatchee(scene, g.patch, s.catalogue);
      if (patchee === scene) return s;
      const ecrite = ecrire(s, patchee, s.sel);
      const decalage = g.patch.dimensions?.decalage;
      if (!decalage) return ecrite;
      const sceneId = idDeLaSceneEditee(ecrite);
      const h = ecrite.historique;
      return { ...ecrite, historique: { ...h, present: { ...h.present, decalage: { sceneId, ...decalage } } }, calques: calquesDecales(ecrite, sceneId, decalage) };
    }
    case 'identifier': {
      if (g.element !== undefined) {
        const porteur = porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));
        const renommer = porteur && ECRITURES_DES_PORTEURS[porteur.sorte].renommerElement;
        const renomme = porteur && renommer ? renommer(projetEdite(s), idDeLaSceneEditee(s), porteur.id, g.element, g.id, g.parent, s.catalogue) : projetEdite(s);
        return renomme === projetEdite(s) ? s : ecrireLeProjet(s, renomme, s.sel);
      }
      if (s.sel === null) return gestesDuSingulier(s)?.identifier(g.id) ?? s;
      if (s.sel?.type !== 'effectZone') return s;
      const renommee = renameEffectZone(scene, s.sel.id, g.id, s.catalogue);
      return renommee === scene ? s : ecrire(s, renommee, { type: 'effectZone', id: g.id.trim() });
    }
    case 'entree': {
      const sel = s.sel;
      return sel?.type === 'entry' ? ecrireSurLaSelection(s, editEntry(scene, sel.id, { z: g.z }), (sc) => sc.entryPoints?.[sel.id]) : s;
    }
    case 'copier': {
      const ent = entiteDeLaSelection(scene, s.sel);
      return ent ? { ...s, presse: ent } : s;
    }
    case 'coller': {
      const collee = g.entite ?? s.presse;
      if (!collee || s.pointee?.z !== s.z || (g.entite && fautesDeLEntite(g.entite, s.catalogue).length)) return s;
      const out = pasteEntity(scene, idsDesAutresScenes(scenesEnProjet(s)), collee, s.pointee, s.z, s.catalogue);
      return { ...ecrire(s, out.scene, { type: 'entity', id: out.id }), presse: collee };
    }
    case 'dupliquer': {
      const ent = entiteDeLaSelection(scene, s.sel);
      if (!ent) return s;
      const out = dupliquerLEntite(scene, ent, contexteDesCopies(s));
      return out.scene === scene ? s : ecrire(s, out.scene, { type: 'entity', id: out.id });
    }
    case 'troupe': {
      const ent = entiteDeLaSelection(scene, s.sel);
      const out = ent?.kind === 'personnage' ? poserUneTroupe(scene, ent, g.nombre, contexteDesCopies(s)) : null;
      return out?.ids.length ? ecrire(s, out.scene, s.sel) : s;
    }
    case 'tirer':
    case 'relancer': {
      const ecrite = sessionApresTirage(s, g);
      return ecrite.ok ? ecrite.valeur : s;
    }
    case 'figer':
      return cibleDuTirage(s, g.etablissement)?.figee() ?? s;
    case 'supprimer': {
      const porteur = porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));
      const retrait = porteur && projetSansLePorteur(projetEdite(s), idDeLaSceneEditee(s), porteur, g.element, s.catalogue);
      if (retrait) return retrait.ok ? avecSonDocument(ecrireLeProjet(s, retrait.valeur, g.element === undefined ? null : s.sel)) : s;
      return s.sel && g.element === undefined ? ecrire(s, deleteSel(scene, s.sel, s.catalogue)) : s;
    }
    case 'annuler':
    case 'retablir':
      return revenir(s, g.geste);
    case 'enregistrer':
      return s.depot ? { ...s, depot: { ...s.depot, enCours: projetEdite(s) } } : s;
    case 'tester':
      return s;
    case 'enregistrement':
      if (!s.depot?.enCours) return s;
      return g.reussi
        ? { ...s, depot: { enregistre: s.depot.enCours, enCours: null }, ...calquesElagues(s) }
        : { ...s, depot: { ...s.depot, enCours: null } };
    case 'planche': {
      const e = emplacementOuvert(s);
      return s.chargement || !e ? s : { ...s, chargement: e, calage: HORS_DU_CALAGE };
    }
    case 'chargement': {
      const e = s.chargement;
      if (!e) return s;
      const repere = repereDu(e);
      const cadre = repere.cadre(projetEdite(s).scenes, e);
      return { ...s, chargement: null, ...(g.image && cadre ? { calques: avecLeCalque(s, e, calqueNeuf(cadre, repere.origine, g.image.largeur, g.image.hauteur)) } : {}) };
    }
    case 'calque': {
      const e = emplacementOuvert(s);
      const calque = calqueOuvert(s);
      if (!e || !calque) return s;
      const regle = { ...calque, ...g.reglage };
      return { ...s, calques: avecLeCalque(s, e, regle), ...(regle.visible ? {} : { calage: HORS_DU_CALAGE }) };
    }
    case 'caler':
      return { ...s, calage: g.actif && calqueOuvert(s)?.visible ? { step: 'image1' } : HORS_DU_CALAGE };
    case 'retirerCalque': {
      const e = emplacementOuvert(s);
      return e && calqueOuvert(s) ? { ...s, calques: avecLeCalque(s, e, null), calage: HORS_DU_CALAGE } : s;
    }
    case 'chapitre': {
      const source = avecLeChapitreRecu(s.source, g.book, g.ch, g.texte);
      return source === s.source ? s : { ...s, source };
    }
  }
}

/** Les calques de la session `s` sans ceux des scènes absentes de son projet édité, ni celui de la carte du monde
 *  s'il n'en a plus, à l'enregistrement réussi ; rien s'il n'en retire aucun. Une annulation peut ressusciter une scène
 *  retirée, ou la carte, jusque-là. */
function calquesElagues(s: SessionDEdition): { calques?: CalquesDuProjet } {
  const { scenes, worldMap } = projetEdite(s);
  const gardees = Object.fromEntries(Object.entries(s.calques.scenes).filter(([id]) => scenes.some((sc) => sc.id === id)));
  const carte = worldMap ? s.calques.carte : null;
  return Object.keys(gardees).length === Object.keys(s.calques.scenes).length && carte === s.calques.carte ? {} : { calques: { scenes: gardees, carte } };
}

/** Le porteur de formulaire de la sélection de la session `s` (`porteurDeLaSel`) : le schéma de sa sorte
 *  (`FORMULAIRES`), sa donnée dans le projet (`porteurDuProjet`) et les champs qu'elle offre dans son cadre
 *  (`formeDuPorteur`) ; `undefined` sans lui ou sans sa donnée. */
function porteurDeLaSelection(s: SessionDEdition): { schema: unknown; donnee: unknown; champs: ReturnType<typeof formeDuPorteur>['champs'] } | undefined {
  const porteur = porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));
  const donnee = porteur && porteurDuProjet(accesDe(porteur.sorte), projetEdite(s), idDeLaSceneEditee(s), porteur.id)?.donnee;
  return porteur && donnee && { schema: FORMULAIRES[porteur.sorte].schema, donnee, champs: formeDuPorteur(porteur.sorte, donnee, cadreDeLaSession(s)).champs };
}

/** La session `s`, le chapitre qu'elle attend demandé (`avecLeChapitreDemande`) parmi les adresses de prose du porteur
 *  sélectionné (`porteurDeLaSelection`, `adressesDe`), sous un champ qu'il offre (`cheminOffert`). Il se demande donc à
 *  la sélection d'un porteur dont une adresse a déjà un chapitre, et au choix d'un chapitre. */
function avecSonChapitreDemande(s: SessionDEdition): SessionDEdition {
  const porteur = porteurDeLaSelection(s);
  if (!porteur) return s;
  const adresses = adressesDe(porteur.schema, porteur.donnee).filter(({ chemin }) => cheminOffert(porteur.champs, chemin)).map(({ adresse }) => adresse);
  const source = avecLeChapitreDemande(s.source, adresses);
  return source === s.source ? s : { ...s, source };
}

/** Gestes du placement, y compris les raccourcis et les sélections hors du pointeur. MyEdO/game#6787 */
function gesteDePlacement(s: SessionDEdition, g: GesteDEdition): boolean {
  switch (g.geste) {
    case 'couche':
    case 'appui':
    case 'glisse':
    case 'relache':
    case 'annuler':
    case 'retablir':
      return true;
    case 'selectionner':
      return entiteDeLaSelection(sceneEditee(s), selDuPorteur(g.porteur.sorte, g.porteur.id))?.kind === 'personnage';
    case 'coller':
      return (g.entite ?? s.presse)?.kind === 'personnage';
    case 'copier':
    case 'dupliquer':
    case 'membre':
    case 'supprimer':
      return (g.geste !== 'supprimer' || g.element === undefined) && entiteDeLaSelection(sceneEditee(s), s.sel)?.kind === 'personnage';
    default:
      return false;
  }
}

/** La session après le geste `g` (`editerLaCouche`), son plan du lieu fermé sans son lieu sélectionné (`avecSonPlanDuLieu`),
 *  à son cadre montré (`avecSonCadre`), le chapitre qu'elle attend demandé (`avecSonChapitreDemande`) ; le
 *  calage est celui du plan ouvert, changer de couche l'abandonne. */
export function editer(s: SessionDEdition, g: GesteDEdition): SessionDEdition {
  if (s.placementDePersonnages && !gesteDePlacement(s, g)) return s;
  const suite = avecSonChapitreDemande(avecSonCadre(s, g, avecSonPlanDuLieu(editerLaCouche(s, g))));
  const apres = sceneEditee(suite);
  const avant = projetEdite(s).scenes.find((sc) => sc.id === apres.id);
  const cat = s.catalogue;
  if (avant && avant !== apres && (avant.entities !== apres.entities || avant.dimensions !== apres.dimensions || avant.metresPerTile !== apres.metresPerTile)) {
    const debordementNeuf = apres.entities.some((entite) => {
      const refus = refusDePoseDesPonts(apres, entite, cat);
      if (!refus) return false;
      const precedente = avant.entities.find((e) => e.id === entite.id);
      return !precedente || refus !== refusDePoseDesPonts(avant, precedente, cat);
    });
    if (debordementNeuf) return s;
  }
  return suite.z === s.z ? suite : { ...suite, calage: HORS_DU_CALAGE };
}
