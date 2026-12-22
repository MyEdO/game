/**
 * LA PARTIE D'UN SCÉNARIO DE TEST SUR LE CONTENU DU COMMUN (`src/scenes/fixtures/contenuDuCommun.ts`), qu'une page
 * ouvre sans déclarer de jeu. Module à part de `partieDeTest.ts` : seul celui qui l'importe porte le paquet de test.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { EntreesDeLaPartie } from '../noyau/index';
import { contenu } from '../scenes/fixtures/contenuDuCommun';
import { lireVille, scenarioDeVille } from '../scenes/villes/ville';
import { catalogueDeLaPartie } from './contenu';
import type { PartieOuverte } from './partie';
import { nouvelEntete, ouvrirLaPartie, type Entete } from './partieDeTest';

/** Ouvre la partie de l'en-tête (`ouvrirLaPartie`) sur le contenu du commun, son scénario pris au catalogue de sa
 *  partie (`catalogueDeLaPartie`). */
export const ouvrirLaPartieDuCommun = (entete: Entete, persisterLeHeros: EntreesDeLaPartie['persisterLeHeros']): PartieOuverte =>
  ouvrirLaPartie(catalogueDeLaPartie(contenu.scenarios), contenu, entete, persisterLeHeros);

export function preparerVilleDuCommun(brut: unknown) {
  const ville = lireVille(brut, catalogueDuProcessus());
  const scenario = scenarioDeVille(ville);
  const catalogue = [scenario];
  return {
    ville,
    depart: ville.scene.heroStart,
    ouvrir() {
      const entete = nouvelEntete(catalogue, scenario.id, { graine: 1 });
      return ouvrirLaPartie(catalogue, contenu, entete, () => {}).partie;
    },
  };
}
