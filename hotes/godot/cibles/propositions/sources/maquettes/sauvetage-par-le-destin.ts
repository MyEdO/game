/**
 * Le sauvetage par le Destin (#4411) : un coup fatal frappe Ilyanwe ; elle brûle un Point de Destin pour l'éviter ou
 * survivre hors du combat, ou accepte son sort (LDB 17 l.29-32) (`../../combat-suite.md`, section
 * `sauvetage-par-le-destin`).
 */
import { choixSansDe, COMBATTANTS, TOUR_DE_L_ORC, valeurDuChoix, valider } from './dome.ts';
import { entite, ligne, portrait, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran } from './maquette.ts';

/** Ilyanwe au tapis. */
const A_ZERO = { ...COMBATTANTS, ilyanwe: { ...COMBATTANTS.ilyanwe, blessures: 0 } };

export default {
  etats: [{
    nom: 'sauvetage-par-le-destin', gabarit: 'fenetreDeCombat', cour: { etat: 'sauvetage-par-le-destin' },
    combattants: A_ZERO,
    kit: 'fenetreDeCombat',
    zones: zonesDeLaFenetre({
      ...TOUR_DE_L_ORC(['Orc s’avance vers Ilyanwe la Voilée.', 'Orc attaque Ilyanwe la Voilée.', 'Orc touche Ilyanwe la Voilée : un coup fatal.'], A_ZERO),
      'fenetre.titre': [ligne('titre', 'Le Destin')],
      'fenetre.corps': [entite('heros/ilyanwe', COMBATTANTS.ilyanwe.nom, [portrait('ilyanwe'), ligne('menace', 'Un coup fatal.')], 'alerte')],
      'fenetre.reglages': [choixSansDe('destin', 'issue', '', [
        valeurDuChoix('destin', 'issue', 'eviter', 'Éviter le coup', ['−1 Destin · elle reste au combat'], { presse: true }),
        valeurDuChoix('destin', 'issue', 'survivre', 'Survivre hors du combat', ['−1 Destin · elle quitte la rencontre']),
        valeurDuChoix('destin', 'issue', 'accepter', 'Accepter son sort', ['Sans sacrifice, le héros meurt.'], { funeste: true }),
      ], entite('heros/ilyanwe', COMBATTANTS.ilyanwe.nom, [portrait('ilyanwe'), { ...puce('reserve/fate', 'Destin', '2'), icone: 'ressource/destin' }]))],
      'fenetre.gestes': [valider('destin', 'Confirmer')],
    }),
  }],
} satisfies Ecran;
