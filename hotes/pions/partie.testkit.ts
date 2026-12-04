/**
 * La partie de test des pions : un scénario du catalogue commun ouvert par l'hôte (`ouvrirLaPartie`), sur ce qu'un jeu
 * de deux héros déclare.
 */
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import type { JeuOuvert, PartieOuverte } from '../../src/hote/partie';
import { nouvelEntete, ouvrirLaPartie, type Entete } from '../../src/hote/partieDeTest';

const CATALOGUE = catalogueDeLaPartie([]);
const JEU: JeuOuvert = { tailleDuGroupe: 2, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } };

/** La partie du scénario `scenario` à la graine `graine`, à la cadence de combat `cadence`. */
export const partieDuScenario = (scenario: string, graine: number, cadence: Entete['cadence']): PartieOuverte =>
  ouvrirLaPartie(CATALOGUE, JEU, nouvelEntete(CATALOGUE, scenario, { graine, cadence }), () => {});
