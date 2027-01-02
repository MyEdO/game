/** Les tours de l'enceinte : celles que relient une arche, un chenal, une ronde ou un treuil. */
import type { Scene } from '../scene';

export function toursDeRive(scene: Pick<Scene, 'emprises'>): Set<string> {
  const rives = new Set<string>();
  for (const { batisseur: b } of scene.emprises ?? []) {
    if (b?.type === 'maisonMarchande' && b.tourDeTreuil) rives.add(b.tourDeTreuil.riveVers);
  }
  return rives;
}

export function toursDeLEnceinte(scene: Pick<Scene, 'emprises'>): Set<string> {
  const tours = toursDeRive(scene);
  for (const { id, batisseur: b } of scene.emprises ?? []) {
    if (b?.type !== 'maisonMarchande') continue;
    for (const { vers, sansRonde } of b.courtines ?? []) if (!sansRonde) tours.add(id).add(vers);
    if (b.tourDeTreuil) tours.add(id);
    if (b.tourDeTreuil?.chenalVers) tours.add(b.tourDeTreuil.chenalVers);
  }
  return tours;
}
