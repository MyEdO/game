/** Les tours de l'enceinte : celles que relient une arche, un chenal, une courtine ou un treuil. */
import type { Scene } from '../scene';

export function toursDeRive(scene: Scene): Set<string> {
  const rives = new Set<string>();
  for (const { batisseur: b } of scene.emprises ?? []) {
    if (b?.type === 'maisonMarchande' && b.tourDeTreuil) rives.add(b.tourDeTreuil.riveVers);
  }
  return rives;
}

export function toursDeLEnceinte(scene: Scene): Set<string> {
  const tours = toursDeRive(scene);
  for (const { id, batisseur: b } of scene.emprises ?? []) {
    if (b?.type !== 'maisonMarchande') continue;
    if (b.courtineVers) tours.add(id).add(b.courtineVers);
    if (b.tourDeTreuil) tours.add(id);
    if (b.tourDeTreuil?.chenalVers) tours.add(b.tourDeTreuil.chenalVers);
  }
  return tours;
}
