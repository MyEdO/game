/**
 * LE CHOIX DU NIVEAU, EN SCÈNE (MyEdO/game#5215) : une carte par niveau, sa gravure, ce qu'il change en pastilles et sa devise au survol, celle que tient
 * le choix cernée ; au pied, ce que le guide conseille et le geste qui commence la partie. Chaînes HTML que dessine `niveauDeScene.css`.
 */
import type { NiveauAChoisir } from '../../src/hote/guide';
import { esc } from './kit';
import type { DessinsDeLHote } from './elements';
import { paroleDuGuide, type ParoleDuGuide } from './guide';
import { appelDeScene, gravureDeScene, pageDeScene, pucesDeScene, type OutilDeScene } from './piecesDeScene';

export interface VueDuNiveau {
  titre: string;
  niveaux: readonly NiveauAChoisir[];
  /** L'id du niveau que tient le choix. */
  choisi: string;
  parole: ParoleDuGuide | null;
  geste: OutilDeScene;
  outils: readonly OutilDeScene[];
  refus: string | null;
}

const carte = (n: NiveauAChoisir, tenue: boolean, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-niveau" data-niveau="${esc(n.id)}" aria-pressed="${tenue}">${gravureDeScene(n.gravure, d)}<b>${esc(n.nom)}</b>${pucesDeScene(n.change)}</button>`;

export const niveauDeScene = ({ titre, niveaux, choisi, parole, geste, outils, refus }: VueDuNiveau, d: DessinsDeLHote): string => pageDeScene({
  classe: 'gs-niveaux', titre, outils, refus,
  corps: `<div class="gs-choix-du-niveau">${niveaux.map((n) => carte(n, n.id === choisi, d)).join('')}</div><div class="gs-pied-du-niveau">${parole ? paroleDuGuide(parole) : ''}${appelDeScene(geste)}</div>`,
});
