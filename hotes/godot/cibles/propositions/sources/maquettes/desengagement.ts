/**
 * Se désengager (#4411) : Ilyanwe, engagée contre l'Orc, choisit comment rompre le combat (LDB 15 l.43-49, l.59-66) ;
 * sacrifier l'Avantage se ferme, sa raison lue au survol (`../../combat-suite.md`, section `desengagement`).
 */
import { choixSansDe, COMBATTANTS, DIT, fermer, TOUR_D_ILYANWE, valeurDuChoix, valider } from './dome.ts';
import { entite, ligne, portrait, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran } from './maquette.ts';

export default {
  etats: [{
    nom: 'desengagement', gabarit: 'fenetreDeCombat', cour: { etat: 'desengagement' }, combattants: COMBATTANTS,
    kit: 'fenetreDeCombat',
    zones: zonesDeLaFenetre({
      ...TOUR_D_ILYANWE([DIT.charge, 'Orc touche Ilyanwe la Voilée au bras droit.', 'Ilyanwe la Voilée veut rompre le combat.']),
      'fenetre.titre': [ligne('titre', 'Se désengager')],
      'fenetre.corps': [entite('heros/ilyanwe', COMBATTANTS.ilyanwe.nom, [portrait('ilyanwe'), ligne('engagee', 'Engagée'), ligne('avantage', 'Avantage 0'), ligne('adverse', `${COMBATTANTS.orc.nom} 1`)])],
      'fenetre.reglages': [choixSansDe('desengagement', 'voie', '', [
        valeurDuChoix('desengagement', 'voie', 'sacrifier', 'Sacrifier l’Avantage', ['Quitter le combat sans Test'], { refus: 'Il faut plus d’Avantages que l’adversaire.' }),
        valeurDuChoix('desengagement', 'voie', 'esquive', 'Esquive', [puce('test', 'Test opposé', '≤\u00a044'), 'coûte l’Action']),
        valeurDuChoix('desengagement', 'voie', 'fuir', 'Fuir', ['Orc : +1 Avantage, coup dans le dos +20', 'Touchée : encore +1, Test de Calme'], { presse: true }),
      ])],
      'fenetre.gestes': [valider('desengagement', 'Fuir'), fermer('desengagement', 'Annuler')],
    }),
    survol: 'fenetreChoisir@desengagement#voie/sacrifier',
  }],
} satisfies Ecran;
