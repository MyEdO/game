/**
 * LA PARTIE D'UN SCÉNARIO DE TEST SUR LE CONTENU DU COMMUN (`src/scenes/fixtures/contenuDuCommun.ts`), qu'une page
 * ouvre sans déclarer de jeu. Module à part : seul celui qui le charge porte le catalogue des scénarios et leurs scènes.
 */
import { entreeDe, type EntreesDeLaPartie } from '../noyau/index';
import { construireBestiaire, scenario as bestiaire } from '../scenes/test-scenarios/bestiaire';
import { contenu } from '../scenes/fixtures/contenuDuCommun';
import { catalogueDeLaPartie } from './contenu';
import { valider, type PartieOuverte } from './partie';
import { nouvelEntete, ouvrirLaPartie, type Entete } from './partieDeTest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Ouvre la partie de l'en-tête (`ouvrirLaPartie`) sur le contenu du commun, son scénario pris au catalogue de sa
 *  partie (`catalogueDeLaPartie`). */
export const ouvrirLaPartieDuCommun = (entete: Entete, persisterLeHeros: EntreesDeLaPartie['persisterLeHeros']): PartieOuverte =>
  ouvrirLaPartie(catalogueDeLaPartie(contenu.scenarios), contenu, entete, persisterLeHeros);

/** La partie du scénario de test `id`, à la graine 1, qu'une page montre sans la garder. */
export const partieDuScenario = (id: string, cat: Catalogue = catalogueDuProcessus()): PartieOuverte['partie'] =>
  ouvrirLaPartieDuCommun(nouvelEntete(catalogueDeLaPartie(contenu.scenarios), id, { graine: 1 }, cat), () => {}).partie;

/** La planche du bestiaire joue le profil demandé sous le catalogue de sa partie. */
export function partieDuBestiaire(profil: string, comparer?: string, cat: Catalogue = catalogueDuProcessus()): PartieOuverte['partie'] {
  const catalogue: (typeof bestiaire)[] = [{
    ...bestiaire,
    construire(idNeuf, cat) {
      valider(entreeDe('creatures', profil, cat), `Profil de créature inconnu : ${profil}`);
      if (comparer !== undefined) {
        valider(comparer !== profil, 'La comparaison demande deux profils distincts.');
        valider(entreeDe('creatures', comparer, cat), `Profil de créature inconnu : ${comparer}`);
      }
      return construireBestiaire(idNeuf, cat, profil, comparer);
    },
  }];
  return ouvrirLaPartie(catalogue, contenu, nouvelEntete(catalogue, bestiaire.id, { graine: 1 }, cat), () => {}).partie;
}
