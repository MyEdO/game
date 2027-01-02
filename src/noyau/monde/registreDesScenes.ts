/**
 * Registre des scènes (pour les transitions de campagne) : les scènes AUTEUR d'une campagne y entrent
 * quand elle se lance (`chargerLeProjet`) ou se recharge (`reposerPaquetDeCampagne`), jamais à l'import, chacune avec le
 * catalogue qui la fait entrer en jeu : ponts de ses navires posés et lisière semée (`sceneEnJeu`, #3686,
 * MyEdO/game#6459), dérivés à la lecture (`sceneDuRegistre`) ; une scène déjà en jeu n'y entre pas (#6523).
 */
import type { Scene } from './scene';
import type { SceneDeLaPartie } from './sceneDeLaPartie';
import { sceneEnJeu, type SceneEnJeu } from '../lisiere';
import { sceneDeLaMutation } from './sceneInstance';
import { avecLesZonesPosees, solsDesZones, zoneEpuisee } from './zones';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { MapPlace, WorldMap } from '../worldMap';
import type { NarratifBlock } from '../../data/schemas/defs-scenes/narratif';
import { lieuDeLaScene, placeServices } from '../worldMap';
import { sansLesEntites } from './sceneDeLaPartie';

/** Une scène auteur du registre et le catalogue qui la fait entrer en jeu. */
export interface SceneDuRegistre {
  auteur: Scene;
  cat: Catalogue;
}

const sceneRegistry: Record<string, SceneDuRegistre> = {};

/** Enregistre la scène auteur `s` sous le catalogue `cat`, et la rend entrée en jeu (`sceneEnJeu`). */
export function registerScene(s: Scene & { readonly enJeu?: never }, cat: Catalogue = catalogueDuProcessus()): SceneEnJeu {
  sceneRegistry[s.id] = { auteur: s, cat };
  return sceneEnJeu(s, cat);
}

/** La scène `id` entrée en jeu (`sceneEnJeu`), `undefined` si aucun paquet ne l'a enregistrée. */
export function sceneDuRegistre(id: string): SceneEnJeu | undefined {
  const r = sceneRegistry[id];
  return r && sceneEnJeu(r.auteur, r.cat);
}

/** La scène AUTEUR `id`, sans rien de ce que son entrée en jeu dérive, `undefined` si aucun paquet ne l'a enregistrée. */
export function sceneAuteurDuRegistre(id: string): Scene | undefined {
  return sceneRegistry[id]?.auteur;
}

/** La scène `scene` sans les décors d'un établissement (`batiAvec`) que son lieu n'a pas sur la carte `carte` : ce qui
 *  s'y bâtira. PUR. MyEdO/game#7026 */
export function auxBatisDuLieu<S extends Scene>(scene: S, carte: WorldMap | null, cat: Catalogue): S {
  const lieu = lieuDeLaScene(carte, scene.id);
  const batis = scene.entities.flatMap((e) => (e.batiAvec ? [{ id: e.id, avec: e.batiAvec.id }] : []));
  if (!lieu || !batis.length) return scene;
  const debout = new Set<string>(placeServices(lieu, scene, cat).map((x) => x.id));
  const absents = batis.filter((e) => !debout.has(e.avec));
  return absents.length ? sansLesEntites(scene, new Set(absents.map((e) => e.id))) : scene;
}

/** La scène jouée `jouee` après que des établissements de son lieu sont bâtis ou détruits, de la carte `avant` à la carte
 *  `apres` : ce que sa scène auteur montre des uns y entre, ce qu'elle montre des autres en sort. PUR. MyEdO/game#7026 */
export function scenePourLesBatis(jouee: SceneDeLaPartie, avant: WorldMap | null, apres: WorldMap | null, cat: Catalogue): SceneDeLaPartie {
  const auteur = sceneAuteurDuRegistre(jouee.id);
  if (!auteur) return jouee;
  const dAvant = new Set(auxBatisDuLieu(auteur, avant, cat).entities.map((e) => e.id));
  const neuves = auxBatisDuLieu(auteur, apres, cat).entities.filter((e) => !dAvant.has(e.id));
  const reste = auxBatisDuLieu(jouee, apres, cat);
  return neuves.length ? { ...reste, entities: [...reste.entities, ...structuredClone(neuves)] } : reste;
}

/** La scène `id` telle que la partie `s` y entre : l'auteur du registre, ses établissements bâtis (`auxBatisDuLieu`), sous ce
 *  qu'elle y a changé (`sceneInstances`, `sceneDeLaMutation`), hors des zones échues depuis (`zoneEpuisee`) et de leurs sols ;
 *  `undefined` si aucun paquet ne l'a enregistrée. LDB 47 l.15 */
export function sceneOuLOnEntre(s: Pick<Jeu, 'sceneInstances' | 'party' | 'gameTime' | 'worldMap'> & Partial<CatalogueDeLaPartie>, id: string): SceneDeLaPartie | undefined {
  const ecrite = sceneAuteurDuRegistre(id), auteur = ecrite && auxBatisDuLieu(ecrite, s.worldMap, catalogueDu(s));
  const scene = auteur && sceneDeLaMutation(auteur, s.sceneInstances[id], s.party.length, catalogueDu(s));
  if (!scene?.zonesPosees) return scene;
  const zones = scene.zonesPosees.filter((z) => !zoneEpuisee(z, s.gameTime));
  return solsDesZones(avecLesZonesPosees(scene, zones), zones);
}

/** L'état magique de la scène `id`, jouée ou non, tel que la partie `s` l'a changé (`SceneMutation.magie`), sans entrer la scène. VDM 87 l.20-26 */
export const magieDeLaScene = (s: Pick<Jeu, 'scene' | 'sceneInstances'>, id: string): Scene['magie'] =>
  (s.scene?.id === id ? s.scene.magie : s.sceneInstances[id]?.magie ?? sceneAuteurDuRegistre(id)?.magie);

/** La scène du lieu `lieu` (`MapPlace.scene`) : la scène jouée `jouee` si c'est elle, sinon sa scène AUTEUR ; hors de tout
 *  lieu, la scène jouée. MyEdO/game#7442, MyEdO/game#7464 */
export const sceneDuLieu = (jouee: Scene | null, lieu: Pick<MapPlace, 'scene'> | undefined): Scene | null | undefined =>
  (!lieu || jouee?.id === lieu.scene.id ? jouee : sceneAuteurDuRegistre(lieu.scene.id));

/** Vide le `sceneRegistry` : le retrait d'une partie suspendue (`retirerLeRegistre`) ; en test (#777), un « registre
 *  reparti de zéro » (reload) SANS `vi.resetModules()`, incompatible avec la suite sous `isolate:false` (fuite de
 *  registre de modules entre fichiers du worker partagé). */
export function resetSceneRegistry(): void {
  for (const k of Object.keys(sceneRegistry)) delete sceneRegistry[k];
}

/** Retire les scènes du registre et les rend, pour qu'on les repose (`poserLeRegistre`) : le registre d'une partie
 *  suspendue (`ouvrirLeProprietaire`, #4862). */
export function retirerLeRegistre(): Record<string, SceneDuRegistre> {
  const scenes = { ...sceneRegistry };
  resetSceneRegistry();
  return scenes;
}

/** Remplace le registre par les scènes `scenes`, rendues par `retirerLeRegistre` : celles d'une partie qui se rebranche. */
export function poserLeRegistre(scenes: Readonly<Record<string, SceneDuRegistre>>): void {
  resetSceneRegistry();
  Object.assign(sceneRegistry, scenes);
}

/** Les scènes du registre : celles qu'une transition rejoint (`sceneDuRegistre`), la désignation d'une scène
 *  (`DESIGNATIONS`, `designations.ts`) et la garde de partage (#2097).
 * @internal
 */
export function scenesDuRegistre(): SceneEnJeu[] {
  return Object.values(sceneRegistry).map((r) => sceneEnJeu(r.auteur, r.cat));
}

type PaquetSnapshotte = { scenes: readonly Scene[]; narratif: NarratifBlock } | null | undefined;

/** La couche narrative runtime (`HORS_SAVE`, `persistance/formeDeLaSave.ts`) que RE-DÉRIVE le paquet de campagne `doc`. Lue par
 *  le chargement d'une save (`chargerLaSave`), qui n'enregistre aucune scène : la partie qui s'ouvre sur l'état chargé
 *  les enregistre (`ouvrirLeProprietaire`, #4862) ; et par cette ouverture, pour une partie neuve. MyEdO/game#7020 */
export function narratifDuPaquet(doc: PaquetSnapshotte): { campaignNarratif?: NarratifBlock } {
  return doc ? { campaignNarratif: doc.narratif } : {};
}

/** Paquet de campagne snapshotté (#766) : RÉ-ENREGISTRE toutes ses scènes (le `sceneRegistry` en mémoire
 *  module ne connaît sinon que la scène courante → transitions/portes vers les AUTRES scènes du
 *  paquet échoueraient en silence) et rend sa couche narrative (`narratifDuPaquet`). Lue par l'ouverture d'une partie
 *  sur un état gardé (`ouvrirLeProprietaire`) et par l'instantané coop appliqué chez l'invité (`coop.appliquerLInstantane`). */
export function reposerPaquetDeCampagne(doc: PaquetSnapshotte, cat: Catalogue = catalogueDuProcessus()): { campaignNarratif?: NarratifBlock } {
  for (const s of doc?.scenes ?? []) registerScene(s, cat);
  return narratifDuPaquet(doc);
}
