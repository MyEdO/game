/**
 * La mutation que la Corruption menace (#4411) : les Points de Corruption de Berta débordent son seuil ; elle renie la
 * Corruption au prix d'un Point de Résilience, ou mute (LDB 19 l.70, l.76 ; LDB 17 l.67)
 * (`../../combat-suite.md`, section `corruption-mutation`).
 */
import { choixSansDe, COMBATTANTS, RESERVES, TOUR_DE_BERTA, valeurDuChoix, valider } from './dome.ts';
import { entite, ligne, portrait, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran } from './maquette.ts';

export default {
  etats: [{
    nom: 'corruption-mutation', gabarit: 'fenetreDeCombat', cour: { etat: 'corruption-mutation' }, combattants: COMBATTANTS,
    kit: 'fenetreDeCombat',
    zones: zonesDeLaFenetre({
      ...TOUR_DE_BERTA(['Berta : +2 Points de Corruption (total 7).', 'Berta : la Corruption déborde son seuil.', 'Berta échoue à contenir sa Corruption.']),
      'fenetre.titre': [ligne('titre', 'La mutation menace')],
      'fenetre.corps': [entite('heros/berta', COMBATTANTS.berta.nom, [portrait('berta'), ligne('corruption', 'Points de Corruption 7 / 6')], 'alerte')],
      'fenetre.reglages': [choixSansDe('renier', 'renier', '', [
        valeurDuChoix('renier', 'renier', 'renier', 'Je te renie !', ['−1 Résilience · aucune mutation', 'Les Points de Corruption restent'], { presse: true }),
        valeurDuChoix('renier', 'renier', 'muter', 'Muter', ['−3 Points, le Bonus de Force Mentale', 'La mutation se tire au d100'], { funeste: true }),
      ], entite('heros/berta', COMBATTANTS.berta.nom, [portrait('berta'), { ...puce('reserve/resilience', 'Résilience', String(RESERVES.berta.resilience)), icone: 'ressource/resilience' }]))],
      'fenetre.gestes': [valider('renier', 'Confirmer')],
    }),
  }],
} satisfies Ecran;
