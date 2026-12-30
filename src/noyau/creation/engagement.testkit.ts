/**
 * ENGAGEMENTS DE BANC (#3370) : un brouillon complet de création, et son engagement sous un id posé, pour les bancs qui
 * composent le groupe par les gestes `recruterLeHeros` / `remplacerLeHeros`, où le noyau bâtit le héros.
 */
import { newDraft, type CreatorDraft } from './tiragesDuBrouillon';
import { brouillonAuxJets } from './remplir.testkit';
import type { RemplacantEngage } from './engagement';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/** Le brouillon complet tiré sous chaque catalogue (`undefined` : celui du processus). */
const complets = new Map<Catalogue | undefined, CreatorDraft>();

/** Un brouillon complet (`brouillonAuxJets` jusqu'à la présentation) tiré sous `cat` (absent : le catalogue du
 *  processus), à la procédure de son cœur, nommé `label`. */
export function brouillonComplet(label = 'Aventurier', cat?: Catalogue): CreatorDraft {
  let complet = complets.get(cat);
  if (!complet) complets.set(cat, (complet = brouillonAuxJets(newDraft(4242, cat), 'presentation', cat)));
  return { ...complet, label };
}

/** La carrière de l'engagé (`engage`). */
export const metierDeLEngage = () => brouillonComplet().careerId;

/** L'engagement du brouillon complet tiré sous `cat` (`brouillonComplet`), nommé `label`, sous l'id `id`. */
export const engage = (id: string, label = `Héros ${id}`, cat?: Catalogue): RemplacantEngage => ({ brouillon: brouillonComplet(label, cat), id });
