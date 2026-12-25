import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { diseaseTestModLines, sujetDeContraction } from '../engine/disease';
import type { SujetContextualise } from '../engine/skills';
import { lignesDeContractionDuTemps, type Weather } from '../engine/travelStages';
import type { Combatant, TransmetteurDeMaladie } from '../engine/types';

/** La ligne du Test de Contraction de `disease` par `porteur`, à son `sujet` (celui que déclare la maladie, ou l'épreuve
 *  tirée), transmise par `transmetteur`, sous le temps `temps` qu'il subit (`tempsSubiPar`), Test physique compris.
 *  LDB 20 l.25, l.41, l.51, l.64, l.90 ; LDB 16 l.105 ; CRB 039 l.29 ; Lustria 83 l.52, l.56 */
export function ligneDeContraction(porteur: Combatant, disease: string, temps: Weather | undefined, cat: Catalogue, sujet: SujetContextualise = sujetDeContraction(disease, cat), transmetteur?: TransmetteurDeMaladie) {
  const m = diseaseTestModLines(porteur, disease, cat, transmetteur);
  const duTemps = lignesDeContractionDuTemps(temps, cat);
  return {
    test: sujet,
    surLaCible: [...m.mods, ...duTemps.mods],
    surLeDR: [...(m.modsDR ?? []), ...duTemps.modsDR],
    sources: m.sources,
    temps,
  };
}
