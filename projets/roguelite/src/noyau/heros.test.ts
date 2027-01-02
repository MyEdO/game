/** La recrue du roguelite, créée par les gestes du noyau (`brouillonDeLaRecrue`). */
import { describe, expect, it } from 'vitest';
import { SCENES_DE_SEJOUR } from '../jeu/sejours';
import { brouillonDeLaRecrue } from './heros';
import { ouvrirLaPartieDuRoguelite } from './partie';

describe('la recrue dont l’identité demande ce que la création refuse', () => {
  it('un Talent de carrière que son espèce tient déjà au Maxi : la levée dit la phrase du refus. #6853', () => {
    const { partie } = ouvrirLaPartieDuRoguelite({ graine: 3, scenesDeSejour: SCENES_DE_SEJOUR, coeur: '4e' });
    try {
      expect(() => brouillonDeLaRecrue(partie, 3, 'erudit', 'hauts-elfes', { careerTalent: { id: 'lire-ecrire' } }, () => false))
        .toThrow('erudit × hauts-elfes · Talent lire-ecrire : « Lire/Écrire » : Maxi déjà atteint.');
    } finally {
      partie.fermer();
    }
  });
});
