/** Le Test qui reconnaît les pièces d'une créature vaincue (`recolte.json`, MyEdO/game#738). ZI 13 l.316 */
import { structureDuDomaine } from './interne/domaine';
import { nommerNoeud } from './meta';
import { ref, refOuSpec } from './ref';

/** La Compétence du Test ; avec un `trait`, seulement sur une créature qui le porte. ZI 13 l.316 */
export const testDeRecolteSchema = structureDuDomaine(
  refOuSpec('skill', { trait: nommerNoeud(ref('trait').optional(), { nom: 'Trait exigé' }) }),
  { raison: 'le Test de la récolte d’une créature : seul `recolte.json` le déclare', ticket: 738 },
);
