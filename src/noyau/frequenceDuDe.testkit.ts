import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { jeterLeDe, type Cible, type JetDeTest } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { creerPartie } from './partie';
import { etatInitialDuJeu } from './etatInitial';

/** Les chances, en pour cent, que le dé rend au `heros` à son Test `teste` contre `cible` sous le catalogue `cat` : les cent
 *  d100 jetés par la porte des jets d'une partie ouverte, le héros remis à neuf à chacun. CRB 024 l.50-54 */
export function frequenceDuDe(heros: Combatant, teste: JetDeTest['teste'], cible: Cible, cat: Catalogue): number {
  const partie = creerPartie(etatInitialDuJeu(), { graine: 1, catalogue: cat, cadence: 'auto', desFixes: false, persisterLeHeros: () => {} });
  try {
    return Array.from({ length: 100 }, (_, i) => {
      partie.etat().fixerLeGroupe([structuredClone(heros)]);
      return jeterLeDe({ porteur: heros.id, teste }, i + 1, cible, undefined, undefined, cat).success;
    }).filter(Boolean).length;
  } finally { partie.fermer(); }
}
