/** Les maîtres facultatifs des sites (Lustria 84 l.23-32), adaptations du roguelite (#6505, #4960). Les défenses du
 * livre restent celles des fouilles (Lustria 84 l.44-51). Affronter le maître ne vaut pas capture d’une cité vivante. */
import { entreeDe, type Catalogue, type Scene, type WorldMap } from '../../src/noyau';

/** Le combat du maître du site de rangée `rangee` : la scène de son lieu dans le paquet `projet` et la rencontre cachée
 *  dont elle nomme les membres ; `null` si cette scène n'en nomme aucun. */
export function rencontreDuSite(rangee: string, projet: { worldMap?: WorldMap | null; scenes: readonly Scene[] }, cat: Catalogue) {
  const lieu = projet.worldMap?.places.find((p) => p.site?.rangee === rangee);
  const scene = lieu && projet.scenes.find((s) => s.id === lieu.scene.id);
  const rencontre = scene?.encounters.find((r) => r.members?.length);
  if (!scene || !rencontre) return null;
  const membre = scene.entities.find((e) => rencontre.members?.some((m) => m.entityId.id === e.id));
  const maitre = membre?.creature && entreeDe('creatures', membre.creature.id, cat);
  if (!maitre) throw new Error('Maître de site absent du catalogue ' + rangee);
  return { scene, rencontre: rencontre.id, nom: maitre.label };
}
