/** Ce que la porte du projet lit de la carte d'une campagne livrée : ses lieux et ses routes, sur des scènes vidées, et les vendeurs
 *  de leurs billets. */
import { campagneDuPaquet, paquetDisqueDuJeu, paquetDuJeu, type BuiltinCampaign } from '../../../src/noyau/campagneLivree';
import { ProjetRefuse, type ProjectDoc } from '../../../src/noyau/documentDeProjet';
import { emptyNarratif, emptyScene } from '../../../src/noyau/index';

/** Le document de la seule carte de `campagne`, en copie. */
export function carteDuPaquet(campagne: BuiltinCampaign): ProjectDoc {
  const livre = paquetDisqueDuJeu(campagne) as unknown as ProjectDoc;
  const carte = livre.worldMap!;
  const vendeurs = new Set(carte.routes.flatMap((r) => Object.values(r.billets ?? {}).map((b) => b?.marchandage?.presetId)));
  return {
    ...livre,
    scenes: livre.scenes.map(({ id, label }) => ({ ...emptyScene(id, 2, 2), label })),
    narratif: { ...emptyNarratif(), presetsPnj: livre.narratif.presetsPnj.filter((p) => vendeurs.has(p.id)) },
  };
}

/** Le refus de la porte du projet sur `doc`, vide s'il passe. */
export function refusDeLaPorte(doc: ProjectDoc): string {
  try { paquetDuJeu(campagneDuPaquet({ ...doc }, 'carte-du-paquet.json')); return ''; } catch (e) { if (e instanceof ProjetRefuse) return e.message; throw e; }
}
