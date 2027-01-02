/**
 * LA VISITE D'UNE VILLE SUR LE CONTENU DU COMMUN (`src/scenes/fixtures/contenuDuCommun.ts`), qu'une page ouvre sans
 * déclarer de jeu, sur le document qu'elle a lu. Module à part de `partieDeTest.ts` : seul celui qui l'importe porte le
 * paquet de test.
 */
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { bibliothequeAuSeed } from '../data/versionDataset';
import {
  basculerLaPorteBatie, gesteDeLaPorte, humanizeRefus, registerScene, sceneAuteurDuRegistre, snapshotSave,
  type PorteDuBati, type Pt, type Scene,
} from '../noyau/index';
import { contenu } from '../scenes/fixtures/contenuDuCommun';
import { lireVille, scenarioDeVille } from '../scenes/villes/ville';
import { bibliothequeDeLHote } from './catalogue';
import { nouvellesEntrees, ouvrirAuGroupe, type PartieOuverte } from './partie';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

export function preparerVilleDuCommun(brut: unknown, cat: Catalogue = catalogueDuProcessus()) {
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
      const entete = nouvelEntete(catalogue, scenario.id, { graine: 1 }, cat);
      return ouvrirLaPartie(catalogue, contenu, entete, () => {}).partie;
    },
  };
}

/** Le fil de travail lit la bibliothèque livrée, sans partie branchée ni surcharge locale. */
export function visiteTransportable(): boolean {
  const catalogue = catalogueDuProcessus();
  return bibliothequeDeLHote() === BIBLIOTHEQUE && bibliothequeAuSeed()
    && catalogue === catalogueDuProcessus('bibliotheque') && Object.keys(catalogue.composition.regles).length === 0;
}

export function transporterLaVisite(brut: unknown, portes?: Scene['flags'], cat: Catalogue = catalogueDuProcessus()) {
  const { ville, depart, ouvrir } = preparerVilleDuCommun(brut, cat);
  const partie = ouvrir(portes);
  try {
    const auteur = sceneAuteurDuRegistre(ville.scene.id)!;
    return { label: ville.label, depart, auteur, save: snapshotSave(partie.etat(), '') };
  } finally {
    partie.fermer();
  }
}

/** Rebranche la copie structurée d'une visite neuve et sa scène auteur sous le catalogue local. */
export function reprendreLaVisite({ auteur, save }: Pick<ReturnType<typeof transporterLaVisite>, 'auteur' | 'save'>, cat: Catalogue = catalogueDuProcessus()) {
  const entrees = nouvellesEntrees({ graine: save.tirage, regles: save.rules, coeur: save.coeur, livresEcartes: save.livresEcartes }, cat);
  const { partie } = ouvrirAuGroupe(entrees, contenu, () => {}, 0, save.data);
  try {
    registerScene(auteur, partie.etat().catalogue);
    return partie;
  } catch (erreur) {
    partie.fermer();
    throw erreur;
  }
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
