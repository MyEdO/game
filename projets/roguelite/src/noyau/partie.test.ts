import { describe, expect, it } from 'vitest';
import { poserLesReglesDuRoguelite, REGLES_DU_ROGUELITE } from './partie';
import { ouvrirLeBancDesRegles } from '../../recette/noyau.testkit';

describe('les règles optionnelles du roguelite', () => {
  it('une partie ouverte par ouvrirEnAuto joue sous REGLES_DU_ROGUELITE posées au démarrage, dont l’incantation VDM', () => {
    poserLesReglesDuRoguelite();
    const partie = ouvrirLeBancDesRegles();
    expect(REGLES_DU_ROGUELITE).toMatchObject({ 'magie-vdm-incantation': true });
    expect(partie.etat().catalogue.composition.regles).toEqual(REGLES_DU_ROGUELITE);
    partie.fermer();
  });

  it('un écart posé vaut pour la partie qui s’ouvre ensuite', () => {
    poserLesReglesDuRoguelite({ 'magie-vdm-incantation': false });
    const partie = ouvrirLeBancDesRegles();
    expect(partie.etat().catalogue.composition.regles).toMatchObject({ 'magie-vdm-incantation': false, 'creation-5e': true });
    partie.fermer();
    poserLesReglesDuRoguelite();
  });
});
