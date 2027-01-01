import { campagneEnPartie, type BuiltinCampaign } from './campagneLivree';
import type { CampagneLancee } from './campagne.testkit';

/** La campagne LANCÉE depuis une campagne livrée : ce qu'elle pose dans une partie neuve (`campagneEnPartie`), sous son `id`
 *  et son nom. #2206 */
export function campagneDuJeu(c: BuiltinCampaign): CampagneLancee {
  const { campaignDoc, worldMap } = campagneEnPartie(c);
  return { id: c.id, label: c.label, ...campaignDoc, worldMap: worldMap ?? null };
}
