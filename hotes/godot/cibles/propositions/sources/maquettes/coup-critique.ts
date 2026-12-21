/**
 * Le Coup Critique (#4411) : Ilyanwe frappe l'Orc à la tête, les Blessures qu'il perd et l'effet du livre
 * (LDB 18 l.65), le héros qui frappe à gauche, l'Orc touché à droite (`../../dispositions.md`, arbitrage 17), sur la cour
 * (`../../combat.md`, section `coup-critique`).
 */
import { COMBATTANTS, DIT, TOUR_D_ILYANWE } from './dome.ts';
import { bouton, entite, ligne, portrait, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran } from './maquette.ts';

/** L'Orc touché. */
const TOUCHE = { ...COMBATTANTS, orc: { ...COMBATTANTS.orc, blessures: 9 } };

export default {
  etats: [{
    nom: 'coup-critique', gabarit: 'fenetreDeCombat', cour: { etat: 'coup-critique' }, combattants: TOUCHE,
    kit: 'fenetreDeCombat',
    zones: zonesDeLaFenetre({
      ...TOUR_D_ILYANWE([DIT.orc, DIT.charge, 'Ilyanwe la Voilée touche Orc (Tête) : 10 dégâts − 7 (BE+PA) = 3 Blessures — CRITIQUE !'], TOUCHE),
      'fenetre.titre': [ligne('titre', 'Coup critique')],
      'fenetre.corps': [
        entite('heros/ilyanwe', COMBATTANTS.ilyanwe.nom, [portrait('ilyanwe'), ligne('critique', 'Critique sur Orc')]),
        entite('autre/orc', COMBATTANTS.orc.nom, [
          portrait('orc'), ligne('atteinte', 'Touché à la tête'), puce('tete', 'Localisation', 'Tête'), puce('blessures', 'Blessures perdues', '2'),
          ligne('issue/blessures', 'Blessures', 'alerte'), ligne('issue/perdues', 'perdues', 'alerte'),
        ], 'alerte'),
        entite('critique', 'Coup percutant', [ligne('effet', 'Le sang obscurcit votre vision, et vous percevez des points blancs et des flashs de lumière. Vous obtenez 1 État Sonné.')]),
      ],
      'fenetre.gestes': [{ ...bouton('continuer', 'Continuer', { type: 'jetValider', args: ['cascade'] }), focus: true }],
    }),
  }],
} satisfies Ecran;
