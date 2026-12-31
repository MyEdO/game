/** Les gestes de l'éditeur : l'écriture de la couche ouverte, l'historique, le placement. */
import type { RoofDefaults, Scene, SceneEntity, WallSeg } from '../monde/scene';
import { apparencesDeLOuverture } from '../monde/facades';
import { inventaireApres } from '../../engine/items/rangement';
import { type TrappingResolver } from '../../data/schemas/trappings.types';
import { objetDuNarratif, presetDuNarratif } from '../monde/resolveursDuNarratif';
import { PARTS_RELIEF } from '../../data/schemas/materials.types';
import {
  addArchitectureBody,
  addArchitecturePart,
  addBuildingMass,
  addFacadeFeature,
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
import { addLayer, resizeGrid, removeLayer } from '../sceneEdit/terrain';
import {
  patchSceneRoofDefaults,
  removeSceneFlag,
  setNorthDeg,
  setReliefDefault,
  setSceneFlags,
  setSceneLabel,
  renameScene,
  renommeSceneDuProjet,
  refusDIdDeRacine,
} from '../sceneEdit/racine';
import { setSceneRest, setSceneScalaires, avecLAdresseRescellee, avecLElementMonte, setSceneMusic } from '../sceneEdit/porteurs';
import { addProjectScene, deleteProjectScene, duplicateProjectScene, type ProjectScenes } from '../sceneEdit/projet';
import { addMember, patchMember, removeMember, ecritureDEntiteJugee } from '../sceneEdit/rencontres';
import { editEntity, assoirALaPlace, propRefPatch } from '../sceneEdit/entites';
import { deleteSel } from '../sceneEdit/selection';
import { dupliquerLEntite, poserUneTroupe, pasteEntity } from '../sceneEdit/copies';
import { coucheEcrite, sansVide, patchZone, renameEffectZone } from '../sceneEdit/zonesDEffet';
import { editEntry, renommeEntreeDuProjet } from '../sceneEdit/entrees';
import { ECRITURES_DES_PORTEURS, projetSansLePorteur } from '../sceneEdit/registres';
import { CENTRE_DE_CARTE } from '../sceneEdit/surLaCarte';
import { patchWall } from '../sceneEdit/murs';
import { setPosteCrew, setPosteEngine, setPosteSide } from '../sceneEdit/postes';
import { setLisiere, setZoneJouable } from '../sceneEdit/toitures';
import {
  DOCUMENTS,
  entiteDeLaSelection,
  fautesDeLEntite,
  selPos,
  selZ,
  etageSuivant,
  segmentDeLaSelection,
  type Sel,
  type SorteDeDocument,
  type SorteDePorteur,
} from '../sceneEditLecture';
import { FORMULAIRES, accesDe, formeDuPorteur, porteurDeLaSel, porteurDuProjet, selDuPorteur } from '../porteursDuProjet';
import { champ, cheminOffert, type EcritureDeValeur, type RefusDeValeur } from './formulaire';
import { applyStairFlight } from '../stairFlight';
import { flottaisonDuNavire, poserLesNavires } from '../planDeNavire';
import { sceneEnJeu } from '../lisiere';
import { refusDePoseDesPonts } from '../../data/schemas/catalogue/poseDesPonts';
import { type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { memeJsonCanonique } from '../../lib/jsonCanonique.mjs';
import { nextEntityId } from '../../lib/entityId';
import { idsDesAutresScenes } from '../monde/idsDEntites';
import { architectureSelectionForWarning } from '../validateScene';
import type { Warning } from '../validateScene/avis';
import { planDefectKey } from '../planDefects';
import { annuler, poser, reecrire, retablir, type Historique } from './historique';
import { type PointDeCarte } from './pointeur';
import {
  ciblerPoi,
  etablissementAjoute,
  etablissementNeuf,
  couchageAjoute,
  couchagesChanges,
  couchagesDeLaScene,
  couchageRetire,
  orienterRoute,
  retirerPoi,
  typesDEtablissement,
} from '../worldMapEdit';
import { formeChangee } from '../narratifEdit';
import { cadreDe, noeudsDuCadre, type WorldMap } from '../worldMap';
import { villeDe, villesDe } from '../../data/schemas/grammaire/region';
import { planDuCadre } from '../carteEnVue';
import type { IdDeRegion } from '../../lib/idDeLieu';
import type { CalibProgress } from './calage';
import { adressesDe, avecLeChapitreDemande, avecLeChapitreRecu } from './adresseDeProse';
import { caler, calqueNeuf, repereDu, type CalqueDeReference, type CalquesDuProjet, type EmplacementDuCalque } from './calque';
import {
  avecLeLieuPatche,
  avertissementsDeLaSession,
  cadreDeLaSession,
  calqueOuvert,
  corpsActif,
  type CranDEdition,
  cransDe,
  documentDe,
  ecrire,
  ecrireLeProjet,
  ecrireSurLaSelection,
  ecrireSurLesPorteurs,
  emplacementOuvert,
  etageActif,
  type GesteDEdition,
  idDeLaSceneEditee,
  type OutilDeLEditeur,
  type Ouvrage,
  type PatchDArchitecture,
  type PatchDArete,
  type PatchDeMembre,
  type PatchDEntite,
  type PatchDePoste,
  type PatchDeScene,
  type PatchDOuverture,
  planDeLaVolee,
  planDuLieuOuvert,
  porteurDeLAvertissement,
  projetAvecLaDonnee,
  projetAvecLaValeur,
  projetEdite,
  racinesDeLHistorique,
  refusDOuvrage,
  sceneDuCran,
  sceneEditee,
  scenesEnProjet,
  type SessionDEdition,
  versLaFautive,
  vueDeLaScene,
} from './session';
import { carteEditee, cibleDuPoi, pointeurDeLaSession } from './pointeurDeLaSession';
import { cibleDuTirage, sessionApresTirage } from './tirages';

/** La session `s` amenée au fautif de l'avertissement `w` de sa scène `scene`, à sa couche : un défaut de plan, suivi,
 *  à l'outil de sélection, sa zone d'effet sélectionnée s'il en vise une ; un point d'entrée sélectionné, à sa couche ;
 *  un ouvrage d'architecture sélectionné à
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

/** Les scènes de chaque cran de l'historique `h`. */
const scenesDeLHistorique = (h: Historique<CranDEdition>): Scene[] => cransDe(h).flatMap((c) => c.projet.scenes);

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

  if (patch.zoneJouable === null) sc = setZoneJouable(sc, null);
  if (patch.lisiere !== undefined) sc = setLisiere(sc, patch.lisiere);
  return sc;

}

/** Les ids d'entité des autres scènes du projet, la vue sur laquelle on marche (ses navires posés, sans le semis de sa
 *  lisière, que les copies recouvrent) et la flottaison des coques éditées. MyEdO/game#6459 */
function contexteDesCopies(s: SessionDEdition) {
  const scene = sceneEditee(s);
  return { catalogue: s.catalogue, presetDe: presetDuNarratif(projetEdite(s).narratif), autres: idsDesAutresScenes(scenesEnProjet(s)), vue: poserLesNavires(scene, s.catalogue), flottaison: (entite: SceneEntity) => flottaisonDuNavire(scene, entite, s.catalogue) };
}

/** Les copies que le geste `g` pose de l'entité sélectionnée (`dupliquerLEntite`, `poserUneTroupe`) : la scène qui les porte et la
 *  sélection qui suit ; `null` : rien à copier, ou aucune case où une copie tienne. #6653 */
export function copiesDeLaSelection(s: SessionDEdition, g: Extract<GesteDEdition, { geste: 'dupliquer' | 'troupe' }>): { scene: Scene; sel: SessionDEdition['sel'] } | null {
  const scene = sceneEditee(s), ent = entiteDeLaSelection(scene, s.sel);
  if (!ent) return null;
  if (g.geste === 'dupliquer') {
    const { scene: posee, id } = dupliquerLEntite(scene, ent, contexteDesCopies(s));
    return posee === scene ? null : { scene: posee, sel: { type: 'entity', id } };
  }
  const troupe = ent.kind === 'personnage' ? poserUneTroupe(scene, ent, g.nombre, contexteDesCopies(s)) : null;
  return troupe?.ids.length ? { scene: troupe.scene, sel: s.sel } : null;
}

/** La couche `z` est-elle l'une de la vue de `scene` (`sceneEnJeu`) ? */
const coucheVue = (scene: Scene, z: number, cat: Catalogue): boolean => sceneEnJeu(scene, cat).layers.some((l) => l.z === z);

/** Le calage au repos. */
const HORS_DU_CALAGE: CalibProgress = { step: 'idle' };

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

/** Les zones de la scène `sc` : ses déclencheurs, ses zones de repos et d'effet. */
const zonesDe = (sc: Scene) => [sc.triggers, sc.restZones, sc.effectZones];

/** Le patch `patch` de l'inspecteur en patch d'entité pour `ent`, chaque absence posée par `champs` (`editEntity`) : le
 *  type d'un décor avec ses défauts de pose (`propRefPatch`), la couche au sol (`coucheEcrite`), la lumière éteinte, l'assise
 *  sans action, un parcours sans carrière, et un inventaire, un équipage ou des entrées couvertes vides (`sansVide`) ;
 *  l'inventaire après l'intention sur un objet (`inventaireApres`). */
function enPatchDEntite(ent: SceneEntity, patch: PatchDEntite, resolveTrapping: TrappingResolver, cat: Catalogue): Partial<SceneEntity> {
  const { ref, z, light, assise, objet, parcours, equipage, couvre, ...reste } = patch;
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
    ...(equipage === undefined ? {} : { equipage: sansVide(equipage) }),
    ...(couvre === undefined ? {} : { couvre: sansVide(couvre) }),
  };
}

/** Le poste de l'emplacement `id` de `scene` patché de `patch` : l'engin, l'arc, les servants. */
function posteePatche(scene: Scene, id: string, patch: PatchDePoste, cat: Catalogue): Scene {
  const engin = patch.engin === undefined ? scene : setPosteEngine(scene, id, patch.engin, cat);
  const arc = patch.arc === undefined ? engin : setPosteSide(engin, id, patch.arc ?? undefined, cat);
  return patch.servants === undefined ? arc : setPosteCrew(arc, id, patch.servants, cat);
}

type GesteDePatch = Extract<GesteDEdition, { geste: 'entite' | 'poste' }>;

/** La scène éditée de `s` où le geste `g` de l'inspecteur patche l'entité sélectionnée ou son poste, ou son refus
 *  (`ecritureDEntiteJugee`) : `nonOffert` sans entité, ou sans poste. */
function sceneApresLePatch(s: SessionDEdition, g: GesteDePatch): EcritureDeValeur<Scene> {
  const scene = sceneEditee(s), cat = s.catalogue, ent = entiteDeLaSelection(scene, s.sel);
  if (!ent || (g.geste === 'poste' && !ent.postes?.length)) return { ok: false, refus: 'nonOffert' };
  return ecritureDEntiteJugee(ent, () => g.geste === 'poste'
    ? posteePatche(scene, ent.id, g.patch, cat)
    : editEntity(scene, ent.id, enPatchDEntite(ent, g.patch, objetDuNarratif(projetEdite(s).narratif, cat), cat), cat), cat);
}

/** Pourquoi la session `s` n'écrit pas le patch du geste `g` (`sceneApresLePatch`) ; `null` si elle l'écrit. */
export function refusDuPatch(s: SessionDEdition, g: GesteDePatch): RefusDeValeur | null {
  const ecrite = sceneApresLePatch(s, g);
  return ecrite.ok ? null : ecrite.refus;
}

/** L'appartenance du personnage `id` de `scene` patchée de `patch` : enrôlé dans la rencontre (neuve si `null`) ou
 *  retiré ; à son camp, allié avec son pilotage par l'IA. */
function membrePatche(scene: Scene, id: string, patch: PatchDeMembre, cat: Catalogue): Scene {
  if (patch.enrole === false) return patch.rencontre === null ? scene : removeMember(scene, patch.rencontre, id);
  const enrole = patch.enrole ? addMember(scene, patch.rencontre ?? '', id) : { scene, encId: patch.rencontre };
  if (enrole.encId === null) return scene;
  const m = enrole.scene.encounters.find((e) => e.id === enrole.encId)?.members?.find((mm) => mm.entityId.id === id);
  if (!m) return scene;
  const camp = patch.camp ?? m.camp;
  const ia = camp === 'groupe' && (patch.ia ?? m.ai);
  return patch.camp === undefined && patch.ia === undefined ? enrole.scene : patchMember(enrole.scene, enrole.encId, id, { camp: camp === 'ennemis' ? undefined : camp, ai: ia || undefined }, cat);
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
 *  `refusDeLaValeur`, patcher une entité ou un poste de ce que refuse `refusDuPatch`, sélectionner un porteur absent du projet, ajouter un porteur d'une sorte qui ne se crée pas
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
    case 'entite':
    case 'poste': {
      const ecrite = sceneApresLePatch(s, g);
      return ecrite.ok ? ecrireSurLaSelection(s, ecrite.valeur, (sc) => entiteDeLaSelection(sc, s.sel)) : s;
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
    case 'dupliquer':
    case 'troupe': {
      const copies = copiesDeLaSelection(s, g);
      return copies ? ecrire(s, copies.scene, copies.sel) : s;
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
