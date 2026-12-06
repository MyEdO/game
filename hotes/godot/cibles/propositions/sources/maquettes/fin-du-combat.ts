/**
 * L'issue d'un combat (#4411) : la victoire et son butin (dépeçage : ZI 13 l.304-316), la défaite du dôme, puis le repli
 * et l'anéantissement de la bataille (ADE II 08 l.175, l.223), chacun son titre et sa sortie, sur la cour.
 */
import type { Ecran, IssueDuCombat } from './maquette.ts';

const issue = (nom: string, titre: string, suite: string | null, action: string): IssueDuCombat => ({ nom, gabarit: 'recit', cour: { etat: nom }, titre, suite, action });

export default {
  etats: [
    {
      ...issue('fin-victoire', 'Victoire', null, 'Reprendre'),
      butin: {
        pertes: [{ nom: 'Ilyanwe la Voilée', perte: 'Nez cassé' }, { nom: 'Berta', perte: 'Hors de combat' }],
        experience: 20, argent: { shillings: 14, pence: 6 },
        vaincus: [{ nom: 'Orc', nombre: 1 }, { nom: 'Tireur gobelin', nombre: 1 }, { nom: 'Grand Loup', nombre: 1, depecer: true }],
        objets: [{ nom: 'Hache', a: 'berta' }, { nom: 'Arc', a: 'ilyanwe' }, { nom: 'Bouclier', a: 'berta' }],
        compagnie: [{ cle: 'ilyanwe', nom: 'Ilyanwe la Voilée', charge: 'Enc 4 / 6' }, { cle: 'berta', nom: 'Berta', charge: 'Enc 5 / 8' }],
      },
    },
    issue('fin-defaite', 'Défaite', 'Le combat est perdu, la compagnie reprend pied sur les lieux.', 'Reprendre'),
    issue('fin-repli', 'Repoussés', 'Les héros sont soignés, la bataille continue.', 'Poursuivre la bataille'),
    issue('fin-aneantissement', 'Le groupe a péri', 'Aucun héros ne tient debout.', 'Retour au menu'),
  ],
} satisfies Ecran;
