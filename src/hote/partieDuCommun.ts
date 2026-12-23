/**
 * LA PARTIE D'UN SCÉNARIO DE TEST SUR LE CONTENU DU COMMUN (`src/scenes/fixtures/contenuDuCommun.ts`), qu'une page
 * ouvre sans déclarer de jeu. Module à part de `partieDeTest.ts` : seul celui qui l'importe porte le paquet de test.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { basculerLaPorteBatie, gesteDeLaPorte, humanizeRefus, type EntreesDeLaPartie, type PorteDuBati, type Pt, type Scene } from '../noyau/index';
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

/** Ce que joue sur une porte le visiteur debout en `pied` : le geste du groupe dans sa `partie`, ou la seule porte du tracé
 *  `apercu` qu'aucune partie ne joue. La scène qui en suit, ou le refus à lui dire. */
export function portesDuVisiteur(partie: PartieOuverte['partie'], apercu?: Scene) {
  let tracee = apercu;
  return (porte: PorteDuBati, pied: Pt): { scene: Scene } | { refus: string } => {
    if (tracee) return { scene: tracee = basculerLaPorteBatie(tracee, porte) };
    const { refus: avant } = partie.etat();
    partie.poserLeGroupe(pied);
    const { verbe: type, args } = gesteDeLaPorte(porte.id);
    partie.envoyer({ type, args });
    const { refus, scene, catalogue } = partie.etat();
    return refus && refus !== avant ? { refus: humanizeRefus(refus.raison, catalogue) } : { scene: scene! };
  };
}
