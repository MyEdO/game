/**
 * LA PARTIE D'UN SCÉNARIO DE TEST SUR LE CONTENU DU COMMUN (`src/scenes/fixtures/contenuDuCommun.ts`), qu'une page
 * ouvre sans déclarer de jeu. Module à part : seul celui qui le charge porte le catalogue des scénarios et leurs scènes.
 */
import { entreeDe, facultatifsOfferts, type Coeur, type EntreesDeLaPartie } from '../noyau/index';
import { construireBestiaire, scenario as bestiaire } from '../scenes/test-scenarios/bestiaire';
import { contenu } from '../scenes/fixtures/contenuDuCommun';
import { catalogueDeLaPartie } from './contenu';
import { valider, type PartieOuverte } from './partie';
import { nouvelEntete, ouvrirLaPartie, type Entete } from './partieDeTest';

/** Ouvre la partie de l'en-tête (`ouvrirLaPartie`) sur le contenu du commun, son scénario pris au catalogue de sa
 *  partie (`catalogueDeLaPartie`). */
export const ouvrirLaPartieDuCommun = (entete: Entete, persisterLeHeros: EntreesDeLaPartie['persisterLeHeros']): PartieOuverte =>
  ouvrirLaPartie(catalogueDeLaPartie(contenu.scenarios), contenu, entete, persisterLeHeros);

/** La partie du scénario de test `id`, à la graine 1, qu'une page montre sans la garder. */
export const partieDuScenario = (id: string): PartieOuverte['partie'] =>
  ouvrirLaPartieDuCommun(nouvelEntete(catalogueDeLaPartie(contenu.scenarios), id, { graine: 1 }), () => {}).partie;

/** La planche du bestiaire joue le profil demandé sous le catalogue de sa partie. */
export function partieDuBestiaire(profil: string, comparer?: string, coeur?: Coeur, regles?: Record<string, unknown>, nuee = false): PartieOuverte['partie'] {
  const catalogue: (typeof bestiaire)[] = [{
    ...bestiaire,
    construire(idNeuf, cat) {
      const fiche = entreeDe('creatures', profil, cat);
      valider(fiche, `Profil de créature inconnu : ${profil}`);
      if (nuee && fiche) {
        valider(comparer === undefined, 'La nuée demande un seul profil du bestiaire, sans comparaison.');
        const option = facultatifsOfferts(fiche.optionals, fiche.traits).find(t => t.id === 'nuee');
        valider(option && !fiche.traits.some(t => t.id === 'nuee'), `Nuée non facultative pour ce profil : ${profil}`);
        return construireBestiaire(idNeuf, cat, profil, undefined, option);
      }
      if (comparer !== undefined) {
        valider(comparer !== profil, 'La comparaison demande deux profils distincts.');
        valider(entreeDe('creatures', comparer, cat), `Profil de créature inconnu : ${comparer}`);
      }
      return construireBestiaire(idNeuf, cat, profil, comparer);
    },
  }];
  return ouvrirLaPartie(catalogue, contenu, nouvelEntete(catalogue, bestiaire.id, { graine: 1, coeur, regles }), () => {}).partie;
}
