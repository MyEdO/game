import type { Scene, SceneEntity, EncounterDef, EncounterMember } from '../monde/scene';
import { estUneCoqueNavale } from '../monde/coqueDeCampagne';
import { nextEntityId } from '../../lib/entityId';
import { idDEntiteNeuf } from '../monde/idsDEntites';
import type { IdsDesAutresScenes } from '../monde/idsDEntites';
import { refusDeLEntite } from '../../data/schemas/defs-scenes/scene';
import { champ } from '../edition/formulaire';
import type { EcritureDeValeur } from '../edition/formulaire';
import { offresRenommees } from '../monde/usable';
import { entitesEnCaseEtage } from '../monde/decorIndex';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { TypeNonNomme, addEntity, editEntity } from './entites';
import { champs, patchEntre } from './porteurs';
import type { Pt } from './toitures';
import { borneALaCarte } from './selection';

/** Crée une rencontre sans membre (id frais). */
export function addEncounter(scene: Scene): { scene: Scene; id: string } {
  const id = nextEntityId('enc', scene.encounters.map((e) => e.id));
  return { scene: { ...scene, encounters: [...scene.encounters, { id, members: [] }] }, id };
}

/** Patche la rencontre `id`. Une nouvelle désignation valide remplace celle d'avant. #4227 */
export function patchEncounter(scene: Scene, id: string, patch: Partial<EncounterDef>, cat: Catalogue): Scene {
  return { ...scene, encounters: scene.encounters.map((avant) => {
    if (avant.id !== id) return avant;
    const apres = champs(avant, patch);
    if (avant.members === apres.members || !apres.members?.some((m) => m.navireDeCampagne !== undefined)) return apres;
    const eligible = (m: EncounterMember) => m.camp === 'groupe' && estUneCoqueNavale(scene.entities.find((e) => e.id === m.entityId.id), cat);
    const dejaDesignes = new Set(avant.members?.filter((m) => m.navireDeCampagne && eligible(m)).map((m) => m.entityId.id));
    const designe = apres.members.find((m) => m.navireDeCampagne && !dejaDesignes.has(m.entityId.id) && eligible(m));
    const members = apres.members.map((m) => m.navireDeCampagne === undefined
      || (m.navireDeCampagne && eligible(m) && (!designe || m.entityId.id === designe.entityId.id))
      ? m : champ(m, 'navireDeCampagne', undefined));
    return { ...apres, members };
  }) };
}

/** Retire la rencontre `id`. */
export function removeEncounter(scene: Scene, id: string): Scene {
  return { ...scene, encounters: scene.encounters.filter((e) => e.id !== id) };
}

/** La scène qu'écrit `ecrire` sur l'entité `avant` ; ou son refus, dit : la règle qu'enfreint sous `cat` l'entité écrite et
 *  que l'entité d'avant n'enfreignait pas (`TypeNonNomme`, `refusDeLEntite`), une entité déjà fautive restant éditable. */
export function ecritureDEntiteJugee(avant: SceneEntity, ecrire: () => Scene, cat: Catalogue): EcritureDeValeur<Scene> {
  let ecrite: Scene;
  try {
    ecrite = ecrire();
  } catch (e) {
    if (e instanceof TypeNonNomme) return { ok: false, refus: { regle: e.message } };
    throw e;
  }
  const deja = new Set(refusDeLEntite(avant, cat).map((f) => f.message));
  const neuve = ecrite.entities.filter((e) => e.id === avant.id).flatMap((e) => refusDeLEntite(e, cat)).find((f) => !deja.has(f.message));
  return neuve ? { ok: false, refus: { regle: neuve.message } } : { ok: true, valeur: ecrite };
}

/** La scène `scene` où l'entité `avant` devient `apres`, chaque champ de premier niveau qui change posé par sa porte
 *  (`editEntity`) ; ou son refus (`ecritureDEntiteJugee`). */
export const sceneAvecLEntite = (scene: Scene, avant: SceneEntity, apres: SceneEntity, cat: Catalogue): EcritureDeValeur<Scene> =>
  ecritureDEntiteJugee(avant, () => editEntity(scene, avant.id, patchEntre(avant, apres), cat), cat);

/** La scène `scene` où l'action authorée `de` du décor `id` prend l'identifiant `vers` (`offresRenommees`). */
export function actionRenommee(scene: Scene, id: string, de: string, vers: string, _parent: string | undefined, cat: Catalogue): Scene {
  const ent = scene.entities.find((e) => e.id === id);
  const actions = ent?.usable?.actions;
  const renommees = actions && offresRenommees(actions, de, vers);
  return ent && renommees !== actions ? editEntity(scene, id, { usable: { ...ent.usable, actions: renommees } }, cat) : scene;
}


/** Rattache une entité existante à la rencontre `encId` (créée si absente). No-op si déjà membre. */
export function addMember(scene: Scene, encId: string, entityId: string): { scene: Scene; encId: string } {
  const encs = scene.encounters.map((e) => ({ ...e, members: [...(e.members ?? [])] }));
  let target = encs.find((e) => e.id === encId);
  if (!target) {
    target = { id: encId || nextEntityId('enc', scene.encounters.map((e) => e.id)), members: [] };
    encs.push(target);
  }
  if (!target.members!.some((m) => m.entityId.id === entityId)) target.members!.push({ entityId: { id: entityId } });
  return { scene: { ...scene, encounters: encs }, encId: target.id };
}

/** Retire un membre (par entité) d'une rencontre — et toute monture qui le chevauchait. */
export function removeMember(scene: Scene, encId: string, entityId: string): Scene {
  return {
    ...scene,
    encounters: scene.encounters.map((e) => {
      if (e.id !== encId) return e;
      return {
        ...e,
        members: (e.members ?? [])
          .filter((m) => m.entityId.id !== entityId)
          .map((m) => (m.ridesEntityId?.id === entityId ? { ...m, ridesEntityId: undefined } : m)),
      };
    }),
  };
}

/** Patche le contexte de rencontre d'un membre (camp/monture/chevauche). */
export function patchMember(scene: Scene, encId: string, entityId: string, patch: Partial<EncounterMember>, cat: Catalogue): Scene {
  const rencontre = scene.encounters.find((e) => e.id === encId);
  if (!rencontre) return scene;
  const members = (rencontre.members ?? []).map((m) => m.entityId.id === entityId ? { ...m, ...patch } : m);
  return patchEncounter(scene, encId, { members }, cat);
}

/** Outil « combat » : POSE une entité-personnage de combat (cachée par défaut) à p bornée à la zone jouable
 *  (`borneALaCarte` : elle se joue), sur la couche `z`,
 *  ET l'enrôle dans la rencontre `encId` (créée si absente). `ref` = id STABLE d'une créature du
 *  bestiaire : la primitive VALIDE (fail-fast si l'id ne résout pas), elle ne normalise pas — un
 *  libellé passé à la place d'un id est une erreur d'appelant, jamais un cas à rattraper. Le nom
 *  affiché se lit par `nomDEntite` (`sceneNpc.ts`).
 *  Une entité DÉJÀ posée à (p,z) est réutilisée (enrôlée) plutôt que dupliquée — même garde que les
 *  outils `entity`/`emplacement` (`entityAt`, #835 FU-3). */
export function addEnemyMember(scene: Scene, autres: IdsDesAutresScenes, encId: string, ref: string, p: Pt, z = 0, cat: Catalogue = catalogueDuProcessus()): { scene: Scene; encId: string; entityId: string } {
  const existing = entitesEnCaseEtage(scene, p.x, p.y, z, cat).find((e) => e.kind === 'personnage');
  if (existing) {
    const { scene: out, encId: usedEnc } = addMember(scene, encId, existing.id);
    return { scene: out, encId: usedEnc, entityId: existing.id };
  }
  if (!entreeDe('creatures', ref, cat))
    throw new Error(`addEnemyMember : « ${ref} » n'est pas un id de créature du bestiaire — une entité de scène se réfère par id STABLE (le libellé est de l'affichage)`);
  const id = idDEntiteNeuf('personnage', scene, autres);
  const ent: SceneEntity = {
    id,
    kind: 'personnage',
    pos: borneALaCarte(scene, p, true),
    combat: { hiddenUntilCombat: true },
    creature: { id: ref },
  };
  const withEnt = addEntity(scene, ent, z, cat);
  const { scene: out, encId: usedEnc } = addMember(withEnt, encId, id);
  return { scene: out, encId: usedEnc, entityId: id };
}
