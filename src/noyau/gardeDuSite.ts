/** La garde d'un site en scène : son plateau, sa place, la rencontre qui l'oppose au groupe et la suite de sa défaite.
 *  MyEdO/game#7442 */
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import type { Id } from '../data/schemas/grammaire/ref';
import type { ActivityDef } from '../engine/equipageDEtape';
import { garanti } from '../lib/garanti';
import { placeDeLAdversaire, sceneAuxAdversaires } from './bandeDeRencontre';
import type { Jeu } from './etat';
import type { Get } from './flowTypes';
import { flowFromEffects } from './monde/flow';
import { sceneDuLieu } from './monde/registreDesScenes';
import type { Scene } from './monde/scene';
import { lieuDuGroupe, type EtatDuLieuDuGroupe } from './worldMap';

/** Le plateau de la garde ou des poursuivants : la scène du lieu où se tient le groupe (`sceneDuLieu`). MyEdO/game#7442 */
export const plateauDeLaGarde = (s: Pick<Jeu, 'scene'> & EtatDuLieuDuGroupe): Scene | null | undefined => sceneDuLieu(s.scene, lieuDuGroupe(s));

/** La case de la scène où se tient un adversaire (`placeDeLAdversaire`). */
export const placeDeLaGarde = (scene: Scene | null | undefined) =>
  scene?.encounters.flatMap((r) => placeDeLAdversaire(scene, r) ?? [])[0];

export const RENCONTRE_DE_LA_GARDE = 'garde-du-site';

/** La suite de la victoire sur la garde `def` : elle est franchie, et le groupe revient à la scène `retour`. */
export const victoireSurLaGarde = (retour: Pick<Scene, 'id'>, def: ActivityDef): FlowDeScene => flowFromEffects([
  { type: 'franchirLaGarde', activite: { id: def.id as Id<'activity'> } },
  { type: 'transition', scene: { id: retour.id } },
]);

/** La scène `lieu` où les adversaires de `def` tiennent leur place (`placeDeLaGarde`, `sceneAuxAdversaires`). */
export const sceneDeLaGarde = (get: Get, lieu: Scene, def: ActivityDef): Scene =>
  sceneAuxAdversaires({ ...lieu, id: get().forgerUnId('scene') }, garanti(placeDeLaGarde(lieu), lieu.id, 'place de la garde'), [{ id: RENCONTRE_DE_LA_GARDE, adversaires: def.adversaires ?? [] }], get().catalogue);
