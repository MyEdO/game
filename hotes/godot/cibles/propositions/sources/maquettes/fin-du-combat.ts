/**
 * L'issue d'un combat (#4411) : la victoire et son butin (dépeçage : ZI 13 l.304-316), dans une petite troupe, dans une
 * compagnie de quinze et sans rien à prendre ; la défaite du dôme, le repli et l'anéantissement de la bataille (ADE II 08
 * l.175, l.223), puis le combat qui s'enlise, chacun son titre et sa sortie, sur la cour.
 */
import type { Ecran, IssueDuCombat } from './maquette.ts';

const issue = (nom: string, titre: string, suite: string | null, action: string): IssueDuCombat => ({ nom, gabarit: 'recit', cour: { etat: nom }, titre, suite, action });

export default {
  etats: [
    {
      ...issue('fin-victoire', 'Victoire', null, 'Reprendre'),
      butin: {
        pertes: [{ nom: 'Ilyanwe la Voilée', pertes: ['Nez cassé'] }, { nom: 'Berta', pertes: ['Hors de combat'] }],
        experience: [{ px: 20, membres: 2 }], effectif: 2, argent: { shillings: 14, pence: 6 },
        vaincus: [{ nom: 'Orc', nombre: 1 }, { nom: 'Tireur gobelin', nombre: 1 }, { nom: 'Grand Loup', nombre: 1, depecer: true }],
        objets: [{ nom: 'Hache', a: 'berta' }, { nom: 'Arc', a: 'ilyanwe' }, { nom: 'Bouclier', a: 'berta' }],
        compagnie: [{ cle: 'ilyanwe', nom: 'Ilyanwe la Voilée', charge: 'Enc 4 / 6' }, { cle: 'berta', nom: 'Berta', charge: 'Enc 5 / 8' }],
      },
    },
    {
      ...issue('fin-victoire-compagnie', 'Victoire', null, 'Reprendre'),
      butin: {
        pertes: [
          { nom: 'Kurt', pertes: ['Mort'] }, { nom: 'Ilyanwe la Voilée', pertes: ['Nez cassé', 'Main amputée'] }, { nom: 'Berta', pertes: ['Hors de combat'] },
          { nom: 'Lotte', pertes: ['Œil crevé'] }, { nom: 'Johann', pertes: ['S’est rendu'] }, { nom: 'Wendel', pertes: ['Mort'] },
        ],
        experience: [{ px: 20, membres: 11 }, { px: 15, membres: 2 }], effectif: 15, argent: { shillings: 2, pence: 4 },
        vaincus: [{ nom: 'Orc', nombre: 6 }, { nom: 'Tireur gobelin', nombre: 4 }, { nom: 'Grand Loup', nombre: 2, depecer: true }],
        objets: [
          { nom: 'Hache', a: 'berta' }, { nom: 'Arc', a: 'ilyanwe' }, { nom: 'Bouclier', a: 'berta' },
          { nom: 'Dague', a: 'ilyanwe' }, { nom: 'Casque', a: 'berta' }, { nom: 'Lance', a: 'berta' },
        ],
        compagnie: [{ cle: 'ilyanwe', nom: 'Ilyanwe la Voilée', charge: 'Enc 4 / 6' }, { cle: 'berta', nom: 'Berta', charge: 'Enc 5 / 8' }],
      },
    },
    {
      ...issue('fin-victoire-sans-butin', 'Victoire', null, 'Reprendre'),
      butin: {
        pertes: [], experience: [{ px: 20, membres: 2 }], effectif: 2,
        vaincus: [{ nom: 'Orc', nombre: 1 }, { nom: 'Tireur gobelin', nombre: 1 }],
        objets: [], compagnie: [],
      },
    },
    issue('fin-defaite', 'Défaite', 'Le combat est perdu, la compagnie reprend pied sur les lieux.', 'Reprendre'),
    issue('fin-repli', 'Repoussés', 'Les héros sont soignés, la bataille continue.', 'Poursuivre la bataille'),
    issue('fin-aneantissement', 'Le groupe a péri', 'Aucun héros ne tient debout.', 'Retour au menu'),
    issue('fin-impasse', 'Le combat s’enlise', null, 'Reprendre'),
  ],
} satisfies Ecran;
