/**
 * LA VISITE D'UNE VILLE SUR LE CONTENU DU COMMUN (`src/scenes/fixtures/contenuDuCommun.ts`), qu'une page ouvre sans
 * déclarer de jeu, sur le document qu'elle a lu. Module à part de `partieDeTest.ts` : seul celui qui l'importe porte le
 * paquet de test.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { basculerLaPorteBatie, gesteDeLaPorte, humanizeRefus, type PorteDuBati, type Pt, type Scene } from '../noyau/index';
import { contenu } from '../scenes/fixtures/contenuDuCommun';
import { lireVille, scenarioDeVille } from '../scenes/villes/ville';
import type { PartieOuverte } from './partie';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';

export function preparerVilleDuCommun(brut: unknown) {
  const ville = lireVille(brut, catalogueDuProcessus());
  const scenario = scenarioDeVille(ville);
  return {
    ville,
    depart: ville.scene.heroStart,
    /** Une partie dans la ville, ses portes dans l'état `portes` (`Scene.flags`). */
    ouvrir(portes: Scene['flags'] = {}) {
      const catalogue = [{ ...scenario, construire(...entrees: Parameters<typeof scenario.construire>) {
        const { scene, ...reste } = scenario.construire(...entrees);
        return { ...reste, scene: { ...scene, flags: { ...scene.flags, ...portes } } };
      } }];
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
