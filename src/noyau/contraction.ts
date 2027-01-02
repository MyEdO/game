import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { diseaseTestModLines, sujetDeContraction } from '../engine/disease';
import type { SujetContextualise } from '../engine/skills';
import type { Ciel } from '../engine/ciel';
import { lignesDeContractionDuTemps } from '../engine/travelStages';
import type { Combatant } from '../engine/types';
import type { TransmetteurDeMaladie } from '../engine/expositionDeMaladie';

/** La ligne du Test de Contraction de `disease` par `porteur`, à son `sujet` (celui que déclare la maladie, ou l'épreuve
 *  tirée), transmise par `transmetteur`, sous le temps du `ciel` qu'il subit (`cielSubiPar`), Test physique compris, le pont d'un navire n'y étant pour rien.
 *  LDB 20 l.25, l.41, l.51, l.62, l.86 ; LDB 16 l.105 ; MDG 63 l.26 ; CRB 039 l.29 ; Lustria 83 l.52, l.56 */
export function ligneDeContraction(porteur: Combatant, disease: string, ciel: Ciel | undefined, cat: Catalogue, sujet: SujetContextualise = sujetDeContraction(disease, cat), transmetteur?: TransmetteurDeMaladie) {
  const m = diseaseTestModLines(porteur, disease, cat, transmetteur);
  const temps = ciel?.temps;
  const duTemps = lignesDeContractionDuTemps(temps, cat);
  return {
    test: sujet,
    surLaCible: [...m.mods, ...duTemps.mods],
    surLeDR: [...(m.modsDR ?? []), ...duTemps.modsDR],
    sources: m.sources,
    ciel: temps && { temps },
  };
}
