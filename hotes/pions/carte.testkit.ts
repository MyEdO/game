/** Les dessins de fixture des suites de la carte des pions. */
import type { DessinsDeLaCarte } from './carte';

/** L'id de l'emblème de fixture. */
export const EMBLEME_DE_FIXTURE = 'blason-de-fixture';

/** Des dessins de fixture, dans un cadre de 50 sur 40, et un emblème. */
export const MOTIFS: DessinsDeLaCarte = {
  largeur: 50, hauteur: 40,
  dessins: { 'fixture/tour/1': '<path class="dessin-tour" d="M0 0L50 40Z"/>', 'fixture/cite/1': '<rect class="dessin-cite" width="50" height="40"/>' },
  emblemes: { [EMBLEME_DE_FIXTURE]: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect class="dessin-blason" width="10" height="10"/></svg>' },
};

