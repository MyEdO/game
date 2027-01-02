/**
 * CE DONT LA BANDE A BESOIN (MyEdO/game#5215) : ceux qui sont prêts à passer de rang, puis ce que chacun attend, sous le lieu qui le
 * vend ; à droite la chose ouverte, qui la veut et qui peut la payer, où elle se trouve, et le geste qui y mène. Chaînes HTML que
 * dessinent `comptoirDeScene.css` et `grandeScene.css`.
 */
import type { BesoinsEnScene } from '../../src/hote/planEnScene';
import { argentEnPieces } from './argent';
import { joue, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import { semainesDeScene, ventesDeScene } from './planDeScene';
import {
  appelDeScene, chevronsDuRangDeScene, chosesDeScene, membreDeScene, modesDeScene, pageDeScene, panneauDeScene, prixDeScene, rondDeScene, visagesDeScene, type ChoseDeScene, type OutilDeScene,
} from './piecesDeScene';

export interface VueDesBesoins {
  /** Le nom de la bande, `null` sans nom. */
  nom: string | null;
  besoins: BesoinsEnScene;
  outils: readonly OutilDeScene[];
  refus: string | null;
}

/** L'id qui ouvre la page des besoins sans y ouvrir une chose. */
export const TOUS_LES_BESOINS = 'tous';
const MOTS = { titre: 'Votre compagnie', bande: 'La bande', besoins: 'Leurs besoins', prets: 'Prêts à passer de rang', qui: 'Qui en veut', bourse: 'En bourse', rien: 'Rien ne leur manque pour le moment.' };
const ouvre = (cle: string): string => `data-besoins="${esc(cle)}"`;

/** La bande, ou ses besoins (`auxBesoins`). */
export const modesDeLaBande = (auxBesoins: boolean): string =>
  modesDeScene([{ nom: MOTS.bande, attrs: ouvre(''), tenue: !auxBesoins }, { nom: MOTS.besoins, attrs: ouvre(TOUS_LES_BESOINS), tenue: auxBesoins }]);

export function besoinsDeScene({ nom, besoins: { prets, lieux, choisi }, outils, refus }: VueDesBesoins, d: DessinsDeLHote): string {
  const rayon = (titre: string, choses: ChoseDeScene[]): string => (choses.length ? `<section class="voulus"><h3>${esc(titre)}</h3>${chosesDeScene(choses, d, { choisir: true })}</section>` : '');
  const attendent = rayon(MOTS.prets, prets.map((p) => ({
    image: rondDeScene(p.id, undefined, d), nom: p.nom, prix: chevronsDuRangDeScene(p.niveau, 'prendre'), sous: semainesDeScene(p.semaines, d), attrs: `data-a-progresser="${esc(p.id)}"`,
  })));
  const veulent = lieux.map((l) => rayon(l.nom, l.besoins.map((b) => ({
    dessin: b.icone, nom: b.nom, prix: b.ou ? prixDeScene(b.ou, d) : '', sous: visagesDeScene(b.qui, d), attrs: ouvre(b.cle), vu: b.cle === choisi?.cle, coche: b.coche,
  }))));
  const aller = choisi?.aller;
  return pageDeScene({
    classe: 'gs-comptoir gs-besoins', titre: nom ?? MOTS.titre, sous: modesDeLaBande(true), outils, refus,
    corps: `<div class="gs-etal"><div class="gs-rayons" data-cle="besoins">${attendent || veulent.length ? `<div class="gs-travees">${attendent}${veulent.join('')}</div>` : `<p>${MOTS.rien}</p>`}</div></div>
    <div class="gs-vis-a-vis">${choisi ? panneauDeScene({
      titre: choisi.nom, cle: choisi.cle,
      corps: `<h3>${MOTS.qui}</h3>${choisi.qui.map((q) => membreDeScene({
        id: q.id, rang: q.rang, nom: q.nom, dits: [q.dit], tenu: q.servi,
        fin: `<span class="gs-sa-bourse${q.manque ? ' manque' : ''}"><small>${MOTS.bourse}</small>${argentEnPieces(q.bourse)}</span>`,
      }, d)).join('')}${ventesDeScene(choisi.ventes, d)}`,
      pied: choisi.dit ? `<p class="gs-dit-du-plan">${esc(choisi.dit)}</p>` : '',
    }, d) : ''}${aller ? `<div class="gs-conclure">${appelDeScene({
      nom: aller.nom, touche: 'Entrée', fermee: aller.refus, dessine: aller.prix ? prixDeScene({ prix: aller.prix }, d) : undefined, attrs: aller.prix ? joue(aller.jeu!) : aller.jeu ? `data-voulu="${esc(choisi!.cle)}" ${joue(aller.jeu)}` : `data-ouvrir="carte" data-quartier="${esc(aller.quartier!)}"`,
    })}</div>` : ''}</div>`,
  });
}
