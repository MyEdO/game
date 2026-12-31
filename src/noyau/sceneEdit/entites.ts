/**
 * MUTATIONS PURES de Scène (Scene → Scene) — Node-safe, ZÉRO dépendance UI/gameIso. Elles vivent
 * hors de l'éditeur pour que le compilateur headless-editor (`noyau/mapSpec.buildScene`, exécuté via
 * `tsx` par le générateur d'arène en Node) puisse les rejouer sans tirer le rendu.
 *
 * Chaque fonction renvoie une NOUVELLE Scène (immuable) : ce sont les ÉCRIVAINS de l'éditeur, sa scène
 * vit hors du store. Les lectures (outil, sélection, picking, emprise du pinceau) vivent dans
 * `./sceneEditLecture`. NE JAMAIS importer `../ui/` ni `../gameIso/` ici.
 */
import type { ActeurDeScene } from '../../data/schemas/defs-scenes/communs';
import type { EncounterDef, EncounterMember, Scene, SceneEntity } from '../monde/scene';
import { sansLesEntites } from '../monde/sceneDeLaPartie';
import { sceneMetresPerTile } from '../../geometry/grid';
import { assignSeat, pruneSeatAssignments, releaseSeat, seatIsOccupiable, seatPoseOf, seatSlotsOf } from '../monde/seating';
import type { SeatAssignmentResult, SeatAssignments } from '../monde/seating';
import { champ } from '../edition/formulaire';
import { typeNonNomme } from '../../data/schemas/defs-scenes/scene';
import { estUneCoqueNavale } from '../monde/coqueDeCampagne';
import { actionNeuve } from '../monde/usable';
import { CAP_IDENTITE_PROP, capDecorAdmis } from '../../data/schemas/props.types';
import type { Calage } from '../../data/schemas/props.types';
import { ancreDuDecor } from '../monde/footprint';
import { appuiSous, emporterLesObjets, normaliserLesAppuis, poseDeLAncre } from '../monde/poseDuDecor';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { porteLeMarqueur } from '../../data/schemas/catalogue/marqueurs';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Pt } from './toitures';
import { champs } from './porteurs';
import { coucheEcrite } from './zonesDEffet';

/** AIMANT du calage : une composante à moins de cette distance du centre ou d'un bord s'y pose, pour qu'un décor se
 *  recentre ou se plaque sans viser au millimètre. */
const AIMANT_DU_CALAGE = 0.15;

const aimante = (c: number): number => (Math.abs(c) < AIMANT_DU_CALAGE ? 0 : Math.abs(c) > 1 - AIMANT_DU_CALAGE ? Math.sign(c) : c);

/** La POSE du décor `ent` dont l'ancre tombe au point `a` (cases continues), sur sa couche : la case de l'empreinte
 *  dont le centre est le plus proche du point, son calage dans son jeu libre (`calageDuDecalage`, aimanté, absent au
 *  centre) et le décor sur le dessus duquel elle tombe alors (`appuiSous`, jamais `ent` ni ce qu'il porte). La règle
 *  unique de la pose au point : la palette et le glissé la partagent. */
export function poseAuPoint(scene: Scene, ent: SceneEntity, a: Pt, cat: Catalogue = catalogueDuProcessus()): { pos: Pt; calage?: Calage; sur?: string } {
  const brut = poseDeLAncre(scene, ent, a, cat);
  const calage: Calage = { x: aimante(brut.calage.x), y: aimante(brut.calage.y) };
  const pose = { pos: brut.pos, calage: calage.x || calage.y ? calage : undefined };
  const support = appuiSous(scene, ancreDuDecor({ ...ent, ...pose }, sceneMetresPerTile(scene), cat), ent.z ?? 0, ent, cat);
  return { ...pose, sur: support?.id };
}

/** Pose le décor `id` au point `a` de la carte (`poseAuPoint`) : sa case, son calage et ce qui le porte, et ce qu'il
 *  porte le suit (`emporterLesObjets`). Le geste de glissé d'un décor à l'éditeur. */
export function poserLeDecorAuPoint(scene: Scene, id: string, a: Pt, cat: Catalogue = catalogueDuProcessus()): Scene {
  const ent = scene.entities.find((e) => e.id === id && e.kind === 'prop');
  if (!ent) return scene;
  const pose = poseAuPoint(scene, ent, a, cat);
  const posee = champ(champ({ ...ent, pos: pose.pos }, 'calage', pose.calage), 'sur', pose.sur);
  const apres = { ...scene, entities: scene.entities.map((e) => (e.id === id ? posee : e)) };
  return normaliserLaPose(emporterLesObjets(scene, apres, id, cat), cat);
}


/** Patch d'inspecteur quand on choisit un décor : pré-arme une action authorée `fouiller` si le prop
 *  est `searchable` ET que l'instance n'en porte encore AUCUNE. Ne touche jamais une liste d'actions
 *  existante. L'empreinte n'est PAS patchée : elle vient du catalogue (`PropData.foot`) et suit la ref
 *  au rendu. Un cap que le nouveau type refuse (`capDecorAdmis`) retombe au cap d'identité dans le
 *  MÊME patch : le geste ne crée pas de faute. PUR. */
export function propRefPatch(ref: string, avant: Pick<SceneEntity, 'usable' | 'facing'> | undefined, cat: Catalogue = catalogueDuProcessus()): Partial<SceneEntity> {
  const usable = avant?.usable;
  const cap = capDecorAdmis(porteLeMarqueur('prop', 'volume', ref, cat), avant?.facing) ? {} : { facing: CAP_IDENTITE_PROP };
  if (entreeDe('props', ref, cat)?.searchable && !usable?.actions?.length)
    return { decor: { id: ref }, ...cap, usable: { ...usable, actions: [actionNeuve([])] } };
  return { decor: { id: ref }, ...cap };
}

/** Patche les champs de HAUT NIVEAU d'une entité (facing/label/equipage/upgrades/light/statblock/foot…), chacun posé par
 *  `champs` : une clé portée à `undefined` le retire. No-op si l'entité est absente. Écriture mécanique privée au
 *  module : la porte publique est `editEntity`, qui la compose avec le seam d'assise. */
function patchEntity(scene: Scene, id: string, patch: Partial<SceneEntity>): Scene {
  return { ...scene, entities: scene.entities.map((e) => (e.id === id ? champs(e, patch) : e)) };
}

// ── ASSISE AUTHORÉE — LE SEAM UNIQUE ───────────────────────────────────────────────────────────────
// INVARIANT : toute mutation d'éditeur qui touche une entité (pos, facing, z, ref, suppression —
// meuble OU corps) traverse `normaliseAssises`. Un seul point d'appel par primitive ; aucune écriture
// d'`entities` en direct depuis `src/ui/**`. La Scène rendue par un geste est donc TOUJOURS un
// document que `seatAssignmentDefects` accepte — jamais une correction différée au chargement.

/**
 * TAILLE de groupe que l'ÉDITEUR fait valoir. Un document authore des EMPLACEMENTS (« Héros 1 »…
 * « Héros N »), pas des héros, et ne connaît pas le jeu qui le jouera : tout emplacement est donc tenu pour déclarable,
 * et aucun ne s'élague à l'authoring. C'est au CHARGEMENT que la taille réelle du groupe tranche.
 */
const GROUPE_A_L_AUTHORING = Number.POSITIVE_INFINITY;

/**
 * SEAM UNIQUE D'ASSISE — la scène rendue est normalisée en trois temps, dans cet ordre :
 *  1. ÉLAGAGE d'existence (`pruneSeatAssignments`) : meuble déposé, slot que la ref n'offre plus,
 *     corps disparu ;
 *  2. ÉLAGAGE d'OCCUPABILITÉ : une place que le prédicat unique `seatIsOccupiable` refuse (abord
 *     effectif devenu infranchissable — meuble poussé dans un recoin, passage muré) est LEVÉE, jamais
 *     honorée en posant un corps dans un mur ;
 *  3. REBASE : chaque corps authoré encore assis se tient sur l'abord RE-RÉSOLU de sa place. La
 *     résolution est celle de `seatSlotsOf` (réservation à l'échelle de la SCÈNE) : deux corps ne
 *     peuvent pas se retrouver sur la même case.
 * Une scène qui n'a jamais porté d'assise n'en gagne pas le champ (même référence rendue).
 */
export function normaliseAssises(scene: Scene, partySize: number, cat: Catalogue = catalogueDuProcessus()): Scene {
  if (!scene.seatAssignments) return scene;
  const existants = pruneSeatAssignments(scene, partySize, cat);
  const apresExistence = { ...scene, seatAssignments: existants };
  const occupables: SeatAssignments = {};
  for (const [propId, parMeuble] of Object.entries(existants)) {
    const places = seatSlotsOf(apresExistence, propId, cat);
    for (const [slotId, occupant] of Object.entries(parMeuble)) {
      const place = places.find((candidate) => candidate.slotId === slotId);
      if (place && seatIsOccupiable(apresExistence, place, cat)) (occupables[propId] ??= {})[slotId] = occupant;
    }
  }
  return rebaseSeatedBodies({ ...scene, seatAssignments: occupables }, cat);
}

/** Recale chaque corps AUTHORÉ assis sur l'abord RE-RÉSOLU de sa place. Appelé UNIQUEMENT par
 *  `normaliseAssises`, après les deux élagages : toute place encore là est occupable, donc l'abord
 *  posé est praticable. Scène INCHANGÉE (même référence) si personne n'a bougé. */
function rebaseSeatedBodies(scene: Scene, cat: Catalogue): Scene {
  const cibles = new Map<string, Pt>();
  for (const [propId, parMeuble] of Object.entries(scene.seatAssignments ?? {})) {
    const places = seatSlotsOf(scene, propId, cat);
    for (const [slotId, occupant] of Object.entries(parMeuble)) {
      if (occupant.kind !== 'entite') continue;
      const place = places.find((candidate) => candidate.slotId === slotId);
      if (place) cibles.set(occupant.entityId.id, { x: place.approach.x, y: place.approach.y });
    }
  }
  if (!cibles.size) return scene;
  let touche = false;
  const entities = scene.entities.map((e) => {
    const cible = cibles.get(e.id);
    if (!cible || (e.pos.x === cible.x && e.pos.y === cible.y)) return e;
    touche = true;
    return { ...e, pos: { ...e.pos, x: cible.x, y: cible.y } };
  });
  return touche ? { ...scene, entities } : scene;
}

/** Assoit `occupant` à la place `slotId` du meuble `propId` ET pose la `pos` du corps sur l'abord
 *  résolu, dans la MÊME écriture. `partySize` vient de l'APPELANT (l'éditeur fait valoir les
 *  emplacements déclarables, le jeu la taille réelle du groupe).
 *  Refus (raison stable) → scène d'entrée inchangée. */
export function seatOccupant(
  scene: Scene,
  propId: string,
  slotId: string,
  occupant: ActeurDeScene,
  partySize: number,
  cat: Catalogue = catalogueDuProcessus(),
): SeatAssignmentResult {
  const res = assignSeat(scene, propId, slotId, occupant, partySize, cat);
  return res.ok ? { ...res, scene: normaliseAssises(res.scene, partySize, cat) } : res;
}

/** Le geste d'AUTHORING d'une place : `occupant` assis à la place `slotId` du meuble `propId`, son tenant et l'ancienne
 *  place de `occupant` libérés dans la même écriture ; `null` libère la place. Une place vide qu'on vide rend la scène
 *  telle quelle. */
export function assoirALaPlace(scene: Scene, propId: string, slotId: string, occupant: ActeurDeScene | null, cat: Catalogue = catalogueDuProcessus()): { ok: true; scene: Scene } | Extract<SeatAssignmentResult, { ok: false }> {
  const tenant = scene.seatAssignments?.[propId]?.[slotId];
  const liberee = tenant ? releaseSeat(scene, tenant) : scene;
  if (!occupant) return { ok: true, scene: tenant ? normaliseAssises(liberee, GROUPE_A_L_AUTHORING, cat) : scene };
  const res = seatOccupant(releaseSeat(liberee, occupant), propId, slotId, occupant, GROUPE_A_L_AUTHORING, cat);
  return res.ok ? { ok: true, scene: res.scene } : res;
}

/** Un patch d'authoring qui RETIRERAIT le type nommé d'une entité (`typeNonNomme`, #877, #1882). */
export class TypeNonNomme extends Error {
  constructor(absence: string) {
    super(`patch refusé — ${absence}`);
    this.name = 'TypeNonNomme';
  }
}

/** Un patch d'authoring qui toucherait l'IDENTITÉ d'une entité (`id`, `kind`) : changer `id` délie la
 *  sélection, les triggers et les dialogues qui la nomment, changer `kind` casse l'union du schéma. */
export class IdentiteNonPatchable extends Error {
  constructor(readonly cles: readonly string[]) {
    super(`« ${cles.join(', ')} » : clé d'IDENTITÉ, jamais patchable — supprimez l'entité et reposez-la pour changer son id ou sa nature`);
    this.name = 'IdentiteNonPatchable';
  }
}

/** LE SEAM de la pose authorée : tout écrivain d'entité de l'éditeur rend sa scène par lui. Les appuis qui ne tiennent
 *  plus tombent (`normaliserLesAppuis` : l'objet retombe au sol), puis les places (`normaliseAssises`). */
export function normaliserLaPose(scene: Scene, cat: Catalogue): Scene {
  return normaliseAssises(normaliserLesAppuis(scene, cat), GROUPE_A_L_AUTHORING, cat);
}

/** Idem pour le sous-objet `combat` (fusion non écrasante) — même porte, même seam. */
export function editEntityCombat(scene: Scene, id: string, patch: Partial<NonNullable<SceneEntity['combat']>>, cat: Catalogue = catalogueDuProcessus()): Scene {
  return normaliserLaPose(patchEntityCombat(scene, id, patch), cat);
}

/** Pose d'AUTHORING d'une entité NEUVE (palette, collage, builder d'emplacement) — la seule porte
 *  d'AJOUT ouverte à `src/ui/**`. L'ajout ne casse aucune assise, mais il n'est pas moins une
 *  écriture d'`entities` : il passe par la même porte, et l'interface n'a aucun motif d'en
 *  fabriquer la liste. L'ÉTAGE se pose ICI, une fois (`z` = couche demandée ; sol (0) = champ
 *  absent, convention du modèle) — l'appelant ne le recolle pas sur l'entité. */
export function addEntity(scene: Scene, ent: SceneEntity, z = 0, cat: Catalogue = catalogueDuProcessus()): Scene {
  return normaliserLaPose({ ...scene, entities: [...scene.entities, champ(ent, 'z', coucheEcrite(z))] }, cat);
}

/** Suppression d'AUTHORING d'une entité et de sa place dans les rencontres (`sansLesEntites`) — traverse le seam. */
export function removeEntity(scene: Scene, id: string, cat: Catalogue = catalogueDuProcessus()): Scene {
  return normaliserLaPose(sansLesEntites(scene, new Set([id])), cat);
}

/** Déplacement d'AUTHORING d'une entité : pose la case demandée, lève le corps de sa place s'il quitte
 *  l'abord de son siège, emmène ce qu'un décor porte (`emporterLesObjets`), puis traverse le seam (qui emmène les
 *  attablés quand c'est le MEUBLE qui bouge, et lève les places devenues inoccupables). */
export function moveEntityTo(scene: Scene, id: string, to: Pt, cat: Catalogue = catalogueDuProcessus()): Scene {
  const deplacee = emporterLesObjets(scene, { ...scene, entities: scene.entities.map((e) => (e.id === id ? { ...e, pos: { ...e.pos, x: to.x, y: to.y } } : e)) }, id, cat);
  const occupant: ActeurDeScene = { kind: 'entite', entityId: { id } };
  const pose = seatPoseOf(scene, occupant, cat);
  const quitte = !!pose && (pose.approach.x !== to.x || pose.approach.y !== to.y);
  return normaliserLaPose(quitte ? releaseSeat(deplacee, occupant) : deplacee, cat);
}

/** Patche le sous-objet `combat` d'une entité SANS écraser l'existant (fusionne skills/spells/optionals/
 *  hiddenUntilCombat). No-op si absente. Écriture mécanique privée au module : la porte publique est
 *  `editEntityCombat`. AA 78 l.9 */
function patchEntityCombat(scene: Scene, id: string, patch: Partial<NonNullable<SceneEntity['combat']>>): Scene {
  return { ...scene, entities: scene.entities.map((e) => (e.id === id ? { ...e, combat: { ...e.combat, ...patch } } : e)) };
}

/** #4227 */
export function sansDesignationDuNavire(rencontre: EncounterDef, entityId?: string): EncounterDef {
  const membres = rencontre.members;
  const aRetirer = (m: EncounterMember) => m.navireDeCampagne !== undefined && (entityId === undefined || m.entityId.id === entityId);
  return membres?.some(aRetirer)
    ? { ...rencontre, members: membres.map((m) => aRetirer(m) ? champ(m, 'navireDeCampagne', undefined) : m) }
    : rencontre;
}

/** Patch d'AUTHORING d'une entité (libellé, orientation, étage, ref, statblock…) : la seule porte
 *  d'écriture d'entité ouverte à `src/ui/**`. Traverse le seam — tourner ou monter d'un étage un
 *  meuble attablé recale ou lève ses places dans la MÊME mutation. Juge la TRANSITION du type
 *  (`PORTEURS_DU_TYPE`) : un porteur avant, aucun après → `TypeNonNomme`, qui nomme l'entité. Une
 *  entité déjà sans type reçoit tout patch ; sa faute est dite par `validateScene`. Un patch qui
 *  nomme `id` ou `kind` → `IdentiteNonPatchable`. */
export function editEntity(scene: Scene, id: string, patch: Partial<SceneEntity>, cat: Catalogue = catalogueDuProcessus()): Scene {
  const identite = Object.keys(patch).filter((cle) => cle === 'id' || cle === 'kind');
  if (identite.length) throw new IdentiteNonPatchable(identite);
  const avant = scene.entities.find((e) => e.id === id);
  const patchee = patchEntity(scene, id, patch);
  const apres = patchee.entities.find((e) => e.id === id);
  const absence = avant && apres && !typeNonNomme(avant) ? typeNonNomme(apres) : undefined;
  if (absence) throw new TypeNonNomme(absence);
  const perdSaCoqueNavale = avant?.vehicule?.id !== apres?.vehicule?.id && estUneCoqueNavale(avant, cat) && !estUneCoqueNavale(apres, cat);
  return normaliserLaPose(perdSaCoqueNavale
    ? { ...patchee, encounters: patchee.encounters.map((r) => sansDesignationDuNavire(r, id)) }
    : patchee, cat);
}

/** Change le TYPE de décor d'une entité `prop` (avec ses défauts de pose et son cap admis,
 *  `propRefPatch`) et traverse le seam d'assise : le nouveau type n'offre pas les places de l'ancien, elles tombent dans la MÊME
 *  mutation. */
export function changePropRef(scene: Scene, propId: string, ref: string, cat: Catalogue = catalogueDuProcessus()): Scene {
  const ent = scene.entities.find((e) => e.id === propId && e.kind === 'prop');
  return ent ? editEntity(scene, propId, propRefPatch(ref, ent, cat), cat) : scene;
}
