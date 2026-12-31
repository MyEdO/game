/** LE GABARIT qui cesse de s'appliquer à un personnage de la scène, et la faim que son gabarit lui fait vivre. TT 10 l.195 */
import { ficheRedepliee } from '../engine/ficheRedepliee';
import { sansLeGabarit } from '../engine/gabaritsDeCreature';
import { bus, EVT } from './bus';
import { touchActors } from './combatOrParty';
import { garderLesFichesDesPnj } from './combatPlacement';
import type { Get, Set } from './flowTypes';
import { inBattleId } from './monde/combatants';
import { objetDuNarratif, presetDuNarratif } from './monde/resolveursDuNarratif';
import type { SceneEntity } from './monde/scene';
import { ficheDuPersonnage, ficheGardee } from './monde/sceneNpc';
import { sourceDeLaGraine } from './rollSeam';

/** Retire `gabarit` du personnage `entite` de la scène du groupe : son profil se redéplie sans lui, sur la fiche qu'il vit en
 *  bataille, hébergé ou gardé (`ficheRedepliee`). Sans objet pour qui ne le porte pas. TT 10 l.195 */
export function retirerLeGabarit(get: Get, set: Set, entite: string, gabarit: string): void {
  const { scene, battle, campaignNarratif, catalogue: cat } = get();
  const ent = scene?.entities.find((e) => e.id === entite);
  const portes = ent?.combat?.gabarits ?? [];
  const gabarits = sansLeGabarit(portes, gabarit, cat);
  if (!scene || !ent || gabarits.length === portes.length) return;
  const { gabarits: _, ...combat } = ent.combat ?? {};
  const sans: SceneEntity = { ...ent, combat: { ...combat, ...(gabarits.length ? { gabarits } : {}) } };
  const [avant, apres] = [ent, sans].map((e) => ficheDuPersonnage(e, presetDuNarratif(campaignNarratif), sourceDeLaGraine, objetDuNarratif(campaignNarratif, cat), cat));
  set({ scene: { ...scene, entities: scene.entities.map((e) => (e.id === entite ? sans : e)) } });
  if (avant && apres) {
    const auCombat = inBattleId(battle, entite);
    const gardee = ficheGardee(get(), scene.id, entite);
    if (auCombat) {
      Object.assign(auCombat, ficheRedepliee(auCombat, avant, apres, cat));
      set(touchActors(get()));
    }
    if (gardee) garderLesFichesDesPnj(get, set, [ficheRedepliee(gardee, avant, apres, cat)]);
  }
  bus.emit(EVT.SCENE_DIRTY);
}
