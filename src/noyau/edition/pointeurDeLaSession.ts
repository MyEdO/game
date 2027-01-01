/** Le pointeur de l'éditeur sur la scène, la carte du monde et le plan d'un lieu. */
import type { Scene } from '../monde/scene';
import { addRoofExclusion } from '../sceneEdit/architecture';
import { rectFrom } from '../sceneEdit/terrain';
import { type Pt } from '../sceneEdit/toitures';
import { DOCUMENTS, poigneeDeLaSelection, type Layers, type SorteDeDocument } from '../sceneEditLecture';
import { poserUnNavire } from '../planDeNavire';
import { type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { idsDesAutresScenes } from '../monde/idsDEntites';
import { poser } from './historique';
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
  type PointDeCarte,
} from './pointeur';
import { type CibleDuPoi } from '../worldMapEdit';
import { placeServices, type MapPlace, type WorldMap } from '../worldMap';
import { avecLaScene, corpsActif, ecrire, planDuLieuOuvert, projetEdite, sceneEditee, scenesEnProjet, type SessionDEdition } from './session';

/** Les calques de la carte, tous visibles. */
const TOUS_LES_CALQUES: Layers = { triggers: true, spawns: true, roofs: true, entries: true, rest: true, zones: true };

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
export const carteEditee = (s: SessionDEdition): WorldMap => projetEdite(s).worldMap!;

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

/** La cible `cible` d'un point d'intérêt du lieu `lieu` : la scène du projet parmi `scenes`, dont il prend le nom
 *  (`poiNeuf`), ou un service résolu du lieu (`placeServices`) ; `undefined` hors d'eux. #4277 */
export function cibleDuPoi(scenes: readonly Pick<Scene, 'id' | 'label'>[], lieu: MapPlace, cible: { scene: string } | { service: string }, cat: Catalogue): CibleDuPoi | undefined {
  if ('service' in cible) return placeServices(lieu, undefined, cat).some((sv) => sv.id === cible.service) ? { service: { id: cible.service } } : undefined;
  const scene = scenes.find((sc) => sc.id === cible.scene);
  return scene && { label: scene.label, sceneId: { id: scene.id } };
}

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
export const pointeurDeLaSession = (s: SessionDEdition): PointeurDuDocument | undefined => {
  if (planDuLieuOuvert(s)) return pointeurDuPlanDuLieu();
  const pointeurs: { readonly [K in SorteDeDocument]?: () => PointeurDuDocument } = { scene: () => pointeurDeLaScene(), carte: () => pointeurDeLaCarte() };
  return pointeurs[s.document]?.();
};
