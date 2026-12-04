/** Les dessins de fixture des suites de la carte des pions. */
import type { MotifsDuProjet } from '../kit/elements';

/** Des dessins de fixture, dans un cadre de 50 sur 40. */
export const MOTIFS: MotifsDuProjet = {
  largeur: 50, hauteur: 40,
  dessins: { 'fixture/tour/1': '<path class="dessin-tour" d="M0 0L50 40Z"/>', 'fixture/cite/1': '<rect class="dessin-cite" width="50" height="40"/>' },
};

