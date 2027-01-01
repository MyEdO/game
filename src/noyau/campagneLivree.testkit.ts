import { paquetDuJeu } from './campagneLivree';
import type { BuiltinCampaign } from './campagneLivree';
import type { CampagneLancee } from './campagne.testkit';

/** La campagne LANCÉE depuis une campagne livrée : son paquet passe la porte à l'appel (`paquetDuJeu`), l'`id` est
 *  celui de la campagne, `projet` celui du document, l'entrée sa première scène. #2206 */
export function campagneDuJeu(c: BuiltinCampaign): CampagneLancee {
  const { id: projet, label, scenes, worldMap, narratif } = paquetDuJeu(c);
  return {
    id: c.id,
    label,
    scenes,
    startSceneId: scenes[0].id,
    worldMap: worldMap ?? null,
    narratif,
    projet: { id: projet },
  };
}
