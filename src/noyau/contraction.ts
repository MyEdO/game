import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { diseaseTestModLines, sujetDeContraction } from '../engine/disease';
import type { SujetContextualise } from '../engine/skills';
import type { Combatant, TransmetteurDeMaladie } from '../engine/types';

/** La ligne du Test de Contraction de `disease` par `porteur`, à son `sujet` (celui que déclare la maladie, ou l'épreuve
 *  tirée), transmise par `transmetteur`. LDB 20 l.25, l.41, l.51, l.64, l.90 ; LDB 16 l.105 ; CRB 039 l.29 */
export function ligneDeContraction(porteur: Combatant, disease: string, cat: Catalogue = catalogueDuProcessus(), sujet: SujetContextualise = sujetDeContraction(disease, cat), transmetteur?: TransmetteurDeMaladie) {
  const m = diseaseTestModLines(porteur, disease, cat, transmetteur);
  return {
    test: sujet,
    surLaCible: m.mods,
    surLeDR: m.modsDR,
    sources: m.sources,
  };
}
