/** Le monde mis en page d'une fixture, tel que la projection le rend (`Projection['monde']`), pour les suites des
 *  affichages de la carte. */
import { ECHELLE_DU_LIEU_SANS_NOM } from '../noyau/carteEnVue';
import { LARGEUR_DU_SYMBOLE, idDeLieuSchema } from '../noyau';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Projection } from './formesDeLaProjection';

type MondeAMontrer = NonNullable<Projection['monde']>;
type Lieu = MondeAMontrer['lieux'][number];
const VIDE = catalogueDeTest({});
/** L'id de lieu, puis de faction, `id` d'une fixture. */
const lieuDeTest = (id: string) => idDeLieuSchema.parse(id);
const factionDeTest = (id: string) => idDeFixtureSousCatalogue('faction', id, undefined, VIDE);
const GUILDE = factionDeTest('guilde-de-fixture');
const LIGUE = factionDeTest('ligue-de-fixture');
const ORDRE = factionDeTest('ordre-de-fixture');
/** Un lieu du plan mis en page, sans symbole, cartouche, nom posé, tenant, établissement ni dessin sauf `marque`. */
const lieu = (id: string, nom: string, x: number, y: number, marque: Partial<Lieu> = {}): Lieu => ({ id, nom, x, y, ici: false, etiquette: null, apparition: null, tenant: null, etablissements: [], icone: null, ...marque });
/** Un lac et deux poses au décor, la seconde à demi-échelle et en miroir ; cinq lieux sur trois niveaux de zoom : le
 *  bourg nommé à droite dès le premier, tenu par la guilde, son auberge et sa taverne ; le gué jamais nommé ; la tour
 *  sous son symbole, nommée dessous en cartouche de ville au deuxième, tenue par l'ordre, qui n'a aucune compagnie ; le
 *  fort sous le même symbole, nommé au-dessus au troisième ; la cité sous son symbole, nommée à gauche en cartouche de
 *  capitale dès le premier, tenue par la Garde ; au bourg, les Lanciers de la guilde (deux membres) et la Garde de la
 *  ligue (un membre), la Colonne sans faction ni membre au quart de la route du bourg au gué. */
export const MONDE: MondeAMontrer = {
  lieux: [
    lieu('bourg', 'Le Bourg', 0.2, 0.3, {
      etiquette: { dx: 0.03, dy: -0.02, ancre: 'debut', corps: 0.014, largeur: 0.05, pivot: { dx: 0.03, dy: -0.02 } }, apparition: 0,
      tenant: { genre: 'faction', id: GUILDE, nom: 'La Guilde du Sel' }, etablissements: ['Auberge', 'Taverne'],
    }),
    lieu('gue', 'Le Gué', 0.5, 0.5),
    lieu('tour', 'La Tour', 0.8, 0.2, {
      symbole: 'fixture/tour/1', bandeau: 'ville', apparition: 1, tenant: { genre: 'faction', id: ORDRE, nom: 'L’Ordre' },
      etiquette: { dx: 0, dy: 0.05, ancre: 'milieu', corps: 0.014, largeur: 0.06, pivot: { dx: 0, dy: 0.05 }, cartouche: { dx: -0.04, dy: 0.04, largeur: 0.08, hauteur: 0.03 } },
    }),
    lieu('fort', 'Le Fort', 0.7, 0.6, { symbole: 'fixture/tour/1', etiquette: { dx: 0, dy: -0.08, ancre: 'milieu', corps: 0.014, largeur: 0.04, pivot: { dx: 0, dy: -0.03 } }, apparition: 2 }),
    lieu('cite', 'La Cité', 0.4, 0.8, {
      symbole: 'fixture/cite/1', bandeau: 'capitale', apparition: 0, tenant: { genre: 'compagnie', id: 'garde', nom: 'La Garde' },
      etiquette: { dx: -0.03, dy: -0.02, ancre: 'fin', corps: 0.018, largeur: 0.06, pivot: { dx: -0.03, dy: -0.02 }, cartouche: { dx: -0.1, dy: -0.025, largeur: 0.08, hauteur: 0.04 } },
    }),
  ],
  compagnies: [
    { id: 'lanciers', nom: 'Les Lanciers Gris', faction: { id: GUILDE, nom: 'La Guilde du Sel' }, membres: [{ id: 'l1', nom: 'Ulla', carriere: 'Soldat' }, { id: 'l2', nom: 'Rolf', carriere: null }], effectif: 2, ou: { lieu: lieuDeTest('bourg') } },
    { id: 'garde', nom: 'La Garde', faction: { id: LIGUE, nom: 'La Ligue' }, membres: [{ id: 'g1', nom: 'Hanna', carriere: 'Garde' }], effectif: 1, ou: { lieu: lieuDeTest('bourg') } },
    { id: 'colonne', nom: 'La Colonne', faction: null, membres: [], effectif: 0, ou: { marche: { route: 'bourg-gue', de: lieuDeTest('bourg'), vers: lieuDeTest('gue'), depart: 0, arrivee: 600, part: 0.25 } } },
  ],
  routes: [
    { route: 'bourg-gue', de: 'bourg', vers: 'gue', trace: [{ x: 0.2, y: 0.3 }, { x: 0.5, y: 0.5 }], depuisIci: false },
    { route: 'gue-tour', de: 'gue', vers: 'tour', trace: [{ x: 0.5, y: 0.5 }, { x: 0.8, y: 0.2 }], depuisIci: false },
  ],
  symbole: LARGEUR_DU_SYMBOLE,
  decor: {
    fragments: ['<path class="fixture-lac" d="M10 10L20 10L15 20Z"/>'],
    poses: [{ x: 0.3, y: 0.4, symbole: 'fixture/tour/1', echelle: 1, miroir: false }, { x: 0.6, y: 0.5, symbole: 'fixture/tour/1', echelle: 0.5, miroir: true }],
  },
  ville: null,
  cadre: { w: 100, h: 64 },
  niveaux: [1, 2, 4],
  corps: 0.014,
  interligne: 1.3,
  halo: 0.2,
  emprise: { x: 0.1, y: 0.05, largeur: 0.8, hauteur: 0.8 },
  ecran: { largeur: 800, hauteur: 512, corps: 14 },
  echelleSansNom: ECHELLE_DU_LIEU_SANS_NOM,
};
