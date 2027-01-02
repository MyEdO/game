import type { Combatant } from '../engine/types';
import { aLaver, faireLaToilette } from '../engine/toilette';
import { tempsSuspendu } from '../engine/suspension';
import { catalogueDu } from '../engine/catalogueDu';
import { nomDe } from '../engine/nom';
import { type EntreeDuJournal, entreeDeGeste } from '../engine/journal';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { milieuxDuPorteur } from './milieuxDeLaCarte';
import type { JeuAvecCatalogue } from './combat/arme';

/** `h` se lave et se change avant sa nuit, sous un toit ou au bord d'une eau de la carte (`milieux.json`, `portee`) ; ce que la toilette
 *  libère se retire donc cette nuit même. Rend ce que le journal en dit. LDB 46 l.68 ; VDM 10 l.238 ; CRB 042 l.47 */
export function seLaverAuRepos(s: JeuAvecCatalogue, h: Combatant, sousToit: boolean): EntreeDuJournal[] {
  const cat = catalogueDu(s);
  if (tempsSuspendu(h) || !aLaver(h, cat)) return [];
  if (!sousToit && !milieuxDuPorteur(s, h.id).some((id) => entreeDe('milieux', id, cat)?.portee !== undefined)) return [];
  return [entreeDeGeste({ id: h.id, nom: nomDe(h) }, { verbe: 'faireSaToilette' }), ...faireLaToilette(h, cat)];
}
