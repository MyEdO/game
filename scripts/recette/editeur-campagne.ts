/** Point d'entrée de la recette web de l'éditeur de campagne sur le projet publié. MyEdO/game#6789 */
import { editer, ouvrirLEdition, projetDuDepot, sceneEditee } from '../../src/noyau/index';
import { monterLEditeurDuPlateau } from '../../hotes/ancien/editeurDuPlateau';
import { dessinsDeLaPage, installerLaPage } from '../../hotes/pions/page';

installerLaPage('bois');
const projet = projetDuDepot(await fetch('./diligence.json').then((r) => r.json()));
if (!projet.ok) throw new Error(projet.refus);
const depart = ouvrirLEdition(projet.valeur, { duDepot: false });
const porte = sceneEditee(depart).walls?.find((m) => m.door && m.closed && m.side === 'E' && !m.z);
if (!porte) throw new Error('Aucune porte fermée à l’est sur la couche zéro.');
const point = { case: { x: porte.x, y: porte.y }, f: { x: porte.x + .49, y: porte.y } };
let session = editer(editer(depart, { geste: 'appui', point }), { geste: 'relache', point });
monterLEditeurDuPlateau(document.querySelector('main')!, session, {
  dessins: dessinsDeLaPage(() => { throw new Error('Aucun combat en cours'); }),
  quandEdite(s) { session = s; },
});

Object.assign(window, {
  lireLEdition: () => ({
    document: session.document, outil: session.outil, sel: session.sel, pinceau: session.pinceau,
    historique: session.historique.passe.length,
    lieux: projet.valeur.worldMap?.places.length, routes: projet.valeur.worldMap?.routes.length,
  }),
});
