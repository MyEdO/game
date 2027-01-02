/**
 * Instance runtime d'une Scène (#707) — le document `Scene` de `sceneRegistry` reste AUTHORED,
 * jamais muté ; ce qui change en jeu (entités retirées, ajoutées ou changées, portes/structures/tuiles) est un DELTA
 * capturé contre la scène de base (`sceneDeBase`) et réappliqué au clone frais de la sienne lors du revisit. La base
 * d'une scène est sa scène auteur entrée en jeu aux poses COURANTES de ses navires (#6523) : un navire posé qui a
 * bougé revient à sa pose gardée, ses ponts avec lui, et ce qui est à son bord le suit (`deplacerLeNavire`).
 */
import { deplacerLeBatiment } from '../batimentDeplace';
import { poserLesSols, sansLesEntites, type BatimentDeplace, type SceneDeLaPartie, type SolPose } from './sceneDeLaPartie';
import { type Scene, type SceneEntity } from './scene';
import { sceneEnJeu, type SceneEnJeu } from '../lisiere';
import { deplacementDuNavire, estEntiteDeNavire, porterLEntite, type PoseDemandee } from '../planDeNavire';
import { sceneMetresPerTile } from '../../geometry/grid';
import { pruneSeatAssignments, type SeatAssignments } from './seating';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { memeJsonCanonique } from '../../lib/jsonCanonique.mjs';

/** Mutation runtime d'une scène (delta vs le document authored), persistée par `sceneId`. */
export interface SceneMutation {
  /** ids d'entités authored ABSENTES de la scène courante (retirées : décor consommé, PNJ tué). */
  removedEntityIds: string[];
  /** Entités de la scène quittée absentes du document authored (un objet posé au sol, #3741) ou qui en diffèrent (un
   *  décor déplacé en jeu), entières : au revisit, chacune remplace l'entité authored de même id ou s'ajoute. Absent =
   *  aucune. */
  entitesChangees?: SceneEntity[];
  /** flags de l'OBJET Scene dont la valeur runtime diffère de l'authored (portes/structures/tuiles). */
  flags: Record<string, boolean>;
  /** Occupation des places assises, en OVERRIDE COMPLET (pas un delta par place) : présente, elle
   *  REMPLACE `Scene.seatAssignments` au revisit. `{}` est une valeur pleine — « plus personne
   *  n'est assis » — et c'est pourquoi l'absence du champ (aucun override) doit rester distincte
   *  d'un objet vide : un effacement complet ne peut pas ressusciter l'assise authored. */
  seatAssignments?: SeatAssignments;
  /** L'Intégrité de la scène, dès que le jeu l'a dégradée. LSS 38 l.96-98 */
  integrite?: Scene['integrite'];
  /** L'état magique du lieu, dès que le jeu l'a changé. VDM 12 l.56-68 ; VDM 21 l.150-166 */
  magie?: Scene['magie'];
  /** Les sols changés en jeu (`poserLesSols`). Absent = aucun. */
  solsPoses?: SolPose[];
  /** Les bâtiments changés de place en jeu (`SceneDeLaPartie.batimentsDeplaces`). Absent = aucun. */
  batimentsDeplaces?: BatimentDeplace[];
  /** Les zones que le jeu y a posées. #6255 */
  zonesPosees?: SceneDeLaPartie['zonesPosees'];
}

/** `scene` où les bâtiments `deplaces` ont changé de place, dans l'ordre. */
const auxBatimentsDeplaces = (scene: Scene, deplaces: readonly BatimentDeplace[] | undefined, cat: Catalogue): SceneDeLaPartie =>
  (deplaces ?? []).reduce((s, d) => deplacerLeBatiment(s, d, cat), scene);

/** Forme COMPARABLE d'une occupation : clés triées aux deux niveaux, meubles vidés écartés — deux
 *  occupations qui décrivent la même assise donnent la même chaîne, quel que soit l'ordre d'écriture. */
function seatShape(assignments: SeatAssignments | undefined): string {
  const out: [string, [string, string][]][] = [];
  for (const propId of Object.keys(assignments ?? {}).sort()) {
    const parMeuble = assignments![propId];
    const places = Object.keys(parMeuble).sort().map((slotId): [string, string] => {
      const o = parMeuble[slotId];
      return [slotId, o.kind === 'groupe' ? `party:${o.rang}` : `entity:${o.entityId.id}`];
    });
    if (places.length) out.push([propId, places]);
  }
  return JSON.stringify(out);
}

/** Dérive le delta de `current` vs `auteur` (le document de `sceneRegistry`), ses bâtiments déplacés. Renvoie `undefined`
 *  si aucun changement (ne pas stocker une instance vide — garde `sceneInstances` propre). */
export function captureMutation(current: SceneDeLaPartie, auteur: Scene, cat: Catalogue = catalogueDuProcessus()): SceneMutation | undefined {
  const authored = auxBatimentsDeplaces(auteur, current.batimentsDeplaces, cat);
  const authoredParId = new Map(authored.entities.map((e) => [e.id, e]));
  const currentIds = new Set(current.entities.map((e) => e.id));
  const removedEntityIds = [...authoredParId.keys()].filter((id) => !currentIds.has(id));
  const entitesChangees = current.entities.filter((e) => !memeJsonCanonique(authoredParId.get(e.id), e)).map((e) => structuredClone(e));
  const flags: Record<string, boolean> = {};
  for (const k of Object.keys(current.flags ?? {})) {
    if (current.flags[k] !== authored.flags?.[k]) flags[k] = current.flags[k];
  }
  const assiseChangee = seatShape(current.seatAssignments) !== seatShape(authored.seatAssignments);
  const integriteChangee = !memeJsonCanonique(authored.integrite, current.integrite);
  const magieChangee = !memeJsonCanonique(authored.magie, current.magie);
  if (!removedEntityIds.length && !entitesChangees.length && !Object.keys(flags).length && !assiseChangee && !integriteChangee && !magieChangee && !current.solsPoses && !current.batimentsDeplaces && !current.zonesPosees) return undefined;
  return {
    removedEntityIds, flags,
    ...(entitesChangees.length ? { entitesChangees } : {}),
    ...(assiseChangee ? { seatAssignments: current.seatAssignments ?? {} } : {}),
    ...(integriteChangee ? { integrite: current.integrite } : {}),
    ...(magieChangee ? { magie: structuredClone(current.magie ?? {}) } : {}),
    ...(current.solsPoses ? { solsPoses: structuredClone(current.solsPoses.poses) } : {}),
    ...(current.batimentsDeplaces ? { batimentsDeplaces: structuredClone(current.batimentsDeplaces) } : {}),
    ...(current.zonesPosees ? { zonesPosees: structuredClone(current.zonesPosees) } : {}), // #2097
  };
}

/** Superpose une mutation sur une scène FRAÎCHEMENT clonée (retire les entités retirées, `sansLesEntites`, remplace ou ajoute les
 *  entités changées, redéplace les bâtiments, fusionne les flags delta, rend l'Intégrité dégradée, la magie du lieu changée et les zones posées, repose les sols changés). PUR (nouvelle Scène).
 *
 *  `partySize` FOURNIE = l'assise superposée est ÉLAGUÉE dans la foulée (`pruneSeatAssignments`) :
 *  une place dont le meuble sort par CETTE mutation, dont le slot manque au catalogue, ou dont le
 *  héros n'est pas du groupe fourni, n'entre pas en état. Paramètre EXPLICITE et non un défaut :
 *  sans le groupe, on ne peut pas distinguer « héros parti » de « groupe inconnu », et un élagage
 *  muet supprimerait l'assise du meneur. Absent = superposition nue.
 *  No-op complet si `mutation` absente ET aucun élagage demandé. */
export function applyMutation(base: Scene, mutation: SceneMutation | undefined, partySize: number | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): SceneDeLaPartie {
  if (!mutation && partySize === undefined) return base;
  const cloned = auxBatimentsDeplaces(base, mutation?.batimentsDeplaces, cat);
  const changees = new Map((mutation?.entitesChangees ?? []).map((e) => [e.id, structuredClone(e)]));
  const sans = mutation ? sansLesEntites(cloned, new Set(mutation.removedEntityIds)) : cloned;
  const gardees = sans.entities.map((e) => changees.get(e.id) ?? e);
  const ajoutees = [...changees.values()].filter((e) => !cloned.entities.some((x) => x.id === e.id));
  const entities = [...gardees, ...ajoutees];
  const flags = mutation ? { ...cloned.flags, ...mutation.flags } : cloned.flags;
  const assise = mutation?.seatAssignments === undefined ? {} : { seatAssignments: mutation.seatAssignments };
  const integrite = mutation?.integrite && { integrite: mutation.integrite };
  const magie = mutation?.magie && { magie: structuredClone(mutation.magie) };
  const zones = mutation?.zonesPosees && { zonesPosees: structuredClone(mutation.zonesPosees) }; // #2097
  const sols = mutation?.solsPoses && structuredClone(mutation.solsPoses); // #2097
  const out: SceneDeLaPartie = poserLesSols({ ...sans, entities, flags, ...assise, ...integrite, ...magie, ...zones }, sols ?? sans.solsPoses?.poses ?? []);
  return partySize === undefined ? out : { ...out, seatAssignments: pruneSeatAssignments(out, partySize, cat) };
}

/** Les entités de navire à ponts de `scene` (`estEntiteDeNavire`). */
const naviresDe = (scene: Pick<Scene, 'entities'>, cat: Catalogue): SceneEntity[] => scene.entities.filter((e) => estEntiteDeNavire(e, cat));

/** `auteur` dont les navires sont `navires` : chaque navire auteur remplacé par le sien de même id ou retiré, les autres
 *  ajoutés. */
function auteurAuxNavires(auteur: Scene, navires: readonly SceneEntity[], cat: Catalogue): Scene {
  const parId = new Map(navires.map((e) => [e.id, e]));
  const gardees = auteur.entities.flatMap((e) => (estEntiteDeNavire(e, cat) ? parId.get(e.id) ?? [] : [e]));
  const ids = new Set(auteur.entities.map((e) => e.id));
  return { ...auteur, entities: [...gardees, ...navires.filter((e) => !ids.has(e.id))] };
}

/** La scène de base de `auteur` aux navires `navires` : la scène auteur entrée en jeu (`sceneEnJeu`), ses navires à
 *  leurs poses, leurs ponts et ce que leurs fiches posent à bord dérivés de ces poses. */
export function sceneDeBase(auteur: Scene, navires: readonly SceneEntity[], cat: Catalogue = catalogueDuProcessus()): SceneEnJeu {
  const memes = memeJsonCanonique(naviresDe(auteur, cat), navires);
  return sceneEnJeu(memes ? auteur : auteurAuxNavires(auteur, navires, cat), cat);
}

/** Le delta de la scène courante `courante` contre sa base aux poses courantes (`sceneDeBase`), ses navires comparés
 *  à ceux de `auteur` : un navire qui a bougé y entre. */
export function mutationDeLaScene(courante: SceneDeLaPartie, auteur: Scene, cat: Catalogue = catalogueDuProcessus()): SceneMutation | undefined {
  const base = sceneDeBase(auteur, naviresDe(courante, cat), cat);
  return captureMutation(courante, { ...base, entities: [...base.entities.filter((e) => !estEntiteDeNavire(e, cat)), ...naviresDe(auteur, cat)] }, cat);
}

/** La scène que rend la mutation `mutation` de `auteur` : sa base aux poses des navires de la mutation
 *  (`sceneDeBase`), clonée, la mutation appliquée (`applyMutation`, `partySize`). PUR. */
export function sceneDeLaMutation(auteur: Scene, mutation: SceneMutation | undefined, partySize: number | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): SceneDeLaPartie {
  const base = sceneDeBase(auteur, naviresDe(applyMutation(auteur, mutation, undefined, cat), cat), cat);
  return applyMutation(structuredClone(base), mutation, partySize, cat);
}

/** La scène courante `courante` de la scène auteur `auteur` dont les navires deviennent `navires` : sa mutation
 *  (`mutationDeLaScene`) rejouée sur la base aux nouvelles poses (`sceneDeBase`), ce que les ponts d'un navire qui la
 *  quitte y posaient parti avec eux. Toute écriture qui change les poses des navires d'une scène en jeu passe ici. PUR. */
export function sceneAuxNavires(courante: SceneDeLaPartie, auteur: Scene, navires: readonly SceneEntity[], cat: Catalogue = catalogueDuProcessus()): SceneDeLaPartie {
  const m = mutationDeLaScene(courante, auteur, cat);
  const apres = sceneDeBase(auteur, navires, cat);
  const restent = new Set([...apres.entities, ...auteur.entities].map((e) => e.id));
  const parties = new Set(sceneDeBase(auteur, naviresDe(courante, cat), cat).entities.map((e) => e.id).filter((id) => !restent.has(id)));
  const deLAuteur = new Map(naviresDe(auteur, cat).map((e) => [e.id, e]));
  const ids = new Set(navires.map((e) => e.id));
  const mutation: SceneMutation = {
    flags: m?.flags ?? {},
    ...(m?.seatAssignments === undefined ? {} : { seatAssignments: m.seatAssignments }),
    ...(m?.integrite && { integrite: m.integrite }),
    ...(m?.magie && { magie: m.magie }),
    ...(m?.solsPoses && { solsPoses: m.solsPoses }),
    ...(m?.batimentsDeplaces && { batimentsDeplaces: m.batimentsDeplaces }),
    ...(m?.zonesPosees && { zonesPosees: m.zonesPosees }),
    removedEntityIds: [...(m?.removedEntityIds ?? []).filter((id) => !deLAuteur.has(id)), ...[...deLAuteur.keys()].filter((id) => !ids.has(id))],
    entitesChangees: [
      ...(m?.entitesChangees ?? []).filter((e) => !estEntiteDeNavire(e, cat) && !parties.has(e.id)),
      ...navires.filter((e) => !memeJsonCanonique(deLAuteur.get(e.id), e)),
    ],
  };
  return applyMutation(structuredClone(apres), mutation, undefined, cat);
}

/** La scène courante `courante` de la scène auteur `auteur`, son navire posé `id` à la pose `vers` (`sceneAuxNavires`) :
 *  ce qui est à son bord au départ (la case de son ancre sur ses ponts), hors de ce que sa fiche y pose de nouveau,
 *  porté avec lui (`porterLEntite`), les flags de ses cases et de ses arêtes avec eux ; `null` s'il n'y est pas posé
 *  ou si ses ponts ne tiennent pas dans la carte à l'arrivée. PUR. */
export function deplacerLeNavire(courante: SceneDeLaPartie, auteur: Scene, id: string, vers: PoseDemandee, cat: Catalogue = catalogueDuProcessus()): SceneDeLaPartie | null {
  const navires = naviresDe(courante, cat);
  const avant = sceneDeBase(auteur, navires, cat);
  const d = deplacementDuNavire(avant, id, vers, cat);
  if (!d) return null;
  const derivees = new Set(avant.entities.map((e) => e.id));
  for (const e of auteurAuxNavires(auteur, navires, cat).entities) derivees.delete(e.id);
  const changees = new Set((mutationDeLaScene(courante, auteur, cat)?.entitesChangees ?? []).map((e) => e.id));
  const mpt = sceneMetresPerTile(courante);
  const portee = (e: SceneEntity) => e.id !== id && d.bord.has(`${e.pos.x},${e.pos.y},${e.z ?? 0}`) && (!derivees.has(e.id) || changees.has(e.id));
  const portees: SceneDeLaPartie = {
    ...courante,
    entities: courante.entities.map((e) => (portee(e) ? porterLEntite(e, d.carte, d.quarts, mpt, cat) : e)),
    flags: Object.fromEntries(Object.entries(courante.flags ?? {}).map(([cle, v]) => [d.cles.get(cle) ?? cle, v])),
  };
  return sceneAuxNavires(portees, auteur, navires.map((e) => (e.id === id ? { ...e, pos: { x: vers.pos.x, y: vers.pos.y }, facing: vers.facing } : e)), cat);
}
