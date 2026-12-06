/**
 * La partie de test des pions : un scénario du catalogue commun ouvert par l'hôte (`ouvrirLaPartie`), sur ce qu'un jeu
 * de deux héros déclare.
 */
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import type { JeuOuvert, PartieOuverte } from '../../src/hote/partie';
import { nouvelEntete, ouvrirLaPartie, scenarioDeTest, type Entete } from '../../src/hote/partieDeTest';

const CATALOGUE = catalogueDeLaPartie([]);
const JEU: JeuOuvert = { tailleDuGroupe: 2, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, tientUneReserve: false, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } };

/** Un scénario du catalogue. */
type Scenario = (typeof CATALOGUE)[number];

/** Le scénario `sc`, chacune de ses rencontres donnant à sa victoire un objet hors catalogue par nom de `butin`, à
 *  attribuer (`giveTrapping` sans héros). */
const auButin = (sc: Scenario, butin: readonly string[]): Scenario => ({
  ...sc,
  construire: (idNeuf, cat) => {
    const contenu = sc.construire(idNeuf, cat);
    const onVictory = { kind: 'sequence' as const, etapes: butin.map((custom) => ({ kind: 'effet' as const, effet: { type: 'giveTrapping' as const, custom } })) };
    return { ...contenu, scene: { ...contenu.scene, encounters: contenu.scene.encounters.map((e) => ({ ...e, onVictory })) } };
  },
});

/** La partie du scénario `scenario` à la graine `graine`, à la cadence de combat `cadence` ; `butin` : les objets que
 *  chaque victoire donne à attribuer (`auButin`). */
export function partieDuScenario(scenario: string, graine: number, cadence: Entete['cadence'], butin: readonly string[] = []): PartieOuverte {
  const catalogue = butin.length ? [auButin(scenarioDeTest(CATALOGUE, scenario), butin)] : CATALOGUE;
  return ouvrirLaPartie(catalogue, JEU, nouvelEntete(catalogue, scenario, { graine, cadence }), () => {});
}
